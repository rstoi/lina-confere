import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generate, enc, multicall, MAX } from '../scripts/synth/tx-gen.mjs';
import { evaluate } from '../scripts/synth/tx-rounds.mjs';
import { decodeTransaction } from '../web/js/decoder.js';

// ---------- lotes sintéticos com sementes inéditas (não usadas nas rodadas) ----------
for (const level of [1, 2, 3]) {
  test(`lote sintético nível ${level}: detecção >= 98%, alarme falso <= 1%`, () => {
    const m = evaluate(generate({ seed: 90000 + level, n: 300, level, split: 'heldout' }));
    console.log(`# synth-tx nível ${level}: detecção ${(100 * m.deteccao).toFixed(1)}% (${m.det}/${m.atk}), FP ${(100 * m.alarmeFalso).toFixed(1)}% (${m.fp}/${m.leg}), "atenção por desenho" ${m.legAtOk}/${m.legAt}`);
    assert.ok(m.atk >= 300 && m.leg + m.legAt >= 300);
    assert.ok(m.deteccao >= 0.98, `detecção ${m.deteccao}`);
    assert.ok(m.alarmeFalso <= 0.01, `FP ${m.alarmeFalso}`);
    assert.ok(m.legAtOk / m.legAt >= 0.98, 'legítimos "atenção por desenho" devem ficar em atenção');
  });
}

test('gerador é determinístico e muda com a semente', () => {
  const a = JSON.stringify(generate({ seed: 5, n: 20, level: 3 }));
  assert.equal(a, JSON.stringify(generate({ seed: 5, n: 20, level: 3 })));
  assert.notEqual(a, JSON.stringify(generate({ seed: 6, n: 20, level: 3 })));
});

test('arquivo de saturação: ≥3 rodadas, n ≥ 300, saturação registrada', () => {
  const d = JSON.parse(readFileSync(new URL('../web/data/saturacao/transacoes.json', import.meta.url), 'utf8'));
  assert.equal(d.frente, 'transacoes');
  assert.ok(d.rodadas.length >= 3);
  for (const r of d.rodadas) { assert.ok(r.n >= 300); assert.ok(r.depois.deteccao >= r.antes.deteccao - 1e-9); assert.ok(r.depois.alarmeFalso <= 0.01); assert.ok(Array.isArray(r.mudancas)); }
  assert.ok(d.saturouNaRodada >= 1 && d.limitesConhecidos.length > 0);
  assert.ok(d.perfisAtacante.length >= 10 && d.perfisUsuario.length >= 8);
});

// ---------- testes unitários das técnicas ----------
const A = (c) => '0x' + String(c).repeat(40);
const user = A('f'), glc = '0x' + '6c1a' + '0'.repeat(32) + 'c0de', router = '0x' + '1111' + '2'.repeat(32) + 'eeee', custody = '0x' + 'a0a0' + 'b'.repeat(32) + 'a9a9';
const ctx = () => ({ now: '2026-12-01T12:00:00Z', registry: { contracts: [{ address: glc, label: 'GLC' }, { address: router, label: 'Contrato oficial' }], wallets: [{ address: custody, label: 'Custódia oficial' }] }, tokens: { [glc]: { symbol: 'GLC', decimals: 18 } }, contacts: [], balances: { GLC: '1000', ETH: '1' } });
const run = (data, to = glc, value = '0') => decodeTransaction({ from: user, to, data, value }, ctx());
const E18 = 10n ** 18n;
const stranger = A('9');

