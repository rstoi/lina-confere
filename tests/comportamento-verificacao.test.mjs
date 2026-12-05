// Verificação independente da detecção de comportamento de risco (gerador próprio em scripts/verificar-comportamento.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const out = execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/verificar-comportamento.mjs', import.meta.url))], { encoding: 'utf8' });
const lines = out.trim().split('\n');
const consent = JSON.parse(lines.at(-1)), dif = JSON.parse(lines.at(-2)).pioraFalsaIscasMaisDificeis, r = JSON.parse(lines.slice(0, -2).join('\n'));
test('iscas cada vez mais difíceis não viram "piorou" falso (ajuste por dificuldade): <= 5%', () => { assert.ok(dif.semAjuste > 0.2); assert.ok(dif.comAjuste <= 0.05); });

test('piora brusca detectada em >= 95% dos usuários, em até ~1 semana', () => { assert.ok(r.queda_brusca.detectouMudanca >= 0.95); assert.ok(r.queda_brusca.semanasAteDetectar <= 1.5); });
test('piora gradual detectada em >= 70% dos usuários', () => assert.ok(r.queda_gradual.detectouMudanca >= 0.7));
test('melhora depois de treinos detectada em >= 90%', () => assert.ok(r.melhora_com_treino.detectouMudanca >= 0.9));
test('"piorou" falso em quem não mudou <= 5% dos relatórios', () => { for (const p of ['estavel_seguro', 'estavel_arriscado', 'ruidoso']) assert.ok(r[p].relatoriosComPiora <= 0.05, p); });
test('quem é arriscado o tempo todo aparece abaixo da mediana da rede em >= 95%', () => assert.ok(r.estavel_arriscado.abaixoDaMedianaNoFim >= 0.95));
test('consentimento: nada é registrado antes de aceitar nem depois de interromper', () => {
  assert.equal(consent.registraSemConsentimento, false); assert.equal(consent.registraComConsentimento, true);
  assert.equal(consent.registraDepoisDeInterromper, false); assert.equal(consent.relatorioDepoisDeInterromper, null);
});
