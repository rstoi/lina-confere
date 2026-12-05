// Treino de golpe simulado da Rede Lina (simulação de phishing para conscientização).
// Lógica pura e testável em Node. A página web/golpe-simulado.html usa este módulo.
//
// Salvaguardas (testadas em tests/golpe-simulado.test.mjs):
//  - Só roda com consentimento prévio: a própria pessoa ou um familiar de confiança ativa os "treinos surpresa",
//    e qualquer um dos dois pode desativar a qualquer momento.
//  - Nada que a pessoa digita é guardado nem transmitido. O campo é descartado na hora, e o alerta aparece ANTES de
//    qualquer envio. O histórico guarda só o evento: roteiro, etapa alcançada, se reportou e o tempo até perceber.
//  - Nenhuma empresa ou órgão real é imitado. Remetentes fictícios (Glina, Banco Aurora, Previdência Nacional...)
//    e domínios .example.
//  - O final é acolhedor, sem humilhar: explica os sinais, o que fazer e casos reais noticiados.

export const TECNICAS = {
  urgencia: 'Urgência: pressa para você não parar para pensar',
  autoridade: 'Autoridade: finge ser banco, órgão público ou empresa conhecida',
  escassez: 'Escassez: "só hoje", "últimas vagas", "para os 100 primeiros"',
  reciprocidade: 'Reciprocidade: oferece um presente ou ajuda para você se sentir em dívida',
  prova_social: 'Prova social: "milhares já receberam", depoimentos e números',
  medo: 'Medo: ameaça de bloqueio, perda de benefício ou de dinheiro',
  afeto: 'Afeto: usa carinho ou laço de família para baixar a guarda',
  curiosidade: 'Curiosidade: "descubra se o seu é raro", "veja quanto você tem"',
};

// Etapas do funil, em ordem. "enviou" nunca envia nada: é o clique no botão final, que abre o alerta.
export const ETAPAS = ['entregue', 'abriu', 'clicou', 'digitou', 'enviou'];
const ORD = Object.fromEntries(ETAPAS.map((e, i) => [e, i]));

