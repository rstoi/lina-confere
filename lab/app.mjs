// Registro Glina Fake — sistema FICTÍCIO de laboratório (Hacklab Glina 2026, Desafio 10).
// Roda só em 127.0.0.1, com dados inventados. Dois modos:
//   LAB_MODE=vulneravel  -> falhas plantadas DE PROPÓSITO para a demonstração (V01..V08)
//   LAB_MODE=corrigido   -> mesmas rotas com as correções
// Nunca exponha este servidor fora da sua máquina.
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';

export const VERSION = 'registro-glina-fake 1.0.0';

// V03 (vulnerável): segredo de sessão escrito no código.
const HARDCODED_SECRET = 'glina123';

const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function hashPassword(pw, salt = crypto.randomBytes(16).toString('hex')) {
  return `scrypt$${salt}$${crypto.scryptSync(pw, salt, 32).toString('hex')}`;
}
function checkPassword(pw, stored) {
  const [, salt, h] = stored.split('$');
  const a = Buffer.from(h, 'hex'); const b = crypto.scryptSync(pw, salt, 32);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export function passwordPolicy(pw) {
  return typeof pw === 'string' && pw.length >= 12 && /[a-z]/.test(pw) && /[A-Z]/.test(pw) && /\d/.test(pw);
}

// Usuários fictícios (só existem nesta cópia local).
const SEED_USERS = [
  { id: 1, username: 'admin', password: 'Adm1n-Lab-Glina-2026', role: 'admin', weak: 'admin' },
  { id: 2, username: 'ana', password: 'Ana-Teste-Lab-2026', role: 'investidor', weak: '123456' },
  { id: 3, username: 'joao', password: 'Joao-Teste-Lab-2026', role: 'investidor', weak: 'senha' },
];

export function createApp({ mode = process.env.LAB_MODE || 'corrigido', secret } = {}) {
  const fixed = mode === 'corrigido';
  const SECRET = fixed ? (secret || process.env.LAB_SECRET || crypto.randomBytes(32).toString('hex')) : HARDCODED_SECRET;
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY, username TEXT UNIQUE, password TEXT, role TEXT);
           CREATE TABLE docs(id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER, name TEXT, type TEXT, content TEXT);
           CREATE TABLE ledger(seq INTEGER PRIMARY KEY AUTOINCREMENT, investor TEXT, quotas INTEGER, approvedBy TEXT, prev TEXT, hash TEXT, ts TEXT);`);
  const insU = db.prepare('INSERT INTO users VALUES (?,?,?,?)');
  for (const u of SEED_USERS) insU.run(u.id, u.username, fixed ? hashPassword(u.password) : u.weak, u.role); // V04: texto puro e senhas fracas
  const insD = db.prepare('INSERT INTO docs(owner,name,type,content) VALUES (?,?,?,?)');
  insD.run(2, 'comprovante-ana.pdf', 'application/pdf', 'JVBERi0xLjQK (fictício) CPF 000.000.000-00');
  insD.run(3, 'comprovante-joao.pdf', 'application/pdf', 'JVBERi0xLjQK (fictício) CPF 111.111.111-11');

  const honeypot = []; // eventos nas iscas
  const alerts = []; // registro de tentativas suspeitas (só no modo corrigido)
  const failures = new Map(); // bloqueio por usuário+origem (o atacante não tranca a vítima)
  const misses = new Map(); // tentativas em IDs inexistentes (enumeração)
  const userFails = new Map(); // contagem global por usuário, só para alerta
  const buckets = new Map(); // rate limit por IP
  const alert = (type, detail) => { if (fixed) alerts.push({ ts: new Date().toISOString(), type, detail }); };

  function appendLedger(investor, quotas, approvedBy) {
    const last = db.prepare('SELECT hash FROM ledger ORDER BY seq DESC LIMIT 1').get();
    const prev = last?.hash || '0'.repeat(64);
    const ts = new Date().toISOString();
    const hash = sha(`${prev}|${investor}|${quotas}|${approvedBy}|${ts}`);
    db.prepare('INSERT INTO ledger(investor,quotas,approvedBy,prev,hash,ts) VALUES (?,?,?,?,?,?)').run(investor, quotas, approvedBy, prev, hash, ts);
    return { investor, quotas, approvedBy, prev, hash, ts, rede: 'rede de teste SIMULADA (cadeia de hashes local)' };
  }
  appendLedger('ana', 100, 'admin');

  // Sessão: base64url(payload).hmac
  const sign = (p) => { const b = Buffer.from(JSON.stringify(p)).toString('base64url'); return b + '.' + crypto.createHmac('sha256', SECRET).update(b).digest('base64url'); };
  function session(req) {
    const m = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || '') || /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!m) return null;
    const [b, s] = m[1].split('.');
    if (!b || !s) { alert('sessao_adulterada', `token malformado de ${req.socket.remoteAddress}`); return null; }
    const exp = crypto.createHmac('sha256', SECRET).update(b).digest('base64url');
    if (exp.length !== s.length || !crypto.timingSafeEqual(Buffer.from(exp), Buffer.from(s))) { alert('sessao_adulterada', `token com assinatura inválida de ${req.socket.remoteAddress}`); return null; }
    let p; try { p = JSON.parse(Buffer.from(b, 'base64url').toString()); } catch { return null; }
    if (fixed && (!p.exp || p.exp < Date.now())) return null; // sessão expira
    return p;
  }

  function rateLimited(ip) {
    if (!fixed) return false;
    const now = Date.now(); const cap = 40, perSec = 20;
    const b = buckets.get(ip) || { tokens: cap, t: now };
    b.tokens = Math.min(cap, b.tokens + ((now - b.t) / 1000) * perSec); b.t = now;
    if (b.tokens < 1) { buckets.set(ip, b); if (!b.alerted || now - b.alerted > 5000) { b.alerted = now; alert('rate_limit', `excesso de requisições de ${ip}`); } return true; }
    b.tokens -= 1; buckets.set(ip, b); return false;
  }

  const send = (res, code, body, headers = {}) => {
    const isStr = typeof body === 'string';
    const base = fixed ? { 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'", 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' } : {};
    res.writeHead(code, { 'Content-Type': isStr ? 'text/html; charset=utf-8' : 'application/json', ...base, ...headers });
    res.end(isStr ? body : JSON.stringify(body));
  };

  async function readBody(req) {
    const limit = fixed ? 64 * 1024 : Infinity;
    let size = 0; const chunks = [];
    for await (const c of req) { size += c.length; if (size > limit) throw Object.assign(new Error('corpo grande demais'), { code: 413 }); chunks.push(c); }
    const raw = Buffer.concat(chunks).toString();
    let v; try { v = raw ? JSON.parse(raw) : {}; } catch { throw Object.assign(new Error('JSON inválido'), { code: 400 }); }
    if (fixed && (v === null || typeof v !== 'object' || Array.isArray(v))) throw Object.assign(new Error('JSON inválido'), { code: 400 });
    return v || {};
  }

  // Validações do modo corrigido
  const SAFE_NAME = /^[\w\- ]{1,60}\.(pdf|png|jpg)$/i;
  const MAGIC = { 'application/pdf': 'JVBER', 'image/png': 'iVBOR', 'image/jpeg': '/9j/' };

  const server = http.createServer(async (req, res) => {
    const ip = req.socket.remoteAddress;
    const url = new URL(req.url, 'http://lab.local');
    try {
      if (url.pathname === '/health') return send(res, 200, { ok: true, mode, version: VERSION });
      if (rateLimited(ip)) return send(res, 429, { erro: 'muitas requisições, tente mais tarde' }, { 'Retry-After': '1' });

      // V01 + V04: login
      if (req.method === 'POST' && url.pathname === '/login') {
        const { username = '', password = '' } = await readBody(req);
        let user;
        if (!fixed) {
          // V01: SQL montado por concatenação (injeção) e V04: senha em texto puro, sem limite de tentativas
          user = db.prepare(`SELECT * FROM users WHERE username = '${username}' AND password = '${password}'`).get();
        } else {
          if (typeof username !== 'string' || typeof password !== 'string' || username.length > 40) { alert('entrada_suspeita', `login com tipos/tamanho inválidos de ${ip}`); return send(res, 400, { erro: 'dados inválidos' }); }
          if (/['";]|--|\/\*|\bunion\b|\bor\s+1=1/i.test(username)) alert('injecao', `padrão de injeção no usuário de login, origem ${ip}`);
          const fkey = `${username}|${ip}`;
          const f = failures.get(fkey) || { n: 0, until: 0 };
          if (f.until > Date.now()) { alert('lockout', `conta ${username} bloqueada temporariamente`); return send(res, 429, { erro: 'muitas tentativas; aguarde' }); }
          const u = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
          if (u && checkPassword(password, u.password)) { user = u; failures.delete(fkey); }
          else {
            f.n++; if (f.n >= 5) { f.until = Date.now() + 15 * 60 * 1000; alert('brute_force', `5 falhas de login para ${username} a partir de ${ip}`); } failures.set(fkey, f);
            const g = (userFails.get(username) || 0) + 1; userFails.set(username, g);
            if (g === 20) alert('ataque_distribuido', `20 falhas de login para ${username} vindas de várias origens: considerar segundo fator`);
          }
        }
        if (!user) return send(res, 401, { erro: 'usuário ou senha incorretos' });
        const token = sign({ uid: user.id, role: user.role, username: user.username, exp: Date.now() + 30 * 60 * 1000 });
        const cookie = fixed ? `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=1800` : `sid=${token}; Path=/`;
        return send(res, 200, { ok: true, usuario: user.username, papel: user.role, token }, { 'Set-Cookie': cookie });
      }

      const s = session(req);

      // V05: IDOR em documentos
      const m = /^\/api\/documentos\/(\d+)$/.exec(url.pathname);
      if (req.method === 'GET' && m) {
        if (!s) return send(res, 401, { erro: 'faça login' });
        const d = db.prepare('SELECT * FROM docs WHERE id = ?').get(Number(m[1]));
        if (!d) { if (fixed) { const k = 'enum|' + s.uid; const c = (misses.get(k) || 0) + 1; misses.set(k, c); if (c === 5) alert('enumeracao', `usuário ${s.username} procurando muitos documentos inexistentes`); } return send(res, 404, { erro: 'não encontrado' }); }
        if (fixed && d.owner !== s.uid && s.role !== 'admin') { alert('idor', `usuário ${s.username} tentou ler documento ${d.id}`); return send(res, 404, { erro: 'não encontrado' }); }
        return send(res, 200, d);
      }

      // V02 + V07: envio de documentos
      if (req.method === 'POST' && url.pathname === '/api/documentos') {
        if (!s) return send(res, 401, { erro: 'faça login' });
        const { name = '', type = '', content = '' } = await readBody(req);
        if (fixed) {
          if (typeof name !== 'string' || !SAFE_NAME.test(name)) { if (/[<>\u0000]|\.\.|script|onerror|onload/i.test(String(name))) alert('upload_suspeito', `nome de arquivo malicioso de ${s.username}`); return send(res, 400, { erro: 'nome de arquivo inválido' }); }
          if (!MAGIC[type] || typeof content !== 'string' || !content.startsWith(MAGIC[type])) { alert('upload_suspeito', `tipo/conteúdo proibido (${String(type).slice(0, 40)}) de ${s.username}`); return send(res, 415, { erro: 'tipo de arquivo não permitido' }); }
          if (content.length > 48 * 1024) return send(res, 413, { erro: 'arquivo grande demais' });
        }
        const r = db.prepare('INSERT INTO docs(owner,name,type,content) VALUES (?,?,?,?)').run(s.uid, name, type, content);
        return send(res, 201, { id: Number(r.lastInsertRowid) });
      }

      // V02: painel administrativo
      if (req.method === 'GET' && url.pathname === '/admin') {
        if (!s || s.role !== 'admin') return send(res, 403, 'acesso negado');
        const rows = db.prepare('SELECT id, owner, name, type FROM docs').all();
        const cell = (v) => (fixed ? escHtml(v) : v);
        return send(res, 200, `<!doctype html><title>Painel</title><h1>Documentos recebidos</h1><ul>${rows.map((r) => `<li>#${r.id} · ${cell(r.name)} (${cell(r.type)})</li>`).join('')}</ul>`);
      }

      if (req.method === 'GET' && url.pathname === '/admin/alertas') {
        if (!s || s.role !== 'admin') return send(res, 403, { erro: 'acesso negado' });
        return send(res, 200, { alertas: alerts });
      }

      // V08: rotina que grava no registro (ledger)
      if (req.method === 'POST' && url.pathname === '/api/ledger') {
        const body = await readBody(req);
        if (!fixed) {
          // aceita sem login e confia no papel enviado no corpo (atribuição em massa)
          const who = s?.username || body.approvedBy || 'anonimo';
          return send(res, 201, appendLedger(String(body.investor), Number(body.quotas), who));
        }
        if (!s || s.role !== 'admin') { alert('ledger_negado', `tentativa de gravação sem permissão (${s?.username || 'sem sessão'})`); return send(res, 403, { erro: 'somente administrador autenticado' }); }
        const { investor, quotas } = body;
        if (typeof investor !== 'string' || !/^[a-z]{2,30}$/.test(investor) || !Number.isInteger(quotas) || quotas <= 0 || quotas > 10000) return send(res, 400, { erro: 'dados inválidos' });
        return send(res, 201, appendLedger(investor, quotas, s.username));
      }

      // Honeypot (modo corrigido): iscas que nenhum usuário legítimo acessa. Quem toca nelas
      // é registrado (IP, rota, técnica) e gera alerta — sem contra-atacar ninguém.
      const DECOYS = { '/.env': 'busca por segredos', '/backup.sql': 'busca por cópia do banco', '/admin-antigo/login': 'painel esquecido', '/wp-login.php': 'varredura automática', '/api/v0/ledger/force': 'API antiga de gravação' };
      if (fixed && DECOYS[url.pathname]) {
        honeypot.push({ ts: new Date().toISOString(), ip, rota: url.pathname, tecnica: DECOYS[url.pathname], agente: String(req.headers['user-agent'] || '').slice(0, 80) });
        alert('honeypot', `isca ${url.pathname} acessada por ${ip} (${DECOYS[url.pathname]})`);
        return send(res, 404, { erro: 'rota não encontrada' }); // parece uma rota comum inexistente
      }
      if (req.method === 'GET' && url.pathname === '/admin/honeypot') {
        if (!s || s.role !== 'admin') return send(res, 403, { erro: 'acesso negado' });
        const tecnicas = {}; honeypot.forEach((h) => (tecnicas[h.tecnica] = (tecnicas[h.tecnica] || 0) + 1));
        return send(res, 200, { eventos: honeypot, tecnicas, ipsSuspeitos: [...new Set(honeypot.map((h) => h.ip))] });
      }

      if (req.method === 'GET' && url.pathname === '/api/ledger') return send(res, 200, db.prepare('SELECT * FROM ledger ORDER BY seq').all());

      return send(res, 404, { erro: 'rota não encontrada' });
    } catch (e) {
      // Modo corrigido não vaza detalhes internos
      if (e.code === 413) { res.setHeader('Connection', 'close'); res.on('finish', () => req.destroy()); }
      return send(res, e.code || 500, { erro: fixed ? (e.code ? e.message : 'erro interno') : String(e.stack || e) });
    }
  });
  if (fixed) { server.requestTimeout = 5000; server.headersTimeout = 4000; }
  return { server, alerts, honeypot, db, mode };
}

export async function start(mode, port = 0) {
  const app = createApp({ mode });
  await new Promise((r) => app.server.listen(port, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  return { ...app, base, close: () => new Promise((r) => { app.server.closeAllConnections?.(); app.server.close(r); }) };
}

if (process.argv[1]?.endsWith('app.mjs')) {
  const mode = process.env.LAB_MODE || 'corrigido';
  const port = Number(process.env.PORT || 3333);
  start(mode, port).then((a) => console.log(`Registro Glina Fake (${mode}) em ${a.base} — apenas local, dados fictícios.`));
}
