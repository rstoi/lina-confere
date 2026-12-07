#!/usr/bin/env bash
# Cria ou atualiza o job do gerente de produto no Cloud Run e o agendamento.
# Rodar com uma conta que tenha permissão de admin no projeto (ver cloud/README.md).
set -euo pipefail
PROJECT="${PROJECT:-baitaos}"; REGION="${REGION:-us-central1}"; JOB=gerente-produto
SECRET_ANTHROPIC="${SECRET_ANTHROPIC:?nome do segredo com a chave da Anthropic}"; SECRET_GITHUB="${SECRET_GITHUB:-lina-github-deploy-key}"
SA="$JOB@$PROJECT.iam.gserviceaccount.com"; IMG="$REGION-docker.pkg.dev/$PROJECT/lina/$JOB:latest"
cd "$(dirname "$0")"

gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com cloudscheduler.googleapis.com secretmanager.googleapis.com --project "$PROJECT"
gcloud artifacts repositories describe lina --location "$REGION" --project "$PROJECT" >/dev/null 2>&1 \
  || gcloud artifacts repositories create lina --repository-format docker --location "$REGION" --project "$PROJECT"
gcloud iam service-accounts describe "$SA" --project "$PROJECT" >/dev/null 2>&1 \
  || gcloud iam service-accounts create "$JOB" --display-name "Gerente de produto Lina" --project "$PROJECT"
# Chave de deploy do GitHub: o segredo é criado direto do arquivo (o valor não passa por terminal nem conversa).
DEPLOY_KEY_FILE="${DEPLOY_KEY_FILE:-$HOME/.lina-baita/lina-deploy-key}"
gcloud secrets describe "$SECRET_GITHUB" --project "$PROJECT" >/dev/null 2>&1 \
  || gcloud secrets create "$SECRET_GITHUB" --data-file "$DEPLOY_KEY_FILE" --replication-policy automatic --project "$PROJECT"
for S in "$SECRET_ANTHROPIC" "$SECRET_GITHUB"; do
  gcloud secrets add-iam-policy-binding "$S" --member "serviceAccount:$SA" --role roles/secretmanager.secretAccessor --project "$PROJECT" >/dev/null
done

gcloud builds submit --tag "$IMG" --project "$PROJECT" .
gcloud run jobs deploy "$JOB" --image "$IMG" --region "$REGION" --project "$PROJECT" --service-account "$SA" \
  --cpu 2 --memory 4Gi --task-timeout 2h --max-retries 0 \
  --set-env-vars "REPO=rstoi/lina-confere,BRANCH=gerente-produto" \
  --set-secrets "ANTHROPIC_API_KEY=$SECRET_ANTHROPIC:latest,GITHUB_DEPLOY_KEY=$SECRET_GITHUB:latest"

# Agendamento: um ciclo por dia, 06:00 de Brasília.
INVOKER="$JOB-scheduler@$PROJECT.iam.gserviceaccount.com"
gcloud iam service-accounts describe "$INVOKER" --project "$PROJECT" >/dev/null 2>&1 \
  || gcloud iam service-accounts create "$JOB-scheduler" --display-name "Dispara o gerente de produto" --project "$PROJECT"
gcloud run jobs add-iam-policy-binding "$JOB" --region "$REGION" --project "$PROJECT" --member "serviceAccount:$INVOKER" --role roles/run.invoker >/dev/null
URI="https://run.googleapis.com/v2/projects/$PROJECT/locations/$REGION/jobs/$JOB:run"
if gcloud scheduler jobs describe "$JOB-diario" --location "$REGION" --project "$PROJECT" >/dev/null 2>&1; then
  gcloud scheduler jobs update http "$JOB-diario" --location "$REGION" --project "$PROJECT" --schedule "0 6 * * *" --time-zone "America/Sao_Paulo"
else
  gcloud scheduler jobs create http "$JOB-diario" --location "$REGION" --project "$PROJECT" --schedule "0 6 * * *" --time-zone "America/Sao_Paulo" \
    --http-method POST --uri "$URI" --oauth-service-account-email "$INVOKER"
fi
echo "pronto: gcloud run jobs execute $JOB --region $REGION --project $PROJECT   (rodar um ciclo agora)"
