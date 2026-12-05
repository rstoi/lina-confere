async function render() {
  const s = await chrome.storage.local.get({ consent: false, paused: false, log: [] });
  document.getElementById('st').textContent = !s.consent ? 'desligada (sem consentimento)' : s.paused ? 'pausada' : 'ativa e protegendo';
  document.getElementById('pause').textContent = s.paused ? 'Retomar' : 'Pausar';
  const ul = document.getElementById('log'); ul.innerHTML = '';
  for (const l of s.log) { const li = document.createElement('li'); li.textContent = `${new Date(l.ts).toLocaleString('pt-BR')}: ${l.text}`; ul.appendChild(li); }
  if (!s.log.length) ul.innerHTML = '<li>Nada ainda.</li>';
}
document.getElementById('pause').onclick = async () => { const s = await chrome.storage.local.get({ paused: false, log: [] }); s.log.unshift({ ts: new Date().toISOString(), text: s.paused ? 'Proteção retomada por você.' : 'Proteção pausada por você.' }); await chrome.storage.local.set({ paused: !s.paused, log: s.log }); render(); };
document.getElementById('revoke').onclick = async () => { await chrome.storage.local.clear(); render(); };
if (!chrome.storage) document.body.textContent = 'Abra pela extensão.'; else render();
