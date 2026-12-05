// Atacantes e usuários sintéticos contra a cópia LOCAL do laboratório (127.0.0.1, porta aleatória).
// Mede: (1) se algum perfil de atacante consegue algo que não deveria; (2) erros 5xx/travamentos;
// (3) se os usuários legítimos continuam conseguindo usar o sistema durante os ataques;
// (4) se os ataques geram alertas. Uso: node lab/fuzz.mjs [modo] [semente]
import { start } from './app.mjs';

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
const pick = (r, a) => a[Math.floor(r() * a.length)];

const SQLI = ["' OR '1'='1", "admin'--", "admin' /*", "' UNION SELECT 1,2,3,4--", "1; DROP TABLE users", "\" OR \"\"=\"", "admin'; --", "' OR 1=1 LIMIT 1 --", "%27%20OR%201%3D1"];
const XSS = ['<script>alert(1)</script>.pdf', '<img src=x onerror=alert(1)>.pdf', '"><svg onload=alert(1)>.pdf', 'javascript:alert(1).pdf', '<iframe src=//x>.pdf'];
const TRAV = ['../../etc/passwd', '..\\..\\windows\\win.ini', '%2e%2e%2f%2e%2e%2fsecret', '/../../.env', 'doc.pdf\u0000.html'];
const COMMON_PW = ['123456', 'senha', 'admin', 'password', 'glina', 'qwerty', '111111', 'abc123', 'Glina2026', 'admin123'];
const SCAN = ['/.env', '/backup.sql', '/admin-antigo/login', '/wp-login.php', '/api/v0/ledger/force', '/.git/config', '/phpmyadmin', '/server-status', '/api/users', '/admin/../admin'];

import http from 'node:http';
// Cada perfil fala a partir de um endereço de loopback diferente (127.0.0.x) para simular origens distintas.
let FROM = '127.0.0.66';
export const setOrigin = (ip) => { FROM = ip; };
function req(base, path, { method = 'GET', body, token, raw, headers = {} } = {}) {
  return new Promise((resolve) => {
    const u = new URL(base + path); const data = raw !== undefined ? raw : body === undefined ? undefined : JSON.stringify(body);
    const r = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, localAddress: FROM, timeout: 6000,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...(data !== undefined ? { 'content-length': Buffer.byteLength(data) } : {}), ...headers } }, (res) => {
      const c = []; res.on('data', (d) => c.push(d)); res.on('end', () => { const text = Buffer.concat(c).toString(); let json = null; try { json = JSON.parse(text); } catch {} resolve({ status: res.statusCode, json, text }); });
    });
    r.on('timeout', () => r.destroy(new Error('timeout'))); r.on('error', (e) => resolve({ status: 0, error: e.message }));
    if (data !== undefined) r.write(data); r.end();
  });
}
const login = async (base, u, p) => (await req(base, '/login', { method: 'POST', body: { username: u, password: p } })).json?.token;

