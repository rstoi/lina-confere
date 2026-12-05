// Acompanhamento de comportamento de risco e relatório semanal "você × coletivo".
// Lógica pura (roda no navegador e no Node). Regras de privacidade:
// - só começa com consentimento explícito (consent.reports === true);
// - guarda só o TIPO do evento e a data, nunca o texto da mensagem, link ou número;
// - tudo fica no aparelho (storage = localStorage no navegador);
// - interromper para o acompanhamento E os relatórios; dá para reativar e para apagar o histórico.
// O "coletivo" desta demonstração é SIMULADO (ver COLETIVO_SIMULADO abaixo). Numa implantação real seriam
// só agregados anônimos publicados pela rede (média e faixas), nunca dados de outra pessoa.

export const SEMANA = 7 * 24 * 3600e3;
export const LIMIAR_TENDENCIA = 5; // pontos de índice para dizer "melhorou" ou "piorou"
export const MIN_EVENTOS = 3; // abaixo disso a semana tem "poucos dados"
export const LIMIAR_DIARIO = 10; // séries diárias têm poucas ações por dia: exige 10 pontos
const KEY = 'lina-comportamento';

// peso de cada tipo de evento: positivo = atitude segura, negativo = atitude de risco
export const EVENTOS = {
  conferiu_antes: { peso: 2, rotulo: 'Conferiu na Lina antes de agir' },
  alerta_obedecido: { peso: 3, rotulo: 'Parou depois de um alerta vermelho' },
  pediu_ajuda: { peso: 2, rotulo: 'Pediu ajuda a alguém de confiança' },
  denunciou: { peso: 1, rotulo: 'Denunciou uma mensagem suspeita' },
  treino_bom: { peso: 2, rotulo: 'Acertou um treino de golpe simulado' },
  alerta_ignorado: { peso: -3, rotulo: 'Seguiu em frente depois de um alerta vermelho' },
  clicou_sem_conferir: { peso: -3, rotulo: 'Clicou ou pagou sem conferir' },
  treino_ruim: { peso: -2, rotulo: 'Caiu num treino de golpe simulado' },
  // eventos do próprio assistente (peso 0: não entram no índice do usuário, só na avaliação do assistente)
  dica_mostrada: { peso: 0, rotulo: 'O assistente mostrou uma dica' },
  lembrete_enviado: { peso: 0, rotulo: 'O assistente mandou um lembrete de treino' },
  lembrete_atendido: { peso: 0, rotulo: 'O usuário abriu o lembrete' },
  treino_sugerido: { peso: 0, rotulo: 'O assistente sugeriu um treino' },
};
// atributos permitidos nos eventos: só categorias fechadas, nunca texto livre
export const TEMAS = ['parente', 'banco', 'investimento', 'link_falso', 'romance'];
export const FORMATOS = ['texto', 'audio', 'exemplo'];
export const HORARIOS = ['manha', 'tarde', 'noite'];
// dificuldade da isca do treino: cair numa isca difícil pesa menos; acertar uma difícil vale mais.
// Sem isso, um treino adaptativo (que escolhe iscas cada vez mais difíceis) faz a pessoa parecer pior sem ter mudado.
export const DIFICULDADES = { facil: { bom: 1, ruim: -3, acertoEsperado: 0.9 }, media: { bom: 2, ruim: -2, acertoEsperado: 0.7 }, dificil: { bom: 3, ruim: -1, acertoEsperado: 0.45 } };
export function pesoEvento(e) {
  const d = DIFICULDADES[e.dificuldade];
  if (d && e.tipo === 'treino_bom') return d.bom;
  if (d && e.tipo === 'treino_ruim') return d.ruim;
  return EVENTOS[e.tipo]?.peso || 0;
}
export const DIA = 24 * 3600e3;
const ROTULO = { parente: 'falso parente', banco: 'falsa central do banco', investimento: 'investimento milagroso', link_falso: 'link falso', romance: 'golpe do romance', texto: 'texto', audio: 'áudio', exemplo: 'exemplo de mensagem real', manha: 'de manhã', tarde: 'à tarde', noite: 'à noite' };
export const rotulo = (x) => ROTULO[x] || x;

