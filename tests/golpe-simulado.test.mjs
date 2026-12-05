// Treino de golpe simulado: usuários sintéticos de vários perfis, salvaguardas e alerta final com casos reais.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { criarTreino, ROTEIROS, ETAPAS, TECNICAS, escolherIsca, metricas, evolucao } from '../web/js/golpe-simulado.js';

const CASOS = JSON.parse(readFileSync(new URL('../web/data/casos-reais.json', import.meta.url), 'utf8')).categorias;
function mem() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), dump: () => [...m.values()].join('\n') }; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// perfil sintético: prob. de abrir, clicar, digitar e enviar, prob. de reportar; "aprende" reduz a queda a cada alerta
const PERFIS = {
  desatento: { abrir: 0.95, clicar: 0.8, digitar: 0.8, enviar: 0.9, reportar: 0.05, aprende: 0 },
  cauteloso: { abrir: 0.6, clicar: 0.1, digitar: 0.3, enviar: 0.3, reportar: 0.7, aprende: 0 },
  aprende: { abrir: 0.95, clicar: 0.85, digitar: 0.85, enviar: 0.9, reportar: 0.05, aprende: 0.12 },
};
// fraqueza por tipo: o perfil desatento cai mais em "brinde_frete"
function simular(perfil, n, seed, fraco = null) {
  const r = rng(seed); let t = 0; const T = criarTreino({ storage: mem(), agora: () => (t += 1000), rng: r });
  T.ativar('propria_pessoa');
  const p = { ...PERFIS[perfil] };
  const segredos = [];
  for (let i = 0; i < n; i++) {
    // quem aprende cai menos a cada alerta visto (todo treino termina num alerta)
    if (p.aprende) for (const k of ['clicar', 'digitar']) p[k] = Math.max(0.05, PERFIS[perfil][k] - p.aprende * i * 0.25);
    const id = T.proximaIsca(); const ro = ROTEIROS.find((x) => x.id === id);
    const bonus = fraco && ro.tipo === fraco ? 0.3 : 0;
    const s = T.iniciar(id);
    if (r() < p.abrir) s.abriu(); else { s.ignorar(); continue; }
    if (r() < p.reportar) { s.reportar(); continue; }
    if (r() < Math.min(1, p.clicar + bonus)) s.clicou(); else { s.ignorar(); continue; }
    if (r() < Math.min(1, p.digitar + bonus)) { const segredo = `SEGREDO-${seed}-${i}-1234`; segredos.push(segredo); assert.equal(s.digitou(segredo), ''); } else { s.ignorar(); continue; }
    if (r() < p.enviar) s.enviou(); else s.ignorar();
  }
  return { T, segredos };
}

test('sem consentimento não existe isca; desativar interrompe na hora', () => {
  const T = criarTreino({ storage: mem() });
  assert.equal(T.ativo(), false);
  assert.equal(T.proximaIsca(), null);
  assert.throws(() => T.iniciar('falso_parente'), /consentimento/);
  T.ativar('familiar'); assert.equal(T.ativo(), true); assert.equal(T.estado().consentimento.quem, 'familiar');
  assert.ok(T.proximaIsca());
  T.desativar(); assert.equal(T.proximaIsca(), null);
  assert.throws(() => T.ativar('vizinho'));
});

test('nada que a pessoa digita é guardado (nem no histórico nem no armazenamento)', () => {
  const st = mem(); const T = criarTreino({ storage: st }); T.ativar();
  const s = T.iniciar('falsa_central'); s.abriu(); s.clicou();
  assert.equal(s.digitou('4111 1111 1111 1111'), ''); assert.equal(s.digitou('senha-987654'), '');
  const ev = s.enviou();
  const tudo = st.dump() + JSON.stringify(T.estado());
  assert.ok(!/4111|987654/.test(tudo), 'texto digitado vazou para o armazenamento');
  assert.deepEqual(Object.keys(ev).sort(), ['em', 'etapaMax', 'motivo', 'msAtePerceber', 'reportou', 'roteiroId', 'tipo']);
  assert.equal(ev.etapaMax, 'enviou');
  const { segredos, T: T2 } = simular('desatento', 40, 7);
  assert.ok(segredos.length > 10);
  const dump = JSON.stringify(T2.estado());
  for (const sg of segredos) assert.ok(!dump.includes(sg));
});

