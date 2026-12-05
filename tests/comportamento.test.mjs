// Usuários sintéticos de vários perfis no acompanhamento de comportamento e no relatório "você × coletivo".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTracker, memoryStorage, simularPerfil, montarRelatorio, percentil, COLETIVO_SIMULADO, SEMANA, EVENTOS } from '../web/js/comportamento.js';

const T0 = Date.UTC(2026, 10, 2);
const fim4 = T0 + 4 * SEMANA;

test('cauteloso: índice alto, estável e acima do coletivo', () => {
  const r = montarRelatorio(simularPerfil('cauteloso', { seed: 1 }), fim4);
  assert.ok(r.atual.valor >= 75, String(r.atual.valor));
  assert.equal(r.vsColetivo, 'acima');
  assert.ok(r.percentil >= 60);
  assert.notEqual(r.tendencia.tipo, 'piora');
});

// 200 usuários sintéticos por perfil, 30 ações por semana
const tipos = (perfil) => { const c = { melhora: 0, piora: 0, estavel: 0, poucos_dados: 0 }; for (let s = 1; s <= 200; s++) c[montarRelatorio(simularPerfil(perfil, { seed: s, porSemana: 30 }), fim4).tendencia.tipo]++; return c; };

test('impulsivo que melhora: maioria recebe "melhorou", nunca "piorou"', () => {
  const c = tipos('impulsivo_que_melhora');
  assert.ok(c.melhora >= 130, JSON.stringify(c)); assert.equal(c.piora, 0, JSON.stringify(c));
  const r = [...Array(200).keys()].map((s) => montarRelatorio(simularPerfil('impulsivo_que_melhora', { seed: s + 1, porSemana: 30 }), fim4)).find((x) => x.tendencia.tipo === 'melhora');
  assert.match(r.texto, /MELHOROU/); assert.ok(r.serie[3].valor > r.serie[0].valor);
});

test('quem piora: maioria recebe "piorou" com dica, nunca "melhorou"', () => {
  const c = tipos('que_piora');
  assert.ok(c.piora >= 120, JSON.stringify(c)); assert.equal(c.melhora, 0, JSON.stringify(c));
  const r = [...Array(200).keys()].map((s) => montarRelatorio(simularPerfil('que_piora', { seed: s + 1, porSemana: 30 }), fim4)).find((x) => x.tendencia.tipo === 'piora');
  assert.match(r.texto, /PIOROU/); assert.match(r.texto, /Para melhorar/);
});

test('cauteloso estável: alarme falso de tendência baixo (<= 8%)', () => {
  const c = tipos('cauteloso');
  assert.ok(c.melhora + c.piora <= 16, JSON.stringify(c));
});

test('inativo: poucos dados, sem comparação inventada', () => {
  const r = montarRelatorio(simularPerfil('inativo', { seed: 7 }), fim4);
  assert.equal(r.tendencia.tipo, 'poucos_dados');
  assert.equal(r.percentil, null);
  assert.match(r.texto, /pouca atividade/);
});

test('percentil contra o coletivo simulado é monotônico e limitado', () => {
  assert.equal(COLETIVO_SIMULADO.length, 300);
  let prev = -1;
  for (let v = 0; v <= 100; v += 10) { const p = percentil(v); assert.ok(p >= prev && p >= 0 && p <= 100); prev = p; }
});

test('sem consentimento não registra nada nem gera relatório', () => {
  let t = T0; const tr = createTracker({ now: () => t });
  assert.equal(tr.record('conferiu_antes'), false);
  t += 3 * SEMANA; assert.equal(tr.maybeReport(), null);
  assert.equal(tr.state.eventos.length, 0);
});

test('relatório automático semanal; interromper para tudo; reativar volta', () => {
  let t = T0; const st = memoryStorage(); const tr = createTracker({ storage: st, now: () => t });
  tr.setReports(true);
  for (const e of simularPerfil('impulsivo_que_melhora', { seed: 9, semanas: 2, inicio: T0 })) { t = e.t; tr.record(e.tipo); }
  t = T0 + 2 * SEMANA + 10;
  const r1 = tr.maybeReport(); assert.ok(r1, 'gera relatório quando a semana vence');
  assert.equal(tr.maybeReport(), null, 'não repete no mesmo período');
  // interrompe
  tr.setReports(false);
  const n = tr.state.eventos.length;
  assert.equal(tr.record('clicou_sem_conferir'), false);
  t += 5 * SEMANA; assert.equal(tr.maybeReport(), null, 'nenhum relatório depois de interromper');
  assert.equal(tr.state.eventos.length, n);
  // persistência: um novo tracker no mesmo aparelho continua interrompido
  const tr2 = createTracker({ storage: st, now: () => t });
  assert.equal(tr2.ativo(), false); assert.equal(tr2.maybeReport(), null);
  // reativa: começa período novo, só gera depois de uma semana
  tr2.setReports(true); assert.equal(tr2.maybeReport(), null);
  tr2.record('conferiu_antes'); t += SEMANA + 1; assert.ok(tr2.maybeReport());
});

test('só guarda tipo e hora, nunca conteúdo', () => {
  let t = T0; const st = memoryStorage(); const tr = createTracker({ storage: st, now: () => t });
  tr.setReports(true); tr.record('conferiu_antes'); tr.record('tipo_inventado');
  const raw = st.getItem('lina-comportamento');
  assert.deepEqual(Object.keys(JSON.parse(raw).eventos[0]).sort(), ['t', 'tipo']);
  assert.equal(JSON.parse(raw).eventos.length, 1);
  assert.ok(Object.keys(EVENTOS).length >= 6);
});

