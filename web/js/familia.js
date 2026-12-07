// Família Lina: círculo familiar com papéis e níveis de familiaridade com tecnologia, e um mural colaborativo
// onde a família traz mensagens suspeitas em vez de repassá-las no WhatsApp. A Lina analisa cada mensagem,
// pinta pelo risco (vermelho, laranja, verde, cinza), agrupa repetições e guarda o histórico.
// Protótipo: tudo fica neste aparelho (localStorage). Na versão real, o mural seria sincronizado só entre
// os membros convidados, com criptografia de ponta a ponta (o servidor não lê as mensagens).

import { encurtar, AVISO_LONGA } from './whatsapp-import.js';

const CHAVE = 'lina-familia';
// Versão das regras usada no veredito guardado em cada post. Suba quando mudar as regras: os posts são reanalisados
// uma vez (e o resultado guardado de novo), em vez de a cada abertura do app.
export const ANALISE_V = 1;
const PAPEL = {
  protegida: { nome: 'Pessoa protegida', icone: '💛', dica: 'Quem a família quer proteger. A Lina mostra tudo do jeito mais simples.' },
  familiar: { nome: 'Familiar', icone: '🙂', dica: 'Ajuda a conferir e comenta no mural.' },
  conselheiro: { nome: 'Conselheiro de tecnologia', icone: '⭐', dica: 'A pessoa de referência em tecnologia. O parecer dela aparece em destaque para todos.' },
};
const NIVEL = { iniciante: { nome: 'Iniciante', n: 1 }, intermediario: { nome: 'Intermediário', n: 2 }, avancado: { nome: 'Avançado', n: 3 } };
const COR = {
  bad: { cls: 'm-vermelho', nome: 'Vermelho · golpe provável', curto: 'Golpe provável' },
  warn: { cls: 'm-laranja', nome: 'Laranja · atenção', curto: 'Atenção' },
  neutral: { cls: 'm-cinza', nome: 'Cinza · não confirmado', curto: 'Não confirmado' },
  ok: { cls: 'm-verde', nome: 'Verde · sem sinais de golpe', curto: 'Sem sinais de golpe' },
};
const REACOES = [
  { id: 'golpe', txt: '🚩 Concordo, é golpe' },
  { id: 'confirmei', txt: '📞 Liguei e confirmei' },
  { id: 'apaguei', txt: '🗑️ Apaguei sem repassar' },
];

const exemplo = () => {
  const agora = Date.now(), h = 3600e3;
  return {
    eu: 'm1',
    membros: [
      { id: 'm1', nome: 'Dona Cida', papel: 'protegida', nivel: 'iniciante' },
      { id: 'm2', nome: 'Seu Antônio', papel: 'protegida', nivel: 'iniciante' },
      { id: 'm3', nome: 'Ana (filha)', papel: 'familiar', nivel: 'intermediario' },
      { id: 'm4', nome: 'Lucas (neto)', papel: 'conselheiro', nivel: 'avancado' },
    ],
    mural: [
      { id: 'p1', texto: 'Oi mãe, troquei de número. Preciso pagar um boleto hoje, me faz um Pix de 2.300? Não conta pro pai.', por: 'm1', em: agora - 26 * h, vezes: 3, quem: ['m1', 'm2', 'm3'],
        comentarios: [{ por: 'm4', em: agora - 25 * h, txt: 'É o golpe do falso parente. Ninguém da família trocou de número. Não respondam e bloqueiem.' }, { por: 'm3', em: agora - 24 * h, txt: 'Chegou pra mim também, pelo outro grupo.' }], reacoes: { golpe: ['m3', 'm4'], apaguei: ['m2'] } },
      { id: 'p2', texto: 'INSS informa: seu benefício será bloqueado. Atualize seus dados em https://inss-revisao.example/beneficio até hoje.', por: 'm2', em: agora - 5 * h, vezes: 1, quem: ['m2'],
        comentarios: [{ por: 'm4', em: agora - 4 * h, txt: 'O INSS não manda link para atualizar dado. Se tiver dúvida, liga no 135.' }], reacoes: { golpe: ['m4'] } },
      { id: 'p4', texto: 'Seu pacote está retido. Acompanhe em https://correios-rastreio.example', por: 'm3', em: agora - 3 * h, vezes: 2, quem: ['m3', 'm1'],
        comentarios: [{ por: 'm3', em: agora - 3 * h, txt: 'Não estou esperando encomenda. Alguém está?' }, { por: 'm4', em: agora - 2.5 * h, txt: 'Não é o site dos Correios. Se tiverem encomenda, confiram pelo código de rastreio no app oficial.' }], reacoes: { apaguei: ['m1'] } },
      { id: 'p3', texto: 'GLN-4821', por: 'm1', em: agora - 2 * h, vezes: 1, quem: ['m1'], comentarios: [{ por: 'm3', em: agora - 1.5 * h, txt: 'É o código que a assessora falou no telefone, mãe. Está certo.' }], reacoes: { confirmei: ['m3'] } },
    ],
  };
};

