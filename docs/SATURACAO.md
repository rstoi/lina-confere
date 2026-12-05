# Protocolo de aprimoramento até a saturação

Cada frente melhora uma parte da Lina em **rodadas**, usando **usuários sintéticos** (pessoas legítimas com comportamentos variados) e **atacantes sintéticos** (perfis de golpista ou invasor com técnicas diferentes) como referência.

## Regras de cada rodada
1. **Gerar:** um gerador determinístico, com semente nova a cada rodada, cria um lote de casos. São N atacantes, de vários perfis e técnicas de evasão, e N usuários legítimos, de vários perfis e comportamentos. Os casos são rotulados pelo próprio gerador.
2. **Medir antes:** roda o módulo atual no lote reservado (*held-out*), que nunca foi usado para ajustar regras, e registra: detecção, alarme falso (FP) e erros por perfil.
3. **Corrigir:** analisa os erros de um lote de **treino**, separado do reservado, e melhora regras e normalização. Correções devem ser gerais (uma técnica, não uma frase).
4. **Medir depois:** um novo lote reservado com semente inédita, para não decorar.
5. **Registrar:** `web/data/saturacao/<frente>.json`.

## Critério de saturação
Parar quando **duas rodadas seguidas** melhorarem menos de **1 ponto percentual** na detecção do lote reservado **sem** aumentar o alarme falso, ou quando os erros restantes exigirem informação que o texto não tem (ex.: um golpe sem nenhum sinal). Esses limites ficam documentados com exemplos.

## Formato de `web/data/saturacao/<frente>.json`
```json
{
  "frente": "mensagens",
  "estrategia": "texto curto em pt-BR",
  "perfisAtacante": [{"id":"", "descricao":""}],
  "perfisUsuario": [{"id":"", "descricao":""}],
  "rodadas": [
    {"rodada": 1, "semente": 101, "n": 400,
     "antes":  {"deteccao": 0.0, "alarmeFalso": 0.0},
     "depois": {"deteccao": 0.0, "alarmeFalso": 0.0},
     "porPerfil": {"perfil": {"n": 0, "acertos": 0}},
     "mudancas": ["o que foi alterado e por quê"]}
  ],
  "saturouNaRodada": 0,
  "limitesConhecidos": ["casos que a Lina não consegue pegar e por quê"]
}
```

## Regras gerais
- Não quebrar as APIs já usadas pela interface (`CONTRACT.md`). `node --test "tests/*.test.mjs" "lab/test/*.test.mjs"` precisa continuar 100% verde.
- Dados 100% fictícios, domínios `.example`, pt-BR, sem palavrões.
- Cada frente mexe **só** nos seus arquivos.

## Rodadas extras com golpes inéditos (05/12, mensagens)
Depois de a frente de mensagens saturar na rodada 7, testamos se as regras generalizavam para golpes que o time ainda não tinha escrito. Para isso entraram dois pacotes novos de atacantes e de avisos legítimos sobre os mesmos temas (`scripts/synth/msg-packs.mjs`, pacotes 8 e 9).

| Rodada | O que entrou | Lote reservado antes → depois | Alarme falso |
|---|---|---|---|
| 8 | Desconto indevido do INSS, valores a receber, mão fantasma com tela compartilhada, QR Code de boleto "reemitido", tarefas pagas, plataforma de dólar | 89,5% → 90,7% | 0% |
| 9 | Permissão de acessibilidade, "conta de estorno", leilão do Detran, revogar token, adiantamento ao advogado, cooperativa | 90,0% → 90,5% | 0% |
| 10 | Confirmação com sementes novas | 90,5% → 90,7% | 0% |

- Cada medida usou 6.000 mensagens.
- Os ganhos das rodadas 9 e 10 ficaram abaixo de 1 ponto, sem alarme falso, e a frente saturou de novo na rodada 10.
- Duas correções reduziram alarme falso escondido: justificativas do golpista como "isso evita fraude" não tornam mais a frase educativa, e uma quebra de linha depois de vírgula ou dois-pontos não separa mais a frase, o que mantém a negação de "o banco nunca liga pedindo…".
- O erro que resta é estrutural: o primeiro contato de romance e de pig butchering não traz pedido nenhum.

## Honeypot: métricas e rodadas até a saturação (05/12)
O honeypot do laboratório (`lab/app.mjs`) tem níveis (`honeyLevel`). Cada rodada sobe um nível e mede no lote reservado o nível anterior (antes) e o novo (depois), com `lab/honeypot-rounds.mjs`. Os dados ficam em `web/data/saturacao/honeypot.json`. Tudo roda só em 127.0.0.1, com dados fictícios. Cada sessão sintética sai de um IP de loopback próprio, o que permite medir também a atribuição. Treino e reservado usam listas de palavras diferentes, como scanners reais.

