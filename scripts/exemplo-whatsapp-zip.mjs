// Gera web/data/exemplo-grupo-whatsapp.zip: conversa FICTÍCIA de grupo no formato do "Exportar conversa" do WhatsApp (Android),
// com conversa pessoal (que a Lina deve descartar), golpes, links e um anexo perigoso. Uso: node scripts/exemplo-whatsapp-zip.mjs
import { deflateRawSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const chat = `05/12/2026 08:01 - As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta.
05/12/2026 08:02 - Tia Rosa: Bom dia família! Hoje tem bolo de fubá aqui em casa 🎂
05/12/2026 08:03 - Carlos: Bom dia tia! Passo aí às 16h
05/12/2026 08:05 - Tia Rosa: Recebi isso, é verdade? "INSS informa: seu benefício será bloqueado. Atualize seus dados em https://inss-revisao.example/beneficio até hoje."
05/12/2026 08:07 - Marina: O exame da vó deu tudo certo, graças a Deus
05/12/2026 08:09 - Carlos: Que alívio! Beijo pra ela
05/12/2026 08:15 - Seu Jorge: Oi pessoal, troquei de número. Preciso pagar um boleto hoje, alguém me faz um Pix de 1.800? Devolvo amanhã. Não comenta com ninguém.
05/12/2026 08:16 - Marina: Pai, meu CPF pra nota é 123.456.789-09
05/12/2026 08:20 - Tia Rosa: Olha que oferta: ganhe 50% de desconto, acesse https://loja-ofertas.example agora, só hoje!
05/12/2026 08:22 - Carlos: comprovante_pagamento.pdf.apk (arquivo anexado)
05/12/2026 08:23 - Carlos: Esse arquivo chegou num grupo, não sei o que é
05/12/2026 08:30 - Marina: Alguém vai na missa amanhã?
05/12/2026 08:31 - Tia Rosa: Eu vou! Às 9h
05/12/2026 08:40 - Seu Jorge: <Mídia oculta>
05/12/2026 08:45 - Carlos: Fiquei sabendo de um investimento com retorno garantido de 3% ao mês, sem risco. É só depositar no app que te mando o link.
05/12/2026 08:50 - Marina: Vou levar o refrigerante
`;

const files = [
  ['Conversa do WhatsApp com Família Unida.txt', Buffer.from(chat, 'utf8')],
  ['comprovante_pagamento.pdf.apk', Buffer.from('arquivo ficticio de demonstracao - nao e um programa', 'utf8')],
];
const local = [], central = []; let off = 0;
for (const [name, data] of files) {
  const n = Buffer.from(name, 'utf8'), comp = deflateRawSync(data), crc = crc32(data);
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
  lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(n.length, 26);
  local.push(lh, n, comp);
  const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10);
  ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(off, 42);
  central.push(ch, n);
  off += 30 + n.length + comp.length;
}
const cd = Buffer.concat(central), end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
writeFileSync('web/data/exemplo-grupo-whatsapp.zip', Buffer.concat([...local, cd, end]));
console.log('web/data/exemplo-grupo-whatsapp.zip');
