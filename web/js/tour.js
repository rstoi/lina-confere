// Tour guiado (~40s) para quem avalia: percorre os casos principais sozinho, com legenda.
const STEPS = [
  { tab: 'confere', q: 'Oi mãe, troquei de número. Preciso pagar um boleto hoje, me faz um Pix de 2.300? Não conta pro pai.', cap: '1/7 · Golpe do falso parente: a Lina diz “Pare!” e explica o que fazer.' },
  { tab: 'confere', q: 'https://gIina-investimentos.example/login', cap: '2/7 · Domínio imitador (I maiúsculo no lugar do l): pego pelo registro oficial assinado.' },
  { tab: 'confere', q: 'GLN-4821', cap: '3/7 · Código de sessão falado pelo assessor real: consta no registro e está válido.' },
  { tab: 'assinar', tx: 6, cap: '4/7 · Antes de assinar: “essa carteira poderá gastar TODO o seu GLC” + simulação antes/depois.' },
  { tab: 'sobre', reg: 'adulterado', q2: 'https://glina-investimentos.example', cap: '5/7 · Registro adulterado: a Lina não dá selo nenhum — “não consigo confirmar”.' },
  { tab: 'lab', cap: '6/7 · Laboratório: 8 falhas invadidas na nossa cópia, corrigidas e provadas com testes.' },
  { tab: 'rede', rede: true, cap: '7/7 · Rede Lina: alertas por quórum, melhorias assinadas, treino e honeypot — com consentimento.' },
];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function bar(text) {
  let b = document.getElementById('tourBar');
  if (!b) { b = document.createElement('div'); b.id = 'tourBar'; b.setAttribute('role', 'status'); b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:50;background:#0b3a46;color:#fff;padding:12px 18px;border-radius:14px;box-shadow:0 6px 24px #0005;max-width:min(92vw,760px);font-weight:600;display:flex;gap:12px;align-items:center'; document.body.appendChild(b); }
  b.innerHTML = '<img src="img/lina-rosto.png" alt="" style="width:40px;height:40px;border-radius:50%;background:#f6efe6"><span></span><button type="button" style="margin-left:auto;font:inherit;border:0;border-radius:8px;padding:6px 10px;cursor:pointer">Parar</button>';
  b.querySelector('span').textContent = text; b.querySelector('button').onclick = () => { stop = true; b.remove(); };
}
let stop = false;
export async function runTour() {
  stop = false;
  const click = (sel) => document.querySelector(sel)?.click();
  for (const s of STEPS) {
    if (stop) return;
    bar(s.cap);
    document.querySelector(`.tabs button[data-tab="${s.tab}"]`)?.click();
    if (s.q) { const i = document.getElementById('confereInput'); i.value = s.q; document.getElementById('confereForm').requestSubmit(); }
    if (s.tx !== undefined) { const sel = document.getElementById('txSelect'); sel.value = String(s.tx); sel.dispatchEvent(new Event('change')); document.getElementById('txResult')?.scrollIntoView({ behavior: 'smooth' }); }
    if (s.reg) { const sel = document.getElementById('regMode'); if (sel) { sel.value = s.reg; sel.dispatchEvent(new Event('change')); await wait(400); document.querySelector('.tabs button[data-tab="confere"]').click(); const i = document.getElementById('confereInput'); i.value = s.q2; document.getElementById('confereForm').requestSubmit(); } }
    if (s.rede) { click('#netDemo1'); await wait(2500); document.getElementById('redeNet')?.scrollIntoView({ behavior: 'smooth' }); }
    await wait(5500);
    if (s.reg) { const sel = document.getElementById('regMode'); sel.value = 'valido'; sel.dispatchEvent(new Event('change')); }
  }
  if (!stop) { bar('Pronto! Agora é com você: cole qualquer mensagem na aba 1 ou explore as abas.'); await wait(5000); document.getElementById('tourBar')?.remove(); document.querySelector('.tabs button[data-tab="confere"]').click(); }
}
