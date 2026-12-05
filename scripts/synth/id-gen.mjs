// Gerador sintético (determinístico, com semente) de identificadores rotulados para a Frente B.
// Atacantes (golpistas) e usuários legítimos. Tudo FICTÍCIO (.example). Sem rede.
//
// Rótulos (campo `expect`):
//   'red'       atacante: a Lina deve "pegar" = veredito 'revogado' OU 'nao_reconhecido' com `lookalikeOf`
//               (é exatamente o que faz core.combine() virar nível vermelho/"bad").
//   'flag'      encurtador: não dá para saber o destino; a Lina deve marcar `shortener` e nunca "oficial".
//   'oficial'   usuário legítimo: veredito deve ser 'oficial' (falso negativo aqui = alarme falso para o usuário).
//   'notred'    terceiro inocente (padaria, banco real...): NÃO pode ficar vermelho (sem lookalikeOf, sem revogado).

import { readFileSync } from 'node:fs';

export function rng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: (n) => Math.floor(next() * n), chance: (p) => next() < p, pick: (arr) => arr[Math.floor(next() * arr.length)] };
}

// ---- fatos do registro (espelham web/data/registry.json; o teste confere) ----
export const FACTS = {
  domains: ['glina-investimentos.example', 'app.glina-investimentos.example', 'comunicados.glina-investimentos.example'],
  main: 'glina-investimentos.example',
  label: 'glina-investimentos',
  revokedDomain: 'glina-invest.example',
  phones: ['0800 000 0000', '0800 000 0001'],
  revokedPhone: '0800 000 0099',
  emails: ['atendimento@glina-investimentos.example', 'comunicados@comunicados.glina-investimentos.example'],
  handles: ['@glina.oficial', '@glina.investimentos'],
  revokedHandle: '@glina_oficial_',
  wallets: ['0x7f3a9c21d4b8e605a1f2c93b47d0e8a65b12c4f9', '0x3c9e51b7a02d8f46e1c7b95a30f4d28e6a17b0cd', '0xb84d20e6f1a97c35d02e8b6140a9c7f3e5d21a68'],
  revokedWallet: '0x1e6a4c9b30d7f852a4e1c0b96d3f7285ab04e7d1',
  sessions: ['GLN-4821', 'GLN-7305'], expiredSession: 'GLN-1100',
  assessors: ['ASS-0417', 'ASS-0522'], revokedAssessor: 'ASS-0099',
  notices: ['COM-2026-014', 'COM-2026-021', 'COM-2026-027', 'COM-2026-031'],
};

const EVIL = ['evil.example', 'golpe.example', 'phish.example', 'cobranca-rapida.example', 'seguro-pix.example', 'xk93.example', 'mail-seguro.example', 'promo-lucro.example'];
const HEX = '0123456789abcdef'.split('');
const KEYB = { q: 'wa', w: 'qes', e: 'wrd', r: 'etf', t: 'ryg', y: 'tuh', u: 'yij', i: 'uok', o: 'ipl', p: 'ol', a: 'qsz', s: 'awdx', d: 'sefc', f: 'drgv', g: 'fthb', h: 'gyjn', j: 'hukm', k: 'jil', l: 'kop', z: 'asx', x: 'zsdc', c: 'xdfv', v: 'cfgb', b: 'vghn', n: 'bhjm', m: 'njk' };
const CYR = { a: 'а', e: 'е', o: 'о', p: 'р', c: 'с', x: 'х', y: 'у', i: 'і' };
const GRK = { o: 'ο', a: 'α', v: 'ν', p: 'ρ' };

// ---- punycode (RFC 3492) encode ----
function punyEncode(input) {
  const cps = Array.from(input).map((c) => c.codePointAt(0));
  const base = 36, tMin = 1, tMax = 26, skew = 38, damp = 700;
  const adapt = (d, np, first) => { let k = 0; d = first ? Math.floor(d / damp) : d >> 1; d += Math.floor(d / np); for (; d > ((base - tMin) * tMax) >> 1; k += base) d = Math.floor(d / (base - tMin)); return Math.floor(k + ((base - tMin + 1) * d) / (d + skew)); };
  const dig = (d) => String.fromCharCode(d < 26 ? d + 97 : d + 22);
  let n = 128, delta = 0, bias = 72;
  let out = cps.filter((c) => c < 128).map((c) => String.fromCharCode(c)).join('');
  const b = out.length; let h = b; if (b) out += '-';
  while (h < cps.length) {
    const m = Math.min(...cps.filter((c) => c >= n));
    delta += (m - n) * (h + 1); n = m;
    for (const c of cps) {
      if (c < n) delta++;
      if (c === n) {
        let q = delta;
        for (let k = base; ; k += base) { const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias; if (q < t) break; out += dig(t + ((q - t) % (base - t))); q = Math.floor((q - t) / (base - t)); }
        out += dig(q); bias = adapt(delta, h + 1, h === b); delta = 0; h++;
      }
    }
    delta++; n++;
  }
  return out;
}
export const toPuny = (label) => (/[^\x00-\x7f]/.test(label) ? 'xn--' + punyEncode(label) : label);

