// Mostra como o banco de paráfrases de treino (msg-bank.mjs) é classificado.
import { combine } from '../../web/js/core.js';
import { LOADED } from './msg-rounds.mjs';
import { BANCO_GOLPES, BANCO_LEGITIMAS } from './msg-bank.mjs';
let okG = 0, okL = 0;
for (const [p, t] of BANCO_GOLPES) { const c = combine(t, LOADED); if (c.level === 'bad') okG++; else console.log('FN', p, c.level, c.h.score, c.h.signals.map((s) => s.id + '(' + s.weight + ')').join(','), '\n   ', t); }
for (const [p, t] of BANCO_LEGITIMAS) { const c = combine(t, LOADED); if (c.level !== 'bad') okL++; else console.log('FP', p, c.level, c.h.score, c.h.signals.map((s) => s.id + '(' + s.weight + ')').join(','), '\n   ', t); }
console.log(`golpes vermelhos ${okG}/${BANCO_GOLPES.length} | legítimas sem vermelho ${okL}/${BANCO_LEGITIMAS.length}`);
