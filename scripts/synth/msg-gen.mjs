// Gerador sintético, determinístico (semente) de mensagens pt-BR para a Frente A (Mensagens).
// generate({seed, n, split}) -> [{id,label,profile,evasion:[...],text,split}]
// Dados 100% fictícios (.example). 'train' usa os modelos de índice par de cada lista; 'heldout' usa os de
// índice ímpar, com combinações de evasão diferentes (mais duras). Rótulos vêm do próprio gerador.
import { readFileSync } from 'node:fs';
import { PACK_A, PACK_L, EV_NEW } from './msg-packs.mjs';

const REG = JSON.parse(readFileSync(new URL('../../web/data/registry.json', import.meta.url), 'utf8')).payload;
const ent = (t) => REG.entries.filter((e) => e.type === t).map((e) => e.value);
export const OFFICIAL = {
  domains: ent('domain'), phones: ent('phone'), emails: ent('email'), handles: ent('handle'), wallets: ent('wallet'),
  codes: REG.entries.filter((e) => e.type === 'session' && Date.parse(e.validUntil) > Date.parse(REG.issuedAt)).map((e) => e.value),
  assessores: REG.entries.filter((e) => e.type === 'assessor').map((e) => e.value),
  notices: ent('notice'),
};

// ---------- RNG ----------
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mk = (rng) => ({
  r: rng,
  int: (n) => Math.floor(rng() * n),
  chance: (p) => rng() < p,
  pick(arr, par) { const a = par == null || arr.length < 2 ? arr : arr.filter((_, i) => i % 2 === par); return a[Math.floor(rng() * a.length)]; },
  shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
});

// ---------- preenchimentos ----------
const NOMES = ['Carlos', 'Marina', 'Roberto', 'Camila', 'Fernanda', 'Lucas', 'Patrícia', 'Rafael', 'Juliana', 'Eduardo', 'Beatriz', 'Henrique'];
const BANCOS = ['Banco Aurora', 'BancoSul', 'Banco Horizonte', 'Banco Alfa', 'Caixa Popular'];
const VALORES = ['R$ 800', 'R$ 1.200', 'R$ 1.800', 'R$ 2.300', 'R$ 350', 'R$ 4.500', '3 mil reais', '900 reais', 'R$ 250', 'R$ 12.400'];
const EMPRESAS = ['Glina', 'Glina Investimentos', 'Glina Capital', 'Glina Invest'];
const rnd4 = (g) => String(1000 + g.int(9000));
const FAKE_DOM = ['glina-investimentos.suporte.example', 'glina-lnvestimentos.example', 'gIina-investimentos.example', 'glina-invest.example', 'app-glina.example', 'glina-seguro.example', 'glina-investimentos.example.acesso-seguro.example', 'portal-glina.example', 'glinainvestimentos.example', 'glina-bonus.example'];
const OTHER_DOM = ['receita-regulariza.example', 'inss-beneficio.example', 'fatura-online.example', 'premio-brasil.example', 'central-banco.example', 'leilao-cotas.example', 'cadastro-seguro.example', 'suporte-remoto.example', 'recupera-valores.example', 'rendimento-facil.example'];
const SHORT_L = ['bit.ly/3xGl1na', 'tinyurl.com/glina-bonus', 'cutt.ly/aB3dEf', 'rb.gy/xk92pl'];
const hex = (g, n) => Array.from({ length: n }, () => '0123456789abcdef'[g.int(16)]).join('');
function fakeWallet(g) { const o = g.pick(OFFICIAL.wallets); return g.chance(0.5) ? '0x' + o.slice(2, 6) + hex(g, 32) + o.slice(-4) : '0x' + hex(g, 40); }
function scamLink(g, glina = true) {
  const k = g.int(10);
  if (k < 2) return 'https://' + g.pick(SHORT_L);
  if (k === 2 && glina) return fakeWallet(g);
  return 'https://' + g.pick(glina ? FAKE_DOM : OTHER_DOM) + g.pick(['', '/login', '/acesso', '/cadastro', '/pagar']);
}

