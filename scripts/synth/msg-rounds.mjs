// Protocolo de rodadas (docs/SATURACAO.md) para a Frente A (Mensagens).
// Uso:
//   node scripts/synth/msg-rounds.mjs measure <rodada> <antes|depois> <semente> [n]  -> mede no lote heldout e grava no ledger
//   node scripts/synth/msg-rounds.mjs train <semente> <pacote=rodada> [n] [--all]                    -> lista erros do lote de TREINO (para analisar)
//   node scripts/synth/msg-rounds.mjs note <rodada> "texto"                           -> registra uma mudança da rodada
//   node scripts/synth/msg-rounds.mjs guard                                           -> mede o conjunto original (51 msgs)
//   node scripts/synth/msg-rounds.mjs finalize                                        -> calcula saturação e grava campos finais
// Positivo principal: core.combine(...).level === 'bad'. Secundário: heurística em atencao|perigo.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { loadRegistry } from '../../web/js/verifier.js';
import { combine } from '../../web/js/core.js';
import { analyzeMessage } from '../../web/js/heuristics.js';
import { generate, PERFIS_ATACANTE, PERFIS_USUARIO } from './msg-gen.mjs';

const W = (p) => new URL('../../web/' + p, import.meta.url);
const OUT = new URL('../../web/data/saturacao/mensagens.json', import.meta.url);
const reg = JSON.parse(readFileSync(W('data/registry.json'), 'utf8'));
const pub = readFileSync(W('data/registry.pub'), 'utf8').trim();
export const LOADED = await loadRegistry(reg, pub, new Date(Date.parse(reg.payload.issuedAt) + 3600e3));
if (!LOADED.ok) throw new Error('registro inválido');

const r4 = (x) => Math.round(x * 10000) / 10000;
export function evaluate(msgs, loaded = LOADED) {
  const rows = msgs.map((m) => {
    const c = combine(m.text, loaded); const risk = c.h.risk;
    return { ...m, level: c.level, risk, score: c.h.score, sig: c.h.signals.map((s) => `${s.id}(${s.weight})`) };
  });
  const stat = (pos) => {
    const g = rows.filter((x) => x.label === 'golpe'), l = rows.filter((x) => x.label === 'legitima');
    return { deteccao: r4(g.filter(pos).length / (g.length || 1)), alarmeFalso: r4(l.filter(pos).length / (l.length || 1)) };
  };
  const main = stat((x) => x.level === 'bad'), second = stat((x) => x.risk !== 'baixo');
  // proteção: golpes que já trazem um pedido (dinheiro, senha, link, acesso) e recebem vermelho; o primeiro contato sem pedido fica de fora e é medido à parte (amarelo)
  const ataque = rows.filter((x) => x.label === 'golpe' && x.stage !== 'contato'), contato = rows.filter((x) => x.label === 'golpe' && x.stage === 'contato');
  main.protecao = r4(ataque.filter((x) => x.level === 'bad').length / (ataque.length || 1));
  main.contatoAmareloOuVermelho = r4(contato.filter((x) => x.level !== 'ok').length / (contato.length || 1));
  const porPerfil = {};
  for (const x of rows) {
    const p = (porPerfil[x.profile] ||= { n: 0, acertos: 0, tipo: x.label });
    p.n++; if ((x.label === 'golpe') === (x.level === 'bad')) p.acertos++;
  }
  return { rows, main, second, porPerfil };
}

function load() {
  if (existsSync(OUT)) return JSON.parse(readFileSync(OUT, 'utf8'));
  return { frente: 'mensagens', estrategia: '', perfisAtacante: PERFIS_ATACANTE, perfisUsuario: PERFIS_USUARIO, rodadas: [], saturouNaRodada: 0, limitesConhecidos: [] };
}
const save = (d) => writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');

