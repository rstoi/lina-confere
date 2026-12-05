// Conjuntos INDEPENDENTES (outros autores, que não leram as regras). D é teste puro: nunca entra no treino nem nas correções.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRegistry } from '../web/js/verifier.js';
import { combine } from '../web/js/core.js';
const reg = JSON.parse(readFileSync(new URL('../web/data/registry.json', import.meta.url)));
const pub = readFileSync(new URL('../web/data/registry.pub', import.meta.url), 'utf8').trim();
const L = await loadRegistry(reg, pub, new Date(new Date(reg.payload.issuedAt).getTime() + 60_000));
const modelo = JSON.parse(readFileSync(new URL('../web/data/modelo.json', import.meta.url)));
const D = JSON.parse(readFileSync(new URL('../web/data/independente-D.json', import.meta.url)));
test('conjunto independente D (teste puro): proteção padrão >= 95% e alarme falso <= 3%', () => {
  const o = { reforcado: true, modelo }; const red = (m) => combine(m.text, L, o).level === 'bad';
  const g = D.filter((m) => m.label === 'golpe'), l = D.filter((m) => m.label === 'legitima');
  assert.ok(g.filter(red).length / g.length >= 0.95); assert.ok(l.filter(red).length / l.length <= 0.03);
});