**Métricas**
- **Captura (`deteccao`):** sessões de atacante cujo IP gerou ao menos um evento de isca, divididas pelo total de sessões de atacante. É a métrica principal.
- **Alarme falso:** sessões de usuário legítimo que caíram em isca. A meta é 0. Os usuários incluem desatentos (erram endereço, digitam /admin, usam favoritos antigos, digitam o ID errado), pedidos automáticos do navegador (/.well-known, favicon), robô de busca que respeita o robots.txt e integrador que lê a especificação da API.
- **Requisições até a detecção:** mediana do número de requisições da sessão até o primeiro evento.
- **Atribuição:** o evento traz o IP certo e uma família compatível com a técnica real.
- **Engano:** requisições que o atacante capturado gasta em iscas.
- **Reuso do canário:** a credencial falsa lida numa isca e usada a partir de **outro** IP também é pega, e o evento registra a origem da leitura.
- **Vazamentos e caminho real:** respostas de isca com dado real (senha, segredo de sessão, hash, CPF) ou com sessão real. A meta é 0.

| Rodada | Nível | Mudança | Captura antes → depois | Alarme falso | Engano |
|---|---|---|---|---|---|
| 1 | 0 → 1 | Famílias de iscas por padrão e contas-isca de sistema | 1,4% → 58,3% | 0% | 2,6 |
| 2 | 1 → 2 | Conteúdo falso com credenciais-canário, documentos-isca, robots.txt-isca | 59,7% → 80,6% | 0% | 3,0 |
| 3 | 2 → 3 | Rotas-isca "obsoletas" na especificação da API, injeção que cai em isca, arquivos ocultos | 79,2% → 93,1% | 0% | 2,8 |
| 4 | 3 → 4 | Trilhas para outras iscas depois do primeiro toque | 94,4% → 94,4% | 0% | 4,5 |
| 5 | 4 → 5 | Pacote 2 de táticas novas (contas de serviço, IDs altos, baixo e lento). Nível 5: IDs aleatórios de 9 dígitos e todo ID pequeno vira isca, contas-isca de serviço, "1 OR 1=1" | 83,3% → 91,0% | 0% | 5,2 |
| 6 | 5 | Confirmação: o treino não mostrou falha que uma isca resolva | 91,0% → 91,0% | 0% | 4,7 |
| 7 | 5 | Confirmação | 92,3% → 92,3% | 0% | 4,9 |

- A frente saturou na rodada 7.
- Em todas as rodadas: atribuição de 100%, reuso de canário pego em 100% (a partir do nível 2), zero vazamentos e zero caminho real.

**Limites**
- O atacante "baixo e lento", que usa uma senha roubada e só faz o que um usuário normal faria, nunca toca isca nenhuma. Ele é 1 dos 13 perfis. Sem ele, a captura fica em 98–100%. Contra ele valem segundo fator e aviso de novo acesso.
- Iscas e atacantes foram escritos pela mesma equipe. Um invasor que conheça as iscas pode evitá-las, então convém trocá-las de tempos em tempos.

## Proteção reforçada: o custo de chegar a 99% (05/12)
Nas rodadas 11 a 15, as regras ficaram em 96–97% de proteção em frases inéditas. "Proteção" aqui é a parte dos golpes com pedido (dinheiro, senha, link ou acesso) que recebe vermelho. Para ir além, treinamos um segundo detector, uma regressão logística sobre palavras e pares de palavras (`web/js/modelo.js`, `scripts/synth/modelo-treino.mjs`).

**Como medimos:**
- **Treino:** só lotes de treino e o banco de paráfrases.
- **Validação:** o limiar e a regularização foram escolhidos no lote 16002.
- **Teste:** uma única medida no lote 16003, com 6.000 mensagens nunca usadas.

| Configuração (lote de teste 16003) | Proteção | Alarme falso |
|---|---|---|
| Padrão (só regras) | 95,8% | **0%** |
| Proteção reforçada (regras OU modelo > 0,7) | **99,27%** | 3,47% |

Curva medida na validação:

| Proteção | Alarme falso |
|---|---|
| ~97% | 0,2% |
| ~98% | 1,4% |
| ~99% | 3,5–5% |

- **Conclusão:** com 0% de alarme falso não conseguimos passar de 96–97% em frases inéditas. Por isso a proteção reforçada é uma escolha da pessoa ou da família (botão 🛡️ no topo da demo), com o custo explicado na tela. Ela pode servir, por exemplo, para quem já caiu em golpe.
- **Exceção:** canais oficiais do registro nunca viram vermelho só pelo modelo.
- **Teste:** `tests/modelo.test.mjs`.