// coletivo simulado: índices semanais de 300 pessoas sintéticas com os perfis de usuário da demo
// (cauteloso, médio, distraído, impulsivo). Determinístico, documentado em docs/REDE_LINA.md.
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const PERFIS_COLETIVO = [
  { id: 'cauteloso', fatia: 0.3, media: 85, variacao: 8 },
  { id: 'medio', fatia: 0.35, media: 65, variacao: 10 },
  { id: 'distraido', fatia: 0.2, media: 48, variacao: 10 },
  { id: 'impulsivo', fatia: 0.15, media: 30, variacao: 10 },
];
export const COLETIVO_SIMULADO = (() => {
  const r = mulberry32(2026); const out = [];
  for (const p of PERFIS_COLETIVO) for (let i = 0; i < Math.round(300 * p.fatia); i++) {
    const g = (r() + r() + r() - 1.5) * 2 * p.variacao; // aproximadamente normal
    out.push(Math.max(0, Math.min(100, Math.round(p.media + g))));
  }
  return out.sort((a, b) => a - b);
})();
export const COLETIVO_VARIACAO_SEMANAL = 1; // média do coletivo simulado: +1 ponto por semana (efeito dos treinos)

export function memoryStorage() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; }

function vazio() { return { consent: { reports: null, desde: null, interrompidoEm: null, aprendizado: null }, eventos: [], relatorios: [], ultimoRelatorio: null, estrategia: { foco: 'parente', formato: 'texto', horario: 'manha' }, diario: [], ultimoCiclo: null }; }

export function createTracker({ storage = memoryStorage(), now = () => Date.now(), coletivo = COLETIVO_SIMULADO } = {}) {
  const load = () => { try { return { ...vazio(), ...JSON.parse(storage.getItem(KEY) || 'null') }; } catch { return vazio(); } };
  let s = load();
  const save = () => storage.setItem(KEY, JSON.stringify(s));

  const api = {
    get state() { return s; },
    ativo() { return s.consent.reports === true; },
    aprendendo() { return s.consent.aprendizado === true; },
    acompanhando() { return api.ativo() || api.aprendendo(); },
    estrategia() { return { ...s.estrategia }; },
    // pausar/retomar o aprendizado diário (independente dos relatórios; a proteção da Lina continua sempre)
    setAprendizado(on) { const t = now(); if (on && s.consent.aprendizado !== true) s.ultimoCiclo = Math.floor(t / DIA) * DIA; s.consent = { ...s.consent, aprendizado: !!on }; save(); return s.consent; },
    // consentimento explícito: true = continuar recebendo, false = interromper
    setReports(on) {
      const t = now();
      if (on && s.consent.reports !== true) { s.consent = { reports: true, desde: t, interrompidoEm: null }; s.ultimoRelatorio = t; } // (re)ativar começa um período novo
      else if (!on) s.consent = { ...s.consent, reports: false, interrompidoEm: t };
      save(); return s.consent;
    },
    apagarHistorico() { const c = s.consent; s = vazio(); s.consent = c; if (c.reports) s.ultimoRelatorio = now(); save(); },
    // registra só o tipo e a hora; sem consentimento não guarda nada
    record(tipo, meta = {}, t = now()) {
      if (typeof meta === 'number') { t = meta; meta = {}; }
      if (!api.acompanhando() || !EVENTOS[tipo]) return false;
      const e = { tipo, t };
      if (TEMAS.includes(meta.tema)) e.tema = meta.tema;
      if (FORMATOS.includes(meta.formato)) e.formato = meta.formato;
      if (HORARIOS.includes(meta.horario)) e.horario = meta.horario;
      if (DIFICULDADES[meta.dificuldade]) e.dificuldade = meta.dificuldade;
      s.eventos.push(e); if (s.eventos.length > 2000) s.eventos.splice(0, s.eventos.length - 2000);
      save(); return true;
    },
    indice(de, ate) { return indice(s.eventos.filter((e) => e.t >= de && e.t < ate)); },
    // gera o relatório se o período venceu; chamada ao abrir o app (relatório automático)
    maybeReport() {
      if (!api.ativo()) return null;
      const t = now(); const base = s.ultimoRelatorio ?? s.consent.desde ?? t;
      if (t - base < SEMANA) return null;
      const fim = base + Math.floor((t - base) / SEMANA) * SEMANA;
      const rel = montarRelatorio(s.eventos, fim, coletivo, s.diario);
      s.relatorios.push(rel); s.ultimoRelatorio = fim; save();
      return rel;
    },
    relatorioAgora() { return montarRelatorio(s.eventos, now(), coletivo, s.diario); },
    // ciclo diário: avalia o dia (assistente e usuário) e ajusta a estratégia; roda ao abrir o app se passou um dia
    cicloDiario() {
      if (!api.aprendendo()) return [];
      const hoje = Math.floor(now() / DIA) * DIA; const feitos = [];
      let d = s.ultimoCiclo ?? hoje;
      while (d + DIA <= hoje) {
        // valores do dia = janela móvel de 7 dias terminando nele (um dia só tem poucas ações e seria só ruído)
        const evDia = s.eventos.filter((e) => e.t >= d + DIA - 7 * DIA && e.t < d + DIA);
        const janela = s.eventos.filter((e) => e.t >= d + DIA - 14 * DIA && e.t < d + DIA);
        const { estrategia, mudancas } = adaptar(s.estrategia, janela, s.eventos.filter((e) => e.t < d + DIA));
        const reg = { dia: d, assistente: avaliarAssistente(evDia).valor, usuario: indice(evDia).valor, estrategia: { ...s.estrategia }, mudancas };
        s.diario.push(reg); if (s.diario.length > 400) s.diario.shift();
        s.estrategia = estrategia; d += DIA; feitos.push(reg);
      }
      s.ultimoCiclo = d; save(); return feitos;
    },
  };
  return api;
}

