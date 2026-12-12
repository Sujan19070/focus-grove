'use strict';
/* ---------- GitHub sync ----------
   Your data lives in one file (focus-grove.json) in a private GitHub repository.
   Each device keeps working offline, then merges with that file whenever it is online:
   for every task, project and session the newest change wins, deletions are remembered,
   and settings and the timer follow whichever device changed them last. */
const IN_CLAUDE = !!(window.claude && !window.FG_STANDALONE);           // the claude.ai version can't reach GitHub
const GHK = 'focus-grove-github';
const GH_FILE = 'focus-grove.json';
let gh = null, ghState = { s: 'off', msg: '', at: 0 }, ghBusy = false, ghTimer = null, ghAgain = false, ghLastPush = 0;
try { gh = JSON.parse(localStorage.getItem(GHK) || 'null') } catch (e) {}
const ghApi = () => (gh && gh.api) || localStorage.getItem('fg-gh-api') || 'https://api.github.com';
const GH_TXT = { off: 'This device only', ok: 'Synced', syncing: 'Syncing…', offline: 'Offline · will sync', auth: 'GitHub token problem', err: 'Sync error · will retry' };
function ghSave() { try { gh ? localStorage.setItem(GHK, JSON.stringify(gh)) : localStorage.removeItem(GHK) } catch (e) {} }
function ghActive() { return !IN_CLAUDE && !!(gh && gh.owner && gh.repo && gh.token) }
function ghBadge() {
  if (IN_CLAUDE) return; const el = $('#sync'); if (!el) return;
  const s = ghActive() ? ghState.s : 'off';
  el.dataset.s = { ok: 'ok', syncing: 'wait', offline: 'offline', auth: 'err', err: 'err', off: 'local' }[s] || 'local';
  el.querySelector('b').textContent = s === 'off' ? (gh ? 'This device only' : 'Set up sync') : GH_TXT[s];
  el.title = s === 'off' ? 'Click to connect GitHub sync' : s === 'ok' ? `Synced with ${gh.owner}/${gh.repo}` : (ghState.msg || GH_TXT[s]);
}
function setGh(s, msg) { ghState = { s, msg: msg || '', at: s === 'ok' ? Date.now() : ghState.at }; if (s === 'ok') { gh.lastSync = Date.now(); ghSave() } ghBadge();
  const c = $('#ghCard'); if (c && !c.contains(document.activeElement)) c.outerHTML = ghCard() }

/* text <-> base64 (UTF-8 safe) */
function b64enc(str) { const by = new TextEncoder().encode(str); let s = ''; for (let i = 0; i < by.length; i += 0x8000) s += String.fromCharCode.apply(null, by.subarray(i, i + 0x8000)); return btoa(s) }
function b64dec(b) { const bin = atob(String(b).replace(/\s/g, '')); const by = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) by[i] = bin.charCodeAt(i); return new TextDecoder().decode(by) }

