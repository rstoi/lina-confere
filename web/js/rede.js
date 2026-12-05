// Rede Lina — proteção colaborativa por consentimento (SIMULADA no navegador). Lógica pura, sem DOM.
// Navegador e Node. Dados 100% fictícios. Veja docs/REDE_LINA.md para modelo de ameaças e limites.
import { verifyEd25519, signEd25519, generateKeypair, sha256Hex, canonicalJSON } from './ed25519.js';

export const PUBLIC_SALT = 'lina-rede-v1/sal-publico'; // sal público da rede (não é segredo: só separa domínios de hash)
const DAY = 86400000;

// ---------- utilitários ----------
export const fold = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

/** Normaliza o valor por tipo antes do hash (mesmo golpe, mesma impressão digital). */
export function normalizeValue(kind, value) {
  let v = String(value ?? '').trim();
  if (kind === 'url') {
    v = v.toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').split(/[?#]/)[0].replace(/\/+$/, '');
  } else if (kind === 'wallet') {
    v = /^0x/i.test(v) ? v.toLowerCase() : v;
  } else if (kind === 'phone') {
    v = v.replace(/\D/g, '').replace(/^0+/, ''); if (v.length > 11 && v.startsWith('55')) v = v.slice(2);
  } else { v = fold(v).replace(/\s+/g, ' '); }
  return v;
}
/** SHA-256 hex de sal+tipo+valor normalizado. O valor bruto nunca sai do aparelho. */
export async function hashValue(kind, value) { return sha256Hex(`${PUBLIC_SALT}|${kind}|${normalizeValue(kind, value)}`); }

// ---------- Peer ----------
const DEFAULT_CONSENT = { shareIndicators: false, receiveAlerts: false, protectionActive: false, guardians: [] };
export function createPeer({ id, name, profile = 'idoso', consent = {} } = {}) {
  if (!id) throw new Error('peer precisa de id');
  const peer = {
    id, name: name || id, profile,
    consent: { ...DEFAULT_CONSENT, ...consent, guardians: [...(consent.guardians || [])] },
    transparencyLog: [], paused: false, revoked: false,
    store: { byHash: new Map(), feedback: [], ngramsSent: 0 }, // só o que a pessoa permitiu guardar
    skills: new Map(), signalWeights: {}, _pending: [], _seen: new Set(), _network: null,
  };
  let secret = null;
  peer.ready = generateKeypair().then((k) => { secret = k.secretHex; peer.publicKey = k.publicHex; return peer; });
  peer.log = (text) => { peer.transparencyLog.push({ ts: new Date().toISOString(), text }); };
  peer.sign = async (msg) => { await peer.ready; return signEd25519(msg, secret); };
  peer.active = () => !peer.paused && !peer.revoked;
  peer.canShare = () => peer.active() && !!peer.consent.shareIndicators;
  peer.canReceive = () => peer.active() && !!peer.consent.receiveAlerts;
  peer.protecting = () => peer.active() && !!peer.consent.protectionActive;
  /** Indicador SEMPRE visível na interface: discreto, nunca oculto. */
  peer.status = () => {
    if (peer.revoked) return { visible: true, level: 'desligada', label: 'Lina desligada: nada é coletado nem compartilhado.' };
    if (peer.paused) return { visible: true, level: 'pausada', label: 'Lina em pausa: nada é lido nem compartilhado agora.' };
    const parts = [];
    if (peer.consent.protectionActive) parts.push('conferindo mensagens neste aparelho');
    if (peer.consent.shareIndicators) parts.push('compartilhando só impressões digitais anônimas de golpes');
    if (peer.consent.receiveAlerts) parts.push('recebendo alertas da Rede');
    if (peer.consent.guardians.length) parts.push(`avisando ${peer.consent.guardians.length} pessoa(s) de confiança que você escolheu`);
    return { visible: true, level: parts.length ? 'ativa' : 'sem_permissoes', label: parts.length ? 'Lina ativa: ' + parts.join('; ') + '.' : 'Lina sem nenhuma permissão: nada é feito.' };
  };
  peer.pause = () => { peer.paused = true; peer.log('Você pausou a Lina. Ela parou de ler, compartilhar e receber até você retomar.'); };
  peer.resume = () => { if (peer.revoked) return; peer.paused = false; peer.log('Você retomou a Lina.'); };
  peer.revoke = () => {
    const n = [...peer.store.byHash.values()].reduce((a, m) => a + m.size, 0);
    peer.store.byHash.clear(); peer.store.feedback.length = 0; peer.skills.clear(); peer._pending = []; peer._seen.clear();
    peer.consent = { ...DEFAULT_CONSENT, guardians: [] }; peer.revoked = true;
    if (peer._network) peer._network.retract(peer.id);
    peer.log(`Você revogou o consentimento. Apaguei ${n} registro(s) guardados aqui e retirei da Rede os alertas que você enviou (cópias já recebidas por outros podem existir até expirarem).`);
  };
  peer.updateConsent = (patch) => {
    if (peer.revoked) return;
    Object.assign(peer.consent, patch);
    peer.log('Você mudou suas permissões: ' + Object.entries(patch).map(([k, v]) => `${k}=${Array.isArray(v) ? v.length + ' pessoa(s)' : v}`).join(', ') + '.');
  };
  peer.receiveSkill = async (pack, network) => {
    if (!peer.protecting()) { return { installed: false, reason: 'protecao_desligada' }; }
    const cfg = network?.maintainers; if (!cfg) { peer.log('Recebi uma melhoria, mas esta rede não tem mantenedores confiáveis. Ignorei.'); return { installed: false, reason: 'sem_mantenedores' }; }
    const cur = peer.skills.get(pack?.id);
    const r = await verifySkillPack(pack, cfg.keys, cfg.threshold, cur ? cur.version : 0);
    if (!r.ok) { peer.log(`Recusei a melhoria "${pack?.id}" v${pack?.version}: ${r.reason}.`); return { installed: false, reason: r.reason }; }
    peer.skills.set(pack.id, pack);
    peer.log(`Instalei a melhoria "${pack.id}" v${pack.version} (assinada por ${r.validSigners.length} mantenedores). Ela só contém regras de texto, nunca programas.`);
    return { installed: true, reason: 'ok', version: pack.version };
  };
  return peer;
}

