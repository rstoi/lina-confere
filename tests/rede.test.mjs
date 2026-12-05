import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateKeypair } from '../web/js/ed25519.js';
import * as R from '../web/js/rede.js';

const ALL = { shareIndicators: true, receiveAlerts: true, protectionActive: true };
const J = (p) => JSON.parse(readFileSync(new URL('../web/data/' + p, import.meta.url), 'utf8'));
async function mk(net, id, consent = ALL, profile = 'idoso') { const p = R.createPeer({ id, name: id, profile, consent }); await net.join(p); return p; }
const report = async (net, p, kind, v, verdict = 'golpe') => net.publish(await R.makeIndicator(kind, v, verdict, p));
async function settle(net, n = 15) { for (let i = 0; i < n; i++) await net.tick(); }

test('quórum: 2 relatos não alertam, 3 alertam', async () => {
  const net = R.createNetwork({ K: 3 }); const ps = []; for (let i = 0; i < 6; i++) ps.push(await mk(net, 'p' + i));
  const url = 'https://golpe-glina.example/pagar';
  await report(net, ps[0], 'url', url); await report(net, ps[1], 'url', url); await settle(net);
  assert.notEqual((await net.lookup(ps[5], 'url', url)).status, 'alerta_rede');
  assert.equal((await net.lookup(ps[5], 'url', url)).status, 'suspeito');
  await report(net, ps[2], 'url', url); await settle(net);
  const r = await net.lookup(ps[5], 'url', 'HTTP://www.golpe-glina.example/pagar/?x=1');
  assert.equal(r.status, 'alerta_rede'); assert.equal(r.reporters, 3); assert.ok(r.explanation.length > 10);
});

test('mesmo reporter repetido não conta duas vezes', async () => {
  const net = R.createNetwork({ K: 3 }); const a = await mk(net, 'a'), b = await mk(net, 'b');
  const i1 = await R.makeIndicator('phone', '+55 11 90000-1111', 'golpe', a, 1000 + Date.now() - 1000);
  const i2 = await R.makeIndicator('phone', '+55 11 90000-1111', 'golpe', a, Date.now());
  await net.publish(i1); await net.publish(i2); await net.publish(await R.makeIndicator('phone', '11900001111', 'golpe', b));
  await settle(net, 5); assert.equal((await net.lookup(b, 'phone', '(11) 90000-1111')).status, 'suspeito');
});

test('Sybil: 3 relatos de reputação zerada não alertam; 3 estabelecidos alertam', async () => {
  const net = R.createNetwork({ K: 3 }); const obs = await mk(net, 'obs');
  const sy = []; for (let i = 0; i < 3; i++) { sy.push(await mk(net, 'sy' + i)); net.setReputation('sy' + i, 0); }
  const est = []; for (let i = 0; i < 3; i++) { est.push(await mk(net, 'es' + i)); net.setReputation('es' + i, 0.8); }
  for (const p of sy) await report(net, p, 'wallet', '0xAAAA000000000000000000000000000000000001'); await settle(net);
  assert.notEqual((await net.lookup(obs, 'wallet', '0xAAAA000000000000000000000000000000000001')).status, 'alerta_rede');
  for (const p of est) await report(net, p, 'wallet', '0xBBBB000000000000000000000000000000000002'); await settle(net);
  assert.equal((await net.lookup(obs, 'wallet', '0xBBBB000000000000000000000000000000000002')).status, 'alerta_rede');
});

test('reputação: quem contradiz o quórum cai; quem confirma sobe', async () => {
  const net = R.createNetwork({ K: 3 }); const ps = []; for (let i = 0; i < 4; i++) ps.push(await mk(net, 'q' + i)); const liar = await mk(net, 'liar');
  await report(net, liar, 'url', 'https://golpe2.example/x', 'legitimo');
  for (let i = 0; i < 3; i++) await report(net, ps[i], 'url', 'https://golpe2.example/x');
  assert.ok(net.reputation('q0') > 0.5); assert.ok(net.reputation('liar') < 0.5);
});

