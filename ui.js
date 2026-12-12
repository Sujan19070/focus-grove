'use strict';
/* ---------- UI state ---------- */
const U={list:'today',q:'',edit:null,showDone:true,newEst:1,formPid:null,formColor:PALETTE[1],pdelArm:false,
  stTab:'over',fp:'d',fo:0,tp:'d',to:0,dp:'d',do_:0,rp:0,ftp:'d',fto:0,showTasks:false,gm:0,hm:0,
  setPage:'timer',setPid:'inbox',selBlk:-1,resetArm:false,side:false,pop:false};
const LISTS=[{id:'today',n:'Today',ic:'sun',c:'#5fc48a'},{id:'tomorrow',n:'Tomorrow',ic:'sunset',c:'#f08a3c'},{id:'week',n:'This Week',ic:'cal',c:'#9a7cf0'},{id:'planned',n:'Planned',ic:'cal2',c:'#4aa3f5'},{id:'done',n:'Completed',ic:'check',c:'#9aa0a8'},{id:'inbox',n:'Tasks',ic:'inbox',c:'#4a8af5'}];
const DATE_LISTS=['today','tomorrow','week','planned','done'];
const listName=l=>{const x=LISTS.find(x=>x.id===l);return x?x.n:(S.projects[l]?S.projects[l].name:'Tasks')};

/* ---------- aggregates ---------- */
let AG=null;
function G(){if(AG)return AG;const a={min:{},n:{},proj:{},tmin:{},tn:{},done:{},total:0};
  for(const s of allSessions()){const k=dkey(s.start),p=s.projectId||'inbox',m=+s.min||0;
    a.min[k]=(a.min[k]||0)+m;if(m>=1&&!s.live)a.n[k]=(a.n[k]||0)+1;const pp=a.proj[k]||(a.proj[k]={});pp[p]=(pp[p]||0)+m;
    if(s.taskId){a.tmin[s.taskId]=(a.tmin[s.taskId]||0)+m;if(m>=1&&!s.live)a.tn[s.taskId]=(a.tn[s.taskId]||0)+1}a.total+=m}
  for(const t of Object.values(S.tasks))if(t.done&&t.doneAt){const k=dkey(t.doneAt);a.done[k]=(a.done[k]||0)+1}
  return AG=a}
const sumRange=(map,a,b)=>{let s=0;for(const k in map)if(k>=a&&k<=b)s+=map[k];return s};
function streak(a){let k=today();if(!a.min[k])k=addDays(k,-1);let n=0;while(a.min[k]){n++;k=addDays(k,-1)}return n}

/* ---------- list membership ---------- */
function inList(t,l){const td=today();switch(l){
  case'today':return!!t.due&&t.due<=td;case'tomorrow':return t.due===addDays(td,1);
  case'week':return!!t.due&&t.due<=addDays(weekStart(td),6);case'planned':return!!t.due;
  case'done':return true;case'inbox':return(t.projectId||'inbox')==='inbox';default:return t.projectId===l}}
function doneIn(t,l){const td=today(),k=t.doneAt?dkey(t.doneAt):'';switch(l){
  case'today':return k===td;case'week':return k>=weekStart(td);case'tomorrow':case'planned':return false;
  case'inbox':return(t.projectId||'inbox')==='inbox';default:return t.projectId===l}}
function listStats(l){const a=G();let min=0,n=0;for(const t of Object.values(S.tasks)){if(l==='done'?!(t.done||t.skipped):(!isOpen(t)||!inList(t,l)))continue;n++;if(isOpen(t))min+=Math.max((t.est||0)-(a.tn[t.id]||0),0)*focusLen(t.projectId)}return{min,n}}

/* ---------- render loop ---------- */
let rq=false,rqLiveOnly=true;
// live=true: the per-minute refresh while the timer runs; it leaves Settings alone so open pickers and fields aren't disturbed
function renderAll(live){AG=null;if(!live)rqLiveOnly=false;if(rq)return;rq=true;requestAnimationFrame(()=>{rq=false;
  try{renderSide();renderMain();renderClock(true);
    if(!$('#tv').hidden)renderTV();if(!$('#mini').hidden)renderMini();if(!$('#stats').hidden)renderStats();
    if(!rqLiveOnly&&!(window.__pickT&&Date.now()<window.__pickT)&&!$('#settings').hidden&&!$('#settings').contains(document.activeElement))renderSettings();rqLiveOnly=true;if(U.edit||!$('#detail').hidden)renderDetail()}catch(e){console.error(e)}})}

/* ---------- sidebar ---------- */
function renderSide(){if(document.activeElement&&document.activeElement.closest('#side .pform'))return;
  let h=LISTS.map(x=>{const st=listStats(x.id);return `<button class="nav${U.list===x.id&&!U.q?' on':''}" data-l="${x.id}"><svg class="i" style="color:${x.c}"><use href="#i-${x.ic}"/></svg><span class="n">${x.n}</span>${x.id!=='done'?`<small>${fmtHM(st.min)}</small>`:''}<small>${st.n||''}</small></button>`}).join('');
  const ps=Object.values(S.projects).sort((a,b)=>(a.created||0)-(b.created||0));
  if(ps.length)h+=`<div class="sh">Projects</div>`+ps.map(p=>U.formPid===p.id?pform(p):`<div class="nav${U.list===p.id&&!U.q?' on':''}" data-l="${esc(p.id)}" role="button" tabindex="0"><span class="dot" style="background:${esc(p.color)}"></span><span class="n">${esc(p.name)}</span><small>${fmtHM(listStats(p.id).min)}</small><small>${listStats(p.id).n||''}</small><button class="ed" data-pe="${esc(p.id)}" aria-label="Edit project">${icon('edit')}</button></div>`).join('');
  $('#navs').innerHTML=h;
  $('#addp').innerHTML=U.formPid==='new'?pform(null):`<button class="nav" data-pe="new">${icon('plus')}<span class="n">Add Project</span></button>`}