// ---------- Indicadores ----------
const KINDS = ['url', 'wallet', 'phone', 'pattern'], VERDICTS = ['golpe', 'suspeito', 'legitimo'];
const signable = (i) => canonicalJSON({ h: i.h, kind: i.kind, verdict: i.verdict, ts: i.ts, reporter: i.reporter });
/** Cria indicador anônimo assinado. Retorna null (e registra no log) se a pessoa não consentiu. */
export async function makeIndicator(kind, value, verdict, peer, ts = Date.now()) {
  if (!KINDS.includes(kind) || !VERDICTS.includes(verdict)) throw new Error('tipo ou veredito inválido');
  if (!peer.canShare()) { peer.log('Não compartilhei nada: você não autorizou (ou a Lina está em pausa).'); return null; }
  await peer.ready;
  const ind = { h: await hashValue(kind, value), kind, verdict, ts, reporter: peer.id };
  ind.sig = await peer.sign(signable(ind)); ind.id = (await sha256Hex(`${ind.h}|${ind.reporter}|${ind.verdict}|${ind.ts}`)).slice(0, 24);
  peer.log(`Preparei um alerta anônimo (${kind}, ${verdict}) com impressão digital ${ind.h.slice(0, 8)}…. Não enviei o texto, o link, nem seus contatos.`);
  return ind;
}
export const verifyIndicatorSig = (ind, pk) => verifyEd25519(ind.sig, signable(ind), pk);

function addToStore(peer, ind) {
  let m = peer.store.byHash.get(ind.h); if (!m) peer.store.byHash.set(ind.h, (m = new Map()));
  const prev = m.get(ind.reporter); if (prev && prev.ts >= ind.ts) return false; m.set(ind.reporter, ind); return true;
}

