// Staged bodies: at most seven partner kinds and 20 cells, as in a real run. K.put(layer, body, seed) starts a run with one.
const x=(k,n)=>Array(n).fill(k), mix=(...p)=>{ const o=[]; let left=p.map(([k,n])=>[k,n]); while(left.some(q=>q[1]>0)) for(const q of left) if(q[1]-->0) o.push(q[0]); return o; };
const BODY=K.BODY={
  V:[mix(['sulfur',2],['cnido',1],['spiro',1]),[]],
  small:[mix(['cyano',2],['aerobe',2],['cnido',2]),['loop']],
  venom:[mix(['cnido',7],['kappa',4],['cyano',3],['aerobe',3],['vibrio',1]),['loop','killer']],
  sea:[mix(['vibrio',7],['cyano',4],['bdello',4],['aerobe',3]),['loop','lantern','quorum']],
  whirl:[mix(['spiro',7],['bdello',4],['cyano',3],['aerobe',3],['kappa',2]),['loop','mixo']],
  column:[mix(['cyano',4],['aerobe',4],['sulfur',4],['vibrio',4],['cnido',3]),['loop','cable','lantern']],
  web:[mix(['hypha',7],['rhizo',4],['cyano',3],['aerobe',3],['kappa',2]),['loop','wood']],
  holo:[mix(['cnido',4],['vibrio',4],['kappa',3],['bdello',3],['cyano',3],['aerobe',3]),['loop','lantern','quorum','killer']],
};
K.put=(lv,b,seed)=>{ const s=K.go(lv,BODY[b][0],seed); for(const y of BODY[b][1]) s.run.syn.add(y); return s; };
