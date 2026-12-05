// Atacantes sintéticos (10 perfis) x usuários sintéticos (5 perfis) contra a versão CORRIGIDA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuzz } from '../fuzz.mjs';

test('corrigido: nenhum perfil de atacante tem sucesso, nada quebra, todos geram alerta e nenhum usuário legítimo é afetado', { timeout: 180000 }, async () => {
  const r = await fuzz('corrigido', 7);
  for (const [id, a] of Object.entries(r.atacantes)) {
    assert.equal(a.sucessos, 0, id + ': ' + a.exemplos.join(' | '));
    assert.equal(a.erros5xx, 0, id + ' gerou erro 5xx');
    assert.ok(a.alertas >= 1, id + ' não gerou alerta');
    assert.deepEqual(a.usuariosAfetados, [], id + ' afetou usuários: ' + a.usuariosAfetados.join('; '));
  }
  for (const [id, u] of Object.entries(r.usuarios)) assert.ok(u.ok, id + ': ' + u.erro);
  assert.equal(r.alertasFalsos, 0, 'uso legítimo gerou alerta: ' + r.alertasFalsosTipos.join(','));
});