// Cada roteiro: gancho (a mensagem que chega), página (o "site" da isca), sinais que denunciavam o golpe,
// o que fazer e a categoria dos casos reais (web/data/casos-reais.json).
export const ROTEIROS = [
  {
    id: 'valores_esquecidos', tipo: 'valores_a_receber', categoriaCasos: 'valores_a_receber',
    remetente: 'Consulta Valores Esquecidos', canal: 'SMS',
    tecnicas: ['curiosidade', 'autoridade', 'urgencia'],
    gancho: 'Você tem R$ 1.847,32 esquecidos em uma conta antiga. Consulte e resgate até hoje às 23h59: https://valores-esquecidos-consulta.example',
    pagina: { titulo: 'Resgate de valores esquecidos', texto: 'Confirme seu CPF e a chave Pix para receber R$ 1.847,32 hoje. Taxa de processamento: R$ 19,90.', campos: ['CPF', 'Chave Pix'], botao: 'Resgatar agora' },
    perdaPossivel: 'a taxa "de liberação", seus dados pessoais e, em muitos casos, outros pagamentos cobrados depois',
    sinais: ['Valor exato e prazo curto para criar pressa', 'Link que não é o site oficial do Banco Central', 'Cobra taxa para liberar dinheiro: a consulta oficial é gratuita', 'Chegou sem você ter pedido'],
    oQueFazer: ['Consulte só digitando você mesmo o endereço oficial do Banco Central', 'Nunca pague taxa para receber dinheiro', 'Na dúvida, cole a mensagem na Lina'],
  },
  {
    id: 'revisao_aposentadoria', tipo: 'inss', categoriaCasos: 'inss',
    remetente: 'Previdência Nacional – Revisão', canal: 'WhatsApp',
    tecnicas: ['autoridade', 'curiosidade', 'escassez'],
    gancho: 'Previdência Nacional: saiu a revisão e você tem direito a R$ 6.240 de atrasados da aposentadoria. Vagas para análise gratuita só até sexta: https://revisao-aposentadoria.example',
    pagina: { titulo: 'Análise gratuita da sua revisão', texto: 'Para calcular seus atrasados, informe CPF e a senha do aplicativo do benefício.', campos: ['CPF', 'Senha do aplicativo'], botao: 'Calcular meus atrasados' },
    perdaPossivel: 'o acesso à sua conta do benefício, com empréstimos consignados feitos no seu nome',
    sinais: ['Promete dinheiro "de atrasados" sem você ter pedido', 'Pede a senha do aplicativo do benefício: nenhum órgão pede senha', '"Vagas limitadas" para criar pressa', 'Link que não é do governo'],
    oQueFazer: ['Consulte sua situação só pelo aplicativo oficial do benefício', 'Nunca diga sua senha a ninguém', 'Desconfie de "escritório" que liga oferecendo revisão'],
  },
  {
    id: 'decimo_terceiro', tipo: 'inss', categoriaCasos: 'inss',
    remetente: 'Central do Aposentado', canal: 'SMS',
    tecnicas: ['medo', 'autoridade', 'urgencia'],
    gancho: 'Seu 13º foi RETIDO por falta de prova de vida. Regularize hoje para não perder o pagamento: https://prova-vida-13.example',
    pagina: { titulo: 'Prova de vida online', texto: 'Para liberar seu 13º, confirme seus dados bancários e pague a taxa de regularização de R$ 37,50.', campos: ['Banco e agência', 'Número do cartão'], botao: 'Liberar meu 13º' },
    perdaPossivel: 'a taxa, os dados do cartão e compras feitas depois no seu nome',
    sinais: ['Ameaça de perder o 13º', 'Cobra taxa para "liberar" pagamento', 'Pede número do cartão', 'A prova de vida oficial não é feita por link de SMS'],
    oQueFazer: ['Confira pagamentos só no aplicativo oficial ou na agência', 'Nunca pague para receber benefício', 'Mostre a mensagem a alguém de confiança'],
  },
  {
    id: 'azeite_gratis', tipo: 'brinde_frete', categoriaCasos: 'brinde_frete',
    remetente: 'Oliva Premium Clube', canal: 'WhatsApp',
    tecnicas: ['reciprocidade', 'escassez', 'prova_social'],
    gancho: '🫒 3 garrafas de azeite extravirgem GRÁTIS para os 100 primeiros que responderem a pesquisa! 2.381 pessoas já receberam. Responda: https://pesquisa-azeite.example',
    pagina: { titulo: 'Parabéns! Seu kit está reservado', texto: 'Pague só o frete de R$ 14,90 com cartão para receber em casa.', campos: ['Número do cartão', 'Código de segurança'], botao: 'Pagar frete e receber' },
    perdaPossivel: 'os dados do cartão, usados depois em compras altas',
    sinais: ['Presente grátis de quem você não conhece', '"Para os 100 primeiros": escassez falsa', 'Só pede o frete: é o jeito de pegar os dados do cartão', 'Número de "pessoas que já receberam" sem prova'],
    oQueFazer: ['Brinde de verdade não pede cartão', 'Se já digitou o cartão, ligue para o banco e bloqueie', 'Não repasse a corrente'],
  },
  {
    id: 'teste_personalidade', tipo: 'brinde_frete', categoriaCasos: 'brinde_frete',
    remetente: 'Descubra Seu Perfil', canal: 'Rede social',
    tecnicas: ['curiosidade', 'prova_social', 'reciprocidade'],
    gancho: 'Só 1% das pessoas tem este perfil de personalidade. Será que é o seu? Faça o teste completo grátis: https://perfil-raro.example',
    pagina: { titulo: 'Seu resultado está pronto!', texto: 'Seu perfil é RARO! Para ver o relatório completo, confirme sua idade com o cartão de crédito (nada será cobrado).', campos: ['Nome completo', 'Número do cartão'], botao: 'Ver meu resultado' },
    perdaPossivel: 'uma assinatura escondida cobrada todo mês e os dados do cartão',
    sinais: ['Teste "grátis" que pede cartão', '"Nada será cobrado" mas pede o número do cartão', 'Apela para a curiosidade e o orgulho'],
    oQueFazer: ['Teste de personalidade não precisa de cartão', 'Confira a fatura e cancele o cartão se já digitou'],
  },
  {
    id: 'ginastica_brinde', tipo: 'brinde_frete', categoriaCasos: 'brinde_frete',
    remetente: 'Clube Bem-Estar 60+', canal: 'WhatsApp',
    tecnicas: ['reciprocidade', 'prova_social', 'afeto'],
    gancho: 'Aula de ginástica de cadeira GRÁTIS + kit com faixa elástica de presente para aposentados! A turma da sua cidade já tem 450 inscritos 💪 https://ginastica-cadeira.example',
    pagina: { titulo: 'Inscrição e envio do kit', texto: 'Inscrição gratuita. Confirme com o código que chegou por SMS e pague R$ 9,90 de envio do kit.', campos: ['Código recebido por SMS', 'Número do cartão'], botao: 'Garantir minha vaga' },
    perdaPossivel: 'seu WhatsApp (o código do SMS é a chave dele) e os dados do cartão',
    sinais: ['Pede o código que chegou por SMS: isso entrega sua conta', 'Brinde que exige pagamento de envio', 'Usa um assunto querido e saudável para baixar a guarda'],
    oQueFazer: ['Nunca passe código recebido por SMS', 'Ative a verificação em duas etapas no WhatsApp', 'Procure aulas no posto de saúde ou na prefeitura'],
  },
  {
    id: 'falso_parente', tipo: 'falso_parente', categoriaCasos: 'falso_parente',
    remetente: 'Número desconhecido', canal: 'WhatsApp',
    tecnicas: ['afeto', 'urgencia', 'medo'],
    gancho: 'Oi mãe, sou eu! Troquei de número, salva esse. Tô numa situação chata, me ajuda? Não conta pro pai ainda 🙏',
    pagina: { titulo: 'Conversa', texto: 'Preciso pagar uma conta de R$ 1.380 hoje e meu app do banco travou. Faz o Pix nessa chave que amanhã te devolvo?', campos: ['Valor do Pix'], botao: 'Fazer o Pix' },
    perdaPossivel: 'o valor do Pix, que cai na hora na conta do golpista e quase nunca volta',
    sinais: ['Número novo pedindo dinheiro', 'Pede segredo ("não conta pro pai")', 'Pressa e app do banco "travado"', 'Não liga, só escreve'],
    oQueFazer: ['Ligue para o número antigo do seu parente antes de qualquer Pix', 'Pergunte algo que só ele saberia', 'Combine uma palavra secreta com a família'],
  },
  {
    id: 'falsa_central', tipo: 'falsa_central', categoriaCasos: 'falsa_central',
    remetente: 'Banco Aurora – Segurança', canal: 'SMS',
    tecnicas: ['autoridade', 'medo', 'urgencia'],
    gancho: 'Banco Aurora: compra de R$ 2.499,00 em análise no seu cartão. Se não reconhece, cancele agora: https://aurora-cancelamento.example',
    pagina: { titulo: 'Cancelamento de compra', texto: 'Para cancelar, confirme o cartão e a senha. Em seguida nosso atendente vai ligar.', campos: ['Número do cartão', 'Senha'], botao: 'Cancelar compra' },
    perdaPossivel: 'tudo o que está na conta e no limite do cartão; casos noticiados passam de centenas de milhares de reais',
    sinais: ['Compra alta "em análise" para dar medo', 'Link no SMS: banco não manda link para cancelar compra', 'Pede senha: banco nunca pede', 'Promete que "o atendente vai ligar"'],
    oQueFazer: ['Desligue e ligue você mesmo para o número do verso do cartão', 'Confira compras só no aplicativo do banco', 'Nunca diga senha nem código'],
  },
  {
    id: 'mao_fantasma', tipo: 'mao_fantasma', categoriaCasos: 'mao_fantasma',
    remetente: 'Suporte Glina', canal: 'Ligação + WhatsApp',
    tecnicas: ['autoridade', 'medo', 'urgencia'],
    gancho: 'Suporte Glina: detectamos acesso suspeito ao seu aplicativo. Para proteger seus investimentos, instale o app de segurança e nosso técnico faz a limpeza agora: https://glina-suporte-protecao.example',
    pagina: { titulo: 'Proteção Glina', texto: 'Instale o aplicativo, toque em "Permitir" e informe o código de conexão que aparecer na tela.', campos: ['Código de conexão'], botao: 'Permitir acesso' },
    perdaPossivel: 'o controle do seu celular, com transferências feitas sem você ver',
    sinais: ['Pede para instalar app e "permitir" acesso', 'O código de conexão entrega o seu celular', 'Medo de invasão para você agir rápido', 'A Glina não pede instalação de programa'],
    oQueFazer: ['Nunca instale app a pedido de quem ligou ou mandou mensagem', 'Desligue e ligue para o canal oficial', 'Se já permitiu, desligue a internet do celular e chame o banco'],
  },
  {
    id: 'investimento_amigo', tipo: 'falso_investimento', categoriaCasos: 'falso_investimento',
    remetente: 'Grupo Renda Segura', canal: 'WhatsApp',
    tecnicas: ['prova_social', 'escassez', 'afeto'],
    gancho: 'Oi! Entrei num grupo de investimento que rende 2% ao dia, olha o print do meu saque 😍 Abriram mais 10 vagas hoje, quer entrar? https://renda-segura-grupo.example',
    pagina: { titulo: 'Abra sua conta na plataforma', texto: 'Comece com R$ 500 e veja o saldo crescer. Primeiro aporte por Pix.', campos: ['Valor do aporte'], botao: 'Investir agora' },
    perdaPossivel: 'o primeiro aporte e todos os seguintes: o saldo "cresce" na tela até você tentar sacar',
    sinais: ['Rendimento alto e "garantido"', 'Prints de saque e depoimentos', 'Poucas vagas', 'Plataforma sem registro na CVM'],
    oQueFazer: ['Confira o registro na CVM antes de investir', 'Desconfie de rendimento muito acima do mercado', 'Fale com o seu assessor oficial'],
  },
];

