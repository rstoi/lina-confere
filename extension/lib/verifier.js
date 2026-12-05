// Lina Confere — Verificador de canais oficiais (FICTÍCIOS). Roda no navegador e no Node.
// Regra de ouro: "não reconhecido" NÃO significa "golpe comprovado". Assinatura inválida ou
// registro vencido => sempre "nao_confirmavel", nunca "oficial".
import { verifyEd25519, canonicalJSON } from './ed25519.js';

// ---------- utilitários ----------
const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
/** SHA-256 síncrono (hex) de uma string UTF-8. */
export function sha256HexSync(str) {
  const msg = new TextEncoder().encode(str);
  const l = msg.length, nb = ((l + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(nb); buf.set(msg); buf[l] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(nb - 8, Math.floor((l * 8) / 4294967296)); dv.setUint32(nb - 4, (l * 8) >>> 0);
  const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const w = new Uint32Array(64);
  const rr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < nb; o += 64) {
    for (let t = 0; t < 16; t++) w[t] = dv.getUint32(o + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = rr(w[t-15],7) ^ rr(w[t-15],18) ^ (w[t-15] >>> 3), s1 = rr(w[t-2],17) ^ rr(w[t-2],19) ^ (w[t-2] >>> 10);
      w[t] = (w[t-16] + s0 + w[t-7] + s1) >>> 0;
    }
    let [a,b,c,d,e,f,g,h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rr(e,6) ^ rr(e,11) ^ rr(e,25), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
      const S0 = rr(a,2) ^ rr(a,13) ^ rr(a,22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0]=(H[0]+a)>>>0;H[1]=(H[1]+b)>>>0;H[2]=(H[2]+c)>>>0;H[3]=(H[3]+d)>>>0;H[4]=(H[4]+e)>>>0;H[5]=(H[5]+f)>>>0;H[6]=(H[6]+g)>>>0;H[7]=(H[7]+h)>>>0;
  }
  return H.map((x) => x.toString(16).padStart(8, '0')).join('');
}

export function normalizeNoticeText(t) { return String(t).normalize('NFC').replace(/\s+/g, ' ').trim(); }

export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j-1] + 1, prev[j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
/** Damerau-Levenshtein (distância de edição com troca de letras vizinhas contando como 1). */
export function damerau(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  const d = Array.from({ length: m + 1 }, (_, i) => { const r = new Array(n + 1).fill(0); r[0] = i; return r; });
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) d[i][j] = Math.min(d[i][j], d[i-2][j-2] + 1);
  }
  return d[m][n];
}

// punycode (RFC 3492) decode, para detectar xn-- com letras de outros alfabetos
function punyDecodeLabel(input) {
  const base = 36, tMin = 1, tMax = 26, skew = 38, damp = 700;
  const out = []; let n = 128, i = 0, bias = 72;
  let basic = input.lastIndexOf('-'); if (basic < 0) basic = 0;
  for (let j = 0; j < basic; j++) out.push(input.charCodeAt(j));
  const adapt = (d, np, first) => { let k = 0; d = first ? Math.floor(d / damp) : d >> 1; d += Math.floor(d / np); for (; d > ((base - tMin) * tMax) >> 1; k += base) d = Math.floor(d / (base - tMin)); return Math.floor(k + ((base - tMin + 1) * d) / (d + skew)); };
  for (let idx = basic > 0 ? basic + 1 : 0; idx < input.length;) {
    const oldi = i; let w = 1;
    for (let k = base; ; k += base) {
      if (idx >= input.length) throw new Error('puny');
      const c = input.charCodeAt(idx++);
      const digit = c - 48 < 10 ? c - 22 : c - 65 < 26 ? c - 65 : c - 97 < 26 ? c - 97 : base;
      if (digit >= base) throw new Error('puny');
      i += digit * w;
      const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
      if (digit < t) break;
      w *= base - t;
    }
    bias = adapt(i - oldi, out.length + 1, oldi === 0);
    n += Math.floor(i / (out.length + 1)); i %= out.length + 1;
    out.splice(i++, 0, n);
  }
  return String.fromCodePoint(...out);
}
export function decodePunycodeHost(host) {
  return host.split('.').map((l) => { if (!l.startsWith('xn--')) return l; try { return punyDecodeLabel(l.slice(4)); } catch { return l; } }).join('.');
}

