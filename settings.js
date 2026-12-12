'use strict';
/* ---------- settings ---------- */
let SD=null;const pickT=s=>JSON.stringify({r:s.rhythms,p:s.prRhythm,d:s.dayStart});
const dirty=()=>SD&&pickT(SD)!==pickT(S.settings);
function openSettings(page){if(page)U.setPage=page;if(!dirty())SD=clone(S.settings);U.resetArm=false;showOv('settings');renderSettings()}
const tg=(x,on,label)=>`<button class="tg${on?' on':''}" data-x="${x}" role="switch" aria-checked="${!!on}" aria-label="${esc(label||'')}"></button>`;
const opts=(o,v)=>Object.entries(o).map(([k,l])=>`<option value="${k}"${k===v?' selected':''}>${esc(l)}</option>`).join('');
const bw=m=>Math.round(clamp(58+m*3.2,70,300));
const SCENES={forest:'Fern forest',night:'Night sky',ember:'Ember glow',ocean:'Deep ocean',plain:'Plain dark'};
let deskState='unavailable';

function renderSettings(){if(!SD)SD=clone(S.settings);const P=U.setPage;
  const nav=[['timer','Timer setup','timer'],['look','Appearance','mini'],['sounds','Sounds','vol'],['keys','Shortcuts','key'],['app','App','grid']].map(([k,l,i])=>`<button class="nav${P===k?' on':''}" data-x="page" data-v="${k}">${icon(i)}<span class="n">${l}</span></button>`).join('');
  let body=P==='timer'?pgTimer():P==='look'?pgLook():P==='sounds'?pgSounds():P==='keys'?pgKeys():pgApp();
  $('#settings').innerHTML=`<div class="set"><div class="snav"><div class="brand"><svg viewBox="0 0 24 24" class="logo"><use href="#i-tomato"/></svg>Focus Grove</div><div class="lab">SETTINGS</div>${nav}</div><div class="spage"><button class="ib xclose" data-x="close" aria-label="Close settings">${icon('x')}</button>${body}</div></div>`;bindFileInputs();
  if(P==='app'){refreshDesk();refreshUpd()}}

function pgTimer(){const pid=U.setPid,r=rhythmFor(pid,SD),used=projList().filter(p=>(SD.prRhythm[p.id]||'default')===r.id).length;
  const tot=r.blocks.reduce((s,b)=>s+b.m,0),sum=k=>r.blocks.filter(b=>b.k===k).reduce((s,b)=>s+b.m,0);
  const sel=U.selBlk>=0&&r.blocks[U.selBlk]?r.blocks[U.selBlk]:null;const hasL=r.blocks.some(b=>b.k==='l');const d=dirty();
  return `<h2>Timer setup</h2><div class="rbox">
  <div class="rtop"><div><div class="lb">When I work on</div><select class="sel bg" data-x="pid" aria-label="Activity">${projList().map(p=>`<option value="${esc(p.id)}"${p.id===pid?' selected':''}>● ${esc(p.name)}</option>`).join('')}</select></div>${icon('arrow')}
  <div><div class="lb">the timer repeats<button class="ib" data-x="dup" title="Duplicate this rhythm" aria-label="Duplicate rhythm" style="width:30px;height:30px">${icon('copy')}</button></div><select class="sel bg" data-x="rid" aria-label="Rhythm">${SD.rhythms.map(x=>`<option value="${esc(x.id)}"${x.id===r.id?' selected':''}>${esc(x.name)}</option>`).join('')}<option value="__new">+ New rhythm</option></select><div class="d" style="margin-top:6px">Used by ${used} activit${used===1?'y':'ies'}</div></div></div>
  <div class="rname"><input class="inp" data-x="rname" value="${esc(r.name)}" maxlength="40" aria-label="Rhythm name">${r.id!=='default'?`<button class="btn sm" data-x="rdel">${icon('trash')}Delete rhythm</button>`:''}</div>
  <div class="blocks" id="blocks">${r.blocks.map((b,i)=>`<div class="blk ${b.k}${U.selBlk===i?' sel':''}" data-x="blk" data-i="${i}" style="width:${bw(b.m)}px" role="button" tabindex="0" aria-label="${KIND[b.k].n} ${b.m} minutes"><div><b>${b.m}</b><small> min</small></div><small>${KIND[b.k].n}</small><span class="hd" data-i="${i}" title="Drag to change duration"></span></div>`).join('')}<div class="blk rep" title="The rhythm starts over after the last block">${icon('repeat')}</div></div>
  ${sel?`<div class="bed"><select class="sel" data-x="bk" aria-label="Block type">${opts({f:'Focus',b:'Break',l:'Long break'},sel.k)}</select><button class="btn sm" data-x="bm" data-v="-5">−5</button><button class="btn sm" data-x="bm" data-v="-1">−1</button><input class="inp" type="number" min="1" max="240" value="${sel.m}" data-x="bmin" style="width:76px" aria-label="Minutes"><button class="btn sm" data-x="bm" data-v="1">+1</button><button class="btn sm" data-x="bm" data-v="5">+5</button><span class="d">min</span><span class="sp"></span><button class="btn sm" data-x="mv" data-v="-1" aria-label="Move left">${icon('chevl')}</button><button class="btn sm" data-x="mv" data-v="1" aria-label="Move right">${icon('chevr')}</button><button class="btn sm" data-x="brm"${r.blocks.length<2?' disabled':''}>${icon('trash')}Remove</button></div>`:''}
  <div class="sum"><b>One round lasts ${fmtHM(tot)}</b><span><i style="background:${KIND.f.c}"></i>Focus ${fmtHM(sum('f'))}</span><span><i style="background:${KIND.b.c}"></i>Break ${fmtHM(sum('b'))}</span><span><i style="background:${KIND.l.c}"></i>Long break ${fmtHM(sum('l'))}</span></div>
  <div class="radd"><span>Pick a block to change its length or move it.<br>Drag its handle to change duration.</span><span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-x="add" data-v="f">+ Focus</button><button class="btn sm" data-x="add" data-v="b">+ Break</button><button class="btn sm" data-x="add" data-v="l">+ Long break</button></span></div></div>
  <div class="sg" style="margin-top:14px;align-items:start"><div style="display:grid;gap:10px;align-content:start"><div class="sc nw"><div><div class="t">Auto-start next cycle</div><div class="d">Focus starts by itself when a break ends</div></div>${tg('auto',S.settings.autoStart,'Auto-start next cycle')}</div>
  <div class="sc nw"><div><div class="t">Auto-start breaks</div><div class="d">Break starts by itself when focus ends</div></div>${tg('autob',S.settings.autoBreak,'Auto-start breaks')}</div></div>
  <div class="sc"><div><div class="t">Day start</div><div class="d">Late-night sessions count toward the previous day</div></div><input type="time" class="inp" style="width:auto;font-family:var(--fm)" data-x="day" value="${esc(SD.dayStart)}" aria-label="Day start"></div></div>
  <div class="sfoot"><span class="d">${d?'You have unsaved changes':'No changes to save'}</span><span class="sp"></span><button class="btn" data-x="discard"${d?'':' disabled'}>Discard changes</button><button class="btn pri" data-x="save"${d?'':' disabled'}>Save changes</button></div>`}

