# Imagem do gerente de produto da Lina Confere para Cloud Run Jobs.
# Não contém código do produto nem segredos: o repositório é clonado a cada execução.
FROM node:24-slim
RUN apt-get update && apt-get install -y --no-install-recommends git openssh-client ca-certificates && rm -rf /var/lib/apt/lists/* \
 && npm install -g @anthropic-ai/claude-code \
 && useradd -m pm
COPY ciclo.sh proximo.mjs /usr/local/bin/
RUN chmod +x /usr/local/bin/ciclo.sh
USER pm
WORKDIR /home/pm
ENTRYPOINT ["/usr/local/bin/ciclo.sh"]
