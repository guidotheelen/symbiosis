// The one palette. Ramps run dark -> light and shift hue (teal shadows, warm lights).
export const HEX = {
  k:'#141a1f',
  0:'#15302f',1:'#1c4a38',2:'#2c6a3b',3:'#4d8d3b',4:'#83b341',5:'#c0d657',6:'#eef29a',
  q:'#2a1a20',w:'#4a2a2b',e:'#71412f',r:'#9d613b',t:'#ca8d53',y:'#ecc386',
  a:'#262c3c',s:'#3f485a',d:'#616d7c',f:'#8d9ba0',g:'#bdc9bf',h:'#ecefdf',
  z:'#561a2d',x:'#9c2b35',c:'#d94a38',v:'#f4884b',V:'#fbc06a',
  Y:'#c67f2a',U:'#f2b43a',I:'#ffe37c',
  P:'#4a2a56',O:'#86407d',L:'#cb6aa2',K:'#f5abc2',
  A:'#15364d',S:'#1e6885',D:'#36a6b7',F:'#7ee0d0',G:'#d6fff0',
  Z:'#2a2b5b',X:'#4951a0',C:'#7e94da',
  N:'#1a1026',M:'#34193f',B:'#5b2461',J:'#94327b',H:'#e2508f',W:'#ff9cb4',
  7:'#29242f',8:'#38313e',9:'#4a414c',n:'#5d5359',
  '@':'#fffdf2','#':'#f5e8cb','%':'#cfb592','$':'#a08470',
};
export const u32 = (hex, a = 255) => { const n = parseInt(hex.slice(1), 16); return ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };
export const C = {}; for (const k in HEX) C[k] = u32(HEX[k]);
export const rgb = c => { const n = parseInt(HEX[c].slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export const ramp = s => [...s].map(c => C[c]);