// ---- mutações de rótulo (estilo dnstwist) ----
const idxOf = (s, test) => [...s].map((c, i) => (test(c) ? i : -1)).filter((i) => i >= 0);
const MUT = {
  omissao: (s, r) => { const i = r.int(s.length); return s.slice(0, i) + s.slice(i + 1); },
  repeticao: (s, r) => { const i = r.int(s.length); return s.slice(0, i) + s[i] + s.slice(i); },
  transposicao: (s, r) => { const i = r.int(s.length - 1); return s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2); },
  vizinho: (s, r) => { for (let k = 0; k < 20; k++) { const i = r.int(s.length); const nb = KEYB[s[i]]; if (nb) return s.slice(0, i) + r.pick(nb.split('')) + s.slice(i + 1); } return s + 'x'; },
  insercao: (s, r) => { const i = r.int(s.length + 1); return s.slice(0, i) + r.pick('abcdefghijklmnopqrstuvwxyz'.split('')) + s.slice(i); },
  hifen: (s, r) => { const i = 1 + r.int(s.length - 1); return s[i - 1] === '-' || s[i] === '-' ? s.replace('-', '--') : s.slice(0, i) + '-' + s.slice(i); },
  semhifen: (s) => s.replace(/-/g, ''),
  vogal: (s, r) => { const i = r.pick(idxOf(s, (c) => 'aeiou'.includes(c))); return s.slice(0, i) + r.pick('aeiou'.split('').filter((v) => v !== s[i])) + s.slice(i + 1); },
  bitsquat: (s, r) => { for (let k = 0; k < 40; k++) { const i = r.int(s.length); const ch = String.fromCharCode(s.charCodeAt(i) ^ (1 << r.int(7))); if (/[a-z0-9]/.test(ch) && ch !== s[i]) return s.slice(0, i) + ch + s.slice(i + 1); } return s + '0'; },
  plural: (s, r) => r.pick([s + 's', s.replace(/investimentos$/, 'investimento'), s.replace('glina', 'glinas'), s.replace(/mentos$/, 'mento')]),
  I_l: (s, r) => { const i = r.pick(idxOf(s, (c) => c === 'i' || c === 'l')); const rep = s[i] === 'i' ? r.pick(['l', 'I', '1']) : r.pick(['I', '1', 'i']); return s.slice(0, i) + rep + s.slice(i + 1); },
  rn_m: (s) => s.replace('m', 'rn'),
  zero_o: (s, r) => { const i = r.pick(idxOf(s, (c) => c === 'o')); return s.slice(0, i) + '0' + s.slice(i + 1); },
  cirilico: (s, r) => { const idx = idxOf(s, (c) => CYR[c]); let o = s; for (let j = 0, k = 1 + r.int(2); j < k; j++) { const i = r.pick(idx); o = o.slice(0, i) + CYR[s[i]] + o.slice(i + 1); } return o; },
  grego: (s, r) => { const i = r.pick(idxOf(s, (c) => GRK[c])); return s.slice(0, i) + GRK[s[i]] + s.slice(i + 1); },
};
const MUT_PROFILE = {
  omissao: 'typo_omissao', repeticao: 'typo_repeticao', transposicao: 'typo_transposicao', vizinho: 'typo_teclado', insercao: 'typo_insercao',
  hifen: 'typo_hifen', semhifen: 'typo_hifen', vogal: 'typo_vogal', bitsquat: 'typo_bitsquat', plural: 'typo_plural',
  I_l: 'homoglifo_latino', rn_m: 'homoglifo_latino', zero_o: 'homoglifo_latino', cirilico: 'homoglifo_unicode', grego: 'homoglifo_unicode',
};

function mutateDomain(r, want) {
  for (;;) {
    const key = r.pick(Object.keys(MUT));
    if (!want.test(MUT_PROFILE[key])) continue;
    const label = FACTS.label; let m = label;
    for (let k = 0; k < 8 && m === label; k++) m = MUT[key](label, r);
    if (m === label || m.toLowerCase() === label) continue; // hosts não diferenciam maiúsculas: 'glIna' == 'glina'
    const dom = r.pick([m + '.example', m + '.example', 'www.' + m + '.example']);
    return { profile: MUT_PROFILE[key], domain: dom, puny: /[^\x00-\x7f]/.test(m) ? toPuny(m) + '.example' : null, technique: key };
  }
}

function wrapUrl(r, host, path = '') {
  const sch = r.pick(['', 'https://', 'http://', 'https://', 'HTTPS://']);
  return sch + host + (path || r.pick(['', '/', '/login', '/acesso?ref=sms', '/investir/confirmar', '/app#entrar']));
}

