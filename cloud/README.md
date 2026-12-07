# Gerente de produto no Google Cloud

O gerente de produto (`/gerente-produto`) roda como **Cloud Run Job** no projeto `baitaos` (us-central1), disparado pelo **Cloud Scheduler** uma vez por dia, às 06:00 de Brasília.

## O que cada execução faz
1. Clona a branch `gerente-produto` (nunca o `main`).
2. Roda o Claude Code sem interface com a skill `/gerente-produto` em **modo nuvem**: sem perguntas; o que precisa de você vai para `docs/produto/DECISOES.md`.
3. Roda os testes. Se falharem, nada é enviado.
4. Faz commit e push **só** na branch `gerente-produto`. Merge no `main` continua sendo decisão sua, no PR.

## Segurança
- A chave de deploy do GitHub não entra no ambiente do Claude: só o script `ciclo.sh` a usa, no push final, e o script recusa `BRANCH=main`.
- A chave da Anthropic fica no Secret Manager. Recomenda-se teto de gasto mensal na chave.
- O job usa uma conta de serviço própria (`gerente-produto@`), com acesso só aos dois segredos.
- `--max-turns` e `--task-timeout 2h` limitam cada ciclo.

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