test('sem consentimento nada é compartilhado ou recebido', async () => {
  const net = R.createNetwork({ K: 3 });
  const quiet = await mk(net, 'quiet', { shareIndicators: false, receiveAlerts: false, protectionActive: false });
  assert.equal(await R.makeIndicator('url', 'https://x.example', 'golpe', quiet), null);
  assert.ok(quiet.transparencyLog.some((l) => /Não compartilhei/.test(l.text)));
  const forged = await R.makeIndicator('url', 'https://x.example', 'golpe', await mk(net, 'ok'));
  forged.reporter = 'quiet'; assert.equal((await net.publish(forged)).accepted, false);
  const talker = await mk(net, 'talker'); await report(net, talker, 'url', 'https://y.example'); await settle(net, 6);
  assert.equal(quiet.store.byHash.size, 0);
  assert.equal((await net.lookup(quiet, 'url', 'https://y.example')).status, 'sem_registro');
  const paused = await mk(net, 'paused'); paused.pause(); assert.equal(await R.makeIndicator('url', 'a.example', 'golpe', paused), null);
  assert.match(paused.status().label, /pausa/);
});

test('revogar apaga dados locais e retira relatos da rede', async () => {
  const net = R.createNetwork({ K: 3 }); const a = await mk(net, 'a'), b = await mk(net, 'b');
  await report(net, a, 'url', 'https://z.example'); await settle(net, 6);
  assert.ok(b.store.byHash.size > 0); a.revoke();
  assert.equal(a.store.byHash.size, 0); assert.equal(a.consent.shareIndicators, false); assert.equal(net.alerts().length, 0);
  assert.equal((await net.lookup(b, 'url', 'https://z.example')).status, 'sem_registro');
  assert.equal(await R.makeIndicator('url', 'q.example', 'golpe', a), null);
  assert.ok(a.transparencyLog.some((l) => l.text.includes('revogou')));
});

test('hashes não contêm o valor bruto e indicador não vaza texto', async () => {
  const net = R.createNetwork(); const a = await mk(net, 'a'); const raw = 'https://segredo-golpe.example/carteira?x=1';
  const ind = await R.makeIndicator('url', raw, 'golpe', a);
  assert.match(ind.h, /^[0-9a-f]{64}$/); const s = JSON.stringify(ind);
  assert.ok(!s.includes('segredo') && !s.includes('golpe.example'));
  assert.deepEqual(Object.keys(ind).sort(), ['h', 'id', 'kind', 'reporter', 'sig', 'ts', 'verdict']);
  assert.equal(await R.hashValue('url', 'HTTPS://www.Segredo-golpe.example/carteira/'), await R.hashValue('url', 'segredo-golpe.example/carteira'));
  assert.notEqual(await R.hashValue('url', 'a.example'), await R.hashValue('wallet', 'a.example'));
});

test('anti-replay: indicador adulterado, antigo ou repetido é recusado', async () => {
  let t = Date.now(); const net = R.createNetwork({ now: () => t }); const a = await mk(net, 'a');
  const i = await R.makeIndicator('url', 'r.example', 'golpe', a);
  assert.equal((await net.publish({ ...i, verdict: 'legitimo' })).reason, 'assinatura_invalida');
  assert.equal((await net.publish(i)).accepted, true); assert.equal((await net.publish(i)).reason, 'duplicado');
  const old = await R.makeIndicator('url', 'r2.example', 'golpe', a, t - 40 * 86400000); assert.equal((await net.publish(old)).reason, 'expirado');
});

test('empresa oficial registrada: 1 relato basta; empresa não registrada não', async () => {
  const net = R.createNetwork({ K: 3 }); const obs = await mk(net, 'obs');
  const fake = await mk(net, 'fake', ALL, 'empresa'); const real = await mk(net, 'real', ALL, 'empresa'); net.registerOfficial(real);
  await report(net, fake, 'phone', '11 90000-5555'); await report(net, real, 'phone', '11 90000-6666'); await settle(net);
  assert.notEqual((await net.lookup(obs, 'phone', '11 90000-5555')).status, 'alerta_rede');
  const r = await net.lookup(obs, 'phone', '11 90000-6666'); assert.equal(r.status, 'alerta_rede'); assert.ok(r.confidence >= 0.9);
});