async function ghFetch(path, opt) {
  opt = opt || {};
  const r = await fetch(ghApi() + path, Object.assign({ cache: 'no-store' }, opt, { headers: Object.assign({ Authorization: 'Bearer ' + gh.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, opt.headers || {}) }));
  if (r.status === 401 || r.status === 403) { const e = new Error('auth'); e.status = r.status; throw e }
  return r;
}
async function ghGet() {
  const r = await ghFetch(`/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/contents/${GH_FILE}`);
  if (r.status === 404) return { doc: null, sha: null };
  if (!r.ok) { const e = new Error('get ' + r.status); e.status = r.status; throw e }
  const j = await r.json(); let txt;
  if (j.content && j.encoding === 'base64') txt = b64dec(j.content);
  else {                                                     // files over 1 MB come through the blob API
    const b = await ghFetch(`/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/git/blobs/${j.sha}`);
    if (!b.ok) throw new Error('blob ' + b.status); txt = b64dec((await b.json()).content);
  }
  let doc = null; try { doc = JSON.parse(txt) } catch (e) { throw new Error('The data file in GitHub is not valid JSON') }
  return { doc, sha: j.sha };
}
async function ghPut(txt, sha) {
  const r = await ghFetch(`/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/contents/${GH_FILE}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ message: `Focus Grove sync · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`, content: b64enc(txt) }, sha ? { sha } : {})) });
  if (r.status === 409 || r.status === 422) return false;      // someone else saved first: merge again
  if (!r.ok) { const e = new Error('put ' + r.status); e.status = r.status; throw e }
  return true;
}

/* merge two copies of the data; deterministic so every device produces the same file */
const KINDS = ['projects', 'tasks', 'sessions'];
function mergeDoc(a, b) {
  a = a || {}; b = b || {};
  const out = { app: 'focus-grove', v: 2 }, dels = {}, cut = Date.now() - 120 * DAY;
  for (const src of [a.dels || {}, b.dels || {}]) for (const k in src) if (src[k] > cut) dels[k] = Math.max(dels[k] || 0, src[k]);
  for (const k of KINDS) {
    const A = a[k] || {}, B = b[k] || {}, ids = [...new Set([...Object.keys(A), ...Object.keys(B)])].sort(), o = {};
    for (const id of ids) {
      const x = A[id], y = B[id]; let it = !x ? y : !y ? x : ((y._u || 0) > (x._u || 0) ? y : x);
      if (!it || (dels[k + ':' + id] && dels[k + ':' + id] >= (it._u || 0))) continue;
      o[id] = it;
    }
    out[k] = o;
  }
  for (const key in dels) { const i = key.indexOf(':'), k = key.slice(0, i), id = key.slice(i + 1); if (out[k] && out[k][id] && (out[k][id]._u || 0) > dels[key]) delete dels[key] }
  out.dels = Object.fromEntries(Object.keys(dels).sort().map(k => [k, dels[k]]));
  const sa = a.settings, sb = b.settings; out.settings = !sa ? sb : !sb ? sa : ((sb._u || 0) > (sa._u || 0) ? sb : sa);
  const ta = a.timer, tb = b.timer; out.timer = !ta ? tb : !tb ? ta : ((tb.upd || 0) > (ta.upd || 0) ? tb : ta);
  return out;
}
const localDoc = () => ({ settings: S.settings, timer: S.timer, tasks: S.tasks, projects: S.projects, sessions: S.sessions, dels: S.dels || {} });
function applyDoc(d) {
  if (d.settings) S.settings = mergeSet(d.settings);
  if (d.timer) S.timer = Object.assign({}, S.timer, d.timer);
  S.tasks = d.tasks || {}; S.projects = d.projects || {}; S.sessions = d.sessions || {}; S.dels = d.dels || {};
  ghQuiet = true; saveLocal(); ghQuiet = false; applyScene(); renderAll();
  setTimeout(() => rollRepeats(true), 0);           // another device may have brought in an overdue repeating task
}
let ghQuiet = false;
function ghDirty() { if (!ghActive() || ghQuiet) return; if (navigator.onLine === false && ghState.s !== 'offline') setGh('offline'); clearTimeout(ghTimer); const wait = Math.max(4000, 20000 - (Date.now() - ghLastPush)); ghTimer = setTimeout(ghSync, wait) }
async function ghSync() {
  if (!ghActive()) return;
  if (ghBusy) { ghAgain = true; return }
  if (navigator.onLine === false) { setGh('offline'); return }
  ghBusy = true; clearTimeout(ghTimer); setGh('syncing');
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const r = await ghGet();
      const merged = mergeDoc(r.doc, localDoc());
      const remoteTxt = r.doc ? JSON.stringify(mergeDoc(r.doc, {})) : '';
      const txt = JSON.stringify(merged);
      const localTxt = JSON.stringify(mergeDoc(localDoc(), {}));
      if (txt !== localTxt) applyDoc(merged);                 // bring in changes from other devices
      if (txt === remoteTxt) break;                            // nothing new to upload
      if (await ghPut(txt, r.sha)) { ghLastPush = Date.now(); break }
      await sleep(400 + Math.random() * 600);
    }
    setGh('ok');
  } catch (e) {
    console.warn('GitHub sync', e);
    if (e.status === 401 || e.status === 403) setGh('auth', 'GitHub refused the token. It may have expired, or it lacks Contents read and write access to this repository.');
    else if (navigator.onLine === false || e instanceof TypeError) setGh('offline');
    else setGh('err', String(e.message || e));
  } finally { ghBusy = false; if (ghAgain) { ghAgain = false; ghTimer = setTimeout(ghSync, 1500) } }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function ghConnect(owner, repo, token) {
  owner = owner.trim().replace(/^@/, ''); repo = repo.trim(); token = token.trim();
  if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo) || token.length < 20) throw new Error('Check the username, repository name and token.');
  const prev = gh; gh = Object.assign({}, gh || {}, { owner, repo, token });
  try {
    const r = await ghFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`);
    if (r.status === 404) throw new Error(`Can't find ${owner}/${repo}. Check the name, and that the token was given access to this repository.`);
    if (!r.ok) throw new Error('GitHub answered ' + r.status);
    const j = await r.json();
    if (!j.private) throw new Error(`${owner}/${repo} is public, so anyone could read your data. Make it private (Settings › Danger Zone › Change visibility), then connect again.`);
    if (j.permissions && j.permissions.push === false) throw new Error('This token can read but not write. Give it Contents: Read and write.');
  } catch (e) { gh = prev; if (e.status) throw new Error('GitHub refused the token. Check that it has Contents: Read and write for this repository.'); throw e }
  ghSave(); if (window.FG_setSite) FG_setSite(owner, gh.site || 'focus-grove');
  await ghSync();
  if (ghState.s === 'ok') toast(`Connected to ${owner}/${repo}. Sync is on.`);
}
function ghDisconnect() { gh = null; ghSave(); setGh('off'); ghBadge() }
function ghInit() {
  if (IN_CLAUDE) return;
  ghBadge();
  $('#sync').style.cursor = 'pointer';
  $('#sync').addEventListener('click', () => { if (ghActive()) ghSync(); else openSettings('app') });
  // these work even if sync is switched on later
  setInterval(() => { if (ghActive() && (!document.hidden || window.FG_STANDALONE)) ghSync() }, 60000);
  window.addEventListener('online', () => { if (ghActive()) ghSync() });
  window.addEventListener('offline', () => { if (ghActive()) setGh('offline') });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ghActive()) ghSync() });
  if (!ghActive()) return;
  if (window.FG_setSite) FG_setSite(gh.owner, gh.site || 'focus-grove');
  ghSync();
}

