// Proteção reforçada: detector estatístico opcional (web/js/modelo.js + web/data/modelo.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRegistry } from '../web/js/verifier.js';
import { combine } from '../web/js/core.js';
import { generate } from '../scripts/synth/msg-gen.mjs';

const reg = JSON.parse(readFileSync(new URL('../web/data/registry.json', import.meta.url)));
const pub = readFileSync(new URL('../web/data/registry.pub', import.meta.url), 'utf8').trim();
const L = await loadRegistry(reg, pub, new Date(new Date(reg.payload.issuedAt).getTime() + 60_000));
const modelo = JSON.parse(readFileSync(new URL('../web/data/modelo.json', import.meta.url)));

test('desligada, a proteção reforçada não muda nada', () => {
  const t = 'Querida, me empresta 900 reais para o hotel? Te explico depois.';
  assert.deepEqual(combine(t, L).level, combine(t, L, { reforcado: false, modelo }).level);
});

test('canal oficial nunca vira vermelho só pelo modelo', () => {
  assert.equal(combine('https://glina-investimentos.example', L, { reforcado: true, modelo }).level, 'ok');
});

test('lote inédito: proteção reforçada >= 99% com alarme falso <= 5%; padrão continua com 0% de alarme falso', () => {
  const msgs = generate({ seed: 16003, n: 6000, split: 'heldout', pack: 15 });
  const at = msgs.filter((m) => m.label === 'golpe' && m.stage !== 'contato'), lg = msgs.filter((m) => m.label === 'legitima');
  const rate = (arr, o) => arr.filter((m) => combine(m.text, L, o).level === 'bad').length / arr.length;
  assert.ok(rate(at, { reforcado: true, modelo }) >= 0.99);
  assert.ok(rate(lg, { reforcado: true, modelo }) <= 0.05);
  assert.equal(rate(lg, {}), 0);
});
