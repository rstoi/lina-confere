// Ed25519 (verificação/assinatura) para navegador e Node, via @noble/ed25519 (MIT) vendorizado.
// SHA-512 vem do WebCrypto (crypto.subtle), presente nos dois ambientes.
import * as ed from '../vendor/noble-ed25519.js';

export const hexToBytes = (hex) => {
  const h = String(hex).trim().toLowerCase();
  if (!/^([0-9a-f]{2})*$/.test(h)) throw new Error('hex inválido');
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
  return out;
};
export const bytesToHex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export const utf8 = (s) => new TextEncoder().encode(s);

export async function verifyEd25519(sigHex, message, pubHex) {
  try {
    const msg = typeof message === 'string' ? utf8(message) : message;
    return await ed.verifyAsync(hexToBytes(sigHex), msg, hexToBytes(pubHex));
  } catch { return false; }
}
export async function signEd25519(message, secretHex) {
  const msg = typeof message === 'string' ? utf8(message) : message;
  return bytesToHex(await ed.signAsync(msg, hexToBytes(secretHex)));
}
export async function generateKeypair() {
  const { secretKey, publicKey } = await ed.keygenAsync();
  return { secretHex: bytesToHex(secretKey), publicHex: bytesToHex(publicKey) };
}
export async function sha256Hex(text) {
  const d = await globalThis.crypto.subtle.digest('SHA-256', utf8(text));
  return bytesToHex(new Uint8Array(d));
}

// JSON canônico: chaves ordenadas, sem espaços.
export function canonicalJSON(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonicalJSON).join(',') + ']';
  return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ':' + canonicalJSON(v[k])).join(',') + '}';
}