function pgSounds(){const s=S.settings.sound,m=S.settings.music;
  return `<h2>Sounds</h2><div class="lab">SOUNDS</div><div class="sg"><div class="sc"><div><div class="t">Sounds enabled</div><div class="d">Off mutes everything, including white noise and music</div></div>${tg('son',s.on,'Sounds enabled')}</div><div class="sc"><div><div class="t">Master volume</div><div class="d">Alerts, white noise and music</div></div><span style="display:flex;align-items:center;gap:10px;flex:1;justify-content:flex-end"><input type="range" min="0" max="1" step="0.01" value="${s.vol}" data-x="svol" aria-label="Master volume"><span class="d" id="svl" style="width:36px">${Math.round(s.vol*100)}%</span></span></div></div>
  <div class="sg" style="margin-top:10px">${[['start','Start sound'],['stop','Stop sound'],['end','Cycle-end sound']].map(([k,l])=>`<div class="sc col"><span class="t">${l}</span><div style="display:flex;gap:8px"><select class="sel" style="flex:1" data-x="snd" data-k="${k}" aria-label="${l}">${sndOpts(s[k])}</select><button class="btn sm" data-x="prev" data-k="${k}" aria-label="Preview ${l}" style="width:38px;height:38px;padding:0">${icon('play')}</button></div></div>`).join('')}</div>
  <div class="lab">YOUR SOUNDS</div><div class="sc col"><div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><div class="t">Add your own alert sounds</div><div class="d">Short MP3, WAV or OGG clips, up to 5 MB. They show under “Your sounds” in the menus above and sync to your devices.</div></div><label class="btn sm pri">${icon('plus')}Add sound<input type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a" hidden data-x="sndup"></label></div>
  ${S.settings.customSounds.length?`<div class="csl">${S.settings.customSounds.map(x=>`<div class="csr"><button class="btn sm" data-x="sndplay" data-v="${esc(x.key)}" aria-label="Play ${esc(x.name)}" style="width:34px;padding:0">${icon('play')}</button><span class="cn">${esc(x.name)}</span>${x.key.startsWith('cl:')?'<span class="d">this device</span>':''}${!customUrl(x.key)?'<span class="d">not on this device</span>':''}<button class="btn sm" data-x="snddel" data-v="${esc(x.key)}">${icon('trash')}Remove</button></div>`).join('')}</div>`:''}</div>
  <div class="lab">MUSIC &amp; WHITE NOISE</div><div class="sg"><div class="sc"><span class="t">Background sound</span><select class="sel" data-x="mtype" aria-label="Background sound">${opts(MUSIC,m.type)}</select></div>
  <div class="sc"><span class="t">Music volume</span><span style="display:flex;align-items:center;gap:10px;flex:1;justify-content:flex-end"><input type="range" min="0" max="1" step="0.01" value="${m.vol}" data-x="mvol" aria-label="Music volume"><span class="d" id="mvl" style="width:36px">${Math.round(m.vol*100)}%</span></span></div>
  <div class="sc"><span class="t">Start music</span><select class="sel" data-x="mwhen" aria-label="When to play">${opts({focus:'Focus only',both:'Focus and breaks'},m.when)}</select></div>
  <div class="sc"><span class="t">Track order</span><select class="sel" data-x="morder" aria-label="Track order">${opts({in:'In order',shuffle:'Shuffle'},m.order)}</select></div></div>
  <div class="sc" style="margin-top:10px"><div><div class="t">Music source</div><div class="d">${mFiles.length?`${mFiles.length} file${mFiles.length>1?'s':''} picked on this device`:'Built-in generated sounds. Files you pick stay on this device.'}</div></div><span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-x="mtest">${icon('play')}Test 5 s</button><label class="btn sm">Choose files…<input type="file" accept="audio/*" multiple hidden data-x="mfiles"></label></span></div>`}

