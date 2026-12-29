import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url'; import { execFile } from 'child_process'; import { files } from './files.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), port = +(process.env.PORT || 4173);
http.createServer(files(root)).listen(port, '127.0.0.1', () => { const u = `http://localhost:${port}/`; console.log('Symbiosis on ' + u); if (process.argv.includes('--open')) execFile('open', [u]); });
