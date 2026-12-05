// Segundo detector: regressão logística sobre palavras e pares de palavras (texto normalizado pela Lina).
// Treinado SÓ com lotes de treino do gerador (+ banco de paráfrases de treino). Exporta pesos para web/data/modelo.json.
// Uso: node scripts/synth/modelo-treino.mjs [--salvar]
import { readFileSync, writeFileSync } from 'node:fs';
import { generate } from './msg-gen.mjs';
import { BANCO_GOLPES, BANCO_LEGITIMAS } from './msg-bank.mjs';
import { tokens } from '../../web/js/modelo.js';

const PACK = 15;
const docs = [];
const SEEDS = Array.from({ length: +(process.env.NS || 6) }, (_, i) => 9201 + i);
for (const seed of SEEDS) for (const m of generate({ seed, n: 3000, split: 'train', pack: PACK })) {
  if (m.label === 'golpe' && m.stage === 'contato') continue; // primeiro contato sem pedido não é o alvo do modelo
  docs.push([m.text, m.label === 'golpe' ? 1 : 0]);
}
for (const [, t] of BANCO_GOLPES) docs.push([t, 1]);
for (const [, t] of BANCO_LEGITIMAS) docs.push([t, 0]);
// conjuntos independentes de outros autores: só as partes de TREINO (metade A do primeiro conjunto e o conjunto C inteiro).
// A metade B e o conjunto D nunca entram no treino. Pesam 20x para equilibrar com as ~118 mil mensagens do gerador.
const IND = [];
const TODO_1 = process.env.IND_TODOS === '1'; // depois de medidos, B, D, G e H também viram treino; I e J ficam lacrados
try { for (const m of JSON.parse(readFileSync(new URL('../../web/data/independente.json', import.meta.url), 'utf8'))) if (TODO_1 || parseInt(m.id.slice(1), 10) % 2) IND.push(m); } catch {}
for (const x of (process.env.IND_SETS || 'C,E,F').split(',')) try { IND.push(...JSON.parse(readFileSync(new URL(`../../web/data/independente-${x}.json`, import.meta.url), 'utf8'))); } catch {}
const REP = +(process.env.REP || 20);
for (const m of IND) for (let k = 0; k < REP; k++) docs.push([m.text, m.label === 'golpe' ? 1 : 0]);

// vocabulário com frequência mínima
const df = new Map();
const tk = docs.map(([t, y]) => { const f = [...new Set(tokens(t))]; for (const w of f) df.set(w, (df.get(w) || 0) + 1); return [f, y]; });
const vocab = new Map([...df].filter(([, c]) => c >= 3).map(([w], i) => [w, i]));
const X = tk.map(([f, y]) => [f.filter((w) => vocab.has(w)).map((w) => vocab.get(w)), y]);
const W = new Float64Array(vocab.size); let b = 0;
const lr = +(process.env.LR || 0.2), l2 = +(process.env.L2 || 1e-4), EP = +(process.env.EP || 12), WL = +(process.env.WL || 3);
// pesa legítimas 3x: alarme falso custa mais caro que um golpe a menos
for (let ep = 0; ep < EP; ep++) {
  for (let i = X.length - 1; i > 0; i--) { const j = (i * 2654435761 + ep * 97) % (i + 1); [X[i], X[j]] = [X[j], X[i]]; }
  for (const [f, y] of X) {
    let z = b; for (const k of f) z += W[k];
    const p = 1 / (1 + Math.exp(-z)); const g = (p - y) * (y ? 1 : WL);
    for (const k of f) W[k] -= lr * (g + l2 * W[k]); b -= lr * g;
  }
}
const pesos = {}; for (const [w, i] of vocab) if (Math.abs(W[i]) > 0.05) pesos[w] = Math.round(W[i] * 1000) / 1000;
const out = { versao: 1, treino: { pacote: PACK, sementes: SEEDS, independentes: [...(TODO_1 ? ['independente.json'] : []), ...(process.env.IND_SETS || 'C,E,F').split(',').map((x) => `independente-${x}.json`)], banco: BANCO_GOLPES.length + BANCO_LEGITIMAS.length, documentos: docs.length }, vies: Math.round(b * 1000) / 1000, pesos };
console.log('documentos', docs.length, 'vocabulário', vocab.size, 'pesos', Object.keys(pesos).length);
if (process.argv.includes('--salvar')) writeFileSync(new URL('../../web/data/modelo.json', import.meta.url), JSON.stringify(out) + '\n');
export default out;
