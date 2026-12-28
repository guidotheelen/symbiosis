import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { execFile } from 'child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = { '.html':'text/html', '.js':'text/javascript', '.json':'application/json', '.png':'image/png', '.css':'text/css' };
const port = +(process.env.PORT || 4173);
http.createServer((q, r) => {
  const f = path.normalize(path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')));
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(r);
}).listen(port, '127.0.0.1', () => { const u = `http://localhost:${port}/`; console.log('Symbiosis on ' + u); if (process.argv.includes('--open')) execFile('open', [u]); });
