// Rodadas de saturação da Frente B (Identificadores). Uso:
//   node scripts/synth/id-rounds.mjs                       lista treino + reservado de cada rodada (diagnóstico)
//   node scripts/synth/id-rounds.mjs --errors <rodada>     mostra os erros do lote de TREINO da rodada
//   node scripts/synth/id-rounds.mjs --record <rodada> antes|depois [--verifier caminho.js] [--mudancas "a|b|c"]
//        mede o verificador (o atual, ou o indicado) no lote reservado da rodada e grava em
//        web/data/saturacao/identificadores.json (sem reescrever o que já foi gravado em outros campos).
//   node scripts/synth/id-rounds.mjs --finalize            calcula a rodada de saturação e grava os limites conhecidos
// Protocolo (docs/SATURACAO.md): reservado "antes" (semente A) -> corrigir com erros do TREINO (semente T, outro
// gerador de dados) -> reservado "depois" (semente B inédita). Nunca se ajusta nada olhando o reservado.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { generate, PERFIS_ATAQUE, PERFIS_USUARIO } from './id-gen.mjs';

const OUT = new URL('../../web/data/saturacao/identificadores.json', import.meta.url);
const rd = (f) => JSON.parse(readFileSync(new URL('../../web/data/' + f, import.meta.url), 'utf8'));
const pub = readFileSync(new URL('../../web/data/registry.pub', import.meta.url), 'utf8').trim();

/** Rodadas: semente do reservado "antes", do treino, e do reservado "depois" (todas distintas). */
export const ROUNDS = [
  { rodada: 1, antes: 101, treino: 1101, depois: 201, n: 400 },
  { rodada: 2, antes: 301, treino: 1301, depois: 401, n: 400 },
  { rodada: 3, antes: 501, treino: 1501, depois: 601, n: 400 },
  { rodada: 4, antes: 701, treino: 1701, depois: 801, n: 400 },
  { rodada: 5, antes: 901, treino: 1901, depois: 1001, n: 400 },
];

export async function loadForSynth(verifierPath) {
  const V = await import(verifierPath || '../../web/js/verifier.js');
  const reg = rd('registry.json');
  const now = new Date(Date.parse(reg.payload.issuedAt) + 3600e3);
  return { V, loaded: await V.loadRegistry(reg, pub, now), now };
}

/** Definição de "pegou"/"acertou" por tipo de expectativa (ver id-gen.mjs). */
export function judge(c, r) {
  switch (c.expect) {
    case 'red': return r.verdict === 'revogado' || (r.verdict === 'nao_reconhecido' && !!r.lookalikeOf);
    case 'flag': return r.verdict !== 'oficial' && r.shortener === true;
    case 'oficial': return r.verdict === 'oficial';
    case 'notred': return r.verdict !== 'oficial' && r.verdict !== 'revogado' && !r.lookalikeOf;
    default: return false;
  }
}

export function evaluate(cases, ctx) {
  const por = {}, erros = []; let a = 0, aOk = 0, l = 0, lOk = 0;
  for (const c of cases) {
    const r = ctx.V.verifyItem(c.input, ctx.loaded, ctx.now); const ok = judge(c, r);
    const p = (por[c.profile] ||= { n: 0, acertos: 0 }); p.n++; if (ok) p.acertos++;
    if (c.side === 'atacante') { a++; if (ok) aOk++; } else { l++; if (ok) lOk++; }
    if (!ok) erros.push({ ...c, verdict: r.verdict, lookalikeOf: r.lookalikeOf, shortener: r.shortener });
  }
  return { deteccao: a ? aOk / a : 0, alarmeFalso: l ? (l - lOk) / l : 0, porPerfil: por, erros, nAtacantes: a, nLegitimos: l };
}

export async function measure({ seed, n = 400, split, verifierPath }) {
  return evaluate(generate({ seed, n, split }), await loadForSynth(verifierPath));
}