function sndOpts(cur){const cs=S.settings.customSounds;return `<optgroup label="Built-in">${opts(SND,cur)}</optgroup>`+(cs.length?`<optgroup label="Your sounds">${cs.map(x=>`<option value="${esc(x.key)}"${x.key===cur?' selected':''}>${esc(x.name)}</option>`).join('')}</optgroup>`:'')}
async function addSound(file){if(!file)return;if(!/^audio\//.test(file.type)&&!/\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i.test(file.name)){toast('Pick an audio file, such as MP3 or WAV');return}
  if(file.size>5*1024*1024){toast('Keep sounds under 5 MB. A short clip works best.');return}
  const name=file.name.replace(/\.[^.]+$/,'').slice(0,40)||'My sound';let assets=null,key;
  try{assets=window.claude&&claude.use?await claude.use('assets'):null}catch(e){}
  if(assets){try{const r=await assets.upload(file);key='cs:'+r.id}catch(e){console.error(e);assets=null}}
  if(!assets){if(file.size>1.5*1024*1024){toast('Without sync, sounds must be under 1.5 MB');return}
    const url=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(file)});const id=uid();localSnd[id]=url;
    try{localStorage.setItem('focus-grove-snd',JSON.stringify(localSnd))}catch(e){delete localSnd[id];toast('Not enough space on this device for that sound');return}key='cl:'+id}
  S.settings.customSounds=[...S.settings.customSounds,{key,name}];saveSettings();renderSettings();playSound(key,true);
  toast(assets?`Added “${name}”. Pick it in any sound menu.`:`Added “${name}” on this device only`)}
async function removeSound(key){const s=S.settings;s.customSounds=s.customSounds.filter(x=>x.key!==key);
  for(const k of['start','stop','end'])if(s.sound[k]===key)s.sound[k]=DEF.sound[k];
  if(key.startsWith('cs:')){try{const a=await claude.use('assets');a&&a.delete(key.slice(3)).catch(()=>{})}catch(e){}}else{delete localSnd[key.slice(3)];try{localStorage.setItem('focus-grove-snd',JSON.stringify(localSnd))}catch(e){}}
  saveSettings();renderSettings();toast('Sound removed')}
function pgKeys(){const k=[['Space','Start or pause'],['S','Skip to the next block'],['X','Stop (stopwatch: stop and log)'],['T','Open the full timer'],['M','Mini timer on or off'],['F','Fullscreen timer'],['W','White noise on or off'],['V','Mute or unmute all sound'],['N','Add a new task'],['R','Open the report'],[',','Open settings'],['Esc','Close the top panel']];
  return `<h2>Shortcuts</h2><div class="sc col" style="padding:6px 16px"><table class="kt"><tbody>${k.map(([a,b])=>`<tr><td>${b}</td><td><kbd>${esc(a)}</kbd></td></tr>`).join('')}</tbody></table></div>
  <div class="lab">DESKTOP APP</div><div class="sc"><div><div class="t">Global start / pause</div><div class="d"><kbd>Alt+Shift+P</kbd> works from any app once the installed app has the shortcut permission. Turn it on under App.</div></div></div>`}