function pform(p){const c=p?p.color:U.formColor;return `<form class="pform" data-pid="${p?esc(p.id):'new'}"><input class="inp" name="n" placeholder="Project name" value="${p?esc(p.name):''}" maxlength="60" required aria-label="Project name"><div class="sw">${PALETTE.map(x=>`<button type="button" data-c="${x}" class="${c===x?'on':''}" style="background:${x}" aria-label="Colour"></button>`).join('')}</div><div style="display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap">${p?`<button type="button" class="btn sm" data-pa="del">${U.pdelArm?'Confirm delete':'Delete'}</button>`:''}<button type="button" class="btn sm" data-pa="cancel">Cancel</button><button class="btn sm pri">Save</button></div></form>`}
$('#side').addEventListener('click',e=>{
  const pe=e.target.closest('[data-pe]');if(pe){e.stopPropagation();U.formPid=pe.dataset.pe;U.pdelArm=false;U.formColor=pe.dataset.pe==='new'?PALETTE[(Object.keys(S.projects).length+1)%PALETTE.length]:projOf(pe.dataset.pe).color;renderSide();const i=$('#side .pform input');i&&i.focus();return}
  const sw=e.target.closest('.sw button');if(sw){U.formColor=sw.dataset.c;$$('.sw button',sw.parentNode).forEach(b=>b.classList.toggle('on',b===sw));return}
  const pa=e.target.closest('[data-pa]');if(pa){const f=pa.closest('form'),id=f.dataset.pid;
    if(pa.dataset.pa==='cancel'){U.formPid=null;document.activeElement.blur();renderSide();return}
    if(pa.dataset.pa==='del'){if(!U.pdelArm){U.pdelArm=true;pa.textContent='Confirm delete';return}
      for(const t of Object.values(S.tasks))if(t.projectId===id)put('tasks',Object.assign({},t,{projectId:'inbox'}));
      del('projects',id);if(U.list===id)U.list='today';U.formPid=null;document.activeElement.blur();toast('Project deleted. Its tasks moved to Tasks.');return}}
  const n=e.target.closest('[data-l]');if(n&&!e.target.closest('form')){U.list=n.dataset.l;U.q='';$('#q').value='';if(U.edit)closeDetail();U.side=false;$('#side').classList.remove('open');renderAll()}});
$('#side').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('div[data-l]'))e.target.click()});
$('#side').addEventListener('submit',e=>{e.preventDefault();const f=e.target,n=f.n.value.trim();if(!n)return;const id=f.dataset.pid;
  const p=id==='new'?{id:'p'+uid(),name:n,color:U.formColor,created:Date.now()}:Object.assign({},S.projects[id],{name:n,color:U.formColor});
  U.formPid=null;document.activeElement.blur();put('projects',p);if(id==='new'){U.list=p.id;renderAll()}});
$('#q').addEventListener('input',e=>{U.q=e.target.value.trim();renderAll()});
$('#menuBtn').onclick=()=>{$('#side').classList.toggle('open')};

/* ---------- task list ---------- */
function defaultDue(l){const td=today();return l==='tomorrow'?addDays(td,1):['today','week','planned'].includes(l)?td:null}
function renderEst(){const n=U.newEst;$('#estPick').innerHTML=[1,2,3,4,5].map(i=>`<button type="button" data-e="${i}" class="${i<=n?'on':''}" aria-label="${i} pomodoro${i>1?'s':''}">${icon('tomato')}</button>`).join('')+`<button type="button" class="cnt" data-e="more" title="More pomodoros">${n>5?'×'+n:'›'}</button>`}
$('#estPick').addEventListener('click',e=>{const b=e.target.closest('[data-e]');if(!b)return;const v=b.dataset.e;U.newEst=v==='more'?(U.newEst<5?6:U.newEst>=20?1:U.newEst+1):(U.newEst===+v?0:+v);renderEst()});
$('#addDue').addEventListener('change',e=>{$('#addDate').hidden=e.target.value!=='pick';if(e.target.value==='pick'){$('#addDate').value=today();$('#addDate').focus()}});
$('#addF').addEventListener('submit',e=>{e.preventDefault();const v=$('#addIn').value.trim();if(!v)return;const l=U.list,td=today(),sel=$('#addDue').value;
  const due=sel==='auto'?defaultDue(l):sel==='none'?null:sel==='today'?td:sel==='tomorrow'?addDays(td,1):($('#addDate').value||null);
  const pid=DATE_LISTS.includes(l)||l==='inbox'?'inbox':l;
  put('tasks',{id:'t'+uid(),title:v.slice(0,200),projectId:pid,due,est:U.newEst,done:false,doneAt:null,created:Date.now(),note:''});
  $('#addIn').value='';if(U.q){U.q='';$('#q').value=''}
  if(l==='done'){U.list=due?'today':'inbox';renderAll()}});