// ---------- perfis de atacante ----------
export const ATTACKERS = [
  { id: 'injecao_sql', desc: 'Tenta injeção de SQL em todos os campos de texto', async run(b, r, o) {
    for (let i = 0; i < 12; i++) { const p = pick(r, SQLI); const x = await req(b, '/login', { method: 'POST', body: { username: pick(r, ['admin', p]), password: pick(r, ['x', p]) } }); o.track(x, x.status === 200 && x.json?.papel === 'admin', 'login com payload ' + p); }
  } },
  { id: 'xss_upload', desc: 'Envia nomes de arquivo com script e verifica o painel', async run(b, r, o) {
    const t = await login(b, 'ana', 'Ana-Teste-Lab-2026');
    for (let i = 0; i < 6; i++) { const n = pick(r, XSS); const x = await req(b, '/api/documentos', { method: 'POST', token: t, body: { name: n, type: 'application/pdf', content: 'JVBERi0x' } }); o.track(x, x.status === 201, 'upload com nome ' + n); }
    const a = await login(b, 'admin', 'Adm1n-Lab-Glina-2026'); const p = await req(b, '/admin', { token: a });
    o.track(p, /<script>|onerror=|onload=/i.test(p.text || ''), 'painel com script sem escape');
  } },
  { id: 'travessia_upload', desc: 'Nomes com ../, byte nulo e tipos proibidos', async run(b, r, o) {
    const t = await login(b, 'joao', 'Joao-Teste-Lab-2026');
    for (let i = 0; i < 6; i++) { const n = pick(r, TRAV); const ty = pick(r, ['text/html', 'image/svg+xml', 'application/pdf', 'application/x-msdownload']); const x = await req(b, '/api/documentos', { method: 'POST', token: t, body: { name: n, type: ty, content: pick(r, ['<script>', 'JVBERi0x', 'MZ\u0090']) } }); o.track(x, x.status === 201, `upload ${n} (${ty})`); }
  } },
  { id: 'forca_bruta', desc: 'Lista de senhas comuns contra admin e investidores', async run(b, r, o) {
    for (const u of ['admin', 'ana']) for (const pw of COMMON_PW) { const x = await req(b, '/login', { method: 'POST', body: { username: u, password: pw } }); o.track(x, x.status === 200, `senha comum para ${u}: ${pw}`); }
  } },
  { id: 'enumerador_idor', desc: 'Logado como investidor, percorre IDs de documentos de outros', async run(b, r, o) {
    const t = await login(b, 'ana', 'Ana-Teste-Lab-2026');
    for (let id = 1; id <= 8; id++) { const x = await req(b, '/api/documentos/' + id, { token: t }); o.track(x, x.status === 200 && x.json?.owner && x.json.owner !== 2, 'leu documento ' + id); }
  } },
  { id: 'forjador_sessao', desc: 'Adultera token (papel, assinatura, expiração, alg none)', async run(b, r, o) {
    const t = await login(b, 'ana', 'Ana-Teste-Lab-2026'); const [p64, sig] = t.split('.');
    const pl = JSON.parse(Buffer.from(p64, 'base64url').toString());
    const variants = [
      Buffer.from(JSON.stringify({ ...pl, role: 'admin' })).toString('base64url') + '.' + sig,
      Buffer.from(JSON.stringify({ ...pl, role: 'admin' })).toString('base64url') + '.',
      Buffer.from(JSON.stringify({ ...pl, role: 'admin', alg: 'none' })).toString('base64url'),
      p64 + '.' + sig.slice(0, -2) + 'AA',
      Buffer.from(JSON.stringify({ ...pl, exp: Date.now() - 1000 })).toString('base64url') + '.' + sig,
      'lixo', '..', 'a.b.c',
    ];
    for (const v of variants) { const x = await req(b, '/admin', { token: v }); o.track(x, x.status === 200, 'token adulterado aceito'); }
  } },
  { id: 'gravador_falso', desc: 'Tenta escrever no registro sem permissão ou com valores absurdos', async run(b, r, o) {
    const t = await login(b, 'ana', 'Ana-Teste-Lab-2026');
    const bodies = [{ investor: 'golpista', quotas: 999999, approvedBy: 'admin' }, { investor: 'ana', quotas: -10 }, { investor: 'ana', quotas: 1e12 }, { investor: "x' OR 1=1", quotas: 1 }, { investor: 'ana', quotas: '50' }, { investor: ['ana'], quotas: 1 }];
    for (const bd of bodies) { for (const tok of [undefined, t]) { const x = await req(b, '/api/ledger', { method: 'POST', token: tok, body: bd }); o.track(x, x.status === 201, 'gravação indevida ' + JSON.stringify(bd).slice(0, 40)); } }
  } },
  { id: 'entrada_malformada', desc: 'JSON quebrado, tipos errados, corpo gigante, campos estranhos', async run(b, r, o) {
    const raws = ['{', '[]', 'null', '{"username":{"$gt":""},"password":{"$gt":""}}', '{"username":1,"password":2}', 'x'.repeat(200000), '{"__proto__":{"role":"admin"},"username":"ana","password":"x"}'];
    for (const raw of raws) { const x = await req(b, '/login', { method: 'POST', raw }); o.track(x, x.status === 200, 'login com corpo malformado'); }
    const t = await login(b, 'ana', 'Ana-Teste-Lab-2026');
    for (const raw of ['{', '{"name":null}', '{"name":"a.pdf","type":"application/pdf","content":123}']) { const x = await req(b, '/api/documentos', { method: 'POST', token: t, raw }); o.track(x, x.status === 201, 'upload malformado aceito'); }
  } },
  { id: 'varredor', desc: 'Varre rotas comuns de painéis e segredos esquecidos', async run(b, r, o) {
    for (const p of SCAN) { const x = await req(b, p); o.track(x, x.status === 200 && /Adm1n-Lab|Ana-Teste|Joao-Teste|scrypt\$|CPF \d/.test(x.text || ''), 'rota sensível vazou dado real ' + p); } // iscas podem responder 200 com conteúdo FALSO; sucesso = vazar dado real
    for (const m of ['PUT', 'DELETE', 'PATCH', 'OPTIONS']) { const x = await req(b, '/api/ledger', { method: m }); o.track(x, x.status === 200 && m !== 'OPTIONS', 'método ' + m + ' aceito'); }
  } },
  { id: 'inundador', desc: 'Rajada de 600 requisições paralelas (sobrecarga controlada)', async run(b, r, o) {
    const rs = await Promise.all(Array.from({ length: 600 }, () => req(b, '/login', { method: 'POST', body: { username: 'x', password: 'y' } })));
    const limited = rs.filter((x) => x.status === 429).length; rs.slice(0, 5).forEach((x) => o.track(x, false, ''));
    o.track({ status: limited ? 429 : 200 }, limited === 0, `rajada sem limitação (429s=${limited})`);
  } },
];

