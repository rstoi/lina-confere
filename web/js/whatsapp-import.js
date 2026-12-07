// Importar conversa exportada do WhatsApp (.zip ou .txt), só no aparelho.
// Lê as mensagens, encontra o que importa para segurança (golpes, links, arquivos perigosos) e DESCARTA o resto:
// conversa pessoal não é guardada nem mostrada. Autores viram "Participante N"; CPF, cartão e e-mail são mascarados.

// ---------- limites (zip bomba, arquivo gigante, mensagem gigante) ----------
export const LIMITES = {
  arquivo: 50 * 1024 * 1024,            // tamanho do .zip ou .txt escolhido
  entradas: 2000,                       // arquivos dentro do .zip
  porArquivo: 20 * 1024 * 1024,         // texto descomprimido de um arquivo do .zip
  descomprimidoTotal: 40 * 1024 * 1024, // soma de tudo o que é descomprimido nesta importação
};
// Erro com texto simples, para mostrar à pessoa.
const recusa = (msg) => Object.assign(new Error(msg), { amigavel: true });
const MB = (b) => Math.round(b / (1024 * 1024));

// ---------- zip mínimo (sem biblioteca): diretório central + deflate via DecompressionStream ----------
export async function lerZip(buf, lim = LIMITES) {
  const u8 = new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('não parece um arquivo .zip');
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  if (n > lim.entradas) throw recusa(`o arquivo tem ${n} itens dentro, muito mais do que uma conversa exportada (o limite é ${lim.entradas}). Pode ser um arquivo feito para travar o celular. Não abra`);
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
  let total = 0;
  const grande = () => recusa(`o texto da conversa é grande demais para conferir aqui (o limite é ${MB(lim.porArquivo)} MB). Pode ser um arquivo feito para travar o celular. Se for uma conversa de verdade, exporte um grupo menor`);
  const ler = async (a) => {
    // O tamanho declarado no zip pode mentir: confere antes (barato) e de novo enquanto descomprime.
    if (a.tamOrig > lim.porArquivo || total + a.tamOrig > lim.descomprimidoTotal) throw grande();
    const ln = dv.getUint16(a.off + 26, true), le = dv.getUint16(a.off + 28, true);
    const dados = u8.subarray(a.off + 30 + ln + le, a.off + 30 + ln + le + a.tam);
    if (a.metodo === 0) {
      if (dados.length > lim.porArquivo || total + dados.length > lim.descomprimidoTotal) throw grande();
      total += dados.length; return dados;
    }
    if (a.metodo !== 8) throw new Error('compressão não suportada');
    const leitor = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const partes = []; let lido = 0;
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      lido += value.length; total += value.length;
      if (lido > lim.porArquivo || total > lim.descomprimidoTotal) { try { await leitor.cancel(); } catch {} throw grande(); }
      partes.push(value);
    }
    const out = new Uint8Array(lido); let o = 0;
    for (const x of partes) { out.set(x, o); o += x.length; }
    return out;
  };
  return { arquivos, ler };
}

