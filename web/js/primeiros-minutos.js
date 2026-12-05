// Melhoria: "primeiros minutos" depois de um golpe. A Lina não recupera dinheiro, mas pode levar a pessoa, em ordem,
// aos canais oficiais que funcionam melhor quanto mais cedo forem usados (o MED 2.0 do Pix depende de ação rápida).
// Só endereços oficiais escritos aqui; nunca links vindos da mensagem.
export const PRIMEIROS_MINUTOS = [
  { quando: 'Pagou por Pix', passo: 'Abra o app do SEU banco e use o botão de contestação do Pix (Mecanismo Especial de Devolução). Quanto antes, maior a chance de o dinheiro ainda estar bloqueável. O prazo é de até 80 dias, mas o ideal é nos primeiros minutos.', canal: 'App do seu banco → Pix → Contestar / Fui vítima de golpe' },
  { quando: 'Passou senha, código ou deixou alguém mexer no celular', passo: 'Ligue para o número que está no verso do seu cartão e peça o bloqueio das contas e cartões. Troque as senhas de um aparelho seguro.', canal: 'Número oficial no verso do cartão ou no app' },
  { quando: 'Celular roubado, clonado ou com app estranho instalado', passo: 'Use o Celular Seguro do governo para bloquear linha, aparelho e apps de banco de uma vez.', canal: 'gov.br/celularseguro (app Celular Seguro)', url: 'https://www.gov.br/pt-br/apps/celular-seguro' },
  { quando: 'Golpe envolvendo aposentadoria ou INSS', passo: 'Confira e conteste descontos pelo Meu INSS ou pela central 135. O INSS não cobra taxa e não liga pedindo senha.', canal: 'Meu INSS (app/site) ou 135', url: 'https://meu.inss.gov.br' },
  { quando: 'Em qualquer caso', passo: 'Registre boletim de ocorrência (muitos estados aceitam pela internet). Guarde prints, números e comprovantes.', canal: 'Delegacia online do seu estado' },
  { quando: 'Pessoa idosa explorada financeiramente (inclusive por conhecido)', passo: 'Denuncie, de forma anônima se quiser.', canal: 'Disque 100 (Direitos Humanos)' },
];

export function htmlPrimeirosMinutos(esc = (s) => s) {
  return `<details class="primeiros-minutos"><summary><b>Já pagou, passou dados ou deixou mexer no celular? Primeiros minutos</b></summary>
    <ol class="steps">${PRIMEIROS_MINUTOS.map((p) => `<li><b>${esc(p.quando)}:</b> ${esc(p.passo)} <span class="small muted">(${p.url ? `<a href="${p.url}" target="_blank" rel="noopener">${esc(p.canal)}</a>` : esc(p.canal)})</span></li>`).join('')}</ol>
    <p class="small muted">A Lina não recupera dinheiro nem bloqueia o Pix: ela só mostra o caminho oficial mais rápido.</p></details>`;
}