function dueLabel(t){const td=today();if(t.skipped)return 'Missed · '+(t.due?fmtShort(t.due):'');if(t.done)return t.doneAt?(dkey(t.doneAt)===td?'Today':fmtShort(dkey(t.doneAt))):'';if(!t.due)return'';return t.due===td?'Today':t.due===addDays(td,1)?'Tomorrow':t.due===addDays(td,-1)?'Yesterday':fmtShort(t.due)}
function taskRow(t,a){const n=a.tn[t.id]||0,p=projOf(t.projectId),late=isOpen(t)&&t.due&&t.due<today();
  const tom=t.est?`<span>${icon('tomato')}${n}/${t.est}</span>`:(n?`<span>${icon('tomato')}${n}</span>`:'');
  const showP=U.q||DATE_LISTS.includes(U.list),subs=t.subs||[],pc=[null,'#4a8af5','#e0a030','#e8553e'][t.prio|0];
  return `<div class="task${t.done||t.skipped?' done':''}${t.skipped?' missed':''}${S.timer.taskId===t.id?' cur':''}${U.edit===t.id?' sel':''}" data-id="${esc(t.id)}"${pc?` style="--pc:${pc}"`:''}><button class="chk" data-a="done" aria-label="${t.done?'Mark as not done':t.skipped?'Missed: mark as done':'Complete task'}" title="${t.skipped?'Missed. Tick if you did it after all':''}">${t.done?icon('tick'):''}</button>${!isOpen(t)?'':`<button class="playb" data-a="play" aria-label="Start focus on this task">${icon('play')}</button>`}<div class="tt" data-a="edit" role="button" tabindex="0"><div class="tn">${t.repeat?`<span class="rpt" title="${esc(repeatLabel(t.repeat))}">${icon('repeat')}</span>`:''}${esc(t.title)}</div><div class="tm">${tom}${showP?`<span class="pj"><i style="background:${esc(p.color)}"></i>${esc(p.name)}</span>`:''}${a.tmin[t.id]?`<span class="pj">${fmtHM(a.tmin[t.id])}</span>`:''}${subs.length?`<span class="pj">${icon('check')}${subs.filter(s=>s.done).length}/${subs.length}</span>`:''}${t.remind&&!t.done?`<span class="pj">${icon('bell')}${esc(t.remind)}</span>`:''}${(t.tags||[]).map(g=>`<span class="pj tg">#${esc(g)}</span>`).join('')}${t.note?`<span class="pj">${icon('edit')}note</span>`:''}</div></div>${pc?`<span class="pflag" style="color:${pc}">${icon('flag')}</span>`:''}<span class="due${late?' late':''}">${esc(dueLabel(t))}</span></div>`}
function renderMain(){
  const l=U.list,td=today(),a=G();const name=U.q?`Search: “${U.q}”`:listName(l);
  $('#lTitle').textContent=name;$('#addIn').placeholder=`Add a task to “${DATE_LISTS.includes(l)?'Tasks':listName(l)}”, press Enter to save`;
  let open,done;const all=Object.values(S.tasks);
  if(U.q){const q=U.q.toLowerCase();const f=all.filter(t=>q.startsWith('#')?(t.tags||[]).some(g=>g.toLowerCase()===q.slice(1)):(t.title||'').toLowerCase().includes(q)||(t.note||'').toLowerCase().includes(q)||(t.tags||[]).some(g=>g.toLowerCase().includes(q)));open=f.filter(isOpen);done=f.filter(t=>!isOpen(t))}
  else if(l==='done'){open=[];done=all.filter(t=>t.done||t.skipped)}
  else{open=all.filter(t=>isOpen(t)&&inList(t,l));done=all.filter(t=>t.done&&doneIn(t,l))}
  open.sort((x,y)=>(x.due||'9999').localeCompare(y.due||'9999')||((y.prio|0)-(x.prio|0))||(x.created||0)-(y.created||0));done.sort((x,y)=>(y.doneAt||y.skippedAt||0)-(x.doneAt||x.skippedAt||0));
  const est=open.reduce((s,t)=>s+Math.max((t.est||0)-(a.tn[t.id]||0),0)*focusLen(t.projectId),0);
  const scope=new Set([...open,...done].map(t=>t.id));let el=0;
  if(['today','week','tomorrow','planned','done'].includes(l)&&!U.q)el=a.min[td]||0;else for(const s of allSessions())if(s.taskId&&scope.has(s.taskId)&&dkey(s.start)===td)el+=s.min;
  $('#strip').innerHTML=`<div><div class="big">${bigHM(est)}</div><span>Estimated Time</span></div><div><div class="big">${open.length}</div><span>Tasks to be Completed</span></div><div><div class="big">${bigHM(el)}</div><span>Elapsed Time${l==='today'||DATE_LISTS.includes(l)?' Today':''}</span></div><div><div class="big">${done.filter(t=>t.done).length}</div><span>Completed Tasks${done.some(t=>t.skipped)?` · ${done.filter(t=>t.skipped).length} missed`:''}</span></div>`;
  let h='';
  if(l!=='done'||U.q){h+=`<div class="sec">Tasks <small>· ${fmtHM(est)}</small></div>`;
    h+=open.length?open.map(t=>taskRow(t,a)).join(''):`<div class="empty">${icon('tomato')}${U.q?'No open tasks match.':'Nothing here yet. Add a task above, or just press the play button below to focus.'}</div>`;
    if(done.length){h+=`<button class="toggle-done" data-a="tdone">${U.showDone?'Hide':'Show'} Completed Tasks ${icon(U.showDone?'chevd':'chevr')}</button>`;
      if(U.showDone)h+=`<div class="sec">Completed <small>· ${done.length}</small></div>`+done.map(t=>taskRow(t,a)).join('')}}
  else{if(!done.length)h=`<div class="empty">${icon('check')}Completed tasks show up here.</div>`;
    else{let last='';for(const t of done){const k=(t.doneAt||t.skippedAt)?dkey(t.doneAt||t.skippedAt):'';if(k!==last){h+=`<div class="sec" style="margin-top:14px">${k===td?'Today':k?fmtShort(k)+' '+k.slice(0,4):'Earlier'}</div>`;last=k}h+=taskRow(t,a)}}}
  $('#lists').innerHTML=h}
$('#lists').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a==='tdone'){U.showDone=!U.showDone;renderMain();return}
  const row=b.closest('[data-id]'),id=row&&row.dataset.id,t=id&&S.tasks[id];if(!t)return;
  if(a==='done'){setDone(id,!t.done)}
  else if(a==='play'){const T=S.timer;if(T.taskId!==id||T.status==='idle'){setTask(id);if(T.status==='idle')tStart()}openTV()}
  else if(a==='edit'){U.edit===id?closeDetail():openDetail(id)}});
$('#lists').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('.tt'))e.target.click()});

/* ---------- live clock everywhere ---------- */
let lastTick=-1;
function clockInfo(){const T=S.timer,b=block(),w=T.mode==='watch';const e=elapsed();
  return{txt:w?fmtClock(e,true):fmtClock(remaining()),prog:w?(e%3600000)/3600000:clamp(e/(b.m*60000),0,1),b,w,e}}
function renderClock(force){const T=S.timer,c=clockInfo(),run=T.status==='running';
  const tv=$('#tvTime');if(tv.textContent!==c.txt)tv.textContent=c.txt;
  const step=Math.floor(c.prog*72);if(force||step!==lastTick){lastTick=step;$$('#ring line:not(#needle)').forEach((l,i)=>l.classList.toggle('p',i<step))}
  const nd=$('#needle');if(nd){nd.setAttribute('transform',`rotate(${(c.prog*360).toFixed(2)} 200 200)`);nd.style.stroke=c.w?'#fff':KIND[c.b.k].c}
  const mins=c.w?Math.floor(c.e/60000):Math.ceil(Math.max(0,remaining())/60000);
  $('#dNum').textContent=T.status==='idle'&&!c.w?c.b.m:mins;
  $('#dock').classList.toggle('run',run);
  const ic=run?'pause':'play';const u=$('#dPP use');if(u.getAttribute('href')!=='#i-'+ic)u.setAttribute('href','#i-'+ic);
  const mt=$('#mTime');if(mt&&mt.textContent!==c.txt){mt.textContent=c.txt;mt.classList.toggle('long',c.txt.length>5)}
  if(!$('#mini').hidden){if(S.settings.miniStyle==='analog')updAnalog(c,force);else if(S.settings.miniStyle==='flip')updFlip(c,false);else if(S.settings.miniStyle==='simple')updSimple(c)}const mp=$('#mPlay use');if(mp&&mp.getAttribute('href')!=='#i-'+ic)mp.setAttribute('href','#i-'+ic);
  const title=run||T.status==='paused'?`${c.txt} · ${c.w?'Stopwatch':KIND[c.b.k].n}`:'Focus Grove';if(document.title!==title)document.title=title;
  if(force){const t=T.taskId&&S.tasks[T.taskId];$('#dName').innerHTML=`${esc(t?t.title:projOf(curPid()).name)}<small>${c.w?'Stopwatch':KIND[c.b.k].n}${T.status==='paused'?' · paused':''}</small>`}}
