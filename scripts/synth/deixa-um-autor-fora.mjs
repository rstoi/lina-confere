// Melhoria 2: avaliação "deixa um autor de fora" (leave-one-generator-out). Para cada conjunto independente X, treina o
// modelo SEM X e mede em X. Mostra quanto o desempenho depende de já ter visto o estilo daquele autor.
// Uso: node scripts/synth/deixa-um-autor-fora.mjs  (usa NS=10 sementes do gerador para caber no tempo)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const R = (p) => fileURLToPath(new URL('../../' + p, import.meta.url));
const TODOS = ['C', 'D', 'E', 'F', 'G', 'H', 'L', 'M', 'N'];
copyFileSync(R('web/data/modelo.json'), R('web/data/modelo.backup.json'));
const out = [];
try {
  for (const x of TODOS) {
    const sets = TODOS.filter((y) => y !== x).join(',');
    execFileSync(process.execPath, [R('scripts/synth/modelo-treino.mjs'), '--salvar'], { env: { ...process.env, IND_TODOS: '1', IND_SETS: sets, NS: '10', L2: '0.003', EP: '3', WL: '3' } });
    const res = JSON.parse(execFileSync(process.execPath, [R('scripts/synth/avaliar-independente.mjs'), R(`web/data/independente-${x}.json`)], { encoding: 'utf8' }));
    out.push({ foraDoTreino: x, ...res.padrao }); console.log(x, JSON.stringify(res.padrao));
  }
} finally { copyFileSync(R('web/data/modelo.backup.json'), R('web/data/modelo.json')); }
const g = out.reduce((a, r) => a + Math.round(r.protecao * r.golpes), 0), n = out.reduce((a, r) => a + r.golpes, 0);
const f = out.reduce((a, r) => a + Math.round(r.alarmeFalso * r.legitimas), 0), nl = out.reduce((a, r) => a + r.legitimas, 0);
const res = { metodo: 'treina sem o conjunto X (gerador com 10 sementes + demais conjuntos) e mede em X', porConjunto: out, agregado: { protecao: g / n, alarmeFalso: f / nl, golpes: n, legitimas: nl } };
writeFileSync(R('web/data/saturacao/deixa-um-autor-fora.json'), JSON.stringify(res, null, 2) + '\n');
console.log('AGREGADO', JSON.stringify(res.agregado));
