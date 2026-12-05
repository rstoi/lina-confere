# Laboratório — Registro Glina Fake

Sistema **fictício** criado pelo time para o Desafio 10 (edital, item 4.5): login, painel administrativo, envio de documentos, banco SQLite (`node:sqlite`) e a rotina que grava cotas num registro encadeado por hashes (simulação local de rede de teste).

- Roda **somente em 127.0.0.1**. Não aponte nada daqui para outro endereço.
- Usuários, senhas, CPFs e documentos são inventados e só existem nesta cópia.
- Sem dependências: só Node.js 22+ (testado no Node 26).

## Modos
| Modo | Para quê |
|---|---|
| `LAB_MODE=vulneravel` | Falhas V01–V08 **plantadas de propósito** para a demonstração |
| `LAB_MODE=corrigido` (padrão) | Mesmo código com as correções e as defesas de base |

```
LAB_MODE=vulneravel node lab/app.mjs     # http://127.0.0.1:3333
node --test lab/test/                    # 23 testes: aberta no vulnerável, fechada no corrigido
node lab/loadtest.mjs                    # sobrecarga controlada nos dois modos
node scripts/lab-report.mjs              # gera docs/RELATORIO_LAB.md e web/data/lab-results.json
```

## Arquivos
- `app.mjs` — servidor (as linhas marcadas `V0x` mostram onde cada falha foi plantada e corrigida)
- `checks.mjs` — uma verificação por falha (usada pelos testes e pelo relatório)
- `test/lab.test.mjs` — testes de regressão e das defesas de base
- `loadtest.mjs` — teste de sobrecarga local
- `.env.example` — onde o segredo de sessão deve ficar (fora do código)

Relatório completo: [`docs/RELATORIO_LAB.md`](../docs/RELATORIO_LAB.md).