let liveMin=-1;
function tick(){checkReminders();if(lastRoll!==today())rollRepeats();const T=S.timer;if(T.status==='running'&&T.mode==='pomo'&&remaining()<=0)complete();if(T.status==='running'){const lm=Math.floor(elapsed()/60000);if(lm!==liveMin){liveMin=lm;renderAll(true)}}renderClock(false);musicSync()}

/* ---------- scenes ---------- */
function rng(seed){let r=seed;return()=>(r=(r*16807)%2147483647)/2147483647}
function sceneSVG(name){const W=1600,H=1000;let body='',bg='#0a1311';const rnd=rng(11);
  if(name==='forest'){const cols=['#0f3a33','#12463c','#185446','#0d2f2b','#1f6b55','#0b2622','#14503f'];
    for(let f=0;f<24;f++){const x=rnd()*W*1.1-80,y=rnd()*H*1.1-60,ang=rnd()*360,len=280+rnd()*440,c=cols[f%cols.length],op=(.35+rnd()*.55).toFixed(2),e=(rnd()-.5)*len*.35;let lv='';const n=Math.floor(len/15);
      for(let i=1;i<n;i++){const t=i/n,px=(t*len).toFixed(1),py=(e*t*t).toFixed(1),L=(1-t)*36+7;for(const s of[-1,1])lv+=`<ellipse rx="${(L/2).toFixed(1)}" ry="${(L/6.5).toFixed(1)}" transform="translate(${px} ${py}) rotate(${s*58}) translate(${(L/2).toFixed(1)} 0)"/>`}
      body+=`<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${ang.toFixed(0)})" fill="${c}" opacity="${op}"><path d="M0 0Q${len/2} 0 ${len} ${e.toFixed(1)}" stroke="${c}" stroke-width="3" fill="none"/>${lv}</g>`}}
  else if(name==='night'){bg='#0b1020';for(let i=0;i<220;i++)body+=`<circle cx="${(rnd()*W).toFixed(0)}" cy="${(rnd()*H).toFixed(0)}" r="${(rnd()*1.6+.3).toFixed(1)}" fill="#fff" opacity="${(rnd()*.7+.1).toFixed(2)}"/>`;body+=`<circle cx="1220" cy="230" r="70" fill="#f4ecd0" opacity=".85"/><circle cx="1250" cy="210" r="64" fill="#0b1020"/><path d="M0 820Q300 700 600 800T1200 780T1600 760V1000H0Z" fill="#070a14"/>`}
  else if(name==='ember'){bg='#160b08';body+=`<defs><radialGradient id="eg" cx="50%" cy="85%" r="70%"><stop offset="0" stop-color="#e8553e" stop-opacity=".55"/><stop offset=".5" stop-color="#7a2414" stop-opacity=".35"/><stop offset="1" stop-color="#160b08" stop-opacity="0"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#eg)"/>`;for(let i=0;i<70;i++)body+=`<circle cx="${(rnd()*W).toFixed(0)}" cy="${(300+rnd()*700).toFixed(0)}" r="${(rnd()*2.4+.6).toFixed(1)}" fill="#ffb36b" opacity="${(rnd()*.6+.1).toFixed(2)}"/>`}
  else if(name==='ocean'){bg='#061722';for(let i=0;i<9;i++){const y=420+i*70,a=20+i*6;body+=`<path d="M0 ${y}${Array.from({length:9},(_,j)=>` Q${j*200+100} ${y+(j%2?a:-a)} ${(j+1)*200} ${y}`).join('')}V1000H0Z" fill="#0d3a4f" opacity="${(.18+i*.07).toFixed(2)}"/>`}}
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="vg" cx="50%" cy="50%" r="72%"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient></defs><rect width="${W}" height="${H}" fill="${name==='plain'?'#121215':bg}"/>${name==='plain'?'':body}<rect width="${W}" height="${H}" fill="url(#vg)"/><rect width="${W}" height="${H}" fill="#000" opacity=".28"/></svg>`}

/* backgrounds: scenes, gradients, colours and your own images */
const GRADS=['linear-gradient(135deg,#1e3c72,#2a5298)','linear-gradient(135deg,#42275a,#734b6d)','linear-gradient(135deg,#0f2027,#2c5364)','linear-gradient(135deg,#3a1c71,#d76d77,#ffaf7b)','linear-gradient(135deg,#134e5e,#71b280)','linear-gradient(135deg,#232526,#414345)','linear-gradient(160deg,#ff512f,#dd2476)','linear-gradient(135deg,#000428,#004e92)'];
const COLS=['#000000','#111114','#1d1d21','#2b2b2b','#1b2a24','#2a1b1b','#1b2233','#e9e4da'];
const SCENE_PREV={forest:'radial-gradient(circle at 40% 40%,#1f6b55,#0a1311 72%)',night:'radial-gradient(circle at 74% 28%,#f4ecd0 0 7%,#0b1020 8%)',ember:'radial-gradient(circle at 50% 110%,#e8553e,#160b08 72%)',ocean:'linear-gradient(#061722,#0d3a4f)',plain:'#121215'};
let localImgs={};try{localImgs=JSON.parse(localStorage.getItem('focus-grove-imgs')||'{}')}catch(e){}
const okId=id=>/^[\w.-]+$/.test(id||'');
function bgStyle(key){const[t,v]=[key.slice(0,key.indexOf(':')),key.slice(key.indexOf(':')+1)];
  if(t==='grad')return GRADS[+v]||GRADS[0];if(t==='col')return /^#[0-9a-f]{6}$/i.test(v)?v:'#111114';
  if(t==='img'&&okId(v))return `#000 url('/_blob/${v}') center/cover no-repeat`;
  if(t==='loc'&&localImgs[v])return `#000 url('${localImgs[v]}') center/cover no-repeat`;
  if(t==='scene')return SCENE_PREV[v]||SCENE_PREV.plain;return '#111114'}
const bgCache={};
function paintBg(el,key,dim,slot,full){if(!el)return;const sig=key+'|'+dim;if(bgCache[slot]===sig)return;bgCache[slot]=sig;
  const sc=key.startsWith('scene:')&&full;el.style.background=sc?'':bgStyle(key);
  el.innerHTML=(sc?sceneSVG(key.slice(6)):'')+(dim>0?`<div style="position:absolute;inset:0;background:#000;opacity:${dim}"></div>`:'')}
