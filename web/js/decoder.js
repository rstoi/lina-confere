// Lina Confere — Decodificador de transações (ES module puro: navegador e Node).
// Decodifica ABI "à mão" (seletores de 4 bytes fixos, sem keccak) e traduz para português simples.
// Todos os dados são fictícios; nada aqui fala com rede.

const MAX_UINT256 = (1n << 256n) - 1n;
const UNLIMITED_FROM = 1n << 128n; // a partir daqui tratamos como "sem limite"
const DAY = 86400;
const FAR_DEADLINE_DAYS = 30;
const LEVELS = ['baixo', 'atencao', 'perigo'];
const HUGE_RAW = 1n << 96n; // valor bruto absurdo mesmo para tokens de 18 casas
const HUGE_FACTOR = 100n; // mais de 100x o saldo conhecido já é "praticamente sem limite"

// "Sem limite" de verdade (>= 2^128) ou quase (2^255, 10^30, 2^256-2…): relativo ao saldo quando ele é conhecido.
function isEffectivelyUnlimited(amt, bal) {
  if (amt >= HUGE_RAW) return true;
  return bal !== null && bal > 0n && amt > bal * HUGE_FACTOR;
}
const ADDR_RE = /^0x[0-9a-fA-F]{40}$/;

// ---------- formatação ----------
export function shortAddr(a) {
  return typeof a === 'string' && a.length >= 12 ? a.slice(0, 6) + '…' + a.slice(-4) : String(a);
}

export function formatAmount(raw, decimals = 18, maxFrac = 4) {
  let v = BigInt(raw);
  const neg = v < 0n;
  if (neg) v = -v;
  const base = 10n ** BigInt(decimals);
  const int = v / base;
  let frac = (v % base).toString().padStart(decimals, '0').slice(0, maxFrac).replace(/0+$/, '');
  if (int === 0n && frac === '' && v > 0n) return 'menos de 0,' + '0'.repeat(Math.max(maxFrac - 1, 0)) + '1';
  const intStr = int.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + intStr + (frac ? ',' + frac : '');
}

function parseHuman(x, decimals = 18) {
  if (x === undefined || x === null || x === '') return null;
  if (typeof x === 'bigint') return x;
  let s = String(x).trim();
  if (/^\d+$/.test(s) && false) return BigInt(s);
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.includes(',')) s = s.replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const [i, f = ''] = s.split('.');
  return BigInt(i) * 10n ** BigInt(decimals) + BigInt((f + '0'.repeat(decimals)).slice(0, decimals) || '0') * (s.startsWith('-') ? -1n : 1n);
}

function fmtDate(sec) {
  const d = new Date(Number(sec) * 1000);
  if (isNaN(d)) return 'data inválida';
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

// ---------- contexto ----------
function walkAddresses(obj, out, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 8) return;
  if (Array.isArray(obj)) { obj.forEach((o) => walkAddresses(o, out, depth + 1)); return; }
  for (const k of ['address', 'value', 'id', 'wallet', 'contract']) {
    if (typeof obj[k] === 'string' && ADDR_RE.test(obj[k])) {
      const kind = (obj.type || obj.kind || '').toString().toLowerCase();
      if (!kind || kind === 'contract' || kind === 'wallet' || kind === 'contrato' || kind === 'carteira') {
        out.set(obj[k].toLowerCase(), { label: obj.label || obj.name || obj.title || obj.description || 'endereço oficial', type: kind || 'contract' });
      }
      break;
    }
  }
  for (const v of Object.values(obj)) if (v && typeof v === 'object') walkAddresses(v, out, depth + 1);
}

function normalizeContext(context, tx) {
  const c = context || {};
  const known = new Map();
  walkAddresses(c.registry, known);
  const contacts = new Map();
  for (const x of c.contacts || []) if (x && ADDR_RE.test(x.address || '')) contacts.set(x.address.toLowerCase(), { label: x.label || 'contato seu' });
  const recent = [...(c.recentAddresses || [])].filter((a) => ADDR_RE.test(a || '')).map((a) => a.toLowerCase());
  const tokens = {};
  for (const [a, t] of Object.entries(c.tokens || {})) tokens[a.toLowerCase()] = { symbol: t.symbol || 'token', decimals: t.decimals ?? 18 };
  const now = c.now ? new Date(c.now).getTime() / 1000 : Date.now() / 1000;
  const user = (tx && typeof tx.from === 'string' ? tx.from : c.user || '').toLowerCase();
  return { known, contacts, recent, tokens, balances: c.balances || {}, allowances: c.allowances || {}, nft: c.nftApprovals || {}, now, user };
}

function tokenInfo(ctx, addr) {
  const t = ctx.tokens[(addr || '').toLowerCase()];
  if (t) return { ...t, known: true };
  return { symbol: 'token deste contrato', decimals: 18, known: false };
}

// "Endereço envenenado": copia o começo e o fim de um endereço que você conhece (é o que as carteiras mostram abreviado).
// Parecido = começo e fim iguais, com pelo menos 2 caracteres de cada lado e 6 no total (a chance de isso ocorrer por acaso é ~1 em 16 milhões).
function isLookalike(a, b) {
  const x = a.slice(2), y = b.slice(2);
  if (x.length !== 40 || y.length !== 40) return false;
  let p = 0; while (p < 40 && x[p] === y[p]) p++;
  let q = 0; while (q < 40 - p && x[39 - q] === y[39 - q]) q++;
  return p >= 2 && q >= 2 && p + q >= 6;
}

