// Copia os módulos do verificador e o registro assinado para a extensão (sem build).
import { cpSync, mkdirSync } from 'node:fs';
mkdirSync('extension/lib', { recursive: true }); mkdirSync('extension/data', { recursive: true });
for (const f of ['verifier.js', 'ed25519.js']) cpSync(`web/js/${f}`, `extension/lib/${f}`);
cpSync('web/vendor', 'extension/vendor', { recursive: true });
for (const f of ['registry.json', 'registry.pub']) cpSync(`web/data/${f}`, `extension/data/${f}`);
console.log('extensão atualizada: extension/lib, extension/vendor, extension/data');