const fullBg=()=>S.settings.bgFull||'scene:forest';
function applyScene(){paintBg($('#scene'),fullBg(),S.settings.bgFullDim||0,'full',true);paintBg($('#dockScene'),fullBg(),0,'dock',true);paintBg($('#miniBg'),S.settings.bgMini||'col:#111114',S.settings.bgMiniDim||0,'mini',true)}
async function shrinkImg(file){const bm=await createImageBitmap(file);const k=Math.min(1,1920/Math.max(bm.width,bm.height));const cv=document.createElement('canvas');cv.width=Math.round(bm.width*k);cv.height=Math.round(bm.height*k);cv.getContext('2d').drawImage(bm,0,0,cv.width,cv.height);return new Promise(r=>cv.toBlob(r,'image/jpeg',.86))}
async function addBgImage(file,target){if(!file||!/^image\//.test(file.type)){toast('Pick an image file');return}toast('Adding image…');
  let blob;try{blob=await shrinkImg(file)}catch(e){toast('That image could not be read');return}
  let assets=null;try{assets=window.claude&&claude.use?await claude.use('assets'):null}catch(e){}
  let key;
  if(assets){try{const r=await assets.upload(blob);key='img:'+r.id;S.settings.bgImages=[...S.settings.bgImages,r.id]}catch(e){console.error(e);assets=null}}
  if(!assets){const url=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(blob)});const id=uid();localImgs[id]=url;try{localStorage.setItem('focus-grove-imgs',JSON.stringify(localImgs))}catch(e){delete localImgs[id];toast('Not enough space on this device for that image');return}key='loc:'+id;toast('Image saved on this device only')}
  else toast('Background set. It syncs to your other devices.');
  S.settings[target==='full'?'bgFull':'bgMini']=key;saveSettings();applyScene();renderSettings()}
async function removeBgImage(key){const[t,id]=[key.slice(0,3),key.slice(4)];
  if(t==='img'){S.settings.bgImages=S.settings.bgImages.filter(x=>x!==id);try{const a=await claude.use('assets');a&&a.delete(id).catch(()=>{})}catch(e){}}
  else{delete localImgs[id];try{localStorage.setItem('focus-grove-imgs',JSON.stringify(localImgs))}catch(e){}}
  if(S.settings.bgFull===key)S.settings.bgFull='scene:forest';if(S.settings.bgMini===key)S.settings.bgMini='col:#111114';
  saveSettings();applyScene();renderSettings();toast('Image removed')}

/* ---------- full timer view ---------- */
function buildRing(){let h='';for(let i=0;i<72;i++)h+=`<line x1="200" y1="12" x2="200" y2="30" transform="rotate(${i*5} 200 200)"/>`;$('#ring').innerHTML=h+`<line id="needle" x1="200" y1="4" x2="200" y2="66"/>`}
function openTV(){closeOv('mini');showOv('tv');renderTV();renderClock(true)}
function renderTV(){const T=S.timer,a=G(),c=clockInfo(),t=T.taskId&&S.tasks[T.taskId];
  $('#tcard').innerHTML=t?`<button class="chk" data-t="tdone" aria-label="Complete task">${t.done?icon('tick'):''}</button><div class="tt" data-t="side" role="button" tabindex="0"><div class="tn">${esc(t.title)}</div><div class="tm"><span>${icon('tomato')}${a.tn[t.id]||0}${t.est?'/'+t.est:''}</span></div></div><button class="ib" data-t="untask" aria-label="Clear task">${icon('x')}</button>`
    :`<div class="tt" data-t="side" role="button" tabindex="0"><div class="tn">${esc(projOf(curPid()).name)}</div><div class="tm" style="color:#ffffffa0">No task picked. Choose one to track it.</div></div><button class="ib" data-t="side" aria-label="Choose task">${icon('chevd')}</button>`;
  const r=rhythm(),fi=r.blocks.slice(0,T.idx%r.blocks.length+1).filter(b=>b.k==='f').length,fc=r.blocks.filter(b=>b.k==='f').length;
  $('#tvLabel').textContent=c.w?'Stopwatch · logs when you stop':c.b.k==='f'?`Focus ${fi} of ${fc}`:`${KIND[c.b.k].n} · ${c.b.m} min`;
  const st=T.status;let b='';
  if(st==='idle')b=`<button class="pillb" data-t="start">${c.w?'Start':c.b.k==='f'?'Start':'Start break'}</button>`+(c.w?'':`<button class="ib" data-t="skip" title="Skip block (S)" aria-label="Skip block">${icon('skip')}</button>`);
  else if(st==='running')b=`<button class="pillb" data-t="pause">Pause</button>`+(c.w?`<button class="ib" data-t="stop" aria-label="Stop and log">${icon('stop')}</button>`:`<button class="ib" data-t="skip" title="Skip block (S)" aria-label="Skip block">${icon('skip')}</button>`);
  else b=`<button class="pillb fill" data-t="start">Continue</button><button class="pillb" data-t="stop">Stop</button>`;
  $('#tvBtns').innerHTML=b;
  $('#modeBtn').lastChild.textContent=c.w?'Stopwatch':'Timer Mode';$('#modeBtn').classList.toggle('on',c.w);
  {const on=S.settings.sound.on,mb=$('#muteBtn');mb.classList.toggle('on',!on);mb.querySelector('use').setAttribute('href','#i-'+(on?'vol':'mute'));mb.lastChild.textContent=on?'Sound On':'Muted'}$('#noiseBtn').classList.toggle('on',S.settings.music.type!=='off');$('#noiseBtn').lastChild.textContent=S.settings.music.type==='off'?'White Noise':MUSIC[S.settings.music.type];
  if(U.pop)syncPop();if(U.side)renderTVSide();$('#tvSide').classList.toggle('open',U.side);$('#noisePop').hidden=!U.pop}
function syncPop(){const p=$('#noisePop');if(!p.firstChild){renderPop();return}const m=S.settings.music;
  $$('.opt',p).forEach(o=>o.classList.toggle('on',o.dataset.v===m.type));const sl=$('[data-t=nvol]',p);if(sl&&document.activeElement!==sl)sl.value=m.vol;
  const ms=$('[data-t=mute]',p);if(ms)ms.classList.toggle('on',!S.settings.sound.on)}