const CONFUSABLES = { 'а':'a','е':'e','о':'o','р':'p','с':'c','х':'x','у':'y','і':'i','ј':'j','ѕ':'s','ԁ':'d','ӏ':'l','һ':'h','ɡ':'g','ı':'i','ο':'o','α':'a','ν':'v','ρ':'p','ⅼ':'l','ǀ':'l','ɩ':'i','ᴅ':'d','ց':'g',
  // mais letras gregas/cirílicas/armênias que imitam latinas (estilo UTS #39 "confusables")
  'ε':'e','ι':'i','κ':'k','τ':'t','υ':'u','χ':'x','β':'b','η':'n','μ':'m','ω':'w','γ':'y','ѡ':'w','ԛ':'q','ԝ':'w','к':'k','м':'m','н':'h','т':'t','в':'b','ӓ':'a','ё':'e','ї':'i','ӧ':'o','ү':'y','ʋ':'v','ℓ':'l','ⅰ':'i','ⅴ':'v','ⅹ':'x','ⅿ':'m','ⅾ':'d','օ':'o','ս':'u','ո':'n','ա':'w','ɑ':'a','ꜱ':'s','ɴ':'n','ʟ':'l','ᴍ':'m','ᴏ':'o','ᴘ':'p','ᴛ':'t','ᴜ':'u','ᴠ':'v','ᴡ':'w','ᴢ':'z' };
const INVISIBLE = /[­͏؜ᅟᅠ឴឵᠋-᠎​-‏‪-‮⁠-⁯ㅤ︀-️﻿ﾠ]/g;
/** "Esqueleto": reduz um texto a uma forma comparável, juntando letras que se parecem (I/l, 0/o, rn/m...). */
export function skeleton(s) {
  let t = String(s).replace(INVISIBLE, '').normalize('NFKD').replace(/[̀-ͯ]/g, '');
  t = Array.from(t).map((c) => CONFUSABLES[c] || c).join('');
  t = t.replace(/[I|]/g, 'l'); // maiúsculo I e barra viram "l" antes de minusculizar
  t = t.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/rn/g, 'm').replace(/vv/g, 'w');
  return t;
}
// Esqueleto "forte" para comparar endereços: além do skeleton(), junta i/l/j (letras de haste), cl/d, e remove separadores.
const squash = (s) => skeleton(s).replace(/[ij]/g, 'l').replace(/cl/g, 'd').replace(/[-_.\s]/g, '');

const SHORTENERS = ['bit.ly','tinyurl.com','t.co','cutt.ly','is.gd','goo.gl','rb.gy','shorturl.at','ow.ly','tiny.cc','wa.me','l.wl.co','encurta.example','short.example'];

const SOCIAL = ['instagram.com', 't.me', 'telegram.me', 'x.com', 'twitter.com', 'facebook.com', 'tiktok.com', 'instagram.example', 't.example', 'x.example'];

// ---------- registro ----------
export async function loadRegistry(registryObj, publicKeyHex, now = new Date()) {
  const bad = (status, reason) => ({ ok: false, status, registry: null, reason });
  const r = registryObj;
  if (!r || typeof r !== 'object' || !r.payload || typeof r.signature !== 'string' || !Array.isArray(r.payload.entries) || !Array.isArray(r.payload.revoked || [])
    || !r.payload.version || isNaN(Date.parse(r.payload.validUntil)) || isNaN(Date.parse(r.payload.issuedAt))) return bad('formato_invalido', 'O arquivo do registro está incompleto ou fora do formato esperado.');
  const ok = await verifyEd25519(r.signature, canonicalJSON(r.payload), publicKeyHex);
  if (!ok) return bad('assinatura_invalida', 'A assinatura do registro não confere. O arquivo pode ter sido alterado, então não dá para confiar nele.');
  if (Date.parse(r.payload.validUntil) < now.getTime()) return { ...bad('vencido', 'A lista oficial venceu em ' + r.payload.validUntil.slice(0, 10) + '. Ela precisa ser atualizada antes de ser usada.'), info: { version: r.payload.version, validUntil: r.payload.validUntil } };
  return { ok: true, status: 'valido', registry: r.payload, reason: 'Registro assinado e dentro do prazo.', keyId: r.keyId };
}

/** Confere a assinatura de um comunicado de notices.json. */
export async function verifyNoticeSignature(notice, publicKeyHex) {
  const { id, title, issuedAt, text, signature } = notice || {};
  return verifyEd25519(signature || '', canonicalJSON({ id, title, issuedAt, text }), publicKeyHex);
}

const idxCache = new WeakMap();
function indexOf(registry) {
  let ix = idxCache.get(registry); if (ix) return ix;
  const by = (list, t) => list.filter((e) => e.type === t);
  const rev = registry.revoked || [];
  // "núcleo" registrável de cada domínio (zonas .example: o penúltimo rótulo, ex. glina-investimentos). Oficiais primeiro.
  const cores = [];
  for (const [d, revoked] of [...by(registry.entries, 'domain').map((d) => [d, false]), ...by(rev, 'domain').map((d) => [d, true])]) {
    const labels = d.value.toLowerCase().split('.'); const core = labels.length >= 2 ? labels[labels.length - 2] : labels[0];
    if (!cores.some((c) => c.core === core)) cores.push({ core, sq: squash(core), dom: d, revoked });
  }
  ix = { by, all: registry.entries, rev, brands: (registry.brands || ['glina']).map(squash), cores };
  idxCache.set(registry, ix); return ix;
}