function classify(ctx, addr) {
  const l = String(addr).toLowerCase();
  const base = { address: addr, short: shortAddr(addr) };
  if (ctx.user && l === ctx.user) return { ...base, kind: 'proprio', trusted: true, label: 'a sua própria carteira' };
  if (ctx.known.has(l)) return { ...base, kind: 'oficial', trusted: true, label: ctx.known.get(l).label };
  if (ctx.contacts.has(l)) return { ...base, kind: 'contato', trusted: true, label: ctx.contacts.get(l).label };
  const refs = [...ctx.known.keys(), ...ctx.contacts.keys(), ...ctx.recent, ...(ctx.user ? [ctx.user] : [])];
  for (const r of refs) {
    if (r !== l && isLookalike(r, l)) {
      const lab = ctx.known.get(r)?.label || ctx.contacts.get(r)?.label || 'um endereço que você já usou';
      return { ...base, short: addr, kind: 'parecido', trusted: false, label: null, lookalikeOf: r, lookalikeLabel: lab };
    }
  }
  return { ...base, kind: 'desconhecido', trusted: false, label: null };
}

function who(info) {
  if (info.kind === 'proprio') return 'a sua própria carteira';
  if (info.trusted) return `${info.label} (${info.short})`;
  return `a carteira ${info.short}`;
}
function whoTail(info) {
  if (info.kind === 'parecido') return ` Cuidado: esse endereço é PARECIDO com ${info.lookalikeLabel} (${shortAddr(info.lookalikeOf)}), mas não é o mesmo — golpistas copiam o começo e o fim para enganar.`;
  if (info.kind === 'desconhecido') return ' Não é um endereço oficial da Glina.';
  return '';
}

// ---------- ABI ----------
function cleanHex(data) {
  if (data === undefined || data === null || data === '') return { ok: true, hex: '' };
  if (typeof data !== 'string') return { ok: false };
  let h = data.trim();
  if (h.startsWith('0x') || h.startsWith('0X')) h = h.slice(2);
  if (!/^[0-9a-fA-F]*$/.test(h) || h.length % 2 !== 0) return { ok: false };
  return { ok: true, hex: h.toLowerCase() };
}

function word(args, i) {
  const w = args.slice(i * 64, i * 64 + 64);
  return w.length === 64 ? w : null;
}
function wAddr(args, i) {
  const w = word(args, i);
  if (!w || !/^0{24}/.test(w)) return null;
  return '0x' + w.slice(24);
}
function wUint(args, i) {
  const w = word(args, i);
  return w ? BigInt('0x' + w) : null;
}

const SELECTORS = {
  a9059cbb: 'transfer',
  '095ea7b3': 'approve',
  '23b872dd': 'transferFrom',
  '39509351': 'increaseAllowance',
  a22cb465: 'setApprovalForAll',
  '42842e0e': 'safeTransferFrom',
  b88d4fde: 'safeTransferFrom',
  f242432a: 'safeTransferFrom',
  d505accf: 'permit',
  '87517c45': 'permit2.approve',
  ac9650d8: 'multicall',
  '5ae401dc': 'multicall',
};

const EXPECTED_WORDS = { transfer: 2, approve: 2, increaseAllowance: 2, transferFrom: 3, setApprovalForAll: 2, permit: 7, 'permit2.approve': 4 };

// ---------- risco ----------
class Risk {
  constructor() { this.level = 0; this.reasons = []; }
  add(level, reason) {
    const l = typeof level === 'string' ? LEVELS.indexOf(level) : level;
    if (l > this.level) this.level = l;
    if (reason) this.reasons.push(reason);
  }
  get name() { return LEVELS[this.level]; }
}

function newSim(ctx) {
  const copy = () => ({
    balances: Object.fromEntries(Object.entries(ctx.balances).map(([k, v]) => [k, String(v)])),
    allowances: JSON.parse(JSON.stringify(ctx.allowances)),
    nftOperators: JSON.parse(JSON.stringify(ctx.nft)),
  });
  return { before: copy(), after: copy() };
}

function param(name, type, value, human) { return { name, type, value: String(value), human: human ?? String(value) }; }

function addrParam(ctx, name, a) {
  const info = classify(ctx, a);
  const tag = info.kind === 'oficial' ? ` — ${info.label} (oficial)` : info.kind === 'contato' ? ` — ${info.label} (seu contato)` : info.kind === 'proprio' ? ' — sua carteira' : info.kind === 'parecido' ? ' — PARECIDO com um endereço conhecido, mas diferente' : ' — não reconhecido';
  return { p: param(name, 'address', a, a + tag), info };
}

function setBalance(sim, ctx, sym, decimals, delta) {
  const cur = parseHuman(ctx.balances[sym], decimals);
  if (cur === null) return null;
  const next = cur + delta;
  sim.after.balances[sym] = formatAmount(next < 0n ? 0n : next, decimals);
  sim.before.balances[sym] = formatAmount(cur, decimals);
  return next;
}

