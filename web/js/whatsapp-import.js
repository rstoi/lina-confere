// Importar conversa exportada do WhatsApp (.zip ou .txt), só no aparelho.
// Lê as mensagens, encontra o que importa para segurança (golpes, links, arquivos perigosos) e DESCARTA o resto:
// conversa pessoal não é guardada nem mostrada. Autores viram "Participante N"; CPF, cartão e e-mail são mascarados.

// ---------- zip mínimo (sem biblioteca): diretório central + deflate via DecompressionStream ----------
export async function lerZip(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('não parece um arquivo .zip');
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const arquivos = [];
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const flags = dv.getUint16(p + 8, true), metodo = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true), tamOrig = dv.getUint32(p + 24, true);
    const ln = dv.getUint16(p + 28, true), le = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const nome = dec.decode(u8.subarray(p + 46, p + 46 + ln));
    arquivos.push({ nome, metodo, tam, tamOrig, off, cifrado: !!(flags & 1) });
    p += 46 + ln + le + lc;
  }
  const ler = async (a) => {
    const ln = dv.getUint16(a.off + 26, true), le = dv.getUint16(a.off + 28, true);
    const dados = u8.subarray(a.off + 30 + ln + le, a.off + 30 + ln + le + a.tam);
    if (a.metodo === 0) return dados;
    if (a.metodo !== 8) throw new Error('compressão não suportada');
    const s = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  };
  return { arquivos, ler };
}

// ---------- texto exportado (Android e iPhone, pt-BR e en) ----------
const RE_ANDROID = /^(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s+(\d{1,2}:\d{2})(?::\d{2})?\s*(?:[AaPp]\.?\s?[Mm]\.?)?\s+-\s+([^:]+?):\s([\s\S]*)$/;
const RE_IOS = /^‎?\[(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s+(\d{1,2}:\d{2})(?::\d{2})?[^\]]*\]\s+([^:]+?):\s([\s\S]*)$/;
export function lerConversa(texto) {
  const msgs = [];
  for (const linha0 of texto.replace(/\r/g, '').split('\n')) {
    const linha = linha0.replace(/^‎/, '');
    const m = linha.match(RE_IOS) || linha.match(RE_ANDROID);
    if (m) msgs.push({ data: m[1], hora: m[2], autor: m[3].trim(), texto: m[4].replace(/‎/g, '') });
    else if (msgs.length && linha.trim()) msgs[msgs.length - 1].texto += '\n' + linha.replace(/‎/g, '');
  }
  return msgs;
}

// ---------- arquivos ----------
const EXEC = /\.(apk|exe|scr|bat|cmd|com|msi|js|jse|vbs|vbe|jar|ps1|hta|lnk|dll|iso|img|pif|reg|wsf|appx|xapk|apks|dmg|pkg|sh)$/i;
const MACRO = /\.(xlsm|docm|pptm|xlam|dotm)$/i;
const COMPACT = /\.(zip|rar|7z|tar|gz)$/i;
const DUPLA = /\.(jpe?g|png|pdf|docx?|mp4|txt)\.[a-z0-9]{2,5}$/i;
export function riscoArquivo(nome, cifrado = false) {
  const n = String(nome).split('/').pop();
  if (DUPLA.test(n) && EXEC.test(n)) return { nivel: 'bad', motivo: `Arquivo disfarçado: parece ${n.match(DUPLA)[1].toUpperCase()}, mas é um programa.` };
  if (EXEC.test(n)) return { nivel: 'bad', motivo: 'Arquivo de programa ou instalador. Pode instalar vírus ou dar controle do celular a golpistas. Não abra.' };
  if (MACRO.test(n)) return { nivel: 'warn', motivo: 'Documento com macros (programas escondidos). Só abra se tiver certeza de quem mandou.' };
  if (COMPACT.test(n)) return { nivel: 'warn', motivo: cifrado ? 'Arquivo compactado com senha: o antivírus não consegue olhar dentro.' : 'Arquivo compactado: pode esconder programas. Confira antes de abrir.' };
  return null;
}
const ANEXO = [/<anexado:\s*([^>]+)>/i, /<attached:\s*([^>]+)>/i, /^(.+?\.[a-z0-9]{2,5})\s+\((?:arquivo anexado|file attached)\)/im];
export function anexoDe(texto) { for (const r of ANEXO) { const m = texto.match(r); if (m) return m[1].trim(); } return null; }

// ---------- privacidade ----------
export function mascarar(t) {
  return String(t)
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF oculto]')
    .replace(/\b(?:\d[ -]?){13,19}\b/g, '[número de cartão oculto]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[e-mail oculto]');
}
const SISTEMA = /(mensagens e as chamadas são protegidas|messages and calls are end-to-end|criou o grupo|created group|adicionou|added|saiu|left|mudou o assunto|changed the subject|<Mídia oculta>|<Media omitted>|Mensagem apagada|This message was deleted|Você apagou)/i;