test('gossip alcança todos os aparelhos em poucos ticks', async () => {
  const net = R.createNetwork({ K: 3, seed: 7 }); const ps = []; for (let i = 0; i < 30; i++) ps.push(await mk(net, 'g' + String(i).padStart(2, '0')));
  await report(net, ps[0], 'url', 'https://gossip.example'); let ticks = 0;
  const reach = () => ps.filter((p) => p.store.byHash.size > 0).length;
  while (reach() < 30 && ticks < 12) { await net.tick(); ticks++; }
  assert.equal(reach(), 30); assert.ok(ticks <= 12, 'ticks=' + ticks);
});

test('guardiões só são avisados com consentimento e sem conteúdo', async () => {
  const net = R.createNetwork(); const filha = await mk(net, 'filha'); const vo = await mk(net, 'vo', { ...ALL, guardians: ['filha'] });
  assert.deepEqual(net.notifyGuardians(vo, 'url', 'alerta_rede'), ['filha']);
  assert.ok(!filha.transparencyLog.at(-1).text.includes('http'));
  const sozinha = await mk(net, 'sozinha'); assert.deepEqual(net.notifyGuardians(sozinha, 'url', 'x'), []);
});

// ---- skills ----
async function maint() {
  const ks = {}; for (const id of ['a', 'b', 'c']) ks[id] = { id, ...(await generateKeypair()) };
  return { ks, trusted: Object.fromEntries(Object.values(ks).map((k) => [k.id, k.publicHex])), sign: (pack, ids) => R.signSkillPack(pack, ids.map((i) => ({ id: i, secretHex: ks[i].secretHex }))) };
}
const basePack = (v = 1, rules) => ({ id: 'p', version: v, minScore: 0, notes: '', rules: rules || [{ id: 'r', label: 'Regra', keywords: ['leilão de cotas'], weight: 20, kind: 'x' }] });

test('skill pack: limiar de assinaturas, anti-rollback, ReDoS, pesos', async () => {
  const m = await maint();
  assert.equal((await R.verifySkillPack(await m.sign(basePack(1), ['a', 'b']), m.trusted, 2)).ok, true);
  assert.match((await R.verifySkillPack(await m.sign(basePack(1), ['a']), m.trusted, 2)).reason, /assinaturas_insuficientes/);
  const dup = await m.sign(basePack(1), ['a']); dup.signatures.push(dup.signatures[0]);
  assert.equal((await R.verifySkillPack(dup, m.trusted, 2)).ok, false, 'mesma chave duas vezes não conta');
  const tampered = await m.sign(basePack(1), ['a', 'b']); tampered.rules[0].weight = 50;
  assert.equal((await R.verifySkillPack(tampered, m.trusted, 2)).ok, false);
  assert.match((await R.verifySkillPack(await m.sign(basePack(1), ['a', 'b']), m.trusted, 2, 1)).reason, /versao_antiga/);
  assert.equal((await R.verifySkillPack(await m.sign(basePack(2), ['a', 'b']), m.trusted, 2, 1)).ok, true);
  for (const src of ['(a+)+$', '(\\w+\\s?)*x', '(a|aa)+b', 'x'.repeat(201), '(a)\\1']) {
    const p = await m.sign(basePack(5, [{ id: 'r', label: 'x', regex: { source: src, flags: 'i' }, weight: 5, kind: 'k' }]), ['a', 'b', 'c']);
    const r = await R.verifySkillPack(p, m.trusted, 2); assert.equal(r.ok, false, src); assert.match(r.reason, /regex_insegura/);
  }
  const neg = await m.sign(basePack(6, [{ id: 'r', label: 'x', keywords: ['a'], weight: -30, kind: 'k' }]), ['a', 'b']);
  assert.equal((await R.verifySkillPack(neg, m.trusted, 2)).ok, false, 'skill não pode reduzir risco');
  assert.equal(R.isSafeRegex('taxa\\s+(?:de\\s+)?libera[cç][aã]o', 'i').ok, true);
});

