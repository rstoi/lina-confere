// Lina Confere — análise de mensagens suspeitas (pt-BR). Roda no navegador e no Node, sem DOM.
// Não é prova de golpe: é um conjunto de sinais com peso, explicados em linguagem simples.
import { verifyItem, parseHost } from './verifier.js';

const SHORT = /(^|\.)(bit\.ly|tinyurl\.com|t\.co|cutt\.ly|is\.gd|goo\.gl|rb\.gy|shorturl\.at|ow\.ly|tiny\.cc|encurta\.example|short\.example)$/i;

// ---------- extração ----------
export function extractEntities(text) {
  const t = String(text || '');
  const clean = (u) => u.replace(/[).,;:!?'"]+$/g, '');
  const urls = [...new Set([...t.matchAll(/(?<![@\w.\-\/])(?:https?:\/\/[^\s<>"']+|(?:www\.)?[a-z0-9\-]+(?:\.[a-z0-9\-]+)*\.(?:example|com|net|org|br|io|app|xyz|top|link|info|me|co|ly|ws|click|site|online|vip)(?:\/[^\s<>"']*)?)/gi)].map((m) => clean(m[0])))];
  const wallets = [...new Set([...t.matchAll(/\b0x[0-9a-fA-F]{40}\b/g)].map((m) => m[0]))];
  const phones = [...new Set([...t.matchAll(/(?<![\d])(?:0800[\s.-]?\d{3}[\s.-]?\d{4}|(?:\+?55[\s.-]?)?\(?0?\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4})(?![\d])/g)].map((m) => m[0].trim()))];
  const codes = [...new Set([...t.matchAll(/\b(?:GLN[\s-]?\d{4}|ASS[\s-]?\d{4}|COM-\d{4}-\d{3})\b/gi)].map((m) => m[0].toUpperCase()))];
  const emails = [...new Set([...t.matchAll(/[\w.+\-]+@[\w\-]+(?:\.[\w\-]+)+/g)].map((m) => m[0]))];
  const handles = [...new Set([...t.matchAll(/(?<![\w.])@[\w.]{3,}/g)].map((m) => m[0].replace(/\.$/, '')).filter((h) => !emails.some((e) => e.includes(h))))];
  return { urls, wallets, phones, codes, emails, handles };
}

// ---------- sinais por texto ----------
const NEG = /(nunca|jamais|não|nao|nenhum\w*|ninguém|ninguem|nem|sem)\s+(?:[\wçãõáéíóúâêô]+\s+){0,4}$/i;
// cada regra: id, label, peso, regex; neg=true => ignora se vier depois de "nunca/não ..." na mesma frase
const RULES = [
  { id: 'falso_parente', label: 'Parece alguém da família dizendo que mudou de número', w: 35, neg: false,
    re: /troquei de (n[uú]mero|celular|telefone)|mudei de (n[uú]mero|celular|telefone)|(meu )?n[uú]mero (mudou|novo)|(novo|outro) (n[uú]mero|whats)|esse [ée] meu (novo )?n[uú]mero|perdi (meu )?celular|salva (o )?(meu )?(novo )?n[uú]mero/i },
  { id: 'saudacao_parente', label: 'Começa como se fosse alguém da família', w: 8, neg: false,
    re: /(oi|ol[aá]|e a[ií])[, ]+(m[ãa]e|mam[ãa]e|pai|papai|v[óo]|vov[óo]|v[ôo]|tia|tio|filh[oa])|m[ãa]e,? sou eu|pai,? sou eu|[ée] (a|o) [A-Z]w+ (seu|sua) (filh|neto|sobrinh)/i },
  { id: 'pedido_ajuda_dinheiro', label: 'Pede ajuda com dinheiro ou para pagar uma conta', w: 25, neg: true,
    re: /preciso (muito )?(de )?(uma )?(ajuda|que (voc[êe]|vc|a senhora|o senhor) (pague|fa[çc]a|me empreste|transfira))|paga(r)? (uma |essa |a )?(conta|boleto)|(conta|cart[aã]o) (nova|novo|bloquead[oa]|n[aã]o (est[áa]|funciona))|me (empresta|ajuda a pagar)/i },
  { id: 'falso_assessor', label: 'Alguém diz ser assessor ou gerente e quer decidir por você', w: 15, neg: true,
    re: /(sou|aqui [ée]|meu nome [ée]|falo (da|do)|represento).{0,50}(assessor|assessora|gerente|consultor|consultora|analista|diretor|atendente|suporte)|(seu|sua) (novo )?(gerente|assessor|assessora) (pessoal|exclusiv)/i },
  { id: 'urgencia', label: 'Cria pressa para você agir sem pensar', w: 18, neg: false,
    re: /urgente|agora mesmo|imediatamente|[úu]ltim[ao]s? (chance|horas?|vagas?|dia)|(em|nas pr[óo]ximas|dentro de) \d+ ?(min|minutos|horas|h)\b|vence hoje|s[óo] hoje|expira hoje|hoje [àa]s|n[ãa]o perca|antes que (seja tarde|acabe)|conta (ser[áa] )?bloquead|ser[áa] bloquead|perder[áa] (tudo|o acesso|seu dinheiro)/i },
  { id: 'pix', label: 'Pede Pix, depósito ou transferência', w: 28, neg: true,
    re: /\bpix\b|fa[çc]a (uma |a )?transfer[êe]ncia|transfira|deposit[ea]|chave aleat[óo]ria|enviar (o )?valor|pagamento (via|por) (pix|transfer)/i },
  { id: 'rendimento_garantido', label: 'Promete ganho alto ou garantido', w: 32, neg: true,
    re: /(rendimento|lucro|retorno|ganho|rentabilidade)s? (garantid|certo|assegurad|fixo de \d)|garantid[oa]\b.{0,30}(%|lucro|rendimento|retorno)|sem risco|risco zero|dobr(ar|e|amos) (seu|o seu|seu dinheiro)|\d+ ?% (ao dia|por dia|ao m[êe]s|por semana|em \d+ dias)|enriquec|multiplic(ar|e) (seu|o) (dinheiro|capital)/i },
  { id: 'sigilo', label: 'Pede segredo: "não conte a ninguém"', w: 32, neg: false,
    re: /n[ãa]o (conte|conta|contar|fale|comente|diga|avise|mostre)[^.!?\n]{0,30}(ningu[ée]m|m[ãa]e|mam[ãa]e|pai|papai|fam[íi]lia|filh[oa]s?|banco|ao seu|a sua)|segredo|sigilo(so)?|entre n[óo]s|n[ãa]o (precisa|pode) (contar|avisar)|oportunidade exclusiva/i },
  { id: 'pede_credencial', label: 'Pede senha, código, token ou frase secreta da carteira', w: 55, neg: true,
    re: /\b(envie|enviar|manda|mande|informe|informar|passe|passar|digite|confirme|fale|diga|repasse|compartilh\w+|me d[êe]|preciso d[oa]|preciso (que )?(voc[êe] )?(me )?(envie|passe|informe))(?![\wáéíóúâêôãõç]).{0,45}(senha|c[óo]digo|token|cvv|frase|seed|semente|palavras (de|da) recupera[çc][ãa]o|chave privada|2fa|sms|verifica[çc][ãa]o)|(frase|palavras)[ -](semente|secreta|de recupera[çc][ãa]o)|seed phrase|chave privada|c[óo]digo (que )?(chegou|recebeu|enviado)/i },
  { id: 'pede_dados', label: 'Pede dados pessoais (CPF, cartão, nascimento)', w: 25, neg: true,
    re: /\b(confirm\w+|informe|informar|passe|passar|envie|enviar|mande|digite|diga|fale)\b.{0,30}\b(cpf|rg|data de nascimento|n[úu]mero do cart[ãa]o|dados do cart[ãa]o|dados banc[áa]rios)/i },
  { id: 'conectar_carteira', label: 'Pede para conectar a carteira ou assinar algo para "liberar" valores', w: 38, neg: true,
    re: /conect(e|ar|ando) (sua |a |na )?carteira|connect wallet|assin(e|ar)\b.{0,50}(carteira|mensagem|transa[çc][ãa]o|liberar|validar)|aprov(e|ar)\b.{0,30}(token|gasto|limite|saldo)|libera(r|[çc][ãa]o) (do |de )?(seu )?(saldo|rendimento|saque|bônus|b[ôo]nus|valor)|valid(e|ar) (sua )?carteira|sincroniz\w+ (sua )?carteira|airdrop|resgat(e|ar) (seu )?(bônus|b[ôo]nus|token|recompensa)/i },
  { id: 'taxa_liberar', label: 'Pede pagamento antecipado de "taxa" para liberar dinheiro', w: 30, neg: true,
    re: /taxa (de|para|pra) (liberar|libera[çc][ãa]o|desbloque|saque|processamento|seguro)|pagu?e (uma )?(taxa|imposto)|imposto (para|pra) (liberar|sacar)|custo de (libera|saque)|dep[óo]sito (de )?(garantia|cau[çc][ãa]o)/i },
  { id: 'anexo_boleto', label: 'Traz boleto, PDF ou arquivo para abrir', w: 15, neg: true,
    re: /boleto|\.pdf\b|\.apk\b|\.exe\b|em anexo|anexo|abra o (pdf|arquivo)|baixe o (arquivo|pdf|contrato)|contrato (digital |atualizado )?(em anexo|abaixo)/i },
  { id: 'acesso_remoto', label: 'Pede para instalar programa ou dar acesso ao celular/computador', w: 40, neg: true,
    re: /anydesk|teamviewer|acesso remoto|instale (o |um )?(aplicativo|app|programa)|baixe o (app|aplicativo) (de|para|pra)|compartilh\w+ (a |sua )?tela/i },
  { id: 'audio_diretoria', label: 'Fala em áudio ou ligação "da diretoria" (voz pode ser criada por IA)', w: 22, neg: true,
    re: /[áa]udio|mensagem de voz|liga[çc][ãa]o.{0,40}(diretoria|diretor|presidente|ceo)|(diretoria|presidente|ceo|dono) (da|de) (glina|empresa)?.{0,30}(pediu|autorizou|ligou|mandou)|reconhe[çc]o (sua|a) voz|ouvi(r|ndo) a voz/i },
  { id: 'premio_heranca', label: 'Diz que você ganhou ou tem algo a receber', w: 25, neg: true,
    re: /voc[êe] ganhou|parab[ée]ns[!,]? (voc[êe]|a senhora|o senhor)|sorteio|heran[çc]a|valores? (esquecidos?|a receber)|restitui[çc][ãa]o dispon[íi]vel/i },
  { id: 'grupo_vip', label: 'Convida para grupo "VIP" ou "de sinais" de investimento', w: 20, neg: true,
    re: /grupo (vip|de sinais|exclusivo|fechado)|sinais (de|para) (trade|invest)|me chama no (whats|telegram)|chame no (whats|telegram)|vagas? (limitad|restant)/i },
  { id: 'falso_suporte', label: 'Diz que há problema na sua conta e que o suporte vai resolver', w: 22, neg: true,
    re: /(sua conta|seu cadastro|sua carteira|seus ativos).{0,40}(bloquead|suspens|invadid|comprometid|irregular|pend[êe]ncia)|atividade suspeita|movimenta[çc][ãa]o suspeita|regulariz(e|ar) (sua|seu)|atualiz(e|ar) (seus )?dados/i },
];

const SENT_SPLIT = /[.!?\n]+/;
function findRule(text, rule) {
  const re = new RegExp(rule.re.source, rule.re.flags.includes('g') ? rule.re.flags : rule.re.flags + 'g');
  for (const m of text.matchAll(re)) {
    if (rule.neg) {
      const start = m.index; let from = start; // início da frase
      for (let i = start - 1; i >= 0 && start - i < 200; i--) { if (/[.!?\n]/.test(text[i])) break; from = i; }
      const before = text.slice(from, start).replace(/^.*\b(mas|por[ée]m|contudo|ent[ãa]o|agora)\b/i, '').replace(/n[ãa]o [ée] (golpe|fraude|pegadinha|spam|brincadeira)/gi, ' ').replace(/n[ãa]o (se preocupe|precisa|tenha|perca|demore|conte|fale|comente|diga|avise|deixe|esque[çc]a)\w*/gi, ' ');
      if (NEG.test(before) || /\b(nunca|jamais|nenhum\w*|ningu[ée]m|n[ãa]o|nao)\b/i.test(before) || /(?:desconfi\w+|cuidado|golpe\w*|fuja|alerta|fingindo|dica|evite)(?![\wáéíóú])/i.test(before)) continue;
    }
    const a = Math.max(0, m.index - 15), b = Math.min(text.length, m.index + m[0].length + 15);
    return text.slice(a, b).replace(/\s+/g, ' ').trim();
  }
  return null;
}

// ---------- análise ----------
export function analyzeMessage(text, loaded) {
  const t = String(text ?? '');
  const extracted = extractEntities(t);
  const signals = [];
  const add = (id, label, weight, excerpt) => signals.push({ id, label, weight, excerpt: excerpt || '' });

  for (const r of RULES) { const ex = findRule(t, r); if (ex) add(r.id, r.label, r.w, ex); }

  // links
  const useReg = loaded && loaded.ok;
  // citar item antigo para avisar que ele foi desativado não é sinal de golpe
  const explainsOld = (item) => { const i = t.indexOf(item); if (i < 0) return false; let a = i, b = i; while (a > 0 && !/[.!?\n]/.test(t[a - 1])) a--; while (b < t.length && !/[.!?\n]/.test(t[b])) b++; return /antig|desativad|descontinuad|n[ãa]o (use|usa|vale|[ée] mais)|deixou de|substitu|aposentad/i.test(t.slice(a, b)); };

  for (const u of extracted.urls) {
    const host = parseHost(u).host;
    if (SHORT.test(host)) { add('encurtador', 'Link encurtado: esconde para onde você vai', 25, u); continue; }
    if (useReg) {
      const v = verifyItem(u, loaded);
      if (v.verdict === 'oficial') add('link_oficial', 'Link confere com a lista oficial', -18, u);
      else if (v.verdict === 'revogado') { if (!explainsOld(u)) add('item_revogado', 'Link antigo que a Glina não usa mais', 40, u); }
      else if (v.lookalikeOf) add('dominio_parecido', 'Endereço imita o site oficial', 50, u + ' ≈ ' + v.lookalikeOf);
      else add('link_desconhecido', 'Link fora da lista oficial', 12, u);
    }
  }
  if (useReg) {
    const sev = (v, what, ex, offW = -8) => {
      if (v.verdict === 'oficial') add('item_oficial', `${what} confere com a lista oficial`, offW, ex);
      else if (v.verdict === 'revogado') add('item_revogado', `${what} não vale mais`, 40, ex);
    };
    for (const w of extracted.wallets) {
      const v = verifyItem(w, loaded);
      if (v.verdict === 'oficial') add('item_oficial', 'Carteira confere com a lista oficial', -8, w);
      else if (v.verdict === 'revogado') { if (!explainsOld(w)) add('item_revogado', 'Carteira que não vale mais', 40, w); }
      else if (v.lookalikeOf) add('carteira_parecida', 'Carteira quase igual a uma oficial (começo e fim iguais)', 55, w);
      else add('carteira_desconhecida', 'Carteira que não está na lista oficial', 30, w);
    }
    for (const c of extracted.codes) {
      const v = verifyItem(c, loaded);
      if (v.verdict === 'oficial') add('item_oficial', 'Código confere com a lista oficial', -12, c);
      else if (v.verdict === 'revogado') add('codigo_vencido', v.expired ? 'Código de sessão vencido' : 'Código que não vale mais', 35, c);
      else add('codigo_desconhecido', 'Código que a lista oficial não conhece', 28, c);
    }
    for (const p of extracted.phones) {
      const v = verifyItem(p, loaded);
      if (v.verdict === 'oficial') add('item_oficial', 'Telefone confere com a lista oficial', -10, p);
      else if (v.verdict === 'revogado' && !explainsOld(p)) add('item_revogado', 'Telefone que não vale mais', 40, p);
      // telefone desconhecido sozinho é comum e não pesa
    }
    for (const e of extracted.emails) { const v = verifyItem(e, loaded); sev(v, 'E-mail', e, -6); if (v.lookalikeOf) add('dominio_parecido', 'E-mail imita o endereço oficial', 45, e); }
    for (const h of extracted.handles) { const v = verifyItem(h, loaded); sev(v, 'Perfil', h, -6); if (v.lookalikeOf) add('dominio_parecido', 'Perfil imita o perfil oficial', 45, h); }
  } else {
    for (const w of extracted.wallets) add('carteira_desconhecida', 'Endereço de carteira na mensagem (sem lista oficial para conferir)', 20, w);
  }

  // combinações perigosas
  const ids = new Set(signals.map((s) => s.id));
  if (ids.has('audio_diretoria') && (ids.has('pix') || ids.has('urgencia'))) add('combo_audio', 'Voz de "chefe" pedindo dinheiro com pressa: clássico de golpe com voz falsa', 15);
  if (ids.has('falso_parente') && (ids.has('pix') || ids.has('pedido_ajuda_dinheiro'))) add('combo_parente', 'Troca de número seguida de pedido de dinheiro', 15);
  if (ids.has('urgencia') && ids.has('pix')) add('combo_urgencia_pix', 'Pressa e Pix juntos', 10);

  const pos = signals.filter((s) => s.weight > 0).reduce((a, s) => a + s.weight, 0);
  const hard = ['pede_credencial', 'conectar_carteira', 'sigilo', 'pix', 'acesso_remoto', 'taxa_liberar', 'dominio_parecido', 'carteira_parecida'].some((i) => ids.has(i));
  const neg = signals.filter((s) => s.weight < 0).reduce((a, s) => a + s.weight, 0);
  const negApplied = Math.max(neg, -30) * (hard ? 0.4 : 1);
  const score = Math.max(0, Math.min(100, Math.round(pos + negApplied)));
  const risk = score >= 50 ? 'perigo' : score >= 22 ? 'atencao' : 'baixo';
  return { risk, score, signals, advice: buildAdvice(risk, ids), extracted };
}

function buildAdvice(risk, ids) {
  const tips = [];
  if (ids.has('falso_parente') || ids.has('pedido_ajuda_dinheiro')) tips.push('Ligue para o número antigo da pessoa, ou fale com outro parente, antes de qualquer coisa.');
  if (ids.has('pede_credencial')) tips.push('Nenhuma empresa séria pede senha, código do SMS ou frase da carteira. Não passe isso para ninguém.');
  if (ids.has('conectar_carteira')) tips.push('Não conecte a carteira nem assine nada por um link recebido. Isso pode esvaziar sua conta.');
  if (ids.has('pix') && risk !== 'baixo') tips.push('Não faça Pix nem transferência por causa dessa mensagem.');
  if (ids.has('dominio_parecido') || ids.has('carteira_parecida') || ids.has('encurtador')) tips.push('O endereço parece imitar o oficial. Digite o site você mesmo, não clique.');
  if (ids.has('rendimento_garantido')) tips.push('Ganho garantido e alto não existe. Quem promete isso costuma estar enganando.');
  if (ids.has('audio_diretoria')) tips.push('Voz pode ser copiada por inteligência artificial. Desligue e ligue você mesmo para o 0800 oficial.');
  if (ids.has('sigilo')) tips.push('Pedido de segredo é sinal de alerta. Converse com alguém de confiança.');
  if (risk === 'perigo') return 'Eu pararia por aqui. Esta mensagem tem vários sinais de golpe. Respire, não responda e não envie dinheiro, código ou senha. ' + tips.join(' ') + ' Se quiser, mostre a mensagem a alguém de confiança. Você não fez nada de errado.';
  if (risk === 'atencao') return 'Calma, ainda não dá para ter certeza, mas há pontos que merecem cuidado. Sem pressa: confirme por um canal que você mesmo procurar (como o 0800 oficial) antes de agir. ' + tips.join(' ');
  return 'Não encontrei sinais de golpe nesta mensagem. Mesmo assim, se alguém pedir dinheiro, senha ou código, pare e confira por um canal oficial. Estou aqui se precisar.';
}