let st = null, ctx = null, filtro = 'todas';
const $ = (s, el = document) => el.querySelector(s);
// Texto guardado no mural tem teto: mensagem gigante não trava a abertura do app nem estoura o armazenamento.
const limita = (p) => {
  if (typeof p.texto !== 'string') p.texto = String(p.texto ?? '');
  const e = encurtar(p.texto);
  if (e.texto !== p.texto) { p.texto = e.texto; delete p.analise; }
  if (e.longa) p.longa = true;
  return p;
};
const load = () => {
  try { st = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch { st = null; }
  if (!st || !Array.isArray(st.membros)) st = exemplo();
  if (!Array.isArray(st.mural)) st.mural = [];
  st.mural = st.mural.filter((p) => p && typeof p === 'object').map(limita);
};
const save = () => { try { localStorage.setItem(CHAVE, JSON.stringify(st)); } catch {} };
const membro = (id) => st.membros.find((m) => m.id === id) || { nome: 'Alguém', papel: 'familiar', nivel: 'intermediario' };
const eu = () => membro(st.eu);
const simples = () => eu().nivel === 'iniciante';
const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const quando = (t) => { const d = (Date.now() - t) / 60e3; if (d < 1) return 'agora'; if (d < 60) return `há ${Math.round(d)} min`; if (d < 1440) return `há ${Math.round(d / 60)} h`; return new Date(t).toLocaleDateString('pt-BR'); };
// Link vira texto: o mural nunca deixa uma mensagem suspeita clicável.
const desarma = (s) => ctx.esc(s).replace(/(https?):\/\//gi, '$1[:]//').replace(/\b(www)\./gi, '$1[.]');

function analisa(texto) {
  const { texto: lido, longa } = encurtar(texto);
  let c; try { c = ctx.combine(lido); } catch { c = { level: 'neutral', title: 'Não consegui analisar.', lead: '' }; }
  const r = { v: ANALISE_V, level: c.level, title: c.title || '', lead: c.lead || '' };
  if (longa) { if (r.level === 'ok') r.level = 'neutral'; r.title = `${r.title} ${AVISO_LONGA}`.trim(); }
  return r;
}
// Veredito guardado no post. Só analisa quando falta ou quando as regras mudaram (ANALISE_V).
let mudouAnalise = false;
function veredito(p) {
  if (p.meta?.nivel) return { level: p.meta.nivel, title: p.meta.titulo || '', lead: '' };
  if (p.analise?.v === ANALISE_V && COR[p.analise.level]) return p.analise;
  p.analise = analisa(p.texto); mudouAnalise = true; return p.analise;
}

export function postarNoMural(texto, porId, meta = null) {
  if (!st) load();
  const t = encurtar(String(texto || '').trim()).texto; if (!t) return null;
  const quem = porId || st.eu;
  const igual = st.mural.find((p) => norm(p.texto) === norm(t));
  if (igual) {
    igual.vezes = (igual.vezes || 1) + 1; igual.em = Date.now();
    if (!igual.quem.includes(quem)) igual.quem.push(quem);
    save(); render(); return { repetida: true, post: igual };
  }
  const post = limita({ id: 'p' + Date.now() + Math.random().toString(36).slice(2, 6), texto: t, por: quem, em: Date.now(), vezes: 1, quem: [quem], comentarios: [], reacoes: {}, ...(meta ? { meta } : {}) });
  if (ctx && !meta?.nivel) post.analise = analisa(post.texto);
  st.mural.unshift(post); save(); render(); return { repetida: false, post };
}

function renderMembros() {
  const box = $('#famMembros'); if (!box) return;
  box.innerHTML = st.membros.map((m) => {
    const p = PAPEL[m.papel] || PAPEL.familiar, n = NIVEL[m.nivel] || NIVEL.intermediario;
    return `<div class="membro ${m.papel === 'conselheiro' ? 'conselheiro' : ''}">
      <div class="membro-av" aria-hidden="true">${p.icone}</div>
      <div><b>${ctx.esc(m.nome)}</b>${m.id === st.eu ? ' <span class="voce">você</span>' : ''}<br>
      <span class="small">${p.nome}</span><br>
      <span class="nivel" title="Familiaridade com tecnologia: ${n.nome}">${'●'.repeat(n.n)}${'○'.repeat(3 - n.n)} <span class="small">${n.nome}</span></span></div>
      <button type="button" class="link small" data-rm="${m.id}" aria-label="Remover ${ctx.esc(m.nome)}">remover</button>
    </div>`;
  }).join('');
  box.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => {
    if (st.membros.length <= 1) return;
    st.membros = st.membros.filter((m) => m.id !== b.dataset.rm); if (!st.membros.find((m) => m.id === st.eu)) st.eu = st.membros[0].id; save(); render();
  }));
  const sel = $('#famEu');
  sel.innerHTML = st.membros.map((m) => `<option value="${m.id}" ${m.id === st.eu ? 'selected' : ''}>${ctx.esc(m.nome)} · ${(PAPEL[m.papel] || PAPEL.familiar).nome}</option>`).join('');
  const cons = st.membros.filter((m) => m.papel === 'conselheiro');
  $('#famConselheiroInfo').innerHTML = cons.length ? `⭐ <b>${cons.map((c) => ctx.esc(c.nome)).join(', ')}</b> ${cons.length > 1 ? 'são as referências' : 'é a referência'} de tecnologia da família. O parecer aparece em destaque no mural.` : 'Dica: escolha alguém de confiança que entende de tecnologia como <b>conselheiro</b>. O parecer dessa pessoa aparece em destaque para todos.';
}