const r4 = (x) => Math.round(x * 10000) / 10000;
const load = () => (existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {
  frente: 'identificadores',
  estrategia: 'Gerador sintético com semente (scripts/synth/id-gen.mjs) cria atacantes (typosquatting estilo dnstwist, homóglifos, punycode, truques de subdomínio/@/caminho/%2e, palavras novas com a marca, encurtadores, itens revogados, envenenamento de carteira, telefone/e-mail/perfil falsos) e usuários legítimos (os mesmos itens oficiais digitados de formas diferentes, mais terceiros inocentes). Em cada rodada mede-se o verificador num lote reservado (antes), corrige-se só com erros de um lote de treino, e mede-se de novo num lote reservado com semente inédita (depois). "Detecção" = atacante vira vermelho (revogado, ou não reconhecido com lookalikeOf; encurtador conta se marcado como encurtador). "Alarme falso" = usuário legítimo que não sai como oficial, ou terceiro inocente que sai vermelho.',
  perfisAtacante: Object.entries(PERFIS_ATAQUE).map(([id, descricao]) => ({ id, descricao })),
  perfisUsuario: Object.entries(PERFIS_USUARIO).map(([id, descricao]) => ({ id, descricao })),
  rodadas: [], saturouNaRodada: 0, limitesConhecidos: [],
});
const save = (j) => writeFileSync(OUT, JSON.stringify(j, null, 2) + '\n');

if (process.argv[1] && process.argv[1].endsWith('id-rounds.mjs')) {
  const a = process.argv.slice(2), opt = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined);
  const pct = (x) => (x * 100).toFixed(1) + '%';
  if (a.includes('--record')) {
    const R = ROUNDS.find((x) => x.rodada === Number(opt('--record'))), fase = a[a.indexOf('--record') + 2];
    const vp = opt('--verifier');
    const m = await measure({ seed: fase === 'antes' ? R.antes : R.depois, n: R.n, split: 'heldout', verifierPath: vp });
    const j = load(); let row = j.rodadas.find((x) => x.rodada === R.rodada);
    if (!row) { row = { rodada: R.rodada, semente: R.depois, n: R.n, antes: null, depois: null, porPerfil: {}, mudancas: [] }; j.rodadas.push(row); j.rodadas.sort((x, y) => x.rodada - y.rodada); }
    row[fase] = { deteccao: r4(m.deteccao), alarmeFalso: r4(m.alarmeFalso) };
    row.sementes = { antes: R.antes, treino: R.treino, depois: R.depois };
    if (fase === 'depois') { row.porPerfil = m.porPerfil; row.errosDepois = m.erros.slice(0, 12).map((e) => ({ perfil: e.profile, entrada: e.input.trim(), veredito: e.verdict })); }
    if (opt('--mudancas')) row.mudancas = opt('--mudancas').split('|');
    save(j); console.log('rodada', R.rodada, fase, 'detecção', pct(m.deteccao), 'alarme falso', pct(m.alarmeFalso), 'erros', m.erros.length);
  } else if (a.includes('--errors')) {
    const R = ROUNDS.find((x) => x.rodada === Number(opt('--errors')));
    const m = await measure({ seed: R.treino, n: R.n, split: 'train' });
    console.log('treino r' + R.rodada, 'detecção', pct(m.deteccao), 'alarme falso', pct(m.alarmeFalso));
    for (const e of m.erros) console.log('  ', e.profile, JSON.stringify(e.input), '=>', e.verdict, e.lookalikeOf || '');
    console.log('por perfil com erro:', Object.entries(m.porPerfil).filter(([, v]) => v.acertos < v.n).map(([k, v]) => `${k} ${v.acertos}/${v.n}`).join(', '));
  } else if (a.includes('--finalize')) {
    const j = load(); const set = opt('--saturou'); if (set) j.saturouNaRodada = Number(set);
    if (opt('--limites')) j.limitesConhecidos = opt('--limites').split('|');
    save(j); console.log('ok');
  } else {
    for (const R of ROUNDS) {
      const tr = await measure({ seed: R.treino, n: R.n, split: 'train' }), ho = await measure({ seed: R.antes, n: R.n, split: 'heldout' });
      console.log('rodada', R.rodada, 'treino', pct(tr.deteccao), pct(tr.alarmeFalso), tr.erros.length, '| reservado', pct(ho.deteccao), pct(ho.alarmeFalso), ho.erros.length);
    }
  }
}
