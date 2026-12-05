// Aba "Rede Lina": interface da rede colaborativa (simulação no navegador + ponte real entre abas).
import {
  createPeer, createNetwork, makeIndicator, bridgeBroadcastChannel, verifySkillPack, applySkills,
  createDrill, gradeDrill, drillReport, createHoneypot, simulatedHoneypotEvents, analyzeRadar,
  learnFromFeedback, contributeNgrams, proposeSkillRule,
} from './rede.js';
import { initComportamento, registrar } from './comportamento-ui.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const J = async (p) => (await fetch(p, { cache: 'no-store' })).json();

const R = { net: null, me: null, others: [], maint: null, packs: {}, drill: null, drillHist: [], hp: null, bridge: null };

const NAMES = ['Dona Cida', 'Seu Jorge', 'Ana (filha)', 'Marcos', 'Dona Lurdes', 'Seu Antônio', 'Bia', 'Rafael', 'Dona Neide', 'Paulo', 'Célia', 'Seu Zé', 'Fernanda', 'Dona Rosa', 'Igor', 'Lia', 'Seu Raimundo', 'Carla', 'Dona Teresa', 'Vitor', 'Sônia', 'Hugo', 'Dona Zilda', 'Caio', 'Rita', 'Seu Osvaldo', 'Júlia', 'Dona Benê', 'Téo'];

function statusChip(peer) {
  const s = peer.status();
  const cls = { ativa: 'b-baixo', pausada: 'b-atencao', desligada: 'b-perigo', sem_permissoes: 'b-atencao' }[s.level] || '';
  return `<span class="badge ${cls}">● ${esc(s.label)}</span>`;
}

function renderMe() {
  const me = R.me; const c = me.consent;
  $('#redeMe').innerHTML = `
    <p>${statusChip(me)} <span class="small muted">Este indicador fica sempre visível: a Lina é discreta, nunca oculta.</span></p>
    <div class="row wrap">
      <label><input type="checkbox" data-c="protectionActive" ${c.protectionActive ? 'checked' : ''}> Proteção ativa (receber melhorias assinadas e conferir sempre)</label>
      <label><input type="checkbox" data-c="receiveAlerts" ${c.receiveAlerts ? 'checked' : ''}> Receber alertas da rede</label>
      <label><input type="checkbox" data-c="shareIndicators" ${c.shareIndicators ? 'checked' : ''}> Compartilhar indicadores anônimos (só o “código” do link/carteira, nunca a mensagem)</label>
      <label><input type="checkbox" data-c="guardian" ${c.guardians?.length ? 'checked' : ''}> Avisar minha filha Ana se eu receber algo perigoso (com a minha permissão)</label>
    </div>
    <div class="actions"><button class="btn small" id="mePause">${me.paused ? 'Retomar' : 'Pausar'}</button><button class="btn small" id="meRevoke">Desligar e apagar o que compartilhei</button></div>
    <details open><summary>O que a minha Lina fez (${me.transparencyLog.length})</summary><ul class="signals small">${me.transparencyLog.slice(-12).reverse().map((l) => `<li>${new Date(l.ts).toLocaleTimeString('pt-BR')} · ${esc(l.text)}</li>`).join('')}</ul></details>`;
  document.querySelectorAll('#redeMe [data-c]').forEach((el) => (el.onchange = () => {
    const k = el.dataset.c;
    if (k === 'guardian') me.updateConsent({ guardians: el.checked ? [R.others[2]?.id].filter(Boolean) : [] });
    else me.updateConsent({ [k]: el.checked });
    renderMe();
  }));
  $('#mePause').onclick = () => { me.paused ? me.resume() : me.pause(); renderMe(); };
  $('#meRevoke').onclick = () => { me.revoke(); renderMe(); renderNet(); };
}

function renderNet(extra = '') {
  const st = R.net.stats();
  $('#redeNet').innerHTML = `<div class="kpis">
    <div class="kpi"><div class="n">${st.peers}</div><div class="l">pessoas protegidas na simulação</div></div>
    <div class="kpi"><div class="n">${st.hashesComRelato}</div><div class="l">indicadores anônimos relatados</div></div>
    <div class="kpi"><div class="n">${st.alertas}</div><div class="l">alertas confirmados por quórum (K=${R.net.K})</div></div>
    <div class="kpi"><div class="n">${R.bridge ? 'ligada' : '—'}</div><div class="l">ponte entre abas deste navegador</div></div></div>${extra}`;
}

async function report(value, kind, nReporters) {
  const reporters = R.others.filter((p) => p.canShare()).slice(0, nReporters);
  const out = [];
  for (const p of reporters) { const ind = await makeIndicator(kind, value, 'golpe', p); if (ind) out.push(await R.net.publish(ind)); }
  for (let i = 0; i < 12; i++) await R.net.tick();
  return out;
}

