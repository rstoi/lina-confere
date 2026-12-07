// Dispara a próxima execução do job do gerente de produto (ciclos contínuos, sem agenda).
// Usa a identidade do próprio job (servidor de metadados do Cloud Run). Variáveis: PROJECT, REGION, JOB.
const { PROJECT, REGION, JOB } = process.env;
if (!PROJECT || !REGION || !JOB) { console.error('defina PROJECT, REGION e JOB'); process.exit(1); }
const h = { 'Metadata-Flavor': 'Google' };
const tok = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', { headers: h });
const { access_token } = await tok.json();
const r = await fetch(`https://run.googleapis.com/v2/projects/${PROJECT}/locations/${REGION}/jobs/${JOB}:run`, {
  method: 'POST', headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' }, body: '{}',
});
console.log('próximo ciclo:', r.status, r.ok ? 'disparado' : await r.text());
if (!r.ok) process.exit(1);
