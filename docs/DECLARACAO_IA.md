# Declaração de uso de inteligência artificial

**Ferramentas usadas:** Claude Code (Anthropic, modelo Claude Opus 5.5), em modo de **squad de agentes**, orquestrado pelo participante Renato Toi.

| Agente | O que fez |
|---|---|
| Agente principal (orquestrador) | Leitura do edital, do grupo oficial e do enunciado; escolha do desafio; contrato entre módulos; interface (`web/index.html`, `web/js/app.js`, CSS); laboratório (`lab/`), testes e relatório; protocolo e roteiro de 30 minutos; documentação; publicação. |
| Agente Verificador | Registro oficial assinado (Ed25519), verificador “isto é oficial?”, heurísticas de golpe, conjunto de mensagens fictícias e avaliação (`web/js/verifier.js`, `web/js/heuristics.js`, `scripts/`). |
| Agente Decodificador | Decodificação de transações fictícias, classificação de risco, simulação antes/depois e casos de teste (`web/js/decoder.js`, `web/data/transactions.json`). |
| Frentes de saturação (4 agentes simultâneos) | Geradores de atacantes e usuários sintéticos, rodadas de melhoria medidas em lotes reservados até a saturação (mensagens, identificadores, transações, laboratório). |
| Frentes da madrugada de 05/12 (3 agentes simultâneos) | Honeypot com métricas e rodadas até a saturação (`lab/honeypot-rounds.mjs`); relatório de comportamento com assistente diário (`web/js/comportamento*.js`); treinos de golpe simulado com casos reais noticiados (`web/golpe-simulado.html`, `web/data/casos-reais.json`, casos resumidos a partir de buscas na web, com link para a fonte). |
| Agente Rede | Núcleo da Rede Lina: troca de indicadores com privacidade, pacotes de regras assinados, treinos de golpe simulados, honeypot simulado e radar de tendências (`web/js/rede.js`). |

**Como verificamos:** todo módulo tem testes automatizados (`node --test "tests/*.test.mjs" "lab/test/*.test.mjs"`, 232 testes, também rodando no GitHub Actions a cada envio). As métricas de acerto e de falso alarme são recalculadas ao vivo na demo, com os erros expostos.

**Dados:** todos os dados (mensagens, domínios `.example`, telefones, carteiras, usuários do laboratório, notícias do radar) foram criados para o projeto e são fictícios. Nenhum dado pessoal real foi usado.

**Conteúdo gerado por IA e licenças:** o código e os textos foram gerados com apoio da IA e revisados/testados. Os termos de uso da ferramenta permitem ao usuário usar e licenciar os resultados. Componentes de terceiros: `@noble/ed25519` (licença MIT), imagens da mascote Lina (kit oficial do Hacklab para participantes). Nenhum componente copyleft.