test('pacotes reais: v1 e v2 válidos, evil recusado', async () => {
  const mt = J('skills/maintainers.json'), v1 = J('skills/skill-pack-v1.json'), v2 = J('skills/skill-pack-v2.json'), evil = J('skills/skill-pack-evil.json');
  assert.equal(mt.threshold, 2);
  assert.equal((await R.verifySkillPack(v1, mt.keys, mt.threshold, 0)).ok, true);
  assert.equal((await R.verifySkillPack(v2, mt.keys, mt.threshold, 1)).ok, true);
  assert.equal((await R.verifySkillPack(v1, mt.keys, mt.threshold, 2)).ok, false, 'rollback');
  const e = await R.verifySkillPack(evil, mt.keys, mt.threshold, 0); assert.equal(e.ok, false);
});

test('rede distribui skill; aparelhos só instalam se verificado; rollback e evil recusados', async () => {
  const mt = J('skills/maintainers.json'), v1 = J('skills/skill-pack-v1.json'), v2 = J('skills/skill-pack-v2.json'), evil = J('skills/skill-pack-evil.json');
  const net = R.createNetwork({ seed: 3, maintainers: { keys: mt.keys, threshold: mt.threshold } }); const ps = [];
  for (let i = 0; i < 12; i++) ps.push(await mk(net, 's' + String(i).padStart(2, '0')));
  await net.distributeSkill(evil); await settle(net, 4); assert.equal(ps.filter((p) => p.skills.size).length, 0);
  assert.ok(ps.some((p) => p.transparencyLog.some((l) => /Recusei a melhoria/.test(l.text))));
  await net.distributeSkill(v1); await settle(net, 12); assert.equal(ps.filter((p) => p.skills.get('golpes-comuns')?.version === 1).length, 12);
  await net.distributeSkill(v2); await settle(net, 12); assert.equal(ps.filter((p) => p.skills.get('golpes-comuns')?.version === 2).length, 12);
  await net.distributeSkill(v1); await settle(net, 3); assert.ok(ps.every((p) => p.skills.get('golpes-comuns').version === 2));
  const off = await mk(net, 'off', { ...ALL, protectionActive: false }); assert.equal((await off.receiveSkill(v1, net)).installed, false);
  // v2 aprende o falso leilão; v1 não
  const txt = 'Leilão de cotas com 70% de desconto, faça o Pix de reserva hoje';
  assert.equal(R.applySkills(txt, [v1]).length, 0);
  const sig = R.applySkills(txt, [v2]); assert.ok(sig.length >= 1);
  for (const s of sig) { assert.ok(s.id && s.label && Number.isFinite(s.weight) && 'excerpt' in s); }
});

test('aprendizado local limitado e proposta de regra com humano no circuito', async () => {
  const net = R.createNetwork({ K: 3 }); const ps = []; for (let i = 0; i < 4; i++) ps.push(await mk(net, 'l' + i));
  const sigs = [{ id: 'pix' }];
  for (let i = 0; i < 30; i++) R.learnFromFeedback(ps[0], sigs, true); assert.equal(ps[0].signalWeights.pix, 1.5);
  for (let i = 0; i < 60; i++) R.learnFromFeedback(ps[0], sigs, false); assert.equal(ps[0].signalWeights.pix, 0.5);
  R.learnFromFeedback(ps[1], sigs, true); assert.equal(ps[1].signalWeights.pix, 1.1);
  assert.ok(!JSON.stringify(ps[0].store.feedback).includes('texto'));
  const msg = (n) => `Oi, aqui é o ${n}. Participe do consórcio premiado exclusivo agora, taxa de adesão hoje mesmo. Ligue 11 9999-000${n.length}`;
  R.contributeNgrams(ps[0], net, msg('João')); R.contributeNgrams(ps[1], net, msg('Ana'));
  assert.equal(R.proposeSkillRule(net), null, 'com 2 aparelhos nada vira candidato');
  R.contributeNgrams(ps[2], net, msg('Beto'));
  const c = R.proposeSkillRule(net); assert.ok(c.candidate && c.needsSignatures);
  assert.ok(c.rule.keywords.some((k) => k.includes('consorcio premiado')));
  assert.ok(!c.rule.keywords.some((k) => /joao|ana|beto|\d/.test(k)));
  const noshare = await mk(net, 'ns', { shareIndicators: false }); assert.equal(R.contributeNgrams(noshare, net, msg('X')), 0);
});

