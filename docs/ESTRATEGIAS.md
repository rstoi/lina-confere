# Estratégias de proteção da Lina: o que existe, como medimos e como melhorar

Este documento reúne as camadas de proteção do projeto, agrupadas pelo momento em que agem. Para cada uma mostramos onde ela está, o indicador que a mede, o valor atual e a próxima melhoria.

**Origem dos números:**
- **Testes automatizados:** `node --test "tests/*.test.mjs" "lab/test/*.test.mjs"`.
- **Rodadas de saturação:** `docs/SATURACAO.md` e `web/data/saturacao/*.json`.
- **Conjunto independente:** escrito por outro autor, que não conhecia as regras (`web/data/independente.json`).

Todos os dados são fictícios ou sintéticos. Onde a medida vem do nosso próprio gerador, dizemos isso.

## Mapa das camadas

| Momento | Camada | O que faz | Onde está |
|---|---|---|---|
| **Preventiva** (antes do golpe chegar) | Protocolo de verificação | Código de sessão falado pelo assessor real, comunicado assinado, selo "isto é oficial?", 3 regras de ouro | Aba 3, `selo.html`, registro assinado Ed25519 |
| | Educação e treino | Treinos de golpe simulado com consentimento, que terminam num alerta com casos reais noticiados; dicas do assistente | `golpe-simulado.html`, Rede Lina (treinos), `comportamento.js` |
| | Registro oficial assinado | Lista de canais oficiais com versão, validade e revogação; recusa selo se estiver adulterado ou vencido | `web/data/registry.json`, aba 7 |
| | Endurecimento do sistema | Defesas de base no sistema que grava na blockchain: consultas parametrizadas, scrypt, cookies seguros, segredos fora do código, tipos de arquivo permitidos | `lab/app.mjs` (modo corrigido) |
| **Ativa** (no momento em que a pessoa vai agir) | "Isto é oficial?" | Cola link, telefone, carteira ou código e recebe oficial ou não reconhecido; pega imitações | Aba 1, `verifier.js` |
| | Detector de mensagens | Regras por conceito (pedido + pretexto) e **proteção reforçada** (detector estatístico, ligado por padrão) | `heuristics.js`, `modelo.js`, `core.js` |
| | Antes de assinar | Decodifica a transação, mostra o que sai da carteira, para quem e por quê, com simulação antes e depois e risco | Aba 2, `decoder.js` |
| | Extensão "Lina Sempre Ativa" | Confere links nas páginas, com consentimento, ícone visível e pausa | `extension/` |
| **Passiva** (em segundo plano, sem a pessoa agir) | Honeypot e iscas | Iscas e credenciais-canário no sistema; quem toca é registrado e alertado | `lab/app.mjs`, `lab/honeypot-rounds.mjs` |
| | Monitoramento de incidentes | Alertas de força bruta, ataque distribuído, sessão adulterada, injeção, upload suspeito e enumeração; limite de taxa | `lab/app.mjs` (painel de alertas) |
| | Acompanhamento de comportamento (consentido) | Índice de atitudes seguras, relatório semanal (você × rede × assistente), melhora ou piora, botões para continuar ou interromper | `comportamento.js`, aba Rede Lina |
| | Radar de tendências | Assuntos de golpe em alta, agregados, sem perfilar pessoas | `rede.js` |
| **Colaborativa** | Rede Lina | Indicadores anônimos (hash) com alerta por quórum e reputação; regras assinadas por 2 de 3 mantenedores, distribuídas com anti-rollback | `rede.js`, `docs/REDE_LINA.md` |
| **Reativa** (depois do golpe ou do ataque) | Roteiro de 30 minutos | Passo a passo da empresa nos primeiros 30 minutos: conter, avisar, revogar, comunicar | Aba 3 |
| | Orientação à vítima | "O que fazer agora": falar com o banco, registrar ocorrência, mandar para a família conferir | Cartão de resultado da aba 1 |
| | Revogação no registro | Canal comprometido sai da lista assinada; a Lina passa a recusar | Registro assinado, aba 7 |
| | Bloqueio automático | Limite de taxa (429), bloqueio por usuário+IP, rejeição de pedidos sem login | `lab/app.mjs` |
| **Adaptativa** (melhora contínua) | Rodadas até a saturação | Atacantes × usuários sintéticos, lote reservado, parada após 2 rodadas sem ganho | `docs/SATURACAO.md` |
| | Assistente que se avalia todo dia | Ajusta foco do treino, formato da dica e horário, com o motivo em frase simples | `comportamento.js` |

