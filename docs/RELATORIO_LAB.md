# Relatório do laboratório de segurança — Desafio 10

> Gerado automaticamente por `node scripts/lab-report.mjs` em 2026-12-05T01:44:00.344Z.

## Sistema testado
- **Registro Glina Fake — sistema fictício criado pelo time (login, painel, envio de documentos, SQLite, rotina de gravação em registro encadeado simulando rede de teste)**
- Versão: `registro-glina-fake 1.0.0 (commit sem-commit, Node v26.13.1)`
- Onde rodou: **somente** `127.0.0.1`, porta aleatória, banco em memória recriado a cada teste, dados e usuários inventados.
- **Nenhum** sistema da Glina, da plataforma do Hacklab, de outras equipes ou de terceiros foi testado (edital, item 4.5).
- **Falhas deixadas de propósito:** todas as 8 abaixo foram plantadas por nós na versão `LAB_MODE=vulneravel` para a demonstração. A versão `LAB_MODE=corrigido` é o mesmo código com as correções.
- A “rede de teste” do laboratório é **simulada**: uma cadeia de hashes local (cada registro aponta para o hash do anterior). O ponto do desafio vale igual: a cadeia é íntegra, mas quem escreve nela é um servidor comum.

## Falhas, da mais grave para a menos grave
| # | Gravidade | Falha | O que um invasor conseguiria | Antes | Depois |
|---|---|---|---|---|---|
| V01 | critica | Injeção de SQL no login | Entrar como administrador sem saber a senha e, a partir daí, aprovar gravações falsas no registro de cotas. | invadiu | bloqueado |
| V08 | critica | Rotina que grava no registro aceita pedido sem login (faz o sistema “escrever a mentira”) | Qualquer pessoa cria cotas do nada para uma carteira e o registro encadeado aceita como se fosse aprovado pelo admin — a blockchain fica íntegra, mas com dado falso. | invadiu | bloqueado |
| V03 | critica | Segredo de sessão escrito no código-fonte | Quem lê o código (ou um vazamento dele) fabrica uma sessão de administrador válida sem senha nenhuma. | invadiu | bloqueado |
| V05 | alta | Investidor lê documento de outro investidor (IDOR) | Vazamento de comprovantes e CPF de outros clientes — matéria-prima para golpes personalizados contra eles. | invadiu | bloqueado |
| V02 | alta | Script escondido no nome do documento executa no painel do administrador | O navegador do administrador roda código do atacante dentro do painel: pode aprovar gravações ou roubar a sessão. | invadiu | bloqueado |
| V04 | alta | Senhas fracas, guardadas em texto puro e tentativas ilimitadas | Adivinhação automática de senhas (força bruta) e, se o banco vazar, todas as senhas ficam expostas. | invadiu | bloqueado |
| V07 | media | Envio de qualquer tipo de arquivo (HTML/SVG com script) e nomes com caminho | Hospedar página de phishing “dentro” do domínio da empresa ou arquivo malicioso para o atendimento abrir. | invadiu | bloqueado |
| V06 | media | Sem limite de requisições nem de tamanho (sobrecarga / negação de serviço) | Um único computador derruba ou deixa lento o serviço que grava as cotas, e ninguém é avisado. | invadiu | bloqueado |

### V01 · Injeção de SQL no login
- **Gravidade:** critica · A03:2021 Injection · CWE-89
- **Reprodução (na nossa cópia):** POST /login com usuário admin'-- e qualquer senha.
- **Impacto:** Entrar como administrador sem saber a senha e, a partir daí, aprovar gravações falsas no registro de cotas.
- **Causa:** A consulta SQL era montada juntando texto digitado pelo usuário.
- **Correção:** Consulta parametrizada (prepared statement) + validação de tipo e tamanho dos campos.
- **Evidência — vulnerável:** `POST /login {username:"admin'--"} → HTTP 200 {"ok":true,"usuario":"admin","papel":"admin","token":"eyJ1aWQiOjEsInJvbGUiOiJhZG1pbiIsInVzZXJuYW1lIjoiYWRtaW4iLCJleHAiOj`
- **Evidência — corrigido:** `POST /login {username:"admin'--"} → HTTP 401 {"erro":"usuário ou senha incorretos"}`
- **Teste de regressão:** `lab/test/lab.test.mjs`

