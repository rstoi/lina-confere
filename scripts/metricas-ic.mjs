// Melhoria 1: todo número com intervalo de confiança (Wilson 95%) e precisão esperada em uso real (PPV) a 1% e 0,1% de
// prevalência de golpes. Grava web/data/saturacao/metricas-ic.json, lido pela aba 5.
// Uso: node scripts/metricas-ic.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { combine } from '../web/js/core.js';
import { LOADED } from './synth/msg-rounds.mjs';
import { generate } from './synth/msg-gen.mjs';

export function wilson(k, n, z = 1.96) {
  if (!n) return [null, null];
  const p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [Math.max(0, (c - m) / d), Math.min(1, (c + m) / d)];
}
export const ppv = (rec, fpr, prev) => (rec * prev) / (rec * prev + fpr * (1 - prev) || 1);
const r4 = (x) => (x == null ? null : Math.round(x * 10000) / 10000);

const modelo = JSON.parse(readFileSync(new URL('../web/data/modelo.json', import.meta.url), 'utf8'));
const MODOS = { regras: {}, padrao: { reforcado: true, modelo } };
function medir(nome, msgs, origem) {
  const out = { conjunto: nome, origem, golpes: 0, legitimas: 0 };
  for (const [modo, o] of Object.entries(MODOS)) {
    const g = msgs.filter((m) => m.label === 'golpe' && m.stage !== 'contato'), l = msgs.filter((m) => m.label !== 'golpe');
    const tp = g.filter((m) => combine(m.text, LOADED, o).level === 'bad').length, fp = l.filter((m) => combine(m.text, LOADED, o).level === 'bad').length;
    const rec = tp / g.length, fpr = fp / l.length, [rl, rh] = wilson(tp, g.length), [fl, fh] = wilson(fp, l.length);
    out.golpes = g.length; out.legitimas = l.length;
    out[modo] = {
      protecao: r4(rec), protecaoIC: [r4(rl), r4(rh)], alarmeFalso: r4(fpr), alarmeFalsoIC: [r4(fl), r4(fh)],
      // PPV: de cada 100 alertas vermelhos, quantos são golpe de verdade, se 1% (ou 0,1%) das mensagens recebidas forem golpe.
      // Usa o limite superior do alarme falso quando nenhum foi observado (0/n não prova 0%).
      ppv1: r4(ppv(rec, fp ? fpr : fh, 0.01)), ppv01: r4(ppv(rec, fp ? fpr : fh, 0.001)),
    };
  }
  return out;
}

// conjuntos que entraram no TREINO do modelo atual não contam no agregado (lidos de web/data/modelo.json)
const TREINO = new Set(modelo.treino?.independentes || []);
const conj = [];
const ind = (f) => JSON.parse(readFileSync(new URL('../web/data/' + f, import.meta.url), 'utf8'));
for (const [nome, f] of [['1º conjunto', 'independente.json'], ['C', 'independente-C.json'], ['D', 'independente-D.json'], ['E', 'independente-E.json'], ['F', 'independente-F.json'], ['G', 'independente-G.json'], ['H', 'independente-H.json'], ['I (desenvolvimento)', 'independente-I.json'], ['J (desenvolvimento)', 'independente-J.json'], ['K (validação do limiar)', 'independente-K.json'], ['P (lacrado)', 'independente-P.json'], ['Q (lacrado)', 'independente-Q.json'], ['R (lacrado)', 'independente-R.json'], ['S (lacrado)', 'independente-S.json'], ['T (lacrado)', 'independente-T.json'], ['U (lacrado)', 'independente-U.json'], ['V (lacrado)', 'independente-V.json'], ['W (lacrado)', 'independente-W.json']])
  if (existsSync(new URL('../web/data/' + f, import.meta.url))) conj.push({ ...medir(nome, ind(f), 'outro autor (modelo de linguagem sem acesso às regras)'), usadoNoTreino: TREINO.has(f) });
conj.push(medir('gerador 16010', generate({ seed: 16010, n: 6000, split: 'heldout', pack: 15 }), 'gerador próprio (lote reservado)'));
const M = ind('messages.json').map((m) => ({ ...m, stage: 'ataque' }));
conj.push(medir('51 originais', M, 'escritas pelo time'));

// agregado dos conjuntos de outros autores
const indep = conj.filter((c) => c.origem.startsWith('outro') && !c.usadoNoTreino && !c.conjunto.includes('desenvolvimento') && !c.conjunto.includes('validação'));
const agg = {};
for (const modo of Object.keys(MODOS)) {
  const tp = indep.reduce((a, c) => a + Math.round(c[modo].protecao * c.golpes), 0), n = indep.reduce((a, c) => a + c.golpes, 0);
  const fp = indep.reduce((a, c) => a + Math.round(c[modo].alarmeFalso * c.legitimas), 0), nl = indep.reduce((a, c) => a + c.legitimas, 0);
  agg[modo] = { protecao: r4(tp / n), protecaoIC: wilson(tp, n).map(r4), alarmeFalso: r4(fp / nl), alarmeFalsoIC: wilson(fp, nl).map(r4), golpes: n, legitimas: nl, ppv1: r4(ppv(tp / n, fp / nl, 0.01)), ppv01: r4(ppv(tp / n, fp / nl, 0.001)) };
}
const out = { geradoEm: new Date().toISOString(), metodo: 'Wilson 95%; PPV = recall·p / (recall·p + alarmeFalso·(1−p)), p = 1% e 0,1%', agregadoOutrosAutores: agg, agregadoInclui: indep.map((c) => c.conjunto), conjuntos: conj };
writeFileSync(new URL('../web/data/saturacao/metricas-ic.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify(agg, null, 1));
console.log('agregado só de testes:', indep.map((c) => c.conjunto).join(', '));
for (const c of conj) console.log(c.conjunto.padEnd(14), c.usadoNoTreino ? 'TREINO' : 'teste ', 'padrão', c.padrao.protecao, c.padrao.protecaoIC.join('–'), 'AF', c.padrao.alarmeFalso, c.padrao.alarmeFalsoIC.join('–'), 'PPV1%', c.padrao.ppv1);