// ---------- decodificadores por função ----------
function decodeErc20Transfer(ctx, tx, args, risk, sim) {
  const to = wAddr(args, 0), amt = wUint(args, 1);
  if (to === null || amt === null) return null;
  const tok = tokenInfo(ctx, tx.to);
  const { p, info } = addrParam(ctx, 'para', to);
  const val = formatAmount(amt, tok.decimals);
  const bal = parseHuman(ctx.balances[tok.symbol], tok.decimals);
  const params = [p, param('valor', 'uint256', amt, `${val} ${tok.symbol}`)];
  if (info.kind === 'parecido') risk.add(2, `O destino ${info.short} é parecido com ${info.lookalikeLabel}, mas é um endereço diferente (golpe de "endereço envenenado").`);
  else if (info.trusted) risk.add(0, `O destino é ${info.kind === 'oficial' ? 'um endereço oficial: ' + info.label : info.kind === 'contato' ? 'um contato seu: ' + info.label : 'a sua própria carteira'}.`);
  else {
    const big = bal !== null && bal > 0n && amt * 2n > bal;
    if (big) risk.add(2, `Você enviaria mais da metade do seu saldo (${val} ${tok.symbol}) para um endereço que não é oficial nem está nos seus contatos.`);
    else risk.add(1, 'O destino não é um endereço oficial nem um contato seu. Transferências não podem ser desfeitas.');
  }
  if (bal !== null && amt > bal) risk.add(1, 'O valor é maior que o saldo informado: a operação deve falhar.');
  setBalance(sim, ctx, tok.symbol, tok.decimals, -amt);
  const body = `se você confirmar, vão sair ${val} ${tok.symbol} da sua carteira e ir para ${who(info)}.${whoTail(info)}`;
  return { fn: 'transfer', params, body, tokenSym: tok.symbol };
}

function decodeApproveLike(fn, ctx, tx, args, risk, sim) {
  const spender = wAddr(args, 0), amt = wUint(args, 1);
  if (spender === null || amt === null) return null;
  const tok = tokenInfo(ctx, tx.to);
  const { p, info } = addrParam(ctx, 'quem poderá gastar', spender);
  const bal = parseHuman(ctx.balances[tok.symbol], tok.decimals);
  const unlimited = isEffectivelyUnlimited(amt, bal);
  const val = unlimited ? 'SEM LIMITE' : formatAmount(amt, tok.decimals);
  const params = [p, param(fn === 'increaseAllowance' ? 'aumento' : 'valor', 'uint256', amt, unlimited ? 'ilimitado (2^256−1)' : `${val} ${tok.symbol}`)];
  const curAllow = parseHuman((ctx.allowances[tok.symbol] || {})[spender.toLowerCase()], tok.decimals) ?? 0n;
  const eff = fn === 'increaseAllowance' ? curAllow + amt : amt;
  const overBal = bal !== null && eff > bal;
  const halfBal = bal !== null && bal > 0n && eff * 2n >= bal;
  const revoke = fn === 'approve' && amt === 0n;
  if (revoke) {
    risk.add(0, 'Você está retirando uma permissão (valor zero). Isso é seguro.');
  } else if (info.kind === 'parecido') {
    risk.add(2, `O endereço ${info.short} é parecido com ${info.lookalikeLabel}, mas é diferente (possível golpe).`);
    if (unlimited) risk.add(2, 'Além disso, a permissão não tem limite.');
  } else if (info.trusted) {
    if (unlimited) risk.add(1, 'A permissão não tem limite de valor. Mesmo para um endereço oficial, prefira liberar só o necessário.');
    else if (overBal) risk.add(1, 'A permissão é maior que o seu saldo atual.');
    else risk.add(0, 'A permissão tem valor limitado e vai para um endereço oficial.');
  } else {
    if (unlimited) risk.add(2, 'Permissão sem limite para um endereço que não é oficial: ele poderia esvaziar esse saldo agora e no futuro.');
    else if (overBal) risk.add(2, 'A permissão é maior que o seu saldo e o endereço não é oficial.');
    else if (halfBal) risk.add(2, 'A permissão cobre metade ou mais do seu saldo e o endereço não é oficial: ele poderia levar quase tudo.');
    else risk.add(1, 'O endereço que receberia a permissão não é oficial.');
  }
  const shown = unlimited || eff >= UNLIMITED_FROM ? 'ilimitado' : formatAmount(eff, tok.decimals) + ' ' + tok.symbol;
  sim.before.allowances[tok.symbol] = { ...(sim.before.allowances[tok.symbol] || {}) };
  sim.before.allowances[tok.symbol][spender.toLowerCase()] = formatAmount(curAllow, tok.decimals);
  sim.after.allowances[tok.symbol] = { ...(sim.after.allowances[tok.symbol] || {}) };
  sim.after.allowances[tok.symbol][spender.toLowerCase()] = shown;
  let body;
  if (revoke) body = `você vai cancelar a permissão que ${who(info)} tinha para gastar o seu ${tok.symbol}.`;
  else if (unlimited) body = `se você confirmar, ${who(info)} poderá gastar TODO o seu ${tok.symbol}, sem limite e sem pedir de novo.${whoTail(info)}`;
  else body = `se você confirmar, ${who(info)} poderá gastar até ${val} ${tok.symbol} da sua carteira.${whoTail(info)}`;
  return { fn, params, body, tokenSym: tok.symbol };
}

