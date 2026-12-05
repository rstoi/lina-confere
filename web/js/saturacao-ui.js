// Seção "Aprimoramento até a saturação" (aba 5): lê web/data/saturacao/*.json e mostra as rodadas de cada frente.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (v) => (v == null || isNaN(v) ? '—' : (100 * v).toFixed(1).replace('.', ',') + '%');
const COR = { det: '#0a8aa3', fp: '#c75a1f' }; // validados (scripts/validate_palette.js da skill dataviz): CVD ΔE 17,7
const FRENTES = [
  ['mensagens', 'Mensagens de golpe × mensagens legítimas'],
  ['identificadores', 'Links, carteiras, telefones e perfis imitadores × jeitos reais de digitar o oficial'],
  ['transacoes', 'Transações de golpe na carteira × transações legítimas'],
  ['laboratorio', 'Invasores × usuários legítimos no sistema que grava na blockchain'],
  ['honeypot', 'Honeypot: iscas × atacantes e usuários legítimos'],
];

function serie(d) {
  const pts = [];
  (d.rodadas || []).forEach((r, i) => {
    if (i === 0 && r.antes) pts.push({ x: 'início', det: r.antes.deteccao, fp: r.antes.alarmeFalso });
    pts.push({ x: 'R' + r.rodada, det: r.depois?.deteccao, fp: r.depois?.alarmeFalso });
  });
  return pts;
}

