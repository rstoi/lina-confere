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

const CONFUSABLES = { 'а':'a','е':'e','о':'o','р':'p','с':'c','х':'x','у':'y','і':'i','ј':'j','ѕ':'s','ԁ':'d','ӏ':'l','һ':'h','ɡ':'g','ı':'i','ο':'o','α':'a','ν':'v','ρ':'p','ⅼ':'l','ǀ':'l','ɩ':'i','ᴅ':'d','ց':'g' };
/** "Esqueleto": reduz um texto a uma forma comparável, juntando letras que se parecem (I/l, 0/o, rn/m...). */
export function skeleton(s) {
  let t = String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '');
  t = Array.from(t).map((c) => CONFUSABLES[c] || c).join('');
  t = t.replace(/[I|]/g, 'l'); // maiúsculo I e barra viram "l" antes de minusculizar
  t = t.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/rn/g, 'm').replace(/vv/g, 'w');
  return t;
}
const squash = (s) => skeleton(s).replace(/[-_.\s]/g, '');

const SHORTENERS = ['bit.ly','tinyurl.com','t.co','cutt.ly','is.gd','goo.gl','rb.gy','shorturl.at','ow.ly','tiny.cc','wa.me','l.wl.co','encurta.example','short.example'];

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
  ix = { by, all: registry.entries, rev: registry.revoked || [], brands: (registry.brands || ['glina']).map(skeleton) };
  idxCache.set(registry, ix); return ix;
}

