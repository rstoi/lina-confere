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