test('treinos: determinísticos, rotulados e com notas', () => {
  const d1 = R.createDrill('idoso', 5), d2 = R.createDrill('idoso', 5); assert.equal(d1.message, d2.message);
  assert.ok(d1.tells.length >= 3); assert.ok(!('tells' in d1.view()));
  const scen = new Set(); for (let s = 1; s < 40; s++) scen.add(R.createDrill('idoso', s).scenario); assert.ok(scen.size >= 3);
  const g = R.gradeDrill(d1, 'clicou'); assert.equal(g.score, 0); assert.equal(g.training, true); assert.match(g.label, /TREINO/); assert.ok(g.advice.length > 20);
  assert.ok(R.gradeDrill(d1, 'conferiu_na_lina').score > R.gradeDrill(d1, 'ignorou').score);
  assert.throws(() => R.gradeDrill(d1, 'xyz'));
  const hist = [R.gradeDrill(d1, 'clicou'), R.gradeDrill(R.createDrill('idoso', 9), 'ignorou'), R.gradeDrill(R.createDrill('idoso', 10), 'conferiu_na_lina'), R.gradeDrill(R.createDrill('idoso', 11), 'denunciou')];
  const rep = R.drillReport(hist); assert.equal(rep.total, 4); assert.equal(rep.clicked, 1); assert.equal(rep.trend, 'melhorando'); assert.ok(rep.message);
  assert.equal(R.drillReport([]).total, 0);
});

test('honeypot: interação vira alerta de alta confiança publicado pela empresa', async () => {
  const net = R.createNetwork({ K: 3 }); const user = await mk(net, 'u'); const hp = R.createHoneypot({ network: net }); await hp.attach(net);
  assert.ok(hp.assets.length >= 4 && hp.simulated);
  for (const ev of R.simulatedHoneypotEvents()) await hp.record(ev);
  await settle(net, 8);
  const r = await net.lookup(user, 'wallet', '0xBAD0000000000000000000000000000000000001'); assert.equal(r.status, 'alerta_rede'); assert.ok(r.confidence >= 0.9);
  assert.equal(hp.ttps()[0].technique, 'falso_assessor'); assert.equal(hp.ttps()[0].count, 2);
  await assert.rejects(() => hp.record({ asset: 'conta_real', technique: 'x' }));
});

test('radar: tendência crescente do falso leilão, sem @perfis/nomes', () => {
  const feed = J('radar-feed.json'); assert.ok(feed.items.length >= 20);
  const a = R.analyzeRadar(feed, [J('skills/skill-pack-v1.json')]);
  assert.equal(a.trends[0].type, 'falso_leilao'); assert.equal(a.trends[0].rising, true);
  const other = a.trends.filter((t) => t.type !== 'falso_leilao'); assert.ok(other.every((t) => !t.rising));
  assert.ok(a.candidates.some((c) => c.type === 'falso_leilao' && c.keywords.length));
  assert.ok(a.topTerms.length > 0);
  const s = R.scrubText('@perfil_ficticio1 Me chamo Joana Silva, falo no 11 90000-0000, joana@exemplo.example https://x.example');
  assert.ok(!/@perfil|Joana|Silva|90000|exemplo|https/.test(s), s);
  assert.ok(!JSON.stringify(a).includes('@perfil_ficticio'));
});

test('BroadcastChannel: duas "abas" trocam indicadores', async () => {
  if (!globalThis.BroadcastChannel) return;
  const A = R.createNetwork({ K: 3 }), B = R.createNetwork({ K: 3 });
  const pa = await mk(A, 'ta'), pb = await mk(B, 'tb'), pb2 = await mk(B, 'tb2');
  const b1 = R.bridgeBroadcastChannel(A, 'teste-rede'), b2 = R.bridgeBroadcastChannel(B, 'teste-rede');
  await report(A, pa, 'url', 'https://aba.example'); await new Promise((r) => setTimeout(r, 100));
  await settle(B, 6);
  const st = await B.lookup(pb2, 'url', 'https://aba.example'); const st2 = await B.lookup(pb, 'url', 'https://aba.example');
  assert.ok([st.status, st2.status].every((s) => s === 'suspeito'), st.status + st2.status);
  b1.close(); b2.close();
});
