// Rodadas no conjunto independente: metade A (ids ímpares) para analisar e corrigir, metade B (ids pares) reservada.
// Uso: node scripts/synth/indep-rounds.mjs [A|B] [--erros]
import { readFileSync } from 'node:fs';
import { combine } from '../../web/js/core.js';
import { LOADED } from './msg-rounds.mjs';
const M = JSON.parse(readFileSync(new URL('../../web/data/independente.json', import.meta.url), 'utf8'));
const modelo = JSON.parse(readFileSync(new URL('../../web/data/modelo.json', import.meta.url), 'utf8'));
const metade = (m) => (parseInt(m.id.slice(1), 10) % 2 ? 'A' : 'B');
const alvo = process.argv[2] || 'A';
const S = M.filter((m) => metade(m) === alvo);
const res = {};
for (const [nome, o] of Object.entries({ regras: {}, padrao: { reforcado: true, modelo } })) {
  const red = (m) => combine(m.text, LOADED, o).level === 'bad';
  const g = S.filter((m) => m.label === 'golpe'), l = S.filter((m) => m.label === 'legitima');
  const fn = g.filter((m) => !red(m)), fp = l.filter(red);
  res[nome] = { n: S.length, protecao: +(1 - fn.length / g.length).toFixed(4), alarmeFalso: +(fp.length / l.length).toFixed(4) };
  if (process.argv.includes('--erros') && alvo === 'A' && nome === 'padrao') {
    for (const m of fn) { const c = combine(m.text, LOADED, o); console.log('FN', m.id, m.tipo, c.level, c.h.score, c.h.signals.map((s) => s.id).join(','), '\n   ', m.text.replace(/\n/g, ' ⏎ ')); }
    for (const m of fp) { const c = combine(m.text, LOADED, o); console.log('FP', m.id, m.tipo, c.h.score, c.h.signals.map((s) => s.id).join(','), c.reforcado ? 'MODELO' : '', '\n   ', m.text.replace(/\n/g, ' ⏎ ')); }
  }
}
console.log(alvo, JSON.stringify(res));
