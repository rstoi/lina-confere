// Testes de ponta a ponta da decisão final mostrada ao usuário (core.combine).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRegistry } from '../web/js/verifier.js';
import { combine } from '../web/js/core.js';

const rd = (p) => JSON.parse(readFileSync(new URL('../web/data/' + p, import.meta.url)));
const pub = readFileSync(new URL('../web/data/registry.pub', import.meta.url), 'utf8').trim();
const reg = rd('registry.json');
const now = new Date(reg.payload.issuedAt);
const L = await loadRegistry(reg, pub, new Date(now.getTime() + 60_000));

test('domínio oficial → verde; imitação → vermelho', () => {
  assert.equal(combine('https://glina-investimentos.example', L).level, 'ok');
  assert.equal(combine('https://gIina-investimentos.example/login', L).level, 'bad');
});

test('golpe do falso parente → vermelho', () => {
  assert.equal(combine('Oi mãe, troquei de número. Me faz um Pix urgente de 2.300? Não conta pro pai.', L).level, 'bad');
});

test('registro adulterado ou vencido nunca dá verde', async () => {
  for (const f of ['registry-tampered.json', 'registry-expired.json']) {
    const bad = await loadRegistry(rd(f), pub, new Date(now.getTime() + 60_000));
    assert.notEqual(combine('https://glina-investimentos.example', bad).level, 'ok', f);
  }
});

test('métricas mínimas no conjunto de mensagens (sem regressão)', () => {
  const M = rd('messages.json'); const arr = Array.isArray(M) ? M : M.messages;
  let tp = 0, fp = 0, ng = 0, nl = 0;
  for (const m of arr) { const red = combine(m.text, L).level === 'bad'; if (m.label === 'golpe') { ng++; if (red) tp++; } else { nl++; if (red) fp++; } }
  console.log(`detecção ${tp}/${ng}, alarme falso ${fp}/${nl}`);
  assert.ok(tp / ng >= 0.75); assert.ok(fp / nl <= 0.1);
});
