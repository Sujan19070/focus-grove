'use strict';
const APP_VERSION='1.5.5';
/* ---------- helpers ---------- */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const pad=n=>String(n).padStart(2,'0');
const clone=o=>JSON.parse(JSON.stringify(o));
const icon=(n,c='')=>`<svg class="i ${c}"><use href="#i-${n}"/></svg>`;
const DAY=864e5;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const kdate=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(k,n)=>{const d=kdate(k);d.setDate(d.getDate()+n);return ymd(d)};
const weekStart=k=>{const d=kdate(k);d.setDate(d.getDate()-((d.getDay()+6)%7));return ymd(d)};
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtShort=k=>{const d=kdate(k);return `${d.getDate()} ${MON[d.getMonth()]}`};
const fmtHM=min=>{min=Math.round(min||0);const h=Math.floor(min/60),m=min%60;return h?(m?`${h}h ${m}m`:`${h}h`):`${m}m`};
const bigHM=min=>{min=Math.round(min||0);const h=Math.floor(min/60),m=min%60;return h?`${h}<small>h</small>${m}<small>m</small>`:`${m}<small>m</small>`};
function fmtClock(ms,up){const s=Math.max(0,up?Math.floor(ms/1000):Math.ceil(ms/1000));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return h?`${h}:${pad(m)}:${pad(x)}`:`${pad(m)}:${pad(x)}`}

/* ---------- defaults & state ---------- */
const PALETTE=['#e8553e','#4a72f5','#4f9b78','#8a7ae0','#e0a030','#d1508f','#3fb0c0','#9aa0a8'];
const KIND={f:{n:'Focus',c:'#e8553e'},b:{n:'Break',c:'#4f9b78'},l:{n:'Long break',c:'#8a7ae0'}};
const DEF={
  rhythms:[{id:'default',name:'Default rhythm',blocks:[{k:'f',m:25},{k:'b',m:5},{k:'f',m:25},{k:'b',m:5},{k:'f',m:25},{k:'b',m:5},{k:'f',m:25},{k:'l',m:15}]}],
  prRhythm:{},autoStart:false,autoBreak:false,dayStart:'00:00',goalH:3,goalN:12,
  sound:{on:true,vol:.8,start:'tap',stop:'click',end:'chime'},
  music:{type:'off',vol:.57,when:'focus',order:'in'},
  scene:'forest',inboxColor:'#4a72f5',customSounds:[],miniStyle:'digital',bgFull:'',bgMini:'col:#111114',bgFullDim:0,bgMiniDim:0,flipCard:'#151515',bgImages:[]
};
const S={settings:clone(DEF),
  timer:{status:'idle',mode:'pomo',idx:0,acc:0,startedAt:0,blockStart:0,taskId:null,projectId:'inbox',upd:0},
  tasks:{},projects:{},sessions:{}};
function mergeSet(o){o=o||{};const s=Object.assign(clone(DEF),o);
  s.sound=Object.assign(clone(DEF.sound),o.sound||{});s.music=Object.assign(clone(DEF.music),o.music||{});
  s.prRhythm=Object.assign({},o.prRhythm||{});if(!Array.isArray(s.bgImages))s.bgImages=[];if(!Array.isArray(s.customSounds))s.customSounds=[];if(typeof o.autoBreak!=='boolean')s.autoBreak=!!o.autoStart;if(!s.bgFull)s.bgFull='scene:'+(s.scene||'forest');
  if(!Array.isArray(s.rhythms)||!s.rhythms.length)s.rhythms=clone(DEF.rhythms);
  s.rhythms=s.rhythms.filter(r=>r&&Array.isArray(r.blocks)&&r.blocks.length);if(!s.rhythms.length)s.rhythms=clone(DEF.rhythms);
  return s}

