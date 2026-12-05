// Lina Confere — integração da interface (sem build, ES modules).
import { loadRegistry, verifyItem } from './verifier.js';
import { analyzeMessage } from './heuristics.js';
import { decodeTransaction, explainForSenior } from './decoder.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const getJSON = async (p) => { const r = await fetch(p, { cache: 'no-store' }); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); };
const getText = async (p) => { const r = await fetch(p, { cache: 'no-store' }); if (!r.ok) throw new Error(p + ' ' + r.status); return r.text(); };

const state = { pub: null, registries: {}, mode: 'valido', loaded: null, messages: [], txs: [], senior: false, voice: false };

/* ---------- preferências ---------- */
function applyPrefs() {
  document.body.classList.toggle('senior', state.senior);
  $('#seniorToggle').setAttribute('aria-pressed', String(state.senior));
  $('#voiceToggle').setAttribute('aria-pressed', String(state.voice));
}
function savePrefs() { try { localStorage.setItem('lina-prefs', JSON.stringify({ senior: state.senior, voice: state.voice })); } catch {} }
function loadPrefs() { try { Object.assign(state, JSON.parse(localStorage.getItem('lina-prefs') || '{}')); } catch {} }

function speak(text) {
  if (!state.voice || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/0x[0-9a-fA-F]{6,}/g, 'um endereço de carteira'));
  u.lang = 'pt-BR'; u.rate = state.senior ? 0.88 : 1;
  const v = speechSynthesis.getVoices().find((v) => v.lang && v.lang.toLowerCase().startsWith('pt'));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

/* ---------- abas ---------- */
function showTab(name) {
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  document.querySelectorAll('.tab-panel').forEach((p) => (p.hidden = p.id !== 'tab-' + name));
  if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
  window.scrollTo({ top: 0 });
}

/* ---------- registro ---------- */
async function setRegistryMode(mode) {
  state.mode = mode;
  const reg = state.registries[mode] || state.registries.valido;
  state.loaded = await loadRegistry(reg, state.pub, new Date());
  renderRegistryStatus();
}
function regLabel(l) {
  if (!l) return 'carregando…';
  const p = l.registry?.payload || l.info || (l.registry && l.registry.version ? l.registry : {});
  const map = { valido: 'Assinatura conferida ✔', assinatura_invalida: 'Assinatura NÃO confere ✖', vencido: 'Lista vencida ✖', formato_invalido: 'Formato inválido ✖' };
  return `${map[l.status] || l.status} · versão ${esc(p.version ?? '?')} · válida até ${p.validUntil ? new Date(p.validUntil).toLocaleString('pt-BR') : '?'}`;
}
function renderRegistryStatus() {
  const el = $('#regStatus'); if (el) el.innerHTML = esc(regLabel(state.loaded));
}

/* ---------- 1. Confere ---------- */
const KIND = { url: 'Link / site', wallet: 'Carteira', session: 'Código de sessão', phone: 'Telefone', email: 'E-mail', handle: 'Perfil', notice: 'Comunicado', desconhecido: 'Item' };
const VERD = {
  oficial: { cls: 'b-baixo', txt: 'Oficial (consta no registro)' },
  nao_reconhecido: { cls: 'b-atencao', txt: 'Não reconhecido' },
  revogado: { cls: 'b-perigo', txt: 'Revogado — não use' },
  nao_confirmavel: { cls: 'b-atencao', txt: 'Não consigo confirmar' },
};

function looksLikeSingleItem(text) {
  const t = text.trim();
  return t.length < 120 && !/\s{1,}\S+\s+\S+\s+\S+/.test(t); // até ~3 palavras
}

