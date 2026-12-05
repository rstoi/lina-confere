# Rede Lina — proteção colaborativa por consentimento

Módulo: `web/js/rede.js` (navegador e Node, sem DOM, sem build). Testes: `node --test tests/rede.test.mjs`.
Tudo aqui é **simulação**, com dados 100% fictícios (domínios `.example`, carteiras de teste).

## 1. Ideia
Cada pessoa tem uma Lina no próprio aparelho. Se ela **autorizar**, a Lina compartilha só *impressões digitais anônimas* de golpes
(link, carteira, telefone, padrão) e recebe as de outras pessoas. Um golpe visto por várias pessoas independentes vira **alerta da Rede**
para todos, antes de fazer mais vítimas. A Rede também distribui melhorias (regras de detecção assinadas) e treina as pessoas com golpes de mentira.

## 2. Arquitetura
| Peça | O que faz |
|---|---|
| `createPeer` | aparelho/pessoa: consentimento, armazenamento local, `transparencyLog`, `pause/resume/revoke`, `status()` sempre visível |
| `makeIndicator` | `{h, kind, verdict, ts, reporter, sig, id}`. `h` = SHA-256(sal público + tipo + valor normalizado). Assinado Ed25519 pelo aparelho |
| `createNetwork` | gossip determinístico (`tick`), quórum, reputação, anti-replay, retirada de relatos (`retract`) |
| `bridgeBroadcastChannel` | relaya indicadores entre abas do mesmo navegador (demo com duas abas) |
| Skill packs | regras **declarativas** assinadas por ≥2 mantenedores, verificadas por cada aparelho |
| Aprendizado | pesos locais ±10% por retorno (trava 0,5x–1,5x); regra candidata exige humano |
| Treinos | mensagens fictícias de golpe, nota e conselho em pt-BR, relatório de progresso |
| Honeypot | iscas fictícias; qualquer toque vira alerta de alta confiança publicado pela "empresa" |
| Radar | tendências a partir de sinais públicos (inventados), sem perfilar pessoas |

### Quórum e reputação
- Alerta da Rede = **≥ K reporters distintos** (padrão K=3) com **soma de reputação ≥ K×0,5**, **ou** 1 relato de peer `empresa` cuja chave pública foi registrada como oficial (`registerOfficial`; na vida real, registro assinado da empresa).
- Reputação começa em 0,5; +0,05 quando o relato é confirmado pelo quórum; −0,15 quando contradiz (ex.: marca como "legítimo" algo confirmado golpe). Abaixo de 0,2 o relato pesa 0.
- Um voto por reporter por impressão digital. Relatos "suspeito" contam para o quórum de pessoas, mas só "golpe" fecha o alerta.
- `lookup` responde `alerta_rede` | `suspeito` | `sem_registro`, com a explicação em pt-BR. **Sem registro nunca é "seguro".**

### Gossip
Cada aparelho repassa cada mensagem a até `fanout` (3) vizinhos sorteados com PRNG com semente, por 3 ticks, com TTL e deduplicação por id.
Só aparelhos com `receiveAlerts` recebem e só os que têm `protectionActive` instalam melhorias. Aparelho em pausa não envia nem recebe.

## 3. Privacidade e consentimento (LGPD)
- **Consentimento** granular e revogável: `shareIndicators`, `receiveAlerts`, `protectionActive`, `guardians`. Padrão: tudo desligado.
- **Finalidade**: só proteger contra golpes. Nada é usado para publicidade ou perfilamento.
- **Minimização**: nunca se envia texto de mensagem, contatos, nem o valor bruto, só o hash. O n-grama opcional (`contributeNgrams`) tira números, links, e-mails, @ e é exibido só se ≥K aparelhos enviarem a mesma frase.
- **Transparência**: tudo que a Lina faz entra em `peer.transparencyLog` ("o que a Lina fez"), em português simples.
- **Pessoas de confiança (guardiões)**: só existem se a própria pessoa as indicar (`consent.guardians`); o aviso diz o *tipo* do alerta, nunca o conteúdo.
- **"Discreto, nunca oculto"**: `peer.status()` sempre devolve um texto visível ("Lina ativa: ..."), inclusive em pausa/desligada. A UI deve mostrá-lo o tempo todo.
- **Revogação / apagar**: `peer.revoke()` apaga dados locais, zera consentimentos e chama `network.retract` para retirar os relatos enviados. Cópias já recebidas por outros aparelhos podem existir até expirarem (`maxAgeMs`, 30 dias).
- **Limite honesto do hash**: valores de baixa entropia (telefone) podem ser adivinhados por força bruta a partir do hash. O hash protege contra leitura casual, não contra um adversário que teste todos os telefones. Por isso o conteúdo de mensagens e os contatos nunca são enviados e só se compartilha o que a pessoa classificou como golpe.

