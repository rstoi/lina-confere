# Números honestos na proteção reforçada (07/12/2026)

## Por quê

Os textos da interface diziam "99 em cada 100 golpes" e alarme falso "cerca de 1 em cada 80 mensagens normais". O painel de hoje, medido em conjuntos lacrados de outros autores, mostra menos detecção e mais alarme falso do que isso. Os textos passam a usar o número oficial.

## Fonte

`docs/produto/PAINEL.md`, gerado em 2026-12-07T06:36:57Z. Padrão publicado, 9 conjuntos lacrados de outros autores (P a X).

| Métrica | Valor | IC 95% |
|---|---|---|
| Golpes pegos | 1060 de 1089 = 97,3% | 96,2% a 98,1% |
| Alarme falso | 29 de 700 = 4,1% (cerca de 1 em cada 25) | 2,9% a 5,9% |

Detalhe por conjunto (mesma tabela do painel):
- Os 8 conjuntos gerais (P a W): 993 de 1000 golpes (99,3%) e 17 alarmes falsos em 600 (2,8%).
- O conjunto X, só de dinheiro em família: 67 de 89 golpes (75%) e 12 alarmes falsos em 100. É onde a Lina mais erra, nos dois sentidos. Por isso os textos citam "mais em conversas de família sobre dinheiro".

O "99 em cada 100" antigo vinha dos conjuntos gerais e não vale para o conjunto X.

## Antes e depois

### `web/js/core.js` (explicação do vermelho da proteção reforçada)

Antes:
> O jeito como esta mensagem foi escrita se parece muito com golpes conhecidos. Pode ser alarme falso (nos nossos testes, cerca de 1 em cada 80 mensagens normais), então não precisa entrar em pânico: só não pague, não clique e não passe dados antes de confirmar pelo canal oficial ou com alguém de confiança.

Depois:
> O jeito como esta mensagem foi escrita se parece muito com golpes conhecidos. Pode ser alarme falso: nos nossos testes, isso acontece em cerca de 1 em cada 25 mensagens normais, mais em conversas de família sobre dinheiro. Não precisa entrar em pânico: só não pague, não clique e não passe dados antes de confirmar pelo canal oficial ou com alguém de confiança.

### `web/js/app.js` (aviso ao ligar ou desligar)

Antes (ligada):
> Proteção reforçada LIGADA: a Lina pega mais golpes escritos de jeitos novos (99 em cada 100 nos nossos testes), com um pouco mais de alarme falso (cerca de 1 em cada 80 mensagens normais).

Depois (ligada):
> Proteção reforçada LIGADA: a Lina pega a grande maioria dos golpes (cerca de 97 em cada 100 nos nossos testes). Às vezes dá alarme falso: cerca de 1 em cada 25 mensagens normais, mais em conversas de família sobre dinheiro.

Antes (desligada):
> Proteção reforçada desligada: só as regras da Lina (cerca de 96 em cada 100 golpes, sem alarme falso nos nossos testes).

Depois (desligada):
> Proteção reforçada desligada: a Lina usa só as regras básicas e pode deixar passar golpes escritos de jeitos novos.

O painel não mede o modo "só regras" nos lacrados atuais. Por isso os números "96 em cada 100" e "sem alarme falso" saíram.

### `web/index.html` (descrição da proteção reforçada)

Antes:
> Um detector extra que pega golpes escritos de jeitos novos. Nos nossos testes, pegou 99 em cada 100 golpes. Às vezes dá alarme falso (cerca de 1 em cada 80 mensagens normais). Recomendamos deixar ligada.

Depois:
> Um detector extra que pega golpes escritos de jeitos novos. Nos nossos testes, a Lina pegou cerca de 97 em cada 100 golpes. Às vezes dá alarme falso: cerca de 1 em cada 25 mensagens normais, mais em conversas de família sobre dinheiro. Recomendamos deixar ligada.

## O que ficou de fora

- Número para a proteção desligada: não há medida atual nos lacrados.
- O limite de cima do intervalo do alarme falso (5,9%, cerca de 1 em 17) não aparece na interface. Fica no painel, para parceiros e júri.
- O "97 em cada 100" é a média dos 9 conjuntos. Em conversa de família sobre dinheiro (conjunto X), a Lina pegou só 75%. A interface diz isso apenas pelo lado do alarme falso. Se quisermos avisar também que esses golpes passam mais, isso pede outro texto.