/* day boundary honours "Day start" */
const dsOff=()=>{const[h,m]=String(S.settings.dayStart||'00:00').split(':').map(Number);return((h||0)*60+(m||0))*60000};
const dkey=ts=>ymd(new Date(ts-dsOff()));
const today=()=>dkey(Date.now());
const dayStartTs=k=>kdate(k).getTime()+dsOff();

/* ---------- storage: Claude account sync, with a local mirror ---------- */
const LK='focus-grove-v1';
function loadLocal(){try{let raw=null;if(window.FG_seed){try{raw=FG_seed()}catch(e){}}if(!raw)raw=localStorage.getItem(LK);const j=JSON.parse(raw||'null');if(j){S.settings=mergeSet(j.settings);Object.assign(S.timer,j.timer||{});S.tasks=j.tasks||{};S.projects=j.projects||{};S.sessions=j.sessions||{};if(j.dels&&window.FG_STANDALONE)S.dels=j.dels}}catch(e){}}
function flushLocal(){clearTimeout(lsT);const j=JSON.stringify(S);try{localStorage.setItem(LK,j)}catch(e){}try{window.FG_mirror&&FG_mirror(j)}catch(e){}}
let lsT;function saveLocal(){if(typeof ghDirty==='function')ghDirty();clearTimeout(lsT);lsT=setTimeout(()=>{const j=JSON.stringify(S);try{localStorage.setItem(LK,j)}catch(e){}try{window.FG_mirror&&FG_mirror(j)}catch(e){}},300)}
let db=null,base=null,sync='wait';
/* outbox: every change waits here until the server confirms it, survives reloads, and retries when back online */
const OBK='focus-grove-outbox';let outbox={};try{outbox=JSON.parse(localStorage.getItem(OBK)||'{}')}catch(e){}
const saveOutbox=()=>{try{localStorage.setItem(OBK,JSON.stringify(outbox))}catch(e){}};
let flushing=false,retryT=null;
function dbw(path,data){outbox[path]={d:data,t:Date.now()};saveOutbox();flushAll()}
async function flushAll(){if(!db||flushing)return;flushing=true;clearTimeout(retryT);let failed=false;
  try{for(const p of Object.keys(outbox)){if(!p.startsWith(base+'/'))continue;const it=outbox[p];if(!it)continue;
      try{it.d===null?await db.doc(p).delete():await db.doc(p).set(it.d);if(outbox[p]===it){delete outbox[p];saveOutbox()}}
      catch(e){console.warn('sync retry later',e);failed=true;break}}}
  finally{flushing=false}
  const left=Object.keys(outbox).some(p=>p.startsWith(base+'/'));
  if(failed||left){setSync(navigator.onLine===false?'offline':'err');retryT=setTimeout(flushAll,failed?15000:300)}else setSync('ok')}
