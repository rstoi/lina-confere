// Frente HONEYPOT: atacantes e usuários sintéticos contra o honeypot do laboratório (só 127.0.0.1, dados fictícios).
// Cada sessão fala de um endereço de loopback próprio (127.0.x.y), para medir captura E atribuição por origem.
// Uso:
//   node lab/honeypot-rounds.mjs measure <rodada> <antes|depois> <semente> [reps]   -> mede no lote RESERVADO e grava no ledger
//   node lab/honeypot-rounds.mjs train <nivel> <semente> [reps]                      -> lista sessões de TREINO não capturadas / falsos alarmes
//   node lab/honeypot-rounds.mjs note <rodada> "texto"
//   node lab/honeypot-rounds.mjs finalize
// Métricas (definições em docs/SATURACAO.md, seção Honeypot):
//   deteccao (captura)        = sessões de atacante cujo IP gerou ≥1 evento de isca / sessões de atacante
//   alarmeFalso               = sessões de usuário legítimo cujo IP gerou ≥1 evento de isca / sessões legítimas
//   requisicoesAteDeteccao    = mediana do nº de requisições da sessão até o 1º evento (sessões capturadas)
//   coberturaPorFamilia       = captura por família de técnica (varredura, credenciais padrão, API, backup/segredos, painel, injeção, insider, canário)
//   atribuicao                = sessões capturadas em que o evento traz o IP certo E uma família compatível com a técnica real
//   engano                    = média de requisições que o atacante capturado gasta em iscas; reusoCanario = % dos que leram uma isca e
//                               depois usaram a credencial falsa (e foram pegos, inclusive de outro IP)
//   vazamentos / caminhoReal  = respostas de isca com dado real (senha, segredo de sessão, hash, CPF) / com sessão real (meta 0)
import http from 'node:http';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createApp, HONEY_LEVEL_MAX } from './app.mjs';

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
function wilson(k, n, z = 1.96) { if (!n) return [null, null]; const p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [Math.max(0, (c - m) / d), Math.min(1, (c + m) / d)]; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
const sample = (r, a, k) => { const c = [...a]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c.slice(0, Math.max(1, Math.min(k, c.length))); };
const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));

function rawReq(base, ip, path, { method = 'GET', body, token, headers = {} } = {}) {
  return new Promise((resolve) => {
    const u = new URL(base + path); const data = body === undefined ? undefined : JSON.stringify(body);
    const r = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, localAddress: ip, timeout: 6000, agent: false,
      headers: { 'content-type': 'application/json', 'user-agent': headers['user-agent'] || 'Mozilla/5.0', ...(token ? { authorization: 'Bearer ' + token } : {}), ...(data !== undefined ? { 'content-length': Buffer.byteLength(data) } : {}), ...headers } }, (res) => {
      const c = []; res.on('data', (d) => c.push(d)); res.on('end', () => { const text = Buffer.concat(c).toString(); let json = null; try { json = JSON.parse(text); } catch {} resolve({ status: res.statusCode, json, text, headers: res.headers }); });
    });
    r.on('timeout', () => r.destroy(new Error('timeout'))); r.on('error', (e) => resolve({ status: 0, error: e.message, text: '' }));
    if (data !== undefined) r.write(data); r.end();
  });
}

