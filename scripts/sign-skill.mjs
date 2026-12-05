// Gera 3 chaves FICTÍCIAS de mantenedores (privadas em keys/, ignoradas pelo git) e assina os packs de demonstração.
// Uso: node scripts/sign-skill.mjs            -> (re)gera os packs v1, v2, evil e maintainers.json
//      node scripts/sign-skill.mjs sign <pack.json> m1 m2 [-o saida.json]  -> assina um pack candidato
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { generateKeypair } from '../web/js/ed25519.js';
import { signSkillPack } from '../web/js/rede.js';

const ids = ['m1', 'm2', 'm3'];
const names = { m1: 'Mantenedor 1 (fictício)', m2: 'Mantenedor 2 (fictício)', m3: 'Mantenedor 3 (fictício)' };
mkdirSync('keys', { recursive: true }); mkdirSync('web/data/skills', { recursive: true });
const keys = {};
for (const id of ids) {
  const f = `keys/maintainer-${id}.key`, p = `keys/maintainer-${id}.pub`;
  if (!existsSync(f)) { const k = await generateKeypair(); writeFileSync(f, k.secretHex + '\n'); writeFileSync(p, k.publicHex + '\n'); }
  keys[id] = { id, secretHex: readFileSync(f, 'utf8').trim(), publicKey: readFileSync(p, 'utf8').trim() };
}
const write = (f, o) => writeFileSync(f, JSON.stringify(o, null, 2) + '\n');

if (process.argv[2] === 'sign') {
  const pack = JSON.parse(readFileSync(process.argv[3], 'utf8')); delete pack.signatures;
  const oi = process.argv.indexOf('-o'); const who = process.argv.slice(4, oi > 0 ? oi : undefined);
  const signed = await signSkillPack(pack, who.map((w) => keys[w]));
  const out = oi > 0 ? process.argv[oi + 1] : process.argv[3]; write(out, signed); console.log('assinado por', who.join(', '), '->', out);
  process.exit(0);
}

write('web/data/skills/maintainers.json', { threshold: 2, note: 'Chaves públicas FICTÍCIAS de demonstração. Um pack só é instalado com ao menos 2 assinaturas válidas.', keys: ids.map((id) => ({ id, name: names[id], publicKey: keys[id].publicKey })) });

const v1 = { id: 'golpes-comuns', version: 1, issuedAt: '2026-11-01', minScore: 15,
  notes: 'Pacote inicial: regras declarativas (texto), sem código.',
  rules: [
    { id: 'taxa_antecipada', label: 'Pede taxa ou imposto antes de liberar valores', regex: { source: 'taxa\\s+(?:de\\s+)?(?:libera[cç][aã]o|desbloqueio|imposto)', flags: 'i' }, weight: 25, kind: 'taxa' },
    { id: 'cota_exclusiva', label: 'Fala em cota ou vaga exclusiva com tempo curto', keywords: ['vaga exclusiva', 'cota exclusiva', 'ultimas vagas', 'so hoje'], weight: 18, kind: 'urgencia' },
    { id: 'apos_pix_envie_comprovante', label: 'Manda pagar e enviar comprovante para "liberar"', regex: { source: 'envie\\s+o\\s+comprovante\\s+(?:para|pra)', flags: 'i' }, weight: 20, kind: 'pix' },
  ] };
const v2 = { id: 'golpes-comuns', version: 2, issuedAt: '2026-11-20', minScore: 15,
  notes: 'v2: inclui o "golpe do falso leilão de cotas", aprendido pela Rede (n-gramas confirmados por vários aparelhos) e revisado por mantenedores.',
  rules: [...v1.rules,
    { id: 'falso_leilao_cotas', label: 'Leilão de cotas com desconto grande e Pix de "reserva"', regex: { source: 'leil[aã]o\\s+de\\s+cotas.{0,80}(?:desconto|pix|reserva)', flags: 'is' }, weight: 35, kind: 'leilao' },
    { id: 'cota_contemplada_pix', label: 'Diz que sua cota foi contemplada e pede pagamento', keywords: ['cota contemplada', 'cota liberada para saque', 'pix de reserva'], weight: 30, kind: 'leilao' },
  ] };
const evil = { id: 'golpes-comuns', version: 99, issuedAt: '2026-11-25', minScore: 0,
  notes: 'DEMONSTRAÇÃO DE ATAQUE: pack malicioso (regex catastrófica + só 1 assinatura). Deve ser recusado.',
  rules: [{ id: 'bomba', label: 'Regra maliciosa', regex: { source: '^(a+)+$', flags: 'i' }, weight: 10, kind: 'ataque' }] };

write('web/data/skills/skill-pack-v1.json', await signSkillPack(v1, [keys.m1, keys.m2]));
write('web/data/skills/skill-pack-v2.json', await signSkillPack(v2, [keys.m1, keys.m3]));
write('web/data/skills/skill-pack-evil.json', await signSkillPack(evil, [keys.m3]));
console.log('Chaves públicas:'); for (const id of ids) console.log(' ', id, keys[id].publicKey);