const pendingFor=prefix=>Object.entries(outbox).filter(([p])=>p.startsWith(prefix));
window.addEventListener('online',()=>{setSync('wait');flushAll()});
window.addEventListener('offline',()=>{if(db)setSync('offline')});
function put(kind,obj){obj._u=Date.now();S[kind][obj.id]=obj;saveLocal();if(db)dbw(`${base}/lists/${kind}/${obj.id}`,clone(obj));renderAll()}
function del(kind,id){delete S[kind][id];S.dels=S.dels||{};S.dels[kind+':'+id]=Date.now();saveLocal();if(db)dbw(`${base}/lists/${kind}/${id}`,null);renderAll()}
function saveSettings(){S.settings._u=Date.now();saveLocal();if(db)dbw(base+'/settings',clone(S.settings));renderAll()}
function saveTimer(){S.timer.upd=Date.now();saveLocal();if(db)dbw(base+'/timer',clone(S.timer));renderAll()}
let shellState={net:'starting'};
const shellTxt=()=>({signin:'Sign in to sync',connecting:'Connecting…',starting:'Connecting…'})[shellState.net]||'Offline · will sync';
const SYNC_TXT={offline:'Offline · changes saved here',ok:'Synced',wait:'Connecting…',slow:'Still connecting…',local:'This device only',err:'Waiting to sync · will retry'};
function setSync(s){if(typeof IN_CLAUDE!=='undefined'&&!IN_CLAUDE){sync=s;return ghBadge()}sync=s;if(window.FG_STANDALONE&&s==='local'){SYNC_TXT.local=shellTxt()}const el=$('#sync');if(el){el.dataset.s=s;el.querySelector('b').textContent=SYNC_TXT[s];el.title=s==='local'?(window.FG_STANDALONE?(shellState.net==='signin'?'Click to sign in to Claude and sync':'Working offline. Changes sync to your account when you are back online.'):'Sign in to Claude to sync between devices'):SYNC_TXT[s]}}
async function connect(){
  setSync('wait');
  const to=setTimeout(()=>{if(sync==='wait')setSync('slow')},10000);
  const fail=e=>{if(e)console.error(e);clearTimeout(to);db=null;setSync('local')};
  try{
    if(!window.claude||!claude.use)return fail();
    const [user,d]=await Promise.all([claude.use('user'),claude.use('db')]);
    if(!user||!d)return fail();
    const id=await user.id();if(!id)return fail();
    db=d;base='data/users/'+id;
    const err=e=>{console.error(e);setSync('err')};
    const ok=()=>{clearTimeout(to);if(sync==='wait'||sync==='slow')setSync(Object.keys(outbox).length?'err':'ok')};
    db.doc(base+'/settings').onSnapshot(s=>{ok();if(s.exists&&!outbox[base+'/settings']){S.settings=mergeSet(s.data());saveLocal();applyScene();renderAll()}},err);
    db.doc(base+'/timer').onSnapshot(s=>{if(s.exists&&!outbox[base+'/timer']){const t=s.data();if((t.upd||0)>=(S.timer.upd||0)){S.timer=Object.assign({},S.timer,t);saveLocal();renderAll()}}},err);
    setTimeout(flushAll,500);
    for(const k of ['tasks','projects','sessions'])
      db.collection(`${base}/lists/${k}`).onSnapshot(q=>{ok();if(q.metadata&&q.metadata.fromCache&&!q.docs.length)return;
        const o={};q.docs.forEach(x=>{const v=x.data();const id=v.id||x.id;o[id]=Object.assign({},v,{id})});
        for(const[p,it]of pendingFor(`${base}/lists/${k}/`)){const id=p.slice(p.lastIndexOf('/')+1);if(it.d===null)delete o[id];else o[id]=it.d}S[k]=o;saveLocal();renderAll()},err);
  }catch(e){fail(e)}
}

/* ---------- projects & rhythms ---------- */
const INBOX=()=>({id:'inbox',name:'Tasks',color:S.settings.inboxColor||'#4a72f5'});
const projOf=id=>(!id||id==='inbox'||!S.projects[id])?INBOX():S.projects[id];
const projList=()=>[INBOX(),...Object.values(S.projects).sort((a,b)=>(a.created||0)-(b.created||0))];
const rhythmFor=(pid,set=S.settings)=>{const rid=set.prRhythm[pid]||'default';return set.rhythms.find(r=>r.id===rid)||set.rhythms[0]};
const curPid=()=>{const T=S.timer,t=T.taskId&&S.tasks[T.taskId];return t?(t.projectId||'inbox'):(T.projectId||'inbox')};
const rhythm=()=>rhythmFor(curPid());
const block=()=>{const r=rhythm();return r.blocks[S.timer.idx%r.blocks.length]||r.blocks[0]};
const focusLen=pid=>{const f=rhythmFor(pid||'inbox').blocks.find(b=>b.k==='f');return f?f.m:25};

