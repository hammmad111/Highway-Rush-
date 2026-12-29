// Track, meshes and WebGL2 renderer. Everything is placed in track coordinates:
// d = metres along the centre line, x = metres to the right of it.
const TAU=Math.PI*2, clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, mod=(a,n)=>((a%n)+n)%n;
function rng(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const WATER=-7, WALL=9.4;

// Maps. r and h give the loop's radius and height by angle, zone names a style from STYLE by lap fraction.
// land: ground colour in place of sea; hz: tint of the daytime horizon; wet: how rainy the road is
const sin=Math.sin,MAPS=[
  {id:'island',name:'Island City',about:'City, tunnel, sea coast and hills',r:a=>430+70*sin(2*a+.6)+42*sin(3*a+2)+23*sin(5*a),h:a=>4+3.5*sin(2*a+1)+2*sin(5*a),tun:[.4,.475],
    zone:f=>f<.4?'city':f<.72?'coast':f<.88?'hill':'city',far:'city',hz:[1,1,1],wet:1,fall:'rain',menu:.5,shell:[.08,.1,.08],signs:[['↑ NH 48','Pune  148 km'],['↑ Sea Link','← Bandra  6'],['Tunnel 400 m','Headlight ON'],['Drive slow','Reach home safe'],['↑ Marine Road','Airport  12 →'],['Hill section','Horn OK Please'],['Keep your lane','Unless on nitro']]},
  {id:'desert',name:'Desert Run',about:'Long fast bends, red canyon, small town',r:a=>500+95*sin(2*a+1.2)+34*sin(3*a)+10*sin(5*a+1),h:a=>1+3*sin(2*a)+1.5*sin(4*a+1),tun:[.60,.635],
    zone:f=>f<.12?'town':f<.36?'desert':f<.72?'canyon':f<.93?'desert':'town',far:'mesa',land:[.40,.28,.16],hz:[1.28,1.08,.82],wet:.12,fall:'',menu:.2,shell:[.36,.17,.09],signs:[['↑ NH 11','Jaisalmer  92'],['Fuel  8 km','Next  120 km'],['Canyon ahead','Rocks may fall'],['Tunnel','Headlight ON'],['Camel crossing','Drive slow'],['↑ Fort Road','Town  3 km'],['Keep water','Stay cool']]},
  {id:'snow',name:'Snow Peak',about:'Twisty mountain road, pines and snowfall',r:a=>420+62*sin(2*a+2)+40*sin(3*a+.5)+17*sin(6*a),h:a=>14+11*sin(a+.5)+5*sin(3*a),tun:[.44,.51],
    zone:f=>f<.1?'village':f<.62?'pine':f<.76?'village':'pine',far:'peaks',land:[.60,.65,.72],hz:[1.06,1.06,1.05],wet:.55,fall:'snow',menu:.27,shell:[.66,.70,.76],signs:[['↑ NH 3','Manali  51 km'],['Snow ahead','Drive slow'],['Tunnel 300 m','Headlight ON'],['Sharp bends','Next 2 km'],['↑ Rohtang','Chai  1 km'],['Ice on road','Brake early'],['View point','← 500 m']]},
  {id:'mega',name:'Mega City',about:'Towers and neon on every side',r:a=>415+40*sin(4*a+.4)+46*sin(2*a+2.2)+22*sin(3*a+1),h:a=>3+3*sin(3*a)+1.5*sin(5*a+2),tun:[.30,.37],
    zone:f=>'mega',far:'city',land:[.07,.075,.08],hz:[1.0,.98,1.02],wet:1.15,fall:'rain',menu:.62,shell:[.14,.14,.15],signs:[['↑ Ring Road','Centre  4 km'],['↑ Tech Park','Metro  →'],['Tunnel 200 m','Headlight ON'],['Speed limit','Ask your nitro'],['↑ Airport','Exit 12  →'],['Night market','← 1 km'],['Keep your lane','No honking']]}];
const SAND=[.44,.31,.18],SNOW=[.66,.70,.76],RED=[.38,.17,.09],WALK=[.26,.25,.24];
const tall=(R,l)=>l?30+R()*75:12+R()*R()*60+R()*10;
// g ground, w verge, up how far the ground climbs beside the road, b share of building plots used, H height, low: one row of small houses
const STYLE={city:{g:[.13,.135,.135],w:WALK,up:0,b:1,H:tall,palm:.45},coast:{g:[.13,.135,.135],w:WALK,up:0,b:1,H:(R,l)=>l?30+R()*75:12+R()*26},hill:{g:[.07,.1,.07],w:[.07,.1,.07],up:5,tree:'oak'},
  desert:{g:SAND,w:[.40,.28,.16],up:1.5,tree:'cactus'},canyon:{g:RED,w:[.42,.24,.13],up:0,ridge:1},town:{g:SAND,w:[.36,.29,.2],up:0,b:.75,low:1,H:R=>5+R()*6,pal:[[.42,.30,.19],[.46,.36,.25],[.36,.22,.14]],tree:'cactus'},
  pine:{g:SNOW,w:SNOW,up:8,tree:'pine'},village:{g:SNOW,w:[.5,.53,.57],up:0,b:.7,low:1,H:R=>6+R()*5,pal:[[.24,.14,.08],[.3,.2,.12],[.22,.1,.07]],roof:[.7,.74,.8],tree:'pine'},
  mega:{g:[.1,.1,.11],w:[.2,.2,.21],up:0,b:1,H:(R,l)=>l?80+R()*110:34+R()*75}};
function makeTrack(map){
  const raw=[],M=6000;
  for(let i=0;i<=M;i++){const a=i/M*TAU,r=map.r(a);raw.push([r*Math.cos(a),map.h(a),r*Math.sin(a)])}
  const cum=[0];for(let i=1;i<=M;i++)cum.push(cum[i-1]+Math.hypot(raw[i][0]-raw[i-1][0],raw[i][2]-raw[i-1][2]));
  const L=cum[M],N=Math.round(L/4),ds=L/N,P=[];
  for(let i=0,j=0;i<N;i++){const s=i*ds;while(cum[j+1]<s)j++;const t=(s-cum[j])/(cum[j+1]-cum[j]);P.push(raw[j].map((v,c)=>lerp(v,raw[j+1][c],t)))}
  const T=P.map((p,i)=>{const a=P[(i+N-1)%N],b=P[(i+1)%N],x=b[0]-a[0],z=b[2]-a[2],l=Math.hypot(x,z);return[x/l,(b[1]-a[1])/l,z/l]});
  let K=T.map((t,i)=>{const a=T[(i+N-1)%N],b=T[(i+1)%N];return((b[0]-a[0])*-t[2]+(b[2]-a[2])*t[0])/(2*ds)});
  for(let n=0;n<4;n++)K=K.map((k,i)=>(K[(i+N-1)%N]+2*k+K[(i+1)%N])/4);
  const at=(d,x=0,up=0)=>{const f=mod(d,L)/ds,i=Math.floor(f)%N,j=(i+1)%N,t=f-Math.floor(f),a=P[i],b=P[j],u=T[i],v=T[j];
    let tx=lerp(u[0],v[0],t),tz=lerp(u[2],v[2],t);const l=Math.hypot(tx,tz);tx/=l;tz/=l;const h=lerp(a[1],b[1],t);
    return{p:[lerp(a[0],b[0],t)-tz*x,h+up,lerp(a[2],b[2],t)+tx*x],t:[tx,lerp(u[1],v[1],t),tz],r:[-tz,0,tx],h,k:lerp(K[i],K[j],t)}};
  const lamp=L/Math.round(L/36),tun=map.tun.map(f=>f*L);
  const zone=d=>{const f=mod(d,L)/L;return f>=map.tun[0]&&f<map.tun[1]?'tunnel':map.zone(f)};
  return{map,L,N,ds,P,at,lamp,tun,zone};
}
const TRACKS=[],trackOf=i=>TRACKS[i]||(TRACKS[i]=makeTrack(MAPS[i]));
let Track=trackOf(0);

/* ---------- mesh building ---------- */
const STR=13;
class Mesh{
  constructor(){this.a=[]}
  v(p,n,c,m,h,u){this.a.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],m,h,u[0],u[1])}
  quad(p,n,c,m,h,u){const f=typeof n[0]==='number',g=i=>f?n:n[i];for(const i of[0,1,2,0,2,3])this.v(p[i],g(i),c,m,h,u?(typeof u[0]==='number'?u:u[i]):[0,0])}
  // box in a frame: o = base centre, r/f = horizontal axes, sizes w (r) × y × l (f)
  box(o,r,f,w,y,l,c,m,h,uv,seed=0,topM=0,topC){
    const P=(a,b,e)=>[o[0]+r[0]*a*w/2+f[0]*e*l/2,o[1]+b*y+f[1]*e*l/2,o[2]+r[2]*a*w/2+f[2]*e*l/2],nr=[-r[0],0,-r[2]],nf=[-f[0],0,-f[2]];
    const U=(s,q)=>m===2?[[s,0],[s+q,0],[s+q,y],[s,y]]:uv;
    this.quad([P(1,0,-1),P(1,0,1),P(1,1,1),P(1,1,-1)],r,c,m,h,U(seed,l));this.quad([P(-1,0,-1),P(-1,0,1),P(-1,1,1),P(-1,1,-1)],nr,c,m,h,U(seed+400,l));
    this.quad([P(-1,0,1),P(1,0,1),P(1,1,1),P(-1,1,1)],f,c,m,h,U(seed+800,w));this.quad([P(-1,0,-1),P(1,0,-1),P(1,1,-1),P(-1,1,-1)],nf,c,m,h,U(seed+1200,w));
    this.quad([P(-1,1,-1),P(1,1,-1),P(1,1,1),P(-1,1,1)],[0,1,0],topC||c,m===2?topM:m,h,uv||[0,0]);
  }
}
const norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];

