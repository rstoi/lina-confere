document.getElementById('go').onclick = async () => {
  if (!document.getElementById('ok').checked) { document.getElementById('msg').textContent = 'Marque a caixa para confirmar que você quer ativar.'; return; }
  await chrome.storage.local.set({ consent: true, consentAt: new Date().toISOString(), paused: false, log: [{ ts: new Date().toISOString(), text: 'Proteção ativada com o seu consentimento.' }] });
  document.getElementById('msg').textContent = 'Pronto! A Lina está ativa. Você pode fechar esta aba.';
};