function pgApp(){const s=S.settings,inApp=!!(desk&&desk.window);
  const perm=n=>deskPerm[n]||'unavailable';
  const pRow=(n,t,d)=>`<div class="sc"><div><div class="t">${t}</div><div class="d">${d}</div></div>${perm(n)==='granted'?'<span class="d" style="color:var(--leaf)">On</span>':perm(n)==='denied'?`<button class="btn sm" data-x="manage">Manage permissions</button>`:`<button class="btn sm" data-x="perm" data-v="${n}">Turn on</button>`}</div>`;
  return `<h2>App</h2><div class="sc" style="margin-bottom:6px"><div><div class="t">Focus Grove ${APP_VERSION}</div><div class="d" id="verMsg">${window.FG_STANDALONE?'Windows app':IN_CLAUDE?'Running inside Claude':'Website and phone app'}</div></div>${!IN_CLAUDE&&!window.FG_STANDALONE?'<button class="btn sm" data-x="webupd">Check for updates</button>':''}</div><div class="lab">DEVICES &amp; SYNC</div>${!IN_CLAUDE?ghCard()+`<div class="sg" style="margin-top:10px"><div class="sc"><div><div class="t">${window.FG_STANDALONE?'This app':'Install on your phone'}</div><div class="d">${window.FG_STANDALONE?'Focus Grove for Windows. Works offline and syncs through GitHub when online.':'On Android, open this page in Chrome, tap ⋮ › Add to Home screen (or Install app). It then opens like an app and works offline.'}</div></div></div></div>`:`
  <div class="sc"><div><div class="t">Sync</div><div class="d">${window.FG_STANDALONE?(shellState.net==='signin'?'Sign in to Claude once and this app syncs with your account on all your devices. Until then, everything is saved on this PC.':'You are working offline. Everything is saved on this PC and syncs to your Claude account automatically as soon as you are back online.'):sync==='local'?'Not signed in, so everything stays in this browser only. Open this app while signed in to Claude to sync.':'Tasks, settings, history and the running timer are saved to your Claude account and stay in sync on every device where you open this app.'}</div></div>${window.FG_shell?`<span style="display:flex;gap:8px;align-items:center"><span class="sync" data-s="${sync}"><i></i><b>${SYNC_TXT[sync]}</b></span><button class="btn sm${shellState.net==='signin'?' pri':''}" data-x="connect">${shellState.net==='signin'?'Sign in to Claude':'Connect now'}</button></span>`:`<span class="sync" data-s="${sync}"><i></i><b>${SYNC_TXT[sync]}</b></span>`}</div>
  <div class="sg" style="margin-top:10px"><div class="sc"><div><div class="t">${window.FG_STANDALONE?'This app':'Windows &amp; Linux app'}</div><div class="d" id="deskTxt">${window.FG_STANDALONE?'Focus Grove for Windows. Works offline and syncs with your account when online.':inApp?'You are in the installed app.':'Install from the Claude desktop app for its own window, tray icon and notifications.'}</div></div><span id="deskBtn"></span></div>
  ${window.FG_STANDALONE?'':`<div class="sc"><div><div class="t">Android</div><div class="d">Open this app’s link in the Claude app or in Chrome while signed in. In Chrome, use Add to Home screen for a one-tap icon.</div></div></div>`}</div>`}
  ${inApp?`<div class="lab">DESKTOP PERMISSIONS</div><div class="sg">${pRow('notifications','Notifications','A system alert when a block ends')}${pRow('menu-bar','Tray icon','Start, pause and skip from the system tray')}${pRow('shortcuts','Global shortcut','Alt+Shift+P starts or pauses from any app')}</div>`:
   (window.Notification?`<div class="lab">NOTIFICATIONS</div><div class="sc"><div><div class="t">Browser notifications</div><div class="d">${Notification.permission==='granted'?'On.':(IN_CLAUDE?'May be blocked inside Claude. The app always plays a sound and shows a banner.':'Get an alert when a block ends, even while the app is in the background.')}</div></div>${Notification.permission==='granted'?'':'<button class="btn sm" data-x="wnotif">Allow</button>'}</div>`:'')}
  ${window.FG_updates?`<div class="lab">UPDATES</div>${updCard()}<p class="d" style="margin:8px 2px 0">When you're online, the app checks your Focus Grove website on GitHub Pages about every 6 hours, downloads new versions and keeps them for offline use.</p>`:''}
  <div class="lab">LISTS &amp; GOALS</div><div class="sg"><div class="sc"><span class="t">Tasks list colour</span><div class="sw">${PALETTE.map(c=>`<button data-x="icol" data-v="${c}" class="${s.inboxColor===c?'on':''}" style="background:${c}" aria-label="Colour"></button>`).join('')}</div></div>
  <div class="sc"><span class="t">Daily focus goal (hours)</span><input class="inp" type="number" min="0.5" max="16" step="0.5" value="${s.goalH}" data-x="goalH" style="width:84px"></div>
  <div class="sc"><span class="t">Daily session goal</span><input class="inp" type="number" min="1" max="40" value="${s.goalN}" data-x="goalN" style="width:84px"></div></div>
  <div class="lab">EXPORT &amp; IMPORT</div><div class="sc"><div><div class="t">Download all your data</div><div class="d">An Excel workbook with focus hours by day, week, month and year, plus every session, task and project</div></div><span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm pri" data-x="xlsx">${icon('dl')}Export to Excel</button><button class="btn sm" data-x="csv">CSV</button></span></div>
  <div class="sc col" style="margin-top:10px"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center"><div><div class="t">Import from Excel or CSV</div><div class="d">Bring back a Focus Grove export, or a task or session list from another app. You see what's new before anything is added, and nothing is duplicated.</div></div><label class="btn sm pri">${icon('dl')}Import file…<input type="file" accept=".xlsx,.xls,.xlsm,.ods,.csv,.tsv,.txt" hidden data-x="impfile"></label></div><div id="impPlan" class="impplan" hidden></div></div>
  <div class="lab">BACKUP</div><div class="sc"><div><div class="t">Copy or restore your data</div><div class="d">${Object.keys(S.tasks).length} tasks · ${Object.keys(S.sessions).length} sessions · ${Object.keys(S.projects).length} projects</div></div><span style="display:flex;gap:8px"><button class="btn sm" data-x="export">${icon('copy')}Copy as JSON</button><button class="btn sm" data-x="importShow">Import…</button></span></div>
  <div id="impBox" hidden class="sc col" style="margin-top:10px"><textarea class="inp" id="impTxt" rows="5" placeholder="Paste a backup copied from Focus Grove"></textarea><div style="display:flex;justify-content:flex-end"><button class="btn sm pri" data-x="import">Import and merge</button></div></div>
  <div class="sfoot"><span class="d">Usage statistics stay in your own account.</span><span class="sp"></span><button class="btn" data-x="reset">${U.resetArm?'Click again to reset settings':'Reset settings'}</button></div>`}

function bgPicker(t){const cur=t==='full'?fullBg():(S.settings.bgMini||'col:#111114');const dim=t==='full'?S.settings.bgFullDim||0:S.settings.bgMiniDim||0;
  const tile=(key,label,extra)=>`<button class="bgt${cur===key?' on':''}" data-x="bg" data-t="${t}" data-v="${esc(key)}" style="background:${bgStyle(key)}" aria-label="${esc(label)}">${extra||''}<span>${esc(label)}</span></button>`;
  const imgs=[...S.settings.bgImages.map(id=>'img:'+id),...Object.keys(localImgs).map(id=>'loc:'+id)];
  return `<div class="bgs">${Object.keys(SCENES).map(k=>tile('scene:'+k,SCENES[k])).join('')}${GRADS.map((g,i)=>tile('grad:'+i,'Gradient '+(i+1))).join('')}${COLS.map(c=>tile('col:'+c,c==='#e9e4da'?'Paper':'Solid')).join('')}${imgs.map((k,i)=>`<div class="bgw">${tile(k,k.startsWith('loc')?'This device':'Your image')}<button class="bgdel" data-x="bgdel" data-v="${esc(k)}" aria-label="Remove image">${icon('x')}</button></div>`).join('')}<label class="bgt up">${icon('plus')}<span>Upload image</span><input type="file" accept="image/*" hidden data-x="bgup" data-t="${t}"></label></div>
  <div class="sc" style="margin-top:10px"><span class="t">Darken</span><span style="display:flex;align-items:center;gap:10px;flex:1;justify-content:flex-end"><input type="range" min="0" max="0.8" step="0.05" value="${dim}" data-x="bgdim" data-t="${t}" aria-label="Darken background"><span class="d" style="width:36px">${Math.round(dim*100)}%</span></span></div>`}
function pgLook(){const s=S.settings;return `<h2>Appearance</h2><div class="lab">MINI TIMER STYLE</div><div class="mstyles">${Object.entries(MSTYLES).map(([k,l])=>`<button class="mst${s.miniStyle===k?' on':''}" data-x="mstyle" data-v="${k}">${k==='digital'?'<b style="font:500 22px var(--fm)">24:01</b>':k==='simple'?'<b style="font:300 24px var(--ff);letter-spacing:-.02em">24:01</b>':k==='analog'?icon('dial'):'<b class="fprev"><i>24</i><i>01</i></b>'}<span>${l}</span></button>`).join('')}</div>
  <div class="sc" style="margin-top:10px"><span class="t">Flip clock card colour</span><div class="sw">${['#151515','#000000','#1d2330','#2a1d1a','#1d2a22','#2c2c2c','#3a3a40','#4a2c6b'].map(c=>`<button data-x="fcol" data-v="${c}" class="${(s.flipCard||'#151515')===c?'on':''}" style="background:${c};border:1px solid #555" aria-label="Card colour"></button>`).join('')}</div></div>
  <div class="lab">MINI TIMER BACKGROUND</div>${bgPicker('mini')}
  <div class="lab">FULL TIMER BACKGROUND</div>${bgPicker('full')}
  <p class="d" style="margin-top:14px">Images you upload are resized and saved to your Claude account, so they show on all your devices. If you're not signed in, they stay on this device only.</p>
  <div class="sfoot"><span class="sp"></span><button class="btn pri" data-x="trymini">${icon('mini')}Open mini timer</button></div>`}
let updInfo=null;
const fdt=t=>{if(!t)return'never';const d=new Date(t);return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`};
function updCard(){const i=updInfo;if(!i)return `<div class="sc" id="updCard"><div><div class="t">Automatic updates</div><div class="d">Loading…</div></div></div>`;
  const ver=i.using==='update'?`Updated ${fdt(i.updatedAt)}`:`Built-in version from ${fdt(i.builtAt)}`;
  const btn=i.status==='ready'?`<button class="btn sm pri" data-x="${FG_updates.apply?'updapply':'updrestart'}">${FG_updates.apply?'Install now':'Restart to update'}</button>`:i.status==='signin'?`<button class="btn sm pri" data-x="updsignin">Sign in to Claude</button>`:'';
  return `<div class="sc col" id="updCard"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center"><div><div class="t">Automatic updates</div><div class="d">Running ${APP_VERSION} · ${esc(ver)} · last checked ${esc(fdt(i.lastCheck))}</div><div class="d">From: ${i.site?esc(i.site):'not set yet (connect GitHub sync)'}${FG_updates.setSite?' · <button class="lnk" data-x="updsiteedit">change</button>':''}</div><div class="d" style="margin-top:4px;color:${i.status==='error'?'#ff8a73':i.status==='ready'?'#7fd3a0':'var(--mut)'}">${esc(i.msg||'')}</div></div><span style="display:flex;gap:8px;flex-wrap:wrap">${btn}<button class="btn sm" data-x="updcheck"${i.status==='checking'?' disabled':''}>${i.status==='checking'?'Checking…':'Check now'}</button></span></div><div id="updSite" hidden style="margin-top:10px"><div style="display:flex;gap:8px;flex-wrap:wrap"><input class="inp" id="updSiteIn" value="${esc(i.site||'')}" placeholder="https://your-username.github.io/focus-grove/" style="flex:1;min-width:240px"><button class="btn sm pri" data-x="updsitesave">Save</button></div><div class="d" style="margin-top:4px">The address of your Focus Grove website on GitHub Pages.</div></div></div>`}