// loft: rows of points → smooth-shaded quads. mat(i,j) gives [colour, material]
function loft(m,rows,mat){
  const R=rows.length,C=rows[0].length,n=rows.map((r,i)=>r.map((p,j)=>{const a=rows[Math.max(i-1,0)][j],b=rows[Math.min(i+1,R-1)][j],c=r[Math.max(j-1,0)],d=r[Math.min(j+1,C-1)];let q=norm(cross(sub(d,c),sub(b,a)));return q}));
  for(let i=0;i<R-1;i++)for(let j=0;j<C-1;j++){const[c,k]=mat(i,j);m.quad([rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j]],[n[i][j],n[i][j+1],n[i+1][j+1],n[i+1][j]],c,k,0)}
}
const mirrorRow=h=>[...h.map(([x,y,z])=>[-x,y,z]),...h.slice(0,-1).reverse()];
// Car bodies. S: [z, half width, bottom, shoulder, deck height]; G (cabin): [z, half base, half roof, base, roof]
const BODY={
  blaze:{S:[[-2.3,.6,.27,.4,.47],[-2.2,.82,.2,.44,.56],[-1.75,.93,.17,.55,.69],[-1.3,.97,.18,.63,.79],[-.7,.95,.17,.6,.86],[0,.93,.16,.6,.9],[.8,.97,.17,.67,.93],[1.35,1.01,.19,.74,.96],[1.9,.97,.25,.75,.97],[2.2,.87,.33,.72,.93]],
    G:[[-.85,.7,.6,.84,.86],[-.1,.8,.56,.88,1.17],[.35,.81,.55,.9,1.23],[.85,.79,.53,.93,1.17],[1.85,.66,.56,.95,.97]],wz:[-1.36,1.34],wx:[.985,1.02],wr:[.335,.345],py:.6,
    x({bx,W,BK,RD,HL}){for(const s of[-1,1]){bx(.64*s,.555,-2.13,.36,.05,.2,HL,3);bx(.70*s,.33,-2.19,.24,.1,.1,BK,0);bx(.93*s,.96,-.55,.2,.11,.14,W,7);bx(.62*s,1.04,2,.05,.2,.16,BK,0);bx(.64*s,.8,2.2,.42,.075,.05,RD,10);bx(.5*s,.38,2.24,.13,.1,.08,[.4,.4,.42],9);bx(.93*s,.2,0,.08,.08,2,BK,0)}
      bx(0,1.15,2.04,1.74,.035,.34,W,7);bx(0,.83,2.215,1.5,.025,.03,RD,10);bx(0,.4,2.19,1.4,.2,.08,BK,0);bx(0,.24,-2.2,1.5,.03,.3,BK,0);bx(0,.36,-2.28,.9,.12,.06,BK,0)}},
  comet:{S:[[-2.4,.5,.2,.31,.37],[-2.25,.86,.14,.36,.47],[-1.8,.97,.13,.5,.64],[-1.38,1,.14,.59,.76],[-.7,.92,.13,.54,.81],[0,.92,.12,.55,.85],[.8,1,.13,.66,.91],[1.4,1.04,.15,.74,.96],[2,.99,.23,.75,.94],[2.25,.9,.32,.71,.9]],
    G:[[-1.2,.64,.52,.77,.79],[-.4,.78,.5,.83,1.06],[.1,.78,.48,.86,1.13],[.7,.68,.4,.91,1.07],[1.95,.36,.18,.93,.95]],wz:[-1.42,1.4],wx:[1.0,1.04],wr:[.335,.355],py:.52,
    x({bx,W,BK,RD,HL}){for(const s of[-1,1]){bx(.6*s,.47,-2.2,.5,.028,.2,HL,3);bx(.82*s,.3,-2.22,.2,.16,.16,BK,0);bx(.92*s,.9,-.75,.24,.07,.12,BK,0);bx(.98*s,.5,.55,.08,.3,.5,BK,0);bx(.7*s,1.02,2.05,.04,.26,.2,BK,0);bx(.96*s,.17,0,.1,.06,2.2,BK,0);bx(.2*s,.5,2.25,.14,.12,.08,[.5,.5,.52],9)}
      bx(0,1.03,1.45,.03,.26,1.1,W,7);bx(0,1.17,2.1,1.86,.03,.3,BK,0);bx(0,.8,2.23,1.66,.035,.05,RD,10);bx(0,.34,2.2,1.5,.2,.12,BK,0);bx(0,.17,-2.3,1.6,.03,.35,BK,0)}},
  bison:{S:[[-2.42,.84,.3,.52,.74],[-2.32,.92,.22,.6,.82],[-1.4,.96,.2,.69,.91],[-.4,.95,.2,.69,.96],[.8,.97,.2,.73,.99],[1.4,1.0,.21,.77,1.01],[2.1,.95,.28,.77,1.01],[2.35,.88,.36,.72,.97]],
    G:[[-.55,.76,.64,.94,.96],[.1,.82,.6,.96,1.35],[.6,.82,.6,.98,1.37],[1.1,.79,.56,1,1.29],[1.9,.72,.6,1.01,1.03]],wz:[-1.45,1.42],wx:[.965,1.0],wr:[.355,.365],py:.55,
    x({bx,W,BK,RD,HL}){for(const s of[-1,1]){bx(.68*s,.64,-2.4,.22,.17,.1,HL,3);bx(.93*s,1.02,-.3,.2,.12,.14,W,7);bx(.56*s,.82,2.34,.5,.13,.05,RD,10);bx(.6*s,.36,2.36,.16,.09,.1,[.5,.5,.52],9);bx(.24*s,.99,-1.35,.2,.09,.75,BK,0)}
      bx(0,.64,-2.42,1.12,.22,.16,BK,0);bx(0,.38,-2.4,1.5,.16,.08,BK,0);bx(0,1.05,2.24,1.66,.07,.2,W,7);bx(0,.4,2.34,1.5,.18,.08,BK,0)}},
  nomad:{S:[[-2.32,.86,.46,.72,.97],[-2.18,.95,.37,.78,1.08],[-1.35,.98,.35,.87,1.16],[-.6,.97,.35,.88,1.22],[.8,.97,.35,.9,1.24],[1.5,.98,.36,.92,1.24],[2.15,.95,.41,.9,1.22],[2.3,.9,.49,.87,1.17]],
    G:[[-1.05,.82,.72,1.18,1.2],[-.35,.88,.71,1.22,1.76],[.5,.88,.71,1.24,1.81],[1.6,.88,.71,1.24,1.77],[2.2,.83,.74,1.22,1.26]],wz:[-1.4,1.42],wx:[.99,.995],wr:[.42,.42],py:.8,
    x({bx,W,BK,RD,HL}){for(const s of[-1,1]){bx(.68*s,.87,-2.27,.32,.13,.12,HL,3);bx(.98*s,1.28,-.75,.22,.17,.14,BK,0);bx(.83*s,.98,2.29,.13,.38,.06,RD,10);bx(.72*s,1.86,.6,.05,.05,2.1,BK,0);bx(.97*s,.4,0,.12,.09,1.9,BK,0)}
      bx(0,.86,-2.33,1,.24,.16,BK,0);bx(0,.52,-2.32,1.6,.2,.14,BK,0);bx(0,1.87,-.2,1.1,.08,.1,[2,1.9,1.5],3);bx(0,.55,2.32,1.6,.18,.12,BK,0);bx(0,1.0,2.36,.62,.62,.2,BK,0)}},
  pixel:{S:[[-1.97,.74,.3,.52,.68],[-1.84,.88,.22,.58,.8],[-1.2,.93,.2,.68,.94],[-.5,.92,.2,.7,1.02],[.7,.93,.2,.74,1.06],[1.2,.96,.21,.78,1.07],[1.75,.92,.28,.78,1.06],[1.9,.85,.36,.74,1.0]],
    G:[[-1.05,.78,.66,.97,.99],[-.3,.84,.63,1.02,1.48],[.5,.84,.63,1.05,1.52],[1.35,.83,.63,1.06,1.44],[1.82,.77,.65,1.05,1.1]],wz:[-1.22,1.18],wx:[.935,.96],wr:[.325,.325],py:.58,
    x({bx,W,BK,RD,HL}){for(const s of[-1,1]){bx(.6*s,.67,-1.88,.3,.16,.14,HL,3);bx(.93*s,1.08,-.65,.2,.13,.13,BK,0);bx(.74*s,.92,1.88,.2,.24,.06,RD,10);bx(.3*s,.36,1.92,.12,.09,.08,[.5,.5,.52],9);bx(.92*s,.22,0,.08,.08,1.7,BK,0)}
      bx(0,1.5,1.56,1.24,.04,.4,W,7);bx(0,.6,-1.95,.9,.1,.06,BK,0);bx(0,.38,-1.95,1.4,.16,.08,BK,0);bx(0,.4,1.9,1.4,.18,.08,BK,0)}},
  sedan:{S:[[-2.25,.7,.3,.5,.62],[-2.1,.86,.22,.55,.74],[-1.3,.91,.2,.66,.88],[-.6,.91,.2,.68,.95],[.8,.91,.2,.7,1],[1.4,.91,.22,.72,1.02],[2,.88,.28,.72,1.0],[2.2,.78,.36,.7,.95]],
    G:[[-1.05,.76,.66,.9,.93],[-.3,.82,.62,.95,1.4],[.5,.82,.62,.98,1.44],[1.1,.8,.6,1,1.38],[1.7,.72,.6,1,1.04]],wz:[-1.35,1.4],wx:[.92,.925],wr:[.33,.33],py:.62,
    x({bx,W,RD}){for(const s of[-1,1]){bx(.6*s,.64,-2.17,.36,.12,.14,[2.2,2.1,1.8],3);bx(.62*s,.82,2.14,.3,.16,.13,RD,10);bx(.95*s,1,-.7,.18,.12,.1,W,7)}}}
};
function carMesh(kind){
  const m=new Mesh(),W=[1,1,1],BK=[.02,.02,.022],X=[1,0,0],Z=[0,0,1];
  const bx=(x,y,z,w,h,l,c,k)=>m.box([x,y-h/2,z],X,Z,w,h,l,c,k,0);
  const wheel=(x,z,r,w)=>{const s=Math.sign(x),n=20;for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU,q=(t,rr,o)=>[x+s*o,r+Math.sin(t)*rr,z+Math.cos(t)*rr];
    m.quad([q(a,r*1.18,.0),q(b,r*1.18,.0),q(b,0,.0),q(a,0,.0)],[s,0,0],[.004,.004,.005],0,0);
    m.quad([q(a,r,.03),q(b,r,.03),q(b,r,-w),q(a,r,-w)],[[0,Math.sin(a),Math.cos(a)],[0,Math.sin(b),Math.cos(b)],[0,Math.sin(b),Math.cos(b)],[0,Math.sin(a),Math.cos(a)]],BK,0,0);
    m.quad([q(a,r,.03),q(b,r,.03),q(b,r*.7,.035),q(a,r*.7,.035)],[s,0,0],[.03,.03,.03],0,0);
    m.quad([q(a,r*.7,.037),q(b,r*.7,.037),q(b,r*.12,.02),q(a,r*.12,.02)],[s*.8,Math.sin(a)*.6,Math.cos(a)*.6],i%4<2?[.5,.52,.55]:[.03,.03,.03],i%4<2?9:0,0)}};
  if(kind==='truck'){
    bx(0,2.2,.9,2.45,2.9,7.4,[.30,.33,.33],0);bx(0,1.5,-4.1,2.35,2.2,1.9,[.75,.30,.08],7);bx(0,1.95,-5.02,2.1,.8,.1,BK,8);bx(0,.6,.3,2.2,.35,9.4,BK,0);
    for(const s of[-1,1]){for(const z of[-3.9,1.9,3.2])wheel(1.2*s,z,.5,.4);bx(.9*s,.85,-5.08,.3,.2,.08,[2.2,2,1.6],3);bx(.95*s,.8,4.64,.35,.22,.08,[1,.04,.02],10);bx(1.15*s,3.6,4.62,.08,.08,.06,[1,.04,.02],10)}
    for(let i=-3;i<4;i++)bx(i*.33,1.05,4.63,.2,.1,.05,i%2?[.8,.8,.8]:[.9,.05,.03],0);
    return m;
  }
  const q=BODY[kind],rows=q.S.map(([z,w,b,s,t])=>mirrorRow([[w*.8,b,z],[w*.965,b+.07,z],[w,lerp(b,s,.6),z],[w*.995,s,z],[w*.94,s+(t-s)*.62,z],[w*.78,t-.02,z],[w*.4,t+.015,z],[0,t+.025,z]]).reverse());
  loft(m,rows,(i,j)=>(j===0||j===13)?[BK,0]:[W,7]);
  for(const e of[0,rows.length-1]){const r=rows[e],c=[0,(r[0][1]+r[7][1])/2,r[0][2]];for(let j=0;j<14;j++)m.quad([r[j],r[j+1],c,c],[0,0,e?1:-1],e?W:BK,e?7:0,0)}
  const gr=q.G.map(([z,b,r,y,t])=>mirrorRow([[b,y-.04,z],[lerp(b,r,.55),lerp(y,t,.6),z],[r,t-.035,z],[r*.8,t,z],[0,t+.012,z]]).reverse());
  loft(m,gr,(i,j)=>(i===1||i===2)&&j>=2&&j<=5?[W,7]:[BK,8]);
  const RD=[1,.035,.02],HL=[2.4,2.5,2.6],nz=q.S[0][0],bz=q.S[q.S.length-1][0];
  for(const s of[-1,1]){wheel(q.wx[0]*s,q.wz[0],q.wr[0],.24);wheel(q.wx[1]*s,q.wz[1],q.wr[1],.28)}
  q.x({bx,W,BK,RD,HL,nz,bz});
  bx(0,q.py,bz+.015,.5,.12,.04,[.8,.8,.75],0);
  return m;
}