function renderMural() {
  const box = $('#famMural'); if (!box) return;
  const cont = { todas: st.mural.length, bad: 0, warn: 0, ok: 0, neutral: 0 };
  mudouAnalise = false;
  const itens = st.mural.map((p) => { const c = veredito(p); cont[c.level] = (cont[c.level] || 0) + 1; return { p, c }; })
    .sort((a, b) => b.p.em - a.p.em);
  if (mudouAnalise) save();
  document.querySelectorAll('#famFiltros [data-f]').forEach((b) => {
    const f = b.dataset.f; b.setAttribute('aria-pressed', String(f === filtro)); b.querySelector('.n').textContent = cont[f] ?? 0;
  });
  const vis = itens.filter(({ c }) => filtro === 'todas' || c.level === filtro);
  if (!vis.length) { box.innerHTML = `<p class="muted" style="text-align:center">Nenhuma mensagem ${filtro === 'todas' ? 'no mural ainda' : 'com essa cor'}.</p>`; return; }
  const smp = simples();
  box.innerHTML = vis.map(({ p, c }) => {
    const cor = COR[c.level] || COR.neutral;
    const cons = p.comentarios.filter((k) => membro(k.por).papel === 'conselheiro');
    const outros = p.comentarios.filter((k) => membro(k.por).papel !== 'conselheiro');
    const conselhoVermelho = c.level === 'bad' || c.level === 'warn';
    return `<article class="msg ${cor.cls}" aria-label="${cor.nome}">
      <header class="msg-topo"><span class="msg-cor">${cor.curto}</span>
        <span class="small">${p.meta?.grupo ? `importada do grupo <b>${ctx.esc(p.meta.grupo)}</b> · enviada por ${ctx.esc(p.meta.autor || "—")}${p.meta.data ? ` em ${ctx.esc(p.meta.data)}` : ""}` : `trazida por <b>${ctx.esc(membro(p.por).nome)}</b> · ${quando(p.em)}`}</span>
        ${p.vezes > 1 ? `<span class="circulando" title="A mesma mensagem foi trazida ${p.vezes} vezes">🔁 chegou ${p.vezes} vezes${p.quem.length > 1 ? ` · ${p.quem.length} pessoas` : ''}</span>` : ''}</header>
      <blockquote class="msg-texto">${desarma(p.texto)}</blockquote>
      <p class="msg-lina"><img src="img/lina-rosto.png" alt=""> <span><b>Lina:</b> ${ctx.esc(c.title)}${smp ? '' : ` ${ctx.esc(c.lead || '')}`}</span></p>
      ${conselhoVermelho ? `<p class="nao-repasse">✋ <b>Não repasse esta mensagem.</b> ${smp ? 'Apague e, se quiser, ligue para alguém da família.' : 'Se ela chegou em algum grupo, avise que está aqui no mural e apague.'}</p>` : ''}
      ${cons.map((k) => `<div class="parecer"><b>⭐ Parecer de ${ctx.esc(membro(k.por).nome)} (conselheiro):</b> ${ctx.esc(k.txt)} <span class="small muted">${quando(k.em)}</span></div>`).join('')}
      ${outros.length ? `<ul class="comentarios">${outros.map((k) => `<li><b>${ctx.esc(membro(k.por).nome)}:</b> ${ctx.esc(k.txt)} <span class="small muted">${quando(k.em)}</span></li>`).join('')}</ul>` : ''}
      <div class="reacoes">${REACOES.map((r) => { const q = p.reacoes[r.id] || []; const marc = q.includes(st.eu); return `<button type="button" class="chip ${marc ? 'marcado' : ''}" aria-pressed="${marc}" data-reage="${r.id}" data-post="${p.id}">${r.txt}${q.length ? ` · ${q.length}` : ''}</button>`; }).join('')}</div>
      <form class="comentar" data-post="${p.id}"><input aria-label="Escrever um comentário" placeholder="${membro(st.eu).papel === 'conselheiro' ? 'Escreva seu parecer de conselheiro…' : 'Escreva um comentário para a família…'}"><button class="btn small" type="submit">Comentar</button></form>
    </article>`;
  }).join('');
  box.querySelectorAll('[data-reage]').forEach((b) => (b.onclick = () => {
    const p = st.mural.find((x) => x.id === b.dataset.post); const lista = (p.reacoes[b.dataset.reage] ||= []);
    const i = lista.indexOf(st.eu); if (i >= 0) lista.splice(i, 1); else lista.push(st.eu); save(); renderMural();
  }));
  box.querySelectorAll('form.comentar').forEach((f) => (f.onsubmit = (e) => {
    e.preventDefault(); const txt = f.querySelector('input').value.trim(); if (!txt) return;
    st.mural.find((x) => x.id === f.dataset.post).comentarios.push({ por: st.eu, em: Date.now(), txt }); save(); renderMural();
  }));
}

