# Textos para a página do projeto (hacklabglina.com/times → Meu projeto)

## Nome do projeto
Lina Confere

## Resumo
Antes de clicar, de pagar ou de assinar, pergunta pra Lina. Um verificador "isto é oficial?" para quem as quadrilhas mais atacam, pessoas idosas e investidores iniciantes. A pessoa cola um link, telefone, carteira, código de sessão ou mensagem, e a Lina confere em milissegundos num registro oficial assinado (Ed25519), com versão, validade e revogação. A resposta é "oficial", "pare!", "não reconhecido" ou, se a lista foi adulterada ou venceu, "não consigo confirmar", nunca um selo verde por engano. Antes de qualquer assinatura na carteira, a Lina traduz em português o que vai sair, para quem e por quê, e simula saldo e permissões. Do lado da empresa: protocolo de verificação e roteiro dos primeiros 30 minutos de um golpe, e um laboratório próprio onde 8 falhas do sistema que grava na blockchain foram demonstradas, corrigidas e provadas com testes. A Rede Lina soma proteção colaborativa com consentimento: alertas anônimos por quórum, melhorias assinadas, treinos e honeypot. Tudo roda no navegador, sem instalar nada.

## Vídeo pitch ou slides
https://rstoi.github.io/lina-confere/pitch.html  (vídeo de 2min43 com legendas; slides narrados em /slides.html)

## Código-fonte
https://github.com/rstoi/lina-confere

## Demo
https://rstoi.github.io/lina-confere/

## Detalhes do projeto (documentação técnica)
O QUE FAZ
1) Isto é oficial?: confere link/domínio, telefone, e-mail, @perfil, carteira, código de sessão e comunicado contra um registro assinado em Ed25519 (versão, validade, revogados). Detecta domínios imitadores (homóglifos como gIina, rn→m, subdomínios enganosos), envenenamento de endereço de carteira e códigos vencidos. Heurísticas de mensagem: falso parente, falso assessor, urgência, Pix, sigilo, pedido de senha/código/frase-semente, "assine para liberar". Modo letra grande, leitura em voz alta e contato de confiança.
2) Antes de assinar: decodifica transações fictícias (transfer, approve ilimitado, increaseAllowance, transferFrom, setApprovalForAll, Permit/Permit2, multicall, ETH, função desconhecida). Alerta de autorização excessiva e de endereço desconhecido, resumo em 1–2 frases, risco baixo/atenção/perigo com justificativa e simulação antes/depois.
3) Protocolo: código de sessão falado pelo assessor real, comunicado assinado, página/selo "isto é oficial?", 3 regras de ouro e roteiro dos primeiros 30 minutos de um golpe.
4) Laboratório: sistema fictício criado pelo time (login, painel, upload, SQLite, rotina que grava em registro encadeado). Tem 8 falhas plantadas DE PROPÓSITO: SQLi, gravação falsa sem autorização, segredo no código, XSS, IDOR, força bruta e senhas em texto puro, upload irrestrito, falta de limite de requisições. Cada uma foi demonstrada na nossa cópia (só 127.0.0.1), corrigida e coberta por testes. Inclui teste de sobrecarga, limite de requisições, honeypot e alertas de incidente.
5) Como medimos: 51 mensagens fictícias (27 golpes, 24 legítimas). Detecção de golpes com alerta vermelho de 92,6%, alarme falso de 0% e acerto geral de 96,1%, calculados ao vivo com matriz de confusão e erros expostos. 27/27 transações no risco esperado.
6) Rede Lina: proteção colaborativa com consentimento. Indicadores anônimos (hash) com alerta por quórum e reputação; pacotes de regras declarativas assinados por 2 de 3 mantenedores, distribuídos automaticamente, com anti-rollback e anti-ReDoS; treinos de golpe simulados; honeypot; radar de tendências agregadas, sem perfilar pessoas; ponte real entre abas (BroadcastChannel). Relatório semanal de comportamento com consentimento: compara a pessoa com a rede (coletivo simulado na demo), diz se melhorou ou piorou (com teste estatístico), oferece continuar ou interromper; o assistente se avalia todo dia e ajusta foco do treino, formato da dica e horário. Treinos de golpe simulado com consentimento (10 iscas sobre assuntos virais: valores esquecidos, revisão da aposentadoria, azeite grátis, teste de personalidade, falsa central, mão fantasma…), que terminam num alerta com casos reais noticiados e fonte; nada digitado é guardado nem enviado. Extra: extensão "Lina Sempre Ativa" para PC, com consentimento, ícone visível e pausa.
7) Aprimoramento até a saturação: cinco frentes simultâneas (mensagens, identificadores, transações, laboratório e honeypot) foram testadas com atacantes sintéticos (mais de 60 perfis de golpista ou invasor, com técnicas de evasão como homóglifos, caracteres invisíveis, "P I X", hxxp, envenenamento de endereço, multicall aninhado, injeção, forjar sessão e rajadas) contra usuários sintéticos legítimos (mais de 40 perfis e comportamentos). Os erros de treino viraram regras gerais, medidas sempre em lotes reservados inéditos, até duas rodadas seguidas sem ganho. Resultados finais nos lotes reservados: mensagens 90,7–91,4% de detecção com 0% de alarme falso (6.000 mensagens por medida), mantida depois de dois pacotes de golpes inéditos (INSS, mão fantasma, QR Code de boleto, conta de estorno); proteção (golpes com pedido em vermelho) de 96,1–96,9% em frases inéditas e 99,3% em 141 paráfrases escritas à mão, 0% de alarme falso também em mensagens legítimas virais (MBTI, ginástica de cadeira, Meu INSS, valores a receber, azeite), com a proteção reforçada (botão 🛡️, ligada por padrão, segundo detector estatístico) em mensagens de outros autores nunca usadas no treino fica em ~98% (lacrados I + J 98,0% com 2,3% de alarme falso; lacrado K 98,0% com 3,3%), e 98,1% / 2,5% deixando cada um de 9 autores fora do treino (no gerador próprio, 99,5%); a precisão em uso real (~30% dos alertas a 1% de golpes) mostra que reduzir o alarme falso é a próxima prioridade; identificadores 96,5–99% com 0%; transações 100% com 0%; laboratório: 10 de 10 perfis de invasor bloqueados e alertados, 0 usuários legítimos prejudicados; honeypot: captura 1,4% → 92,3% dos atacantes com 0% de alarme falso, credenciais-canário e nenhum dado real vazado (o invasor "baixo e lento" com senha roubada escapa). O laboratório achou e corrigimos: atacante trancando a conta da vítima, erro 500 com corpo nulo e conexão corrompida após 413. Painel na aba 5 da demo; protocolo em docs/SATURACAO.md.

