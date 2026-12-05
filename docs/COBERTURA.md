# Cobertura do enunciado do Desafio 10, com testes e confirmações

Cada item do enunciado ("O que é esperado na solução" e os três níveis) aparece abaixo com o que entregamos, onde está, como foi testado e o que **não** foi feito.

- **Testes:** `node --test "tests/*.test.mjs" "lab/test/*.test.mjs"` executa **234 testes, todos passando**. Eles também rodam no GitHub Actions a cada envio.
- **Confirmações:** "Confirmado no navegador" quer dizer que a demo publicada (https://rstoi.github.io/lina-confere/) ou a cópia local foi aberta e conferida.

## O que é esperado na solução

| Item do enunciado | Entrega | Testes automatizados | Outras confirmações | Lacunas honestas |
|---|---|---|---|---|
| **Protocolo de verificação** (selo, código de sessão ou página "isto é oficial?") | Aba 3 (protocolo, código de sessão, 3 regras de ouro); aba 1 (página "isto é oficial?"); `selo.html` (selo verificável) | `tests/verifier.test.mjs` (24): códigos de sessão válidos, vencidos e revogados (o selo em si não tem teste automatizado) | Tour guiado de 40 s e vídeo de 2:43 mostram o fluxo | O código de sessão depende de o assessor real gerá-lo; o protocolo não impede um golpe por voz sem esse passo |
| **Roteiro de resposta nos primeiros 30 minutos** | Aba 3, com etapas de 0 a 30 minutos, papéis e mensagens prontas | Não se aplica (é texto de processo) | Revisado no vídeo e nos slides | Não foi ensaiado com uma equipe real |
| **Serviço "cola link, código ou carteira"**, com resposta oficial ou não reconhecido contra um registro assinado | Aba 1; `web/js/verifier.js`; `web/data/registry.json` assinado com Ed25519 (versão, validade, revogação) | `verifier.test.mjs` (24): assinatura, registro adulterado, registro vencido, revogado, imitação por homóglifos, punycode, Damerau-Levenshtein, envenenamento de carteira. `synth-ids.test.mjs` (32): identificadores sintéticos | Aba 7 simula registro adulterado ou vencido e a Lina se recusa a dar selo. **Saturação de identificadores:** 96,5–99% de detecção de imitações com 0% de alarme falso no lote reservado | "Oficial" prova correspondência com o registro, não que o investimento seja bom |
| **Relatório do laboratório**: sistema, versão, falhas por gravidade, demonstração na nossa cópia, impacto e falhas deixadas de propósito | `docs/RELATORIO_LAB.md`; `lab/` (Node 26, `node:http` + `node:sqlite`, modos `vulneravel` e `corrigido`, só em 127.0.0.1) | `lab/test/lab.test.mjs` (10): cada falha "invadiu" na versão vulnerável e foi "bloqueada" na corrigida | 8 falhas ordenadas: 3 críticas (SQL injection, escrita no registro sem login, segredo no código), 3 altas (IDOR, XSS, senhas fracas), 2 médias (upload perigoso, sem limite). O relatório diz que foram deixadas de propósito | A cópia é nossa e simples; não é um sistema de produção |
| **Correções com testes** e defesas de base (limite de requisições, validação de entrada, segredos fora do código, senhas e sessões) | Modo `corrigido`: consultas parametrizadas, escape, scrypt, bloqueio por usuário+IP, segredo em variável de ambiente, cookies HttpOnly/SameSite, limite de taxa e de tamanho, tipos de arquivo permitidos | `lab.test.mjs` (10); `lab/test/fuzz.test.mjs`: 10 perfis de atacante × 5 de usuário legítimo | **Saturação do laboratório:** 10/10 atacantes bloqueados e alertados, 0 usuários legítimos prejudicados. O fuzzer achou 3 falhas novas, já corrigidas: atacante trancando a conta da vítima, erro 500 com corpo nulo, conexão corrompida após 413 | Limite de taxa é uma camada; não protege contra DDoS distribuído (precisa de borda/CDN) |
| **Decodificação de transações fictícias** (função, parâmetros, contrato, alerta para autorização excessiva e endereço desconhecido) | Aba 2; `web/js/decoder.js`, um decodificador de ABI escrito à mão | `tests/decoder.test.mjs` (11); `synth-tx.test.mjs` (13) | **Saturação de transações:** 100% de detecção com 0% de alarme falso no lote reservado (approve ilimitado, setApprovalForAll, permit, multicall aninhado, contrato desconhecido) | Só os seletores e contratos do cenário; não decodifica qualquer contrato do mundo |
| **Resumo em 1–2 frases em português** e risco (baixo, atenção, perigo) com justificativa, no tom da Lina | Aba 2; mascote Lina com poses por nível | `decoder.test.mjs` verifica frase e nível | Conferido no tour guiado | |
| **Demonstração com casos legítimos e maliciosos**: acertos, erros e taxa de falsos positivos | Aba 5: métricas calculadas ao vivo sobre 51 mensagens, com os erros expostos, e o painel "Aprimoramento até a saturação" | `heuristics.test.mjs` (19); `core.test.mjs` (4); `core-behavior.test.mjs` (5); `synth-messages.test.mjs` (15) | 51 mensagens: **92,6% de detecção, 0% de falso positivo, 96,1% de acerto**. Lotes sintéticos com 6.000 mensagens por medida e 15 rodadas: **proteção de 96,1–96,9% em frases inéditas**, 99,3% em 141 paráfrases escritas à mão, 0% de alarme falso, inclusive em mensagens legítimas virais (MBTI, ginástica de cadeira, Meu INSS, valores a receber, azeite) | Com 0% de alarme falso, 96–97% em frases inéditas; a proteção reforçada (ligada por padrão) fica acima de 99% em todos os seis lotes inéditos de teste (99,4–99,7%) com 1,1–1,3% de alarme falso (`tests/modelo.test.mjs`). O primeiro contato de romance e de pig butchering, sem pedido, fica amarelo. Os dados foram criados pelo time |
| **Avançado:** simulação da transação (saldo e permissões antes e depois) | Aba 2, quadro antes → depois | `decoder.test.mjs` | Conferido no tour | Simulação local, sem nó de blockchain |
| **Avançado:** assinatura verificável dos comunicados oficiais | Comunicados assinados com Ed25519; `selo.html` | `verifier.test.mjs` (assinatura do registro válida, adulterada ou vencida); `heuristics.test.mjs` (comunicado oficial que nega pedir senha não vira alarme) | Conferido na aba 7 | A "rede de teste" e a ancoragem do registro são **simuladas** (cadeia de hashes local), não uma testnet pública |
| **Avançado:** testes automatizados das heurísticas | 234 testes, incluindo usuários e atacantes sintéticos | Todos os arquivos acima | GitHub Actions verde a cada envio | |
| **Avançado:** monitoramento com alerta de incidente | Alertas do laboratório (força bruta, ataque distribuído, sessão adulterada, injeção, upload suspeito, enumeração) e honeypot com iscas e credenciais-canário | `lab.test.mjs`, `fuzz.test.mjs`, `lab/test/honeypot.test.mjs` | **Saturação do honeypot:** captura de atacantes de 1,4% → 92,3%, 0% de alarme falso, 100% de atribuição, nenhum vazamento | O invasor "baixo e lento", que usa senha roubada e age como usuário normal, não toca isca |

## Níveis

| Nível | Exigência | Situação |
|---|---|---|
| Fácil | Protocolo; roteiro de 30 minutos; 5 mensagens falsas classificadas; revisão de segurança sem código | **Coberto**: 51 mensagens (27 golpes) classificadas; revisão no relatório do laboratório |
| Médio | Serviço com registro assinado; laboratório próprio; pelo menos 3 falhas demonstradas, corrigidas e testadas | **Coberto**: 8 falhas, todas com teste |
| Difícil | Todas as falhas corrigidas e testadas | **Coberto**: 8/8, mais as 3 achadas pelo fuzzer |
| Difícil | Teste de sobrecarga com o serviço de pé | **Coberto**: `lab/loadtest.mjs`; a versão corrigida responde 429 e alerta, a vulnerável processa tudo em silêncio |
| Difícil | Limite de requisições e registro de tentativas suspeitas com alerta | **Coberto** (painel de alertas, honeypot) |
| Difícil | Decodificação e simulação antes da assinatura, com risco | **Coberto** |
| Difícil | Heurísticas contra phishing | **Coberto** |
| Difícil | Comunicados oficiais com assinatura verificável **em rede de teste** | **Parcial**: assinatura verificável e ancoragem simulada localmente; não publicamos em testnet pública |
| Difícil | Testes contra falsos positivos | **Coberto**: alarme falso medido em todas as frentes (0% no vermelho) |

## Além do enunciado (público vulnerável)

- **Rede Lina**, com consentimento: indicadores anônimos, regras assinadas por 2 de 3 mantenedores, radar de tendências. Testada em `rede.test.mjs` (19).
- **Relatório semanal de comportamento**: compara a pessoa com a rede, diz se houve melhora ou piora com teste estatístico e oferece continuar ou interromper. O assistente também se avalia e se ajusta todo dia. Testado em `comportamento.test.mjs` (17), com 30 dias simulados.
- **Treinos de golpe simulado** (`golpe-simulado.html`): 10 iscas realistas que terminam num alerta com casos reais noticiados e fonte; nada digitado é guardado. Testados em `golpe-simulado.test.mjs` (8). Os casos foram resumidos a partir dos resultados de busca, com link para a matéria.
- Extensão "Lina Sempre Ativa", modo sênior, tour de 40 s, vídeo de 2:43.