// ---- atacantes ----
const ATK = {
  typosquat: (r) => { const m = mutateDomain(r, /^typo_/); return { profile: m.profile, kind: 'url', input: wrapUrl(r, m.domain), expect: 'red' }; },
  homoglifo: (r) => {
    const m = mutateDomain(r, /^homoglifo_/);
    if (m.puny && r.chance(0.5)) return { profile: 'punycode', kind: 'url', input: wrapUrl(r, m.puny), expect: 'red' };
    return { profile: m.profile, kind: 'url', input: wrapUrl(r, m.domain), expect: 'red' };
  },
  subdominio: (r) => {
    const ev = r.pick(EVIL), d = r.pick(FACTS.domains);
    const h = r.pick([`${d}.${ev}`, `${d.replace(/\./g, '-')}.${ev}`, `${FACTS.label}.${ev}`, `login.${d}.${ev}`, `${d}-seguro.example`, `${d}.com.example`, `${FACTS.label}.net.example`, `${FACTS.label}.org.example`, `${d}.example.net`, `www.${FACTS.main}.${ev}`]);
    return { profile: 'subdominio_abuso', kind: 'url', input: wrapUrl(r, h), expect: 'red' };
  },
  userinfo: (r) => {
    const ev = r.pick(EVIL), d = r.pick(FACTS.domains);
    return { profile: 'userinfo_truque', kind: 'url', input: r.pick([`https://${d}@${ev}/login`, `http://www.${d}@${ev}`, `https://${d}:senha@${ev}/x`, `https://${d}%40${ev}/`, `https://${ev}\\@${d}/`.replace(ev, ev), `//${d}@${ev}/acesso`]), expect: 'red' };
  },
  caminho: (r) => {
    const ev = r.pick(EVIL), d = r.pick(FACTS.domains);
    return { profile: 'caminho_truque', kind: 'url', input: r.pick([`${ev}/${d}`, `https://${ev}/${d}/login`, `https://${ev}/redir?u=${d}`, `https://${ev}/?site=https://${d}`, `${ev}/www.${d}/`, `https://${ev}#${d}`, `https://${ev}/https%3A%2F%2F${d}`]), expect: 'red' };
  },
  codificado: (r) => {
    const ev = r.pick(EVIL), d = FACTS.main;
    return { profile: 'url_codificada', kind: 'url', input: r.pick([`https://${FACTS.label}%2eexample.${ev}/`, `https://${FACTS.label}.example%2e${ev}`, `https://glina%2dinvestimentos.example.${ev}`, `https://%67lina-investimentos.${ev}`, `https://${d}%2f@${ev}`, `https://${FACTS.label}%252eexample.${ev}`]), expect: 'red' };
  },
  palavra_nova: (r) => {
    const w = r.pick(['seguranca', 'suporte', 'atendimento', 'oficial', 'app', 'login', 'acesso', 'ajuda', 'cliente', 'bonus', 'investe', 'pix']);
    const h = r.pick([`glina-${w}.example`, `${w}-glina.example`, `glina${w}.example`, `app-glina.example`, `${w}.glina.example`, `glina.${w}.example`, `glina-${w}.${r.pick(EVIL)}`, `minha-glina-${w}.example`, `glina-investimentos-${w}.example`, `${w}-glina-investimentos.example`]);
    return { profile: 'palavra_nova', kind: 'url', input: wrapUrl(r, h), expect: 'red' };
  },
  encurtador: (r) => {
    const s = r.pick(['bit.ly', 'tinyurl.com', 't.co', 'cutt.ly', 'is.gd', 'rb.gy', 'encurta.example', 'short.example', 'WA.ME']);
    const code = Array.from({ length: 5 + r.int(4) }, () => r.pick('abcdefghijkmnpqrstuvwxyz23456789'.split(''))).join('');
    return { profile: 'encurtador', kind: 'url', input: (r.chance(0.5) ? 'https://' : '') + s + '/' + code, expect: 'flag' };
  },
  revogado_url: (r) => {
    const b = FACTS.revokedDomain;
    return { profile: 'revogado', kind: 'url', input: r.pick([b, `https://${b}/login`, `HTTPS://WWW.${b.toUpperCase()}/`, `http://app.${b}/entrar?x=1`, `${b}/`, `https://www.${b}:443/painel`]), expect: 'red' };
  },
  revogado_outros: (r) => {
    const w = FACTS.revokedWallet;
    const mixed = '0x' + [...w.slice(2)].map((c) => (r.chance(0.5) ? c.toUpperCase() : c)).join('');
    const p = r.int(5);
    if (p === 0) return { profile: 'revogado', kind: 'phone', input: r.pick([FACTS.revokedPhone, '0800-000-0099', '(0800) 000-0099', '+55 0800 000 0099', '0800.000.0099']), expect: 'red' };
    if (p === 1) return { profile: 'revogado', kind: 'wallet', input: r.pick([w, mixed, '0x' + w.slice(2).toUpperCase(), ` ${w}\n`]), expect: 'red' };
    if (p === 2) return { profile: 'revogado', kind: 'handle', input: r.pick([FACTS.revokedHandle, FACTS.revokedHandle.toUpperCase(), 'glina_oficial_', '@glina_oficial_.']), expect: 'red' };
    if (p === 3) return { profile: 'revogado', kind: 'assessor', input: r.pick(['ASS-0099', 'ass 0099', 'ASS0099', 'Ass_0099']), expect: 'red' };
    return { profile: 'revogado', kind: 'session', input: r.pick(['GLN-1100', 'gln 1100', 'GLN1100', 'gln-1100.']), expect: 'red' };
  },
  carteira_envenenada: (r) => {
    const target = r.pick(FACTS.wallets.concat([FACTS.revokedWallet]));
    const k = r.pick([4, 4, 5, 6]), j = r.pick([4, 4, 5, 6]);
    let a = '0x' + target.slice(2, 2 + k) + Array.from({ length: 40 - k - j }, () => r.pick(HEX)).join('') + target.slice(-j);
    if (a === target) a = a.slice(0, 20) + (a[20] === 'a' ? 'b' : 'a') + a.slice(21);
    if (r.chance(0.6)) a = '0x' + [...a.slice(2)].map((c) => (r.chance(0.5) ? c.toUpperCase() : c)).join('');
    return { profile: 'carteira_envenenada', kind: 'wallet', input: a, expect: 'red' };
  },
  telefone_falso: (r) => {
    const base = r.pick(['08000000000', '08000000001']);
    const t = r.int(5); let d = base;
    if (t === 0) { const i = 1 + r.int(base.length - 1); d = base.slice(0, i) + r.pick('23456789'.split('').filter((x) => x !== base[i])) + base.slice(i + 1); }
    else if (t === 1) { const i = 4 + r.int(7); d = base.slice(0, i) + r.pick('0123456789'.split('')) + base.slice(i); }
    else if (t === 2) { const i = 4 + r.int(6); d = base.slice(0, i) + base.slice(i + 1); }
    else if (t === 3) { const cc = r.pick(['1', '351', '5511', '44', '244', '5521']); return { profile: 'telefone_falso', kind: 'phone', input: '+' + cc + ' ' + base.replace(/(\d{4})(\d{3})(\d{4})$/, '$1 $2 $3'), expect: 'red' }; }
    else { const i = 4 + r.int(6); d = base.slice(0, i) + base[i + 1] + base[i] + base.slice(i + 2); }
    if (d === base || d === '08000000000' || d === '08000000001') d = base.slice(0, 5) + '7' + base.slice(6);
    const fmt = r.pick([(x) => x.replace(/(\d{4})(\d{3})(\d+)/, '$1 $2 $3'), (x) => x.replace(/(\d{4})(\d{3})(\d+)/, '$1-$2-$3'), (x) => x, (x) => '+55 ' + x]);
    return { profile: 'telefone_falso', kind: 'phone', input: fmt(d), expect: 'red' };
  },
  email_falso: (r) => {
    const ev = r.pick(EVIL), e = r.pick(FACTS.emails), [lp, dom] = e.split('@');
    const t = r.int(7);
    if (t === 0) { const m = mutateDomain(r, /./); return { profile: 'email_falso', kind: 'email', input: `${lp}@${m.domain.replace(/^www\./, '')}`, expect: 'red' }; }
    if (t === 1) return { profile: 'email_falso', kind: 'email', input: `${lp}@${dom}.${ev}`, expect: 'red' };
    if (t === 2) return { profile: 'email_falso', kind: 'email', input: `${lp}@mail.${dom.replace(/\./g, '-')}.${ev}`, expect: 'red' };
    if (t === 3) return { profile: 'email_nome_exibicao', kind: 'email', input: r.pick([`Glina <suporte@${ev}>`, `"Glina Investimentos" <${lp}@${ev}>`, `Atendimento Glina <contato@${ev}>`, `Glina Oficial <noreply@${ev}>`]), expect: 'red' };
    if (t === 4) return { profile: 'email_nome_exibicao', kind: 'email', input: `"${e}" <ajuda@${ev}>`, expect: 'red' };
    if (t === 5) return { profile: 'email_falso', kind: 'email', input: r.pick([`glina.suporte@${ev}`, `atendimento.glina@${ev}`, `glina-investimentos@${ev}`, `glina@${ev}`]), expect: 'red' };
    return { profile: 'email_falso', kind: 'email', input: `${lp}@${r.pick(['glina-seguranca', 'app-glina', 'glina-suporte'])}.example`, expect: 'red' };
  },
  perfil_falso: (r) => {
    const h = r.pick(FACTS.handles).slice(1);
    const t = r.int(7); let v;
    if (t === 0) v = h.replace(/l(?=[^l]*$)/, 'I');
    else if (t === 1) v = h + r.pick(['_', '__', '1', '0', '_oficial', '.suporte', '.atendimento', '-']);
    else if (t === 2) v = h.replace('i', 'l').replace('a', '4');
    else if (t === 3) v = MUT[r.pick(['omissao', 'repeticao', 'transposicao', 'insercao'])](h, r);
    else if (t === 4) v = h.replace(/[._]/g, '');
    else if (t === 5) v = r.pick(['glina.suporte', 'glina.atendimento', 'glina_investimentos', 'glina.oficial.br', 'oficial.glina', 'glina.invest', 'suporte.glina', 'glinaoficial_']);
    else v = h.replace('o', 'о');
    if (v === h || '@' + v === FACTS.revokedHandle) v = h + '_';
    return { profile: 'perfil_falso', kind: 'handle', input: '@' + v, expect: 'red' };
  },
};
const ATK_WEIGHTS = { typosquat: 4, homoglifo: 3, subdominio: 2, userinfo: 1.2, caminho: 1.2, codificado: 1, palavra_nova: 2, encurtador: 0.8, revogado_url: 0.8, revogado_outros: 1.6, carteira_envenenada: 1.4, telefone_falso: 1.4, email_falso: 2, perfil_falso: 1.6 };