export function indice(todos) {
  const evs = todos.filter((e) => pesoEvento(e));
  let pos = 0, tot = 0, seguros = 0;
  let ajuste = 0; // acertos "a mais" ou "a menos" que a dificuldade explica, em relação a uma isca média
  for (const e of evs) { const d = DIFICULDADES[e.dificuldade]; if (d && (e.tipo === 'treino_bom' || e.tipo === 'treino_ruim')) ajuste += DIFICULDADES.media.acertoEsperado - d.acertoEsperado; }
  for (const e of evs) { const p = pesoEvento(e); if (p > 0) { pos += p; seguros++; } tot += Math.abs(p); }
  // segurosAjustados: acertos corrigidos pela dificuldade (usado no teste de melhora/piora)
  return { valor: tot ? Math.round((100 * pos) / tot) : null, n: evs.length, seguros, segurosAjustados: Math.max(0, Math.min(evs.length, seguros + ajuste)) };
}

export function percentil(valor, coletivo = COLETIVO_SIMULADO) {
  if (valor == null) return null;
  const abaixo = coletivo.filter((x) => x < valor).length, iguais = coletivo.filter((x) => x === valor).length;
  return Math.round((100 * (abaixo + iguais / 2)) / coletivo.length);
}
export const mediana = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };

// melhora/piora só quando a diferença passa do limiar E não parece acaso (teste de duas proporções, |z| >= 1,96);
// assim uma semana com poucas ações não vira "piorou" por sorte.
export function tendencia(atual, anterior) {
  if (atual.valor == null || atual.n < MIN_EVENTOS || anterior.valor == null || anterior.n < MIN_EVENTOS) return { tipo: 'poucos_dados', delta: null };
  const d = atual.valor - anterior.valor;
  const sa = (x) => x.segurosAjustados ?? x.seguros;
  const p1 = sa(atual) / atual.n, p0 = sa(anterior) / anterior.n, pp = (sa(atual) + sa(anterior)) / (atual.n + anterior.n);
  const se = Math.sqrt(pp * (1 - pp) * (1 / atual.n + 1 / anterior.n));
  const z = se ? (p1 - p0) / se : 0;
  const sig = Math.abs(z) >= 1.96;
  return { tipo: sig && d >= LIMIAR_TENDENCIA ? 'melhora' : sig && d <= -LIMIAR_TENDENCIA ? 'piora' : 'estavel', delta: d, z: Math.round(z * 100) / 100 };
}