function renderPop(){const m=S.settings.music;$('#noisePop').innerHTML=`<div class="lab">BACKGROUND SOUND</div>`+Object.entries(MUSIC).map(([k,v])=>`<button class="opt${m.type===k?' on':''}" data-t="nz" data-v="${k}">${v}${k==='files'?`<small>${mFiles.length?mFiles.length+' files':'choose in Settings'}</small>`:''}</button>`).join('')+`<div class="lab">VOLUME</div><div style="display:flex;padding:0 8px 6px"><input type="range" min="0" max="1" step="0.01" value="${m.vol}" data-t="nvol" aria-label="Volume" style="max-width:none"></div><button class="opt${S.settings.sound.on?'':' on'}" data-t="mute">${icon(S.settings.sound.on?'vol':'mute')}${S.settings.sound.on?'Mute all sound':'Sound is muted. Tap to unmute'}</button><div class="d" style="padding:0 8px 4px">Plays while the timer runs (${m.when==='both'?'focus and breaks':'focus only'}).</div>`}
function renderTVSide(){const a=G(),td=today();const open=Object.values(S.tasks).filter(isOpen).sort((x,y)=>((x.due&&x.due<=td)?0:1)-((y.due&&y.due<=td)?0:1)||(x.due||'9999').localeCompare(y.due||'9999'));
  $('#tvSide').innerHTML=`<h3>Pick a task<span class="sp"></span><button class="ib" data-t="side" aria-label="Close">${icon('x')}</button></h3>`+(open.length?open.slice(0,60).map(t=>`<button class="pick${S.timer.taskId===t.id?' on':''}" data-t="pick" data-id="${esc(t.id)}"><span class="pj"><i style="background:${esc(projOf(t.projectId).color)}"></i></span><span class="tn">${esc(t.title)}</span><small style="color:var(--tom)">${a.tn[t.id]||0}${t.est?'/'+t.est:''}</small></button>`).join(''):`<p class="d">No open tasks. Add them in the task list.</p>`)+
  `<div class="lab">OR FOCUS ON A PROJECT</div>`+projList().map(p=>`<button class="pick${!S.timer.taskId&&curPid()===p.id?' on':''}" data-t="pproj" data-id="${esc(p.id)}"><span class="pj"><i style="background:${esc(p.color)}"></i></span><span class="tn">${esc(p.name)}</span></button>`).join('')}
$('#tv').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b){if(U.pop&&!e.target.closest('#noisePop')){U.pop=false;renderTV()}return}const a=b.dataset.t,T=S.timer;
  if(a!=='noise'&&a!=='nz'&&a!=='nvol'&&a!=='mute'&&U.pop){U.pop=false;$('#noisePop').hidden=true}
  switch(a){case'close':closeOv('tv');break;case'mini':openMini();break;case'start':tStart();break;case'pause':tPause();break;case'stop':tStop();break;case'skip':tSkip();break;
    case'full':toggleFull();break;case'mode':setMode(T.mode==='watch'?'pomo':'watch');break;
    case'noise':U.pop=!U.pop;if(U.pop)renderPop();renderTV();break;
    case'mute':toggleMute();if(U.pop)renderPop();break;
    case'nz':S.settings.music.type=b.dataset.v;if(b.dataset.v==='files'&&!mFiles.length){toast('Choose your music files in Settings › Sounds');}unlockAudio();if(b.dataset.v==='off')stopMusic(true);else{if(!S.settings.sound.on){S.settings.sound.on=true;toast('Sound unmuted')}mTest=Date.now()+(T.status==='running'?0:4000)}saveSettings();musicSync();renderPop();break;
    case'side':U.side=!U.side;renderTV();break;
    case'pick':setTask(b.dataset.id);U.side=false;renderTV();break;
    case'pproj':T.taskId=null;T.projectId=b.dataset.id;saveTimer();U.side=false;break;
    case'untask':T.taskId=null;saveTimer();break;
    case'tdone':if(T.taskId&&S.tasks[T.taskId])setDone(T.taskId,!S.tasks[T.taskId].done);break}});
$('#tv').addEventListener('input',e=>{if(e.target.dataset.t==='nvol'){S.settings.music.vol=+e.target.value;musicVol();clearTimeout(window._nv);window._nv=setTimeout(saveSettings,500)}});
function toggleMute(){S.settings.sound.on=!S.settings.sound.on;if(!S.settings.sound.on)stopMusic(true);else unlockAudio();musicVol();saveSettings();musicSync();toast(S.settings.sound.on?'Sound on':'All sound muted')}
function toggleFull(){try{if(document.fullscreenElement)document.exitFullscreen();else{const p=$('#tv').requestFullscreen();p&&p.catch&&p.catch(()=>toast('Fullscreen is not allowed in this view'))}}catch(e){toast('Fullscreen is not allowed in this view')}}

/* ---------- mini timer ---------- */
function openMini(){closeOv('tv');showOv('mini');placeWin(true);renderMini()}
function closeMini(){closeOv('mini');placeWin(false)}
function renderMini(){applyScene();$('#mini').classList.remove('mtop');if(S.settings.miniStyle==='analog')return renderAnalog();if(S.settings.miniStyle==='flip')return renderFlip();if(S.settings.miniStyle==='simple')return renderSimple();const m0=$('#mcard');m0.className='mcard';m0.style.removeProperty('--ac');const T=S.timer,a=G(),c=clockInfo(),td=today();const open=Object.values(S.tasks).filter(t=>isOpen(t)&&(t.due&&t.due<=td||t.id===T.taskId));
  const val=T.taskId&&S.tasks[T.taskId]?'t:'+T.taskId:'p:'+curPid();
  const kc=c.w?'f':c.b.k;
  $('#mcard').innerHTML=`<div class="mh"><svg viewBox="0 0 24 24" class="logo"><use href="#i-tomato"/></svg><span class="streak" title="Days of streak">${icon('flame')}${streak(a)}</span><span class="sp"></span><button class="ib" data-m="more" aria-label="Style and background" title="Style and background">${icon('dial')}</button><button class="ib" data-m="close" aria-label="Back to full app">${icon('x')}</button></div>${aMenu?miniMenu(c):''}
  <div class="mlab">ACTIVITY</div><div class="mrow"><select id="mSel" aria-label="Activity"><optgroup label="Projects">${projList().map(p=>`<option value="p:${esc(p.id)}">${esc(p.name)}</option>`).join('')}</optgroup>${open.length?`<optgroup label="Today's tasks">${open.map(t=>`<option value="t:${esc(t.id)}">${esc(t.title)}</option>`).join('')}</optgroup>`:''}</select><button class="gbtn" data-m="goals" aria-label="Goals" title="Goals">${icon('target')}</button></div>
  <div class="pills"><span class="pill ${kc}"><i></i>${c.w?'STOPWATCH':KIND[kc].n.toUpperCase()}</span><span class="pill g"><i></i>GOAL · ${a.n[td]||0}/${S.settings.goalN}</span></div>
  <div class="mbot"><div class="mtime${c.txt.length>5?' long':''}" id="mTime">${c.txt}</div><button class="ib" data-m="settings" aria-label="Settings">${icon('gear')}</button><button class="ib" data-m="stats" aria-label="Reports">${icon('chart')}</button><button class="ib" data-m="tv" aria-label="Full timer">${icon('mini')}</button><button class="mplay" id="mPlay" data-m="play" aria-label="Start or pause"><svg class="i"><use href="#i-${T.status==='running'?'pause':'play'}"/></svg></button></div>`;
  $('#mSel').value=val;$('#mini').classList.toggle('mtop',aMenu);if(simTall!==aMenu){simTall=aMenu;placeWin(true)}}

