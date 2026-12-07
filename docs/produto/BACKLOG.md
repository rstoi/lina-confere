# Backlog de produto

Notas de 1 a 5: **P**roteção, p**E**rcepção, **C**aptura, esforço (5 = fácil), risco (5 = seguro). O gerente reordena este arquivo a cada ciclo. Última reordenação: 2026-12-07.

| # | Hipótese | P | E | C | Esf. | Risco | Critério de aceite | Status |
|---|---|---|---|---|---|---|---|---|
| 1 | **Dinheiro em família é o maior buraco, nos dois sentidos.** No conjunto cego X, a Lina pega 67/89 golpes (75%, IC 65% a 83%; 7 de 10 falsas vaquinhas passam) e dá 12/100 alarmes falsos. Se o dev estudar os erros do X (movido para `desenvolvimento`) e criar regras gerais para falsa vaquinha, falso parente sem troca de número e pedido de código por "parente", a proteção em família sobe para ≥ 90% sem subir o alarme falso. | 5 | 4 | 3 | 3 | 3 | Em dois conjuntos cegos novos (Y, Z) de dinheiro em família: golpes ≥ 90% e alarme falso ≤ 8%; P a W sem piorar (≥ 991/1000, alarme falso ≤ 18/600) | próximo (X já em `desenvolvimento`; pedir Y e Z ao `autor-conjunto-cego`) |
| 2 | **Red team, achados médios abertos:** convite forjado apaga a Família e põe o golpista como "conselheiro"; texto livre do convite no título; tipos de arquivo perigosos (.html, .svg, .ipa, "exe.") descartados; anonimização incompleta. | 3 | 3 | 3 | 4 | 5 | PoC `convite` e `evasao` falham; telefone, CNPJ, RG e CEP mascarados; testes de regressão | próximo (antes de qualquer publicação) |
| 3 | **Vermelho só com sinal claro.** Se o vermelho que vem só do modelo reforçado virar "amarelo forte" com a ação "confirme antes", o alarme falso vermelho cai e a confiança sobe sem perder ação segura. Agregado atual: 4,1% de alarme falso; só ~19% dos vermelhos são golpe se 1% das mensagens for golpe. | 3 | 5 | 3 | 3 | 3 | Experimento atrás de opção: alarme falso vermelho < 1,5% nos lacrados; golpes que deixam de ser vermelhos continuam amarelos com ação segura; 3 personas com confiança ≥ 4/5 e ação certa ≥ 90% | autorizado como experimento atrás de opção desligada; trocar o padrão volta ao humano |
| 4 | **Regras lentas em texto longo** (heuristics.js/core.js): a aba de conferência ainda trava com texto de 65 mil caracteres. A importação já foi protegida. | 2 | 3 | 1 | 4 | 5 | `combine` em texto de 65 mil caracteres < 200 ms; nenhuma mudança no painel | proposto |
| 5 | **Primeiro contato sem pedido** (romance, pig butchering, "oi, sumido"). Um modo "conversa em andamento", em que a pessoa cola várias mensagens ao longo dos dias, pega o pedido quando ele aparece. | 4 | 3 | 2 | 2 | 4 | Conjunto cego focado em golpes longos: ≥ 80% pegos até a mensagem do pedido, sem subir o alarme falso | proposto |
| 6 | **Plano Família como forma de captura.** O cuidador paga e a pessoa protegida usa grátis. Faltam alertas para o cuidador (com consentimento) e um relatório semanal. Depende de fechar o item 2 (convite forjado). | 1 | 4 | 5 | 3 | 3 | Teste de proposta com personas cuidadoras: intenção de pagar declarada; desenho sem servidor de dados pessoais | proposto |
| 7 | **Voz em pt-BR** na leitura em voz alta e no vídeo. Para a Lúcia (baixa visão), ouvir é o produto. | 1 | 4 | 2 | 4 | 5 | Persona de baixa visão completa 5 de 5 tarefas só ouvindo | proposto |
| 8 | **Registro oficial como produto B2B:** instituições pagam para ter seus canais no registro assinado e receber alertas de imitadores. | 3 | 3 | 5 | 2 | 3 | `pesquisa-valor` traz pagador, preço testável e experimento | proposto |

## Feito ou recusado
| Data | Item | Resultado |
|---|---|---|
| 2026-12-07 | Red team da importação e do mural: 3 achados altos e o zip bomba | **Aceito** (ver DECISOES) |
| 2026-12-07 | Sinal `familia_conhecida` para reduzir o alarme falso de família | **Recusado**: 17 → 16/600 nos lacrados (meta ≤ 11); o tipo de erro dos lacrados não tem a marca de relação que o treino tinha |
