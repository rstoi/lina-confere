# Gestão de produto da Lina Confere

A Lina é evoluída por um **gerente de produto** (a sessão principal do Claude Code, com a skill `/gerente-produto`) que coordena um squad de agentes definidos em `.claude/agents/`:

| Agente | Papel | Pode ver o código? |
|---|---|---|
| `dev-produto` | Implementa itens do backlog com testes | Sim, menos os conjuntos lacrados |
| `autor-conjunto-cego` | Atacante sintético: escreve conjuntos de teste lacrados | **Não**: só escreve o próprio arquivo |
| `atacante-red-team` | Atacante sintético: tenta quebrar a Lina localmente | Sim, só em 127.0.0.1 |
| `usuario-sintetico` | Personas que avaliam compreensão, confiança e ação certa | Sim, só leitura |
| `comunicacao` | Interface, pitch, vídeo, materiais | Sim |
| `pesquisa-valor` | Quem paga, quanto e por quê | Sim, só leitura, mais a web |

## Como usar
```
/gerente-produto reduzir o alarme falso percebido pelos idosos
node scripts/produto/painel.mjs              # números oficiais de proteção (1 a 2 min)
node scripts/produto/veredito.mjs "texto"    # o que a pessoa vê ao colar a mensagem
```

## Arquivos
`PAINEL.md` (gerado) · `conjuntos.json` (situação dos conjuntos de teste) · `BACKLOG.md` · `DECISOES.md` · `CAPTURA.md` · `CICLOS.md` · `usuarios/` · `redteam/` · `comunicacao/`
