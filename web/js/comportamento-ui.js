// Cartão "Seu relatório de segurança" (aba Rede Lina): consentimento, relatório semanal automático
// (você × coletivo × assistente), estratégia do dia do assistente e botões para continuar/interromper/pausar.
import { createTracker, simularAssistido, memoryStorage, rotulo, EVENTOS } from './comportamento.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COR = { usuario: '#0a8aa3', assistente: '#c75a1f' }; // par validado do projeto (scripts/validate_palette.js da skill dataviz)
const dataBR = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const TEND = { melhora: '▲ melhorou', piora: '▼ piorou', estavel: '■ estável', poucos_dados: '… poucos dados' };
const CLS = { melhora: 'b-baixo', piora: 'b-perigo', estavel: '', poucos_dados: '' };

let TR = null; // tracker real (localStorage do aparelho)
function tracker() {
  if (TR) return TR;
  let storage; try { storage = window.localStorage; storage.getItem('x'); } catch { storage = memoryStorage(); }
  TR = createTracker({ storage });
  return TR;
}

// gancho usado pelas outras telas: só registra se a pessoa consentiu (o tracker confere)
export function registrar(tipo, meta) { try { return tracker().record(tipo, meta); } catch { return false; } }

function grafico(serie, med) {
  const pts = serie.filter((p) => p.usuario != null || p.assistente != null);
  if (pts.length < 2) return '';
  const W = 520, H = 200, L = 40, R = 110, T = 12, B = 26;
  const x = (i) => L + (i * (W - L - R)) / (pts.length - 1), y = (v) => T + (1 - v / 100) * (H - T - B);
  const grid = [0, 50, 100].map((g) => `<line x1="${L}" x2="${W - R}" y1="${y(g)}" y2="${y(g)}" stroke="currentColor" stroke-opacity=".12"/><text x="${L - 6}" y="${y(g) + 4}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity=".65">${g}</text>`).join('');
  const xl = [0, pts.length - 1].map((i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="currentColor" fill-opacity=".65">${dataBR(pts[i].dia)}</text>`).join('');
  const linha = (k, nome) => {
    const ok = pts.map((p, i) => [i, p[k]]).filter(([, v]) => v != null); if (!ok.length) return '';
    const d = ok.map(([i, v], j) => `${j ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const dots = ok.map(([i, v]) => `<circle cx="${x(i)}" cy="${y(v)}" r="10" fill="transparent"><title>${dataBR(pts[i].dia)} · ${nome}: ${v}</title></circle>`).join('');
    const [li, lv] = ok[ok.length - 1];
    return `<path d="${d}" fill="none" stroke="${COR[k]}" stroke-width="2"/><circle cx="${x(li)}" cy="${y(lv)}" r="4.5" fill="${COR[k]}" stroke="var(--card)" stroke-width="2"/>${dots}<text x="${x(li) + 10}" y="${y(lv) + 4 + (k === 'assistente' ? 12 : 0)}" font-size="12" font-weight="700" fill="currentColor">${nome} ${lv}</text>`;
  };
  const medLine = `<line x1="${L}" x2="${W - R}" y1="${y(med)}" y2="${y(med)}" stroke="currentColor" stroke-opacity=".55" stroke-dasharray="4 4"/><text x="${W - R + 10}" y="${y(med) + 4}" font-size="11" fill="currentColor" fill-opacity=".75">Rede (mediana) ${med}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução diária: você, assistente e mediana da rede" style="width:100%;max-width:560px;height:auto;color:var(--ink)">${grid}${xl}${medLine}${linha('assistente', 'Assistente')}${linha('usuario', 'Você')}</svg>
  <div class="small" style="display:flex;gap:14px;flex-wrap:wrap;margin:4px 0 8px"><span><span style="display:inline-block;width:14px;height:3px;background:${COR.usuario};vertical-align:middle"></span> Você: atitudes seguras (média de 7 dias)</span><span><span style="display:inline-block;width:14px;height:3px;background:${COR.assistente};vertical-align:middle"></span> Assistente: alertas obedecidos, lembretes abertos, treinos feitos</span><span>- - - Rede (simulada)</span></div>`;
}

function textoParaBaixar(rel, exemplo) {
  const d = rel.diario || {};
  return [`Lina — relatório de segurança${exemplo ? ' (EXEMPLO SIMULADO)' : ''} — ${new Date(rel.geradoEm).toLocaleDateString('pt-BR')}`, '', rel.texto, '',
    `Você (últimos 7 dias): ${d.usuario?.ultimos7 ?? '—'} · tendência: ${TEND[d.usuario?.tipo] || '—'}`,
    `Assistente (últimos 7 dias): ${d.assistente?.ultimos7 ?? '—'} · tendência: ${TEND[d.assistente?.tipo] || '—'}`,
    `Rede (mediana, simulada): ${rel.medianaColetivo}`,
    d.estrategia ? `Estratégia do assistente: treino de ${rotulo(d.estrategia.foco)}, dica em ${rotulo(d.estrategia.formato)}, lembrete ${rotulo(d.estrategia.horario)}` : '',
    '', 'Gerado no seu aparelho. Só contém números e tipos de atitude, nenhuma mensagem.'].filter((x) => x !== null).join('\n');
}

function relatorioHTML(rel, est, exemplo) {
  const d = rel.diario || {};
  const chip = (t) => `<span class="badge ${CLS[t?.tipo] || ''}">${TEND[t?.tipo] || '—'}${t?.delta != null ? ` (${t.delta > 0 ? '+' : ''}${t.delta})` : ''}</span>`;
  return `<div class="verdict v-${rel.tendencia.tipo === 'piora' ? 'warn' : 'ok'}" style="grid-template-columns:80px 1fr"><img src="img/${rel.tendencia.tipo === 'piora' ? 'lina-explicando' : 'lina-comemorando'}.png" alt="" style="width:80px">
    <div><h3 style="margin:0">${exemplo ? 'Exemplo simulado — ' : ''}Relatório de ${new Date(rel.geradoEm).toLocaleDateString('pt-BR')}</h3><p style="font-size:1.05rem">${esc(rel.texto)}</p></div></div>
    <table><tr><th></th><th>Últimos 7 dias</th><th>Comparado com 7 dias antes</th></tr>
      <tr><td><b>Você</b></td><td>${d.usuario?.ultimos7 ?? rel.atual.valor ?? '—'}</td><td>${chip(d.usuario?.tipo ? d.usuario : rel.tendencia)}</td></tr>
      <tr><td><b>Assistente</b></td><td>${d.assistente?.ultimos7 ?? '—'}</td><td>${chip(d.assistente)}</td></tr>
      <tr><td><b>Rede</b> <span class="small muted">(simulada)</span></td><td>${rel.medianaColetivo} (mediana)</td><td><span class="small">+${rel.variacaoColetivo}/semana</span></td></tr></table>
    ${grafico(d.serie || [], rel.medianaColetivo)}
    ${est ? `<p class="small"><b>O que o assistente está fazendo por você:</b> treino focado em <b>${esc(rotulo(est.foco))}</b>, dicas em <b>${esc(rotulo(est.formato))}</b>, lembrete <b>${esc(rotulo(est.horario))}</b>.</p>` : ''}
    ${(d.mudancas || []).length ? `<details><summary>Por que o assistente mudou (últimos ajustes)</summary><ul class="small">${d.mudancas.map((x) => `<li>${dataBR(x.dia)}: ${esc(x.m)}</li>`).join('')}</ul></details>` : ''}`;
}

function render(el, aviso = '') {
  const tr = tracker(); const c = tr.state.consent;
  const algumConsent = c.reports === true || c.aprendizado === true;
  let corpo = '';
  if (!algumConsent && c.reports == null && c.aprendizado == null) {
    corpo = `<p>Quer que a Lina acompanhe <b>as suas atitudes</b> (conferir antes de clicar, parar depois de um alerta, acertar os treinos) e mande um <b>relatório toda semana</b> comparando com a média da rede? O assistente também se avalia todo dia e ajusta os treinos para você.</p>
      <p class="small">Fica tudo no seu aparelho. Guardamos só o <b>tipo</b> da atitude e a data, nunca a mensagem, o link ou o número. Você pode interromper quando quiser.</p>
      <div class="actions"><button class="btn primary" data-c="ativar">Sim, quero acompanhar</button><button class="btn" data-c="recusar">Agora não</button></div>`;
  } else {
    const rel = tr.state.relatorios.at(-1) || null;
    const est = tr.aprendendo() ? tr.estrategia() : null;
    corpo = `${aviso}
      <p>${tr.ativo() ? '<span class="badge b-baixo">● Recebendo relatório semanal</span>' : '<span class="badge b-atencao">● Relatórios interrompidos</span>'}
         ${tr.aprendendo() ? '<span class="badge b-baixo">● Aprendizado diário ativo</span>' : '<span class="badge b-atencao">● Aprendizado diário pausado</span>'}
         <span class="small muted">A proteção da Lina (conferir links e mensagens) continua sempre, mesmo com tudo pausado.</span></p>
      ${rel ? relatorioHTML(rel, est, false) : `<p class="small">${tr.ativo() ? `O primeiro relatório chega 7 dias depois de ativar. Até agora: ${tr.state.eventos.filter((e) => EVENTOS[e.tipo]?.peso).length} atitudes registradas.` : ''}</p>${est ? `<p class="small"><b>Estratégia de hoje:</b> treino de ${esc(rotulo(est.foco))}, dica em ${esc(rotulo(est.formato))}, lembrete ${esc(rotulo(est.horario))}.</p>` : ''}`}
      <div class="actions">
        ${tr.ativo() ? '<button class="btn" data-c="continuar" aria-pressed="true">✓ Continuar recebendo</button><button class="btn" data-c="interromper">Interromper relatórios</button>' : '<button class="btn primary" data-c="continuar">Voltar a receber relatórios</button>'}
        ${tr.aprendendo() ? '<button class="btn small" data-c="pausar">Pausar aprendizado diário</button>' : '<button class="btn small" data-c="retomar">Retomar aprendizado diário</button>'}
        ${rel ? '<button class="btn small" data-c="baixar">⬇ Baixar relatório</button><button class="btn small" data-c="compartilhar">📤 Mandar para um familiar de confiança</button>' : ''}
        <button class="btn small" data-c="apagar">Apagar meu histórico</button>
      </div>`;
  }
  el.innerHTML = `${corpo}
    <details style="margin-top:12px"><summary>Ver um exemplo com 30 dias simulados</summary><div data-ex></div></details>
    <p class="small muted">A comparação com a rede usa, nesta demonstração, uma distribuição <b>simulada</b> de 300 pessoas sintéticas (perfis cauteloso, médio, distraído e impulsivo). Numa rede real seriam só médias anônimas publicadas pela rede, nunca dados de outra pessoa.</p>`;

  const act = {
    ativar: () => { tr.setReports(true); tr.setAprendizado(true); render(el); },
    recusar: () => { tr.setReports(false); tr.setAprendizado(false); render(el, ''); },
    continuar: () => { tr.setReports(true); render(el); },
    interromper: () => { tr.setReports(false); render(el, '<p class="small">Pronto: você não vai mais receber relatórios. Pode voltar quando quiser.</p>'); },
    pausar: () => { tr.setAprendizado(false); render(el); },
    retomar: () => { tr.setAprendizado(true); render(el); },
    apagar: () => { tr.apagarHistorico(); render(el, '<p class="small">Histórico apagado deste aparelho.</p>'); },
    baixar: () => { const rel = tr.state.relatorios.at(-1); if (!rel) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([textoParaBaixar(rel)], { type: 'text/plain' })); a.download = 'relatorio-lina.txt'; a.click(); },
    compartilhar: async () => { const rel = tr.state.relatorios.at(-1); if (!rel) return; const txt = textoParaBaixar(rel); if (navigator.share) { try { await navigator.share({ title: 'Meu relatório da Lina', text: txt }); } catch {} } else { await navigator.clipboard?.writeText(txt); render(el, '<p class="small">Relatório copiado. Cole na conversa com seu familiar.</p>'); } },
  };
  el.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => act[b.dataset.c]?.()));
  const ex = el.querySelector('details [data-ex]');
  el.querySelector('details').addEventListener('toggle', (e) => { if (e.target.open && !ex.innerHTML) ex.innerHTML = exemplo(); }, { once: false });
}