function render() { if (!ctx || !$('#famMural')) return; renderMembros(); renderMural(); document.body.classList.toggle('fam-simples', simples()); }

// ---------- Convite: link para outra pessoa entrar na família (sem mensagens, só nomes e papéis) ----------
export function dadosConvite() {
  if (!st) load();
  return { f: st.nomeFamilia || 'Família de ' + eu().nome.split(' ')[0], c: eu().nome, m: st.membros.map((m) => [m.nome, m.papel, m.nivel]) };
}
export function definirNomeFamilia(nome) { if (!st) load(); st.nomeFamilia = String(nome || '').trim().slice(0, 60); save(); }
export function entrarNaFamilia(conv, nome, papel, nivel) {
  st = { eu: null, nomeFamilia: String(conv.f || '').slice(0, 60), membros: [], mural: [] };
  (conv.m || []).slice(0, 30).forEach(([n, p, v], i) => st.membros.push({ id: 'c' + i, nome: String(n).slice(0, 40), papel: PAPEL[p] ? p : 'familiar', nivel: NIVEL[v] ? v : 'intermediario' }));
  let me = st.membros.find((m) => m.nome.toLowerCase() === String(nome).trim().toLowerCase());
  if (!me) { me = { id: 'm' + Date.now(), nome: String(nome).trim().slice(0, 40), papel: PAPEL[papel] ? papel : 'familiar', nivel: NIVEL[nivel] ? nivel : 'intermediario' }; st.membros.push(me); }
  st.eu = me.id; save(); render();
}

export function initFamilia(opts) {
  ctx = opts; load();
  $('#famEu').onchange = (e) => { st.eu = e.target.value; save(); render(); };
  $('#famAdd').onsubmit = (e) => {
    e.preventDefault(); const nome = $('#famNome').value.trim(); if (!nome) return;
    st.membros.push({ id: 'm' + Date.now(), nome, papel: $('#famPapel').value, nivel: $('#famNivel').value });
    $('#famNome').value = ''; save(); render();
  };
  $('#famPost').onsubmit = (e) => {
    e.preventDefault(); const r = postarNoMural($('#famTexto').value);
    if (!r) return; $('#famTexto').value = ''; filtro = 'todas';
    $('#famAviso').textContent = r.repetida ? `Essa mensagem já estava no mural. Agora ela chegou ${r.post.vezes} vezes: sinal de que está circulando.` : 'Pronto! A Lina analisou e a família já pode ver e comentar.';
    render();
  };
  document.querySelectorAll('#famFiltros [data-f]').forEach((b) => (b.onclick = () => { filtro = b.dataset.f; renderMural(); }));
  $('#famReset').onclick = () => { st = exemplo(); save(); filtro = 'todas'; render(); };
  render();
}