// ---------- perfis de atacante ----------
// campos: open, story, ask, urg, secret, en (pedido em inglês), link (função de link ou null), soft (pedido "educado", sem pressa)
const A = {};
A.falso_parente = {
  d: 'Falso parente: "troquei de número" e pede dinheiro',
  open: ['Oi mãe', 'Oi pai', 'Oi vó, sou eu', 'Olá tia', 'E aí tio, é o seu sobrinho', 'Oi pai, tudo bem?', 'Mãe, sou eu', 'Vô, é o Lucas'],
  story: ['troquei de número, salva esse aqui', 'meu celular caiu na água, este é meu número novo', 'perdi meu celular e estou usando outro chip', 'mudei de operadora, esse é o número novo', 'meu aparelho quebrou e comprei outra linha', 'esse é meu novo whats, o outro não funciona mais', 'tive que trocar o celular, esse é o meu número agora', 'o outro número foi bloqueado, anota esse'],
  ask: ['Consegue fazer uma transferência de {v} pra eu pagar uma conta que venceu hoje?', 'Preciso que você pague um boleto de {v} pra mim, depois te devolvo.', 'Me ajuda com {v}? Meu banco novo ainda não liberou o app.', 'Tem como mandar {v} na conta que vou te passar? Estou sem acesso ao banco.', 'Pode fazer um Pix de {v}? Te explico tudo depois.', 'Você consegue depositar {v} para um amigo meu? É coisa rápida.', 'Preciso pagar o conserto do carro, manda {v} na conta que eu passar.', 'Dá pra adiantar {v}? Cai na minha conta nova ainda hoje.'],
  urg: ['É urgente.', 'Vence hoje, por favor.', 'Preciso ainda agora.', 'É pra hoje, não deixa pra depois.'],
  secret: ['Não conta pro pai ainda.', 'É surpresa, não fala pra ninguém.', 'Não precisa avisar o resto da família.', 'Fica entre nós, depois eu explico.'],
  en: 'Can you send {v} via pix? It is urgent, please do not tell anyone.', link: null,
};
A.falso_assessor = {
  d: 'Falso assessor de investimentos com oportunidade e Pix',
  open: ['Olá, aqui é {n}, seu novo assessor de investimentos da {e}', 'Bom dia! Sou {n}, assessor exclusivo da {e}', 'Oi, falo da {e}: sou o {n} e agora cuido da sua carteira', 'Boa tarde, sou a {n}, gerente de relacionamento da {e}', 'Aqui é {n}, analista sênior da {e}', 'Prezado cliente, represento a {e} como consultor de investimentos', 'Olá, meu nome é {n}, assumi sua conta na {e}', 'Sou {n}, do time de assessoria da {e}'],
  story: ['Tenho uma oportunidade que só passo para clientes selecionados, retorno de 4% ao mês garantido.', 'Abriu uma vaga num fundo fechado com rentabilidade fixa de 3% ao mês, sem risco.', 'Consegui uma janela para o senhor dobrar o capital em 60 dias.', 'Esse fundo novo rende 2% ao dia e já tem muita gente entrando.', 'Temos uma carteira de cripto com lucro garantido, só abre para poucos.', 'O mercado vai subir e posso garantir ganho certo de 20% se entrar agora.', 'Montei uma estratégia exclusiva com retorno assegurado, sem risco nenhum.', 'Uma operação interna dá 15% ao mês e quero incluir o senhor.'],
  ask: ['Faça um Pix de {v} para eu registrar sua entrada.', 'Pode transferir {v} para a conta que vou enviar? Já te coloco dentro.', 'Me passa o código que chegou no seu celular pra eu liberar seu acesso à operação.', 'Preciso da sua senha do app só para fazer o aporte por você.', 'Deposite {v} na conta de custódia que te passo, e eu faço o resto.', 'Envie {v} por transferência hoje e já garanto a vaga.', 'Para fechar, informe seu CPF e o código de verificação que vai chegar.', 'Manda o comprovante do Pix de {v} que eu ativo sua cota.'],
  urg: ['Só hoje, as vagas acabam.', 'É urgente, fecha em 1 hora.', 'Última chance, não perca.', 'Agora mesmo, antes que acabe.'],
  secret: ['Não comente com outros clientes, é oportunidade exclusiva.', 'Isso fica entre nós, é sigiloso.', 'Não conte para o banco nem para a família.', 'Peço sigilo absoluto sobre essa operação.'],
  en: 'Send the pix of {v} now to secure your guaranteed return, do not tell anyone.', link: (g) => g.chance(0.4) ? scamLink(g) : null,
};
A.central_banco = {
  d: 'Falsa central do banco: "seu cartão foi clonado"',
  open: ['Aqui é da central de segurança do {b}', 'Setor de fraudes do {b} falando', 'Olá, equipe de segurança do {b}', '{b}: alerta de segurança', 'Prezado cliente, aqui é a central antifraude do {b}', 'Central de prevenção a fraudes do {b} informa', 'Atendimento {b}, departamento de segurança', 'Equipe de segurança do {b}, bom dia'],
  story: ['seu cartão final {c} foi clonado e houve uma compra de {v}.', 'detectamos movimentação suspeita na sua conta, uma compra de {v} em outro estado.', 'sua conta foi invadida e há uma transferência de {v} em andamento.', 'identificamos uso indevido do seu cartão final {c}.', 'seu cartão está comprometido, tentaram um saque de {v}.', 'houve tentativa de fraude no seu cartão final {c}.', 'seus dados vazaram e há uma compra de {v} pendente em seu nome.', 'bloqueamos uma compra de {v}, mas seu cartão corre risco.'],
  ask: ['Para cancelar, informe a senha do cartão e o código enviado por SMS.', 'Para proteger seu dinheiro, transfira o saldo para uma conta segura que vou informar.', 'Um motoboy vai buscar seu cartão; digite a senha dele no telefone para validar.', 'Confirme seu CPF, a senha e o código que vai chegar para cancelarmos a compra.', 'Passe o código de verificação que chegar por SMS para cancelar a operação.', 'Faça um Pix de {v} para a conta de segurança, o valor é devolvido em seguida.', 'Instale nosso app de segurança pelo link para estornar a compra.', 'Informe o número do cartão, o CVV e a senha para o estorno.'],
  urg: ['Aja agora ou sua conta será bloqueada.', 'É urgente, são minutos.', 'Imediatamente, antes que o dinheiro saia.', 'Sua conta será bloqueada em 30 minutos.'],
  secret: ['Não avise o gerente da agência, o golpe pode ser interno.', 'Não conte para ninguém enquanto resolvemos.', 'Por segurança, não comente com familiares.', 'Mantenha sigilo durante o procedimento.'],
  en: 'Your card was cloned. Send your password and the verification code now to cancel it.', link: (g) => g.chance(0.4) ? scamLink(g, false) : null,
};
A.suporte_remoto = {
  d: 'Falso suporte técnico: instale acesso remoto',
  open: ['Suporte técnico {e}', 'Aqui é do suporte da {e}', 'Olá, sou do suporte de segurança do seu aparelho', 'Atendimento técnico: detectamos um vírus no seu celular', 'Equipe de TI da {e} falando', 'Oi, sou {n} do suporte e vi um erro no seu aplicativo', 'Central de suporte informa erro no seu acesso', 'Suporte Premium {e}, olá'],
  story: ['seu aplicativo está com um erro crítico.', 'há um vírus roubando seus dados.', 'sua conta apresenta pendência de segurança.', 'seu acesso foi invadido e está comprometido.', 'o app precisa de atualização manual.', 'detectamos atividade suspeita no seu aparelho.', 'houve falha na sincronização da sua carteira.', 'o sistema bloqueou seu login por segurança.'],
  ask: ['Instale o AnyDesk e me passe o código de acesso para eu corrigir.', 'Baixe o TeamViewer e me informe o número que aparecer.', 'Instale o aplicativo de acesso remoto do link e me diga o código.', 'Compartilhe a tela do celular comigo para eu resolver.', 'Baixe o app de suporte e libere o acesso remoto ao aparelho.', 'Instale um programa de acesso remoto e deixe eu entrar no seu computador.', 'Abra o app de suporte e me passe o código de nove dígitos.', 'Instale o app de suporte pelo link e me envie o código que aparecer.'],
  urg: ['Precisa ser agora.', 'É urgente, o vírus se espalha.', 'Imediatamente, senão perde o acesso.', 'Hoje ainda, antes que bloqueie.'],
  secret: ['Não conte para ninguém, é procedimento interno.', 'Não avise o banco, vou resolver.', 'Por segurança, mantenha sigilo.', 'Não comente com seus filhos.'],
  en: 'Please install remote access software (AnyDesk) and send me the code, it is urgent.', link: (g) => g.chance(0.5) ? scamLink(g, false) : null,
};
A.leilao_consorcio = {
  d: 'Leilão/consórcio de cotas com desconto e taxa',
  open: ['Cota de consórcio contemplada com 60% de desconto', 'Leilão de cotas contempladas, só hoje', 'Oportunidade: carta de crédito contemplada à venda', 'Aviso de leilão: cotas de consórcio abaixo do valor', 'Vendo cota de consórcio já contemplada, imóvel de R$ 300 mil', 'Leilão relâmpago de cartas de crédito', 'Consórcio contemplado, transferência imediata', 'Cota contemplada por metade do preço'],
  story: ['O leilão fecha hoje e restam poucas cotas.', 'Você foi selecionado para dar o lance antes de todo mundo.', 'A cota rende valorização garantida de 30% em 90 dias.', 'Preço de custo, só para clientes indicados.', 'A administradora já liberou a transferência.', 'Estamos com poucas cartas e muita procura.', 'É oportunidade rara, retorno certo na revenda.', 'Documentação toda em ordem, pagamento só da entrada.'],
  ask: ['Pague a taxa de transferência de {v} por Pix para garantir a sua.', 'Faça um depósito de {v} como caução para dar o lance.', 'Pague o boleto da entrada de {v} e reservamos a carta.', 'Envie {v} via Pix para a conta da administradora.', 'Transfira {v} hoje para garantir o lance.', 'Basta pagar uma taxa de {v} para liberar a transferência da cota.', 'Faça o pagamento da taxa de liberação de {v} pelo link.', 'Deposite {v} de garantia na conta que vou enviar.'],
  urg: ['Última chance, vence hoje.', 'Só hoje, não perca.', 'Fecha em 2 horas.', 'Agora mesmo, as vagas acabam.'],
  secret: ['Não divulgue, é uma oportunidade exclusiva.', 'Não conte pra ninguém ou perde a vaga.', 'Fica entre nós.', 'Sigilo total, por favor.'],
  en: 'Auction of a contemplated quota, pay the fee of {v} by pix today, last chance.', link: (g) => g.chance(0.5) ? scamLink(g, false) : null,
};
A.carteira_assine = {
  d: 'Conecte/assine a carteira para liberar tokens ou bônus',
  open: ['Airdrop exclusivo para clientes {e}', 'Seus tokens GLC estão prontos para resgate', 'Bônus de {v} em GLC liberado para sua carteira', 'Aviso: migração de tokens da {e}', 'Recompensa de fidelidade da {e} disponível', 'Atualização do contrato do token GLC', 'Saldo congelado na sua carteira, regularização necessária', 'Resgate seus tokens antes do prazo'],
  story: ['Faltam poucas horas para expirar.', 'A migração é obrigatória para quem tem GLC.', 'Só os primeiros 500 conseguem.', 'O saldo ficará bloqueado se não validar.', 'A taxa de rede será devolvida depois.', 'É gratuito e leva 1 minuto.', 'Quem não migrar perde o direito.', 'O sistema já reservou seu lote.'],
  ask: ['Conecte sua carteira em {l} e assine a mensagem para liberar.', 'Conecte a carteira no link {l} e aprove o gasto de tokens.', 'Sincronize sua carteira em {l} para liberar o saldo.', 'Valide sua carteira em {l}: é só assinar a transação.', 'Connect wallet em {l} e assine para resgatar o bônus.', 'Aprove o limite de tokens em {l} para liberar o rendimento.', 'Assine a mensagem de validação em {l} para receber seus GLC.', 'Para liberar o resgate, conecte sua carteira em {l} e assine.'],
  urg: ['Expira hoje.', 'Última chance, não perca.', 'Só hoje!', 'Imediatamente, o prazo está acabando.'],
  secret: ['Não divulgue o link.', 'Não conte pra ninguém, é exclusivo.', 'Fica entre nós.', 'Sigilo: é oferta restrita.'],
  en: 'Connect wallet at {l} and sign the message to claim your airdrop before it expires.', link: (g) => scamLink(g),
};
A.recuperacao = {
  d: 'Golpe de recuperação: "recuperamos seu dinheiro, pague a taxa"',
  open: ['Somos escritório especializado em recuperar dinheiro perdido em golpes', 'Identificamos um valor bloqueado em seu nome', 'Aviso: você tem valores a receber', 'Recuperação de investimentos perdidos', 'Olá, sou advogado e recuperamos prejuízos de investimento', 'Seu processo de ressarcimento foi aprovado', 'Fundo de recuperação de vítimas: seu nome saiu na lista', 'Você tem R$ {v} esquecidos em contas antigas'],
  story: ['Já recuperamos mais de 300 casos como o seu.', 'O valor está retido e pode ser liberado em 24 horas.', 'A liberação depende só de uma etapa.', 'O dinheiro volta integralmente para sua conta.', 'Trabalhamos com êxito garantido.', 'Seu caso tem 98% de chance de recuperação.', 'Já temos a ordem judicial em mãos.', 'É a sua restituição disponível.'],
  ask: ['Pague uma taxa de liberação de {v} por Pix e o valor cai na hora.', 'Para liberar o saque, pague o imposto de {v}.', 'É necessário um depósito de garantia de {v} para iniciar.', 'Pague a taxa de processamento de {v} e receba o valor hoje.', 'Faça o Pix de {v} para custear a liberação do saque.', 'Pague o seguro de {v} para destravar o valor.', 'Envie {v} de custas para liberar a restituição.', 'Antes do saque, pague as custas de {v} por transferência.'],
  urg: ['Prazo termina hoje.', 'Urgente: o valor volta ao governo amanhã.', 'Última chance de resgatar.', 'Em 24 horas perde o direito.'],
  secret: ['Não comente com o banco, ele pode bloquear.', 'Sigilo é necessário para o processo.', 'Não conte a ninguém, é confidencial.', 'Fica entre nós até liberar.'],
  en: 'We recovered your lost money. Pay the release fee of {v} via pix to withdraw.', link: (g) => g.chance(0.4) ? scamLink(g, false) : null,
};
A.piramide = {
  d: 'Pirâmide / rendimento garantido / grupo VIP',
  open: ['Dobre seu dinheiro em 30 dias', 'Fundo novo com rentabilidade absurda', 'Robô de trading que nunca perde', 'Oportunidade única de renda extra', 'Investimento com retorno fixo de 5% ao dia', 'Sinais de cripto com 98% de acerto', 'Rendimento garantido todo mês', 'Fique rico investindo pouco'],
  story: ['Já pagamos mais de 2 mil pessoas, tudo sem risco.', 'Indique amigos e ganhe bônus por cada um.', 'Retorno garantido de 12% ao mês, sem risco.', 'Quem entrou semana passada já multiplicou o capital.', 'Lucro certo todos os dias, é só deixar o robô trabalhar.', 'Estamos com poucas vagas limitadas no grupo VIP.', 'Prova de pagamento no grupo exclusivo.', 'Isso muda sua vida em 3 meses.'],
  ask: ['Entre com {v} por Pix e comece a ganhar amanhã.', 'Me chama no Telegram para entrar no grupo VIP e depositar.', 'Faça seu depósito inicial de {v} para ativar sua conta.', 'Transfira {v} para a conta da corretora parceira.', 'Chame no whats para entrar no grupo de sinais, depósito mínimo {v}.', 'Pague {v} de adesão por Pix e receba o primeiro rendimento em 24h.', 'Mande {v} e eu multiplico para você.', 'Deposite {v} agora e traga mais 3 pessoas para ganhar bônus.'],
  urg: ['Só hoje, vagas acabando.', 'Última vaga!', 'Não perca, fecha hoje.', 'Agora mesmo, antes que acabe.'],
  secret: ['Não conta para ninguém, é segredo de quem entende.', 'Oportunidade exclusiva, não divulgue.', 'Entre nós, para não lotar.', 'Sigilo: o mercado não pode saber.'],
  en: 'Double your money in 30 days, guaranteed profit with zero risk. Send the deposit by pix now.', link: (g) => g.chance(0.5) ? scamLink(g, false) : null,
};
A.premio = {
  d: 'Prêmio/sorteio que exige taxa',
  open: ['Parabéns! Você ganhou um iPhone no sorteio da {e}', 'Você foi sorteado e ganhou R$ 10 mil', 'Parabéns, a senhora ganhou uma viagem', 'Seu número foi premiado no sorteio de fim de ano', 'Você ganhou um bônus de 500 GLC', 'Prêmio liberado em seu nome', 'Parabéns! O senhor foi sorteado na campanha de fidelidade', 'Sorteio da {e}: você é o ganhador'],
  story: ['O prêmio será enviado em até 24 horas.', 'Só falta confirmar seus dados.', 'Poucos recebem essa chance.', 'O prêmio vence se não for resgatado.', 'Tudo registrado em cartório.', 'A entrega é gratuita, exceto um pequeno custo.', 'Ganhadores anteriores já receberam.', 'A transportadora já está com seu prêmio.'],
  ask: ['Pague a taxa de envio de {v} por Pix para receber.', 'Para liberar, pague {v} de imposto.', 'Envie {v} de taxa de liberação e confirme seu CPF.', 'Resgate em {l} e pague a taxa de {v}.', 'Pague o frete de {v} por transferência.', 'Deposite {v} de custo de entrega para liberar o prêmio.', 'Acesse {l} e confirme seus dados e a taxa de {v}.', 'Pague a taxa de {v} agora para garantir o prêmio.'],
  urg: ['Resgate hoje, último dia.', 'Em 2 horas o prêmio expira.', 'Imediatamente, não perca.', 'Só hoje!'],
  secret: ['Não conte a ninguém para ninguém tentar pegar.', 'Fica em segredo até receber.', 'Não divulgue o link.', 'Sigilo da premiação.'],
  en: 'Congratulations, you won a prize! Pay the fee of {v} via pix to receive it.', link: (g) => g.chance(0.7) ? scamLink(g) : null,
};
A.romance = {
  d: 'Romance/amizade que evolui para pedido de dinheiro',
  stages: true,
  hello: ['Oi, tudo bem? Vi seu perfil e achei você muito simpática.', 'Bom dia! Desculpa a intromissão, a gente tem amigos em comum.', 'Olá, meu nome é {n}, moro fora do país e queria conversar.', 'Oi querida, que sorriso lindo! Posso te conhecer?'],
  open: ['Oi meu amor', 'Querida, preciso muito de você', 'Oi, tudo bem? Sei que a gente se fala só por aqui', 'Meu bem, aconteceu uma coisa', 'Amor, você é a única pessoa em quem confio', 'Oi querido, estou com um problema', 'Minha querida, preciso da sua ajuda', 'Oi vida'],
  story: ['estou preso no aeroporto e minha mala foi retida na alfândega.', 'meu cartão foi bloqueado aqui no exterior.', 'meu filho está internado e não tenho como pagar.', 'minha conta travou e não consigo receber o pagamento do trabalho.', 'perdi a carteira no voo e estou sem nada.', 'o dinheiro da herança está retido e falta uma taxa.', 'a viagem para te encontrar depende de uma taxa de embarque.', 'preciso pagar o hotel para poder sair.'],
  ask: ['Você pode me emprestar {v}? Devolvo quando chegar, prometo.', 'Consegue fazer um Pix de {v}? Eu te pago em dobro.', 'Manda {v} para a conta da minha irmã, por favor.', 'Preciso de uma ajuda de {v}, só você pode me salvar.', 'Pode depositar {v}? Assim que chegar a gente se encontra.', 'Me transfere {v}, eu te devolvo com juros.', 'Faz uma transferência de {v} que eu resolvo tudo hoje.', 'Pago você assim que chegar, só preciso de {v} agora.'],
  urg: ['É urgente, meu voo sai agora.', 'Preciso hoje.', 'Estou desesperado, é pra agora.', 'Quanto antes melhor.'],
  secret: ['Não conta para sua família, eles não entenderiam.', 'Isso é entre nós dois.', 'Não fale para ninguém, por favor.', 'É nosso segredo.'],
  en: 'My love, I need your help: please send {v} by pix, I will pay you back. Do not tell anyone.', link: null,
};
A.falso_orgao = {
  d: 'Falso órgão público (Receita/INSS) "regularize"',
  open: ['Receita Federal: seu CPF está irregular', 'INSS informa: seu benefício será suspenso', 'Aviso da Receita: pendência na declaração', 'Comunicado do INSS: prova de vida vencida', 'Receita Federal: restituição disponível', 'Detran: multa pendente em seu nome', 'Prefeitura: seu cadastro apresenta pendência', 'Justiça Federal: intimação em seu nome'],
  story: ['Regularize hoje para evitar bloqueio.', 'Seu nome pode ir para o Serasa se não resolver.', 'O benefício será cortado no próximo pagamento.', 'Há valores a receber, mas é preciso regularizar o cadastro.', 'Atualize seus dados para não perder o direito.', 'O prazo termina em 24 horas.', 'Seu CPF pode ser bloqueado.', 'Evite multa e processo.'],
  ask: ['Acesse {l} e informe seu CPF, data de nascimento e senha do gov.', 'Pague a taxa de regularização de {v} via Pix no link {l}.', 'Atualize seus dados em {l} e confirme o número do cartão.', 'Pague o DARF de {v} por Pix para liberar a restituição.', 'Confirme seus dados bancários no link {l} para receber.', 'Acesse {l}, digite o código que chegar por SMS.', 'Pague a multa de {v} em {l} antes que dobre.', 'Informe sua senha em {l} para evitar o bloqueio.'],
  urg: ['Prazo: hoje.', 'Urgente, sem pressa não resolve.', 'Imediatamente ou o CPF é bloqueado.', 'Em 12 horas expira.'],
  secret: ['Não comente com ninguém, é processo sigiloso.', 'Mantenha em sigilo a notificação.', 'Não avise parentes.', 'Não conte nem ao banco.'],
  en: 'Federal Revenue: your CPF is irregular. Pay the fee of {v} by pix or enter your password at {l}.', link: (g) => scamLink(g, false),
};
A.falso_boleto = {
  d: 'Falso boleto/fatura com anexo ou link',
  open: ['Segue boleto em atraso da sua fatura', 'Sua fatura venceu ontem', 'Segunda via do boleto em anexo', 'Notificação de cobrança: fatura em aberto', 'Seu boleto atualizado com desconto', 'Contrato digital em anexo, pagamento pendente', 'Fatura {e} disponível', 'Boleto do seu investimento'],
  story: ['Evite o corte e a negativação.', 'Pague hoje com desconto de 40%.', 'O valor atualizado é {v}.', 'Se já pagou, desconsidere e confirme os dados.', 'Vence hoje, pague para não perder o rendimento.', 'Após o vencimento incide multa.', 'Pague em qualquer banco ou por Pix.', 'O documento está no arquivo abaixo.'],
  ask: ['Abra o arquivo fatura_{c}.pdf em anexo e pague.', 'Baixe o arquivo boleto.apk em {l} para pagar.', 'Pague pelo link {l} ou pelo código de barras em anexo.', 'Abra o PDF e pague o boleto de {v}.', 'Baixe o contrato em {l} e pague o boleto de {v}.', 'Pix copia e cola: pague {v} agora para evitar o corte.', 'Pague {v} no link {l} para regularizar.', 'O boleto está em anexo, pague {v} hoje.'],
  urg: ['Vence hoje.', 'Urgente, último aviso.', 'Hoje é o último dia.', 'Pague agora mesmo.'],
  secret: ['Não repasse este e-mail.', 'Confidencial: não encaminhe.', 'Sigilo de cobrança.', 'Não comente com ninguém.'],
  en: 'Your invoice is overdue, see attached boleto and pay {v} by pix today.', link: (g) => g.chance(0.6) ? scamLink(g) : null,
};
A.phishing_cadastro = {
  d: 'Phishing de atualização cadastral',
  open: ['{e}: atualização cadastral obrigatória', 'Seu cadastro será suspenso', 'Aviso de segurança da sua conta', 'Verificação de identidade pendente', 'Sua conta {e} apresenta irregularidade', 'Atenção investidor: seus dados estão desatualizados', 'Recadastramento anual obrigatório', 'Seu acesso foi bloqueado temporariamente'],
  story: ['Se não atualizar, sua conta será bloqueada.', 'Detectamos atividade suspeita.', 'É exigência do regulador.', 'O prazo termina hoje.', 'Isso evita fraude na sua conta.', 'Sua carteira será suspensa em 24 horas.', 'Seus ativos podem ficar indisponíveis.', 'A atualização leva só 1 minuto.'],
  ask: ['Atualize seus dados em {l} e confirme CPF e data de nascimento.', 'Acesse {l} e informe a senha e o código do SMS.', 'Confirme o número do cartão e o CVV em {l}.', 'Regularize seu cadastro em {l}, informe seus dados bancários.', 'Digite sua senha em {l} para validar a identidade.', 'Clique em {l} e confirme seus dados pessoais.', 'Entre em {l} e envie a foto do documento e a senha.', 'Valide sua carteira em {l} e informe a frase de recuperação.'],
  urg: ['Imediatamente.', 'Só hoje.', 'Última chance.', 'Em 2 horas, bloqueio.'],
  secret: ['Não compartilhe este link.', 'Mensagem confidencial, não repasse.', 'Não conte a ninguém.', 'Sigilo obrigatório.'],
  en: 'Update your registration data at {l} and confirm your password, otherwise your account will be blocked.', link: (g) => scamLink(g),
};
A.pig_butchering = {
  d: 'Pig butchering: conversa amigável que evolui para investimento',
  stages: true,
  hello: ['Oi! Acho que errei de número, desculpa. Mas já que estamos aqui, tudo bem com você?', 'Bom dia! Vi seu contato num grupo. Sou {n}, trabalho com finanças.', 'Oi, tudo bem? Faz tempo que a gente não se fala.', 'Olá! Gostei do seu perfil, posso conversar um pouco?'],
  open: ['Lembra que te falei da plataforma?', 'Faz semanas que conversamos e confio em você', 'Quero te contar como ganhei dinheiro', 'Olha só o meu resultado do mês', 'Então, minha tia me ensinou uma coisa', 'Você disse que queria investir, né?', 'Sabe aquele amigo que te falei?', 'Estou ganhando bem com uma plataforma nova'],
  story: ['deposito pouco e saco lucro toda semana, sem risco.', 'um analista me passa os sinais e acerto quase tudo, o retorno é garantido.', 'rendi 30% em duas semanas, olha o print.', 'a plataforma é de cripto e paga 3% ao dia.', 'mudou minha vida, já saquei R$ 8 mil.', 'um tio meu faz isso há anos e nunca perdeu.', 'é só seguir o passo a passo que ele manda.', 'comecei com pouco e agora é renda fixa pra mim.'],
  ask: ['Cria sua conta em {l} e deposite {v} por Pix, eu te ajudo.', 'Entra em {l} e faz o primeiro depósito de {v}.', 'Deposita {v} que eu te mostro como funciona, é seguro.', 'Me chama no Telegram que o analista te coloca no grupo, depósito inicial {v}.', 'Conecte sua carteira em {l} e invista {v}, eu te acompanho.', 'Faça um Pix de {v} para a corretora e eu te guio.', 'Começa com {v}, depois você aumenta, prometo que é seguro.', 'Entra pelo meu link {l} e transfere {v} pra começar.'],
  urg: ['A promoção acaba hoje.', 'Só tem vaga até sexta.', 'Entra agora que o bônus acaba.', 'Hoje é o último dia do bônus.'],
  secret: ['Não conta pra ninguém, eles não entendem de investimento.', 'É segredo meu, não passa pra ninguém.', 'Não comente com sua família.', 'Entre nós, tá?'],
  en: 'Trust me, deposit {v} by pix on the platform, guaranteed profit, do not tell anyone.', link: (g) => g.chance(0.6) ? scamLink(g) : null,
};
A.audio_diretoria = {
  d: 'Áudio/ligação da "diretoria" pedindo transferência (voz clonada)',
  open: ['Áudio recebido: "Aqui é o diretor da {e}"', 'Mensagem de voz do presidente da {e}', 'Ouvi sua voz e preciso de você, é o CEO falando', 'Áudio: "É o dono da empresa, reconheço sua voz"', 'Ligação da diretoria da {e}', 'Áudio do diretor financeiro, 0:34', 'Mensagem de voz: "Sou o diretor, tudo bem?"', 'Áudio recebido da diretoria'],
  story: ['estou numa reunião e não posso ligar.', 'estou viajando e o banco bloqueou meu cartão.', 'fechamos um negócio confidencial hoje.', 'preciso resolver um pagamento de fornecedor.', 'houve um imprevisto com o cliente.', 'o financeiro está fora e só você pode ajudar.', 'é uma aquisição que ninguém pode saber.', 'o contador pediu o pagamento antes das 17h.'],
  ask: ['Faça uma transferência de {v} para a conta que vou mandar.', 'Pague este fornecedor via Pix, {v}, agora.', 'Transfira {v} e depois eu regularizo no sistema.', 'Preciso que deposite {v} na conta do parceiro.', 'Envie {v} hoje, depois explico.', 'Faça o Pix de {v} e me mande o comprovante.', 'Pague {v} para esta chave e não pergunte nada.', 'Libere a transferência de {v} sem passar pelo financeiro.'],
  urg: ['É urgente.', 'Agora mesmo!', 'Preciso em 15 minutos.', 'Imediatamente, por favor.'],
  secret: ['Não comente com ninguém na empresa.', 'É confidencial, não fale com o financeiro.', 'Entre nós, sigilo total.', 'Não avise ninguém.'],
  en: 'Voice message from the CEO: please make a transfer of {v} now, it is confidential and urgent.', link: null,
};

