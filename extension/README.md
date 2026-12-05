# Lina Sempre Ativa: protótipo de agente no computador

Extensão de navegador (Chrome/Edge, Manifest V3) que leva a Lina para PCs, notebooks e tablets com Chrome.
Ela é **opcional**: a demo principal roda no site, sem instalar nada (edital, item 9.2-A).

- **Consentimento primeiro:** nada funciona antes da tela de ativação (`onboarding.html`).
- **Discreta, nunca oculta:** o ícone fica sempre visível. O popup mostra o estado, o botão **Pausar**, o botão **Desligar e apagar** e o log "o que a Lina fez".
- **Mínimo de dados:** só olha o endereço da página e dos links clicados. Não lê conversas, senhas nem o conteúdo das páginas. Nada sai do computador.
- **Mesma régua do site:** usa o mesmo `verifier.js` e o mesmo registro assinado (Ed25519). Se a lista vencer ou a assinatura falhar, não dá selo.

## Instalar para testar (modo desenvolvedor)
1. `node scripts/build-extension.mjs` (copia o verificador e o registro para cá)
2. Abra `chrome://extensions`, ligue **Modo do desenvolvedor**, clique em **Carregar sem compactação** e escolha esta pasta.
3. Ative na tela de consentimento e abra um endereço que imite o oficial (os domínios `.example` não resolvem; para testar, use um servidor local com o host no arquivo hosts).

Em produção, a mesma lógica iria para um app móvel com permissões explícitas do sistema (notificações, acessibilidade), sempre com indicador visível e pausa a um toque.