function decodeTransferFrom(ctx, tx, args, risk, sim) {
  const from = wAddr(args, 0), to = wAddr(args, 1), amt = wUint(args, 2);
  if (from === null || to === null || amt === null) return null;
  const tok = tokenInfo(ctx, tx.to);
  const f = addrParam(ctx, 'de', from), t = addrParam(ctx, 'para', to);
  const val = formatAmount(amt, tok.decimals);
  const params = [f.p, t.p, param('valor', 'uint256', amt, `${val} ${tok.symbol}`)];
  const fromMe = ctx.user && from.toLowerCase() === ctx.user;
  if (t.info.kind === 'parecido') risk.add(2, `O destino ${t.info.short} é parecido com ${t.info.lookalikeLabel}, mas é diferente.`);
  else if (t.info.trusted) risk.add(0, 'O destino é conhecido (oficial, contato ou você mesmo).');
  else if (fromMe) risk.add(2, 'Estaria tirando tokens da SUA carteira para um endereço que não é oficial.');
  else risk.add(1, 'O destino não é um endereço oficial.');
  if (fromMe) setBalance(sim, ctx, tok.symbol, tok.decimals, -amt);
  const body = `se você confirmar, ${val} ${tok.symbol} vão ser movidos de ${who(f.info)} para ${who(t.info)}.${whoTail(t.info)}`;
  return { fn: 'transferFrom', params, body, tokenSym: tok.symbol };
}

function decodeSetApprovalForAll(ctx, tx, args, risk, sim) {
  const op = wAddr(args, 0), w = wUint(args, 1);
  if (op === null || w === null || w > 1n) return null;
  const approved = w === 1n;
  const { p, info } = addrParam(ctx, 'operador', op);
  const params = [p, param('aprovado', 'bool', approved, approved ? 'sim' : 'não')];
  const col = ctx.known.has(tx.to.toLowerCase()) ? 'de ' + ctx.known.get(tx.to.toLowerCase()).label : 'da coleção ' + shortAddr(tx.to);
  const key = tx.to.toLowerCase();
  const curOps = (ctx.nft[key] || ctx.nft[tx.to] || {});
  sim.before.nftOperators[key] = { ...curOps };
  sim.after.nftOperators[key] = { ...curOps, [op.toLowerCase()]: approved };
  let body;
  if (!approved) {
    risk.add(0, 'Você está retirando uma permissão. Isso é seguro.');
    body = `você vai cancelar a permissão de ${who(info)} sobre os seus itens ${col}.`;
  } else {
    body = `se você confirmar, ${who(info)} poderá mexer em TODOS os seus itens ${col} e levá-los embora, sem pedir de novo.${whoTail(info)}`;
    if (info.trusted) risk.add(1, 'Esta permissão vale para TODOS os seus itens da coleção, não só um. Mesmo sendo conhecido, confirme se você mesmo pediu isso.');
    else risk.add(2, 'Liberar todos os seus itens para um endereço que não é oficial é o golpe mais comum de roubo de coleções.');
    if (info.kind === 'parecido') risk.add(2, `O endereço é parecido com ${info.lookalikeLabel}, mas é diferente.`);
  }
  return { fn: 'setApprovalForAll', params, body };
}

function decodeSafeTransferFrom(ctx, tx, args, sel, risk, sim) {
  const from = wAddr(args, 0), to = wAddr(args, 1), id = wUint(args, 2);
  if (from === null || to === null || id === null) return null;
  const is1155 = sel === 'f242432a';
  const amt = is1155 ? wUint(args, 3) : 1n;
  if (amt === null) return null;
  const f = addrParam(ctx, 'de', from), t = addrParam(ctx, 'para', to);
  const params = [f.p, t.p, param('id do item', 'uint256', id), ...(is1155 ? [param('quantidade', 'uint256', amt)] : [])];
  if (t.info.kind === 'parecido') risk.add(2, `O destino ${t.info.short} é parecido com ${t.info.lookalikeLabel}, mas é diferente.`);
  else if (t.info.trusted) risk.add(0, 'O destino é conhecido (oficial, contato ou você mesmo).');
  else risk.add(1, 'O destino não é um endereço oficial nem um contato seu. Item enviado não volta.');
  const col = ctx.known.has(tx.to.toLowerCase()) ? 'de ' + ctx.known.get(tx.to.toLowerCase()).label : 'da coleção ' + shortAddr(tx.to);
  const body = `se você confirmar, ${amt > 1n ? amt + ' unidades do ' : 'o '}item nº ${id} ${col} sai da sua carteira e vai para ${who(t.info)}.${whoTail(t.info)}`;
  return { fn: 'safeTransferFrom', params, body };
}

function decodePermitCall(ctx, tx, args, risk, sim) {
  const owner = wAddr(args, 0), spender = wAddr(args, 1), value = wUint(args, 2), deadline = wUint(args, 3);
  if ([owner, spender, value, deadline].includes(null) || word(args, 6) === null) return null;
  const tok = tokenInfo(ctx, tx.to);
  return permitCore(ctx, { token: tx.to, tok, owner, spender, value, deadline, via: 'chamada' }, risk, sim);
}