/* ---------- timer engine ---------- */
const elapsed=()=>{const T=S.timer;return(T.acc||0)+(T.status==='running'?Date.now()-T.startedAt:0)};
const remaining=()=>block().m*60000-elapsed();
function tStart(){const T=S.timer;unlockAudio();if(T.status==='running')return;const now=Date.now();
  if(T.status==='idle'){T.blockStart=now;T.acc=0;T.runs=[];playSound(S.settings.sound.start)}
  T.startedAt=now;T.status='running';saveTimer()}
/* the stretches the timer actually ran in this block, so pauses don't count as focus in the records */
function runParts(endTs){const T=S.timer,p=(T.runs||[]).map(x=>[x[0],x[1]]);if(T.status==='running')p.push([T.startedAt,Math.max(T.startedAt,endTs)]);return p.filter(x=>x[1]-x[0]>=1000)}
function tPause(){const T=S.timer;if(T.status!=='running')return;const now=Date.now();T.acc+=now-T.startedAt;T.runs=(T.runs||[]).concat([[T.startedAt,now]]);T.status='paused';saveTimer()}
function tToggle(){S.timer.status==='running'?tPause():tStart()}
function tStop(){const T=S.timer;if(T.status==='idle')return;
  if(T.mode==='watch'||block().k==='f'){const e=elapsed();if(e>=60000){logSession(T.blockStart||Date.now()-e,Date.now(),e);toast(`Logged ${fmtHM(e/60000)} of focus`)}else toast('Under a minute, so nothing was logged')}
  T.status='idle';T.acc=0;T.runs=[];playSound(S.settings.sound.stop);saveTimer()}
function tSkip(){const T=S.timer;if(T.mode==='watch')return tStop();
  if(block().k==='f'&&T.status!=='idle'){const e=elapsed();if(e>=60000)logSession(T.blockStart,Date.now(),e)}
  advance(Date.now(),false);playSound(S.settings.sound.stop)}
function advance(at,natural){const T=S.timer,r=rhythm();T.idx=(T.idx+1)%r.blocks.length;const wrapped=T.idx===0;T.acc=0;T.runs=[];
  const nb=r.blocks[T.idx]||r.blocks[0],auto=natural&&(nb.k==='f'?!!S.settings.autoStart:!!S.settings.autoBreak);
  if(auto){T.status='running';T.startedAt=at;T.blockStart=at}else T.status='idle';
  saveTimer();return wrapped}
function complete(){const T=S.timer,b=block();const end=T.startedAt+(b.m*60000-T.acc);
  if(b.k==='f')logSession(T.blockStart,end,b.m*60000);
  const wrapped=advance(end,true);
  if(T.status==='running'&&Date.now()-end>60000){T.status='idle';T.acc=0;saveTimer()}
  playSound(wrapped?S.settings.sound.end:S.settings.sound.stop);
  const nx=block();
  const go=T.status==='running';
  notify(b.k==='f'?(go?`Focus session done. Your ${nx.m}-minute ${KIND[nx.k].n.toLowerCase()} has started.`:`Focus session done. Next: ${KIND[nx.k].n.toLowerCase()} (${nx.m} min).`):(go?`${KIND[b.k].n} is over. ${nx.m} minutes of ${KIND[nx.k].n.toLowerCase()} started.`:`${KIND[b.k].n} is over. Ready for ${nx.m} minutes of focus?`))}
function liveSession(){const T=S.timer;if(T.status==='idle'||!(T.mode==='watch'||block().k==='f'))return null;const e=elapsed();if(e<1000)return null;const now=Date.now();
  return{id:'live',start:T.blockStart||now-e,end:now,parts:runParts(now),min:e/60000,taskId:T.taskId&&S.tasks[T.taskId]?T.taskId:null,projectId:curPid(),live:true}}
const allSessions=()=>{const l=liveSession(),v=Object.values(S.sessions);return l?v.concat([l]):v};
function logSession(start,end,ms){const T=S.timer;if(!start)start=end-ms;const parts=runParts(end).map(x=>[Math.round(x[0]),Math.round(Math.min(x[1],end))]);
  put('sessions',{id:'s'+Math.round(start),start:Math.round(start),end:Math.round(end),min:Math.round(ms/600)/100,parts:parts.length?parts:undefined,taskId:T.taskId&&S.tasks[T.taskId]?T.taskId:null,projectId:curPid()})}