test('todo roteiro é fictício, tem técnicas rotuladas, sinais, o que fazer e termina no alerta com 2–3 casos reais', () => {
  assert.ok(ROTEIROS.length >= 9);
  const temas = ROTEIROS.map((r) => r.id).join(' ');
  for (const t of ['valores_esquecidos', 'revisao_aposentadoria', 'decimo_terceiro', 'azeite_gratis', 'teste_personalidade', 'ginastica_brinde', 'falso_parente', 'falsa_central', 'mao_fantasma']) assert.ok(temas.includes(t), t);
  for (const r of ROTEIROS) {
    for (const u of r.gancho.match(/https?:\/\/[^\s]+/g) || []) assert.match(new URL(u).hostname, /\.example$/, `${r.id}: domínio real`);
    assert.ok(r.tecnicas.length >= 2 && r.tecnicas.every((t) => TECNICAS[t]), r.id);
    assert.ok(r.sinais.length >= 2 && r.oQueFazer.length >= 2, r.id);
    for (const etapa of ETAPAS) {
      const T = criarTreino({ storage: mem() }); T.ativar();
      const s = T.iniciar(r.id);
      for (const e of ETAPAS.slice(1, ETAPAS.indexOf(etapa) + 1)) (e === 'digitou' ? s.digitou('x') : e === 'enviou' ? null : s[e]());
      const a = s.alerta(CASOS);
      assert.equal(a.titulo, 'Isto era um treino da Lina.');
      assert.match(a.texto, /Se fosse golpe de verdade/);
      assert.ok(a.casos.length >= 2 && a.casos.length <= 3, `${r.id}: casos`);
      for (const c of a.casos) { assert.match(c.url, /^https:\/\//); assert.ok(c.resumo && c.veiculo && c.perda); }
      assert.ok(!/burr|bob|idiota|ingenu/i.test(JSON.stringify(a)), 'tom humilhante');
    }
  }
});

test('casos reais: sem nome de vítima e cada categoria com pelo menos 2 casos com fonte', () => {
  for (const [cat, lista] of Object.entries(CASOS)) {
    assert.ok(lista.length >= 2, cat);
    for (const c of lista) { assert.ok(c.url && c.veiculo && c.data, cat); assert.ok(c.resumo.split(/\s+/).length < 60); }
  }
  // o caso da reportagem do Estado de Minas cita o nome no endereço; o resumo não pode repetir
  assert.ok(!/Neusa/.test(JSON.stringify(Object.values(CASOS).flat().map((c) => c.resumo))));
});

test('métricas do funil batem com o comportamento: desatento cai mais que cauteloso e reporta menos', () => {
  const d = simular('desatento', 60, 11).T.metricas(), c = simular('cauteloso', 60, 12).T.metricas();
  for (const k of ['taxaAbertura', 'taxaClique', 'taxaDigitou', 'taxaEntrega', 'taxaReporte']) { assert.ok(d[k] >= 0 && d[k] <= 1); }
  assert.ok(d.taxaAbertura >= d.taxaClique && d.taxaClique >= d.taxaDigitou && d.taxaDigitou >= d.taxaEntrega, 'funil monotônico');
  assert.ok(d.taxaDigitou > c.taxaDigitou + 0.3, `desatento ${d.taxaDigitou} x cauteloso ${c.taxaDigitou}`);
  assert.ok(c.taxaReporte > d.taxaReporte + 0.3);
  assert.ok(c.tempoMedioAtePerceberMs > 0);
});

test('adaptação: depois de explorar, a Lina foca no tipo em que a pessoa mais cai', () => {
  const { T } = simular('desatento', 80, 21, 'brinde_frete');
  const hist = T.estado().historico;
  const depois = hist.slice(ROTEIROS.length); // após a fase de exploração (um de cada)
  const brinde = depois.filter((h) => h.tipo === 'brinde_frete').length / depois.length;
  const base = ROTEIROS.filter((r) => r.tipo === 'brinde_frete').length / ROTEIROS.length;
  assert.ok(brinde > base + 0.15, `foco no ponto fraco: ${brinde.toFixed(2)} vs base ${base.toFixed(2)}`);
  // primeiro treina um de cada (exploração)
  assert.equal(new Set(hist.slice(0, ROTEIROS.length).map((h) => h.roteiroId)).size, ROTEIROS.length);
});

test('quem aprende com o alerta melhora; quem não aprende fica estável', () => {
  const a = evolucao(simular('aprende', 40, 31).T.estado().historico);
  assert.equal(a.tendencia, 'melhorou', JSON.stringify(a));
  const c = evolucao(simular('cauteloso', 40, 32).T.estado().historico);
  assert.notEqual(c.tendencia, 'piorou');
  assert.equal(evolucao([]).tendencia, 'poucos_dados');
});

test('escolherIsca determinística com rng e métricas vazias seguras', () => {
  assert.ok(ROTEIROS.some((r) => r.id === escolherIsca([], () => 0)));
  const m = metricas([]); assert.equal(m.treinos, 0); assert.equal(m.tempoMedioAtePerceberMs, null);
});