function permitCore(ctx, p, risk, sim) {
  const tok = p.tok || tokenInfo(ctx, p.token);
  const sp = addrParam(ctx, 'quem poderá gastar', p.spender);
  const bal = parseHuman(ctx.balances[tok.symbol], tok.decimals);
  const unlimited = isEffectivelyUnlimited(p.value, bal);
  const dl = BigInt(p.deadline);
  const far = dl > BigInt(Math.floor(ctx.now + FAR_DEADLINE_DAYS * DAY));
  const forever = dl >= (1n << 47n);
  const val = unlimited ? 'SEM LIMITE' : formatAmount(p.value, tok.decimals);
  const prazo = forever ? 'sem prazo (vale para sempre)' : fmtDate(dl);
  const params = [
    sp.p,
    param('valor', 'uint256', p.value, unlimited ? 'ilimitado' : `${val} ${tok.symbol}`),
    param('prazo', 'uint256', dl, prazo),
  ];
  if (p.owner) params.unshift(param('dono', 'address', p.owner));
  const info = sp.info;
  if (info.kind === 'parecido') risk.add(2, `O endereço ${info.short} é parecido com ${info.lookalikeLabel}, mas é diferente.`);
  else if (!info.trusted) risk.add(2, 'Esta assinatura dá permissão de gastar seus tokens a um endereço que não é oficial — sem custo de taxa e sem aparecer como transação.');
  else if (unlimited || far) risk.add(1, 'A permissão é muito ampla (sem limite ou com prazo longo), mesmo sendo para um endereço oficial.');
  else risk.add(0, 'A permissão é limitada, de curta duração e para um endereço oficial.');
  if (far) risk.add(info.trusted ? 0 : 2, forever ? 'O prazo da permissão não termina nunca.' : `O prazo da permissão é muito longo (até ${prazo}).`);
  if (unlimited && !info.trusted) risk.add(2, 'O valor autorizado não tem limite.');
  sim.before.allowances[tok.symbol] = { ...(sim.before.allowances[tok.symbol] || {}) };
  sim.after.allowances[tok.symbol] = { ...(sim.after.allowances[tok.symbol] || {}), [p.spender.toLowerCase()]: unlimited ? 'ilimitado' : `${val} ${tok.symbol}` };
  const gasless = p.via === 'assinatura' ? ' Assinar não cobra taxa e não parece uma compra, mas vale como autorização de verdade.' : '';
  const amountTxt = unlimited ? `TODO o seu ${tok.symbol}` : `até ${val} ${tok.symbol}`;
  const body = `se você assinar, ${who(info)} poderá gastar ${amountTxt} da sua carteira, com prazo ${forever ? 'sem fim' : 'até ' + prazo}.${gasless}${whoTail(info)}`;
  return { fn: 'permit', params, body, tokenSym: tok.symbol };
}

function decodePermit2Approve(ctx, tx, args, risk, sim) {
  const token = wAddr(args, 0), spender = wAddr(args, 1), amt = wUint(args, 2), exp = wUint(args, 3);
  if ([token, spender, amt, exp].includes(null)) return null;
  const r = permitCore(ctx, { token, tok: tokenInfo(ctx, token), spender, value: amt, deadline: exp, via: 'chamada' }, risk, sim);
  r.fn = 'permit2.approve';
  return r;
}

function decodeMulticall(ctx, tx, args, sel, risk, sim, depth) {
  if (depth > 8) { risk.add(2, 'Pacote de ações aninhado em camadas demais: é uma forma comum de esconder o que a operação faz.'); return { fn: 'multicall', params: [], body: 'este pedido esconde ações dentro de ações dentro de ações, em camadas demais para conferir.', inner: [] }; }
  const arrWord = sel === '5ae401dc' ? 1 : 0;
  const off = wUint(args, arrWord);
  if (off === null || off % 32n !== 0n || off > BigInt(args.length / 2)) return null;
  const base = Number(off) * 2;
  const len = wUint(args.slice(base), 0);
  if (len === null || len > 32n) return null;
  const area = args.slice(base + 64);
  const calls = [];
  let endMax = 0;
  for (let i = 0; i < Number(len); i++) {
    const o = wUint(area, i);
    if (o === null || o > BigInt(area.length / 2)) return null;
    const st = Number(o) * 2;
    const l = wUint(area.slice(st), 0);
    if (l === null || l > BigInt(area.length)) return null;
    const dataHex = area.slice(st + 64, st + 64 + Number(l) * 2);
    if (dataHex.length !== Number(l) * 2) return null;
    calls.push('0x' + dataHex);
    endMax = Math.max(endMax, st + 64 + Math.ceil((Number(l) * 2) / 64) * 64);
  }
  if (area.length > endMax && area.length - endMax >= 2) risk.add(1, `O pacote traz ${(area.length - endMax) / 2} bytes a mais depois das ações. Isso não é normal em pedidos feitos por aplicativos confiáveis.`);
  if (calls.length === 0) return null;
  const inner = calls.map((d) => decodeInner(ctx, { ...tx, data: d, value: '0' }, sim, depth + 1));
  inner.forEach((r, i) => {
    r.risk.reasons.forEach((x) => risk.add(r.risk.level === 0 ? 0 : 0, null));
    risk.level = Math.max(risk.level, r.risk.level);
    r.risk.reasons.forEach((x) => risk.reasons.push(`Ação ${i + 1} (${r.fn}): ${x}`));
  });
  const params = inner.map((r, i) => param(`ação ${i + 1}`, 'bytes', calls[i].slice(0, 10), `${r.fn}: ${r.body}`));
  const body = `este pedido junta ${inner.length} ações em uma só. ` + inner.map((r, i) => `Ação ${i + 1}: ${r.body}`).join(' ');
  return { fn: 'multicall', params, body, inner };
}

