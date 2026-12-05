// Lina Sempre Ativa — serviço em segundo plano (protótipo).
// Princípios: só age com consentimento; ícone sempre visível; tudo local; nada do que a pessoa
// navega é enviado para fora. Registra cada ação num log de transparência.
import { loadRegistry, verifyItem } from './lib/verifier.js';

let loaded = null;
async function ensureRegistry() {
  if (loaded && loaded.status === 'valido') return loaded;
  const [reg, pub] = await Promise.all([
    fetch(chrome.runtime.getURL('data/registry.json')).then((r) => r.json()),
    fetch(chrome.runtime.getURL('data/registry.pub')).then((r) => r.text()),
  ]);
  loaded = await loadRegistry(reg, pub.trim(), new Date());
  return loaded;
}

async function state() {
  const s = await chrome.storage.local.get({ consent: false, paused: false, log: [] });
  return s;
}
async function logAction(text) {
  const s = await state();
  s.log.unshift({ ts: new Date().toISOString(), text });
  await chrome.storage.local.set({ log: s.log.slice(0, 200) });
}

async function setBadge(tabId, verdict) {
  const map = { oficial: ['✔', '#1d7a46'], revogado: ['!', '#b3261e'], perigo: ['!', '#b3261e'], nao_reconhecido: ['', '#0f4c5c'], nao_confirmavel: ['?', '#9a5b00'] };
  const [text, color] = map[verdict] || ['', '#0f4c5c'];
  await chrome.action.setBadgeText({ tabId, text });
  await chrome.action.setBadgeBackgroundColor({ tabId, color });
}

async function check(urlStr) {
  const l = await ensureRegistry();
  const r = verifyItem(urlStr, l, new Date());
  const danger = r.verdict === 'revogado' || !!r.lookalikeOf;
  return { ...r, danger };
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  (async () => {
    const s = await state();
    if (!s.consent || s.paused) return reply({ off: true });
    if (msg.type === 'check-page' || msg.type === 'check-link') {
      const r = await check(msg.url);
      if (sender.tab?.id && msg.type === 'check-page') await setBadge(sender.tab.id, r.danger ? 'perigo' : r.verdict);
      if (r.danger) await logAction(`Avisei sobre ${new URL(msg.url).hostname}: ${r.explanation}`);
      return reply(r);
    }
    reply({});
  })();
  return true;
});

chrome.runtime.onInstalled.addListener(async () => {
  const s = await state();
  if (!s.consent) chrome.tabs.create({ url: chrome.runtime.getURL('onboarding.html') });
});
