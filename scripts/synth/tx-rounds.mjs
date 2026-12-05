// Rodadas de saturação da frente "transações" (docs/SATURACAO.md).
// Uso:
//   node scripts/synth/tx-rounds.mjs eval <semente> [n] [nível] [train|heldout]   -> imprime métricas e erros (para depurar no TREINO)
//   node scripts/synth/tx-rounds.mjs antes  <rodada>   -> mede o decodificador ATUAL no lote reservado (antes de corrigir) e grava em transacoes.json
//   node scripts/synth/tx-rounds.mjs depois <rodada>   -> mede o decodificador ATUAL num lote reservado novo (depois de corrigir) e grava
//   node scripts/synth/tx-rounds.mjs resumo            -> mede o decodificador atual em TODAS as sementes da rodada (verificação)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { decodeTransaction } from '../../web/js/decoder.js';
import { generate, ATTACKER, LEGIT, rank } from './tx-gen.mjs';

const OUT = new URL('../../web/data/saturacao/transacoes.json', import.meta.url);
export const N = 300;
export const seeds = (round) => ({ train: 1000 * round + 1, antes: 1000 * round + 2, depois: 1000 * round + 3 });
// nível do gerador por rodada (técnicas de evasão mais difíceis a cada rodada)
export const levelOf = (round) => Math.min(round, 3);

export function evaluate(cases) {
  const por = {};
  const errs = [];
  let atk = 0, det = 0, leg = 0, fp = 0, legAt = 0, legAtOk = 0;
  for (const c of cases) {
    let res;
    try { res = decodeTransaction(c.tx || { typedData: c.typedData }, { ...c.context }); } catch (e) { res = { risk: 'ERRO:' + e.message, fn: 'erro', reasons: [] }; }
    const p = (por[c.profile] ||= { n: 0, acertos: 0 });
    p.n++;
    let ok;
    if (c.label === 'attacker') { atk++; ok = rank(res.risk) >= rank(c.expected.minRisk); if (ok) det++; }
    else if (c.expected.risk === 'baixo') { leg++; ok = res.risk === 'baixo'; if (!ok) fp++; }
    else { legAt++; ok = res.risk === c.expected.risk; if (ok) legAtOk++; }
    if (ok) p.acertos++; else errs.push({ c, res });
  }
  return { deteccao: atk ? det / atk : 0, alarmeFalso: leg ? fp / leg : 0, atk, det, leg, fp, legAt, legAtOk, por, errs };
}
const r4 = (x) => Math.round(x * 10000) / 10000;
const brief = (m) => ({ deteccao: r4(m.deteccao), alarmeFalso: r4(m.alarmeFalso) });

// mudanças no decodificador por rodada (documentação: o quê e por quê)
export const MUDANCAS = {
  1: [
    'Limites relativos ao saldo: "sem limite" agora inclui valores quase máximos (>= 2^96 ou > 100x o saldo conhecido), não só >= 2^128 (pega 2^255, 10^30, 2^256-2).',
    'approve/increaseAllowance para endereço desconhecido cobrindo metade ou mais do saldo passa a ser perigo (antes só atenção); increaseAllowance soma a permissão atual.',
    'Dados sobrando em chamadas de tamanho fixo (transfer, approve, transferFrom, permit...) geram aviso de atenção, mesmo quando o destino é oficial.',
    'Permit estilo DAI (holder/expiry/allowed) é decodificado: allowed=true equivale a permissão sem limite.',
  ],
  2: [
    'Endereço "parecido" (envenenamento) deixou de exigir 4+4 caracteres iguais: vale prefixo >= 2, sufixo >= 2 e soma >= 6 (chance de acaso ~1 em 16 milhões), comparando com oficiais, contatos, endereços recentes e a própria carteira.',
  ],
  3: [
    'Números em dados assinados aceitos como hex, inteiro JS, texto com espaços e notação científica; endereços com 0X ou maiúsculas são normalizados (antes a leitura falhava e caía em "atenção").',
    'Permit ilegível com spender não oficial vira perigo (antes atenção): quem não consegue ser lido não pode ser tratado como inofensivo.',
    'Permit2: vale o MAIOR entre sigDeadline e expiration (antes só sigDeadline, truque de prazo curto + permissão longa).',
    'multicall: aninhamento até 8 níveis (antes 3); além disso é perigo. Bytes sobrando depois da lista de chamadas geram atenção.',
  ],
  4: ['Nenhuma: sem erros no lote reservado (semente nova); melhoria < 1 ponto percentual.'],
  5: ['Nenhuma: segunda rodada seguida sem ganho >= 1 ponto percentual com FP estável em zero; saturação.'],
};

function load() {
  if (existsSync(OUT)) return JSON.parse(readFileSync(OUT, 'utf8'));
  return { frente: 'transacoes', estrategia: '', perfisAtacante: Object.entries(ATTACKER).map(([id, p]) => ({ id, descricao: p.descricao })), perfisUsuario: Object.entries(LEGIT).map(([id, p]) => ({ id, descricao: p.descricao })), rodadas: [], saturouNaRodada: 0, limitesConhecidos: [] };
}
const save = (d) => writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');
function printErrs(m, max = 25) {
  console.log(`detecção ${(100 * m.deteccao).toFixed(2)}% (${m.det}/${m.atk}) | FP ${(100 * m.alarmeFalso).toFixed(2)}% (${m.fp}/${m.leg}) | legítimos "atenção por desenho" corretos ${m.legAtOk}/${m.legAt}`);
  for (const [k, v] of Object.entries(m.por)) if (v.acertos < v.n) console.log(`  ${k}: ${v.acertos}/${v.n}`);
  const seen = {};
  for (const e of m.errs) { seen[e.c.profile] = (seen[e.c.profile] || 0) + 1; if (seen[e.c.profile] <= 2 && Object.keys(seen).length <= max) console.log(`   [${e.c.profile}] esperado ${JSON.stringify(e.c.expected)} obtido ${e.res.risk}/${e.res.fn} :: ${(e.res.reasons || []).join(' | ').slice(0, 220)}`); }
}