async function lookupAndShow(value, kind) {
  for (let i = 0; i < 6; i++) await R.net.tick();
  const r = await R.net.lookup(R.me, kind, value);
  const cls = { alerta_rede: 'v-bad', suspeito: 'v-warn', sem_registro: 'v-neutral' }[r.status];
  return `<div class="verdict ${cls}" style="grid-template-columns:90px 1fr"><img src="img/${r.status === 'alerta_rede' ? 'lina-alerta' : 'lina-pensando'}.png" alt="" style="width:90px"><div><h3 style="margin:0">${esc({ alerta_rede: 'Alerta da rede', suspeito: 'Suspeito (ainda sem quórum)', sem_registro: 'Nada na rede sobre isso' }[r.status])}</h3><p>${esc(r.explanation)}</p><p class="small muted">relatos: ${r.reporters} · confiança: ${typeof r.confidence === 'number' ? Math.round(r.confidence * 100) + '%' : esc(r.confidence)}</p></div></div>`;
}

function initNetButtons() {
  $('#netDemo1').onclick = async () => {
    const v = 'https://glina-resgate-rapido.example/liberar'; R.me.updateConsent({ receiveAlerts: true });
    await report(v, 'url', 2); const a = await lookupAndShow(v, 'url');
    await report(v, 'url', 3); const b = await lookupAndShow(v, 'url');
    renderNet(`<p><b>Com 2 relatos</b> (abaixo do quórum):</p>${a}<p><b>Com 3 relatos independentes</b>:</p>${b}<p class="small muted">Ninguém enviou o link em si: só o hash com sal público. Um golpista sozinho não consegue “queimar” um site legítimo — precisa de quórum e reputação.</p>`);
    renderMe();
  };
  $('#netReport').onclick = async () => {
    const v = $('#netValue').value.trim(); if (!v) return;
    const kind = /^0x[0-9a-f]{40}$/i.test(v) ? 'wallet' : /^[+\d ()-]{8,}$/.test(v) ? 'phone' : 'url';
    const ind = await makeIndicator(kind, v, 'golpe', R.me);
    const pub = ind ? await R.net.publish(ind) : { accepted: false, reason: 'sem_consentimento' };
    for (let i = 0; i < 6; i++) await R.net.tick();
    renderNet(`<p class="small">Seu relato: ${pub.accepted ? 'enviado (anônimo) para a rede' : 'não enviado — ' + esc(pub.reason) + (pub.reason === 'sem_consentimento' ? ' (ligue “Compartilhar indicadores” acima)' : '')}. Abra esta página em <b>outra aba</b> e consulte o mesmo valor lá: o relato chega pela ponte entre abas.</p>${await lookupAndShow(v, kind)}`);
    renderMe();
  };
  $('#netCheck').onclick = async () => { const v = $('#netValue').value.trim(); if (!v) return; const kind = /^0x[0-9a-f]{40}$/i.test(v) ? 'wallet' : /^[+\d ()-]{8,}$/.test(v) ? 'phone' : 'url'; renderNet(await lookupAndShow(v, kind)); };
}

/* ---------- melhorias assinadas ---------- */
async function initSkills() {
  const keys = R.maint.keys; const thr = R.maint.threshold;
  const show = (msg) => {
    const inst = [...R.me.skills.values()];
    $('#skillsBox').innerHTML = `${msg ? `<p>${msg}</p>` : ''}<p class="small">Instalado agora: ${inst.length ? inst.map((p) => `<b>${esc(p.id)} v${p.version}</b> (${p.rules.length} regras)`).join(', ') : 'nenhum pacote'}. Mantenedores confiáveis: ${keys.length}, exigência: <b>${thr} assinaturas</b>.</p>
      ${inst.length ? `<details><summary>Regras instaladas</summary><ul class="small">${inst.flatMap((p) => p.rules).map((r) => `<li>${esc(r.label)} <span class="muted">(peso ${r.weight})</span></li>`).join('')}</ul></details>` : ''}`;
  };
  const receive = async (name) => {
    if (!R.me.consent.protectionActive) R.me.updateConsent({ protectionActive: true });
    const pack = R.packs[name];
    const v = await verifySkillPack(pack, keys, thr, R.me.skills.get(pack.id) || 0);
    const r = await R.me.receiveSkill(pack, R.net);
    show(`${r.installed ? '✅' : '⛔'} Pacote <b>${esc(pack.id)} v${pack.version}</b>: ${r.installed ? 'verificado e instalado' : 'recusado'} — ${esc(r.reason || v.reason || '')} <span class="small muted">(assinaturas válidas: ${(v.validSigners || []).join(', ') || 'nenhuma'})</span>`);
    renderMe();
  };
  $('#skV1').onclick = () => receive('v1'); $('#skV2').onclick = () => receive('v2'); $('#skEvil').onclick = () => receive('evil');
  $('#skDist').onclick = async () => { const r = await R.net.distributeSkill(R.packs.v2); for (let i = 0; i < 12; i++) await R.net.tick(); show(`Distribuição automática do v2 pela rede: ${esc(JSON.stringify(r))}`); };
  $('#skTest').onclick = () => {
    const t = 'Leilão de cotas Glina com 40% de desconto! Faça o Pix de reserva até as 18h.';
    const sig = applySkills(t, [...R.me.skills.values()]);
    $('#skillsTest').innerHTML = `<p class="small">Mensagem: “${esc(t)}”</p>${sig.length ? `<ul class="signals">${sig.map((s) => `<li><b>${esc(s.label)}</b> <span class="w">peso ${s.weight}</span></li>`).join('')}</ul>` : '<p class="small muted">Nenhuma regra disparou — instale o pacote v2 (que aprendeu o “falso leilão de cotas”).</p>'}`;
  };
  show();
}

