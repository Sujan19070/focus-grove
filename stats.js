'use strict';
/* ---------- reports & activity ---------- */
const RANKS=['Seed','Root','Sprout','Seedling','Leafling','Sapling','Bud','Bloom','Shrub','Young tree','Tree','Old tree','Grove','Forest'];
const RP=[0,15,50,110,200,330,500,720,1000,1350,1800,2400,3200,4300];
function garden(a){const keys=Object.keys(a.min).sort();let pts=0,st=0,prev=null;
  for(const k of keys){st=prev&&addDays(prev,1)===k?st+1:1;prev=k;pts+=a.min[k]/10*(1+Math.min(st-1,10)*.05)}
  let r=0;while(r<RP.length-1&&pts>=RP[r+1])r++;const cur=streak(a);
  return{pts,r,next:RP[r+1],pct:r<RP.length-1?(pts-RP[r])/(RP[r+1]-RP[r]):1,bonus:1+Math.min(Math.max(cur-1,0),10)*.05}}
function plantSVG(r){let g=`<svg viewBox="0 0 96 96" width="92" height="92" aria-hidden="true"><ellipse cx="48" cy="86" rx="32" ry="6" fill="#3b2f26"/>`;
  const leaf=(x,y,s,rot,c)=>`<ellipse cx="${x}" cy="${y}" rx="${s}" ry="${s*.45}" fill="${c||'#7fbf6a'}" transform="rotate(${rot} ${x} ${y})"/>`;
  if(r===0)g+=`<ellipse cx="48" cy="74" rx="9" ry="12" fill="#c98a4b" transform="rotate(-20 48 74)"/><path d="M45 66q4 6 1 15" stroke="#8a5a2e" stroke-width="2" fill="none"/>`;
  else if(r===1)g+=`<path d="M48 80q-7 4-12 9M48 80q4 6 9 9M48 80v9" stroke="#b07f50" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M40 70q8-18 16 0q-8 10-16 0z" fill="#c98a4b"/><path d="M48 62q2 4 0 8" stroke="#9bc878" stroke-width="2.5" fill="none"/>`;
  else if(r<8){const h=14+r*6,top=84-h;g+=`<path d="M48 84Q${46+r%2*4} ${84-h/2} 48 ${top}" stroke="#5a9a4e" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    const nl=Math.min(r,6);for(let i=0;i<nl;i++){const y=84-h*(i+1)/(nl+1.2),s=i%2?1:-1;g+=leaf(48+s*9,y,8+(nl-i)*.6,s*-30)}
    if(r===6)g+=`<circle cx="48" cy="${top}" r="5" fill="#e88aa0"/>`;if(r===7)g+=[0,72,144,216,288].map(a=>`<ellipse cx="48" cy="${top-6}" rx="4" ry="7" fill="#f2a6b8" transform="rotate(${a} 48 ${top})"/>`).join('')+`<circle cx="48" cy="${top}" r="3.5" fill="#f5d36b"/>`;else if(r<6)g+=leaf(48,top-3,6,-90)}
  else if(r<11){const s=r-7;g+=`<rect x="45" y="${60-s*4}" width="6" height="${26+s*4}" rx="2" fill="#7a5233"/>`;const R=14+s*4;g+=`<circle cx="48" cy="${52-s*5}" r="${R}" fill="#4f9b5a"/><circle cx="${40-s}" cy="${58-s*4}" r="${R*.7}" fill="#5fae66"/><circle cx="${57+s}" cy="${56-s*4}" r="${R*.65}" fill="#6dbb6f"/>`}
  else{const n=r-9;for(let i=0;i<n;i++){const x=48+(i-(n-1)/2)*(56/n),sc=i===Math.floor(n/2)?1:.78;g+=`<rect x="${x-2.5}" y="${84-34*sc}" width="5" height="${34*sc}" rx="2" fill="#6b4529"/><circle cx="${x}" cy="${84-40*sc}" r="${15*sc}" fill="${i%2?'#4f9b5a':'#3f8a4c'}"/><circle cx="${x-5*sc}" cy="${84-34*sc}" r="${10*sc}" fill="#5fae66"/>`}}
  return g+'</svg>'}

function buckets(per,off){const td=today(),out=[];
  if(per==='d'){const end=addDays(td,-off*14);for(let i=13;i>=0;i--){const k=addDays(end,-i);out.push({a:k,b:k,l:k===td?'Today':fmtShort(k)})}}
  else if(per==='w'){const end=addDays(weekStart(td),-off*84);for(let i=11;i>=0;i--){const a=addDays(end,-i*7);out.push({a,b:addDays(a,6),l:fmtShort(a)})}}
  else if(per==='m'){const d=kdate(td);for(let i=11;i>=0;i--){const x=new Date(d.getFullYear(),d.getMonth()-off*12-i,1),y=new Date(x.getFullYear(),x.getMonth()+1,0);out.push({a:ymd(x),b:ymd(y),l:MON[x.getMonth()]+(x.getMonth()===0||i===11?" '"+String(x.getFullYear()).slice(2):'')})}}
  else{const y0=kdate(td).getFullYear()-off*6;for(let i=5;i>=0;i--){const y=y0-i;out.push({a:y+'-01-01',b:y+'-12-31',l:String(y)})}}
  return out}
function period(per,off){const td=today();
  if(per==='d'){const k=addDays(td,-off);return{a:k,b:k,l:off===0?'Today':off===1?'Yesterday':fmtShort(k)}}
  if(per==='w'){const a=addDays(weekStart(td),-7*off),b=addDays(a,6);return{a,b,l:off===0?'This week':`${fmtShort(a)} – ${fmtShort(b)}`}}
  if(per==='m'){const d=kdate(td),x=new Date(d.getFullYear(),d.getMonth()-off,1),y=new Date(x.getFullYear(),x.getMonth()+1,0);return{a:ymd(x),b:ymd(y),l:`${MON[x.getMonth()]} ${x.getFullYear()}`}}
  const y=kdate(td).getFullYear()-off;return{a:y+'-01-01',b:y+'-12-31',l:String(y)}}
function niceStep(x,int){if(!(x>0))return 1;const p=Math.pow(10,Math.floor(Math.log10(x))),f=x/p;let s=(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p;if(int)s=Math.max(1,Math.ceil(s));return s}
function barsHTML(data,fmtV,fmtT,int,color){const max=Math.max(0,...data.map(d=>d.v));const step=niceStep(max/4||(int?1:.5),int),top=step*4;let g='';
  for(let i=0;i<=4;i++)g+=`<div class="gl" style="bottom:calc(22px + (100% - 22px) * ${i/4})"><span>${fmtT(step*i)}</span></div>`;
  const n=data.length,ev=Math.ceil(n/6);
  return `<div class="bars">${g}${data.map((d,i)=>{const h=top?d.v/top*100:0;const show=i===n-1||(i%ev===0&&n-1-i>=ev/2);return `<div class="bar" data-t="${esc(d.l+': '+fmtV(d.v))}" style="--h:${h.toFixed(2)}%"><i style="height:${h.toFixed(2)}%${color?';background:'+color:''}"></i><b>${show?esc(d.l):''}</b></div>`}).join('')}</div>`}
const segH=(key,okey)=>`<div class="seg">${[['d','Daily'],['w','Weekly'],['m','Monthly'],['y','Yearly']].map(([v,l])=>`<button class="${U[key]===v?'on':''}" data-s="seg" data-k="${key}" data-o="${okey}" data-v="${v}">${l}</button>`).join('')}</div>`;
const navH=(okey,label)=>`<button class="nb" data-s="nav" data-k="${okey}" data-v="1" aria-label="Earlier">${icon('chevl')}</button>${label!=null?`<span class="rng">${esc(label)}</span>`:''}<button class="nb" data-s="nav" data-k="${okey}" data-v="-1" aria-label="Later"${U[okey]<=0?' disabled':''}>${icon('chevr')}</button>`;
const hrs=v=>{const m=Math.round(v*60);return fmtHM(m)};

function openStats(tab){if(tab)U.stTab=tab;showOv('stats');renderStats();$('#stats').scrollTop=0}
function renderStats(){const a=G(),T=U.stTab;
  const head=`<div class="shead"><h2>Report</h2><div class="tabs">${[['over','Statistics'],['garden','Garden'],['goals','Goals'],['done','Completed']].map(([k,l])=>`<button class="${T===k?'on':''}" data-s="tab" data-v="${k}">${l}</button>`).join('')}</div><span class="sp"></span><button class="btn sm" data-s="xlsx">${icon('dl')}Export to Excel</button><button class="ib" data-s="close" aria-label="Close report">${icon('x')}</button></div>`;
  let b='';if(T==='over')b=statOverview(a);else if(T==='garden')b=statGarden(a);else if(T==='goals')b=statGoals(a);else b=statDone(a);
  const y=$('#stats').scrollTop;$('#stats').innerHTML=head+`<div class="sbody">${b}</div>`;$('#stats').scrollTop=y}

function statOverview(a){const td=today(),ws=weekStart(td),all=Object.values(S.tasks);
  const doneTot=all.filter(t=>t.done).length;
  let h=`<div class="cards">
  <div class="card"><div class="k">Total Focus Time</div><div class="big">${bigHM(a.total)}</div></div>
  <div class="card"><div class="k">Focus Time of This Week</div><div class="big">${bigHM(sumRange(a.min,ws,td))}</div></div>
  <div class="card"><div class="k">Focus Time of Today</div><div class="big">${bigHM(a.min[td]||0)}</div></div>
  <div class="card"><div class="k b">Total Completed Tasks</div><div class="big b">${doneTot}</div></div>
  <div class="card"><div class="k b">Tasks Completed This Week</div><div class="big b">${sumRange(a.done,ws,td)}</div></div>
  <div class="card"><div class="k b">Tasks Completed Today</div><div class="big b">${a.done[td]||0}</div></div></div>`;
  h+=`<div class="row2">${recordsCard()}${breakdownCard()}</div>`;
  const fb=buckets(U.fp,U.fo).map(x=>({l:x.l,v:sumRange(a.min,x.a,x.b)/60}));const fn=fb.filter(x=>x.v>0);
  const tb=buckets(U.tp,U.to).map(x=>({l:x.l,v:sumRange(a.done,x.a,x.b)}));const tn=tb.filter(x=>x.v>0);
  h+=`<div class="row2e"><div class="card"><div class="chd"><h3>Focus Time Chart</h3>${segH('fp','fo')}${navH('fo')}</div><p class="sub">Top: ${hrs(Math.max(0,...fb.map(x=>x.v)))} &nbsp; Average: ${hrs(fn.length?fn.reduce((s,x)=>s+x.v,0)/fn.length:0)}</p>${barsHTML(fb,hrs,v=>+v.toFixed(1)+'')}</div>
  <div class="card"><div class="chd"><h3>Task Chart</h3>${segH('tp','to')}${navH('to')}</div><p class="sub">Top: ${Math.max(0,...tb.map(x=>x.v))} Tasks &nbsp; Average: ${(tn.length?tn.reduce((s,x)=>s+x.v,0)/tn.length:0).toFixed(1)} Tasks</p>${barsHTML(tb,v=>v+' tasks',v=>String(v),true)}</div></div>`;
  h+=`<div class="row2">${donutCard(a)}${goalCard(a)}</div>`;return h}

function recordsCard(){const td=today(),end=addDays(td,-U.rp*14),off=dsOff()/36e5;const rows=[];for(let i=0;i<14;i++){const k=addDays(end,-i);rows.push({k,d0:dayStartTs(k)})}
  const lo=rows[13].d0,hi=rows[0].d0+DAY;
  // the stretches the timer really ran; older sessions without that detail show their focus minutes ending when the block ended
  const partsOf=s=>(s.parts&&s.parts.length?s.parts:[[Math.max(s.start,s.end-(+s.min||0)*60000),s.end]]);
  const ss=allSessions().filter(s=>s.end>=lo&&s.start<hi);
  const hm=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  let lab='';for(let hh=0;hh<24;hh+=2)lab+=`<span style="left:${hh/24*100}%">${(hh+off)%24|0}:${pad(Math.round(((hh+off)%1)*60))}</span>`;
  let g=`<div></div><div class="rh">${lab}</div>`;
  for(const r of rows){const label=r.k===td?'Today':r.k===addDays(td,-1)?'Yesterday':fmtShort(r.k),r1=r.d0+DAY;let bl='';
    for(const s of ss){const p=projOf(s.projectId),t=s.taskId&&S.tasks[s.taskId];
      for(const [a,b] of partsOf(s)){const x=Math.max(a,r.d0),y=Math.min(b,r1);if(y<=x)continue;
        const l=(x-r.d0)/DAY*100,w=Math.max((y-x)/DAY*100,.25);
        bl+=`<i style="left:${l.toFixed(2)}%;width:${w.toFixed(2)}%;background:${esc(p.color)}${s.live?';opacity:.55;outline:1px dashed #fff8':''}" title="${esc((s.live?'In progress · ':'')+(t?t.title:p.name)+' · '+hm(a)+'–'+hm(b)+' · '+fmtHM((b-a)/60000))}"></i>`}}
    g+=`<div class="rl">${label}</div><div class="rt">${bl}</div>`}
  return `<div class="card"><div class="chd"><h3>Pomodoro Records</h3>${navH('rp',U.rp?`${fmtShort(rows[13].k)} – ${fmtShort(rows[0].k)}`:'Last 14 days')}</div><div class="rec"><div class="recg">${g}</div></div></div>`}

function breakdownCard(){const pr=period(U.ftp,U.fto),m={};let tot=0;
  for(const s of allSessions()){const k=dkey(s.start);if(k<pr.a||k>pr.b)continue;const key=U.showTasks?(s.taskId||'_'):(s.projectId||'inbox');m[key]=(m[key]||0)+s.min;tot+=s.min}
  const rows=Object.entries(m).sort((x,y)=>y[1]-x[1]);const max=rows.length?rows[0][1]:1;
  const nm=k=>U.showTasks?(k==='_'?'No task':(S.tasks[k]?S.tasks[k].title:'Deleted task')):projOf(k).name;
  const col=k=>U.showTasks?(S.tasks[k]?projOf(S.tasks[k].projectId).color:'#777'):projOf(k).color;
  return `<div class="card"><div class="chd"><h3>Focus Time</h3><button class="goalb" data-s="tasks">${U.showTasks?'Show Projects':'Show Tasks'}</button></div><p class="sub">Total focus time: ${fmtHM(tot)}</p><div style="display:flex;flex-direction:column;gap:10px;align-items:stretch">${segH('ftp','fto')}<div style="display:flex;align-items:center;justify-content:space-between">${navH('fto',pr.l)}</div></div>
  <div class="brk" style="margin-top:16px">${rows.length?rows.slice(0,12).map(([k,v])=>`<div><div class="bn"><span>${esc(nm(k))}</span><span>${fmtHM(v)}</span></div><div class="mtr"><i style="width:${(v/max*100).toFixed(1)}%;background:${esc(col(k))}"></i></div></div>`).join(''):`<p class="d">No focus time in this period.</p>`}</div></div>`}

function donutCard(a){const pr=period(U.dp,U.do_),m={};let tot=0;for(const k in a.proj)if(k>=pr.a&&k<=pr.b)for(const p in a.proj[k]){m[p]=(m[p]||0)+a.proj[k][p];tot+=a.proj[k][p]}
  const rows=Object.entries(m).sort((x,y)=>y[1]-x[1]);let acc=0;const stops=rows.map(([p,v])=>{const s=acc/tot*100;acc+=v;return `${projOf(p).color} ${s.toFixed(2)}% ${(acc/tot*100).toFixed(2)}%`});
  const bg=tot?`conic-gradient(${stops.join(',')})`:'#2a2a30';
  return `<div class="card"><div class="chd"><h3>Project Time Distribution</h3>${segH('dp','do_')}${navH('do_',pr.l)}</div><div class="dwrap"><div class="donut" style="background:${bg}"><div><div class="big">${bigHM(tot)}</div></div></div><div class="leg">${rows.length?rows.map(([p,v])=>`<div style="border-color:${esc(projOf(p).color)}">${esc(projOf(p).name)}<small>${fmtHM(v)} • ${Math.round(v/tot*100)}%</small></div>`).join(''):`<p class="d" style="padding:8px">No focus time in this period.</p>`}</div></div></div>`}

function monthGrid(off){const d=kdate(today()),x=new Date(d.getFullYear(),d.getMonth()-off,1);const y=x.getFullYear(),m=x.getMonth();const lead=(x.getDay()+6)%7,days=new Date(y,m+1,0).getDate();const cells=[];
  for(let i=lead;i>0;i--)cells.push({k:ymd(new Date(y,m,1-i)),out:true});for(let i=1;i<=days;i++)cells.push({k:ymd(new Date(y,m,i))});let nx=1;while(cells.length%7)cells.push({k:ymd(new Date(y,m+1,nx++)),out:true});
  return{y,m,cells,first:ymd(x),last:ymd(new Date(y,m+1,0))}}
function goalCard(a){const g=monthGrid(U.gm),td=today(),goal=S.settings.goalH*60;let fd=0,gd=0;
  for(const c of g.cells)if(!c.out&&a.min[c.k]){fd++;if(a.min[c.k]>=goal)gd++}
  return `<div class="card"><div class="chd"><h3>Focus Time Goal</h3><select class="goalb" data-s="goal" aria-label="Daily goal">${[.5,1,1.5,2,2.5,3,3.5,4,5,6,7,8,10,12].map(v=>`<option value="${v}"${v==S.settings.goalH?' selected':''}>Goal: ${v}H</option>`).join('')}</select></div><p class="sub">Focus days: ${fd}, Completed goal days: ${gd}, Goal completion rate: ${fd?Math.round(gd/fd*100):0}%</p>
  <div style="display:flex;align-items:center;justify-content:space-between">${navH('gm',`${MON[g.m]} ${g.y}`)}</div>
  <div class="gcal">${['Mo','Tu','We','Th','Fr','Sa','Su'].map(w=>`<div class="wd">${w}</div>`).join('')}${g.cells.map(c=>{const v=a.min[c.k]||0,p=Math.min(100,v/goal*100);return `<div class="gd${c.out?' out':''}${v&&!c.out?' r':''}${c.k===td?' today':''}" style="--p:${p.toFixed(1)}" title="${esc(fmtShort(c.k)+': '+fmtHM(v))}"><span>${kdate(c.k).getDate()}</span></div>`}).join('')}</div></div>`}

function statGarden(a){const td=today(),gr=garden(a),st=streak(a);
  const hm=[1,0].map(i=>{const g=monthGrid(U.hm+i);return `<div><h4>${MON[g.m]} ${g.y}</h4><div class="hg">${g.cells.map(c=>{if(c.out)return'<i class="x"></i>';const v=a.min[c.k]||0;let col='';if(v){const pp=a.proj[c.k]||{};const top=Object.entries(pp).sort((x,y)=>y[1]-x[1])[0];col=`background:${projOf(top?top[0]:'inbox').color};opacity:${(.4+Math.min(1,v/(S.settings.goalH*60))*.6).toFixed(2)}`}return `<i class="${c.k===td?'today':''}" style="${col}" title="${esc(fmtShort(c.k)+': '+fmtHM(v))}"></i>`}).join('')}</div></div>`}).join('');
  const used=new Set();for(const k in a.proj)for(const p in a.proj[k])used.add(p);
  const g0=monthGrid(U.hm+1),g1=monthGrid(U.hm);
  return `<div class="card"><div class="tri"><div><div class="mono">${a.n[td]||0}</div><span>Focus sessions today</span></div><div><div class="mono">${st}</div><span>Days of streak</span></div><div><div class="mono">${(a.total/60).toFixed(1)}h</div><span>Total focus</span></div></div></div>
  <div class="card"><div class="plant"><div class="art">${plantSVG(gr.r)}</div><div><h3>${RANKS[gr.r]}<small>Rank ${gr.r+1} / ${RANKS.length}</small></h3>${gr.r<RANKS.length-1?`<div class="d" style="display:flex;justify-content:space-between;font-size:14px;color:#cfcfd6"><span>Towards ${RANKS[gr.r+1]}</span><span>${Math.floor(gr.pct*100)}%</span></div><div class="prog"><i style="width:${(gr.pct*100).toFixed(1)}%"></i></div><div class="d">${(gr.next-gr.pts).toFixed(2)} points to the next rank · every 10 focus minutes earn 1 point</div>`:`<div class="d">Fully grown. Your grove is complete.</div>`}</div></div>
  <div class="pfoot"><span>Streak bonus <b>${gr.bonus.toFixed(2).replace(/\.?0+$/,'')}×</b></span><span>${gr.pts.toFixed(1)} points so far</span></div></div>
  <div class="card"><div class="chd"><h3>Focus over time</h3>${navH('hm',`${MON[g0.m]} '${String(g0.y).slice(2)} – ${MON[g1.m]} '${String(g1.y).slice(2)}`)}</div><div class="hm">${hm}</div><div class="legend">${[...used].map(p=>`<span><i style="background:${esc(projOf(p).color)}"></i>${esc(projOf(p).name)}</span>`).join('')||'<span class="d">Finish a focus session to fill in your calendar.</span>'}</div></div>`}

function statGoals(a){const td=today(),s=S.settings,m=a.min[td]||0,n=a.n[td]||0;
  return `<div class="row2e"><div class="card"><h3>Today</h3><div class="brk" style="margin-top:14px">
  <div><div class="bn"><span>Focus time</span><span>${fmtHM(m)} of ${s.goalH}h</span></div><div class="mtr" style="height:10px"><i style="width:${Math.min(100,m/(s.goalH*60)*100).toFixed(1)}%;background:var(--tom)"></i></div></div>
  <div><div class="bn"><span>Focus sessions</span><span>${n} of ${s.goalN}</span></div><div class="mtr" style="height:10px"><i style="width:${Math.min(100,n/s.goalN*100).toFixed(1)}%;background:var(--long)"></i></div></div></div>
  <div class="sg" style="margin-top:20px"><label class="sc" style="background:var(--p2)"><span class="t">Daily focus goal</span><span style="display:flex;align-items:center;gap:6px"><input class="inp" type="number" min="0.5" max="16" step="0.5" value="${s.goalH}" data-s="goalH" style="width:84px"> h</span></label>
  <label class="sc" style="background:var(--p2)"><span class="t">Daily session goal</span><input class="inp" type="number" min="1" max="40" value="${s.goalN}" data-s="goalN" style="width:84px"></label></div>
  <p class="d" style="margin:14px 0 0">Current streak: ${streak(a)} day${streak(a)===1?'':'s'}. A day counts once it has any focus time.</p></div>${goalCard(a)}</div>`}

function statDone(){const done=Object.values(S.tasks).filter(t=>t.done).sort((x,y)=>(y.doneAt||0)-(x.doneAt||0));if(!done.length)return `<div class="card"><p class="d">Completed tasks will be listed here.</p></div>`;
  const a=G();let h='',last=null;for(const t of done){const k=t.doneAt?dkey(t.doneAt):'';if(k!==last){h+=`<div class="dlh">${k===today()?'Today':k?fmtShort(k)+' '+k.slice(0,4):'Earlier'}</div>`;last=k}
    h+=`<div class="task done" data-id="${esc(t.id)}"><button class="chk" data-s="undone" data-id="${esc(t.id)}" aria-label="Mark as not done">${icon('tick')}</button><div class="tt"><div class="tn">${esc(t.title)}</div><div class="tm"><span>${icon('tomato')}${a.tn[t.id]||0}</span><span class="pj"><i style="background:${esc(projOf(t.projectId).color)}"></i>${esc(projOf(t.projectId).name)}</span>${a.tmin[t.id]?`<span class="pj">${fmtHM(a.tmin[t.id])}</span>`:''}</div></div></div>`}
  return `<div class="card"><h3 style="margin-bottom:6px">Completed tasks · ${done.length}</h3><div class="dl">${h}</div></div>`}

$('#stats').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b||b.tagName==='SELECT'||b.tagName==='INPUT')return;const s=b.dataset.s;
  if(s==='close')return closeOv('stats');
  if(s==='xlsx')return exportExcel(b);
  if(s==='tab')U.stTab=b.dataset.v;
  else if(s==='seg'){U[b.dataset.k]=b.dataset.v;U[b.dataset.o]=0}
  else if(s==='nav')U[b.dataset.k]=Math.max(0,U[b.dataset.k]+ +b.dataset.v);
  else if(s==='tasks')U.showTasks=!U.showTasks;
  else if(s==='undone'){setDone(b.dataset.id,false,true);return}
  renderStats()});
$('#stats').addEventListener('change',e=>{const s=e.target.dataset.s;if(s==='goal'){S.settings.goalH=+e.target.value;saveSettings()}
  else if(s==='goalH'){S.settings.goalH=clamp(+e.target.value||3,.5,16);saveSettings()}else if(s==='goalN'){S.settings.goalN=clamp(parseInt(e.target.value)||12,1,40);saveSettings()}
  e.target.blur()});

/* ---------- export to Excel ---------- */
let XLSXP=null;
function loadXLSX(){if(window.XLSX)return Promise.resolve(window.XLSX);if(XLSXP)return XLSXP;
  XLSXP=new Promise((res,rej)=>{const s=document.createElement('script');s.src=window.FG_STANDALONE?'vendor/xlsx.full.min.js':'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=()=>window.XLSX?res(window.XLSX):rej(new Error('no XLSX'));s.onerror=()=>{XLSXP=null;rej(new Error('load failed'))};document.head.appendChild(s)});return XLSXP}
const dt=ts=>{if(!ts)return '';const d=new Date(ts);return `${ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`};
function exportRows(){const a=G(),gr=garden(a),td=today(),s=S.settings;
  const tasks=Object.values(S.tasks).sort((x,y)=>(x.created||0)-(y.created||0));
  const sess=Object.values(S.sessions).sort((x,y)=>x.start-y.start);
  const days=Object.keys(a.min).concat(Object.keys(a.done)).filter((v,i,ar)=>ar.indexOf(v)===i).sort();
  const summary=[['Focus Grove export',''],['Exported',dt(Date.now())],['',''],
    ['Total focus (hours)',+(a.total/60).toFixed(2)],['Focus this week (hours)',+(sumRange(a.min,weekStart(td),td)/60).toFixed(2)],['Focus today (hours)',+((a.min[td]||0)/60).toFixed(2)],
    ['Focus sessions (total)',sess.filter(x=>x.min>=1).length],['Days with focus',Object.keys(a.min).length],['Current streak (days)',streak(a)],
    ['Tasks total',tasks.length],['Tasks completed',tasks.filter(t=>t.done).length],['Tasks open',tasks.filter(isOpen).length],['Repeats missed',tasks.filter(t=>t.skipped).length],
    ['Garden rank',`${RANKS[gr.r]} (${gr.r+1} of ${RANKS.length})`],['Garden points',+gr.pts.toFixed(1)],
    ['Daily focus goal (hours)',s.goalH],['Daily session goal',s.goalN],['Goal days reached',Object.keys(a.min).filter(k=>a.min[k]>=s.goalH*60).length]];
  const FULLM=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const DOW=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const goalM=s.goalH*60,hrs2=m=>+(m/60).toFixed(2);
  const first=days.length?days[0]:td;const allDays=[];for(let k=first;k<=td;k=addDays(k,1))allDays.push(k);
  const daily=[['Date','Day','Focus hours','Focus minutes','Sessions','Tasks completed','Goal reached']].concat(allDays.map(k=>[k,DOW[kdate(k).getDay()],hrs2(a.min[k]||0),Math.round(a.min[k]||0),a.n[k]||0,a.done[k]||0,(a.min[k]||0)>=goalM?'Yes':'No']));
  const group=keyOf=>{const g=new Map();for(const k of allDays){const id=keyOf(k);if(!g.has(id))g.set(id,[]);g.get(id).push(k)}return g};
  const roll=ks=>{const m=ks.reduce((x,k)=>x+(a.min[k]||0),0),fd=ks.filter(k=>a.min[k]).length;return[hrs2(m),Math.round(m),ks.reduce((x,k)=>x+(a.n[k]||0),0),ks.reduce((x,k)=>x+(a.done[k]||0),0),fd,fd?hrs2(m/fd):0,ks.filter(k=>(a.min[k]||0)>=goalM).length]};
  const tail=['Focus hours','Focus minutes','Sessions','Tasks completed','Days focused','Average hours per focused day','Goal days reached'];
  const fmtD=k=>{const d=kdate(k);return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`};
  const weekly=[['Week','Week starts (Mon)','Week ends (Sun)',...tail]].concat([...group(weekStart)].map(([ws,ks])=>{const we=addDays(ws,6);return[`${fmtD(ws)} – ${fmtD(we)}`,ws,we,...roll(ks)]}));
  const monthly=[['Month','Year','Month number',...tail]].concat([...group(k=>k.slice(0,7))].map(([ym,ks])=>{const[y,m]=ym.split('-').map(Number);return[`${FULLM[m-1]} ${y}`,y,m,...roll(ks)]}));
  const yearly=[['Year',...tail]].concat([...group(k=>k.slice(0,4))].map(([y,ks])=>[y,...roll(ks)]));
  const sessions=[['Date','Start','End','Minutes','Task','Project','Session ID','Task ID']].concat(sess.map(x=>[dkey(x.start),dt(x.start),dt(x.end),+(+x.min).toFixed(2),x.taskId?(S.tasks[x.taskId]?S.tasks[x.taskId].title:'(deleted task)'):'',projOf(x.projectId).name,x.id,x.taskId||'']));
  const taskRows=[['Task','Project','Due date','Repeat','Priority','Tags','Subtasks done','Estimated pomodoros','Pomodoros done','Focus minutes','Status','Completed at','Created','Note','Subtasks list','Reminder','Task ID','Repeat rule']].concat(tasks.map(t=>[t.title,projOf(t.projectId).name,t.due||'',t.repeat?repeatLabel(t.repeat):'',['','Low','Medium','High'][t.prio|0],(t.tags||[]).map(g=>'#'+g).join(' '),(t.subs||[]).length?`${t.subs.filter(x=>x.done).length}/${t.subs.length}`:'',t.est||0,a.tn[t.id]||0,Math.round(a.tmin[t.id]||0),t.done?'Done':t.skipped?'Missed':'Open',dt(t.doneAt||t.skippedAt),dt(t.created),t.note||'',(t.subs||[]).map(x=>(x.done?'[x] ':'[ ] ')+x.title).join('; '),t.remind||'',t.id,t.repeat?JSON.stringify(t.repeat):'']));
  const pm={};for(const x of sess){const p=x.projectId||'inbox';pm[p]=(pm[p]||0)+(+x.min||0)}
  const projects=[['Project','Colour','Rhythm','Open tasks','Completed tasks','Focus hours','Project ID']].concat(projList().map(p=>[p.name,p.color,rhythmFor(p.id).name,tasks.filter(t=>(t.projectId||'inbox')===p.id&&!t.done).length,tasks.filter(t=>(t.projectId||'inbox')===p.id&&t.done).length,+((pm[p.id]||0)/60).toFixed(2),p.id]));
  const rh=[['Rhythm','Block','Type','Minutes']];for(const r of s.rhythms)r.blocks.forEach((b,i)=>rh.push([r.name,i+1,KIND[b.k].n,b.m]));
  return{Summary:summary,Daily:daily,Weekly:weekly,Monthly:monthly,Yearly:yearly,Sessions:sessions,Tasks:taskRows,Projects:projects,Rhythms:rh}}
async function saveFile(filename,data){let dl=null;try{dl=window.claude&&claude.use?await claude.use('downloads'):null}catch(e){}
  if(dl){try{await dl.save({filename,data});toast('Export saved');return true}catch(e){const c=e&&e.code;
      if(c==='declined')toast('Export cancelled');else if(c==='rate_limited')toast('A save prompt is already open');else if(c==='host_unavailable')toast('This app can’t save files here. Open Focus Grove in a browser or on your computer to export.');else toast('Export is not available in this view');return false}}
  try{const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));const a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);return true}catch(e){toast('Export is not available in this view');return false}}
async function exportExcel(btn){if(btn){btn.disabled=true}toast('Preparing your Excel file…');
  try{const X=await loadXLSX();const wb=X.utils.book_new();const R=exportRows();
    for(const[n,rows]of Object.entries(R)){const ws=X.utils.aoa_to_sheet(rows);ws['!cols']=rows[0].map((_,i)=>({wch:Math.min(48,Math.max(10,...rows.map(r=>String(r[i]??'').length+2)))}));if(rows.length>1)ws['!autofilter']={ref:ws['!ref']};X.utils.book_append_sheet(wb,ws,n)}
    const buf=X.write(wb,{bookType:'xlsx',type:'array'});
    await saveFile(`Focus Grove ${today()}.xlsx`,new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))}
  catch(e){console.error(e);toast('Excel export needs the internet once to load. Try CSV instead.')}
  finally{if(btn)btn.disabled=false}}
async function exportCSV(){const R=exportRows();const q=v=>{v=String(v??'');return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const txt=Object.entries(R).map(([n,rows])=>`# ${n}\n`+rows.map(r=>r.map(q).join(',')).join('\n')).join('\n\n');
  await saveFile(`Focus Grove ${today()}.csv`,'﻿'+txt)}