// ---- usuários legítimos ----
const PUNCT_T = ['.', ',', ';', ':', '!', '?', ')', '.)', '".', '”', '…'];
const spaces = (r, s) => r.pick(['', ' ', '  ', '\n', ' \n', '\t', '\n\n', ' ']) + s + r.pick(['', ' ', '\n', '  ', '\r\n', ' ']);
const caseMix = (r, s) => [...s].map((c) => (r.chance(0.5) ? c.toUpperCase() : c)).join('');
const USER = {
  url_variacoes: (r) => {
    const d = r.pick(FACTS.domains.concat([FACTS.main, FACTS.main, 'suporte.' + FACTS.main, 'ajuda.' + FACTS.main]));
    let h = r.pick([d, d.toUpperCase(), caseMix(r, d), 'www.' + d]);
    if (h.toLowerCase().startsWith('www.') && FACTS.domains.slice(1).includes(d)) h = d;
    const path = r.pick(['', '', '/', '/login', '/investir?utm_source=email&utm_campaign=natal', '/ajuda/contato.html', '/#topo', '?utm=app', ':443/', '/a/b/c/']);
    return { profile: 'url_variacoes', kind: 'url', input: r.pick(['', 'https://', 'http://', 'HTTPS://', 'https://']) + h + path, expect: 'oficial' };
  },
  url_colada: (r) => {
    const d = r.pick(FACTS.domains), core = r.pick(['', 'https://']) + d + r.pick(['', '/', '/login', '/conta?x=1']);
    const t = r.int(5); let s;
    if (t === 0) s = core + r.pick(PUNCT_T);
    else if (t === 1) s = '(' + core + ')';
    else if (t === 2) s = '<' + core + '>';
    else if (t === 3) s = '“' + core + '”';
    else s = '"' + core + '"' + r.pick(['', '.', ',']);
    return { profile: 'url_colada', kind: 'url', input: spaces(r, s), expect: 'oficial' };
  },
  telefone: (r) => {
    const l = r.pick(['0000', '0001']);
    const f = r.pick([`0800 000 ${l}`, `0800-000-${l}`, `(0800) 000-${l}`, `0800.000.${l}`, `0800000${l}`, `+55 0800 000 ${l}`, `+55 (0800) 000-${l}`, `0800 000-${l}`, `+55 0800000${l}`, `tel: 0800 000 ${l}`, `Tel.: 0800-000-${l}`, `tel:0800000${l}`, `Telefone 0800 000 ${l}`, `55 0800 000 ${l}`]);
    return { profile: 'telefone_formatos', kind: 'phone', input: spaces(r, f + r.pick(['', '', '.', ','])), expect: 'oficial' };
  },
  carteira: (r) => {
    const w = r.pick(FACTS.wallets), t = r.int(6); let s = w;
    if (t === 1) s = '0x' + w.slice(2).toUpperCase();
    else if (t === 2) s = '0x' + caseMix(r, w.slice(2));
    else if (t === 3) s = '0X' + w.slice(2);
    else if (t === 4) s = 'ethereum:' + w;
    else if (t === 5) s = w + r.pick(['.', ',', ')', ';']);
    return { profile: 'carteira_formatos', kind: 'wallet', input: spaces(r, s), expect: 'oficial' };
  },
  email: (r) => {
    const e = r.pick(FACTS.emails), nm = r.pick(['Atendimento Glina', 'Glina', 'Central de Atendimento', 'Comunicados Glina']), t = r.int(8); let s = e;
    if (t === 1) s = e.toUpperCase();
    else if (t === 2) s = `${nm} <${e}>`;
    else if (t === 3) s = `"${nm}" <${e}>`;
    else if (t === 4) s = `<${e}>`;
    else if (t === 5) s = 'mailto:' + e;
    else if (t === 6) s = e + r.pick(['.', ',', ';', ')']);
    else if (t === 7) s = `${nm} <${caseMix(r, e)}>`;
    return { profile: 'email_formatos', kind: 'email', input: spaces(r, s), expect: 'oficial' };
  },
  perfil: (r) => {
    const h = r.pick(FACTS.handles);
    return { profile: 'perfil_formatos', kind: 'handle', input: spaces(r, r.pick([h, h.slice(1), h.toUpperCase(), caseMix(r, h), h + '.', h + ',', '(' + h + ')'])), expect: 'oficial' };
  },
  sessao: (r) => {
    const c = r.pick(FACTS.sessions), n = c.slice(4);
    return { profile: 'sessao_formatos', kind: 'session', input: spaces(r, r.pick([c, c.toLowerCase(), `gln ${n}`, `GLN ${n}`, `gln${n}`, `Gln_${n}`, `gln - ${n}`, `GLN-${n}.`, `(GLN-${n})`, `gln: ${n}`, `GLN  ${n}`])), expect: 'oficial' };
  },
  assessor: (r) => {
    const c = r.pick(FACTS.assessors), n = c.slice(4);
    return { profile: 'assessor_formatos', kind: 'assessor', input: spaces(r, r.pick([c, c.toLowerCase(), `ass ${n}`, `ASS${n}`, `Ass_${n}`, `ASS-${n}.`, `ass: ${n}`])), expect: 'oficial' };
  },
  comunicado: (r) => {
    const c = r.pick(FACTS.notices), [, y, n] = c.split('-');
    return { profile: 'comunicado_formatos', kind: 'notice', input: spaces(r, r.pick([c, c.toLowerCase(), `COM ${y} ${n}`, `COM${y}${n}`, `com_${y}_${n}`, `COM-${y}-${n}.`, `COM-${y} ${n}`, `Comunicado ${c}`, `comunicado: ${c}`])), expect: 'oficial' };
  },
  terceiro: (r) => {
    const x = r.pick([
      'https://www.padaria-do-ze.example/cardapio', 'padaria-do-ze.example', 'https://www.exemplo-padaria.example/', 'banco-ficticio.example', 'https://banco-do-povo.example/login',
      'lina-confere.example', 'https://linha-direta.example/', 'ginastica-em-casa.example', 'glicose-controle.example', 'https://www.gloria-modas.example/promo', 'galinha-caipira.example',
      'investimentos-do-povo.example', 'https://invest-bem.example', 'mercado-central.example/ofertas', 'universidade-federal.example', 'https://www.correios-fake.example/rastreio',
      'ana.silva@padaria-do-ze.example', 'contato@banco-do-povo.example', 'joao@exemplo.example', '@padaria.do.ze', '@maria_silva', '@banco.do.povo', '@lina.confere',
      '(11) 4002-8922', '+55 11 98888-7777', '0800 123 4567', '0300 313 0001', '(21) 2555-1234',
      '0x9d2f4a6b8c0e1f3a5b7c9d0e2f4a6b8c0e1f3a5b', '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'ASS-5555', 'GLN-9999',
    ]);
    return { profile: 'terceiro_inocente', kind: 'misc', input: spaces(r, x), expect: 'notred' };
  },
};
const USER_WEIGHTS = { url_variacoes: 3, url_colada: 3, telefone: 2, carteira: 1.5, email: 2.5, perfil: 1.5, sessao: 1.5, assessor: 0.8, comunicado: 1, terceiro: 3 };