function chart(pts, titulo) {
  const W = 520, H = 220, L = 44, R = 96, T = 14, B = 30;
  const n = pts.length; if (n < 2) return '';
  const x = (i) => L + (i * (W - L - R)) / (n - 1);
  const y = (v) => T + (1 - v) * (H - T - B);
  const grid = [0, 0.25, 0.5, 0.75, 1].map((g) => `<line x1="${L}" x2="${W - R}" y1="${y(g)}" y2="${y(g)}" stroke="currentColor" stroke-opacity=".12"/><text x="${L - 6}" y="${y(g) + 4}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity=".65">${g * 100}%</text>`).join('');
  const xl = pts.map((p, i) => `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" font-size="11" fill="currentColor" fill-opacity=".65">${esc(p.x)}</text>`).join('');
  const line = (k) => {
    const ok = pts.map((p, i) => [i, p[k]]).filter(([, v]) => v != null && !isNaN(v));
    const d = ok.map(([i, v], j) => `${j ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const dots = ok.map(([i, v]) => `<circle cx="${x(i)}" cy="${y(v)}" r="4.5" fill="${COR[k]}" stroke="var(--card)" stroke-width="2"><title>${esc(pts[i].x)} · ${k === 'det' ? 'detecção' : 'alarme falso'}: ${pct(v)}</title></circle><circle cx="${x(i)}" cy="${y(v)}" r="12" fill="transparent"><title>${esc(pts[i].x)} · ${k === 'det' ? 'detecção' : 'alarme falso'}: ${pct(v)}</title></circle>`).join('');
    const [li, lv] = ok[ok.length - 1] || [];
    const lab = li != null ? `<text x="${x(li) + 10}" y="${y(lv) + 4}" font-size="12" font-weight="700" fill="currentColor">${k === 'det' ? 'Detecção' : 'Alarme falso'} ${pct(lv)}</text>` : '';
    return `<path d="${d}" fill="none" stroke="${COR[k]}" stroke-width="2"/>${dots}${lab}`;
  };
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titulo)}: detecção e alarme falso por rodada" style="width:100%;max-width:560px;height:auto;color:var(--ink)">${grid}${xl}${line('fp')}${line('det')}</svg>
  <div class="small" style="display:flex;gap:14px;margin:4px 0 8px"><span><span style="display:inline-block;width:14px;height:3px;background:${COR.det};vertical-align:middle"></span> Detecção (lote reservado)</span><span><span style="display:inline-block;width:14px;height:3px;background:${COR.fp};vertical-align:middle"></span> Alarme falso</span></div>`;
}

export async function initSaturacao(el) {
  const blocos = [];
  for (const [id, titulo] of FRENTES) {
    let d; try { const r = await fetch(`data/saturacao/${id}.json`, { cache: 'no-store' }); if (!r.ok) continue; d = await r.json(); } catch { continue; }
    const pts = serie(d); const last = d.rodadas?.[d.rodadas.length - 1];
    blocos.push(`<div class="card"><h3>${esc(titulo)}</h3>
      <p class="small">${esc(d.estrategia || '')}</p>
      <p class="small"><b>${(d.perfisAtacante || []).length}</b> perfis de atacante · <b>${(d.perfisUsuario || []).length}</b> perfis de usuário · <b>${(d.rodadas || []).length}</b> rodadas · saturou na rodada <b>${esc(d.saturouNaRodada ?? '—')}</b> · final: detecção <b>${pct(last?.depois?.deteccao)}</b>, alarme falso <b>${pct(last?.depois?.alarmeFalso)}</b></p>
      ${chart(pts, titulo)}
      <details><summary>Rodadas, perfis e limites</summary>
        <table><tr><th>Rodada</th><th>Semente</th><th>Casos</th><th>Detecção antes → depois</th><th>Alarme falso antes → depois</th><th>O que mudou</th></tr>
        ${(d.rodadas || []).map((r) => `<tr><td>${r.rodada}</td><td>${esc(r.semente)}</td><td>${esc(r.n)}</td><td>${pct(r.antes?.deteccao)} → <b>${pct(r.depois?.deteccao)}</b></td><td>${pct(r.antes?.alarmeFalso)} → <b>${pct(r.depois?.alarmeFalso)}</b></td><td class="small">${(r.mudancas || []).map(esc).join('<br>')}</td></tr>`).join('')}</table>
        <p class="small"><b>Atacantes:</b> ${(d.perfisAtacante || []).map((p) => esc(p.descricao || p.id)).join(' · ')}</p>
        <p class="small"><b>Usuários:</b> ${(d.perfisUsuario || []).map((p) => esc(p.descricao || p.id)).join(' · ')}</p>
        ${(d.limitesConhecidos || []).length ? `<p class="small"><b>Limites conhecidos:</b></p><ul class="small">${d.limitesConhecidos.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      </details></div>`);
  }
  // intervalos de confiança e precisão esperada em uso real (melhoria de 05/12)
  try {
    const r = await fetch('data/saturacao/metricas-ic.json', { cache: 'no-store' });
    if (r.ok) {
      const m = await r.json(); const ic = (x) => (x && x[0] != null ? pct(x[0]) + '–' + pct(x[1]) : '—');
      const ag = m.agregadoOutrosAutores?.padrao;
      blocos.unshift(`<div class="card"><h3>Quanto confiar nos números (intervalo de 95% e uso real)</h3>
        <p class="small">Cada número vem com seu intervalo de confiança de 95%. Mostramos também a <b>precisão esperada em uso real</b>: de cada 100 alertas vermelhos, quantos seriam golpe de verdade se 1% das mensagens recebidas fossem golpe. Conjuntos usados no treino do modelo aparecem marcados e ficam fora do agregado.</p>
        ${ag ? `<p><b>Mensagens de outros autores nunca usadas no treino (${esc((m.agregadoInclui || []).join(', '))}):</b> proteção ${pct(ag.protecao)} (${ic(ag.protecaoIC)}), alarme falso ${pct(ag.alarmeFalso)} (${ic(ag.alarmeFalsoIC)}), precisão em uso real ${pct(ag.ppv1)} a 1% de golpes.</p>` : ''}
        <details><summary>Por conjunto</summary><table><tr><th>Conjunto</th><th>Origem</th><th>Proteção (IC 95%)</th><th>Alarme falso (IC 95%)</th><th>Precisão a 1%</th></tr>
        ${(m.conjuntos || []).map((c) => `<tr><td>${esc(c.conjunto)}${c.usadoNoTreino ? ' <span class="small">(treino)</span>' : ''}</td><td class="small">${esc(c.origem)}</td><td>${pct(c.padrao.protecao)} (${ic(c.padrao.protecaoIC)})</td><td>${pct(c.padrao.alarmeFalso)} (${ic(c.padrao.alarmeFalsoIC)})</td><td>${pct(c.padrao.ppv1)}</td></tr>`).join('')}</table></details></div>`);
    }
  } catch {}
  if (!blocos.length) return;
  const sec = document.createElement('section');
  sec.innerHTML = `<h2 style="margin-top:28px;color:var(--petroleo-2)">Aprimoramento até a saturação</h2>
    <p>Quatro frentes trabalharam ao mesmo tempo. Em cada rodada, <b>atacantes sintéticos</b> (perfis de golpista ou invasor com técnicas de evasão) e <b>usuários sintéticos</b> (pessoas reais com comportamentos variados) testaram a Lina. Os erros de um lote de treino viraram correções gerais, medidas sempre num lote <b>reservado e inédito</b>. Paramos quando novas rodadas deixaram de trazer ganho. <a href="https://github.com/rstoi/lina-confere/blob/main/docs/SATURACAO.md">Protocolo</a>.</p>${blocos.join('')}`;
  el.appendChild(sec);
}
