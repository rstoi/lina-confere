// Assina os comunicados oficiais -> web/data/notices.json
import { readFileSync, writeFileSync } from 'node:fs';
import { signEd25519, canonicalJSON, sha256Hex } from '../web/js/ed25519.js';
import { NOTICES } from './notices-data.mjs';
import { normalizeNoticeText } from '../web/js/verifier.js';

const sk = readFileSync('keys/registry.key', 'utf8').trim();
const pub = readFileSync('web/data/registry.pub', 'utf8').trim();
const keyId = pub.slice(0, 16);
const out = [];
for (const n of NOTICES) {
  const textHash = await sha256Hex(normalizeNoticeText(n.text));
  const signature = await signEd25519(canonicalJSON({ id: n.id, title: n.title, issuedAt: n.issuedAt, text: n.text }), sk);
  out.push({ ...n, textHash, signature, keyId });
}
writeFileSync('web/data/notices.json', JSON.stringify({ notices: out }, null, 2) + '\n');
console.log(`${out.length} comunicados assinados.`);
