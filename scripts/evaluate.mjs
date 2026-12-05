// Avalia heurísticas + verificador no dataset rotulado -> web/data/eval-results.json
// "Sinalizada" = risco atencao ou perigo. Também reporta a variante estrita (só perigo).
import { readFileSync, writeFileSync } from 'node:fs';
import { loadRegistry } from '../web/js/verifier.js';
import { analyzeMessage } from '../web/js/heuristics.js';

const pub = readFileSync('web/data/registry.pub', 'utf8').trim();
const reg = JSON.parse(readFileSync('web/data/registry.json', 'utf8'));
const msgs = JSON.parse(readFileSync('web/data/messages.json', 'utf8'));
const loaded = await loadRegistry(reg, pub, new Date(Date.parse(reg.payload.issuedAt) + 3600e3));
if (!loaded.ok) throw new Error('registro inválido: ' + loaded.status);

function metrics(pred) { // pred(m,r) => true se previu golpe
  let tp = 0, fp = 0, tn = 0, fn = 0;
  for (const p of preds) { const y = p.label === 'golpe', h = pred(p); if (y && h) tp++; else if (!y && h) fp++; else if (!y && !h) tn++; else fn++; }
  const r = (x) => Math.round(x * 1000) / 1000, n = tp + fp + tn + fn;
  return { confusion: { tp, fp, tn, fn }, accuracy: r((tp + tn) / n), precision: r(tp / ((tp + fp) || 1)), recall: r(tp / ((tp + fn) || 1)), falsePositiveRate: r(fp / ((fp + tn) || 1)) };
}
const preds = msgs.map((m) => { const a = analyzeMessage(m.text, loaded); return { id: m.id, label: m.label, channel: m.channel, risk: a.risk, score: a.score, signals: a.signals.map((s) => `${s.id}(${s.weight})`) }; });
const flagged = metrics((p) => p.risk !== 'baixo');
const strict = metrics((p) => p.risk === 'perigo');
const errors = preds.filter((p) => (p.label === 'golpe') !== (p.risk !== 'baixo')).map((p) => ({ ...p, type: p.label === 'golpe' ? 'falso_negativo' : 'falso_positivo', text: msgs.find((m) => m.id === p.id).text }));
const out = { generatedAt: new Date().toISOString(), registryVersion: loaded.registry.version, total: msgs.length, positiveRule: 'risco atencao ou perigo = previsto golpe', metrics: flagged, metricsStrictPerigoOnly: strict, errors, predictions: preds };
writeFileSync('web/data/eval-results.json', JSON.stringify(out, null, 2) + '\n');
console.log('Total', msgs.length, '| sinalizar (atencao+perigo):', JSON.stringify(flagged));
console.log('Só perigo:', JSON.stringify(strict));
for (const e of errors) console.log(`${e.type} ${e.id} risk=${e.risk} score=${e.score} [${e.signals.join(', ')}]\n   ${e.text.slice(0, 110)}`);