function combine(text) {
  const loaded = state.loaded;
  const single = looksLikeSingleItem(text);
  const h = analyzeMessage(text, loaded);
  const ex = h.extracted || {};
  const tokens = [...(ex.urls || []), ...(ex.wallets || []), ...(ex.phones || []), ...(ex.codes || []), ...(ex.emails || []), ...(ex.handles || [])];
  if (single && !tokens.length) tokens.push(text.trim());
  const seen = new Set();
  const items = tokens.filter((t) => (seen.has(t) ? false : seen.add(t))).map((t) => ({ input: t, r: verifyItem(t, loaded, new Date()) }));

  const anyRevoked = items.some((i) => i.r.verdict === 'revogado');
  const anyLook = items.some((i) => i.r.lookalikeOf);
  const anyUnknown = items.some((i) => i.r.verdict === 'nao_reconhecido');
  const anyUnconf = items.some((i) => i.r.verdict === 'nao_confirmavel') || loaded?.status !== 'valido';
  const allOfficial = items.length > 0 && items.every((i) => i.r.verdict === 'oficial');

  let level, title, lead, pose;
  if (anyRevoked || anyLook || h.risk === 'perigo') {
    level = 'bad'; pose = 'lina-alerta.png';
    title = 'Pare! Isto tem cara de golpe.';
    const expired = items.find((i) => i.r.expired);
    lead = expired ? 'Este código de sessão já VENCEU. Um assessor de verdade gera um código novo na hora; se a pessoa insistir no código velho, desligue.' : anyLook ? 'Tem um endereço que IMITA um canal oficial da Glina, mas não é ele.' : anyRevoked ? 'Um item desta mensagem foi oficial um dia, mas foi REVOGADO.' : 'A mensagem usa truques que golpistas usam muito.';
  } else if (anyUnconf && !allOfficial) {
    level = 'neutral'; pose = 'lina-pensando.png';
    title = 'Não consigo confirmar agora.';
    lead = 'A lista oficial não pôde ser verificada (assinatura não confere ou lista vencida). Por segurança, a Lina não dá selo nenhum.';
  } else if (allOfficial && h.risk === 'baixo') {
    level = 'ok'; pose = 'lina-comemorando.png';
    title = 'Reconhecido no registro oficial.';
    lead = 'O que você colou corresponde a canais oficiais da Glina nesta lista assinada. Mesmo assim, nunca passe senha ou código por mensagem.';
  } else if (anyUnknown || h.risk === 'atencao' || !items.length) {
    level = 'warn'; pose = 'lina-pensando.png';
    title = items.length ? 'Não reconhecido neste registro.' : 'Atenção antes de agir.';
    lead = items.length ? '“Não reconhecido” não quer dizer “golpe comprovado”: quer dizer que não está na lista oficial. Confirme pelo canal oficial antes de qualquer coisa.' : 'Não achei link, telefone ou carteira para conferir, mas a mensagem tem sinais que pedem cuidado.';
  } else {
    level = 'ok'; pose = 'lina-explicando.png';
    title = 'Sem sinais fortes de golpe.'; lead = 'Mesmo assim, confirme sempre pelos canais oficiais.';
  }
  if (allOfficial && h.risk !== 'baixo' && level !== 'bad') { level = 'warn'; title = 'Canal oficial, mas com pedido estranho.'; lead = 'O canal consta no registro, mas a mensagem tem sinais de pressão. Confirme ligando para o número oficial.'; }
  return { level, title, lead, pose, h, items, loaded };
}

function trusted() { try { return JSON.parse(localStorage.getItem('lina-trust') || 'null'); } catch { return null; } }

