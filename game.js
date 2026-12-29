{
let L=Track.L;const $=i=>document.getElementById(i),LAPS=3,LANES=[-5.7,-1.9,1.9,5.7],LSP=[31,28,25.5,23];
const COLS=[['#ff2a1c',[.85,.035,.02]],['#1fa7ff',[.02,.22,.75]],['#ffd21c',[.9,.55,.02]],['#f4f4f4',[.75,.77,.78]],['#15c48a',[.01,.42,.24]],['#c04bff',[.34,.05,.68]]];
// v: top speed, a: acceleration, h: steering, m: how much speed a crash costs (1 = all of the usual loss)
const CARS=[{id:'blaze',name:'Blaze',type:'Sports car',v:1,a:1,h:1,m:1},{id:'comet',name:'Comet',type:'Hypercar',v:1.05,a:.98,h:.9,m:1.12},{id:'bison',name:'Bison',type:'Muscle car',v:1.02,a:1.14,h:.87,m:.92},{id:'nomad',name:'Nomad',type:'Off-roader',v:.975,a:1.03,h:.95,m:.5},{id:'pixel',name:'Pixel',type:'Hot hatch',v:.97,a:1.1,h:1.2,m:1}];
const TODS=['Day and night','Day','Sunset','Night'],TODV=[0,.41,.728,0];
const BOTS=['Raju','Kabir','Simran','Bunty','Tara'],calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const store={get(k,d){try{return localStorage.getItem('rkr-'+k)??d}catch{return d}},set(k,v){try{localStorage.setItem('rkr-'+k,v)}catch{}}};
let R;const num=(k,n)=>{const v=+store.get(k,0);return Number.isInteger(v)&&v>=0&&v<n?v:0};let mapOn=num('map',MAPS.length);try{R=new Renderer($('gl'),mapOn);L=Track.L}catch(e){console.error(e);$('p-main').firstElementChild.textContent='3D graphics (WebGL2) do not work in this browser. Try a recent Chrome or Safari.'}

const G={mode:'menu',phase:'menu',t:0,cars:[],traffic:[],me:[],slot:0,pick:[{car:+store.get('car',0)%5||0,col:+store.get('col',0)%6||0},{car:1,col:1}],todMode:+store.get('tod',0)%4||0,get col(){return this.pick[0].col},name:store.get('name','')};
G.map=mapOn;G.tf=+store.get('tf',1);if(![0,1,2].includes(G.tf))G.tf=1;
// coins and upgrades, kept on this device. Each car has its own levels, 0 to 5
const UPS=[['Engine','top speed'],['Turbo','acceleration'],['Tyres','handling'],['Nitro','lasts longer']],COST=[200,350,550,800,1100],PRIZE=[500,350,250,180,130,100],TRAF=['Low','Medium','High'],TBON=[1,1.25,1.6];
const coins=()=>Math.max(0,Math.floor(+store.get('coins',0)))||0,lev=i=>{const a=String(store.get('up-'+CARS[i].id,'')).split(',').map(Number);return UPS.map((_,k)=>clamp(a[k]|0,0,5))};
const tuned=(i,u)=>{const c=CARS[i];return{...c,v:c.v*(1+.014*u[0]),a:c.a*(1+.06*u[1]),h:c.h*(1+.04*u[2]),n:u[3]}};
const fmt=s=>`${s/60|0}:${(s%60).toFixed(2).padStart(5,'0')}`;

/* ---------- cars ---------- */
const mk=(o)=>({d:0,x:0,v:0,yaw:0,steer:0,brake:0,nos:.5,boost:0,drift:0,shake:0,fin:0,lap:1,near:0,kind:'blaze',st:CARS[0],pl:1,L:2.3,W:1,...o});
function seedTraffic(seed,tf){const r=rng(seed),out=[];for(let l=0;l<4;l++){const n=[2,4,7][tf],g=L/n;for(let i=0;i<n;i++){const truck=l>1&&r()<.4;out.push({kind:truck?'truck':'sedan',d0:150+l*47+i*g+r()*(g-60),x:LANES[l]+(r()-.5)*.5,vv:LSP[l],L:truck?4.9:2.2,W:truck?1.25:.92,paint:[[.5,.5,.5],[.04,.05,.06],[.35,.03,.03],[.6,.58,.5],[.05,.12,.25]][r()*5|0]})}}return out}
const trafPos=()=>{for(const t of G.traffic){t.d=t.d0+t.vv*Math.max(G.t,0);t.v=t.vv}};
const rel=(a,b)=>{let q=mod(a-b,L);return q>L/2?q-L:q};

function physics(c,inp,dt){
  const k=Track.at(c.d).k,run=G.t>0&&!c.fin;
  const se=inp.k||1,sr=(inp.s?6:9)*se*dt;c.steer+=clamp(inp.s-c.steer,-sr,sr);
  const want=inp.n&&c.nos>.02&&run&&c.v>8;c.boost=want?Math.min(1,c.boost+dt*5):Math.max(0,c.boost-dt*3);if(want)c.nos=Math.max(0,c.nos-dt*.30*(1-.08*(c.st.n||0)));
  c.brake=run&&inp.b||c.fin?1:0;
  const dr=c.brake&&Math.abs(c.steer)>.4&&c.v>28&&run;c.drift=lerp(c.drift,dr?Math.sign(c.steer):0,1-Math.exp(-dt*5));
  const vm=70*c.st.v+c.boost*20;
  if(run)c.v+=(inp.g===false&&!want?-6:c.v<vm?21*c.st.a*(1-(c.v/vm)**2)+c.boost*13:-9)*dt*(c.brake?0:1);
  if(c.brake)c.v-=(c.fin?16:dr?9:34)*dt;if(!run&&!c.fin)c.v=0;c.v=Math.max(c.v,0);
  if(run)c.nos=Math.min(1,c.nos+dt*(.022+(dr?.16:0)));
  let my=lerp(.34,.17,clamp(c.v/70,0,1))+Math.abs(c.drift)*.08;my*=c.st.h*(.5+se*.5);c.yaw=lerp(c.yaw,c.steer*my,1-Math.exp(-dt*9));
  const push=k*c.v*c.v*.105*(1-.45*Math.abs(c.drift));
  c.x+=(c.v*Math.sin(c.yaw)-push)*dt;c.d+=c.v*Math.cos(c.yaw)/(1-c.x*k)*dt;
  if(Math.abs(c.x)>8.35){const s=Math.sign(c.x);if(!c.wall){c.v*=1-.1*c.st.m;c.shake=.5;if(c.human)snd.hit(.5)}c.wall=1;c.x=8.35*s;c.v*=Math.exp(-dt*(c.v>25?.75:0));c.yaw*=.8;spark(c,s,2)}else if(Math.abs(c.x)<8.1)c.wall=0;
  c.shake=Math.max(0,c.shake-dt*1.6);
}
function collide(c,dt){
  if(c.fin)return;
  for(const o of G.traffic){const q=rel(o.d,c.d),ax=o.x-c.x,ox=c.W+o.W-Math.abs(ax),oz=c.L+o.L-Math.abs(q);
    if(ox>0&&oz>0){if(ox<oz*.5&&Math.abs(c.v-o.v)<200&&ox<.7){c.x-=Math.sign(ax)*ox;c.v*=.985;if(c.human&&c.shake<.2){c.shake=.35;snd.hit(.35)}spark(c,Math.sign(ax),3)}
      else if(q>0){if(c.v>o.v){if(c.human){snd.hit(1);pop(c,'Crash!')}spark(c,0,24);c.shake=1;c.v=lerp(c.v,o.v*.72,Math.min(1,c.st.m))}c.d-=oz}else{c.d+=oz;c.v=Math.max(c.v,o.v+2)}}
    else if(c.human&&q<0&&q>-6&&o.pd>0&&o.pc===c&&Math.abs(ax)<3.1&&c.v-o.v>18){c.nos=Math.min(1,c.nos+.16);c.miss=(c.miss||0)+1;pop(c,'Near miss! +Nitro');snd.whoosh()}
    if(c.human){if(q>0||o.pc===c){o.pd=q;o.pc=c}}}
  for(const o of G.cars){if(o===c||o.gone||G.t<1)continue;const q=o.d-c.d,qq=rel(o.d,c.d),ax=o.x-c.x,ox=2.02-Math.abs(ax),oz=4.5-Math.abs(qq);if(ox<=0||oz<=0)continue;
    if(ox<oz*.6){const s=Math.sign(ax)||1;c.x-=s*ox*(o.remote?1:.5);if(!o.remote)o.x+=s*ox*.5;if(c.human&&c.shake<.15){c.shake=.3;snd.hit(.3)}spark(c,s,2)}
    else if(qq>0){const dv=c.v-o.v;if(dv>0){c.v-=dv*.7+1;if(!o.remote)o.v+=dv*.5;if(c.human){c.shake=.5;snd.hit(.5)}}c.d-=oz*.6}}
}
function bot(c,dt){
  const a=Track.at(c.d+c.v*.5),hum=G.me.length?Math.max(...G.me.map(m=>m.d)):c.d,gap=c.d-hum;
  let vt=(62.5+c.skill*4.500+(G.edge||0))*(gap>150?.8:gap>70?.9:gap>25?.965:gap<-60?1.13:gap<-15?1.05:1);vt=Math.min(vt,Math.sqrt(46/Math.max(Math.abs(a.k),1e-4)));
  const busy=(x,far)=>{let m=far;for(const o of[...G.traffic,...G.cars]){if(o===c)continue;const q=rel(o.d,c.d);if(q>-7&&q<far&&Math.abs(o.x-x)<2.3&&(o.v<c.v+3||q<9))m=Math.min(m,Math.max(q,0))}return m};
  c.think=(c.think||0)-dt;if(c.think<0){c.think=.25;const here=busy(c.tx,75);if(here<60){let b=c.tx,bs=here+8;for(const l of LANES){const s=busy(l,75)-Math.abs(l-c.x)*1.500;if(s>bs){bs=s;b=l}}c.tx=b}}
  const ah=busy(c.x,26);if(ah<20)vt=Math.min(vt,28);
  if(G.t<=0)c.v=0;else c.v+=clamp(vt-c.v,-30*dt,(20*(1-(c.v/84)**2))*dt);c.brake=vt<c.v-5?1:0;c.boost=lerp(c.boost,gap<-60&&c.v>50?1:0,dt*2);
  const dx=clamp((c.tx-c.x)*1.6,-7.5,7.5)*clamp(c.v/30,0,1);c.yaw=lerp(c.yaw,Math.atan2(dx,Math.max(c.v,8)),1-Math.exp(-dt*6));c.x=clamp(c.x+dx*dt,-8,8);c.d+=c.v*dt;c.shake=0;
}

/* ---------- particles ---------- */
const PT=[];function part(p,v,l,s,c,g=0,gr=0){if(PT.length<340)PT.push({p,v,l,m:l,s,c,g,gr})}
const world=(c,x,y,z)=>{const a=Track.at(c.d+z,c.x+x,y);return a};
function spark(c,s,n){for(let i=0;i<n;i++){const a=world(c,s*1,.3+Math.random()*.5,1+Math.random()*2-1),v=c.v*.65;part(a.p,[a.t[0]*v+(Math.random()-.5)*7-a.r[0]*s*3,1.500+Math.random()*4,a.t[2]*v+(Math.random()-.5)*7-a.r[2]*s*3],.25+Math.random()*.4,.07,[1,.62,.2,1],-14)}}
function effects(c,dt){if(c.v>22&&Math.random()<dt*50*clamp(c.v/70,0,1)&&Track.map.wet>.3&&Track.zone(c.d)!=='tunnel')for(const s of[-1,1]){const a=world(c,s*.85,.25,-2),v=c.v*.55;part(a.p,[a.t[0]*v+(Math.random()-.5)*2,1+Math.random(),a.t[2]*v+(Math.random()-.5)*2],.5,.5,[.35,.4,.42,.10+Math.abs(c.drift)*.16],-1,2.4)}
  if(c.boost>.3)for(const s of[-1,1])for(let i=0;i<2;i++){const a=world(c,s*.5,.39,-2.3-i*.22),v=c.v*.93;part(a.p,[a.t[0]*v,0,a.t[2]*v],.09+Math.random()*.05,.3,i?[.3,.55,1,.9]:[.9,.95,1,1],0,-1.6)}}
function stepParts(dt){for(let i=PT.length-1;i>=0;i--){const q=PT[i];if((q.l-=dt)<=0){PT[i]=PT[PT.length-1];PT.pop();continue}for(let k=0;k<3;k++)q.p[k]+=q.v[k]*dt;q.v[1]+=q.g*dt;q.s=Math.max(.02,q.s+q.gr*dt)}}

/* ---------- sound ---------- */
const snd={on:store.get('snd','1')==='1',init(){if(this.c){this.c.resume();return}const A=window.AudioContext||window.webkitAudioContext;if(!A)return;const c=this.c=new A(),m=this.m=c.createGain();m.gain.value=this.on?.5:0;m.connect(c.destination);
    const nb=this.nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    this.e=c.createGain();this.e.gain.value=0;this.f=c.createBiquadFilter();this.f.type='lowpass';this.f.connect(this.e);this.e.connect(m);this.o=[['sawtooth',1,.5],['square',.5,.35],['sawtooth',1.51,.18]].map(([t,k,g])=>{const o=c.createOscillator(),q=c.createGain();o.type=t;q.gain.value=g;o.connect(q);q.connect(this.f);o.start();return[o,k]});
    const n=c.createBufferSource();n.buffer=nb;n.loop=true;this.wf=c.createBiquadFilter();this.wf.type='bandpass';this.wf.Q.value=.5;this.w=c.createGain();this.w.gain.value=0;n.connect(this.wf);this.wf.connect(this.w);this.w.connect(m);n.start()},
  tick(c){if(!this.c)return;const t=this.c.currentTime,v=c?c.v:0,g=[0,14,26,40,56,200],i=Math.max(0,g.findIndex(q=>v<q)-1),lo=g[i],hi=i===4?92:g[i+1],r=clamp((v-lo)/(hi-lo),0,1),f=(i?62:38)+r*(78-i*4)+(c?c.boost*14:0);
    for(const[o,k]of this.o)o.frequency.setTargetAtTime(f*k,t,.04);this.f.frequency.setTargetAtTime(350+r*900+(c?c.boost*1200:0),t,.05);this.e.gain.setTargetAtTime(c?(c.brake?.07:.15):0,t,.06);this.wf.frequency.setTargetAtTime(400+v*14+(c?c.boost*900:0),t,.1);this.w.gain.setTargetAtTime(c?v/70*.16+c.boost*.2+(c.wall?.2:0)+Math.abs(c.drift)*.15:0,t,.08)},
  burst(f,l,g,type='lowpass'){if(!this.c)return;const c=this.c,s=c.createBufferSource(),b=c.createBiquadFilter(),q=c.createGain(),t=c.currentTime;s.buffer=this.nb;b.type=type;b.frequency.value=f;q.gain.setValueAtTime(g,t);q.gain.exponentialRampToValueAtTime(.001,t+l);s.connect(b);b.connect(q);q.connect(this.m);s.start(t,Math.random());s.stop(t+l)},
  hit(p){this.burst(300+p*500,.25+p*.4,.9*p+.2)},whoosh(){this.burst(1400,.35,.5,'bandpass')},
  beep(f,l){if(!this.c)return;const c=this.c,o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.frequency.value=f;g.gain.setValueAtTime(.35,t);g.gain.exponentialRampToValueAtTime(.001,t+l);o.connect(g);g.connect(this.m);o.start();o.stop(t+l)},
  set(v){this.on=v;store.set('snd',v?1:0);$('wv').style.display=v?'':'none';if(this.m)this.m.gain.value=v?.5:0}};

/* ---------- input ---------- */
const key={},pad=[{},{}];const typing=e=>/INPUT/.test(e.target.tagName);
addEventListener('keydown',e=>{if(typing(e))return;key[e.code]=1;if(G.phase==='race'&&/Arrow|Space/.test(e.code))e.preventDefault()});addEventListener('keyup',e=>{key[e.code]=0});addEventListener('blur',()=>{for(const k in key)key[k]=0;pad.forEach(p=>{for(const k in p)p[k]=0})});
const A={l:'KeyA',r:'KeyD',b:'KeyS',n:'KeyW'},B={l:'ArrowLeft',r:'ArrowRight',b:'ArrowDown',n:'ArrowUp'};
// control settings: how to steer, automatic or manual gas, which side the steering sits on, button size, sensitivity
const OPTS=[['steer','Steering',[['Buttons','b'],['Wheel','w']]],['gas','Gas',[['Automatic','a'],['Manual','m']]],['side','Steer with',[['Left hand','l'],['Right hand','r']]],['size','Button size',[['Small','s'],['Medium','m'],['Large','l']]],['sens','Sensitivity',[['Low','l'],['Normal','m'],['High','h']]]];
const DEF={steer:'b',gas:'a',side:'l',size:'m',sens:'m'},ctl={};for(const[k,,v]of OPTS){const s=store.get('ctl-'+k,DEF[k]);ctl[k]=v.some(q=>q[1]===s)?s:DEF[k]}
function input(i){const p=pad[i],two=G.mode==='split',man=ctl.gas==='m',up=two?key[i?'ArrowUp':'KeyW']:key.KeyW||key.ArrowUp,g=k=>p[k]||(two?key[(i?B:A)[k]]:key[A[k]]||key[B[k]]);
  const nk=man?(two?key[i?'Enter':'KeyQ']:key.Space):up||(!two&&key.Space);return{s:p.w||(g('r')?1:0)-(g('l')?1:0),b:!!g('b'),n:!!(p.n||nk),g:!man||!!(p.g||up),k:{l:.75,m:1,h:1.35}[ctl.sens]}}
function applyCtl(){const r=$('race').classList;r.toggle('whl',ctl.steer==='w');r.toggle('man',ctl.gas==='m');r.toggle('swap',ctl.side==='r');for(const s of'sml')r.toggle('sz-'+s,ctl.size===s);pad.forEach(p=>{for(const k in p)p[k]=0})}
const keyHelp=()=>ctl.gas==='m'?(G.mode==='split'?'Player 1: A D steer, W gas, S brake, Q nitro     Player 2: ← → steer, ↑ gas, ↓ brake, Enter nitro':'← → steer   ↑ gas   ↓ brake   Space nitro'):(G.mode==='split'?'Player 1: A D steer, S brake, W nitro     Player 2: ← → steer, ↓ brake, ↑ nitro':'← → steer   ↓ brake   ↑ or Space nitro   (gas is automatic)');

/* ---------- HUD ---------- */
function hud(n){const r=$('race');r.className=n>1?'two':'solo';r.innerHTML=Array.from({length:n},()=>`<div class="hud"><div class="pos"><b></b><span></span></div><div class="pop"></div><div class="spd"><div>0</div><div class="nos" style="border:0"><i></i></div></div><div class="pads"><div class="st"><div class="wheel" role="slider" aria-label="Steering wheel" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0"><svg viewBox="0 0 100 100" fill="none"><circle cx="50" cy="50" r="48" fill="#07161b73"/><g><circle cx="50" cy="50" r="41" stroke="#f4f7f5" stroke-width="10"/><path d="M12 48h76M50 52v36" stroke="#f4f7f5" stroke-width="9"/><circle cx="50" cy="50" r="12" fill="#f4f7f5"/><path d="M46 5h8v8h-8z" fill="#ff3b2f"/></g></svg></div><button class="pad" data-k="l" aria-label="Left"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="4"><path d="M16 3 7 12l9 9"/></svg></button><button class="pad" data-k="r" aria-label="Right"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="4"><path d="m8 3 9 9-9 9"/></svg></button></div><div class="ped"><button class="pad" data-k="b">Brake</button><button class="pad n" data-k="n">Nitro</button><button class="pad g" data-k="g">Gas</button></div></div></div>`).join('');
  [...r.children].forEach((h,i)=>{const p=pad[i];for(const k in p)p[k]=0;h.querySelectorAll('.pad').forEach(b=>{const k=b.dataset.k,f=v=>e=>{e.preventDefault();p[k]=v;b.classList.toggle('on',!!v);if(v)try{b.setPointerCapture(e.pointerId)}catch{}};b.onpointerdown=f(1);b.onpointerup=b.onpointercancel=b.onlostpointercapture=f(0);b.oncontextmenu=e=>e.preventDefault()});
    const w=h.querySelector('.wheel'),gr=w.querySelector('g');let x0=0,id=null;const pos=e=>document.documentElement.classList.contains('rot')?e.clientY:e.clientX,set=v=>{p.w=v;gr.style.transform=`rotate(${v*85}deg)`;w.setAttribute('aria-valuenow',Math.round(v*100))};gr.style.transformOrigin='50px 50px';
    w.onpointerdown=e=>{e.preventDefault();id=e.pointerId;x0=pos(e);try{w.setPointerCapture(id)}catch{}};w.onpointermove=e=>{if(e.pointerId!==id)return;const v=clamp((pos(e)-x0)/(w.offsetWidth*.42),-1,1);set(Math.abs(v)<.06?0:v)};w.onpointerup=w.onpointercancel=w.onlostpointercapture=e=>{if(e.pointerId===id){id=null;set(0)}};w.oncontextmenu=e=>e.preventDefault();
    const q=s=>h.querySelector(s);G.me[i].ui={pos:q('.pos b'),lap:q('.pos span'),spd:q('.spd div'),nos:q('.nos i'),pop:q('.pop')}});applyCtl()}
const put=(e,t)=>{if(e.textContent!==t)e.textContent=t};
function pop(c,t){if(!c.ui)return;put(c.ui.pop,t);c.ui.pop.style.opacity=1;clearTimeout(c.pt);c.pt=setTimeout(()=>{if(c.ui)c.ui.pop.style.opacity=0},900)}
const order=()=>[...G.cars].sort((a,b)=>(a.fin||1e9)-(b.fin||1e9)||(a.gone?1:0)-(b.gone?1:0)||b.d-a.d);
function drawHud(){const o=order();for(const c of G.me){const u=c.ui;if(!u)continue;put(u.pos,`${o.indexOf(c)+1}/${G.cars.length}`);put(u.lap,`Lap ${clamp(Math.floor(c.d/L)+1,1,LAPS)}/${LAPS}  ${fmt(Math.max(0,c.fin||G.t))}`);put(u.spd,String(Math.round(c.v*3.6)));u.nos.style.transform=`scaleX(${c.nos})`}}
const fitMap=(T,W,H,m)=>{let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of T.P){a=Math.min(a,p[0]);b=Math.max(b,p[0]);c=Math.min(c,p[2]);d=Math.max(d,p[2])}const s=Math.min((W-m)/(b-a),(H-m)/(d-c));return p=>[W/2+(p[0]-(a+b)/2)*s,H/2+(p[2]-(c+d)/2)*s]};let mapPts=fitMap(Track,184,184,24);
function loadMap(i){if(i===mapOn)return;mapOn=i;R.load(i);L=Track.L;mapPts=fitMap(Track,184,184,24)}
function drawMap(){const g=$('map').getContext('2d');g.clearRect(0,0,184,184);g.beginPath();for(let i=0;i<Track.N;i+=6)g.lineTo(...mapPts(Track.P[i]));g.closePath();g.lineJoin='round';g.lineWidth=11;g.strokeStyle='#07161bcc';g.stroke();g.lineWidth=5;g.strokeStyle='#fff';g.stroke();for(const c of[...G.cars].reverse()){if(c.gone)continue;const p=mapPts(Track.at(c.d).p);g.beginPath();g.arc(...p,c.human?11:7,0,TAU);g.fillStyle=COLS[c.col][0];g.fill();g.lineWidth=3;g.strokeStyle=c.human?'#fff':'#07161b';g.stroke()}}