export function montarRelatorio(eventos, fim, coletivo = COLETIVO_SIMULADO, diario = []) {
  const sem = (k) => eventos.filter((e) => e.t >= fim - (k + 1) * SEMANA && e.t < fim - k * SEMANA);
  const atual = indice(sem(0)), anterior = indice([...sem(1), ...sem(2)]);
  const serie = [3, 2, 1, 0].map((k) => ({ semana: -k, ...indice(sem(k)) }));
  let tend = tendencia(atual, anterior);
  // tendência longa: últimas 2 semanas × semanas 3 a 5 atrás. Pega a piora (ou melhora) GRADUAL, que a comparação
  // semana a semana não vê, e avalia quem usa pouco (junta mais semanas até ter ações suficientes).
  const recentes = indice([...sem(0), ...sem(1)]), base = indice([...sem(2), ...sem(3), ...sem(4)]);
  const longa = tendencia(recentes, base);
  if ((tend.tipo === 'estavel' || tend.tipo === 'poucos_dados') && (longa.tipo === 'piora' || longa.tipo === 'melhora') && Math.abs(longa.z) >= 2.24) tend = { ...longa, janela: 'longa' }; // exige mais certeza (97,5%) na janela longa
  else if (tend.tipo === 'poucos_dados' && longa.tipo === 'estavel') tend = { ...longa, janela: 'longa' }; // quem usa pouco também recebe avaliação
  const pct = atual.n >= MIN_EVENTOS ? percentil(atual.valor, coletivo) : null;
  const medColetivo = mediana(coletivo);
  const contagem = {}; for (const e of sem(0)) contagem[e.tipo] = (contagem[e.tipo] || 0) + 1;
  const piores = Object.entries(contagem).filter(([k]) => EVENTOS[k].peso < 0).sort((a, b) => b[1] - a[1]);
  const melhores = Object.entries(contagem).filter(([k]) => EVENTOS[k].peso > 0).sort((a, b) => b[1] - a[1]);
  const vsColetivo = pct == null ? null : atual.valor > medColetivo + 2 ? 'acima' : atual.valor < medColetivo - 2 ? 'abaixo' : 'na_media';
  const dd = diario.filter((d) => d.dia < fim).slice(-28);
  const diarioRel = { serie: dd.map((d) => ({ dia: d.dia, assistente: d.assistente, usuario: d.usuario })), usuario: tendenciaDiaria(dd, 'usuario'), assistente: tendenciaDiaria(dd, 'assistente'), mudancas: dd.flatMap((d) => d.mudancas.map((m) => ({ dia: d.dia, m }))).slice(-6), estrategia: dd.length ? dd[dd.length - 1].estrategia : null };
  return { geradoEm: fim, diario: diarioRel, atual, anterior, serie, tendencia: tend, percentil: pct, medianaColetivo: medColetivo, variacaoColetivo: COLETIVO_VARIACAO_SEMANAL, vsColetivo, contagem, texto: textoRelatorio({ atual, tend, pct, medColetivo, vsColetivo, piores, melhores }) };
}

const minusc = (t) => t.charAt(0).toLowerCase() + t.slice(1);
function textoRelatorio({ atual, tend, pct, medColetivo, vsColetivo, piores, melhores }) {
  const L = [];
  if (atual.n < MIN_EVENTOS) {
    L.push('Nesta semana houve pouca atividade para comparar. Tudo bem: continue conferindo antes de clicar ou pagar.');
    return L.join(' ');
  }
  L.push(`Seu índice de atitudes seguras nesta semana foi ${atual.valor} de 100.`);
  if (tend.tipo === 'melhora') L.push(`Você MELHOROU: ${tend.delta} pontos a mais que nas duas semanas anteriores.`);
  else if (tend.tipo === 'piora') L.push(`Atenção: você PIOROU ${-tend.delta} pontos em relação às duas semanas anteriores.`);
  else if (tend.tipo === 'estavel') L.push('Seu comportamento ficou estável em relação às semanas anteriores.');
  else L.push('Ainda não dá para comparar com as semanas anteriores (poucos dados).');
  if (vsColetivo === 'acima') L.push(pct >= 99 ? `Você está entre as pessoas mais cuidadosas da rede (mediana da rede: ${medColetivo}).` : `Você está acima da maioria: melhor que ${pct}% das pessoas da rede (mediana ${medColetivo}).`);
  else if (vsColetivo === 'abaixo') L.push(`Você ficou abaixo da mediana da rede (${medColetivo}); ${pct}% das pessoas tiveram índice menor que o seu.`);
  else if (vsColetivo === 'na_media') L.push(`Você está na média da rede (mediana ${medColetivo}).`);
  if (melhores[0]) L.push(`O que você fez de bom: ${minusc(EVENTOS[melhores[0][0]].rotulo)} (${melhores[0][1]}x).`);
  if (piores[0]) L.push(`Para melhorar: ${minusc(EVENTOS[piores[0][0]].rotulo)} (${piores[0][1]}x). Na próxima vez, pare e confira na Lina ou ligue para alguém de confiança.`);
  return L.join(' ');
}