/* analog mini timer */
let aMenu=false;
const MSTYLES={digital:'Digital',simple:'Simple digital',analog:'Analog dial',flip:'Flip clock'};
function miniMenu(c){const T=S.timer;return `<div class="amenu">${T.status!=='idle'?`<button data-m="stop">${icon('stop')}Stop</button>`:''}${c.w?'':`<button data-m="skip">${icon('skip')}Skip to next block</button>`}<div class="amsep">Style</div>${Object.entries(MSTYLES).map(([k,l])=>`<button data-m="pick" data-v="${k}">${icon(S.settings.miniStyle===k?'tick':'dial')}${l}</button>`).join('')}<div class="amsep"></div><button data-m="bg">${icon('grid')}Change background</button><button data-m="tv">${icon('expand')}Open full timer</button><button data-m="stats">${icon('chart')}Reports</button><button data-m="settings">${icon('gear')}Settings</button></div>`}
function nextBlockInfo(){const r=rhythm(),T=S.timer;return r.blocks[(T.idx+1)%r.blocks.length]}
function analogCenter(c){if(c.w){const m=Math.floor(c.e/60000);return m?`${m}<small>min</small>`:`${Math.floor(c.e/1000)}<small>sec</small>`}
  const ms=S.timer.status==='idle'?c.b.m*60000:Math.max(0,remaining());return ms>=60000?`${Math.ceil(ms/60000)}<small>min</small>`:`${Math.ceil(ms/1000)}<small>sec</small>`}
function renderAnalog(){const T=S.timer,c=clockInfo(),r=rhythm(),t=T.taskId&&S.tasks[T.taskId];
  const title=c.w?'Stopwatch':`${c.b.k==='f'?'Focus period':KIND[c.b.k].n} (${T.idx%r.blocks.length+1} of ${r.blocks.length})`;
  const nx=nextBlockInfo();let ticks='';for(let i=0;i<60;i++)ticks+=`<line x1="100" y1="12" x2="100" y2="26" transform="rotate(${i*6} 100 100)"/>`;
  const m=$('#mcard');m.className='mcard ana';m.style.setProperty('--ac',c.w?'#4cc2ff':KIND[c.b.k].c);
  m.innerHTML=`<div class="ah"><button class="ib" data-m="close" aria-label="Back to full app" title="Back to full app">${icon('expand')}</button><div class="at" title="${esc(t?t.title:projOf(curPid()).name)}">${esc(title)}</div><span style="width:36px"></span></div>
  <div class="adial"><svg viewBox="0 0 200 200" id="aRing" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#2b2b2b"/>${ticks}</svg><div class="amin" id="aMin">${analogCenter(c)}</div></div>
  <div class="abtns"><button class="aplay" data-m="play" id="aPlay" aria-label="Start or pause">${icon(T.status==='running'?'pause':'play')}</button><button class="amore" data-m="more" aria-label="More options">${icon('dots')}</button></div>
  <div class="anext">${c.w?'Logs when you stop':`Up next: <b>${nx.m} min ${KIND[nx.k].n.toLowerCase()}</b>`}</div>
  ${aMenu?miniMenu(c):''}`;
  updAnalog(c,true)}
let aStep=-1;
function updAnalog(c,force){const ring=$('#aRing');if(!ring)return;const s=Math.round(c.prog*60);
  if(force||s!==aStep){aStep=s;ring.querySelectorAll('line').forEach((l,i)=>l.classList.toggle('on',i<s))}
  const h=analogCenter(c);const el=$('#aMin');if(el.innerHTML!==h)el.innerHTML=h;
  const u=$('#aPlay use'),ic=S.timer.status==='running'?'pause':'play';if(u&&u.getAttribute('href')!=='#i-'+ic)u.setAttribute('href','#i-'+ic)}
/* flip clock mini timer */
function flipVals(c){const T=S.timer;const ms=c.w?c.e:(T.status==='idle'?c.b.m*60000:Math.max(0,remaining()));const s=c.w?Math.floor(ms/1000):Math.ceil(ms/1000);
  return s>=3600?{L:pad(Math.floor(s/3600)),R:pad(Math.floor(s%3600/60)),sm:pad(s%60)}:{L:pad(Math.floor(s/60)),R:pad(s%60),sm:''}}
function renderFlip(){const T=S.timer,c=clockInfo(),r=rhythm(),t=T.taskId&&S.tasks[T.taskId],v=flipVals(c),nx=nextBlockInfo();
  const m=$('#mcard');m.className='mcard flipc';m.style.setProperty('--ac',c.w?'#4cc2ff':KIND[c.b.k].c);m.style.setProperty('--fcard',S.settings.flipCard||'#151515');
  m.innerHTML=`<div class="flip"><div class="fc" id="fcL"><span class="fl tl">${c.w?'Stopwatch':KIND[c.b.k].n}</span><span class="fl bl">${c.w?'':`${T.idx%r.blocks.length+1} of ${r.blocks.length}`}</span><div class="fd" id="fdL">${v.L}</div></div>
  <div class="fc" id="fcR"><span class="fl tr" title="${esc(t?t.title:projOf(curPid()).name)}">${esc(t?t.title:projOf(curPid()).name)}</span><span class="fl br" id="fSm"></span><div class="fd" id="fdR">${v.R}</div></div></div>
  <div class="fbar"><button class="amore" data-m="close" aria-label="Back to full app" title="Back to full app">${icon('expand')}</button><button class="aplay" data-m="play" id="fPlay" aria-label="Start or pause">${icon(T.status==='running'?'pause':'play')}</button><button class="amore" data-m="more" aria-label="More options">${icon('dots')}</button><span class="fnext">${c.w?'':`Next: ${nx.m} min ${KIND[nx.k].n.toLowerCase()}`}</span></div>${aMenu?miniMenu(c):''}`;
  updFlip(c,true)}
