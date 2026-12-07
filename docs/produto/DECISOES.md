# Decisões de produto

## Esperando o humano
### 2026-12-07 · Vermelho do modelo reforçado sem sinal claro vira "amarelo forte"? (item 1 do backlog)
- **Dados (painel de 07/12, lacrados P a W):** proteção 993/1000 = 99,3% (IC 98,6% a 99,7%); alarme falso 17/600 = 2,8% (IC 1,8% a 4,5%). Se 1% das mensagens for golpe, só ~26% dos vermelhos são golpe. 13 dos 17 alarmes falsos são conversas de família sobre dinheiro.
- **Opções:** (a) manter como está; (b) vermelho só com sinal claro de regra; o vermelho que vem só do modelo reforçado vira "amarelo forte" com a ação "confirme antes de pagar"; (c) (b) só quando houver contexto de família legítima.
- **Atualização (fim do ciclo de 07/12):** a redução por regra foi recusada (17 → 16/600). Com o conjunto X nos lacrados, o agregado é de 29/700 = 4,1% de alarme falso (IC 2,9% a 5,9%), e só ~19% dos vermelhos seriam golpe se 1% das mensagens for golpe.
- **Recomendação do gerente:** autorizar um experimento com (b), atrás de uma opção que não muda o padrão, medido nos lacrados (quantos golpes deixam de ser vermelhos e se continuam com ação segura) e com 3 personas. A troca do padrão volta ao humano com os números.

### 2026-12-07 · Texto do vermelho reforçado promete uma taxa de alarme falso menor que a medida
- O texto em `web/js/core.js` diz "cerca de 1 em cada 80 mensagens normais" (~1,25%). Com o padrão publicado em 05/12 (limiar 0,3/0,6), os lacrados medem 2,8% (IC 1,8% a 4,5%), ou seja, cerca de 1 em cada 35.
- **Recomendação:** trocar pelo número do painel do ciclo (ver `CICLOS.md`). É correção de honestidade, não de padrão; o gerente pediu a troca à `comunicacao` neste ciclo. O humano pode reverter. Com o X, o número oficial passou a ser ~1 em cada 25 (4,1%).

### 2026-12-07 · Próximo passo para dinheiro em família: tirar o X dos lacrados?
- **Dados:** o conjunto X (novo, cego, só dinheiro em família) mostra 67/89 golpes = 75,3% (IC 65,4% a 83,1%) e 12/100 alarmes falsos = 12,0% (IC 7,0% a 19,8%). Nos conjuntos gerais P a W: 99,3% e 2,8%. É o maior buraco conhecido, nos dois sentidos (7 de 10 falsas vaquinhas passam).
- **Opções:** (a) mover X para `desenvolvimento`, deixar o dev estudar os erros e pedir conjuntos novos Y e Z (dinheiro em família, autores cegos) para repor a prova; (b) manter X lacrado e o dev trabalhar só com geradores e treino (o ciclo de hoje mostrou que isso não alcança o tipo de erro dos lacrados).
- **Recomendação do gerente:** (a). A skill permite ao gerente fazer isso, com registro, mas X acabou de entrar e é a única prova focada em família, então fica aqui para o humano poder vetar antes do próximo ciclo.

### 2026-12-07 · Achados médios do red team ainda abertos
- Tipos de arquivo perigosos (.html, .svg, .ipa, "fatura.exe.") descartados na importação; convite forjado apaga a Família sem confirmação e põe o golpista como "conselheiro"; texto livre do convite no título do cartão; anonimização incompleta (nome de contato, telefone, CNPJ, RG, CEP). Detalhes em `redteam/2026-12-07-whatsapp-mural.md`.
- **Recomendação:** corrigir no próximo ciclo, antes de qualquer publicação. O convite forjado é o mais sério para a confiança da Família.

## Tomadas
| Data | Decisão | Quem | Por quê | Evidência |
|---|---|---|---|---|
| 2026-12-05 | Padrão publicado com limiar 0,3/0,6 (99% de proteção, mais alarme falso) | Humano | Meta de 99% de proteção | Conjunto K (validação); lacrados P a W: 993/1000 golpes, alarme falso 2,8% |
| 2026-12-06 | Criada a gestão de produto por squad de agentes, com conjuntos lacrados controlados em `conjuntos.json` | Humano | Evoluir a Lina com valor entregue, percebido e capturado | `docs/produto/README.md` |
| 2026-12-07 | **Recusado:** sinal `familia_conhecida` (conversa de família com marca de relação limita a regra a "atenção" e impede o vermelho do reforçado) | Gerente | Não cumpriu o critério: alarme falso nos lacrados P a W 17/600 → 16/600 (meta ≤ 11); no X, alarme falso 12 → 12 e golpes 67 → 66/89. Só melhorava treino (34 → 27/1500) e desenvolvimento (5 → 2/300) | Patch em `recusados/2026-12-07-familia-conhecida.patch` |
| 2026-12-07 | **Aceito:** correção dos 3 achados altos do red team e do zip bomba na importação do WhatsApp e no mural | Gerente | Um golpe escondido por palavra comum ou anexo digitado era descartado; uma mensagem enorme travava o app | PoC refeita pelo gerente: os golpes de evasão agora ficam vermelhos; importação longa 71 s → 0,09 s; bomba recusada em 3 ms; 266/266 testes verdes |
| 2026-12-07 | Conjunto X (cego, dinheiro em família, 200 mensagens) entra nos lacrados | Gerente | Prova nova; medida no código antigo e no recusado, sem ajuste olhando os erros | Painel 07/12 |
| 2026-12-07 | Textos da proteção reforçada passam a usar o número do painel | Gerente (humano pode reverter) | Honestidade: o texto prometia menos alarme falso do que o medido | `comunicacao/2026-12-07-numeros-honestos.md` |
