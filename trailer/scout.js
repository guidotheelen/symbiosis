// Scout: plays many staged runs without drawing; one line per half second says what is on screen. Run after bodies.js, with JOBS = [[layer, body, seed, ticks]].
if(globalThis.JOBS){ const out=[]; for(const [lv,b,seed,T] of JOBS){ const s=K.put(lv,b,seed); let q={}, bl=0,b3=0,boom=0; const fx=s.fx; s.fx=(n,x,y,z,o)=>{ if(Math.abs(x-s.s.x)<235&&Math.abs(y-s.s.y)<130){ if(n==='blow'){ if(o.tier>=2) bl++; if(o.tier>=3) b3++; if(o.ink2) boom++; } } return fx(n,x,y,z,o); };
  const ev=[]; K.ff(T,(s,l)=>{ for(const e of s.events) if(/tier|combo|seal|visitor|ally|stolen|returned|gate|boss|host|dead|lost/.test(e.k)) ev.push([e.k,typeof e.d==='object'?JSON.stringify(e.d):e.d]); l.length=0;
    if(s.tick%30===0){ const A={}; let n=0; for(let i=0;i<s.n;i++) if(s.on[i]&&Math.abs(s.x[i]-s.s.x)<225&&Math.abs(s.y[i]-s.s.y)<120){ n++; const t=s.ty[i]; if(t>=8) (A[t]||=[0,0])[0]++, A[t][1]=Math.max(A[t][1],s.va[i]); }
      out.push([lv,b,seed,s.tick,s.s.cells.length,n,bl,b3,boom,A,ev.splice(0),s.combo,s.seal.st,Math.round(s.s.y),s.boss?+(s.boss.hp/s.boss.max).toFixed(2):null]); bl=b3=boom=0; } }); }
 return out.map(o=>JSON.stringify(o)).join('\n'); }