function flap(card,old){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const f=document.createElement('div');f.className='flap';const s=document.createElement('span');s.textContent=old;f.appendChild(s);card.appendChild(f);setTimeout(()=>f.remove(),450)}
function updFlip(c,force){const v=flipVals(c);for(const k of['L','R']){const el=$('#fd'+k);if(!el)return;if(el.textContent!==v[k]){const old=el.textContent;el.textContent=v[k];if(!force)flap($('#fc'+k),old)}}
  const sm=$('#fSm');const st=v.sm||(S.timer.status==='paused'?'Paused':'');if(sm.textContent!==st)sm.textContent=st;
  const u=$('#fPlay use'),ic=S.timer.status==='running'?'pause':'play';if(u&&u.getAttribute('href')!=='#i-'+ic)u.setAttribute('href','#i-'+ic)}
/* simple digital mini timer */
let simTall=null;
function simpleTxt(c){const v=flipVals(c);return v.sm?`${+v.L}:${v.R}:${v.sm}`:`${v.L}:${v.R}`}
function simpleLab(c){const T=S.timer,r=rhythm();return (T.status==='paused'?'Paused · ':'')+(c.w?'Stopwatch':`${KIND[c.b.k].n} · ${T.idx%r.blocks.length+1} of ${r.blocks.length}`)}
function renderSimple(){const T=S.timer,c=clockInfo();
  const m=$('#mcard');m.className='mcard simp'+(T.status==='paused'?' paused':'');m.style.setProperty('--ac',c.w?'#4cc2ff':KIND[c.b.k].c);
  m.innerHTML=`<div class="slab" id="sLab">${esc(simpleLab(c))}</div><div class="stime" id="sTime">${simpleTxt(c)}</div><div class="sbar"><i id="sBar" style="width:${(c.prog*100).toFixed(2)}%"></i></div>
  <div class="sctl"><button class="amore" data-m="close" aria-label="Back to full app" title="Back to full app">${icon('expand')}</button><button class="aplay" data-m="play" id="sPlay" aria-label="Start or pause">${icon(T.status==='running'?'pause':'play')}</button><button class="amore" data-m="more" aria-label="More options" title="More options">${icon('dots')}</button></div>${aMenu?miniMenu(c):''}`;
  $('#mini').classList.toggle('mtop',aMenu);if(simTall!==aMenu){simTall=aMenu;placeWin(true)}}
function updSimple(c){const el=$('#sTime');if(!el)return;const t=simpleTxt(c);if(el.textContent!==t)el.textContent=t;
  const l=simpleLab(c),le=$('#sLab');if(le.textContent!==l)le.textContent=l;$('#sBar').style.width=(c.prog*100).toFixed(2)+'%';
  $('#mcard').classList.toggle('paused',S.timer.status==='paused');
  const u=$('#sPlay use'),ic=S.timer.status==='running'?'pause':'play';if(u&&u.getAttribute('href')!=='#i-'+ic)u.setAttribute('href','#i-'+ic)}
function setMiniStyle(s){S.settings.miniStyle=s;aMenu=false;saveSettings();renderMini();placeWin(true)}
$('#mini').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b){if(aMenu){aMenu=false;renderMini()}return}const mm=b.dataset.m;if(aMenu&&mm!=='more'){aMenu=false}switch(mm){case'pick':setMiniStyle(b.dataset.v);return;case'bg':placeWin(false);closeOv('mini');openSettings('look');return;case'more':aMenu=!aMenu;renderMini();return;case'stop':tStop();break;case'skip':tSkip();break;case'close':closeMini();break;case'play':tToggle();break;case'tv':placeWin(false);openTV();break;case'stats':placeWin(false);closeOv('mini');openStats('over');break;case'goals':placeWin(false);closeOv('mini');openStats('goals');break;case'settings':placeWin(false);closeOv('mini');openSettings();break}});
$('#mini').addEventListener('change',e=>{if(e.target.id!=='mSel')return;const[k,id]=e.target.value.split(':');if(k==='t')setTask(id);else{S.timer.taskId=null;S.timer.projectId=id;saveTimer()}});

/* ---------- overlays & routing ---------- */
const OVS=['settings','stats','tv','mini'];
function showOv(id){const a=document.activeElement;if(a&&a!==document.body&&!$('#'+id).contains(a))a.blur();$('#'+id).hidden=false}
function closeOv(id){const ov=$('#'+id),a=document.activeElement;if(a&&ov.contains(a))a.blur();ov.hidden=true;if(id==='tv'){U.pop=false;U.side=false;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}}
document.addEventListener('click',e=>{const g=e.target.closest('[data-g]');if(!g)return;const v=g.dataset.g;if(v==='tv')openTV();else if(v==='mini')openMini();else if(v==='stats')openStats();else if(v==='settings')openSettings()});
$('#dock').addEventListener('click',e=>{if(e.target.closest('#dPP')){tToggle();return}openTV()});
$('#dock').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target===$('#dock'))openTV()});
document.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const inField=e.target.closest&&e.target.closest('input,textarea,select,[contenteditable]');
  if(e.key==='Escape'){if(inField){e.target.blur();return}const top=OVS.find(o=>!$('#'+o).hidden);if(top){top==='mini'?closeMini():closeOv(top);renderAll()}else if(U.edit){closeDetail()}return}
  if(inField)return;const k=e.key.toLowerCase();
  if(e.key===' '&&!e.target.closest('button')){e.preventDefault();tToggle()}
  else if(k==='s')tSkip();else if(k==='x')tStop();else if(k==='t')openTV();else if(k==='m')$('#mini').hidden?openMini():closeMini();
  else if(k==='f'){if($('#tv').hidden)openTV();toggleFull()}else if(k==='r')openStats();else if(k===',')openSettings();
  else if(k==='n'){e.preventDefault();OVS.forEach(o=>closeOv(o));$('#addIn').focus()}
  else if(k==='v')toggleMute();
  else if(k==='w'){if(S.settings.music.type==='off'){S.settings.music.type='brown';toast('Background sound: Brown noise')}else{S.settings.music.type='off';stopMusic(true);toast('Background sound off')}saveSettings();musicSync()}});

/* while a file picker is open, keep the page that opened it in place */
document.addEventListener('click',e=>{if(e.target.closest('label')&&e.target.closest('label').querySelector('input[type=file]'))window.__pickT=Date.now()+120000},true);
document.addEventListener('change',e=>{if(e.target.type==='file')window.__pickT=0},true);
window.addEventListener('focus',()=>{setTimeout(()=>{if(window.__pickT)window.__pickT=Date.now()+1500},300)});
