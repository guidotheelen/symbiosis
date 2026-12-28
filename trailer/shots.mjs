// The shot list. Each shot plays the real game: the bot steers, nothing is drawn on top except the captions and, where noted, the display is hidden.
import fs from 'fs';
const LIB = fs.readFileSync(new URL('./bodies.js', import.meta.url), 'utf8') + `const INK=(await import('/src/view.js')).INK;
  // the game's own letters, n times larger, on the game's own black plate
  K.big=(ui,s,x,y,n,c=INK.h,a=1,al=.5)=>{ const w=ui.width(s)*n; x=Math.round(x-w*al); for(const q of String(s)){ const k=ui.ch(q); if(!k) continue; if(k!==' ') g.R.draw('ui','f_'+k,0,x,y,...c,a,0,n); x+=(ui.width(q)+1)*n; } return w; };
  K.say=(lines,from=12,to=1e9,y=218)=>{ K.over=(ui,R,f)=>{ if(f<from||f>=to) return; const L=[].concat(lines),n=Math.floor((f-from)*1.4); let left=n; L.forEach((l,i)=>{ const w=ui.width(l)*2,t=l.slice(0,Math.max(0,left)); left-=l.length; if(!t) return; const x=24,yy=y+i*20-(L.length-1)*20; ui.rect(x-6,yy-5,Math.min(w+12,ui.width(t)*2+12),21,INK.k); K.big(ui,t,x,yy,2,INK.h,1,0); }); }; };
  K.card=(lines,from=14)=>{ K.over=(ui,R,f)=>{ ui.black(); const L=[].concat(lines); let left=Math.floor((f-from)*.9); L.forEach((l,i)=>{ const t=l.slice(0,Math.max(0,left)); left-=l.length; if(t) K.big(ui,t,240-ui.width(l),124+i*24-(L.length-1)*12,2,INK.h,1,0); }); }; };
  const at=(lv,b,seed,t,hud=false)=>{ K.hud=hud; K.put(lv,b,seed); K.ff(t-30); K.warm(30); };
  // Puts the body under the first way out, so the seal is in the picture.
  const under=(d=110)=>{ const s=g.G.sim,e=s.exits[0],dx=e.x-s.s.x,dy=e.y+d-s.s.y; s.s.x+=dx; s.s.y+=dy; for(const c of s.s.cells) if(c!==s.s){ c.x+=dx; c.y+=dy; } g.view.snap(s); return e; };`;
