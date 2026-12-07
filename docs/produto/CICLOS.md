# Registro de ciclos

*(uma entrada por ciclo: objetivo, o que entrou, métricas antes e depois, aprendizado, próximo passo)*

## Ciclo 1 · 2026-12-07 (nuvem, sem humano presente)
**Objetivo:** escolher o item mais valioso do backlog. Escolhidos: (a) reduzir o alarme falso em conversas de família sobre dinheiro sem mexer no limiar nem no modelo (variante do item 1; a parte "amarelo forte" muda o padrão e ficou para o humano); (b) red team da importação do WhatsApp e do mural (item 5, barato e seguro, rodado em paralelo).

**O que entrou**
- Correção dos 3 achados altos do red team e do zip bomba (`whatsapp-import.js`, `familia.js`, `familia-extra.js`, 32 testes novos). Um golpe com "saiu" ou com um anexo digitado no fim não é mais descartado. A importação de mensagens enormes caiu de 71 s para 0,09 s e o mural guarda o veredito. O zip bomba é recusado.
- Conjunto cego novo **X** (200 mensagens, dinheiro em família) nos lacrados.
- Textos da proteção reforçada com os números do painel. Antes: "1 em cada 80" e "99 em cada 100". Agora: "1 em cada 25" e "97 em cada 100".

**O que foi recusado**
- Sinal `familia_conhecida`. Melhorou treino (alarme falso 34 → 27 em 1500) e desenvolvimento (5 → 2 em 300), mas não os lacrados: 17 → 16 em 600, contra a meta de no máximo 11. No X, perdeu 1 golpe e não mudou o alarme falso. O patch está em `recusados/`.

**Métricas (padrão publicado, lacrados de outros autores)**
| | Antes (P a W) | Depois (P a W) | X (código antigo = código final) | Agregado oficial final (P a X) |
|---|---|---|---|---|
| Golpes pegos | 993/1000 = 99,3% (IC 98,6% a 99,7%) | 993/1000 (igual) | 67/89 = 75,3% (IC 65,4% a 83,1%) | 1060/1089 = 97,3% (IC 96,2% a 98,1%) |
| Alarme falso | 17/600 = 2,8% (IC 1,8% a 4,5%) | 17/600 (igual) | 12/100 = 12,0% (IC 7,0% a 19,8%) | 29/700 = 4,1% (IC 2,9% a 5,9%) |
| Vermelhos que são golpe (1% de prevalência) | 26,2% | 26,2% | | 19,2% |

A queda do agregado vem de **medir melhor**, não de piora no código: o X entrou na prova. Testes: 266/266 verdes.

**O que aprendemos**
- Os alarmes falsos de família do treino e os dos lacrados não têm a mesma forma. Uma regra afinada no treino não pegou os lacrados. Um conjunto focado no problema mostrou o tamanho real do buraco: em dinheiro de família a Lina erra muito nos dois sentidos, e 7 de 10 falsas vaquinhas passam.
- A interface prometia menos alarme falso do que o medido. Daqui em diante, todo número da interface sai do painel do ciclo.
- Um agente usou `git stash` no repositório compartilhado. Daqui em diante, toda tarefa de dev proíbe stash, checkout e reset, e a medida do "antes" é feita numa worktree.

**Próximo passo:** item 1 do backlog (dinheiro em família). Mover o X para `desenvolvimento` e pedir os conjuntos cegos Y e Z, se o humano não vetar (ver DECISOES). Em paralelo, os achados médios do red team, a começar pelo convite forjado da Família.
