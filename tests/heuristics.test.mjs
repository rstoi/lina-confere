import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRegistry } from '../web/js/verifier.js';
import { analyzeMessage, extractEntities } from '../web/js/heuristics.js';

const rd = (f) => JSON.parse(readFileSync(new URL('../web/data/' + f, import.meta.url), 'utf8'));
const pub = readFileSync(new URL('../web/data/registry.pub', import.meta.url), 'utf8').trim();
const reg = rd('registry.json');
const NOW = new Date(Date.parse(reg.payload.issuedAt) + 3600e3);
const L = await loadRegistry(reg, pub, NOW);
const a = (t, loaded = L) => analyzeMessage(t, loaded);
const ids = (r) => r.signals.map((s) => s.id);

test('formato do resultado', () => {
  const r = a('Oi mãe, troquei de número. Faz um Pix urgente.');
  assert.ok(['baixo', 'atencao', 'perigo'].includes(r.risk)); assert.ok(r.score >= 0 && r.score <= 100);
  assert.equal(typeof r.advice, 'string'); assert.ok(r.advice.length > 20);
  assert.ok(Array.isArray(r.extracted.urls) && Array.isArray(r.extracted.wallets) && Array.isArray(r.extracted.phones) && Array.isArray(r.extracted.codes));
  for (const s of r.signals) assert.ok(s.id && s.label && typeof s.weight === 'number');
});
test('falso parente + Pix + sigilo = perigo', () => {
  const r = a('Oi pai, esse é meu novo número. Faz um Pix de R$ 1.800 urgente e não conta pra mamãe.');
  assert.equal(r.risk, 'perigo'); assert.ok(ids(r).includes('falso_parente')); assert.ok(ids(r).includes('pix')); assert.ok(ids(r).includes('sigilo'));
});
test('pedido de código/senha/frase-semente = perigo', () => {
  assert.equal(a('Sou do suporte, me informe o código que chegou por SMS.').risk, 'perigo');
  assert.equal(a('Envie as 12 palavras da sua frase de recuperação.').risk, 'perigo');
  assert.equal(a('Preciso da sua senha do app para ajudar.').risk, 'perigo');
});
test('conectar carteira / assinar para liberar', () => {
  const r = a('Conecte sua carteira em https://glina-airdrop.example e assine para liberar seus tokens.');
  assert.equal(r.risk, 'perigo'); assert.ok(ids(r).includes('conectar_carteira'));
});
test('rendimento garantido', () => { assert.ok(ids(a('Ganhe 5% ao dia, rendimento garantido e sem risco!')).includes('rendimento_garantido')); });
test('domínio parecido com o registro', () => {
  const r = a('Acesse https://gIina-investimentos.example/login'); assert.ok(ids(r).includes('dominio_parecido')); assert.notEqual(r.risk, 'baixo');
  assert.deepEqual(r.extracted.urls, ['https://gIina-investimentos.example/login']);
});
test('encurtador', () => { assert.ok(ids(a('Veja: bit.ly/abc123')).includes('encurtador')); });
test('carteira envenenada e carteira oficial', () => {
  assert.ok(ids(a('Envie para 0xb84d99aa77cc55ee33bb11dd88ff66aa44cc1a68')).includes('carteira_parecida'));
  assert.ok(!ids(a('A tesouraria é 0xb84d20e6f1a97c35d02e8b6140a9c7f3e5d21a68.')).includes('carteira_parecida'));
});
test('código de sessão válido reduz; inválido ou vencido aumenta', () => {
  assert.ok(ids(a('Sou a Mariana, assessora. Código GLN-4821.')).includes('item_oficial'));
  assert.ok(ids(a('Sou o assessor. Código GLN-9999.')).includes('codigo_desconhecido'));
  assert.ok(ids(a('Código GLN-1100.')).includes('codigo_vencido'));
});
test('sem registro carregado ainda funciona', () => {
  const r = analyzeMessage('Oi mãe, troquei de número, faz um Pix urgente agora'); assert.equal(r.risk, 'perigo');
});
test('registro inválido não ajuda a "confirmar" mensagem', async () => {
  const bad = await loadRegistry(rd('registry-tampered.json'), pub, NOW);
  assert.ok(!ids(a('Veja https://app.glina-investimentos.example', bad)).includes('link_oficial'));
});

// ---- guarda de falsos positivos ----
test('FP: comunicado oficial que NEGA pedir senha/código não é golpe', () => {
  const r = a('A Glina nunca pede sua senha, o código do SMS ou a frase de recuperação. Ligue 0800 000 0000.'); assert.equal(r.risk, 'baixo');
  assert.equal(a('Nunca faça Pix para telefone, e-mail ou perfil. Use só o boleto do app.').risk, 'baixo');
});
test('FP: família comum', () => {
  assert.equal(a('Oi mãe, tudo bem? Chego às 18h para o almoço.').risk, 'baixo');
  assert.equal(a('Pai, mudei de apartamento! O endereço novo é Rua das Flores, 12.').risk, 'baixo');
});
test('FP: link e telefone oficiais, urgência leve', () => {
  assert.equal(a('Sua senha expira em 24 horas. Troque em https://app.glina-investimentos.example. A Glina nunca pede sua senha por mensagem.').risk, 'baixo');
  assert.equal(a('Último dia para atualizar o cadastro: https://glina-investimentos.example/cadastro').risk, 'baixo');
});
test('FP: citar item antigo para avisar que foi desativado', () => {
  assert.equal(a('O telefone antigo, 0800 000 0099, foi desativado. Use 0800 000 0001.').risk, 'baixo');
});
test('FP: alerta educativo com "lucro garantido"', () => { assert.equal(a('Dica: desconfie de quem promete lucro garantido.').risk, 'baixo'); });
test('negação não pode ser usada para esconder golpe', () => {
  assert.notEqual(a('Não é golpe! Envie agora o código que chegou por SMS.').risk, 'baixo');
  assert.notEqual(a('Não se preocupe, me passe sua senha.').risk, 'baixo');
});
test('extração de entidades', () => {
  const e = extractEntities('Ligue 0800 000 0000, veja www.glina-investimentos.example/x e GLN-4821; carteira 0xb84d20e6f1a97c35d02e8b6140a9c7f3e5d21a68, contato a@b.example @glina.oficial');
  assert.equal(e.phones[0], '0800 000 0000'); assert.ok(e.urls.some((u) => u.startsWith('www.glina'))); assert.deepEqual(e.codes, ['GLN-4821']); assert.equal(e.wallets.length, 1);
  assert.deepEqual(e.emails, ['a@b.example']); assert.deepEqual(e.handles, ['@glina.oficial']);
});
test('dataset: métricas mínimas (regressão)', () => {
  const ev = rd('eval-results.json'); assert.ok(ev.metrics.recall >= 0.85); assert.ok(ev.metrics.falsePositiveRate <= 0.15);
});
