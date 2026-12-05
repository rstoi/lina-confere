// Testes de regressão: cada falha precisa estar ABERTA na versão vulnerável (prova que a
// demonstração é real) e FECHADA na versão corrigida (prova que a correção funciona).
// Cada verificação roda numa cópia nova do servidor local (127.0.0.1, porta aleatória).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { start, passwordPolicy } from '../app.mjs';
import { FINDINGS, http } from '../checks.mjs';

async function run(mode, f) { const app = await start(mode); try { return await f.check(app.base); } finally { await app.close(); } }

for (const f of FINDINGS) {
  test(`${f.id} ${f.title} — aberta na versão vulnerável`, async () => {
    const r = await run('vulneravel', f);
    assert.equal(r.open, true, r.evidence);
  });
  test(`${f.id} ${f.title} — fechada na versão corrigida`, async () => {
    const r = await run('corrigido', f);
    assert.equal(r.open, false, r.evidence);
  });
}

test('corrigido: login legítimo continua funcionando e cookie tem HttpOnly/SameSite', async () => {
  const app = await start('corrigido');
  try {
    const r = await fetch(app.base + '/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'ana', password: 'Ana-Teste-Lab-2026' }) });
    assert.equal(r.status, 200);
    const c = r.headers.get('set-cookie');
    assert.match(c, /HttpOnly/); assert.match(c, /SameSite=Strict/);
  } finally { await app.close(); }
});

test('corrigido: admin legítimo grava no registro e a cadeia de hashes se mantém', async () => {
  const app = await start('corrigido');
  try {
    const t = await http.login(app.base, 'admin', 'Adm1n-Lab-Glina-2026');
    const r = await http.j(app.base, '/api/ledger', { method: 'POST', token: t, body: { investor: 'joao', quotas: 10 } });
    assert.equal(r.status, 201);
    const chain = (await http.j(app.base, '/api/ledger')).json;
    for (let i = 1; i < chain.length; i++) assert.equal(chain[i].prev, chain[i - 1].hash);
  } finally { await app.close(); }
});

test('corrigido: valores inválidos para o registro são recusados (validação de entrada)', async () => {
  const app = await start('corrigido');
  try {
    const t = await http.login(app.base, 'admin', 'Adm1n-Lab-Glina-2026');
    for (const body of [{ investor: 'joao', quotas: -5 }, { investor: 'joao', quotas: 1e9 }, { investor: "x'; DROP TABLE ledger;--", quotas: 1 }, { investor: 'joao', quotas: '10' }]) {
      const r = await http.j(app.base, '/api/ledger', { method: 'POST', token: t, body });
      assert.equal(r.status, 400, JSON.stringify(body));
    }
  } finally { await app.close(); }
});

test('corrigido: sessão adulterada é recusada', async () => {
  const app = await start('corrigido');
  try {
    const t = await http.login(app.base, 'ana', 'Ana-Teste-Lab-2026');
    const [b, s] = t.split('.');
    const p = JSON.parse(Buffer.from(b, 'base64url').toString()); p.role = 'admin';
    const forged = Buffer.from(JSON.stringify(p)).toString('base64url') + '.' + s;
    assert.equal((await http.j(app.base, '/admin', { token: forged })).status, 403);
  } finally { await app.close(); }
});

test('corrigido: corpo maior que 64 KB é recusado', async () => {
  const app = await start('corrigido');
  try {
    const r = await http.j(app.base, '/login', { method: 'POST', body: JSON.stringify({ username: 'a'.repeat(70000), password: 'x' }) });
    assert.equal(r.status, 413);
  } finally { await app.close(); }
});

test('corrigido: tentativas suspeitas geram alertas para o administrador', async () => {
  const app = await start('corrigido');
  try {
    for (let i = 0; i < 6; i++) await http.login(app.base, 'joao', 'errada' + i);
    await http.j(app.base, '/api/ledger', { method: 'POST', body: { investor: 'golpista', quotas: 1 } });
    const t = await http.login(app.base, 'admin', 'Adm1n-Lab-Glina-2026');
    const al = (await http.j(app.base, '/admin/alertas', { token: t })).json.alertas.map((a) => a.type);
    assert.ok(al.includes('brute_force')); assert.ok(al.includes('ledger_negado'));
  } finally { await app.close(); }
});

test('corrigido: honeypot registra quem toca nas iscas e alerta o administrador', async () => {
  const app = await start('corrigido');
  try {
    for (const p of ['/.env', '/backup.sql', '/admin-antigo/login']) { const r = await http.j(app.base, p); assert.ok([200, 404].includes(r.status)); assert.doesNotMatch(r.text || JSON.stringify(r.json), /Adm1n-Lab|Ana-Teste|Joao-Teste|scrypt\$|CPF \d/); } // iscas respondem conteúdo FALSO, nunca dado real
    const t = await http.login(app.base, 'admin', 'Adm1n-Lab-Glina-2026');
    const hp = (await http.j(app.base, '/admin/honeypot', { token: t })).json;
    assert.equal(hp.eventos.length, 3);
    assert.ok(hp.tecnicas['busca por segredos'] === 1);
    const al = (await http.j(app.base, '/admin/alertas', { token: t })).json.alertas;
    assert.equal(al.filter((a) => a.type === 'honeypot').length, 3);
    // usuário legítimo navegando normalmente não dispara isca
    await http.j(app.base, '/health'); await http.login(app.base, 'ana', 'Ana-Teste-Lab-2026');
    assert.equal((await http.j(app.base, '/admin/honeypot', { token: t })).json.eventos.length, 3);
  } finally { await app.close(); }
});

test('política de senha recusa senhas fracas', () => {
  for (const w of ['123456', 'senha', 'admin', 'Glina2026', 'abcdefghijkl']) assert.equal(passwordPolicy(w), false, w);
  assert.equal(passwordPolicy('Ana-Teste-Lab-2026'), true);
});