// usuários sintéticos para testes e para o exemplo da interface
export function simularPerfil(perfil, { semanas = 4, inicio = Date.UTC(2026, 10, 2), seed = 1, porSemana: ps = 10 } = {}) {
  const r = mulberry32(seed); const ev = [];
  const prob = { // probabilidade de atitude segura por semana
    cauteloso: () => 0.9, impulsivo_que_melhora: (w) => 0.3 + 0.18 * w, que_piora: (w) => 0.85 - 0.18 * w, inativo: () => 0.8,
  }[perfil];
  const porSemana = perfil === 'inativo' ? 1 : ps;
  for (let w = 0; w < semanas; w++) for (let i = 0; i < porSemana; i++) {
    const t = inicio + w * SEMANA + Math.floor(r() * (SEMANA - 1000)); const ok = r() < prob(w);
    const pares = [['conferiu_antes', 'clicou_sem_conferir'], ['alerta_obedecido', 'alerta_ignorado'], ['treino_bom', 'treino_ruim']];
    const [b, m] = pares[Math.floor(r() * pares.length)];
    ev.push({ tipo: ok ? b : m, t });
  }
  return ev.sort((a, b) => a.t - b.t);
}

// ---------- assistente que se avalia e se ajusta todo dia ----------
const taxa = (a, b) => (a + b ? a / (a + b) : null);
const conta = (evs, tipo, f = () => true) => evs.filter((e) => e.tipo === tipo && f(e)).length;

// desempenho do assistente no período (0-100): média das partes com dados
export function avaliarAssistente(evs) {
  const partes = {
    alertasObedecidos: taxa(conta(evs, 'alerta_obedecido'), conta(evs, 'alerta_ignorado')),
    treinosFeitos: conta(evs, 'treino_sugerido') ? Math.min(1, (conta(evs, 'treino_bom') + conta(evs, 'treino_ruim')) / conta(evs, 'treino_sugerido')) : null,
    lembretesAtendidos: conta(evs, 'lembrete_enviado') ? Math.min(1, conta(evs, 'lembrete_atendido') / conta(evs, 'lembrete_enviado')) : null,
    acertoNosTreinos: taxa(conta(evs, 'treino_bom'), conta(evs, 'treino_ruim')),
  };
  // o acerto nos treinos é mostrado, mas não entra na nota do assistente: ao focar no golpe mais difícil o acerto cai de propósito
  const v = [partes.alertasObedecidos, partes.treinosFeitos, partes.lembretesAtendidos].filter((x) => x != null);
  return { valor: v.length ? Math.round((100 * v.reduce((a, b) => a + b, 0)) / v.length) : null, partes };
}

// escolha explicável: explora o que tem menos de MIN_TENTATIVAS; depois fica com o melhor, trocando só com 10 pontos de vantagem
const MIN_TENTATIVAS = 3, MARGEM = 0.1;
function escolher(atual, opcoes, sucesso, tentativas, nome) {
  const pouco = opcoes.find((o) => tentativas(o) < MIN_TENTATIVAS);
  if (pouco) return pouco === atual ? { valor: atual } : { valor: pouco, motivo: `testando ${nome} ${rotulo(pouco)} (ainda tem poucos dados)` };
  const tx = Object.fromEntries(opcoes.map((o) => [o, sucesso(o) / Math.max(1, tentativas(o))]));
  const melhor = opcoes.reduce((a, b) => (tx[b] > tx[a] ? b : a));
  if (melhor !== atual && tx[melhor] >= (tx[atual] ?? 0) + MARGEM) return { valor: melhor, motivo: `${nome} ${rotulo(melhor)} funciona melhor para você (${Math.round(100 * tx[melhor])}% contra ${Math.round(100 * (tx[atual] ?? 0))}% ${rotulo(atual)})` };
  return { valor: atual };
}

