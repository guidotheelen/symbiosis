// ART TEAM: terrain (water, ghosts, chemistry, matter, membranes) and composite shaders. gl_FragCoord is bottom-up.
// Everything picks from flat ramps. The lamp is you: hard steps, hard shadows marched through the tile map.
export const MAXT = 24;
export const TERRAIN = `#version 300 es
precision highp float; uniform vec2 V,C; uniform vec4 LAMP,LN,LM,HIT,BL,BK; uniform vec3 LI[14]; uniform float TIME,TIDE,ID,FA,MEM,SHOAL; uniform vec4 S0,S1,K0,K1; uniform vec2 FO; uniform sampler2D FX; uniform vec3 FI[24],TH; uniform float OP,PH; uniform vec3 GI; uniform sampler2D TILE,FIELD,BIO; uniform vec3 WAT[5],MAT[${MAXT * 4}],DIRT,KIND[${MAXT}]; out vec4 o;
//HASH
const vec2 TS=vec2(304,368); const vec3 VERM=vec3(1.,.373,.235),BONE=vec3(1.,.984,.914),INK=vec3(.039,.051,.055),VIO=vec3(.549,.498,.753);
vec2 raw(ivec2 i){ if(i.y<0)return vec2(0); if(i.x<0||i.x>=int(TS.x)||i.y>=int(TS.y))return vec2(1,8); return floor(texelFetch(TILE,i,0).rg*255.+.5); }
float kind(float t){ return KIND[int(min(t,${MAXT - 1}.))].x; }
// smoothed contour of one kind of tile: x = coverage, y = type, z = depth in tiles
vec3 occ(vec2 p,float K){ p+=vec2(vn(p*.05)-.5,vn(p*.05+40.)-.5)*3.; p=p/4.-.5; ivec2 i=ivec2(floor(p)); vec2 f=fract(p); float s=0.,d=0.,b=0.,ty=0.;
 for(int k=0;k<4;k++){ ivec2 q=ivec2(k&1,k>>1); vec2 t=raw(i+q); if(kind(t.x)!=K)continue; float w=(q.x==1?f.x:1.-f.x)*(q.y==1?f.y:1.-f.y); s+=w; d+=w*t.y; if(w>b){b=w;ty=t.x;} } return vec3(s,ty,d); }
// where two kinds of matter meet: the kind with most weight in a wider look round, so the seam does not follow the 4 px tiles
float blend(vec2 p,float ty){ p+=vec2(vn(p*.05)-.5,vn(p*.05+40.)-.5)*3.; p=p/4.; ivec2 i=ivec2(floor(p)); vec2 f=fract(p),a=.5*(1.-f)*(1.-f),c=.5*f*f,b=1.-a-c; float T[9],W[9]; bool same=true; for(int k=0;k<9;k++){ ivec2 q=ivec2(k%3,k/3); float t=raw(i+q-1).x; T[k]=kind(t)==1.?t:-1.; if(T[k]>=0.&&T[k]!=ty)same=false; W[k]=(q.x==0?a.x:q.x==1?b.x:c.x)*(q.y==0?a.y:q.y==1?b.y:c.y); } if(same)return ty;
 float m=0.; for(int k=0;k<9;k++){ if(T[k]<0.)continue; float s=0.; for(int j=0;j<9;j++)if(T[j]==T[k])s+=W[j]; if(s>m+1e-4){m=s;ty=T[k];} } return ty; }
// the same contour for what is not solid: x solid, y liquid, z gas, w floc. A pool or a bubble runs on under the rock, so x + y is the whole pool
vec4 soft(vec2 p){ p+=vec2(vn(p*.05)-.5,vn(p*.05+40.)-.5)*3.; p=p/4.-.5; ivec2 i=ivec2(floor(p)); vec2 f=fract(p); vec4 s=vec4(0); for(int k=0;k<4;k++){ ivec2 q=ivec2(k&1,k>>1); float t=kind(raw(i+q).x),w=(q.x==1?f.x:1.-f.x)*(q.y==1?f.y:1.-f.y); if(t==1.)s.x+=w; else if(t==3.)s.y+=w; else if(t==4.)s.z+=w; else if(t==6.)s.w+=w; } return s; }
bool pool(vec2 p){ vec4 s=soft(p); return s.x+s.y>.5&&s.y>.03; }
bool gas(vec2 p){ vec4 s=soft(p); return s.x+s.z>.5&&s.z>.03; }
bool edge(vec2 w,float K){ return occ(w+vec2(1,0),K).x<=.47||occ(w-vec2(1,0),K).x<=.47||occ(w+vec2(0,1),K).x<=.47||occ(w-vec2(0,1),K).x<=.47; }
float ghost(vec2 q){
 if(ID<.5) return vn(q*vec2(.034,.0075))*.8+vn(q*vec2(.1,.03)+7.)*.2>.56?1.:0.;
 if(ID<1.5) return mod(q.y+26.*abs(sin(q.x*.021)),70.)<27.?1.:0.;
 if(ID<2.5){ vec2 g=floor(q/52.); float r=0.; for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ vec2 c=g+vec2(i,j); vec2 e=(c+.5+(vec2(h(c),h(c+51.))-.5)*.7)*52.-q; if(length(e)<12.+h(c+9.)*20.)r=1.; } return r; }
 if(ID<3.5) return abs(vn(vec2(q.x*.022+q.y*.008,q.y*.009))-.5)<.045||abs(vn(vec2(q.x*.02-q.y*.012,q.y*.008)+60.)-.5)<.028?1.:0.;
 vec2 g=floor(q/88.); float a=9e3,b=9e3; for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ vec2 c=g+vec2(i,j); float d=length((c+.5+(vec2(h(c),h(c+51.))-.5)*.75)*88.-q); if(d<a){b=a;a=d;}else b=min(b,d); } return b-a<9.?1.:0.; }
// out of focus, without blur: a flat disc or bean with one hard ring. 0 nothing, 1 inside, 2 ring
float disc(vec2 q,float G,float dens,float R0,float R1,float W){ vec2 g=floor(q/G); if(h(g+3.)>dens)return 0.; float R=R0+floor(h(g+5.)*(R1-R0)); vec2 e=q-(g+.5)*G-floor((vec2(h(g+1.),h(g+2.))-.5)*max(G-2.4*R,0.)); if(h(g+7.)>.5){ float a=h(g+8.)*6.28; vec2 u=vec2(cos(a),sin(a)); e-=u*clamp(dot(e,u),-R*.45,R*.45); R*=.7; } float l=length(e); return l>R?0.:l>R-W?2.:1.; }
// the crowd nobody counts: rods of 2 or 3 px that run to a new place, stop, and tumble. One to a block of 12 px, only in patches, so most water stays empty.
// Always one tone above the water they lie in, so never food (ochre), danger (red, black edge) or an animal (grey, with an edge). No state anywhere: place and time give all of it
bool shoal(vec2 w){ vec2 g=floor(w/12.); if(h(g+71.)>(vn(g*.085+ID*19.)-.5)*3.2)return false; float p=TIME*(.3+.35*h(g+72.))+h(g+73.)*40.,n=floor(p),f=min(1.,fract(p)*1.7); f=f*f*(3.-2.*f);
 vec2 k=vec2(n*3.,n*7.),a=vec2(h(g*3.+k+1.),h(g*3.+k+2.)),b=vec2(h(g*3.+k+vec2(4.,8.)),h(g*3.+k+vec2(5.,9.))); vec2 d=b-a,u=abs(d.x)>2.4*abs(d.y)?vec2(sign(d.x),0.):abs(d.y)>2.4*abs(d.x)?vec2(0.,sign(d.y)):sign(d); // k moves on by (3,7): b of this run is a of the next
 vec2 e=floor(w)-g*12.-2.-floor(mix(a,b,f)*8.); float q=max(abs(e.x),abs(e.y)); return q<(h(g+74.)<.35?3.:2.)&&all(equal(e,-u*q)); }
// far below, a giant passes: GI = middle on the screen and a seed, a bent, swimming body with a gut and rings. 0 nothing, 3 body, 4 line. No dark edge and it moves, so it is never taken for rock or danger
float giant(vec2 q){ vec2 e=q-GI.xy; float u=e.x/(170.+h(GI.zz)*110.); if(abs(u)>1.)return 0.; float W=(26.+h(GI.zz+2.)*16.)*sqrt(1.-u*u)*(1.-.3*u),d=abs(e.y-30.*sin(u*2.8+GI.z+floor(TIME*6.)*.12)); if(d>W)return 0.; return d>W-2.||(abs(d-W*.3)<1.&&abs(u)<.8)||(mod(e.x+400.,26.)<2.&&d>W*.3&&d<W*.75)?4.:3.; }
// crossed polars: every grain is split into flat facets, each with one of three interference colours. PH moves on in slow steps when the camera travels
vec3 facet(vec2 w,float G,float lit){ vec2 g=floor(w/G),id=g,off=vec2(0); float a=9e3,b=9e3; for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ vec2 c=g+vec2(i,j),e=w-(c+.5+(vec2(h(c),h(c+51.))-.5)*.7)*G; float d=dot(e,e); if(d<a){b=a;a=d;id=c;off=e;}else b=min(b,d); }
 float an=h(id+7.)*6.28,s=dot(off,vec2(cos(an),sin(an))),k=s>G*.12?1.:0.; if(k>.5&&dot(off,vec2(-sin(an),cos(an)))>G*.05&&h(id+9.)>.4)k=2.; float n=mod(floor(h(id+3.)*3.)+k+floor(PH+h(id+k*5.+13.)),3.); if(sqrt(b)-sqrt(a)<1.3)return vec3(.05,.045,.055);
 return (n<1.?vec3(.23,.37,.47):n<2.?vec3(.56,.5,.31):vec3(.37,.21,.27))*lit; }
// drifting specimen in thin line, as on an old plate
float specimen(vec2 q){ vec2 g=floor(q/230.); if(h(g+3.)>.55)return 0.; vec2 e=q-(g+.5)*230.-(vec2(h(g+1.),h(g+2.))-.5)*90.; float r=length(e),R=24.+floor(h(g+5.)*20.),n=5.+floor(h(g+6.)*6.),a=atan(e.y,e.x)+TIME*.04*(h(g+8.)-.5); if(r>R*1.5)return 0.;
 float sp=abs(sin(a*n*.5))*r*2./n; if(abs(r-R)<.6||abs(r-R*.42)<.6)return 1.; if(sp<.55&&r>R*.42&&r<R*1.42)return 1.; float hd=length(vec2(r-R*.71,abs(cos(a*n*.5))*r*2./n)); return hd>R*.09&&hd<R*.13?1.:0.; }
// how much matter lies between a point and the lamp
float block(vec2 a){ vec2 p=(a+.5)/4.,d=LAMP.xy/4.+.125-p; float L=length(d),s=0.,t=0.; if(L<.01)return 0.; vec2 u=d/L+1e-5,v=abs(1./u),st=sign(u),q=floor(p),m=mix(p-q,q+1.-p,step(0.,u))*v;
 for(int k=0;k<200;k++){ float n=min(min(m.x,m.y),L),ty=raw(ivec2(q)).x; if(kind(ty)==1.&&ty!=5.&&ty!=16.){ s+=(n-t)*4.; if(s>12.)break; } t=n; if(t>=L)break; if(m.x<m.y){m.x+=v.x;q.x+=st.x;}else{m.y+=v.y;q.y+=st.y;} } return s; }
// can this bubble of oxygen be set off by a dash? Brine within reach, or a body still wet with it
bool live(ivec2 i){ if(BK.z>0.)return true; int R=int(BK.w); for(int b=R;b>=-R;b--)for(int a=-R;a<=R;a++)if(a*a+b*b<=R*R&&raw(i+ivec2(a,b)).x==8.)return true; return false; }
// torn outline of the blast: big lobes, ragged edge, a few long tongues. Never an even star
float torn(vec2 q,float R,float sd){ vec2 u=normalize(q); float a=(atan(q.y,q.x)/6.2832+.5)*47.,k=h(vec2(floor(a),sd)),f=abs(fract(a)*2.-1.); return R*(.52+.46*vn(u*2.3+sd*3.1+9.)+.4*k*k*k*(1.-f*f)); }
// big effects, one value to a pixel of this picture (made by SHARP below): ink * 8 + tone (src/view-fx.js). e is a step away from here
int fxm(ivec2 e){ return int(texelFetch(FX,clamp(ivec2(gl_FragCoord.xy)+e,ivec2(0),ivec2(V)-1),0).r*255.+.5); }
int tone(int x,int y){ return fxm(ivec2(x,y))&7; }
// open water within a rounded reach of a (straight) and d (diagonal) px: the front of a whole shape
bool thin(int a,int d){ return fxm(ivec2(a,0))==0||fxm(ivec2(-a,0))==0||fxm(ivec2(0,a))==0||fxm(ivec2(0,-a))==0||fxm(ivec2(d,d))==0||fxm(ivec2(-d,d))==0||fxm(ivec2(d,-d))==0||fxm(ivec2(-d,-d))==0; }
bool body(int a,int d){ return tone(a,0)==2||tone(-a,0)==2||tone(0,a)==2||tone(0,-a)==2||tone(d,d)==2||tone(-d,d)==2||tone(d,-d)==2||tone(-d,-d)==2; }
// one texture per payload, drawn on the pixels of the world: 0 dark, 1 middle, 2 bright
int ftex(int k,vec2 q){ float FT=TIME*.3; if(k==1)return 1; if(k==2){ float a=mod(q.x+q.y-floor(FT*16.),22.); return a<4.?2:0; } if(k==3){ vec2 z=mod(q,26.); return (z.x<2.&&abs(z.y-13.5)>7.)||(z.y<2.&&abs(z.x-13.5)>7.)?2:0; }
 if(k==4){ vec2 z=q+vec2(0.,floor(FT*18.)); z.y+=floor(h(vec2(floor(z.x/18.),7.))*18.); vec2 g=floor(z/18.); float R=1.6+h(g)*6.4,l=length(z-g*18.-9.-floor((vec2(h(g+2.),h(g+5.))-.5)*(15.-R*2.))); return abs(l-R)<1.1?2:l<R?0:1; } if(k==5){ float y=mod(q.y+floor(FT*10.)+floor(18.*vn(vec2(q.x*.035,floor(FT*4.)*.1))),22.); return y<6.?0:y<8.?2:1; }
 if(k==6){ float a=q.x+q.y,b=q.x-q.y; return mod(a,24.)<2.||mod(b,24.)<2.?0:h(floor(vec2(a,b)/24.))>.88?2:1; } float v=abs(vn(q*.065)-.5); return v<.035?2:v<.08?0:1; }
// the plug in the way up. S = [centre x, lower face y, half width, top y], K = [bend in px, ripe, held, unused]. Returns -1 dark seam, 1 pale line, 2 light through a crack
float plug(vec2 w,vec4 S,vec4 K,bool bind){ vec2 e=w-S.xy; float m=0.;
 if(ID<.5){ float row=floor(w.y/11.),x=w.x+h(vec2(row,3.))*17.+floor(e.y*.2); vec2 g=vec2(floor(x/17.),row),f=vec2(mod(x,17.),mod(w.y,11.)); m=f.x<1.||f.y<1.?-1.:h(g)<.3&&f.y<2.?1.:0.; }
 else if(ID<1.5){ float y=mod(w.y+floor(6.*sin(e.x*.05)),6.); m=y<1.?-1.:y<2.&&vn(w*vec2(.05,.4))>.55?1.:0.; }
 else if(ID<2.5){ vec2 g=floor(w/10.),f=w-(g+.5)*10.-floor((vec2(h(g),h(g+3.))-.5)*3.); float l=length(f); m=l>4.6?-1.:l>3.4&&f.y<0.?1.:0.; }
 else if(ID<3.5){ float a=mod(e.x+e.y*.7+3.*sin(e.y*.13),15.),b=mod(e.x-e.y*.7+3.*sin(e.x*.11),15.); bool over=mod(floor((e.x+e.y*.7)/15.)+floor((e.x-e.y*.7)/15.),2.)<1.; m=over?(a<1.5?-1.:a<3.?1.:0.):(b<1.5?-1.:b<3.?1.:0.); }
 else { float d=abs(e.x),r=length(vec2(S.z*1.05-d,e.y*.8+14.)); m=d<1.5?-1.:mod(r,9.)<1.?-1.:d<4.?1.:0.; }
 if(K.z>.5&&bind){ float q=mod(e.x+floor(e.y*.5)*2.,16.); m=q<5.?-2.:q<6.5||q>14.5?-1.:0.; }
 if(K.y>.5){ float z=abs(vn(vec2(e.x*.06,e.y*.045+5.))-.5); if(z<.03)m=mod(e.y+floor(TIME*30.),22.)<16.?2.:1.; else if(z<.05)m=-1.; } return m; }
void main(){ vec2 s=vec2(gl_FragCoord.x-.5,V.y-gl_FragCoord.y-.5),w=s+C; vec4 SB=abs(w.x-S0.x)<abs(w.x-S1.x)?S0:S1,SK=SB==S0?K0:K1; vec2 wm=w; { float u=(w.x-SB.x)/max(SB.z,1.); if(abs(u)<1.&&w.y>SB.w&&w.y<SB.y+14.)wm.y=w.y+floor(SK.x*(1.-u*u)*min(1.,(w.y-SB.w)/20.)+.5); } vec3 O=occ(wm,1.); bool so=O.x>.47; vec4 f=texture(FIELD,(w/8.)/vec2(152,184)); vec3 c; bool mt=so;
 float r=length(w-LAMP.xy)/LAMP.z+(vn(w*.028)-.5)*.13, bl=r<1.02?block(w):99.; bool open=bl<(so?11.:4.)&&r<1.&&(!so||O.z<2.3); if(so)O.y=blend(wm,O.y);
 float lv=open?(r<.55?3.:2.):1.; float tick=floor(TIME*8.);
 float nat=f.a+(vn(w*.02+30.)-.5)*.14; if(ID>.5&&!so){ float sh=ID>3.5||ID<1.5?step(.6,vn(vec2((w.x+w.y*.45)*.035-C.x*.004,TIME*.05))):0.; lv=max(lv,nat>.86?2.+sh:nat>.5?1.+sh:1.); }
 // small lights speak the same four tones; the brightest wins, nothing adds up. z>0: disc, z<0: shaft under an opening
 bool shaft=false; if(!so){ for(int i=0;i<14;i++){ vec3 q=LI[i]; if(q.z==0.)break; vec2 e=w-q.xy; if(q.z>0.){ float d=length(e); if(d<q.z)lv=max(lv,d<q.z*.6?3.:2.); } else { float a=e.y+150.; if(a>0.&&e.y<58.-abs(e.x)*.6+max(0.,-q.z-8.)*.6&&abs(e.x)<-q.z+a*.07){ lv=3.; shaft=true; } } } }
 float bo=0.; if(BL.z>0.){ vec2 q=w-BL.xy+.5; float d=length(q),o1=torn(q,BL.z,BK.x); if(d<o1&&d>torn(q,BL.w,BK.x+7.))bo=d>o1-6.||BL.w>40.?1.:2.; if(d<BL.z&&bl<99.)open=true; }
 float cap=LAMP.w; bool dark=cap<9.; if(dark){ lv=min(lv,cap); if(cap<2.)open=false; if(cap<.95)f=vec4(0); }
 // water
 float L=lv,Z=0.; if(!so){ L=lv; if(OP<.5||(ID>1.5&&ID<3.5)){ if(lv<2.5)L-=ghost(s+floor(C*.5)); } if(!dark&&OP<.5&&specimen(s+floor(C*.35)+vec2(floor(TIME*2.),0.))>.5)L=min(4.,L+1.); if(!dark&&OP>.5){ Z=disc(s+floor(C*.35)+vec2(floor(TIME*2.),0.),120.,.5,8.,34.,1.6); if(Z<.5)Z=disc(s+floor(C*.6)-vec2(0.,floor(TIME*3.))+77.,210.,.4,16.,52.,1.6); if(Z<.5)Z=giant(s); } if(shaft){ vec2 z=vec2(w.x,w.y+floor(TIME*34.)),g=floor(z/vec2(7.,26.)),m=z-g*vec2(7.,26.); if(m.x<1.&&m.y<5.+h(g)*9.&&h(g+3.)<.42)L=4.; }
 vec2 qp=s+floor(C*.75)+vec2(floor(sin(TIME*.2)*6.),floor(TIME*5.)); vec2 gp=floor(qp/23.),pp=qp-gp*23.-floor(vec2(h(gp),h(gp+17.))*19.); float ph=h(gp+5.); if(!dark&&ph<.42&&pp.y==0.&&pp.x>=0.&&pp.x<(ph<.06?4.:ph<.16?2.:1.))L=min(4.,lv+1.); if(SHOAL>.5&&!dark&&!shaft&&Z<2.5&&shoal(w))L=min(4.,max(L,lv)+1.); }
 L=max(L,0.); c=WAT[int(L)]; if(Z>.5&&L<3.5){ vec3 up=WAT[int(min(L+1.,4.))]; c=Z>3.5?mix(c,WAT[4],.8):Z>2.5?mix(up,WAT[4],.22):Z>1.5?mix(up,WAT[int(min(L+2.,4.))],.5):mix(c,up,.75); } if(OP>.5&&!dark&&L<3.5){ vec2 q=s+floor(C*.5)+400.; float u=vn(q*.021)*.75+vn(q*.085)*.3; if(u>.72){ vec3 am=vec3(.5,.31,.12); c=mix(c,am,(u<.735?.55:vn(q*.3)>.62?.18:.34)*(ID>1.5&&ID<2.5&&L<2.5?.4:1.)); } } if(ID>3.5&&OP>1.5&&!shaft&&ghost(s+floor(C*.5))>.5)c=lv>2.5?vec3(.1,.24,.13):vec3(.04,.115,.06); if(shaft)c=mix(c,BONE,L>3.5?.62:.2); if(cap<.5)c*=cap<.2?.2:.55;
 float su=f.g+(vn(w*.07+vec2(0,TIME*.9))-.5)*.28; if(su>.22)c=mix(c,vec3(.42,.43,.12),su>.5?.5:.28);
 vec2 g4=vec2(w.x,w.y+tick),gc=floor(g4/4.),gm=mod(g4,4.); if(gm.x<1.&&gm.y<1.){ float hh=h(gc); if(hh<f.g*.6)c=vec3(.64,.65,.23); else if(hh>1.-f.r*.42)c=vec3(.5,.7,.68); }
 vec2 g5=w+vec2(floor(TIME*3.),0),g6=mod(g5,5.); if(g6.x<1.&&g6.y<1.&&h(floor(g5/5.)+31.)<(f.b-.12)*.3)c=vec3(.62,.46,.2);
 // matter
 vec2 T=raw(ivec2(floor(wm/4.))); float k0=kind(T.x); vec4 n4=vec4(0); bool wet=false; int t0=int(min(T.x,${MAXT - 1}.))*4;
 if(so){ int t=int(min(O.y,${MAXT - 1}.))*4; bool e=edge(wm,1.); float d=O.z; vec3 A=MAT[t],B=MAT[t+1],D=MAT[t+2],Rm=MAT[t+3];
  c=d>2.4?A:B; if(open&&d<3.6)c=D; float mk=0.;
  if(O.y<2.5){ if(ID<.5)mk=step(.7,vn(w*vec2(.24,.035))); else if(ID<1.5){ float z=mod(floor(w.y+20.*vn(vec2(w.x*.03,2.))+5.*vn(vec2(w.x*.11,5.))),OP>1.5?11.:7.); mk=z<1.?1.:0.; if(OP>1.5&&z>=1.&&z<2.)c=A; } else if(ID<2.5){ vec2 g=floor((w+8.*vn(w*.04))/vec2(58,46)); float q=h(g); if(open)c=mix(D,B,q*.55); float an=h(g+4.)*3.14; if(q>.4)mk=mod(floor(dot(w,vec2(cos(an),sin(an)))),8.)<1.?1.:0.; } else if(ID<3.5){ vec2 g=floor(w/7.),m=mod(w,7.)-floor(vec2(h(g),h(g+3.))*5.); mk=h(g+8.)<.4&&m.x>=0.&&m.y>=0.&&m.x<2.&&m.y<2.&&m!=step(.5,vec2(h(g+11.),h(g+13.)))?1.:0.; } else { vec2 g=floor(w/9.),m=w-(g+.5)*9.-floor((vec2(h(g),h(g+3.))-.5)*4.); mk=h(g+8.)<.6&&d>.9&&length(m*vec2(.75,1.))<2.6?-1.:0.; } }
  else if(O.y>10.5){ mk=plug(wm,SB,SK,O.y>11.5); if(O.y>11.5&&SK.z>.5){ A=B=vec3(.427,.267,.314); D=vec3(.62,.41,.47); Rm=vec3(.788,.561,.608); } c=open&&d<4.5?D:d>1.6?A:B; if(mk>1.5)c=BONE; else if(mk>.5)c=open?Rm:D; else if(mk<-1.5)c=vec3(.247,.09,.078); else if(mk<-.5)c=A*.35; mk=0.; }
  else mk=O.y==4.?step(.72,vn(w*.3)):O.y==6.?(mod(floor(w.x+w.y*.3+6.*vn(w*.05)),6.)<1.?1.:0.):O.y==5.?(mod(w.x+w.y,6.)<1.&&mod(w.x-w.y,6.)<1.?-1.:0.):0.;
  if(mk>.5)c=open&&d<3.6?B:mix(c,B,.8); if(mk<-.5)c=open?mix(D,Rm,.45):mix(B,D,.35);
  if(OP<1.5||(O.y>10.5&&O.y<15.5)||O.y==7.){ if(e)c=open?Rm:mix(B,Rm,.3); }
  else if(ID<.5){ c=O.y==5.?c:mix(A,c,open?.4:.2); if(e)c=open?Rm:Rm*.5; } // dark field: matter is only its rim
  else if(ID<1.5){ if(occ(wm-vec2(1.),1.).x<=.47)c=open?Rm:mix(B,Rm,.6); else if(occ(wm-vec2(2.),1.).x<=.47)c=mix(B,Rm,open?.6:.32); else if(occ(wm+vec2(1.),1.).x<=.47)c=A*.3; else if(mk>.5)c=mix(c,Rm,open?.3:.17); } // relief: light from the upper left, everywhere
  else if(ID<2.5){ if(O.y<2.5||O.y>15.5){ c=facet(w,O.y>15.5?17.:O.y>1.5?38.:66.,open&&d<4.?1.:.3); } if(e)c=open?Rm:mix(B,Rm,.45); }
  else if(ID<3.5){ if(O.y<2.5)c=open&&d<2.?B:A; } // phase contrast: matter is flat, the halo is in the water
  else { if(O.y<2.5&&mk<-.5)c=open?Rm*.8:Rm*.4; if(e)c=open?Rm:Rm*.5; } }
 else if(k0==2.){ vec2 i=floor(w/4.),m=w-i*4.; float q=h(i); vec2 z=q<.5?vec2(3,2):q<.8?vec2(4,2):vec2(3,3); m.x-=floor(h(i+5.)*(5.-z.x)); m.y-=4.-z.y; bool cut=q<.5?m==vec2(h(i+7.)>.5?2.:0.,0):q<.8?m.y==0.&&(m.x==0.||m.x==3.):m==vec2(0)||m==vec2(2,h(i+7.)>.5?0.:2.); if(m.x>=0.&&m.x<z.x&&m.y>=0.&&!cut)c=T.x==13.?(open?MAT[t0+2]:MAT[t0+1]):open?DIRT:DIRT*.55; }
 else if((n4=soft(w)).x+n4.y>.5&&n4.y>.03&&pool(w+vec2(0,-1.-floor(sin(w.x*.3+TIME*3.)*.9+.5)))){ wet=true; c=!pool(w+vec2(0,-2.-floor(sin(w.x*.3+TIME*3.)*.9+.5)))?MAT[35]:vn(w*.12+vec2(TIME*.6,0))>.6?MAT[34]:MAT[32]; }
 else if(n4.x+n4.z>.5&&n4.z>.03){ wet=true; bool ex=!gas(w+vec2(1,0))||!gas(w-vec2(1,0))||!gas(w+vec2(0,1))||!gas(w-vec2(0,1))||occ(w+vec2(1,0),1.).x>.47||occ(w-vec2(1,0),1.).x>.47||occ(w+vec2(0,1),1.).x>.47||occ(w-vec2(0,1),1.).x>.47; c=ex?MAT[39]:mix(c,MAT[38],.5); if(!dark&&live(ivec2(floor(w/4.)))){ if(ex){ if(mod(w.x+w.y+floor(TIME*24.),6.)<3.)c=BONE; } else if(h(w+floor(TIME*10.)*3.)>.93)c=BONE; } }
 else if(k0==5.){ if(O.x>.12+h(vec2(floor(w.x),floor(w.y*.5)))*.16)c=open?MAT[t0+2]:MAT[t0]; }
 if(!so&&!wet){
  if(ID>.5&&ID<1.5&&OP>1.5&&occ(wm-vec2(1.),1.).x>.47)c=vec3(.03,.075,.085); else if(ID>.5&&ID<1.5&&OP>1.5&&occ(wm-vec2(2.),1.).x>.47)c=WAT[0]*.55;
  if(ID>2.5&&ID<3.5&&OP>1.5){ float n1=max(max(occ(wm+vec2(1,0),1.).x,occ(wm-vec2(1,0),1.).x),max(occ(wm+vec2(0,1),1.).x,occ(wm-vec2(0,1),1.).x)),n2=max(max(occ(wm+vec2(2,0),1.).x,occ(wm-vec2(2,0),1.).x),max(occ(wm+vec2(0,2),1.).x,occ(wm-vec2(0,2),1.).x)); if(n1>.47)c=lv>1.5?vec3(.77,.72,.8):vec3(.45,.41,.49); else if(n2>.47&&lv>1.5)c=vec3(.56,.52,.6); }
  float fo=n4.w; if(fo>.02){ vec2 fc=floor(w)*.5; float q=vn(w*.21)*.75+vn(w*.55+9.)*.25,k=fo-.2-vn(fc*.7)*.38; if(k>0.&&q>.24){ c=k<.07?MAT[56]:q>.7?MAT[59]:q>.52?MAT[58]:q>.34?MAT[57]:MAT[56]; if(lv<1.5)c*=.68; } } // amber floc: lumps in three flat tones, dark gaps, a dark ragged edge
  if(k0==7.){ ivec2 i=ivec2(floor(w/4.)); vec2 m=w-vec2(i)*4.; bool up=raw(i-ivec2(0,1)).x==15.||raw(i+ivec2(0,1)).x==15.,sd=raw(i-ivec2(1,0)).x==15.||raw(i+ivec2(1,0)).x==15.; float a=1.+floor(sin(w.y*.22+TIME*1.1)+.5),b=1.+floor(sin(w.x*.22+TIME*1.1)+.5); if(((up||!sd)&&m.x==a)||(sd&&m.y==b))c=TH*(lv>1.5?1.:.8); } }
 if(OP>.5&&!dark&&disc(s+floor(C*1.3)+31.,380.,.3,30.,64.,6.)>1.5)c=mix(c,WAT[4],so?.22:.3); // out of focus in front of the plane: only its ring, under all life
 if(cap<1.5&&so)c*=cap<.2?.15:cap<.5?.45:.7;
 // tide
 float sy=w.y-TIDE-floor(sin(w.x*.045+TIME*1.1)*3.+sin(w.x*.13-TIME*1.7)*1.5+.5); if(sy>=0.){ c=so?mix(c,vec3(.2,.05,.045),.6):mix(vec3(.17,.05,.05),vec3(.36,.1,.08),L*.25); vec2 z=vec2(w.x,w.y+floor(TIME*14.)),zm=mod(z,5.); if(!so&&zm.x<1.&&zm.y<1.&&h(floor(z/5.))<.2)c=vec3(.54,.165,.125); if(sy<1.)c=VERM; else if(sy<4.)c=vec3(.54,.165,.125); }
 if(bo>0.&&!so)c=bo>1.5?BONE:MAT[39];
 // big effects: water takes the ink, matter only shows it on the crust that faces the water
 if(FA>0.){ int m0=fxm(ivec2(0)); if(m0>0&&FA>1.5){ int k=m0>>3,tn=m0&7; if(so?tn!=5&&O.z<2.2:tn!=5){ vec3 z=FI[k*3+1]; float lc=dot(c,vec3(.3,.59,.11)),lz=dot(z,vec3(.3,.59,.11)); z*=clamp(lc*1.25/max(lz,.01),.35,1.); c=mix(c,z,tn==1?.45:.8); } } else if(m0>0){ /* reduced: the ink colours the water flat, at nearly the brightness it had */ int k=m0>>3,tn=m0&7; if(so){ if(tn!=5&&O.z<(tn>2?4.2:2.2)){ c=FI[k*3+(tn>2?1:0)]; if(edge(wm,1.))c=FI[k*3+2]; } } else if(tn==5)c=INK; else if(tn==4)c=BONE; else if(tn==3)c=FI[k*3+2]; else { bool rim=tn==2?thin(4,3)||thin(2,1):thin(2,1); int z=ftex(k,w); c=tn==2?(rim?FI[k*3+2]:z==2?mix(FI[k*3],FI[k*3+1],ID>3.5&&OP>1.5?.55:1.):z==1?mix(FI[k*3],FI[k*3+1],ID>3.5&&OP>1.5?.25:.45):FI[k*3]):rim?FI[k*3+1]:z==2?mix(c,FI[k*3+1],.75):mix(c,FI[k*3],.6); } } else if(!so&&FA<1.5&&body(2,1))c=INK; }
 // boss strike lane: bars while aiming, solid when locked
 if(LM.x>1.){ vec2 q=w-LN.xy; float u=dot(q,LN.zw),v=abs(q.x*LN.w-q.y*LN.z),hh=min(LM.y,LM.x-u); if(u>=0.&&v<=hh+2.3){ float b=mod(floor(u)-LM.w,13.); int k=LM.z>.5?(v>hh+.3||u<2.?1:2):b<9.?(b>1.&&b<7.&&v<=hh+.3?2:1):0; if(k>0){c=k==2?VERM:INK;mt=true;} } }
 // membranes from the metaball buffer, thresholds breathe
 ivec2 P=ivec2(gl_FragCoord.xy); vec4 m=texelFetch(BIO,P,0),a1=texelFetch(BIO,P+ivec2(1,0),0),a2=texelFetch(BIO,P-ivec2(1,0),0),a3=texelFetch(BIO,P+ivec2(0,1),0),a4=texelFetch(BIO,P-ivec2(0,1),0),n=min(min(a1,a2),min(a3,a4)),x=max(max(a1,a2),max(a3,a4));
 if(m.b>.14){ float ht=mod(w.x+w.y-floor(TIME*6.),5.); c=mix(c,vec3(.2,.17,.36),.72); if(ht<1.)c=VIO*.72; if(n.b<=.14)c=VIO; }
 vec2 lw=w-LAMP.xy; float t2=.2+(vn(w*.09+TIME*.7)-.5)*.13; if(m.g>t2){ c=vec3(.16,.045,.04); if(vn(w*.12-TIME*.5)>.62)c=vec3(.247,.09,.078); if(n.g<=t2)c=VERM; mt=true; } else { ivec2 e=ivec2(2,1); if(max(x.g,max(max(texelFetch(BIO,P+e,0).g,texelFetch(BIO,P-e,0).g),max(max(texelFetch(BIO,P+ivec2(-1,2),0).g,texelFetch(BIO,P+ivec2(1,-2),0).g),max(max(texelFetch(BIO,P+ivec2(2,-1),0).g,texelFetch(BIO,P+ivec2(-2,1),0).g),max(texelFetch(BIO,P+ivec2(1,2),0).g,texelFetch(BIO,P-ivec2(1,2),0).g)))))>t2){c=INK;mt=true;} }
 float t1=.2+(vn(lw*.075+vec2(TIME*.5,-TIME*.4))-.5)*.12; bool limp=HIT.w>0.; if(limp)t1=.09; if(m.r>t1){ c=limp?INK:vec3(.13,.15,.15); if(!limp&&vn(lw*.1+vec2(TIME*.25,TIME*.2))>.6)c=vec3(.18,.205,.2); bool line=n.r<=t1; if(!line&&(MEM>.5||limp)){ ivec2 e=ivec2(MEM>2.5?3:2,0); line=min(min(texelFetch(BIO,P+e,0).r,texelFetch(BIO,P-e,0).r),min(texelFetch(BIO,P+e.yx,0).r,texelFetch(BIO,P-e.yx,0).r))<=t1; } if(line&&length(w-HIT.xy)>HIT.z)c=BONE; mt=true; } else { if(x.r>t1)c=INK; else if(MEM>.5||limp){ ivec2 e=ivec2(2,1); if(max(max(max(texelFetch(BIO,P+e,0).r,texelFetch(BIO,P-e,0).r),max(texelFetch(BIO,P+e.yx,0).r,texelFetch(BIO,P-e.yx,0).r)),max(max(texelFetch(BIO,P+ivec2(-2,1),0).r,texelFetch(BIO,P+ivec2(2,-1),0).r),max(texelFetch(BIO,P+ivec2(-1,2),0).r,texelFetch(BIO,P+ivec2(1,-2),0).r)))>t1)c=INK; } if(BK.z>0.&&w.y>BK.y){ ivec2 e=ivec2(2,0); if(x.r>t1||max(max(texelFetch(BIO,P+e,0).r,texelFetch(BIO,P-e,0).r),max(texelFetch(BIO,P+e.yx,0).r,texelFetch(BIO,P-e.yx,0).r))>t1)c=vec3(.64,.65,.23); } }
 o=vec4(c,mt?.5:.75); }`; // alpha tells the composite pass what it sees: .5 matter and membranes, .75 water, about .7 the inside of a glass body, 1 a sprite