// exemplo isolado (memória, não toca nos dados da pessoa): 30 dias de uma pessoa que prefere áudio, abre lembrete à noite e erra golpe do romance
function exemplo() {
  const clock = { t: Date.UTC(2026, 10, 2, 12) };
  const tr = createTracker({ now: () => clock.t });
  tr.setReports(true); tr.setAprendizado(true);
  simularAssistido(tr, clock, { dias: 30, seed: 1, prefFormato: 'audio', prefHorario: 'noite', temaFraco: 'romance' });
  const rel = tr.relatorioAgora();
  return relatorioHTML(rel, tr.estrategia(), true) + `<p class="small muted">Pessoa sintética: prefere dicas em áudio, abre lembretes à noite e começa errando o golpe do romance. O assistente descobriu isso sozinho testando e medindo.</p>`;
}

// chamado ao abrir o app: roda o ciclo diário e entrega o relatório semanal se o período venceu (relatório automático)
export function initComportamento(el) {
  const tr = tracker();
  tr.cicloDiario();
  const novo = tr.maybeReport();
  const aviso = novo ? '<p class="badge b-baixo" role="status" style="font-size:1rem">🔔 Seu relatório desta semana chegou!</p>' : '';
  render(el, aviso);
  if (novo && !document.getElementById('linaRelToast')) {
    const t = document.createElement('div'); t.id = 'linaRelToast'; t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:50;background:var(--card);color:var(--ink);border:2px solid var(--petroleo);border-radius:12px;padding:12px 14px;max-width:320px;box-shadow:0 4px 18px rgba(0,0,0,.18)';
    t.innerHTML = `<b>🔔 Seu relatório de segurança chegou.</b><br><span class="small">${esc(novo.tendencia.tipo === 'melhora' ? 'Você melhorou nesta semana!' : novo.tendencia.tipo === 'piora' ? 'Vale dar uma olhada: houve piora.' : 'Veja como foi a sua semana.')}</span><div class="actions" style="margin-top:8px"><a class="btn small" href="#rede" data-go>Ver</a><button class="btn small" data-x>Fechar</button></div>`;
    document.body.appendChild(t);
    t.querySelector('[data-x]').onclick = () => t.remove();
    t.querySelector('[data-go]').onclick = () => { t.remove(); document.querySelector('.tabs button[data-tab="rede"]')?.click(); el.scrollIntoView({ behavior: 'smooth' }); };
  }
}