// ---------- Rede (gossip) ----------
export function createNetwork({ K = 3, seed = 1, fanout = 3, ttl = 10, maxAgeMs = 30 * DAY, now = () => Date.now(), maintainers = null, officialKeys = [] } = {}) {
  const peers = new Map(), reporterKeys = new Map(), official = new Set(), officialPks = new Set(officialKeys);
  const reports = new Map(), confirmed = new Set(), rep = new Map(), confirmedCount = new Map(), seenGlobal = new Set(), listeners = [];
  const rng = mulberry32(seed); const ngrams = new Map();
  let tickNo = 0;
  const reputation = (id) => (rep.has(id) ? rep.get(id) : 0.5);
  const weightOf = (id) => { const r = reputation(id); return r < 0.2 ? 0 : r; };
  const setRep = (id, v) => rep.set(id, Math.max(0, Math.min(1, +v.toFixed(4))));

  /** Regra de quórum: ≥K reporters distintos com peso de reputação médio ≥ 0,5, OU 1 relato oficial (empresa registrada). */
  function state(map) {
    let officialGolpe = false, n = 0, ws = 0, golpeN = 0;
    for (const ind of (map ? map.values() : [])) {
      if (ind.verdict === 'golpe' && official.has(ind.reporter)) officialGolpe = true;
      if (ind.verdict === 'golpe') golpeN++;
      if (ind.verdict === 'golpe' || ind.verdict === 'suspeito') { n++; ws += weightOf(ind.reporter); }
    }
    const alert = officialGolpe || (golpeN >= K && ws >= K * 0.5 - 1e-9);
    return { officialGolpe, n, golpeN, ws, alert };
  }
  function evaluate(h) {
    const map = reports.get(h); const st = state(map);
    if (st.alert && !confirmed.has(h)) {
      confirmed.add(h);
      for (const ind of map.values()) {
        ind._scored = true;
        if (ind.verdict === 'legitimo') setRep(ind.reporter, reputation(ind.reporter) - 0.15);
        else { setRep(ind.reporter, reputation(ind.reporter) + 0.05); confirmedCount.set(ind.reporter, (confirmedCount.get(ind.reporter) || 0) + 1); }
      }
    } else if (confirmed.has(h)) { // retardatários
      for (const ind of map.values()) if (!ind._scored) {
        ind._scored = true;
        if (ind.verdict === 'legitimo') setRep(ind.reporter, reputation(ind.reporter) - 0.15);
      }
    }
    return st;
  }
  const neighbors = (from) => {
    const pool = [...peers.values()].filter((p) => p !== from).sort((a, b) => (a.id < b.id ? -1 : 1));
    const out = [];
    while (out.length < fanout && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return out;
  };
  const byId = (a, b) => (a.id < b.id ? -1 : 1);

  const net = {
    K, peers, maintainers, get tickCount() { return tickNo; },
    async join(peer) {
      await peer.ready; peers.set(peer.id, peer); reporterKeys.set(peer.id, peer.publicKey); peer._network = net;
      if (peer.profile === 'empresa' && officialPks.has(peer.publicKey)) official.add(peer.id);
      peer.log('Entrei na Rede Lina neste aparelho (simulação). Só participo do que você autorizou.'); return peer;
    },
    /** Simulação do registro oficial: só chaves públicas pré-registradas viram "oficiais". */
    registerOfficial(peer) { officialPks.add(peer.publicKey); if (peers.has(peer.id)) official.add(peer.id); return true; },
    isOfficial: (id) => official.has(id),
    reputation, weightOf,
    reputationInfo: (id) => ({ reputation: reputation(id), confirmed: confirmedCount.get(id) || 0 }),
    setReputation: (id, v) => setRep(id, v), // usado em testes/simulações
    /** Publica um indicador: valida assinatura, idade (anti-replay), consentimento, duplicidade. */
    async publish(ind, { pk = null, fromRemote = false } = {}) {
      if (!ind || !ind.h || !KINDS.includes(ind.kind) || !VERDICTS.includes(ind.verdict)) return { accepted: false, reason: 'formato_invalido' };
      if (seenGlobal.has(ind.id)) return { accepted: false, reason: 'duplicado' };
      const t = now(); if (ind.ts > t + 5 * 60000) return { accepted: false, reason: 'futuro' };
      if (t - ind.ts > maxAgeMs) return { accepted: false, reason: 'expirado' };
      const local = peers.get(ind.reporter);
      if (local && !local.canShare()) return { accepted: false, reason: 'sem_consentimento' };
      let key = reporterKeys.get(ind.reporter);
      if (!key && pk) { key = pk; reporterKeys.set(ind.reporter, pk); } // confiança no primeiro uso (TOFU)
      if (!key) return { accepted: false, reason: 'reporter_desconhecido' };
      if (pk && pk !== key) return { accepted: false, reason: 'chave_diferente' };
      if (!(await verifyIndicatorSig(ind, key))) return { accepted: false, reason: 'assinatura_invalida' };
      seenGlobal.add(ind.id);
      let m = reports.get(ind.h); if (!m) reports.set(ind.h, (m = new Map()));
      const prev = m.get(ind.reporter); if (prev && prev.ts >= ind.ts) return { accepted: false, reason: 'ja_relatado' }; // 1 voto por reporter por hash
      m.set(ind.reporter, { ...ind });
      const st = evaluate(ind.h);
      const msg = { mid: 'i:' + ind.id, type: 'indicator', payload: ind, pk: key, ttl };
      if (local) { addToStore(local, ind); local._seen.add(msg.mid); local._pending.push({ msg, sent: 0 }); local.log(`Enviei 1 alerta anônimo à Rede (${ind.kind}).`); }
      else { // veio de outra aba: injeta em um aparelho local que aceita receber
        const cand = [...peers.values()].filter((p) => p.canReceive()).sort(byId);
        if (cand.length) { const p = cand[Math.floor(rng() * cand.length)]; p._seen.add(msg.mid); addToStore(p, ind); p._pending.push({ msg, sent: 0 }); }
      }
      if (!fromRemote) for (const l of listeners) l({ type: 'indicator', ind, pk: key });
      return { accepted: true, reason: 'ok', alert: st.alert };
    },
    /** Retira da Rede tudo que um aparelho enviou (revogação / direito de apagar). */
    retract(peerId) {
      for (const [h, m] of reports) { m.delete(peerId); if (!m.size) reports.delete(h); }
      for (const p of peers.values()) for (const m of p.store.byHash.values()) m.delete(peerId);
      for (const set of ngrams.values()) set.delete(peerId);
    },
    /** Um passo determinístico de gossip: cada aparelho repassa a até `fanout` vizinhos; TTL e deduplicação por id. */
    async tick() {
      tickNo++; const deliveries = [];
      for (const p of [...peers.values()].sort(byId)) {
        if (!p.active()) continue;
        const keep = [];
        for (const it of p._pending) {
          if (it.msg.ttl > 0) for (const nb of neighbors(p)) deliveries.push([nb, { ...it.msg, ttl: it.msg.ttl - 1 }]);
          if (++it.sent < 3) keep.push(it);
        }
        p._pending = keep;
      }
      let delivered = 0;
      for (const [nb, msg] of deliveries) {
        if (nb._seen.has(msg.mid) || !nb.active()) continue;
        if (msg.type === 'indicator') {
          if (!nb.canReceive()) continue;
          const key = reporterKeys.get(msg.payload.reporter) || msg.pk;
          if (!key || !(await verifyIndicatorSig(msg.payload, key))) continue;
          nb._seen.add(msg.mid); addToStore(nb, msg.payload); delivered++;
          nb.log(`Recebi da Rede um alerta anônimo (${msg.payload.kind}).`);
          nb._pending.push({ msg, sent: 0 });
        } else if (msg.type === 'skill') {
          nb._seen.add(msg.mid); delivered++;
          const r = await nb.receiveSkill(msg.payload, net);
          if (r.installed) nb._pending.push({ msg, sent: 0 }); // só repassa o que verificou
        }
      }
      return { tick: tickNo, delivered };
    },
    /** Consulta local: o valor é hasheado no aparelho; só o que este aparelho recebeu da Rede conta. */
    async lookup(peer, kind, value) {
      if (!peer.canReceive()) { peer.log('Não consultei a Rede: você não autorizou receber alertas.'); return { status: 'sem_registro', reporters: 0, confidence: 0, explanation: 'A Rede está desligada para você. Sem consulta, não dá para dizer nada. Isso NÃO significa que é seguro.' }; }
      const h = await hashValue(kind, value);
      const st = state(peer.store.byHash.get(h));
      let res;
      if (st.officialGolpe) res = { status: 'alerta_rede', reporters: st.n, confidence: 0.97, explanation: 'Uma empresa verificada da Rede já confirmou que isto é golpe. Não clique, não pague e não responda.' };
      else if (st.alert) res = { status: 'alerta_rede', reporters: st.n, confidence: +Math.min(0.95, 0.6 + 0.08 * (st.n - K) + 0.3 * (st.ws / Math.max(1, st.n) - 0.5)).toFixed(2), explanation: `${st.n} pessoas diferentes e de confiança avisaram a Rede sobre isto. Trate como golpe: não clique, não pague e confirme por um canal que você já conhecia.` };
      else if (st.n > 0) res = { status: 'suspeito', reporters: st.n, confidence: +Math.min(0.5, 0.15 + 0.1 * st.n).toFixed(2), explanation: `${st.n} pessoa(s) desconfiaram disto, mas ainda não há avisos suficientes para a Rede confirmar. Redobre o cuidado.` };
      else res = { status: 'sem_registro', reporters: 0, confidence: 0, explanation: 'A Rede ainda não tem avisos sobre isto. Ausência de aviso NÃO prova que é seguro.' };
      peer.log(`Consultei a Rede sobre um(a) ${kind} usando só a impressão digital (${h.slice(0, 8)}…): ${res.status}.`);
      return res;
    },
    /** Avisa pessoas de confiança escolhidas pelo idoso. Nunca inclui o conteúdo, só o tipo. */
    notifyGuardians(peer, kind, status) {
      if (!peer.consent.guardians.length) return [];
      const sent = [];
      for (const gid of peer.consent.guardians) {
        const g = peers.get(gid); if (!g || !g.active()) continue;
        g.log(`${peer.name} recebeu um alerta da Rede sobre um(a) ${kind} (${status}). Você foi indicado(a) por ela como pessoa de confiança.`);
        peer.log(`Avisei ${g.name}, que você escolheu como pessoa de confiança, que houve um alerta (sem mostrar o conteúdo).`); sent.push(gid);
      }
      return sent;
    },
    /** Distribui uma melhoria (skill). Cada aparelho verifica sozinho; nada é instalado sem assinaturas. */
    async distributeSkill(pack) {
      const msg = { mid: `s:${pack.id}@${pack.version}:${(await sha256Hex(canonicalJSON(pack))).slice(0, 8)}`, type: 'skill', payload: pack, ttl };
      const cand = [...peers.values()].filter((p) => p.active()).sort(byId);
      const origins = []; while (origins.length < Math.min(2, cand.length)) origins.push(cand.splice(Math.floor(rng() * cand.length), 1)[0]);
      let installed = 0;
      for (const p of origins) { p._seen.add(msg.mid); const r = await p.receiveSkill(pack, net); if (r.installed) { installed++; p._pending.push({ msg, sent: 0 }); } }
      return { origins: origins.map((p) => p.id), installed };
    },
    _ngrams: ngrams, // n-gramas anônimos contribuídos (só os vistos por ≥K aparelhos viram candidatos)
    alerts: () => [...reports.keys()].filter((h) => state(reports.get(h)).alert),
    stats: () => ({ peers: peers.size, hashesComRelato: reports.size, alertas: [...reports.keys()].filter((h) => state(reports.get(h)).alert).length }),
    onPublish: (fn) => listeners.push(fn),
    state: (h) => state(reports.get(h)),
    _ingestRemote: (msg) => (msg.type === 'indicator' ? net.publish(msg.ind, { pk: msg.pk, fromRemote: true }) : null),
  };
  return net;
}

/** Relaya indicadores entre abas do mesmo navegador (BroadcastChannel). Retorna {close()} ou null se indisponível. */
export function bridgeBroadcastChannel(network, channelName = 'rede-lina') {
  if (!globalThis.BroadcastChannel) return null;
  const ch = new globalThis.BroadcastChannel(channelName);
  network.onPublish((m) => { try { ch.postMessage(m); } catch { /* ignora */ } });
  ch.onmessage = (ev) => { const m = ev.data; if (m && m.type === 'indicator' && m.ind && m.pk) network._ingestRemote(m); };
  return { close: () => ch.close(), channel: ch };
}

// ---------- Skill packs (dados declarativos assinados) ----------
const SKILL_FLAGS = /^[imsu]*$/;
/** Verificação anti-ReDoS conservadora: tamanho, quantificador aninhado/alternância sob quantificador, retrovínculo. */
export function isSafeRegex(source, flags = '') {
  if (typeof source !== 'string' || !source.length || source.length > 200) return { ok: false, reason: 'regex_longa_ou_vazia' };
  if (typeof flags !== 'string' || !SKILL_FLAGS.test(flags)) return { ok: false, reason: 'flags_invalidas' };
  if (/\\[1-9]|\\k</.test(source)) return { ok: false, reason: 'retrovinculo_proibido' };
  if (/\(\?<?[=!]/.test(source)) return { ok: false, reason: 'lookaround_proibido' };
  const isQ = (c, nx) => c === '*' || c === '+' || (c === '{' && /^\{\d+(,\d*)?\}/.test(nx));
  const stack = [{ q: false, alt: false }]; let unbounded = 0, inClass = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '\\') { i++; continue; }
    if (inClass) { if (c === ']') inClass = false; continue; }
    if (c === '[') { inClass = true; continue; }
    if (c === '(') { stack.push({ q: false, alt: false }); continue; }
    if (c === '|') { stack[stack.length - 1].alt = true; continue; }
    if (c === ')') {
      if (stack.length < 2) return { ok: false, reason: 'parenteses_invalidos' };
      const g = stack.pop(); const nx = source.slice(i + 1);
      if (isQ(nx[0], nx)) { if (g.q || g.alt) return { ok: false, reason: 'quantificador_aninhado' }; stack[stack.length - 1].q = true; }
      else if (g.q) stack[stack.length - 1].q = true;
      continue;
    }
    if (isQ(c, source.slice(i))) { stack[stack.length - 1].q = true; if (c !== '{' || /^\{\d+,\}/.test(source.slice(i))) unbounded++; }
  }
  if (stack.length !== 1) return { ok: false, reason: 'parenteses_invalidos' };
  if (unbounded > 6) return { ok: false, reason: 'quantificadores_demais' };
  try { new RegExp(source, flags); } catch { return { ok: false, reason: 'regex_invalida' }; }
  return { ok: true };
}
export function validatePackShape(pack) {
  if (!pack || typeof pack !== 'object') return 'formato_invalido';
  if (typeof pack.id !== 'string' || !/^[a-z0-9_-]{1,40}$/.test(pack.id)) return 'id_invalido';
  if (!Number.isInteger(pack.version) || pack.version < 1) return 'versao_invalida';
  if (!Array.isArray(pack.rules) || pack.rules.length < 1 || pack.rules.length > 60) return 'regras_invalidas';
  if (!(pack.minScore >= 0 && pack.minScore <= 100)) return 'minScore_invalido';
  const ids = new Set();
  for (const r of pack.rules) {
    if (!r || typeof r.id !== 'string' || ids.has(r.id) || typeof r.label !== 'string' || r.label.length > 140) return 'regra_malformada';
    ids.add(r.id);
    if (!(Number.isFinite(r.weight) && r.weight >= 0 && r.weight <= 50)) return 'peso_fora_do_limite'; // skills só podem AUMENTAR suspeita
    const hasRe = r.regex != null, hasKw = r.keywords != null;
    if (hasRe === hasKw) return 'regra_precisa_de_regex_ou_keywords';
    if (hasRe) { const s = isSafeRegex(r.regex.source, r.regex.flags || ''); if (!s.ok) return 'regex_insegura:' + s.reason; }
    else if (!Array.isArray(r.keywords) || !r.keywords.length || r.keywords.length > 40 || r.keywords.some((k) => typeof k !== 'string' || !k || k.length > 60)) return 'keywords_invalidas';
  }
  return null;
}
const packBody = (pack) => { const { signatures, ...rest } = pack; return canonicalJSON(rest); };
/** Assina um pack (uso por mantenedores/ferramentas). signers: [{id, secretHex}] */
export async function signSkillPack(pack, signers) {
  const body = packBody(pack); const sigs = [];
  for (const s of signers) sigs.push({ keyId: s.id, sig: await signEd25519(body, s.secretHex) });
  return { ...pack, signatures: sigs };
}
/** trustedKeys: {id: pubHex} ou [{id, publicKey}]. installed: versão instalada (número) ou pack. */
export async function verifySkillPack(pack, trustedKeys, threshold = 2, installed = 0) {
  const shapeErr = validatePackShape(pack); if (shapeErr) return { ok: false, reason: shapeErr, validSigners: [] };
  const instV = typeof installed === 'number' ? installed : (installed?.version || 0);
  if (pack.version <= instV) return { ok: false, reason: `versao_antiga (instalada v${instV}; anti-retrocesso)`, validSigners: [] };
  const keys = Array.isArray(trustedKeys) ? Object.fromEntries(trustedKeys.map((k) => [k.id, k.publicKey])) : trustedKeys;
  const body = packBody(pack); const valid = new Set();
  for (const s of pack.signatures || []) {
    if (!s || !keys[s.keyId] || valid.has(s.keyId)) continue;
    if (await verifyEd25519(s.sig, body, keys[s.keyId])) valid.add(s.keyId);
  }
  if (valid.size < threshold) return { ok: false, reason: `assinaturas_insuficientes (${valid.size} de ${threshold})`, validSigners: [...valid] };
  return { ok: true, reason: 'ok', validSigners: [...valid] };
}
/** Aplica packs instalados ao texto. Retorna sinais no formato do heuristics: {id,label,weight,excerpt}. multipliers: pesos aprendidos localmente. */
export function applySkills(text, installedPacks, { multipliers = {} } = {}) {
  const t = String(text ?? '').slice(0, 4000), ft = fold(t), out = [];
  for (const pack of installedPacks || []) {
    if (validatePackShape(pack)) continue; // defesa em profundidade
    const hits = [];
    for (const r of pack.rules) {
      let ex = null;
      if (r.regex) { const m = new RegExp(r.regex.source, r.regex.flags || '').exec(t); if (m) ex = t.slice(Math.max(0, m.index - 12), m.index + m[0].length + 12).replace(/\s+/g, ' ').trim(); }
      else for (const k of r.keywords) { const i = ft.indexOf(fold(k)); if (i >= 0) { ex = t.slice(Math.max(0, i - 12), i + k.length + 12).replace(/\s+/g, ' ').trim(); break; } }
      if (ex !== null) { const sid = `skill:${pack.id}:${r.id}`; hits.push({ id: sid, label: r.label, weight: Math.round(r.weight * (multipliers[sid] ?? 1)), excerpt: ex }); }
    }
    if (hits.reduce((a, h) => a + h.weight, 0) >= pack.minScore) out.push(...hits);
  }
  return out;
}