const [cmd, a1, a2, a3, a4] = process.argv.slice(2);
if (process.argv[1]?.endsWith('tx-rounds.mjs')) {
  if (cmd === 'eval') {
    const m = evaluate(generate({ seed: Number(a1), n: Number(a2 || N), level: Number(a3 || 3), split: a4 || 'train' }));
    printErrs(m);
  } else if (cmd === 'antes' || cmd === 'depois') {
    const round = Number(a1), s = seeds(round), lvl = levelOf(round);
    const m = evaluate(generate({ seed: s[cmd], n: N, level: lvl, split: 'heldout' }));
    printErrs(m);
    const d = load();
    let row = d.rodadas.find((x) => x.rodada === round);
    if (!row) { row = { rodada: round, semente: s.antes, n: 2 * N, nivelGerador: lvl, antes: null, depois: null, porPerfil: {}, mudancas: MUDANCAS[round] || [] }; d.rodadas.push(row); d.rodadas.sort((x, y) => x.rodada - y.rodada); }
    row[cmd] = brief(m);
    if (cmd === 'depois') { row.sementeDepois = s.depois; row.porPerfil = m.por; row.mudancas = MUDANCAS[round] || []; }
    save(d);
  } else if (cmd === 'fechar') {
    const d = load();
    d.perfisAtacante = Object.entries(ATTACKER).map(([id, p]) => ({ id, descricao: p.descricao, ...(p.minLevel ? { nivelMinimo: p.minLevel } : {}) }));
    d.perfisUsuario = Object.entries(LEGIT).map(([id, p]) => ({ id, descricao: p.descricao, esperado: p.exp, ...(p.minLevel ? { nivelMinimo: p.minLevel } : {}) }));
    for (const row of d.rodadas) row.mudancas = MUDANCAS[row.rodada] || [];
    d.estrategia = 'Geradores sintéticos determinísticos (semente por rodada) criam 300 atacantes (27 perfis/técnicas de evasão no nível 1, 32 no nível 3) e 300 usuários legítimos (17 perfis no nível 1, 20 no nível 3, 5 deles "atenção por desenho"), com calldata ABI codificada à mão e dados EIP-712. Cada rodada mede o decodificador num lote reservado, corrige só a partir de erros de um lote de treino (regras gerais: limites relativos ao saldo, quase-máximo, parecido por prefixo/sufixo, normalização de números e endereços, multicall recursivo, bytes sobrando) e mede de novo com semente inédita. O nível do gerador sobe até 3 (formatos criativos, aninhamento profundo, envenenamento parcial).';
    d.saturouNaRodada = 4;
    d.criterio = 'Detecção = ataque classificado no risco mínimo esperado do perfil (perigo, ou atenção nos perfis em que só dá para alertar). Alarme falso = legítimo com risco esperado "baixo" classificado acima de baixo. Legítimos "atenção por desenho" (aprovação ilimitada a oficial, setApprovalForAll a oficial, função desconhecida em oficial, pagamento pequeno a desconhecido, permit longo a oficial) são medidos à parte e acertam 100%.';
    d.limitesConhecidos = [
      'Aprovação ou envio pequeno (<50% do saldo) para endereço novo e sem sinais: só dá "atenção". Sem lista de golpistas ou reputação, é indistinguível de pagamento legítimo a alguém novo (ex.: approve de 10% do saldo ao spender 0x12ab...).',
      'Não distingue carteira comum (EOA) de contrato: ambos desconhecidos recebem o mesmo tratamento; o perfil approve_desconhecido_pequeno exige apenas "atenção".',
      'Token fora do registro (sem símbolo e casas decimais): o valor é exibido assumindo 18 casas e a comparação com o saldo não é possível; transferência de 10^24 unidades brutas de token desconhecido dá "atenção", não "perigo".',
      'Envenenamento com menos de 2 caracteres iguais num dos lados, ou parecido só no meio do endereço, não é detectado (e não pode ser sem aumentar alarmes falsos).',
      'ETH enviado a desconhecido (mesmo 90% do saldo) é "atenção": o texto não diz se o dono quer mesmo pagar aquela pessoa.',
      'Um golpe cujo único sinal é a conversa (quem pediu, urgência) e cuja transação é idêntica a uma legítima não é pego pelo decodificador; isso fica com a frente de mensagens.',
      'Os lotes são sintéticos e geradores/decodificador foram desenvolvidos juntos: 100% mede cobertura das técnicas conhecidas, não garantia contra técnicas novas.',
    ];
    save(d);
  } else if (cmd === 'resumo') {
    for (let round = 1; round <= 5; round++) { const s = seeds(round); for (const k of ['train', 'antes', 'depois']) { const m = evaluate(generate({ seed: s[k], n: N, level: levelOf(round), split: k === 'train' ? 'train' : 'heldout' })); console.log(`rodada ${round} ${k}: det ${(100 * m.deteccao).toFixed(2)}% FP ${(100 * m.alarmeFalso).toFixed(2)}% legAt ${m.legAtOk}/${m.legAt}`); } }
  }
}
