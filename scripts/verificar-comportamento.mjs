// Verificação independente da detecção de comportamento de risco (web/js/comportamento.js), com monitoramento consentido.
// Usa um gerador próprio de usuários (diferente de simularPerfil) e mede:
//  - piora detectada (sensibilidade) e em quantas semanas;
//  - "piorou" falso em quem não mudou;
//  - quem é consistentemente arriscado aparece abaixo da mediana da rede (percentil < 50);
//  - sem consentimento (ou depois de interromper), nada é registrado nem relatado.
// Uso: node scripts/verificar-comportamento.mjs
import { createTracker, montarRelatorio, SEMANA, memoryStorage } from '../web/js/comportamento.js';

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PARES = [['conferiu_antes', 'clicou_sem_conferir'], ['alerta_obedecido', 'alerta_ignorado'], ['treino_bom', 'treino_ruim'], ['pediu_ajuda', 'clicou_sem_conferir']];
// perfis: probabilidade de atitude segura na semana w (0..7) e ações por semana
const PERFIS = {
  estavel_seguro: { p: () => 0.88, n: () => 12 },
  estavel_arriscado: { p: () => 0.35, n: () => 12 },
  queda_brusca: { p: (w) => (w < 4 ? 0.85 : 0.35), n: () => 12, mudaEm: 4, tipo: 'piora' },      // ex.: começou um "romance" online
  queda_gradual: { p: (w) => 0.9 - 0.08 * w, n: () => 12, mudaEm: 3, tipo: 'piora' },
  melhora_com_treino: { p: (w) => (w < 4 ? 0.4 : 0.85), n: () => 12, mudaEm: 4, tipo: 'melhora' },
  pouco_uso: { p: () => 0.6, n: () => 2 },
  ruidoso: { p: () => 0.65, n: (w, r) => 4 + Math.floor(r() * 14) },
};
const inicio = Date.UTC(2026, 9, 5);
function eventos(perfil, seed) {
  const r = rng(seed); const P = PERFIS[perfil]; const ev = [];
  for (let w = 0; w < 8; w++) { const n = P.n(w, r); for (let i = 0; i < n; i++) { const [b, m] = PARES[Math.floor(r() * PARES.length)]; ev.push({ tipo: r() < P.p(w) ? b : m, t: inicio + w * SEMANA + Math.floor(r() * (SEMANA - 1)) }); } }
  return ev.sort((a, b) => a.t - b.t);
}

const N = 300, res = {};
for (const perfil of Object.keys(PERFIS)) {
  const P = PERFIS[perfil]; const r = { usuarios: N, piora: 0, melhora: 0, semanasAteDetectar: [], abaixoDaMediana: 0, poucosDados: 0 };
  for (let k = 0; k < N; k++) {
    const ev = eventos(perfil, 1000 * k + perfil.length);
    let detectou = null;
    for (let w = 3; w <= 8; w++) {
      const rel = montarRelatorio(ev, inicio + w * SEMANA);
      const tipo = rel.tendencia?.tipo ?? rel.tend?.tipo ?? rel.tipo;
      if (tipo === 'piora') r.piora++;
      if (tipo === 'melhora') r.melhora++;
      if (tipo === 'poucos_dados') r.poucosDados++;
      if (P.tipo && detectou == null && w > P.mudaEm && tipo === P.tipo) detectou = w - P.mudaEm;
      if (w === 8 && (rel.percentil ?? rel.voce?.percentil) != null && (rel.percentil ?? rel.voce?.percentil) < 50) r.abaixoDaMediana++;
    }
    if (detectou != null) r.semanasAteDetectar.push(detectou);
  }
  const rel6 = N * 6;
  res[perfil] = {
    relatoriosComPiora: +(r.piora / rel6).toFixed(3), relatoriosComMelhora: +(r.melhora / rel6).toFixed(3), poucosDados: +(r.poucosDados / rel6).toFixed(3),
    detectouMudanca: P.tipo ? +(r.semanasAteDetectar.length / N).toFixed(3) : null,
    semanasAteDetectar: r.semanasAteDetectar.length ? +(r.semanasAteDetectar.reduce((a, b) => a + b, 0) / r.semanasAteDetectar.length).toFixed(2) : null,
    abaixoDaMedianaNoFim: +(r.abaixoDaMediana / N).toFixed(3),
  };
}
console.log(JSON.stringify(res, null, 1));

// Melhoria: dificuldade das iscas. A mesma pessoa (habilidade constante) recebe iscas cada vez mais difíceis, como num
// treino adaptativo. Sem ajuste, isso parece "piora". Medimos o "piorou" falso com e sem a dificuldade registrada.
function iscasMaisDificeis(seed, comDificuldade) {
  const r = rng(seed); const ev = []; const DIF = ['facil', 'facil', 'facil', 'facil', 'media', 'media', 'dificil', 'dificil'];
  const pCair = { facil: 0.1, media: 0.3, dificil: 0.55 };
  for (let w = 0; w < 8; w++) for (let i = 0; i < 12; i++) {
    const d = DIF[w]; const e = { tipo: r() < pCair[d] ? 'treino_ruim' : 'treino_bom', t: inicio + w * SEMANA + Math.floor(r() * (SEMANA - 1)) };
    if (comDificuldade) e.dificuldade = d; ev.push(e);
  }
  return ev.sort((x, y) => x.t - y.t);
}
const dif = {};
for (const com of [false, true]) {
  let piora = 0, tot = 0;
  for (let k = 0; k < N; k++) { const ev = iscasMaisDificeis(7000 + k, com); for (let w = 3; w <= 8; w++) { tot++; if (montarRelatorio(ev, inicio + w * SEMANA).tendencia.tipo === 'piora') piora++; } }
  dif[com ? 'comAjuste' : 'semAjuste'] = +(piora / tot).toFixed(3);
}
console.log(JSON.stringify({ pioraFalsaIscasMaisDificeis: dif }));

// consentimento
let t = inicio; const tr = createTracker({ storage: memoryStorage(), now: () => t });
const semConsent = tr.record('clicou_sem_conferir');
tr.setReports(true); const comConsent = tr.record('clicou_sem_conferir');
tr.setReports(false); tr.setAprendizado(false); const depois = tr.record('clicou_sem_conferir');
t += 2 * SEMANA; const relDepois = tr.maybeReport();
console.log(JSON.stringify({ registraSemConsentimento: semConsent, registraComConsentimento: comConsent, registraDepoisDeInterromper: depois, relatorioDepoisDeInterromper: relDepois }));
