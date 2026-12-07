// Núcleo da decisão da Lina (compartilhado pela demo, pelos slides e pelos testes).
import { verifyItem } from './verifier.js';
import { analyzeMessage } from './heuristics.js';
import { probGolpe } from './modelo.js';

// Proteção reforçada (opcional, ligada pela pessoa ou pela família): um detector estatístico extra que pega mais golpes
// escritos de jeitos novos, ao custo de um pouco de alarme falso. Limiar escolhido na validação (16002) e medido num lote
// inédito: em seis lotes novos (16010–16015) a proteção ficou entre 99,41% e 99,69%, com 1,1–1,3% de alarme falso
// (só regras: ~96% e 0%). Ver docs/SATURACAO.md.
// O limiar depende do que as regras já viram: com algum sinal (atenção) basta 0,3; sem nenhum sinal, exige 0,6.
// Escolhido no conjunto K (validação) para buscar 99%; medido uma vez no lacrado P: 100/100 golpes, 1/100 alarme falso.
export const LIMIAR_REFORCADO = { comSinal: 0.3, semSinal: 0.6 };

export function looksLikeSingleItem(text) {
  const t = text.trim();
  return t.length < 120 && !/\s{1,}\S+\s+\S+\s+\S+/.test(t); // até ~3 palavras
}

export function combine(text, loaded, opts = {}) {

  const single = looksLikeSingleItem(text);
  const h = analyzeMessage(text, loaded);
  const ex = h.extracted || {};
  const tokens = [...(ex.urls || []), ...(ex.wallets || []), ...(ex.phones || []), ...(ex.codes || []), ...(ex.emails || []), ...(ex.handles || [])];
  if (single && !tokens.length) tokens.push(text.trim());
  const seen = new Set();
  const items = tokens.filter((t) => (seen.has(t) ? false : seen.add(t))).map((t) => ({ input: t, r: verifyItem(t, loaded, new Date()) }));

  const anyRevoked = items.some((i) => i.r.verdict === 'revogado');
  const anyLook = items.some((i) => i.r.lookalikeOf);
  const anyUnknown = items.some((i) => i.r.verdict === 'nao_reconhecido');
  const anyUnconf = items.some((i) => i.r.verdict === 'nao_confirmavel') || loaded?.status !== 'valido';
  const allOfficial = items.length > 0 && items.every((i) => i.r.verdict === 'oficial');

  let level, title, lead, pose;
  if (anyRevoked || anyLook || h.risk === 'perigo') {
    level = 'bad'; pose = 'lina-alerta.png';
    title = 'Pare! Isto tem cara de golpe.';
    const expired = items.find((i) => i.r.expired);
    lead = expired ? 'Este código de sessão já VENCEU. Um assessor de verdade gera um código novo na hora; se a pessoa insistir no código velho, desligue.' : anyLook ? 'Tem um endereço que IMITA um canal oficial da Glina, mas não é ele.' : anyRevoked ? 'Um item desta mensagem foi oficial um dia, mas foi REVOGADO.' : 'A mensagem usa truques que golpistas usam muito.';
  } else if (anyUnconf && !allOfficial) {
    level = 'neutral'; pose = 'lina-pensando.png';
    title = 'Não consigo confirmar agora.';
    lead = 'A lista oficial não pôde ser verificada (assinatura não confere ou lista vencida). Por segurança, a Lina não dá selo nenhum.';
  } else if (allOfficial && h.risk === 'baixo') {
    level = 'ok'; pose = 'lina-comemorando.png';
    title = 'Reconhecido no registro oficial.';
    lead = 'O que você colou corresponde a canais oficiais da Glina nesta lista assinada. Mesmo assim, nunca passe senha ou código por mensagem.';
  } else if (anyUnknown || h.risk === 'atencao' || !items.length) {
    level = 'warn'; pose = 'lina-pensando.png';
    title = items.length ? 'Não reconhecido neste registro.' : 'Atenção antes de agir.';
    lead = items.length ? '“Não reconhecido” não quer dizer “golpe comprovado”: quer dizer que não está na lista oficial. Confirme pelo canal oficial antes de qualquer coisa.' : 'Não achei link, telefone ou carteira para conferir, mas a mensagem tem sinais que pedem cuidado.';
  } else {
    level = 'ok'; pose = 'lina-explicando.png';
    title = 'Sem sinais fortes de golpe.'; lead = 'Mesmo assim, confirme sempre pelos canais oficiais.';
  }
  if (allOfficial && h.risk !== 'baixo' && level !== 'bad') { level = 'warn'; title = 'Canal oficial, mas com pedido estranho.'; lead = 'O canal consta no registro, mas a mensagem tem sinais de pressão. Confirme ligando para o número oficial.'; }
  let reforcado = null;
  if (opts.reforcado && opts.modelo && level !== 'bad' && !allOfficial && !h.signals.some((s) => s.id === 'verificacao_feita')) {
    const p = probGolpe(text, opts.modelo);
    const lim = opts.limiar ?? (h.risk !== 'baixo' ? LIMIAR_REFORCADO.comSinal : LIMIAR_REFORCADO.semSinal);
    if (p != null && p > lim) {
      reforcado = { p };
      level = 'bad'; pose = 'lina-alerta.png';
      title = 'Pare! A proteção reforçada achou cara de golpe.';
      lead = 'O jeito como esta mensagem foi escrita se parece muito com golpes conhecidos. Pode ser alarme falso: nos nossos testes, isso acontece em cerca de 1 em cada 25 mensagens normais, mais em conversas de família sobre dinheiro. Não precisa entrar em pânico: só não pague, não clique e não passe dados antes de confirmar pelo canal oficial ou com alguém de confiança.';
    }
  }
  return { level, title, lead, pose, h, items, loaded, reforcado };
}
