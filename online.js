// Online rooms for the website version. Players connect straight to each other with WebRTC (PeerJS);
// PeerJS's free public server only introduces them. Whoever opens a code first is the hub: the others
// connect to that player, who passes everyone's state on. If the hub leaves, the room closes.
{
const PRE='highway-rush-v1-',MAX=8,QUIET=12000;
const fail=code=>Object.assign(new Error(code),{code});
function room(peer,me,hub){
  const P={[me]:{}},seen={},conns={};let link=null,cb=null,err=null,queued=false,dead=false;
  const snap=()=>Object.keys(P).map(k=>({peer:k,sameTab:k===me,isMe:k===me,kind:'viewer',guest:false,by:null,presence:P[k]}));
  const fire=()=>{if(queued||dead)return;queued=true;setTimeout(()=>{queued=false;if(cb&&!dead)cb({peers:snap()})})};
  const tx=(c,m)=>{try{if(c&&c.open)c.send(m)}catch{}};
  const all=(m,not)=>{for(const k in conns)if(k!==not)tx(conns[k],m)};
  const ok=s=>s&&typeof s==='object'&&!Array.isArray(s);
  const drop=k=>{if(!conns[k])return;const c=conns[k];delete conns[k];delete P[k];delete seen[k];try{c.close()}catch{}all({bye:k});fire()};
  const end=()=>{if(dead)return;dead=true;clearInterval(timer);const e=err;cb=null;try{peer.destroy()}catch{}return e};
  const lost=()=>{const e=end();if(e)e({code:'upstream_error'})};
  const timer=setInterval(()=>{const t=Date.now();if(hub){all({ping:1});for(const k in conns)if(t-seen[k]>QUIET)drop(k)}else{tx(link,{ping:1});if(t-seen.hub>QUIET)lost()}},2000);
  const api={
    accept(c){c.on('open',()=>{if(Object.keys(P).length>=MAX){tx(c,{full:1});setTimeout(()=>c.close(),500);return}
        const k=c.peer;conns[k]=c;P[k]={};seen[k]=Date.now();tx(c,{all:P});
        c.on('data',m=>{if(conns[k]!==c||!ok(m))return;seen[k]=Date.now();if(ok(m.s)){delete m.s.go;P[k]=m.s;all({p:k,s:m.s},k);fire()}});c.on('close',()=>{if(conns[k]===c)drop(k)})})},
    attach(c){link=c;seen.hub=Date.now();c.on('close',lost)},
    data(m){if(!ok(m))return;seen.hub=Date.now();if(ok(m.all)){for(const k in m.all)if(k!==me)P[k]=m.all[k];fire()}else if(m.p&&m.p!==me&&ok(m.s)){P[m.p]=m.s;fire()}else if(m.bye){delete P[m.bye];fire()}},
    async presence(x){const o={...P[me]};for(const k in x)if(x[k]===null)delete o[k];else o[k]=x[k];if(hub)o.j=0;P[me]=o;hub?all({p:me,s:o}):tx(link,{s:o});fire()},
    onPeers(f,e){cb=f;err=e;fire();return()=>{cb=err=null}},
    async leave(){end()}
  };
  return api;
}
function join(name){return new Promise((yes,no)=>{
  if(!window.Peer)return no(fail('none'));
  let done=false,cur=null;const stop=c=>{if(done)return;done=true;clearTimeout(tm);try{cur.destroy()}catch{}no(fail(c))},tm=setTimeout(()=>stop('upstream_error'),20000),win=r=>{done=true;clearTimeout(tm);yes(r)};
  const id=PRE+name,asHub=cur=new Peer(id);
  asHub.on('open',()=>{const r=room(asHub,id,true);asHub.on('connection',r.accept);asHub.on('disconnected',()=>{setTimeout(()=>{if(!asHub.destroyed)asHub.reconnect()},1500)});win(r)});
  asHub.on('error',e=>{if(done)return;if(e.type!=='unavailable-id')return stop('upstream_error');asHub.destroy();
    const p=cur=new Peer();p.on('error',()=>stop('upstream_error'));p.on('open',me=>{const c=p.connect(id,{reliable:true,serialization:'json'});let r=null;
      c.on('data',m=>{if(m&&m.full)return stop('limit_reached');if(!r&&!done){r=room(p,me,false);r.attach(c);win(r)}if(r)r.data(m)});c.on('close',()=>stop('upstream_error'))})});
})}
window.claude=window.claude||{use:async n=>n==='room'?{join}:null};
}