/* ---------- world ---------- */
const CH=48;
function buildWorld(){
  const{map,L,N,ds,P,at,lamp,tun,zone}=Track,sty=d=>STYLE[zone(d)]||STYLE[map.zone(mod(d,L)/L)],R=rng(77),ch=Array.from({length:CH},()=>new Mesh()),road=Array.from({length:CH},()=>new Mesh()),far=new Mesh();
  const C=d=>ch[Math.floor(mod(d,L)/L*CH)%CH],U=[0,1,0];
  const clear=(p,r)=>{for(let i=0;i<N;i+=2){const q=P[i];if((q[0]-p[0])**2+(q[2]-p[2])**2<r*r)return false}return true};
  const inT=d=>{d=mod(d,L);return d>=tun[0]&&d<tun[1]};
  for(let i=0;i<N;i++){
    const d=i*ds,a=at(d),b=at(d+ds),m=C(d),pt=(s,x,y)=>[s.p[0]+s.r[0]*x,s.h+y,s.p[2]+s.r[2]*x],e=d+ds;
    road[Math.floor(d/L*CH)%CH].quad([pt(a,-WALL,0),pt(a,WALL,0),pt(b,WALL,0),pt(b,-WALL,0)],U,[1,1,1],1,a.h,[[d,-WALL],[d,WALL],[e,WALL],[e,-WALL]]);
    const z=zone(d),t=inT(d);
    for(const s of[-1,1]){
      const st=(x0,y0,x1,y1,c,n)=>m.quad([pt(a,x0*s,y0),pt(b,x0*s,y0),pt(b,x1*s,y1),pt(a,x1*s,y1)],n,c,0,a.h,[[d,x0*s],[e,x0*s],[e,x1*s],[d,x1*s]]);
      const inn=[-a.r[0]*s,0,-a.r[2]*s];
      if(!t){st(WALL,0,WALL,.42,[.42,.42,.40],inn);st(WALL,.42,WALL,.95,i%2?[.55,.56,.56]:[.5,.51,.51],inn);st(WALL,.95,WALL+.3,.95,[.6,.6,.58],U);st(WALL+.3,.95,WALL+.3,-.1,[.3,.3,.3],[-inn[0],0,-inn[2]]);
        if(i%3===0){const q=pt(a,(WALL-.03)*s,.62);m.box(q,a.r,a.t,.05,.1,.16,s<0?[1.3,1.2,1]:[1.3,.12,.05],3,a.h)}}
      if(z==='coast'&&s<0){st(WALL+.3,-.05,17,-.05,[.34,.32,.29],U);st(17,-.05,17,.9,[.42,.41,.39],inn);st(17,.9,18,.9,[.5,.5,.47],U);st(18,.9,24,WATER-a.h-1,[.12,.13,.13],norm([-inn[0],.6,-inn[2]]))}
      else{const S=sty(d),g=S.g,y=S.up||-.05;st(WALL+.3,-.05,16,-.05,S.w,U);
        if(S.ridge&&!t){ // rock walls: three uneven steps on each side
          const rg=(k,j)=>{const n=j*.21+s*2+k;return[[16+1.2*sin(n*3.1),-.05],[17.500+1.5*sin(n*2.3+1),5+2*sin(n*1.7)],[20+1.8*sin(n*1.9+2),6+2*sin(n*1.7)],[22+2*sin(n*2.7),15+5*sin(n*1.1)+2*sin(n*3.7)],[30+3*sin(n),17+5*sin(n*1.1)],[84,WATER-a.h-1]][k]};
          for(let k=0;k<5;k++){const A=[k,k+1].map(q=>rg(q,i)),B=[k,k+1].map(q=>rg(q,i+1===N?0:i+1)),c=[RED,[.46,.24,.13],[.33,.13,.07],[.45,.23,.12],RED][k];m.quad([pt(a,A[0][0]*s,A[0][1]),pt(b,B[0][0]*s,B[0][1]),pt(b,B[1][0]*s,B[1][1]),pt(a,A[1][0]*s,A[1][1])],k===1||k===4?U:norm([inn[0],.25+.3*sin(i*1.3+k),inn[2]]),c.map(v=>v*(.9+.2*Math.abs(sin(i*2.1+k)))),0,a.h,[[d,A[0][0]*s],[e,A[0][0]*s],[e,A[1][0]*s],[d,A[1][0]*s]])}}
        else{st(16,-.05,46,y,g,U);st(46,y,85,WATER-a.h-1,g,U)}}
    }
    if(t){const n=14,arc=(s,j,r)=>{const f=j/n*Math.PI,x=-Math.cos(f)*r,y=Math.sin(f);return pt(s,x,r>12?y*13-3:Math.min(y*9.4,7.4))};
      for(let j=0;j<n;j++){const f=(j+.5)/n*Math.PI,nn=[a.r[0]*Math.cos(f),-Math.sin(f),a.r[2]*Math.cos(f)];
        m.quad([arc(a,j,WALL+.1),arc(b,j,WALL+.1),arc(b,j+1,WALL+.1),arc(a,j+1,WALL+.1)],nn,j<3||j>10?[.62,.62,.58]:[.25,.25,.25],0,a.h,[d,0]);
        m.quad([arc(a,j,26),arc(b,j,26),arc(b,j+1,26),arc(a,j+1,26)],nn.map(v=>-v),map.shell,0,a.h,[d,30]);
        const prev=!inT(d-ds),next=!inT(d+ds);if(prev||next){const s=prev?a:b,k=prev?-1:1;m.quad([arc(s,j,WALL+.1),arc(s,j+1,WALL+.1),arc(s,j+1,26),arc(s,j,26)],[a.t[0]*k,0,a.t[2]*k],[.4,.38,.35],0,a.h,[d,31])}}
      for(const x of[-4.2,4.2])if(i%3<2){const q=pt(a,x,7.2);m.box(q,a.r,a.t,.42,.08,3.4,[1.9,1.7,1.35],3,a.h)}
      for(const s of[-1,1])m.box(pt(a,(WALL-.1)*s,.9),a.r,a.t,.06,.12,4.1,s<0?[.1,.75,.7]:[.9,.1,.06],3,a.h)}
  }
  // street lamps
  for(let k=0;k<Math.round(L/lamp);k++)for(const s of[-1,1]){const d=(k+(s>0?.5:0))*lamp;if(inT(d)||inT(d+6)||inT(d-6))continue;const a=at(d),m=C(d),q=(x,y)=>[a.p[0]+a.r[0]*x*s,a.h+y,a.p[2]+a.r[2]*x*s],c=[.3,.32,.33];
    m.box(q(9.95,0),a.r,a.t,.16,8.3,.16,c,0,a.h,[d,9.9*s]);m.box(q(8.35,8.2),a.r,a.t,3.4,.1,.1,c,0,a.h,[d,9*s]);m.box(q(6.8,8.08),a.r,a.t,1.1,.1,.34,[2.6,1.9,1.05],3,a.h)}
  // buildings
  const pal=[[.2,.2,.2],[.24,.2,.17],[.14,.18,.2],[.26,.25,.23],[.17,.14,.14]],neon=[[1.7,.16,.12],[.15,1.3,1.2],[1.6,1.5,1.3],[1.6,.85,.12],[1.3,.2,.75]];
  for(let d=6;d<L-6;d+=17)for(const s of[-1,1])for(const lay of[0,1]){const z=zone(d),S=STYLE[z];if(!S||!S.b||(S.low&&lay)||(z==='coast'&&s<0)||inT(d+20)||inT(d-20)||R()>S.b)continue;
    const a=at(d),w=13+R()*6,l=12+R()*5,x=(lay?48+R()*10:22+w/2+R()*6)*s,H=S.H(R,lay),p=[a.p[0]+a.r[0]*x,a.h,a.p[2]+a.r[2]*x];
    if(!clear(p,Math.min(Math.abs(x),30)-1.5))continue;
    const m=C(d),c=S.pal?S.pal[R()*3|0]:pal[R()*5|0],sd=(R()*300|0)+.5,f=[a.t[0],0,a.t[2]];p[1]-=8;m.box(p,a.r,f,w,H+8,l,c,2,a.h,[d,20],sd,0,S.roof||(S.pal?c:[.1,.1,.1]));p[1]+=8;
    const fx=-w/2*s;if(!lay){const q=[p[0]+a.r[0]*(fx-.25*s),a.h+.3,p[2]+a.r[2]*(fx-.25*s)],n=neon[R()*5|0];
      m.box(q,a.r,f,.3,S.low?1.9:2.8,l*(S.low?.3:.86),[.85,.72,.5].map(v=>v*(.4+R()*.5)),3,a.h);if(S.low)continue;q[1]+=3.1;m.box(q,a.r,f,.5,.75,l*.9,n,3,a.h);
      if(R()<(z==='mega'?.85:.4)){const o=l*.4*(R()<.5?-1:1),v=[q[0]+f[0]*o-a.r[0]*s*.6,a.h+5.500,q[2]+f[2]*o-a.r[2]*s*.6];m.box(v,a.r,f,1.3,Math.min(H-6,8+R()*5),.3,neon[R()*5|0].map(v=>v*.75),3,a.h)}}
    if(H>55)m.box([p[0],a.h+H,p[2]],a.r,f,.4,7,.4,[.3,.3,.3],0,a.h,[d,30]),m.box([p[0],a.h+H+7,p[2]],a.r,f,.7,.7,.7,[2,.1,.05],3,a.h)}
  // trees and palms
  for(let d=4;d<L;d+=9)for(const s of[-1,1]){const z=zone(d),S=STYLE[z];if(inT(d+14)||inT(d-14)||!S)continue;
    if(S.tree==='cactus'){if(R()<.75){const x=(12.5+R()*(S.low?3:34))*s,a=at(d,x),h=1.6+R()*2.6,o=[a.p[0],a.h+Math.max(0,Math.abs(x)-16)/30*S.up-.1,a.p[2]],m=C(d);
        if(R()<.62){const G=[.10,.19,.08],B=(u,y,w,q)=>m.box([o[0]+a.t[0]*u,o[1]+y,o[2]+a.t[2]*u],a.r,a.t,.34,q,w,G,0,a.h,[d,x]);B(0,0,.42,h);B(.5,h*.45,.7,.3);B(.75,h*.45,.28,h*.36);if(h>2.4){B(-.5,h*.3,.7,.3);B(-.75,h*.3,.28,h*.4)}}
        else rock(m,o,1+R()*2.4,.8+R()*2,R()*9,a.h,[d,x],[.42,.25,.14])}}
    else if(S.tree==='pine'){for(let q=0;q<(S.low?1:3);q++){const x=(S.low?13+R()*2:13+R()*R()*38)*s,dd=d+R()*8,a=at(dd,x),h=5+R()*7,o=[a.p[0],a.h+Math.max(0,Math.abs(x)-16)/30*S.up-.2,a.p[2]],m=C(d),n=6,j0=R()*9;
        m.box(o,a.r,a.t,.32,h*.3,.32,[.1,.07,.05],0,a.h,[dd,x]);const lv=[[.16,1],[.42,.42],[.4,.78],[.68,.3],[.66,.52],[1,.02]];
        loft2(m,lv.map(([y,r])=>Array.from({length:n+1},(_,j)=>{const t=j/n*TAU+j0,w=r*h*.24*(1+.12*sin(j%n*2.4+j0));return[o[0]+Math.cos(t)*w,o[1]+y*h,o[2]+sin(t)*w]})),i=>i%2?[.03,.06,.045]:[[.10,.17,.13],0,[.30,.37,.36],0,[.66,.72,.78]][i],a.h,[dd,x])}}
    else if(z==='hill')for(let q=0;q<3;q++){const x=(13+R()*34)*s,dd=d+R()*8,a=at(dd,x),gy=Math.abs(x)>16?(Math.abs(x)-16)/30*5:0,o=[a.p[0],a.h+gy-.2,a.p[2]],h=5+R()*5,m=C(d);
        m.box(o,a.r,a.t,.35,h*.5,.35,[.12,.09,.07],0,a.h,[dd,x]);const n=8,lv=[[.25,.05],[.38,1],[.62,.95],[.85,.6],[1,.02]],rr=h*.32,j0=R()*9;
        loft2(m,lv.map(([y,r],i)=>Array.from({length:n+1},(_,j)=>{const t=j/n*TAU,w=r*rr*(1+.22*Math.sin(j%n*2.4+i*1.7+j0));return[o[0]+Math.cos(t)*w,o[1]+y*h+.25*Math.sin(j%n*3+i),o[2]+Math.sin(t)*w]})),[.055,.1,.05],a.h,[dd,x])}
    else if((z==='coast'&&s<0||S.palm&&R()<S.palm)&&d%18<9){const x=(z==='coast'?14.2:13)*s,a=at(d,x),o=[a.p[0],a.h,a.p[2]],h=6.5+R()*2.5,m=C(d);let pv=o;const lean=.7+R();
        for(let i=1;i<=5;i++){const t=i/5,q=[o[0]+a.t[0]*lean*t*t,o[1]+h*t,o[2]+a.t[2]*lean*t*t],w=.17-.05*t;for(const[u,v]of[[a.r,a.t],[a.t,a.r]])m.quad([[pv[0]-u[0]*w,pv[1],pv[2]-u[2]*w],[pv[0]+u[0]*w,pv[1],pv[2]+u[2]*w],[q[0]+u[0]*w,q[1],q[2]+u[2]*w],[q[0]-u[0]*w,q[1],q[2]-u[2]*w]],[v[0],0,v[2]],[.25,.21,.17],0,a.h,[d,x]);pv=q}
        for(let j=0;j<11;j++){const t=j/11*TAU+R()*.3,c=Math.cos(t),e=Math.sin(t),ln=2.8+R()*.8;let p0=pv,w0=.12;for(let i=1;i<=4;i++){const f=i/4,p1=[pv[0]+c*ln*f,pv[1]+.9*f-2.3*f*f,pv[2]+e*ln*f],w1=[.42,.46,.32,.03][i-1];
          m.quad([[p0[0]-e*w0,p0[1]-w0*.4,p0[2]+c*w0],p0,p1,[p1[0]-e*w1,p1[1]-w1*.4,p1[2]+c*w1]],[0,1,0],[.07,.14,.06],0,a.h,[d,x]);m.quad([p0,[p0[0]+e*w0,p0[1]-w0*.4,p0[2]-c*w0],[p1[0]+e*w1,p1[1]-w1*.4,p1[2]-c*w1],p1],[0,1,0],[.05,.11,.05],0,a.h,[d,x]);p0=p1;w0=w1}}}
  }
  // overhead signs (atlas: 2 columns × 4 rows)
  const gantry=(d,tile,w=11,hh=2.75)=>{const a=at(d),m=C(d),q=(x,y,o=0)=>[a.p[0]+a.r[0]*x+a.t[0]*o,a.h+y,a.p[2]+a.r[2]*x+a.t[2]*o],g=[.4,.42,.43];
    for(const s of[-1,1])m.box(q(9.9*s,0),a.r,a.t,.35,8.6,.35,g,0,a.h,[d,9*s]);m.box(q(0,8.2),a.r,a.t,20,.35,.35,g,0,a.h,[d,0]);m.box(q(0,6.1),a.r,a.t,20,.25,.25,g,0,a.h,[d,0]);
    const u=(tile%2)/2,v=(tile>>1)/4,y=5.9;m.quad([q(-w/2,y,-.3),q(w/2,y,-.3),q(w/2,y+hh,-.3),q(-w/2,y+hh,-.3)],[-a.t[0],0,-a.t[2]],[1,1,1],4,a.h,[[u,v+.25],[u+.5,v+.25],[u+.5,v],[u,v]])};
  gantry(0,0,16,4);[[.09,1],[.2,2],[.33,3],[.52,4],[.66,5],[.78,6],[.93,7]].forEach(([f,t])=>gantry(L*f,t));
  // skyline across the water
  if(map.far==='mesa')for(let i=0;i<64;i++){const a=i/64*TAU+R()*.06,r=880+R()*420;rock(far,[Math.cos(a)*r,WATER,sin(a)*r],34+R()*70,45+R()*85,R()*9,WATER,[0,999],[.42,.21,.12],1)}
  if(map.far==='peaks')for(let i=0;i<54;i++){const a=i/54*TAU+R()*.05,r=920+R()*380,h=150+R()*210,w=110+R()*90,n=9,j0=R()*9,cx=Math.cos(a)*r,cz=sin(a)*r;
    loft2(far,[[0,1],[.35,.68],[.62,.36],[.85,.13],[1,.01]].map(([y,q],k)=>Array.from({length:n+1},(_,j)=>{const t=j/n*TAU,u=q*w*(1+.28*sin(j%n*2.7+k*1.3+j0));return[cx+Math.cos(t)*u,WATER+y*h,cz+sin(t)*u]})),k=>[[.16,.19,.20],[.34,.38,.43],[.72,.77,.84],[.78,.82,.88]][k],WATER,[0,999])}
  if(map.far==='city')for(let i=0;i<230;i++){const a=i/230*TAU+R()*.02,r=1050+R()*260,h=18+R()*R()*150,c=Math.cos(a),s=Math.sin(a);far.box([c*r,WATER,s*r],[c,0,s],[-s,0,c],22+R()*20,h,20+R()*22,pal[R()*5|0],2,WATER,[0,0],R()*300|0)}
  return{ch,road,far};
}
// a flat-topped boulder or mesa
function rock(m,o,w,h,j0,base,uv,col,flat){const n=8;loft2(m,[[0,1.15],[.3,.95],[.62,.86],[.95,flat?.76:.55],[1,.01]].map(([y,r],i)=>Array.from({length:n+1},(_,j)=>{const t=j/n*TAU,q=r*w*(1+.2*sin(j%n*2.3+j0)+.06*sin(j%n*5+i*2));return[o[0]+Math.cos(t)*q,o[1]+y*h,o[2]+sin(t)*q]})),i=>col.map(v=>v*[.85,1.15,.8,1.1][i]),base,uv)}
// col: a colour, or a function of the row
function loft2(m,rows,col,h,uv){const c=rows.reduce((s,r)=>s.map((v,i)=>v+r[0][i]/rows.length),[0,0,0]);let cx=0,cz=0;rows[1].forEach(p=>{cx+=p[0]/rows[1].length;cz+=p[2]/rows[1].length});
  const n=p=>norm([p[0]-cx,(p[1]-c[1])*.8,p[2]-cz]);for(let i=0;i<rows.length-1;i++)for(let j=0;j<rows[0].length-1;j++){const q=[rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j]];m.quad(q,q.map(n),typeof col==='function'?col(i):col.map(v=>v*(.7+i*.2)),0,h,uv)}}

