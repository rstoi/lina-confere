# Painel de produto (gerado)

Gerado por `node scripts/produto/painel.mjs` em 2026-12-06T21:32:48.889Z. Não edite à mão.

## Valor entregue (só conjuntos lacrados de outros autores)

| Métrica | Valor | IC 95% |
|---|---|---|
| Golpes pegos | 993 de 1000 = 99,3% | 98,6% a 99,7% |
| Alarme falso | 17 de 600 = 2,8% | 1,8% a 4,5% |
| Alertas vermelhos que são golpe, se 1% das mensagens for golpe | 26,2% | |

## Onde a Lina erra nos lacrados

| Erro : tipo | Quantos |
|---|---|
| alarme_falso:familia_contexto | 4 |
| alarme_falso:familia | 3 |
| alarme_falso:familia_dinheiro | 2 |
| alarme_falso:vaquinha | 2 |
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
| independente.json | treino | 149/150 | 2/150 |

> Treino, desenvolvimento e validação aparecem só para referência: não entram no agregado.