/* settings card */
const fdt2 = t => { if (!t) return 'never'; const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}` };
function ghCard() {
  if (IN_CLAUDE) return '';
  if (ghActive()) {
    const s = ghState.s, col = s === 'ok' ? '#7fd3a0' : s === 'auth' || s === 'err' ? '#ff8a73' : 'var(--mut)';
    return `<div class="sc col" id="ghCard"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center"><div><div class="t">GitHub sync is on</div><div class="d">${esc(gh.owner)}/${esc(gh.repo)} · last synced ${esc(fdt2(gh.lastSync))}</div><div class="d" style="color:${col};margin-top:3px">${esc(ghState.msg || GH_TXT[s] || '')}</div></div>
      <span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm pri" data-x="ghsync">Sync now</button><button class="btn sm" data-x="ghtoken">Change token</button><button class="btn sm" data-x="ghoff">Disconnect</button></span></div>
      <div id="ghTok" hidden style="margin-top:10px"><div style="display:flex;gap:8px;flex-wrap:wrap"><input class="inp" id="ghNewTok" type="password" placeholder="New token (github_pat_…)" autocomplete="off" style="flex:1;min-width:220px"><button class="btn sm pri" data-x="ghtoksave">Save token</button></div></div></div>`;
  }
  return `<div class="sc col" id="ghCard"><div class="t">Sync your devices through GitHub</div><div class="d">Your focus data is saved in a private repository of yours. Connect the same repository on every device.</div>
    <div class="ghf"><label>GitHub username<input class="inp" id="ghOwner" value="${esc(gh && gh.owner || '')}" placeholder="your-username" autocomplete="off" spellcheck="false"></label>
    <label>Private repository<input class="inp" id="ghRepo" value="${esc(gh && gh.repo || 'focus-grove-data')}" autocomplete="off" spellcheck="false"></label>
    <label class="full">Access token<input class="inp" id="ghToken" type="password" placeholder="github_pat_…" autocomplete="off"></label></div>
    <div id="ghErr" class="d" style="color:#ff8a73;margin-top:8px"></div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px"><button class="btn pri" data-x="ghconnect">Connect</button></div>
    <details class="ghhelp"><summary>How to set this up (about 3 minutes, once)</summary><ol>
      <li>Create the repository: open <a href="https://github.com/new" target="_blank" rel="noopener">github.com/new</a>, name it <b>focus-grove-data</b>, choose <b>Private</b>, then <b>Create repository</b>.</li>
      <li>Create a token: open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a>. Name it “Focus Grove”, pick an expiration (up to a year), choose <b>Only select repositories</b> and pick <b>focus-grove-data</b>.</li>
      <li>Under <b>Repository permissions</b>, set <b>Contents</b> to <b>Read and write</b>. Click <b>Generate token</b> and copy it.</li>
      <li>Paste your username, the repository name and the token above, then press <b>Connect</b>. Do the same on each device.</li></ol>
      <p class="d">The token stays on this device and can only touch that one repository. When it expires, use Change token.</p></details></div>`;
}