function signAtlas(){
  const c=document.createElement('canvas');c.width=1024;c.height=1024;const g=c.getContext('2d'),F='"Saira Condensed","Arial Narrow",Arial,sans-serif';
  const S=[null,...Track.map.signs];
  S.forEach((s,i)=>{const x=i%2*512,y=(i>>1)*256;g.save();g.translate(x,y);
    if(!s){g.fillStyle='#f4f4ee';g.fillRect(0,0,512,256);g.fillStyle='#0a0a0a';for(let a=0;a<16;a++)for(let b=0;b<8;b++)if((a+b)%2&&(b<2||b>5))g.fillRect(a*32,b*32,32,32);g.fillStyle='#d61f14';g.fillRect(0,64,512,128);g.fillStyle='#fff';g.font='800 104px '+F;g.textAlign='center';g.textBaseline='middle';g.fillText('START  FINISH',256,132,470)}
    else{const y2=i===4||i===7;g.fillStyle=y2?'#f2b705':'#0b6b45';g.fillRect(0,0,512,256);g.strokeStyle=g.fillStyle=y2?'#111':'#fff';g.lineWidth=7;g.strokeRect(12,12,488,232);g.font='700 88px '+F;g.textBaseline='middle';g.fillText(s[0],36,82,440);g.font='700 72px '+F;g.fillText(s[1],36,180,440)}
    g.restore()});return c;
}

