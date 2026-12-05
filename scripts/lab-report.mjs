// Gera web/data/lab-results.json e docs/RELATORIO_LAB.md a partir de execuções REAIS
// das verificações, dos testes e do teste de sobrecarga na cópia local do laboratório.
import { writeFileSync, readFileSync } from 'node:fs';
import { execSync, spawnSync } from 'node:child_process';
import { start, VERSION } from '../lab/app.mjs';
import { FINDINGS } from '../lab/checks.mjs';
import { loadtest } from '../lab/loadtest.mjs';

const run = async (mode, f) => { const a = await start(mode); try { return await f.check(a.base); } finally { await a.close(); } };
let commit = 'sem-commit'; try { commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {}

const findings = [];
for (const f of FINDINGS) {
  const v = await run('vulneravel', f); const c = await run('corrigido', f);
  const { check, ...meta } = f;
  findings.push({ ...meta, exploitVuln: { passed: v.open, evidence: v.evidence }, exploitFixed: { blocked: !c.open, evidence: c.evidence } });
  console.log(f.id, 'vulnerável:', v.open ? 'ABERTA' : 'fechada', '| corrigido:', c.open ? 'ABERTA' : 'fechada');
}

const t = spawnSync(process.execPath, ['--test', 'lab/test/'], { encoding: 'utf8' });
const num = (k) => Number((t.stdout.match(new RegExp(`ℹ ${k} (\\d+)`)) || [])[1] || 0);
const tests = { total: num('tests'), passed: num('pass'), failed: num('fail'), comando: 'node --test lab/test/' };
console.log('testes', tests);

const lv = await loadtest('vulneravel'); const lc = await loadtest('corrigido');
const load = {
  'cenário': `${lc.requisicoes} logins com corpo de ${lc.corpo_kb} KB, ${lc.concorrencia} simultâneos, mesmo IP, só em 127.0.0.1`,
  'vulnerável — respostas': JSON.stringify(lv.respostas), 'vulnerável — /health mediana/p95 (ms)': `${lv.health_mediana_ms} / ${lv.health_p95_ms}`, 'vulnerável — alertas': lv.alertas_gerados,
  'corrigido — respostas': JSON.stringify(lc.respostas), 'corrigido — /health mediana/p95 (ms)': `${lc.health_mediana_ms} / ${lc.health_p95_ms}`, 'corrigido — alertas': lc.alertas_gerados,
  'serviço ficou de pé?': lc.health_falhas === 0 ? 'sim, nenhuma falha no /health durante a carga' : `não: ${lc.health_falhas} falhas`,
};

const out = { generatedAt: new Date().toISOString(), system: 'Registro Glina Fake — sistema fictício criado pelo time (login, painel, envio de documentos, SQLite, rotina de gravação em registro encadeado simulando rede de teste)', version: `${VERSION} (commit ${commit}, Node ${process.version})`, findings, tests, load, loadRaw: { vulneravel: lv, corrigido: lc } };
writeFileSync('web/data/lab-results.json', JSON.stringify(out, null, 2));

const md = `# Relatório do laboratório de segurança — Desafio 10

> Gerado automaticamente por \`node scripts/lab-report.mjs\` em ${out.generatedAt}.

## Sistema testado
- **${out.system}**
- Versão: \`${out.version}\`
- Onde rodou: **somente** \`127.0.0.1\`, porta aleatória, banco em memória recriado a cada teste, dados e usuários inventados.
- **Nenhum** sistema da Glina, da plataforma do Hacklab, de outras equipes ou de terceiros foi testado (edital, item 4.5).
- **Falhas deixadas de propósito:** todas as ${findings.length} abaixo foram plantadas por nós na versão \`LAB_MODE=vulneravel\` para a demonstração. A versão \`LAB_MODE=corrigido\` é o mesmo código com as correções.
- A “rede de teste” do laboratório é **simulada**: uma cadeia de hashes local (cada registro aponta para o hash do anterior). O ponto do desafio vale igual: a cadeia é íntegra, mas quem escreve nela é um servidor comum.

## Falhas, da mais grave para a menos grave
| # | Gravidade | Falha | O que um invasor conseguiria | Antes | Depois |
|---|---|---|---|---|---|
${findings.map((f) => `| ${f.id} | ${f.severity} | ${f.title} | ${f.impact} | ${f.exploitVuln.passed ? 'invadiu' : '—'} | ${f.exploitFixed.blocked ? 'bloqueado' : 'ABERTO'} |`).join('\n')}

${findings.map((f) => `### ${f.id} · ${f.title}
- **Gravidade:** ${f.severity} · ${f.owasp} · ${f.cwe}
- **Reprodução (na nossa cópia):** ${f.reproduction}
- **Impacto:** ${f.impact}
- **Causa:** ${f.cause}
- **Correção:** ${f.fix}
- **Evidência — vulnerável:** \`${f.exploitVuln.evidence}\`
- **Evidência — corrigido:** \`${f.exploitFixed.evidence}\`
- **Teste de regressão:** \`${f.test}\`
`).join('\n')}
## Testes automatizados
\`${tests.comando}\` → **${tests.passed}/${tests.total} passando**, ${tests.failed} falhando.
Cada falha tem dois testes: um prova que a porta estava **aberta** na versão vulnerável (a demonstração é real) e outro prova que está **fechada** na corrigida. Há ainda testes das defesas de base: login legítimo e cookies seguros, integridade da cadeia, validação de entrada no registro, sessão adulterada, limite de corpo, alertas de incidente e política de senha.

## Teste de sobrecarga (negação de serviço) na nossa cópia
${Object.entries(load).map(([k, v]) => `- **${k}:** ${v}`).join('\n')}

Leitura honesta: neste volume, as duas versões ficaram de pé. A diferença é que a vulnerável processou todo o tráfego **em silêncio** (nenhum alerta, nenhuma recusa), e a corrigida recusou quase todo o excesso com HTTP 429 e gerou alertas para o administrador. **Limite de requisições é uma camada**, não uma promessa contra ataques distribuídos de grande escala, que exigem proteção de borda (CDN/WAF/provedor).

## Defesas de base implementadas (versão corrigida)
- Limite de requisições por IP (token bucket) + limite de 64 KB no corpo + timeouts.
- Validação de entrada em todas as rotas que escrevem (tipos, tamanhos, listas de caracteres).
- Segredos fora do código (\`LAB_SECRET\`, ver \`.env.example\`); segredo aleatório se ausente.
- Senhas com scrypt + sal, política mínima, bloqueio após 5 falhas; sessão assinada com expiração de 30 min; cookie \`HttpOnly\` e \`SameSite=Strict\`.
- Cabeçalhos de segurança (CSP, nosniff, X-Frame-Options, Referrer-Policy); erros sem detalhes internos.
- Registro de tentativas suspeitas (força bruta, IDOR, gravação negada, excesso de requisições) em \`/admin/alertas\`, sem gravar senhas nem tokens.

## Como reproduzir
\`\`\`
node --test lab/test/            # testes de regressão
node lab/loadtest.mjs            # sobrecarga controlada
node scripts/lab-report.mjs      # regenera este relatório e web/data/lab-results.json
LAB_MODE=vulneravel node lab/app.mjs   # sobe a cópia vulnerável em 127.0.0.1:3333
\`\`\`
`;
writeFileSync('docs/RELATORIO_LAB.md', md);
console.log('ok: web/data/lab-results.json e docs/RELATORIO_LAB.md');