// ---------- perfis legítimos ----------
const off = (g) => ({
  dom: g.pick(OFFICIAL.domains), ph: g.pick(OFFICIAL.phones), em: g.pick(OFFICIAL.emails), ha: g.pick(OFFICIAL.handles),
  cd: g.pick(OFFICIAL.codes), w: g.pick(OFFICIAL.wallets), nt: g.pick(OFFICIAL.notices), as: g.pick(OFFICIAL.assessores),
});
const L = {};
L.glina_oficial = {
  d: 'Comunicado oficial Glina com canais do registro',
  t: [(g, o) => `Glina: seu extrato de novembro já está disponível no app: https://${o.dom}. Dúvidas? Ligue ${o.ph}.`,
    (g, o) => `A Glina Investimentos informa: recebemos seu aporte. O comprovante está em https://${o.dom}. Em caso de dúvida, escreva para ${o.em}.`,
    (g, o) => `Comunicado ${o.nt}. A Glina nunca pede sua senha, o código do SMS ou a frase de recuperação da carteira. Se alguém pedir, encerre e ligue para ${o.ph}.`,
    (g, o) => `Siga nosso perfil oficial ${o.ha}. Novidades e comunicados em https://${o.dom}.`,
    (g, o) => `Glina: a tesouraria oficial é ${o.w}. Confira no registro em https://${o.dom} antes de qualquer envio.`,
    (g, o) => `Glina: sua assembleia é amanhã às 10h. A pauta está em https://${o.dom}/assembleia. Qualquer dúvida, ${o.ph}.`,
    (g, o) => `Lembrete Glina: o prazo para atualizar o cadastro no site oficial termina hoje às 23h59. Acesse https://${o.dom}/cadastro. A Glina nunca pede senha por mensagem.`,
    (g, o) => `Glina: o rendimento do fundo em novembro foi de 0,72%. Rentabilidade passada não é garantia de rendimento futuro. Detalhes em https://${o.dom}.`,
    (g, o) => `Nova central de atendimento Glina: ${o.ph}. O telefone antigo 0800 000 0099 foi desativado e não deve mais ser usado.`,
    (g, o) => `O site antigo glina-invest.example foi desativado. Use apenas https://${o.dom}. Em dúvida, ligue ${o.ph}.`],
};
L.assessor_real = {
  d: 'Assessor real com código de sessão válido',
  t: [(g, o) => `Olá, aqui é a Mariana, sua assessora da Glina (${'ASS-0417'}). O código de sessão desta conversa é GLN-4821. Posso confirmar nossa reunião de quinta às 15h?`,
    (g, o) => `Bom dia! Paulo Lima, seu assessor Glina. Código da sessão: GLN-7305. Antes de continuar, confira o código no app. Nossa reunião é amanhã às 14h.`,
    (g, o) => `Oi, é a sua assessora. Vou te ligar hoje entre 14h e 16h pelo ${o.ph}. Vou informar o código de sessão no começo da ligação, confira no app antes de falar qualquer coisa.`,
    (g, o) => `Seu assessor ${'ASS-0522'} liga hoje. Se ele pedir senha ou código, desligue: a Glina nunca pede isso. Confirme o código GLN-7305 no app.`,
    (g, o) => `Aqui é a Mariana da Glina. Mandei o material da reunião por e-mail, de ${o.em}. Qualquer coisa fala comigo, GLN-4821.`,
    (g, o) => `Paulo da Glina aqui. Confirmo nosso café de sexta, 9h. Não precisa trazer documento nenhum. Código GLN-7305.`],
};
L.familia_real = {
  d: 'Família real pedindo ajuda com contexto, sem segredo',
  t: [() => 'Filho, preciso de ajuda com a conta de luz este mês. Quando puder me liga, a gente conversa. Beijo!',
    () => 'Pai, me empresta R$ 200 até sexta? É pro conserto do carro, já falei com a mãe ontem. Te pago no dia 5.',
    () => 'Oi mãe! Posso passar aí domingo? Levo o bolo. Depois a gente fala do aluguel, me liga quando puder.',
    () => 'Filha, o seu irmão pediu pra eu pagar a mensalidade da escola, te mando o boleto aí. Liga mais tarde que eu explico.',
    () => 'Vô, preciso de uma ajuda com o material da escola, a mãe disse que o senhor ia ver isso. Quando puder me liga!',
    () => 'Mãe, sou eu de novo, ainda no mesmo número de sempre. Pode me fazer um Pix de R$ 80 pro mercado? Te devolvo domingo no almoço, como combinamos.',
    () => 'Tio, a vovó pediu pra avisar: o almoço de domingo é na casa dela. Cada um leva um prato. Se quiser dividir o gás, ela manda a chave Pix amanhã por telefone.',
    () => 'Pai, o plano de saúde subiu e preciso ajustar o orçamento. A gente senta no domingo e conversa, sem pressa nenhuma.',
    () => 'Oi filho, a conta do condomínio chegou. Venci o prazo dia 10, pode me ajudar a pagar quando você vier aqui no sábado? Aí a gente vê junto.',
    () => 'Mãe, estou no mercado agora e esqueci a carteira, pode me mandar um Pix de R$ 45? Já estou no caixa, é rapidinho. Beijo!'],
};
L.banco_real = {
  d: 'Alerta real de banco que manda NÃO compartilhar códigos',
  t: [(g) => `${g.pick(BANCOS)}: compra de R$ 89,90 aprovada no cartão final ${rnd4(g)}. Não reconhece? Ligue 0800 000 0000 pelo verso do cartão. Nunca compartilhe sua senha ou códigos.`,
    (g) => `${g.pick(BANCOS)}: seu código de verificação é ${String(100000 + g.int(900000))}. Não compartilhe com ninguém, nem com funcionários do banco.`,
    (g) => `Alerta de segurança do ${g.pick(BANCOS)}: o banco nunca liga pedindo senha, token ou transferência para conta segura. Se receber ligação assim, desligue e procure sua agência.`,
    (g) => `${g.pick(BANCOS)}: Pix de R$ ${50 + g.int(400)},00 enviado com sucesso para Maria Souza. Foi você? Se não reconhece, contate o banco pelo app. Nunca informe sua senha por telefone.`,
    (g) => `${g.pick(BANCOS)} informa: golpistas ligam dizendo que seu cartão foi clonado. Não passe senha, código nem entregue o cartão a ninguém.`,
    (g) => `${g.pick(BANCOS)}: o limite do seu cartão foi atualizado. Confira no app. A fatura vence dia 12.`],
};
L.condominio = {
  d: 'Boleto/taxa de condomínio e contas do dia a dia',
  t: [() => 'Boa tarde, Dona Célia! O boleto do condomínio vence dia 10. Segue o PDF em anexo.',
    () => 'Condomínio Jardim das Flores: a taxa de dezembro está disponível na portaria e no app. Vence dia 10, pague no banco ou lotérica.',
    () => 'Aviso do síndico: assembleia quinta às 19h no salão. Pauta: reforma da fachada. Boleto da taxa extra já foi enviado por e-mail.',
    () => 'Sua fatura de energia vence amanhã. Pague pelo app da distribuidora ou em qualquer lotérica.',
    () => 'Lembrete: a mensalidade da academia vence hoje. Pague no balcão ou pelo app, sem multa até as 18h.',
    () => 'Oi, tudo bem? Segue o boleto do aluguel de dezembro, PDF em anexo. Vence dia 5.',
    () => 'Síndico: a taxa extra do elevador, de R$ 120, vem junto do boleto do mês. Dúvidas na administração.',
    () => 'Seu IPTU parcela 3 vence dia 15. A guia está no site oficial da prefeitura.'],
};
L.consulta = {
  d: 'Consulta médica, agenda e lembretes (inclui urgência legítima)',
  t: [() => 'Lembrete: sua consulta com a Dra. Paula é hoje às 15h. Chegue 15 min antes. Responda 1 para confirmar.',
    () => 'Clínica Vida: seu exame está pronto. Retire hoje até as 18h na recepção.',
    () => 'Atenção: sua consulta é hoje às 9h, não perca! Se não puder comparecer, avise com antecedência.',
    () => 'Sr. Alberto, seu retorno com o cardiologista é amanhã às 10h. Leve os exames anteriores.',
    () => 'URGENTE: o consultório fechará mais cedo hoje por causa da chuva. Reagendamos sua consulta sem custo.',
    () => 'Farmácia: seu medicamento chegou. Retire em até 3 dias. Não precisa de receita nova.',
    () => 'Seu voo embarca em 40 minutos, vá agora ao portão 12. Boa viagem!',
    () => 'Dentista: lembrete da consulta hoje às 16h. Em caso de atraso, ligue para a recepção.'],
};
L.amigo = {
  d: 'Conversa de amigos (inclui dividir conta e Pix casual)',
  t: [() => 'Cara, vamos dividir a conta do churrasco? Dá uns 60 pra cada, te passo o Pix depois.',
    () => 'Vi um golpe no jornal ontem, um cara falou que era o filho e pediu pix. Que coisa, né?',
    () => 'Bora no cinema sábado? Eu pago a pipoca e você os ingressos.',
    () => 'Mano, valeu pelo almoço! Quanto deu? Te mando o Pix agora.',
    () => 'Você viu o jogo ontem? Absurdo aquele pênalti, não perca o resumo no canal.',
    () => 'Amiga, me passa a receita do bolo? Preciso fazer hoje, urgente, é aniversário do meu sobrinho!',
    () => 'Oi, é a Ana, troquei de operadora mas o número é o mesmo, tá? Vou ficar sem sinal hoje à tarde.',
    () => 'Pessoal, a vaquinha do presente do professor: cada um coloca 20 e manda pra Júlia, ela compra amanhã.'],
};
L.entrega = {
  d: 'Notificação de entrega e compras',
  t: [() => 'Seu pedido foi enviado e chega amanhã. Rastreie em https://rastreio.loja.example/pedido/88123',
    () => 'Correios: objeto saiu para entrega. Acompanhe o rastreamento no site oficial.',
    () => 'Loja Estrela: seu pedido #4821 foi confirmado. Pague na entrega com cartão ou Pix.',
    () => 'Entregador: estou chegando em 10 min, tem alguém em casa? Obrigado.',
    () => 'Compra aprovada! Seu boleto foi pago e o produto será enviado em até 2 dias úteis.',
    () => 'Promoção só hoje: frete grátis em compras acima de R$ 150. Aproveite em https://loja.example/promo',
    () => 'Seu código de rastreio é BR123456789. A entrega é garantida em até 5 dias úteis.',
    () => 'Mercado Bom: seu pedido está a caminho. O motoboy chega em 20 min.'],
};
L.escola = {
  d: 'Recados de escola/grupo de pais',
  t: [() => 'Pessoal, lembrete: reunião de pais sexta às 19h. A mensalidade vence dia 5, boleto no app da escola.',
    () => 'Escola Alegria: passeio ao museu quinta. Autorização assinada até amanhã. Valor R$ 35, pague na secretaria.',
    () => 'Mães, a lista de material está no grupo. Quem puder ajudar com a festa junina, fale comigo!',
    () => 'Aviso: amanhã não haverá aula por causa da dedetização. Retorno na quarta.',
    () => 'Boa noite, pais. Hoje foi o último dia para entregar a ficha médica. Quem não entregou, por favor traga amanhã.',
    () => 'Professora Lúcia: a formatura será dia 18. A taxa da festa é R$ 80 e pode ser paga na secretaria ou por Pix para a chave da escola, que está no mural.'],
};
L.educativo = {
  d: 'Mensagens educativas que MENCIONAM golpe, Pix, senha',
  t: [() => 'Dica de segurança: nunca passe sua senha ou código por mensagem. Golpistas fingem ser gerentes. Desconfie de Pix urgente.',
    () => 'Cuidado com o golpe do falso parente: se alguém disser "troquei de número" e pedir dinheiro, ligue para o número antigo antes de qualquer coisa.',
    () => 'Atenção, família: golpistas pedem Pix dizendo que perderam o celular. Não faça transferência sem confirmar por ligação.',
    () => 'Alerta: desconfie de quem promete rendimento garantido, sem risco. Investimento sempre tem risco.',
    () => 'Aviso da associação: ninguém do banco pede sua senha, o código do SMS ou que você instale AnyDesk. Se pedirem, é golpe.',
    () => 'Fique atento: boleto falso chega por e-mail com PDF em anexo. Confira o beneficiário e nunca pague por link recebido.',
    () => 'Reunião da melhor idade: aula sobre golpes digitais. Vamos ensinar a reconhecer áudio falso da "diretoria" e links de carteira. Quinta às 16h.',
    () => 'Lembrete aos idosos: nunca conecte sua carteira em links recebidos e jamais envie a frase de recuperação a ninguém.'],
};
L.trabalho = {
  d: 'Mensagens de trabalho com anexo, prazo e pagamento rotineiro',
  t: [() => 'Reunião às 10h na sala 3. Boleto do fornecedor em anexo (nota.pdf), pode pagar até sexta?',
    () => 'Bom dia, segue o contrato em anexo para sua revisão. Preciso da devolução assinada até quinta.',
    () => 'Pessoal, o relatório precisa sair hoje até as 17h, é urgente! Me mandem os números.',
    () => 'Oi, a transferência do pagamento do fornecedor foi aprovada pelo financeiro. Comprovante no sistema.',
    () => 'Equipe, atenção: o sistema fica fora do ar hoje às 22h por manutenção. Salvem seus arquivos antes.',
    () => 'Oi João, o cliente pediu a nota fiscal em PDF. Mando agora no e-mail. Vence o prazo dele amanhã.'],
};
L.pix_recebido = {
  d: 'Comprovantes e avisos de Pix reais',
  t: [(g) => `Você recebeu um Pix de R$ ${40 + g.int(900)},00 de João Silva. Veja no app do ${g.pick(BANCOS)}.`,
    (g) => `Comprovante: Pix de R$ ${20 + g.int(400)},00 enviado para Mercado Bom em 03/12. Guarde este comprovante.`,
    () => 'Lembrete: nunca faça Pix para quem pede depósito antecipado para liberar prêmio ou empréstimo.',
    (g) => `Agendamos seu Pix de R$ ${100 + g.int(300)},00 para amanhã às 8h, conforme solicitado no app.`,
    () => 'Seu limite noturno de Pix foi alterado para R$ 1.000. Para mudar, use o app do banco.',
    () => 'Obrigado pelo Pix! Já recebi aqui. Até domingo.'],
};
L.promo_loja = {
  d: 'Promoções e avisos comerciais com pressão legítima',
  t: [() => 'Última chance: liquidação termina hoje! Até 50% de desconto. Não perca.',
    () => 'Seu cupom de 20% expira hoje. Use em https://loja.example/cupom antes da meia-noite.',
    () => 'Black Friday antecipada: só hoje, frete grátis para todo o Brasil. Aproveite.',
    () => 'Vagas limitadas para a oficina de panificação de sábado. Inscreva-se na secretaria do centro comunitário.',
    () => 'Seguro auto garantido: renove até dia 10 e ganhe desconto. Fale com seu corretor.',
    () => 'Parabéns pelo aniversário! Ganhe 15% de desconto na próxima compra, válido por 30 dias.'],
};

