// A static server for the prototype. three.js comes from node_modules, not from a copy.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url)), three = join(root, '../node_modules/three/build');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg' };
export function serve(port) {
  return http.createServer(async (q, r) => {
    const path = normalize(decodeURIComponent(q.url.split(/[?#]/)[0])).replace(/^(\.\.[/\\])+/, '');
    const file = path.startsWith('/vendor/') ? join(three, path.slice(8)) : join(root, path === '/' ? 'index.html' : path);
    try { const d = await readFile(file); r.writeHead(200, { 'content-type': TYPE[extname(file)] ?? 'text/plain' }); r.end(d); } catch { r.writeHead(404); r.end(); }
  }).listen(port);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) { serve(5180); console.log('http://localhost:5180'); }
