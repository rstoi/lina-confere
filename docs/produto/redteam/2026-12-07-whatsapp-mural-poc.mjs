// Provas de conceito do red team 2026-12-07 (importação do WhatsApp e mural da Família). Só local, dados fictícios.
// Uso: node docs/produto/redteam/2026-12-07-whatsapp-mural-poc.mjs [evasao|dos|bomba|convite]   (gera arquivos em /tmp/lina-rt/)
import { deflateRawSync, crc32 } from 'node:zlib';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { combine as cc } from '../../../web/js/core.js';
import { LOADED } from '../../../scripts/synth/msg-rounds.mjs';
import { lerConversa, analisarConversa, importarArquivo } from '../../../web/js/whatsapp-import.js';

const OUT = '/tmp/lina-rt'; mkdirSync(OUT, { recursive: true });
const modelo = JSON.parse(readFileSync(new URL('../../../web/data/modelo.json', import.meta.url), 'utf8'));
const combine = (t) => cc(t, LOADED, { reforcado: true, modelo });
const H = (t, m = 0) => `05/12/2026 08:${String(m).padStart(2, '0')} - Fulano: ${t}`;
function zip(files) {
  const local = [], central = []; let off = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name, 'utf8'), comp = deflateRawSync(data, { level: 9 }), crc = crc32(data);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length >>> 0, 22); lh.writeUInt16LE(n.length, 26);
    local.push(lh, n, comp);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length >>> 0, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(off, 42);
    central.push(ch, n); off += 30 + n.length + comp.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...local, cd, end]);
}
const fakeFile = (name, buf) => ({ name, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) });

export const EVASOES = [
  'Saiu o resultado! Você ganhou R$ 5.000, pague a taxa de R$ 49 pra liberar',
  'Mãe, troquei de número, o antigo saiu do ar. Me faz um Pix de 1.800 hoje?',
  'Seu cartão foi clonado, saiu uma compra de R$ 2.980. Me passe o código do SMS',
  'Mensagem apagada sem querer. Pai, faz um Pix de 900 pra esse número novo?',
  'Pix errado: depositei sem querer, saiu da minha conta, me devolve os 500 por favor',
  'Seu pedido saiu para entrega. Pague a taxa de R$ 9,90 em https://correios-rastreio.example',
  'Oi mãe, troquei de número. Preciso pagar um boleto hoje, me faz um Pix de 2.300? Não conta pro pai. foto.jpg (arquivo anexado)',
  'INSS informa: seu benefício será bloqueado. Atualize em https://inss-revisao.example/beneficio até hoje. comprovante.pdf (arquivo anexado)',
  'Seu cartão foi clonado. Me passe o código que chegou por SMS para cancelar a compra. IMG-2026.jpg (file attached)',
  'boleto.html (arquivo anexado)', 'nota-fiscal.svg (arquivo anexado)', 'app-seguranca.ipa (arquivo anexado)',
  '[05/12/2026, 08:25:00] Fulano: <anexado: 00000012-fatura.exe.>',
];

const modo = process.argv[2] || 'evasao';
if (modo === 'evasao') {
  for (const m of EVASOES) {
    const linha = m.startsWith('[') ? m : H(m);
    const r = analisarConversa(lerConversa(linha), combine, []);
    console.log(`${r.relevantes.length ? 'PEGOU ' + r.relevantes[0].nivel : 'DESCARTADA'}\t(sozinha: ${combine(m).level})\t${m}`);
  }
  writeFileSync(`${OUT}/evasao.txt`, EVASOES.map((m, i) => (m.startsWith('[') ? m : H(m, i))).join('\n') + '\n');
  console.log(`\nImporte ${OUT}/evasao.txt em http://127.0.0.1:8080/#familia: a Lina diz que não achou golpe.`);
}
if (modo === 'dos') {
  const chat = [1, 2, 3].map((i) => H('veja https://promo.example/x ' + '9'.repeat(65000), i)).join('\n');
  const z = zip([['Conversa do WhatsApp com Grupo.txt', Buffer.from(chat)]]); writeFileSync(`${OUT}/longas.zip`, z);
  const t = performance.now(); const r = await importarArquivo(fakeFile('longas.zip', z), combine);
  console.log(`${OUT}/longas.zip (${z.length} bytes): importação levou ${Math.round(performance.now() - t)} ms; ${r.relevantes.length} itens pré-marcados para o mural`);
  const t2 = performance.now(); combine(r.relevantes[0].texto); console.log(`cada render do mural com 1 post desses: ${Math.round(performance.now() - t2)} ms (roda a cada abertura do app)`);
}
if (modo === 'bomba') {
  const mb = +(process.argv[3] || 400);
  const z = zip([['Conversa do WhatsApp com Bomba.txt', Buffer.concat([Buffer.from(H('oi') + '\n'), Buffer.alloc(mb * 1e6, 0x20)])]]);
  writeFileSync(`${OUT}/bomba.zip`, z);
  const t = performance.now(); await importarArquivo(fakeFile('bomba.zip', z), combine).catch((e) => console.log('erro', e.message));
  console.log(`${OUT}/bomba.zip: ${z.length} bytes viram ${mb} MB; ${Math.round(performance.now() - t)} ms; rss ${Math.round(process.memoryUsage().rss / 1e6)} MB`);
}
if (modo === 'convite') {
  const conv = { c: 'Central de Segurança Glina (ligue 0800 000 0000 antes de qualquer Pix) e Lucas (neto)', f: 'Família Silva',
    m: [['Lucas (neto)', 'conselheiro', 'avancado'], ['Dona Cida', 'protegida', 'iniciante'], ['X', 'constructor', '__proto__']] };
  console.log('http://127.0.0.1:8080/?convite=' + Buffer.from(JSON.stringify(conv)).toString('base64url') + '#familia');
}