// The big effects are painted by the script in blocks of 2 px (view-fx.js); this pass draws that mask again on the pixel grid, once per picture. Every pixel looks at the 3 x 3 blocks round it and takes the value with most weight.
// The look is a little off centre, always the same way, so a stair of blocks becomes a stair of single pixels, and it wanders with the place in the world, so an edge is torn by single pixels. Same place, same answer: nothing crawls.
export const SHARP = `#version 300 es
precision highp float; uniform sampler2D FX; uniform vec2 V,C,FO; out vec4 o;
//HASH
int at(ivec2 q){ return q.x<0||q.y<0||q.x>511||q.y>255?0:int(texelFetch(FX,q,0).r*255.+.5); }
void main(){ vec2 w=vec2(gl_FragCoord.x-.5,V.y-gl_FragCoord.y-.5)+C; ivec2 b=ivec2(floor(w/2.)-FO); int v[9]; bool same=true; for(int k=0;k<9;k++){ v[k]=at(b+ivec2(k%3-1,k/3-1)); if(v[k]!=v[0])same=false; } if(same){ o=vec4(float(v[0])/255.,0,0,1); return; }
 vec2 p=(w+.5)/2.+vec2(.13,.09)+(vec2(vn(w*.31),vn(w*.31+50.))-.5)*.34,f=p-FO-vec2(b); vec2 l=.5*(1.-f)*(1.-f),r=.5*f*f,m=1.-l-r; float W[9]; for(int k=0;k<9;k++){ int x=k%3,y=k/3; W[k]=(x==0?l.x:x==1?m.x:r.x)*(y==0?l.y:y==1?m.y:r.y); }
 float best=0.; int z=0; for(int k=0;k<9;k++){ float s=0.; for(int j=0;j<9;j++)if(v[j]==v[k])s+=W[j]; if(v[k]>0)s*=1.06; if(s>best+1e-4){best=s;z=v[k];} } o=vec4(float(z)/255.,0,0,1); }`;