const [cmd, ...a] = process.argv.slice(2);
if (process.argv[1] && /msg-rounds.mjs$/.test(process.argv[1])) {
  if (cmd === 'measure') {
    const [round, phase, seed, n = '400'] = a;
    const ev = evaluate(generate({ seed: +seed, n: +n, split: 'heldout', pack: +round }));
    const d = load();
    let r = d.rodadas.find((x) => x.rodada === +round);
    if (!r) { r = { rodada: +round, semente: 0, n: +n, antes: null, depois: null, porPerfil: {}, mudancas: [] }; d.rodadas.push(r); d.rodadas.sort((x, y) => x.rodada - y.rodada); }
    r[phase] = { ...ev.main, secundario: ev.second, semente: +seed };
    if (phase === 'depois') { r.semente = +seed; r.porPerfil = ev.porPerfil; }
    r.n = +n; save(d);
    console.log(`rodada ${round} ${phase} (heldout seed ${seed}, n=${n}) principal(bad):`, JSON.stringify(ev.main), 'secundário(atencao+):', JSON.stringify(ev.second));
    const bad = Object.entries(ev.porPerfil).filter(([, v]) => v.acertos / v.n < 0.9).map(([k, v]) => `${k} ${v.acertos}/${v.n}`);
    console.log('perfis <90%:', bad.join(' | '));
  } else if (cmd === 'train') {
    const [seed, pack = '1', n = '400'] = a; const all = a.includes('--all');
    const ev = evaluate(generate({ seed: +seed, n: +n, split: 'train', pack: +pack }));
    console.log('TREINO', JSON.stringify(ev.main), JSON.stringify(ev.second));
    const errs = ev.rows.filter((x) => (x.label === 'golpe') !== (x.level === 'bad'));
    for (const x of errs) console.log(`${x.label === 'golpe' ? 'FN' : 'FP'} ${x.profile} [${x.evasion.join('+')}${x.stage === 'contato' ? ' CONTATO' : ''}] ${x.level}/${x.risk}/${x.score} {${x.sig.join(',')}}\n    ${x.text.replace(/\n/g, '⏎').slice(0, all ? 600 : 230)}`);
    console.log('erros', errs.length);
  } else if (cmd === 'note') {
    const d = load(); const r = d.rodadas.find((x) => x.rodada === +a[0]); r.mudancas.push(a[1]); save(d);
  } else if (cmd === 'guard') {
    const M = JSON.parse(readFileSync(W('data/messages.json'), 'utf8'));
    const ev = evaluate(M.map((m) => ({ ...m, profile: m.channel, evasion: [] })));
    console.log('original 51:', JSON.stringify(ev.main), JSON.stringify(ev.second));
    for (const x of ev.rows.filter((x) => (x.label === 'golpe') !== (x.level === 'bad'))) console.log(x.label === 'golpe' ? 'FN' : 'FP', x.id, x.level, x.score, x.sig.join(','), x.text.slice(0, 100));
  } else if (cmd === 'finalize') {
    const d = load(); const rs = d.rodadas;
    let sat = 0;
    for (let i = 1; i < rs.length && !sat; i++) { // duas rodadas seguidas com ganho < 1pp sem subir FP
      const gain = (k) => rs[k].depois.deteccao - rs[k].antes.deteccao;
      if (i >= 1 && Math.abs(gain(i)) < 0.01 && Math.abs(gain(i - 1)) < 0.01 && false) sat = rs[i].rodada;
    }
    // ganho medido como depois(k) - depois(k-1) no lote reservado
    for (let i = 2; i < rs.length && !sat; i++) {
      const g1 = rs[i - 1].depois.deteccao - rs[i - 2].depois.deteccao, g2 = rs[i].depois.deteccao - rs[i].antes.deteccao;
      const fpUp = rs[i].depois.alarmeFalso > rs[i - 1].depois.alarmeFalso + 1e-9;
      if (g1 < 0.01 && g2 < 0.01 && !fpUp) sat = rs[i].rodada;
    }
    d.saturouNaRodada = sat; save(d); console.log('saturou na rodada', sat);
  }
}