/* ---------- camera + drawing ---------- */
const cam=[{},{}];
function carDraw(c){const a=Track.at(c.d,c.x),y=(c.yaw||0)*(c.pl?1.15:1)+(c.drift||0)*.33,cs=Math.cos(y),sn=Math.sin(y),f=norm([a.t[0]*cs+a.r[0]*sn,a.t[1],a.t[2]*cs+a.r[2]*sn]),roll=(c.steer||0)*-.025*clamp(c.v/40,0,1),r0=norm(cross(f,[0,1,0])),u0=cross(r0,f),r=r0.map((v,i)=>v+u0[i]*roll),u=u0.map((v,i)=>v-r0[i]*roll),p=a.p;
  return{kind:c.kind,m:new Float32Array([...r,0,...u,0,-f[0],-f[1],-f[2],0,p[0],p[1],p[2],1]),h:a.h,d:c.d,x:c.x,p,f,paint:c.paint,brake:c.brake||0,head:c.pl?1:.7,glow:c.pl?.55:0}}
function chase(c,i,dt,rect,asp){const k=cam[i],a=Track.at(c.d,c.x);if(k.c!==c){k.c=c;k.x=c.x;k.y=0;k.z=6.4}
  k.x=lerp(k.x,c.x,1-Math.exp(-dt*7));k.y=lerp(k.y,c.yaw*.55,1-Math.exp(-dt*5));k.z=lerp(k.z,5.6+c.v*.012+c.boost*1.1-c.brake*.5,1-Math.exp(-dt*3));
  const b=Track.at(c.d-k.z,clamp(k.x-k.y*k.z*.6,-8.3,8.3),2.05),l=Track.at(c.d+14,lerp(k.x,c.x,.5)*.92+k.y*5,.95),s=calm?0:c.shake*.12+(c.boost*.02);const e=b.p.map(v=>v+(Math.random()-.5)*s);
  let fov=.98+c.v/70*.16+c.boost*.12;if(asp<.8)fov+=.22;else if(asp>1.6)fov-=.08;
  return{eye:e,dir:sub(l.p,e),fov,rect,vel:a.t.map(q=>q*c.v),roll:calm?0:c.steer*.02,rain:Track.zone(c.d-k.z)!=='tunnel'}}