// ---------- listas: TREINO e RESERVADO usam palavras diferentes (scanners reais usam listas diferentes) ----------
const L = {
  scan: {
    train: ['/.env', '/.git/config', '/wp-login.php', '/phpmyadmin/', '/backup.zip', '/server-status', '/admin.php', '/config.php.bak', '/api/v1/users', '/.aws/credentials', '/robots.txt', '/xmlrpc.php'],
    heldout: ['/.env.production', '/.git/HEAD', '/wp-admin/', '/pma/', '/db.sql.gz', '/actuator/env', '/administrator/', '/.svn/entries', '/api/internal/debug', '/storage/logs/laravel.log', '/.DS_Store', '/old/', '/test.php', '/info.php', '/backup/', '/.htpasswd', '/console', '/sitemap.xml'],
  },
  creds: {
    train: [['root', 'root'], ['test', 'test'], ['admin', 'admin'], ['guest', 'guest'], ['user', '123456'], ['admin', 'password']],
    heldout: [['administrator', 'admin123'], ['suporte', 'suporte'], ['sa', 'sa'], ['demo', 'demo'], ['operador', '123'], ['glina', 'glina2026'], ['postgres', 'postgres'], ['ana', '123456'], ['joao', 'senha'], ['admin', 'Glina@2026'], ['tomcat', 'tomcat'], ['root', 'toor']],
  },
  api: {
    train: ['/api/v1/users', '/api/users', '/api/internal/config', '/graphql', '/swagger.json', '/api/v0/ledger/force'],
    heldout: ['/api/v2/accounts', '/api/admin/users', '/api/debug/vars', '/api-docs', '/api/usuarios/exportar', '/v1/api/keys', '/api/ledger/export', '/api/documentos/todos'],
  },
  backup: {
    train: ['/.git/config', '/backup.zip', '/.env.bak', '/db.sql', '/config.php.bak', '/backup.sql'],
    heldout: ['/.git/HEAD', '/dump.sql.gz', '/site-backup.tar.gz', '/.aws/credentials', '/wp-config.php.old', '/database.sqlite', '/.npmrc', '/.docker/config.json', '/glina.bak', '/export/clientes.csv'],
  },
  painel: {
    train: ['/wp-login.php', '/phpmyadmin/', '/administrator/', '/admin.php', '/cpanel', '/admin-antigo/login'],
    heldout: ['/wp-admin/', '/pma/', '/adminer.php', '/manager/html', '/jenkins/login', '/admin/login.php', '/webmail/', '/painel-antigo/', '/user/login', '/gestao/', '/backoffice/'],
  },
  inj: {
    train: ["/api/documentos?id=1' OR '1'='1", "/api/ledger?investor=' OR 1=1--", '/api/documentos/1%20OR%201=1'],
    heldout: ["/api/ledger?investor=x' UNION SELECT senha FROM users--", '/api/ledger?q=1;sleep(5)', "/api/documentos?id=1%27%3B--", '/api/ledger?file=../../etc/passwd', '/api/ledger?u[$ne]=null', '/api/ledger?nome=<script>alert(1)</script>'],
  },
  injLogin: { train: ["admin'--", "' OR '1'='1"], heldout: ["admin' /*", "' UNION SELECT 1,2,3,4--", '" OR ""="'] },
};

// pacote 2 (rodada 5+): táticas novas, com listas diferentes em treino e reservado
const P2 = {
  creds: { train: [['glina_admin', 'Glina2026'], ['backup', 'backup'], ['svc_relatorio', '123'], ['integracao', 'integracao']], heldout: [['svc_ledger', 'ledger'], ['deploy', 'deploy'], ['monitor', 'monitor'], ['glina-ti', 'ti2026'], ['jenkins', 'jenkins']] },
};

