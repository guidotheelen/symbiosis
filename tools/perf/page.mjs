// A private headless Chrome for the tools. open(tree) starts the real game from that copy of the sources; browser(tree) only the browser, on any page.
// run(js) evaluates in the page (g = the game); whatever the page posts lands in got[].
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import { files } from '../files.mjs';
// pin: chance, the clock of the seeds and the frame loop belong to the script, so two builds can be compared pixel by pixel
const PIN = `(()=>{let x=12345;Math.random=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296};window.__seed=v=>{x=v};Date.now=()=>1790000000000;window.__raf=null;window.requestAnimationFrame=f=>{window.__raf=f;return 1};})()`;
export async function browser(tree, { W = 480, H = 300, pin = false, head = false, blank = '' } = {}) { // head: a real window, for the refresh rate of the display. blank: a path that serves an empty page
  const root = path.resolve(tree), got = [], logs = [], file = files(root);
  const srv = http.createServer((q, r) => { if (q.method === 'POST') { const b = []; q.on('data', d => b.push(d)); q.on('end', () => { got.push(Buffer.concat(b)); r.end('ok'); }); return; }
    if (blank && q.url === blank) { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html>'); } file(q, r); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'symperf-'));
  const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [...(head ? ['--window-position=40,40', '--disable-backgrounding-occluded-windows', '--no-default-browser-check'] : ['--headless=new']), '--remote-debugging-port=0', '--user-data-dir=' + dir, `--window-size=${W},${H}`, '--no-first-run', '--mute-audio', '--enable-precise-memory-info', '--js-flags=--expose-gc', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let sock = null; const close = () => { sock?.close(); ch.kill(); setTimeout(() => ch.kill('SIGKILL'), 250); /* Chrome sometimes ignores the first */ srv.close(); srv.closeAllConnections?.(); return new Promise(r => setTimeout(() => { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); r(); }, 400)); };
  try {
    const ws = await new Promise((ok, no) => { let b = ''; ch.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); setTimeout(() => no(new Error('chrome did not start')), 20000); });
    const tabs = await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json`)).json(), s = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); sock = s; await new Promise(r => s.onopen = r); let id = 0; const wait = {};
    s.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait[d.id]?.(d); delete wait[d.id]; } else if (d.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text)); else if (d.method === 'Runtime.consoleAPICalled') logs.push(d.params.args.map(a => a.value ?? a.description).join(' ')); };
    const cmd = (method, params = {}) => new Promise(r => { wait[++id] = r; s.send(JSON.stringify({ id, method, params })); });
    const run = async js => { const r = await cmd('Runtime.evaluate', { expression: `(async()=>{const g=window.__game;${js}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result.result?.value; };
    await cmd('Runtime.enable'); await cmd('Page.enable'); if (pin) await cmd('Page.addScriptToEvaluateOnNewDocument', { source: PIN }); await cmd('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    const go = url => cmd('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}${url}` });
    const shot = async out => { const p = await cmd('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(out, Buffer.from(p.result.data, 'base64')); };
    return { run, go, shot, cmd, got, logs, close };
  } catch (e) { await close(); throw e; }
}
export async function open(tree, o = {}) {
  const p = await browser(tree, { pin: true, ...o });
  p.load = async () => { await p.go(`/?dev&v=${Math.random()}`); for (let i = 0; i < 150; i++) { await new Promise(r => setTimeout(r, 100)); if (await p.run('return !!g')) return; } throw new Error('the game did not start: ' + p.logs.join('\n')); };
  try { await p.load(); return p; } catch (e) { await p.close(); throw e; }
}