function renderConfere(text) {
  const out = $('#confereResult');
  if (!text.trim()) { out.innerHTML = ''; return; }
  const t0 = performance.now();
  const c = combine(text);
  const ms = Math.max(1, Math.round(performance.now() - t0));
  const tr = trusted();
  const steps = c.level === 'ok'
    ? ['Use só o app ou o site oficial que você já conhece.', 'Nunca passe senha, código do SMS ou frase da carteira para ninguém.']
    : ['Não clique no link, não faça Pix e não assine nada agora.', 'Desligue ou saia da conversa. Golpista tem pressa — você não precisa ter.', tr ? `Ligue para ${esc(tr.name)} (${esc(tr.phone)}) e conte o que aconteceu.` : 'Fale com alguém de confiança da sua família.', 'Ligue para a Glina pelo número que está no app oficial (nunca pelo número da mensagem).', 'Se já pagou ou passou dados: avise seu banco imediatamente e registre boletim de ocorrência.'];
  const sigs = (c.h.signals || []).slice().sort((a, b) => (b.weight || 0) - (a.weight || 0));
  out.innerHTML = `
  <div class="verdict v-${c.level}">
    <img src="img/${c.pose}" alt="Lina">
    <div>
      <h2>${esc(c.title)}</h2>
      <p class="lead">${esc(c.lead)}</p>
      ${c.h.advice ? `<p><b>A Lina diz:</b> ${esc(c.h.advice)}</p>` : ''}
      <h3>O que fazer agora</h3>
      <ol class="steps">${steps.map((s) => `<li>${s}</li>`).join('')}</ol>
      <div class="actions">
        <button class="btn small" data-act="speak">🔊 Ouvir</button>
        ${tr ? `<a class="btn small" href="tel:${esc(tr.phone)}">📞 Ligar para ${esc(tr.name)}</a>` : ''}
        <button class="btn small" data-act="share">📤 Mandar para a família conferir</button>
      </div>
    </div>
  </div>
  ${c.items.length ? `<div class="card"><h3>O que eu conferi no registro oficial</h3><div class="items">${c.items.map((i) => `
    <div class="item"><b class="kind">${esc(KIND[i.r.kind] || 'Item')}</b><code>${esc(i.input)}</code>
      <span class="badge ${VERD[i.r.verdict]?.cls || ''}">${esc(VERD[i.r.verdict]?.txt || i.r.verdict)}</span>
      <div class="small">${esc(i.r.explanation || '')}${i.r.lookalikeOf ? ` <b>Parece com:</b> <code>${esc(i.r.lookalikeOf)}</code>` : ''}</div></div>`).join('')}</div>
    <p class="small muted">Registro: ${esc(regLabel(c.loaded))}</p></div>` : ''}
  ${sigs.length ? `<div class="card details-tech"><h3>Sinais que a Lina encontrou <span class="badge b-${c.h.risk}">${esc(c.h.risk)} · ${c.h.score}/100</span></h3>
    <ul class="signals">${sigs.map((s) => `<li><span class="w">peso ${s.weight}</span><b>${esc(s.label)}</b>${s.excerpt ? `<br><span class="small muted">“${esc(s.excerpt)}”</span>` : ''}</li>`).join('')}</ul></div>` : ''}
  <p class="small muted">Conferido em ${ms} ms, no seu aparelho. Nada do que você colou foi enviado para a internet.</p>`;
  const spoken = `${c.title} ${c.lead} ${steps[0]}`;
  out.querySelector('[data-act=speak]').onclick = () => { const v = state.voice; state.voice = true; speak(spoken); state.voice = v; };
  out.querySelector('[data-act=share]').onclick = async () => {
    const msg = `A Lina conferiu uma mensagem que recebi: "${c.title}". Pode me ajudar a ver? (${location.href.split('#')[0]})`;
    if (navigator.share) { try { await navigator.share({ text: msg }); } catch {} } else { await navigator.clipboard?.writeText(msg); alertInline(out, 'Texto copiado. Cole no WhatsApp da sua família.'); }
  };
  speak(spoken);
  $('#heroLina').src = 'img/' + c.pose;
  out.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function alertInline(el, msg) { const p = document.createElement('p'); p.className = 'small'; p.textContent = msg; el.appendChild(p); }

function renderExamples() {
  const pick = [];
  const ms = state.messages;
  const golpes = ms.filter((m) => m.label === 'golpe').slice(0, 5);
  const legit = ms.filter((m) => m.label === 'legitima').slice(0, 3);
  const singles = ['https://glina-investimentos.example', 'https://gIina-investimentos.example/login', 'GLN-4821'];
  const box = $('#exampleChips');
  const add = (label, text) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = label; b.onclick = () => { $('#confereInput').value = text; renderConfere(text); }; box.appendChild(b); };
  golpes.forEach((m) => add('🚩 ' + (m.notes || m.channel || 'golpe').slice(0, 40), m.text));
  legit.forEach((m) => add('✅ ' + (m.notes || m.channel || 'legítima').slice(0, 40), m.text));
  const reg = state.loaded?.registry?.payload || state.loaded?.registry;
  const wallet = reg?.entries?.find((e) => /wallet|contract|carteira/i.test(e.type || e.kind || ''));
  const code = reg?.entries?.find((e) => /session/i.test(e.type || e.kind || ''));
  singles.forEach((s) => add('🔎 ' + s, s));
  if (code) add('🔎 código ' + (code.value || code.code), code.value || code.code);
  if (wallet) add('🔎 carteira oficial', wallet.value || wallet.address);
}