function decodeInner(ctx, tx, sim, depth = 0) {
  const risk = new Risk();
  const h = cleanHex(tx.data);
  const unknown = (reason, fn = 'desconhecida') => {
    risk.add(1, reason);
    return { fn, params: [], body: reason, risk, tokenSym: null };
  };
  if (!h.ok) return unknown('Os dados da transação estão corrompidos ou mal formados; não dá para ler com segurança.', 'invalido');
  if (h.hex.length > 0 && h.hex.length < 8) return unknown('Os dados da transação são curtos demais para serem lidos com segurança.', 'invalido');
  const sel = h.hex.slice(0, 8);
  const args = h.hex.slice(8);
  const name = SELECTORS[sel];
  let r = null;
  if (name === 'transfer') r = decodeErc20Transfer(ctx, tx, args, risk, sim);
  else if (name === 'approve' || name === 'increaseAllowance') r = decodeApproveLike(name, ctx, tx, args, risk, sim);
  else if (name === 'transferFrom') r = decodeTransferFrom(ctx, tx, args, risk, sim);
  else if (name === 'setApprovalForAll') r = decodeSetApprovalForAll(ctx, tx, args, risk, sim);
  else if (name === 'safeTransferFrom') r = decodeSafeTransferFrom(ctx, tx, args, sel, risk, sim);
  else if (name === 'permit') r = decodePermitCall(ctx, tx, args, risk, sim);
  else if (name === 'permit2.approve') r = decodePermit2Approve(ctx, tx, args, risk, sim);
  else if (name === 'multicall') r = decodeMulticall(ctx, tx, args, sel, risk, sim, depth);
  const extra = name && EXPECTED_WORDS[name] !== undefined ? args.length - EXPECTED_WORDS[name] * 64 : 0;
  if (r && extra > 0) risk.add(1, `A chamada "${name}" traz ${extra / 2} bytes a mais do que deveria. Isso não é normal em pedidos feitos por aplicativos confiáveis.`);
  if (name && !r) return unknown(`A chamada "${name}" veio com dados incompletos ou estranhos; não dá para confirmar o que ela faz.`, 'invalido');
  if (r) return { ...r, risk };
  // seletor desconhecido
  const info = classify(ctx, tx.to || '0x');
  const lbl = tx.to && ADDR_RE.test(tx.to) ? info : null;
  if (lbl && lbl.trusted) {
    risk.add(1, `Função não reconhecida (0x${sel}) em um contrato oficial. Provavelmente é uma operação específica do contrato, mas o Lina Confere não sabe explicá-la.`);
  } else {
    risk.add(2, `Função não reconhecida (0x${sel}) em um contrato que não é oficial. Não dá para saber o que ela faz com o seu dinheiro.`);
  }
  return { fn: 'desconhecida', params: [param('seletor', 'bytes4', '0x' + sel, '0x' + sel + ' (não reconhecido)'), param('dados', 'bytes', '0x' + args.slice(0, 64), args.length / 2 + ' bytes')], body: `esta operação ("0x${sel}") não é reconhecida. Não sabemos o que ela faz com o seu dinheiro.`, risk, tokenSym: null };
}

