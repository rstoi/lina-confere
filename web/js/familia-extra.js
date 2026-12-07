// Família: importar conversa de grupo do WhatsApp e convidar pessoas por link.
import { importarArquivo } from './whatsapp-import.js';
import { postarNoMural, dadosConvite, definirNomeFamilia, entrarNaFamilia } from './familia.js';

const $ = (s) => document.querySelector(s);
const COR = { bad: ['m-vermelho', 'Golpe provável'], warn: ['m-laranja', 'Atenção'], neutral: ['m-cinza', 'Não confirmado'], ok: ['m-verde', 'Sem sinais'] };
const b64 = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const MOSTRAR = 200; // itens mostrados para escolher (grupo enorme ou arquivo feito para travar não derruba a tela)
const de64 = (s) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));

export function initFamiliaExtra({ combine, esc, showTab }) {
  // ----- importar -----
  let analise = null;
  const res = $('#waResultado');
  $('#waArquivo').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    res.innerHTML = '<p class="lina-hint h-info"><img src="img/lina-rosto.png" alt=""><span>Lendo a conversa aqui no seu aparelho…</span></p>';
    try { analise = await importarArquivo(f, combine); } catch (err) { res.innerHTML = `<p class="lina-hint h-warn"><img src="img/lina-rosto.png" alt=""><span>Não consegui ler: ${esc(err.message)}. Exporte de novo pelo WhatsApp (Mais → Exportar conversa).</span></p>`; return; }
    const r = analise.relevantes, n = (lv) => r.filter((x) => x.nivel === lv).length;
    res.innerHTML = `
      <div class="wa-resumo">
        <p><b>Grupo “${esc(analise.grupo)}”</b>: li <b>${analise.total}</b> mensagens de ${analise.participantes} participantes.</p>
        <ul class="wa-kpis">
          <li class="k-privado">🔒 <b>${analise.descartadas}</b> conversas pessoais <b>descartadas</b> (não foram guardadas)</li>
          <li class="k-bad">🔴 <b>${n('bad')}</b> golpe provável</li>
          <li class="k-warn">🟠 <b>${n('warn') + n('neutral')}</b> pedem atenção</li>
          <li>📎 <b>${r.filter((x) => x.tipo === 'arquivo').length}</b> arquivos de risco · 🔗 <b>${r.filter((x) => x.tipo === 'link').length}</b> links</li>
        </ul>
        <p class="small muted">Os nomes viraram “Participante 1, 2…”. CPF, cartões e e-mails aparecem ocultos. Nada saiu do seu aparelho.</p>
      </div>
      ${r.length ? `<p><b>Escolha o que registrar no histórico da família</b> (já deixei marcado o que importa):</p>
      <div class="wa-lista">${r.slice(0, MOSTRAR).map((x, i) => `<label class="wa-item ${COR[x.nivel][0]}"><input type="checkbox" data-i="${i}" ${x.nivel === 'ok' ? '' : 'checked'}>
        <span><span class="msg-cor">${COR[x.nivel][1]}</span> <span class="small">${esc(x.autor)}${x.data ? ' · ' + esc(x.data) : ''}</span><br>${esc(x.texto.slice(0, 220)).replace(/(https?):\/\//gi, '$1[:]//')}<br><span class="small"><b>Lina:</b> ${esc(x.titulo)}</span></span></label>`).join('')}</div>
      ${r.length > MOSTRAR ? `<p class="small muted">E mais <b>${r.length - MOSTRAR}</b> itens que não mostrei aqui. Se o grupo for grande, exporte um período menor.</p>` : ''}
      <button type="button" class="btn primary grande" id="waRegistrar">📥 Registrar no histórico da família</button>` : '<p>Boa notícia: não encontrei golpes, links suspeitos nem arquivos de risco nesta conversa.</p>'}`;
    const btn = $('#waRegistrar');
    if (btn) btn.onclick = () => {
      let novos = 0, rep = 0;
      res.querySelectorAll('input[data-i]:checked').forEach((cb) => {
        const x = analise.relevantes[+cb.dataset.i];
        const out = postarNoMural(x.texto, null, { origem: 'whatsapp', grupo: analise.grupo, autor: x.autor, data: x.data, ...(x.tipo === 'arquivo' ? { nivel: x.nivel, titulo: x.titulo } : {}) });
        if (out?.repetida) rep++; else if (out) novos++;
      });
      res.innerHTML = `<p class="lina-hint h-info"><img src="img/lina-rosto.png" alt=""><span>Pronto! Registrei <b>${novos}</b> mensagens no histórico da família${rep ? ` e marquei <b>${rep}</b> que já estavam lá como “circulando”` : ''}. O resto da conversa foi descartado.</span></p>`;
      $('#waArquivo').value = ''; analise = null;
      $('#famMural')?.scrollIntoView({ behavior: 'smooth' });
    };
  };

  // ----- convite por link -----
  const gerar = () => {
    if ($('#convNomeFamilia').value.trim()) definirNomeFamilia($('#convNomeFamilia').value);
    const d = dadosConvite();
    const url = location.origin + location.pathname + '?convite=' + b64(d) + '#familia';
    $('#convLink').value = url;
    const txt = `${d.c} convidou você para a ${d.f} no Lina Confere. Antes de clicar em link ou fazer Pix, a gente confere junto: ${url}`;
    $('#convWhats').href = 'https://wa.me/?text=' + encodeURIComponent(txt);
    $('#convPronto').hidden = false;
    return txt;
  };
  $('#convGerar').onclick = gerar;
  $('#convCopiar').onclick = async () => { const t = gerar(); try { await navigator.clipboard.writeText(t); $('#convMsg').textContent = 'Convite copiado. Cole no WhatsApp, SMS ou e-mail.'; } catch { $('#convLink').select(); $('#convMsg').textContent = 'Selecione o link acima e copie.'; } };
  $('#convCompartilhar').onclick = async () => { const t = gerar(); if (navigator.share) { try { await navigator.share({ title: 'Lina Confere', text: t }); } catch {} } else $('#convCopiar').click(); };

  // ----- chegou por um convite -----
  const q = new URLSearchParams(location.search).get('convite');
  if (q) {
    let conv = null; try { conv = de64(q); } catch {}
    const box = $('#convChegada');
    if (conv && box) {
      box.hidden = false;
      $('#convTitulo').textContent = `${conv.c || 'Alguém da família'} convidou você para a ${conv.f || 'família'}.`;
      $('#convMembros').textContent = (conv.m || []).map((m) => m[0]).join(', ');
      $('#convEntrar').onclick = () => {
        const nome = $('#convMeuNome').value.trim(); if (!nome) { $('#convMeuNome').focus(); return; }
        entrarNaFamilia(conv, nome, $('#convMeuPapel').value, $('#convMeuNivel').value);
        box.innerHTML = `<p class="lina-hint h-info"><img src="img/lina-rosto.png" alt=""><span>Boas-vindas, <b>${esc(nome)}</b>! Agora você faz parte da ${esc(conv.f || 'família')}. Quando receber algo estranho, traga para o mural.</span></p>`;
        history.replaceState(null, '', location.pathname + '#familia');
      };
      $('#convDepois').onclick = () => { box.hidden = true; history.replaceState(null, '', location.pathname + '#familia'); };
      showTab('familia');
    }
  }
}