COMO TESTAR
Abra a demo e use "Experimente um exemplo" na aba 1, ou cole https://gIina-investimentos.example/login (Pare!), https://glina-investimentos.example (oficial), GLN-4821 (código válido) ou GLN-1100 (vencido). Na aba 7, simule um registro adulterado ou vencido e veja a Lina recusar o selo. Na aba 2, escolha "Aprovação ILIMITADA". Na aba 6, clique em "Simular: pessoas denunciam um site golpista", receba o pacote malicioso (recusado) e o v2 (instalado) e faça um treino. Abas 4 e 5: laboratório e métricas.

TECNOLOGIAS
HTML/CSS/JavaScript (ES modules) sem build, rodando 100% no navegador (nada do que a pessoa cola é enviado). Ed25519 com @noble/ed25519. Laboratório em Node.js só com módulos nativos (node:http, node:sqlite, node:crypto, node:test). Speech Synthesis e BroadcastChannel do navegador. GitHub Actions para testes e GitHub Pages para a demo.

TESTES REALIZADOS
234 testes automatizados (node --test), executados também no GitHub Actions, incluindo os lotes sintéticos de atacantes e usuários e o fuzzer do laboratório: verificador (assinatura inválida, vencido, revogação, imitação, sessão, carteira), heurísticas e falsos positivos, decodificador (27 casos e dados malformados), decisão de ponta a ponta com métricas mínimas, Rede Lina (quórum, Sybil, consentimento, pacotes assinados, ReDoS, gossip, treino, honeypot, radar) e laboratório (cada falha aberta no modo vulnerável e fechada no corrigido, defesas de base e honeypot).

LIMITAÇÕES
Heurísticas erram, e os erros estão na aba 5. O conjunto de dados é pequeno e foi criado pelo time. "Oficial" prova correspondência com o registro, não qualidade do investimento. Áudio e vídeo por IA não são analisados diretamente; o protocolo resolve com código de sessão e comunicado assinado. A rede de teste do laboratório, a ancoragem do registro e a Rede Lina são simuladas. O limite de requisições é uma camada, não proteção contra DDoS em larga escala.

DADOS FICTÍCIOS
Todos os dados são fictícios: domínios .example, telefones 0800 000 00xx, carteiras inventadas, usuários do laboratório, mensagens, feed do radar e chaves. Nada descreve produtos, taxas ou políticas reais da Glina.

COMPONENTES DE TERCEIROS E LICENÇAS
@noble/ed25519 3.2.0 (MIT). Imagens da mascote Lina (kit oficial do Hacklab para participantes). Código do projeto sob MIT. Nenhum componente copyleft.

## Declaração de uso de IA
Usamos o Claude Code (Anthropic, modelo Claude Opus 5.5) em modo de squad de agentes, orquestrado pelo participante. Um agente principal cuidou de requisitos, interface, laboratório, integração, documentação e publicação. Outros três agentes cuidaram do verificador e das heurísticas, do decodificador de transações e da Rede Lina; depois, quatro frentes simultâneas aprimoraram a solução até a saturação usando atacantes e usuários sintéticos. Todo o código e os textos foram revisados e validados por 234 testes automatizados. Todos os dados são fictícios. Detalhes em docs/DECLARACAO_IA.md no repositório.