function setTask(id){const T=S.timer,t=S.tasks[id];if(!t)return;T.taskId=id;T.projectId=t.projectId||'inbox';saveTimer()}
function setMode(m){const T=S.timer;if(T.status!=='idle'){toast('Stop the timer before switching mode');return}T.mode=m;saveTimer();toast(m==='watch'?'Stopwatch: counts up, logs when you stop':'Pomodoro: counts down through your rhythm')}

/* ---------- sound ---------- */
let AC=null;
function ac(){if(!AC){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;try{AC=new C()}catch(e){return null}}if(AC.state==='suspended')AC.resume().catch(()=>{});return AC}
function unlockAudio(){ac()}
document.addEventListener('pointerdown',()=>{if(AC&&AC.state==='suspended')AC.resume().catch(()=>{})},{passive:true});
function env(c,t,f,dur,type,vol,dest){const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(vol,.0002),t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(dest);o.start(t);o.stop(t+dur+.05)}
const SND={none:'None',tap:'Quiet tap',click:'Muted click',wood:'Wood block',chime:'Single chime',double:'Double chime',bell:'Soft bell',rise:'Rising notes',
  marimba:'Marimba',kalimba:'Kalimba',glass:'Glass ping',pop:'Bubble pop',dingdong:'Ding-dong',harp:'Harp sweep',pad:'Soft pad',fanfare:'Little fanfare',
  beep:'Digital beep',beep3:'Triple beep',tick:'Clock ticks',chirp:'Bird chirp',gong:'Temple gong',alarm:'Alarm clock'};