## 4. Modelo de ameaças da própria Rede
| Ameaça | Defesa | Limite |
|---|---|---|
| Envenenamento (acusar site legítimo) | quórum ≥K, reputação, relato "legítimo" contraditório derruba reputação | atacante com muitas identidades pode atingir K; ver Sybil |
| Sybil (identidades falsas) | peso por reputação; identidades novas valem 0,5; contradição zera | **não resolvido por completo**: em produção exigir prova de aparelho/atestação, custo de entrada, limite de taxa e identidades vinculadas a registro humano |
| Skill maliciosa | só dados (sem código); ≥2 assinaturas Ed25519 de mantenedores; chaves distintas; versão estritamente maior (anti-retrocesso); pesos só ≥0 (uma skill não consegue "liberar" golpe); validação de forma | comprometimento de 2 chaves de mantenedores quebra a garantia; usar chaves em hardware e rotação |
| ReDoS | rejeita regex >200 caracteres, quantificador aninhado, alternância sob quantificador, retrovínculo, lookaround, excesso de quantificadores; texto truncado em 4000 caracteres | verificador é conservador (pode recusar regras legítimas); em produção rodar regex em Worker com tempo limite |
| Replay / adulteração | assinatura sobre `{h,kind,verdict,ts,reporter}`; id único; janela de idade; relato antigo ou do futuro recusado | relógio do aparelho é confiado |
| Falsificar "empresa" | só chaves registradas como oficiais acionam o relato único | o registro é simulado |
| Vazamento de quem denunciou | só hash; id de reporter é pseudônimo do aparelho | correlação de rede (IP) é fora do escopo do protótipo |
| Falsa sensação de segurança | `sem_registro` é sempre explicado como "não prova que é seguro" | |

## 5. Simulado x real
**Simulado aqui:** a rede (peers em memória + `BroadcastChannel` entre abas), o registro oficial de empresas, os mantenedores (chaves fictícias em `keys/`, ignoradas pelo git), honeypots, o feed do radar.

**Como seria de verdade:**
- **Agente no aparelho**: extensão de navegador ou app móvel com permissões de acessibilidade/notificação do sistema, *opt-in*, com ícone permanente visível e tela "o que a Lina fez". Nunca instalação silenciosa, nunca leitura sem consentimento.
- **Transporte P2P**: WebRTC / libp2p (GossipSub), com bootstrap por servidores neutros; relatos assinados como aqui.
- **Mantenedores**: assinatura offline (HSM/hardware key), threshold 2-de-3 ou maior, transparência pública das versões.
- **Honeypots**: operados pela **empresa na própria infraestrutura**; apenas observam e registram. **Nunca interagir com o golpista, nem atacar de volta** (isso é ilegal e perigoso). Ativos-isca que usuários legítimos nunca tocam.
- **Radar**: só fontes públicas via APIs oficiais, respeitando termos de uso e robots; sem raspagem de perfis. O módulo remove @perfis, e-mails, telefones, links e nomes antes de qualquer análise, e agrega por tipo de golpe e semana (janelas de 7 dias até o item mais recente). "Em alta" = última janela ≥ 2× a média anterior e ≥ 2 itens.
- **Treinos**: só dentro do app, nada é enviado a ninguém, sempre rotulados "TREINO" quando a pessoa age. Exigem consentimento e podem ser desligados.

## 6. Limites
- Reputação é global na simulação; numa rede real cada aparelho teria sua visão (web of trust).
- K baixo favorece velocidade e permite abuso; K alto atrasa o alerta. Padrão K=3 só para a demonstração.
- Detecção por regras declarativas não pega golpe inédito; o radar e as skills encurtam o atraso, não o eliminam.
- Aprendizado local é só reponderação de sinais; não treina modelos nem envia texto.
- Nada disto substitui conferir por um canal que a pessoa já conhecia (ligar para o familiar, falar com a empresa no número oficial).

## Relatório de segurança e assistente que se ajusta todo dia

A Lina pode acompanhar as atitudes da própria pessoa e mandar um relatório semanal que compara três coisas: o comportamento dela, o da rede e o desempenho do próprio assistente. Código: `web/js/comportamento.js` (lógica pura), `web/js/comportamento-ui.js` (cartão na aba Rede Lina). Testes: `tests/comportamento.test.mjs`.