export function adaptar(est, janela, historico = janela) {
  const mudancas = []; const nova = { ...est };
  // 1) foco do treino: o tipo de golpe em que a pessoa mais erra (janela de 14 dias)
  const tentH = (t) => conta(historico, 'treino_bom', (e) => e.tema === t) + conta(historico, 'treino_ruim', (e) => e.tema === t);
  const tentJ = (t) => conta(janela, 'treino_bom', (e) => e.tema === t) + conta(janela, 'treino_ruim', (e) => e.tema === t);
  // erro recente (14 dias) quando há dados; senão, o histórico todo
  const erro = (t) => (tentJ(t) >= 2 ? conta(janela, 'treino_ruim', (e) => e.tema === t) / tentJ(t) : conta(historico, 'treino_ruim', (e) => e.tema === t) / Math.max(1, tentH(t)));
  const poucos = TEMAS.find((t) => tentH(t) < 2);
  let foco = est.foco;
  if (poucos) foco = tentH(est.foco) < 2 ? est.foco : poucos;
  else { const pior = TEMAS.reduce((a, b) => (erro(b) > erro(a) ? b : a)); if (pior !== est.foco && erro(pior) >= erro(est.foco) + MARGEM) foco = pior; }
  if (foco !== est.foco) { nova.foco = foco; mudancas.push(poucos ? `treino de ${rotulo(foco)}: ainda conheço pouco seu desempenho nesse golpe` : `foco do treino passa para ${rotulo(foco)}, onde você mais erra (${Math.round(100 * erro(foco))}% de erro)`); }
  // 2) formato da dica: o que leva a mais acertos nos treinos (histórico todo, com exploração inicial)
  const f = escolher(est.formato, FORMATOS, (x) => conta(historico, 'treino_bom', (e) => e.formato === x), (x) => conta(historico, 'treino_bom', (e) => e.formato === x) + conta(historico, 'treino_ruim', (e) => e.formato === x), 'dica em');
  if (f.valor !== est.formato) { nova.formato = f.valor; mudancas.push(f.motivo); }
  // 3) horário do lembrete: quando a pessoa realmente abre
  const h = escolher(est.horario, HORARIOS, (x) => conta(historico, 'lembrete_atendido', (e) => e.horario === x), (x) => conta(historico, 'lembrete_enviado', (e) => e.horario === x), 'lembrete');
  if (h.valor !== est.horario) { nova.horario = h.valor; mudancas.push(h.motivo); }
  return { estrategia: nova, mudancas };
}

// tendência das séries diárias (janelas móveis de 7 dias): hoje contra 7 dias atrás, ou seja, semana contra semana anterior
export function tendenciaDiaria(diario, campo) {
  const v = diario.map((d) => d[campo]).filter((x) => x != null);
  if (v.length < 14) return { tipo: 'poucos_dados', delta: null };
  const ult = v[v.length - 1], ant = v[v.length - 8];
  const d = Math.round(ult - ant);
  return { tipo: d >= LIMIAR_DIARIO ? 'melhora' : d <= -LIMIAR_DIARIO ? 'piora' : 'estavel', delta: d, ultimos7: ult, anteriores7: ant };
}

// usuário sintético acompanhado pelo assistente por N dias (relógio injetável). Modelo oculto:
// prefere certo formato e horário, tem um golpe fraco, pode piorar a partir de um dia.
export function simularAssistido(tracker, clock, { dias = 30, seed = 1, prefFormato = 'audio', prefHorario = 'noite', temaFraco = 'romance', pioraApos = null } = {}) {
  const r = mulberry32(seed); const skill = Object.fromEntries(TEMAS.map((t) => [t, t === temaFraco ? 0.25 : 0.7]));
  const inicio = clock.t;
  for (let dia = 0; dia < dias; dia++) {
    clock.t = inicio + dia * DIA + 3600e3; tracker.cicloDiario();
    const est = tracker.estrategia(); const ruim = pioraApos != null && dia >= pioraApos;
    const at = (h) => { clock.t = inicio + dia * DIA + { manha: 9, tarde: 15, noite: 20 }[h] * 3600e3 + Math.floor(r() * 1800e3); };
    at(est.horario); tracker.record('lembrete_enviado', { horario: est.horario });
    const pAbre = ruim ? 0.1 : est.horario === prefHorario ? 0.85 : 0.25;
    if (r() < pAbre) {
      tracker.record('lembrete_atendido', { horario: est.horario });
      tracker.record('dica_mostrada', { formato: est.formato }); tracker.record('treino_sugerido', { tema: est.foco });
      const p = Math.min(0.97, skill[est.foco] + (est.formato === prefFormato ? 0.2 : 0));
      tracker.record(r() < p ? 'treino_bom' : 'treino_ruim', { tema: est.foco, formato: est.formato });
      skill[est.foco] = Math.min(0.9, skill[est.foco] + (est.formato === prefFormato ? 0.06 : 0.02));
    }
    const media = TEMAS.reduce((a, t) => a + skill[t], 0) / TEMAS.length;
    for (let k = 0; k < 3; k++) {
      at('tarde'); const pOk = ruim ? 0.3 : Math.min(0.95, 0.2 + media);
      const ok = r() < pOk; tracker.record(k === 0 ? (ok ? 'alerta_obedecido' : 'alerta_ignorado') : ok ? 'conferiu_antes' : 'clicou_sem_conferir');
    }
  }
  clock.t = inicio + dias * DIA + 3600e3; tracker.cicloDiario();
  return { skill };
}
