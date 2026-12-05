// Lina Confere — análise de mensagens suspeitas (pt-BR). Roda no navegador e no Node, sem DOM.
// Não é prova de golpe: é um conjunto de sinais com peso, explicados em linguagem simples.
import { verifyItem, parseHost } from './verifier.js';

const SHORT = /(^|\.)(bit\.ly|tinyurl\.com|t\.co|cutt\.ly|is\.gd|goo\.gl|rb\.gy|shorturl\.at|ow\.ly|tiny\.cc|encurta\.example|short\.example)$/i;

// ---------- normalização (anti-evasão) ----------
// Golpistas disfarçam palavras para fugir de filtros: letras invisíveis, alfabeto cirílico, "P I X", "s3nha",
// "hxxp", "[ponto]". Aqui desfazemos esses truques de forma GERAL (por técnica, não por frase).
const INVIS = /[\u200b-\u200f\u2060-\u2064\u00ad\ufeff\u202a-\u202e\u180e\u034f]/g;
const HOMO = { // letras de outros alfabetos que parecem letras latinas (cirílico, grego, etc.)
  'а': 'a', 'в': 'b', 'с': 'c', 'ԁ': 'd', 'е': 'e', 'һ': 'h', 'і': 'i', 'ј': 'j', 'к': 'k', 'м': 'm', 'н': 'h', 'о': 'o', 'р': 'p', 'ѕ': 's', 'т': 't', 'у': 'y', 'х': 'x', 'ѡ': 'w', 'ԛ': 'q', 'ӏ': 'l', 'ё': 'e', 'ї': 'i',
  'А': 'A', 'В': 'B', 'С': 'C', 'Е': 'E', 'Н': 'H', 'І': 'I', 'Ј': 'J', 'К': 'K', 'М': 'M', 'О': 'O', 'Р': 'P', 'Ѕ': 'S', 'Т': 'T', 'Х': 'X', 'У': 'Y',
  'ο': 'o', 'ν': 'v', 'α': 'a', 'ε': 'e', 'ι': 'i', 'κ': 'k', 'ρ': 'p', 'τ': 't', 'υ': 'u', 'χ': 'x', 'Α': 'A', 'Β': 'B', 'Ε': 'E', 'Ζ': 'Z', 'Η': 'H', 'Ι': 'I', 'Κ': 'K', 'Μ': 'M', 'Ν': 'N', 'Ο': 'O', 'Ρ': 'P', 'Τ': 'T', 'Υ': 'Y', 'Χ': 'X', 'ı': 'i',
};
const HOMO_RE = new RegExp('[' + Object.keys(HOMO).join('') + ']', 'g');
const MIXED_WORD = /(?=\S*[\u0370-\u03ff\u0400-\u04ff])(?=\S*[A-Za-z\u00c0-\u00ff])\S+/u;
const INVIS_IN_WORD = /\p{L}[\u200b-\u200f\u2060-\u2064\u00ad\ufeff]+\p{L}/u;
const TLDS = 'example|com|br|net|org|io|app|xyz|top|link|info|me|co|ly|gy|ws|click|site|online|vip';
const KEYVOCAB = /^(pix|senha|codigo|transferencia|transferir|transfira|deposito|deposite|urgente|garantido|garantida|carteira|taxa|link|segredo|imediatamente|bloqueada|clonado|cartao|dinheiro|investimento|rendimento)$/;
const FUZZY = ['transferencia', 'transfere', 'transfira', 'deposito', 'urgente', 'garantido', 'garantida', 'rendimento', 'imediatamente', 'investimento', 'recuperar', 'liberacao', 'segredo', 'ninguem', 'bloqueada', 'clonado', 'transferir', 'pagamento'];
const ABBR = [[/\bvc(s?)\b/gi, 'voce$1'], [/\bpq\b/gi, 'porque'], [/\btb[m]?\b/gi, 'tambem'], [/\bpfv\b|\bpf\b/gi, 'por favor'], [/\bhj\b/gi, 'hoje'], [/\bagr\b/gi, 'agora'], [/\bmsg\b/gi, 'mensagem'], [/\bmt\b/gi, 'muito'], [/\bdps\b/gi, 'depois'], [/\bq\b/gi, 'que'], [/\bn\b/gi, 'nao'], [/\bcnta\b/gi, 'conta'], [/\bcod\b/gi, 'codigo'], [/\burg\b/gi, 'urgente'], [/\bpra\b/gi, 'para'], [/\bnum\b/gi, 'numero'], [/\bblz\b/gi, 'beleza']];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' };
function lev1(a, b) { // distância de edição <= 1 ?
  if (a === b) return true; const d = a.length - b.length; if (Math.abs(d) > 1) return false;
  let i = 0, j = 0, e = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (d > 0) i++; else if (d < 0) j++; else { i++; j++; } }
  return e + (a.length - i) + (b.length - j) <= 1;
}
function lev2(a, b) { if (Math.abs(a.length - b.length) > 2) return false; let p = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length] <= 2; }
const JOINSET = new Set(['pix', 'senha', 'codigo', 'transferencia', 'transferir', 'transfira', 'deposito', 'deposite', 'urgente', 'garantido', 'garantida', 'carteira', 'segredo', 'imediatamente', 'bloqueada', 'clonado', 'cartao', 'dinheiro', 'rendimento', 'investimento', 'boleto', 'token', 'golpe', 'taxa', 'liberar', 'sigilo', 'ninguem']);
const STOP = new Set(['a', 'o', 'e', 'de', 'do', 'da', 'em', 'um', 'uma', 'no', 'na', 'os', 'as', 'se', 'que', 'por', 'pra', 'com', 'para', 'seu', 'sua', 'meu', 'ou', 'ao', 'eu', 'me', 'te', 'vou', 'foi', 'sao', 'ser', 'tem', 'ter', 'ja']);
function joinSplitWords(t, converted) {
  const w = t.split(' '), ok = (x) => /^\p{L}{1,9}$/u.test(x) && !STOP.has(x.toLowerCase()), out = [];
  for (let i = 0; i < w.length; i++) {
    if (ok(w[i]) && ok(w[i + 1] ?? '')) {
      const j3 = ok(w[i + 2] ?? '') ? (w[i] + w[i + 1] + w[i + 2]).toLowerCase() : '', j2 = (w[i] + w[i + 1]).toLowerCase();
      if (j3 && JOINSET.has(j3)) { converted.push(j3); out.push(j3); i += 2; continue; }
      if (JOINSET.has(j2)) { converted.push(j2); out.push(j2); i += 1; continue; }
    }
    out.push(w[i]);
  }
  return out.join(' ');
}
const stripAccents = (s) => s.normalize('NFD').replace(/\p{M}+/gu, '').replace(/ç/g, 'c').replace(/Ç/g, 'C');

// Desfaz ofuscação de endereços: hxxp, [.], (dot), [ponto], "x ponto com", https[:]//
export function deobfuscate(text) {
  let t = String(text ?? '').normalize('NFKC').replace(INVIS, '');
  t = t.replace(/\bhxxp(s?)\b/gi, 'http$1').replace(/\bh[*_]{2}p(s?)\b/gi, 'http$1').replace(/\[:\]|\(:\)/g, ':')
    .replace(/\s*[\[({]\s*(?:ponto|dot|\.)\s*[\])}]\s*/gi, '.')
    .replace(/\s*[\[({]\s*(?:arroba|at)\s*[\])}]\s*/gi, '@')
    .replace(new RegExp(`([a-z0-9\\-])\\s+(?:ponto|dot)\\s+((?:${TLDS})\\b)`, 'gi'), '$1.$2');
  return t;
}

/** Texto pronto para as regras: sem letras invisíveis, sem acentos, letras parecidas dobradas para o alfabeto latino,
 *  sem emojis, "P I X" juntado, leet desfeito, abreviações de chat expandidas. Retorna também marcas do que foi encontrado. */
