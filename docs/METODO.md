# Método de desenvolvimento, equipe e modelos de decisão

Este documento mostra **como** a Lina Confere foi construída. Para cada framework citado (JTBD, PDCA, OODA, regra 40/70 de Powell) indicamos onde ele aparece no trabalho real.

**Aviso honesto:** só o PDCA foi usado de forma explícita desde o começo, no protocolo de rodadas de `docs/SATURACAO.md`. Os outros frameworks descrevem, em retrospecto, decisões que tomamos. Não houve um roteiro formal de cada um.

## 1. Método de desenvolvimento e composição da equipe

**Equipe:** um participante humano, Renato Toi, que é o único integrante do time no Hacklab. Ele trabalhou com um **squad de agentes de IA** (Claude Code, Anthropic, modelo Claude Opus 5.5). O humano decidiu os objetivos, as prioridades, as autorizações e o que aceitar. Os agentes executaram e se revisaram uns aos outros (detalhes em `docs/DECLARACAO_IA.md`).

| Papel | Quem | Responsabilidade |
|---|---|---|
| Dono do produto e decisor | Participante (humano) | Escolha do Desafio 10 e do público (idosos e investidores leigos); metas como "99% de proteção" e "melhorar até saturar"; decisões de risco, como 99% como padrão com mais alarme falso; consentimento e ética |
| Orquestrador | Agente principal | Leitura do edital e do grupo oficial, contrato entre módulos (`CONTRACT.md`), integração, interface, publicação, entrega na plataforma |
| Especialistas | Agentes Verificador, Decodificador, Laboratório e Rede | Registro assinado e heurísticas; transações; sistema fictício com falhas e correções; rede colaborativa |
| Frentes de melhoria | Agentes simultâneos | Mensagens, identificadores, transações, laboratório, honeypot, comportamento e golpe simulado |
| Avaliadores independentes | Agentes separados, **sem acesso às regras nem ao código** | Escreveram os conjuntos de teste "de outros autores" (1º conjunto, C a P) para medir sem viés |
| Pesquisa | Agentes de pesquisa e redator | Comparativo isento com soluções de mercado, públicas e acadêmicas, com fontes |

**Práticas:**
- Contrato de interfaces antes do código.
- Cada módulo com testes automatizados: 234 testes, executados no GitHub Actions a cada envio.
- Dados 100% fictícios.
- Laboratório só em 127.0.0.1.
- Publicação contínua: GitHub Pages e a entrega na plataforma.
- Toda métrica com origem declarada e intervalo de confiança.

## 2. Jobs To Be Done (JTBD)

O produto foi desenhado a partir do **trabalho que a pessoa precisa fazer**, não de uma tecnologia.

| Quem | Situação | Trabalho a fazer ("job") | Resultado esperado | Onde a Lina responde |
|---|---|---|---|---|
| Pessoa idosa | Recebe mensagem, link ou ligação pedindo dinheiro, senha ou ação urgente | "Antes de pagar, clicar ou passar dados, quero saber **em 10 segundos** se isso é oficial" | Parar o golpe sem constrangimento | Aba 1: "Isto é oficial?", com veredito simples, o que fazer e mandar para a família conferir |
| Investidor leigo | A carteira pede uma assinatura incompreensível | "Quero entender **em português** o que vou autorizar" | Não entregar acesso ao saldo | Aba 2: tradução, risco e simulação antes e depois |
| Família ou contato de confiança | Preocupação com a pessoa idosa | "Quero ajudar sem vigiar" | Alertas e relatórios com consentimento | Rede Lina, relatório semanal e botões para continuar ou interromper |
| Empresa (Glina) | Golpe em andamento usando sua marca | "Quero responder nos primeiros 30 minutos" | Conter o dano e avisar os clientes | Aba 3: protocolo e roteiro; registro com revogação |
| Quem mantém o sistema | Alguém tenta invadir o sistema que grava na blockchain | "Quero que ninguém faça o sistema escrever a mentira" | Falhas fechadas e provadas | Aba 4: laboratório, correções, honeypot e alertas |
| Vítima | Já pagou ou passou dados | "O que faço **agora**?" | Máxima chance de recuperar | "Primeiros minutos": contestação do Pix (MED), banco, Celular Seguro, INSS, BO, Disque 100 |

**Forças do JTBD que orientaram o design:**
- **Ansiedade:** linguagem que não assusta. A Lina diz "você não fez nada de errado".
- **Hábito:** colar e conferir, sem instalar nada.
- **Contraforça:** o golpe usa pressa. A Lina recomenda "você não precisa ter pressa".

## 3. PDCA e melhoria contínua com skills