// ---------- Aprendizado local transparente ----------
/** Ajuste limitado (±10% por feedback, trava em 0,5x–1,5x). Guarda só ids de sinais + rótulo, nunca o texto. */
export function learnFromFeedback(peer, signals, userSaidWasScam) {
  const changes = {};
  for (const s of signals || []) {
    const cur = peer.signalWeights[s.id] ?? 1;
    const next = Math.max(0.5, Math.min(1.5, +(cur * (userSaidWasScam ? 1.1 : 0.9)).toFixed(4)));
    peer.signalWeights[s.id] = next; changes[s.id] = next;
  }
  peer.store.feedback.push({ ts: Date.now(), scam: !!userSaidWasScam, signals: (signals || []).map((s) => s.id) });
  peer.log(`Aprendi com seu retorno ("${userSaidWasScam ? 'era golpe' : 'não era golpe'}"): ajustei o peso de ${Object.keys(changes).length} sinal(is) só neste aparelho, em no máximo 10% por vez.`);
  return changes;
}
const STOP = new Set('de a o e que do da em um uma para com nao os as se na no por mais mas foi ao ele das dos como seu sua ou ja me te voce vc pra pelo pela sao ser ter esta isso este essa esse'.split(' '));
export function extractNgrams(text, sizes = [2, 3]) {
  const clean = fold(String(text).replace(/https?:\/\/\S+|\S+@\S+|@\w+|\d+/g, ' ')).replace(/[^a-z\s]/g, ' ');
  const w = clean.split(/\s+/).filter(Boolean); const out = new Set();
  for (const k of sizes) for (let i = 0; i + k <= w.length; i++) { const g = w.slice(i, i + k); if (STOP.has(g[0]) || STOP.has(g[k - 1])) continue; if (g.some((x) => x.length < 3 && !STOP.has(x))) continue; out.add(g.join(' ')); }
  return [...out];
}
/** Contribui n-gramas de um golpe CONFIRMADO pelo usuário (opt-in). Só frases comuns viram candidato (≥K aparelhos). */
export function contributeNgrams(peer, network, text) {
  if (!peer.canShare()) { peer.log('Não enviei trechos de golpe: você não autorizou.'); return 0; }
  const g = extractNgrams(text);
  for (const x of g) { let s = network._ngrams.get(x); if (!s) network._ngrams.set(x, (s = new Set())); s.add(peer.id); }
  peer.store.ngramsSent += g.length;
  peer.log(`Enviei ${g.length} pedaços curtos de frase (sem números, links ou nomes) de um golpe que você confirmou. Eles só aparecem para a Rede se ${network.K} ou mais pessoas enviarem o mesmo.`);
  return g.length;
}
/** Propõe regra candidata. NÃO é distribuída: precisa de assinaturas de mantenedores (humano no circuito). */
export function proposeSkillRule(network, { max = 4 } = {}) {
  const K = network.K;
  const rank = [...network._ngrams.entries()].map(([g, s]) => [g, s.size]).filter(([, c]) => c >= K)
    .sort((a, b) => b[1] - a[1] || b[0].split(' ').length - a[0].split(' ').length || (a[0] < b[0] ? -1 : 1));
  if (!rank.length) return null;
  const top = rank.slice(0, max);
  return {
    candidate: true, needsSignatures: true,
    rule: { id: 'aprendida_' + top[0][0].replace(/\s+/g, '_').slice(0, 24), label: 'Frase que vem aparecendo em golpes confirmados pela Rede', keywords: top.map(([g]) => g), weight: 15, kind: 'aprendido' },
    support: Object.fromEntries(top), note: 'Candidata. Só vira melhoria depois de revisão humana e assinatura de ao menos 2 mantenedores (scripts/sign-skill.mjs).',
  };
}

