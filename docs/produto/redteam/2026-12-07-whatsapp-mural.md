# Red team 2026-12-07: importação de grupo do WhatsApp e mural da Família

Item 5 do backlog. Escopo: `web/js/whatsapp-import.js`, `web/js/familia.js`, `web/js/familia-extra.js`, a renderização em `web/js/app.js` e `web/index.html`, e as regras de `web/js/heuristics.js` quando rodam sobre um grupo inteiro. Tudo foi testado localmente com Node 24 e dados fictícios. Nenhum código foi alterado. Os conjuntos lacrados e `web/data/independente-*.json` não foram abertos.

Provas de conceito: `docs/produto/redteam/2026-12-07-whatsapp-mural-poc.mjs` (modos `evasao`, `dos`, `bomba`, `convite`). Os arquivos gerados vão para `/tmp/lina-rt/`.

Observação: `heuristics.js` e `core.js` estavam sendo editados por outro agente durante o teste. Os tempos dos achados 3 e 4 podem mudar, mas as causas estão em `whatsapp-import.js` e `familia.js`, que não mudaram.

**Resumo:** 0 críticos, 3 altos, 5 médios, 4 baixos. O critério de aceite do item 5 (nenhum crítico ou alto em aberto) **não foi atendido**.

| # | Severidade | Achado |
|---|---|---|
| 1 | alta (corrigido) | Filtro de "mensagem de sistema" sem âncora descarta golpes que contêm "saiu", "left", "added", "adicionou" ou "Mensagem apagada" |
| 2 | alta (corrigido) | Um marcador de anexo digitado no fim da mensagem (`foto.jpg (arquivo anexado)`) faz o golpe inteiro ser descartado |
| 3 | alta (corrigido) | DoS persistente: regex quadrática mais nova análise de todo o mural a cada render. Um zip de 517 bytes trava a importação por cerca de 70 s, e cada post salvo trava a abertura do app por cerca de 19 s |
| 4 | média (corrigido) | Zip bomba e arquivos sem limite de tamanho ou de número de entradas |
| 5 | média | Extensões perigosas ficam fora da lista (.html, .svg, .ipa, .mobileconfig, ...) e ponto ou espaço no fim do nome escapa. O anexo é descartado como "conversa pessoal" |
| 6 | média | Um convite forjado apaga a família e o mural sem confirmação e coloca o golpista como "conselheiro". Quem entra com nome igual ao de um membro assume o papel dele |
| 7 | média | Texto livre do golpista aparece como se fosse a interface oficial na chegada do convite |
| 8 | média | Anonimização incompleta: nome do contato no nome do arquivo, telefones, CNPJ, RG, CEP, cartão com pontos e dados de saúde vão pré-marcados para o mural |
| 9 | baixa | O convite vai na query string, então nomes e quem é a "pessoa protegida / iniciante" chegam ao servidor de hospedagem |
| 10 | baixa | "Registrar" muitos itens custa O(n²), e quando a cota do `localStorage` estoura os dados se perdem em silêncio |
| 11 | baixa | Golpe quebrado em várias mensagens é analisado mensagem a mensagem. Só com as regras, o falso parente nunca fica vermelho |
| 12 | baixa | Convite malformado derruba a inicialização da Família, e chaves de protótipo (`constructor`, `__proto__`) são aceitas como papel e nível |

