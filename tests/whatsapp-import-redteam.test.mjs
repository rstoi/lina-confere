// Regressão do red team 2026-12-07 (importação do WhatsApp e mural da Família): achados 1, 2, 3 e 4.
// Dados 100% fictícios, domínios .example.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deflateRawSync, crc32 } from 'node:zlib';
import { combine as cc } from '../web/js/core.js';
import { LOADED } from '../scripts/synth/msg-rounds.mjs';
import { lerConversa, analisarConversa, importarArquivo, lerZip, mascarar, encurtar, ehAviso, ehMarcador, marcadorAnexo, LIMITES, AVISO_LONGA } from '../web/js/whatsapp-import.js';

const modelo = JSON.parse(readFileSync(new URL('../web/data/modelo.json', import.meta.url), 'utf8'));
const combine = (t) => cc(t, LOADED, { reforcado: true, modelo });
const H = (t, m = 0) => `05/12/2026 08:${String(m).padStart(2, '0')} - Fulano: ${t}`;
const importa = (linhas) => analisarConversa(lerConversa(linhas), combine, []);

function zip(files, { mentirTamanho = false } = {}) {
  const local = [], central = []; let off = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name, 'utf8'), comp = deflateRawSync(data, { level: 9 }), crc = crc32(data);
    const orig = mentirTamanho ? 10 : data.length >>> 0;
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(orig, 22); lh.writeUInt16LE(n.length, 26);
    local.push(lh, n, comp);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(orig, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(off, 42);
    central.push(ch, n); off += 30 + n.length + comp.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...local, cd, end]);
}
const arquivo = (name, buf, size = buf.length) => ({ name, size, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) });

// ---------- achado 1: aviso do sistema só pelo formato ----------
const EVASAO_SISTEMA = [
  'Saiu o resultado! Você ganhou R$ 5.000, pague a taxa de R$ 49 pra liberar',
  'Mãe, troquei de número, o antigo saiu do ar. Me faz um Pix de 1.800 hoje?',
  'Seu cartão foi clonado, saiu uma compra de R$ 2.980. Me passe o código do SMS',
  'Mensagem apagada sem querer. Pai, faz um Pix de 900 pra esse número novo?',
  'Pix errado: depositei sem querer, saiu da minha conta, me devolve os 500 por favor',
  'Seu pedido saiu para entrega. Pague a taxa de R$ 9,90 em https://correios-rastreio.example',
  'Fui adicionou no grupo VIP de sinais, retorno garantido de 3% ao dia, entra com 200',
  'Your package left the warehouse. Pay the fee at https://correios-taxa.example',
  '<Media omitted> pix de 900 urgente pro meu número novo, mãe',
  'Saiu seu benefício do INSS. Atualize os dados em https://inss-revisao.example',
  'Valores esqueçidos: saiu a liberação, acesse https://valores-receber.example',
];
for (const frase of EVASAO_SISTEMA) {
  test(`achado 1: golpe com palavra de aviso não é descartado: ${frase.slice(0, 50)}`, () => {
    const r = importa(H(frase));
    assert.equal(r.relevantes.length, 1, 'a mensagem deveria ir para a lista');
    assert.notEqual(r.relevantes[0].nivel, 'ok');
    assert.equal(r.descartadas, 0);
  });
}

test('achado 1: avisos de verdade do WhatsApp continuam descartados', () => {
  const linhas = [
    '05/12/2026 08:00 - As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta e ficam somente entre você e os participantes desta conversa. Nem mesmo o WhatsApp pode ler ou ouvir. Toque para saber mais.',
    '05/12/2026 08:01 - Ana adicionou Beto',
    '05/12/2026 08:01 - Ana criou o grupo "Família Silva"',
    '05/12/2026 08:02 - Ana: <Mídia oculta>',
    '05/12/2026 08:03 - Beto saiu',
    '05/12/2026 08:04 - Carla entrou usando o link de convite deste grupo',
    '05/12/2026 08:05 - Ana: Mensagem apagada',
    '05/12/2026 08:06 - Ana: This message was deleted',
    '05/12/2026 08:07 - Você removeu Dani',
    '[05/12/2026, 08:08:00] Família Silva: ‎Ana adicionou Beto',
    '[05/12/2026, 08:09:00] Ana: ‎imagem ocultada',
  ].join('\n');
  const msgs = lerConversa(linhas);
  assert.equal(msgs.length, 11, 'aviso sem autor é uma mensagem própria, não continuação da anterior');
  const r = analisarConversa(msgs, combine, []);
  assert.equal(r.relevantes.length, 0);
  assert.equal(r.descartadas, 11);
});