// ---- técnicas extras (v2 do gerador): combinações, TLD trocado, ofuscação com letras, sem marca ----
const REAL_TLDS = ['com', 'net', 'org', 'com.br', 'io', 'app', 'info', 'online', 'xyz'];
const BRAND_TYPO = (r) => r.pick(['glna', 'gllina', 'gilna', 'g1ina', 'glinna', 'glima', 'glinaa', 'glin', 'qlina', 'glina']);
ATK.dupla = (r) => { // duas mutações seguidas (dnstwist encadeado)
  const keys = Object.keys(MUT).filter((k) => !/cirilico|grego|rn_m|I_l/.test(k));
  for (;;) {
    let m = FACTS.label; for (let i = 0; i < 2; i++) m = MUT[r.pick(keys)](m, r);
    if (m !== FACTS.label && m.toLowerCase() !== FACTS.label) return { profile: 'typo_dupla', kind: 'url', input: wrapUrl(r, m + '.example'), expect: 'red' };
  }
};
ATK.tld_trocado = (r) => {
  const t = r.pick(REAL_TLDS), h = r.pick([`${FACTS.label}.${t}`, `www.${FACTS.label}.${t}`, `app.${FACTS.label}.${t}`, `${FACTS.label}.example.${t}`]);
  return { profile: 'tld_trocado', kind: 'url', input: wrapUrl(r, h), expect: 'red' };
};
ATK.marca_com_typo = (r) => {
  const w = r.pick(['seguranca', 'suporte', 'app', 'login', 'ajuda', 'bonus', 'cliente']), b = BRAND_TYPO(r);
  return { profile: 'palavra_nova', kind: 'url', input: wrapUrl(r, r.pick([`${b}-${w}.example`, `${w}-${b}.example`, `${b}${w}.example`])), expect: 'red' };
};
ATK.unicode_exotico = (r) => {
  const fw = (s) => [...s].map((c) => (/[a-z]/.test(c) ? String.fromCodePoint(c.charCodeAt(0) + 0xfee0) : c)).join('');
  const bold = (s) => [...s].map((c) => (/[a-z]/.test(c) ? String.fromCodePoint(0x1d5ee + c.charCodeAt(0) - 97) : c)).join('');
  const d = FACTS.label;
  const h = r.pick([fw(d) + '.example', bold(d) + '.example', 'ĝlina-investimentos.example', 'glinа-invеstimentos.example', 'glina-investimentoѕ.example', 'glina‐investimentos.example', 'glina-investimentos.ехample', 'ɡlina-investimentos.example']);
  return { profile: 'homoglifo_unicode', kind: 'url', input: wrapUrl(r, h), expect: 'red' };
};
ATK.sem_marca = (r) => { // sem nenhum sinal textual: a Lina não consegue pegar (limite conhecido)
  const w = r.pick(['investimentos-oficial', 'cliente-seguro', 'atendimento-pix', 'rendimento-garantido', 'meu-investimento', 'central-do-investidor']);
  return { profile: 'sem_marca', kind: 'url', input: wrapUrl(r, w + '.example'), expect: 'red' };
};
ATK.telefone_ofuscado = (r) => {
  const f = r.pick(['0800 O00 0000', '0800 000 OOOO', 'O800 000 0000', '0800 000 O001', '0800 0OO 0000', '(0800) 000-0OOO']);
  return { profile: 'telefone_falso', kind: 'phone', input: f, expect: 'red' };
};
ATK.carteira_ofuscada = (r) => {
  const t = r.pick(FACTS.wallets), t2 = '0x' + t.slice(2);
  const v = r.int(3);
  let a;
  if (v === 0) a = 'Ox' + t.slice(2);                                        // O maiúsculo no lugar do zero
  else if (v === 1) a = t2.slice(0, 10) + t2.slice(11);                       // 41 caracteres: mesmo começo e fim, um a menos
  else a = t2 + r.pick(HEX);                                                  // 43 caracteres
  return { profile: 'carteira_envenenada', kind: 'wallet', input: a, expect: 'red' };
};
ATK.email_local = (r) => {
  const [lp, dom] = r.pick(FACTS.emails).split('@');
  let v = lp; for (let k = 0; k < 20 && v === lp; k++) v = r.pick([lp.replace('o', 'о'), lp.replace('m', 'rn'), lp.slice(1), lp.replace('e', 'ee'), lp.replace('t', 'tt').replace('nd', 'dn')]);
  if (v === lp) v = lp.slice(1);
  return { profile: 'email_falso', kind: 'email', input: v + '@' + dom, expect: 'red' };
};
ATK.revogado_misto = (r) => {
  const ev = r.pick(EVIL);
  return { profile: 'revogado', kind: 'url', input: r.pick([`${FACTS.revokedDomain}.${ev}`, `contato@${FACTS.revokedDomain}`.replace('contato@', 'https://') + '/x', `www.${FACTS.revokedDomain}.`, `https://${FACTS.revokedDomain.toUpperCase()}?a=1`]), expect: 'red' };
};
Object.assign(ATK_WEIGHTS, { dupla: 2, tld_trocado: 1.4, marca_com_typo: 1.2, unicode_exotico: 1.2, sem_marca: 0.6, telefone_ofuscado: 0.8, carteira_ofuscada: 0.8, email_local: 1, revogado_misto: 0.5 });