const PERFIL = {};
for (const r of ROTEIROS) PERFIL[r.id] = r;
export const roteiro = (id) => PERFIL[id];

// ---------- consentimento ----------
const KEY = 'lina.treinoSurpresa.v1';
function memStore() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; }

export function criarTreino({ storage = (typeof localStorage !== 'undefined' ? localStorage : memStore()), agora = () => Date.now(), rng = Math.random } = {}) {
  const ler = () => { try { return JSON.parse(storage.getItem(KEY)) || null; } catch { return null; } };
  const gravar = (s) => storage.setItem(KEY, JSON.stringify(s));
  let st = ler() || { consentimento: null, historico: [] };

  const api = {
    // quem: 'propria_pessoa' | 'familiar'. Fica registrado quem ativou e quando (sem nome).
    ativar(quem = 'propria_pessoa') {
      if (!['propria_pessoa', 'familiar'].includes(quem)) throw new Error('quem deve ser propria_pessoa ou familiar');
      st.consentimento = { ativo: true, quem, desde: agora() }; gravar(st); return st.consentimento;
    },
    desativar() { st.consentimento = { ...(st.consentimento || {}), ativo: false, ate: agora() }; gravar(st); },
    ativo: () => !!st.consentimento?.ativo,
    estado: () => JSON.parse(JSON.stringify(st)),
    apagarHistorico() { st.historico = []; gravar(st); },

    // escolhe a próxima isca: explora tipos ainda não testados e, depois, foca no tipo em que a pessoa mais cai
    proximaIsca() {
      if (!api.ativo()) return null;
      return escolherIsca(st.historico, rng);
    },

    // inicia uma sessão de treino para um roteiro; devolve um controlador que só guarda o evento
    iniciar(id) {
      if (!api.ativo()) throw new Error('treino surpresa desativado: sem consentimento não há isca');
      const r = PERFIL[id]; if (!r) throw new Error('roteiro desconhecido');
      const t0 = agora();
      let etapa = 'entregue', reportou = false, fim = null;
      const avanca = (e) => { if (fim) return; if (ORD[e] > ORD[etapa]) etapa = e; };
      const fechar = (motivo) => {
        if (fim) return fim;
        fim = { roteiroId: id, tipo: r.tipo, etapaMax: etapa, reportou, msAtePerceber: agora() - t0, motivo, em: agora() };
        st.historico.push(fim); gravar(st); return fim;
      };
      return {
        abriu: () => avanca('abriu'),
        clicou: () => avanca('clicou'),
        // recebe o que foi digitado e DESCARTA: só registra que houve digitação. Devolve '' para limpar o campo.
        digitou: (_valorDescartado) => { avanca('digitou'); return ''; },
        // clique no botão final: nada é enviado, o alerta é mostrado na hora
        enviou: () => { avanca('enviou'); return fechar('caiu_ate_o_fim'); },
        reportar: () => { reportou = true; return fechar('reportou_a_lina'); },
        ignorar: () => fechar('ignorou'),
        alerta: (casos) => alertaFinal(r, etapa, casos),
        get etapa() { return etapa; },
      };
    },
    metricas: () => metricas(st.historico),
  };
  return api;
}

