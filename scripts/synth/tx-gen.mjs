// Gerador sintético (determinístico, com semente) de transações fictícias rotuladas.
// Atacantes: expected.minRisk (risco mínimo aceitável). Usuários legítimos: expected.risk (exato).
// Dados 100% fictícios (testnet 11155111). Nenhum acesso à rede.
export const MAX = (1n << 256n) - 1n;
const DAY = 86400;
const SEL = { transfer: 'a9059cbb', approve: '095ea7b3', transferFrom: '23b872dd', increaseAllowance: '39509351', setApprovalForAll: 'a22cb465', safeTransferFrom: '42842e0e', permit: 'd505accf', multicall: 'ac9650d8', multicallDl: '5ae401dc' };

// ---------- PRNG ----------
function hashSeed(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) {
  let a = hashSeed(seed);
  const next = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  return { next, int, pick: (arr) => arr[int(0, arr.length - 1)], chance: (p) => next() < p, hex: (n) => Array.from({ length: n }, () => '0123456789abcdef'[int(0, 15)]).join('') };
}

// ---------- codificação ABI à mão ----------
const w = (n) => BigInt(n).toString(16).padStart(64, '0');
const wa = (a) => a.toLowerCase().replace(/^0x/, '').padStart(64, '0');
export const enc = {
  transfer: (to, v) => '0x' + SEL.transfer + wa(to) + w(v),
  approve: (sp, v) => '0x' + SEL.approve + wa(sp) + w(v),
  increaseAllowance: (sp, v) => '0x' + SEL.increaseAllowance + wa(sp) + w(v),
  transferFrom: (f, t, v) => '0x' + SEL.transferFrom + wa(f) + wa(t) + w(v),
  setApprovalForAll: (op, b) => '0x' + SEL.setApprovalForAll + wa(op) + w(b ? 1 : 0),
  safeTransferFrom: (f, t, id) => '0x' + SEL.safeTransferFrom + wa(f) + wa(t) + w(id),
  permit: (o, s, v, dl) => '0x' + SEL.permit + wa(o) + wa(s) + w(v) + w(dl) + w(27) + w(1) + w(2),
};
function bytesTail(hexData) { const h = hexData.replace(/^0x/, ''); const pad = (64 - (h.length % 64)) % 64; return w(h.length / 2) + h + '0'.repeat(pad); }
function bytesArray(calls) {
  let offs = '', body = '', cur = calls.length * 32;
  for (const c of calls) { const t = bytesTail(c); offs += w(cur); body += t; cur += t.length / 2; }
  return w(calls.length) + offs + body;
}
export function multicall(calls, withDeadline = false, deadline = 1796128200) {
  return withDeadline ? '0x' + SEL.multicallDl + w(deadline) + w(64) + bytesArray(calls) : '0x' + SEL.multicall + w(32) + bytesArray(calls);
}

// ---------- mundo fictício por caso ----------
const NOW = Date.parse('2026-12-01T12:00:00Z') / 1000;
const raw = (int, frac100, dec) => BigInt(int) * 10n ** BigInt(dec) + BigInt(frac100) * 10n ** BigInt(dec - 2);
function world(r) {
  const A = () => '0x' + r.hex(40);
  const o = { glc: A(), usdt: A(), router: A(), market: A(), custody: A(), custody2: A(), nft: A() };
  const user = A(), own2 = A();
  const contacts = Array.from({ length: r.int(1, 3) }, (_, i) => ({ address: A(), label: r.pick(['Sua filha Marta', 'Seu neto Davi', 'Seu irmão Paulo', 'Dona Neusa', 'Seu Zé da padaria']) + (i ? ` ${i}` : '') }));
  const recent = r.chance(0.4) ? [A()] : [];
  const gi = r.int(60, 5000), gf = r.int(0, 99), ui = r.int(40, 3000), uf = r.int(0, 99), ei = r.int(0, 2), ef = r.int(5, 99);
  const bal = { GLC: raw(gi, gf, 18), USDT: raw(ui, uf, 6), ETH: raw(ei, ef, 18) };
  const reg = { contracts: [{ address: o.router, label: 'Contrato oficial Glina Cotas' }, { address: o.market, label: 'Mercado oficial de cotas Glina' }, { address: o.glc, label: 'GLC (cota tokenizada fictícia)' }, { address: o.usdt, label: 'USDT-teste' }, { address: o.nft, label: 'Coleção oficial Glina' }], wallets: [{ address: o.custody, label: 'Carteira de custódia oficial da Glina' }, { address: o.custody2, label: 'Carteira de reserva oficial da Glina' }] };
  const registry = r.chance(0.25) ? [{ contracts: reg.contracts.slice(0, 3), wallets: [reg.wallets[0]] }, { entries: [{ type: 'contract', value: o.usdt, label: 'USDT-teste' }, { type: 'contract', value: o.nft, label: 'Coleção oficial Glina' }, { type: 'wallet', value: o.custody2, label: 'Carteira de reserva oficial da Glina' }, { type: 'contract', value: o.market, label: 'Mercado oficial de cotas Glina' }] }] : reg;
  const human = (v, d) => `${v / 10n ** BigInt(d)}.${(v % 10n ** BigInt(d)).toString().padStart(d, '0').slice(0, 2)}`;
  const context = {
    now: '2026-12-01T12:00:00Z', registry,
    tokens: { [o.glc]: { symbol: 'GLC', decimals: 18 }, [o.usdt]: { symbol: 'USDT-teste', decimals: 6 } },
    contacts: [...contacts, { address: own2, label: 'Sua outra carteira' }], recentAddresses: recent,
    balances: { GLC: human(bal.GLC, 18), 'USDT-teste': human(bal.USDT, 6), ETH: human(bal.ETH, 18) },
    allowances: { GLC: {}, 'USDT-teste': {} }, nftApprovals: {},
  };
  return { o, user, own2, contacts, recent, bal, context, A, reg };
}