export function normalizeText(text) {
  const raw = String(text ?? '').normalize('NFKC');
  const flags = { invisiveis: INVIS_IN_WORD.test(raw), misturado: false, disfarce: false, misturadoEx: '', invisEx: '' };
  if (flags.invisiveis) flags.invisEx = (raw.match(INVIS_IN_WORD) || [''])[0].replace(/[\u200b-\u200f\u2060-\u2064\u00ad\ufeff]/g, '·');
  let t = deobfuscate(raw);
  const mw = t.match(MIXED_WORD); if (mw) { flags.misturado = true; flags.misturadoEx = mw[0].slice(0, 30); }
  t = t.replace(HOMO_RE, (c) => HOMO[c]);
  t = stripAccents(t);
  t = t.replace(/[\p{Extended_Pictographic}\u200d\ufe0f\u20e3]/gu, ' ');
  const converted = [];
  // "P I X", "p.i.x", "c o d i g o": letras soltas separadas por espaço/ponto/traço
  t = t.replace(/(?<![\p{L}\p{N}])(?:\p{L}[ .\-_*·]){2,}\p{L}(?![\p{L}\p{N}])/gu, (m) => { const j = m.replace(/[ .\-_*·]/g, ''); converted.push(j.toLowerCase()); return j; });
  // leet: dígitos/símbolos no meio de palavra ("s3nha", "p1x", "tax4", "5enha")
  t = t.replace(/(?<![\w./:@\-])[\p{L}\d@$][\p{L}\d@$]{1,13}(?![\w/@])/gu, (w) => {
    if (!/[\d@$]/.test(w) || /^0x/i.test(w) || /^\d+$/.test(w)) return w;
    const letters = (w.match(/\p{L}/gu) || []).length, odd = w.length - letters;
    if (letters < 2 || odd > 2 || odd / w.length > 0.4) return w;
    if (/^\d/.test(w) && !(odd === 1 && w.length >= 5)) return w;
    if (/^(?:ASS|GLN|COM|BR)\d/i.test(w)) return w;
    const out = w.replace(/[\d@$]/g, (c) => (c === '@' ? 'a' : c === '$' ? 's' : LEET[c] || c));
    converted.push(out.toLowerCase()); return out;
  });
  // "se-nha", "s*nha", "clona_do", "pi x", "tran sferencia": junta pedaços quando o resultado é uma palavra-chave
  t = t.replace(/(?<![\p{L}\p{N}/@.])\p{L}{1,9}(?:[-*._·]\p{L}{1,9})+(?![\p{L}\p{N}/@])/gu, (m) => { const j = m.replace(/[-*._·]/g, '').toLowerCase(); if (JOINSET.has(j)) { converted.push(j); return j; } return m; });
  t = joinSplitWords(t, converted);
  for (const [re, to] of ABBR) t = t.replace(re, to);
  t = t.replace(/(\p{L})\1{2,}/gu, '$1'); // "urgenteee", "pixxx"
  t = t.replace(/\p{L}{5,}/gu, (w) => { const lw = w.toLowerCase(); if (FUZZY.includes(lw)) return w; const hit = FUZZY.find((k) => (k.length >= 11 ? lev2(lw, k) : lev1(lw, k))); if (hit) return hit; return w; });
  t = t.replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n');
  flags.disfarce = converted.some((c) => KEYVOCAB.test(c));
  return { text: t, flags };
}