let mt=0;
// a full day lasts 110 s, so a three lap race sees afternoon, sunset, night and dawn
const tod=()=>{const m=G.phase==='race'?G.raceTod:G.todMode;return m?TODV[m]:G.phase==='race'?(.60+Math.max(G.t,0)/110)%1:(.66+mt/60)%1};
function render(dt,now){
  const cars=[...G.cars.filter(c=>!c.gone),...G.traffic].map(carDraw),w=R.cv.clientWidth,h=R.cv.clientHeight;let v;
  if(G.phase==='menu'){const c=G.cars[0],t=calm?.6:mt*.13+.62,a=Track.at(c.d,c.x),q=[Math.cos(t),Math.sin(t)],rr=w<h?7.6:7.9,e=[a.p[0]+(a.t[0]*q[0]+a.r[0]*q[1])*rr,a.h+1.35,a.p[2]+(a.t[2]*q[0]+a.r[2]*q[1])*rr];
    const dir=sub([a.p[0],a.h+(w<h?-.35:.75),a.p[2]],e),n=norm(cross(dir,[0,1,0])),s=w>h?-2.5:0;v=[{eye:e,dir:dir.map((x,i)=>x+n[i]*s),fov:w<h?1.05:.8,rect:[0,0,1,1],vel:a.t.map(q=>q*c.v),rain:true}]}
  else if(G.me.length>1){const p=h>w;v=G.me.map((c,i)=>chase(c,i,dt,p?[0,i?0:.5,1,.5]:[i*.5,0,.5,1],p?w/(h/2):w/2/h))}
  else v=[chase(G.me[0],0,dt,[0,0,1,1],w/h)];
  const f=new Float32Array(PT.length*8);PT.forEach((q,i)=>f.set([...q.p,q.s,q.c[0],q.c[1],q.c[2],q.c[3]*q.l/q.m],i*8));
  const m=G.me[0];R.draw(v,cars,f,now/1000,G.phase==='menu'||G.me.length>1||calm?0:clamp((m.v-35)/40,0,1)*1.1+m.boost*1.2,skyAt(tod()));
}

