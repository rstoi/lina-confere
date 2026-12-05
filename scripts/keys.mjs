// Gera par de chaves FICTÍCIO de teste (Glina). Privada em keys/registry.key (ignorada pelo git); pública em web/data/registry.pub.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { generateKeypair } from '../web/js/ed25519.js';
if (existsSync('keys/registry.key') && !process.argv.includes('--force')) {
  console.log('keys/registry.key já existe; use --force para trocar.'); process.exit(0);
}
const { secretHex, publicHex } = await generateKeypair();
mkdirSync('keys', { recursive: true }); mkdirSync('web/data', { recursive: true });
writeFileSync('keys/registry.key', secretHex + '\n');
writeFileSync('web/data/registry.pub', publicHex + '\n');
console.log('Chave pública:', publicHex);