### Atualização: proteção reforçada ligada por padrão (05/12, ~04h30)
Treinamos o modelo com mais dados: 40 sementes de treino, cerca de 118 mil mensagens, e o mesmo banco de paráfrases. Também passamos a usar um limiar que depende do que as regras já viram. Com algum sinal das regras, o modelo precisa passar de 0,7. Sem nenhum sinal, precisa passar de 0,8. A escolha foi feita na validação (16002), e a medida uma única vez num lote de teste novo (16004, 6.000 mensagens nunca usadas):

| Lote de teste 16004 | Proteção | Alarme falso |
|---|---|---|
| Só regras | ~96% | 0% |
| **Regras + proteção reforçada (padrão da demo)** | **99,27%** | **0,63%** |

- **Lote 16003:** também medimos ali, mas ele já tinha servido de teste na versão anterior do modelo, então não conta como medida inédita. O resultado foi 99,13% de proteção com 0,67% de alarme falso.
- **Mensagens conhecidas:** as 24 legítimas originais e as 67 legítimas do banco (virais: MBTI, ginástica de cadeira, Meu INSS, valores a receber, azeite) continuam sem vermelho. Nas 51 originais, o vermelho sobe para 26 de 27 golpes. O que falta é um primeiro contato sem pedido.
- **Desligar:** a pessoa pode desligar a proteção reforçada no botão 🛡️ e ficar só com as regras.
- **Testes:** `tests/modelo.test.mjs` exige pelo menos 99% de proteção e no máximo 1% de alarme falso no lote 16004.
- **Limite:** o modelo e o gerador foram feitos pelo mesmo time. Em mensagens reais de golpistas o desempenho pode ser menor, e só dados reais diriam quanto.

#### Robustez: seis lotes de teste inéditos
Medimos o mesmo modelo e o mesmo limiar, sem nenhuma mudança, em mais cinco lotes nunca usados. Cada lote tem 6.000 mensagens, 36 mil no total.

| Lote | Proteção | Alarme falso |
|---|---|---|
| 16004 | 99,27% | 0,63% |
| 16005 | 99,27% | 0,87% |
| 16006 | 98,96% | 0,43% |
| 16007 | 99,37% | 1,07% |
| 16008 | 99,06% | 1,00% |
| 16009 | 98,89% | 1,03% |
| **Média** | **99,14%** | **0,84%** |

- **Lotes abaixo de 99%:** dois dos seis ficaram um pouco abaixo (98,9% e 99,0%). A média passa de 99%.
- **O que os lotes medem:** os seis vêm do mesmo conjunto de modelos de frase reservados (pacote 15), com sorteios e combinações de evasão diferentes. Medem a variação entre amostras, não golpes de um estilo totalmente novo.

#### Ajuste final: limiar com margem (todos os lotes acima de 99%)
Com o limiar 0,7/0,8, dois dos seis lotes ficaram um pouco abaixo de 99%. Para ter margem, escolhemos na validação (16002) o limiar que dava pelo menos 99,5% com o menor alarme falso: 0,5 quando as regras já viram algum sinal e 0,8 sem sinal. Na validação, o resultado foi 99,55% de proteção com 1,4% de alarme falso. Depois medimos uma única vez em seis lotes de teste novos (16010–16015), nunca usados:

| Lote | Proteção | Alarme falso |
|---|---|---|
| 16010 | 99,58% | 1,33% |
| 16011 | 99,44% | 1,10% |
| 16012 | 99,41% | 1,30% |
| 16013 | 99,48% | 1,10% |
| 16014 | 99,69% | 1,17% |
| 16015 | 99,44% | 1,13% |

- **Resultado:** todos os seis lotes passaram de 99%, de 99,41% a 99,69%, com alarme falso de 1,1% a 1,3%, cerca de 1 em cada 80 mensagens normais. Esse é o custo da margem.
- **Mensagens legítimas conhecidas:** as 24 originais e as 67 do banco, incluindo as virais, continuam sem vermelho (`tests/modelo.test.mjs`).
- **Limite:** os lotes vêm do mesmo conjunto de modelos de frase reservados. O modelo e o gerador são do mesmo time, então em golpes reais o desempenho pode ser menor.

## Conjuntos independentes: a medida mais realista (05/12, ~04h50)
Pedimos a agentes separados, sem acesso ao repositório nem às regras, que escrevessem mensagens a partir de golpes brasileiros documentados. Cada conjunto tem 150 golpes com pedido e 150 legítimas, incluindo as virais e casos difíceis.

