import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeTransaction, explainForSenior, formatAmount } from '../web/js/decoder.js';

const data = JSON.parse(readFileSync(new URL('../web/data/transactions.json', import.meta.url), 'utf8'));
const cases = data.cases;
const results = [];

test('há pelo menos 14 casos', () => assert.ok(cases.length >= 14));

for (const c of cases) {
  test(`${c.id} ${c.title}`, () => {
    const input = c.tx ?? { typedData: c.typedData };
    const r = decodeTransaction(input, c.context);
    results.push({ c, r });
    assert.equal(r.risk, c.expected.risk, `risco: ${r.summary} | ${r.reasons.join(' / ')}`);
    assert.equal(r.fn, c.expected.fn);
    assert.ok(typeof r.summary === 'string' && r.summary.length > 10);
    assert.ok(Array.isArray(r.reasons) && r.reasons.length > 0);
    assert.ok(r.simulation && r.simulation.before && r.simulation.after);
    assert.ok(r.contract && 'known' in r.contract);
    const s = explainForSenior(r);
    assert.ok(s.texto && s.acao && s.titulo);
  });
}

test('exemplo da Lina: aprovação ilimitada', () => {
  const c = cases.find((x) => x.id === 'T07');
  const r = decodeTransaction(c.tx, c.context);
  assert.match(r.summary, /TODO o seu GLC/);
  assert.match(r.summary, /Não é um endereço oficial da Glina/);
  assert.match(r.params[0].human, /não reconhecido/);
});

test('simulação: transferência reduz saldo', () => {
  const c = cases.find((x) => x.id === 'T01');
  const r = decodeTransaction(c.tx, c.context);
  assert.equal(r.simulation.before.balances.GLC, '1.000');
  assert.equal(r.simulation.after.balances.GLC, '990');
});

test('simulação: aprovação ilimitada altera permissão; setApprovalForAll altera operador', () => {
  const a = cases.find((x) => x.id === 'T07');
  const r = decodeTransaction(a.tx, a.context);
  const k = Object.keys(r.simulation.after.allowances.GLC)[0];
  assert.equal(r.simulation.after.allowances.GLC[k], 'ilimitado');
  const n = cases.find((x) => x.id === 'T14');
  const r2 = decodeTransaction(n.tx, n.context);
  assert.ok(Object.values(r2.simulation.after.nftOperators)[0][n.tx.data.slice(34, 74).padStart(40, '0') ? Object.keys(Object.values(r2.simulation.after.nftOperators)[0])[0] : 0]);
  assert.match(r2.summary, /TODOS os seus itens/);
});

test('formato pt-BR', () => {
  assert.equal(formatAmount(1234567n * 10n ** 15n, 18), '1.234,567');
  assert.equal(formatAmount(5n, 6), 'menos de 0,0001');
});

test('multicall decodifica ações internas', () => {
  const c = cases.find((x) => x.id === 'T22');
  const r = decodeTransaction(c.tx, c.context);
  assert.equal(r.params.length, 2);
  assert.match(r.summary, /Ação 2/);
});

test('aceita formato simples {contracts, wallets} e registro com entries', () => {
  const c = cases.find((x) => x.id === 'T06');
  const ctx2 = { ...c.context, registry: { entries: [{ type: 'contract', value: c.tx.data.slice(34, 74) ? c.context.registry.contracts[0].address : '', label: 'Oficial X' }] } };
  assert.equal(decodeTransaction(c.tx, ctx2).risk, 'baixo');
  assert.equal(decodeTransaction(c.tx, { ...c.context, registry: undefined }).risk, 'atencao');
});

test('bordas: dados malformados e curtos', () => {
  const ctx = cases[0].context;
  const to = cases[0].tx.to;
  for (const data of ['0xzz', '0xabc', '0xa9', '0xa9059c', 12345, '0xa9059cbb', '0xa9059cbb0000', '0x095ea7b3' + '00'.repeat(10), '0xac9650d8' + '00'.repeat(40)]) {
    const r = decodeTransaction({ to, data, value: '0' }, ctx);
    assert.equal(r.fn, 'invalido', String(data));
    assert.notEqual(r.risk, 'baixo');
  }
  for (const bad of [undefined, null, {}, { to: 'xyz' }, { to, value: 'abc' }, { typedData: {} }, { typedData: { primaryType: 'Permit', message: {} } }]) {
    const r = decodeTransaction(bad, ctx);
    assert.ok(['atencao', 'perigo'].includes(r.risk), JSON.stringify(bad));
    assert.ok(r.summary);
  }
  assert.doesNotThrow(() => decodeTransaction({ to, data: '0x' + 'f'.repeat(8) }, undefined));
});

test('explainForSenior: ação recomendada por nível', () => {
  const p = explainForSenior({ risk: 'perigo', summary: 'x', reasons: ['a'] });
  assert.match(p.acao, /Não confirme/);
  assert.match(p.acao, /número que está no app oficial/);
  assert.equal(explainForSenior({ risk: 'baixo', summary: 'ok', reasons: [] }).cor, 'verde');
});

test('métricas de acurácia', () => {
  let ok = 0, fp = 0, fn = 0;
  for (const { c, r } of results) {
    if (r.risk === c.expected.risk && r.fn === c.expected.fn) ok++;
    const rank = { baixo: 0, atencao: 1, perigo: 2 };
    if (c.expected.risk === 'baixo' && r.risk !== 'baixo') fp++;          // legítimo marcado como suspeito
    if (c.expected.risk === 'perigo' && r.risk !== 'perigo') fn++;        // golpe subestimado
  }
  const legit = results.filter(({ c }) => c.expected.risk === 'baixo').length;
  const mal = results.filter(({ c }) => c.expected.risk === 'perigo').length;
  console.log(`\n# Decodificador: acurácia ${ok}/${results.length} (${(100 * ok / results.length).toFixed(1)}%) | falsos positivos (legítimo sinalizado): ${fp}/${legit} | falsos negativos (perigo não detectado): ${fn}/${mal}`);
  assert.equal(ok, results.length);
});
