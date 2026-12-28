// The shot list. Each shot plays the real game: the bot steers, nothing is drawn on top except the captions and, where noted, the display is hidden.
const LIB = `const INK=(await import('/src/view.js')).INK;
  // the game's own letters, n times larger, on the game's own black plate
  K.big=(ui,s,x,y,n,c=INK.h,a=1,al=.5)=>{ const w=ui.width(s)*n; x=Math.round(x-w*al); for(const q of String(s)){ const k=ui.ch(q); if(!k) continue; if(k!==' ') g.R.draw('ui','f_'+k,0,x,y,...c,a,0,n); x+=(ui.width(q)+1)*n; } return w; };
  K.say=(lines,from=12,to=1e9,y=218)=>{ K.over=(ui,R,f)=>{ if(f<from||f>=to) return; const L=[].concat(lines),n=Math.floor((f-from)*1.4); let left=n; L.forEach((l,i)=>{ const w=ui.width(l)*2,t=l.slice(0,Math.max(0,left)); left-=l.length; if(!t) return; const x=24,yy=y+i*20-(L.length-1)*20; ui.rect(x-6,yy-5,Math.min(w+12,ui.width(t)*2+12),21,INK.k); K.big(ui,t,x,yy,2,INK.h,1,0); }); }; };
  K.card=(lines,from=14)=>{ K.over=(ui,R,f)=>{ ui.black(); const L=[].concat(lines); let left=Math.floor((f-from)*.9); L.forEach((l,i)=>{ const t=l.slice(0,Math.max(0,left)); left-=l.length; if(t) K.big(ui,t,240-ui.width(l),124+i*24-(L.length-1)*12,2,INK.h,1,0); }); }; };
  const B=['cyano','aerobe','cnido','vibrio','kappa','spiro','aerobe','cyano','cnido','rhizo','hypha','bdello','cnido','kappa','vibrio'], body=n=>Array.from({length:n},(_,i)=>B[i%15]);
  const at=(lv,syms,seed,t,hud)=>{ K.hud=hud; K.go(lv,syms,seed); K.ff(t-40); K.warm(40); };`;
const S = (name, sec, js) => ({ name, frames: Math.round(sec * 60), setup: LIB + js });
export const SHOTS = [
  S('alone', 8, `K.hud=false; g.G.state='title'; g.G.it=300; g.ui.title=()=>{}; K.warm(30); K.say(['3.8 BILLION YEARS AGO.','YOU ARE ONE CELL.'],50);`),
  S('hunted', 4, `K.hud=false; K.go(0,[],13); K.ff(7830); K.warm(20); K.say('YOU CANNOT FIGHT.',10);`),
  S('host', 5, `at(0,['sulfur'],2,235,false); K.say('SO TAKE SOMEONE IN.',10);`),
  S('chain', 5, `K.hud=false; K.go(0,['sulfur'],2); K.ff(338); K.warm(8); g.ui.fed=1; K.say('THEY FEED EACH OTHER.',20);`),
  S('divide', 5, `K.go(1,['cyano','aerobe','cnido'],1); K.ff(1290); K.warm(20); K.open=true; K.auto=false; K.say('EVERY DIVISION IS A CHOICE.',95,1e9,247); const say=K.over; K.over=(ui,R,f)=>{ if(f>=95) ui.rect(0,240,R.w,30,INK.k); say(ui,R,f); }; let w=0; K.each=(s,f)=>{ if(g.G.state==='draft'){ w++; if(w===45||w===75) g.G.sel=(g.G.sel+1)%3; } };`),
  S('vent', 3, `K.hud=false; K.go(0,[],8); K.ff(7900); K.warm(20); K.say(['HYDROTHERMAL VENT','3.8 BILLION YEARS AGO'],6);`),
  S('mat', 3, `K.hud=false; K.go(1,['cyano','aerobe','cnido','spiro','vibrio'],2); K.ff(2380); K.warm(20); K.say(['MICROBIAL MAT','2.4 BILLION YEARS AGO'],6);`),
  S('sediment', 3, `K.hud=false; K.go(2,body(12),16); K.ff(1680); K.warm(20); K.say(['MARINE SEDIMENT','1 BILLION YEARS AGO'],6);`),
  S('soil', 3, `K.hud=false; K.go(3,body(13),16); K.ff(2580); K.warm(20); K.say(['FIRST SOIL','450 MILLION YEARS AGO'],6);`),
  S('leaf', 3, `K.hud=false; K.go(4,body(15),13); K.ff(2480); K.warm(20); K.say(['LIVING LEAF','400 MILLION YEARS AGO'],6);`),
  S('worm', 7, `at(2,body(12),15,1440,false); K.say('SOMETHING LARGE MOVES BETWEEN THE GRAINS.',6,150);`),
  S('wormdead', 5, `at(2,body(12),15,2890,false);`),
  S('chaos1', 4, `at(4,body(19),12,2700,false);`),
  S('chaos2', 4, `at(4,body(19),17,3250,false);`),
  S('chaos3', 4, `at(4,body(15),13,2560,false);`),
  S('titan', 7, `at(4,body(20),23,4600,false);`),
  S('titanb', 7, `at(4,body(20),14,1160,false);`),
  S('titandead', 6, `at(4,body(20),18,6480,false);`),
  S('death', 9, `at(3,body(9),41,4280,false);`),
  S('death2', 9, `at(4,body(20),19,2010,false);`),
  S('card', 3, `K.card(['COOPERATE.','OR GO EXTINCT.'],20);`),
  S('logo', 6, `K.hud=false; g.G.state='title'; g.G.it=300; g.ui.title=()=>{}; K.warm(30); K.over=(ui,R,f)=>{ const cx=R.w/2,cy=R.h/2; ui.hole(cx,cy,Math.min(1,Math.max(0,(f-4)/50))*R.h*.455); if(f>40) ui.logo(Math.round(cy-R.h*.27),Math.min(1,(f-40)/40)); };`),
];
