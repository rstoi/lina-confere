#!/usr/bin/env bash
# Um ciclo do gerente de produto, sem ninguém olhando.
# Segredos (injetados pelo Cloud Run a partir do Secret Manager):
#   ANTHROPIC_API_KEY  chave da API da Anthropic (só o Claude a vê)
#   GITHUB_DEPLOY_KEY  chave SSH privada de deploy com escrita só neste repositório (só este script a usa, no push)
# Variáveis: REPO (owner/nome), BRANCH (padrão gerente-produto), OBJETIVO (opcional), MAX_TURNS (padrão 200)
# CONTINUO=1: ao terminar com mudanças enviadas, dispara a próxima execução do job (PROJECT, REGION, JOB).
# A cadeia para se os testes falharem, se o ciclo não mudar nada, se o push falhar ou se existir docs/produto/PARAR.
set -euo pipefail
REPO="${REPO:?defina REPO}"; BRANCH="${BRANCH:-gerente-produto}"; MAX_TURNS="${MAX_TURNS:-200}"
[ "$BRANCH" = "main" ] && { echo "recusado: o gerente nunca escreve no main"; exit 2; }

git clone --quiet --branch "$BRANCH" "https://github.com/$REPO.git" repo
cd repo
git config user.name "gerente-produto (Cloud Run)"; git config user.email "gerente-produto@users.noreply.github.com"
INICIO=$(git rev-parse HEAD); DATA=$(date -u +%Y-%m-%dT%H:%MZ)
[ -f docs/produto/PARAR ] && { echo "docs/produto/PARAR existe: ciclo não executado e cadeia parada"; exit 0; }

PROMPT="/gerente-produto ${OBJETIVO:-escolha o item mais valioso do backlog}

MODO NUVEM, SEM HUMANO PRESENTE ($DATA):
- Ninguém vai responder perguntas. Onde a skill manda perguntar ao humano, registre a recomendação em docs/produto/DECISOES.md (seção 'Esperando o humano') e siga com o que não depende dela.
- Não faça commit, push, merge nem publicação: este script commita e faz push na branch $BRANCH no final.
- Não mude o padrão publicado (limiar, modelo) nem docs/produto/conjuntos.json para tirar conjuntos dos lacrados sem registrar o motivo em DECISOES.md.
- Os ciclos são contínuos: o próximo começa assim que este terminar. Escolha itens que não dependam de decisões pendentes e não repita trabalho de ciclos anteriores (leia CICLOS.md e DECISOES.md).
- Termine com a entrada do ciclo em docs/produto/CICLOS.md."

# A chave de deploy do GitHub não entra no ambiente do Claude.
env -u GITHUB_DEPLOY_KEY claude -p "$PROMPT" --max-turns "$MAX_TURNS" --permission-mode bypassPermissions --output-format text | tee "/tmp/ciclo-$DATA.log"

# Rede de segurança: testes verdes ou nada sobe.
if ! node --test "tests/*.test.mjs" "lab/test/*.test.mjs" > /tmp/testes.log 2>&1; then
  tail -40 /tmp/testes.log; echo "testes falharam: nada foi enviado"; exit 1
fi
git add -A
if git diff --cached --quiet; then echo "ciclo sem mudanças"; exit 0; fi
git commit --quiet -m "Ciclo do gerente de produto em $DATA (Cloud Run)" -m "${OBJETIVO:-item mais valioso do backlog}"
K=$(mktemp); printf '%s\n' "$GITHUB_DEPLOY_KEY" > "$K"; chmod 600 "$K"
export GIT_SSH_COMMAND="ssh -i $K -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
git pull --quiet --rebase "git@github.com:$REPO.git" "$BRANCH"
git push --quiet "git@github.com:$REPO.git" "HEAD:refs/heads/$BRANCH"
rm -f "$K"; unset GIT_SSH_COMMAND
echo "enviado: $(git log --oneline "$INICIO"..HEAD | head -5)"

# Ciclos contínuos: dispara a próxima execução, sem agenda nem intervalo.
if [ "${CONTINUO:-0}" = "1" ] && [ ! -f docs/produto/PARAR ]; then
  node /usr/local/bin/proximo.mjs
fi
