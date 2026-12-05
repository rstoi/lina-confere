// Servidor local (127.0.0.1:8090) só para gerar o vídeo: serve a pasta repos/ e recebe o WebM gravado.
import http from 'node:http'; import { readFile, writeFile } from 'node:fs/promises'; import path from 'node:path';
const root = path.resolve(process.argv[2] || '..'); const out = path.resolve(process.argv[3] || 'web/video/pitch.webm');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.css': 'text/css', '.json': 'application/json' };
http.createServer(async (q, s) => {
  if (q.method === 'POST' && q.url === '/save') { const c = []; for await (const d of q) c.push(d); await writeFile(out, Buffer.concat(c)); s.end(out); console.log('salvo', out); return; }
  const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(root)) { s.writeHead(403); return s.end(); }
  try { const b = await readFile(f); s.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); s.end(b); } catch { s.writeHead(404); s.end(); }
}).listen(8090, '127.0.0.1', () => console.log('http://127.0.0.1:8090', root, '->', out));