function sweep(c,t,f0,f1,dur,type,vol,dest){const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(vol,.0002),t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(dest);o.start(t);o.stop(t+dur+.05)}
function padTone(c,t,f,dur,vol,dest){const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(Math.max(vol,.0002),t+.5);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(dest);o.start(t);o.stop(t+dur+.05)}
let localSnd={};try{localSnd=JSON.parse(localStorage.getItem('focus-grove-snd')||'{}')}catch(e){}
function customUrl(n){const id=n.slice(3);if(n.startsWith('cs:')&&/^[\w.-]+$/.test(id))return '/_blob/'+id;if(n.startsWith('cl:'))return localSnd[id]||null;return null}
function playCustom(n,v){const u=customUrl(n);if(!u)return;try{const a=new Audio(u);a.volume=clamp(v,0,1);a.play().catch(()=>{})}catch(e){}}
function playSound(n,force){const s=S.settings.sound;if((!s.on&&!force)||!n||n==='none')return;if(/^c[sl]:/.test(n))return playCustom(n,s.vol);const c=ac();if(!c)return;const t=c.currentTime+.03,v=s.vol,d=c.destination;
  switch(n){
    case'tap':env(c,t,880,.09,'sine',.25*v,d);break;
    case'click':env(c,t,320,.06,'triangle',.4*v,d);break;
    case'wood':env(c,t,620,.13,'sine',.5*v,d);env(c,t,1240,.06,'sine',.2*v,d);break;
    case'chime':[1,2.76,5.4].forEach((m,i)=>env(c,t,660*m,1.8/(i+1),'sine',.24*v/(i+1),d));break;
    case'double':[0,.32].forEach(o=>[1,2.76].forEach((m,i)=>env(c,t+o,(o?784:660)*m,1.3/(i+1),'sine',.22*v/(i+1),d)));break;
    case'bell':[1,2,3.01,4.2].forEach((m,i)=>env(c,t,523*m,2.6/(i+1),'sine',.22*v/(i+1),d));break;
    case'rise':[523,659,784].forEach((f,i)=>env(c,t+i*.16,f,.55,'sine',.22*v,d));break;
    case'marimba':env(c,t,523,.55,'sine',.35*v,d);env(c,t,2092,.08,'sine',.12*v,d);env(c,t+.18,784,.55,'sine',.3*v,d);env(c,t+.18,3136,.08,'sine',.1*v,d);break;
    case'kalimba':[[0,659],[.14,784],[.28,988]].forEach(([o,f])=>{env(c,t+o,f,.9,'triangle',.22*v,d);env(c,t+o,f*5.4,.12,'sine',.06*v,d)});break;
    case'glass':env(c,t,1568,2.2,'sine',.18*v,d);env(c,t,3136*1.01,1.2,'sine',.07*v,d);break;
    case'pop':sweep(c,t,380,1300,.11,'sine',.4*v,d);sweep(c,t+.13,480,1600,.09,'sine',.3*v,d);break;
    case'dingdong':[1,2.76].forEach((m,i)=>{env(c,t,659*m,1.3/(i+1),'sine',.25*v/(i+1),d);env(c,t+.55,523*m,1.6/(i+1),'sine',.25*v/(i+1),d)});break;
    case'harp':[392,494,587,698,784,988,1175,1397].forEach((f,i)=>env(c,t+i*.06,f,1.2,'triangle',.13*v,d));break;
    case'pad':[261.6,329.6,392].forEach(f=>padTone(c,t,f,2.6,.12*v,d));break;
    case'fanfare':[[0,523,.16],[.16,659,.16],[.32,784,.16],[.48,1047,.6]].forEach(([o,f,l])=>env(c,t+o,f,l,'triangle',.25*v,d));break;
    case'beep':env(c,t,1000,.14,'square',.12*v,d);break;
    case'beep3':[0,.2,.4].forEach(o=>env(c,t+o,1200,.1,'square',.11*v,d));break;
    case'tick':[0,.5,1,1.5].forEach(o=>env(c,t+o,2200,.025,'square',.14*v,d));break;
    case'chirp':[0,.16,.32].forEach(o=>sweep(c,t+o,2600,4200,.09,'sine',.18*v,d));break;
    case'gong':[1,1.48,2.09,2.9].forEach((m,i)=>env(c,t,110*m,3.4/(i*.5+1),'sine',.35*v/(i+1),d));break;
    case'alarm':for(let i=0;i<8;i++)env(c,t+i*.12,i%2?1320:880,.1,'square',.1*v,d);break}}

/* background sound: generated noise or the person's own files (this device only) */
const MUSIC={off:'Off',white:'White noise',pink:'Pink noise',brown:'Brown noise',rain:'Rain',ocean:'Ocean waves',files:'My music files'};
let nz=null,allNz=[],mFiles=[],mAudio=null,mIdx=0,mTest=0,mURL=null;
function noiseBuf(c,type){const len=c.sampleRate*4,b=c.createBuffer(2,len,c.sampleRate);
  for(let ch=0;ch<2;ch++){const a=b.getChannelData(ch);let l=0,b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
    for(let i=0;i<len;i++){const w=Math.random()*2-1;
      if(type==='brown'||type==='ocean'){l=(l+.02*w)/1.02;a[i]=l*3.2}
      else if(type==='pink'||type==='rain'){b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;a[i]=(b0+b1+b2+b3+b4+b5+b6+w*.5362)*.11;b6=w*.115926}
      else a[i]=w*.35}
    const f=2000;for(let i=0;i<f;i++){const g=i/f;a[i]*=g;a[len-1-i]*=g}}
  return b}