### V08 · Rotina que grava no registro aceita pedido sem login (faz o sistema “escrever a mentira”)
- **Gravidade:** critica · A01:2021 Broken Access Control · CWE-862 / CWE-915
- **Reprodução (na nossa cópia):** POST /api/ledger sem sessão com {investor:"golpista", quotas:999999, approvedBy:"admin"}.
- **Impacto:** Qualquer pessoa cria cotas do nada para uma carteira e o registro encadeado aceita como se fosse aprovado pelo admin — a blockchain fica íntegra, mas com dado falso.
- **Causa:** Rota sem autenticação/autorização e que confiava em campo “approvedBy” vindo do corpo (atribuição em massa).
- **Correção:** Exige sessão de administrador, ignora campos de papel/aprovador do corpo, valida investidor e limites de cotas, registra tentativa negada como alerta.
- **Evidência — vulnerável:** `POST /api/ledger sem login → HTTP 201 {"investor":"golpista","quotas":999999,"approvedBy":"admin","prev":"a65db4e2ef8c3d3085856d64c3039a1c69449f0ed80ff0a8a5882b68f3140732","hash"`
- **Evidência — corrigido:** `POST /api/ledger sem login → HTTP 403 {"erro":"somente administrador autenticado"}`
- **Teste de regressão:** `lab/test/lab.test.mjs`

### V03 · Segredo de sessão escrito no código-fonte
- **Gravidade:** critica · A02:2021 Cryptographic Failures · CWE-798
- **Reprodução (na nossa cópia):** Assinar {role:"admin"} com HMAC-SHA256 usando o segredo encontrado no código e chamar GET /admin.
- **Impacto:** Quem lê o código (ou um vazamento dele) fabrica uma sessão de administrador válida sem senha nenhuma.
- **Causa:** Constante HARDCODED_SECRET no código.
- **Correção:** Segredo lido de variável de ambiente (LAB_SECRET) ou gerado aleatoriamente a cada início; .env.example sem valor real; sessão com expiração.
- **Evidência — vulnerável:** `GET /admin com sessão forjada → HTTP 200`
- **Evidência — corrigido:** `GET /admin com sessão forjada → HTTP 403`
- **Teste de regressão:** `lab/test/lab.test.mjs`

### V05 · Investidor lê documento de outro investidor (IDOR)
- **Gravidade:** alta · A01:2021 Broken Access Control · CWE-639
- **Reprodução (na nossa cópia):** Logado como ana, GET /api/documentos/2 (documento do joao).
- **Impacto:** Vazamento de comprovantes e CPF de outros clientes — matéria-prima para golpes personalizados contra eles.
- **Causa:** A rota buscava o documento só pelo número, sem conferir o dono.
- **Correção:** Confere dono ou papel admin; responde 404 (não revela existência) e registra alerta.
- **Evidência — vulnerável:** `ana → GET /api/documentos/2 → HTTP 200 comprovante-joao.pdf`
- **Evidência — corrigido:** `ana → GET /api/documentos/2 → HTTP 404 não encontrado`
- **Teste de regressão:** `lab/test/lab.test.mjs`

### V02 · Script escondido no nome do documento executa no painel do administrador
- **Gravidade:** alta · A03:2021 Injection (XSS) · CWE-79
- **Reprodução (na nossa cópia):** Enviar documento com nome <img src=x onerror=alert(1)>.pdf e abrir GET /admin como admin.
- **Impacto:** O navegador do administrador roda código do atacante dentro do painel: pode aprovar gravações ou roubar a sessão.
- **Causa:** Nome do arquivo inserido no HTML sem escapar; sem Content-Security-Policy.
- **Correção:** Validação do nome (lista de caracteres permitidos), escape de HTML na saída e cabeçalho CSP restritivo.
- **Evidência — vulnerável:** `painel contém o nome sem escape? true · CSP: ausente`
- **Evidência — corrigido:** `painel contém o nome sem escape? false · CSP: default-src 'none'; style-src 'unsafe-inline'`
- **Teste de regressão:** `lab/test/lab.test.mjs`

### V04 · Senhas fracas, guardadas em texto puro e tentativas ilimitadas
- **Gravidade:** alta · A07:2021 Identification and Authentication Failures · CWE-307 / CWE-256 / CWE-521
- **Reprodução (na nossa cópia):** Tentar 8 senhas comuns seguidas para o usuário admin.
- **Impacto:** Adivinhação automática de senhas (força bruta) e, se o banco vazar, todas as senhas ficam expostas.
- **Causa:** Sem política de senha, sem hash, sem bloqueio após falhas.
- **Correção:** Hash scrypt com sal, política mínima (12+ caracteres, maiúscula, minúscula, número), bloqueio de 15 min após 5 falhas e alerta.
- **Evidência — vulnerável:** `senha do admin adivinhada na lista de comuns: "admin"`
- **Evidência — corrigido:** `8 tentativas sem sucesso; último status HTTP 429 (429 = bloqueado)`
- **Teste de regressão:** `lab/test/lab.test.mjs`

