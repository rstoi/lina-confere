// Lina Confere — integração da interface (sem build, ES modules).
import { loadRegistry, verifyItem } from './verifier.js';
import { analyzeMessage } from './heuristics.js';
import { decodeTransaction, explainForSenior } from './decoder.js';
import { combine as combineCore } from './core.js';
import { initSaturacao } from './saturacao-ui.js';
import { registrar } from './comportamento-ui.js';
import { htmlPrimeirosMinutos } from './primeiros-minutos.js';
import { initFamilia, postarNoMural } from './familia.js';
import { initFamiliaExtra } from './familia-extra.js';
const combine = (text) => combineCore(text, state.loaded, { reforcado: state.reforcado, modelo: state.modelo });

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const getJSON = async (p) => { const r = await fetch(p, { cache: 'no-store' }); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); };
const getText = async (p) => { const r = await fetch(p, { cache: 'no-store' }); if (!r.ok) throw new Error(p + ' ' + r.status); return r.text(); };

const state = { pub: null, registries: {}, mode: 'valido', loaded: null, messages: [], txs: [], senior: false, voice: false, reforcado: true, modelo: null }; // proteção reforçada vem ligada; a pessoa pode desligar

/* ---------- preferências ---------- */
function applyPrefs() {
  document.body.classList.toggle('senior', state.senior);
  $('#seniorToggle').setAttribute('aria-pressed', String(state.senior));
  $('#voiceToggle').setAttribute('aria-pressed', String(state.voice));
  const rf = document.getElementById('reforcoToggle'); if (rf) { rf.setAttribute('aria-pressed', String(state.reforcado)); rf.setAttribute('aria-checked', String(state.reforcado)); }
  const re = document.getElementById('reforcoEstado'); if (re) { re.textContent = state.reforcado ? 'ligada' : 'desligada'; re.classList.toggle('off', !state.reforcado); }
}
function savePrefs() { try { localStorage.setItem('lina-prefs', JSON.stringify({ senior: state.senior, voice: state.voice, reforcado: state.reforcado })); } catch {} }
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


function trusted() { try { return JSON.parse(localStorage.getItem('lina-trust') || 'null'); } catch { return null; } }

/* ---------- fluxo guiado: passo a passo, dicas e análise ao vivo ---------- */
function setStep(n) {
  document.querySelectorAll('#stepper li').forEach((li) => {
    const s = +li.dataset.step;
    li.classList.toggle('ativo', s === n);
    li.classList.toggle('feito', s < n);
    li.setAttribute('aria-current', s === n ? 'step' : 'false');
  });
}
function initTips(root = document) {
  root.querySelectorAll('.tip[aria-controls]').forEach((b) => {
    if (b.dataset.ok) return; b.dataset.ok = '1';
    b.addEventListener('click', () => {
      const box = document.getElementById(b.getAttribute('aria-controls')); if (!box) return;
      const abrir = box.hidden; box.hidden = !abrir; b.setAttribute('aria-expanded', String(abrir));
      if (abrir) speak(box.textContent.trim());
    });
  });
}
const KIND_PT = { urls: ['link', 'links'], phones: ['telefone', 'telefones'], wallets: ['carteira', 'carteiras'], codes: ['código', 'códigos'], emails: ['e-mail', 'e-mails'], handles: ['perfil', 'perfis'] };
function liveHint(text) {
  const el = $('#linaHint'); if (!el) return;
  const t = text.trim();
  const put = (cls, html) => { el.className = 'lina-hint ' + cls; el.innerHTML = `<img src="img/lina-rosto.png" alt=""><span>${html}</span>`; };
  if (!t) { setStep(1); return put('', 'Estou esperando. Pode colar a mensagem do jeito que chegou.'); }
  setStep(2);
  let c; try { c = combine(t); } catch { return put('h-info', 'Pronto! Agora toque em <b>Conferir com a Lina</b>.'); }
  const ex = c.h.extracted || {};
  const tags = Object.entries(KIND_PT).map(([k, [um, varios]]) => { const n = (ex[k] || []).length; return n ? `<span class="tg">${n} ${n > 1 ? varios : um}</span>` : ''; }).join('');
  const nSinais = (c.h.signals || []).filter((s) => s.id !== 'verificacao_feita').length;
  const viu = tags ? ` Já encontrei: ${tags}` : '';
  if (c.level === 'bad') return put('h-bad', `Hum… já vi sinais que golpistas costumam usar.${viu}<br><b>Não faça nada ainda</b>: toque em <b>Conferir com a Lina</b> que eu te explico com calma.`);
  if (nSinais || c.level === 'warn') return put('h-warn', `Vou olhar isso com atenção.${viu}<br>Toque em <b>Conferir com a Lina</b>.`);
  return put('h-info', `Pronto!${viu || ' Recebi o que você colou.'}<br>Agora toque em <b>Conferir com a Lina</b>.`);
}