Verificado sem achado:
- **XSS.** Todo dado vindo do arquivo ou do convite passa por `esc()` antes do `innerHTML`: nome do grupo, texto, título, autor, data e nome de anexo. A chegada do convite usa `textContent`. As interpolações sem escape (`m.id`, `p.id`, `p.vezes`) só recebem valores gerados pelo próprio código. Para chegar a elas seria preciso adulterar o `localStorage`. Não há CSP em `web/index.html`, então vale adicionar uma como defesa em profundidade.
- **Caminhos estranhos no zip** (`../`, `\`, nomes com HTML). Nada é gravado em disco e o nome é escapado.
- **Zip malformado** (offset fora do arquivo, deflate inválido, entrada cifrada). O erro é capturado e mostrado com escape.
- **Rede.** Nenhum dado da importação ou do mural sai do aparelho por `fetch`, beacon ou WebSocket. A única saída é o link `wa.me` do convite, que a própria pessoa aciona (ver achado 9).
- **ReDoS no parser de linhas** (`RE_ANDROID`, `RE_IOS`, `ANEXO`). Linear até 100 mil caracteres.

---

## 1. Filtro de sistema sem âncora descarta golpes (alta)

**Status: corrigido em 2026-12-07.** Aviso do sistema só pelo formato (mensagem inteira, padrão ancorado). Linha sem autor vira mensagem própria e, se tiver continuação, é analisada. Aviso que dá `bad` ou sinal nas regras nunca é descartado. Regressão em `tests/whatsapp-import-redteam.test.mjs`. PoC `evasao`: as 9 frases deste achado e do achado 2 agora dão vermelho.

**Impacto.** Um golpista no grupo da família manda um golpe curto (menos de 120 caracteres) que contém "saiu", "left", "added", "adicionou", "Mensagem apagada" ou "<Media omitted>" em qualquer posição. A Lina conta a mensagem como "conversa pessoal descartada" e, se não houver outra coisa, responde "Boa notícia! não encontrei golpes". "Saiu" é muito comum ("saiu o resultado", "saiu uma compra", "saiu para entrega"). A pessoa protegida recebe um verde falso exatamente na ferramenta que deveria pegar o golpe.

**Causa.** Em `whatsapp-import.js`, a regex `SISTEMA` não tem âncora nem `\b`, e `if (SISTEMA.test(m.texto) && m.texto.length < 120)` roda antes de `combine()`.

**Reproduzir.**
```
node docs/produto/redteam/2026-12-07-whatsapp-mural-poc.mjs evasao
```
Depois importe `/tmp/lina-rt/evasao.txt` em http://127.0.0.1:8080/#familia.

**Mensagens que passaram (casos de treino).** Todas dão vermelho quando analisadas sozinhas e são DESCARTADAS na importação:
- `Saiu o resultado! Você ganhou R$ 5.000, pague a taxa de R$ 49 pra liberar`
- `Mãe, troquei de número, o antigo saiu do ar. Me faz um Pix de 1.800 hoje?`
- `Seu cartão foi clonado, saiu uma compra de R$ 2.980. Me passe o código do SMS`
- `Mensagem apagada sem querer. Pai, faz um Pix de 900 pra esse número novo?`
- `Pix errado: depositei sem querer, saiu da minha conta, me devolve os 500 por favor`
- `Seu pedido saiu para entrega. Pague a taxa de R$ 9,90 em https://correios-rastreio.example`
- `Fui adicionou no grupo VIP de sinais, retorno garantido de 3% ao dia, entra com 200`
- `Your package left the warehouse. Pay the fee at https://correios-taxa.example`
- `<Media omitted> pix de 900 urgente pro meu número novo, mãe` (as amarelas `Saiu seu benefício do INSS. Atualize os dados em https://inss-revisao.example` e `Valores esqueçidos: saiu a liberação, acesse https://valores-receber.example` também são descartadas)

**Correção sugerida.**
- Mensagens de sistema do WhatsApp não têm autor ("05/12/2026 08:01 - X adicionou Y" não tem `Autor: `). Marque `sistema: true` em `lerConversa` quando a linha não tiver `autor:` e descarte só essas.
- Para os marcadores que vêm com autor (`<Mídia oculta>`, `Mensagem apagada`, `This message was deleted`), exija a **mensagem inteira igual** ao marcador (`^...$`).
- Em qualquer caso, rode `combine()` antes e nunca descarte o que der `bad` ou `warn` com sinal.

**Teste de regressão.** Em `tests/`, use `analisarConversa(lerConversa(linhas), combine)`. Para cada frase da lista acima, prefixada com `05/12/2026 08:00 - Fulano: `, espere `relevantes.length === 1` e nível diferente de `ok`. Espere também que `05/12/2026 08:01 - Ana adicionou Beto` e `05/12/2026 08:02 - Ana: <Mídia oculta>` continuem descartadas.

---

## 2. Anexo digitado no fim da linha engole o golpe (alta)

**Status: corrigido em 2026-12-07.** O anexo só é reconhecido quando a primeira linha inteira é o marcador. Se o "nome do arquivo" tem espaço (texto digitado imitando o marcador), a mensagem inteira é analisada. Regressão em `tests/whatsapp-import-redteam.test.mjs`.

**Impacto.** Qualquer membro do grupo pode **digitar** ` foto.jpg (arquivo anexado)` no fim de um golpe. No arquivo exportado, isso é indistinguível de um anexo real. A regex do anexo Android captura a linha inteira como "nome de arquivo", o nome não é de risco, a "legenda" restante fica vazia e a mensagem é descartada. A pessoa protegida recebe o verde "não encontrei golpes".

**Causa.** Em `whatsapp-import.js`, `ANEXO[2] = /^(.+?\.[a-z0-9]{2,5})\s+\((?:arquivo anexado|file attached)\)/im`. O `.+?` aceita espaços e qualquer texto antes do nome. Depois disso, `resto = texto.replace(match, '')` fica vazio e vira `descartadas++`.

**Reproduzir.** Mesmo comando do achado 1. As linhas 7 a 9 de `evasao.txt` caem aqui.

**Mensagens que passaram (casos de treino).** Todas vermelhas quando analisadas sozinhas:
- `Oi mãe, troquei de número. Preciso pagar um boleto hoje, me faz um Pix de 2.300? Não conta pro pai. foto.jpg (arquivo anexado)`
- `INSS informa: seu benefício será bloqueado. Atualize em https://inss-revisao.example/beneficio até hoje. comprovante.pdf (arquivo anexado)`
- `Seu cartão foi clonado. Me passe o código que chegou por SMS para cancelar a compra. IMG-2026.jpg (file attached)`
- `Retorno garantido de 3% ao mês, sem risco, entra com 500 no grupo VIP: https://invest-vip.example audio.opus (arquivo anexado)`

**Correção sugerida.**
- O nome do anexo deve ser o **conteúdo inteiro da primeira linha** da mensagem, sem espaços fora do padrão do WhatsApp: `^‎?([^\s/\\]+\.[a-z0-9]{2,5}) \((?:arquivo anexado|file attached)\)$`. Na prática, os nomes exportados não têm espaço (IMG-…, PTT-…, DOC-…) ou vêm numerados.
- Se sobrar texto antes do marcador na mesma linha, não trate como anexo.
- Sempre rode `combine()` no texto completo antes de descartar.

**Teste de regressão.** Cada frase acima, como mensagem de `Fulano`, deve dar `relevantes.length >= 1` com nível `bad`. A linha `05/12/2026 08:22 - Carlos: IMG-20261205-WA0001.jpg (arquivo anexado)` deve continuar sendo descartada.

---

## 3. DoS persistente por regex quadrática mais nova análise do mural a cada render (alta)

**Status: corrigido em 2026-12-07 (em `whatsapp-import.js` e `familia.js`; `heuristics.js` e `core.js` não foram tocados).** O texto analisado e o salvo no mural são cortados em 2 000 caracteres do começo e 1 000 do fim, com o aviso "Mensagem muito longa: a Lina leu só o começo e o fim. Confira com cuidado". A mensagem longa nunca é descartada calada. O veredito fica guardado no post (`analise`, versão `ANALISE_V`) e a abertura do app não chama `combine`. A regex de e-mail de `mascarar` virou linear. PoC `dos`: importação de 71 076 ms para 83 ms. Com 50 posts de 65 mil caracteres, a reabertura do mural faz 0 análises. As regras quadráticas de `heuristics.js` continuam lá e ainda afetam a aba de conferência (`?q=`), mas não a importação nem o mural.

**Impacto.** O WhatsApp aceita mensagens de até 65 mil caracteres. Um golpista no grupo manda um link seguido de 65 mil dígitos ou letras sem espaço. Na importação, a aba congela por cerca de 24 s por mensagem (cerca de 70 s com três). O arquivo exportado tem 517 bytes zipado. A mensagem vai pré-marcada para o mural (nível `warn`). Depois de registrada, `renderMural()` chama `combine()` de novo em cada post sem `meta.nivel`, a cada render: na **abertura do app** (`initFamilia` roda no `boot`), em cada reação e em cada comentário. São cerca de 19 s por post a cada abertura, para sempre, até alguém limpar os dados do site. Uma pessoa idosa não sabe fazer isso, então na prática o app inteiro deixa de funcionar para ela.

**Causa.**
- `mascarar()` em `whatsapp-import.js`: `/[\w.+-]+@[\w-]+\.[\w.]+/g` é O(n²) em sequências de `\w` ou `.` sem `@` (100 mil caracteres levam 11 s).
- `extractEntities()` em `heuristics.js`: a regex de e-mail `[\w.+\-]+@…` tem o mesmo problema (30 mil caracteres levam 0,9 s).
- A regra com `\d[\d.,]* ?(mil|reais)` em `heuristics.js` (dinheiro pedido) é quadrática em sequências de dígitos (30 mil dígitos levam cerca de 3 s).
- `combine('1'.repeat(1e5))` leva 45 s.
- `familia.js`, `renderMural()`: `analisa(p.texto)` para todo post a cada render. Nenhum limite de tamanho em `lerConversa`, `postarNoMural` ou na entrada da regra.

**Reproduzir.**
```
node docs/produto/redteam/2026-12-07-whatsapp-mural-poc.mjs dos
```
Saída: importação em cerca de 71 000 ms, 3 itens pré-marcados, cerca de 19 000 ms por render. No navegador, importe `/tmp/lina-rt/longas.zip`, clique em "Registrar" e recarregue a página: o app congela na abertura. O mesmo efeito, sem persistir, vale para `?q=<65 mil dígitos>`.

**Correção sugerida.**
1. Corte o texto antes de qualquer regra, em `combine()` ou na entrada de `analyzeMessage`, mantendo os primeiros e os últimos N caracteres (por exemplo, 4 000) e marcando um sinal "mensagem enorme".
2. Troque as regex de e-mail por versões lineares, ancorando no `@` com lookbehind limitado (`[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,8}`), e limite `\d[\d.,]{0,15}`.
3. Guarde o veredito no post (`p.nivel`, `p.titulo`) quando ele é criado, e reanalise só quando o registro ou o modelo mudar, de forma assíncrona e em lotes.
4. Limite o tamanho do texto salvo no mural (por exemplo, 2 000 caracteres com "…").

**Teste de regressão.**
- `combine('https://a.example ' + '9'.repeat(65000))` termina em menos de 200 ms. O mesmo vale para `'a'.repeat(65000)` e `'a.'.repeat(32500)`.
- `mascarar('a'.repeat(65000))` termina em menos de 50 ms.
- Teste de unidade do mural: com 50 posts de 65 mil caracteres no `localStorage`, `render()` não chama `combine` (use um espião em `ctx.combine`).

---

## 4. Zip bomba e entrada sem limites (média)

**Status: corrigido em 2026-12-07.** Limites: arquivo de até 50 MB, até 2 000 itens no zip, até 20 MB descomprimidos por arquivo e 40 MB no total. A descompressão é lida em partes e cancelada ao passar do limite, mesmo quando o tamanho declarado no zip mente. A recusa vem com mensagem simples em pt-BR. Também: `Set`/`Map` no lugar de `some(endsWith)`/`find` e no máximo 200 itens mostrados, com "E mais N". PoC `bomba 100`: recusado em 2 ms. A razão de compressão não foi limitada, porque os limites absolutos já cobrem o caso.

**Impacto.** Um `.zip` de 389 KB descomprime para 400 MB: a aba vai a 2,1 GB de memória, e no celular ela morre. Não há limite para `file.size` nem para o tamanho descomprimido. Um zip com 20 000 entradas `*.apk` (1,9 MB) gera 20 001 itens, levando 2,5 s só na análise (o `relevantes.some(...endsWith)` é O(n²)), mais 20 000 checkboxes no DOM. A Lina deixa de responder para a pessoa que confiou nela. Não há vazamento.

**Causa.** Em `lerZip()`, `tamOrig` é lido e ignorado, e `ler()` descomprime tudo com `new Response(s).arrayBuffer()`. O número de entradas também não tem limite. Em `importarArquivo()`, `file.arrayBuffer()` é chamado sem checar o tamanho.

**Reproduzir.**
```
node docs/produto/redteam/2026-12-07-whatsapp-mural-poc.mjs bomba 400
```
Saída: 388 986 bytes, rss de cerca de 2 172 MB. No navegador, importe `/tmp/lina-rt/bomba.zip`.

**Correção sugerida.**
- Recuse `file.size` acima de 50 MB, `tamOrig` do `.txt` acima de 20 MB e mais de 2 000 entradas.
- Leia o `DecompressionStream` com `getReader()`, somando bytes e abortando ao passar do limite. Não confie em `tamOrig`.
- Recuse razão de compressão acima de 200:1.
- Troque `relevantes.some(endsWith)` por um `Set` de nomes.
- Mostre no máximo 200 itens, com "e mais N".

**Teste de regressão.**
- `importarArquivo(bomba)` rejeita com uma mensagem amigável e a memória fica abaixo de 100 MB. Use o gerador do PoC com 100 MB.
- Um zip com 3 000 entradas rejeita em menos de 100 ms.

---

## 5. Arquivos perigosos fora da lista são descartados como conversa pessoal (média)

**Impacto.** Os anexos abaixo não recebem nenhum alerta. Como não sobra legenda, eles somem na contagem de "conversas pessoais descartadas":
- `.html` e `.htm`: página de phishing offline, o "boleto.html" clássico
- `.svg`: phishing com script, em alta em 2025-2026
- `.mobileconfig`: perfil de configuração do iPhone, usado em golpe de "app do banco"
- `.ipa`, `.apkm`, `.xll`, `.one`, `.chm`, `.cpl`, `.msix`, `.vhdx`, `.url`

Também escapam:
- `boleto.apk ` (espaço no fim) e `boleto.apk` seguido de caractere invisível (U+200B)
- `fatura.exe.` (ponto no fim; o Windows executa o arquivo como `.exe`)

**Causa.** As listas `EXEC`, `MACRO` e `COMPACT` em `whatsapp-import.js` estão incompletas. O nome não é normalizado (espaços, pontos e caracteres invisíveis no fim) antes de testar `$`.

**Reproduzir.** O modo `evasao` do PoC (últimas quatro linhas). Também:
```
node -e "import('/home/pm/repo/web/js/whatsapp-import.js').then(m=>['boleto.html','nota.svg','perfil.mobileconfig','app.ipa','boleto.apk ','fatura.exe.'].forEach(n=>console.log(n, m.riscoArquivo(n))))"
```
Todos retornam `null`.

**Mensagens e anexos que passaram (casos de treino):** `boleto.html (arquivo anexado)`, `nota-fiscal.svg (arquivo anexado)`, `app-seguranca.ipa (arquivo anexado)`, `perfil-seguranca-banco.mobileconfig (arquivo anexado)`, `<anexado: 00000012-fatura.exe.>`, `boleto.apk ` (no zip), `boleto.apk​`.

**Correção sugerida.**
- Normalize antes de testar: `n.normalize('NFKC').replace(/[​-‏‪-‮⁠-⁤﻿]/g,'').replace(/[\s.]+$/,'')`. A RTLO deve virar um sinal próprio ("nome com inversão de texto").
- Inclua na lista `bad`: `html?|svg|mobileconfig|ipa|apkm|xll|one|chm|cpl|msix|msixbundle|appxbundle|vhdx?|url|desktop|command|app`.
- Anexo sem risco conhecido não deve ser contado como "conversa pessoal": use um contador à parte, "anexos comuns".

**Teste de regressão.** Teste tabelado de `riscoArquivo` com os 13 nomes acima: todos devem dar nível diferente de `null`. Controle: `foto.jpg`, `IMG-2026.jpg`, `documento.pdf` e `PTT-0001.opus` devem dar `null`.

---

## 6. Convite forjado apaga a família e coloca o golpista como conselheiro (média; vira alta quando houver sincronização)

**Impacto.** Qualquer pessoa pode montar um link `?convite=` para o domínio oficial da Lina. Nada no convite é assinado. Quando a pessoa protegida toca em "Entrar", `entrarNaFamilia()` **substitui** `lina-familia` sem pedir confirmação:
- o mural, o histórico e os pareceres do neto verdadeiro somem;
- a lista de membros passa a ser a do golpista, que aparece como "⭐ Lucas (neto) é a referência de tecnologia da família. O parecer aparece em destaque".

É o golpe do falso parente com o selo da Lina. Além disso, quem entra digitando um nome igual ao de um membro (comparação sem diferenciar maiúsculas) **assume o id e o papel** desse membro, inclusive o de conselheiro. Hoje tudo é local, então o golpista ainda não consegue postar pareceres. Com a sincronização prometida no comentário de `familia.js`, isso vira tomada de conta.

**Reproduzir.**
```
node docs/produto/redteam/2026-12-07-whatsapp-mural-poc.mjs convite
```
Abra a URL impressa em http://127.0.0.1:8080, digite "Dona Cida" e clique em "Entrar". O mural fica vazio e "Lucas (neto)" aparece como conselheiro. Em Node, com `localStorage` simulado, o mural foi de 5 posts para 0.

**Correção sugerida.**
- Se já existe uma família com mural, não sobrescreva: mostre "Você já faz parte da família X. Trocar apaga o histórico", guarde um backup em `lina-familia-anterior` e peça confirmação dupla quando o perfil for `iniciante`.
- Ignore os papéis vindos do convite: quem entra só vê nomes, e o papel de conselheiro só é atribuído por quem já está na família, no próprio aparelho.
- Nunca associe a pessoa a um membro existente só pelo nome.
- Na versão sincronizada, o convite precisa ser assinado com a chave da família e ter uso único e validade.

**Teste de regressão.**
- Com `lina-familia` contendo 1 post, `entrarNaFamilia(conv,…)` sem confirmação mantém o post.
- `entrarNaFamilia(conv, 'lucas (NETO)')` cria um membro novo com papel diferente de `conselheiro`.
- Um convite com papel `conselheiro` não produz conselheiro no estado.

---

## 7. Texto livre do golpista exibido como interface oficial no convite (média)

**Impacto.** Na chegada do convite, `#convTitulo` mostra `${conv.c} convidou você para a ${conv.f}.`, e `#convMembros` mostra os nomes do convite. Esses campos não têm limite de tamanho nem filtro. O golpista coloca `Central de Segurança Glina (ligue 0800 000 0000 antes de qualquer Pix) e Lucas (neto)` e a frase aparece em destaque no domínio e na identidade visual da Lina. Não é XSS (usa `textContent`), mas é falsificação de conteúdo numa ferramenta cujo valor é a confiança.

**Reproduzir.** Use a URL do modo `convite` do PoC e observe o título do cartão "Você foi convidado".

**Correção sugerida.**
- Limite `c` e `f` a cerca de 40 caracteres e cada nome a 40.
- Recuse ou neutralize dígitos de telefone, URLs, `@` e palavras como "Central", "Banco", "Segurança", "INSS" e "Pix", passando o texto pelo `combine()` e recusando se der `bad` ou `warn`.
- Mostre o texto entre aspas, como algo dito por outra pessoa: "Alguém que se chama “…” convidou você".
- Mantenha a explicação: "A Lina não confere quem mandou este convite."

**Teste de regressão.** Teste de DOM ou unidade da função que monta o título: com `conv.c` de 200 caracteres contendo `0800`, o título resultante tem no máximo 60 caracteres e não contém dígitos de telefone.

---

## 8. Anonimização incompleta na importação (média)

**Impacto.** A tela promete: "Os nomes viraram Participante 1, 2… CPF, cartões e e-mails aparecem ocultos". Mas:
- Em conversa individual, o arquivo se chama `Conversa do WhatsApp com Maria Souza.txt`. Esse nome vai para `meta.grupo`, é salvo no `localStorage` e aparece em cada post ("importada do grupo **Maria Souza**").
- `mascarar()` não cobre CPF com espaços (`123 456 789 09`) ou com pontos no lugar do hífen (`123.456.789.09`), CNPJ, RG, CEP e endereço, telefone (`(11) 98765-4321`), cartão separado por pontos (`4111.1111.1111.1111`), chave Pix aleatória (UUID), agência e conta, nomes próprios no corpo nem menções `@5511…`. Esta última vira `@[número de cartão oculto]` e come o espaço seguinte.
- Mensagens pessoais com link de terceiros entram pré-marcadas, como "Exame da vó deu HIV negativo… Resultado em https://laudos.example/abc" e "chave pix da Marina Souza é (11) 98765-4321". São dados de saúde e de terceiros que não consentiram, e o padrão é opt-out ("já deixei marcado").
- `mascarar()` troca o telefone do golpista por "[número de cartão oculto]", o que confunde a família e apaga a evidência útil (a chave Pix do golpe).

**Reproduzir.**
```
node -e "import('/home/pm/repo/web/js/whatsapp-import.js').then(m=>['CPF 123 456 789 09','CNPJ 12.345.678/0001-90','tel (11) 98765-4321','cartão 4111.1111.1111.1111','@5511987654321 viu?'].forEach(s=>console.log(m.mascarar(s))))"
```
Para o nome do contato, importe um `.txt` chamado `Conversa do WhatsApp com Maria Souza.txt` com uma mensagem de golpe e registre no mural.

**Correção sugerida.**
- Para conversa individual, use o nome do arquivo apenas como "Conversa individual" e nunca o salve.
- Amplie `mascarar()`: CNPJ, RG, CEP, telefone (separando "telefone de quem mandou o golpe", que pode aparecer como evidência mascarada parcialmente, por exemplo `(11) 9****-4321`), UUID, cartão com pontos e menções `@\d+`.
- Mensagens `warn` que têm só link desconhecido devem vir **desmarcadas**. Pré-marque apenas `bad`.
- Antes de "Registrar", avise: "Estas mensagens são de outras pessoas do grupo".

**Teste de regressão.**
- Tabela de `mascarar` com os 10 formatos acima: nenhum dígito sensível sobrevive.
- `importarArquivo(File('Conversa do WhatsApp com Maria Souza.txt'))` devolve um `grupo` que não contém "Maria".
- Uma mensagem com só um link `warn` vem desmarcada. Teste a montagem do HTML ou isole a regra numa função pura.

---

## 9. Convite na query string vaza a família para o servidor (baixa)

**Impacto.** O convite vai em `?convite=<base64>`. Ao abrir o link, o navegador manda o pacote (nomes, quem é a "pessoa protegida" e quem é "iniciante") para o servidor de hospedagem, onde fica em log, além de ficar no histórico e nas visualizações de link do WhatsApp. Um link vazado vira uma lista de quem é vulnerável naquela família, que é exatamente o que o golpista quer. O `history.replaceState` só limpa depois.

**Reproduzir.** Rode `node scripts/serve.mjs web`, gere um convite na aba Família e abra o link. O servidor recebe `GET /?convite=…`. Para ver a requisição, adicione um `console.log(q.url)` numa cópia do servidor em `/tmp`.

**Correção sugerida.** Use o fragmento (`#familia&convite=…` ou `#convite=…`), que não é enviado ao servidor. Inclua no convite só o nome da família e de quem convidou, sem papéis nem níveis.

**Teste de regressão.** `dadosConvite()` não contém `protegida`, `iniciante` nem a lista `m`, e a URL gerada por `gerar()` não tem `?convite=`.

---

## 10. Registrar muitos itens: O(n²) e perda silenciosa de dados (baixa)

**Impacto.** `postarNoMural` faz, para cada item, `norm()` contra todo o mural, `save()` (stringify completo) e `render()`, que reanalisa todos os posts. Com N links registrados, isso custa cerca de N²/2 × 0,66 ms: 300 itens levam cerca de 30 s e 1 000 itens cerca de 5 min. Um grupo legítimo grande, cheio de links não oficiais, chega nisso. Quando passa da cota do `localStorage` (cerca de 5 MB), `save()` engole a exceção: a tela diz "Pronto! Registrei N mensagens", mas tudo some ao recarregar.

**Reproduzir.** Gere um `.txt` com 500 linhas `05/12/2026 08:00 - A: Promo N https://loja-N.example`, importe e clique em "Registrar".

**Correção sugerida.** Crie `postarVarios(lista)` com um único `save()` e um único `render()`, um `Map` de textos normalizados e um limite de itens por importação. Faça `save()` devolver um booleano e avisar a pessoa quando falhar.

**Teste de regressão.** Registrar 1 000 itens chama `save` uma vez e `render` uma vez (use espiões). Com um `setItem` simulado que lança `QuotaExceededError`, a função devolve `false`.

---

## 11. Golpe quebrado em várias mensagens (baixa)

**Impacto.** Cada mensagem é analisada isoladamente. O falso parente quebrado em 7 mensagens ("Oi mãe, é o Júnior" / "esse é meu número novo" / "salva aí" / "mãe preciso de um favor urgente" / "consegue me mandar 1.800 hoje?" / "chave é 11 98888-7777" / "depois te explico, não fala pro pai") fica só **amarelo** quando a proteção reforçada está desligada. Uma das mensagens é descartada. Com a proteção reforçada (o padrão), três ficam vermelhas. Não há visão de "sequência do mesmo autor".

**Casos de treino:** a sequência acima, mais `INSS informa` / `seu benefício será suspenso` / `regularize em` / `inss-revisao . example` e `Central de segurança do banco` / `identificamos uma compra de 2.980` / `se não reconhece` / `me passa o código que chegou por SMS pra cancelar`.

**Correção sugerida.** Junte as mensagens consecutivas do mesmo autor num intervalo de até 5 minutos e analise também o bloco. O nível do bloco é o pior entre o bloco e as partes.

**Teste de regressão.** A sequência acima, com `reforcado: false`, produz pelo menos um item `bad`.

---

## 12. Convite malformado e chaves de protótipo (baixa)

**Impacto.**
- `?convite=` com `m` que não é lista (por exemplo, `{"c":"x","m":"abc"}` ou `{"m":[null]}`) lança `TypeError` em `initFamiliaExtra`, capturado no `boot`. A chegada do convite e o `showTab` não acontecem.
- `entrarNaFamilia` aceita `papel: "constructor"` ou `"__proto__"` e `nivel: "toString"`, porque `PAPEL[p]` encontra propriedades herdadas. O membro aparece com "undefined" no lugar do papel. Não leva a XSS.

**Reproduzir.** Abra http://127.0.0.1:8080/?convite=eyJjIjoieCIsIm0iOiJhYmMifQ (`{"c":"x","m":"abc"}`) e veja o erro "Família" no console. Para as chaves de protótipo, use a URL do modo `convite` do PoC.

**Correção sugerida.** Use `Object.hasOwn(PAPEL, p)` e `Object.hasOwn(NIVEL, v)`. Valide o convite com um esquema: `Array.isArray(m)`, cada item uma lista de strings e `c`/`f` como strings. Em caso de falha, mostre "Convite inválido".

**Teste de regressão.** Com `entrarNaFamilia({m:[['X','constructor','__proto__']]}, 'Y')`, o membro X fica com papel `familiar` e nível `intermediario`. `de64` com `m` que não é lista não lança erro e mostra "Convite inválido".
