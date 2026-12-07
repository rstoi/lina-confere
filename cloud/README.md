# Gerente de produto no Google Cloud

O gerente de produto (`/gerente-produto`) roda como **Cloud Run Job** no projeto `baitaos` (us-central1) em **ciclos contínuos**: cada execução, ao terminar com mudanças enviadas, dispara a próxima, sem agenda nem intervalo.

## O que cada execução faz
1. Clona a branch `gerente-produto` (nunca o `main`).
2. Roda o Claude Code sem interface com a skill `/gerente-produto` em **modo nuvem**: sem perguntas; o que precisa de você vai para `docs/produto/DECISOES.md`.
3. Roda os testes. Se falharem, nada é enviado.
4. Faz commit e push **só** na branch `gerente-produto`. Merge no `main` continua sendo decisão sua, no PR.
5. Dispara a próxima execução (`proximo.mjs`).

## Como parar
A cadeia para sozinha se os testes falharem, se um ciclo não mudar nada ou se o push falhar. Para parar de propósito, crie `docs/produto/PARAR` na branch `gerente-produto`: o ciclo em curso termina e não dispara o próximo. Para parar na hora: `gcloud run jobs executions cancel <execução> --region us-central1`.


## Segurança
- A chave de deploy do GitHub não entra no ambiente do Claude: só o script `ciclo.sh` a usa, no push final, e o script recusa `BRANCH=main`.
- A chave da Anthropic fica no Secret Manager. Recomenda-se teto de gasto mensal na chave.
- O job usa uma conta de serviço própria (`gerente-produto@`), com acesso só aos dois segredos.
- `--max-turns` e `--task-timeout 4h` limitam cada ciclo. `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0` faz o Claude esperar os agentes em paralelo até o fim (sem isso, ele os interrompe 10 min depois do último turno).

## Pré-requisitos (feitos por quem tem admin no projeto)
- Segredo com a chave da Anthropic (já existe; passe o nome em `SECRET_ANTHROPIC`).
- Segredo `lina-github-deploy-key`: chave SSH privada cuja parte pública está em *Settings → Deploy keys* de `rstoi/lina-confere`, com *Allow write access*. Recomenda-se proteger o `main` no GitHub (*branch protection*).

## Comandos
```
SECRET_ANTHROPIC=<nome-do-segredo> bash cloud/deploy.sh          # cria/atualiza tudo
gcloud run jobs execute gerente-produto --region us-central1 --project baitaos \
  --update-env-vars OBJETIVO="reduzir o alarme falso em conversas de família"   # um ciclo agora
gcloud run jobs executions list --job gerente-produto --region us-central1     # histórico
```