const ABERTURA = {
  bad: 'Que bom que você me mostrou antes de agir.',
  warn: 'Boa ideia conferir antes!',
  neutral: 'Obrigada por conferir.',
  ok: 'Conferi para você.',
};
const SELO = { bad: 'Perigo', warn: 'Atenção', neutral: 'Não confirmado', ok: 'Tudo certo' };

function renderConfere(text) {
  const out = $('#confereResult');
  if (!text.trim()) { out.innerHTML = ''; liveHint(''); $('#confereInput').focus(); return; }
  const t0 = performance.now();
  const c = combine(text);
  const ms = Math.max(1, Math.round(performance.now() - t0));
  const tr = trusted();
  registrar('conferiu_antes'); // conferir antes de agir é a atitude segura que o relatório semanal acompanha (só com consentimento)
  const principal = c.level === 'ok'
    ? 'Pode seguir, mas só pelo app ou site oficial que você já conhece.'
    : c.level === 'neutral' ? 'Espere. Não faça nada até conseguir confirmar pelo canal oficial.'
    : 'Não clique, não faça Pix e não assine nada agora.';
  const steps = c.level === 'ok'
    ? ['Nunca passe senha, código do SMS ou frase da carteira para ninguém.']
    : ['Saia da conversa ou desligue. Golpista tem pressa; você não precisa ter.', tr ? `Ligue para ${esc(tr.name)} e conte o que aconteceu.` : 'Fale com alguém de confiança da sua família.', 'Se quiser confirmar com a Glina, ligue para o número que está <b>no app oficial</b>, nunca para o número da mensagem.'];
  const sigs = (c.h.signals || []).filter((s) => s.id !== 'verificacao_feita').slice().sort((a, b) => (b.weight || 0) - (a.weight || 0));
  const temPorque = c.items.length || sigs.length || c.h.advice;
  out.innerHTML = `
  <div class="resposta r-${c.level}" tabindex="-1" id="respostaLina">
    <div class="resposta-topo">
      <img src="img/${c.pose}" alt="Lina">
      <div>
        <span class="selo">${SELO[c.level] || ''}</span>
        <h2>${esc(c.title)}</h2>
        <p class="lead">${esc(ABERTURA[c.level] || '')} ${esc(c.lead)}</p>
      </div>
    </div>
    <div class="fazer">
      <h3><span class="passo-n">3</span> O que fazer agora</h3>
      <p class="principal">${principal}</p>
      <ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol>
      ${c.level === 'bad' || c.level === 'warn' ? htmlPrimeirosMinutos(esc) : ''}
    </div>
    <div class="actions">
      ${tr && c.level !== 'ok' ? `<a class="btn primary" href="tel:${esc(tr.phone)}">📞 Ligar para ${esc(tr.name)}</a>` : ''}
      <button class="btn" data-act="familia">👨‍👩‍👧 Levar para o mural da família</button>
      <button class="btn" data-act="share">📤 Mandar por mensagem</button>
      <button class="btn" data-act="speak">🔊 Ouvir a Lina</button>
    </div>
    ${!tr && c.level !== 'ok' ? `<p class="small" style="margin-top:10px">Dica: cadastre lá embaixo o seu <b>contato de confiança</b>. Da próxima vez, aparece aqui um botão para ligar direto para essa pessoa.</p>` : ''}
  </div>
  ${temPorque ? `<details class="porque">
    <summary>🔍 Por que a Lina acha isso? <span class="small muted">(toque para ver os detalhes)</span></summary>
    ${c.h.advice ? `<p><b>A Lina explica:</b> ${esc(c.h.advice)}</p>` : ''}
    ${sigs.length ? `<h4>O que me chamou a atenção na mensagem</h4>
      <ul class="signals">${sigs.map((s) => `<li><b>${esc(s.label)}</b>${s.excerpt ? `<br><span class="small muted">“${esc(s.excerpt)}”</span>` : ''}<span class="w details-tech">peso ${s.weight}</span></li>`).join('')}</ul>` : ''}
    ${c.reforcado ? `<p class="small">A <b>proteção reforçada</b> também achou o jeito de escrever parecido com golpes conhecidos (${Math.round(c.reforcado.p * 100)}% de semelhança).</p>` : ''}
    ${c.items.length ? `<h4>O que eu conferi no registro oficial assinado</h4><div class="items">${c.items.map((i) => `
      <div class="item"><b class="kind">${esc(KIND[i.r.kind] || 'Item')}</b><code>${esc(i.input)}</code>
        <span class="badge ${VERD[i.r.verdict]?.cls || ''}">${esc(VERD[i.r.verdict]?.txt || i.r.verdict)}</span>
        <div class="small">${esc(i.r.explanation || '')}${i.r.lookalikeOf ? ` <b>Parece com:</b> <code>${esc(i.r.lookalikeOf)}</code>` : ''}</div></div>`).join('')}</div>
      <p class="small muted details-tech">Registro: ${esc(regLabel(c.loaded))}${sigs.length ? ` · pontuação das regras ${c.h.score}/100 (${esc(c.h.risk)})` : ''}</p>` : ''}
  </details>` : ''}
  <p class="de-novo"><button type="button" class="btn ghost" data-act="nova">↺ Conferir outra mensagem</button></p>
  <p class="small muted" style="text-align:center">Conferido em ${ms} ms, no seu aparelho. Nada do que você colou foi enviado para a internet.</p>`;
  const spoken = `${ABERTURA[c.level] || ''} ${c.title} ${c.lead} ${principal.replace(/<[^>]+>/g, '')}`;
  out.querySelector('[data-act=speak]').onclick = () => { const v = state.voice; state.voice = true; speak(spoken); state.voice = v; };
  out.querySelector('a[href^="tel:"]')?.addEventListener('click', () => registrar('pediu_ajuda'));
  out.querySelector('[data-act=familia]').onclick = () => {
    registrar('pediu_ajuda');
    const r = postarNoMural(text);
    showTab('familia');
    const av = $('#famAviso'); if (av && r) av.textContent = r.repetida ? `Essa mensagem já estava no mural. Agora ela chegou ${r.post.vezes} vezes: sinal de que está circulando.` : 'Pronto! Levei a mensagem para o mural. A família já pode ver e comentar.';
  };
  out.querySelector('[data-act=nova]').onclick = () => { $('#clearBtn').click(); window.scrollTo({ top: 0, behavior: 'smooth' }); $('#confereInput').focus(); };
  out.querySelector('[data-act=share]').onclick = async () => {
    registrar('pediu_ajuda');
    const msg = `A Lina conferiu uma mensagem que recebi: "${c.title}". Pode me ajudar a ver? (${location.href.split('#')[0]})`;
    if (navigator.share) { try { await navigator.share({ text: msg }); } catch {} } else { await navigator.clipboard?.writeText(msg); alertInline(out.querySelector('.resposta'), 'Texto copiado. Cole no WhatsApp da sua família.'); }
  };
  speak(spoken);
  setStep(3);
  $('#heroLina').src = 'img/' + c.pose;
  const hb = $('#heroBubble'); if (hb) hb.innerHTML = `<h1>${{ bad: 'Calma, estou aqui com você.', warn: 'Vamos com cuidado.', neutral: 'Melhor esperar um pouco.', ok: 'Boa notícia!' }[c.level] || 'Pronto!'}</h1><p>Olhe a resposta logo abaixo. Se ficar em dúvida, toque em <b>Levar para o mural da família</b>.</p>`;
  out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('#respostaLina')?.focus({ preventScroll: true });
}
function alertInline(el, msg) { const p = document.createElement('p'); p.className = 'small'; p.textContent = msg; el.appendChild(p); }