/* ---------- treino ---------- */
function initDrill() {
  let seed = 1;
  const newDrill = () => {
    R.drill = createDrill('idoso', seed++);
    const v = R.drill.view ? R.drill.view() : R.drill;
    $('#drillBox').innerHTML = `<div class="item"><b class="kind">${esc(v.sender || 'mensagem')}</b><p style="font-size:1.1rem">${esc(v.message)}</p></div>
      <p class="small">O que você faria?</p>
      <div class="actions">${[['clicou', 'Clicaria / faria o que pedem'], ['ignorou', 'Ignoraria'], ['conferiu_na_lina', 'Conferiria na Lina'], ['ligou_para_confianca', 'Ligaria para alguém de confiança'], ['denunciou', 'Denunciaria']].map(([a, l]) => `<button class="btn small" data-a="${a}">${l}</button>`).join('')}</div><div id="drillOut"></div><p class="small" style="margin-top:10px"><a class="btn small" href="golpe-simulado.html">Treinos de golpe simulado (com seu consentimento)</a> Iscas realistas que terminam num alerta com casos reais noticiados. Nada do que você digitar é guardado.</p>`;
    document.querySelectorAll('#drillBox [data-a]').forEach((b) => (b.onclick = () => {
      const g = gradeDrill(R.drill, b.dataset.a); R.drillHist.push(g);
      // acompanhamento de comportamento (só registra com consentimento; guarda só o tipo da atitude)
      // dificuldade da isca pelo número de pistas visíveis (menos pistas = mais difícil), para não confundir isca difícil com piora
      const nPistas = (g.tells || []).length; const dificuldade = nPistas >= 4 ? 'facil' : nPistas >= 2 ? 'media' : 'dificil';
      registrar(g.score >= 70 ? 'treino_bom' : 'treino_ruim', { dificuldade });
      if (b.dataset.a === 'ligou_para_confianca') registrar('pediu_ajuda'); else if (b.dataset.a === 'denunciou') registrar('denunciou');
      const rep = drillReport(R.drillHist);
      $('#drillOut').innerHTML = `<div class="verdict ${g.score >= 70 ? 'v-ok' : g.score >= 40 ? 'v-warn' : 'v-bad'}" style="grid-template-columns:90px 1fr"><img src="img/${g.score >= 70 ? 'lina-comemorando' : 'lina-explicando'}.png" alt="" style="width:90px"><div><h3 style="margin:0">${esc(g.label)} · ${g.score} pontos</h3><p>${esc(g.advice)}</p><p class="small"><b>Pistas que estavam na mensagem:</b> ${g.tells.map((t) => esc(t.label || t)).join(' · ')}</p></div></div><p class="small muted">Seu progresso: ${esc(rep.message)} (${rep.total} treinos, média ${Math.round(rep.averageScore)})</p>`;
    }));
  };
  $('#drillNew').onclick = newDrill;
}

/* ---------- honeypot ---------- */
async function initHoneypot() {
  $('#hpRun').onclick = async () => {
    if (!R.hp) { R.hp = createHoneypot(); await R.hp.attach(R.net); }
    for (const e of simulatedHoneypotEvents()) await R.hp.record(e);
    for (let i = 0; i < 12; i++) await R.net.tick();
    const t = R.hp.ttps();
    const first = simulatedHoneypotEvents()[0].attackerIndicator;
    $('#hpBox').innerHTML = `<p>Iscas (fictícias, que nenhum cliente usa): ${R.hp.assets.map((a) => `<code>${esc(a.id)}</code>`).join(' · ')}</p>
      <table><tr><th>Técnica observada nas iscas</th><th>Vezes</th></tr>${t.map((x) => `<tr><td>${esc(x.technique)}</td><td>${x.count}</td></tr>`).join('')}</table>
      <p class="small">Cada contato com uma isca vira um indicador de <b>alta confiança</b> publicado pela empresa na rede. A carteira do atacante agora aparece para todos:</p>${await lookupAndShow(first.value, first.kind)}
      <p class="small muted">Simulação. Um honeypot real é operado pela empresa na própria infraestrutura, só observa e registra — nunca contra-ataca. No laboratório (aba 4) há iscas reais no servidor de teste, cobertas por teste automático.</p>`;
    renderNet();
  };
}