**Consentimento e privacidade**
- Nada é registrado antes de a pessoa tocar em "Sim, quero acompanhar".
- Fica tudo no `localStorage` do aparelho. Cada evento guarda só o tipo da atitude e a hora. Os eventos do assistente podem ter também uma categoria fechada: tema do treino, formato da dica e horário. Nunca se guarda a mensagem, o link ou o número.
- Há três controles independentes:
  - **Interromper relatórios** para de gerar relatórios. Dá para voltar quando quiser.
  - **Pausar aprendizado diário** congela a estratégia do assistente.
  - **Apagar meu histórico** limpa os dados deste aparelho.
- Com relatórios e aprendizado desligados, nada é registrado. A proteção da Lina, que confere links e mensagens, continua sempre.
- O relatório só sai do aparelho se a pessoa tocar em "Baixar" ou "Mandar para um familiar de confiança".

**Índice do usuário**
- Atitudes seguras somam pontos: conferir antes de agir, parar depois de um alerta, pedir ajuda, denunciar, acertar treino.
- Atitudes de risco descontam: seguir em frente depois de um alerta, clicar ou pagar sem conferir, cair no treino.
- O índice vai de 0 a 100, em janela móvel de 7 dias.

**Quando o relatório diz "melhorou" ou "piorou"**
- Compara a semana atual com as duas anteriores.
- Só diz "melhorou" ou "piorou" com diferença de pelo menos 5 pontos e passando num teste de duas proporções (|z| ≥ 1,96). Assim uma semana com poucas ações não vira piora por acaso.
- Com menos de 3 ações na semana, o relatório diz "poucos dados" e não compara.

**Comparação com o coletivo (simulado nesta demo)**
- A rede é uma distribuição determinística de 300 pessoas sintéticas:

  | Perfil | Parcela | Índice médio |
  |---|---|---|
  | Cauteloso | 30% | 85 |
  | Médio | 35% | 65 |
  | Distraído | 20% | 48 |
  | Impulsivo | 15% | 30 |

- O relatório mostra o percentil da pessoa e a mediana da rede.
- Numa rede real seriam só agregados anônimos publicados pela rede.

**Ciclo diário do assistente**
- Roda ao abrir o app, para cada dia que passou.
- Avalia a si mesmo pela taxa de alertas obedecidos, de lembretes abertos e de treinos sugeridos que foram feitos. O acerto nos treinos aparece no relatório, mas fica fora dessa nota, porque focar no golpe mais difícil derruba o acerto de propósito.
- Ajusta a estratégia de forma explicável:
  - **Foco do treino:** o golpe em que a pessoa mais erra nos últimos 14 dias.
  - **Formato da dica** (texto, áudio ou exemplo) e **horário do lembrete** (manhã, tarde ou noite): primeiro testa cada opção até ter 3 tentativas, depois fica com a que dá mais resultado. Só troca com 10 pontos de vantagem.
  - Cada mudança vem com o motivo em frase simples.
- Guarda duas séries diárias: assistente e usuário. A tendência compara o valor de hoje com o de 7 dias antes; "melhorou" ou "piorou" exige 10 pontos de diferença.

**Resultado com usuários sintéticos em 30 dias** (`simularAssistido`, relógio injetável, 50 pessoas por modelo)

| O que se mediu | Resultado |
|---|---|
| Aprendeu o horário preferido | ≥ 90% das pessoas |
| Aprendeu o formato de dica preferido | 76–88% |
| Pôs o golpe fraco em foco | ≥ 80% |
| O índice subiu | ≥ 76% |
| Piora falsa | ≤ 8% |
| Quem passa a se descuidar no dia 20: piora detectada | ≥ 84%, nas duas séries |

Nos perfis semanais (200 pessoas por perfil, 30 ações por semana):
- quem melhora nunca recebe "piorou", e quem piora nunca recebe "melhorou";
- a pessoa cautelosa recebe tendência falsa em ≤ 8% das vezes.

**Limites**
- O coletivo e as pessoas são sintéticos.
- Poucas ações por semana deixam a tendência como "estável" ou "poucos dados", e isso é de propósito.
- O app só sabe o que a pessoa faz dentro dele. Ainda não detecta "seguiu em frente depois do alerta" fora do app; a demo registra conferências, pedidos de ajuda e treinos.

