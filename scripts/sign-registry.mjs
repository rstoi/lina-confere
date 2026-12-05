// Monta e assina o registro oficial FICTÍCIO -> web/data/registry*.json
// Uso: node scripts/sign-registry.mjs [--now 2026-12-04T12:00:00Z]
import { readFileSync, writeFileSync } from 'node:fs';
import { signEd25519, canonicalJSON, sha256Hex } from '../web/js/ed25519.js';
import { NOTICES } from './notices-data.mjs';
import { normalizeNoticeText } from '../web/js/verifier.js';

const i = process.argv.indexOf('--now');
const now = i > 0 ? new Date(process.argv[i + 1]) : new Date();
const day = 86400000;
const iso = (d) => new Date(d).toISOString();
const sk = readFileSync('keys/registry.key', 'utf8').trim();
const pub = readFileSync('web/data/registry.pub', 'utf8').trim();
const keyId = pub.slice(0, 16);

const noticeEntries = [];
for (const n of NOTICES) noticeEntries.push({ type: 'notice', value: n.id, label: n.title, hash: await sha256Hex(normalizeNoticeText(n.text)), issuedAt: n.issuedAt });

function build(issued, validUntil, sessionBase) {
  return {
    version: `${issued.toISOString().slice(0, 10)}.1`,
    issuedAt: iso(issued), validUntil: iso(validUntil), issuer: 'Glina Investimentos (FICTÍCIA - Hacklab Glina 2026)',
    brands: ['glina'],
    entries: [
      { type: 'domain', value: 'glina-investimentos.example', label: 'Site oficial da Glina', includeSubdomains: true },
      { type: 'domain', value: 'app.glina-investimentos.example', label: 'Aplicativo web da Glina' },
      { type: 'domain', value: 'comunicados.glina-investimentos.example', label: 'Comunicados oficiais' },
      { type: 'phone', value: '0800 000 0000', label: 'Central de atendimento da Glina' },
      { type: 'phone', value: '0800 000 0001', label: 'Ouvidoria da Glina' },
      { type: 'email', value: 'atendimento@glina-investimentos.example', label: 'E-mail de atendimento' },
      { type: 'email', value: 'comunicados@comunicados.glina-investimentos.example', label: 'E-mail de comunicados' },
      { type: 'handle', value: '@glina.oficial', label: 'Perfil oficial (Instagram)' },
      { type: 'handle', value: '@glina.investimentos', label: 'Perfil oficial (Telegram/X)' },
      { type: 'assessor', value: 'ASS-0417', label: 'Assessora Mariana Souza (fictícia)' },
      { type: 'assessor', value: 'ASS-0522', label: 'Assessor Paulo Lima (fictício)' },
      { type: 'wallet', value: '0x7f3a9c21d4b8e605a1f2c93b47d0e8a65b12c4f9', label: 'Contrato do token GLC', role: 'token' },
      { type: 'wallet', value: '0x3c9e51b7a02d8f46e1c7b95a30f4d28e6a17b0cd', label: 'Cofre (vault) do fundo Glina', role: 'vault' },
      { type: 'wallet', value: '0xb84d20e6f1a97c35d02e8b6140a9c7f3e5d21a68', label: 'Tesouraria da Glina', role: 'treasury' },
      { type: 'session', value: 'GLN-4821', label: 'Sessão de atendimento (assessora ASS-0417)', assessor: 'ASS-0417', validUntil: iso(sessionBase + 60 * day) },
      { type: 'session', value: 'GLN-7305', label: 'Sessão de atendimento (assessor ASS-0522)', assessor: 'ASS-0522', validUntil: iso(sessionBase + 60 * day) },
      { type: 'session', value: 'GLN-1100', label: 'Sessão de atendimento antiga', assessor: 'ASS-0417', validUntil: iso(sessionBase - 2 * day) },
      ...noticeEntries,
    ],
    revoked: [
      { type: 'domain', value: 'glina-invest.example', reason: 'Endereço antigo, desativado em novembro de 2026.', revokedAt: '2026-11-01T00:00:00.000Z' },
      { type: 'assessor', value: 'ASS-0099', reason: 'Este assessor deixou a Glina e não atende mais clientes.', revokedAt: '2026-09-15T00:00:00.000Z' },
      { type: 'phone', value: '0800 000 0099', reason: 'Telefone antigo, desativado.', revokedAt: '2026-08-01T00:00:00.000Z' },
      { type: 'wallet', value: '0x1e6a4c9b30d7f852a4e1c0b96d3f7285ab04e7d1', reason: 'Tesouraria antiga, substituída por segurança.', revokedAt: '2026-10-20T00:00:00.000Z' },
      { type: 'handle', value: '@glina_oficial_', reason: 'Perfil removido; a Glina não usa mais este nome.', revokedAt: '2026-10-01T00:00:00.000Z' },
    ],
  };
}
async function sign(payload) { return { payload, signature: await signEd25519(canonicalJSON(payload), sk), keyId }; }
const w = (f, o) => writeFileSync(`web/data/${f}`, JSON.stringify(o, null, 2) + '\n');

const valid = await sign(build(new Date(now.getTime() - day), new Date(now.getTime() + 180 * day), now.getTime()));
w('registry.json', valid);
// vencido (assinatura válida, mas data passou)
const old = new Date(now.getTime() - 120 * day);
w('registry-expired.json', await sign(build(old, new Date(now.getTime() - 30 * day), old.getTime())));
// adulterado: troca a carteira da tesouraria por outra, sem reassinar
const t = JSON.parse(JSON.stringify(valid));
t.payload.entries.find((e) => e.role === 'treasury').value = '0xdead00000000000000000000000000000000beef';
w('registry-tampered.json', t);
console.log('Registro assinado. version', valid.payload.version, 'valid até', valid.payload.validUntil);
