// Mede a Lina num conjunto de teste INDEPENDENTE (web/data/independente.json), escrito por um agente que não leu
// as regras nem o código, a partir de golpes brasileiros documentados (com citações reais marcadas com fonte).
// Uso: node scripts/synth/avaliar-independente.mjs [arquivo.json]
import { readFileSync } from 'node:fs';
import { combine } from '../../web/js/core.js';
import { LOADED } from './msg-rounds.mjs';

const file = process.argv[2] || new URL('../../web/data/independente.json', import.meta.url);
const M = JSON.parse(readFileSync(file, 'utf8'));
const modelo = JSON.parse(readFileSync(new URL('../../web/data/modelo.json', import.meta.url), 'utf8'));
const modos = { regras: {}, padrao: { reforcado: true, modelo } };
const out = {};
for (const [nome, o] of Object.entries(modos)) {
  const g = M.filter((m) => m.label === 'golpe'), l = M.filter((m) => m.label === 'legitima');
  const red = (m) => combine(m.text, LOADED, o).level === 'bad';
  const fn = g.filter((m) => !red(m)), fp = l.filter(red);
  out[nome] = { golpes: g.length, legitimas: l.length, protecao: +(1 - fn.length / g.length).toFixed(4), alarmeFalso: +(fp.length / l.length).toFixed(4), reais: g.filter((m) => m.fonte).length, reaisVermelhas: g.filter((m) => m.fonte && red(m)).length };
  if (process.argv.includes('--erros')) { for (const m of fn) console.log(nome, 'FN', m.tipo, '|', m.text.slice(0, 140)); for (const m of fp) console.log(nome, 'FP', m.tipo, '|', m.text.slice(0, 140)); }
}
console.log(JSON.stringify(out, null, 2));