// ---------- classificação da entrada ----------
const RE = {
  wallet: /^0x[0-9a-f]{40}$/i, walletPartial: /^0x[0-9a-f…\.\s]{3,}$/i,
  session: /^GLN[\s\-_]?(\d{4})$/i, assessor: /^ASS[\s\-_]?(\d{4})$/i, notice: /^COM[\s\-_]?(\d{4})[\s\-_]?(\d{3})$/i,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, handle: /^@[\p{L}\p{N}._]{2,40}$/u, phoneChars: /^[+()\d\s.\-]{8,22}$/,
};
export function classify(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return { kind: 'desconhecido', value: '' };
  if (RE.wallet.test(s)) return { kind: 'wallet', value: s.toLowerCase() };
  if (/^0x/i.test(s) && RE.walletPartial.test(s) && !/\s{2,}/.test(s) && s.length < 60) return { kind: 'wallet', value: s, partial: true };
  let m;
  if ((m = RE.session.exec(s))) return { kind: 'session', value: 'GLN-' + m[1] };
  if ((m = RE.assessor.exec(s))) return { kind: 'assessor', value: 'ASS-' + m[1] };
  if ((m = RE.notice.exec(s))) return { kind: 'notice', value: `COM-${m[1]}-${m[2]}` };
  if (RE.email.test(s) && !/[/:]/.test(s)) return { kind: 'email', value: s.toLowerCase() };
  if (RE.handle.test(s)) return { kind: 'handle', value: s.toLowerCase(), raw: s };
  if (RE.phoneChars.test(s) && (s.match(/\d/g) || []).length >= 8) return { kind: 'phone', value: s.replace(/\D/g, '') };
  if (s.length >= 60 && /\s/.test(s) && !/^https?:\/\/\S+$/i.test(s)) return { kind: 'notice', value: normalizeNoticeText(s), fullText: true };
  if (!/\s/.test(s) && (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^[^\s\/]+\.[^\s\/.]{2,}([\/?#:].*)?$/i.test(s) || /^www\./i.test(s))) return { kind: 'url', value: s };
  return { kind: 'desconhecido', value: s };
}

/** Extrai host de um link/domínio, tratando "usuario@host", porta, www e punycode. */
export function parseHost(raw) {
  let s = String(raw).trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/^\/\//, '');
  const authority = s.split(/[\/?#]/)[0];
  let userinfo = null, hostport = authority;
  const at = authority.lastIndexOf('@');
  if (at >= 0) { userinfo = authority.slice(0, at); hostport = authority.slice(at + 1); }
  let host = hostport.replace(/:\d+$/, '').replace(/\.$/, '');
  const puny = /(^|\.)xn--/i.test(host);
  try { host = decodePunycodeHost(host.toLowerCase()); } catch { host = host.toLowerCase(); }
  const nonAscii = /[^\x00-\x7f]/.test(host);
  const display = host;
  host = host.replace(/^www\./, '');
  return { host, display, userinfo, puny, nonAscii, path: s.slice(authority.length) };
}

const hostIs = (h, d, sub) => h === d || (sub && h.endsWith('.' + d));
function brandNear(sq, brand) {
  if (sq.includes(brand)) return true;
  for (const len of [brand.length, brand.length + 1]) for (let i = 0; i + len <= sq.length; i++) if (levenshtein(sq.slice(i, i + len), brand) <= 1) return true;
  return false;
}

/** Compara um host com os domínios do registro. Retorna {match, revoked, lookalikeOf, why}. */
function checkHost(p, ix) {
  const domains = ix.by(ix.all, 'domain');
  const revDomains = ix.by(ix.rev, 'domain');
  const h = p.host;
  const cleanAscii = !p.puny && !p.nonAscii;
  for (const d of domains) if (cleanAscii && hostIs(h, d.value, d.includeSubdomains)) return { match: d };
  for (const d of revDomains) if (cleanAscii && hostIs(h, d.value, true)) return { revoked: d };
  const sh = squash(h);
  let best = null, bestDist = 99, why = '';
  for (const d of [...domains, ...revDomains]) {
    const sd = squash(d.value);
    let dist = levenshtein(sh, sd), w = '';
    if (h !== d.value && dist === 0) w = p.puny || p.nonAscii ? 'letras de outro alfabeto imitando o endereço' : 'letras trocadas por outras parecidas (como I por l, 0 por o, rn por m)';
    else if (h.includes(d.value) || h.replace(/-/g, '').includes(d.value.replace(/-/g, ''))) { dist = 0.5; w = 'o endereço oficial aparece no meio de outro endereço, mas o site de verdade é o que vem no final'; }
    else if (sd.length > 8 && dist <= 2) w = 'o endereço é quase igual ao oficial, com pequenas diferenças';
    else dist = 99;
    if (dist < bestDist) { best = d; bestDist = dist; why = w; }
  }
  if (!best) {
    // marca da empresa dentro de um endereço que não é dela
    const tokens = [sh, ...h.split(/[.\-]/).map(squash)];
    if (ix.brands.some((b) => tokens.some((t) => brandNear(t, b)))) { best = domains[0]; why = 'o endereço usa o nome da Glina, mas não está na lista oficial'; }
  }
  if (best) return { lookalike: best, why, lookalikeIsRevoked: revDomains.includes(best) };
  return {};
}

// ---------- verificação ----------
export function verifyItem(input, loaded, now = new Date()) {
  const cls = classify(input);
  const base = (verdict, explanation, extra = {}) => ({ verdict, kind: cls.kind, explanation, registryVersion: loaded?.registry?.version ?? loaded?.info?.version ?? null, validUntil: loaded?.registry?.validUntil ?? loaded?.info?.validUntil ?? null, ...extra });
  if (!loaded || !loaded.ok || !loaded.registry) return base('nao_confirmavel', 'Não consegui conferir agora, porque a lista oficial não está válida (' + (loaded?.reason || 'não carregada') + '). Por segurança, não considere este item como oficial.');
  const reg = loaded.registry;
  if (Date.parse(reg.validUntil) < now.getTime()) return base('nao_confirmavel', 'A lista oficial que tenho está vencida. Por segurança, não considero nada como oficial até ela ser atualizada.');
  const ix = indexOf(reg);
  const E = (t) => ix.by(ix.all, t), R = (t) => ix.by(ix.rev, t);
  const revoked = (r, what) => base('revogado', `${what} já foi oficial, mas foi retirado: ${r.reason} Não use.`, { matched: r });

  switch (cls.kind) {
    case 'url': return verifyUrl(cls, ix, base);
    case 'email': {
      const [, dom] = cls.value.split('@');
      const hit = E('email').find((e) => e.value === cls.value); if (hit) return base('oficial', `Este e-mail está na lista oficial da Glina: ${hit.label}. Mesmo assim, desconfie se ele pedir senha ou Pix.`, { matched: hit });
      const rv = R('email').find((e) => e.value === cls.value); if (rv) return revoked(rv, 'Este e-mail');
      const hc = checkHost(parseHost(dom), ix);
      if (hc.lookalike) return base('nao_reconhecido', `O endereço de e-mail parece imitar o da Glina (${hc.why}). Não responda e não abra links dele.`, { lookalikeOf: hc.lookalike.value });
      if (hc.match) return base('nao_reconhecido', 'O final do e-mail é da Glina, mas este endereço exato não está na lista oficial. E-mails podem ser falsificados; confirme pelo telefone 0800 oficial.');
      return base('nao_reconhecido', 'Este e-mail não está na lista oficial da Glina. Isso não prova golpe, mas não o trate como oficial.');
    }
    case 'handle': return verifyHandle(cls, ix, base, revoked);
    case 'phone': {
      const norm = (d) => d.replace(/^\+?/, '').replace(/^55(?=\d{10,11}$)/, '').replace(/^0(?=[1-9])/, '');
      const n = norm(cls.value);
      const hit = E('phone').find((e) => norm(e.value.replace(/\D/g, '')) === n); if (hit) return base('oficial', `Este telefone está na lista oficial: ${hit.label}.`, { matched: hit });
      const rv = R('phone').find((e) => norm(e.value.replace(/\D/g, '')) === n); if (rv) return revoked(rv, 'Este telefone');
      return base('nao_reconhecido', 'Este telefone não está na lista oficial da Glina. Se alguém ligou dizendo ser da Glina, desligue e ligue você mesmo para o 0800 oficial.');
    }
    case 'wallet': {
      if (cls.partial) return base('nao_reconhecido', 'O endereço está incompleto. Golpistas costumam mostrar só o começo e o fim. Cole o endereço inteiro para conferir.');
      const hit = E('wallet').find((e) => e.value.toLowerCase() === cls.value);
      if (hit) return base('oficial', `Este endereço é oficial: ${hit.label}.`, { matched: hit });
      const rv = R('wallet').find((e) => e.value.toLowerCase() === cls.value); if (rv) return revoked(rv, 'Este endereço');
      const ends = (a) => a.slice(2, 6) + '|' + a.slice(-4);
      const near = [...E('wallet'), ...R('wallet')].find((e) => ends(e.value.toLowerCase()) === ends(cls.value));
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
        const h = sha256HexSync(cls.value); const hit = E('notice').find((e) => e.hash === h);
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
  const sh = SHORTENERS.some((s) => hostIs(p.host, s, false));
  if (sh) return base('nao_reconhecido', 'Este é um link encurtado: ele esconde para onde leva. Não clique. Peça o endereço completo ou digite o site oficial você mesmo.', { shortener: true });
  const hc = checkHost(p, ix);
  if (p.userinfo && !hc.match && ix.by(ix.all, 'domain').some((d) => p.userinfo.toLowerCase().includes(d.value))) return base('nao_reconhecido', 'O link começa com o endereço da Glina seguido de "@": é um truque para esconder o endereço verdadeiro, que é outro. Não clique.', { lookalikeOf: ix.by(ix.all, 'domain')[0].value });
  if (hc.match) {
    if (p.userinfo) return base('nao_reconhecido', 'O link tem um "@" no começo, truque que faz o endereço verdadeiro ficar escondido. Não clique.', { lookalikeOf: hc.match.value });
    return base('oficial', `Este endereço é oficial: ${hc.match.label} (${hc.match.value}).`, { matched: hc.match });
  }
  if (hc.revoked) return base('revogado', `Este endereço já foi da Glina, mas foi retirado: ${hc.revoked.reason} Use só ${ix.by(ix.all, 'domain')[0].value}.`, { matched: hc.revoked });
  if (hc.lookalike) return base('nao_reconhecido', `Este endereço parece imitar o da Glina (${hc.why}). O oficial é ${hc.lookalike.value}. Não clique nem digite dados.`, { lookalikeOf: hc.lookalike.value, display: p.display });
  return base('nao_reconhecido', 'Este endereço não está na lista oficial da Glina. Isso não prova que seja golpe, mas não o trate como oficial.');
}

function verifyHandle(cls, ix, base, revoked) {
  const E = ix.by(ix.all, 'handle'), R = ix.by(ix.rev, 'handle');
  const hit = E.find((e) => e.value === cls.value); if (hit) return base('oficial', `Perfil oficial: ${hit.label}.`, { matched: hit });
  const rv = R.find((e) => e.value === cls.value); if (rv) return revoked(rv, 'Este perfil');
  const sq = squash(cls.raw || cls.value);
  const near = [...E, ...R].find((e) => { const o = squash(e.value); return levenshtein(sq, o) <= 2 && o.length > 8; });
  if (near) return base('nao_reconhecido', `Este perfil parece imitar "${near.value}" (nome quase igual). Perfis falsos copiam o nome e a foto. Confira o endereço exato.`, { lookalikeOf: near.value });
  if (ix.brands.some((b) => brandNear(sq, b))) return base('nao_reconhecido', 'Este perfil usa o nome da Glina, mas não está na lista oficial. Não responda nem passe dados.', { lookalikeOf: E[0].value });
  return base('nao_reconhecido', 'Este perfil não está na lista oficial da Glina.');
}