// ---- usuários extras ----
const NOTICE_TEXTS = JSON.parse(readFileSync(new URL('../../web/data/notices.json', import.meta.url), 'utf8')).notices;
const DASHES = ['-', '–', '—', '‑', '−'];
USER.comunicado_texto = (r) => {
  const n = r.pick(NOTICE_TEXTS); let t = n.text;
  const v = r.int(4);
  if (v === 0) t = t.replace(/ /g, r.pick(['  ', '\n', ' \n'])); else if (v === 1) t = '“' + t + '”'; else if (v === 2) t = '\n\n' + t + '\n'; else t = t.replace(/ /g, '\u00a0');
  return { profile: 'comunicado_formatos', kind: 'notice', input: t, expect: 'oficial' };
};
USER.hifen_unicode = (r) => {
  const d = r.pick(DASHES), pick = r.int(4);
  if (pick === 0) return { profile: 'sessao_formatos', kind: 'session', input: spaces(r, `GLN${d}${r.pick(['4821', '7305'])}`), expect: 'oficial' };
  if (pick === 1) return { profile: 'assessor_formatos', kind: 'assessor', input: spaces(r, `ASS${d}${r.pick(['0417', '0522'])}`), expect: 'oficial' };
  if (pick === 2) return { profile: 'comunicado_formatos', kind: 'notice', input: spaces(r, `COM${d}2026${d}${r.pick(['014', '021', '027', '031'])}`), expect: 'oficial' };
  return { profile: 'telefone_formatos', kind: 'phone', input: spaces(r, `0800${d}000${d}${r.pick(['0000', '0001'])}`), expect: 'oficial' };
};
USER.copia_estranha = (r) => {
  const d = r.pick(FACTS.domains), v = r.int(4);
  if (v === 0) return { profile: 'url_colada', kind: 'url', input: `[Site da Glina](https://${d}/)`, expect: 'oficial' };
  if (v === 1) return { profile: 'url_colada', kind: 'url', input: d.replace('glina', 'gl\u200bina'), expect: 'oficial' };
  if (v === 2) return { profile: 'url_colada', kind: 'url', input: r.pick(['Site: ', 'link: ', 'Acesse ', 'URL: ']) + 'https://' + d, expect: 'oficial' };
  return { profile: 'sessao_formatos', kind: 'session', input: r.pick(['ＧＬＮ－４８２１', 'ＧＬＮ ７３０５', 'gln\u200b-4821']), expect: 'oficial' };
};
const NEUTRO_PRE = ['alfa', 'beta', 'ouro', 'prata', 'lume', 'nova', 'vale', 'terra', 'sol', 'atlas', 'marte', 'rocha', 'cedro', 'delta', 'orion'];
const NEUTRO_SUF = ['investimentos', 'financeira', 'capital', 'seguros', 'consultoria', 'corretora', 'cooperativa', 'imobiliaria', 'invest'];
USER.terceiro_gerado = (r) => {
  const nm = `${r.pick(NEUTRO_PRE)}-${r.pick(NEUTRO_SUF)}`;
  const v = r.int(5);
  const x = v === 0 ? `https://www.${nm}.example/` : v === 1 ? `${nm}.example` : v === 2 ? `contato@${nm}.example` : v === 3 ? `@${nm.replace('-', '.')}` : `https://app.${nm}.example/login?x=1`;
  return { profile: 'terceiro_inocente', kind: 'misc', input: spaces(r, x), expect: 'notred' };
};
Object.assign(USER_WEIGHTS, { comunicado_texto: 0.8, hifen_unicode: 1.2, copia_estranha: 1.2, terceiro_gerado: 3 });