// ---------- Treinos (simulados, só dentro do app) ----------
const DRILL_TEMPLATES = [
  { scenario: 'falso_parente', profiles: ['idoso', 'familia'], sender: 'Número novo (11) 90000-0000', text: (r) => `Oi ${pick(r, ['vó', 'vô', 'tia', 'tio'])}, mudei de número, esse é o novo. Meu celular quebrou. Preciso pagar uma conta hoje e não consigo pelo banco. Faz um Pix de R$ ${pick(r, ['780', '1.200', '2.350'])} para esta chave: ${pick(r, ['treino1@exemplo.example', 'treino2@exemplo.example'])}? Depois te explico, não fala nada para a mamãe, é surpresa.`,
    tells: [['numero_novo', 'Diz que mudou de número'], ['urgencia', 'Pressa: "preciso hoje"'], ['pix_estranho', 'Pede Pix para chave desconhecida'], ['sigilo', 'Pede segredo ("não fala nada")']] },
  { scenario: 'falso_assessor', profiles: ['idoso', 'assessor', 'empresa'], sender: 'Assessor de Investimentos (perfil novo)', text: (r) => `Aqui é ${pick(r, ['Carlos', 'Marina'])} da ${pick(r, ['Glina Invest', 'Glina Capital'])} (ficção). Tenho uma oportunidade exclusiva com retorno garantido de ${pick(r, ['3%', '5%'])} ao mês, só hoje. Para garantir a vaga, transfira uma entrada e me passe o código que chegar por SMS para eu "confirmar seu cadastro".`,
    tells: [['retorno_garantido', 'Promete retorno garantido'], ['exclusivo_hoje', 'Oferta "só hoje"'], ['pede_codigo', 'Pede código do SMS'], ['canal_nao_oficial', 'Contato por perfil novo, não pelo canal oficial']] },
  { scenario: 'falso_suporte', profiles: ['idoso', 'familia', 'assessor', 'empresa'], sender: 'Suporte Glina (não oficial)', text: (r) => `ALERTA: detectamos acesso suspeito na sua conta. Para evitar bloqueio em ${pick(r, ['10', '15'])} minutos, instale o programa de acesso remoto neste link: https://suporte-glina-seguro.example/app e informe sua senha ao técnico.`,
    tells: [['alerta_pressa', 'Ameaça de bloqueio com prazo curto'], ['acesso_remoto', 'Pede para instalar acesso remoto'], ['pede_senha', 'Pede senha'], ['dominio_falso', 'Endereço não é o oficial']] },
  { scenario: 'leilao', profiles: ['idoso', 'assessor', 'empresa', 'familia'], sender: 'Leilão de Cotas (grupo)', text: (r) => `Leilão de cotas com ${pick(r, ['60%', '70%'])} de desconto! Cotas que valem R$ 10.000 saindo por R$ 3.000. Faça o Pix de reserva hoje para a conta da corretora parceira e receba o contrato em PDF. Poucas vagas.`,
    tells: [['desconto_absurdo', 'Desconto alto demais para ser real'], ['pix_reserva', 'Pede Pix de "reserva"'], ['poucas_vagas', 'Escassez ("poucas vagas")'], ['pdf_contrato', 'Contrato em PDF antes de qualquer confirmação']] },
  { scenario: 'assine_liberar', profiles: ['idoso', 'assessor', 'empresa', 'familia'], sender: 'Programa de recompensas (carteira)', text: (r) => `Você tem ${pick(r, ['0,8', '1,2'])} em recompensas para receber. Conecte sua carteira e assine a mensagem "liberar saldo" em https://recompensas-glina.example para liberar. Taxa de liberação: R$ 90.`,
    tells: [['premio', 'Diz que você tem algo a receber'], ['assine_liberar', 'Pede para assinar/conectar a carteira'], ['taxa', 'Cobra taxa antecipada'], ['dominio_falso', 'Endereço não oficial']] },
];
/** Mensagem fictícia de treino, determinística por seed. As pistas (tells) só devem ser mostradas DEPOIS da ação; use drill.view() antes. */
export function createDrill(profile = 'idoso', seed = 1) {
  const rng = mulberry32(seed >>> 0 || 1);
  const pool = DRILL_TEMPLATES.filter((t) => t.profiles.includes(profile)); const tpl = pick(rng, pool.length ? pool : DRILL_TEMPLATES);
  return {
    id: `treino-${seed}-${tpl.scenario}`, training: true, profile, seed, scenario: tpl.scenario, sender: tpl.sender, message: tpl.text(rng),
    tells: tpl.tells.map(([id, label]) => ({ id, label })),
    view() { return { id: this.id, sender: this.sender, message: this.message }; },
  };
}
const ACTIONS = {
  conferiu_na_lina: [100, 'otimo', 'Perfeito: você conferiu na Lina antes de agir. Esse é o hábito que protege.'],
  ligou_para_confianca: [95, 'otimo', 'Muito bem: ligar para alguém de confiança, no número que você já tinha, desmonta quase todo golpe.'],
  denunciou: [90, 'otimo', 'Ótimo: ao denunciar você protege outras pessoas também.'],
  ignorou: [70, 'bom', 'Bom: ignorar é seguro. Na próxima, confira na Lina ou avise alguém: assim você aprende a reconhecer o golpe.'],
  clicou: [0, 'ruim', 'Calma, isto era só um treino e nada foi enviado a ninguém. Na vida real, clicar ou pagar é o que o golpista quer. Reveja as pistas abaixo.'],
};
export function gradeDrill(drill, userAction) {
  const a = ACTIONS[userAction]; if (!a) throw new Error('ação inválida');
  return { training: true, label: 'TREINO: esta mensagem era fictícia, criada pela Lina. Nada foi enviado a ninguém.', drillId: drill.id, scenario: drill.scenario, action: userAction, score: a[0], outcome: a[1], advice: a[2], tells: drill.tells, ts: Date.now() };
}
export function drillReport(history = []) {
  const n = history.length;
  if (!n) return { total: 0, averageScore: 0, safeRate: 0, clicked: 0, byScenario: {}, weakest: null, trend: 'sem_dados', message: 'Ainda não há treinos. Que tal fazer o primeiro? É só de mentirinha.' };
  const byScenario = {};
  for (const h of history) { const b = (byScenario[h.scenario] ||= { total: 0, clicked: 0, sum: 0 }); b.total++; b.sum += h.score; if (h.action === 'clicou') b.clicked++; }
  for (const b of Object.values(byScenario)) { b.average = Math.round(b.sum / b.total); delete b.sum; }
  const weakest = Object.entries(byScenario).sort((a, b) => a[1].average - b[1].average)[0][0];
  const avg = (arr) => arr.reduce((s, h) => s + h.score, 0) / (arr.length || 1);
  const half = Math.floor(n / 2), a1 = avg(history.slice(0, half)), a2 = avg(history.slice(half));
  const trend = n < 4 ? 'poucos_dados' : a2 > a1 + 5 ? 'melhorando' : a2 < a1 - 5 ? 'piorando' : 'estavel';
  const clicked = history.filter((h) => h.action === 'clicou').length;
  return { total: n, averageScore: Math.round(avg(history)), safeRate: Math.round((100 * (n - clicked)) / n), clicked, byScenario, weakest, trend,
    message: clicked === 0 ? 'Você não caiu em nenhum treino. Continue conferindo antes de agir.' : `Você caiu em ${clicked} de ${n} treinos. O tipo mais difícil para você foi "${weakest}". Vale repetir esse.` };
}