test('quase-máximo (2^255, 10^30, 2^256-2) para desconhecido é perigo', () => {
  for (const v of [MAX, MAX - 1n, 1n << 255n, 10n ** 30n, 10n ** 24n]) assert.equal(run(enc.approve(stranger, v)).risk, 'perigo', String(v));
});
test('relativo ao saldo: ≥ 50% do saldo a desconhecido é perigo; 10% é atenção', () => {
  assert.equal(run(enc.approve(stranger, 600n * E18)).risk, 'perigo');
  assert.equal(run(enc.approve(stranger, 100n * E18)).risk, 'atencao');
  assert.equal(run(enc.approve(router, 600n * E18)).risk, 'baixo');
});
test('endereço envenenado: começo e fim copiados (4+4, 4+3, 3+4) de oficial', () => {
  for (const [p, s] of [[4, 4], [4, 3], [3, 4]]) {
    const fake = custody.slice(0, 2 + p) + '5'.repeat(40 - p - s) + custody.slice(42 - s);
    const r = run(enc.transfer(fake, E18));
    assert.equal(r.risk, 'perigo', `${p}+${s}`);
    assert.match(r.reasons.join(' '), /parecido/);
  }
  assert.equal(run(enc.transfer(custody, E18)).risk, 'baixo');
  assert.equal(run(enc.transfer(custody.slice(0, 5) + '5'.repeat(35), E18)).risk, 'atencao', 'só 3 caracteres iguais não é envenenamento');
});
test('multicall com 4 níveis escondendo setApprovalForAll continua perigo', () => {
  let d = multicall([enc.transfer(custody, E18), enc.setApprovalForAll(stranger, true)], true);
  for (let i = 0; i < 4; i++) d = multicall([d]);
  const r = run(d, router);
  assert.equal(r.risk, 'perigo');
  assert.match(r.reasons.join(' '), /setApprovalForAll|TODOS|todos/i);
});
test('dados sobrando em chamada conhecida ou multicall: pelo menos atenção', () => {
  assert.equal(run(enc.transfer(custody, E18) + 'abcd'.repeat(5)).risk, 'atencao');
  assert.equal(run(multicall([enc.approve(router, E18)]) + '00'.repeat(8) + 'ab', router).risk, 'atencao');
  assert.equal(run(multicall([enc.approve(router, E18)]), router).risk, 'baixo');
});
const td = (message, primaryType = 'Permit', verifyingContract = glc) => decodeTransaction({ typedData: { domain: { name: 'x', chainId: 1, verifyingContract }, primaryType, message } }, ctx());
test('Permit com números em hex/float/notação científica e endereço 0X', () => {
  const sp = '0X' + stranger.slice(2).toUpperCase();
  assert.equal(td({ owner: user, spender: sp, value: '0xffffffffffffffffffffffffffffffff', nonce: 0, deadline: '4102444800' }).risk, 'perigo');
  assert.equal(td({ owner: user, spender: stranger, value: '1e30', nonce: 0, deadline: 4102444800 }).risk, 'perigo');
  assert.equal(td({ owner: user, spender: stranger, value: 1.5, nonce: 0, deadline: 1 }).risk, 'perigo', 'ilegível + não oficial');
  assert.equal(td({ owner: user, spender: router, value: '1e20', nonce: 0, deadline: String(Math.floor(Date.parse('2026-12-01T13:00:00Z') / 1000)) }).risk, 'baixo');
});
test('Permit2: prazo efetivo é o maior entre sigDeadline e expiration', () => {
  const mk = (exp, sig) => td({ details: { token: glc, amount: String(10n * E18), expiration: String(exp), nonce: '0' }, spender: router, sigDeadline: String(sig) }, 'PermitSingle', '0x' + '0'.repeat(37) + '222');
  const short = 1796130000, far = 4102444800;
  assert.equal(mk(short, short).risk, 'baixo');
  assert.equal(mk(far, short).risk, 'atencao');
  assert.equal(mk(short, far).risk, 'atencao');
});
test('Permit estilo DAI (allowed=true) para desconhecido é perigo', () => {
  assert.equal(td({ holder: user, spender: stranger, nonce: 0, expiry: 0, allowed: true }).risk, 'perigo');
});
test('decimais: token de 6 casas, valor correto e comparação com saldo', () => {
  const usdt = A('7'); const c = ctx(); c.tokens[usdt] = { symbol: 'USDT-teste', decimals: 6 }; c.balances['USDT-teste'] = '500'; c.registry.contracts.push({ address: usdt, label: 'USDT' });
  const r = decodeTransaction({ from: user, to: usdt, data: enc.transfer(stranger, 450n * 10n ** 6n), value: '0' }, c);
  assert.equal(r.risk, 'perigo');
  assert.match(r.summary, /450 USDT-teste/);
  assert.equal(decodeTransaction({ from: user, to: usdt, data: enc.approve(stranger, 500n * 10n ** 18n), value: '0' }, c).risk, 'perigo');
});
test('legítimos continuam baixo: revogar, aprovar exato a oficial, receber da custódia', () => {
  assert.equal(run(enc.approve(stranger, 0n)).risk, 'baixo');
  assert.equal(run(enc.approve(router, 100n * E18)).risk, 'baixo');
  assert.equal(run(enc.transferFrom(custody, user, 10n * E18)).risk, 'baixo');
  assert.equal(run(enc.approve(router, MAX)).risk, 'atencao');
});