## Indicadores e valores atuais

| Indicador | Definição | Valor atual | Observação honesta |
|---|---|---|---|
| **Proteção (mensagens)**, gerador próprio | Golpes com pedido que recebem vermelho | **99,4–99,7%** em 6 lotes inéditos (36 mil mensagens) | Mesmo estilo do gerador que treinou o modelo |
| **Proteção (mensagens)**, conjunto independente | Idem, em mensagens escritas por outro autor | **79,3%** antes das correções; testes puros de outros autores **93–97%** depois do retreino (D 95,3%, E 96,0%, F 92,7%, G 96,7%, H 98,0%; ver SATURACAO) | O número mais realista que temos; mostra a distância entre o laboratório e o mundo |
| Alarme falso (mensagens) | Legítimas que recebem vermelho | Gerador: 1,1–1,3%; independentes: 0–2,7%; 51 originais: 0% | Botão 🛡️ desligado = só regras, 0% no gerador |
| Detecção de imitações | Links, telefones, perfis e carteiras parecidos com os oficiais | 96,5–99% com 0% de alarme falso | Lote reservado do gerador |
| Transações | Transações perigosas classificadas como perigo | 100% com 0% de alarme falso | Casos fictícios do cenário |
| Laboratório | Atacantes bloqueados e alertados; usuários legítimos prejudicados | 10/10; 0 | Cópia própria, em 127.0.0.1 |
| Honeypot | Sessões de atacante capturadas; alarme falso; vazamento | 92,3%; 0%; 0 | O atacante "baixo e lento" com senha roubada escapa |
| Piora de comportamento | Usuários cuja piora é detectada | Brusca 99,7% (~1 semana); gradual 78% (~2,5 semanas) | Rede simulada; só vê o que acontece no app |
| Melhora de comportamento | Usuários cuja melhora é detectada | 97% | |
| "Piorou" falso | Relatórios com piora em quem não mudou | 3,4% | |
| Consentimento respeitado | Registros sem consentimento ou após interromper | 0 | Teste automatizado |
| Assistente diário | Aprende horário, formato da dica e golpe fraco da pessoa | ≥ 90%, 76–88% e ≥ 80% | 30 dias simulados |
| Treino simulado | Abertura, clique, digitação e envio; tempo até perceber; evolução | Calculados por pessoa | Nada digitado é guardado |
| Cobertura do enunciado | Itens do Desafio 10 cobertos e testados | Todos, exceto assinatura em testnet pública (parcial) | `docs/COBERTURA.md` |
| Qualidade | Testes automatizados passando | 234/234 | GitHub Actions a cada envio |

## Estratégia de melhoria (por prioridade)

1. **Fechar a distância entre o laboratório e o mundo** (maior ganho esperado):
   - Mantemos um conjunto independente, escrito por outros autores, sempre dividido em duas metades: uma para corrigir e outra reservada para medir.
   - Novos lotes entram a cada rodada (C para corrigir, D para medir) até a metade reservada parar de subir.
   - Com parceiros, mensagens reais denunciadas viram o lote de teste, anonimizadas e com consentimento.
2. **Treinar o detector estatístico com mais estilos de escrita.** O modelo atual aprendeu o estilo do nosso gerador. Juntar ao treino os lotes independentes de correção (nunca os reservados) e reavaliar o limiar na validação.
3. **Reduzir o alarme falso.**
   - Atenuantes verificáveis já existem: chamada de vídeo feita, canal oficial, "liguei para o número do app".
   - Próximo passo: o "contato de confiança" cadastrado conta como atenuante.
4. **Piora gradual de comportamento.** Testar uma tendência por regressão nas últimas 6 semanas e avisar o familiar de confiança, só com consentimento, quando a piora persistir.
5. **Honeypot contra o invasor com senha roubada.** Segundo fator, aviso de novo acesso e iscas dentro do fluxo normal, como documentos-canário em cada conta.
6. **Governança:**
   - Cada número publicado vem acompanhado da sua origem (gerador próprio ou independente) e do seu limite.
   - Toda melhoria passa pelo protocolo: medir antes, corrigir só com dados de treino, medir depois no lote reservado e parar ao saturar.

## Melhorias de baixo esforço implementadas (05/12, ~05h45) e suas métricas
Itens 1, 2, 8, 10 e 12 da lista do relatório comparativo de soluções.