async function refreshUpd(){if(!window.FG_updates)return;try{updInfo=await FG_updates.info()}catch(e){}const el=$('#updCard');if(el)el.outerHTML=updCard()}
/* phone / website: check the site for a newer version and reload into it */
async function webUpdateCheck(btn){const msg=$('#verMsg');btn.disabled=true;btn.textContent='Checking…';
  try{const r=await fetch('files.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error(r.status);const j=await r.json();
    const reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();if(reg)await reg.update().catch(()=>{});
    if(j.version&&j.version!==APP_VERSION){msg.textContent=`Version ${j.version} is available.`;btn.disabled=false;btn.textContent='Update now';btn.dataset.x='webreload';btn.classList.add('pri')}
    else{msg.textContent='You have the latest version.';btn.disabled=false;btn.textContent='Check for updates'}}
  catch(e){msg.textContent='Could not check right now. Are you online?';btn.disabled=false;btn.textContent='Check for updates'}}
async function webReload(){try{if(window.caches){for(const k of await caches.keys())await caches.delete(k)}}catch(e){}location.reload()}
async function refreshDesk(){const el=$('#deskBtn');if(!el)return;if(!desk||!desk.install||desk.window){el.innerHTML='';return}
  try{deskState=await desk.install.state()}catch(e){deskState='unavailable'}
  const el2=$('#deskBtn');if(!el2)return;
  el2.innerHTML=deskState==='available'?`<button class="btn sm pri" data-x="install">${icon('dl')}Install app</button>`:deskState==='installed'?(desk.install.open?`<button class="btn sm" data-x="openapp">Open app</button>`:'<span class="d">Installed</span>'):'';
  if(deskState==='unavailable'){const t=$('#deskTxt');if(t)t.textContent='Open this page in the Claude desktop app on Windows or Linux to install it.'}}

function curR(){return rhythmFor(U.setPid,SD)}
$('#settings').addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(!b||b.tagName==='SELECT'||(b.tagName==='INPUT'&&b.type!=='checkbox'))return;const x=b.dataset.x,v=b.dataset.v;let r;
  switch(x){
    case'close':closeOv('settings');return;
    case'page':U.setPage=v;U.selBlk=-1;break;
    case'blk':U.selBlk=U.selBlk===+b.dataset.i?-1:+b.dataset.i;break;
    case'bm':r=curR();if(r.blocks[U.selBlk])r.blocks[U.selBlk].m=clamp(r.blocks[U.selBlk].m+ +v,1,240);break;
    case'mv':{r=curR();const i=U.selBlk,j=i+ +v;if(j>=0&&j<r.blocks.length){[r.blocks[i],r.blocks[j]]=[r.blocks[j],r.blocks[i]];U.selBlk=j}break}
    case'brm':r=curR();if(r.blocks.length>1){r.blocks.splice(U.selBlk,1);U.selBlk=-1}break;
    case'add':r=curR();if(r.blocks.length>=60){toast('A rhythm can have up to 60 blocks');return}r.blocks.push({k:v,m:v==='f'?25:v==='b'?5:15});U.selBlk=r.blocks.length-1;renderSettings();{const bl=$('#blocks');if(bl)bl.scrollLeft=bl.scrollWidth}toast(`${KIND[v].n} added at the end. Press Save changes to keep it.`);return;
    case'dup':{r=curR();const n={id:'r'+uid(),name:r.name+' copy',blocks:clone(r.blocks)};SD.rhythms.push(n);SD.prRhythm[U.setPid]=n.id;break}
    case'rdel':{r=curR();SD.rhythms=SD.rhythms.filter(x=>x.id!==r.id);for(const k in SD.prRhythm)if(SD.prRhythm[k]===r.id)delete SD.prRhythm[k];U.selBlk=-1;break}
    case'auto':S.settings.autoStart=SD.autoStart=!S.settings.autoStart;saveSettings();toast(S.settings.autoStart?'Focus will start by itself after each break':'Focus waits for you after a break');break;
    case'autob':S.settings.autoBreak=SD.autoBreak=!S.settings.autoBreak;saveSettings();toast(S.settings.autoBreak?'Breaks will start by themselves after focus':'Breaks wait for you after focus');break;
    case'discard':SD=clone(S.settings);U.selBlk=-1;break;
    case'save':S.settings.rhythms=clone(SD.rhythms);S.settings.prRhythm=clone(SD.prRhythm);S.settings.dayStart=SD.dayStart;
      {const rr=rhythm();if(S.timer.idx>=rr.blocks.length){S.timer.idx=0;if(S.timer.status==='idle')saveTimer()}}saveSettings();SD=clone(S.settings);toast('Timer setup saved');break;
    case'son':toggleMute();break;
    case'sndplay':playSound(v,true);return;
    case'snddel':if(b.dataset.arm!=='1'){b.dataset.arm='1';b.lastChild.textContent='Confirm';return}removeSound(v);return;
    case'prev':playSound(S.settings.sound[b.dataset.k],true);return;
    case'mtest':unlockAudio();if(S.settings.music.type==='off'){toast('Pick a background sound first');return}mTest=Date.now()+5000;musicSync();return;
    case'perm':askDesk(v);return;
    case'manage':desk&&desk.permissions.manage().then(async()=>{deskPerm=await desk.permissions.state();renderSettings()}).catch(()=>{});return;
    case'install':desk.install.request().then(()=>refreshDesk()).catch(console.error);return;
    case'openapp':desk.install.open().catch(console.error);return;
    case'wnotif':try{Notification.requestPermission().then(()=>renderSettings()).catch(()=>toast('Notifications are blocked here'))}catch(e){toast('Notifications are blocked here')}return;
    case'bg':S.settings[b.dataset.t==='full'?'bgFull':'bgMini']=v;saveSettings();applyScene();break;
    case'bgdel':if(b.dataset.arm!=='1'){b.dataset.arm='1';b.classList.add('arm');toast('Click × again to remove this image');return}removeBgImage(v);return;
    case'mstyle':S.settings.miniStyle=v;saveSettings();break;
    case'fcol':S.settings.flipCard=v;saveSettings();break;
    case'trymini':closeOv('settings');openMini();return;
    case'updcheck':if(window.FG_updates){updInfo=Object.assign({},updInfo||{},{status:'checking',msg:'Checking for updates…'});$('#updCard').outerHTML=updCard();FG_updates.check().then(i=>{updInfo=i;const el=$('#updCard');if(el)el.outerHTML=updCard()})}return;
    case'updsignin':case'connect':window.FG_shell?FG_shell.connect(x==='updsignin'||shellState.net==='signin'):window.FG_updates&&FG_updates.signIn();return;
    case'updrestart':window.FG_updates&&FG_updates.restart();return;
    case'updapply':flushLocal();FG_updates.apply();return;
    case'updsiteedit':$('#updSite').hidden=!$('#updSite').hidden;return;
    case'updsitesave':FG_updates.setSite($('#updSiteIn').value).then(ok=>{toast(ok?'Update address saved. Checking now…':'That address doesn\'t look right. It should start with https://');if(ok)setTimeout(refreshUpd,4000)});return;
    case'ghconnect':{const err=$('#ghErr');err.textContent='';b.disabled=true;b.textContent='Connecting…';
      ghConnect($('#ghOwner').value,$('#ghRepo').value,$('#ghToken').value).then(()=>renderSettings()).catch(e=>{err.textContent=e.message;b.disabled=false;b.textContent='Connect'});return}
    case'ghsync':ghSync();return;
    case'ghtoken':$('#ghTok').hidden=!$('#ghTok').hidden;return;
    case'ghtoksave':{const t=$('#ghNewTok').value.trim();if(t.length<20){toast('Paste the new token first');return}ghConnect(gh.owner,gh.repo,t).then(()=>renderSettings()).catch(e=>toast(e.message));return}
    case'ghoff':if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='Click again to disconnect';return}ghDisconnect();toast('GitHub sync is off on this device. Your data stays here and in the repository.');break;
    case'impcancel':pendingPlan=null;$('#impPlan').hidden=true;return;
    case'impgo':applyImport();return;
    case'webupd':webUpdateCheck(b);return;
    case'webreload':webReload();return;
    case'xlsx':exportExcel(b);return;
    case'csv':exportCSV();return;
    case'icol':S.settings.inboxColor=v;saveSettings();break;
    case'export':{const txt=JSON.stringify({app:'focus-grove',v:1,settings:S.settings,tasks:S.tasks,projects:S.projects,sessions:S.sessions});
      if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(()=>toast('Backup copied. Paste it somewhere safe.'),()=>{$('#impBox').hidden=false;$('#impTxt').value=txt;toast('Copy the text from the box')});else{$('#impBox').hidden=false;$('#impTxt').value=txt}return}
    case'importShow':$('#impBox').hidden=!$('#impBox').hidden;return;
    case'import':{let j;try{j=JSON.parse($('#impTxt').value)}catch(err){toast('That is not a valid backup');return}if(!j||j.app!=='focus-grove'){toast('That is not a Focus Grove backup');return}
      let n=0;for(const k of ['projects','tasks','sessions'])for(const o of Object.values(j[k]||{}))if(o&&o.id&&!S[k][o.id]){put(k,o);n++}
      if(j.settings){S.settings=mergeSet(j.settings);saveSettings();SD=clone(S.settings)}toast(`Imported ${n} items`);break}
    case'reset':if(!U.resetArm){U.resetArm=true;break}U.resetArm=false;S.settings=mergeSet({});saveSettings();SD=clone(S.settings);applyScene();toast('Settings reset. Tasks and history were kept.');break;
    default:return}
  renderSettings()});