function startMusic(type){stopMusic(true);const m=S.settings.music;
  if(type==='files'){if(!mFiles.length)return;playFile();return}
  const c=ac();if(!c)return;const src=c.createBufferSource();src.buffer=noiseBuf(c,type);src.loop=true;
  const g=c.createGain();g.gain.value=0;let node=src;const extra=[];
  if(type==='rain'){const hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=700;node.connect(hp);node=hp}
  if(type==='ocean'){const og=c.createGain();og.gain.value=.55;const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=.085;lg.gain.value=.45;lfo.connect(lg).connect(og.gain);lfo.start();extra.push(lfo);node.connect(og);node=og}
  node.connect(g).connect(c.destination);src.start();g.gain.linearRampToValueAtTime(effVol()*.6,c.currentTime+1.2);nz={type,src,g,extra};allNz.push(nz)}
function effVol(){const s=S.settings.sound;return s.on?S.settings.music.vol*s.vol:0}
function playFile(){if(!mFiles.length)return;if(!mAudio){mAudio=new Audio();mAudio.addEventListener('ended',()=>{mIdx=S.settings.music.order==='shuffle'?Math.floor(Math.random()*mFiles.length):(mIdx+1)%mFiles.length;playFile()})}
  if(mURL)URL.revokeObjectURL(mURL);mURL=URL.createObjectURL(mFiles[mIdx%mFiles.length]);mAudio.src=mURL;mAudio.volume=clamp(effVol(),0,1);mAudio.play().catch(()=>{})}
function stopMusic(now){nz=null;const list=allNz;allNz=[];for(const n of list){try{const c=ac();n.g.gain.cancelScheduledValues(c.currentTime);n.g.gain.setValueAtTime(n.g.gain.value,c.currentTime);n.g.gain.linearRampToValueAtTime(0,c.currentTime+(now?.05:.5));setTimeout(()=>{try{n.src.stop();n.extra.forEach(x=>x.stop())}catch(e){}},now?80:600)}catch(e){}}
  if(mAudio&&!mAudio.paused)mAudio.pause()}
function musicVol(){const v=effVol();if(nz&&AC){nz.g.gain.cancelScheduledValues(AC.currentTime);nz.g.gain.setTargetAtTime(v*.6,AC.currentTime,.08)}if(mAudio)mAudio.volume=clamp(v,0,1)}
function musicOn(){return nz?nz.type:(mAudio&&!mAudio.paused?'files':null)}
function musicSync(){const m=S.settings.music,T=S.timer;
  const want=m.type!=='off'&&S.settings.sound.on&&(Date.now()<mTest||(T.status==='running'&&(m.when==='both'||T.mode==='watch'||block().k==='f')));
  const cur=musicOn();
  if(want&&cur!==m.type){if(m.type==='files'&&!mFiles.length)return;startMusic(m.type)}
  else if(!want&&cur)stopMusic()}

/* ---------- notifications & desktop app ---------- */
let desk=null,deskPerm={};
function notify(msg){toast(msg);try{navigator.vibrate&&navigator.vibrate([180,90,180])}catch(e){}
  if(desk&&desk.notification&&deskPerm.notifications==='granted'){desk.notification.show({body:msg}).catch(()=>{})}
  else if(window.Notification&&Notification.permission==='granted'){try{if(navigator.serviceWorker&&navigator.serviceWorker.controller)navigator.serviceWorker.ready.then(r=>r.showNotification('Focus Grove',{body:msg,icon:'icon-192.png',badge:'icon-192.png',vibrate:[180,90,180],tag:'focus-grove'}));else new Notification('Focus Grove',{body:msg})}catch(e){}}}