// ---------- texto exportado (Android e iPhone, pt-BR e en) ----------
const RE_ANDROID = /^(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s+(\d{1,2}:\d{2})(?::\d{2})?\s*(?:[AaPp]\.?\s?[Mm]\.?)?\s+-\s+([^:]+?):\s([\s\S]*)$/;
const RE_IOS = /^‎?\[(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s+(\d{1,2}:\d{2})(?::\d{2})?[^\]]*\]\s+([^:]+?):\s([\s\S]*)$/;
// Linha com data e hora mas sem "Autor: " (formato dos avisos do grupo no Android).
const RE_SEM_AUTOR = /^(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s+(\d{1,2}:\d{2})(?::\d{2})?\s*(?:[AaPp]\.?\s?[Mm]\.?)?\s+-\s+(.+)$/;
export const SEM_AUTOR = '(aviso do grupo)';
export function lerConversa(texto) {
  const msgs = [];
  for (const linha0 of texto.replace(/\r/g, '').split('\n')) {
    const linha = linha0.replace(/^‎/, '');
    const m = linha.match(RE_IOS) || linha.match(RE_ANDROID);
    const s = m ? null : linha.match(RE_SEM_AUTOR);
    if (m) msgs.push({ data: m[1], hora: m[2], autor: m[3].trim(), texto: m[4].replace(/‎/g, '') });
    else if (s) msgs.push({ data: s[1], hora: s[2], autor: SEM_AUTOR, texto: s[3].replace(/‎/g, ''), semAutor: true });
    else if (msgs.length && linha.trim()) {
      const ult = msgs[msgs.length - 1];
      ult.texto += '\n' + linha.replace(/‎/g, '');
      // Aviso do grupo de verdade tem uma linha só. Se continuou, é texto digitado por alguém: vai ser analisado.
      if (ult.semAutor) ult.semAutor = false;
    }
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
// Anexo só quando a PRIMEIRA LINHA inteira é o marcador do WhatsApp, nunca no meio ou no fim de um texto.
// Devolve { nome, resto, nomeComEspaco } ou null; "resto" são as linhas seguintes (a legenda).
const ANEXO = [
  /^\s*<(?:anexado|attached):\s*([^<>\n]{1,200})>\s*$/i,
  /^\s*([^\n]{1,200}?\.[a-z0-9]{2,12})\s+\((?:arquivo anexado|file attached)\)\s*$/i,
];
export function marcadorAnexo(texto) {
  const t = String(texto); const i = t.indexOf('\n');
  const primeira = i < 0 ? t : t.slice(0, i), resto = i < 0 ? '' : t.slice(i + 1).trim();
  for (const r of ANEXO) {
    const m = primeira.match(r);
    if (m) { const nome = m[1].trim(); return { nome, resto, nomeComEspaco: /\s/.test(nome) }; }
  }
  return null;
}
export function anexoDe(texto) { return marcadorAnexo(texto)?.nome ?? null; }

// ---------- privacidade ----------
// Quantificadores limitados: continua linear em texto enorme sem espaço.
export function mascarar(t) {
  return String(t)
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF oculto]')
    .replace(/\b(?:\d[ -]?){13,19}\b/g, '[número de cartão oculto]')
    .replace(/(?<![\w.+-])[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,8}/g, '[e-mail oculto]');
}

// ---------- avisos do sistema ----------
// Só pelo FORMATO: a mensagem inteira tem de ser o aviso. Nunca por palavra contida ("saiu", "left", "adicionou"...).
// Marcadores que o WhatsApp põe no lugar do conteúdo (vêm com autor): a mensagem inteira é igual ao marcador.
const MARCADOR = /^(?:<(?:Mídia oculta|Media omitted|Arquivo de mídia oculto)>|(?:imagem|vídeo|áudio|figurinha|GIF|documento|image|video|audio|sticker|document) (?:ocultad[oa]|omitid[oa]|omitted)|Mensagem apagada|Esta mensagem foi apagada|Essa mensagem foi apagada|This message was deleted|Você apagou esta mensagem|You deleted this message|null)$/i;
// Avisos do grupo (no Android vêm sem autor; no iPhone, em nome do grupo): nome curto + verbo + resto curto, sem link.
const NOME = String.raw`(?:Você|You|[^:\n]{1,60}?)`;
const AVISO = [
  /^(?:As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta|Messages and calls are end-to-end encrypted)\b[^\n]{0,240}$/i,
  new RegExp(String.raw`^${NOME} (?:adicionou|added|removeu|removed) [^:\n/@]{1,160}$`, 'i'),
  new RegExp(String.raw`^${NOME} (?:saiu|left|entrou|joined)$`, 'i'),
  new RegExp(String.raw`^${NOME} (?:entrou usando o link de convite deste grupo|joined using this group's invite link)$`, 'i'),
  new RegExp(String.raw`^${NOME} (?:criou o grupo|created group) [^\n/]{1,120}$`, 'i'),
  new RegExp(String.raw`^${NOME} (?:mudou o assunto|changed the subject|mudou a descrição do grupo|changed the group description|mudou a imagem deste grupo|changed this group's icon|apagou a imagem deste grupo|deleted this group's icon)[^\n/]{0,160}$`, 'i'),
  new RegExp(String.raw`^${NOME} (?:mudou para|changed to|mudou o número de telefone|changed their phone number)[^\n/]{0,80}$`, 'i'),
  new RegExp(String.raw`^(?:Você agora é admin(?:istrador)?|You're now an admin|${NOME} agora é admin(?:istrador)?|${NOME} is now an admin)$`, 'i'),
  new RegExp(String.raw`^(?:O código de segurança de|Your security code with) [^\n/]{1,80}(?:mudou|changed)\b[^\n/]{0,80}$`, 'i'),
];
export function ehMarcador(texto) { return MARCADOR.test(String(texto).trim()); }
export function ehAviso(texto) { const t = String(texto).trim(); return t.length <= 300 && !t.includes('\n') && AVISO.some((r) => r.test(t)); }

// ---------- mensagem enorme ----------
// As regras ficam lentas em texto gigante (65 mil caracteres travam o aparelho). Lê o começo e o fim.
export const LIMITE_TEXTO = { cabeca: 2000, cauda: 1000 };
export const AVISO_LONGA = 'Mensagem muito longa: a Lina leu só o começo e o fim. Confira com cuidado.';
const CORTE = /\n\[… \d+ caracteres não lidos …\]\n/;
export function encurtar(t, lim = LIMITE_TEXTO) {
  const s = String(t);
  // Texto que já foi cortado antes continua marcado como longo.
  if (s.length <= lim.cabeca + lim.cauda + 40) return { texto: s, longa: CORTE.test(s) };
  const omitidos = s.length - lim.cabeca - lim.cauda;
  return { texto: `${s.slice(0, lim.cabeca)}\n[… ${omitidos} caracteres não lidos …]\n${s.slice(-lim.cauda)}`, longa: true };
}

// Classifica tudo; devolve só o que é relevante para segurança e a contagem do que foi descartado.
export function analisarConversa(msgs, combine, arquivosZip = []) {
  const autores = new Map();
  const apelido = (a) => { if (a === SEM_AUTOR) return '—'; if (!autores.has(a)) autores.set(a, `Participante ${autores.size + 1}`); return autores.get(a); };
  const relevantes = []; let descartadas = 0;
  const zipPorNome = new Map(arquivosZip.map((a) => [a.nome.split('/').pop(), a]));
  const citados = new Set();
  const cache = new Map(); // a mesma mensagem repetida no grupo é analisada uma vez só
  const analisar = (t) => { if (!cache.has(t)) { let c = null; try { c = combine(t); } catch {} cache.set(t, c); } return cache.get(t); };
  for (const m of msgs) {
    const autor = apelido(m.autor), data = `${m.data} ${m.hora}`;
    let texto = m.texto;
    if (ehMarcador(texto)) { descartadas++; continue; }
    const anexo = marcadorAnexo(texto);
    if (anexo) {
      citados.add(anexo.nome);
      const r = riscoArquivo(anexo.nome, zipPorNome.get(anexo.nome)?.cifrado);
      if (r) {
        relevantes.push({ tipo: 'arquivo', texto: `Arquivo recebido no grupo: ${encurtar(anexo.nome, { cabeca: 150, cauda: 50 }).texto}`, nivel: r.nivel, titulo: r.motivo, autor, data });
        if (!anexo.resto && !anexo.nomeComEspaco) continue;
        if (!anexo.nomeComEspaco) texto = anexo.resto;
      } else if (!anexo.nomeComEspaco) {
        if (!anexo.resto) { descartadas++; continue; }
        texto = anexo.resto;
      }
      // Nome com espaço pode ser texto digitado imitando o marcador: a mensagem inteira é analisada.
    }
    const { texto: lido, longa } = encurtar(texto);
    const c = analisar(lido);
    if (!c) {
      if (longa) relevantes.push({ tipo: 'mensagem', texto: mascarar(lido), nivel: 'neutral', titulo: `Não consegui analisar. ${AVISO_LONGA}`, autor, data, longa: true });
      else descartadas++;
      continue;
    }
    const temLink = /https?:\/\/|www\./i.test(lido);
    // Relevante só com sinal real: golpe, sinal nas regras, link, ou item que não é oficial. Conversa comum é descartada
    // (sem isso, mensagem sem link nem sinal viraria "atenção" e conversa pessoal seria guardada).
    const sinal = c.h && c.h.risk && c.h.risk !== 'baixo';
    // Aviso do grupo (pelo formato) é descartado, a menos que as regras vejam golpe nele.
    if (ehAviso(lido) && c.level !== 'bad' && !sinal) { descartadas++; continue; }
    const itemSuspeito = (c.items || []).some((i) => i.r && i.r.verdict !== 'oficial');
    // Mensagem enorme nunca some calada: a parte do meio não foi lida.
    if (c.level === 'bad' || sinal || itemSuspeito || (temLink && c.level !== 'ok') || longa) {
      const nivel = longa && c.level === 'ok' ? 'neutral' : c.level;
      relevantes.push({ tipo: temLink ? 'link' : 'mensagem', texto: mascarar(lido), nivel, titulo: longa ? `${c.title} ${AVISO_LONGA}` : c.title, autor, data, ...(longa ? { longa: true } : {}) });
    } else descartadas++;
  }
  // arquivos de risco que estão no zip mas não foram citados no texto
  for (const a of arquivosZip) {
    const nome = a.nome.split('/').pop();
    if (/\.txt$/i.test(nome) || citados.has(nome)) continue;
    const r = riscoArquivo(nome, a.cifrado);
    if (r) relevantes.push({ tipo: 'arquivo', texto: `Arquivo no pacote exportado: ${nome}`, nivel: r.nivel, titulo: r.motivo, autor: '—', data: '' });
  }
  return { total: msgs.length, descartadas, participantes: autores.size, relevantes };
}

// Lê um File (.zip ou .txt) e devolve a análise.
export async function importarArquivo(file, combine, lim = LIMITES) {
  const grandeDemais = () => recusa(`o arquivo é grande demais (mais de ${MB(lim.arquivo)} MB). Exporte a conversa de novo escolhendo “Sem mídia”`);
  if (typeof file.size === 'number' && file.size > lim.arquivo) throw grandeDemais();
  const buf = await file.arrayBuffer();
  if (buf.byteLength > lim.arquivo) throw grandeDemais();
  let texto = '', arquivos = [];
  if (/\.zip$/i.test(file.name) || (buf.byteLength >= 4 && new DataView(buf).getUint32(0, true) === 0x04034b50)) {
    const z = await lerZip(buf, lim); arquivos = z.arquivos;
    const chat = arquivos.find((a) => /\.txt$/i.test(a.nome) && !a.cifrado);
    if (!chat) throw new Error('não encontrei o texto da conversa dentro do .zip');
    texto = new TextDecoder().decode(await z.ler(chat));
  } else {
    if (buf.byteLength > lim.porArquivo) throw recusa(`o texto da conversa é grande demais para conferir aqui (o limite é ${MB(lim.porArquivo)} MB). Se for uma conversa de verdade, exporte um grupo menor`);
    texto = new TextDecoder().decode(buf);
  }
  const msgs = lerConversa(texto);
  if (!msgs.length) throw new Error('não reconheci mensagens do WhatsApp neste arquivo');
  const grupo = file.name.replace(/\.(zip|txt)$/i, '').replace(/^(Conversa do WhatsApp com|WhatsApp Chat with|WhatsApp Chat -)\s*/i, '').trim() || 'grupo';
  return { grupo, ...analisarConversa(msgs, combine, arquivos) };
}
