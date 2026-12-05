// Teste de sobrecarga CONTROLADO, só contra a cópia local (127.0.0.1) do laboratório.
// Dispara N requisições de login com concorrência C e, ao mesmo tempo, mede quanto tempo
// uma requisição legítima de /health leva para responder.
import { start } from './app.mjs';

export async function loadtest(mode, { total = 2000, concurrency = 100, bodyKB = 32 } = {}) {
  const app = await start(mode);
  const body = JSON.stringify({ username: 'admin', password: 'x'.repeat(bodyKB * 1024) });
  const codes = {}; let sent = 0; const health = []; let stop = false;
  const t0 = Date.now();
  const probe = (async () => {
    while (!stop) {
      const s = performance.now();
      try { const r = await fetch(app.base + '/health'); await r.text(); health.push({ ms: performance.now() - s, ok: r.ok }); } catch { health.push({ ms: 5000, ok: false }); }
      await new Promise((r) => setTimeout(r, 50));
    }
  })();
  const worker = async () => {
    while (sent < total) {
      sent++;
      try { const r = await fetch(app.base + '/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body }); await r.arrayBuffer(); codes[r.status] = (codes[r.status] || 0) + 1; }
      catch { codes.erro = (codes.erro || 0) + 1; }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  stop = true; await probe;
  const dur = Date.now() - t0;
  const ms = health.map((h) => h.ms).sort((a, b) => a - b);
  const p = (q) => (ms.length ? Math.round(ms[Math.min(ms.length - 1, Math.floor(q * ms.length))]) : null);
  const alertas = app.alerts.length;
  await app.close();
  return { modo: mode, requisicoes: total, concorrencia: concurrency, corpo_kb: bodyKB, duracao_ms: dur, respostas: codes, health_mediana_ms: p(0.5), health_p95_ms: p(0.95), health_falhas: health.filter((h) => !h.ok).length, health_amostras: health.length, alertas_gerados: alertas };
}

if (process.argv[1]?.endsWith('loadtest.mjs')) {
  for (const m of ['vulneravel', 'corrigido']) console.log(await loadtest(m));
}
