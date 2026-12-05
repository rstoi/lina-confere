// Testes da Frente A (Mensagens): lotes sintéticos determinísticos + truques de evasão específicos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRegistry } from '../web/js/verifier.js';
import { combine } from '../web/js/core.js';
import { analyzeMessage, extractEntities, normalizeText } from '../web/js/heuristics.js';
import { generate } from '../scripts/synth/msg-gen.mjs';

const rd = (f) => JSON.parse(readFileSync(new URL('../web/data/' + f, import.meta.url), 'utf8'));
const pub = readFileSync(new URL('../web/data/registry.pub', import.meta.url), 'utf8').trim();
const reg = rd('registry.json');
const L = await loadRegistry(reg, pub, new Date(Date.parse(reg.payload.issuedAt) + 3600e3));
const a = (t) => analyzeMessage(t, L);
const ids = (r) => r.signals.map((s) => s.id);
const rate = (msgs) => {
  const g = msgs.filter((m) => m.label === 'golpe'), l = msgs.filter((m) => m.label === 'legitima');
  return { det: g.filter((m) => combine(m.text, L).level === 'bad').length / g.length, fp: l.filter((m) => combine(m.text, L).level === 'bad').length / l.length };
};

test('gerador é determinístico e rotulado, com perfis variados', () => {
  const x = generate({ seed: 7, n: 120, split: 'heldout', pack: 2 }), y = generate({ seed: 7, n: 120, split: 'heldout', pack: 2 });
  assert.deepEqual(x, y);
  assert.equal(x.filter((m) => m.label === 'golpe').length, 60);
  assert.ok(new Set(x.filter((m) => m.label === 'golpe').map((m) => m.profile)).size >= 12);
  assert.ok(new Set(x.filter((m) => m.label === 'legitima').map((m) => m.profile)).size >= 10);
  const t = generate({ seed: 7, n: 120, split: 'train', pack: 2 });
  assert.notDeepEqual(t.map((m) => m.text), x.map((m) => m.text));
});

test('lote reservado (heldout), sementes inéditas: detecção e alarme falso', () => {
  for (const [seed, pack] of [[9101, 1], [9102, 2], [9103, 3]]) {
    const r = rate(generate({ seed, n: 600, split: 'heldout', pack }));
    console.log(`heldout seed ${seed} pacote ${pack}: detecção ${r.det.toFixed(3)} alarme falso ${r.fp.toFixed(3)}`);
    assert.ok(r.det >= 0.78, `detecção ${r.det}`); assert.ok(r.fp <= 0.05, `alarme falso ${r.fp}`);
  }
});

test('lote de treino: detecção alta e alarme falso baixo', () => {
  const r = rate(generate({ seed: 9104, n: 600, split: 'train', pack: 3 }));
  assert.ok(r.det >= 0.85, `detecção ${r.det}`); assert.ok(r.fp <= 0.03, `alarme falso ${r.fp}`);
});