$('#settings').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('.blk[data-i]'))e.target.click()});
$('#settings').addEventListener('change',onSettingsChange);
function onSettingsChange(e){const t=e.target,x=t.dataset.x;if(!x)return;if(t.type==='file'&&e.type!=='direct')return;let r;
  switch(x){
    case'pid':U.setPid=t.value;U.selBlk=-1;break;
    case'rid':if(t.value==='__new'){const n={id:'r'+uid(),name:'New rhythm',blocks:[{k:'f',m:25},{k:'b',m:5},{k:'f',m:25},{k:'b',m:5},{k:'f',m:25},{k:'l',m:15}]};SD.rhythms.push(n);SD.prRhythm[U.setPid]=n.id}else SD.prRhythm[U.setPid]=t.value;U.selBlk=-1;break;
    case'rname':curR().name=t.value.trim()||'Untitled rhythm';break;
    case'bk':r=curR();if(r.blocks[U.selBlk])r.blocks[U.selBlk].k=t.value;break;
    case'bmin':r=curR();if(r.blocks[U.selBlk])r.blocks[U.selBlk].m=clamp(parseInt(t.value)||1,1,240);break;
    case'day':SD.dayStart=t.value||'00:00';break;
    case'snd':S.settings.sound[t.dataset.k]=t.value;playSound(t.value,true);saveSettings();break;
    case'svol':S.settings.sound.vol=+t.value;musicVol();saveSettings();playSound('tap',true);break;
    case'mvol':S.settings.music.vol=+t.value;musicVol();saveSettings();break;
    case'mtype':S.settings.music.type=t.value;if(t.value==='off')stopMusic(true);saveSettings();musicSync();if(t.value==='files'&&!mFiles.length)toast('Now choose your music files');break;
    case'mwhen':S.settings.music.when=t.value;saveSettings();break;
    case'morder':S.settings.music.order=t.value;saveSettings();break;
    case'mfiles':mFiles=[...t.files];mIdx=0;if(mFiles.length){S.settings.music.type='files';saveSettings();toast(`${mFiles.length} track${mFiles.length>1?'s':''} ready for this session`)}break;
    case'impfile':if(t.files[0])startImport(t.files[0]);t.value='';return;
    case'sndup':addSound(t.files[0]);t.value='';return;
    case'bgup':addBgImage(t.files[0],t.dataset.t);t.value='';return;
    case'bgdim':S.settings[t.dataset.t==='full'?'bgFullDim':'bgMiniDim']=+t.value;saveSettings();applyScene();break;
    case'scene':S.settings.scene=t.value;saveSettings();applyScene();break;
    case'goalH':S.settings.goalH=clamp(+t.value||3,.5,16);saveSettings();break;
    case'goalN':S.settings.goalN=clamp(parseInt(t.value)||12,1,40);saveSettings();break;
    default:return}
  t.blur&&t.blur();renderSettings()}