| # | Melhoria | Onde | Métrica antes | Métrica depois |
|---|---|---|---|---|
| 1 | Todo número com **intervalo de confiança** (Wilson 95%) e **precisão esperada em uso real** (de cada 100 alertas vermelhos, quantos são golpe se 1% ou 0,1% das mensagens forem golpe) | `scripts/metricas-ic.mjs`, `web/data/saturacao/metricas-ic.json`, tabela na aba 5 | Números sem incerteza; o 99% do gerador aparecia como manchete | Lacrados I + J (outros autores, nunca usados): **98,0% (IC 95%: 95,7–99,1%)** de proteção, **2,3% (1,1–4,7%)** de alarme falso. Precisão em uso real: **~30% a 1% de prevalência e ~4% a 0,1%**. Ou seja, o alarme falso ainda pesa muito em uso real (ver abaixo) |
| 2 | **Teste lacrado e "deixa um autor de fora"** | Conjuntos I e J nunca entram no treino; `scripts/synth/deixa-um-autor-fora.mjs` | I e J com o modelo anterior: 96,0% / 2,0% (cada um) | I e J depois do retreino com mais autores: **98,0% / 2,0% e 98,0% / 2,7%**. Deixa um autor de fora: ver tabela abaixo |
| 8 | **Dificuldade da isca** no relatório de comportamento: cair numa isca difícil pesa menos, e o teste de melhora/piora desconta o acerto esperado em cada dificuldade | `web/js/comportamento.js` (`DIFICULDADES`, `pesoEvento`), `rede-ui.js` | "Piorou" falso quando as iscas ficam mais difíceis (mesma pessoa): **34,8%** dos relatórios | **2,9%**. Os demais indicadores não mudaram (piora brusca 99,7%, gradual 78%, melhora 97%) |
| 10 | Módulo **"primeiros minutos"** depois de um golpe, no cartão de resultado (vermelho e amarelo) | `web/js/primeiros-minutos.js` | 1 frase genérica ("avise seu banco e registre BO") | 6 caminhos oficiais em ordem: contestação do Pix (MED), número do verso do cartão, Celular Seguro, Meu INSS/135, BO online, Disque 100. Só endereços gov.br (teste automatizado) |
| 12 | Honeypot: classe de teste **"automação benigna"** e métricas com IC | `lab/honeypot-rounds.mjs` (rodada 8) | Automação benigna não testada; captura sem IC | **0 alarmes em 42 sessões** de automação benigna (IC 95% superior 8,4%): monitor de disponibilidade, prévia de link, auditor de SEO, navegador e celular, buscador e integrador. Captura no lote reservado: 88,5% (IC 79,5–93,8%) |

**O que a melhoria 1 revelou:**
- A proteção em mensagens de outros autores é alta (cerca de 98%).
- O alarme falso de cerca de 2% ainda é caro: se só 1% das mensagens forem golpe, cerca de 7 de cada 10 alertas vermelhos seriam engano.
- A próxima prioridade é **baixar o alarme falso**, por exemplo com atenuantes verificáveis e um limiar mais alto para mensagens sem nenhum sinal de regra. Também é preciso medir com mensagens legítimas reais, porque a proporção real de golpes não é conhecida.

**"Deixa um autor de fora" (melhoria 2):** para cada um dos 9 conjuntos de outros autores, treinamos o modelo sem aquele conjunto e medimos nele. Cada conjunto tem 150 golpes e 150 legítimas (`web/data/saturacao/deixa-um-autor-fora.json`).

| Conjunto fora do treino | C | D | E | F | G | H | L | M | N | **Total (1.350 golpes)** |
|---|---|---|---|---|---|---|---|---|---|---|
| Proteção | 100% | 98,7% | 98,0% | 96,0% | 96,7% | 99,3% | 100% | 98,7% | 96,0% | **98,1%** |
| Alarme falso | 1,3% | 1,3% | 1,3% | 0% | 0% | 1,3% | 6,7% | 5,3% | 5,3% | **2,5%** |

**Leitura:**
- Mesmo sem ter visto o estilo do autor, a proteção fica entre 96% e 100%.
- O alarme falso varia muito conforme o autor, de 0% a 6,7%. Os conjuntos de estilo regional (M) e corporativo (N) são os mais difíceis para mensagens legítimas.
- Isso confirma que a prioridade agora é o alarme falso, não a proteção.
