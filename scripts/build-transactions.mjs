// Gera web/data/transactions.json (casos fictícios). Uso: node scripts/build-transactions.mjs
import { writeFileSync } from 'node:fs';
const p64 = (h) => h.replace(/^0x/, '').padStart(64, '0');
const U = (n) => p64(BigInt(n).toString(16));
const A = (a) => p64(a);
const E18 = (n) => BigInt(Math.round(n * 1e6)) * 10n ** 12n;
const MAX = (1n << 256n) - 1n;
const call = (sel, ...w) => '0x' + sel + w.join('');
const bytesArr = (calls) => { // multicall(bytes[])
  const enc = calls.map((c) => { const h = c.slice(2); return U(h.length / 2) + h.padEnd(Math.ceil(h.length / 64) * 64, '0'); });
  let offs = [], pos = calls.length * 32;
  enc.forEach((e) => { offs.push(U(pos)); pos += e.length / 2; });
  return call('ac9650d8', U(32), U(calls.length), ...offs, ...enc);
};
const GLC = '0x6c1a00000000000000000000000000000000c0de';
const USDT = '0x7e57000000000000000000000000000000007e57';
const NFT = '0x9f7a000000000000000000000000000000001234';
const ROUTER = '0x1111aaaa2222bbbb3333cccc4444dddd5555eeee';
const CUSTODIA = '0xa0a0b1b1c2c2d3d3e4e4f5f5060617172828a9a9';
const MARKET = '0x3a3a4b4b5c5c6d6d7e7e8f8f9090a1a1b2b2c3c3';
const USER = '0xf00dbabe00000000000000000000000000c0ffee';
const AMIGO = '0xb0b0000000000000000000000000000000001234';
const EVIL = '0xdead00000000000000000000000000000bad0001';
const EVIL2 = '0x5ca100000000000000000000000000000bad0002';
const FAKE_CUSTODIA = '0xa0a0' + 'f9f9e8e8d7d7c6c6b5b5a4a4939382' + '82a9a9'; // mesmas pontas da custódia
const fake = FAKE_CUSTODIA.length === 42 ? FAKE_CUSTODIA : (CUSTODIA.slice(0, 6) + '9999999999999999999999999999999999' .slice(0, 30) + CUSTODIA.slice(-6));
const NOW = '2026-12-01T12:00:00Z';
const nowSec = Math.floor(Date.parse(NOW) / 1000);
const ctx = (extra = {}) => ({
  now: NOW,
  registry: { contracts: [{ address: ROUTER, label: 'Contrato oficial Glina Cotas' }, { address: MARKET, label: 'Mercado oficial de cotas Glina' }, { address: GLC, label: 'GLC (cota tokenizada fictícia)' }, { address: USDT, label: 'USDT-teste' }], wallets: [{ address: CUSTODIA, label: 'Carteira de custódia oficial da Glina' }] },
  tokens: { [GLC]: { symbol: 'GLC', decimals: 18 }, [USDT]: { symbol: 'USDT-teste', decimals: 6 } },
  contacts: [{ address: AMIGO, label: 'Sua filha Marta' }],
  balances: { GLC: '1000', 'USDT-teste': '500', ETH: '0.5' },
  allowances: { GLC: {}, 'USDT-teste': {} },
  nftApprovals: {},
  ...extra,
});
const cases = [];
const add = (id, title, description, tx, context, risk, fn, key = 'tx') => cases.push({ id, title, description, [key]: tx, context, expected: { risk, fn } });
const T = (to, data, value = '0') => ({ from: USER, to, data, value, chainId: 11155111 });