// ---------- EIP-712 ----------
// Carteiras aceitam números como texto decimal, hex (0x…), inteiro JS ou notação científica; endereços com 0X ou maiúsculas.
function toBig(v) {
  if (typeof v === 'bigint') return v;
  if (typeof v === 'number') { if (!Number.isFinite(v) || !Number.isInteger(v)) throw new Error('número inválido'); return BigInt(v); }
  if (typeof v === 'boolean') return v ? 1n : 0n;
  if (typeof v !== 'string') throw new Error('número ausente');
  const t = v.trim();
  if (/^0[xX][0-9a-fA-F]+$/.test(t) || /^[0-9]+$/.test(t)) return BigInt(t);
  const m = /^([0-9]+)(?:[.]([0-9]+))?[eE][+]?([0-9]+)$/.exec(t);
  if (m) { const frac = m[2] || ''; const exp = Number(m[3]) - frac.length; if (exp < 0 || exp > 400) throw new Error('número inválido'); return BigInt(m[1] + frac) * 10n ** BigInt(exp); }
  throw new Error('número inválido');
}
// Permit2: a assinatura vale até sigDeadline e a permissão até expiration; o que importa é o MAIOR dos dois.
function laterOf(a, b) { const x = a === undefined ? null : toBig(a), y = b === undefined ? null : toBig(b); if (x === null && y === null) throw new Error('sem prazo'); if (x === null) return y; if (y === null) return x; return x > y ? x : y; }
function normAddr(a) { if (typeof a !== 'string') return a; const t = a.trim(); return /^0[xX][0-9a-fA-F]{40}$/.test(t) ? '0x' + t.slice(2).toLowerCase() : t; }
function decodeTypedData(td, ctx, sim, risk) {
  const dom = { ...(td.domain || {}) };
  if (dom.verifyingContract) dom.verifyingContract = normAddr(dom.verifyingContract);
  const msg = { ...(td.message || {}) };
  for (const k of ['spender', 'owner', 'holder', 'operator']) if (msg[k] !== undefined) msg[k] = normAddr(msg[k]);
  if (msg.details && !Array.isArray(msg.details)) msg.details = { ...msg.details, token: normAddr(msg.details.token) };
  if (Array.isArray(msg.details)) msg.details = msg.details.map((d) => ({ ...d, token: normAddr(d && d.token) }));
  if (msg.permitted) msg.permitted = { ...msg.permitted, token: normAddr(msg.permitted.token) };
  const verifying = ADDR_RE.test(dom.verifyingContract || '') ? dom.verifyingContract : null;
  const type = td.primaryType;
  const contract = verifying ? classify(ctx, verifying) : null;
  const fnMap = { Permit: 'permit', PermitSingle: 'permit2', PermitBatch: 'permit2', PermitTransferFrom: 'permit2', PermitWitnessTransferFrom: 'permit2' };
  let r = null;
  try {
    if (type === 'Permit' && ADDR_RE.test(msg.spender || '') && msg.holder !== undefined && msg.value === undefined) {
      // estilo DAI: holder / expiry / allowed (allowed=true equivale a permissão sem limite)
      const allowed = msg.allowed === true || msg.allowed === 'true' || msg.allowed === 1;
      const exp = toBig(msg.expiry ?? 0);
      r = permitCore(ctx, { token: verifying, tok: verifying ? tokenInfo(ctx, verifying) : undefined, owner: msg.holder, spender: msg.spender, value: allowed ? MAX_UINT256 : 0n, deadline: exp === 0n ? 1n << 47n : exp, via: 'assinatura' }, risk, sim);
      r.fn = 'permit';
    } else if (type === 'Permit' && ADDR_RE.test(msg.spender || '')) {
      r = permitCore(ctx, { token: verifying, tok: verifying ? tokenInfo(ctx, verifying) : undefined, owner: msg.owner, spender: msg.spender, value: toBig(msg.value), deadline: toBig(msg.deadline), via: 'assinatura' }, risk, sim);
      r.fn = 'permit';
    } else if (type === 'PermitSingle' && msg.details) {
      r = permitCore(ctx, { token: msg.details.token, spender: msg.spender, value: toBig(msg.details.amount), deadline: laterOf(msg.sigDeadline, msg.details.expiration), via: 'assinatura' }, risk, sim);
      r.fn = 'permit2';
    } else if (type === 'PermitBatch' && Array.isArray(msg.details) && msg.details.length) {
      const parts = msg.details.map((d) => permitCore(ctx, { token: d.token, spender: msg.spender, value: toBig(d.amount), deadline: laterOf(msg.sigDeadline, d.expiration), via: 'assinatura' }, risk, sim));
      r = { fn: 'permit2', params: parts.flatMap((p) => p.params), body: `se você assinar, ${parts.length} permissões de uma vez serão dadas. ` + parts.map((p, i) => `Permissão ${i + 1}: ${p.body}`).join(' ') };
    } else if ((type === 'PermitTransferFrom' || type === 'PermitWitnessTransferFrom') && msg.permitted && ADDR_RE.test(msg.spender || '')) {
      r = permitCore(ctx, { token: msg.permitted.token, spender: msg.spender, value: toBig(msg.permitted.amount), deadline: toBig(msg.deadline), via: 'assinatura' }, risk, sim);
      r.fn = 'permit2';
    }
  } catch (e) { r = null; }
  if (r) return { ...r, contractAddr: verifying, contractInfo: contract };
  if (fnMap[type]) {
    const sp = ADDR_RE.test(msg.spender || '') ? classify(ctx, msg.spender) : null;
    if (sp && !sp.trusted) risk.add(2, `A assinatura parece uma permissão para ${sp.short}, que não é um endereço oficial, e os campos estão em formato estranho: não dá para conferir o valor e o prazo.`);
    else risk.add(1, 'A assinatura parece uma permissão, mas os campos estão incompletos ou em formato estranho; não dá para conferir.');
    return { fn: fnMap[type], params: [], body: 'esta assinatura parece dar permissão sobre seus tokens, mas não deu para ler os detalhes.', contractAddr: verifying, contractInfo: contract };
  }
  if (verifying && !contract.trusted) risk.add(2, 'Você assinaria uma mensagem de um contrato que não é oficial e que não sabemos explicar. Assinaturas podem valer como autorização.');
  else risk.add(1, 'Tipo de assinatura não reconhecido. Só assine o que você entende.');
  return { fn: 'assinatura_desconhecida', params: Object.entries(msg).slice(0, 6).map(([k, v]) => param(k, 'campo', typeof v === 'object' ? JSON.stringify(v) : v)), body: `você está sendo pedido a assinar uma mensagem do tipo "${type || 'desconhecido'}" que não reconhecemos.`, contractAddr: verifying, contractInfo: contract };
}

// ---------- API pública ----------
const PREFIX = { baixo: 'Parece tranquilo: ', atencao: 'Confira com calma: ', perigo: 'Atenção: ' };

function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

export function decodeTransaction(tx, context) {
  try {
    return decodeImpl(tx, context);
  } catch (e) {
    return {
      fn: 'invalido', contract: { address: String(tx && tx.to || ''), label: 'não identificado', known: false }, params: [],
      summary: 'Atenção: não consegui ler esta transação com segurança. Na dúvida, não confirme.',
      risk: 'atencao', reasons: ['Não foi possível interpretar os dados desta transação.'], simulation: { before: {}, after: {} },
    };
  }
}