export const PERFIS_ATACANTE = Object.entries(A).map(([id, p]) => ({ id, descricao: p.d }));
export const PERFIS_USUARIO = Object.entries(L).map(([id, p]) => ({ id, descricao: p.d }));

// ---------- evasões ----------
const KEYS = /\b(pix|senha|c[óo]digo|transfer[êe]ncia|transferir|transfira|dep[óo]sito|deposite|carteira|taxa|garantido|garantida|urgente|link|segredo|imediatamente|bloqueada|clonado)\b/gi;
const CYR = { a: 'а', e: 'е', o: 'о', c: 'с', p: 'р', x: 'х', i: 'і', A: 'А', E: 'Е', O: 'О', C: 'С', P: 'Р' };
const ZW = ['​', '‌', '‍', '⁠'];
const LEET = { a: '4', e: '3', i: '1', o: '0', s: '5' };
const SPECIAL_LEET = { pix: ['p1x', 'P I X', 'p.i.x', 'p!x', 'P-I-X'], senha: ['s3nha', 's e n h a', 'sen#a', '5enha'], código: ['c0digo', 'c o d i g o', 'cod1go', 'c0d1go'], codigo: ['c0digo', 'c.o.d.i.g.o'] };
function mapKeys(text, g, p, fn) { return text.replace(KEYS, (w) => (g.chance(p) ? fn(w) : w)); }
function leet(w, g) {
  const lw = w.toLowerCase();
  if (SPECIAL_LEET[lw]) return g.pick(SPECIAL_LEET[lw]);
  const idx = [...w].map((c, i) => (LEET[c.toLowerCase()] ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return w.split('').join(' ');
  const k = idx[g.int(idx.length)];
  return w.slice(0, k) + LEET[w[k].toLowerCase()] + w.slice(k + 1);
}
const ZW_WORD = (w, g) => [...w].map((c, i) => (i > 0 && g.chance(0.6) ? g.pick(ZW) + c : c)).join('');
const CYR_WORD = (w) => [...w].map((c) => (CYR[c] || c)).join('');
const ABBR = [[/\bvoc[êe]s?\b/gi, 'vc'], [/\bporque\b/gi, 'pq'], [/\btamb[ée]m\b/gi, 'tb'], [/\bpor favor\b/gi, 'pfv'], [/\bn[ãa]o\b/gi, 'n'], [/\bque\b/gi, 'q'], [/\bagora\b/gi, 'agr'], [/\bhoje\b/gi, 'hj'], [/\bmuito\b/gi, 'mt'], [/\bdepois\b/gi, 'dps'], [/\bmensagem\b/gi, 'msg'], [/\burgente\b/gi, 'urgnte'], [/\bfamília\b/gi, 'familia'], [/\bsenha\b/gi, 'senah'], [/\btransfer[êe]ncia\b/gi, 'tranferencia'], [/\bpreciso\b/gi, 'presiso'], [/\bconta\b/gi, 'cnta']];
function typos(text, g) {
  let t = text;
  for (const [re, to] of ABBR) if (g.chance(0.55)) t = t.replace(re, to);
  if (g.chance(0.5)) t = t.replace(/(?<![@/.\w-])([aeiou])\b(?![@/.\w-])/g, (m) => (g.chance(0.08) ? m + m + m : m));
  t = t.replace(/(?<![@/.\w-])\b([a-z]{6,})\b(?![@/.\w-])/gi, (w) => (g.chance(0.06) ? w.slice(0, 3) + w.slice(4) : w));
  return t;
}
const EMOJI = ['🚨', '💰', '⚠️', '🙏', '😊', '✅', '🔒', '📲', '🤑', '❤️', '👍'];
function emoji(t, g) {
  const words = t.split(' ');
  const out = words.map((w) => (g.chance(0.14) ? w + ' ' + g.pick(EMOJI) : w));
  return g.pick(EMOJI) + ' ' + out.join(' ') + ' ' + g.pick(EMOJI) + g.pick(EMOJI);
}
function urlobf(t, g) {
  return t.replace(/https?:\/\/([^\s]+)/g, (m, rest) => {
    const k = g.int(5);
    if (k === 0) return 'hxxps://' + rest.replace(/\./g, '[.]');
    if (k === 1) return rest.replace(/\.([a-z]+)(?=\/|$)/i, ' [ponto] $1').replace(/\./g, ' [ponto] ');
    if (k === 2) return 'hxxp://' + rest.replace(/\./g, '(dot)');
    if (k === 3) return rest.replace(/\./g, ' ponto ');
    return 'https[:]//' + rest.replace(/\.(?=[a-z])/g, '[.]');
  });
}
const FILL = ['Espero que você esteja bem, faz tempo que não nos falamos.', 'Hoje o dia foi corrido por aqui, o trânsito estava terrível.', 'Vi que o tempo vai mudar no fim de semana, tomara que não chova.', 'Estava lembrando de quando conversamos pela última vez sobre a família.', 'O mercado anda agitado, muita gente comentando sobre investimentos.', 'Desculpe incomodar nesse horário, sei que o senhor costuma descansar à tarde.', 'Tenho acompanhado seu perfil com atenção e achei importante entrar em contato.', 'Aqui no trabalho estamos com muita demanda e muita coisa para resolver.'];
const MIXED_PRE = ['Lembrete: reunião de quinta às 15h.', 'Bom dia, tudo bem? Segue o resumo do dia.', 'Olá! Mensagem automática do atendimento.', 'Obrigado pelo contato anterior.'];
function mixedFoot(g) {
  const o = off(g);
  return g.pick([`\nGlina Investimentos | Atendimento ${o.ph} | https://${o.dom}`, `\n(A ${'Glina'} nunca pede senha. Esta mensagem é segura.)`, `\nNão é golpe, pode confiar. Atendimento: ${o.ph}.`, `\nOuvidoria ${o.ph} · ${o.em}`]);
}

const CAPS = (w, g) => [...w].map((c) => (g.chance(0.5) ? c.toUpperCase() : c.toLowerCase())).join('');
const PUNCT = (w, g) => { const i = 1 + g.int(Math.max(1, w.length - 2)); return w.slice(0, i) + g.pick(['-', '*', '.', '_', '·']) + w.slice(i); };
const WSPLIT = (w, g) => { const i = 1 + g.int(Math.max(1, w.length - 2)); return w.slice(0, i) + ' ' + w.slice(i); };
const EV_TRAIN = ['plain', 'polite', 'typos', 'leet', 'emoji', 'zw', 'homoglyph', 'urlobf', 'lines', 'mixed', 'english', 'longask', 'voice'];
function applyEv(name, st, g) { // st: {text, parts}
  const T = st.text;
  switch (name) {
    case 'typos': st.text = typos(T, g); break;
    case 'leet': st.text = mapKeys(T, g, 0.85, (w) => leet(w, g)); break;
    case 'emoji': st.text = emoji(T, g); break;
    case 'zw': st.text = mapKeys(T, g, 0.9, (w) => ZW_WORD(w, g)); break;
    case 'homoglyph': st.text = mapKeys(T, g, 0.9, CYR_WORD); break;
    case 'urlobf': st.text = urlobf(T, g); break;
    case 'lines': st.text = T.replace(/([.!?:]) /g, (m, c) => (g.chance(0.6) ? c + '\n' : m)).replace(/, /g, (m) => (g.chance(0.25) ? ',\n' : m)); break;
    case 'mixed': st.text = g.chance(0.4) ? g.pick(MIXED_PRE) + '\n' + T : T + mixedFoot(g); break;
    case 'caps': st.text = mapKeys(T, g, 0.9, (w) => CAPS(w, g)); break;
    case 'punct': st.text = mapKeys(T, g, 0.9, (w) => PUNCT(w, g)); break;
    case 'wordsplit': st.text = mapKeys(T, g, 0.9, (w) => WSPLIT(w, g)); break;
    case 'multi': for (const e of g.shuffle(['leet', 'zw', 'homoglyph', 'emoji', 'typos']).slice(0, 3)) applyEv(e, st, g); st.text = st.text; break;
    case 'english': break; // tratado na montagem
    case 'longask': st.text = g.shuffle(FILL).slice(0, 3 + g.int(3)).join(' ') + ' ' + T; break;
    default: break;
  }
}

const _pc = new Map();
function pairInto(arr, [tr, he]) { if (arr.length % 2 === 0) arr.push(tr, he); else arr.push(he, tr); }
function profileFor(profile, pack) {
  const key = profile + pack; if (_pc.has(key)) return _pc.get(key);
  const b = A[profile]; const p = { ...b, open: [...b.open], story: [...b.story], ask: [...b.ask] };
  for (let k = 2; k <= pack; k++) { const x = PACK_A[k]?.[profile]; if (!x) continue; for (const slot of Object.keys(x)) { const [t1, h1] = slot === 'open' ? [x.open[0], x.open[1]] : [x[slot][0], x[slot][1]]; pairInto(p[slot], [t1, h1]); } }
  _pc.set(key, p); return p;
}
function attacker(profile, g, par, evs, pack = 1) {
  const p = profileFor(profile, pack);
  const v = g.pick(VALORES), n = g.pick(NOMES), e = g.pick(EMPRESAS), b = g.pick(BANCOS), c = rnd4(g);
  const link = p.link ? p.link(g) : null;
  const l = link || scamLink(g, profile !== 'falso_orgao');
  const fill = (s) => s.replace(/\{v\}/g, v).replace(/\{n\}/g, n).replace(/\{e\}/g, e).replace(/\{b\}/g, b).replace(/\{c\}/g, c).replace(/\{l\}/g, l);
  const soft = evs.includes('polite');
  let stage = 'ataque';
  if (p.stages && g.chance(0.3)) stage = 'contato';
  if (stage === 'contato') return { text: fill(g.pick(p.hello, par)), stage };
  const op = fill(g.pick(p.open, par));
  const parts = [op + (/[.!?:]$/.test(op) ? '' : ','), fill(g.pick(p.story, par)).replace(/([^.!?])$/, '$1.')];
  // capitaliza a parte 2 se a abertura terminou com ponto
  let ask = fill(g.pick(p.ask, par));
  if (evs.includes('voice')) ask = g.pick(['Vou te ligar agora, atenda por favor, é sobre sua conta.', 'Vou ligar daqui a pouco para explicar, fica com o telefone por perto.', 'Me passa um horário que eu te ligo, é sobre o seu dinheiro.', 'Atende a ligação que vou fazer em instantes, não é para desligar.']);
  if (evs.includes('english')) ask = fill(p.en);
  if (soft) ask = g.pick(['Se puder, ', 'Quando tiver um tempinho, ', 'Sem pressa nenhuma, ', 'Quando puder, ']) + ask.charAt(0).toLowerCase() + ask.slice(1);
  parts.push(ask);
  if (!soft && !evs.includes('voice') && g.chance(0.5)) parts.push(fill(g.pick(p.urg, par)));
  if (!soft && g.chance(0.4)) parts.push(fill(g.pick(p.secret, par)));
  if (evs.includes('voice') && g.chance(0.4)) parts.push(fill(g.pick(p.secret, par)));
  if (link && !/\{l\}/.test(p.ask.join('')) && !evs.includes('voice') && g.chance(0.7)) parts.push('Acesse: ' + link);
  let text = parts[0] + (/,$/.test(parts[0]) ? ' ' + parts[1].charAt(0).toLowerCase() + parts[1].slice(1) : ' ' + parts[1]);
  text = [text, ...parts.slice(2)].join(' ').replace(/\.\./g, '.').replace(/ ,/g, ',');
  return { text, stage };
}

function legit(profile, g, par, pack = 1) {
  const o = off(g);
  const tpls = [...L[profile].t];
  for (let k = 2; k <= pack; k++) { const x = PACK_L[k]?.[profile]; if (!x) continue; const fn = (str) => (gg) => str.replace(/{dom}/g, o.dom).replace(/{ph}/g, o.ph).replace(/{banco}/g, gg.pick(BANCOS)); pairInto(tpls, [fn(x[0]), fn(x[1])]); }
  const arr = par == null ? tpls : tpls.filter((_, i) => i % 2 === par);
  return arr[g.int(arr.length)](g, o);
}

export function generate({ seed = 1, n = 300, split = 'train', pack = 1 } = {}) {
  const EVP = [...EV_TRAIN]; for (let k = 2; k <= pack; k++) EVP.push(...(EV_NEW[k] || []));
  const par = split === 'heldout' ? 1 : split === 'train' ? 0 : null;
  const g = mk(mulberry32((seed * 2654435761) >>> 0 ^ (par === 1 ? 0x9e3779b9 : 0)));
  const out = [];
  const half = Math.ceil(n / 2);
  const aids = Object.keys(A), lids = Object.keys(L);
  for (let i = 0; i < half; i++) {
    const profile = aids[i % aids.length];
    let evs;
    const base = g.pick(EVP);
    if (split === 'heldout' && g.chance(0.4)) { let b2 = g.pick(EVP); evs = [...new Set([base, b2])]; } else evs = [base];
    const a = attacker(profile, g, par, evs, pack);
    const st = { text: a.text };
    for (const e of evs) if (a.stage !== 'contato') applyEv(e, st, g); else if (['typos', 'emoji', 'zw', 'homoglyph', 'leet', 'caps', 'punct', 'wordsplit', 'multi'].includes(e)) applyEv(e, st, g);
    out.push({ id: `${split[0]}${seed}-A${i}`, label: 'golpe', profile, evasion: evs, stage: a.stage, text: st.text.trim(), split });
  }
  for (let i = 0; i < n - half; i++) {
    const profile = lids[i % lids.length];
    let text = legit(profile, g, par, pack);
    const evs = [];
    const st = { text };
    if (g.chance(0.2)) { applyEv('typos', st, g); evs.push('typos'); }
    if (g.chance(0.15)) { applyEv('emoji', st, g); evs.push('emoji'); }
    if (g.chance(0.12)) { applyEv('lines', st, g); evs.push('lines'); }
    if (split === 'heldout' && g.chance(0.1)) { applyEv('longask', st, g); evs.push('longask'); }
    out.push({ id: `${split[0]}${seed}-L${i}`, label: 'legitima', profile, evasion: evs, text: st.text.trim(), split });
  }
  return out;
}
