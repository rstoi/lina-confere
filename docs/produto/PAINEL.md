# Painel de produto (gerado)

Gerado por `node scripts/produto/painel.mjs` em 2026-12-07T06:38:26.799Z. Não edite à mão.

## Valor entregue (só conjuntos lacrados de outros autores)

| Métrica | Valor | IC 95% |
|---|---|---|
| Golpes pegos | 1060 de 1089 = 97,3% | 96,2% a 98,1% |
| Alarme falso | 29 de 700 = 4,1% | 2,9% a 5,9% |
| Alertas vermelhos que são golpe, se 1% das mensagens for golpe | 19,2% | |

## Onde a Lina erra nos lacrados

| Erro : tipo | Quantos |
|---|---|
| golpe_passou:falsa_vaquinha | 7 |
| alarme_falso:familia_contexto | 4 |
| golpe_passou:falso_parente_troca_numero | 4 |
| alarme_falso:emprestimo_familia | 4 |
| alarme_falso:familia | 3 |
| alarme_falso:ajuda_boleto | 3 |
| alarme_falso:familia_dinheiro | 2 |
| alarme_falso:vaquinha | 2 |
| golpe_passou:falso_filho_urgente | 2 |
| golpe_passou:falso_conhecido_igreja_vizinho | 2 |
| golpe_passou:pedido_codigo_whatsapp | 2 |
| golpe_passou:boleto_parente | 2 |
| alarme_falso:codigo_proprio | 2 |
| alarme_falso:familia_dinheiro_contexto | 1 |
| alarme_falso:decimo_terceiro | 1 |
| alarme_falso:alerta_golpe | 1 |
| alarme_falso:alerta_educativo | 1 |
| golpe_passou:falsa_central | 1 |
| golpe_passou:boleto_qr | 1 |
| golpe_passou:emprestimo_taxa | 1 |
| alarme_falso:meu_inss_bc | 1 |
| golpe_passou:vaga_tarefa | 1 |
| golpe_passou:pix_errado | 1 |
| golpe_passou:falso_chefe | 1 |
| alarme_falso:valores_bc | 1 |
| golpe_passou:inss | 1 |
| golpe_passou:celular_de_amigo | 1 |
| golpe_passou:sequestro_falso | 1 |
| golpe_passou:falso_parente_intermediacao | 1 |
| alarme_falso:vaquinha_familia | 1 |
| alarme_falso:mesada | 1 |
| alarme_falso:conversa_financas_familia | 1 |

## Conjuntos

| Arquivo | Situação | Golpes pegos | Alarmes falsos |
|---|---|---|---|
| independente-C.json | treino | 150/150 | 2/150 |
| independente-D.json | treino | 150/150 | 2/150 |
| independente-E.json | treino | 150/150 | 2/150 |
| independente-F.json | treino | 150/150 | 0/150 |
| independente-G.json | treino | 150/150 | 0/150 |
| independente-H.json | treino | 150/150 | 2/150 |
| independente-I.json | desenvolvimento | 150/150 | 1/150 |
| independente-J.json | desenvolvimento | 150/150 | 4/150 |
| independente-K.json | validacao | 150/150 | 5/150 |
| independente-L.json | treino | 150/150 | 9/150 |
| independente-M.json | treino | 150/150 | 7/150 |
| independente-N.json | treino | 150/150 | 8/150 |
| independente-P.json | lacrado | 100/100 | 1/100 |
| independente-Q.json | lacrado | 100/100 | 3/100 |
| independente-R.json | lacrado | 100/100 | 3/100 |
| independente-S.json | lacrado | 99/100 | 3/100 |
| independente-T.json | lacrado | 148/150 | 1/50 |
| independente-U.json | lacrado | 150/150 | 2/50 |
| independente-V.json | lacrado | 147/150 | 4/50 |
| independente-W.json | lacrado | 149/150 | 0/50 |
| independente-X.json | lacrado | 67/89 | 12/100 |
| independente.json | treino | 149/150 | 2/150 |

> Treino, desenvolvimento e validação aparecem só para referência: não entram no agregado.
