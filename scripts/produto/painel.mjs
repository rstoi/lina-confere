// Painel do gerente de produto: valor entregue medido SÓ em conjuntos de outros autores que ninguém usou para ajustar nada.
// Lê docs/produto/conjuntos.json; arquivo independente-*.json fora da lista conta como lacrado inédito.
// Grava docs/produto/painel.json e docs/produto/PAINEL.md.
// Uso: node scripts/produto/painel.mjs [--erros]
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { combine } from '../../web/js/core.js';
import { LOADED } from '../synth/msg-rounds.mjs';

const R = (p) => new URL('../../' + p, import.meta.url);
const ler = (p) => JSON.parse(readFileSync(R(p), 'utf8'));
const modelo = ler('web/data/modelo.json');
const situ = ler('docs/produto/conjuntos.json');
const OPTS = { reforcado: true, modelo }; // configuração padrão publicada

function wilson(k, n, z = 1.96) {
  if (!n) return [null, null];
  const p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [Math.max(0, (c - m) / d), Math.min(1, (c + m) / d)];
}
const pct = (x) => (x == null ? '–' : (x * 100).toFixed(1).replace('.', ',') + '%');
const r4 = (x) => (x == null ? null : Math.round(x * 10000) / 10000);

const conhecidos = new Map();
for (const s of ['treino', 'desenvolvimento', 'validacao', 'lacrado']) for (const f of situ[s] || []) conhecidos.set(f, s);
const arquivos = readdirSync(R('web/data')).filter((f) => /^independente(-[A-Z]+)?\.json$/.test(f)).sort();

const conjuntos = [], erros = [];
for (const f of arquivos) {
  const msgs = ler('web/data/' + f), situacao = conhecidos.get(f) || 'lacrado-inedito';
  const g = msgs.filter((m) => m.label === 'golpe' && m.stage !== 'contato'), l = msgs.filter((m) => m.label !== 'golpe');
  const verm = (m) => combine(m.text, LOADED, OPTS).level === 'bad';
  const fn = g.filter((m) => !verm(m)), fp = l.filter(verm);
  conjuntos.push({ arquivo: f, situacao, golpes: g.length, legitimas: l.length, pegos: g.length - fn.length, alarmes: fp.length });
  if (situacao.startsWith('lacrado')) for (const m of [...fn.map((m) => ({ ...m, erro: 'golpe_passou' })), ...fp.map((m) => ({ ...m, erro: 'alarme_falso' }))]) erros.push({ arquivo: f, id: m.id, tipo: m.tipo, erro: m.erro, texto: m.text });
}
const teste = conjuntos.filter((c) => c.situacao.startsWith('lacrado'));
const k = teste.reduce((a, c) => a + c.pegos, 0), n = teste.reduce((a, c) => a + c.golpes, 0);
const fp = teste.reduce((a, c) => a + c.alarmes, 0), nl = teste.reduce((a, c) => a + c.legitimas, 0);
const valor = { protecao: r4(k / n), protecaoIC: wilson(k, n).map(r4), alarmeFalso: r4(fp / nl), alarmeFalsoIC: wilson(fp, nl).map(r4), golpes: n, legitimas: nl };
// De cada 100 alertas vermelhos, quantos são golpe, se 1% das mensagens recebidas forem golpe.
const fpr = fp ? fp / nl : wilson(fp, nl)[1];
valor.ppv1 = r4((valor.protecao * 0.01) / (valor.protecao * 0.01 + fpr * 0.99));
// Erros por tipo de golpe: onde está o próximo ganho.
const porTipo = {};
for (const e of erros) { const t = `${e.erro}:${e.tipo || 'sem_tipo'}`; porTipo[t] = (porTipo[t] || 0) + 1; }

const out = { geradoEm: new Date().toISOString(), configuracao: 'padrão publicado (regras + modelo reforçado)', valorEntregue: valor, conjuntosNoAgregado: teste.map((c) => c.arquivo), errosPorTipo: porTipo, conjuntos };
writeFileSync(R('docs/produto/painel.json'), JSON.stringify(out, null, 2) + '\n');

const md = [
  '# Painel de produto (gerado)', '',
  `Gerado por \`node scripts/produto/painel.mjs\` em ${out.geradoEm}. Não edite à mão.`, '',
  '## Valor entregue (só conjuntos lacrados de outros autores)', '',
  '| Métrica | Valor | IC 95% |', '|---|---|---|',
  `| Golpes pegos | ${k} de ${n} = ${pct(valor.protecao)} | ${pct(valor.protecaoIC[0])} a ${pct(valor.protecaoIC[1])} |`,
  `| Alarme falso | ${fp} de ${nl} = ${pct(valor.alarmeFalso)} | ${pct(valor.alarmeFalsoIC[0])} a ${pct(valor.alarmeFalsoIC[1])} |`,
  `| Alertas vermelhos que são golpe, se 1% das mensagens for golpe | ${pct(valor.ppv1)} | |`, '',
  '## Onde a Lina erra nos lacrados', '',
  '| Erro : tipo | Quantos |', '|---|---|',
  ...Object.entries(porTipo).sort((a, b) => b[1] - a[1]).map(([t, q]) => `| ${t} | ${q} |`), '',
  '## Conjuntos', '',
  '| Arquivo | Situação | Golpes pegos | Alarmes falsos |', '|---|---|---|---|',
  ...conjuntos.map((c) => `| ${c.arquivo} | ${c.situacao} | ${c.pegos}/${c.golpes} | ${c.alarmes}/${c.legitimas} |`), '',
  '> Treino, desenvolvimento e validação aparecem só para referência: não entram no agregado.', '',
].join('\n');
writeFileSync(R('docs/produto/PAINEL.md'), md);
console.log(JSON.stringify(valor), '\nlacrados:', teste.map((c) => c.arquivo).join(', '));
if (process.argv.includes('--erros')) for (const e of erros) console.log(e.erro, e.arquivo, e.tipo, '|', e.texto.slice(0, 140));