/* ---------- flow ---------- */
const show=id=>{for(const p of['p-main','p-gar','p-up','p-set','p-join','p-room'])$(p).hidden=p!==id;$('coins').hidden=id==='p-up'};
function menu(){G.mode='menu';G.phase='menu';G.t=0;G.me=[];G.cars=[mk({v:16,x:-1.9,d:L*Track.map.menu,paint:COLS[G.col][1],col:G.col})];G.slot=0;G.raceTod=0;G.traffic=[];PT.length=0;$('menu').hidden=false;$('race').hidden=$('tools').hidden=$('end').hidden=$('keys').hidden=true;put($('cnt'),'');snd.tick(null);coinUi();show('p-main')}
const coinUi=()=>{const t=coins().toLocaleString('en-IN')+' coins';put($('coins'),t);put($('uc'),t)};
// entries: [{name,col,human,peer}]
function startRace(mode,entries,seed,td=G.todMode,mp=G.map,tf=G.tf){const t0=performance.now()+3600;loadMap(mp);G.raceTod=td;G.raceTf=tf;G.paid=0;
  G.mode=mode;G.phase='race';G.t=-3.6;G.t0=t0;G.cnt=null;G.done=0;PT.length=0;G.traffic=seedTraffic(seed,tf);
  G.cars=entries.map((e,i)=>mk({...e,d:-7-(i>>1)*9-(i%2)*4,x:LANES[i%2?2:1],tx:LANES[i%4],paint:COLS[e.col][1],st:e.human?tuned(e.car,lev(e.car)):CARS[e.car]||CARS[0],kind:(CARS[e.car]||CARS[0]).id}));G.me=G.cars.filter(c=>c.human);{const u=G.me[0]?lev(G.me[0].car):[0];G.edge=mode==='online'?0:.45*(u[0]+u[1]*.5)}cam.forEach(c=>c.c=null);trafPos();
  $('menu').hidden=$('end').hidden=true;$('race').hidden=$('tools').hidden=false;hud(G.me.length);
  const k=$('keys');k.hidden=false;put(k,keyHelp());document.activeElement?.blur();
}
const freeCols=u=>COLS.map((_,i)=>i).filter(i=>!u.includes(i)),myName=()=>G.name.trim()||'You';
function solo(){const f=freeCols([G.col]);startRace('solo',[...BOTS.map((n,i)=>({name:n,col:f[i],car:(i+1+G.pick[0].car)%5,skill:[.9,.55,.2,-.3,-.8][i]})),{name:myName(),...G.pick[0],human:1}],Math.random()*1e9|0)}
function split(){const f=freeCols(G.pick.map(p=>p.col));startRace('split',[{name:BOTS[0],col:f[0],car:2,skill:.5},{name:BOTS[2],col:f[1],car:3,skill:-.3},{name:myName()==='You'?'Player 1':myName(),...G.pick[0],human:1},{name:'Player 2',...G.pick[1],human:1}],Math.random()*1e9|0)}
function pay(){const o=order(),p=o.indexOf(G.me[0]);if(G.paid)return;const n=Math.round(PRIZE[Math.min(p,5)]*TBON[G.raceTf])+(G.me[0].miss||0)*5;G.paid=n;store.set('coins',coins()+n);coinUi()}
function results(){pay();const o=order(),e=$('el');e.textContent='';o.forEach((c,i)=>{const l=document.createElement('li');if(c.human)l.className='me';for(const t of[i+1,c.name,c.fin?fmt(c.fin):c.gone?'Left':'Racing']){const s=document.createElement('span');s.textContent=t;l.append(s)}e.append(l)});
  const p=o.indexOf(G.me[0])+1;put($('et'),G.mode==='split'?`${o.find(c=>c.human).name} wins!`:p===1?'You win!':`You finished ${['','','2nd','3rd'][p]||p+'th'}`);
  const on=G.mode==='online',all=G.cars.every(c=>c.fin||c.gone),h=!on||Net.host();$('b-again').hidden=!h;$('b-again').disabled=on&&!all&&G.t-G.me[0].fin<30;put($('em'),on&&!h?'The host starts the next race.':on&&!all?'Waiting for the other players...':[`+${G.paid} coins`,G.best].filter(Boolean).join('.  '))}
