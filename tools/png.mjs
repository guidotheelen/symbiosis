import zlib from 'zlib'; import fs from 'fs';
const T = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const b = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); };
export function writePNG(file, px, scale = 1) { const W = px.w * scale, H = px.h * scale, raw = Buffer.alloc((W * 4 + 1) * H); 
  for (let y = 0; y < H; y++) { let o = y * (W * 4 + 1) + 1; for (let x = 0; x < W; x++) { const c = px.d[Math.floor(y / scale) * px.w + Math.floor(x / scale)]; raw[o++] = c & 255; raw[o++] = (c >> 8) & 255; raw[o++] = (c >> 16) & 255; raw[o++] = c >>> 24; } }
  const h = Buffer.alloc(13); h.writeUInt32BE(W, 0); h.writeUInt32BE(H, 4); h[8] = 8; h[9] = 6; fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])); }