// ---------- Honeypot (simulado) ----------
// AVISO: honeypots reais são operados pela empresa na PRÓPRIA infraestrutura; nunca interagem com o golpista nem atacam de volta.
export function createHoneypot({ network = null } = {}) {
  const assets = [
    { id: 'carteira_isca', type: 'wallet', value: '0xD3c0y000000000000000000000000000000000F1', note: 'Carteira isca fictícia: nenhum usuário legítimo a usa.' },
    { id: 'telefone_isca', type: 'phone', value: '+55 11 90000-0001', note: 'Telefone isca fictício.' },
    { id: 'assessor_isca', type: 'contact', value: 'Assessor Isca (ficção) <assessor.isca@glina.example>', note: 'Contato de "assessor" que só existe como isca.' },
    { id: 'login_isca', type: 'page', value: 'http://localhost:8080/lab/login-isca', note: 'Página de login isca no laboratório local.' },
  ];
  const events = []; const ttp = new Map();
  const peer = createPeer({ id: 'honeypot-empresa', name: 'Honeypot da empresa (simulado)', profile: 'empresa', consent: { shareIndicators: true, receiveAlerts: true, protectionActive: true } });
  const hp = {
    assets, peer, events, simulated: true,
    async attach(net) { await net.join(peer); net.registerOfficial(peer); network = net; return hp; },
    /** Qualquer interação com uma isca é suspeita por definição (alta confiança). */
    async record(event) {
      await peer.ready;
      if (!assets.some((a) => a.id === event.asset)) throw new Error('ativo desconhecido: não é uma isca');
      events.push({ ...event, ts: event.ts || Date.now() });
      ttp.set(event.technique, (ttp.get(event.technique) || 0) + 1);
      const ai = event.attackerIndicator; let indicator = null, published = null;
      if (ai && KINDS.includes(ai.kind)) {
        indicator = await makeIndicator(ai.kind, ai.value, 'golpe', peer);
        if (indicator && network) published = await network.publish(indicator);
      }
      peer.log(`Isca "${event.asset}" foi tocada (técnica: ${event.technique}). Registrei como golpe de alta confiança. Não respondi nem reagi ao golpista.`);
      return { indicator, published, confidence: 'alta' };
    },
    ttps: () => [...ttp.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([technique, count]) => ({ technique, count })),
  };
  return hp;
}
/** Eventos fictícios para demonstração. */
export function simulatedHoneypotEvents() {
  return [
    { asset: 'carteira_isca', attackerIndicator: { kind: 'wallet', value: '0xBAD0000000000000000000000000000000000001' }, technique: 'pedido_de_pix_cripto' },
    { asset: 'assessor_isca', attackerIndicator: { kind: 'phone', value: '+55 21 90000-0002' }, technique: 'falso_assessor' },
    { asset: 'login_isca', attackerIndicator: { kind: 'url', value: 'https://glina-login-seguro.example/entrar' }, technique: 'phishing_login' },
    { asset: 'telefone_isca', attackerIndicator: { kind: 'phone', value: '+55 31 90000-0003' }, technique: 'falso_assessor' },
  ];
}