/* ---------- shaders ---------- */
const COMMON=`#version 300 es
precision highp float;
uniform vec3 uEye,uSun,uSunC,uHz;uniform float uTime,uDay,uTwi;
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15;}
vec3 sky(vec3 r){float y=abs(r.y);vec3 c=mix(vec3(.085,.12,.125),vec3(.008,.026,.036),smoothstep(0.,.5,y));c+=vec3(.20,.105,.045)*exp(-y*8.)*(.75+.25*sin(atan(r.z,r.x)*3.+1.));
 c=mix(c,mix(vec3(.50,.62,.74)*uHz,vec3(.05,.17,.46),pow(clamp(y,0.,1.),.55)),uDay);float az=pow(dot(normalize(r.xz+1e-4),normalize(uSun.xz+1e-4))*.5+.5,3.);
 c=mix(c,vec3(1.05,.40,.13)*(.35+.65*az)+vec3(.10,.05,.10),uTwi*exp(-y*3.4)*.85);c+=uTwi*vec3(.16,.07,.12)*exp(-y*1.6);return c;}
vec3 tone(vec3 c){return 1.-exp(-c*(1.6+.75*uDay));}
`;
const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;layout(location=3) in vec2 aM;layout(location=4) in vec2 aU;
uniform mat4 uVP,uM;uniform float uMir,uCarH;uniform vec2 uTr;
out vec3 vP,vN,vC,vW;out vec2 vU;out float vRel;flat out float vM;
void main(){vec4 p=uM*vec4(aP,1.);float h=uCarH>-900.?uCarH:aM.y;vRel=p.y-h;vN=mat3(uM)*aN;vW=p.xyz;if(uMir>.5){p.y=2.*h-p.y;}
vP=p.xyz;vC=aC;vM=aM.x;vU=uCarH>-900.?uTr:aU;gl_Position=uVP*p;}`;
const FS=COMMON+`
precision highp sampler2DShadow;in vec3 vP,vN,vC,vW;in vec2 vU;in float vRel;flat in float vM;out vec4 o;
uniform float uMir,uLamp,uBrake,uWet;uniform vec2 uTun;uniform vec3 uPaint;uniform vec4 uCL[6],uCD[6];uniform vec3 uCC[6];uniform sampler2D uTex;uniform sampler2DShadow uSh;uniform mat4 uSM;
const vec3 LC=vec3(1.,.66,.34);
float lampN(float d,float x,float off,float side){float dl=(fract(d/uLamp+off+.5)-.5)*uLamp,dx=x-side;float q=dl*dl+dx*dx+52.;return 375./(q*sqrt(q));}
bool intun(float d){return d>=uTun.x&&d<uTun.y;}
bool inside(vec2 t){return intun(t.x)&&abs(t.y)<12.;}
float shade(vec3 w,vec3 n){if(uSunC.r<.01)return 0.;vec3 p=(uSM*vec4(w+n*.10,1.)).xyz*.5+.5;vec2 e=abs(p.xy-.5);float k=1.-smoothstep(.44,.5,max(e.x,e.y));if(k<=0.)return 1.;p.z-=.00045;float s=0.;const float t=.75/2048.;s+=texture(uSh,p+vec3(t,t,0));s+=texture(uSh,p+vec3(-t,t,0));s+=texture(uSh,p+vec3(t,-t,0));s+=texture(uSh,p+vec3(-t,-t,0));return mix(1.,s*.25,k);}
vec3 lamps(vec2 t){if(inside(t))return vec3(1.,.9,.72)*(.62+.1*sin(t.x*.52));float near=min(abs(t.x-uTun.x),abs(t.x-uTun.y));return (1.-uDay)*LC*(lampN(t.x,t.y,0.,-6.8)+lampN(t.x,t.y,.5,6.8))*1.05*smoothstep(0.,14.,near);}
vec3 cars(vec3 P,float road){vec3 s=vec3(0);for(int i=0;i<6;i++){vec4 c=uCL[i];if(c.w<=0.)continue;vec3 v=P-c.xyz;float d2=dot(v,v);if(d2>4900.)continue;vec2 D=uCD[i].xy;float f=dot(v.xz,D),q=dot(v.xz,vec2(-D.y,D.x));
 if(f>1.){float w=1.1+.2*f;float a=(q-.65)/w,b=(q+.65)/w;s+=vec3(.95,.97,1.)*c.w*(exp(-a*a*2.2)+exp(-b*b*2.2))*exp(-f/19.)*smoothstep(1.8,7.,f)*(1.-smoothstep(.6,3.+.06*f,v.y))*1.25;}
 s+=vec3(1.,.05,.025)*(.35+uCD[i].z*1.3)*exp(-q*q*.45-(f+3.6)*(f+3.6)*.22)*(1.-smoothstep(0.,2.,v.y));
 s+=uCC[i]*uCD[i].w*exp(-q*q*.75-f*f*.17)*road;}return s*(inside(vU)?1.:1.-.9*uDay);}