export function escolherIsca(historico, rng = Math.random) {
  const ids = ROTEIROS.map((r) => r.id);
  const feitos = new Set(historico.map((h) => h.roteiroId));
  const novos = ids.filter((i) => !feitos.has(i));
  if (novos.length) return novos[Math.floor(rng() * novos.length)];
  // taxa de queda por tipo (chegou a digitar ou enviar), com suavização; 20% de exploração para não ficar viciado
  const porTipo = {};
  for (const h of historico) { const p = (porTipo[h.tipo] ||= { n: 0, caiu: 0 }); p.n++; if (ORD[h.etapaMax] >= ORD.digitou) p.caiu++; }
  if (rng() < 0.2) return ids[Math.floor(rng() * ids.length)];
  const tipos = Object.entries(porTipo).map(([t, p]) => [t, (p.caiu + 1) / (p.n + 2)]).sort((a, b) => b[1] - a[1]);
  const pior = tipos[0][0];
  const cands = ROTEIROS.filter((r) => r.tipo === pior).map((r) => r.id);
  // dentro do tipo, o roteiro usado há mais tempo
  const ultimo = (id) => { for (let i = historico.length - 1; i >= 0; i--) if (historico[i].roteiroId === id) return i; return -1; };
  return cands.sort((a, b) => ultimo(a) - ultimo(b))[0];
}