// ---------- limpeza e classificação da entrada ----------
const trimEdge = (s) => s.replace(/^[\s​-‍⁠﻿]+|[\s​-‍⁠﻿]+$/g, '');
const WRAP = { '(': ')', '[': ']', '{': '}', '<': '>', '“': '”', '"': '"', "'": "'", '‘': '’', '«': '»', '„': '“' };
/** Tira pontuação colada ao copiar (ponto final, vírgula), parênteses, colchetes, aspas e <...> em volta do item. */
function cleanWrap(s) {
  for (let i = 0; i < 8; i++) {
    const p = s; s = trimEdge(s);
    s = s.replace(/[.,;:!?"”’»›*'…]+$/, (m) => (/^\.{3}$|…/.test(m) && /^0x/i.test(s) ? m : ''));
    const f = s[0], c = WRAP[f];
    if (c && s.length > 2 && s.endsWith(c) && !s.slice(1, -1).includes(c) && !(c !== f && s.slice(1, -1).includes(f))) s = s.slice(1, -1);
    else if (c && !s.includes(c, 1)) s = s.slice(1);
    else if (/[)\]}>]$/.test(s)) { const o = { ')': '(', ']': '[', '}': '{', '>': '<' }[s.slice(-1)]; if (!s.includes(o)) s = s.slice(0, -1); }
    if (s === p) break;
  }
  return trimEdge(s);
}
const PREFIX = /^(?:(?:acesse|visite|veja|confira|entre em|mailto|tel|telefone|fone|cel|celular|whatsapp|zap|e-?mail|site|link|url|perfil|instagram|telegram|carteira|wallet|endere[cç]o|comunicado|c[oó]digo(?: de [a-z]+)?|sess[aã]o|assessor[ae]?|contato)(?:\.?:\s*|\.?\s+)|(?:ethereum|mailto|tel):\s*)/i;
const RE = {
  wallet: /^0x[0-9a-f]{40}$/i, walletPartial: /^0x[0-9a-f…\.\s]{3,}$/i,
  session: /^GLN[\s\-_:.]*(\d{4})$/i, assessor: /^ASS[\s\-_:.]*(\d{4})$/i, notice: /^COM[\s\-_:./]*(\d{4})[\s\-_:./]*(\d{3})$/i,
  email: /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/, handle: /^@[\p{L}\p{N}._]{2,40}$/u, phoneChars: /^[+()\d\s.\-]{8,22}$/,
  display: /^(.*?)<\s*([^<>\s@]+@[^<>\s@]+\.[^<>\s@]+?)\s*>[\s.,;)]*$/s,
};
const DASHES_RE = /[\u2010-\u2015\u2212\ufe58\ufe63\uff0d]/g;
const MD_LINK = /^\[[^\]]*\]\(\s*<?([^()\s<>]+)>?\s*\)$/;
export function classify(raw) {
  const s0 = trimEdge(String(raw ?? '').replace(INVISIBLE, ''));
  if (!s0) return { kind: 'desconhecido', value: '' };
  let m;
  // "Nome de exibição <endereço>": vale o endereço entre < >
  if (s0.length < 200 && (m = RE.display.exec(s0)) && !/\n/.test(m[1].trim()) && m[1].trim().length < 100) {
    return { kind: 'email', value: m[2].toLowerCase(), display: m[1].replace(/["“”']/g, '').trim() };
  }
  if (s0.length >= 60 && /\s/.test(s0) && !/^https?:\/\/\S+$/i.test(s0) && !MD_LINK.test(s0)) {
    const value = normalizeNoticeText(s0);
    // texto colado entre aspas ou com ponto/pontuação extra no fim: também tentamos sem isso
    const alt = normalizeNoticeText(s0.replace(/^[“"'‘«]+|[”"'’»]+$/g, ''));
    return { kind: 'notice', value, alt: alt !== value ? alt : undefined, fullText: true };
  }
  let s = cleanWrap(s0);
  if (/^hxxps?:\/\//i.test(s) || /\[\.\]|\(\.\)/.test(s)) s = s.replace(/^hxxp/i, 'http').replace(/\[\.\]|\(\.\)|\[dot\]/gi, '.'); // link "desarmado" (hxxps://site[.]com)
  if ((m = MD_LINK.exec(s))) s = cleanWrap(m[1]); // [texto](https://...)
  for (let i = 0; i < 2 && PREFIX.test(s); i++) s = cleanWrap(s.replace(PREFIX, ''));
  if (!s) return { kind: 'desconhecido', value: '' };
  // para códigos e números: largura total (ＧＬＮ－４８２１) e travessões viram caracteres simples
  const sn = s.normalize('NFKC').replace(DASHES_RE, '-');
  const compact = sn.replace(/\s+/g, '');
  if (RE.wallet.test(sn)) return { kind: 'wallet', value: sn.toLowerCase() };
  if (/^0x[0-9a-f\s]+$/i.test(sn) && RE.wallet.test(compact)) return { kind: 'wallet', value: compact.toLowerCase() };
  // "Ox" (letra O) e letras O/l/I no lugar de 0/1 num endereço de carteira: ofuscação
  if (/^[0O]x[0-9a-fOlI]{40}$/i.test(compact) && /[OlI]/.test(compact)) return { kind: 'wallet', value: ('0x' + compact.slice(2).replace(/[Oo]/g, '0').replace(/[lI]/g, '1')).toLowerCase(), obfuscated: true };
  if (/^0x[0-9a-f]{30,50}$/i.test(compact)) return { kind: 'wallet', value: compact.toLowerCase(), partial: true, wrongLength: true };
  if (/^0x/i.test(sn) && RE.walletPartial.test(sn) && !/\s{2,}/.test(sn) && sn.length < 60) return { kind: 'wallet', value: sn, partial: true };
  if ((m = RE.session.exec(sn))) return { kind: 'session', value: 'GLN-' + m[1] };
  if ((m = RE.assessor.exec(sn))) return { kind: 'assessor', value: 'ASS-' + m[1] };
  if ((m = RE.notice.exec(sn))) return { kind: 'notice', value: `COM-${m[1]}-${m[2]}` };
  if (RE.email.test(s) && !/[/:]/.test(s)) return { kind: 'email', value: s.toLowerCase() };
  if (RE.handle.test(s)) return { kind: 'handle', value: s.toLowerCase(), raw: s };
  if (RE.phoneChars.test(sn) && (sn.match(/\d/g) || []).length >= 8) return { kind: 'phone', value: sn.replace(/\D/g, '') };
  // telefone com letra O no lugar do zero (0800 O00 0000): ofuscação
  if (/^[+()\dOo\s.\-]{8,22}$/.test(sn) && /[Oo]/.test(sn) && (sn.replace(/[Oo]/g, '0').match(/\d/g) || []).length >= 8) return { kind: 'phone', value: sn.replace(/[Oo]/g, '0').replace(/\D/g, ''), obfuscated: true };
  if (!/\s/.test(s) && (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^\/\//.test(s) || /^[^\s\/]+\.[^\s\/.]{2,}([\/?#:].*)?$/i.test(s) || /^www\./i.test(s))) return { kind: 'url', value: s };
  return { kind: 'desconhecido', value: s };
}

// ---------- endereços (links) ----------
const safeDecode = (s) => { try { return decodeURIComponent(s); } catch { return s.replace(/%([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))); } };
const decodeAll = (s) => { for (let i = 0; i < 3 && /%[0-9a-f]{2}/i.test(s); i++) s = safeDecode(s); return s; };

/** Extrai host de um link/domínio, tratando "usuario@host", porta, www, %xx, "\" e punycode. */
export function parseHost(raw) {
  const INV1 = new RegExp(INVISIBLE.source);
  let s = trimEdge(String(raw));
  const hadInvisible = INV1.test(s);
  s = s.replace(INVISIBLE, '').replace(/\\/g, '/').replace(/^[a-z][a-z0-9+.-]*:\/\/+/i, '').replace(/^\/\/+/, '');
  const end = s.search(/[\/?#]/);
  let authority = end < 0 ? s : s.slice(0, end), rest = end < 0 ? '' : s.slice(end), trick = false;
  const encoded = /%[0-9a-f]{2}/i.test(authority);
  if (encoded) {
    authority = decodeAll(authority);
    const cut = authority.search(/[\/?#\\]/); // "%2f", "%3f", "%23" dentro do host: truque para esconder o host verdadeiro
    if (cut >= 0) { rest = authority.slice(cut) + rest; authority = authority.slice(0, cut); trick = true; }
  }
  let userinfo = null, hostport = authority;
  const at = authority.lastIndexOf('@');
  if (at >= 0) { userinfo = authority.slice(0, at); hostport = authority.slice(at + 1); }
  let host = hostport.replace(/:\d*$/, '').replace(/^\.+|\.+$/g, '');
  const nonAscii0 = /[^\x00-\x7f]/.test(host.replace(INVISIBLE, ''));
  host = host.normalize('NFKC').toLowerCase();
  const puny = /(^|\.)xn--/i.test(host);
  try { host = decodePunycodeHost(host); } catch { /* mantém */ }
  // caracteres invisíveis (ZWSP etc.) são ignorados pelo navegador (IDNA): sobram só como sujeira de copiar e colar
  const nonAscii = nonAscii0 || /[^\x00-\x7f]/.test(host);
  void hadInvisible;
  const display = host;
  host = host.replace(/^www\./, '');
  return { host, display, userinfo, puny, nonAscii, path: decodeAll(rest), trick, encoded };
}

const hostIs = (h, d, sub) => h === d || (sub && h.endsWith('.' + d));
/** Menor distância (Damerau) entre `target` e qualquer trecho de `sq` com tamanho parecido. */
function fuzzyIn(sq, target, slack = 1, minLen = target.length - slack) {
  const n = target.length; let best = sq.length >= minLen ? 99 : damerau(sq, target);
  for (let len = minLen; len <= n + slack; len++) for (let i = 0; i + len <= sq.length; i++) {
    const w = sq.slice(i, i + len); if (w === target) return 0;
    const d = damerau(w, target); if (d < best) best = d;
  }
  return best;
}
const coreTol = (n) => (n <= 6 ? 1 : 2);
/** O nome da marca (ou algo muito parecido, com 1 troca) aparece dentro do texto? */
function brandNear(sq, brand, tokens = []) {
  if (sq.includes(brand) || fuzzyIn(sq, brand, 1, brand.length) <= 1) return true;
  // letra a menos dentro da marca (glna, gina, glin) quando vira uma palavra inteira do endereço: "glna-ajuda"
  return tokens.some((t) => t.length === brand.length - 1 && t[0] === brand[0] && damerau(t, brand) <= 1);
}
const wordsOf = (text) => String(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(squash);
const brandIn = (text, ix) => { const sq = squash(text), tk = wordsOf(text); return ix.brands.some((b) => brandNear(sq, b, tk)); };
/** O núcleo de algum domínio oficial/revogado aparece (quase igual) no texto? Retorna {c, dist} do melhor. */
function coreNear(text, ix, maxExtra = 0) {
  const sq = squash(text); let best = null;
  for (const c of ix.cores) {
    const d = fuzzyIn(sq, c.sq, 1); const tol = Math.max(0, coreTol(c.sq.length) - maxExtra);
    if (d <= tol && (!best || d < best.dist)) best = { c, dist: d };
  }
  return best;
}

/** Compara um host com os domínios do registro. Retorna {match, revoked, lookalike, why}. */
function checkHost(p, ix) {
  const domains = ix.by(ix.all, 'domain'), revDomains = ix.by(ix.rev, 'domain');
  const h = p.host, cleanAscii = !p.puny && !p.nonAscii;
  for (const d of domains) if (cleanAscii && hostIs(h, d.value, d.includeSubdomains)) return { match: d };
  for (const d of revDomains) if (cleanAscii && hostIs(h, d.value, true)) return { revoked: d };
  const hit = coreNear(h, ix);
  if (hit) {
    const raw = hit.c.core, sqEq = hit.dist === 0;
    const why = sqEq && (p.puny || p.nonAscii) ? 'letras de outro alfabeto imitando o endereço'
      : sqEq && h.includes(raw) ? 'o endereço oficial aparece no meio de outro endereço, mas o site de verdade é o que vem no final'
        : sqEq && squash(h.replace(/\.[^.]+$/, '')) === hit.c.sq ? 'letras trocadas por outras parecidas (como I por l, 0 por o, rn por m) ou hífen a mais ou a menos'
          : sqEq ? 'o endereço traz o nome oficial com letras trocadas por outras parecidas ou palavras a mais' : 'o endereço é quase igual ao oficial, com pequenas diferenças';
    return { lookalike: hit.c.dom, why, lookalikeIsRevoked: hit.c.revoked };
  }
  // marca da empresa dentro de um endereço que não é dela
  if (brandIn(h, ix)) return { lookalike: domains[0], why: 'o endereço usa o nome da Glina, mas não está na lista oficial', lookalikeIsRevoked: false };
  return {};
}

// ---------- verificação ----------
/** Variantes de um telefone digitado: com/sem prefixo de país 55 e com/sem o 0 de discagem. */
const phoneVariants = (d) => { const v = new Set(); for (const x of [d, d.replace(/^55/, '')]) { v.add(x); v.add(x.replace(/^0(?=[1-9])/, '')); } return [...v]; };
const editOne = (a, b) => a === b || damerau(a, b) <= 1 || (Math.abs(a.length - b.length) <= 4 && (a.includes(b) || b.includes(a)) && Math.min(a.length, b.length) >= 8);
const hexCommon = (a, b) => { let p = 0; while (p < a.length && a[p] === b[p]) p++; let q = 0; while (q < a.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++; return [p, q]; };

export function verifyItem(input, loaded, now = new Date()) {
  let cls = classify(input);
  const base = (verdict, explanation, extra = {}) => ({ verdict, kind: cls.kind, explanation, registryVersion: loaded?.registry?.version ?? loaded?.info?.version ?? null, validUntil: loaded?.registry?.validUntil ?? loaded?.info?.validUntil ?? null, ...extra });
  if (!loaded || !loaded.ok || !loaded.registry) return base('nao_confirmavel', 'Não consegui conferir agora, porque a lista oficial não está válida (' + (loaded?.reason || 'não carregada') + '). Por segurança, não considere este item como oficial.');
  const reg = loaded.registry;
  if (Date.parse(reg.validUntil) < now.getTime()) return base('nao_confirmavel', 'A lista oficial que tenho está vencida. Por segurança, não considero nada como oficial até ela ser atualizada.');
  const ix = indexOf(reg);
  const E = (t) => ix.by(ix.all, t), R = (t) => ix.by(ix.rev, t);
  const revoked = (r, what) => base('revogado', `${what} já foi oficial, mas foi retirado: ${r.reason} Não use.`, { matched: r });

  // "glina.oficial" sem o @ parece um endereço de site, mas é o perfil oficial escrito sem @
  if ((cls.kind === 'url' || cls.kind === 'desconhecido') && /^[\p{L}\p{N}._]{3,40}$/u.test(cls.value)) {
    const h = '@' + cls.value.toLowerCase();
    if ([...E('handle'), ...R('handle')].some((e) => e.value === h)) cls = { kind: 'handle', value: h, raw: '@' + cls.value };
  }

  switch (cls.kind) {
    case 'url': return verifyUrl(cls, ix, base);
    case 'email': {
      const [lp, dom] = cls.value.split('@');
      const hit = E('email').find((e) => e.value === cls.value); if (hit) return base('oficial', `Este e-mail está na lista oficial da Glina: ${hit.label}. Mesmo assim, desconfie se ele pedir senha ou Pix.`, { matched: hit });
      const rv = R('email').find((e) => e.value === cls.value); if (rv) return revoked(rv, 'Este e-mail');
      const hc = checkHost(parseHost(dom), ix);
      if (hc.lookalike) return base('nao_reconhecido', `O endereço de e-mail parece imitar o da Glina (${hc.why}). Não responda e não abra links dele.`, { lookalikeOf: hc.lookalike.value });
      if (hc.match) {
        // mesmo domínio oficial, mas o nome da caixa é quase igual ao de uma caixa oficial (letra trocada, rn/m, cirílico)
        const lq = squash(lp), sib = E('email').filter((e) => e.value.split('@')[1] === dom).find((e) => { const o = squash(e.value.split('@')[0]); return o.length >= 8 && damerau(lq, o) <= 2; });
        if (sib) return base('nao_reconhecido', `O nome deste e-mail é quase igual ao e-mail oficial ${sib.value}, com letras trocadas. Não responda e não abra links dele.`, { lookalikeOf: sib.value });
      }
      if (hc.match) return base('nao_reconhecido', 'O final do e-mail é da Glina, mas este endereço exato não está na lista oficial. E-mails podem ser falsificados; confirme pelo telefone 0800 oficial.');
      const mainDom = ix.by(ix.all, 'domain')[0].value;
      if (brandIn(lp, ix)) return base('nao_reconhecido', 'O nome do e-mail usa "Glina", mas o endereço é de outro lugar. Não responda e não abra links dele.', { lookalikeOf: mainDom });
      const shown = [...E('email'), ...R('email')].find((e) => cls.display && squash(cls.display).includes(squash(e.value)));
      if (cls.display && (brandIn(cls.display, ix) || shown || coreNear(cls.display, ix))) return base('nao_reconhecido', 'O nome que aparece como remetente diz "Glina", mas o endereço de verdade é de outro lugar. Não responda e não abra links dele.', { lookalikeOf: shown ? shown.value : mainDom });
      return base('nao_reconhecido', 'Este e-mail não está na lista oficial da Glina. Isso não prova golpe, mas não o trate como oficial.');
    }
    case 'handle': return verifyHandle(cls, ix, base, revoked);
    case 'phone': {
      const norm = (d) => d.replace(/^55(?=\d{10,11}$)/, '').replace(/^0(?=[1-9])/, '');
      const n = norm(cls.value), variants = phoneVariants(cls.value);
      const hit = E('phone').find((e) => norm(e.value.replace(/\D/g, '')) === n);
      if (hit && cls.obfuscated) return base('nao_reconhecido', `Este número usa a letra O no lugar do zero para parecer o telefone oficial ${hit.value}. É um truque de golpista. Não ligue para ele; use o número oficial.`, { lookalikeOf: hit.value });
      if (hit) return base('oficial', `Este telefone está na lista oficial: ${hit.label}.`, { matched: hit });
      const rv = R('phone').find((e) => norm(e.value.replace(/\D/g, '')) === n); if (rv) return revoked(rv, 'Este telefone');
      const near = [...E('phone'), ...R('phone')].find((e) => variants.some((v) => editOne(v, norm(e.value.replace(/\D/g, '')))));
      if (near) return base('nao_reconhecido', `Este número é parecido com o telefone oficial ${near.value} (um dígito diferente, a mais ou a menos, ou com prefixo de outro país). Golpistas fazem isso para enganar. Não atenda nem passe dados; ligue você mesmo para o 0800 oficial.`, { lookalikeOf: near.value });
      return base('nao_reconhecido', 'Este telefone não está na lista oficial da Glina. Se alguém ligou dizendo ser da Glina, desligue e ligue você mesmo para o 0800 oficial.');
    }
    case 'wallet': {
      const similar = (v) => [...E('wallet'), ...R('wallet')].find((e) => { const o = e.value.toLowerCase(), [p, q] = hexCommon(v.slice(2), o.slice(2)); return (p >= 4 && q >= 4) || p + q >= 12; });
      if (cls.wrongLength) { const s = similar(cls.value); if (s) return base('nao_reconhecido', `Atenção: este endereço tem o começo e o fim iguais aos de "${s.label}", mas o tamanho e o meio estão errados. É imitação (envenenamento de endereço). Não envie nada para ele.`, { lookalikeOf: s.value }); }
      if (cls.obfuscated) { const s = [...E('wallet'), ...R('wallet')].find((e) => e.value.toLowerCase() === cls.value); return base('nao_reconhecido', 'Este endereço usa letras (O, l, I) no lugar de números para imitar um endereço oficial. Não envie nada para ele.', { lookalikeOf: (s || E('wallet')[0]).value }); }
      if (cls.partial) return base('nao_reconhecido', 'O endereço está incompleto. Golpistas costumam mostrar só o começo e o fim. Cole o endereço inteiro para conferir.');
      const hit = E('wallet').find((e) => e.value.toLowerCase() === cls.value);
      if (hit) return base('oficial', `Este endereço é oficial: ${hit.label}.`, { matched: hit });
      const rv = R('wallet').find((e) => e.value.toLowerCase() === cls.value); if (rv) return revoked(rv, 'Este endereço');
      const near = [...E('wallet'), ...R('wallet')].find((e) => { const o = e.value.toLowerCase(), [p, q] = hexCommon(cls.value.slice(2), o.slice(2)); return (p >= 4 && q >= 4) || p + q >= 12; });
      if (near) return base('nao_reconhecido', `Atenção: o começo e o fim deste endereço são iguais aos de "${near.label}", mas o meio é diferente. Isso é um truque comum (envenenamento de endereço). Não envie nada para ele.`, { lookalikeOf: near.value });
      return base('nao_reconhecido', 'Este endereço de carteira não está na lista oficial da Glina. Não envie dinheiro nem assine nada com ele.');
    }
    case 'session': {
      const hit = E('session').find((e) => e.value === cls.value);
      if (!hit) return base('nao_reconhecido', 'Este código de sessão não existe na lista oficial. Se um "assessor" deu este código por telefone ou mensagem, desconfie e ligue você mesmo para o 0800 oficial.');
      if (Date.parse(hit.validUntil) < now.getTime()) return base('revogado', 'Este código de sessão já venceu. Códigos oficiais valem por pouco tempo. Peça um novo ligando você mesmo para o 0800 oficial.', { matched: hit, expired: true });
      return base('oficial', `Código de sessão válido: ${hit.label}, até ${hit.validUntil.slice(0, 10)}. Confira se o assessor é o mesmo da lista.`, { matched: hit });
    }
    case 'assessor': {
      const hit = E('assessor').find((e) => e.value === cls.value); if (hit) return base('oficial', `Assessor cadastrado: ${hit.label}.`, { matched: hit });
      const rv = R('assessor').find((e) => e.value === cls.value); if (rv) return revoked(rv, 'Este assessor');
      return base('nao_reconhecido', 'Este código de assessor não está na lista da Glina. Não passe dados nem dinheiro.');
    }
    case 'notice': {
      if (cls.fullText) {
        const hs = [cls.value, cls.alt].filter(Boolean).map(sha256HexSync); const hit = E('notice').find((e) => hs.includes(e.hash));
        return hit ? base('oficial', `Este texto é idêntico ao comunicado oficial ${hit.value}: "${hit.label}".`, { matched: hit })
          : base('nao_reconhecido', 'Este texto não é igual a nenhum comunicado oficial da Glina. Pode ter sido alterado ou não ser da Glina.');
      }
      const hit = E('notice').find((e) => e.value === cls.value); if (hit) return base('oficial', `Comunicado oficial ${hit.value}: "${hit.label}".`, { matched: hit });
      return base('nao_reconhecido', 'Este código de comunicado não existe na lista oficial da Glina.');
    }
    default: return base('nao_reconhecido', 'Não entendi o que é isto. Cole um link, telefone, e-mail, @perfil, endereço de carteira ou código de sessão.');
  }
}

function verifyUrl(cls, ix, base) {
  const p = parseHost(cls.value);
  // link de rede social com o perfil no caminho (instagram.com/glina.oficial): vale o veredito do perfil
  if (SOCIAL.some((s) => hostIs(p.host, s, false))) {
    const seg = decodeAll(p.path).replace(/^\/+/, '').split(/[\/?#]/)[0].replace(/^@/, '');
    if (/^[\p{L}\p{N}._]{2,40}$/u.test(seg)) { const r = verifyHandle({ kind: 'handle', value: '@' + seg.toLowerCase(), raw: '@' + seg }, ix, base, (rv, what) => base('revogado', `${what} já foi oficial, mas foi retirado: ${rv.reason} Não use.`, { matched: rv })); if (r.verdict !== 'oficial' || !p.userinfo) return { ...r, kind: 'url' }; }
  }
  const sh = SHORTENERS.some((s) => hostIs(p.host, s, false));
  if (sh) return base('nao_reconhecido', 'Este é um link encurtado: ele esconde para onde leva. Não clique. Peça o endereço completo ou digite o site oficial você mesmo.', { shortener: true });
  const hc = checkHost(p, ix);
  const domains = ix.by(ix.all, 'domain'), mainDom = domains[0].value;
  if (p.userinfo && !hc.match && (coreNear(p.userinfo, ix) || brandIn(p.userinfo, ix))) return base('nao_reconhecido', 'O link começa com o endereço da Glina seguido de "@": é um truque para esconder o endereço verdadeiro, que é outro. Não clique.', { lookalikeOf: mainDom });
  if (hc.match) {
    if (p.userinfo) return base('nao_reconhecido', 'O link tem um "@" no começo, truque que faz o endereço verdadeiro ficar escondido. Não clique.', { lookalikeOf: hc.match.value });
    if (p.trick) return base('nao_reconhecido', 'O link esconde caracteres especiais (como %2f) dentro do endereço para disfarçar o site verdadeiro. Não clique.', { lookalikeOf: hc.match.value });
    return base('oficial', `Este endereço é oficial: ${hc.match.label} (${hc.match.value}).`, { matched: hc.match });
  }
  if (hc.revoked) return base('revogado', `Este endereço já foi da Glina, mas foi retirado: ${hc.revoked.reason} Use só ${mainDom}.`, { matched: hc.revoked });
  if (hc.lookalike) return base('nao_reconhecido', `Este endereço parece imitar o da Glina (${hc.why}). O oficial é ${hc.lookalike.value}. Não clique nem digite dados.`, { lookalikeOf: hc.lookalike.value, display: p.display });
  // endereço oficial escondido no caminho ou nos parâmetros de outro site (evil.example/glina-investimentos.example)
  const inPath = coreNear(p.path, ix, 2);
  if (inPath) return base('nao_reconhecido', 'O endereço da Glina aparece no meio do link (depois da barra), mas o site de verdade é outro, o que vem primeiro. Não clique.', { lookalikeOf: inPath.c.dom.value });
  return base('nao_reconhecido', 'Este endereço não está na lista oficial da Glina. Isso não prova que seja golpe, mas não o trate como oficial.');
}

function verifyHandle(cls, ix, base, revoked) {
  const E = ix.by(ix.all, 'handle'), R = ix.by(ix.rev, 'handle');
  const hit = E.find((e) => e.value === cls.value); if (hit) return base('oficial', `Perfil oficial: ${hit.label}.`, { matched: hit });
  const rv = R.find((e) => e.value === cls.value); if (rv) return revoked(rv, 'Este perfil');
  const sq = squash((cls.raw || cls.value).replace(/^@/, ''));
  const near = [...E, ...R].find((e) => { const o = squash(e.value.replace(/^@/, '')); return o.length > 8 && damerau(sq, o) <= 2; });
  if (near) return base('nao_reconhecido', `Este perfil parece imitar "${near.value}" (nome quase igual). Perfis falsos copiam o nome e a foto. Confira o endereço exato.`, { lookalikeOf: near.value });
  if (brandIn((cls.raw || cls.value).replace(/^@/, ''), ix)) return base('nao_reconhecido', 'Este perfil usa o nome da Glina, mas não está na lista oficial. Não responda nem passe dados.', { lookalikeOf: E[0].value });
  return base('nao_reconhecido', 'Este perfil não está na lista oficial da Glina.');
}