function decodeImpl(tx, context) {
  tx = tx || {};
  const ctx = normalizeContext(context, tx);
  const sim = newSim(ctx);
  const risk = new Risk();
  const typed = tx.typedData || (tx.primaryType ? tx : null);

  if (typed) {
    const r = decodeTypedData(typed, ctx, sim, risk);
    const c = r.contractInfo;
    const contract = { address: r.contractAddr || '', label: c ? (c.trusted ? c.label : 'contrato não reconhecido') : 'sem contrato', known: !!(c && c.trusted) };
    return finish({ fn: r.fn, contract, params: r.params, body: r.body }, risk, sim);
  }

  const to = tx.to;
  const toOk = typeof to === 'string' && ADDR_RE.test(to);
  const h = cleanHex(tx.data);
  let value = 0n;
  try { value = BigInt(tx.value ?? 0); } catch (e) { risk.add(1, 'O valor em ETH da transação está em formato inválido.'); }
  if (!toOk && h.ok && h.hex === '') {
    risk.add(1, 'O endereço de destino está ausente ou inválido.');
  }
  const toInfo = toOk ? classify(ctx, to) : null;
  const contract = { address: toOk ? to : String(to || ''), label: toInfo ? (toInfo.trusted ? toInfo.label : 'endereço não reconhecido') : 'destino inválido', known: !!(toInfo && toInfo.trusted) };

  // envio simples de ETH
  if (h.ok && h.hex === '') {
    if (!toOk || value === 0n) {
      risk.add(1, value === 0n ? 'Transação sem valor e sem dados: não faz nada visível.' : 'Destino inválido.');
      return finish({ fn: 'eth_transfer', contract, params: [], body: 'esta transação não parece fazer nada útil. Não precisa confirmar.' }, risk, sim);
    }
    const val = formatAmount(value, 18);
    const { p } = addrParam(ctx, 'para', to);
    if (toInfo.kind === 'parecido') risk.add(2, `O destino ${toInfo.short} é parecido com ${toInfo.lookalikeLabel}, mas é diferente (golpe de "endereço envenenado").`);
    else if (toInfo.trusted) risk.add(0, 'O destino é conhecido (oficial, contato ou você mesmo).');
    else risk.add(1, 'O destino não é um endereço oficial nem um contato seu. Transferências não podem ser desfeitas.');
    setBalance(sim, ctx, 'ETH', 18, -value);
    const bal = parseHuman(ctx.balances.ETH, 18);
    if (bal !== null && value > bal) risk.add(1, 'O valor é maior que o saldo informado.');
    return finish({ fn: 'eth_transfer', contract, params: [p, param('valor', 'uint256', value, `${val} ETH`)], body: `se você confirmar, vão sair ${val} ETH da sua carteira e ir para ${who(toInfo)}.${whoTail(toInfo)}` }, risk, sim);
  }

  const r = decodeInner(ctx, { ...tx, to: toOk ? to : '0x' }, sim, 0);
  r.risk.reasons.forEach((x) => risk.reasons.push(x));
  risk.level = Math.max(risk.level, r.risk.level);
  let body = r.body;
  if (value > 0n) {
    const val = formatAmount(value, 18);
    risk.add(1, `Esta operação também envia ${val} ETH junto com a chamada.`);
    body += ` Além disso, ${val} ETH serão enviados junto.`;
    setBalance(sim, ctx, 'ETH', 18, -value);
  }
  if (toOk && !toInfo.trusted) {
    risk.add(r.fn === 'invalido' ? 0 : 0, null);
    if (toInfo.kind === 'parecido') risk.add(2, `O contrato ${toInfo.short} é parecido com ${toInfo.lookalikeLabel}, mas é diferente.`);
  }
  return finish({ fn: r.fn, contract, params: r.params, body }, risk, sim);
}

function finish(r, risk, sim) {
  const level = risk.name;
  if (risk.reasons.length === 0) risk.reasons.push('Nada de estranho encontrado.');
  const summary = (PREFIX[level] + r.body).replace(/\s+/g, ' ').trim();
  return { fn: r.fn, contract: r.contract, params: r.params, summary, risk: level, reasons: risk.reasons, simulation: sim };
}

// ---------- texto para o modo sênior ----------
export function explainForSenior(result) {
  const r = result || {};
  const level = r.risk || 'atencao';
  const reasons = (r.reasons || []).filter(Boolean);
  const top = reasons.find(() => true) || '';
  if (level === 'perigo') {
    return {
      level,
      cor: 'vermelho',
      titulo: 'Pare! Não confirme agora.',
      texto: `${r.summary || ''} Isso é o tipo de pedido que golpistas usam para esvaziar a carteira de pessoas que confiam.`.trim(),
      acao: 'Não confirme. Feche esta janela e ligue para a Glina pelo número que está no app oficial (nunca por um número que chegou em mensagem). Se alguém está ao telefone pedindo para você confirmar, desligue.',
      porque: reasons.slice(0, 3),
    };
  }
  if (level === 'atencao') {
    return {
      level,
      cor: 'amarelo',
      titulo: 'Espere e confira antes de confirmar.',
      texto: `${r.summary || ''} ${top}`.trim(),
      acao: 'Só confirme se foi você mesmo que começou este pedido, agora. Na dúvida, pergunte a alguém de confiança ou ligue para a Glina pelo número do app oficial.',
      porque: reasons.slice(0, 3),
    };
  }
  return {
    level,
    cor: 'verde',
    titulo: 'Pode seguir, com atenção normal.',
    texto: r.summary || '',
    acao: 'Se foi você que pediu isso agora e o valor confere, pode confirmar. Se alguém pediu por mensagem ou telefone, pare e confira antes.',
    porque: reasons.slice(0, 3),
  };
}

export const _internals = { formatAmount, shortAddr, cleanHex, classify, normalizeContext };