/* file inputs get their own handler, so a file chosen in a picker still arrives if the page redrew meanwhile */
function bindFileInputs(){for(const i of $$('#settings input[type=file]'))i.onchange=ev=>onSettingsChange({target:ev.target,type:'direct'})}
$('#settings').addEventListener('input',e=>{const t=e.target;if(t.dataset.x==='svol'){S.settings.sound.vol=+t.value;musicVol();const l=$('#svl');if(l)l.textContent=Math.round(t.value*100)+'%'}if(t.dataset.x==='mvol'){S.settings.music.vol=+t.value;musicVol();const l=$('#mvl');if(l)l.textContent=Math.round(t.value*100)+'%'}});
/* drag a block's handle to change its duration */
$('#settings').addEventListener('pointerdown',e=>{const hd=e.target.closest('.hd');if(!hd)return;e.preventDefault();e.stopPropagation();const i=+hd.dataset.i,r=curR(),el=hd.parentNode,x0=e.clientX,m0=r.blocks[i].m;let moved=false;
  hd.setPointerCapture(e.pointerId);
  const mv=ev=>{const m=clamp(m0+Math.round((ev.clientX-x0)/5),1,240);if(m!==r.blocks[i].m){moved=true;r.blocks[i].m=m;el.style.width=bw(m)+'px';el.querySelector('b').textContent=m}};
  const up=()=>{hd.removeEventListener('pointermove',mv);hd.removeEventListener('pointerup',up);hd.removeEventListener('pointercancel',up);U.selBlk=i;renderSettings()};
  hd.addEventListener('pointermove',mv);hd.addEventListener('pointerup',up);hd.addEventListener('pointercancel',up)});