// A closer look at the world (whole-number zoom) and a picture that is not in focus yet: still on the pixel grid. Each pixel takes, of the 3 x 3 samples round it, the colour nearest to their weighted mean: smooth contours, flat tones, no blur.
export const WARP = `#version 300 es
precision highp float; uniform sampler2D T; uniform float Z,M; uniform vec2 V; out vec4 o; vec3 at(vec2 b,vec2 c){ return texelFetch(T,ivec2(clamp(b*M+floor(M*.5)+c,vec2(0),V-1.)),0).rgb; }
void main(){ vec2 c=floor(V*.5);
 if(M>1.5&&Z>1.5){ vec2 k=floor((floor(gl_FragCoord.xy)-c)/Z); o=vec4(at(floor(k/M),c),1); return; } // a new layer coming into focus: plain blocks, on purpose
 vec2 p=(floor(gl_FragCoord.xy)+.5-c)/Z/M+(M<1.5?vec2(0):vec2(.06,.04)),b=floor(p),f=p-b; vec3 E=at(b,c);
 if(M<1.5){ vec2 q=(floor(gl_FragCoord.xy)+.5-c)/Z,e=q-floor(q)-.5,s=vec2(e.x<0.?-1.:1.,e.y<0.?-1.:1.); vec3 A=at(b+vec2(s.x,0),c); if(abs(e.x)+abs(e.y)>.49&&A!=E&&A==at(b+vec2(0,s.y),c)&&A!=at(b-vec2(s.x,0),c)&&A!=at(b-vec2(0,s.y),c))E=A; o=vec4(E,1); return; } // in focus: Scale2x for any whole number, so a line of 1 px stays one line
 vec2 l=.5*(1.-f)*(1.-f),r=.5*f*f,m=1.-l-r; vec3 S[9],a=vec3(0); for(int k=0;k<9;k++){ int x=k%3,y=k/3; S[k]=at(b+vec2(x-1,y-1),c); a+=S[k]*(x==0?l.x:x==1?m.x:r.x)*(y==0?l.y:y==1?m.y:r.y); }
 vec3 z=S[4]; float d=distance(a,z)*.92; for(int k=0;k<9;k++){ float e=distance(a,S[k]); if(e<d-1e-4){d=e;z=S[k];} } o=vec4(z,1); }`;