| Conjunto | Papel |
|---|---|
| 1º conjunto, metade A | Correções |
| 1º conjunto, metade B | Reservada (teste) |
| C | Correções e treino do modelo |
| D | **Teste puro**, medido uma única vez |
| E | Treino (próxima rodada) |
| F | Teste puro (próxima rodada) |

| Momento | Medida | Proteção (padrão) | Alarme falso |
|---|---|---|---|
| Antes de tudo | 1º conjunto inteiro | **79,3%** (só regras 65,3%) | 2,0% |
| Rodada 1 (regras corrigidas com A) | metade B | 76,0% → 81,3% | 1,3% |
| Rodada 2 (regras corrigidas com C) | metade B | 81,3% → 81,3% (sem ganho) | 1,3% |
| Rodada 3 (modelo retreinado com A + C) | metade B | 81,3% → **89,3%** | 1,3% |
| Rodada 3 | **D, teste puro** | **95,3%** (só regras 72,7%) | 2,0% |

**Leitura honesta:**
- **Gerador versus conjunto independente:** os 99,4–99,7% do gerador próprio caem para 79–95% quando outro autor escreve as mensagens. Esse é o número que importa para o mundo real.
- **Retreinar funcionou, corrigir regras não:** retreinar o modelo com mais estilos de escrita levou o teste puro D a 95,3%. Corrigir regras a partir de um conjunto não se transferiu para outro (rodada 2).
- **Regressões:** no gerador, depois do retreino, o lote 16010 ficou em 99,69% de proteção e 1,1% de alarme falso. As 67 legítimas virais do banco continuam sem vermelho.
- **Teste:** `tests/independente.test.mjs` exige pelo menos 95% de proteção e no máximo 3% de alarme falso no conjunto D.

### Rodadas 4 e 5 com conjuntos independentes (05/12, ~05h10)
| Rodada | Treino do modelo | Teste puro (medido 1 vez, antes de entrar no treino) | Metade reservada B | Alarme falso no teste puro |
|---|---|---|---|---|
| 3 | gerador + A + C | D: **95,3%** · E: **96,0%** | 89,3% | D 2,0% · E 2,7% |
| 4 | + E | F: **92,7%** | 93,3% | F 4,0% → 0,7% depois de corrigir 5 causas gerais de alarme falso* |
| 5 | + F | G: **96,7%** | 93,3% (sem ganho) | G **0%** |

\* As causas:
- pedido de senha que atravessava o fim da frase ("Fale conosco. Não compartilhe senhas");
- Pix já concluído ou que a própria pessoa vai fazer;
- "baixe o app oficial na loja";
- "ligar no 135" lido como valor em dinheiro;
- aviso "se a senhora receber…".

**Leitura:**
- Em mensagens escritas por outros autores, a proteção padrão fica entre **93% e 97%**, com alarme falso entre 0% e 2,7%.
- A metade B não subiu na última rodada, e os testes puros oscilam conforme o autor. Com 150 golpes, cada mensagem vale 0,7 ponto.
- **A meta de 99% foi atingida no gerador próprio (99,4–99,9%), mas não em mensagens de outros autores.**
- Para aproximar, o caminho é mais estilos de escrita no treino, de preferência mensagens reais denunciadas.

**Confirmação (rodada 6, sem mudanças):** conjunto H, teste puro de outro autor, medido uma única vez. O resultado foi **98,0% de proteção e 1,3% de alarme falso**. Ressalva do próprio autor: o H foi montado a partir de 3 a 5 modelos por tipo, então é mais repetitivo e mais fácil que D, F e G.

**Saturou:** a metade B ficou parada nas duas últimas rodadas e os testes puros oscilam entre 92,7% e 98,0% conforme o autor. Mais rodadas com mensagens escritas por modelos de linguagem não trazem ganho consistente. O próximo salto depende de mensagens reais.

### Última tentativa de 99% em mensagens de outros autores (05/12, ~05h50)
| Passo | O que mudou | Medida |
|---|---|---|
| Validação (L + M + N, modelo treinado sem eles) | Limiar das mensagens sem nenhum sinal de regra: 0,8 → 0,7 | Proteção 98,7% → 99,1%, alarme falso igual (6,0% nesses estilos difíceis) |
| I e J (não usados na escolha) | Mesmo limiar | 98,0% → 98,67% em cada; alarme falso igual (2,0% e 2,7%) |
| Correções gerais a partir dos erros de I e J (I e J viram desenvolvimento) | "Próximos contemplados", "conta pessoal do gerente", "o boleto tinha erro, esse é o certo", "ligue com urgência", "malha fina"; três alarmes falsos gerais corrigidos (código de rastreio, "instale pela loja oficial", "taxa já inclusa") | I e J: 100% / 0,7% e 2,0% (não conta como teste) |
| **K, teste lacrado novo (outro autor, medido uma vez)** | nada | **98,0% de proteção (IC 95%: 94,3–99,3%), 3,3% de alarme falso (1,4–7,6%)** |