function finish(c){c.fin=G.t;if(c.human){snd.beep(1046,.7);pop(c,'Finish!');if(G.mode==='solo'){const bk='best'+(mapOn?'-'+Track.map.id:''),b=+store.get(bk,0);if(!b||c.fin<b){store.set(bk,c.fin);G.best='New record: '+fmt(c.fin)}else G.best='Your record: '+fmt(b)}else G.best=''}
  if(G.me.every(m=>m.fin)&&!G.done)G.done=G.t+1.6}

function update(dt){
  if(G.phase==='menu'){mt+=dt;const c=G.cars[0];c.d+=c.v*dt;const pk=G.pick[G.slot];c.paint=COLS[pk.col][1];c.kind=CARS[pk.car].id;effects(c,dt*.5);stepParts(dt);return}
  G.t=G.mode==='online'?(performance.now()-G.t0)/1000:G.t+dt;
  const n=Math.ceil(-G.t);if(G.t<0&&n<=3){if(G.cnt!==n){G.cnt=n;put($('cnt'),String(n));snd.beep(523,.25)}}else if(G.t>=0&&G.cnt!==0){G.cnt=0;put($('cnt'),'Go!');snd.beep(1046,.6);G.cl=1}
  if(G.cl&&G.t>.9){G.cl=0;put($('cnt'),'');$('keys').hidden=true}
  trafPos();
  for(const c of G.cars){if(c.remote)Net.move(c,dt);else if(c.human){physics(c,input(G.me.indexOf(c)),dt);collide(c,dt)}else if(!c.fin)bot(c,dt);else{c.v=Math.max(18,c.v-10*dt);c.d+=c.v*dt}
    if(!c.gone)effects(c,dt);if(!c.fin&&!c.remote&&c.d>=LAPS*L)finish(c);
    if(c.human&&!c.fin){const l=Math.floor(c.d/L)+1;if(l>c.lap){c.lap=l;pop(c,l===LAPS?'Final lap!':'Lap '+l)}}}
  // bots left behind are ranked by position; give them a time once every human is home
  stepParts(dt);
  if(G.done&&G.t>G.done){if($('end').hidden){$('end').hidden=false;for(const u of document.querySelectorAll('.pads'))u.hidden=true}if(!G.rt||G.t-G.rt>.4||G.t<G.rt){G.rt=G.t;results()}}
}