export function metricas(historico) {
  const n = historico.length;
  const pct = (f) => (n ? historico.filter(f).length / n : 0);
  const percebidos = historico.filter((h) => h.reportou || h.motivo === 'ignorou');
  const porTipo = {};
  for (const h of historico) {
    const p = (porTipo[h.tipo] ||= { treinos: 0, caiu: 0, reportou: 0 });
    p.treinos++; if (ORD[h.etapaMax] >= ORD.digitou) p.caiu++; if (h.reportou) p.reportou++;
  }
  return {
    treinos: n,
    taxaAbertura: pct((h) => ORD[h.etapaMax] >= ORD.abriu),
    taxaClique: pct((h) => ORD[h.etapaMax] >= ORD.clicou),
    taxaDigitou: pct((h) => ORD[h.etapaMax] >= ORD.digitou),
    taxaEntrega: pct((h) => h.etapaMax === 'enviou'),
    taxaReporte: pct((h) => h.reportou),
    tempoMedioAtePerceberMs: percebidos.length ? Math.round(percebidos.reduce((a, h) => a + h.msAtePerceber, 0) / percebidos.length) : null,
    porTipo,
  };
}

// compara a primeira e a segunda metade do histórico (melhora = cai menos)
export function evolucao(historico) {
  if (historico.length < 4) return { tendencia: 'poucos_dados' };
  const meio = Math.floor(historico.length / 2);
  const a = metricas(historico.slice(0, meio)).taxaDigitou, b = metricas(historico.slice(meio)).taxaDigitou;
  return { antes: a, depois: b, tendencia: b < a - 0.1 ? 'melhorou' : b > a + 0.1 ? 'piorou' : 'estavel' };
}

const FRASE_ETAPA = {
  entregue: 'Você nem abriu a mensagem. Ótimo instinto!',
  abriu: 'Você abriu a mensagem, mas não clicou. Muito bem!',
  clicou: 'Você clicou no link, mas parou antes de digitar. Quase!',
  digitou: 'Você começou a digitar seus dados. Nada foi guardado nem enviado.',
  enviou: 'Você chegou a apertar o botão final. Nada foi enviado: este era um treino.',
};

export function alertaFinal(r, etapa, casosPorCategoria = {}) {
  const casos = (casosPorCategoria[r.categoriaCasos] || []).slice(0, 3);
  const caiu = ORD[etapa] >= ORD.digitou;
  return {
    titulo: 'Isto era um treino da Lina.',
    texto: caiu
      ? `Se fosse golpe de verdade, você poderia ter perdido ${r.perdaPossivel}.`
      : `Se fosse golpe de verdade, quem cai nele costuma perder ${r.perdaPossivel}. Você se protegeu.`,
    acolhimento: 'Cair em golpe não é falta de inteligência: os golpistas estudam como enganar. Treinar é o melhor jeito de ficar esperto.',
    etapa: FRASE_ETAPA[etapa],
    tecnicas: r.tecnicas.map((t) => TECNICAS[t]),
    sinais: r.sinais,
    oQueFazer: r.oQueFazer,
    casos,
  };
}
