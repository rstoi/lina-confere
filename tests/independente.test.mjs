// Conjuntos INDEPENDENTES (outros autores, que não leram as regras). K é o teste lacrado atual (I e J viraram desenvolvimento em 05/12): nunca entram no treino nem nas correções.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRegistry } from '../web/js/verifier.js';
import { combine } from '../web/js/core.js';
const reg = JSON.parse(readFileSync(new URL('../web/data/registry.json', import.meta.url)));
const pub = readFileSync(new URL('../web/data/registry.pub', import.meta.url), 'utf8').trim();
const L = await loadRegistry(reg, pub, new Date(new Date(reg.payload.issuedAt).getTime() + 60_000));
const modelo = JSON.parse(readFileSync(new URL('../web/data/modelo.json', import.meta.url)));
const D = JSON.parse(readFileSync(new URL('../web/data/independente-P.json', import.meta.url)));
test('conjunto lacrado P (outro autor, nunca usado em treino nem em ajuste): proteção padrão >= 99% e alarme falso <= 3%', () => {
  const o = { reforcado: true, modelo }; const red = (m) => combine(m.text, L, o).level === 'bad';
  const g = D.filter((m) => m.label === 'golpe'), l = D.filter((m) => m.label === 'legitima');
  assert.ok(g.filter(red).length / g.length >= 0.99); assert.ok(l.filter(red).length / l.length <= 0.03);
});