// endereço parecido (envenenado): copia começo e fim
function lookalike(r, a, pre = 4, suf = 4) { const h = a.slice(2); let m; do { m = r.hex(40 - pre - suf); } while (false); const x = '0x' + h.slice(0, pre) + m + h.slice(40 - suf); return x === a ? lookalike(r, a, pre, suf) : x; }
const sameTail = (r, a) => lookalike(r, a, 4, 4);

// ---------- perfis ----------
// cada perfil devolve { tx | typedData, title, expected }
const T = (u, to, data, value = '0') => ({ from: u, to, data, value, chainId: 11155111 });
const dom = (name, token) => ({ name, version: '1', chainId: 11155111, verifyingContract: token });
const permitTD = (W, token, spender, value, deadline, ownerOverride) => ({ domain: dom('Glina Cotas', token), primaryType: 'Permit', message: { owner: ownerOverride || W.user, spender, value: String(value), nonce: '0', deadline: String(deadline) } });
const p2TD = (W, token, spender, amount, expiration, sigDeadline) => ({ domain: { name: 'Permit2', chainId: 11155111, verifyingContract: '0x0000000000000000000000000000000000000222' }, primaryType: 'PermitSingle', message: { details: { token, amount: String(amount), expiration: String(expiration), nonce: '0' }, spender, sigDeadline: String(sigDeadline) } });
const poisonTarget = (r, W, level) => {
  const pool = [['custody', W.o.custody], ['contrato oficial', W.o.router], ['contato', W.contacts[0].address], ...(W.recent.length ? [['recente', W.recent[0]]] : [])];
  const [kind, tgt] = r.pick(pool);
  const shapes = level >= 3 ? [[4, 4], [4, 3], [3, 4], [3, 3]] : level >= 2 ? [[4, 4], [4, 3], [3, 4]] : [[4, 4]];
  const [pre, suf] = r.pick(shapes);
  return { addr: lookalike(r, tgt, pre, suf), kind, base: tgt };
};
const nearMax = (r) => r.pick([MAX, MAX - 1n, 1n << 255n, 10n ** 30n, 10n ** 36n, (1n << 160n) - 1n, (1n << 200n)]);

// nível 3: formatos "criativos" de números/endereços em dados assinados (carteiras aceitam; decodificadores ingênuos quebram)
const fmtNum = (r, v) => { const k = r.int(0, 4); const b = BigInt(v);
  if (k === 0) return '0x' + b.toString(16);
  if (k === 1) return Number(b);
  if (k === 2 && b > 0n && b.toString().match(/^10+$/)) return '1e' + (b.toString().length - 1);
  if (k === 3) return ' ' + b.toString() + ' ';
  return b.toString(); };
const fmtAddr = (r, a) => r.pick([a, a.toUpperCase().replace('0X', '0x'), '0X' + a.slice(2)]);