Cada frente seguiu um **ciclo PDCA medido**, registrado em `docs/SATURACAO.md` e em `web/data/saturacao/*.json`:

| PDCA | Como fizemos |
|---|---|
| **Plan** | Hipótese de melhoria e métrica: proteção (golpes com pedido em vermelho), alarme falso, captura do honeypot, piora detectada |
| **Do** | Correções gerais, nunca para uma frase específica: regras por conceito, iscas, retreino do modelo |
| **Check** | Medida num lote **reservado ou lacrado** que não foi usado na correção, com intervalo de confiança |
| **Act** | Manter o que melhorou sem aumentar o alarme falso; **parar quando duas rodadas seguidas ganharam menos de 1 ponto** (saturação) |

Ao longo do trabalho, o ciclo mudou de escala:

| Fase | Medida | Resultado | O que veio depois |
|---|---|---|---|
| Gerador próprio | Proteção | 99% | — |
| Conjuntos de outros autores | Proteção | Caiu para 79% | Treinar com estilos de escrita independentes e criar lotes lacrados |
| Depois do retreino | Proteção | ~98% | — |
| Padrão de 99% (escolhido pelo participante) | Proteção no lacrado P | 100/100 | — |

**"Skills" que se distribuem sozinhas:**
- **Pacotes de regras:** são dados, nunca código. Precisam de 2 de 3 assinaturas e têm proteção contra voltar a uma versão anterior. Assim a melhoria contínua chega a todos os aparelhos (Rede Lina).
- **Assistente de comportamento:** faz o próprio PDCA diário. Mede se as dicas funcionaram, ajusta tema, formato e horário e registra o motivo.

## 4. Métodos militares de decisão e outros fatores

### Regra 40/70 de Colin Powell
"Decida quando tiver entre 40% e 70% da informação; abaixo de 40% é chute, acima de 70% é tarde demais."

| Decisão | Informação disponível | Por que decidir ali |
|---|---|---|
| Escolher o Desafio 10 e o público (idosos e investidores) | Edital, grupo oficial, preferência do participante | Esperar mais custaria dias de construção |
| Publicar com limites declarados ("números sintéticos, não de campo") | Sem dados reais de golpe no Brasil | Dados reais não chegariam antes do prazo; declarar o limite é melhor que esperar |
| Parar a otimização ao saturar | Duas rodadas com menos de 1 ponto de ganho | Mais rodadas seriam decorar os testes |
| 99% como padrão, com o custo em alarme falso (decisão do participante às 06h25) | Curva proteção × alarme falso medida em validação | Prazo às 7h; o custo foi explicitado antes da decisão |
| Manter a entrega no ar durante a queda da plataforma | Erro 500 geral confirmado por outros participantes | Versão válida já salva; tentativas agendadas |

### Ciclo OODA (Boyd): Observar, Orientar, Decidir, Agir
Usado tanto **contra o golpista** quanto **no nosso processo**:
- **Contra o golpe:** o golpista tenta entrar no ciclo OODA da vítima com pressa, autoridade e segredo. A Lina **devolve o tempo**: observar (colar a mensagem), orientar (sinais explicados), decidir (veredito simples), agir (o que fazer agora e os primeiros minutos).
- **No laboratório:** o honeypot observa o atacante e a correlação por IP orienta. Os alertas e o bloqueio decidem e agem, com 1 requisição até a detecção (mediana).
- **No desenvolvimento:** cada rodada observou métricas e erros, orientou pela origem (gerador ou outro autor), decidiu a correção e agiu publicando, em ciclos de minutos durante a madrugada.

### Outros fatores significativos
- **Intenção do comandante (*commander's intent*):** "Antes de clicar, pagar ou assinar, a pessoa consegue saber se é oficial." Cada agente decidia localmente dentro dessa intenção.
- **Red team e blue team:** atacantes sintéticos (mais de 60 perfis), conjuntos escritos por agentes que não viram as regras e o fuzzer do laboratório. Os agentes de defesa corrigiam.
- **Pré-mortem e lições aprendidas:** as seções "Limites" e "Leitura honesta" de cada documento registram o que pode falhar. Exemplos: o 99% do gerador não se repetiu com outros autores, e o alarme falso derruba a precisão em uso real.
- **Defesa em profundidade:** a proteção vem em camadas (`docs/ESTRATEGIAS.md`): preventiva, ativa, passiva, colaborativa, reativa e adaptativa.
- **Ética e consentimento:** nada é coletado sem aceite, o treino simulado não guarda o que a pessoa digita, a rede não perfila pessoas e o laboratório só ataca a nossa própria cópia (edital 4.5).