const S = (name, sec, js) => ({ name, frames: Math.round(sec * 60), setup: LIB + js });
const T = (name, lv, b, seed, t, sec = 5, more = '') => S(name, sec, `at(${lv},'${b}',${seed},${t});${more}`);
export const SHOTS = [
  S('alone', 8, `K.hud=false; g.G.state='title'; g.G.it=300; g.ui.title=()=>{}; K.warm(30); K.say(['3.8 BILLION YEARS AGO.','YOU ARE ONE CELL.'],50);`),
  S('hunted', 4, `K.hud=false; const s=K.go(0,[],31); K.pick=()=>{ while(s.__real()>0) s.__less(); }; K.ff(4030); K.warm(10); K.say('YOU CANNOT FIGHT.',10);`),
  S('host', 5, `K.hud=false; K.go(0,['sulfur'],2); K.ff(120); K.warm(15); K.say('SO TAKE SOMEONE IN.',10);`),
  S('chain', 5, `K.hud=false; K.go(0,['sulfur'],2); K.ff(338); K.warm(8); g.ui.fed=1; K.say('THEY FEED EACH OTHER.',20);`),
  S('divide', 5, `at(1,'small',7,560); K.open=true; K.auto=false; K.say('EVERY DIVISION IS A CHOICE.',40,1e9,247); const say=K.over; K.over=(ui,R,f)=>{ if(f>=40) ui.rect(0,240,R.w,30,INK.k); say(ui,R,f); }; let w=0; K.each=(s,f)=>{ if(f===20) s.pending++; if(g.G.state==='draft'){ w++; if(w===50||w===80) g.G.sel=(g.G.sel+1)%3; } };`),
  S('sealno', 6, `K.hud=false; K.go(0,['sulfur','cnido'],4); K.ff(60); under(150); K.steer=s=>{ const e=s.exits[0]; s.in.x=Math.max(-1,Math.min(1,(e.x-s.s.x)/20)); s.in.y=-1; s.in.dash=false; }; K.warm(4); K.say('THE WAY UP IS SEALED.',60);`),
  T('seal0', 0, 'V', 2, 2030), T('seal0b', 0, 'V', 20, 2230, 5, `K.say('GROW. THEN BREAK IT.',6,170);`), T('seal1', 1, 'column', 5, 1340), T('seal3', 3, 'column', 1, 2060), T('seal2', 2, 'holo', 5, 2630),
  ...['A', 'B'].map((q, p) => S('plate' + q, 5, `K.hud=false; g.G.state='title'; g.G.it=300; g.ui.title=()=>{}; const F=(await import('/src/fauna.js')).FAUNA.slice(${p * 14},${p * 14 + 14}), au=(await import('/src/audio.js')).audio;
    // a page of specimens: the game's own plates at their own size, one more every 8 frames
    const abbr=n=>/ sp\\.$/.test(n)?n:n[0]+'. '+n.split(' ')[1], it=F.map(q=>{ const f=g.R.spr['plate_'+q.key][0], t=abbr(q.n); return { q, t, w:Math.max(f.w,g.ui.width(t)) }; }), rows=[[],[],[]]; [5,5,4].reduce((a,n,i)=>{ rows[i]=it.slice(a,a+n); return a+n; },0);
    rows.forEach((r,j)=>{ const gap=(480-r.reduce((a,o)=>a+o.w,0))/(r.length+1); let x=gap; for(const o of r){ o.x=Math.round(x+o.w/2); o.y=42+j*87; x+=o.w+gap; } });
    K.each=(s,f)=>{ if(f%8===4&&f>>3<14) au.play('move'); }; K.warm(30);
    K.over=(ui,R,f)=>{ ui.black(); it.forEach((o,i)=>{ const a=f-4-i*8; if(a<0) return; R.draw('ui','plate_'+o.q.key,0,o.x,o.y,1,1,1,1,0,1); if(a>2) ui.text(o.t,o.x,o.y+36,o.q.role==='threat'?INK.c:INK.g,1,.5); }); ${p ? "if(f>=140){ ui.black(); const n=Math.floor((f-140)*1.2); ['28 SPECIES.','NOT ALL OF THEM HOSTILE.'].forEach((l,i)=>{ const t=l.slice(0,Math.max(0,n-i*11)); if(t) K.big(ui,t,240-ui.width(l),112+i*24,2,INK.h,1,0); }); }" : ''} };`)),
  T('Lv', 0, 'V', 11, 740, 4, `K.say(['HYDROTHERMAL VENT','3.8 BILLION YEARS AGO'],6);`),
  T('Lm', 1, 'small', 7, 575, 4, `K.say(['MICROBIAL MAT','2.4 BILLION YEARS AGO'],6);`),
  T('Ls', 2, 'small', 1, 700, 4, `K.say(['MARINE SEDIMENT','1 BILLION YEARS AGO'],6);`),
  T('Ls2', 2, 'small', 5, 215, 4, `K.say(['MARINE SEDIMENT','1 BILLION YEARS AGO'],6);`),
  T('Lo', 3, 'small', 2, 5000, 4, `K.say(['FIRST SOIL','450 MILLION YEARS AGO'],6);`),
  T('Ll', 4, 'small', 4, 740, 4, `K.say(['LIVING LEAF','400 MILLION YEARS AGO'],6);`),
  T('Ll2', 4, 'small', 2, 4060, 4, `K.say(['LIVING LEAF','400 MILLION YEARS AGO'],6);`),
  T('v1', 0, 'V', 11, 720), T('v2', 0, 'V', 1, 1340), T('v3', 0, 'V', 8, 3130), T('v4', 0, 'V', 3, 2580),
  T('m1', 1, 'column', 7, 930), T('m2', 1, 'web', 5, 1770), T('m3', 1, 'holo', 8, 840), T('m4', 1, 'web', 4, 720), T('m5', 1, 'web', 1, 1190),
  T('s1', 2, 'web', 8, 1380), T('s2', 2, 'web', 6, 1640), T('s3', 2, 'whirl', 2, 740), T('s4', 2, 'column', 2, 1390),
  T('o1', 3, 'small', 2, 5040), T('o2', 3, 'web', 2, 1110), T('o3', 3, 'small', 3, 3000), T('o4', 3, 'web', 4, 580), T('o5', 3, 'holo', 8, 1500),
  T('l1', 4, 'venom', 5, 5040), T('l2', 4, 'web', 7, 4480), T('l3', 4, 'web', 1, 3210), T('l4', 4, 'whirl', 1, 3330), T('l5', 4, 'holo', 1, 3930), T('l6', 4, 'column', 1, 2850),
  T('x1', 2, 'web', 4, 2660), T('x2', 3, 'column', 8, 2180), T('x3', 4, 'column', 7, 5660), T('x4', 4, 'holo', 6, 2420), T('x5', 3, 'whirl', 8, 1340), T('x6', 3, 'venom', 3, 1820), T('x7', 1, 'web', 3, 620), T('x8', 1, 'sea', 8, 150), T('x9', 4, 'web', 1, 4580), T('x10', 4, 'small', 6, 5420), T('x11', 3, 'web', 6, 1460), T('x12', 1, 'venom', 6, 1230, 5, `K.say('STACK THEM.',6);`),
  S('combo', 6, `const q=K.BODY.holo; q[1]=['loop','lantern','killer']; at(4,'holo',6,1200,true); K.each=(s,f)=>{ if(f===50) s.run.syn.add('quorum'); };`),
  S('combo2', 6, `const q=K.BODY.column; q[1]=['loop','cable']; at(1,'column',3,700); K.each=(s,f)=>{ if(f===70) s.run.syn.add('lantern'); }; K.say('COMBINE THEM.',10);`),
  T('w1', 2, 'column', 3, 1210, 6), T('w2', 2, 'web', 1, 4560, 6), T('w3', 2, 'holo', 2, 960, 6),
  T('t1', 4, 'sea', 2, 5180, 6), T('t2', 4, 'holo', 7, 4760, 6), T('t3', 4, 'sea', 8, 5600, 6), T('t4', 4, 'web', 1, 5190, 6),
  T('d1', 4, 'venom', 7, 2340, 9), T('d2', 4, 'whirl', 2, 5110, 9), T('d3', 4, 'whirl', 4, 5150, 9),
  S('card', 3, `K.card(['COOPERATE.','OR GO EXTINCT.'],20);`),
  S('logo', 6, `K.hud=false; g.G.state='title'; g.G.it=300; g.ui.title=()=>{}; K.warm(30); K.over=(ui,R,f)=>{ const cx=R.w/2,cy=R.h/2; ui.hole(cx,cy,Math.min(1,Math.max(0,(f-4)/50))*R.h*.455); if(f>40) ui.logo(Math.round(cy-R.h*.27),Math.min(1,(f-40)/40)); };`),
];