// ---------- extração ----------
export function extractEntities(text) {
  const t = deobfuscate(text);
  const clean = (u) => u.replace(/[).,;:!?'"]+$/g, '');
  const urls = [...new Set([...t.matchAll(/(?<![@\w.\-\/])(?:https?:\/\/[^\s<>"']+|(?:www\.)?[\p{L}\p{N}\-]+(?:\.[\p{L}\p{N}\-]+)*\.(?:example|com|net|org|br|io|app|xyz|top|link|info|me|co|ly|ws|click|site|online|vip)(?:\/[^\s<>"']*)?)/giu)].map((m) => clean(m[0])))];
  const wallets = [...new Set([...t.matchAll(/\b0x[0-9a-fA-F]{40}\b/g)].map((m) => m[0]))];
  const phones = [...new Set([...t.matchAll(/(?<![\d])(?:0800[\s.-]?\d{3}[\s.-]?\d{4}|(?:\+?55[\s.-]?)?\(?0?\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4})(?![\d])/g)].map((m) => m[0].trim()))];
  const codes = [...new Set([...t.matchAll(/\b(?:GLN[\s-]?\d{4}|ASS[\s-]?\d{4}|COM-\d{4}-\d{3})\b/gi)].map((m) => m[0].toUpperCase()))];
  const emails = [...new Set([...t.matchAll(/[\w.+\-]+@[\w\-]+(?:\.[\w\-]+)+/g)].map((m) => m[0]))];
  const handles = [...new Set([...t.matchAll(/(?<![\w.])@[\w.]{3,}/g)].map((m) => m[0].replace(/\.$/, '')).filter((h) => !emails.some((e) => e.includes(h))))];
  return { urls, wallets, phones, codes, emails, handles };
}

// ---------- sinais por texto ----------
const NEG = /(nunca|jamais|nao|nenhum\w*|ninguem|nem|sem)\s+(?:[\w]+\s+){0,4}$|(nunca|jamais|nao) (liga|ligamos|pede|pedimos|pedem|solicita|solicitamos|envia|enviamos|manda|mandamos)\w*\s+(?:[\w,]+\s+){0,7}$/i;
// Cada regra: id, label, peso, regex (rodam no texto já normalizado: sem acentos, sem letras disfarçadas).
// neg=true => ignora se vier depois de "nunca/não ..." na mesma frase. role: ask (pedido) | story (pretexto/pressão).
const RULES = [
  { id: 'falso_parente', label: 'Parece alguém da família dizendo que mudou de número', w: 35, neg: true, role: 'story',
    re: /troquei de (numero|celular|telefone|chip|aparelho)|mudei de (numero|celular|telefone)|(mudei|troquei) de operadora(?![^.!?]*mesmo)|(meu )?numero (mudou|novo)|(novo|outro) (numero|whats|chip)|esse e (o )?meu (novo )?(numero|whats)|esse e o numero novo|perdi (o )?(meu )?celular|salva (o )?(meu )?(novo )?numero|(tive que|precisei) trocar (de |o )?(celular|numero|aparelho|chip)|comprei (outra|uma) (linha|chip)|meu (aparelho|celular) (quebrou|caiu)|(usando|uso) (o celular|outro (chip|celular|numero))|o outro (numero|whats|celular) (foi bloqueado|nao funciona|nao (esta|ta) mais)|anota esse|numero (novo|agora)\b/i },
  { id: 'saudacao_parente', label: 'Começa como se fosse alguém da família', w: 8, neg: false, role: 'story',
    re: /(oi|ola|e a[ií])[, ]+(mae|mamae|pai|papai|vo|vovo|vovó|tia|tio|filh[oa])|mae,? sou eu|pai,? sou eu|e (a|o) [A-Z]\w+ (seu|sua) (filh|neto|sobrinh)|seu sobrinho|(oi|ola) (vo|tia|tio)\b|^(pai|mae|vo|vô|vó|tia|tio|filho|filha)\b,/i },
  { id: 'pedido_ajuda_dinheiro', label: 'Pede ajuda com dinheiro ou para pagar uma conta', w: 25, neg: true, role: 'ask',
    re: /preciso (muito )?(de )?(uma )?(ajuda|que (voce|a senhora|o senhor) (pague|faca|me empreste|transfira))|paga(r)? (uma |essa |a |um |esse |o )?(conta|boleto)|(conta|cartao) (nova|novo|bloquead[oa]|nao (esta|funciona))|me (empresta|ajuda a pagar)|(me )?ajuda(r)? com (r\$|\d)|(pode|consegue|da pra|tem como) (me )?(emprestar|adiantar|ajudar com (r$|d))|(empresta|adianta)\b.{0,20}(r\$|\d)|conta que (eu |vou )?(te )?passar|(estou|to|ta) sem acesso (ao|a) (banco|app)|banco novo|me salva|so voce pode (me )?(ajudar|salvar)|ajuda com dinheiro|precis\w+ da sua ajuda/i },
  { id: 'pede_valor', label: 'Pede para mandar uma quantia de dinheiro', w: 26, neg: true, role: 'ask',
    re: /\bpague (hoje|agora|ja)\b|\bpaga (por favor|ai|logo|hoje)\b|pagamentos? (devem|deve) ser feitos? para|cli(que|ca) (para|pra) pagar|(quite|pague) pelo (link|codigo|qr)|(abra|baixe) o (arquivo|pdf)[^.!?]{0,40}\be pague\b|use o (novo )?codigo (abaixo|a seguir)|pagamento (na|para a) nova chave|pagando a guia|(deve|devera|precisa) ser pag[ao] (neste|nesse|no novo|na nova|pelo novo|nest[ae] nov[ao])|\b(pague|pagar|quite)\b.{0,25}\b(boleto|fatura|debito|multa|guia)\b|\b(manda|mande|mandar|envie|enviar|pague|pagar|paga|resolve esse pagamento|(deve|devera|precisa) ser pag[ao]|resolva (esse|o) pagamento|adiantamento|deposite|depositar|transfira|transfere|transferir|libere|pode pagar|(faca|fazer|efetue|realize) (o )?pagamento|joga|jogue|coloca|bota|comeca com|aplique|aportar|aporte|invista|entre com|quitar)\b.{0,30}(r\$ ?\d|\d[\d.,]* ?(reais|mil)\b|\d+ mil)/i },
  { id: 'falso_assessor', label: 'Alguém diz ser assessor ou gerente e quer decidir por você', w: 15, neg: true, role: 'story',
    re: /(sou|aqui e|meu nome e|falo (da|do)|represento|assumi|aqui quem fala e).{0,60}(assessor|assessora|gerente|consultor|consultora|analista|diretor|atendente|suporte|advogad)|(seu|sua) (novo )?(gerente|assessor|assessora) (pessoal|exclusiv)|(novo|nova) assessor|assumi sua conta|cuido da sua carteira|gerente da sua conta|equipe de ti\b|setor de fraudes|central (de|do) (seguranca|antifraude)|departamento de seguranca/i },
  { id: 'urgencia', label: 'Cria pressa para você agir sem pensar', w: 18, neg: false, role: 'story',
    re: /urgente|urgent\b|agora mesmo|ainda agora|imediat\w*|ultim[ao]s? (chance|horas?|vagas?|dia|aviso)|(em|nas proximas|dentro de) \d+ ?(min|minutos|horas|h)\b|vence hoje|so hoje|expira( hoje| em)?|hoje e o ultimo|hoje as|nao perca|so nesta mensagem|valida so nesta|antes que (seja tarde|acabe|dobre|expire|bloqueie)|conta (sera )?bloquead|sera bloquead|sera suspens|sera cortado|perdera (tudo|o acesso|seu dinheiro|o direito)|e pra (hoje|agora)|preciso (ainda )?(agora|hoje|em \d+)|prazo (termina|expira|e hoje)|fecha (hoje|em \d+)|vagas acabam|last chance|right now|nao deixa pra depois|sera bloqueada|aja agora|corre\b/i },
  { id: 'pix', label: 'Pede Pix, depósito ou transferência', w: 28, neg: true, role: 'ask',
    re: /(?<!(?:faco|farei|mando|comprovante|c\w{0,4}ov\w{0,3}te|recibo|print|recebi|recebeu|recebido|enviou|agendou) (?:do |de |um |seu |o |sua )?)\bpix\b(?! (?:recebido|enviado|concluido|agendado|realizado))(?![^.!?]{0,40}\bfoi (concluido|enviado|realizado|recebido|agendado))|\btransfer(e|ir|a|encia)\b|\btransfir(a|o|am)\b|\bted\b|\bdeposit(e|ar|a|o)\b|chave aleatoria|enviar (o )?valor|pagamento (via|por) (pix|transfer)|copia e cola|(nessa|nesta|pra essa|para essa|para esta) chave\b|send (the )?(pix|money)|make a transfer|by pix|via pix/i },
  { id: 'rendimento_garantido', label: 'Promete ganho alto ou garantido', w: 32, neg: true, role: 'story',
    re: /(rendimento|lucro|retorno|ganho|rentabilidade|valorizacao|exito)s? (garantid|certo|assegurad|fixo|absurd|de \d)|garantid[oa]\b.{0,30}(%|lucro|rendimento|retorno)|(lucro|ganho|retorno|exito) (garantid|certo|assegurad)|(rendimento|retorno|lucro) \w+ (garantid|assegurad)|sem risco|risco zero|nenhum risco|dobr(ar|e|amos|a) (seu|o seu|seu dinheiro|o capital|o dinheiro)|\d+ ?% (ao dia|por dia|ao mes|por semana|em \d+ dias|de acerto)|\d+ ?% ao (dia|mes)|enriquec|fique rico|multiplic(ar|o|e) (seu|o) ?(dinheiro|capital)?|robo de trading|nunca perde|guaranteed (return|profit)|zero risk|double your money|garant\w+ (o )?(ganho|lucro|retorno)|rende \d+ ?%|comecei com \d+ e (ja )?tenho|ganhando muito com (cripto|bitcoin|a plataforma|investimento|trade)|(coloquei|investi|apliquei) \d+ (mil )?e (saquei|tirei|ganhei|ja tenho)|mudou minha vida|investir em (ouro digital|cripto)|me ensinou a investir|ganhe \d+ ?%|(to|estou) lucrando com|taxa de acerto|acerto altissim\w*|(prometo|garanto) que (e|eh) seguro|e (cripto e )?seguro|mentor/i },
  { id: 'sigilo', label: 'Pede segredo: "não conte a ninguém"', w: 32, neg: false, role: 'story',
    re: /nao (conte|conta|contar|fale|comente|diga|avise|mostre|divulgue|repasse|encaminhe|compartilhe este)[^.!?\n]{0,30}(ninguem|mae|mamae|pai|papai|familia|filh[oa]s?|banco|ao seu|a sua|link|gerente|outros|mais ninguem|financeiro|empresa)|\bnao (avise|comente|divulgue|repasse|fale)\b|segredo|sigilo(so)?|entre nos|fica entre|ninguem (pode|precisa) saber|nao (precisa|pode) (contar|avisar)|oportunidade exclusiva|nao pergunte nada|do not tell|secret\b|confidential|mantenha em sigilo|e confidencial|processo sigiloso/i },
  { id: 'pede_credencial', label: 'Pede senha, código, token ou frase secreta da carteira', w: 55, neg: true, role: 'ask',
    re: /\b(envie|enviar|manda|mande|me manda|me envia|envia|informe|informar|me informe|passe|passar|me passa|passa|me passe|digite|digita|confirme|fale|diga|me diga|repasse|compartilh\w+|me de|preciso d[oa]|preciso (que )?(voce )?(me )?(envie|passe|informe)|forneca|cadastre|apresente|send|give me|enter|confirm)(?![\wç])[^.!?\n]{0,45}(senha|codigo(?! de (rastreio|rastreamento))|token|cvv|frase|seed|semente|palavras (de|da) recuperacao|chave privada|2fa|sms|verificacao|password|passcode|verification code)|(frase|palavras)[ -](semente|secreta|de recuperacao)|seed phrase|chave privada|codigo (que )?(chegou|recebeu|enviado|que (vai )?chegar)|(passe|digite|informe|me passa|me diga)\b.{0,25}\b(a )?(senha|senah|snha)\b|(leia|me diga|me passe|me informe|informe)[^.!?]{0,30}(codigo|numeros? que aparece\w*|id de acesso|codigo de conexao)|senha anotada|com (cpf e )?senha\b|(cpf|dados),? e senha\b|informando[^.!?]{0,45}senha|verificar (sua )?senha|clique[^.!?]{0,30}\bsenha\b|codigo[^.!?]{0,50}(me passa|me passar|me manda|me envia|repassa)\b|dizendo (ela|a senha) em voz alta|cadastre uma nova sen\w+|com a senha\b|precis\w+ (da|de) (sua )?senha|(cadastre|informe|digite|envie|passe)[^.!?]{0,20}(numero do cartao|dados do cartao|cartao de credito)|(3|tres) numeros de tras|codigo de confirmacao|pedir seu numero e codigo/i },
  { id: 'pede_dados', label: 'Pede dados pessoais (CPF, cartão, nascimento)', w: 25, neg: true, role: 'ask',
    re: /\b(confirm\w+|informe|informar|passe|passar|envie|enviar|mande|digite|diga|fale|atualiz\w+|forneca)\b.{0,40}\b(cpf|rg|data de nascimento|numero do cartao|dados do cartao|dados bancarios|dados pessoais|foto do documento|dados cadastrais|seus dados)|tenha (seus )?dados bancarios em maos/i },
  { id: 'conectar_carteira', label: 'Pede para conectar a carteira ou assinar algo para "liberar" valores', w: 38, neg: true, role: 'ask',
    re: /conect(e|ar|ando|a) (sua |a |na |no |ao )?\w{0,12} ?carteira|connect wallet|assin(e|ar)\b.{0,50}(carteira|mensagem|transacao|liberar|validar)|aprov(e|ar)\b.{0,30}(token|gasto|limite|saldo)|libera(r|cao) (do |de )?(seu )?(saldo|rendimento|saque|bonus|valor)|valid(e|ar) (sua )?carteira|sincroniz\w+ (sua )?carteira|airdrop|resgat(e|ar) (seu )?(bonus|token|recompensa|lote)|migracao de tokens|migrar (os )?tokens|assine (a )?(mensagem|transacao)|login com (a |sua )?(sua )?carteira|autorize (o )?(contrato|transacao)|assinando (a )?permissao|revogu?e (o )?token/i },
  { id: 'taxa_liberar', label: 'Pede pagamento antecipado de "taxa" para liberar dinheiro', w: 30, neg: true, role: 'ask',
    re: /taxa (de|para|pra) (liberar|liberacao|desbloque\w*|saque|processamento|seguro|envio|entrega|regularizacao|transferencia|embarque|retirada|frete)|pagu?e (apenas |so |somente )?(uma |o |a )?(taxa|imposto|frete|seguro|multa|custas|darf|caucao)|imposto (para|pra) (liberar|sacar)|custo de (libera|saque)|deposito (de )?(garantia|caucao)|(custas|caucao|darf)\b.{0,25}(liberar|saque|restituicao)|(liberar|liberacao) (do )?(saque|valor|restituicao|transferencia)|pay the (fee|tax)|release fee|honorarios antecipados|(so )?pagar a taxa|taxa de \d+ antes|taxa de (cancelamento|rastreamento|cadastro|treinamento)|recolh\w+ (o )?(imposto|taxa)|(a )?liberacao depende de|(para|pra) (o )?alvara sair|taxa de \w+ de r\$(?![^.!?]{0,20}inclus)/i },
  { id: 'anexo_boleto', label: 'Traz boleto, PDF ou arquivo para abrir', w: 15, neg: true, role: 'story',
    re: /boleto|\.pdf\b|\.apk\b|\.exe\b|em anexo|anexo|abra o (pdf|arquivo)|baixe o (arquivo|pdf|contrato)|contrato (digital |atualizado )?(em anexo|abaixo)|fatura \w+ (em aberto|venceu)|segunda via/i },
  { id: 'acesso_remoto', label: 'Pede para instalar programa ou dar acesso ao celular/computador', w: 50, neg: true, role: 'ask',
    re: /anydesk|teamviewer|acesso remoto|remote access|instale (o |um |nosso )?(aplicativo|app|programa)(?![^.!?]{0,30}(pela|da|na) loja)|baixe o (app|aplicativo) (de|para|pra)|baixe o (app|aplicativo)(?![^.!?]{0,40}(oficial|na loja|play store|app store))|compartilh\w+ (a |sua )?tela|app de suporte|programa de acesso|aceite (a )?(conexao|solicitacao|convite)|controle remoto|controlar (o |seu )(celular|computador|aparelho)|app de protecao|acessibilidade|sobreposicao de tela|permitir controle|autoriz\w+ a conexao|\.apk\b|pelo aplicativo enviado|pedido de acesso|site que vou (mandar|enviar)|digite o numero que aparecer|extensao (de seguranca)?|aceit[ae] (o |a )?(convite|conexao|pedido|solicitacao)|espelhamento|manutencao remota|me deixe acessar|liber\w+ o acesso|id de acesso|codigo de conexao|(instale|instala|baixe|baixa)[^.!?]{0,30}(aplicativo|app|programa|ferramenta)[^.!?]{0,30}(que eu|que vou|indicar|de suporte|de atendimento|que te mando|que te mandar|de assistencia)|(instalar|instale) (a protecao|o certificado)|deix\w+ a tela aberta|conectando no seu (aparelho|celular)|toque em .?aceitar|conced\w+ todas as permissoes|mostr\w+ a tela|tela (ligada|compartilhada|aberta) (comigo|na chamada|para mim)|(com a tela|tela) ligada na (chamada|videochamada)/i },
  { id: 'audio_diretoria', label: 'Fala em áudio ou ligação "da diretoria" (voz pode ser criada por IA)', w: 22, neg: true, role: 'story',
    re: /audio|mensagem de voz|msg de voz|ligacao.{0,40}(diretoria|diretor|presidente|ceo)|(diretoria|presidente|ceo|dono|diretor) (da|de) ?(glina|empresa)?.{0,30}(pediu|autorizou|ligou|mandou)|reconheco (sua|a) voz|ouvi(r|ndo)? a voz|voice message|e o ceo|e o dono da empresa|sou o diretor|aqui e o diretor|e o seu chefe|sou (o )?seu chefe/i },
  { id: 'premio_heranca', label: 'Diz que você ganhou ou tem algo a receber', w: 25, neg: true, role: 'story',
    re: /voce ganhou|ganhou (um|uma|o|r\$)|foi sortead[oa]|sorteada|premiad[oa]|contemplad[oa]s? (para|com|no)|foi escolhid[oa]|(a senhora|o senhor|voce) (foi )?(ganhou|sorteado)|parabens[!,]? (voce|a senhora|o senhor)|sorteio|heranca|valores? (esquecidos?|a receber|bloqueado|retido)|restituicao|(seu|o) (saque|valor|dinheiro).{0,25}(retid|bloquead)|(pagamento|valor) atrasado d|ganhador|premio (liberado|em seu nome)|congratulations|you won|recuper(amos|ar|acao) (de |o |seu )?(dinheiro|prejuizo|valor|investimento)|valor bloqueado em seu nome|bonus (de [^.!?]{0,20})?liberado|(saldo|dinheiro) esquecido|resgate de r\$|disponivel para resgate|direito a atrasados|revisao da vida toda|selecionad[oa] para receber|gratis para (os|as) \d+ primeir|ressarcimento/i },
  { id: 'grupo_vip', label: 'Convida para grupo "VIP" ou "de sinais" de investimento', w: 20, neg: true, role: 'story',
    re: /grupo (vip|de sinais|exclusivo|fechado)|sinais (de|para) (trade|invest|cripto)|me chama no (whats|telegram)|chame no (whats|telegram)|vagas? (limitad|restant)|indique (amigos|pessoas)|traga mais \d+ pessoas|prova de pagamento|plataforma (de|nova)|renda extra|poucas vagas|grupo de investidores|segue o professor|convidando amigos|(cada )?novo membro|bonus para quem indicou|por cada indicado/i },
  { id: 'falso_suporte', label: 'Diz que há problema na sua conta e que o suporte vai resolver', w: 22, neg: true, role: 'story',
    re: /(sua conta|seu cadastro|sua carteira|seus ativos|seu acesso|seu cpf|seu beneficio|seu nome).{0,40}(bloquead|suspens|invadid|comprometid|irregular|pendencia|cortado|apresenta)|atividade suspeita|movimentacao suspeita|regulariz(e|ar|acao) (sua|seu|o seu)|atualiz(e|ar|acao) (seus )?dados|atualizacao cadastral|recadastramento|verificacao de identidade|virus|hackers?|(foi|esta|estao) (invadid|hackead|comprometid)|cartao (esta|foi|esta) (comprometid|clonad)|seus dados vazaram|erro critico|precisa (ser reinstalad\w*|de atualizacao)|atualizacao manual|acesso ao seu (app|aplicativo) por outro|sera desativad[oa]|mandando mensagens falsas|atualizar a seguranca|alerta de virus|(atualizacao|instalacao) (de seguranca )?(nao foi concluida|falhou)|limpeza remota|aplicativo espiao|aparelho desconhecido|(foi )?acessad[ao] por (um )?(aparelho|dispositivo)|prova de vida|lista de devedores|malha fina|processo (sera|vai ser) aberto|pendencia no seu beneficio|beneficio (sera|vai ser) (cortado|suspenso|bloqueado)/i },
  { id: 'banco_fraude', label: 'Diz que seu cartão foi clonado ou sua conta invadida e que você precisa agir', w: 24, neg: true, role: 'story',
    re: /(cartao|conta|sua cnta)\b.{0,25}(clonad|invadid|hackead|comprometid)|(foi|esta) clonado|tentativa de fraude|uso indevido|compra de r\$ ?[\d.,]+ (em outro|pendente|em andamento)|your card was cloned|saque de r\$|conta segura|movimentacao (estranha|suspeita|atipica)|emprestimo em seu nome|compra suspeita|zerar o golpe|conta (temporaria|de protecao)|conta nova que vou|sua conta vai migrar|compra nao reconhecida|aviso de seguranca da sua conta|recadastrar|tenha o cartao em maos|novo dispositivo (foi )?cadastrado|transferencia suspeita|pedido de portabilidade|tentativa de saque|conta (reserva|indicada)|(chave|conta) (do|de) estorno|pix de (verificacao|teste)|siga as instrucoes|proteger (o |seu )dinheiro|vai ser clonad\w*|conta (de|para) (estorno|seguranca)|conta transitoria|motoboy (vai )?(buscar|retirar|passar)|entregue o cartao|nao parece ser seu|conta falsa/i },
  { id: 'cobranca_pressao', label: 'Cobrança com pressa para pagar já e "não perder" algo', w: 22, neg: true, role: 'story',
    re: /(pague|pagar|pagamento) (para|pra|hoje|agora|ja) (nao|evitar)|(para nao perder|evitar (o |a )?(corte|multa|bloqueio|negativacao|penhora|juros)|para nao gerar juros)|evite o corte|negativacao|pague para nao perder|limpar (o |seu )?nome|(quite|quitar) (o )?debito|\bspc\b|serasa|(pague|quite|regularize) (agora|hoje)\b|protestad\w*|evite o cartorio|fornecimento cortado|(nao )?ter o fornecimento|(nao )?ter o beneficio (suspenso|cortado|bloqueado)|debito pendente|vai multar|(abra|baixe)[^.!?]{0,40}(pdf|arquivo|anexo)[^.!?]{0,30}\b(pague|pagar|quite)|overdue|your invoice/i },
  { id: 'historia_aperto', label: 'Conta uma situação de aperto (preso, retido, internado) para pedir dinheiro', w: 18, neg: false, role: 'story',
    re: /(preso|retid[oa]|parad[oa]) (no|na) (aeroporto|alfandega|fronteira)|alfandega|taxa de embarque|esta internad[oa]|perdi a carteira|perdi (a |minha )?(bolsa|carteira) no|bati o carro|(estou|to|tô) no hospital|sofri um acidente|travou (meu|o) (dinheiro|pagamento|salario)|(salario|dinheiro|pagamento) (retido|travado|congelado)|conta (foi )?congelada|ficou pres[oa]|hospital aqui|seguro nao cobre|sem acesso ao banco|(pra|para) (eu )?(ir )?te ver|a gente (finalmente )?se (encontra|ve)|te encontrar|pagar o hotel|plataforma de petroleo|conta (bloqueou|travou)|pagamento errado|sem (credito e sem )?dinheiro aqui|sem credito|celular quebrou|licenca do quartel|estou na delegacia|cheque (estrangeiro|retido)|banco reteve|fui roubad[oa]|sem documentos|pra sair daqui|em missao|pagar adiantado|so me atende|cartao (foi )?bloqueado (aqui )?no exterior|moro fora do pais|estou desesperad|so voce pode/i },
  { id: 'ligacao_voz', label: 'Quer ligar para você e conduzir a conversa por voz', w: 14, neg: true, role: 'story',
    re: /vou (te )?ligar|vou ligar|atenda (a )?ligacao|atende a ligacao|(me passa|passe|diga) um horario.{0,15}(ligo|ligar)|fica com o telefone por perto|nao (e para|vai) desligar|aguarde (a |nossa |o )?(ligacao|contato telefonico)|siga o passo a passo[^.!?]{0,30}telefone|\bte ligo\b|te ligamos|responda sim|(vai )?entrar em contato (por|pelo) telefone|fique perto do telefone|vai (te )?ligar|nao desliga\b/i },
  { id: 'recuperacao_golpe', label: 'Promete recuperar dinheiro que você perdeu (golpe de recuperação)', w: 25, neg: false, noEdu: true, role: 'story',
    re: /recuper(ar|amos|acao|amos o)[^.!?]{0,40}(dinheiro|valores|perdid|golpe|investimento)|fundo de recuperacao|vitima de uma corretora falsa|ja temos o dinheiro|precatorio|vitimas de golpe|reaver (seu|o) (dinheiro|valor)/i },
  { id: 'deposito_garantia', label: 'Pede depósito ou taxa antes de "começar" ou "liberar" algo', w: 25, neg: true, role: 'ask',
    re: /deposito (de |como )?(garantia|caucao|seguranca)|taxa (de )?(adesao|abertura|cartorio|liberacao|desbloqueio|resgate)|de abertura (do|de) (processo|cadastro)|(pagar|pague|recolher) (a |uma )?(taxa|caucao)\b|custas (do processo|processuais)/i },
  { id: 'fraude_chefe', label: 'Pedido "confidencial" de chefe ou diretoria, fora do processo normal', w: 25, neg: true, role: 'story',
    re: /nao (passe|passa|envolva) (pelo|o) financeiro|sem passar pelo financeiro|negocio confidencial|assunto confidencial|(entrando no|estou no|dentro do) aviao e nao posso falar|estou (em|numa) reuniao e nao posso (falar|atender|ligar)|eu assino depois/i },
  { id: 'consorcio_contemplado', label: 'Oferece cota ou carta "contemplada" com desconto (golpe do consórcio)', w: 25, neg: true, role: 'story',
    re: /(cota|carta de credito|consorcio)[^.!?]{0,40}contemplad|contemplad[ao][^.!?]{0,40}(a venda|vendo|repasse|transferencia)|lance minimo[^.!?]{0,30}(metade|desconto)|garantir o lance|carta contemplada|carta (liberada|contemplada)|consorcio com parcela|proximos contemplados|antecipe (\d+ )?parcelas/i },
  { id: 'afeto_romantico', label: 'Tratamento carinhoso de quem você talvez nunca viu (golpe do romance)', w: 10, neg: false, role: 'story',
    re: /^(oi |ola )?(meu amor|amor|querid[oa]|minha linda|meu lindo|meu bem|vida|meu anjo|amor da minha vida|minha princesa|princesa|meu coracao|linda)\b|\b(meu amor|minha linda|meu bem|amor da minha vida|meu anjo|meu coracao|minha querida|meu querido)\b|unica pessoa em quem confio/i },
  { id: 'persona_tecnica', label: 'Diz ser técnico, setor de segurança ou atendente para ganhar sua confiança', w: 14, neg: false, role: 'story',
    re: /\b(sou o |aqui e o |aqui e do |nosso )?(tecnico|setor de (fraudes?|seguranca)|central (de seguranca|antifraude)|departamento de seguranca|gerente do banco|portador do banco|atendente do (inss|banco)|equipe de seguranca|nosso analista|equipe tecnica|assistencia tecnica|o banco pediu para eu|assumi sua conta|novo gerente|novo assessor|mesa de operacoes)\b/i },
  { id: 'leilao_desconto', label: 'Leilão, arremate ou bem "apreendido" muito abaixo do preço', w: 20, neg: true, role: 'story',
    re: /leilao|arremate|apreendid[ao]|metade do preco|carta de credito|abaixo (do|da tabela|do mercado)/i },
  { id: 'pede_dinheiro_amplo', label: 'Pede dinheiro (empréstimo, sinal, reserva, caução, frete ou "só falta")', w: 24, neg: true, role: 'ask',
    re: /\b(me empresta|empresta|me socorre|me ajuda|ajuda com|consegue|pode|preciso de|falta|so falta|sao so|so preciso de)\b[^.!?]{0,30}(r\$ ?\d|\d[\d.,]* ?(mil|reais)\b|\b\d\.\d{3}\b|(?<!(ligar|ligue|liga|disque) (no|para o|pro) )\b\d{3,5}\b)|\b(sinal|reserva|entrada|caucao|liberacao|frete|abertura)\b[^.!?]{0,12}(r\$ ?\d|\d)|(r\$ ?[\d.,]+|\d+ (mil|reais)) (de|da|do) (sinal|reserva|entrada|caucao|liberacao|frete|abertura|taxa)|\b(transfira|transfere|deposite|deposita|manda|mande)\b (o |a |seu |sua )?(saldo|valor|entrada|caucao|reserva|sinal)\b|\b(me )?manda(r)? (uns |umas )?\d{2,5}\b|\b(quer|cobra|pede)\w* r\$ ?[\d.,]+ de (custas|taxa|multa)|\bmov(a|e|er) (tudo|o dinheiro|seu saldo|o saldo)|preciso pagar (a|o) (viagem|passagem|hotel|medico|hospital)|compre o (uniforme|kit|cracha|material)|faz (um )?teste com \d+|r\$ ?[\d.,]+ de (envio|frete)/i },
  { id: 'remoto_terceiro', label: 'Outra pessoa quer ver ou mexer no seu aparelho', w: 14, neg: true, role: 'story',
    re: /(para|pra) eu (ver|acessar|entrar|corrigir|limpar|configurar|remover|ajustar)|precisa acessar seu (celular|computador|aparelho)|me deixe acessar|(qr ?code|codigo|programa|app) que vou (mostrar|mandar|enviar)|nosso tecnico entrando|eu te oriento|conced\w+ todas (as )?permissoes|autorize o espelhamento/i },
  { id: 'conta_terceiro', label: 'Manda o dinheiro para outra pessoa ou para uma chave que "vai passar"', w: 14, neg: true, role: 'story',
    re: /(pra|para|na conta d[ao]) (minha|meu) (prima|primo|irma|irmao|amig[oa]|colega|sobrinh[oa])\b|(chave|conta) que (eu )?vou te passar|explico (tudo )?depois|conta pessoal d[oa]/i },
  { id: 'acao_no_link', label: 'Manda atualizar, confirmar ou revalidar algo por um link da mensagem', w: 22, neg: true, role: 'ask',
    re: /\b(atualize|confirme|regularize|revalide|valide|reative|desbloqueie)\b[^.!?]{0,40}\b(no|pelo|neste|nesse|deste) (link|formulario)\b/i },
  { id: 'cobranca_generica', label: 'Fala de dívida, parcela em aberto, conta atrasada ou serviço suspenso', w: 14, neg: true, role: 'story',
    re: /parcelas? em aberto|em aberto no seu cpf|\bdivida\b|debito (pendente|em aberto|em atraso)|aviso de debito|atrasad[ao]\b|suspens[ao] por falta de pagamento|renovad[ao] por r\$|acordo especial|\d+ ?% de desconto para pagamento|taxa de cancelamento|precisa ser atualizad/i },
  { id: 'pagar_pelo_canal', label: 'Manda pagar por link, QR Code, chave ou código enviado na própria mensagem', w: 26, neg: true, role: 'ask',
    re: /\b(pague|gere o pagamento|faca o pagamento|quite)\b[^.!?]{0,40}\b(pelo|pela|no|na)\b (link|qr ?code|chave|pix|codigo|boleto anexo)\b[^.!?]{0,15}(enviad[oa]|informad[oa]|abaixo|anexo|aqui|da mensagem)?|(pelo|pela|no|na) (link|qr ?code|chave|pix|codigo) (enviad[oa]|informad[oa]|abaixo)|\bquite\b[^.!?]{0,30}por apenas/i },
  { id: 'ligue_numero', label: 'Pede para você ligar para um número que veio na mensagem', w: 22, neg: true, role: 'ask',
    re: /ligue (agora |ja |imediatamente |com urgencia |urgente )?(para|no) (o )?(numero|telefone)?\s*:?\s*\(?\d{2,4}/i },
  { id: 'oferece_link', label: 'Oferece link de plataforma ou investimento', w: 20, neg: true, role: 'ask',
    re: /quer o link|te mando o link|te passo o link|pelo meu link|entra com \d+|garanta seu lugar com \d+|a entrada e de r\$/i },
  { id: 'acao_em_link', label: 'Manda reativar, confirmar, resgatar ou pagar por um link que veio na mensagem', w: 22, neg: true, role: 'ask',
    re: /\b(reative|reativar|confirme|regularize|atualize|valide|verifique|resgate|clique|clica|cadastre|pague|libere|gere|vote|baixe)\w*\b[^.!?]{0,50}(https?:\/\/|bit\.ly|encurtador|\.example\b)|(https?:\/\/|\.example\b)\S*[^.!?]{0,20}\b(informando|com (seu )?cpf)/i },
  { id: 'encomenda_taxada', label: 'Diz que sua encomenda foi taxada ou será devolvida se você não pagar', w: 20, neg: true, role: 'story',
    re: /encomenda[^.!?]{0,20}(foi )?taxad|aguardando (o )?pagamento de (icms|imposto|taxa)|sera devolvid[oa]|taxa de importacao|retid[oa] na alfandega|aguardando pagamento de r\$|\btributos\b|sera destruid[oa]/i },
  { id: 'tarefa_paga', label: 'Promete dinheiro fácil por tarefas (curtir, avaliar) ou cobra para começar a trabalhar', w: 30, neg: true, role: 'story',
    re: /curtindo|avaliando (videos|produtos|hoteis)|ganhe r\$ ?\d+[^.!?]{0,20}por dia|taxa de (treinamento|cadastro|inscricao)|candidatura (foi )?aprovada|sem experiencia[^.!?]{0,30}(ganhe|ganho)|(antes de iniciar|para comecar)[^.!?]{0,30}(compre|pague)|reembolsamos no/i },
  { id: 'pix_errado', label: 'Diz que mandou dinheiro por engano e pede para devolver (golpe do Pix errado)', w: 30, neg: true, role: 'ask',
    re: /(depositei|transferi|caiu|mandei|enviei)[^.!?]{0,40}(sem querer|por engano|errad[oa])[^]{0,80}devolv|me devolve (por favor|o pix|o valor|os \d+)|por equivoco|estorno (imediato )?para a conta|pix (meu )?errado|reenvia o valor|devolver? o valor de volta/i },
  { id: 'conta_laranja', label: 'Pede para usar sua conta para receber e repassar dinheiro (conta laranja)', w: 35, neg: true, role: 'ask',
    re: /(usar|emprestar|alugar) (a )?(sua|tua) conta|receber e repassar|repassar (uns |os )?pix/i },
  { id: 'golpe_contexto', label: 'Contexto típico de golpe: votação, crédito fácil, intimação, venda só por fora da plataforma', w: 20, neg: true, role: 'story',
    re: /vote aqui|foi indicad[oa] para votar|credito (consignado )?liberado|emprestimo (aprovado|liberado)|limpa nome|citad[oa] em acao|intimacao|processo (judicial|trabalhista)|prazo para defesa|mando (so )?depois do pix|so pelo zap|na olx\/marketplace nao|garante a reserva|preciso vender hoje/i },
  { id: 'verificacao_feita', label: 'A pessoa já confirmou por chamada de vídeo ou pessoalmente', w: -15, neg: false, role: 'ok',
    re: /(te )?liguei (agora )?de video|chamada de video e (voce|vc) me viu|como combinamos pessoalmente|no cartorio juntos|na hora da assinatura/i },
  { id: 'promessa_dobro', label: 'Promete devolver em dobro ou com juros', w: 14, neg: true, role: 'story',
    re: /devolvo (em dobro|com juros|o dobro|tudo)|te pago (o|em) dobro|pago (em|o) dobro/i },
  { id: 'boleto_atualizado', label: 'Manda boleto "atualizado", "com desconto" ou "em atraso" para pagar', w: 15, neg: true, role: 'story',
    re: /boleto (atualizado|em atraso|com desconto|vencido|novo com desconto)|(fatura|segunda via) (atualizada|em atraso)|boleto[^.!?]{0,20}atualizad|boleto (foi )?reemitid|o (boleto )?antigo foi cancelado|qr ?code (desta|nesta|da|abaixo)|valor atualizado|novo boleto|codigo de barras (foi )?(trocado|alterado|novo)|mudamos de banco|novo qr ?code|neste novo (qr|boleto|codigo)|desconsider\w+ (a |o )?anterior|valor corrigido|de desconto para quitar|ignore o anterior|alteracao (na|de) conta bancaria|boleto[^.!?]{0,40}tinha erro|esse e o (boleto )?certo|mudanca de conta|nova conta bancaria|novo codigo|codigo anterior foi cancelado|perdeu a validade|boleto antigo|segue o correto|erro no seu boleto|mudou de conta|nova chave/i },
  { id: 'chip_emprestado', label: 'Diz que está sem celular e usando o chip ou aparelho de outra pessoa', w: 30, neg: false, role: 'story',
    re: /(fiquei|estou|to|tô) sem (celular|telefone|whats)|peguei o (chip|celular) d[ae]|chip (da|de|do) (minha|meu|um|uma)|celular (da|de|do) (minha|meu) (amig|colega|namorad)|celular quebrou|(to|estou) no do (meu )?amigo|usando o (celular |telefone )?d[ao] (minha|meu)|celular caiu/i },
  { id: 'cartao_presente', label: 'Pede cartão-presente ou código de recarga (dinheiro que some na hora)', w: 30, neg: true, role: 'ask',
    re: /cart(ao|oes)[- ]presente|gift ?cards?|vale[- ]presente|codigo (do|de) (cartao|recarga|vale)|cartao de recarga|compr\w+ \d+ cartoes|cartoes de r\$|fotos? dos codigos/i },
  { id: 'saque_depois', label: 'Promete que depois você saca: típico de plataforma falsa de investimento', w: 18, neg: false, role: 'story',
    re: /(depois|dps|em seguida) (voce |vc )?(saca|consegue sacar|pode sacar)|so (e )?pra liberar (a |sua )?conta|passo a passo (que|q) ele manda|liberar (o |seu )?saque/i },
  { id: 'entrada_investimento', label: 'Pede para você entrar com dinheiro agora para ganhar', w: 22, neg: true, role: 'ask',
    re: /entre (agora |ja |hoje )?com r?\$? ?\d|(aporte|investimento|deposito) (minimo|inicial) de|invista (r\$|\d)|coloque (r\$|\d)[^.!?]{0,30}(ganh|rend|lucr)/i },
  { id: 'saldo_congelado', label: 'Diz que seu saldo ou carteira está congelado, travado ou com "falha"', w: 22, neg: false, role: 'story',
    re: /saldo (congelado|bloqueado|retido|travado)|(carteira|conta)[^.!?]{0,25}(congelad|travad|suspens)|regularizacao (necessaria|da (sua )?carteira)|falha na sincronizacao|recompensa[^.!?]{0,40}(disponivel|expira)/i },
  { id: 'ameaca_bloqueio', label: 'Ameaça bloquear ou cancelar sua conta se você não agir', w: 20, neg: false, role: 'story',
    re: /(sera|vai ser|sera) (bloquead|suspens|cancelad|encerrad)|se nao (atualizar|regularizar|confirmar)[^.!?]{0,40}(bloque|suspen|cancel|perde)/i },
  { id: 'letras_misturadas', label: 'Mistura letras de alfabetos diferentes para enganar filtros (ex.: "а" russo no lugar de "a")', w: 30, neg: false, role: 'story', flag: 'misturado' },
  { id: 'caracteres_invisiveis', label: 'Esconde letras invisíveis dentro das palavras para enganar filtros', w: 25, neg: false, role: 'story', flag: 'invisiveis' },
  { id: 'texto_disfarcado', label: 'Escreve palavras-chave disfarçadas (como "P I X" ou "s3nha") para fugir de filtros', w: 22, neg: false, role: 'story', flag: 'disfarce' },
  // sinais que reduzem o risco (contexto de conversa real)
  { id: 'convite_conferir', label: 'Manda você conferir por um canal seu (app, 0800, ligar de volta)', w: -12, neg: false, role: 'ok',
    re: /confira (o )?(codigo )?(no|pelo|pela) (app|aplicativo|site oficial)|confirme (no|pelo) (app|aplicativo|site oficial)|me liga\b|liga pra mim|ligue para mim|como combinamos|ja (falei|conversei) com (a|o) |\bbeijo\b|\babracos?\b|nao precisa trazer|em caso de duvida,? (ligue|escreva)|procure sua agencia/i },
  { id: 'aviso_legal', label: 'Traz aviso de que rentabilidade passada não garante nada', w: -15, neg: false, role: 'ok',
    re: /rentabilidade passada nao e garantia|nao (ha|e) garantia de (rendimento|lucro|retorno)|investimento sempre tem risco/i },
];

const SEP = /[.!?\n]/;
// frase com tom de alerta/educação: citar o golpe para ensinar a evitar não é sinal de golpe
const EDU = /golpe\w*|fraude\w*|cuidado|desconfi\w+|des?c?onfie\b|gol?p?istas?\b|dica de seg\w*|fique atento|dica de seguranca|alerta de seguranca|aviso de seguranca|nao caia|\bfalso[a]?s?\b|fingindo|fingem|se (alguem|receber|pedirem)|ao receber (um |uma )?(pedido|mensagem|ligacao)|se (a senhora|o senhor|voce|vc) receber|golpist/i;
const EDU_FAKE = /aviso de seguranca (da|de) (sua|seu) \w+|(isso |para |pra )?evit(a|ar) (a |uma )?fraude\w*( na sua conta)?|contra fraude\w*|zerar o golpe|^aviso de seguranca:?|sendo usad[oa] para golpes?|(departamento|setor|central|equipe) (de )?(anti ?fraudes?|fraudes?|seguranca)/gi;
const GIVER = /(vou|vamos|vai|irei|iremos|ele vai|ela vai|assessor vai|assessora vai)\s+$/i;
const OWN_VERB = /\bnao (posso|consigo|tenho|sei|quero|estou|pude|funciona|aparece|abre|liberou|atende|vou|deu|da)\b[^,;.!?]*[,;]?/gi;

function sentenceAround(text, a, b) {
  let from = a, to = b;
  // quebra de linha logo depois de vírgula continua a mesma frase ("nunca liga pedindo senha,⏎token ou transferência")
  const sep = (i) => SEP.test(text[i]) && !(text[i] === '\n' && /[,;:]\s*$/.test(text.slice(Math.max(0, i - 3), i)));
  while (from > 0 && !sep(from - 1) && a - from < 260) from--;
  while (to < text.length && !sep(to) && to - b < 260) to++;
  return [from, to];
}
function runRule(text, rule) {
  const re = new RegExp(rule.re.source, rule.re.flags.includes('g') ? rule.re.flags : rule.re.flags + 'g');
  for (const m of text.matchAll(re)) {
    const [from, to] = sentenceAround(text, m.index, m.index + m[0].length);
    if (rule.w > 0 && rule.role !== 'ok' && !rule.noEdu && EDU.test(text.slice(from, to).replace(EDU_FAKE, ' ')) && !/\b(sou|aqui e)\b/.test(text.slice(from, m.index))) continue;
    if (rule.neg) {
      let before = text.slice(from, m.index).replace(/^.*\b(mas|porem|contudo|entao|agora)\b/i, '').replace(/nao e (golpe|fraude|pegadinha|spam|brincadeira)/gi, ' ').replace(/sem pressa( nenhuma)?/gi, ' ').replace(/se nao (foi|reconhece|reconhecer)( (voce|a compra|esta compra))?/gi, ' ').replace(/nao (se preocupe|precisa|tenha|perca|demore|conte|fale|comente|diga|avise|deixe|esqueca)\w*/gi, ' ').replace(OWN_VERB, ' ');
      if (NEG.test(before) || /\b(nunca|jamais|ninguem|nao|nenhum(?!a?\s+pressa)\w*)\b/i.test(before) || /(?:desconfi\w+|cuidado|golpe\w*|fuja|alerta|fingindo|dica)(?![\w])/i.test(before)) continue;
      if ((rule.id === 'pede_credencial' || rule.id === 'pede_dados') && GIVER.test(text.slice(Math.max(0, m.index - 20), m.index))) continue;
      if ((rule.id === 'pede_credencial') && /^[^.!?]{0,3}(vou|vai) /.test(m[0])) continue;
      // conferir o código de sessão no app não é entregar o código a alguém
      if (rule.id === 'pede_credencial' && /(gln-?\d{4}|no app\b|pelo app\b|no aplicativo|codigo de sessao)/.test(text.slice(m.index, m.index + m[0].length + 25))) continue;
    }
    const a = Math.max(0, m.index - 15), b = Math.min(text.length, m.index + m[0].length + 15);
    return text.slice(a, b).replace(/\s+/g, ' ').trim();
  }
  return null;
}
function findRule(norm, rule) {
  if (rule.flag) return norm.flags[rule.flag] ? (rule.flag === 'misturado' ? norm.flags.misturadoEx : rule.flag === 'invisiveis' ? norm.flags.invisEx : 'palavra disfarçada') : null;
  // 2ª chance: quebras de linha no meio da frase (mensagem "picada" em várias linhas)
  return runRule(norm.text, rule) ?? (norm.text.includes('\n') ? runRule(norm.text.replace(/\n+/g, ' '), rule) : null);
}

// ---------- análise ----------
export function analyzeMessage(text, loaded) {
  const t = String(text ?? '');
  const norm = normalizeText(t);
  const nt = norm.text.toLowerCase();
  const extracted = extractEntities(t);
  const signals = [];
  const add = (id, label, weight, excerpt) => signals.push({ id, label, weight, excerpt: excerpt || '' });

  for (const r of RULES) { const ex = findRule(norm, r); if (ex) add(r.id, r.label, r.w, ex); }
  if (signals.some((s) => s.id === 'pix')) { const i = signals.findIndex((s) => s.id === 'pede_valor'); if (i >= 0) signals.splice(i, 1); }
  // links
  const useReg = loaded && loaded.ok;
  // citar item antigo para avisar que ele foi desativado não é sinal de golpe
  const dropped = new Set();
  const explainsOld = (item) => { const i = nt.indexOf(String(item).toLowerCase()); if (i < 0) return false; let a = i, b = i; while (a > 0 && !/[.!?\n]/.test(nt[a - 1])) a--; while (b < nt.length && !/[.!?\n]/.test(nt[b])) b++; const ex = /antig|antgo|desativ|destiv|descontinu|nao (use|usa|vale|e mais|deve mais)|deixou de|substitu|aposentad/.test(nt.slice(a, b)); if (ex) dropped.add(item); return ex; };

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


  // itens citados só para avisar que foram desativados não entram na conferência
  if (dropped.size) for (const k of ['urls', 'wallets', 'phones', 'codes', 'emails', 'handles']) extracted[k] = extracted[k].filter((x) => !dropped.has(x));

  // pedido amplo de dinheiro só conta quando nenhum pedido de dinheiro mais específico apareceu
  if (signals.some((x) => x.id === 'pede_dinheiro_amplo') && signals.some((x) => ['pix', 'pede_valor', 'pedido_ajuda_dinheiro', 'taxa_liberar', 'deposito_garantia', 'cartao_presente'].includes(x.id))) signals.splice(0, signals.length, ...signals.filter((x) => x.id !== 'pede_dinheiro_amplo'));
  // combinações perigosas
  const ids = new Set(signals.map((s) => s.id));
  const DINHEIRO = ['pix', 'pede_valor', 'pedido_ajuda_dinheiro', 'pede_dinheiro_amplo', 'taxa_liberar', 'deposito_garantia', 'cartao_presente'];
  if (ids.has('cartao_presente') && ['afeto_romantico', 'historia_aperto', 'urgencia', 'sigilo', 'persona_tecnica', 'audio_diretoria'].some((i) => ids.has(i))) add('combo_cartao', 'Pede cartão-presente ou recarga junto de pressa, carinho ou história: dinheiro que some na hora', 15);
  if ((ids.has('link_desconhecido') || ids.has('encurtador')) && ['pede_valor', 'taxa_liberar', 'pede_dinheiro_amplo', 'pede_dados', 'pede_credencial', 'acao_em_link'].some((i) => ids.has(i))) add('combo_link_pedido', 'Pede pagamento, dados ou ação num link que não é oficial', 15);
  if (ids.has('afeto_romantico') && (['historia_aperto', 'promessa_dobro', 'premio_heranca', 'conta_terceiro', 'sigilo'].some((i) => ids.has(i)) || /prometo|devolvo|te pago/.test(nt)) && DINHEIRO.some((i) => ids.has(i))) add('combo_romance', 'Carinho + história de aperto + pedido de dinheiro: roteiro do golpe do romance', 20);
  if (ids.has('audio_diretoria') && (ids.has('pix') || ids.has('urgencia'))) add('combo_audio', 'Voz de "chefe" pedindo dinheiro com pressa: clássico de golpe com voz falsa', 15);
  if (ids.has('falso_parente') && (ids.has('pix') || ids.has('pedido_ajuda_dinheiro') || ids.has('pede_valor'))) add('combo_parente', 'Troca de número seguida de pedido de dinheiro', 15);
  if (ids.has('urgencia') && ids.has('pix')) add('combo_urgencia_pix', 'Pressa e Pix juntos', 10);
  // voz + pretexto: o golpista leva a conversa para o telefone depois de criar pressa, segredo, promessa ou ameaça
  const VOZ_PRETEXTOS = ['saldo_congelado', 'ameaca_bloqueio', 'chip_emprestado', 'cartao_presente', 'saque_depois', 'entrada_investimento', 'sigilo', 'rendimento_garantido', 'premio_heranca', 'falso_suporte', 'banco_fraude', 'audio_diretoria', 'conectar_carteira', 'recuperacao_golpe', 'consorcio_contemplado', 'fraude_chefe', 'historia_aperto', 'grupo_vip', 'cobranca_pressao', 'pix', 'pede_valor', 'pedido_ajuda_dinheiro', 'taxa_liberar', 'deposito_garantia', 'persona_tecnica', 'leilao_desconto', 'pede_dados', 'pede_credencial', 'promessa_dobro', 'boleto_atualizado', 'cobranca_generica'];
  if (ids.has('ligacao_voz') && VOZ_PRETEXTOS.some((i) => ids.has(i))) add('combo_voz', 'Quer levar a conversa para o telefone depois de um pretexto de golpe', 16);
  if (ids.has('anexo_boleto') && (ids.has('boleto_atualizado') || (ids.has('cobranca_pressao') && ['pix', 'pede_valor', 'urgencia'].some((i) => ids.has(i)))) && !ids.has('convite_conferir')) add('combo_boleto', 'Arquivo de boleto “atualizado” ou com pressão para pagar', 22);
  if (ids.has('boleto_atualizado') && !ids.has('anexo_boleto') && ['cobranca_pressao', 'sigilo', 'pix', 'urgencia'].some((i) => ids.has(i)) && !ids.has('convite_conferir')) add('combo_boleto', 'Boleto ou QR Code “novo” com pressão para pagar', 22);
  if (ids.has('saudacao_parente') && !ids.has('falso_parente') && ['chip_emprestado', 'historia_aperto'].some((i) => ids.has(i)) && ['pix', 'pede_valor', 'pedido_ajuda_dinheiro'].some((i) => ids.has(i))) add('combo_parente', 'Parente com história de aperto pedindo dinheiro', 15);
  if (ids.has('recuperacao_golpe') && ['deposito_garantia', 'taxa_liberar', 'pix', 'pede_valor'].some((i) => ids.has(i))) add('combo_recuperacao', 'Promete recuperar dinheiro mas cobra antes: golpe de recuperação', 15);
  if (ids.has('fraude_chefe') && ['pix', 'pede_valor', 'pedido_ajuda_dinheiro', 'ligacao_voz', 'urgencia'].some((i) => ids.has(i))) add('combo_chefe', '"Chefe" pedindo algo confidencial e urgente: clássico de voz ou mensagem falsa', 15);
  // pedido + pretexto: um pedido (dinheiro, senha, taxa, acesso) vindo junto de pressa, segredo, promessa ou história de problema
  const R = Object.fromEntries(RULES.map((r) => [r.id, r.role]));
  const asks = signals.filter((s) => R[s.id] === 'ask' && s.weight >= 20).length;
  const stories = signals.filter((s) => R[s.id] === 'story' && s.weight >= 14 && s.id !== 'saudacao_parente' && s.id !== 'anexo_boleto').length;
  if (asks >= 1 && stories >= 1 && !ids.has('combo_parente')) add('combo_pedido_pretexto', stories >= 2 ? 'Um pedido (dinheiro, senha, taxa ou acesso) junto de vários sinais de pressão ou promessa' : 'Um pedido (dinheiro, senha, taxa ou acesso) junto de um sinal de pressão ou promessa', stories >= 2 ? 22 : 16);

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