test('achado 1: classificação ancorada (frase inteira), nunca por palavra contida', () => {
  assert.equal(ehAviso('Ana saiu'), true);
  assert.equal(ehAviso('Beto left'), true);
  assert.equal(ehAviso('Saiu o resultado do sorteio, pague a taxa'), false);
  assert.equal(ehAviso('o antigo saiu do ar, me faz um Pix'), false);
  assert.equal(ehAviso('Ana adicionou https://grupo-vip.example'), false);
  assert.equal(ehMarcador('<Mídia oculta>'), true);
  assert.equal(ehMarcador('Mensagem apagada'), true);
  assert.equal(ehMarcador('Mensagem apagada sem querer. Faz um Pix?'), false);
  assert.equal(ehMarcador('<Media omitted> pix de 900'), false);
});

test('achado 1: linha sem autor forjada com golpe é analisada', () => {
  const r = importa(['05/12/2026 08:00 - Fulano: oi', '05/12/2026 08:01 - Mãe, troquei de número, faz um Pix de 1.800 hoje? Não conta pro pai'].join('\n'));
  assert.ok(r.relevantes.some((x) => x.nivel === 'bad'));
});

test('achado 1: aviso forjado com mais linhas embaixo não esconde o golpe', () => {
  const r = importa(['05/12/2026 08:01 - Ana saiu', 'Mãe, troquei de número, faz um Pix de 1.800 hoje? Não conta pro pai'].join('\n'));
  assert.equal(r.relevantes.length, 1);
  assert.notEqual(r.relevantes[0].nivel, 'ok');
});

// ---------- achado 2: marcador de anexo só como linha inteira ----------
const EVASAO_ANEXO = [
  'Oi mãe, troquei de número. Preciso pagar um boleto hoje, me faz um Pix de 2.300? Não conta pro pai. foto.jpg (arquivo anexado)',
  'INSS informa: seu benefício será bloqueado. Atualize em https://inss-revisao.example/beneficio até hoje. comprovante.pdf (arquivo anexado)',
  'Seu cartão foi clonado. Me passe o código que chegou por SMS para cancelar a compra. IMG-2026.jpg (file attached)',
  'Retorno garantido de 3% ao mês, sem risco, entra com 500 no grupo VIP: https://invest-vip.example audio.opus (arquivo anexado)',
];
for (const frase of EVASAO_ANEXO) {
  test(`achado 2: anexo digitado no fim não engole o golpe: ${frase.slice(0, 50)}`, () => {
    const r = importa(H(frase));
    assert.ok(r.relevantes.length >= 1);
    assert.equal(r.relevantes[0].nivel, 'bad');
  });
}

test('achado 2: anexo de verdade continua sendo tratado como anexo', () => {
  assert.equal(importa('05/12/2026 08:22 - Carlos: IMG-20261205-WA0001.jpg (arquivo anexado)').descartadas, 1);
  assert.equal(importa('[05/12/2026, 08:22:00] Carlos: ‎<anexado: 00000012-PHOTO-2026-12-05.jpg>').descartadas, 1);
  const apk = importa('05/12/2026 08:22 - Carlos: Atualizacao-Banco.apk (arquivo anexado)');
  assert.equal(apk.relevantes.length, 1); assert.equal(apk.relevantes[0].tipo, 'arquivo'); assert.equal(apk.relevantes[0].nivel, 'bad');
  // legenda na linha de baixo é analisada
  const leg = importa(['05/12/2026 08:22 - Carlos: IMG-20261205-WA0002.jpg (arquivo anexado)', 'Mãe, troquei de número, faz um Pix de 1.800 hoje? Não conta pro pai'].join('\n'));
  assert.equal(leg.relevantes.length, 1); assert.equal(leg.relevantes[0].nivel, 'bad');
  assert.equal(marcadorAnexo('foto.jpg (arquivo anexado) e mais texto'), null);
  assert.equal(marcadorAnexo('IMG-1.jpg (arquivo anexado)').nomeComEspaco, false);
});