/* ---------- 2. Assinar ---------- */
function fmtSim(obj) {
  if (!obj || typeof obj !== 'object') return '<p class="muted">—</p>';
  const rows = [];
  const walk = (o, pre = '') => { for (const [k, v] of Object.entries(o)) { if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, pre + k + ' · '); else rows.push([pre + k, Array.isArray(v) ? v.join(', ') : v]); } };
  walk(obj);
  return `<table>${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>`;
}
function renderTx(c) {
  const out = $('#txResult');
  let r;
  try { r = decodeTransaction(c.tx || { typedData: c.typedData }, { ...(c.context || {}), registry: [c.context?.registry, state.loaded].filter(Boolean) }); }
  catch (e) { out.innerHTML = `<div class="verdict v-neutral"><img src="img/lina-pensando.png" alt=""><div><h2>Não consegui ler esta transação.</h2><p class="lead">${esc(e.message)}. Na dúvida, não assine.</p></div></div>`; return; }
  const lvl = { baixo: 'ok', atencao: 'warn', perigo: 'bad' }[r.risk] || 'neutral';
  const pose = { ok: 'lina-explicando.png', warn: 'lina-pensando.png', bad: 'lina-alerta.png', neutral: 'lina-pensando.png' }[lvl];
  const senior = typeof explainForSenior === 'function' ? explainForSenior(r) : null;
  const seniorText = typeof senior === 'string' ? senior : senior?.texto || senior?.text || '';
  const action = typeof senior === 'object' ? senior?.acao || senior?.action || '' : '';
  out.innerHTML = `
  <div class="verdict v-${lvl}">
    <img src="img/${pose}" alt="Lina">
    <div>
      <span class="badge b-${esc(r.risk)}">Risco: ${esc({ baixo: 'baixo', atencao: 'atenção', perigo: 'perigo' }[r.risk] || r.risk)}</span>
      <h2>${esc(c.title || '')}</h2>
      <p class="lead">${esc(r.summary)}</p>
      ${seniorText && seniorText !== r.summary ? `<p><b>Em poucas palavras:</b> ${esc(seniorText)}</p>` : ''}
      ${action ? `<p><b>O que fazer:</b> ${esc(action)}</p>` : ''}
      ${(r.reasons || []).length ? `<h3>Por quê</h3><ul class="steps">${r.reasons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <div class="actions"><button class="btn small" data-act="speak">🔊 Ouvir</button></div>
    </div>
  </div>
  <div class="card"><h3>Simulação: sua carteira antes e depois</h3>
    <div class="sim"><div class="box"><h4>Antes</h4>${fmtSim(r.simulation?.before)}</div><div class="box"><h4>Depois de confirmar</h4>${fmtSim(r.simulation?.after)}</div></div></div>
  <div class="card details-tech"><h3>Detalhes técnicos decodificados</h3>
    <p><b>Função:</b> <code>${esc(r.fn)}</code> · <b>Contrato:</b> <code>${esc(r.contract?.address)}</code> ${r.contract?.known ? `<span class="badge b-baixo">${esc(r.contract.label || 'oficial')}</span>` : '<span class="badge b-atencao">não reconhecido</span>'}</p>
    <table><tr><th>Parâmetro</th><th>Tipo</th><th>Valor</th><th>Em português</th></tr>
    ${(r.params || []).map((p) => `<tr><td>${esc(p.name)}</td><td><code>${esc(p.type)}</code></td><td><code>${esc(String(p.value).slice(0, 80))}</code></td><td>${esc(p.human || '')}</td></tr>`).join('')}</table>
    ${c.description ? `<p class="small muted">Cenário: ${esc(c.description)}</p>` : ''}</div>`;
  out.querySelector('[data-act=speak]').onclick = () => { const v = state.voice; state.voice = true; speak(r.summary + ' ' + (action || '')); state.voice = v; };
  speak(r.summary);
}
function initTx() {
  const sel = $('#txSelect');
  sel.innerHTML = state.txs.map((t, i) => `<option value="${i}">${esc(t.title)}</option>`).join('');
  const go = () => { const c = state.txs[+sel.value]; $('#txJson').value = JSON.stringify(c.tx || { typedData: c.typedData }, null, 2); renderTx(c); };
  sel.onchange = go;
  $('#txDecodeBtn').onclick = () => { try { const tx = JSON.parse($('#txJson').value); renderTx({ title: 'Transação colada', tx: tx.typedData ? undefined : tx, typedData: tx.typedData, context: state.txs[+sel.value]?.context }); } catch (e) { $('#txResult').innerHTML = `<p class="v-neutral card">JSON inválido: ${esc(e.message)}</p>`; } };
  if (state.txs.length) go();
}

/* ---------- 4. Lab ---------- */
async function initLab() {
  const el = $('#labContent');
  let d; try { d = await getJSON('data/lab-results.json'); } catch { el.innerHTML = '<p class="muted">Resultados do laboratório ainda não gerados.</p>'; return; }
  const order = { critica: 0, alta: 1, media: 2, baixa: 3 };
  const f = (d.findings || []).slice().sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9));
  const blocked = f.filter((x) => x.exploitFixed?.blocked).length;
  const worked = f.filter((x) => x.exploitVuln?.passed).length;
  const load = d.load || {};
  el.innerHTML = `
  <div class="kpis">
    <div class="kpi"><div class="n">${f.length}</div><div class="l">falhas encontradas e demonstradas na nossa cópia</div></div>
    <div class="kpi"><div class="n">${worked}/${f.length}</div><div class="l">ataques que funcionaram na versão vulnerável</div></div>
    <div class="kpi"><div class="n">${blocked}/${f.length}</div><div class="l">ataques bloqueados depois da correção</div></div>
    <div class="kpi"><div class="n">${d.tests?.passed ?? '?'}/${d.tests?.total ?? '?'}</div><div class="l">testes automáticos passando</div></div>
  </div>
  <p class="small muted">Sistema testado: <b>${esc(d.system || '')}</b> · versão <code>${esc(d.version || '')}</code> · gerado em ${d.generatedAt ? new Date(d.generatedAt).toLocaleString('pt-BR') : '?'}. Rodou apenas em <code>127.0.0.1</code>, com dados inventados. Nenhum sistema da Glina ou de terceiros foi testado. As falhas foram plantadas de propósito para a demonstração.</p>
  <div class="card" style="padding:0;overflow:auto"><table>
    <tr><th>#</th><th>Gravidade</th><th>Falha</th><th>O que um invasor conseguiria</th><th>Correção</th><th>Antes → Depois</th></tr>
    ${f.map((x) => `<tr><td>${esc(x.id)}</td><td><span class="sev sev-${esc(x.severity)}">${esc(x.severity)}</span><div class="small muted">${esc(x.owasp || '')} ${esc(x.cwe || '')}</div></td>
      <td><b>${esc(x.title)}</b><details><summary class="small">como reproduzir</summary><p class="small">${esc(x.reproduction)}</p><p class="small"><b>Causa:</b> ${esc(x.cause)}</p><p class="small"><b>Teste:</b> <code>${esc(x.test)}</code></p></details></td>
      <td>${esc(x.impact)}</td><td class="small">${esc(x.fix)}</td>
      <td class="small">${x.exploitVuln?.passed ? '<span class="diff-bad">invadiu</span>' : '—'} → ${x.exploitFixed?.blocked ? '<span class="diff-good">bloqueado</span>' : '<span class="diff-bad">aberto</span>'}
        <details><summary class="small">evidência</summary><pre>${esc((x.exploitVuln?.evidence || '') + '\n---\n' + (x.exploitFixed?.evidence || ''))}</pre></details></td></tr>`).join('')}
  </table></div>
  ${Object.keys(load).length ? `<div class="card"><h3>Teste de sobrecarga (negação de serviço) na nossa cópia</h3>${fmtSim(load)}
    <p class="small muted">Limite de requisições é uma camada de defesa, não uma promessa de resistir a qualquer ataque de indisponibilidade em larga escala.</p></div>` : ''}
  <p><a href="https://github.com/rstoi/lina-confere/blob/main/docs/RELATORIO_LAB.md">Relatório completo do laboratório</a> · <a href="https://github.com/rstoi/lina-confere/tree/main/lab">código do laboratório e testes</a></p>`;
}

/* ---------- 5. Medidas ---------- */
async function initMedidas() {
  const el = $('#medidasContent');
  // Recalcula ao vivo com os módulos reais (não apenas lê um número salvo).
  const tp = { golpe: 0, legit: 0 }; let fp = 0, fn = 0, tpos = 0, tneg = 0; const errors = [];
  for (const m of state.messages) {
    const c = combine(m.text);
    const predGolpe = c.level === 'bad';
    const isGolpe = m.label === 'golpe';
    if (isGolpe && predGolpe) tpos++; else if (!isGolpe && !predGolpe) tneg++;
    else if (!isGolpe && predGolpe) { fp++; errors.push({ m, c, tipo: 'Alarme falso (era legítima)' }); }
    else { fn++; errors.push({ m, c, tipo: 'Golpe que passou (Lina não deu “Pare!”)' }); }
    tp[isGolpe ? 'golpe' : 'legit']++;
  }
  const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1).replace('.', ',') + '%' : '—');
  // casos de transação
  let txOk = 0; const txErr = [];
  for (const t of state.txs) { try { const r = decodeTransaction(t.tx || { typedData: t.typedData }, { ...(t.context || {}), registry: [t.context?.registry, state.loaded].filter(Boolean) }); if (r.risk === t.expected?.risk) txOk++; else txErr.push(`${t.title}: esperado ${t.expected?.risk}, Lina disse ${r.risk}`); } catch (e) { txErr.push(`${t.title}: erro ${e.message}`); } }
  el.innerHTML = `
  <div class="kpis">
    <div class="kpi"><div class="n">${pct(tpos, tp.golpe)}</div><div class="l">golpes detectados (${tpos} de ${tp.golpe})</div></div>
    <div class="kpi"><div class="n">${pct(fp, tp.legit)}</div><div class="l">alarmes falsos em mensagens legítimas (${fp} de ${tp.legit})</div></div>
    <div class="kpi"><div class="n">${pct(tpos + tneg, state.messages.length)}</div><div class="l">acerto geral (${state.messages.length} mensagens)</div></div>
    <div class="kpi"><div class="n">${txOk}/${state.txs.length}</div><div class="l">transações classificadas no risco esperado</div></div>
  </div>
  <div class="card"><h3>Matriz de confusão (mensagens)</h3>
  <table><tr><th></th><th>Lina disse “Pare!”</th><th>Lina não disse “Pare!”</th></tr>
  <tr><th>Era golpe</th><td>${tpos} ✔</td><td>${fn} ✖</td></tr>
  <tr><th>Era legítima</th><td>${fp} ✖</td><td>${tneg} ✔</td></tr></table>
  <p class="small muted">Critério: “detectou” = resultado vermelho (“Pare!”). Respostas amarelas (“não reconhecido / atenção”) contam como <b>não detectado</b> para golpes e como <b>acerto</b> para legítimas — a régua mais dura para nós.</p></div>
  <div class="card"><h3>Onde a Lina errou e qual a consequência</h3>
  ${errors.length ? `<ul class="signals">${errors.map((e) => `<li><b>${esc(e.tipo)}</b> · <span class="small">${esc(e.m.id)} (${esc(e.m.channel || '')})</span><br><span class="small">“${esc(e.m.text.slice(0, 220))}”</span><br><span class="small muted">Lina: ${esc(e.c.title)} · ${esc(e.m.notes || '')}</span><br><span class="small"><b>Consequência:</b> ${e.tipo.startsWith('Alarme') ? 'a pessoa liga para o canal oficial e confirma — custo: alguns minutos.' : 'a pessoa recebe amarelo (“não reconhecido, confirme pelo canal oficial”) em vez de vermelho; ainda é orientada a não agir antes de confirmar.'}</span></li>`).join('')}</ul>` : '<p>Nenhum erro neste conjunto — o que provavelmente significa que o conjunto é pequeno. Veja as limitações.</p>'}
  ${txErr.length ? `<p class="small">Transações fora do esperado: ${txErr.map(esc).join('; ')}</p>` : ''}</div>
  <p class="small muted">Conjunto: ${state.messages.length} mensagens fictícias escritas pelo time (${tp.golpe} golpes, ${tp.legit} legítimas), incluindo legítimas com tom urgente para medir alarme falso. É um conjunto pequeno: os números mostram o comportamento, não uma taxa de acerto garantida no mundo real.</p>`;
}

/* ---------- 3 e 6: conteúdo estático ---------- */
async function initStatic() {
  try { $('#protocoloContent').innerHTML = await getText('partials/protocolo.html'); } catch { $('#protocoloContent').textContent = 'Protocolo indisponível.'; }
  try { $('#sobreContent').innerHTML = await getText('partials/sobre.html'); } catch { $('#sobreContent').textContent = ''; }
  const sel = $('#regMode');
  if (sel) sel.onchange = async () => { await setRegistryMode(sel.value); const t = $('#confereInput').value; if (t) renderConfere(t); };
  const pk = $('#pubKey'); if (pk) pk.textContent = state.pub;
  renderRegistryStatus();
  // verificação de comunicado assinado, se existir na página
  const nb = $('#noticeBtn');
  if (nb) nb.onclick = () => { const t = $('#noticeInput').value; renderConfere(t); showTab('confere'); $('#confereInput').value = t; };
}

/* ---------- boot ---------- */
async function boot() {
  loadPrefs(); applyPrefs();
  $('#seniorToggle').onclick = () => { state.senior = !state.senior; if (state.senior) state.voice = true; applyPrefs(); savePrefs(); };
  $('#voiceToggle').onclick = () => { state.voice = !state.voice; applyPrefs(); savePrefs(); if (!state.voice) speechSynthesis?.cancel(); };
  document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
  const tr = trusted(); if (tr) { $('#trustName').value = tr.name; $('#trustPhone').value = tr.phone; $('#trustInfo').textContent = `Salvo: ${tr.name}.`; }
  $('#trustSave').onclick = () => { const v = { name: $('#trustName').value.trim(), phone: $('#trustPhone').value.trim() }; if (!v.name) return; localStorage.setItem('lina-trust', JSON.stringify(v)); $('#trustInfo').textContent = `Salvo: ${v.name}. A Lina vai sugerir ligar para essa pessoa quando algo parecer golpe.`; };
  $('#confereForm').onsubmit = (e) => { e.preventDefault(); renderConfere($('#confereInput').value); };
  $('#clearBtn').onclick = () => { $('#confereInput').value = ''; $('#confereResult').innerHTML = ''; $('#heroLina').src = 'img/lina-ola.png'; };
  $('#pasteBtn').onclick = async () => { try { $('#confereInput').value = await navigator.clipboard.readText(); } catch { $('#confereInput').focus(); } };

  const [pub, valido, vencido, adulterado, msgs, txs] = await Promise.all([
    getText('data/registry.pub').then((s) => s.trim()),
    getJSON('data/registry.json'),
    getJSON('data/registry-expired.json').catch(() => null),
    getJSON('data/registry-tampered.json').catch(() => null),
    getJSON('data/messages.json').catch(() => []),
    getJSON('data/transactions.json').catch(() => []),
  ]);
  state.pub = pub; state.registries = { valido, vencido, adulterado };
  state.messages = Array.isArray(msgs) ? msgs : msgs.messages || [];
  state.txs = Array.isArray(txs) ? txs : txs.cases || txs.transactions || [];
  await setRegistryMode('valido');
  renderExamples();
  initTx();
  await initStatic();
  initLab();
  initMedidas();
  const h = location.hash.slice(1); if (h && document.getElementById('tab-' + h)) showTab(h);
  const q = new URLSearchParams(location.search).get('q'); if (q) { $('#confereInput').value = q; renderConfere(q); }
}
boot().catch((e) => { console.error(e); document.querySelector('#confereResult').innerHTML = `<p class="card">Erro ao carregar: ${esc(e.message)}</p>`; });