// The very top tier turns the picture into two tones for two ticks. Threats keep their ink and their black edge; you are a white line on black with 8 px of black around it.
export const COMPOSITE = `#version 300 es
precision highp float; uniform sampler2D SCENE,BIO; uniform float DUO,TIME,MEM,ID,OP,CALM; uniform vec2 V,C; uniform vec4 HIT,LAMP; out vec4 o;
//HASH
vec4 bio(ivec2 p){ return texelFetch(BIO,p,0); }
float least(ivec2 P,int d){ ivec2 e=ivec2(d,0); return min(min(bio(P+e).r,bio(P-e).r),min(bio(P+e.yx).r,bio(P-e.yx).r)); }
float most(ivec2 P,int d){ ivec2 e=ivec2(d,0); return max(max(bio(P+e).r,bio(P-e).r),max(bio(P+e.yx).r,bio(P-e.yx).r)); }
// what the optics do to life. Only neutral, grey bodies: danger, food and inks look the same in every stratum
float al(ivec2 p){ return texelFetch(SCENE,p,0).a; }
bool spr(ivec2 p){ return al(p)>.9; }
bool out_(ivec2 p){ float a=al(p); return a<.9&&(a>.735||a<.6); } // open water or matter, not the inside of a glass body
float hs(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5); }
bool grey(vec3 c){ float a=max(c.r,max(c.g,c.b)); return a>.34&&a-min(c.r,min(c.g,c.b))<.16&&a<.95; }
vec3 optics(ivec2 P,vec3 c){ if(ID>.5&&ID<1.5){ if(spr(P)&&grey(c)){ if(out_(P+ivec2(-1,1)))c=vec3(.82,.88,.82); else if(out_(P+ivec2(1,-1)))c=vec3(.07,.13,.14); } else if(!spr(P)&&al(P)>.735){ vec4 q=texelFetch(SCENE,P+ivec2(-1,1),0); if(q.a>.9&&grey(q.rgb))c=vec3(.05,.12,.13); } }
 else if(spr(P)&&grey(c)&&max(c.r,c.g)<.85&&(ID<.5||(ID>1.5&&ID<2.5)||ID>3.5)){ float l=dot(c,vec3(.3,.59,.11)); vec2 w=floor((vec2(P.x,V.y-float(P.y))+C)/30.); float n=hs(w)*3.; vec3 k=ID<.5?vec3(.93,.8,.52):ID>3.5?vec3(.6,.93,.5):n<1.?vec3(.56,.74,.86):n<2.?vec3(.87,.78,.5):vec3(.84,.58,.64); c=k*l*(ID>.5&&ID<2.5?1.5:1.25); }
 else if(ID>2.5&&ID<3.5&&al(P)>.735&&!spr(P)){ for(int i=0;i<4;i++){ ivec2 e=i<2?ivec2(i*2-1,0):ivec2(0,i*2-5); vec4 q=texelFetch(SCENE,P+e,0); if(q.a>.9&&grey(q.rgb))return vec3(.77,.72,.8); } }
 return c; }
bool dred(ivec2 p){ vec4 q=texelFetch(SCENE,p,0); return q.a>.9&&q.r>.16&&q.r<.6&&q.r>2.2*max(q.g,q.b); }
bool thinl(ivec2 p,ivec2 d){ int n=1; for(int i=1;i<4;i++){ if(!dred(p+d*i))break; n++; } for(int i=1;i<4;i++){ if(!dred(p-d*i))break; n++; } return n<4; }
void main(){ const vec3 BONE=vec3(1.,.984,.914),INK=vec3(.039,.051,.055); ivec2 P=ivec2(gl_FragCoord.xy); vec3 c=texelFetch(SCENE,P,0).rgb; if(CALM>.5&&dred(P)&&(thinl(P,ivec2(1,0))||thinl(P,ivec2(0,1))||thinl(P,ivec2(1,1))||thinl(P,ivec2(1,-1))))c=vec3(1.,.373,.235); /* REDUCED: no thin dark lines in a threat, they flash as it passes. A wide dark part, a mouth, stays */ bool red=c.r>.9&&c.g<.5&&c.b<.4;
 if(DUO>0.){ bool ink=distance(c,INK)<.006; float l=dot(c,vec3(.3,.59,.11)),b=0.; for(int i=0;i<16;i++){ float a=float(i)*.3927; vec2 u=vec2(cos(a),sin(a)); b=max(b,max(bio(ivec2(gl_FragCoord.xy+u*4.)).r,bio(ivec2(gl_FragCoord.xy+u*8.)).r)); }
  float r=bio(P).r; if(r>.14&&least(P,3)<=.14)c=BONE; else if(!red&&b>.2)c=r>.14&&l>.6?BONE:INK; else if(!red&&!ink)c=l>.5?INK:l>.17?vec3(.902,.878,.8):vec3(.22,.235,.216); }
 else { if(OP>1.5&&!red&&bio(P).r<.1)c=optics(P,c);
 if(LAMP.w>=9.){ // your line and its black edge lie over everything, threats too: a small body under a large animal must still be found
  vec2 w=vec2(gl_FragCoord.x-.5,V.y-gl_FragCoord.y-.5)+C,q=w-LAMP.xy; float r=bio(P).r,t=HIT.w>0.?.09:.2+(vn(q*.075+vec2(TIME*.5,-TIME*.4))-.5)*.12; int z=MEM>2.5?3:MEM>.5||HIT.w>0.?2:1;
  if(r>t){ if((least(P,1)<=t||(z>1&&least(P,z)<=t))&&length(w-HIT.xy)>HIT.z)c=BONE; } else if(most(P,1)>t||(z>1&&most(P,2)>t))c=INK; } }
 o=vec4(c,1); }`;