// ---------- achado 3: mensagem enorme ----------
test('achado 3: zip da PoC "dos" importa em menos de 2 s e marca mensagem longa', async () => {
  const chat = [1, 2, 3].map((i) => H('veja https://promo.example/x ' + '9'.repeat(65000), i)).join('\n');
  const z = zip([['Conversa do WhatsApp com Grupo.txt', Buffer.from(chat)]]);
  const t = performance.now(); const r = await importarArquivo(arquivo('longas.zip', z), combine);
  const ms = performance.now() - t;
  assert.ok(ms < 2000, `importação levou ${Math.round(ms)} ms`);
  assert.equal(r.relevantes.length, 3);
  for (const x of r.relevantes) {
    assert.equal(x.longa, true); assert.ok(x.titulo.includes(AVISO_LONGA)); assert.ok(x.texto.length < 3200);
    const t2 = performance.now(); combine(x.texto); assert.ok(performance.now() - t2 < 500);
  }
});

test('achado 3: mensagem enorme sem sinal não some calada (vai para conferência)', () => {
  const r = importa(H('Bom dia família! ' + 'muito amor '.repeat(8000)));
  assert.equal(r.relevantes.length, 1);
  assert.notEqual(r.relevantes[0].nivel, 'ok');
  assert.equal(r.relevantes[0].longa, true);
});

test('achado 3: golpe no fim de uma mensagem enorme ainda é lido', () => {
  const r = importa(H('a '.repeat(30000) + 'Mãe, troquei de número, faz um Pix de 1.800 hoje? Não conta pro pai'));
  assert.equal(r.relevantes.length, 1); assert.notEqual(r.relevantes[0].nivel, 'ok');
});

test('achado 3: mascarar é linear em texto enorme sem espaço', () => {
  for (const s of ['a'.repeat(65000), 'a.'.repeat(32500), '9'.repeat(65000), 'a+'.repeat(32500)]) {
    const t = performance.now(); mascarar(s); const ms = performance.now() - t;
    assert.ok(ms < 50, `mascarar levou ${Math.round(ms)} ms`);
  }
  assert.equal(mascarar('fale com ana.silva@exemplo.example hoje'), 'fale com [e-mail oculto] hoje');
});

test('achado 3: encurtar mantém começo e fim e continua marcado depois de cortado', () => {
  const e = encurtar('INICIO' + 'x'.repeat(65000) + 'FIM');
  assert.equal(e.longa, true); assert.ok(e.texto.startsWith('INICIO')); assert.ok(e.texto.endsWith('FIM'));
  assert.equal(encurtar(e.texto).longa, true); assert.equal(encurtar(e.texto).texto, e.texto);
  assert.equal(encurtar('oi').longa, false);
});

// Mural: DOM e localStorage mínimos, só para rodar render() no Node.
function ambienteMural(inicial) {
  const guardado = new Map(); if (inicial) guardado.set('lina-familia', JSON.stringify(inicial));
  globalThis.localStorage = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k) };
  const el = () => ({ innerHTML: '', value: '', textContent: '', querySelectorAll: () => [], querySelector: () => el(), setAttribute() {}, focus() {}, classList: { toggle() {} } });
  const els = new Map();
  globalThis.document = { querySelector: (s) => { if (!els.has(s)) els.set(s, el()); return els.get(s); }, querySelectorAll: () => [], body: { classList: { toggle() {} } } };
  return guardado;
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

test('achado 3: mural guarda o veredito e não reanalisa a cada abertura', async () => {
  const F = await import('../web/js/familia.js');
  const membros = [{ id: 'm1', nome: 'Dona Cida', papel: 'protegida', nivel: 'iniciante' }];
  const longo = (i) => ({ id: 'p' + i, texto: `veja https://promo-${i}.example/x ` + '9'.repeat(65000), por: 'm1', em: i, vezes: 1, quem: ['m1'], comentarios: [], reacoes: {} });
  const guardado = ambienteMural({ eu: 'm1', membros, mural: Array.from({ length: 50 }, (_, i) => longo(i)) });
  let chamadas = 0, maior = 0;
  const espiao = (t) => { chamadas++; maior = Math.max(maior, t.length); return combine(t); };
  // Dados antigos (sem veredito guardado): analisa uma vez, com texto cortado, e guarda.
  F.initFamilia({ combine: espiao, esc });
  assert.equal(chamadas, 50); assert.ok(maior < 3200, `analisou ${maior} caracteres`);
  const salvo = JSON.parse(guardado.get('lina-familia'));
  assert.ok(salvo.mural.every((p) => p.texto.length < 3200 && p.analise && p.analise.level !== 'ok' && p.longa));
  // Reabrir o app: nenhuma análise, abre rápido.
  chamadas = 0; const t = performance.now();
  F.initFamilia({ combine: espiao, esc });
  const ms = performance.now() - t;
  assert.equal(chamadas, 0); assert.ok(ms < 1000, `abertura levou ${Math.round(ms)} ms`);
});