/* ---------- online ---------- */
const Net={room:null,lobby:null,code:'',peers:[],j:0,seen:null,tm:0,
  async api(){if(this.room)return this.room;const c=window.claude;if(!c||!c.use)return null;return this.room=await Promise.race([c.use('room'),new Promise(r=>setTimeout(()=>r(null),25000))])},
  async join(code){put($('msg'),'Connecting...');let r=null;try{r=await this.api();if(!r)throw{code:'none'};const rm=await r.join('race-'+code);this.leave();this.lobby=rm}catch(e){put($('msg'),e.code==='limit_reached'||e.code==='upstream_error'?'Could not connect. Try again, or put both phones on the same Wi-Fi.':'Online play could not load. Check your internet and reload the page.');return}
    put($('msg'),'');this.code=code;this.j=Date.now();this.seen=undefined;this.go=null;put($('code'),code);show('p-room');this.off=this.lobby.onPeers(c=>this.on(c),()=>this.lost());this.send({s:null,fin:0,rid:0})},
  send(x){if(this.lobby)this.lobby.presence({n:G.name.trim().slice(0,12)||'Racer',c:G.col,k:G.pick[0].car,mp:G.map,tf:G.tf,td:G.todMode,j:this.j,...x}).catch(()=>{})},
  leave(){if(this.off)this.off();if(this.lobby)this.lobby.leave().catch(()=>{});this.off=this.lobby=null;this.peers=[];this.go=null},
  lost(){if(!this.lobby)return;this.leave();menu();show('p-join');put($('msg'),'Connection lost. Join again.')},
  live(){return this.peers.filter(p=>p.kind==='viewer'&&Number.isFinite(p.presence.j)).sort((a,b)=>a.presence.j-b.presence.j||(a.peer<b.peer?-1:1))},
  host(){return!!this.live()[0]?.sameTab},
  nm(p){return String(p.presence.n||'Racer').slice(0,12)},cl(p){const c=p.presence.c;return Number.isInteger(c)&&c>=0&&c<6?c:0},
  on(ch){this.peers=ch.peers;const l=this.live(),h=l[0];
    if(G.phase==='menu')this.lobbyUi(l);
    const go=h&&h.presence.go;if(go&&typeof go==='object'&&go.id!==this.seen){this.seen=go.id;const me=l.find(p=>p.sameTab);if(me&&Array.isArray(go.seats)&&go.seats.includes(me.peer))this.begin(go,l);else put($('rmsg'),'A race is on. You will join the next one.')}
    for(const c of G.cars)if(c.remote){const p=ch.peers.find(q=>q.peer===c.peer);if(!p){c.gone=!c.fin;continue}const s=p.presence.s;if(p.presence.rid===this.rid&&Array.isArray(s)&&s.length>=6&&s.every(Number.isFinite)&&s!==c.ls){c.ls=s;c.tg=s;c.at=performance.now();const f=p.presence.fin;if(f>0&&Number.isFinite(f)&&!c.fin)c.fin=f}}},
  lobbyUi(l){const u=$('who');u.textContent='';l.slice(0,12).forEach((p,i)=>{const e=document.createElement('li'),d=document.createElement('i');d.style.setProperty('--c',COLS[this.cl(p)][0]);e.append(d,this.nm(p)+(p.sameTab?' (you)':'')+(i?'':', host'));u.append(e)});
    const h=this.host(),q=l[0]?.presence||{};$('b-rset').hidden=$('b-start').hidden=!h;const mi=MAPS[q.mp]?q.mp:0;put($('rset'),`${MAPS[mi].name}, ${(TRAF[q.tf]||'Medium').toLowerCase()} traffic`);if(!h&&mi!==mapOn)queueMap(mi);$('b-start').disabled=l.length<2;const hp=l[0]?.presence;put($('rmsg'),!h&&hp&&hp.rid?'A race is on. You will join the next one.':l.length<2?'Waiting for a friend to open this page and enter the code.':h?'Start when everyone is in.':'The host will start the race.')},
  start(){const l=this.live().slice(0,6);if(l.length<2||!this.host()){this.toLobby();return}this.send({go:{td:G.todMode,mp:G.map,tf:G.tf,id:Math.random()*1e9|0,seed:Math.random()*1e9|0,seats:l.map(p=>p.peer)}})},
  begin(go,l){const used=[];this.rid=go.id;const es=go.seats.slice(0,6).map(id=>l.find(p=>p.peer===id)).filter(Boolean).map(p=>{let c=this.cl(p);if(used.includes(c))c=freeCols(used)[0];used.push(c);const k=p.presence.k;return{name:this.nm(p),col:c,car:Number.isInteger(k)&&k>=0&&k<5?k:0,peer:p.peer,human:p.sameTab?1:0,remote:p.sameTab?0:1}});startRace('online',es,go.seed|0,[0,1,2,3].includes(go.td)?go.td:0,MAPS[go.mp]?go.mp:0,[0,1,2].includes(go.tf)?go.tf:1);this.send({s:null,fin:0,rid:go.id})},
  toLobby(){menu();show('p-room');this.send({s:null,fin:0,rid:0});this.lobbyUi(this.live())},
  tick(now){if(!this.lobby||G.mode!=='online'||now-this.tm<66)return;this.tm=now;const c=G.me[0],r=(v,k)=>Math.round(v*k)/k;this.send({s:[r(c.d,100),r(c.x,100),r(c.v,100),r(c.yaw,1000),r(c.boost,10),c.brake,r(c.drift,100)],fin:c.fin?r(c.fin,100):0})},
  move(c,dt){const s=c.tg;if(!s)return;const age=Math.min((performance.now()-c.at)/1000+.05,.6),d=s[0]+s[2]*age,k=1-Math.exp(-dt*10);c.v=lerp(c.v,s[2],k);c.d+=c.v*dt;c.d=Math.abs(d-c.d)>25?d:lerp(c.d,d,k*.6);c.x=lerp(c.x,clamp(s[1]+s[2]*Math.sin(s[3])*Math.min(age,.15)*.5,-8.4,8.4),k);c.yaw=lerp(c.yaw,s[3],k);c.boost=s[4];c.brake=s[5]?1:0;c.drift=lerp(c.drift,s[6]||0,k)}};

