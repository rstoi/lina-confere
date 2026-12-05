// Lina Sempre Ativa — script de página (protótipo). Não lê o conteúdo das suas conversas:
// só olha o endereço da página e o endereço dos links em que você clica.
(() => {
  const banner = (r, url) => {
    if (document.getElementById('lina-banner')) return;
    const d = document.createElement('div');
    d.id = 'lina-banner';
    d.setAttribute('role', 'alert');
    d.style.cssText = 'position:fixed;z-index:2147483647;left:12px;right:12px;top:12px;background:#fde7e5;border:3px solid #b3261e;border-radius:14px;padding:16px 18px;font:18px/1.45 system-ui,sans-serif;color:#1f1a16;box-shadow:0 6px 24px #0004';
    d.innerHTML = '<b style="color:#b3261e;font-size:20px">Pare! A Lina acha que este site imita um canal oficial.</b><br>';
    const p = document.createElement('span');
    p.textContent = (r.explanation || '') + (r.lookalikeOf ? ` Parece com: ${r.lookalikeOf}.` : '') + ' Não digite senha, não faça Pix e não conecte a carteira.';
    d.appendChild(p);
    const row = document.createElement('div'); row.style.marginTop = '10px';
    const back = document.createElement('button'); back.textContent = 'Sair deste site'; back.style.cssText = 'font:inherit;padding:8px 14px;border-radius:10px;border:0;background:#b3261e;color:#fff;margin-right:8px;cursor:pointer';
    back.onclick = () => history.length > 1 ? history.back() : (location.href = 'about:blank');
    const stay = document.createElement('button'); stay.textContent = 'Entendi o risco'; stay.style.cssText = 'font:inherit;padding:8px 14px;border-radius:10px;border:2px solid #b3261e;background:#fff;color:#b3261e;cursor:pointer';
    stay.onclick = () => d.remove();
    row.append(back, stay); d.appendChild(row);
    document.documentElement.appendChild(d);
  };

  chrome.runtime.sendMessage({ type: 'check-page', url: location.href }, (r) => { if (r && r.danger) banner(r, location.href); });

  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || !/^https?:/i.test(a.href)) return;
    if (a.dataset.linaOk) return;
    e.preventDefault();
    chrome.runtime.sendMessage({ type: 'check-link', url: a.href }, (r) => {
      if (r && r.danger) { banner(r, a.href); }
      else { a.dataset.linaOk = '1'; a.click(); }
    });
  }, true);
})();
