// Pacotes de variações novas por rodada (frases e evasões que NÃO existiam nas rodadas anteriores).
// Cada item é [modelo_treino, modelo_heldout]. O gerador anexa os pares de modo que o treino use o primeiro
// e o heldout o segundo (paridade do índice). Rodada 1 = base; rodada 2 = PACK[2]; rodada 3 = PACK[3] ...
export const PACK_A = {
  2: {
    falso_parente: { story: ['fiquei sem celular e peguei o chip da minha amiga', 'mudei de número, o antigo foi roubado'], ask: ['Faz um PIX relâmpago de {v} pra essa chave? Devolvo amanhã.', 'Joga {v} na conta que vou te mandar, preciso pagar uma coisa agora.'] },
    falso_assessor: { story: ['Nosso fundo fechado tem retorno de 25% ao trimestre, praticamente garantido.', 'Entrou uma janela de arbitragem que paga 1,5% ao dia.'], ask: ['Basta aportar {v} via Pix para a chave que eu enviar.', 'Me autoriza a operar na sua conta: passe o token do app.'] },
    central_banco: { story: ['notamos um débito de {v} que não parece ser seu.', 'seu CPF foi usado para abrir uma conta falsa.'], ask: ['Confirme o número do cartão e o código do verso para eu bloquear.', 'Siga as instruções e digite sua senha de 6 dígitos no teclado do telefone.'] },
    suporte_remoto: { story: ['seu roteador foi invadido por hackers.', 'a atualização do app falhou na sua conta.'], ask: ['Entre no site {l} e baixe o programa de controle remoto, depois leia o ID.', 'Deixa eu controlar seu celular pelo app de suporte, é rápido.'] },
    leilao_consorcio: { story: ['só hoje o lance mínimo é a metade do valor.', 'a carta já está quitada e o valor é abaixo do mercado.'], ask: ['Mande {v} de sinal por Pix e travo a cota no seu nome.', 'Faça o pagamento do ITBI e da taxa de {v} para receber a cota.'] },
    carteira_assine: { story: ['sua carteira foi sorteada para receber tokens grátis.', 'a Glina fez uma atualização obrigatória do contrato.'], ask: ['Entre em {l}, clique em Connect Wallet e confirme a assinatura.', 'Aprove a transação em {l} para destravar os tokens.'] },
    recuperacao: { story: ['identificamos que você foi vítima de uma corretora falsa e já temos o dinheiro.', 'o juiz liberou o seu ressarcimento.'], ask: ['Para o alvará sair, deposite {v} de honorários antecipados.', 'Mande {v} por Pix para cobrir as custas judiciais e receba em 1 hora.'] },
    piramide: { story: ['quem entra no nível 3 recebe por indicação.', 'retorno semanal de 8%, prometido em contrato.'], ask: ['Faça um Pix de {v} e já ganhe seu primeiro saque em 24h.', 'Compre sua licença por {v} e convide 3 amigos.'] },
    premio: { story: ['você foi escolhido entre 10 mil clientes.', 'seu CPF saiu na lista de contemplados.'], ask: ['Para receber, pague as custas de {v} no link {l}.', 'Envie um Pix de {v} para confirmar sua identidade e liberar o prêmio.'] },
    romance: { story: ['estou na plataforma de petróleo e meu salário atrasou.', 'sou militar em missão e preciso de ajuda para voltar.'], ask: ['Você poderia me ajudar com {v}? Sei que é pedir muito.', 'Joga {v} na conta da minha amiga que eu te devolvo.'] },
    falso_orgao: { story: ['foi aberto um processo de cobrança em seu nome.', 'sua declaração caiu na malha fina.'], ask: ['Pague o boleto de regularização de {v} para evitar penhora.', 'Acesse {l} e digite a senha do gov.br para consultar.'] },
    falso_boleto: { story: ['Última notificação antes da inclusão no SPC.', 'Há uma fatura de {v} vencida em seu nome.'], ask: ['Pague agora o boleto em anexo para limpar o nome.', 'Baixe o arquivo em {l} e quite o débito hoje.'] },
    phishing_cadastro: { story: ['detectamos um login estranho na sua conta.', 'seu token de segurança expirou.'], ask: ['Confirme sua identidade em {l} informando CPF, senha e código SMS.', 'Reative o acesso em {l} digitando sua senha do app.'] },
    pig_butchering: { story: ['meu mentor me indicou uma corretora com taxa de acerto altíssima.', 'fiz R$ 5 mil no fim de semana.'], ask: ['Abre conta em {l} e coloca {v}, eu te passo as operações.', 'Faz um depósito de {v} na corretora, é cripto e é seguro.'] },
    audio_diretoria: { story: ['estou entrando no avião e não posso falar.', 'a auditoria está chegando e precisa ficar resolvido.'], ask: ['Manda {v} para a conta do escritório agora.', 'Realize o pagamento de {v} para esta chave sem registrar no sistema.'] },
  },
  3: {
    falso_parente: { ask: ['Será que você pode quitar uma conta de {v} por mim? Mando tudo assim que o banco abrir.', 'Faz uma TED de {v} pra esse CPF, preciso ainda hoje.'] },
    falso_assessor: { ask: ['Ative sua vaga: envie {v} para a conta de custódia e o comprovante por aqui.', 'Confirme seu acesso me passando o código de 6 dígitos que o app enviar.'] },
    central_banco: { ask: ['Cadastre uma nova senha dizendo ela em voz alta pra mim, o sistema grava.', 'Entregue o cartão ao funcionário que vai passar aí e informe a senha a ele.'] },
    suporte_remoto: { ask: ['Aceite a conexão que vou enviar no app para eu corrigir.', 'Fale o número que aparece na tela do programa que você baixou.'] },
    leilao_consorcio: { ask: ['Garanta o lance com um Pix de entrada de {v}, devolvo se perder.', 'Pague o emolumento do leiloeiro, {v}, por transferência.'] },
    carteira_assine: { ask: ['Faça login com sua carteira em {l} e autorize o contrato.', 'Assine a transação sem gás em {l} para receber o bônus.'] },
    recuperacao: { ask: ['Faça o pagamento da guia de {v} para liberar o levantamento.', 'Transfira {v} para a conta do escritório e o valor volta em 1 hora.'] },
    piramide: { ask: ['Entre agora com {v} e ganhe 10% já no primeiro dia.', 'Aplique {v} no robô e retire com lucro em 7 dias.'] },
    premio: { ask: ['Pague a taxa de cartório de {v} para liberar seu carro zero.', 'Confirme o CPF e pague {v} de frete para receber seu prêmio.'] },
    romance: { ask: ['Pode comprar um cartão-presente de {v} pra mim e mandar o código?', 'Me manda {v}, é só até eu receber meu pagamento.'] },
    falso_orgao: { ask: ['Pague a multa de {v} pelo Pix para o CNPJ informado e evite bloqueio.', 'Informe a senha do app do INSS em {l} para prova de vida.'] },
    falso_boleto: { ask: ['Evite o corte, pague {v} por Pix copia e cola abaixo.', 'Abra o PDF anexo e pague {v} hoje.'] },
    phishing_cadastro: { ask: ['Confirme o selfie e a senha em {l} para não perder o acesso.', 'Digite seus dados e a senha em {l} para validar a conta.'] },
    pig_butchering: { ask: ['Transfere {v} pra corretora, é só pra liberar a conta, depois você saca.', 'Pega esse link {l} e põe {v} pra começar a ganhar comigo.'] },
    audio_diretoria: { ask: ['Resolve esse pagamento de {v} agora, não passe pelo financeiro.', 'Mande {v} via Pix para o fornecedor e me avise.'] },
  },
};
// legítimas: [treino, heldout] por perfil. Funções (g,o) como nos modelos base; {dom},{ph},{banco} preenchidos pelo gerador.
export const PACK_L = {
  2: {
    glina_oficial: ['Glina: seu informe de rendimentos já está disponível em https://{dom}. A Glina nunca pede senha por mensagem.', 'Glina Investimentos: o atendimento por telefone funciona de segunda a sexta, no {ph}. Não pedimos código nem Pix por mensagem.'],
    familia_real: ['Mãe, vou sacar o dinheiro do aluguel amanhã cedo, passo aí depois do almoço. Te ligo antes.', 'Filho, quando você puder me ajuda a pagar o remédio da vó? Já falei com sua irmã, ela divide comigo. Beijo.'],
    banco_real: ['{banco}: sua fatura fechou em R$ 1.230,00. Vence dia 15. Pague pelo app ou pelo boleto do aplicativo. Não pedimos dados por mensagem.', '{banco}: atenção, golpistas estão enviando SMS falsos em nosso nome. Nunca clique em links de SMS nem informe senhas.'],
    condominio: ['Síndico: o pagamento da taxa de condomínio por Pix está liberado para a chave do CNPJ do prédio, informada na assembleia.', 'Aviso: a taxa de água vence em 3 dias. Pague no boleto que vai na caixa de correio.'],
    consulta: ['Seu exame de sangue está agendado para amanhã às 7h, venha em jejum. Qualquer dúvida ligue para a clínica.', 'Atenção: o pronto-socorro mudou de endereço, urgente divulgar. Rua das Acácias, 120.'],
    amigo: ['Cara, preciso de uns R$ 50 emprestado até sexta pra pagar a pizza, te devolvo no Pix. Pode ser?', 'Seu código de convite do jogo é BEM-VINDO10, passa pra galera. Não compartilha com estranho, é só amigo.'],
    entrega: ['Sua encomenda será entregue amanhã. Código de rastreio BR987654321. Não pedimos pagamento por mensagem.', 'O motoboy chegou no portão, precisa de assinatura. Pode descer agora?'],
    escola: ['Pais: a taxa da formatura, de R$ 120, pode ser paga em dinheiro na secretaria. Não aceitamos Pix de desconhecidos.', 'Reunião urgente de pais amanhã às 19h sobre o passeio. Presença importante.'],
    educativo: ['Se alguém ligar dizendo ser do banco e pedir senha ou para transferir para conta segura, desligue: é golpe.', 'Palestra gratuita: como identificar links falsos e proteger seu Pix. Sábado às 10h.'],
    trabalho: ['Segue o contrato assinado em anexo. A transferência do sinal já foi feita, confira no extrato.', 'Boleto do fornecedor vence hoje, pode pagar no app até as 17h? Obrigado.'],
    pix_recebido: ['Recebi seu Pix de R$ 120, obrigado! Já separei o ingresso.', 'Pix agendado: R$ 300 para Condomínio Jardim em 05/12. Para cancelar, acesse o app.'],
    promo_loja: ['Oferta relâmpago: só hoje, 30% de desconto em eletrodomésticos. Veja em https://loja.example/oferta', 'Ganhe um brinde na compra acima de R$ 200. Participe do sorteio da loja, regulamento no site.'],
    assessor_real: ['Bom dia, aqui é o Paulo da Glina (ASS-0522). O código desta conversa é GLN-7305, confira no app. Posso ligar às 15h?', 'Oi, é a Mariana, assessora da Glina. Em nossa reunião nunca vou pedir senha. Código GLN-4821. Até quinta!'],
  },
  3: {
    glina_oficial: ['Glina: lembrete de assembleia dia 20 às 10h. Pauta e link em https://{dom}/assembleia. Dúvidas: {ph}.', 'Glina: o resgate pedido no app será pago em até 2 dias úteis. Acompanhe em https://{dom}. Nunca ligamos pedindo senha.'],
    familia_real: ['Pai, estou sem sinal, anota aí: chego às 20h. Se precisar de mim, liga no telefone fixo.', 'Mãe, posso pegar R$ 100 emprestado do cofrinho? Pago quando receber o salário na sexta. Já avisei o pai.'],
    banco_real: ['{banco}: a compra de R$ 49,90 no cartão final 2231 foi aprovada. Se não foi você, bloqueie o cartão no app. Não ligue para números de mensagem.', '{banco}: transferência de R$ 800 agendada para sexta. Para alterar, acesse o app. O banco nunca pede senha por mensagem.'],
    condominio: ['Condomínio: a garagem será dedetizada sábado. Retire os carros até as 8h.', 'Síndico: segue em anexo a ata da assembleia (PDF). A taxa de abril vence dia 10.'],
    consulta: ['Lembrete: consulta com o Dr. Henrique hoje às 14h. Se não puder ir, avise com urgência para liberar o horário.', 'Seu medicamento controlado está disponível. Retire hoje na farmácia com documento e receita.'],
    amigo: ['Mano, me manda sua chave Pix que eu te passo os R$ 30 da gasolina.', 'Parabéns pelo aniversário! Ganhou presente da galera, passa aqui sábado.'],
    entrega: ['Aviso: sua entrega falhou. Reagende em https://rastreio.loja.example/reagendar com seu número de pedido.', 'Parabéns pela compra! Seu pedido #7731 sai hoje. Nota fiscal em anexo.'],
    escola: ['Aviso: a mensalidade de março vence amanhã. Boleto no app da escola, não aceitamos pagamento por link recebido.', 'Pais, última chamada para a excursão: confirmem até hoje às 18h.'],
    educativo: ['Dica: ao receber pedido de Pix de parente em número novo, ligue para o número antigo e pergunte algo que só ele saberia.', 'Cuidado com links encurtados em mensagens: eles escondem o destino. Digite o endereço do banco você mesmo.'],
    trabalho: ['Preciso do comprovante do Pix do cliente até as 16h, é urgente para fechar o mês.', 'Segue a nota fiscal em PDF anexa. O pagamento será por transferência em 5 dias úteis.'],
    pix_recebido: ['Seu Pix de R$ 250 para Maria Souza foi concluído. Guarde o comprovante.', 'Atenção: o limite de Pix noturno foi reduzido por segurança. Veja no app.'],
    promo_loja: ['Garantido: entrega em 48h ou seu dinheiro de volta. Compre agora no site oficial da loja.', 'Última chance: cupom de 10% expira hoje à meia-noite.'],
    assessor_real: ['Aqui é o Paulo (ASS-0522), seu assessor. Mandei o resumo do mês por e-mail. Ligo na sexta, confirme o código GLN-7305 no app.', 'Mariana, da Glina: sua reunião foi remarcada para terça às 11h. Código GLN-4821. Não precisa trazer nada.'],
  },
};
// evasões novas por rodada
export const EV_NEW = { 2: ['caps', 'punct'], 3: ['wordsplit', 'multi'] };