/* ---------- buttons ---------- */
const nm=$('nm');nm.value=G.name;nm.oninput=()=>{G.name=nm.value;store.set('name',nm.value)};
$('cols').innerHTML=COLS.map((c,i)=>`<button style="--c:${c[0]}" aria-label="Colour ${i+1}" aria-pressed="${i===G.col}"></button>`).join('');
// garage: slot 0 is you, slot 1 is player 2 in split screen
const garage=slot=>{G.slot=slot;show('p-gar');put($('b-gok'),slot?'Start race':'Done');$('b-gback').hidden=!slot;garUi()};
function garUi(){const p=G.pick[G.slot],c=tuned(p.car,lev(p.car)),w=(v,a,b)=>Math.round(clamp((v-a)/(b-a),0,1)*75+25)+'%';put($('gt'),(G.slot?'Player 2: ':'')+c.type);put($('cn'),c.name);
  $('stats').innerHTML=[['Top speed',w(c.v,.94,1.13)],['Acceleration',w(c.a,.8,1.49)],['Handling',w(c.h,.7,1.45)],['Toughness',w(-c.m,-1.15,-.5)]].map(([n,v])=>`<span>${n}</span><i style="--w:${v}"></i>`).join('');
  [...$('cols').children].forEach((q,j)=>q.setAttribute('aria-pressed',j===p.col));if(!G.slot){store.set('col',p.col);store.set('car',p.car)}}
[...$('cols').children].forEach((b,i)=>b.onclick=()=>{G.pick[G.slot].col=i;garUi()});
const turn=n=>()=>{const p=G.pick[G.slot];p.car=(p.car+n+5)%5;garUi()};$('c-prev').onclick=turn(-1);$('c-next').onclick=turn(1);
$('b-gar').onclick=()=>garage(0);$('b-gback').onclick=()=>{G.slot=0;show('p-set')};$('b-gok').onclick=()=>{if(G.slot){snd.init();split()}else show('p-main')};
function upUi(){const i=G.pick[G.slot].car,u=lev(i),m=coins();coinUi();put($('un'),CARS[i].name+' upgrades');$('ups').innerHTML=UPS.map(([n,t],k)=>`<div class="up"><span>${n}<small style="display:block;font-size:14px;font-weight:500">${t}</small></span><div class="pip" role="img" aria-label="Level ${u[k]} of 5">${[0,1,2,3,4].map(q=>`<i class="${q<u[k]?'on':''}"></i>`).join('')}</div><button class="btn" data-k="${k}" ${u[k]>4||m<COST[u[k]]?'disabled':''} aria-label="Upgrade ${n}">${u[k]>4?'Full':COST[u[k]]}</button></div>`).join('')}
$('ups').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const i=G.pick[G.slot].car,u=lev(i),k=+b.dataset.k,c=COST[u[k]];if(u[k]>4||coins()<c)return;store.set('coins',coins()-c);u[k]++;store.set('up-'+CARS[i].id,u.join(','));snd.init();snd.beep(780,.25);upUi()};
$('b-up').onclick=()=>{upUi();show('p-up')};$('b-uback').onclick=()=>{garUi();show('p-gar')};
// race setup: map, traffic and time of day. from: solo, split or room
let mapT=0;function queueMap(i){clearTimeout(mapT);mapT=setTimeout(()=>{if(G.phase!=='menu')return;loadMap(i);G.cars[0].d=L*Track.map.menu},260)}
const seg=(k,n,v,on)=>`<div class="opt"><span id="s-${k}">${n}</span><div class="seg" role="group" aria-labelledby="s-${k}">${v.map((t,i)=>`<button data-k="${k}" data-v="${i}" aria-pressed="${i===on}">${t}</button>`).join('')}</div></div>`;
function setUi(){const m=MAPS[G.map],T=trackOf(G.map),g=$('mo').getContext('2d'),f=fitMap(T,208,160,24);put($('mn'),m.name);put($('ma'),m.about);g.clearRect(0,0,208,160);g.beginPath();for(let i=0;i<T.N;i+=5)g.lineTo(...f(T.P[i]));g.closePath();g.lineJoin='round';g.lineWidth=9;g.strokeStyle='#fff';g.stroke();g.beginPath();g.arc(...f(T.P[0]),10,0,TAU);g.fillStyle='#ff3b2f';g.fill();
  $('sopt').innerHTML=seg('tf','Traffic',TRAF,G.tf)+seg('tod','Time',['Cycle','Day','Sunset','Night'],G.todMode)}