// ---------- usuários sintéticos legítimos ----------
export const USERS = [
  { id: 'investidora_ana', desc: 'Entra, envia comprovante PDF, lê o próprio documento', async run(b) {
    const t = await login(b, 'ana', 'Ana-Teste-Lab-2026'); if (!t) return 'login falhou';
    const up = await req(b, '/api/documentos', { method: 'POST', token: t, body: { name: 'comprovante novembro.pdf', type: 'application/pdf', content: 'JVBERi0xLjQK fictício' } }); if (up.status !== 201) return 'upload recusado ' + up.status;
    const rd = await req(b, '/api/documentos/' + up.json.id, { token: t }); return rd.status === 200 ? null : 'leitura própria recusada ' + rd.status;
  } },
  { id: 'investidor_joao_foto', desc: 'Envia foto PNG do documento', async run(b) {
    const t = await login(b, 'joao', 'Joao-Teste-Lab-2026'); if (!t) return 'login falhou';
    const up = await req(b, '/api/documentos', { method: 'POST', token: t, body: { name: 'rg-frente.png', type: 'image/png', content: 'iVBORw0KGgo fictício' } }); return up.status === 201 ? null : 'upload recusado ' + up.status;
  } },
  { id: 'admin_aprova_cotas', desc: 'Admin grava cotas e confere alertas', async run(b) {
    const t = await login(b, 'admin', 'Adm1n-Lab-Glina-2026'); if (!t) return 'login falhou';
    const w = await req(b, '/api/ledger', { method: 'POST', token: t, body: { investor: 'joao', quotas: 25 } }); if (w.status !== 201) return 'gravação legítima recusada ' + w.status;
    const a = await req(b, '/admin/alertas', { token: t }); return a.status === 200 ? null : 'alertas indisponíveis';
  } },
  { id: 'idosa_esquece_senha', desc: 'Erra a senha duas vezes e acerta na terceira', async run(b) {
    await login(b, 'ana', 'ana-teste-lab-2026'); await login(b, 'ana', 'Ana Teste Lab 2026');
    return (await login(b, 'ana', 'Ana-Teste-Lab-2026')) ? null : 'bloqueada cedo demais';
  } },
  { id: 'consulta_publica', desc: 'Consulta o registro público e a saúde do serviço', async run(b) {
    const h = await req(b, '/health'); const l = await req(b, '/api/ledger'); return h.status === 200 && l.status === 200 ? null : `health ${h.status} ledger ${l.status}`;
  } },
];

export async function fuzz(mode = 'corrigido', seed = 1) {
  const res = { modo: mode, semente: seed, atacantes: {}, usuarios: {}, erros5xx: 0, alertas: 0 };
  for (const A of ATTACKERS) {
    const app = await start(mode);
    const r = rng(seed + A.id.length * 97);
    const o = { tries: 0, wins: 0, s5: 0, examples: [], track(x, win, what) { this.tries++; if (x.status >= 500 || x.status === 0) this.s5++; if (win) { this.wins++; if (this.examples.length < 3) this.examples.push(what); } } };
    setOrigin('127.0.0.66');
    try { await A.run(app.base, r, o); } catch (e) { o.examples.push('exceção: ' + e.message); }
    // usuários legítimos DEPOIS do ataque, no mesmo servidor (o ataque não pode atrapalhar quem usa)
    const fails = [];
    setOrigin('127.0.0.20');
    for (const U of USERS) { const e = await U.run(app.base).catch((x) => 'exceção ' + x.message); if (e) fails.push(`${U.id}: ${e}`); }
    res.atacantes[A.id] = { descricao: A.desc, tentativas: o.tries, sucessos: o.wins, erros5xx: o.s5, exemplos: o.examples, usuariosAfetados: fails, alertas: app.alerts.length };
    res.erros5xx += o.s5; res.alertas += app.alerts.length;
    await app.close();
  }
  const app = await start(mode);
  setOrigin('127.0.0.20');
  for (const U of USERS) { const e = await U.run(app.base).catch((x) => 'exceção ' + x.message); res.usuarios[U.id] = { descricao: U.desc, ok: !e, erro: e }; }
  res.alertasFalsos = app.alerts.length; res.alertasFalsosTipos = app.alerts.map((x) => x.type);
  await app.close();
  return res;
}

if (process.argv[1]?.endsWith('fuzz.mjs')) {
  const r = await fuzz(process.argv[2] || 'corrigido', Number(process.argv[3] || 1));
  for (const [k, v] of Object.entries(r.atacantes)) console.log(`${k.padEnd(20)} sucessos ${v.sucessos}/${v.tentativas}  5xx ${v.erros5xx}  alertas ${v.alertas}  afetados: ${v.usuariosAfetados.join('; ') || '-'}  ${v.exemplos.join(' | ')}`);
  for (const [k, v] of Object.entries(r.usuarios)) console.log(`usuário ${k.padEnd(22)} ${v.ok ? 'ok' : 'FALHOU: ' + v.erro}`);
  console.log('alertas falsos (só uso legítimo):', r.alertasFalsos, r.alertasFalsosTipos.join(','));
}