**Conclusão honesta:**
- Em mensagens novas de outros autores, a proteção padrão para em cerca de **98%**: K 98,0%; deixando cada autor fora do treino, 98,1%; I e J antes de virarem desenvolvimento, 98,0–98,7%.
- A meta de 99% foi atingida no gerador próprio (99,9%), mas **não** em mensagens novas de outros autores.
- Cada ganho de proteção nessa faixa custa alarme falso, e a precisão em uso real já é baixa (~23–30% dos alertas a 1% de golpes).
- O caminho para ir além é ter dados reais, não mais ajuste.

### 99% como padrão (decisão do participante, 05/12 ~06h25)
O participante escolheu buscar 99% de proteção como padrão, aceitando mais alarme falso se fosse preciso.

| Passo | Medida |
|---|---|
| Limiar escolhido no conjunto **K** (já medido; virou validação): 0,3 com sinal das regras e 0,6 sem sinal | K: 98,0% → **100%** de proteção, alarme falso igual (3,3%) |
| Regressões | Gerador 16010: 99,97% / 0,63%. 67 legítimas virais: nenhuma em vermelho. 234 testes passando |
| **Lacrado P (outro autor, 100 golpes + 100 legítimas, medido uma única vez)** | **100/100 golpes em vermelho (IC 95%: 96,3–100%), 1/100 alarme falso (IC 0,2–5,4%)**; só regras: 83% |

**Ressalvas:**
- O P é pequeno: com 100 golpes, o intervalo de confiança vai de 96,3% a 100%. O resultado é compatível com 99%, mas não o prova sozinho.
- Nos lacrados anteriores, medidos com limiares menos sensíveis, ficou em cerca de 98%.
- O alarme falso esperado está entre 1% e 3%, conforme o autor das mensagens.

### Confirmação com mais lacrados (05/12, ~07h, depois do prazo de entrega; nenhuma mudança no produto)
Três agentes novos, sem acesso às regras, escreveram os conjuntos Q, R e S (100 golpes + 100 legítimas cada). Medimos uma única vez, com a configuração final publicada (limiar 0,3/0,6).

| Lacrado | Golpes em vermelho | Alarme falso |
|---|---|---|
| P | 100/100 | 1% |
| Q | 100/100 | 3% |
| R | 100/100 | 3% |
| S | 99/100 | 3% |
| **Total (400 golpes, 400 legítimas)** | **399/400 = 99,75% (IC 95%: 98,6–99,96%)** | **2,5% (IC 1,4–4,5%)** |

- **Proteção:** o limite inferior do intervalo de confiança (98,6%) fica perto de 99%, e a estimativa central é 99,75%.
- **O custo continua:** 2,5% de alarme falso. Se 1% das mensagens forem golpe, cerca de 29% dos alertas vermelhos seriam golpe de verdade. Reduzir o alarme falso segue como prioridade.
- **Origem das mensagens:** todos os conjuntos foram escritos por modelos de linguagem, não são golpes reais coletados.

**Ampliação (T, U, V, W, com 150 golpes e 50 legítimas cada, medidos uma vez, sem mudar o produto):**

| Lacrado | Golpes em vermelho | Alarme falso |
|---|---|---|
| T | 148/150 | 1/50 |
| U | 150/150 | 2/50 |
| V | 147/150 | 4/50 |
| W | 149/150 | 0/50 |
| T a W | 594/600 = 99,0% (IC 95%: 97,8–99,5%) | 7/200 = 3,5% |
| **P a W (1.000 golpes, 600 legítimas)** | **993/1.000 = 99,3% (IC 95%: 98,56–99,66%)** | **17/600 = 2,8% (IC 1,8–4,5%)** |

**Leitura final:**
- Em mensagens inéditas de outros autores, a proteção padrão fica em **cerca de 99%** (99,3% em 1.000 golpes). O intervalo de confiança vai de 98,6% a 99,7%, então não dá para afirmar que fica sempre acima de 99%.
- O alarme falso fica entre 2% e 3,5% e varia conforme o autor: chegou a 8% no V, que imita uma ouvidoria de banco.
- Os dados continuam sendo escritos por modelos de linguagem. Os próximos passos dependem de mensagens reais.
