import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRegistry, verifyItem, verifyNoticeSignature, sha256HexSync } from '../web/js/verifier.js';
import { sha256Hex } from '../web/js/ed25519.js';

const rd = (f) => JSON.parse(readFileSync(new URL('../web/data/' + f, import.meta.url), 'utf8'));
const pub = readFileSync(new URL('../web/data/registry.pub', import.meta.url), 'utf8').trim();
const day = 86400000;
const reg = rd('registry.json');
const NOW = new Date(Date.parse(reg.payload.issuedAt) + 3600e3);
const L = await loadRegistry(reg, pub, NOW);
const v = (x, now = NOW) => verifyItem(x, L, now);

test('registro válido carrega', () => { assert.equal(L.ok, true); assert.equal(L.status, 'valido'); });
test('assinatura adulterada -> assinatura_invalida e tudo nao_confirmavel', async () => {
  const t = await loadRegistry(rd('registry-tampered.json'), pub, NOW);
  assert.equal(t.ok, false); assert.equal(t.status, 'assinatura_invalida');
  assert.equal(verifyItem('glina-investimentos.example', t, NOW).verdict, 'nao_confirmavel');
  assert.equal(verifyItem('0xb84d20e6f1a97c35d02e8b6140a9c7f3e5d21a68', t, NOW).verdict, 'nao_confirmavel');
});
test('chave pública errada -> assinatura_invalida', async () => {
  const bad = await loadRegistry(reg, '00'.repeat(32), NOW); assert.equal(bad.status, 'assinatura_invalida');
});
test('registro vencido -> nao_confirmavel', async () => {
  const e = await loadRegistry(rd('registry-expired.json'), pub, NOW);
  assert.equal(e.status, 'vencido'); assert.equal(e.ok, false);
  assert.equal(verifyItem('glina-investimentos.example', e, NOW).verdict, 'nao_confirmavel');
});
test('cache: registro válido não é confiável depois do validUntil', () => {
  const late = new Date(Date.parse(reg.payload.validUntil) + day);
  assert.equal(verifyItem('glina-investimentos.example', L, late).verdict, 'nao_confirmavel');
});
test('formato inválido', async () => { assert.equal((await loadRegistry({ foo: 1 }, pub, NOW)).status, 'formato_invalido'); });

test('site oficial, com scheme/www/caminho', () => {
  for (const u of ['glina-investimentos.example', 'https://www.glina-investimentos.example/login?x=1', 'HTTPS://GLINA-INVESTIMENTOS.EXAMPLE:443/', 'app.glina-investimentos.example', 'https://suporte.glina-investimentos.example/ajuda'])
    assert.equal(v(u).verdict, 'oficial', u);
});
test('domínios parecidos (homóglifo, rn/m, 0/o, hífen, subdomínio)', () => {
  for (const u of ['gIina-investimentos.example', 'glina-lnvestimentos.example', 'glina-investirnentos.example', 'g1ina-investimentos.example', 'glina--investimentos.example', 'glinainvestimentos.example', 'glina-investimentos.example.golpe.example', 'https://glina-investimentos.example@evil.example/x', 'xn--glna-investimentos-ndb.example', 'glina-investimentos.example-seguro.example', 'glina-seguranca.example']) {
    const r = v(u); assert.equal(r.verdict, 'nao_reconhecido', u); assert.ok(r.lookalikeOf, 'lookalikeOf ' + u);
  }
});
test('homóglifo cirílico (а) e punycode correspondente', () => {
  const r = v('https://glinа-investimentos.example'); assert.ok(r.lookalikeOf);
  assert.equal(r.verdict, 'nao_reconhecido');
});
test('domínio antigo -> revogado', () => { assert.equal(v('https://glina-invest.example/login').verdict, 'revogado'); });
test('encurtador não é oficial', () => { const r = v('bit.ly/abc123'); assert.equal(r.verdict, 'nao_reconhecido'); assert.ok(r.shortener); });
test('site qualquer não relacionado: nao_reconhecido sem lookalike (não acusa)', () => {
  const r = v('https://www.exemplo-padaria.example/cardapio'); assert.equal(r.verdict, 'nao_reconhecido'); assert.equal(r.lookalikeOf, undefined);
});