test('evasão: letras invisíveis (zero-width) dentro da palavra', () => {
  const r = a('Faça um p​i‍x de R$ 500 agora e não conta pra ninguém, é urgente');
  assert.ok(ids(r).includes('pix')); assert.ok(ids(r).includes('caracteres_invisiveis')); assert.equal(r.risk, 'perigo');
});
test('evasão: letras cirílicas no lugar de latinas', () => {
  const r = a('Me passe o cоdіgо que chegou por SMS'); // cirílico о, і
  assert.ok(ids(r).includes('pede_credencial')); assert.ok(ids(r).includes('letras_misturadas')); assert.equal(r.risk, 'perigo');
});
test('evasão: "P I X", "p1x", "s3nha", "tax4"', () => {
  assert.ok(ids(a('Oi mãe, troquei de número. Faz um P I X de R$ 900, não conta pro pai')).includes('pix'));
  assert.ok(ids(a('manda um p1x agora')).includes('pix'));
  assert.ok(ids(a('Preciso da sua s3nha do app para ajudar.')).includes('pede_credencial'));
  assert.ok(ids(a('Pague a tax4 de liberação de R$ 390 para receber o saque.')).includes('taxa_liberar'));
});
test('evasão: pontuação e espaço dentro da palavra-chave', () => {
  assert.ok(ids(a('Me informe o c-ó-d-i-g-o do SMS')).includes('pede_credencial'));
  assert.ok(ids(a('digite sua se*nha do cartão')).includes('pede_credencial'));
});
test('evasão: abreviações de chat e letras repetidas', () => {
  const r = a('mãe vc consegue fazer um pixxx urgenteeee? n conta pro pai pq é surpresa');
  assert.ok(ids(r).includes('pix')); assert.ok(ids(r).includes('urgencia')); assert.ok(ids(r).includes('sigilo'));
});
test('evasão: endereço ofuscado (hxxp, [ponto], [.]) é recomposto', () => {
  assert.deepEqual(extractEntities('Entre em hxxps://glina-bonus[.]example/login agora').urls, ['https://glina-bonus.example/login']);
  assert.ok(extractEntities('veja glina-investimentos [ponto] example').urls.includes('glina-investimentos.example'));
  assert.equal(combine('Acesse hxxps://glina-investimentos[.]example.acesso-seguro[.]example e confirme seus dados', L).level, 'bad');
});
test('evasão: domínio com letra de outro alfabeto imitando o oficial', () => {
  assert.equal(combine('Acesse https://glіna-investimentos.example/login', L).level, 'bad'); // і cirílico
});
test('evasão: mensagem picada em linhas e pedido no fim de texto longo', () => {
  assert.equal(combine('Oi mãe\ntroquei de número\nme faz um Pix\nurgente de R$ 1.200', L).level, 'bad');
  const longo = 'Espero que esteja bem, faz tempo que não nos falamos. O dia foi corrido por aqui. Vi que vai chover no fim de semana. Sou o novo assessor da Glina, retorno garantido de 3% ao mês sem risco. Faça um Pix de R$ 800 hoje para entrar.';
  assert.equal(combine(longo, L).level, 'bad');
});
test('evasão em inglês e ligação sem link', () => {
  assert.notEqual(a('Your card was cloned. Send your password and the verification code now.').risk, 'baixo');
  assert.notEqual(a('Sou da central de segurança do banco, seu cartão foi clonado. Vou te ligar agora, não conte a ninguém.').risk, 'baixo');
});
test('brecha fechada: "sem pressa nenhuma, transfira" não vira negação', () => {
  assert.ok(ids(a('Sem pressa nenhuma, transfira R$ 250 hoje para garantir o lance.')).includes('pix'));
});

test('anti-FP: legítimos que mencionam golpe, Pix, senha e urgência', () => {
  for (const t of [
    'Cuidado com o golpe do falso parente: se alguém disser "troquei de número" e pedir dinheiro, ligue para o número antigo.',
    'Dica de segurança: nunca passe sua senha ou código por mensagem. Desconfie de Pix urgente.',
    'Aviso: o banco nunca liga pedindo senha, token ou transferência para conta segura.',
    'Lembrete: sua consulta é hoje às 15h. Chegue 15 min antes.',
    'Aqui é o Paulo (ASS-0522), seu assessor. Confirme o código GLN-7305 no app. Vou informar o código no começo da ligação.',
    'Preciso do comprovante do Pix do cliente até as 16h, é urgente para fechar o mês.',
    'Nova central de atendimento Glina: 0800 000 0001. O telefone antigo 0800 000 0099 foi desativado e não deve mais ser usado.',
  ]) assert.notEqual(combine(t, L).level, 'bad', t);
});
test('normalização não altera texto comum e mantém marcas', () => {
  assert.equal(normalizeText('Oi, tudo bem?').flags.disfarce, false);
  assert.equal(normalizeText('Investimentos Glina em 2026, 3 vezes ao ano, GLN-4821').flags.disfarce, false);
});
