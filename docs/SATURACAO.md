# Protocolo de aprimoramento até a saturação

Cada frente melhora uma parte da Lina em **rodadas**, usando **usuários sintéticos** (pessoas legítimas com comportamentos variados) e **atacantes sintéticos** (perfis de golpista ou invasor com técnicas diferentes) como referência.

## Regras de cada rodada
1. **Gerar:** um gerador determinístico, com semente nova a cada rodada, cria um lote de casos. São N atacantes, de vários perfis e técnicas de evasão, e N usuários legítimos, de vários perfis e comportamentos. Os casos são rotulados pelo próprio gerador.
2. **Medir antes:** roda o módulo atual no lote reservado (*held-out*), que nunca foi usado para ajustar regras, e registra: detecção, alarme falso (FP) e erros por perfil.
3. **Corrigir:** analisa os erros de um lote de **treino**, separado do reservado, e melhora regras e normalização. Correções devem ser gerais (uma técnica, não uma frase).
4. **Medir depois:** um novo lote reservado com semente inédita, para não decorar.
5. **Registrar:** `web/data/saturacao/<frente>.json`.

## Critério de saturação
Parar quando **duas rodadas seguidas** melhorarem menos de **1 ponto percentual** na detecção do lote reservado **sem** aumentar o alarme falso, ou quando os erros restantes exigirem informação que o texto não tem (ex.: um golpe sem nenhum sinal). Esses limites ficam documentados com exemplos.

## Formato de `web/data/saturacao/<frente>.json`
```json
{
  "frente": "mensagens",
  "estrategia": "texto curto em pt-BR",
  "perfisAtacante": [{"id":"", "descricao":""}],
  "perfisUsuario": [{"id":"", "descricao":""}],
  "rodadas": [
    {"rodada": 1, "semente": 101, "n": 400,
     "antes":  {"deteccao": 0.0, "alarmeFalso": 0.0},
     "depois": {"deteccao": 0.0, "alarmeFalso": 0.0},
     "porPerfil": {"perfil": {"n": 0, "acertos": 0}},
     "mudancas": ["o que foi alterado e por quê"]}
  ],
  "saturouNaRodada": 0,
  "limitesConhecidos": ["casos que a Lina não consegue pegar e por quê"]
}
```

## Regras gerais
- Não quebrar as APIs já usadas pela interface (`CONTRACT.md`). `node --test "tests/*.test.mjs" "lab/test/*.test.mjs"` precisa continuar 100% verde.
- Dados 100% fictícios, domínios `.example`, pt-BR, sem palavrões.
- Cada frente mexe **só** nos seus arquivos.

## Rodadas extras com golpes inéditos (05/12, mensagens)
Depois de a frente de mensagens saturar na rodada 7, testamos se as regras generalizavam para golpes que o time ainda não tinha escrito. Para isso entraram dois pacotes novos de atacantes e de avisos legítimos sobre os mesmos temas (`scripts/synth/msg-packs.mjs`, pacotes 8 e 9).

| Rodada | O que entrou | Lote reservado antes → depois | Alarme falso |
|---|---|---|---|
| 8 | Desconto indevido do INSS, valores a receber, mão fantasma com tela compartilhada, QR Code de boleto "reemitido", tarefas pagas, plataforma de dólar | 89,5% → 90,7% | 0% |
| 9 | Permissão de acessibilidade, "conta de estorno", leilão do Detran, revogar token, adiantamento ao advogado, cooperativa | 90,0% → 90,5% | 0% |
| 10 | Confirmação com sementes novas | 90,5% → 90,7% | 0% |

- Cada medida usou 6.000 mensagens.
- Os ganhos das rodadas 9 e 10 ficaram abaixo de 1 ponto, sem alarme falso, e a frente saturou de novo na rodada 10.
- Duas correções reduziram alarme falso escondido: justificativas do golpista como "isso evita fraude" não tornam mais a frase educativa, e uma quebra de linha depois de vírgula ou dois-pontos não separa mais a frase, o que mantém a negação de "o banco nunca liga pedindo…".
- O erro que resta é estrutural: o primeiro contato de romance e de pig butchering não traz pedido nenhum.
