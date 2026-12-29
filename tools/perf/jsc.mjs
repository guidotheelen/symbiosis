// The sim scenes of ab.mjs in JavaScriptCore, the engine of the Mac app. node tools/perf/jsc.mjs A B [rounds]
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {spawnSync} from 'node:child_process';
const J='/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc',[a,b,n=4]=process.argv.slice(2);
const src=(tree,sc)=>`import {Sim} from '${path.resolve(tree)}/src/sim.js';import {SY,SYN} from '${path.resolve(tree)}/src/data.js';const now=()=>preciseTime()*1000;
if('${sc}'==='level'){const o=[];for(let l=0;l<5;l++){const s=new Sim(7);s.run.level=l;const t=now();s.startLevel();o.push(now()-t);}print(JSON.stringify({t:o,sum:0}));}else{
const s=new Sim(3),stack='${sc}'==='stack';s.run.level=3;
if(stack){s.run.without={sym:[],syn:[]};for(const k of SY){s.run.lv[k]=5;for(let i=0;i<2;i++)s.addCell(k);}for(const k in SYN)s.run.syn.add(k);for(const k of ['jet','membrane','slime'])s.run.mut[k]=3;}else for(const k of ['cnido','spiro','vibrio','kappa','bdello','aerobe','cyano','hypha'])for(let i=0;i<3;i++)s.addCell(k);
s.startLevel();s.god=true;const t=[],T=stack?[1,1,1,2,3,26]:[1,1,1,2,3];
for(let k=0;k<1500;k++){let g=0;while(s.alive<6000&&g++<500){const p=s.r.pick(s.w.open);if(s.spawn(s.r.pick(T),p.x*4,p.y*4)<0)break;}if(stack){s.s.en=s.s.store;s.s.sug=20;s.s.ox=10;s.in.x=Math.sign(Math.sin(k*.05));s.in.dash=k%80===0;}const q=now();s.step();const d=now()-q;if(k>=200)t.push(d);s.pending=0;s.events.length=0;s.done=false;}
print(JSON.stringify({t,sum:s.s.x+s.alive+s.r()}));}`;
const D=fs.mkdtempSync(path.join(os.tmpdir(),'jsc-')); process.on('exit',()=>fs.rmSync(D,{recursive:true,force:true}));
const q=(l,p)=>[...l].sort((x,y)=>x-y)[Math.floor(l.length*p)];
for(const sc of ['swarm','stack','level']){const R=[[],[]];for(let i=0;i<+n;i++)for(const w of i%2?[1,0]:[0,1]){const f=path.join(D,`run_${w}.mjs`);fs.writeFileSync(f,src([a,b][w],sc));const o=spawnSync(J,['-m',f],{encoding:'utf8',maxBuffer:1e8});if(o.status||!o.stdout)throw new Error((o.stderr+o.stdout).slice(0,800));R[w].push(JSON.parse(o.stdout));}
const B=R.map(r=>r[0].t.map((_,i)=>Math.min(...r.map(x=>x.t[i])))),p=(n,x,y)=>console.log('  '+n.padEnd(8),x.toFixed(3),'->',y.toFixed(3),((y/x-1)*100).toFixed(1)+'%');console.log(sc,R[0][0].sum===R[1][0].sum?'same end':'END DIFFERS','load',os.loadavg()[0].toFixed(1));
if(sc==='level')B[0].forEach((v,i)=>p('layer '+(i+1),v,B[1][i]));else{p('median',q(B[0],.5),q(B[1],.5));p('p99',q(B[0],.99),q(B[1],.99));}}