test('apagar histórico mantém a escolha de consentimento', () => {
  let t = T0; const tr = createTracker({ now: () => t });
  tr.setReports(true); tr.record('alerta_ignorado'); tr.apagarHistorico();
  assert.equal(tr.state.eventos.length, 0); assert.equal(tr.ativo(), true);
});

// ---------- assistente com ciclo diário (30 dias simulados, relógio injetável) ----------
import { simularAssistido, tendenciaDiaria, DIA } from '../web/js/comportamento.js';
const rodar = (o) => {
  const clock = { t: T0 }; const tr = createTracker({ now: () => clock.t });
  tr.setReports(true); tr.setAprendizado(true);
  simularAssistido(tr, clock, { dias: 30, ...o });
  return { tr, D: tr.state.diario, clock };
};

test('ciclo diário: um registro por dia, com as duas séries e a estratégia usada', () => {
  const { D } = rodar({ seed: 1 });
  assert.equal(D.length, 30);
  for (let i = 1; i < D.length; i++) assert.equal(D[i].dia - D[i - 1].dia, DIA);
  assert.ok(D.every((d) => 'assistente' in d && 'usuario' in d && d.estrategia.foco));
});

test('o assistente aprende o horário e o formato que funcionam para cada pessoa (50 pessoas x 2 modelos)', () => {
  for (const pref of [{ prefFormato: 'audio', prefHorario: 'noite', temaFraco: 'romance' }, { prefFormato: 'exemplo', prefHorario: 'manha', temaFraco: 'banco' }]) {
    let fmt = 0, hor = 0, foco = 0;
    for (let s = 1; s <= 50; s++) {
      const { tr, D } = rodar({ seed: s, ...pref });
      fmt += tr.estrategia().formato === pref.prefFormato; hor += tr.estrategia().horario === pref.prefHorario;
      foco += D.some((d) => d.estrategia.foco === pref.temaFraco && d.dia >= D[0].dia + 10 * DIA);
    }
    assert.ok(hor >= 45, `horário ${hor}/50`); assert.ok(fmt >= 35, `formato ${fmt}/50`); assert.ok(foco >= 40, `foco no golpe fraco ${foco}/50`);
  }
});

test('mudanças de estratégia vêm com explicação em linguagem simples', () => {
  const { D } = rodar({ seed: 2 });
  const m = D.flatMap((d) => d.mudancas);
  assert.ok(m.length >= 3);
  assert.ok(m.some((x) => /funciona melhor para você/.test(x)));
  assert.ok(m.every((x) => typeof x === 'string' && x.length < 140));
});

test('usuário acompanhado melhora; quem passa a se descuidar tem a piora detectada nas duas séries', () => {
  let sobe = 0, falsaPiora = 0, piora = 0, pioraA = 0;
  for (let s = 1; s <= 50; s++) {
    const { D } = rodar({ seed: s });
    sobe += D.at(-1).usuario > D[6].usuario; falsaPiora += tendenciaDiaria(D, 'usuario').tipo === 'piora';
    const r = rodar({ seed: s, pioraApos: 20 });
    piora += tendenciaDiaria(r.D, 'usuario').tipo === 'piora'; pioraA += tendenciaDiaria(r.D, 'assistente').tipo === 'piora';
  }
  assert.ok(sobe >= 38, `índice subiu em ${sobe}/50`);
  assert.ok(falsaPiora <= 4, `falsa piora ${falsaPiora}/50`);
  assert.ok(piora >= 42 && pioraA >= 42, `piora detectada usuário ${piora}/50, assistente ${pioraA}/50`);
});

test('relatório semanal traz usuário × coletivo × assistente', () => {
  const { tr } = rodar({ seed: 4 });
  const r = tr.relatorioAgora();
  assert.ok(r.diario.serie.length >= 20);
  assert.ok(['melhora', 'piora', 'estavel'].includes(r.diario.usuario.tipo));
  assert.ok(['melhora', 'piora', 'estavel'].includes(r.diario.assistente.tipo));
  assert.ok(r.diario.estrategia?.horario);
});

test('pausar o aprendizado diário congela a estratégia; interromper relatórios não para o aprendizado', () => {
  const { tr, clock } = rodar({ seed: 5 });
  tr.setReports(false);
  const n = tr.state.diario.length; clock.t += 3 * DIA;
  assert.equal(tr.cicloDiario().length, 3, 'aprendizado continua sem relatórios');
  assert.equal(tr.maybeReport(), null, 'mas nenhum relatório');
  tr.setAprendizado(false); const est = tr.estrategia(); clock.t += 5 * DIA;
  assert.deepEqual(tr.cicloDiario(), []); assert.deepEqual(tr.estrategia(), est);
  assert.equal(tr.state.diario.length, n + 3);
  assert.equal(tr.record('conferiu_antes'), false, 'com tudo desligado não registra nada');
});

test('eventos do assistente guardam só categorias fechadas', () => {
  const clock = { t: T0 }; const tr = createTracker({ now: () => clock.t }); tr.setAprendizado(true);
  tr.record('treino_bom', { tema: 'romance', formato: 'audio', texto: 'Oi amor, me manda 500' });
  tr.record('lembrete_enviado', { horario: 'madrugada' });
  assert.deepEqual(Object.keys(tr.state.eventos[0]).sort(), ['formato', 't', 'tema', 'tipo']);
  assert.deepEqual(Object.keys(tr.state.eventos[1]).sort(), ['t', 'tipo']);
});