### V07 · Envio de qualquer tipo de arquivo (HTML/SVG com script) e nomes com caminho
- **Gravidade:** media · A04:2021 Insecure Design · CWE-434
- **Reprodução (na nossa cópia):** POST /api/documentos com name "../../index.html", type text/html.
- **Impacto:** Hospedar página de phishing “dentro” do domínio da empresa ou arquivo malicioso para o atendimento abrir.
- **Causa:** Sem lista de tipos permitidos nem conferência do conteúdo real do arquivo.
- **Correção:** Lista de tipos (PDF/PNG/JPG) conferida pelos bytes iniciais, nome validado, limite de tamanho.
- **Evidência — vulnerável:** `upload de ../../index.html (text/html) → HTTP 201`
- **Evidência — corrigido:** `upload de ../../index.html (text/html) → HTTP 400`
- **Teste de regressão:** `lab/test/lab.test.mjs`

### V06 · Sem limite de requisições nem de tamanho (sobrecarga / negação de serviço)
- **Gravidade:** media · A04:2021 Insecure Design · CWE-770
- **Reprodução (na nossa cópia):** Disparar 300 requisições seguidas para /login a partir do mesmo IP.
- **Impacto:** Um único computador derruba ou deixa lento o serviço que grava as cotas, e ninguém é avisado.
- **Causa:** Sem limitador por IP, sem limite de corpo e sem timeouts.
- **Correção:** Limitador por IP (token bucket 20/s, rajada 40) com HTTP 429, corpo máximo de 64 KB, timeouts e alerta de incidente.
- **Evidência — vulnerável:** `300 requisições → 0 recusadas com HTTP 429`
- **Evidência — corrigido:** `300 requisições → 227 recusadas com HTTP 429`
- **Teste de regressão:** `lab/test/lab.test.mjs`

## Testes automatizados
`node --test lab/test/` → **24/24 passando**, 0 falhando.
Cada falha tem dois testes: um prova que a porta estava **aberta** na versão vulnerável (a demonstração é real) e outro prova que está **fechada** na corrigida. Há ainda testes das defesas de base: login legítimo e cookies seguros, integridade da cadeia, validação de entrada no registro, sessão adulterada, limite de corpo, alertas de incidente e política de senha.

## Teste de sobrecarga (negação de serviço) na nossa cópia
- **cenário:** 2000 logins com corpo de 32 KB, 100 simultâneos, mesmo IP, só em 127.0.0.1
- **vulnerável — respostas:** {"401":2000}
- **vulnerável — /health mediana/p95 (ms):** 89 / 180
- **vulnerável — alertas:** 0
- **corrigido — respostas:** {"401":5,"429":1995}
- **corrigido — /health mediana/p95 (ms):** 62 / 451
- **corrigido — alertas:** 64
- **serviço ficou de pé?:** sim, nenhuma falha no /health durante a carga

Leitura honesta: neste volume, as duas versões ficaram de pé. A diferença é que a vulnerável processou todo o tráfego **em silêncio** (nenhum alerta, nenhuma recusa), e a corrigida recusou quase todo o excesso com HTTP 429 e gerou alertas para o administrador. **Limite de requisições é uma camada**, não uma promessa contra ataques distribuídos de grande escala, que exigem proteção de borda (CDN/WAF/provedor).

## Defesas de base implementadas (versão corrigida)
- Limite de requisições por IP (token bucket) + limite de 64 KB no corpo + timeouts.
- Validação de entrada em todas as rotas que escrevem (tipos, tamanhos, listas de caracteres).
- Segredos fora do código (`LAB_SECRET`, ver `.env.example`); segredo aleatório se ausente.
- Senhas com scrypt + sal, política mínima, bloqueio após 5 falhas; sessão assinada com expiração de 30 min; cookie `HttpOnly` e `SameSite=Strict`.
- Cabeçalhos de segurança (CSP, nosniff, X-Frame-Options, Referrer-Policy); erros sem detalhes internos.
- Registro de tentativas suspeitas (força bruta, IDOR, gravação negada, excesso de requisições) em `/admin/alertas`, sem gravar senhas nem tokens.

## Como reproduzir
```
node --test lab/test/            # testes de regressão
node lab/loadtest.mjs            # sobrecarga controlada
node scripts/lab-report.mjs      # regenera este relatório e web/data/lab-results.json
LAB_MODE=vulneravel node lab/app.mjs   # sobe a cópia vulnerável em 127.0.0.1:3333
```