function renderExamples() {
  const pick = [];
  const ms = state.messages;
  const golpes = ms.filter((m) => m.label === 'golpe').slice(0, 5);
  const legit = ms.filter((m) => m.label === 'legitima').slice(0, 3);
  const singles = ['https://glina-investimentos.example', 'https://gIina-investimentos.example/login', 'GLN-4821'];
  const box = $('#exampleChips');
  const add = (label, text) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = label; b.onclick = () => { $('#confereInput').value = text; liveHint(text); renderConfere(text); }; box.appendChild(b); };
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
      ${seniorText && !seniorText.startsWith(r.summary) ? `<p><b>Em poucas palavras:</b> ${esc(seniorText)}</p>` : ''}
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
  const qtx = new URLSearchParams(location.search).get('tx'); if (qtx && state.txs[+qtx]) sel.value = qtx;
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
    const c = combineCore(m.text, state.loaded); // aqui medimos só as regras; a proteção reforçada tem medida própria (docs/SATURACAO.md)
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
  <p class="small muted">Conjunto: ${state.messages.length} mensagens fictícias escritas pelo time (${tp.golpe} golpes, ${tp.legit} legítimas), incluindo legítimas com tom urgente para medir alarme falso. É um conjunto pequeno: os números mostram o comportamento, não uma taxa de acerto garantida no mundo real.</p>
  <p class="small">Estes números são <b>só das regras</b>. Com a <b>proteção reforçada</b> (🛡️, ligada por padrão, detector estatístico extra), neste conjunto o vermelho sobe para 26 de 27 golpes, ainda sem alarme falso; em mensagens de outros autores nunca usadas no treino (lacrado P), 100 de 100 golpes com pedido ficaram vermelhos (IC 95%: 96,3–100%), com 1% de alarme falso; nos lacrados anteriores, com o limiar antigo, ~98% (no nosso próprio gerador, 99,9%). <a href="https://github.com/rstoi/lina-confere/blob/main/docs/SATURACAO.md">Como medimos</a>.</p>`;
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
  fetch('data/modelo.json').then((r) => (r.ok ? r.json() : null)).then((m) => { state.modelo = m; }).catch(() => {});
  const rf = document.getElementById('reforcoToggle');
  if (rf) rf.onclick = () => {
    state.reforcado = !state.reforcado; applyPrefs(); savePrefs();
    const t = $('#confereInput')?.value; if (t && t.trim()) renderConfere(t);
    const n = document.createElement('div'); n.setAttribute('role', 'status'); n.className = 'small';
    n.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:var(--card);color:var(--ink);border:1px solid currentColor;border-radius:10px;padding:10px 14px;max-width:520px;z-index:50';
    n.textContent = state.reforcado ? 'Proteção reforçada LIGADA: a Lina pega a grande maioria dos golpes (cerca de 97 em cada 100 nos nossos testes). Às vezes dá alarme falso: cerca de 1 em cada 25 mensagens normais, mais em conversas de família sobre dinheiro.' : 'Proteção reforçada desligada: a Lina usa só as regras básicas e pode deixar passar golpes escritos de jeitos novos.';
    document.body.appendChild(n); setTimeout(() => n.remove(), 5000);
  };
  document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
  const tr = trusted(); if (tr) { $('#trustName').value = tr.name; $('#trustPhone').value = tr.phone; $('#trustInfo').textContent = `Salvo: ${tr.name}.`; }
  $('#trustSave').onclick = () => { const v = { name: $('#trustName').value.trim(), phone: $('#trustPhone').value.trim() }; if (!v.name) return; localStorage.setItem('lina-trust', JSON.stringify(v)); $('#trustInfo').textContent = `Salvo: ${v.name}. A Lina vai sugerir ligar para essa pessoa quando algo parecer golpe.`; };
  const aj = $('#ajustesBtn'), ap = $('#ajustesPanel');
  const fecharAjustes = () => { ap.hidden = true; aj.setAttribute('aria-expanded', 'false'); };
  if (aj) { aj.onclick = () => { ap.hidden = !ap.hidden; aj.setAttribute('aria-expanded', String(!ap.hidden)); }; $('#ajustesFechar').onclick = () => { fecharAjustes(); aj.focus(); }; document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !ap.hidden) { fecharAjustes(); aj.focus(); } }); }
  initTips();
  let tHint; $('#confereInput').addEventListener('input', (e) => { clearTimeout(tHint); tHint = setTimeout(() => liveHint(e.target.value), 350); });
  const resumoTrust = () => { const t = trusted(); $('#trustResumo').textContent = t ? `Salvo: ${t.name}. A Lina vai sugerir ligar para essa pessoa.` : 'Quem você chama quando bate a dúvida? Toque para cadastrar.'; };
  resumoTrust(); $('#trustSave').addEventListener('click', () => setTimeout(resumoTrust, 0));
  $('#confereForm').onsubmit = (e) => { e.preventDefault(); renderConfere($('#confereInput').value); };
  $('#clearBtn').onclick = () => { $('#confereInput').value = ''; $('#confereResult').innerHTML = ''; $('#heroLina').src = 'img/lina-ola.png'; $('#heroBubble').innerHTML = HERO_INICIAL; liveHint(''); $('#confereInput').focus(); };
  $('#pasteBtn').onclick = async () => { try { $('#confereInput').value = await navigator.clipboard.readText(); liveHint($('#confereInput').value); } catch { $('#confereInput').focus(); $('#linaHint').innerHTML = '<img src="img/lina-rosto.png" alt=""><span>Não consegui colar sozinha. Segure o dedo no campo acima e escolha <b>Colar</b>.</span>'; } };
  const HERO_INICIAL = $('#heroBubble').innerHTML;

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
  try { initFamilia({ combine, esc }); initFamiliaExtra({ combine, esc, showTab }); } catch (e) { console.error('Família', e); }
  initTx();
  await initStatic();
  initLab();
  initMedidas(); initSaturacao(document.getElementById('medidasContent')).catch((e) => console.warn(e));
  const h = location.hash.slice(1); if (h && document.getElementById('tab-' + h)) showTab(h);
  const q = new URLSearchParams(location.search).get('q'); if (q) { $('#confereInput').value = q; renderConfere(q); }
}
boot().catch((e) => { console.error(e); document.querySelector('#confereResult').innerHTML = `<p class="card">Erro ao carregar: ${esc(e.message)}</p>`; });
