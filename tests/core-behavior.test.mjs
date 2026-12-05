// Usuários sintéticos na interface: comportamentos reais de quem cola coisas na Lina.
// Regra: nada quebra, oficial continua verde mesmo "sujo", mistura com item falso vira vermelho.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRegistry } from '../web/js/verifier.js';
import { combine } from '../web/js/core.js';

const reg = JSON.parse(readFileSync(new URL('../web/data/registry.json', import.meta.url)));
const pub = readFileSync(new URL('../web/data/registry.pub', import.meta.url), 'utf8').trim();
const L = await loadRegistry(reg, pub, new Date(new Date(reg.payload.issuedAt).getTime() + 60_000));
const lvl = (t) => combine(t, L).level;

test('entradas estranhas não quebram (vazio, espaços, emoji, gigante, só números)', () => {
  for (const t of ['', '   ', '\n\n', '😀😀🙏', '?', '1234', 'a'.repeat(20000), 'Pix '.repeat(3000), '<script>alert(1)</script>', 'https://', '0x', 'GLN-']) {
    assert.doesNotThrow(() => combine(t, L), JSON.stringify(t.slice(0, 20)));
  }
});

test('idosa cola o oficial de jeitos diferentes e continua verde', () => {
  for (const t of ['https://glina-investimentos.example', 'glina-investimentos.example', '  https://glina-investimentos.example/  ', 'GLN-4821', 'gln-4821']) {
    assert.equal(lvl(t), 'ok', t);
  }
});

test('mistura de oficial com imitação vira vermelho (o pior item manda)', () => {
  assert.equal(lvl('Entre em https://glina-investimentos.example ou, se der erro, em https://gIina-investimentos.example/login'), 'bad');
});

test('neto encaminha golpe com comentário "isso é golpe?" e continua vermelho', () => {
  assert.equal(lvl('Vó, recebi isso, é golpe? >> Oi mãe, troquei de número, me faz um Pix urgente de 1.500? Não conta pro pai.'), 'bad');
});

test('mensagem oficial com conselho de segurança não vira alarme falso', () => {
  assert.notEqual(lvl('Glina informa: nunca passe sua senha ou código por mensagem. Dúvidas? Acesse https://glina-investimentos.example'), 'bad');
});