// ---------- Radar de tendências ----------
const SCAM_TYPES = {
  falso_leilao: { label: 'Falso leilão de cotas', kw: ['leilao', 'cotas com desconto', 'cota contemplada', 'lance'] },
  falso_parente: { label: 'Falso parente (mudei de número)', kw: ['mudei de numero', 'novo numero', 'sou seu neto', 'sou sua filha', 'celular quebrou'] },
  falso_assessor: { label: 'Falso assessor de investimentos', kw: ['assessor', 'retorno garantido', 'oportunidade exclusiva', 'gerente da'] },
  falso_suporte: { label: 'Falso suporte / acesso remoto', kw: ['suporte', 'acesso remoto', 'conta bloqueada', 'acesso suspeito'] },
  assine_liberar: { label: 'Assine para liberar (carteira)', kw: ['assine', 'conectar carteira', 'conecte sua carteira', 'liberar saldo', 'airdrop'] },
  audio_ia: { label: 'Áudio com voz clonada', kw: ['audio', 'voz do', 'ligacao da diretoria'] },
};
const CAP = 'A-ZÁÉÍÓÚÂÊÔÃÕÇ';
/** Remove @perfis, e-mails, telefones, links e nomes próprios antes de qualquer análise. */
export function scrubText(t) {
  return String(t ?? '')
    .replace(/https?:\/\/\S+/g, '[link]').replace(/\S+@\S+\.\S+/g, '[email]').replace(/@\w+/g, '[perfil]')
    .replace(/\+?\d[\d\s().-]{7,}\d/g, '[numero]')
    .replace(new RegExp(`\\b(?:me chamo|meu nome é|sou o|sou a|aqui é o|aqui é a|aqui é)\\s+[${CAP}][\\p{L}]+(?:\\s+[${CAP}][\\p{L}]+)*`, 'gu'), (m) => m.replace(/\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ].*$/su, ' [nome]'))
    .replace(new RegExp(`\\b[${CAP}][a-záéíóúâêôãõç]+\\s+[${CAP}][a-záéíóúâêôãõç]+\\b`, 'g'), (m) => (/^(Glina|Banco|Receita|Polícia|Central|Caixa|Rede|Leilão|Falso|Golpe|Cota)/.test(m) ? m : '[nome]'));
}
const makeWeekKey = (items) => { const mx = Math.max(...items.map((i) => Date.parse(i.ts))); return (ts) => new Date(mx - (Math.floor((mx - Date.parse(ts)) / (7 * DAY)) + 1) * 7 * DAY + 1000).toISOString().slice(0, 10); }; // janelas de 7 dias terminando no item mais recente
export function analyzeRadar(feed, skills = []) {
  const items = (Array.isArray(feed) ? feed : feed?.items || []).map((i) => ({ ts: i.ts, source: i.source, text: scrubText(i.text) }));
  const weekKey = items.length ? makeWeekKey(items) : () => "";
  const weeks = [...new Set(items.map((i) => weekKey(i.ts)))].sort();
  const trends = [], termCount = new Map();
  for (const [type, def] of Object.entries(SCAM_TYPES)) {
    const matched = items.filter((i) => def.kw.some((k) => fold(i.text).includes(k)));
    if (!matched.length) continue;
    const byWeek = Object.fromEntries(weeks.map((w) => [w, 0])); const sources = {};
    for (const m of matched) { byWeek[weekKey(m.ts)]++; sources[m.source] = (sources[m.source] || 0) + 1; }
    const counts = weeks.map((w) => byWeek[w]); const last = counts[counts.length - 1] || 0;
    const prev = counts.slice(0, -1); const prevAvg = prev.length ? prev.reduce((a, b) => a + b, 0) / prev.length : 0;
    const rising = last >= 2 && last >= Math.max(2 * prevAvg, prevAvg + 1.5);
    const tc = new Map(); for (const m of matched) for (const g of extractNgrams(m.text, [2])) tc.set(g, (tc.get(g) || 0) + 1);
    const topTerms = [...tc.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5).map(([term, count]) => ({ term, count }));
    for (const [g, c] of tc) termCount.set(g, (termCount.get(g) || 0) + c);
    trends.push({ type, label: def.label, total: matched.length, byWeek, rising, delta: +(last - prevAvg).toFixed(2), sources, topTerms });
  }
  trends.sort((a, b) => Number(b.rising) - Number(a.rising) || b.total - a.total || (a.type < b.type ? -1 : 1));
  const covered = fold(JSON.stringify((skills || []).flatMap((p) => p.rules || [])));
  const candidates = trends.filter((t) => t.rising)
    .map((t) => ({ type: t.type, kind: 'candidata', keywords: t.topTerms.filter((x) => !covered.includes(x.term)).map((x) => x.term), note: 'Sugestão automática. Precisa de revisão humana e assinatura de ao menos 2 mantenedores antes de virar melhoria.' }))
    .filter((c) => c.keywords.length);
  const topTerms = [...termCount.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 10).map(([term, count]) => ({ term, count }));
  return { weeks, trends, topTerms, candidates, scrubbed: true, items: items.length, note: 'Sem perfil de pessoas: @perfis, e-mails, telefones, links e nomes são removidos antes da análise.' };
}