// Classifica tudo; devolve só o que é relevante para segurança e a contagem do que foi descartado.
export function analisarConversa(msgs, combine, arquivosZip = []) {
  const autores = new Map(); const apelido = (a) => { if (!autores.has(a)) autores.set(a, `Participante ${autores.size + 1}`); return autores.get(a); };
  const relevantes = []; let descartadas = 0;
  for (const m of msgs) {
    const autor = apelido(m.autor);
    const nomeAnexo = anexoDe(m.texto);
    if (nomeAnexo) {
      const zipInfo = arquivosZip.find((a) => a.nome.split('/').pop() === nomeAnexo);
      const r = riscoArquivo(nomeAnexo, zipInfo?.cifrado);
      if (r) { relevantes.push({ tipo: 'arquivo', texto: `Arquivo recebido no grupo: ${nomeAnexo}`, nivel: r.nivel, titulo: r.motivo, autor, data: `${m.data} ${m.hora}` }); continue; }
      const resto = m.texto.replace(ANEXO.find((x) => x.test(m.texto)) || /$^/, '').trim();
      if (!resto) { descartadas++; continue; }
      m.texto = resto;
    }
    if (SISTEMA.test(m.texto) && m.texto.length < 120) { descartadas++; continue; }
    let c; try { c = combine(m.texto); } catch { descartadas++; continue; }
    const temLink = /https?:\/\/|www\./i.test(m.texto);
    // Relevante só com sinal real: golpe, sinal nas regras, link, ou item que não é oficial. Conversa comum é descartada
    // (sem isso, mensagem sem link nem sinal viraria "atenção" e conversa pessoal seria guardada).
    const sinal = c.h && c.h.risk && c.h.risk !== 'baixo';
    const itemSuspeito = (c.items || []).some((i) => i.r && i.r.verdict !== 'oficial');
    if (c.level === 'bad' || sinal || itemSuspeito || (temLink && c.level !== 'ok')) {
      relevantes.push({ tipo: temLink ? 'link' : 'mensagem', texto: mascarar(m.texto), nivel: c.level, titulo: c.title, autor, data: `${m.data} ${m.hora}` });
    } else descartadas++;
  }
  // arquivos de risco que estão no zip mas não foram citados no texto
  for (const a of arquivosZip) {
    const nome = a.nome.split('/').pop();
    if (/\.txt$/i.test(nome) || relevantes.some((r) => r.texto.endsWith(nome))) continue;
    const r = riscoArquivo(nome, a.cifrado);
    if (r) relevantes.push({ tipo: 'arquivo', texto: `Arquivo no pacote exportado: ${nome}`, nivel: r.nivel, titulo: r.motivo, autor: '—', data: '' });
  }
  return { total: msgs.length, descartadas, participantes: autores.size, relevantes };
}

// Lê um File (.zip ou .txt) e devolve a análise.
export async function importarArquivo(file, combine) {
  const buf = await file.arrayBuffer();
  let texto = '', arquivos = [];
  if (/\.zip$/i.test(file.name) || new DataView(buf).getUint32(0, true) === 0x04034b50) {
    const z = await lerZip(buf); arquivos = z.arquivos;
    const chat = arquivos.find((a) => /\.txt$/i.test(a.nome) && !a.cifrado);
    if (!chat) throw new Error('não encontrei o texto da conversa dentro do .zip');
    texto = new TextDecoder().decode(await z.ler(chat));
  } else texto = new TextDecoder().decode(buf);
  const msgs = lerConversa(texto);
  if (!msgs.length) throw new Error('não reconheci mensagens do WhatsApp neste arquivo');
  const grupo = file.name.replace(/\.(zip|txt)$/i, '').replace(/^(Conversa do WhatsApp com|WhatsApp Chat with|WhatsApp Chat -)\s*/i, '').trim() || 'grupo';
  return { grupo, ...analisarConversa(msgs, combine, arquivos) };
}
