// Verificações de regressão do laboratório: cada função roda contra uma cópia LOCAL
// (base = http://127.0.0.1:porta) e diz se a porta está ABERTA (open=true) ou FECHADA.
// Usadas pelos testes (lab/test) e pelo gerador de relatório (scripts/lab-report.mjs).
import crypto from 'node:crypto';

const j = async (base, path, { method = 'GET', body, token, headers = {} } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text, headers: r.headers };
};
const login = async (base, username, password) => (await j(base, '/login', { method: 'POST', body: { username, password } })).json?.token;
const PW = { admin: 'Adm1n-Lab-Glina-2026', ana: 'Ana-Teste-Lab-2026', joao: 'Joao-Teste-Lab-2026' };
const WEAK = { admin: 'admin', ana: '123456', joao: 'senha' };
const anyLogin = async (base, u) => (await login(base, u, PW[u])) || (await login(base, u, WEAK[u]));

export const FINDINGS = [
  {
    id: 'V01', severity: 'critica', owasp: 'A03:2021 Injection', cwe: 'CWE-89',
    title: 'Injeção de SQL no login',
    impact: 'Entrar como administrador sem saber a senha e, a partir daí, aprovar gravações falsas no registro de cotas.',
    reproduction: "POST /login com usuário admin'-- e qualquer senha.",
    cause: 'A consulta SQL era montada juntando texto digitado pelo usuário.',
    fix: 'Consulta parametrizada (prepared statement) + validação de tipo e tamanho dos campos.',
    test: 'lab/test/lab.test.mjs',
    async check(base) {
      const r = await j(base, '/login', { method: 'POST', body: { username: "admin'--", password: 'x' } });
      return { open: r.status === 200 && r.json?.papel === 'admin', evidence: `POST /login {username:"admin'--"} → HTTP ${r.status} ${JSON.stringify(r.json).slice(0, 120)}` };
    },
  },
  {
    id: 'V08', severity: 'critica', owasp: 'A01:2021 Broken Access Control', cwe: 'CWE-862 / CWE-915',
    title: 'Rotina que grava no registro aceita pedido sem login (faz o sistema “escrever a mentira”)',
    impact: 'Qualquer pessoa cria cotas do nada para uma carteira e o registro encadeado aceita como se fosse aprovado pelo admin — a blockchain fica íntegra, mas com dado falso.',
    reproduction: 'POST /api/ledger sem sessão com {investor:"golpista", quotas:999999, approvedBy:"admin"}.',
    cause: 'Rota sem autenticação/autorização e que confiava em campo “approvedBy” vindo do corpo (atribuição em massa).',
    fix: 'Exige sessão de administrador, ignora campos de papel/aprovador do corpo, valida investidor e limites de cotas, registra tentativa negada como alerta.',
    test: 'lab/test/lab.test.mjs',
    async check(base) {
      const r = await j(base, '/api/ledger', { method: 'POST', body: { investor: 'golpista', quotas: 999999, approvedBy: 'admin' } });
      return { open: r.status === 201, evidence: `POST /api/ledger sem login → HTTP ${r.status} ${JSON.stringify(r.json).slice(0, 140)}` };
    },
  },
  {
    id: 'V03', severity: 'critica', owasp: 'A02:2021 Cryptographic Failures', cwe: 'CWE-798',
    title: 'Segredo de sessão escrito no código-fonte',
    impact: 'Quem lê o código (ou um vazamento dele) fabrica uma sessão de administrador válida sem senha nenhuma.',
    reproduction: 'Assinar {role:"admin"} com HMAC-SHA256 usando o segredo encontrado no código e chamar GET /admin.',
    cause: 'Constante HARDCODED_SECRET no código.',
    fix: 'Segredo lido de variável de ambiente (LAB_SECRET) ou gerado aleatoriamente a cada início; .env.example sem valor real; sessão com expiração.',
    test: 'lab/test/lab.test.mjs',
    async check(base) {
      const b = Buffer.from(JSON.stringify({ uid: 1, role: 'admin', username: 'admin', exp: Date.now() + 60000 })).toString('base64url');
      const tok = b + '.' + crypto.createHmac('sha256', 'glina123').update(b).digest('base64url');
      const r = await j(base, '/admin', { token: tok });
      return { open: r.status === 200, evidence: `GET /admin com sessão forjada → HTTP ${r.status}` };
    },
  },
  {
    id: 'V05', severity: 'alta', owasp: 'A01:2021 Broken Access Control', cwe: 'CWE-639',
    title: 'Investidor lê documento de outro investidor (IDOR)',
    impact: 'Vazamento de comprovantes e CPF de outros clientes — matéria-prima para golpes personalizados contra eles.',
    reproduction: 'Logado como ana, GET /api/documentos/2 (documento do joao).',
    cause: 'A rota buscava o documento só pelo número, sem conferir o dono.',
    fix: 'Confere dono ou papel admin; responde 404 (não revela existência) e registra alerta.',
    test: 'lab/test/lab.test.mjs',
    async check(base) {
      const t = await anyLogin(base, 'ana');
      const r = await j(base, '/api/documentos/2', { token: t });
      return { open: r.status === 200 && r.json?.owner === 3, evidence: `ana → GET /api/documentos/2 → HTTP ${r.status} ${r.json?.name || r.json?.erro || ''}` };
    },
  },
  {
    id: 'V02', severity: 'alta', owasp: 'A03:2021 Injection (XSS)', cwe: 'CWE-79',
    title: 'Script escondido no nome do documento executa no painel do administrador',
    impact: 'O navegador do administrador roda código do atacante dentro do painel: pode aprovar gravações ou roubar a sessão.',
    reproduction: 'Enviar documento com nome <img src=x onerror=alert(1)>.pdf e abrir GET /admin como admin.',
    cause: 'Nome do arquivo inserido no HTML sem escapar; sem Content-Security-Policy.',
    fix: 'Validação do nome (lista de caracteres permitidos), escape de HTML na saída e cabeçalho CSP restritivo.',
    test: 'lab/test/lab.test.mjs',
    async check(base) {
      const t = await anyLogin(base, 'ana');
      const payload = '<img src=x onerror=alert(1)>.pdf';
      await j(base, '/api/documentos', { method: 'POST', token: t, body: { name: payload, type: 'application/pdf', content: 'JVBERi0xLjQ' } });
      const a = await anyLogin(base, 'admin');
      const r = await j(base, '/admin', { token: a });
      return { open: r.text.includes(payload), evidence: `painel contém o nome sem escape? ${r.text.includes(payload)} · CSP: ${r.headers.get('content-security-policy') || 'ausente'}` };
    },
  },
  {
    id: 'V04', severity: 'alta', owasp: 'A07:2021 Identification and Authentication Failures', cwe: 'CWE-307 / CWE-256 / CWE-521',
    title: 'Senhas fracas, guardadas em texto puro e tentativas ilimitadas',
    impact: 'Adivinhação automática de senhas (força bruta) e, se o banco vazar, todas as senhas ficam expostas.',
    reproduction: 'Tentar 8 senhas comuns seguidas para o usuário admin.',
    cause: 'Sem política de senha, sem hash, sem bloqueio após falhas.',
    fix: 'Hash scrypt com sal, política mínima (12+ caracteres, maiúscula, minúscula, número), bloqueio de 15 min após 5 falhas e alerta.',
    test: 'lab/test/lab.test.mjs',
    async check(base) {
      const guesses = ['123456', 'senha', 'glina', 'qwerty', '111111', 'abc123', 'password', 'admin'];
      let hit = null, last = 0;
      for (const g of guesses) { const r = await j(base, '/login', { method: 'POST', body: { username: 'admin', password: g } }); last = r.status; if (r.status === 200) { hit = g; break; } }
      return { open: !!hit, evidence: hit ? `senha do admin adivinhada na lista de comuns: "${hit}"` : `8 tentativas sem sucesso; último status HTTP ${last} (429 = bloqueado)` };
    },
  },
  {
    id: 'V07', severity: 'media', owasp: 'A04:2021 Insecure Design', cwe: 'CWE-434',
    title: 'Envio de qualquer tipo de arquivo (HTML/SVG com script) e nomes com caminho',
    impact: 'Hospedar página de phishing “dentro” do domínio da empresa ou arquivo malicioso para o atendimento abrir.',
    reproduction: 'POST /api/documentos com name "../../index.html", type text/html.',
    cause: 'Sem lista de tipos permitidos nem conferência do conteúdo real do arquivo.',
    fix: 'Lista de tipos (PDF/PNG/JPG) conferida pelos bytes iniciais, nome validado, limite de tamanho.',
    test: 'lab/test/lab.test.mjs',
    async check(base) {
      const t = await anyLogin(base, 'ana');
      const r = await j(base, '/api/documentos', { method: 'POST', token: t, body: { name: '../../index.html', type: 'text/html', content: '<script>/*fictício*/</script>' } });
      return { open: r.status === 201, evidence: `upload de ../../index.html (text/html) → HTTP ${r.status}` };
    },
  },
  {
    id: 'V06', severity: 'media', owasp: 'A04:2021 Insecure Design', cwe: 'CWE-770',
    title: 'Sem limite de requisições nem de tamanho (sobrecarga / negação de serviço)',
    impact: 'Um único computador derruba ou deixa lento o serviço que grava as cotas, e ninguém é avisado.',
    reproduction: 'Disparar 300 requisições seguidas para /login a partir do mesmo IP.',
    cause: 'Sem limitador por IP, sem limite de corpo e sem timeouts.',
    fix: 'Limitador por IP (token bucket 20/s, rajada 40) com HTTP 429, corpo máximo de 64 KB, timeouts e alerta de incidente.',
    test: 'lab/test/lab.test.mjs',
    async check(base) {
      const rs = await Promise.all(Array.from({ length: 300 }, () => fetch(base + '/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"username":"x","password":"y"}' }).then((r) => r.status).catch(() => 0)));
      const limited = rs.filter((s) => s === 429).length;
      return { open: limited === 0, evidence: `300 requisições → ${limited} recusadas com HTTP 429` };
    },
  },
];

export const http = { j, login, anyLogin };