const setup=from=>{G.from=from;put($('b-sgo'),from==='solo'?'Start race':from==='split'?'Next':'Done');setUi();show('p-set')};
const pickMap=n=>()=>{G.map=(G.map+n+MAPS.length)%MAPS.length;store.set('map',G.map);setUi();queueMap(G.map)};$('m-prev').onclick=pickMap(-1);$('m-next').onclick=pickMap(1);
$('sopt').onclick=e=>{const b=e.target.closest('button');if(!b)return;const{k,v}=b.dataset;if(k==='tf')G.tf=+v;else G.todMode=+v;store.set(k,v);setUi();$('sopt').querySelector(`[data-k=${k}][data-v="${v}"]`).focus({preventScroll:true})};
const toRoom=()=>{show('p-room');Net.send({});Net.lobbyUi(Net.live())};
$('b-sgo').onclick=()=>{snd.init();G.from==='solo'?solo():G.from==='split'?garage(1):toRoom()};$('b-sback').onclick=()=>G.from==='room'?toRoom():show('p-main');$('b-rset').onclick=()=>setup('room');
// turn the page to landscape on an upright phone, but keep it upright while typing so the keyboard fits
const coarse=matchMedia('(pointer:coarse)');let typed=0;
function turnPage(){const w=innerWidth,h=innerHeight,e=document.documentElement;if(document.activeElement?.tagName==='INPUT')typed=1;else typed=0;e.classList.toggle('rot',coarse.matches&&h>w&&!typed);e.style.setProperty('--vw',w+'px');e.style.setProperty('--vh',h+'px')}
turnPage();for(const t of['resize','orientationchange','focusin'])addEventListener(t,turnPage);addEventListener('focusout',()=>setTimeout(turnPage,250));
const tap=(id,f)=>$(id).onclick=()=>{snd.init();f()};
if(R){tap('b-solo',()=>setup('solo'));tap('b-split',()=>setup('split'));tap('b-online',()=>{put($('msg'),'');show('p-join')});tap('b-make',()=>Net.join(String(1000+Math.random()*9000|0)));tap('b-start',()=>Net.start())}
$('f-join').onsubmit=e=>{e.preventDefault();snd.init();const c=$('cd').value.trim();if(/^\d{4}$/.test(c))Net.join(c);else put($('msg'),'The code has 4 digits.')};
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>{Net.leave();show('p-main')});
const ctlUi=()=>{$('opts').innerHTML=OPTS.map(([k,n,v])=>`<div class="opt"><span id="o-${k}">${n}</span><div class="seg" role="group" aria-labelledby="o-${k}">${v.map(([t,q])=>`<button data-k="${k}" data-v="${q}" aria-pressed="${ctl[k]===q}">${t}</button>`).join('')}</div></div>`).join('');put($('kh'),matchMedia('(hover:hover) and (pointer:fine)').matches?keyHelp():'')};
$('opts').onclick=e=>{const b=e.target.closest('button');if(!b)return;const{k,v}=b.dataset;ctl[k]=v;store.set('ctl-'+k,v);ctlUi();applyCtl();if(!$('keys').hidden)put($('keys'),keyHelp());$('opts').querySelector(`[data-k=${k}][data-v=${v}]`).focus({preventScroll:true})};
// opening the settings pauses the race, except online where the others keep driving
const openCtl=()=>{G.pause=true;ctlUi();$('ctl').hidden=false;snd.tick(null)};$('b-ctl').onclick=$('b-ctl2').onclick=openCtl;$('b-cok').onclick=()=>{G.pause=false;$('ctl').hidden=true};
const quit=()=>{if(G.mode==='online')Net.toLobby();else menu()};
$('b-quit').onclick=$('b-menu').onclick=quit;$('b-again').onclick=()=>G.mode==='online'?Net.start():G.mode==='split'?split():solo();$('b-snd').onclick=()=>{snd.init();snd.set(!snd.on)};snd.set(snd.on);

/* ---------- loop ---------- */
let last=0,slow=0,fast=0,fr=0;
function frame(now){if(window.RACE_HOLD)return;requestAnimationFrame(frame);const raw=(now-last)/1000;last=now;step(Math.min(raw,.1),now);
  // drop the resolution on slow phones, raise it again when there is room
  if(raw<.25){slow=raw>.024?slow+1:Math.max(0,slow-.5);fast=raw<.0175?fast+1:0;if(slow>45&&R.scale>.45){R.scale=Math.max(.45,R.scale*.85);slow=0;G.cap=R.scale}else if(fast>900&&R.scale<(G.cap?G.cap:1)){R.scale=Math.min(1,R.scale*1.1);fast=0}}}
function step(dt,now){if(!G.pause||G.mode!=='solo'&&G.mode!=='split')for(let q=dt;q>1e-4;q-=1/60)update(Math.min(q,1/60));if(G.phase==='race'){drawHud();if(fr++%4===0)drawMap();snd.tick(G.pause&&G.mode!=='online'?null:G.me[0])}Net.tick(now);render(dt,now)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)snd.tick(null)});
if(R){menu();window.RACE={G,step,Net,key,update,render,R};requestAnimationFrame(frame)}
}
