# Lina Confere: antes de clicar, pergunta pra Lina

**Hacklab Glina 2026 · Desafio 10, "Não caia no golpe nem deixe invadir"**

- 🔗 **Demo (abre no navegador, sem login e sem instalar nada):** https://rstoi.github.io/lina-confere/
- 🎬 **Vídeo pitch (2min53):** https://rstoi.github.io/lina-confere/pitch.html
- 🎞️ **Slides com narração em voz:** https://rstoi.github.io/lina-confere/slides.html
- ✅ **Testes:** `node --test "tests/*.test.mjs" "lab/test/*.test.mjs"` → 234 testes, também rodando no GitHub Actions a cada envio.

Proteção contra golpes pensada para quem as quadrilhas mais atacam: **pessoas idosas e investidores iniciantes**. Do outro lado, um laboratório que prova que o sistema que grava na blockchain também está protegido.

## O que a solução faz

| Aba da demo | Entrega do desafio |
|---|---|
| **1 · Isto é oficial?** | Serviço em que a pessoa cola link, telefone, e-mail, @perfil, carteira, código de sessão ou comunicado e recebe **oficial / não reconhecido / revogado / não consigo confirmar**, conferido contra um **registro assinado (Ed25519)** com versão, validade e revogação. Detecta domínios imitadores (homóglifos, `gIina`, `rn`→`m`, subdomínios enganosos), envenenamento de endereço de carteira e códigos vencidos. Também analisa o texto da mensagem com heurísticas (falso parente, falso assessor, urgência, Pix, sigilo, pedido de código/frase-semente, "assine para liberar"). Tem modo letra grande, leitura em voz alta e contato de confiança. |
| **2 · Antes de assinar** | Decodificador de transações fictícias: função, parâmetros e contrato; alerta de autorização excessiva e de endereço desconhecido; resumo em 1–2 frases em português, risco **baixo / atenção / perigo** com justificativa e **simulação de saldo e permissões antes/depois**. A voz é a da Lina. 27 casos legítimos e maliciosos (approve ilimitado, setApprovalForAll, Permit/Permit2, multicall com aprovação escondida, etc.). |
| **3 · Protocolo e 30 minutos** | Protocolo de verificação para o investidor (código de sessão, comunicado assinado, página/selo "isto é oficial?", 3 regras de ouro) e roteiro de resposta da empresa nos primeiros 30 minutos de um golpe. |
| **4 · Laboratório de segurança** | Sistema fictício criado pelo time (login, painel, envio de documentos, SQLite e a rotina que grava num registro encadeado). Tem 8 falhas plantadas de propósito, demonstradas, corrigidas e cobertas por testes; teste de sobrecarga; limite de requisições; honeypot; alertas de incidente. Detalhes em [`docs/RELATORIO_LAB.md`](docs/RELATORIO_LAB.md). |
| **5 · Como medimos** | Acertos e falsos positivos medidos **ao vivo** em 51 mensagens fictícias (27 golpes e 24 legítimas, incluindo legítimas com tom urgente), com matriz de confusão e lista dos erros e suas consequências. |
| **6 · Rede Lina** | Proteção colaborativa **com consentimento**: indicadores anônimos (hash) com alerta por quórum e reputação; pacotes de regras **assinados por 2 de 3 mantenedores** e distribuídos automaticamente (anti-rollback, anti-ReDoS); aprendizado local com humano no circuito; treinos de golpe simulados; honeypot que alimenta a rede; radar de tendências de notícias e fóruns sem perfilar pessoas; **relatório semanal de comportamento** (você × rede × assistente, melhora ou piora, com botões para continuar ou interromper) e assistente que se avalia e ajusta a estratégia todo dia, tudo no aparelho; **treinos de golpe simulado** com consentimento ([`golpe-simulado.html`](https://rstoi.github.io/lina-confere/golpe-simulado.html)): 10 iscas realistas sobre assuntos virais que terminam num alerta "se fosse golpe, você poderia ter perdido…" com casos reais noticiados e fonte; nada digitado é guardado. Detalhes em [`docs/REDE_LINA.md`](docs/REDE_LINA.md). |
| **Aprimoramento até a saturação** (aba 5) | Cinco frentes simultâneas testadas com **atacantes sintéticos** (mais de 60 perfis, com técnicas de evasão) contra **usuários sintéticos** (mais de 40 perfis e comportamentos), em rodadas medidas em lotes reservados inéditos, até não haver mais ganho. Mensagens: proteção (golpes com pedido que recebem vermelho) de 96,1–96,9% em frases inéditas e 99,3% num banco de 141 paráfrases escritas à mão, com 0% de alarme falso, inclusive em mensagens legítimas virais (teste MBTI, ginástica de cadeira, Meu INSS, valores a receber, azeite); com a **proteção reforçada** (botão 🛡️, ligada por padrão, segundo detector estatístico) em mensagens de outros autores nunca usadas no treino a proteção fica em **~98%**: lacrados I + J 98,0% (IC 95%: 95,7–99,1%) com 2,3% de alarme falso, e o último lacrado, K, 98,0% (94,3–99,3%) com 3,3%, e 98,1% / 2,5% deixando cada um de 9 autores fora do treino; no gerador próprio, 99,5%. Com esse alarme falso, se 1% das mensagens forem golpe, só ~30% dos alertas vermelhos seriam golpe de verdade: reduzir o alarme falso é a próxima prioridade (`docs/ESTRATEGIAS.md`); identificadores: 96–99% com 0%; transações: 100% com 0%; laboratório: 10/10 invasores bloqueados e alertados; honeypot: captura de atacantes 1,4% → 92,3% com 0% de alarme falso e nenhum vazamento. Protocolo em [`docs/SATURACAO.md`](docs/SATURACAO.md); cobertura do enunciado item a item em [`docs/COBERTURA.md`](docs/COBERTURA.md); todas as estratégias de proteção, indicadores e plano de melhoria em [`docs/ESTRATEGIAS.md`](docs/ESTRATEGIAS.md); método, equipe, JTBD, PDCA, OODA e regra 40/70 em [`docs/METODO.md`](docs/METODO.md); dados em `web/data/saturacao/`. |
| **7 · Registro e sobre** | Simule um registro **adulterado** ou **vencido** e veja a Lina recusar o selo. |

**Extra, fora da demo:** a extensão [`extension/`](extension/) "Lina Sempre Ativa" para PCs e notebooks. Só liga com consentimento, deixa o ícone sempre visível, confere sites e links no mesmo registro assinado e tem pausa e "desligar e apagar".

## Como testar (para a banca)
1. Abra a demo e clique em **▶ Tour guiado (40 s)** para ver tudo sozinho. Ou, na aba 1, clique em **"Experimente um exemplo"**, ou cole:
   - `https://glina-investimentos.example` → oficial
   - `https://gIina-investimentos.example/login` → **Pare!** (o "I" maiúsculo imita o "l")
   - `GLN-4821` → código de sessão válido; `GLN-1100` → vencido
   - `Oi mãe, troquei de número. Me faz um Pix urgente? Não conta pro pai.` → **Pare!**
2. Na aba 7, troque para **registro adulterado** e repita o primeiro exemplo: a resposta vira "não consigo confirmar".
3. Na aba 2, escolha **"Aprovação ILIMITADA para endereço desconhecido"**.
4. Nas abas 4 e 5, veja as falhas antes e depois e as métricas. Na aba 6, use **"Simular: pessoas denunciam um site golpista"**, receba o pacote malicioso (recusado) e o v2 (instalado), faça um treino e rode o honeypot.
5. Abra a demo em **duas abas** e denuncie um link na aba 6 de uma delas. O alerta chega na outra pela ponte entre abas (BroadcastChannel).

## Rodar localmente
Requisito: Node.js 22+ (testado no 26). Não há dependências para instalar.
```
node scripts/serve.mjs web                          # demo em http://127.0.0.1:8080
node --test "tests/*.test.mjs" "lab/test/*.test.mjs" # 234 testes
LAB_MODE=vulneravel node lab/app.mjs                # laboratório vulnerável (só 127.0.0.1)
node scripts/lab-report.mjs                         # regenera o relatório do laboratório
node scripts/evaluate.mjs                           # avaliação das mensagens
node scripts/sign-registry.mjs                      # re-assina o registro (chave em keys/, fora do git)
```

## Tecnologias
- HTML, CSS e JavaScript (módulos ES) puros, sem build e sem CDN. Roda inteiro no navegador; nada do que a pessoa cola sai do aparelho.
- Ed25519 via [`@noble/ed25519`](https://github.com/paulmillr/noble-ed25519) 3.2.0 (MIT), vendorizado em `web/vendor/`.
- Laboratório em Node.js só com módulos nativos (`node:http`, `node:sqlite`, `node:crypto`, `node:test`).
- Speech Synthesis do navegador para a leitura em voz alta; BroadcastChannel para a ponte entre abas.
- GitHub Actions: roda os testes e publica a demo no GitHub Pages.

## Testes realizados
- `tests/verifier.test.mjs` e `tests/heuristics.test.mjs`: assinatura inválida, registro vencido, revogação, imitação de domínio, validade de código de sessão, envenenamento de carteira, casos de falso positivo.
- `tests/decoder.test.mjs`: os 27 casos de transação, dados malformados e casos de borda.
- `tests/core.test.mjs`: decisão final de ponta a ponta e métricas mínimas, para não haver regressão.
- `tests/rede.test.mjs`: quórum, Sybil, consentimento, revogação, assinatura e rollback de pacotes, ReDoS, gossip, treino, honeypot, radar e garantia de que o hash nunca contém o valor original.
- `tests/synth-messages.test.mjs`, `tests/synth-ids.test.mjs`, `tests/synth-tx.test.mjs`: lotes sintéticos inéditos de atacantes e usuários com limiares de detecção e alarme falso, e um teste por técnica de evasão.
- `tests/core-behavior.test.mjs`: comportamentos reais de quem cola coisas na Lina (vazio, emoji, texto gigante, oficial "sujo", oficial misturado com imitação).
- `lab/test/fuzz.test.mjs`: 10 perfis de invasor contra 5 perfis de usuário legítimo; nenhum sucesso, nenhum erro 5xx, todos alertados, nenhum usuário prejudicado, nenhum alerta falso.
- `lab/test/lab.test.mjs`: cada falha **aberta** na versão vulnerável e **fechada** na corrigida, mais as defesas de base e o honeypot.

## Limitações
- Heurísticas de texto erram. Mostramos os erros na aba 5, e o veredito final se apoia no registro assinado. O conjunto de mensagens é pequeno e foi escrito pelo time, então os números mostram o comportamento, não uma taxa garantida no mundo real.
- "Oficial" prova correspondência com o registro, não que um investimento seja bom.
- Áudios e vídeos gerados por IA não são analisados diretamente; o protocolo resolve com o código de sessão e o comunicado assinado.
- A rede de teste do laboratório e a ancoragem do registro são simuladas localmente (cadeia de hashes). A Rede Lina é simulada no navegador (30 participantes) e usa uma ponte real só entre abas do mesmo navegador.
- O limite de requisições é uma camada de defesa, não proteção completa contra ataques distribuídos.
- Hashes de telefones têm pouca entropia e podem ser adivinhados por força bruta; os limites estão em `docs/REDE_LINA.md`.

## Dados fictícios e componentes de terceiros
- **Tudo é fictício:** domínios `.example`, telefones `0800 000 00xx`, carteiras `0x…` inventadas, usuários e senhas do laboratório, mensagens, notícias do radar e chaves de assinatura. Nenhum dado real da Glina ou de pessoas. Os exemplos não descrevem produtos, taxas ou políticas reais da Glina.
- `@noble/ed25519` (MIT), com a licença em `web/vendor/LICENSE-noble-ed25519`.
- Imagens da **Lina**, mascote da Glina, do kit oficial do Hacklab para participantes.
- Nenhum componente copyleft.

## Uso de inteligência artificial
Desenvolvido por Renato Toi com um **squad de agentes de IA** (Claude Code, Anthropic). Detalhes em [`docs/DECLARACAO_IA.md`](docs/DECLARACAO_IA.md).

## Licença
MIT (ver `LICENSE`), sujeita às regras de propriedade intelectual do Edital nº 01/2026 do Hacklab Glina (item 13).