## Treino de golpe simulado (`web/golpe-simulado.html`)
Mensagens que imitam golpes reais para a pessoa praticar, nos moldes de uma simulação de phishing para conscientização. Cada treino termina num alerta acolhedor:
- "Isto era um treino da Lina. Se fosse golpe de verdade, você poderia ter perdido…";
- os sinais que denunciavam o golpe e as técnicas de engano usadas;
- o que fazer;
- 2 ou 3 casos reais graves noticiados do mesmo tipo (`web/data/casos-reais.json`, com veículo, data e link).

**Salvaguardas**
- **Consentimento:** só funciona com consentimento prévio. Quem ativa é a própria pessoa ou um familiar de confiança, com a concordância dela, e qualquer um dos dois desativa a qualquer momento.
- **Nada digitado é guardado:** o que se digita é apagado na hora e só aparecem pontinhos. O botão final mostra o alerta e nada é enviado.
- **O que fica no aparelho:** só o evento (roteiro, até que etapa a pessoa foi, se avisou a Lina e o tempo até perceber), e ele pode ser apagado.
- **Nada real é imitado:** os remetentes são fictícios (Glina, Banco Aurora, Previdência Nacional, Clube Bem-Estar 60+), e os links usam `.example`.

**Roteiros** (`web/js/golpe-simulado.js`): valores esquecidos, revisão da aposentadoria, 13º "retido", azeite grátis, teste de personalidade "raro", ginástica de cadeira com brinde, falso parente, falsa central do Banco Aurora, mão fantasma (Suporte Glina) e grupo de investimento.
- **Técnicas rotuladas:** urgência, autoridade, escassez, reciprocidade, prova social, medo, afeto e curiosidade.
- **Etapas do funil:** recebeu → abriu → clicou → começou a digitar → apertou o botão final.

**Adaptação:** primeiro há um treino de cada tipo. Depois, 80% das vezes o treino é do tipo em que a pessoa mais cai (taxa de digitação suavizada) e 20% é exploração.

**Métricas:**
- taxa de abertura, de clique, de digitação e de "entrega";
- taxa de quem avisou a Lina;
- tempo médio até perceber;
- resultado por tipo;
- evolução (primeira metade × segunda metade do histórico: melhorou, estável ou piorou).

Testes em `tests/golpe-simulado.test.mjs`. Eles usam usuários sintéticos desatentos, cautelosos e que aprendem com o alerta, e verificam:
- o consentimento é respeitado;
- nenhum texto digitado chega ao armazenamento;
- todo roteiro termina no alerta com casos;
- o funil é coerente;
- o treino se concentra no ponto fraco;
- quem aprende melhora.

**Limites**
- **Casos reais:** foram resumidos a partir do título e do trecho das reportagens encontradas em busca na web em 05/12/2026, e o link leva à matéria. Alguns resultados não traziam a data, e isso está indicado.
- **Escopo:** o treino roda dentro da página da Lina, não chega como SMS ou WhatsApp de verdade. Mandar mensagens reais exigiria um canal autorizado e um consentimento mais detalhado.

## Verificação independente: detecção de comportamento de risco (monitoramento consentido)
`scripts/verificar-comportamento.mjs` usa um gerador de usuários próprio, diferente de `simularPerfil`: 300 usuários por perfil, 8 semanas cada, relatórios da semana 3 à 8. Os critérios estão em `tests/comportamento-verificacao.test.mjs`.

| Perfil | Antes | Depois da melhoria |
|---|---|---|
| Piora brusca (ex.: começou um "romance" online): detectada | 93%, ~1,1 semana | **99,7%**, ~1,1 semana |
| Piora gradual: detectada | 47%, ~2,7 semanas | **78%**, ~2,5 semanas |
| Melhora depois de treinos: detectada | 80% | **97%** |
| "Piorou" falso em quem não mudou (por relatório) | 2,8% | 3,4% |
| Arriscado o tempo todo abaixo da mediana da rede | 99% | 99% |
| Quem usa pouco (2 ações/semana) sem avaliação ("poucos dados") | 98% | **19%** |
| Registro sem consentimento ou depois de interromper | nenhum | nenhum |

**O que mudou:**
- Além da comparação da semana atual com as duas anteriores, o relatório agora compara as últimas 2 semanas com as semanas 3 a 5 atrás.
- Para essa comparação longa, a exigência estatística é maior (|z| ≥ 2,24, cerca de 97,5%).
- O ajuste pega a piora gradual e avalia quem usa pouco. O custo é um pouco mais de "piorou" falso: 2,8% → 3,4% dos relatórios.

**Limites:**
- O app só vê o que acontece dentro dele.
- Quem usa muito pouco ainda fica sem avaliação em cerca de 1 de cada 5 relatórios.
- A rede usada na comparação é simulada na demo.
