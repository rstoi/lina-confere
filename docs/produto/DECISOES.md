# Decisões de produto

## Esperando o humano
- *(nenhuma: as quatro decisões de 07/12 foram tomadas pelo humano, seguindo as recomendações do gerente; o histórico das opções está no commit 4b11b0d)*

## Tomadas
| Data | Decisão | Quem | Por quê | Evidência |
|---|---|---|---|---|
| 2026-12-05 | Padrão publicado com limiar 0,3/0,6 (99% de proteção, mais alarme falso) | Humano | Meta de 99% de proteção | Conjunto K (validação); lacrados P a W: 993/1000 golpes, alarme falso 2,8% |
| 2026-12-06 | Criada a gestão de produto por squad de agentes, com conjuntos lacrados controlados em `conjuntos.json` | Humano | Evoluir a Lina com valor entregue, percebido e capturado | `docs/produto/README.md` |
| 2026-12-07 | **Recusado:** sinal `familia_conhecida` (conversa de família com marca de relação limita a regra a "atenção" e impede o vermelho do reforçado) | Gerente | Não cumpriu o critério: alarme falso nos lacrados P a W 17/600 → 16/600 (meta ≤ 11); no X, alarme falso 12 → 12 e golpes 67 → 66/89. Só melhorava treino (34 → 27/1500) e desenvolvimento (5 → 2/300) | Patch em `recusados/2026-12-07-familia-conhecida.patch` |
| 2026-12-07 | **Aceito:** correção dos 3 achados altos do red team e do zip bomba na importação do WhatsApp e no mural | Gerente | Um golpe escondido por palavra comum ou anexo digitado era descartado; uma mensagem enorme travava o app | PoC refeita pelo gerente: os golpes de evasão agora ficam vermelhos; importação longa 71 s → 0,09 s; bomba recusada em 3 ms; 266/266 testes verdes |
| 2026-12-07 | Conjunto X (cego, dinheiro em família, 200 mensagens) entra nos lacrados | Gerente | Prova nova; medida no código antigo e no recusado, sem ajuste olhando os erros | Painel 07/12 |
| 2026-12-07 | Textos da proteção reforçada passam a usar o número do painel | Gerente (humano pode reverter) | Honestidade: o texto prometia menos alarme falso do que o medido | `comunicacao/2026-12-07-numeros-honestos.md` |
| 2026-12-07 | **Conjunto X sai dos lacrados** e vai para `desenvolvimento`; o dev pode estudar os erros. Pedir dois conjuntos cegos novos de dinheiro em família (Y e Z) para repor a prova | Humano (seguiu a recomendação do gerente) | X é a única prova focada em família e o trabalho com treino não alcançou o tipo de erro dele | X: 67/89 golpes (75,3%), 12/100 alarmes falsos |
| 2026-12-07 | **Experimento "amarelo forte" autorizado:** o vermelho que vem só do modelo reforçado vira "amarelo forte" com a ação "confirme antes de pagar", **atrás de uma opção desligada por padrão**, medido nos lacrados e com 3 personas. Trocar o padrão publicado volta ao humano com os números | Humano (seguiu a recomendação do gerente) | Só ~19% dos vermelhos seriam golpe se 1% das mensagens for golpe | Agregado P a X: alarme falso 4,1% |
| 2026-12-07 | **Mantidos os números novos na interface** ("1 em cada 25", "97 em cada 100") | Humano (seguiu a recomendação do gerente) | Honestidade | `comunicacao/2026-12-07-numeros-honestos.md` |
| 2026-12-07 | **Corrigir os achados médios do red team antes de qualquer publicação**, começando pelo convite forjado | Humano (seguiu a recomendação do gerente) | O convite forjado ameaça a confiança da Família | `redteam/2026-12-07-whatsapp-mural.md` |
| 2026-12-07 | **Ciclos contínuos:** cada ciclo dispara o seguinte assim que termina, sem agenda nem intervalo. A cadeia para se os testes falharem, se o ciclo não produzir mudança ou se existir `docs/produto/PARAR` | Humano | Evolução contínua | `cloud/ciclo.sh` |
