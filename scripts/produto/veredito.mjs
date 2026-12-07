// Mostra o que a pessoa VÊ quando cola uma mensagem na Lina (título, explicação e sinais), sem o resto da interface.
// Usado pelos usuários sintéticos para avaliar compreensão e confiança.
// Uso: node scripts/produto/veredito.mjs "texto da mensagem"   |   echo "texto" | node scripts/produto/veredito.mjs
import { readFileSync } from 'node:fs';
import { combine } from '../../web/js/core.js';
import { LOADED } from '../synth/msg-rounds.mjs';

const modelo = JSON.parse(readFileSync(new URL('../../web/data/modelo.json', import.meta.url), 'utf8'));
const texto = process.argv.slice(2).join(' ') || readFileSync(0, 'utf8');
const c = combine(texto.trim(), LOADED, { reforcado: true, modelo });
const COR = { bad: 'VERMELHO', warn: 'AMARELO', ok: 'VERDE', neutral: 'CINZA' };
console.log(`Cor: ${COR[c.level] || c.level}\nTítulo: ${c.title}\nExplicação: ${c.lead}`);
const sinais = c.h.signals.map((s) => s.label || s.text || s.id).filter(Boolean);
if (sinais.length) console.log('Sinais mostrados:\n- ' + sinais.join('\n- '));
for (const i of c.items) console.log(`Item conferido: ${i.input} → ${i.r.verdict}${i.r.lookalikeOf ? ` (imita ${i.r.lookalikeOf})` : ''}`);