$('#settings').addEventListener('click',e=>{if(e.target.closest('.hd'))e.stopPropagation()},true);

/* ---------- boot ---------- */
loadLocal();applyScene();buildRing();renderEst();renderAll();
try{window.FG_bootOk&&window.FG_bootOk()}catch(e){}
ghInit();
if(!IN_CLAUDE&&!window.FG_STANDALONE&&location.protocol==='https:'&&'serviceWorker' in navigator){navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{})}
if(window.FG_shell){FG_shell.onChange(st=>{shellState=st;if(sync==='local')setSync('local');if(!$('#settings').hidden&&U.setPage==='app'&&!$('#settings').contains(document.activeElement))renderSettings()});FG_shell.state().then(st=>{if(st){shellState=st;if(sync==='local')setSync('local')}}).catch(()=>{});
  $('#sync').style.cursor='pointer';$('#sync').addEventListener('click',()=>{if(shellState.net==='signin')FG_shell.connect(true);else if(shellState.net!=='connecting')FG_shell.connect(false)})}
if(window.FG_updates){
  // install a downloaded update by itself, as soon as the timer isn't running
  let applyWanted=false;const tryApply=()=>{if(!applyWanted||S.timer.status==='running'||!FG_updates.apply)return;applyWanted=false;toast('Installing the Focus Grove update…');flushLocal();setTimeout(()=>FG_updates.apply(),1200)};
  FG_updates.onChange(i=>{updInfo=i;if(i.status==='ready'){if(FG_updates.apply){applyWanted=true;if(S.timer.status==='running')toast('An update is ready. It installs when the timer stops.');tryApply()}else toast('A Focus Grove update is ready','Restart',()=>FG_updates.restart())}const el=$('#updCard');if(el)el.outerHTML=updCard()});
  setInterval(tryApply,15000);
  FG_updates.info().then(i=>{if(i&&i.readyPath&&FG_updates.apply){applyWanted=true;tryApply()}}).catch(()=>{});
}
setInterval(tick,250);
setTimeout(()=>{connect();initDesktop()},0);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)renderAll()});
