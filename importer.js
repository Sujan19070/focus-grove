'use strict';
/* ---------- import from Excel / CSV ----------
   Reads files exported by Focus Grove (Excel or CSV), and simple task or session tables from other apps.
   Shows what it found first, then adds only what is new: nothing already in the app is duplicated or overwritten. */
function parseCSV(text) {
  text = String(text).replace(/^﻿/, '');
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c; continue }
    if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  return rows;
}
function csvSections(text) {                           // Focus Grove's CSV has "# Sheet" headings between tables
  const rows = parseCSV(text), out = {}; let name = 'Sheet1', cur = [];
  const flush = () => { const r = cur.filter(x => x.some(v => String(v).trim() !== '')); if (r.length) out[name] = r; cur = [] };
  for (const r of rows) { if (r.length === 1 && /^#\s*\S/.test(r[0])) { flush(); name = r[0].replace(/^#\s*/, '').trim() } else cur.push(r) }
  flush(); return out;
}
async function readSheets(file) {
  if (/\.(xlsx|xlsm|xls|ods)$/i.test(file.name)) {
    const X = await loadXLSX(), wb = X.read(await file.arrayBuffer(), { cellDates: true }), out = {};
    for (const n of wb.SheetNames) out[n] = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' });
    return out;
  }
  if (/\.(csv|txt|tsv)$/i.test(file.name) || /csv|text/.test(file.type)) {
    let t = await file.text(); if (/\.tsv$/i.test(file.name)) t = t.replace(/\t/g, ',');
    return csvSections(t);
  }
  throw new Error('Pick an Excel (.xlsx) or CSV (.csv) file.');
}
/* values from cells */
const sval = v => v == null ? '' : (v instanceof Date ? v.toISOString() : String(v)).trim();
function tsOf(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) return isNaN(v) ? null : v.getTime();
  if (typeof v === 'number') return v > 20000 && v < 80000 ? Math.round((v - 25569) * DAY + new Date().getTimezoneOffset() * 60000) : null;   // Excel serial date
  const s = String(v).trim(); let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  m = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);           // 31/12/2026 or 12/31/2026
  if (m) { let d = +m[1], mo = +m[2]; if (mo > 12) [d, mo] = [mo, d]; return new Date(+m[3], mo - 1, d, +(m[4] || 0), +(m[5] || 0)).getTime() }
  const t = Date.parse(s); return isNaN(t) ? null : t;
}
const keyOf = v => { if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.trim())) return v.trim(); const t = tsOf(v); return t ? ymd(new Date(t)) : null };
const numOf = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0 };
function repeatFromText(s) {
  s = sval(s).toLowerCase(); if (!s) return null;
  if (s.startsWith('{')) { try { const r = JSON.parse(s); if (r && UNITS[r.unit]) return r } catch (e) {} }
  if (/every weekday/.test(s)) return { every: 1, unit: 'week', days: [0, 1, 2, 3, 4] };
  const m = s.match(/every\s+(\d+\s+)?(day|week|month|year)s?/); if (!m) return null;
  const r = { every: m[1] ? parseInt(m[1]) : 1, unit: m[2] };
  if (r.unit === 'week') { const ds = WD.map((w, i) => s.includes(w.toLowerCase()) ? i : -1).filter(i => i >= 0); if (ds.length) r.days = ds }
  const dm = s.match(/on day (\d+)/); if (dm) r.dom = +dm[1];
  return r;
}
/* turn sheets into a plan: what is new, what is already here */
function planImport(sheets) {
  const plan = { projects: [], tasks: [], sessions: [], skip: { projects: 0, tasks: 0, sessions: 0 }, bad: 0, sheetsUsed: [] };
  const projByName = new Map(projList().map(p => [p.name.toLowerCase(), p.id]));
  const newProj = name => {
    name = sval(name); if (!name) return 'inbox'; const k = name.toLowerCase();
    if (k === 'tasks' || k === 'inbox') return 'inbox';
    if (projByName.has(k)) return projByName.get(k);
    const p = { id: 'p' + uid(), name: name.slice(0, 60), color: PALETTE[(Object.keys(S.projects).length + plan.projects.length + 1) % PALETTE.length], created: Date.now() };
    plan.projects.push(p); projByName.set(k, p.id); return p.id;
  };
  const sheetList = Object.entries(sheets).map(([name, rows]) => {
    const h = (rows[0] || []).map(x => sval(x).toLowerCase()), nm = name.toLowerCase();
    const col = (...ns) => { for (const n of ns) { const i = h.indexOf(n); if (i >= 0) return i } return -1 };
    let kind = null;
    if (nm === 'projects' || (col('project') === 0 && col('colour', 'color') >= 0)) kind = 'projects';
    else if (nm === 'sessions' || (col('start', 'start time', 'started') >= 0 && col('minutes', 'duration', 'duration (min)', 'focus minutes') >= 0)) kind = 'sessions';
    else if (nm === 'tasks' || (col('task', 'title', 'task name', 'name') >= 0 && !['summary', 'daily', 'weekly', 'monthly', 'yearly', 'rhythms'].includes(nm))) kind = 'tasks';
    return { name, rows, col, kind };
  }).filter(s => s.kind && s.rows.length > 1);
  const order = { projects: 0, tasks: 1, sessions: 2 }; sheetList.sort((a, b) => order[a.kind] - order[b.kind]);
  const taskByTitle = new Map(); for (const t of Object.values(S.tasks)) if (!taskByTitle.has(t.title.toLowerCase())) taskByTitle.set(t.title.toLowerCase(), t.id);
  const idMap = {};                                        // task ids in the file -> ids in the app
  const sessMinutes = new Set(Object.values(S.sessions).map(s => Math.floor(s.start / 60000)));
  for (const sh of sheetList) {
    plan.sheetsUsed.push(sh.name); const c = sh.col;
    for (const r of sh.rows.slice(1)) {
      const g = i => i >= 0 ? r[i] : '';
      if (sh.kind === 'projects') {
        const name = sval(g(c('project'))); if (!name) continue;
        const pid = sval(g(c('project id'))); const k = name.toLowerCase();
        if ((pid && S.projects[pid]) || projByName.has(k) || k === 'tasks') { plan.skip.projects++; continue }
        const col = sval(g(c('colour', 'color')));
        const p = { id: pid && /^[\w-]+$/.test(pid) ? pid : 'p' + uid(), name: name.slice(0, 60), color: /^#[0-9a-f]{6}$/i.test(col) ? col : PALETTE[(plan.projects.length + 2) % PALETTE.length], created: Date.now() };
        plan.projects.push(p); projByName.set(k, p.id);
      }
      if (sh.kind === 'tasks') {
        const title = sval(g(c('task', 'title', 'task name', 'name'))); if (!title) { plan.bad++; continue }
        const fid = sval(g(c('task id', 'id'))), created = tsOf(g(c('created', 'created at', 'date created')));
        const status = sval(g(c('status', 'done', 'completed'))).toLowerCase(), done = /^(done|completed|yes|true|x|✓|1)$/.test(status);
        const existing = (fid && S.tasks[fid]) || Object.values(S.tasks).find(t => t.title === title && (created ? Math.floor((t.created || 0) / 60000) === Math.floor(created / 60000) : (!!t.done === done && (t.due || '') === (keyOf(g(c('due date', 'due', 'deadline'))) || ''))));
        if (existing || plan.tasks.some(t => t.id === fid)) { if (fid) idMap[fid] = existing ? existing.id : fid; plan.skip.tasks++; continue }
        const subsTxt = sval(g(c('subtasks list', 'subtasks')));
        const subs = subsTxt && /\[[ x]\]/i.test(subsTxt) ? subsTxt.split(/\s*;\s*/).filter(Boolean).map(s => ({ id: 's' + uid(), title: s.replace(/^\[[ x]\]\s*/i, '').slice(0, 120), done: /^\[x\]/i.test(s) })) : [];
        const pr = sval(g(c('priority'))).toLowerCase(), rem = sval(g(c('reminder')));
        const t = { id: fid && /^[\w-]+$/.test(fid) ? fid : 't' + uid(), title: title.slice(0, 200), projectId: newProj(g(c('project', 'list'))), due: keyOf(g(c('due date', 'due', 'deadline'))),
          est: Math.max(0, Math.round(numOf(g(c('estimated pomodoros', 'estimate', 'pomodoros', 'est'))))), done, doneAt: done ? (tsOf(g(c('completed at', 'done at', 'completed on'))) || Date.now()) : null,
          created: created || Date.now(), note: sval(g(c('note', 'notes', 'description'))).slice(0, 4000),
          tags: sval(g(c('tags', 'tag'))).split(/[\s,]+/).map(x => x.replace(/^#/, '')).filter(Boolean).slice(0, 20),
          prio: { low: 1, medium: 2, high: 3 }[pr] || 0, subs, remind: /^\d{1,2}:\d{2}$/.test(rem) ? rem.padStart(5, '0') : null };
        const rp = repeatFromText(g(c('repeat rule'))) || repeatFromText(g(c('repeat'))); if (rp) { rp.anchor = t.due || today(); t.repeat = rp; if (!t.due) t.due = today() }
        plan.tasks.push(t); if (fid) idMap[fid] = t.id; taskByTitle.set(title.toLowerCase(), t.id);
      }
      if (sh.kind === 'sessions') {
        let start = tsOf(g(c('start', 'start time', 'started')));
        const dateOnly = keyOf(g(c('date')));
        if (!start && dateOnly) start = kdate(dateOnly).getTime() + 12 * 3600000;
        let min = numOf(g(c('minutes', 'duration (min)', 'focus minutes', 'duration')));
        const end = tsOf(g(c('end', 'end time', 'ended')));
        if (!min && start && end) min = (end - start) / 60000;
        if (!start || !(min > 0) || min > 24 * 60) { plan.bad++; continue }
        const sid = sval(g(c('session id'))), id = sid && /^[\w-]+$/.test(sid) ? sid : 's' + Math.round(start);
        if (S.sessions[id] || sessMinutes.has(Math.floor(start / 60000))) { plan.skip.sessions++; continue }
        const ftid = sval(g(c('task id'))), title = sval(g(c('task', 'task name', 'title')));
        const taskId = (ftid && (idMap[ftid] || (S.tasks[ftid] && ftid))) || (title && taskByTitle.get(title.toLowerCase())) || null;
        plan.sessions.push({ id, start: Math.round(start), end: Math.round(end || start + min * 60000), min: Math.round(min * 100) / 100, taskId, projectId: newProj(g(c('project'))) });
        sessMinutes.add(Math.floor(start / 60000));
      }
    }
  }
  return plan;
}
let pendingPlan = null;
async function startImport(file) {
  const box = $('#impPlan'); if (!box) return;
  box.hidden = false; box.innerHTML = `<div class="d">Reading ${esc(file.name)}…</div>`;
  try {
    const plan = planImport(await readSheets(file)); pendingPlan = plan;
    const n = plan.projects.length + plan.tasks.length + plan.sessions.length, sk = plan.skip;
    if (!plan.sheetsUsed.length) { box.innerHTML = `<div class="d" style="color:#ff8a73">No tasks, sessions or projects found. The file needs a sheet or table with columns such as Task, Due date, or Start and Minutes.</div>`; pendingPlan = null; return }
    box.innerHTML = `<div class="t">Found in ${esc(file.name)}</div>
      <div class="impgrid"><div><b>${plan.tasks.length}</b> new tasks${sk.tasks ? `<small>${sk.tasks} already in the app</small>` : ''}</div><div><b>${plan.sessions.length}</b> new focus sessions${sk.sessions ? `<small>${sk.sessions} already in the app</small>` : ''}</div><div><b>${plan.projects.length}</b> new projects${sk.projects ? `<small>${sk.projects} already in the app</small>` : ''}</div></div>
      <div class="d">Read from: ${plan.sheetsUsed.map(esc).join(', ')}${plan.bad ? ` · ${plan.bad} rows skipped (missing name, date or minutes)` : ''}. Nothing already in the app is changed.</div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="btn sm" data-x="impcancel">Cancel</button><button class="btn sm pri" data-x="impgo"${n ? '' : ' disabled'}>${n ? `Import ${n} items` : 'Nothing new to import'}</button></div>`;
  } catch (e) { console.error(e); pendingPlan = null; box.innerHTML = `<div class="d" style="color:#ff8a73">${esc(e.message || 'That file could not be read.')}</div>` }
}
function applyImport() {
  const p = pendingPlan; if (!p) return; pendingPlan = null;
  for (const x of p.projects) put('projects', x);
  for (const x of p.tasks) put('tasks', x);
  for (const x of p.sessions) put('sessions', x);
  toast(`Imported ${p.tasks.length} tasks, ${p.sessions.length} sessions and ${p.projects.length} projects`);
  const box = $('#impPlan'); if (box) box.hidden = true;
}