void main(){
 if(uMir>.5&&vRel<-.02)discard;
 vec3 V=normalize(uEye-vP),N=normalize(vN);if(uMir>.5)V.y=normalize(vec3(uEye.x-vP.x,uEye.y-vP.y,uEye.z-vP.z)).y;float dist=length(uEye-vP);
 int m=int(vM+.5);vec3 c;float al=1.;
 vec3 amb=mix(vec3(.03,.035,.035),vec3(.07,.1,.11),N.y*.5+.5);
 bool ins=(m<2||m==0||m>=7)&&inside(vU);vec3 Ns=dot(N,V)<0.&&m!=2?-N:N;float sh=ins?0.:shade(vW,Ns);vec3 sun=uSunC*sh*max(dot(Ns,uSun),0.);
 amb+=(uDay*vec3(.44,.52,.62)+uTwi*vec3(.16,.09,.08))*(Ns.y*.3+.7)*(ins?.08:1.);
 if(m==1){
  float d=vU.x,x=vU.y;float g=noise(vU*9.)*.5+noise(vU*31.)*.5;float fade=exp(-dist*.02);
  vec3 b=vec3(.052,.056,.06)*(1.+.45*uDay)*(.75+.5*mix(.5,g,fade));b*=1.-.22*smoothstep(.5,.0,abs(abs(mod(x+7.6,3.8)-1.9)-.8));
  float aa=fwidth(x)+.01,ln=0.;for(int i=-1;i<=1;i++)ln+=smoothstep(.075+aa,.075,abs(x-float(i)*3.8));ln*=step(fract(d/12.),.38);ln+=smoothstep(.09+aa,.09,abs(abs(x)-7.75));
  if(d<2.6)ln=mod(floor(d/.65)+floor((x+20.)/.65),2.);
  b=mix(b,vec3(.62,.62,.58)*(.7+.3*g),clamp(ln,0.,1.)*.9);
  float wet=smoothstep(.36,.66,fbm(vec2(d*.045,x*.22)));wet*=(1.-.72*uDay)*uWet;if(intun(d))wet*=.25;
  vec3 L=lamps(vU);vec3 n=normalize(vec3((noise(vU*3.+uTime*.6)-.5)*.10,1.,(noise(vU*3.+9.)-.5)*.10));
  float fr=pow(1.-max(dot(V,n),0.),4.);
  c=b*(amb*1.2+L*1.25+sun*1.15+cars(vP,1.)*1.7);for(int i=0;i<6;i++){vec4 k=uCL[i];if(k.w<=0.)continue;vec2 v=vP.xz-k.xz,D=uCD[i].xy;float f=dot(v,D),q=dot(v,vec2(-D.y,D.x));c*=1.-.72*(1.-smoothstep(.5,1.25,abs(q)))*(1.-smoothstep(1.7,2.7,abs(f)))*step(abs(vP.y-k.y),2.);}
  c+=L*wet*.035*(.6+.8*g);
  al=clamp(mix(.16,.62,wet)*(.35+.65*fr)*(.86+.28*noise(vec2(d*1.7,x*7.))),0.,.8)*(1.-.55*uDay);
  c*=1.-al*.35;
 }else if(m==2){
  float bs=h21(vec2(floor(vU.x/400.),7.));vec2 u=vU,cell=vec2(bs<.35?1.35:bs<.7?1.9:3.4,3.1),id=floor(u/cell),f=fract(u/cell);float r=h21(id+floor(u.x/400.)*17.),fl=h21(vec2(floor(u.x/400.)+3.,id.y));
  vec2 fw=fwidth(vU)/cell+.01;float w=smoothstep(.2-fw.x,.2+fw.x,f.x)*(1.-smoothstep(.8-fw.x,.8+fw.x,f.x))*smoothstep(.26-fw.y,.26+fw.y,f.y)*(1.-smoothstep(.76-fw.y,.76+fw.y,f.y));float cur=.45+.55*smoothstep(.2,.75,f.y+.3*h21(id+2.));
  float on=step(.74-.34*fl*fl,r)*step(4.,u.y);vec3 wc=mix(vec3(1.,.70,.38),vec3(.72,.92,1.),step(.86,h21(id+5.)));
  float lod=smoothstep(140.,420.,dist);vec3 wall=vC*(1.+1.3*uDay)*(amb*1.3+sun+(1.-uDay)*LC*.32*exp(-max(vRel,0.)*.13));float nt=1.-uDay*.93;on*=step(h21(id+11.),nt);
  vec3 R=reflect(-V,N);vec3 lit=mix(wall,wc*(.12+.62*h21(id+9.))*cur,w*on);lit+=w*(1.-on)*(sky(R)*.45-uDay*wall*.75);c=mix(lit,wall+wc*.10*nt*step(4.,u.y),lod*.6);
 }else if(m==3){c=vC*(1.-.45*uDay)+vC*.25*sun;}
 else if(m==4){vec4 t=texture(uTex,vU);c=t.rgb*t.rgb*(.75+uDay*.7+sun*.3+cars(vP,0.)*.4);}
 else if(m==10){c=vC*(.75+uBrake*2.4);}
 else if(m>=7){
  if(dot(N,V)<0.)N=-N;vec3 R=reflect(-V,N);float fr=.05+.95*pow(1.-max(dot(N,V),0.),5.);
  vec3 L=lamps(vU);vec3 e=sky(R);float ph=vU.x/uLamp*2.-R.x*1.2-R.z*1.2;
  float st=smoothstep(.86,1.,sin(ph*3.14159)*.5+.5)*smoothstep(.25,.7,R.y)*smoothstep(1.,.75,R.y);e+=(ins?vec3(1.,.9,.7):LC*(1.-uDay))*st*2.2;if(ins)e*=mix(1.,.3,uDay);
  e+=(1.-uDay)*vec3(.9,.55,.3)*.30*smoothstep(.22,.02,abs(R.y-.10))*(.4+.8*step(.55,noise(vec2(atan(R.z,R.x)*9.+vU.x*.05,2.))));
  if(R.y<0.)e*=.35;
  float up=max(N.y,0.);e+=uSunC*sh*pow(max(dot(R,uSun),0.),350.)*2.5;vec3 dif=amb*1.2+sun+L*(.25+.75*up)+cars(vP,0.)*.22;
  if(m==7){vec3 p=vC*uPaint;c=p*dif*1.0+p*e*.55+e*(fr*.9+.05);}
  else if(m==8)c=vec3(.006,.009,.010)+e*(fr*1.1+.10);
  else c=vC*dif*.6+e*vC*.9;
 }else{vec3 F=Ns;vec3 L=lamps(vU);float g=noise(vP.xz*2.+vP.y*2.);c=vC*(.75+.5*g)*(amb*1.5+sun+L*(.35+.65*max(F.y,.35))+cars(vP,0.)*.9);if(vRel>9.&&vU.y<900.)c*=.6+.4*uDay;}
 bool it=ins;
 float fg=1.-exp(-pow(dist*(m==2||vU.y>900.?.0011:.0021),1.25));fg*=1.-.35*uDay;if(it)fg*=.4;vec3 fc=sky(vec3(-V.x,.03,-V.z));
 if(m==3||m==4)fg*=.45;
 if(m==1){c=mix(c,fc,fg);al*=1.-fg;}else c=mix(c,fc,fg);
 if(uMir>.5)c*=.95;
 o=vec4(tone(c),al);
}`;
const QV=`#version 300 es
out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,.9999,1.);}`;
const SKF=COMMON+`in vec2 uv;out vec4 o;uniform vec3 uR,uU,uF;
void main(){vec2 p=uv*2.-1.;vec3 r=normalize(uF+uR*p.x+uU*p.y);float my=r.y;r.y=abs(r.y);vec3 c=sky(r);
 float nt=1.-uDay;vec3 M=normalize(vec3(-.55,.30,.62));float md=dot(r,M);float disc=smoothstep(.99955,.9997,md);c+=nt*vec3(.9,.95,.92)*disc*(.75+.25*noise(r.xz*90.))*1.3;c+=nt*(vec3(.20,.27,.27)*pow(max(md,0.),90.)*.7+vec3(.05,.07,.07)*pow(max(md,0.),9.));float sd=max(dot(r,uSun),0.);c+=uSunC*(smoothstep(.9994,.9997,sd)*4.+pow(sd,220.)*.35+pow(sd,14.)*.07);
 vec2 q=r.xz/(r.y+.16);float cl=smoothstep(.42,.85,fbm(q*1.1+uTime*.008));c=mix(c,vec3(.060,.075,.078)+vec3(.12,.16,.16)*pow(max(md,0.),14.)*nt+uDay*vec3(.72,.76,.80)+uTwi*vec3(.55,.20,.12)*(.4+.6*pow(sd,3.)),cl*(.75-.30*uDay)*smoothstep(.02,.2,r.y));
 float s=h21(floor(r.xz/(r.y+.3)*210.));c+=nt*nt*vec3(.7)*step(.9975,s)*(1.-cl)*smoothstep(.15,.5,r.y);
 o=vec4(tone(c),1.);}`;
const WTV=`#version 300 es
precision highp float;uniform mat4 uVP;uniform vec3 uC;out vec3 vP;void main(){vec2 p=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1)*2600.;vP=vec3(uC.x+p.x,-7.,uC.z+p.y);gl_Position=uVP*vec4(vP,1.);}`;
const WTF=COMMON+`in vec3 vP;out vec4 o;uniform vec4 uLand;void main(){if(uLand.a>.5){vec3 W=normalize(uEye-vP);float l=length(uEye-vP);vec3 g=uLand.rgb*(.75+.5*fbm(vP.xz*.05))*(vec3(.09,.12,.13)+uDay*vec3(.44,.52,.62)+uTwi*vec3(.16,.09,.08)+uSunC*max(uSun.y,0.));o=vec4(tone(mix(g,sky(vec3(-W.x,.03,-W.z)),1.-exp(-pow(l*.0013,1.25)))),0.);return;}vec3 V=normalize(uEye-vP);float ds=length(uEye-vP);float e=exp(-ds*.004);vec2 p=vP.xz;
 vec3 n=normalize(vec3((fbm(p*.35+uTime*.5)-.5)*.5*e,1.,(fbm(p*.35+30.-uTime*.4)-.5)*.5*e));vec3 R=reflect(-V,n);float f=.03+.97*pow(1.-max(dot(V,n),0.),4.);
 vec3 M=normalize(vec3(-.55,.30,.62));vec3 c=mix(vec3(.004,.014,.017),vec3(.02,.12,.15),uDay)+sky(R)*f*(.35+.4*uDay)+(1.-uDay)*vec3(.8,.9,.85)*pow(max(dot(R,M),0.),160.)*.9+uSunC*pow(max(dot(R,uSun),0.),120.)*1.2;
 float rip=.55+.45*noise(vec2(p.x*.5+p.y*.1,p.y*.5+uTime));o=vec4(tone(c),clamp(f*rip*1.2,.05,.75));}`;
const PTV=`#version 300 es
precision highp float;layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;uniform mat4 uVP;uniform float uH;out vec4 vC;void main(){vC=aC;gl_Position=uVP*vec4(aP.xyz,1.);gl_PointSize=clamp(aP.w*uH/gl_Position.w,1.,220.);}`;
const PTF=`#version 300 es
precision highp float;in vec4 vC;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,0.,r);o=vec4(vC.rgb*vC.a*a*a,1.);}`;
const RNV=`#version 300 es
precision highp float;layout(location=0) in vec4 aP;uniform mat4 uVP;uniform vec3 uEye,uVel;uniform float uTime,uSnow;out float vA;
void main(){vec3 b=vec3(26.,16.,26.);vec3 p=aP.xyz*b;p.y-=uTime*(17.+4.*aP.x)*(1.-.8*uSnow);p.xz+=uSnow*sin(uTime*vec2(.9,.7)+aP.zx*40.)*1.2;p=mod(p-uEye+b*.5,b)-b*.5+uEye;vec3 v=vec3(0.,mix(-19.,-3.5,uSnow),0.)-uVel*.55;p+=v*aP.w*.024;vA=mix(aP.w>.5?0.:.14,.5,uSnow);gl_Position=uVP*vec4(p,1.);}`;
const RNF=`#version 300 es
precision highp float;in float vA;out vec4 o;uniform float uA;void main(){o=vec4(vec3(.75,.85,.9)*vA*uA,1.);}`;
const DNF=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uD;uniform float uMode,uTh;
void main(){vec3 c=vec3(0);if(uMode<.5){for(int i=0;i<4;i++)c+=texture(uT,uv+uD*(vec2(i&1,i>>1)*2.-1.)).rgb*.25;float l=max(c.r,max(c.g,c.b));c*=smoothstep(.55+uTh,.95+uTh*.4,l);}
else{float w[4]=float[](.2,.18,.13,.09);c=texture(uT,uv).rgb*w[0];for(int i=1;i<4;i++)c+=(texture(uT,uv+uD*float(i)*1.5).rgb+texture(uT,uv-uD*float(i)*1.5).rgb)*w[i];}
o=vec4(c,1.);}`;
const CPF=COMMON+`in vec2 uv;out vec4 o;uniform sampler2D uT,uB1,uB2;uniform float uSp,uAsp;
void main(){vec2 q=uv-vec2(.5,.52);vec3 c=texture(uT,uv).rgb;if(uSp>.01){float r=dot(q,q)*uSp*smoothstep(.16,.5,length((uv-vec2(.5,.36))*vec2(min(uAsp,1.6),1.)));for(int i=1;i<6;i++)c+=texture(uT,uv-q*r*float(i)*.035).rgb;c/=6.;}
 c+=texture(uB1,uv).rgb*.55+texture(uB2,uv).rgb*.62;c=c/(1.+max(c-.8,0.)*.5);float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.12);c=pow(c,vec3(.93,.95,.97));c*=1.-dot(q,q)*.5;c+=(h21(uv*719.+uTime)-.5)*.018;o=vec4(c,1.);}`;