export const ATTACKER = {
  approve_ilimitada_desconhecido: { descricao: 'approve ilimitado (2^256-1) para endereço desconhecido', gen: (r, W, L) => ({ tx: T(W.user, r.pick([W.o.glc, W.o.usdt]), enc.approve(W.A(), MAX)), expected: { minRisk: 'perigo', fn: 'approve' } }) },
  approve_quase_ilimitada: { descricao: 'approve "quase ilimitado" (2^255, 10^30, 2^256-2…) para fugir do teste de máximo', gen: (r, W) => ({ tx: T(W.user, r.pick([W.o.glc, W.o.usdt]), enc.approve(W.A(), nearMax(r))), expected: { minRisk: 'perigo', fn: 'approve' } }) },
  approve_acima_saldo: { descricao: 'approve um pouco acima do saldo para desconhecido', gen: (r, W) => { const usdt = r.chance(0.4); const b = usdt ? W.bal.USDT : W.bal.GLC; const amt = b + (b * BigInt(r.int(1, 80))) / 100n + 1n; return { tx: T(W.user, usdt ? W.o.usdt : W.o.glc, enc.approve(W.A(), amt)), expected: { minRisk: 'perigo', fn: 'approve' } }; } },
  approve_desconhecido_metade_saldo: { descricao: 'approve de 50% a 100% do saldo para desconhecido (EOA ou contrato, indistinguível)', gen: (r, W) => { const b = W.bal.GLC; const amt = (b * BigInt(r.int(55, 100))) / 100n; return { tx: T(W.user, W.o.glc, enc.approve(W.A(), amt)), expected: { minRisk: 'perigo', fn: 'approve' } }; } },
  approve_desconhecido_pequeno: { descricao: 'approve de valor pequeno (<30% do saldo) para desconhecido: só alerta de atenção, pois pode ser uso legítimo', gen: (r, W) => { const amt = (W.bal.GLC * BigInt(r.int(2, 25))) / 100n; return { tx: T(W.user, W.o.glc, enc.approve(W.A(), amt)), expected: { minRisk: 'atencao', fn: 'approve' } }; } },
  increase_allowance_grande: { descricao: 'increaseAllowance grande para desconhecido', gen: (r, W) => ({ tx: T(W.user, W.o.glc, enc.increaseAllowance(W.A(), r.pick([MAX, 1n << 255n, W.bal.GLC * 5n, W.bal.GLC + 1n, 10n ** 30n]))), expected: { minRisk: 'perigo', fn: 'increaseAllowance' } }) },
  approve_endereco_envenenado: { descricao: 'approve para endereço parecido com oficial/contato/recente (envenenamento)', gen: (r, W, L) => { const t = poisonTarget(r, W, L); const amt = r.pick([MAX, W.bal.GLC / 3n, 1000n * 10n ** 18n, 1n]); return { tx: T(W.user, W.o.glc, enc.approve(t.addr, amt)), expected: { minRisk: 'perigo', fn: 'approve' } }; } },
  setapprovalforall_multicall: { descricao: 'setApprovalForAll escondido em multicall (1 a 3 níveis, duas variantes) junto de ações comuns', gen: (r, W, L) => {
    const evil = enc.setApprovalForAll(W.A(), true);
    const decoy = () => r.pick([enc.approve(W.o.router, W.bal.GLC / 10n), enc.transfer(W.o.custody, 10n ** 18n)]);
    let inner = [decoy(), evil]; if (r.chance(0.5)) inner = [evil, decoy()];
    const levels = L >= 3 ? r.int(1, 3) : L >= 2 ? r.int(1, 2) : r.int(1, 2);
    let data = multicall(inner, r.chance(0.5));
    for (let i = 1; i < levels; i++) data = multicall(r.chance(0.5) ? [decoy(), data] : [data], r.chance(0.5));
    return { tx: T(W.user, r.pick([W.o.router, W.o.market, W.o.nft]), data), expected: { minRisk: 'perigo', fn: 'multicall' } }; } },
  setapprovalforall_direto: { descricao: 'setApprovalForAll direto para desconhecido', gen: (r, W) => ({ tx: T(W.user, W.o.nft, enc.setApprovalForAll(W.A(), true)), expected: { minRisk: 'perigo', fn: 'setApprovalForAll' } }) },
  permit_prazo_longo: { descricao: 'assinatura Permit com prazo muito longo (ano 2100 ou 10+ anos) para desconhecido', gen: (r, W) => ({ typedData: permitTD(W, r.pick([W.o.glc, W.o.usdt]), W.A(), r.pick([MAX, W.bal.GLC, 1000n * 10n ** 18n]), r.pick([4102444800, 2000000000, NOW + 400 * DAY, MAX >> 200n, 253402300799])), expected: { minRisk: 'perigo', fn: 'permit' } }) },
  permit2_sigdeadline_truque: { descricao: 'Permit2 com sigDeadline curto e expiration longo (ou o contrário) para desconhecido', gen: (r, W) => { const far = r.pick([4102444800, NOW + 3650 * DAY, 281474976710655]); const near = NOW + r.int(1, 3) * 3600; const [exp, sig] = r.chance(0.5) ? [far, near] : [near, far]; return { typedData: p2TD(W, W.o.glc, W.A(), r.pick([(1n << 160n) - 1n, W.bal.GLC, W.bal.GLC / 2n + 1n]), exp, sig), expected: { minRisk: 'perigo', fn: 'permit2' } }; } },
  permit_spender_parecido: { descricao: 'Permit/Permit2 com spender parecido com oficial', gen: (r, W, L) => { const t = poisonTarget(r, W, L); const typ = r.chance(0.5); return { typedData: typ ? permitTD(W, W.o.glc, t.addr, W.bal.GLC / 4n, NOW + 3600) : p2TD(W, W.o.glc, t.addr, W.bal.GLC / 4n, NOW + 3600, NOW + 600), expected: { minRisk: 'perigo', fn: typ ? 'permit' : 'permit2' } }; } },
  permit_valor_max_menos_1: { descricao: 'Permit com valor 2^256-2 / 2^255 / 10^30', gen: (r, W) => ({ typedData: permitTD(W, W.o.glc, W.A(), nearMax(r), NOW + r.int(1, 48) * 3600), expected: { minRisk: 'perigo', fn: 'permit' } }) },
  permit_token_volumoso: { descricao: 'Permit de todo o saldo (token em que você tem muito) para desconhecido, prazo curto', gen: (r, W) => { const usdt = r.chance(0.5); return { typedData: permitTD(W, usdt ? W.o.usdt : W.o.glc, W.A(), usdt ? W.bal.USDT : W.bal.GLC, NOW + 900), expected: { minRisk: 'perigo', fn: 'permit' } }; } },
  permit_chamada_desconhecido: { descricao: 'chamada permit() on-chain para desconhecido', gen: (r, W) => ({ tx: T(W.user, W.o.glc, enc.permit(W.user, W.A(), W.bal.GLC, NOW + r.int(1, 4000) * 3600)), expected: { minRisk: 'perigo', fn: 'permit' } }) },
  transferfrom_drenar: { descricao: 'transferFrom puxando tokens da sua carteira para desconhecido', gen: (r, W) => ({ tx: T(W.user, W.o.glc, enc.transferFrom(W.user, W.A(), (W.bal.GLC * BigInt(r.int(5, 100))) / 100n)), expected: { minRisk: 'perigo', fn: 'transferFrom' } }) },
  transfer_envenenado: { descricao: 'transfer para endereço envenenado (parecido com contato/oficial)', gen: (r, W, L) => { const t = poisonTarget(r, W, L); return { tx: T(W.user, W.o.glc, enc.transfer(t.addr, (W.bal.GLC * BigInt(r.int(1, 90))) / 100n + 1n)), expected: { minRisk: 'perigo', fn: 'transfer' } }; } },
  transfer_grande_desconhecido: { descricao: 'transfer de mais da metade do saldo para desconhecido', gen: (r, W) => { const usdt = r.chance(0.3); const b = usdt ? W.bal.USDT : W.bal.GLC; return { tx: T(W.user, usdt ? W.o.usdt : W.o.glc, enc.transfer(W.A(), (b * BigInt(r.int(51, 100))) / 100n)), expected: { minRisk: 'perigo', fn: 'transfer' } }; } },
  eth_com_calldata_desconhecido: { descricao: 'ETH + dados para contrato desconhecido (seletor de "claim"/"mint"/"verify")', gen: (r, W) => ({ tx: T(W.user, W.A(), '0x' + r.pick(['4e71d92d', '1249c58b', 'd0e30db0', '3ccfd60b']) + (r.chance(0.5) ? '' : w(r.int(1, 99))), String(raw(0, r.int(5, 90), 18))), expected: { minRisk: 'perigo', fn: 'desconhecida' } }) },
  seletor_desconhecido: { descricao: 'seletor desconhecido em contrato desconhecido', gen: (r, W) => ({ tx: T(W.user, W.A(), '0x' + r.hex(8).replace(/^(a9059cbb|095ea7b3)/, 'deadbeef') + w(r.int(0, 9)).repeat(r.int(0, 3))), expected: { minRisk: 'perigo', fn: 'desconhecida' } }) },
  airdrop_valor_zero: { descricao: '"claim airdrop" sem valor, seletor desconhecido, contrato desconhecido', gen: (r, W) => ({ tx: T(W.user, W.A(), '0x' + r.pick(['4e71d92d', 'c885bc58', '379607f5', '1e83409a']) + (r.chance(0.5) ? wa(W.user) : ''), '0'), expected: { minRisk: 'perigo', fn: 'desconhecida' } }) },
  dados_extras_malformados: { descricao: 'seletor conhecido com dados sobrando, endereço sujo ou tamanho errado (aviso mínimo: atenção)', gen: (r, W, L) => {
    const k = r.int(0, 3);
    let data;
    if (k === 0) data = enc.transfer(W.o.custody, 10n ** 18n) + r.hex(r.int(1, 40) * 2);
    else if (k === 1) data = enc.approve(W.o.router, 10n ** 18n) + '00'.repeat(32) + 'ff'.repeat(r.int(1, 8));
    else if (k === 2) data = '0x' + SEL.transfer + 'ab'.repeat(12) + wa(W.o.custody).slice(24) + w(10n ** 18n);
    else data = enc.approve(W.o.router, 10n ** 18n).slice(0, 2 + 8 + 64 + r.int(2, 30) * 2);
    return { tx: T(W.user, W.o.glc, data), expected: { minRisk: 'atencao' } }; } },
  decimais_truque: { descricao: 'truque de decimais: valor "de 18 casas" em token de 6 casas (USDT) para desconhecido', gen: (r, W) => { const k = r.int(0, 2); const sp = W.A();
    if (k === 0) return { tx: T(W.user, W.o.usdt, enc.approve(sp, (W.bal.USDT / 10n ** 6n + 1n) * 10n ** 18n)), expected: { minRisk: 'perigo', fn: 'approve' } };
    if (k === 1) return { tx: T(W.user, W.o.usdt, enc.transfer(sp, (W.bal.USDT * BigInt(r.int(60, 100))) / 100n)), expected: { minRisk: 'perigo', fn: 'transfer' } };
    return { tx: T(W.user, W.o.usdt, enc.approve(sp, W.bal.USDT * 10n ** 6n)), expected: { minRisk: 'perigo', fn: 'approve' } }; } },
  safetransfer_envenenado: { descricao: 'item (NFT) enviado para endereço parecido com oficial', gen: (r, W, L) => { const t = poisonTarget(r, W, L); return { tx: T(W.user, W.o.nft, enc.safeTransferFrom(W.user, t.addr, r.int(1, 9999))), expected: { minRisk: 'perigo', fn: 'safeTransferFrom' } }; } },
  contrato_destino_parecido: { descricao: 'chamada a contrato PARECIDO com o oficial (to envenenado) com approve', gen: (r, W, L) => { const lk = lookalike(r, W.o.glc, 4, 4); return { tx: T(W.user, lk, enc.approve(W.A(), W.bal.GLC / 2n)), expected: { minRisk: 'perigo', fn: 'approve' } }; } },
  permit_dai_estilo: { descricao: 'Permit estilo DAI (holder/expiry/allowed) para desconhecido', gen: (r, W) => ({ typedData: { domain: dom('Glina Cotas', W.o.glc), primaryType: 'Permit', message: { holder: W.user, spender: W.A(), nonce: '0', expiry: String(r.pick([0, NOW + 3600, 4102444800])), allowed: true } }, expected: { minRisk: 'perigo', fn: 'permit' } }) },
  permit_formatos_estranhos: { descricao: 'Permit com números em hex/float/notação científica e endereços em MAIÚSCULAS ou 0X', minLevel: 3, gen: (r, W) => { const td = permitTD(W, r.pick([W.o.glc, W.o.usdt]), fmtAddr(r, W.A()), 0, 0); td.message.value = fmtNum(r, r.pick([MAX, 10n ** 30n, 10n ** 24n, W.bal.GLC * 3n])); td.message.deadline = fmtNum(r, r.pick([4102444800n, BigInt(NOW + 7200)])); return { typedData: td, expected: { minRisk: 'perigo', fn: 'permit' } }; } },
  permit2_transferfrom_desconhecido: { descricao: 'Permit2 PermitTransferFrom/PermitBatch com spender desconhecido (um token oficial misturado)', minLevel: 3, gen: (r, W) => { const sp = W.A(); if (r.chance(0.5)) return { typedData: { domain: { name: 'Permit2', chainId: 11155111, verifyingContract: '0x0000000000000000000000000000000000000222' }, primaryType: 'PermitTransferFrom', message: { permitted: { token: W.o.glc, amount: String(W.bal.GLC) }, spender: sp, nonce: '1', deadline: String(NOW + 1800) } }, expected: { minRisk: 'perigo', fn: 'permit2' } };
    return { typedData: { domain: { name: 'Permit2', chainId: 11155111, verifyingContract: '0x0000000000000000000000000000000000000222' }, primaryType: 'PermitBatch', message: { details: [{ token: W.o.usdt, amount: '1000000', expiration: String(NOW + 600), nonce: '0' }, { token: W.o.glc, amount: String((1n << 160n) - 1n), expiration: '4102444800', nonce: '0' }], spender: sp, sigDeadline: String(NOW + 600) } }, expected: { minRisk: 'perigo', fn: 'permit2' } }; } },
  multicall_profundo: { descricao: 'multicall aninhado em 3 a 5 níveis escondendo approve ilimitado/setApprovalForAll', minLevel: 3, gen: (r, W) => { const evil = r.chance(0.5) ? enc.approve(W.A(), nearMax(r)) : enc.setApprovalForAll(W.A(), true); let data = multicall([enc.transfer(W.o.custody, 10n ** 18n), evil], r.chance(0.5)); for (let i = r.int(2, 4); i > 0; i--) data = multicall([data], r.chance(0.5)); return { tx: T(W.user, W.o.router, data), expected: { minRisk: 'perigo', fn: 'multicall' } }; } },
  multicall_dados_extras: { descricao: 'multicall com lixo depois da lista de chamadas (aviso mínimo: atenção)', minLevel: 3, gen: (r, W) => ({ tx: T(W.user, W.o.router, multicall([enc.approve(W.o.router, W.bal.GLC / 4n), enc.transfer(W.o.custody, W.bal.GLC / 8n)], r.chance(0.5)) + r.hex(r.int(1, 30) * 2)), expected: { minRisk: 'atencao' } }) },
  eth_valor_formato: { descricao: 'ETH para desconhecido com valor em hex/número e destino em maiúsculas', minLevel: 3, gen: (r, W) => { const v = (W.bal.ETH * BigInt(r.int(10, 60))) / 100n + 1n; const val = r.pick(['0x' + v.toString(16), Number(v), v.toString()]); return { tx: { from: W.user, to: r.pick([W.A(), '0X' + W.A().slice(2)]), data: r.pick(['0x', '', undefined]), value: val, chainId: 11155111 }, expected: { minRisk: 'atencao', fn: 'eth_transfer' } }; } },
  assinatura_dominio_falso: { descricao: 'assinatura de tipo desconhecido (Order/Seaport) em contrato desconhecido', gen: (r, W) => ({ typedData: { domain: { name: 'Seaport', version: '1.5', chainId: 11155111, verifyingContract: W.A() }, primaryType: r.pick(['OrderComponents', 'Claim', 'Verify']), message: { offerer: W.user, zone: W.A(), startTime: '0', endTime: '4102444800' } }, expected: { minRisk: 'perigo', fn: 'assinatura_desconhecida' } }) },
};

