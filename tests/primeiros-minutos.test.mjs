import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRIMEIROS_MINUTOS, htmlPrimeirosMinutos } from '../web/js/primeiros-minutos.js';
test('primeiros minutos: cobre Pix (contestação/MED), banco, Celular Seguro, INSS, BO e Disque 100, só com endereços oficiais', () => {
  const t = JSON.stringify(PRIMEIROS_MINUTOS);
  for (const k of ['contestação', 'verso do cartão', 'Celular Seguro', '135', 'boletim de ocorrência', 'Disque 100']) assert.ok(t.includes(k), k);
  for (const p of PRIMEIROS_MINUTOS) if (p.url) assert.match(p.url, /^https:\/\/([a-z.]+\.)?gov\.br(\/|$)/);
  assert.match(htmlPrimeirosMinutos(), /<details/);
});