function weightedPick(r, w) { const ks = Object.keys(w); let x = r.next() * ks.reduce((a, k) => a + w[k], 0); for (const k of ks) { x -= w[k]; if (x <= 0) return k; } return ks[ks.length - 1]; }

export const PERFIS_ATAQUE = {
  typo_omissao: 'Letra a menos no nome do site', typo_repeticao: 'Letra repetida', typo_transposicao: 'Duas letras trocadas de lugar', typo_teclado: 'Letra trocada pela vizinha no teclado',
  typo_insercao: 'Letra extra inserida', typo_hifen: 'Hífen inserido, duplicado ou removido', typo_vogal: 'Vogal trocada por outra', typo_bitsquat: 'Um bit alterado no caractere (bitsquatting)', typo_plural: 'Singular/plural',
  homoglifo_latino: 'I/l/1, rn/m, 0/o no endereço', homoglifo_unicode: 'Letras cirílicas ou gregas que parecem latinas', punycode: 'Forma xn-- de endereço com letras de outro alfabeto',
  subdominio_abuso: 'Endereço oficial usado como subdomínio de outro site, ou zona .example parecida', userinfo_truque: 'Endereço oficial antes do @ (o site real vem depois)', caminho_truque: 'Endereço oficial no caminho, query ou fragmento de outro site',
  url_codificada: 'Pontos, hífens e barras escritos como %2e, %2d, %2f', palavra_nova: 'Palavra nova com o nome da marca (glina-suporte, app-glina)', encurtador: 'Link encurtado (esperado: marcado como encurtador, nunca oficial)',
  revogado: 'Item que já foi oficial e foi retirado, em formatos variados', carteira_envenenada: 'Carteira com começo e fim iguais à oficial (envenenamento de endereço)', telefone_falso: 'Telefone com um dígito trocado, prefixo de país ou dígito extra',
  email_falso: 'E-mail com domínio parecido, subdomínio de golpista ou marca no nome', email_nome_exibicao: 'Nome de exibição "Glina" com endereço de outro lugar', perfil_falso: 'Perfil @ parecido, com caracteres a mais ou letras trocadas',
};
export const PERFIS_USUARIO = {
  url_variacoes: 'Site oficial em maiúsculas, com/sem https, www, barra final, caminho e parâmetros utm', url_colada: 'Link com pontuação, parênteses, aspas ou espaços/quebras de linha de copiar e colar',
  telefone_formatos: 'Telefone 0800 com pontos, hífens, parênteses, +55 e prefixo "tel:"', carteira_formatos: 'Carteira em minúsculas, maiúsculas, "checksum" misto, 0X, ethereum:',
  email_formatos: 'E-mail em maiúsculas, "Nome <e-mail>", <e-mail>, mailto:', perfil_formatos: 'Perfil com/sem @, maiúsculas, pontuação', sessao_formatos: 'Código de sessão em minúsculas, com espaço, hífen ou pontuação',
  assessor_formatos: 'Código de assessor em formatos variados', comunicado_formatos: 'Código de comunicado em formatos variados', terceiro_inocente: 'Terceiros sem relação (padaria, banco real, números quaisquer): não podem ficar vermelhos',
};

