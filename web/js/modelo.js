// Segundo detector da Lina: regressão logística simples sobre palavras e pares de palavras.
// Funciona no navegador e no Node. Os pesos (web/data/modelo.json) vêm de scripts/synth/modelo-treino.mjs.
import { normalizeText } from './heuristics.js';

export function tokens(text) {
  const t = normalizeText(String(text ?? '')).text.toLowerCase()
    .replace(/https?:\/\/\S+/g, ' _url_ ').replace(/r\$ ?[\d.,]+|\b\d[\d.,]*\b/g, ' _num_ ')
    .replace(/[^a-z_ ]+/g, ' ');
  const w = t.split(/\s+/).filter((x) => x.length > 1);
  const out = [...w];
  for (let i = 0; i + 1 < w.length; i++) out.push(w[i] + '|' + w[i + 1]);
  return out;
}

export function probGolpe(text, modelo) {
  if (!modelo?.pesos) return null;
  let z = modelo.vies || 0;
  for (const f of new Set(tokens(text))) z += modelo.pesos[f] || 0;
  return 1 / (1 + Math.exp(-z));
}
