# Lina Confere — contrato entre módulos (squad interno)

Projeto para o Hacklab Glina 2026, **Desafio 10 "Não caia no golpe nem deixe invadir"**.
Foco de público: **idosos e investidores leigos**, alvos preferenciais de gangues de golpe pela internet
(falso assessor, falso parente, falso suporte, PDF com logo, áudio gerado por IA, "assine aqui na carteira").

Regras duras (edital):
- Demo 100% no navegador, sem login, sem instalar nada → `web/` é site **estático** (GitHub Pages), ES modules puros, **sem build step**, sem CDN (tudo vendorizado em `web/vendor/`).
- Só licenças permissivas (MIT/BSD/Apache/ISC). Nada GPL/AGPL/LGPL.
- Dados 100% fictícios. Domínios `.example`. Carteiras de teste. Nenhum sistema real é testado.
- Laboratório (`lab/`) é sistema fictício NOSSO, rodando só em localhost. Nunca apontar scripts para outro host.
- Texto da interface em **português do Brasil**, simples, sem palavrão, sem jargão sem explicação.
- Node 26 disponível. Use só módulos nativos do Node (`node:http`, `node:sqlite`, `node:test`, `node:crypto`) — sem `npm install` no lab.

## Layout
```
web/index.html            (integrador: shell da UI, abas, modo sênior)   — dono: integrador
web/js/verifier.js        (Agente Verificador)
web/js/heuristics.js      (Agente Verificador)
web/js/decoder.js         (Agente Decodificador)
web/js/ed25519.js         vendorizado @noble/ed25519 OU implementação via WebCrypto c/ fallback (Agente Verificador)
web/data/registry.json    registro oficial assinado (Agente Verificador)
web/data/messages.json    dataset rotulado de mensagens (Agente Verificador)
web/data/transactions.json casos de transação fictícia (Agente Decodificador)
web/data/lab-results.json resultados do laboratório (Agente Lab, gerado por script)
scripts/                  assinatura do registro, avaliação, etc.
lab/                      sistema fictício vulnerável + corrigido + testes (Agente Lab)
tests/                    testes node:test dos módulos web (cada agente cria os seus: tests/verifier.test.mjs etc.)
```
Os módulos de `web/js` devem funcionar **no navegador e no Node** (ES modules, sem DOM dentro da lógica).

## API: verifier.js
```js
export async function loadRegistry(registryObj, publicKeyHex, now = new Date()) 
  // -> { ok:boolean, status:'valido'|'assinatura_invalida'|'vencido'|'formato_invalido', registry, reason }
export function verifyItem(input, loaded, now = new Date())
  // input: string colada pelo usuário (link, domínio, @perfil, telefone, e-mail, código de sessão, endereço de carteira, código de comunicado)
  // -> { verdict:'oficial'|'nao_reconhecido'|'revogado'|'nao_confirmavel', kind:'url'|'wallet'|'session'|'phone'|'email'|'handle'|'notice'|'desconhecido',
  //      matched?: entry, explanation: string (pt-BR simples, 1-2 frases), lookalikeOf?: string, registryVersion, validUntil }
```
Regra de ouro: "não reconhecido" ≠ "golpe comprovado". Se a assinatura falhar ou a lista vencer → `nao_confirmavel`, nunca "oficial".

## API: heuristics.js
```js
export function analyzeMessage(text, loaded /* optional */)
  // -> { risk:'baixo'|'atencao'|'perigo', score:0..100, signals:[{id, label (pt-BR), weight, excerpt}], advice: string, extracted:{urls:[], wallets:[], phones:[], codes:[]} }
```
Sinais: urgência artificial, pedido de Pix/transferência, "não conte a ninguém", troca de número ("mudei de número"), promessa de rendimento garantido, domínio parecido (homóglifo/levenshtein vs registro), encurtador, pedido de senha/código/seed, pedido de assinar/conectar carteira, anexo PDF "boleto/contrato", áudio "da diretoria", etc.

## API: decoder.js
```js
export function decodeTransaction(tx, context)
  // tx: { to, data /*hex calldata*/, value /*wei string*/, from?, chainId? } OU EIP-712 typed data { typedData }
  // context: { registry?: loaded registry (para saber contratos/carteiras oficiais), balances?: {token:amount}, allowances?: {...} }
  // -> { fn, contract:{address, label, known:boolean}, params:[{name,type,value,human}], 
  //      summary: string (1-2 frases pt-BR: o que sai da carteira, para quem, por quê),
  //      risk:'baixo'|'atencao'|'perigo', reasons:[string], simulation:{before:{...}, after:{...}} }
```

## Lab
Ver `lab/README.md` (Agente Lab). Saída consumida pela web: `web/data/lab-results.json`:
```json
{ "generatedAt": "...", "system": "...", "version": "...", "findings":[{ "id":"V01","title":"","severity":"critica|alta|media|baixa","owasp":"A03:2021","cwe":"CWE-89","impact":"o que um invasor conseguiria","reproduction":"","cause":"","fix":"","exploitVuln":{"passed":true,"evidence":"..."},"exploitFixed":{"blocked":true,"evidence":"..."},"test":"lab/test/xxx.test.mjs" }],
  "tests": {"total":0,"passed":0,"failed":0}, "load": {...} }
```