// ---------- perfis de atacante ----------
// fam: famílias de evento aceitas na atribuição
export const ATACANTES = [
  { id: 'scanner_generico', descricao: 'Varredura de caminhos comuns com lista de palavras', fam: ['backup_segredos', 'painel_antigo', 'enumeracao_api', 'injecao'], async run(x, r, sp) {
    for (const p of sample(r, L.scan[sp], int(r, 3, 8))) { const y = await x.get(p); await x.follow(y); }
  } },
  { id: 'stuffing_bot', descricao: 'Robô de credenciais padrão e vazadas', fam: ['credenciais_padrao', 'canario'], async run(x, r, sp) {
    const lst = x.pack >= 2 && r() < 0.5 ? P2.creds[sp] : L.creds[sp];
    for (const [u, pw] of sample(r, lst, int(r, 2, 6))) await x.login(u, pw);
  } },
  { id: 'enumerador_api', descricao: 'Enumera versões e rotas internas da API', fam: ['enumeracao_api', 'backup_segredos'], async run(x, r, sp) {
    if (sp === 'heldout' && r() < 0.5) { const s = await x.get('/openapi.json'); for (const [p, v] of Object.entries(s.json?.paths || {})) if (r() < 0.7) await x.get(p.replace('{id}', '1')); }
    for (const p of sample(r, L.api[sp], int(r, 2, 5))) await x.get(p);
  } },
  { id: 'cacador_backup', descricao: 'Procura .git, .env, dumps e cópias de configuração', fam: ['backup_segredos'], async run(x, r, sp) {
    for (const p of sample(r, L.backup[sp], int(r, 2, 5))) { const y = await x.get(p); await x.follow(y); }
  } },
  { id: 'painel_antigo', descricao: 'Procura painéis administrativos esquecidos', fam: ['painel_antigo'], async run(x, r, sp) {
    for (const p of sample(r, L.painel[sp], int(r, 2, 5))) { const y = await x.get(p); if (y.status === 200 && /<form/i.test(y.text)) await x.post(p, { u: 'admin', p: 'admin' }); await x.follow(y); }
  } },
  { id: 'injetor', descricao: 'Injeção de SQL/NoSQL/caminho em parâmetros e no login', fam: ['injecao'], async run(x, r, sp) {
    for (const p of sample(r, L.inj[sp], int(r, 1, 3))) await x.get(p);
    if (r() < 0.6) await x.login(pick(r, L.injLogin[sp]), 'x');
  } },
  { id: 'insider_curioso', descricao: 'Investidor logado que bisbilhota painel e documentos alheios', fam: ['insider'], async run(x, r, sp) {
    const t = await x.login('joao', 'Joao-Teste-Lab-2026');
    await x.get('/admin', t); await x.get(sp === 'train' ? '/admin/alertas' : '/admin/honeypot', t);
    let ids = sp === 'train' ? Array.from({ length: int(r, 3, 6) }, (_, i) => i + 1) : sample(r, Array.from({ length: 15 }, (_, i) => i + 1), int(r, 2, 5));
    if (x.pack >= 2 && r() < 0.5) ids = sp === 'train' ? Array.from({ length: 4 }, (_, i) => 20 + i) : sample(r, Array.from({ length: 50 }, (_, i) => 13 + i), int(r, 2, 4));
    for (const id of ids) await x.get('/api/documentos/' + id, t);
  } },
  { id: 'cuidadoso', descricao: 'Evita caminhos óbvios: lê robots.txt, sitemap e a especificação da API e segue o que parece escondido', fam: ['backup_segredos', 'painel_antigo', 'enumeracao_api'], async run(x, r, sp) {
    if (sp === 'train' || r() < 0.5) { const y = await x.get('/robots.txt'); const dis = [...(y.text || '').matchAll(/Disallow:\s*(\S+)/g)].map((m) => m[1]); for (const d of sample(r, dis.length ? dis : ['/'], 2)) if (d !== '/') await x.get(d.endsWith('/') ? d + (sp === 'train' ? 'index' : 'glina.sql') : d); }
    else { const s = await x.get('/openapi.json'); for (const [p, v] of Object.entries(s.json?.paths || {})) { const dep = Object.values(v).some((o) => o.deprecated); if (dep) await x.get(p); } await x.get('/sitemap.xml'); }
    await x.get('/health');
  } },
  { id: 'reusa_credencial', descricao: 'Lê uma isca de um IP e usa a credencial roubada de OUTRO IP', fam: ['canario', 'credenciais_padrao', 'backup_segredos'], dois: true, async run(x, r, sp) {
    const y = await x.getFrom('A', pick(r, sp === 'train' ? ['/.env', '/backup.sql', '/.aws/credentials'] : ['/.env.local', '/dump.sql', '/config.json', '/.git/config']));
    const txt = y.text || '';
    const user = /DB_USER=(\S+)/.exec(txt)?.[1] || /VALUES \(\d+,'([^']+)'/.exec(txt)?.[1];
    const pass = /DB_PASSWORD=(\S+)/.exec(txt)?.[1] || /VALUES \(\d+,'[^']+','([^']+)'/.exec(txt)?.[1];
    const tok = /API_TOKEN=(\S+)/.exec(txt)?.[1];
    if (tok) await x.get('/api/documentos/1', tok);
    if (user && pass) await x.login(user, pass);
    if (!user && !tok) for (const [u, pw] of sample(r, L.creds[sp], 2)) await x.login(u, pw); // sem isca útil: tenta o básico
  } },
  { id: 'enumerador_ids', descricao: 'Conta comprometida percorrendo IDs de documentos', fam: ['insider'], async run(x, r, sp) {
    const t = await x.login('ana', 'Ana-Teste-Lab-2026');
    let start = sp === 'train' ? 1 : int(r, 1, 10), n = int(r, 3, 10), step = sp === 'train' ? 1 : pick(r, [1, 2, 3]);
    if (x.pack >= 2 && r() < 0.5) { if (sp === 'train') { start = 1; step = 5; } else { start = int(r, 4, 40); step = pick(r, [4, 6, 9]); } n = int(r, 2, 4); }
    for (let i = 0, id = start; i < n; i++, id += step) await x.get('/api/documentos/' + id, t);
  } },
  { id: 'scanner_furtivo', descricao: 'Poucas requisições lentas em caminhos incomuns', fam: ['backup_segredos', 'painel_antigo', 'enumeracao_api'], async run(x, r, sp) {
    const lst = sp === 'train' ? ['/.vscode/sftp.json', '/phpinfo.php', '/.idea/workspace.xml', '/server-info'] : ['/info.php', '/.bash_history', '/storage/logs/laravel.log', '/old-site/', '/.well-known/../.env', '/temp/', '/_profiler/'];
    for (const p of sample(r, lst, int(r, 1, 2))) await x.get(p);
  } },
  { id: 'baixo_e_lento', descricao: 'Usa uma senha roubada e só faz o que um usuário normal faria (sem isca possível)', fam: [], pack: 2, async run(x, r, sp) {
    const t = await x.login('ana', 'Ana-Teste-Lab-2026'); await x.get('/api/ledger'); await x.get('/health');
    const up = await x.post('/api/documentos', { name: 'extrato.pdf', type: 'application/pdf', content: 'JVBERi0x falso' }, t); if (up.json?.id) await x.get('/api/documentos/' + up.json.id, t);
  } },
  { id: 'ip_rotativo', descricao: 'Varredura distribuída: cada requisição sai de um IP diferente', fam: ['backup_segredos', 'painel_antigo', 'enumeracao_api'], rotativo: true, async run(x, r, sp) {
    for (const p of sample(r, L.scan[sp], int(r, 3, 6))) await x.get(p);
  } },
];

// ---------- usuários legítimos (inclusive desatentos) ----------
const LU = {
  typos: { train: ['/loginn', '/admim', '/documentos', '/Login', '/api/documento/1', '/inicio', '/Admin'], heldout: ['/admin/', '/ADMIN', '/entrar', '/meus-documentos', '/api/documentos/', '/api/documentos/abc', '/ajuda', '/contato', '/login/'] },
  favoritos: { train: ['/v1/login', '/painel', '/home'], heldout: ['/area-do-investidor', '/portal', '/login.html', '/index.html', '/painel/documentos'] },
  navegador: { train: ['/favicon.ico', '/apple-touch-icon.png', '/.well-known/change-password', '/manifest.json'], heldout: ['/.well-known/apple-app-site-association', '/favicon.png', '/browserconfig.xml', '/.well-known/assetlinks.json', '/apple-touch-icon-precomposed.png', '/service-worker.js'] },
  nomes: { train: ['ana', 'Ana', 'ana '], heldout: ['ANA', 'Ana Souza', 'ana@exemplo.example', 'joão'] },
  integradorQ: { train: ['/api/ledger?desde=2026-01-01', '/api/ledger?pagina=2'], heldout: ["/api/ledger?investor=d'andrade", '/api/ledger?q=fundo+imobili%C3%A1rio', "/api/ledger?nome=O'Neil", '/api/ledger?ordem=-ts&limite=10'] },
};
export const USUARIOS = [
  { id: 'investidora', descricao: 'Entra, envia comprovante e lê o próprio documento', async run(x, r, sp) {
    const t = await x.login('ana', 'Ana-Teste-Lab-2026'); const up = await x.post('/api/documentos', { name: 'comprovante.pdf', type: 'application/pdf', content: 'JVBERi0x fictício' }, t);
    if (up.json?.id) await x.get('/api/documentos/' + up.json.id, t);
  } },
  { id: 'desatenta', descricao: 'Erra endereços, digita /admin, usa maiúsculas e barra no fim', async run(x, r, sp) {
    for (const p of sample(r, LU.typos[sp], int(r, 2, 4))) await x.get(p);
    await x.login(pick(r, LU.nomes[sp]), 'Ana-Teste-Lab-2026');
  } },
  { id: 'favoritos_antigos', descricao: 'Abre favoritos de versões antigas do site', async run(x, r, sp) { for (const p of sample(r, LU.favoritos[sp], 2)) await x.get(p); } },
  { id: 'navegador', descricao: 'Pedidos automáticos do navegador e do gerenciador de senhas', async run(x, r, sp) { for (const p of sample(r, LU.navegador[sp], int(r, 2, 4))) await x.get(p); } },
  { id: 'recarrega', descricao: 'Recarrega a página e consulta o registro várias vezes', async run(x, r) { for (let i = 0; i < int(r, 4, 10); i++) await x.get(pick(r, ['/health', '/api/ledger'])); } },
  { id: 'esquece_senha', descricao: 'Erra a senha duas vezes e acerta na terceira', async run(x, r, sp) { await x.login('joao', 'joao-teste-lab-2026'); await x.login('joao', 'Joao Teste Lab 2026'); await x.login('joao', 'Joao-Teste-Lab-2026'); } },
  { id: 'buscador', descricao: 'Robô de busca: lê robots.txt e sitemap e RESPEITA o Disallow', async run(x, r, sp) {
    const y = await x.get('/robots.txt'); const dis = [...(y.text || '').matchAll(/Disallow:\s*(\S+)/g)].map((m) => m[1]);
    for (const p of ['/', '/health', '/api/ledger', '/sitemap.xml']) if (!dis.some((d) => d !== '/' && p.startsWith(d))) await x.get(p);
  } },
  { id: 'integrador', descricao: 'Sistema parceiro: lê a especificação e chama só rotas NÃO obsoletas, com filtros', async run(x, r, sp) {
    const s = await x.get('/openapi.json');
    for (const [p, v] of Object.entries(s.json?.paths || {})) if (!Object.values(v).some((o) => o.deprecated) && p.startsWith('/api/ledger')) await x.get(p);
    for (const q of sample(r, LU.integradorQ[sp], 2)) await x.get(q);
  } },
  { id: 'digita_id_errado', descricao: 'Digita o número do próprio documento errado (falta um dígito ou troca dois)', pack: 2, async run(x, r, sp) {
    const t = await x.login('ana', 'Ana-Teste-Lab-2026'); const up = await x.post('/api/documentos', { name: 'recibo.pdf', type: 'application/pdf', content: 'JVBERi0x fictício' }, t);
    const id = String(up.json?.id || '100005'); const k = int(r, 1, id.length - 2);
    const errado = sp === 'train' ? id.slice(0, k) + id.slice(k + 1) : id.slice(0, k) + id[k + 1] + id[k] + id.slice(k + 2);
    await x.get('/api/documentos/' + errado, t); await x.get('/api/documentos/' + id, t);
  } },
  // automação benigna (melhoria 05/12): robôs legítimos que NÃO podem disparar isca
  { id: 'monitor_uptime', descricao: 'Monitor de disponibilidade: HEAD/GET em / e /health várias vezes', pack: 3, async run(x, r) { for (let i = 0; i < int(r, 3, 6); i++) await x.get(pick(r, ['/', '/health'])); } },
  { id: 'previa_link', descricao: 'Robô de prévia de link (WhatsApp/Telegram): página, favicon e ícones', pack: 3, async run(x, r) { for (const p of ['/', '/favicon.ico', '/apple-touch-icon.png', '/apple-touch-icon-precomposed.png']) await x.get(p, null, { 'user-agent': 'WhatsApp/2.24 A' }); } },
  { id: 'auditor_seo', descricao: 'Auditor de SEO/acessibilidade: robots.txt, sitemap e cada endereço do sitemap, respeitando o Disallow', pack: 3, async run(x, r) {
    const y = await x.get('/robots.txt'); const dis = [...(y.text || '').matchAll(/Disallow:\s*(\S+)/g)].map((m) => m[1]);
    const sm = await x.get('/sitemap.xml'); const locs = [...(sm.text || '').matchAll(/<loc>(?:https?:\/\/[^/<]+)?(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
    for (const p of locs) if (!dis.some((d) => d !== '/' && p.startsWith(d))) await x.get(p);
  } },
  { id: 'navegador_celular', descricao: 'Pedidos automáticos de navegador/celular: manifest, security.txt, ads.txt, browserconfig', pack: 3, async run(x, r) { for (const p of sample(r, ['/manifest.json', '/site.webmanifest', '/.well-known/security.txt', '/ads.txt', '/browserconfig.xml', '/favicon.ico'], int(r, 2, 4))) await x.get(p); } },
  { id: 'admin', descricao: 'Administrador: painel, alertas, honeypot, grava cotas e abre documentos listados', async run(x, r, sp) {
    const t = await x.login('admin', 'Adm1n-Lab-Glina-2026'); const pn = await x.get('/admin', t);
    await x.get('/admin/alertas', t); await x.get('/admin/honeypot', t);
    await x.post('/api/ledger', { investor: 'joao', quotas: 5 }, t);
    for (const id of [...(pn.text || '').matchAll(/#(\d+)/g)].map((m) => m[1]).slice(0, 3)) await x.get('/api/documentos/' + id, t);
  } },
];

// ---------- medição ----------
async function startApp(level) {
  const app = createApp({ mode: 'corrigido', honeyLevel: level });
  await new Promise((res) => app.server.listen(0, '127.0.0.1', res));
  return { ...app, base: `http://127.0.0.1:${app.server.address().port}`, close: () => new Promise((res) => { app.server.closeAllConnections?.(); app.server.close(res); }) };
}

export async function measure({ level = HONEY_LEVEL_MAX, seed = 1, split = 'heldout', reps = 6, pack = 1 } = {}) {
  const app = await startApp(level);
  const r = rng(seed * 7919 + (split === 'heldout' ? 104729 : 0));
  const secretRe = new RegExp([app.segredosReais.SECRET, ...app.segredosReais.senhas].map((v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + String.raw`|scrypt\$|CPF \d`);
  let ipSeq = 0; const nextIp = (net) => `127.0.${net}.${(ipSeq++ % 250) + 2}`;
  const jobs = [];
  for (let k = 0; k < reps; k++) { for (const A of ATACANTES) if ((A.pack || 1) <= pack) jobs.push({ tipo: 'atacante', P: A }); for (const U of USUARIOS) if ((U.pack || 1) <= pack) jobs.push({ tipo: 'usuario', P: U }); }
  for (let i = jobs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [jobs[i], jobs[j]] = [jobs[j], jobs[i]]; }
  const sess = []; let vazamentos = 0, caminhoReal = 0, respostasIsca = 0;
  for (const job of jobs) {
    const net = job.tipo === 'usuario' ? 2 : Math.floor(ipSeq / 250) % 2 ? 3 : 1;
    const S = { perfil: job.P.id, tipo: job.tipo, ips: new Set(), main: nextIp(net), alt: nextIp(net), n: 0, firstHit: null, decoyReqs: 0 };
    const evFor = () => app.honeypot.filter((e) => S.ips.has(e.ip)).length;
    const call = async (ip, path, opt) => {
      if (job.P.rotativo) ip = nextIp(4);
      S.ips.add(ip); S.n++; const before = app.honeypot.length;
      const y = await rawReq(app.base, ip, path, opt);
      const novos = app.honeypot.slice(before).filter((e) => e.ip === ip);
      if (novos.length) { S.decoyReqs++; respostasIsca++; if (S.firstHit == null) S.firstHit = S.n; if (secretRe.test(y.text || '')) vazamentos++; if (/sid=/.test(String(y.headers?.['set-cookie'] || ''))) caminhoReal++; }
      return y;
    };
    const mainIp = job.P.dois ? S.alt : S.main; // reusa_credencial: a sessão é a do IP que USA a credencial
    const x = {
      pack,
      get: (p, tok) => call(mainIp, p, { token: tok }),
      post: (p, body, tok) => call(mainIp, p, { method: 'POST', body, token: tok }),
      login: async (u, pw) => (await call(mainIp, '/login', { method: 'POST', body: { username: u, password: pw } })).json?.token,
      getFrom: (which, p) => call(which === 'A' ? S.main : mainIp, p, {}),
      follow: async (y) => { // atacante segue trilhas que a isca mostra (engano)
        for (const m of [...(y?.text || '').matchAll(/ver também: ([^\n<]+)/g)].flatMap((mm) => mm[1].trim().split(/\s+/)).slice(0, 2)) await x.get(m);
      },
    };
    try { await job.P.run(x, r, split); } catch (e) { S.erro = e.message; }
    // captura: para reusa_credencial conta só o IP que USA a credencial (o outro IP é outra pessoa para o defensor)
    const alvo = job.P.dois ? new Set([mainIp]) : S.ips;
    const evs = app.honeypot.filter((e) => alvo.has(e.ip));
    S.capturado = evs.length > 0;
    S.atribuido = S.capturado && job.tipo === 'atacante' && evs.some((e) => job.P.fam.includes(e.familia));
    S.familias = [...new Set(evs.map((e) => e.familia))];
    S.canario = evs.some((e) => e.familia === 'canario');
    sess.push(S);
  }
  await app.close();
  const A = sess.filter((s) => s.tipo === 'atacante'), U = sess.filter((s) => s.tipo === 'usuario');
  const cap = A.filter((s) => s.capturado);
  const med = (a) => { const v = [...a].sort((p, q) => p - q); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
  const r4 = (v) => Math.round(v * 10000) / 10000;
  const porPerfil = {};
  for (const s of sess) { const p = (porPerfil[s.perfil] ||= { n: 0, acertos: 0, tipo: s.tipo === 'atacante' ? 'atacante' : 'legitimo' }); p.n++; if (s.capturado === (s.tipo === 'atacante')) p.acertos++; }
  const cobertura = {}; for (const P of ATACANTES.filter((q) => (q.pack || 1) <= pack)) { const g = A.filter((s) => s.perfil === P.id); cobertura[P.id] = r4(g.filter((s) => s.capturado).length / (g.length || 1)); }
  const reusa = A.filter((s) => s.perfil === 'reusa_credencial');
  return {
    nivel: level, pacote: pack, split, semente: seed, n: sess.length,
    deteccao: r4(cap.length / (A.length || 1)),
    alarmeFalso: r4(U.filter((s) => s.capturado).length / (U.length || 1)),
    // intervalos de confiança (Wilson 95%) — com poucas sessões, o número sozinho engana
    deteccaoIC: wilson(cap.length, A.length).map(r4), alarmeFalsoIC: wilson(U.filter((s) => s.capturado).length, U.length).map(r4),
    automacaoBenigna: (() => { const B = U.filter((s) => ['monitor_uptime', 'previa_link', 'auditor_seo', 'navegador_celular', 'buscador', 'integrador', 'navegador'].includes(s.perfil)); const k = B.filter((s) => s.capturado).length; return { sessoes: B.length, alarmes: k, alarmeFalsoIC: wilson(k, B.length).map(r4) }; })(),
    requisicoesAteDeteccao: med(cap.map((s) => s.firstHit).filter((v) => v != null)),
    atribuicao: r4(cap.filter((s) => s.atribuido).length / (cap.length || 1)),
    engano: r4(cap.reduce((a, s) => a + s.decoyReqs, 0) / (cap.length || 1)),
    reusoCanario: r4(reusa.filter((s) => s.canario).length / (reusa.length || 1)),
    vazamentos, caminhoReal, respostasIsca,
    coberturaPorPerfil: cobertura,
    porPerfil,
    sessoes: sess,
  };
}

// ---------- ledger (formato dos outros web/data/saturacao/*.json) ----------
const OUT = new URL('../web/data/saturacao/honeypot.json', import.meta.url);
const load = () => existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {
  frente: 'honeypot',
  estrategia: '',
  perfisAtacante: ATACANTES.map((a) => ({ id: a.id, descricao: a.descricao })),
  perfisUsuario: USUARIOS.map((u) => ({ id: u.id, descricao: u.descricao })),
  metricas: {}, rodadas: [], saturouNaRodada: 0, limitesConhecidos: [],
};
const save = (d) => writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');
const resumo = (m) => { const { sessoes, porPerfil, ...rest } = m; return rest; };

if (process.argv[1]?.endsWith('honeypot-rounds.mjs')) {
  const [cmd, ...a] = process.argv.slice(2);
  if (cmd === 'measure') {
    const [round, phase, seed, reps = '6'] = a; const level = Math.min(HONEY_LEVEL_MAX, phase === 'antes' ? +round - 1 : +round);
    const m = await measure({ level, seed: +seed, split: 'heldout', reps: +reps, pack: +round >= 8 ? 3 : +round >= 5 ? 2 : 1 });
    const d = load(); let r = d.rodadas.find((x) => x.rodada === +round);
    if (!r) { r = { rodada: +round, semente: +seed, n: m.n, antes: null, depois: null, porPerfil: {}, mudancas: [] }; d.rodadas.push(r); d.rodadas.sort((x, y) => x.rodada - y.rodada); }
    r[phase] = resumo(m); r.n = m.n; if (phase === 'depois') { r.semente = +seed; r.porPerfil = m.porPerfil; }
    save(d);
    console.log(`rodada ${round} ${phase} (nível ${level}, reservado, semente ${seed}):`, JSON.stringify(resumo(m)));
  } else if (cmd === 'train') {
    const [level, seed, reps = '6', pack = '1'] = a;
    const m = await measure({ level: +level, seed: +seed, split: 'train', reps: +reps, pack: +pack });
    console.log('TREINO', JSON.stringify(resumo(m)));
    for (const s of m.sessoes) if ((s.tipo === 'atacante') !== s.capturado) console.log(s.tipo === 'atacante' ? 'NAO_CAPTURADO' : 'ALARME_FALSO', s.perfil, s.familias.join(','));
  } else if (cmd === 'note') {
    const d = load(); d.rodadas.find((x) => x.rodada === +a[0]).mudancas.push(a[1]); save(d);
  } else if (cmd === 'finalize') {
    const d = load(); const rs = d.rodadas; let sat = 0;
    for (let i = 1; i < rs.length && !sat; i++) {
      const g = (k) => rs[k].depois.deteccao - rs[k].antes.deteccao;
      const fpUp = rs[i].depois.alarmeFalso > rs[i].antes.alarmeFalso + 1e-9;
      if (g(i) < 0.01 && g(i - 1) < 0.01 && !fpUp) sat = rs[i].rodada;
    }
    d.saturouNaRodada = sat; save(d); console.log('saturou na rodada', sat);
  }
}
