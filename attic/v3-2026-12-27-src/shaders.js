// ART TEAM: terrain (water, ghosts, chemistry, matter, membranes) and composite shaders. gl_FragCoord is bottom-up.
// Everything picks from flat ramps. The lamp is you: hard steps, hard shadows marched through the tile map.
export const MAXT = 24;
export const TERRAIN = `#version 300 es
precision highp float; uniform vec2 V,C; uniform vec4 LAMP,LN,LM,HIT,BL,BK; uniform vec3 LI[14]; uniform float TIME,TIDE,ID; uniform sampler2D TILE,FIELD,BIO; uniform vec3 WAT[5],MAT[${MAXT * 4}],DIRT,KIND[${MAXT}]; out vec4 o;
//HASH
const vec2 TS=vec2(304,368); const vec3 VERM=vec3(1.,.373,.235),BONE=vec3(1.,.984,.914),INK=vec3(.039,.051,.055),VIO=vec3(.549,.498,.753);
vec2 raw(ivec2 i){ if(i.y<0)return vec2(0); if(i.x<0||i.x>=int(TS.x)||i.y>=int(TS.y))return vec2(1,8); return floor(texelFetch(TILE,i,0).rg*255.+.5); }
float kind(float t){ return KIND[int(min(t,${MAXT - 1}.))].x; }
// smoothed contour of one kind of tile: x = coverage, y = type, z = depth in tiles
vec3 occ(vec2 p,float K){ p+=vec2(vn(p*.05)-.5,vn(p*.05+40.)-.5)*3.; p=p/4.-.5; ivec2 i=ivec2(floor(p)); vec2 f=fract(p); float s=0.,d=0.,b=0.,ty=0.;
 for(int k=0;k<4;k++){ ivec2 q=ivec2(k&1,k>>1); vec2 t=raw(i+q); if(kind(t.x)!=K)continue; float w=(q.x==1?f.x:1.-f.x)*(q.y==1?f.y:1.-f.y); s+=w; d+=w*t.y; if(w>b){b=w;ty=t.x;} } return vec3(s,ty,d); }
bool edge(vec2 w,float K){ return occ(w+vec2(1,0),K).x<=.47||occ(w-vec2(1,0),K).x<=.47||occ(w+vec2(0,1),K).x<=.47||occ(w-vec2(0,1),K).x<=.47; }
float ghost(vec2 q){
 if(ID<.5) return vn(q*vec2(.034,.0075))*.8+vn(q*vec2(.1,.03)+7.)*.2>.56?1.:0.;
 if(ID<1.5) return mod(q.y+26.*abs(sin(q.x*.021)),70.)<27.?1.:0.;
 if(ID<2.5){ vec2 g=floor(q/52.); float r=0.; for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ vec2 c=g+vec2(i,j); vec2 e=(c+.5+(vec2(h(c),h(c+51.))-.5)*.7)*52.-q; if(length(e)<12.+h(c+9.)*20.)r=1.; } return r; }
 if(ID<3.5) return abs(vn(vec2(q.x*.022+q.y*.008,q.y*.009))-.5)<.045||abs(vn(vec2(q.x*.02-q.y*.012,q.y*.008)+60.)-.5)<.028?1.:0.;
 vec2 g=floor(q/88.); float a=9e3,b=9e3; for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ vec2 c=g+vec2(i,j); float d=length((c+.5+(vec2(h(c),h(c+51.))-.5)*.75)*88.-q); if(d<a){b=a;a=d;}else b=min(b,d); } return b-a<9.?1.:0.; }
// drifting specimen in thin line, as on an old plate
float specimen(vec2 q){ vec2 g=floor(q/230.); if(h(g+3.)>.55)return 0.; vec2 e=q-(g+.5)*230.-(vec2(h(g+1.),h(g+2.))-.5)*90.; float r=length(e),R=24.+floor(h(g+5.)*20.),n=5.+floor(h(g+6.)*6.),a=atan(e.y,e.x)+TIME*.04*(h(g+8.)-.5); if(r>R*1.5)return 0.;
 float sp=abs(sin(a*n*.5))*r*2./n; if(abs(r-R)<.6||abs(r-R*.42)<.6)return 1.; if(sp<.55&&r>R*.42&&r<R*1.42)return 1.; float hd=length(vec2(r-R*.71,abs(cos(a*n*.5))*r*2./n)); return hd>R*.09&&hd<R*.13?1.:0.; }
// how much matter lies between a point and the lamp
float block(vec2 a){ vec2 p=(a+.5)/4.,d=LAMP.xy/4.+.125-p; float L=length(d),s=0.,t=0.; if(L<.01)return 0.; vec2 u=d/L+1e-5,v=abs(1./u),st=sign(u),q=floor(p),m=mix(p-q,q+1.-p,step(0.,u))*v;
 for(int k=0;k<200;k++){ float n=min(min(m.x,m.y),L),ty=raw(ivec2(q)).x; if(kind(ty)==1.&&ty!=5.){ s+=(n-t)*4.; if(s>12.)break; } t=n; if(t>=L)break; if(m.x<m.y){m.x+=v.x;q.x+=st.x;}else{m.y+=v.y;q.y+=st.y;} } return s; }
// can this bubble of oxygen be set off by a dash? Brine within reach, or a body still wet with it
bool live(ivec2 i){ if(BK.z>0.)return true; int R=int(BK.w); for(int b=R;b>=-R;b--)for(int a=-R;a<=R;a++)if(a*a+b*b<=R*R&&raw(i+ivec2(a,b)).x==8.)return true; return false; }
// torn outline of the blast, in blocks of 2 px: big lobes, ragged edge, a few long tongues. Never an even star
float torn(vec2 q,float R,float sd){ vec2 u=normalize(q); float k=h(vec2(floor((atan(q.y,q.x)/6.2832+.5)*47.),sd)); return R*(.52+.46*vn(u*2.3+sd*3.1+9.)+.3*k*k*k); }
void main(){ vec2 s=vec2(gl_FragCoord.x-.5,V.y-gl_FragCoord.y-.5),w=s+C; vec3 O=occ(w,1.); bool so=O.x>.47; vec4 f=texture(FIELD,(w/8.)/vec2(152,184)); vec3 c; bool mt=so;
 float r=length(w-LAMP.xy)/LAMP.z+(vn(w*.028)-.5)*.13, bl=r<1.02?block(w):99.; bool open=bl<(so?9.:4.)&&r<1.;
 float lv=open?(r<.55?3.:2.):1.; float tick=floor(TIME*8.);
 float nat=f.a+(vn(w*.02+30.)-.5)*.14; if(ID>.5&&!so){ float sh=ID>3.5||ID<1.5?step(.6,vn(vec2((w.x+w.y*.45)*.035-C.x*.004,TIME*.05))):0.; lv=max(lv,nat>.86?2.+sh:nat>.5?1.+sh:1.); }
 // small lights speak the same four tones; the brightest wins, nothing adds up. z>0: disc, z<0: shaft under an opening
 bool shaft=false; if(!so){ for(int i=0;i<14;i++){ vec3 q=LI[i]; if(q.z==0.)break; vec2 e=w-q.xy; if(q.z>0.){ float d=length(e); if(d<q.z)lv=max(lv,d<q.z*.6?3.:2.); } else { float a=e.y+150.; if(a>0.&&e.y<58.-abs(e.x)*.6&&abs(e.x)<8.+a*.07){ lv=3.; shaft=true; } } } }
 float bo=0.; if(BL.z>0.){ vec2 q=floor((w-BL.xy)/2.)*2.+1.; float d=length(q),o1=torn(q,BL.z,BK.x); if(d<o1&&d>torn(q,BL.w,BK.x+7.))bo=d>o1-6.||BL.w>40.?1.:2.; if(d<BL.z&&bl<99.)open=true; }
 float cap=LAMP.w; bool dark=cap<9.; if(dark){ lv=min(lv,cap); if(cap<2.)open=false; if(cap<.95)f=vec4(0); }
 // water
 float L=lv; if(!so){ L=lv; if(lv<2.5)L-=ghost(s+floor(C*.5)); if(!dark&&specimen(s+floor(C*.35)+vec2(floor(TIME*2.),0.))>.5)L=min(4.,L+1.); if(shaft){ vec2 z=vec2(w.x,w.y+floor(TIME*34.)),g=floor(z/vec2(7.,26.)),m=z-g*vec2(7.,26.); if(m.x<1.&&m.y<5.+h(g)*9.&&h(g+3.)<.42)L=4.; }
 vec2 qp=s+floor(C*.75)+vec2(floor(sin(TIME*.2)*6.),floor(TIME*5.)); vec2 gp=floor(qp/23.),pp=qp-gp*23.-floor(vec2(h(gp),h(gp+17.))*19.); float ph=h(gp+5.); if(!dark&&ph<.42&&pp.y==0.&&pp.x>=0.&&pp.x<(ph<.06?4.:ph<.16?2.:1.))L=min(4.,lv+1.); }
 L=max(L,0.); c=WAT[int(L)]; if(shaft)c=mix(c,BONE,L>3.5?.62:.2); if(cap<.5)c*=cap<.2?.2:.55;
 float su=f.g+(vn(w*.07+vec2(0,TIME*.9))-.5)*.28; if(su>.22)c=mix(c,vec3(.42,.43,.12),su>.5?.5:.28);
 vec2 g4=vec2(w.x,w.y+tick),gc=floor(g4/4.),gm=mod(g4,4.); if(gm.x<1.&&gm.y<1.){ float hh=h(gc); if(hh<f.g*.6)c=vec3(.64,.65,.23); else if(hh>1.-f.r*.42)c=vec3(.5,.7,.68); }
 vec2 g5=w+vec2(floor(TIME*3.),0),g6=mod(g5,5.); if(g6.x<1.&&g6.y<1.&&h(floor(g5/5.)+31.)<(f.b-.12)*.3)c=vec3(.62,.46,.2);
 // matter
 vec2 T=raw(ivec2(floor(w/4.))); float k0=kind(T.x); int t0=int(min(T.x,${MAXT - 1}.))*4;
 if(so){ int t=int(min(O.y,${MAXT - 1}.))*4; bool e=edge(w,1.); float d=O.z; vec3 A=MAT[t],B=MAT[t+1],D=MAT[t+2],Rm=MAT[t+3];
  c=d>2.4?A:B; if(open&&d<3.6)c=D; float mk=0.;
  if(O.y<2.5){ if(ID<.5)mk=step(.7,vn(w*vec2(.24,.035))); else if(ID<1.5)mk=mod(floor(w.y+20.*vn(vec2(w.x*.03,2.))+5.*vn(vec2(w.x*.11,5.))),7.)<1.?1.:0.; else if(ID<2.5){ vec2 g=floor((w+8.*vn(w*.04))/vec2(58,46)); float q=h(g); if(open)c=mix(D,B,q*.55); float an=h(g+4.)*3.14; if(q>.4)mk=mod(floor(dot(w,vec2(cos(an),sin(an)))),8.)<1.?1.:0.; } else if(ID<3.5){ vec2 g=floor(w/7.),m=mod(w,7.)-floor(vec2(h(g),h(g+3.))*5.); mk=h(g+8.)<.4&&m.x>=0.&&m.y>=0.&&m.x<2.&&m.y<2.?1.:0.; } else { vec2 g=floor(w/9.),m=w-(g+.5)*9.-floor((vec2(h(g),h(g+3.))-.5)*4.); mk=h(g+8.)<.6&&d>.9&&length(m*vec2(.75,1.))<2.6?-1.:0.; } }
  else mk=O.y==4.?step(.72,vn(w*.3)):O.y==6.?(mod(floor(w.x+w.y*.3+6.*vn(w*.05)),6.)<1.?1.:0.):O.y==5.?(mod(w.x+w.y,6.)<1.&&mod(w.x-w.y,6.)<1.?-1.:0.):0.;
  if(mk>.5)c=open&&d<3.6?B:mix(c,B,.8); if(mk<-.5)c=open?mix(D,Rm,.45):mix(B,D,.35);
  if(e)c=open?Rm:mix(B,Rm,.3); }
 else if(k0==2.){ vec2 i=floor(w/4.),m=w-i*4.; float q=h(i); vec2 z=q<.5?vec2(2,2):q<.8?vec2(3,2):vec2(3,3); if(m.x<z.x&&m.y>=4.-z.y)c=open?DIRT:DIRT*.55; }
 else if(k0==3.){ float dy=w.y-floor(w.y/4.)*4.; bool top=kind(raw(ivec2(floor((w-vec2(0,4.))/4.))).x)==0.; float wv=top?dy-1.-floor(sin(w.x*.3+TIME*3.)*.9+.5):9.; if(wv>=0.)c=wv<1.?MAT[t0+3]:vn(w*.12+vec2(TIME*.6,0))>.6?MAT[t0+2]:MAT[t0]; }
 else if(k0==4.){ vec2 i=floor(w/4.),m=w-i*4.; bool ex=m.x<1.?raw(ivec2(i)-ivec2(1,0)).x!=T.x:m.x>2.?raw(ivec2(i)+ivec2(1,0)).x!=T.x:false,ey=m.y<1.?raw(ivec2(i)-ivec2(0,1)).x!=T.x:m.y>2.?raw(ivec2(i)+ivec2(0,1)).x!=T.x:false; if(!(ex&&ey)){ c=ex||ey?MAT[t0+3]:mix(c,MAT[t0+2],.5); if(!dark&&live(ivec2(i))){ if(ex||ey){ if(mod(w.x+w.y+floor(TIME*24.),6.)<3.)c=BONE; } else if(h(w+floor(TIME*10.)*3.)>.93)c=BONE; } } }
 else if(k0==5.){ if(O.x>.12+h(vec2(floor(w.x),floor(w.y*.5)))*.16)c=open?MAT[t0+2]:MAT[t0]; }
 if(cap<1.5&&so)c*=cap<.2?.15:cap<.5?.45:.7;
 // tide
 float sy=w.y-TIDE-floor(sin(w.x*.045+TIME*1.1)*3.+sin(w.x*.13-TIME*1.7)*1.5+.5); if(sy>=0.){ c=so?mix(c,vec3(.2,.05,.045),.6):mix(vec3(.17,.05,.05),vec3(.36,.1,.08),L*.25); vec2 z=vec2(w.x,w.y+floor(TIME*14.)),zm=mod(z,5.); if(!so&&zm.x<1.&&zm.y<1.&&h(floor(z/5.))<.2)c=vec3(.54,.165,.125); if(sy<1.)c=VERM; else if(sy<4.)c=vec3(.54,.165,.125); }
 if(bo>0.&&!so)c=bo>1.5?BONE:MAT[39];
 // boss strike lane: bars while aiming, solid when locked
 if(LM.x>1.){ vec2 q=w-LN.xy; float u=dot(q,LN.zw),v=abs(q.x*LN.w-q.y*LN.z),hh=min(LM.y,LM.x-u); if(u>=0.&&v<=hh+2.3){ float b=mod(floor(u)-LM.w,13.); int k=LM.z>.5?(v>hh+.3||u<2.?1:2):b<9.?(b>1.&&b<7.&&v<=hh+.3?2:1):0; if(k>0){c=k==2?VERM:INK;mt=true;} } }
 // membranes from the metaball buffer, thresholds breathe
 ivec2 P=ivec2(gl_FragCoord.xy); vec4 m=texelFetch(BIO,P,0),a1=texelFetch(BIO,P+ivec2(1,0),0),a2=texelFetch(BIO,P-ivec2(1,0),0),a3=texelFetch(BIO,P+ivec2(0,1),0),a4=texelFetch(BIO,P-ivec2(0,1),0),n=min(min(a1,a2),min(a3,a4)),x=max(max(a1,a2),max(a3,a4));
 if(m.b>.14){ float ht=mod(w.x+w.y-floor(TIME*6.),5.); c=mix(c,vec3(.2,.17,.36),.72); if(ht<1.)c=VIO*.72; if(n.b<=.14)c=VIO; }
 vec2 lw=w-LAMP.xy; float t2=.2+(vn(w*.09+TIME*.7)-.5)*.13; if(m.g>t2){ c=vec3(.16,.045,.04); if(vn(w*.12-TIME*.5)>.62)c=vec3(.247,.09,.078); if(n.g<=t2)c=VERM; mt=true; } else { ivec2 e=ivec2(2,1); if(max(x.g,max(max(texelFetch(BIO,P+e,0).g,texelFetch(BIO,P-e,0).g),max(max(texelFetch(BIO,P+ivec2(-1,2),0).g,texelFetch(BIO,P+ivec2(1,-2),0).g),max(max(texelFetch(BIO,P+ivec2(2,-1),0).g,texelFetch(BIO,P+ivec2(-2,1),0).g),max(texelFetch(BIO,P+ivec2(1,2),0).g,texelFetch(BIO,P-ivec2(1,2),0).g)))))>t2){c=INK;mt=true;} }
 float t1=.2+(vn(lw*.075+vec2(TIME*.5,-TIME*.4))-.5)*.12; if(m.r>t1){ c=vec3(.13,.15,.15); if(vn(lw*.1+vec2(TIME*.25,TIME*.2))>.6)c=vec3(.18,.205,.2); if(n.r<=t1&&length(w-HIT.xy)>HIT.z)c=HIT.w>0.?vec3(.5,.48,.42):BONE; mt=true; } else { if(x.r>t1)c=INK; if(BK.z>0.&&w.y>BK.y){ ivec2 e=ivec2(2,0); if(x.r>t1||max(max(texelFetch(BIO,P+e,0).r,texelFetch(BIO,P-e,0).r),max(texelFetch(BIO,P+e.yx,0).r,texelFetch(BIO,P-e.yx,0).r))>t1)c=vec3(.64,.65,.23); } }
 o=vec4(c,mt?.5:1.); }`;
export const COMPOSITE = `#version 300 es
precision highp float; uniform sampler2D SCENE; out vec4 o;
void main(){ o=vec4(texelFetch(SCENE,ivec2(gl_FragCoord.xy),0).rgb,1); }`;