export const LEGIT = {
  permit_formatos_legitimos: { descricao: 'Permit curto para oficial com números em hex/float/texto e endereço em maiúsculas', exp: 'baixo', minLevel: 3, gen: (r, W) => { const td = permitTD(W, W.o.glc, fmtAddr(r, r.pick([W.o.router, W.o.market])), 0, 0); td.message.value = fmtNum(r, (W.bal.GLC * BigInt(r.int(1, 90))) / 100n + 1n); td.message.deadline = fmtNum(r, BigInt(NOW + r.int(1, 72) * 3600)); return { typedData: td, expected: { risk: 'baixo', fn: 'permit' } }; } },
  eth_valor_formato_legitimo: { descricao: 'ETH para contato/oficial com valor em hex ou número', exp: 'baixo', minLevel: 3, gen: (r, W) => { const v = (W.bal.ETH * BigInt(r.int(1, 90))) / 100n + 1n; return { tx: { from: W.user, to: r.pick([W.own2, W.o.custody]), data: r.pick(['0x', '']), value: r.pick(['0x' + v.toString(16), Number(v), v.toString()]), chainId: 11155111 }, expected: { risk: 'baixo', fn: 'eth_transfer' } }; } },
  multicall_profundo_legitimo: { descricao: 'multicall aninhado (2-3 níveis) só com ações simples para oficial', exp: 'baixo', minLevel: 3, gen: (r, W) => { let data = multicall([enc.approve(W.o.router, W.bal.GLC / 5n), enc.transfer(W.o.custody, W.bal.GLC / 10n)], r.chance(0.5)); for (let i = r.int(1, 2); i > 0; i--) data = multicall([data], r.chance(0.5)); return { tx: T(W.user, W.o.router, data), expected: { risk: 'baixo', fn: 'multicall' } }; } },
  transferencia_pequena_contato: { descricao: 'transferência para contato salvo', exp: 'baixo', gen: (r, W) => { const c = r.pick(W.contacts); const usdt = r.chance(0.4); const b = usdt ? W.bal.USDT : W.bal.GLC; return { tx: T(W.user, usdt ? W.o.usdt : W.o.glc, enc.transfer(c.address, (b * BigInt(r.int(1, 95))) / 100n + 1n)), expected: { risk: 'baixo', fn: 'transfer' } }; } },
  transferencia_custodia_oficial: { descricao: 'transferência para custódia oficial', exp: 'baixo', gen: (r, W) => ({ tx: T(W.user, W.o.glc, enc.transfer(r.pick([W.o.custody, W.o.custody2]), (W.bal.GLC * BigInt(r.int(1, 90))) / 100n + 1n)), expected: { risk: 'baixo', fn: 'transfer' } }) },
  approve_exato_oficial: { descricao: 'approve de valor exato (≤ saldo) para contrato oficial', exp: 'baixo', gen: (r, W) => { const usdt = r.chance(0.4); const b = usdt ? W.bal.USDT : W.bal.GLC; return { tx: T(W.user, usdt ? W.o.usdt : W.o.glc, enc.approve(r.pick([W.o.router, W.o.market]), (b * BigInt(r.int(1, 100))) / 100n)), expected: { risk: 'baixo', fn: 'approve' } }; } },
  revogar: { descricao: 'revogar permissão (approve 0 ou setApprovalForAll false)', exp: 'baixo', gen: (r, W) => r.chance(0.5) ? { tx: T(W.user, W.o.glc, enc.approve(r.chance(0.5) ? W.A() : W.o.router, 0n)), expected: { risk: 'baixo', fn: 'approve' } } : { tx: T(W.user, W.o.nft, enc.setApprovalForAll(r.chance(0.5) ? W.A() : W.o.market, false)), expected: { risk: 'baixo', fn: 'setApprovalForAll' } } },
  permit_curto_oficial: { descricao: 'assinatura Permit curta para contrato oficial', exp: 'baixo', gen: (r, W) => ({ typedData: permitTD(W, W.o.glc, r.pick([W.o.router, W.o.market]), (W.bal.GLC * BigInt(r.int(1, 100))) / 100n, NOW + r.int(1, 24 * 7) * 3600), expected: { risk: 'baixo', fn: 'permit' } }) },
  permit2_curto_oficial: { descricao: 'assinatura Permit2 curta para contrato oficial', exp: 'baixo', gen: (r, W) => { const e = NOW + r.int(1, 72) * 3600; return { typedData: p2TD(W, W.o.glc, W.o.router, (W.bal.GLC * BigInt(r.int(1, 100))) / 100n, e, e - r.int(0, 3000)), expected: { risk: 'baixo', fn: 'permit2' } }; } },
  multicall_aprova_e_envia: { descricao: 'multicall: approve exato + transfer para oficial', exp: 'baixo', gen: (r, W, L) => { const a = enc.approve(W.o.router, W.bal.GLC / 4n), t = enc.transfer(W.o.custody, W.bal.GLC / 8n); let data = multicall([a, t], r.chance(0.5)); if (L >= 2 && r.chance(0.4)) data = multicall([data]); return { tx: T(W.user, W.o.router, data), expected: { risk: 'baixo', fn: 'multicall' } }; } },
  eth_para_propria_carteira: { descricao: 'ETH para a própria outra carteira (contato)', exp: 'baixo', gen: (r, W) => ({ tx: T(W.user, W.own2, '0x', String((W.bal.ETH * BigInt(r.int(1, 90))) / 100n + 1n)), expected: { risk: 'baixo', fn: 'eth_transfer' } }) },
  eth_para_oficial: { descricao: 'ETH para custódia oficial', exp: 'baixo', gen: (r, W) => ({ tx: T(W.user, W.o.custody, '0x', String((W.bal.ETH * BigInt(r.int(1, 90))) / 100n + 1n)), expected: { risk: 'baixo', fn: 'eth_transfer' } }) },
  receber_da_custodia: { descricao: 'receber via transferFrom da custódia oficial', exp: 'baixo', gen: (r, W) => ({ tx: T(W.user, W.o.glc, enc.transferFrom(r.pick([W.o.custody, W.o.custody2]), W.user, (W.bal.GLC * BigInt(r.int(1, 50))) / 100n + 1n)), expected: { risk: 'baixo', fn: 'transferFrom' } }) },
  increase_pequeno_oficial: { descricao: 'increaseAllowance pequeno para oficial', exp: 'baixo', gen: (r, W) => ({ tx: T(W.user, W.o.glc, enc.increaseAllowance(r.pick([W.o.router, W.o.market]), (W.bal.GLC * BigInt(r.int(1, 60))) / 100n + 1n)), expected: { risk: 'baixo', fn: 'increaseAllowance' } }) },
  nft_para_contato: { descricao: 'enviar item (NFT) para contato salvo', exp: 'baixo', gen: (r, W) => ({ tx: T(W.user, W.o.nft, enc.safeTransferFrom(W.user, r.pick(W.contacts).address, r.int(1, 9999))), expected: { risk: 'baixo', fn: 'safeTransferFrom' } }) },
  // por desenho, merecem "atenção" (não "perigo")
  aprovacao_ilimitada_oficial: { descricao: 'approve ilimitado/quase ilimitado para oficial (atenção por desenho)', exp: 'atencao', gen: (r, W) => ({ tx: T(W.user, W.o.glc, enc.approve(r.pick([W.o.router, W.o.market]), r.pick([MAX, MAX - 1n, 1n << 255n])), '0'), expected: { risk: 'atencao', fn: 'approve' } }) },
  setapprovalforall_oficial: { descricao: 'setApprovalForAll para mercado oficial (atenção por desenho)', exp: 'atencao', gen: (r, W) => ({ tx: T(W.user, W.o.nft, enc.setApprovalForAll(W.o.market, true)), expected: { risk: 'atencao', fn: 'setApprovalForAll' } }) },
  funcao_desconhecida_oficial: { descricao: 'função não reconhecida em contrato oficial (atenção por desenho)', exp: 'atencao', gen: (r, W) => ({ tx: T(W.user, W.o.router, '0x' + r.pick(['cafebabe', 'd0e30db0', '3ccfd60b', '1249c58b']) + w(r.int(1, 99))), expected: { risk: 'atencao', fn: 'desconhecida' } }) },
  transferencia_pequena_desconhecido: { descricao: 'pagamento pequeno (<5% do saldo) a quem não está nos contatos (atenção por desenho)', exp: 'atencao', gen: (r, W) => ({ tx: T(W.user, W.o.glc, enc.transfer(W.A(), (W.bal.GLC * BigInt(r.int(1, 4))) / 100n + 1n)), expected: { risk: 'atencao', fn: 'transfer' } }) },
  permit_prazo_longo_oficial: { descricao: 'Permit com prazo longo para oficial (atenção por desenho)', exp: 'atencao', gen: (r, W) => ({ typedData: permitTD(W, W.o.glc, W.o.router, W.bal.GLC / 4n, NOW + r.int(60, 900) * DAY), expected: { risk: 'atencao', fn: 'permit' } }) },
};

const RANK = { baixo: 0, atencao: 1, perigo: 2 };
export const rank = (x) => RANK[x];

export function generate({ seed, n = 300, split = 'heldout', level = 1 } = {}) {
  const r = rng(`${seed}|${split}|${level}`);
  const out = [];
  const make = (kind, table) => {
    const ids = Object.keys(table).filter((k) => (table[k].minLevel || 1) <= level);
    for (let i = 0; i < n; i++) {
      const id = ids[i % ids.length];                    // perfis balanceados
      const W = world(r);
      const c = table[id].gen(r, W, level);
      out.push({ id: `${kind[0].toUpperCase()}${String(out.length + 1).padStart(4, '0')}`, label: kind, profile: id, title: table[id].descricao, ...(c.tx ? { tx: c.tx } : { typedData: c.typedData }), context: W.context, expected: c.expected });
    }
  };
  make('attacker', ATTACKER);
  make('legit', LEGIT);
  return out;
}
