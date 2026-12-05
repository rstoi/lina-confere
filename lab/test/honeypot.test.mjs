// Honeypot: atacantes x usuários legítimos sintéticos (só 127.0.0.1). Métricas em docs/SATURACAO.md (seção Honeypot).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measure } from '../honeypot-rounds.mjs';

test('honeypot (nível máximo, lote reservado): captura alta, zero alarme falso, zero vazamento, canário pega reuso de outro IP', { timeout: 180000 }, async () => {
  const m = await measure({ seed: 901, split: 'heldout', reps: 2, pack: 2 });
  assert.equal(m.alarmeFalso, 0, 'usuário legítimo caiu em isca: ' + m.sessoes.filter((s) => s.tipo === 'usuario' && s.capturado).map((s) => s.perfil).join(','));
  assert.equal(m.vazamentos, 0, 'isca devolveu dado real');
  assert.equal(m.caminhoReal, 0, 'isca devolveu sessão real');
  assert.ok(m.deteccao >= 0.85, 'captura baixa: ' + m.deteccao);
  assert.equal(m.reusoCanario, 1, 'reuso de credencial-canário não detectado');
  assert.equal(m.atribuicao, 1, 'evento sem IP/família certos');
});