/* ---------- radar ---------- */
async function initRadar() {
  const feed = await J('data/radar-feed.json');
  const r = analyzeRadar(feed, [...R.me.skills.values()]);
  $('#radarBox').innerHTML = `<table><tr><th>Tipo de golpe</th><th>Menções</th><th>Por semana</th><th>Tendência</th><th>Fontes</th></tr>
    ${r.trends.map((t) => `<tr><td><b>${esc(t.label)}</b></td><td>${t.total}</td><td class="small">${esc(Object.values(t.byWeek || {}).join(' → '))}</td><td>${t.rising ? '<span class="badge b-perigo">▲ subindo</span>' : '<span class="small muted">estável</span>'}</td><td class="small">${esc(Object.entries(t.sources || {}).map(([k, v]) => `${k} ${v}`).join(', '))}</td></tr>`).join('')}</table>
    ${r.candidates?.length ? `<p class="small"><b>Sugestões de regra para os mantenedores revisarem e assinarem:</b> ${r.candidates.map((c) => esc(c.label || c.term || JSON.stringify(c))).join(' · ')}</p>` : ''}
    <p class="small muted">${esc(r.note || '')} Itens de feed fictícios; nomes, @perfis, telefones e links são removidos antes da análise (${r.scrubbed ?? 0} trechos removidos). Nenhuma pessoa é perfilada: só temas agregados.</p>`;
}

export async function initRede() {
  const [maint, v1, v2, evil] = await Promise.all(['maintainers', 'skill-pack-v1', 'skill-pack-v2', 'skill-pack-evil'].map((f) => J(`data/skills/${f}.json`)));
  R.maint = maint; R.packs = { v1, v2, evil };
  R.net = createNetwork({ K: 3, seed: 7, maintainers: { keys: maint.keys, threshold: maint.threshold } });
  R.me = createPeer({ id: 'eu', name: 'Você', profile: 'idoso', consent: { receiveAlerts: true } });
  await R.me.ready; await R.net.join(R.me);
  for (let i = 0; i < NAMES.length; i++) {
    const p = createPeer({ id: 'p' + i, name: NAMES[i], profile: i % 5 === 2 ? 'familia' : 'idoso', consent: { shareIndicators: true, receiveAlerts: true, protectionActive: true } });
    await p.ready; await R.net.join(p); R.others.push(p);
  }
  R.bridge = bridgeBroadcastChannel(R.net, 'rede-lina-demo');
  renderMe(); renderNet(); initNetButtons(); await initSkills(); initDrill(); await initHoneypot(); await initRadar();
  // relatório de segurança semanal + assistente que se ajusta todo dia (roda ao abrir o app)
  const drillCard = document.getElementById('drillNew')?.closest('.card');
  if (drillCard && !document.getElementById('relSeguranca')) {
    const card = document.createElement('div'); card.className = 'card'; card.id = 'relSeguranca';
    card.innerHTML = '<h2>Seu relatório de segurança: você × a rede × o assistente</h2><div id="relSegurancaBox"></div><p style="margin-top:12px"><a class="btn" href="golpe-simulado.html">Treinos de golpe simulado (com seu consentimento)</a></p><p class="small muted">Iscas realistas sobre assuntos do momento que terminam num alerta com casos reais noticiados. Nada do que você digitar é guardado.</p>';
    drillCard.after(card);
  }
  try { initComportamento(document.getElementById('relSegurancaBox')); } catch (e) { console.warn(e); }
}

// ?auto=1: roda as simulações sozinho (usado para gravar o vídeo e para a banca ver tudo de uma vez)
if (new URLSearchParams(location.search).get('auto')) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  (async () => {
    for (let i = 0; i < 50 && !R.net; i++) await wait(200);
    await wait(500);
    document.getElementById('netDemo1')?.click(); await wait(2500);
    document.getElementById('skEvil')?.click(); await wait(800);
    document.getElementById('skV2')?.click(); await wait(800);
    document.getElementById('skTest')?.click(); await wait(300);
    document.getElementById('hpRun')?.click(); await wait(2500);
    document.getElementById('drillNew')?.click();
  })();
}