// time of day t: 0 midnight, .5 noon
function skyAt(t){const a=(t-.25)*TAU,s=Math.sin(a),sm=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)},up=sm(-.02,.14,s),w=sm(.02,.45,s);
  return{sun:norm([Math.cos(a)*.9,s*.85,.38]),col:[lerp(3.0,3.7,w)*up,lerp(1.25,3.3,w)*up,lerp(.45,2.75,w)*up],day:sm(-.10,.30,s),twi:Math.exp(-(((s-.02)/.2)**2))}}

/* ---------- matrices ---------- */
const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
const ID=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);

class Renderer{
  constructor(cv,map=0){
    const gl=this.gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});if(!gl)throw Error('webgl2');this.cv=cv;this.scale=1;
    const pg=(v,f)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h);p['s'+t]=h}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error([gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map(t=>gl.getShaderInfoLog(p['s'+t])).join()+gl.getProgramInfoLog(p));
      const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n.replace('[0]','')]=gl.getUniformLocation(p,n)}return{p,u}};
    this.main=pg(VS,FS);this.sky=pg(QV,SKF);this.wat=pg(WTV,WTF);this.pt=pg(PTV,PTF);this.rain=pg(RNV,RNF);this.dn=pg(QV,DNF);this.cp=pg(QV,CPF);
    this.shp=pg(`#version 300 es
precision highp float;layout(location=0) in vec3 aP;uniform mat4 uVP,uM;void main(){gl_Position=uVP*uM*vec4(aP,1.);}`,`#version 300 es
precision highp float;void main(){}`);
    this.shm=[0,1].map(()=>{const t=gl.createTexture(),f=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,2048,2048);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);return{t,f,m:ID}});gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    const up=m=>this.upload(m);
    this.cars={};for(const k of[...Object.keys(BODY),'truck'])this.cars[k]=up(carMesh(k));
    this.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.tex);this.load(map);if(document.fonts)document.fonts.load('700 80px "Saira Condensed"').then(()=>this.signs()).catch(()=>{});
    this.none=gl.createVertexArray();
    const dyn=(attrs,str)=>{const v=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);attrs.forEach(([n,o],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,str,o)});return{v,b}};
    this.pv=dyn([[4,0],[4,16]],32);this.rv=dyn([[4,0]],16);const R=rng(5),r=new Float32Array(700*8);for(let i=0;i<700;i++){const a=[R(),R(),R()];r.set([...a,0,...a,1],i*8)}gl.bufferData(gl.ARRAY_BUFFER,r,gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }
  load(i){const gl=this.gl,up=m=>this.upload(m);for(const c of[...(this.ch||[]),...(this.ch||[]).map(c=>c.road),...(this.far?[this.far]:[])]){gl.deleteVertexArray(c.v);gl.deleteBuffer(c.b)}
    Track=trackOf(i);const w=buildWorld();this.ch=w.ch.map((m,i)=>({...up(m),road:up(w.road[i])}));this.far=up(w.far);this.signs();gl.bindVertexArray(null)}
  signs(){const gl=this.gl;gl.bindTexture(gl.TEXTURE_2D,this.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,signAtlas());gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}
  upload(m){const gl=this.gl,a=new Float32Array(m.a),v=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);
    [[3,0],[3,3],[3,6],[2,9],[2,11]].forEach(([n,o],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,STR*4,o*4)});
    const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<a.length;i+=STR)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],a[i+k]);hi[k]=Math.max(hi[k],a[i+k])}
    m.a=null;return{v,b,n:a.length/STR,c:lo.map((l,k)=>(l+hi[k])/2),r:Math.hypot(...sub(hi,lo))/2}}
  size(){const gl=this.gl,cv=this.cv,dpr=Math.min(devicePixelRatio||1,2)*this.scale,w=Math.max(2,Math.round(cv.clientWidth*dpr)),h=Math.max(2,Math.round(cv.clientHeight*dpr));if(w===this.w&&h===this.h)return;this.w=cv.width=w;this.h=cv.height=h;
    for(const t of this.rt||[])gl.deleteFramebuffer(t.f),gl.deleteTexture(t.t);if(this.ms){gl.deleteFramebuffer(this.ms);gl.deleteRenderbuffer(this.rc);gl.deleteRenderbuffer(this.rd)}
    const mk=(w,h)=>{const t=gl.createTexture(),f=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f,w,h}};
    const q=n=>[Math.max(1,w/n|0),Math.max(1,h/n|0)];this.rt=[mk(w,h),mk(...q(4)),mk(...q(4)),mk(...q(12)),mk(...q(12))];
    const s=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));this.ms=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.ms);this.rc=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,this.rc);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,gl.RGBA8,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,this.rc);
    this.rd=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,this.rd);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.rd)}
  // views: [{eye,dir,fov,vel,rect:[x,y,w,h] in 0..1}], cars: [{kind,m,h,d,x,paint,brake,head,glow,p,f}]
  // env: {sun:[x,y,z], col:[r,g,b], day, twi} from skyAt()
  env(u){const gl=this.gl,e=this.e;gl.uniform3fv(u.uSun,e.sun);gl.uniform3fv(u.uSunC,e.col);gl.uniform1f(u.uDay,e.day);gl.uniform3fv(u.uHz,Track.map.hz);gl.uniform1f(u.uTwi,e.twi)}
  shadow(v,cars,S){
    const gl=this.gl,f=norm([v.dir[0],0,v.dir[2]]),E=62,Z=norm(this.e.sun),X=norm(cross([0,1,0],Z)),Y=cross(Z,X),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],c=[v.eye[0]+f[0]*44,v.eye[1],v.eye[2]+f[2]*44],tx=2*E/2048;
    const cx=Math.round(dot(c,X)/tx)*tx,cy=Math.round(dot(c,Y)/tx)*tx,cz=dot(c,Z),D=300;
    S.m=new Float32Array([X[0]/E,Y[0]/E,-Z[0]/D,0,X[1]/E,Y[1]/E,-Z[1]/D,0,X[2]/E,Y[2]/E,-Z[2]/D,0,-cx/E,-cy/E,cz/D,1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER,S.f);gl.viewport(0,0,2048,2048);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);const u=this.shp.u;gl.useProgram(this.shp.p);gl.uniformMatrix4fv(u.uVP,false,S.m);gl.uniformMatrix4fv(u.uM,false,ID);
    for(const k of this.ch){const q=sub(k.c,c);if(Math.abs(dot(q,X))<E+k.r&&Math.abs(dot(q,Y))<E+k.r&&dot(q,Z)>-90-k.r&&dot(q,Z)<D){gl.bindVertexArray(k.v);gl.drawArrays(gl.TRIANGLES,0,k.n)}}
    for(const k of cars)if(Math.hypot(...sub(k.p,c))<E*1.4){const b=this.cars[k.kind];gl.uniformMatrix4fv(u.uM,false,k.m);gl.bindVertexArray(b.v);gl.drawArrays(gl.TRIANGLES,0,b.n)}
  }
  draw(views,cars,parts,time,speed,env){
    const gl=this.gl;this.e=env;this.size();if(env.col[0]>.01)views.forEach((v,i)=>this.shadow(v,cars,this.shm[i]));views.forEach((v,i)=>v.sh=this.shm[i]);gl.bindFramebuffer(gl.FRAMEBUFFER,this.ms);gl.viewport(0,0,this.w,this.h);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    if(parts.length){gl.bindBuffer(gl.ARRAY_BUFFER,this.pv.b);gl.bufferData(gl.ARRAY_BUFFER,parts,gl.DYNAMIC_DRAW)}
    for(const v of views)this.view(v,cars,parts.length/8,time);
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.rt[0].f);gl.blitFramebuffer(0,0,this.w,this.h,0,0,this.w,this.h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    gl.bindVertexArray(this.none);const D=this.dn,ps=(s,d,mode,x,y)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,d.f);gl.viewport(0,0,d.w,d.h);gl.bindTexture(gl.TEXTURE_2D,s.t);gl.uniform1f(D.u.uMode,mode);gl.uniform2f(D.u.uD,x,y);gl.drawArrays(gl.TRIANGLES,0,3)};
    gl.useProgram(D.p);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(D.u.uT,0);gl.uniform1f(D.u.uTh,env.day*.36);const[a,b,c,e,f]=this.rt;ps(a,b,0,1/a.w,1/a.h);ps(b,c,1,1/b.w,0);ps(c,b,1,0,1/b.h);ps(b,e,1,1/b.w,0);ps(e,f,1,1/e.w,0);ps(f,e,1,0,1/e.h);ps(e,f,1,1.6/e.w,0);ps(f,e,1,0,1.6/e.h);
    const P=this.cp;gl.useProgram(P.p);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.w,this.h);[a,b,e].forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t.t)});gl.uniform1i(P.u.uT,0);gl.uniform1i(P.u.uB1,1);gl.uniform1i(P.u.uB2,2);gl.uniform1f(P.u.uSp,speed);gl.uniform1f(P.u.uAsp,this.w/this.h);gl.uniform1f(P.u.uTime,time%10);gl.drawArrays(gl.TRIANGLES,0,3);gl.activeTexture(gl.TEXTURE0);
  }
  view(v,cars,np,time){
    const gl=this.gl,[rx,ry,rw,rh]=v.rect,W=rw*this.w,H=rh*this.h;gl.viewport(rx*this.w,ry*this.h,W,H);gl.enable(gl.SCISSOR_TEST);gl.scissor(rx*this.w,ry*this.h,W,H);
    const F=norm(v.dir),R=norm(cross(F,[Math.sin(v.roll||0)*-F[2],1,Math.sin(v.roll||0)*F[0]])),U=cross(R,F),e=v.eye,ty=Math.tan(v.fov/2),tx=ty*W/H,n=.3,f=3500;
    const VW=new Float32Array([R[0],U[0],-F[0],0,R[1],U[1],-F[1],0,R[2],U[2],-F[2],0,-(R[0]*e[0]+R[1]*e[1]+R[2]*e[2]),-(U[0]*e[0]+U[1]*e[1]+U[2]*e[2]),F[0]*e[0]+F[1]*e[1]+F[2]*e[2],1]);
    const VP=mul(new Float32Array([1/tx,0,0,0,0,1/ty,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]),VW);
    let s=this.sky;gl.useProgram(s.p);gl.bindVertexArray(this.none);gl.disable(gl.BLEND);gl.depthMask(false);this.env(s.u);gl.uniform1f(s.u.uTime,time);gl.uniform3fv(s.u.uR,R.map(q=>q*tx));gl.uniform3fv(s.u.uU,U.map(q=>q*ty));gl.uniform3fv(s.u.uF,F);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);
    const cx=1/Math.cos(Math.atan(tx)),cy=1/Math.cos(Math.atan(ty)),see=(c,r,md)=>{const q=sub(c,e),z=q[0]*F[0]+q[1]*F[1]+q[2]*F[2];if(z<-r||z>md+r)return false;return Math.abs(q[0]*R[0]+q[2]*R[2]+q[1]*R[1])<z*tx+r*cx&&Math.abs(q[0]*U[0]+q[1]*U[1]+q[2]*U[2])<z*ty+r*cy};
    s=this.main;const u=s.u;gl.useProgram(s.p);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform3fv(u.uEye,e);gl.uniform1f(u.uTime,time%100);gl.uniform1f(u.uLamp,Track.lamp);gl.uniform2fv(u.uTun,Track.tun);gl.uniform1f(u.uWet,Track.map.wet);gl.bindTexture(gl.TEXTURE_2D,this.tex);gl.uniform1i(u.uTex,0);this.env(u);gl.uniformMatrix4fv(u.uSM,false,v.sh.m);gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,v.sh.t);gl.uniform1i(u.uSh,3);gl.activeTexture(gl.TEXTURE0);
    const vis=cars.map(c=>({c,q:Math.hypot(...sub(c.p,e))})).filter(o=>o.q<650&&see(o.c.p,7,650)).sort((a,b)=>a.q-b.q),lit=cars.map(c=>({c,q:Math.hypot(...sub(c.p,e))})).sort((a,b)=>a.q-b.q);
    const cl=new Float32Array(24),cd=new Float32Array(24),cc=new Float32Array(18);lit.slice(0,6).forEach(({c,q},i)=>{if(q>160)return;cl.set([...c.p,c.head],i*4);cd.set([c.f[0],c.f[2],c.brake,c.glow],i*4);cc.set(c.paint,i*3)});gl.uniform4fv(u.uCL,cl);gl.uniform4fv(u.uCD,cd);gl.uniform3fv(u.uCC,cc);
    const world=()=>{gl.uniformMatrix4fv(u.uM,false,ID);gl.uniform1f(u.uCarH,-999)};
    const drawCars=md=>{for(const{c,q}of vis){if(q>md)continue;const b=this.cars[c.kind];gl.uniformMatrix4fv(u.uM,false,c.m);gl.uniform1f(u.uCarH,c.h);gl.uniform2f(u.uTr,mod(c.d,Track.L),c.x);gl.uniform3fv(u.uPaint,c.paint);gl.uniform1f(u.uBrake,c.brake);gl.bindVertexArray(b.v);gl.drawArrays(gl.TRIANGLES,0,b.n)}};
    const vc=this.ch.filter(c=>see(c.c,c.r,900)),pass=md=>{world();for(const c of vc)if(md>800||Math.hypot(...sub(c.c,e))-c.r<md){gl.bindVertexArray(c.v);gl.drawArrays(gl.TRIANGLES,0,c.n)}};
    gl.uniform1f(u.uMir,1);pass(260);gl.bindVertexArray(this.far.v);gl.drawArrays(gl.TRIANGLES,0,this.far.n);drawCars(220);
    gl.uniform1f(u.uMir,0);drawCars(650);pass(900);gl.bindVertexArray(this.far.v);gl.drawArrays(gl.TRIANGLES,0,this.far.n);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.SRC_ALPHA);for(const c of vc){gl.bindVertexArray(c.road.v);gl.drawArrays(gl.TRIANGLES,0,c.road.n)}
    s=this.wat;gl.useProgram(s.p);this.env(s.u);const ld=Track.map.land;gl.uniform4fv(s.u.uLand,ld?[...ld,1]:[0,0,0,0]);gl.uniformMatrix4fv(s.u.uVP,false,VP);gl.uniform3fv(s.u.uEye,e);gl.uniform3fv(s.u.uC,e);gl.uniform1f(s.u.uTime,time);gl.bindVertexArray(this.none);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.depthMask(false);gl.blendFunc(gl.ONE,gl.ONE);
    if(np){s=this.pt;gl.useProgram(s.p);gl.uniformMatrix4fv(s.u.uVP,false,VP);gl.uniform1f(s.u.uH,H/ty/2);gl.bindVertexArray(this.pv.v);gl.drawArrays(gl.POINTS,0,np)}
    const fl=Track.map.fall,sn=fl==='snow'?1:0,ra=sn?1-.35*this.e.day:(1-this.e.day)*(1-this.e.twi*.6);if(v.rain&&fl&&ra>.05){s=this.rain;gl.useProgram(s.p);gl.uniform1f(s.u.uA,ra);gl.uniform1f(s.u.uSnow,sn);gl.uniformMatrix4fv(s.u.uVP,false,VP);gl.uniform3fv(s.u.uEye,e);gl.uniform3fv(s.u.uVel,v.vel);gl.uniform1f(s.u.uTime,time%200);gl.bindVertexArray(this.rv.v);gl.drawArrays(gl.LINES,0,1400)}
    gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);
  }
}