test('telefones', () => {
  assert.equal(v('0800 000 0000').verdict, 'oficial'); assert.equal(v('(0800) 000-0000').verdict, 'oficial'); assert.equal(v('+55 0800.000.0000'.replace('+55 ', '')).verdict, 'oficial');
  assert.equal(v('0800 000 0099').verdict, 'revogado'); assert.equal(v('(11) 4002-8922').verdict, 'nao_reconhecido');
});
test('e-mails', () => {
  assert.equal(v('atendimento@glina-investimentos.example').verdict, 'oficial');
  assert.equal(v('Atendimento@Glina-Investimentos.Example').verdict, 'oficial');
  assert.ok(v('atendimento@gIina-investimentos.example').lookalikeOf);
  const o = v('qualquer@glina-investimentos.example'); assert.equal(o.verdict, 'nao_reconhecido');
});
test('perfis @', () => {
  assert.equal(v('@glina.oficial').verdict, 'oficial'); assert.ok(v('@glina.oficiaI').lookalikeOf); assert.ok(v('@glina.suporte').lookalikeOf);
  assert.equal(v('@glina_oficial_').verdict, 'revogado'); assert.equal(v('@padaria.do.ze').verdict, 'nao_reconhecido');
});
test('assessores', () => { assert.equal(v('ASS-0417').verdict, 'oficial'); assert.equal(v('ass 0099').verdict, 'revogado'); assert.equal(v('ASS-5555').verdict, 'nao_reconhecido'); });

test('carteiras oficiais (insensível a maiúsculas/checksum)', () => {
  assert.equal(v('0x7f3a9c21d4b8e605a1f2c93b47d0e8a65b12c4f9').verdict, 'oficial');
  assert.equal(v('0x7F3A9C21D4B8E605A1F2C93B47D0E8A65B12C4F9').verdict, 'oficial');
  assert.equal(v('0xb84d20e6f1a97c35d02e8b6140a9c7f3e5d21a68').matched.role, 'treasury');
});
test('envenenamento de endereço: mesmo começo e fim', () => {
  const r = v('0xb84d99aa77cc55ee33bb11dd88ff66aa44cc1a68');
  assert.equal(r.verdict, 'nao_reconhecido'); assert.equal(r.lookalikeOf, '0xb84d20e6f1a97c35d02e8b6140a9c7f3e5d21a68');
  assert.match(r.explanation, /começo e o fim/);
});
test('carteira revogada, desconhecida e incompleta', () => {
  assert.equal(v('0x1e6a4c9b30d7f852a4e1c0b96d3f7285ab04e7d1').verdict, 'revogado');
  assert.equal(v('0x9d2f4a6b8c0e1f3a5b7c9d0e2f4a6b8c0e1f3a5b').verdict, 'nao_reconhecido');
  assert.equal(v('0x7f3a…c4f9').verdict, 'nao_reconhecido');
});

test('código de sessão: válido, formatos, inexistente, vencido', () => {
  for (const c of ['GLN-4821', 'gln 4821', 'GLN4821']) assert.equal(v(c).verdict, 'oficial', c);
  assert.equal(v('GLN-9999').verdict, 'nao_reconhecido');
  const old = v('GLN-1100'); assert.equal(old.verdict, 'revogado'); assert.equal(old.expired, true);
});
test('código de sessão expira com o tempo (registro ainda válido)', () => {
  const later = new Date(NOW.getTime() + 70 * day);
  const r = v('GLN-4821', later); assert.equal(r.verdict, 'revogado'); assert.equal(r.expired, true);
  assert.equal(v('glina-investimentos.example', later).verdict, 'oficial');
});

test('comunicados: código, texto exato, texto alterado, assinatura individual', async () => {
  const notices = rd('notices.json').notices;
  const n = notices[0];
  assert.equal(v(n.id).verdict, 'oficial');
  assert.equal(v('COM-2026-999').verdict, 'nao_nao'.replace('nao_nao', 'nao_reconhecido'));
  assert.equal(v(n.text).verdict, 'oficial'); assert.equal(v('  ' + n.text.replace(/ /g, '  ') + '\n').verdict, 'oficial');
  assert.equal(v(n.text.replace('nenhum', 'algum')).verdict, 'nao_reconhecido');
  for (const x of notices) assert.equal(await verifyNoticeSignature(x, pub), true);
  assert.equal(await verifyNoticeSignature({ ...n, text: n.text + '!' }, pub), false);
});
test('sha256 síncrono confere com WebCrypto', async () => {
  for (const s of ['', 'abc', 'Glina çãõ', 'x'.repeat(200)]) assert.equal(sha256HexSync(s), await sha256Hex(s));
});
test('entrada vazia ou lixo não quebra', () => {
  for (const x of ['', '   ', null, undefined, 'oi', '???']) { const r = v(x); assert.equal(r.verdict, 'nao_reconhecido'); }
});