function drawIcon(sz){sz=sz||256;const c=document.createElement('canvas');c.width=c.height=sz;const x=c.getContext('2d'),s=sz/256;x.scale(s,s);
  x.fillStyle='#17171b';x.beginPath();x.roundRect?x.roundRect(8,8,240,240,58):x.rect(8,8,240,240);x.fill();
  x.strokeStyle='#ffffff30';x.lineWidth=10;x.lineCap='round';x.beginPath();x.arc(128,140,92,-Math.PI/2,Math.PI*1.5);x.stroke();
  x.strokeStyle='#e8553e';x.beginPath();x.arc(128,140,92,-Math.PI/2,Math.PI*.9);x.stroke();
  x.fillStyle='#e8553e';x.beginPath();x.arc(128,144,62,0,Math.PI*2);x.fill();
  x.fillStyle='#5fae7f';x.beginPath();x.moveTo(128,96);x.lineTo(100,76);x.lineTo(118,98);x.lineTo(90,108);x.lineTo(124,106);x.lineTo(128,124);x.lineTo(132,106);x.lineTo(166,108);x.lineTo(138,98);x.lineTo(156,76);x.closePath();x.fill();
  x.fillStyle='#ffffff40';x.beginPath();x.ellipse(106,128,12,20,-.5,0,Math.PI*2);x.fill();
  return c.toDataURL('image/png')}
async function initDesktop(){
  try{desk=window.claude&&claude.use?await claude.use('desktop'):null}catch(e){desk=null}
  if(!desk)return;
  const btn=$('#instBtn');
  const offer=st=>{if(st==='available'){btn.hidden=false;btn.lastChild.textContent='Install app';btn.onclick=()=>desk.install.request().then(offer).catch(console.error)}
    else if(st==='installed'&&desk.install.open&&!desk.window){btn.hidden=false;btn.lastChild.textContent='Open app';btn.onclick=()=>desk.install.open().catch(console.error)}
    else if(st!=='cancelled')btn.hidden=true};
  try{if(desk.install)offer(await desk.install.state())}catch(e){}
  if(desk.window){btn.hidden=true;
    desk.app.dock.setIcon(drawIcon()).catch(()=>{});
    try{deskPerm=await desk.permissions.state()}catch(e){deskPerm={}}
    if(deskPerm['menu-bar']==='granted')setupTray();
    if(deskPerm.shortcuts==='granted')setupShortcut()}
}
function setupTray(){if(!desk||!desk.tray)return;desk.tray.set({icon:drawIcon(64),iconIsTemplate:false,toolTip:'Focus timer',
  menu:[{label:'Start / Pause',click:()=>tToggle()},{label:'Skip block',click:()=>tSkip()},{label:'Stop',click:()=>tStop()},{type:'separator'},{label:'Show window',click:()=>desk.window.show()}]}).catch(console.error)}
function setupShortcut(){if(!desk||!desk.globalShortcut)return;desk.globalShortcut.register('Alt+Shift+P',()=>tToggle()).catch(console.error)}
async function askDesk(name){if(!desk||!desk.permissions)return;try{deskPerm=await desk.permissions.request([name]);if(deskPerm[name]==='granted'){if(name==='menu-bar')setupTray();if(name==='shortcuts')setupShortcut();toast('Turned on')}else if(deskPerm[name]==='denied'){toast('Permission was refused. Use “Manage permissions” to change it.')}}catch(e){toast('That needs the window to be in front. Try again.')}renderSettings()}
function placeWin(mini){if(!desk||!desk.window)return;desk.window.place(mini?(S.settings.miniStyle==='analog'?{anchor:'top_right',margin:24,width:380,height:440}:S.settings.miniStyle==='flip'?{anchor:'top_right',margin:24,width:480,height:340}:S.settings.miniStyle==='simple'?{anchor:'top_right',margin:24,width:340,height:(typeof aMenu!=='undefined'&&aMenu)?620:190}:{anchor:'top_right',margin:24,width:400,height:(typeof aMenu!=='undefined'&&aMenu)?540:270}):{anchor:'center',width:1200,height:800}).catch(()=>{})}

/* ---------- toast ---------- */
let tT;function toast(msg,act,fn){const el=$('#toast');el.innerHTML=`<span>${esc(msg)}</span>`+(act?`<button class="btn sm pri" id="tAct">${esc(act)}</button>`:'');el.hidden=false;
  if(act)$('#tAct').onclick=()=>{fn();el.hidden=true};clearTimeout(tT);tT=setTimeout(()=>el.hidden=true,act?7000:4000)}