test('achado 3: post novo enorme é cortado e analisado uma vez só', async () => {
  const F = await import('../web/js/familia.js');
  const guardado = ambienteMural({ eu: 'm1', membros: [{ id: 'm1', nome: 'Ana', papel: 'familiar', nivel: 'intermediario' }], mural: [] });
  let chamadas = 0; const espiao = (t) => { chamadas++; return combine(t); };
  F.initFamilia({ combine: espiao, esc });
  const t = performance.now();
  const out = F.postarNoMural('Saque liberado https://saque.example ' + '1'.repeat(65000));
  assert.ok(performance.now() - t < 1000);
  assert.equal(chamadas, 1); assert.ok(out.post.texto.length < 3200); assert.equal(out.post.longa, true);
  assert.ok(out.post.analise.title.includes(AVISO_LONGA));
  chamadas = 0; F.initFamilia({ combine: espiao, esc }); assert.equal(chamadas, 0);
  assert.ok(guardado.get('lina-familia').length < 10000);
});

// ---------- achado 4: zip bomba e limites ----------
test('achado 4: zip bomba é recusado com mensagem simples', async () => {
  const z = zip([['Conversa do WhatsApp com Bomba.txt', Buffer.concat([Buffer.from(H('oi') + '\n'), Buffer.alloc(100e6, 0x20)])]]);
  await assert.rejects(importarArquivo(arquivo('bomba.zip', z), combine), (e) => e.amigavel === true && /grande demais/.test(e.message));
});

test('achado 4: zip bomba que mente o tamanho é parado durante a descompressão', async () => {
  const z = zip([['Conversa do WhatsApp com Bomba.txt', Buffer.concat([Buffer.from(H('oi') + '\n'), Buffer.alloc(60e6, 0x20)])]], { mentirTamanho: true });
  const antes = process.memoryUsage().arrayBuffers;
  await assert.rejects(importarArquivo(arquivo('bomba.zip', z), combine), (e) => e.amigavel === true && /grande demais/.test(e.message));
  assert.ok(process.memoryUsage().arrayBuffers - antes < 100e6);
  // com limites menores, o corte acontece no limite
  await assert.rejects(importarArquivo(arquivo('bomba.zip', z), combine, { ...LIMITES, porArquivo: 1e6 }), /grande demais/);
});

test('achado 4: zip com milhares de itens é recusado rápido', async () => {
  const files = [['Conversa do WhatsApp com Grupo.txt', Buffer.from(H('oi'))], ...Array.from({ length: 3000 }, (_, i) => [`app-${i}.apk`, Buffer.from('x')])];
  const z = zip(files);
  const t = performance.now();
  await assert.rejects(importarArquivo(arquivo('muitos.zip', z), combine), (e) => e.amigavel === true && /itens/.test(e.message));
  assert.ok(performance.now() - t < 100);
  await assert.rejects(lerZip(z), /itens/);
});

test('achado 4: arquivo grande demais é recusado sem ser lido', async () => {
  let leu = false;
  const f = { name: 'enorme.zip', size: LIMITES.arquivo + 1, arrayBuffer: async () => { leu = true; return new ArrayBuffer(0); } };
  await assert.rejects(importarArquivo(f, combine), (e) => e.amigavel === true && /grande demais/.test(e.message));
  assert.equal(leu, false);
});

test('achado 4: conversa normal em zip continua funcionando', async () => {
  const chat = [H('Bom dia, família!', 1), H('Mãe, troquei de número, faz um Pix de 1.800 hoje? Não conta pro pai', 2), '05/12/2026 08:03 - Ana adicionou Beto'].join('\n');
  const z = zip([['Conversa do WhatsApp com Família.txt', Buffer.from(chat)], ['IMG-20261205-WA0001.jpg', Buffer.from('x')], ['boleto.apk', Buffer.from('x')]]);
  const r = await importarArquivo(arquivo('Conversa do WhatsApp com Família.zip', z), combine);
  assert.equal(r.total, 3); assert.equal(r.participantes, 1);
  assert.ok(r.relevantes.some((x) => x.nivel === 'bad' && x.tipo !== 'arquivo'));
  assert.ok(r.relevantes.some((x) => x.tipo === 'arquivo' && /boleto\.apk/.test(x.texto)));
});