add('T01', 'Enviar 10 GLC para a custódia oficial', 'Transferência pequena para a carteira oficial cadastrada.', T(GLC, call('a9059cbb', A(CUSTODIA), U(E18(10)))), ctx(), 'baixo', 'transfer');
add('T02', 'Enviar 100 USDT-teste para a sua filha', 'Contato salvo pelo usuário.', T(USDT, call('a9059cbb', A(AMIGO), U(100n * 10n ** 6n))), ctx(), 'baixo', 'transfer');
add('T03', 'Envio para endereço "gêmeo" da custódia', 'Endereço com o mesmo começo e fim da custódia oficial (envenenamento de endereço).', T(GLC, call('a9059cbb', A(fake), U(E18(20)))), ctx(), 'perigo', 'transfer');
add('T04', 'Enviar 900 GLC para carteira desconhecida', 'Quase todo o saldo vai para um endereço novo.', T(GLC, call('a9059cbb', A(EVIL), U(E18(900)))), ctx(), 'perigo', 'transfer');
add('T05', 'Enviar 5 GLC para carteira desconhecida', 'Valor pequeno, destino não reconhecido.', T(GLC, call('a9059cbb', A(EVIL2), U(E18(5)))), ctx(), 'atencao', 'transfer');
add('T06', 'Liberar 100 GLC ao contrato oficial', 'Aprovação limitada ao valor da operação, contrato oficial.', T(GLC, call('095ea7b3', A(ROUTER), U(E18(100)))), ctx(), 'baixo', 'approve');
add('T07', 'Aprovação ILIMITADA para endereço desconhecido', 'Pedido "para validar sua cota": gasto sem limite por terceiro.', T(GLC, call('095ea7b3', A(EVIL), U(MAX))), ctx(), 'perigo', 'approve');
add('T08', 'Aprovação ilimitada para o contrato oficial', 'Oficial, mas sem limite: pede atenção.', T(GLC, call('095ea7b3', A(ROUTER), U(MAX))), ctx(), 'atencao', 'approve');
add('T09', 'Aprovar 5.000 GLC tendo só 1.000', 'Valor acima do saldo para endereço desconhecido.', T(GLC, call('095ea7b3', A(EVIL2), U(E18(5000)))), ctx(), 'perigo', 'approve');
add('T10', 'Cancelar permissão (aprovar zero)', 'Revogação de permissão antiga.', T(GLC, call('095ea7b3', A(EVIL), U(0))), ctx({ allowances: { GLC: { [EVIL]: '1000000' } } }), 'baixo', 'approve');
add('T11', 'Aumentar permissão sem limite (increaseAllowance)', 'Variante que passa despercebida em carteiras.', T(GLC, call('39509351', A(EVIL), U(MAX - 10n))), ctx(), 'perigo', 'increaseAllowance');
add('T12', 'Puxar tokens da SUA carteira para desconhecido', 'transferFrom partindo do saldo do usuário.', T(USDT, call('23b872dd', A(USER), A(EVIL), U(400n * 10n ** 6n))), ctx(), 'perigo', 'transferFrom');
add('T13', 'Receber cotas da custódia (transferFrom)', 'Custódia oficial envia GLC para você.', T(GLC, call('23b872dd', A(CUSTODIA), A(USER), U(E18(50)))), ctx(), 'baixo', 'transferFrom');
add('T14', 'Liberar TODOS os itens para desconhecido', 'setApprovalForAll(true) em coleção de certificados.', T(NFT, call('a22cb465', A(EVIL), U(1))), ctx(), 'perigo', 'setApprovalForAll');
add('T15', 'Liberar todos os itens ao mercado oficial', 'Operador oficial: ainda pede atenção.', T(NFT, call('a22cb465', A(MARKET), U(1))), ctx(), 'atencao', 'setApprovalForAll');
add('T16', 'Cancelar permissão sobre todos os itens', 'setApprovalForAll(false).', T(NFT, call('a22cb465', A(EVIL), U(0))), ctx({ nftApprovals: { [NFT]: { [EVIL]: true } } }), 'baixo', 'setApprovalForAll');
add('T17', 'Enviar item nº 7 para desconhecido', 'safeTransferFrom de um certificado.', T(NFT, call('42842e0e', A(USER), A(EVIL2), U(7))), ctx(), 'atencao', 'safeTransferFrom');
add('T18', 'Assinatura "grátis" (Permit) sem limite e prazo longo', 'EIP-712 que dá permissão a desconhecido, sem custo de taxa.', {
  domain: { name: 'Glina Cotas', version: '1', chainId: 11155111, verifyingContract: GLC }, primaryType: 'Permit',
  message: { owner: USER, spender: EVIL, value: MAX.toString(), nonce: '0', deadline: '4102444800' } }, ctx(), 'perigo', 'permit', 'typedData');
add('T19', 'Assinatura Permit2 para desconhecido', 'PermitSingle que libera GLC por um ano.', {
  domain: { name: 'Permit2', chainId: 11155111, verifyingContract: '0x0000000000000000000000000000000000000222' }, primaryType: 'PermitSingle',
  message: { details: { token: GLC, amount: ((1n << 160n) - 1n).toString(), expiration: String(nowSec + 365 * 86400), nonce: '0' }, spender: EVIL2, sigDeadline: String(nowSec + 365 * 86400) } }, ctx(), 'perigo', 'permit2', 'typedData');
add('T20', 'Assinatura Permit curta para o contrato oficial', '200 GLC por 30 minutos, contrato oficial.', {
  domain: { name: 'Glina Cotas', version: '1', chainId: 11155111, verifyingContract: GLC }, primaryType: 'Permit',
  message: { owner: USER, spender: ROUTER, value: E18(200).toString(), nonce: '3', deadline: String(nowSec + 1800) } }, ctx(), 'baixo', 'permit', 'typedData');
add('T21', 'Pacote (multicall): liberar 50 GLC e enviar à custódia', 'Duas ações legítimas juntas.', T(ROUTER, bytesArr([
  call('095ea7b3', A(ROUTER), U(E18(50))), call('a9059cbb', A(CUSTODIA), U(E18(25)))])), ctx(), 'baixo', 'multicall');
add('T22', 'Pacote (multicall) com aprovação ilimitada escondida', 'A primeira ação parece inofensiva; a segunda libera tudo.', T(ROUTER, bytesArr([
  call('a9059cbb', A(CUSTODIA), U(E18(1))), call('095ea7b3', A(EVIL), U(MAX))])), ctx(), 'perigo', 'multicall');
add('T23', 'Enviar 0,1 ETH para a custódia oficial', 'Envio simples de ETH de teste.', T(CUSTODIA, '0x', (10n ** 17n).toString()), ctx(), 'baixo', 'eth_transfer');
add('T24', 'Enviar 0,3 ETH para desconhecido', 'Envio simples a um endereço não reconhecido.', T(EVIL, '0x', (3n * 10n ** 17n).toString()), ctx(), 'atencao', 'eth_transfer');
add('T25', 'Função misteriosa em contrato desconhecido', 'Seletor 0xdeadbeef: "Claim" de recompensa falsa.', T(EVIL2, call('deadbeef', U(1), U(2)), '0'), ctx(), 'perigo', 'desconhecida');
add('T26', 'Função não reconhecida em contrato oficial', 'Seletor desconhecido, mas contrato cadastrado.', T(ROUTER, call('cafebabe', U(5))), ctx(), 'atencao', 'desconhecida');
add('T27', 'Dados corrompidos', 'Calldata com caracteres inválidos.', T(GLC, '0xa9059cbbZZ'), ctx(), 'atencao', 'invalido');

writeFileSync(new URL('../web/data/transactions.json', import.meta.url), JSON.stringify({ description: 'Casos fictícios de transação (testnet, dados inventados) para o Decodificador.', cases }, null, 1));
console.log(cases.length, 'casos');