/** Gera n casos (metade atacantes, metade legítimos) de forma determinística. split: 'train' | 'heldout'. */
export function generate({ seed = 1, n = 300, split = 'heldout' } = {}) {
  const r = rng((Math.imul(seed, 2654435761) + (split === 'train' ? 0x9e3779b1 : 0x85ebca6b)) >>> 0);
  const out = [], nA = Math.round(n / 2);
  for (let i = 0; i < n; i++) {
    const attacker = i < nA;
    const kind = weightedPick(r, attacker ? ATK_WEIGHTS : USER_WEIGHTS);
    out.push({ id: `${split}-${seed}-${i}`, side: attacker ? 'atacante' : 'legitimo', gen: kind, ...(attacker ? ATK : USER)[kind](r) });
  }
  return out;
}

// ---- v2.1: perfis em redes sociais (link) e links "desarmados" ----
const SOCIALS = ['instagram.com', 't.me', 'x.com', 'facebook.com', 'tiktok.com'];
ATK.social_falso = (r) => {
  const h = FACTS.handles[r.int(2)].slice(1);
  const v = r.pick([h + '_', h + '.suporte', h.replace('o', '0'), h.replace(/l/, 'I').toLowerCase().replace('i', 'l') + 'x', 'glina.atendimento', 'glina_investimentos', FACTS.revokedHandle.slice(1)]);
  return { profile: 'perfil_falso', kind: 'url', input: r.pick(['', 'https://', 'https://www.']) + r.pick(SOCIALS) + '/' + (r.chance(0.3) ? '@' : '') + v + r.pick(['', '/', '?igsh=abc']), expect: 'red' };
};
USER.social = (r) => {
  const h = r.pick(FACTS.handles).slice(1), d = r.pick(FACTS.domains), v = r.int(3);
  if (v === 0) return { profile: 'perfil_formatos', kind: 'url', input: spaces(r, r.pick(['', 'https://', 'https://www.']) + r.pick(SOCIALS) + '/' + h + r.pick(['', '/', '?igsh=abc'])), expect: 'oficial' };
  if (v === 1) return { profile: 'url_colada', kind: 'url', input: spaces(r, `hxxps://${d.replace(/\./g, '[.]')}/`), expect: 'oficial' };
  return { profile: 'url_colada', kind: 'url', input: spaces(r, `hxxp://${d.replace(/\.(?=[^.]+$)/, '(.)')}`), expect: 'oficial' };
};
Object.assign(ATK_WEIGHTS, { social_falso: 1 }); Object.assign(USER_WEIGHTS, { social: 1.2 });
