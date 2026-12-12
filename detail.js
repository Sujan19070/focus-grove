'use strict';
/* ---------- repeating tasks ----------
   t.repeat = { every: N, unit: 'day'|'week'|'month'|'year', days: [0..6] (Mon=0, weekly only),
                dom: day of month (monthly/yearly), anchor: 'YYYY-MM-DD', end: {type:'never'|'date'|'count', date, count}, left }
   Completing a repeating task keeps it in your history and creates the next one on its next date. */
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const UNITS = { day: ['day', 'days'], week: ['week', 'weeks'], month: ['month', 'months'], year: ['year', 'years'] };
const dowOf = k => (kdate(k).getDay() + 6) % 7;
function stepOnce(r, k) {
  const n = Math.max(1, r.every | 0), d = kdate(k);
  if (r.unit === 'week') {
    if (r.days && r.days.length) {
      const anchor = weekStart(r.anchor || k);
      for (let i = 1; i <= 7 * n + 7; i++) {
        const c = addDays(k, i), wk = Math.round((kdate(weekStart(c)) - kdate(anchor)) / (7 * DAY));
        if (r.days.includes(dowOf(c)) && ((wk % n) + n) % n === 0) return c;
      }
    }
    d.setDate(d.getDate() + 7 * n); return ymd(d);
  }
  if (r.unit === 'month' || r.unit === 'year') {
    const t = new Date(d.getFullYear() + (r.unit === 'year' ? n : 0), d.getMonth() + (r.unit === 'month' ? n : 0), 1);
    const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); t.setDate(Math.min(r.dom || d.getDate(), last)); return ymd(t);
  }
  d.setDate(d.getDate() + n); return ymd(d);
}
function nextDue(r, due) { const td = today(); let k = stepOnce(r, due || td), g = 0; while (k <= td && g++ < 2000) k = stepOnce(r, k); return k }
function repeatLabel(r) {
  if (!r) return 'None';
  const n = Math.max(1, r.every | 0), u = UNITS[r.unit] || UNITS.day;
  let s = n === 1 ? `Every ${u[0]}` : `Every ${n} ${u[1]}`;
  if (r.unit === 'day' && n === 1) s = 'Every day';
  if (r.unit === 'week' && r.days && r.days.length) {
    const ds = [...r.days].sort();
    if (n === 1 && ds.join() === '0,1,2,3,4') s = 'Every weekday';
    else if (n === 1 && ds.length === 7) s = 'Every day';
    else s += ' on ' + ds.map(i => WD[i]).join(', ');
  }
  if ((r.unit === 'month' || r.unit === 'year') && r.dom) s += r.unit === 'month' ? ` on day ${r.dom}` : '';
  if (r.end && r.end.type === 'date' && r.end.date) s += `, until ${fmtShort(r.end.date)}`;
  if (r.end && r.end.type === 'count') s += `, ${r.left ?? r.end.count} left`;
  return s;
}
const PRESETS = {
  daily: due => ({ every: 1, unit: 'day' }),
  weekdays: due => ({ every: 1, unit: 'week', days: [0, 1, 2, 3, 4] }),
  weekly: due => ({ every: 1, unit: 'week', days: [dowOf(due)] }),
  d2: due => ({ every: 2, unit: 'day' }),
  d10: due => ({ every: 10, unit: 'day' }),
  monthly: due => ({ every: 1, unit: 'month', dom: kdate(due).getDate() }),
  yearly: due => ({ every: 1, unit: 'year', dom: kdate(due).getDate() })
};
function presetOf(r, due) {
  if (!r) return 'none';
  for (const [k, f] of Object.entries(PRESETS)) { const p = f(due); if (p.every === (r.every | 0) && p.unit === r.unit && String(p.days || '') === String((r.days || []).slice().sort()) && (!r.end || r.end.type === 'never') && (!p.dom || p.dom === r.dom)) return k }
  return 'custom';
}

/* ---------- a fresh copy every day it's due ----------
   When a repeating task's date has passed without being finished, it is closed as "missed" (its focus
   time stays in that day's stats) and a new copy appears on the next date it's due, today for a daily task.
   Copies get the same id on every device (series + date), so syncing never makes duplicates. */
const isOpen = t => !t.done && !t.skipped;
const seriesOf = t => t.series || t.id;
const occId = (sid, due) => (sid + '_' + due).replace(/[^\w-]/g, '');
function nextOnOrAfter(r, from, day) { let k = stepOnce(r, from), g = 0; while (k < day && g++ < 5000) k = stepOnce(r, k); return k }
function freshCopy(src, sid, due, r, left) {
  return Object.assign(clone(src), { id: occId(sid, due), series: sid, due, done: false, doneAt: null, skipped: false, skippedAt: null, created: Date.now(), nextId: null, prevId: src.id, remindedOn: null,
    subs: (src.subs || []).map(s => Object.assign({}, s, { done: false })), repeat: Object.assign({}, r, left !== null ? { left } : {}) });
}
let lastRoll = '';
function rollRepeats(force) {
  const td = today(); if (!force && lastRoll === td) return 0; lastRoll = td;
  const groups = {};
  for (const t of Object.values(S.tasks)) if (t.repeat || t.series) (groups[seriesOf(t)] = groups[seriesOf(t)] || []).push(t);
  let made = 0;
  for (const [sid, list] of Object.entries(groups)) {
    const open = list.filter(isOpen);
    if (!open.length || open.some(t => !t.due || t.due >= td)) continue;           // finished, or already has a current copy
    const cur = open.filter(t => t.repeat && t.due).sort((a, b) => b.due.localeCompare(a.due))[0]; if (!cur) continue;
    const r = cur.repeat, nx = nextOnOrAfter(r, cur.due, td);
    const left = r.end && r.end.type === 'count' ? ((r.left ?? r.end.count) - 1) : null;
    const ended = (left !== null && left <= 0) || (r.end && r.end.type === 'date' && r.end.date && nx > r.end.date);
    const id = occId(sid, nx);
    for (const t of open) if (t.due && t.due < td) put('tasks', Object.assign({}, t, { skipped: true, skippedAt: Date.now(), nextId: ended ? null : id }));
    if (ended) continue;
    if (!S.tasks[id]) { put('tasks', freshCopy(cur, sid, nx, r, left)); made++ }
    if (nx === td) for (const s of Object.values(S.sessions)) if (open.some(t => t.id === s.taskId) && dkey(s.start) >= td) put('sessions', Object.assign({}, s, { taskId: id }));   // focus already logged today belongs to today's copy
    if (open.some(t => t.id === S.timer.taskId)) { S.timer.taskId = id; S.timer.projectId = cur.projectId || 'inbox'; saveTimer() }   // the timer follows to today's copy, even if paused
    if (U.edit === cur.id) U.edit = id;
  }
  if (made) toast(made === 1 ? 'Your repeating task is ready for today' : `${made} repeating tasks are ready for today`);
  return made;
}

/* one place that completes / un-completes tasks, so repeats work everywhere (list, timer, report) */
function setDone(id, done, quiet) {
  const t = S.tasks[id]; if (!t) return null;
  if (done) {
    if (t.done) return null;
    if (t.skipped) {                                       // a missed one, finished after all
      put('tasks', Object.assign({}, t, { done: true, doneAt: Date.now(), skipped: false, skippedAt: null }));
      if (!quiet) { playSound('tap'); toast('Marked as done', 'Undo', () => put('tasks', Object.assign({}, S.tasks[id], { done: false, doneAt: null, skipped: true, skippedAt: Date.now() }))) }
      return null;
    }
    const nt = Object.assign({}, t, { done: true, doneAt: Date.now() }); let sp = null;
    const sid = seriesOf(t), hasLater = Object.values(S.tasks).some(x => x.id !== t.id && seriesOf(x) === sid && isOpen(x) && (x.due || '') > (t.due || ''));
    if (t.repeat && !t.nextId && !hasLater) {
      const r = t.repeat, left = r.end && r.end.type === 'count' ? ((r.left ?? r.end.count) - 1) : null, nx = nextDue(r, t.due || today());
      const ok = !(left !== null && left <= 0) && !(r.end && r.end.type === 'date' && r.end.date && nx > r.end.date);
      if (ok) {
        sp = S.tasks[occId(sid, nx)] ? null : freshCopy(t, sid, nx, r, left);
        nt.nextId = occId(sid, nx); if (!sp) sp = null;
      }
    }
    if (!t.series) nt.series = sid;
    put('tasks', nt); if (sp) put('tasks', sp);
    if (sp && S.timer.taskId === id) { S.timer.taskId = sp.id; saveTimer() }
    if (U.edit === id && sp) U.edit = sp.id;
    if (!quiet) { playSound('tap'); toast(sp ? `Done. Next one: ${dueText(sp.due)}` : (t.repeat ? 'Done. That was the last repeat.' : 'Task completed'), 'Undo', () => setDone(id, false, true)) }
    return sp;
  }
  if (!t.done) return null;
  const nt = Object.assign({}, t, { done: false, doneAt: null });
  if (t.nextId) { const nx = S.tasks[t.nextId]; if (nx && !nx.done && !G().tn[nx.id]) { if (S.timer.taskId === nx.id) { S.timer.taskId = id; saveTimer() } if (U.edit === nx.id) U.edit = id; del('tasks', nx.id) } nt.nextId = null }
  put('tasks', nt); return null;
}
function dueText(k) { const td = today(); if (!k) return 'no date'; return k === td ? 'Today' : k === addDays(td, 1) ? 'Tomorrow' : `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][kdate(k).getDay()]}, ${fmtShort(k)}` }

/* reminders: a notification at the set time on the due date, while the app is open */
let remT = 0;
function checkReminders() {
  if (Date.now() - remT < 20000) return; remT = Date.now();
  const td = today(), now = new Date(), hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
  for (const t of Object.values(S.tasks)) if (t.remind && isOpen(t) && t.due && t.due <= td && t.remindedOn !== td && hm >= t.remind) {
    put('tasks', Object.assign({}, t, { remindedOn: td })); notify(`Reminder: ${t.title}`);
  }
}

/* ---------- task detail panel ---------- */
const PRIO = [{ n: 'No priority', c: '#8f8f9a' }, { n: 'Low', c: '#4a8af5' }, { n: 'Medium', c: '#e0a030' }, { n: 'High', c: '#e8553e' }];
let repOpen = false;
function openDetail(id) { U.edit = id; repOpen = false; $('#app').classList.add('dopen'); renderDetail(); renderMain() }
function closeDetail() { U.edit = null; $('#app').classList.remove('dopen'); $('#detail').hidden = true; renderMain() }
function renderDetail() {
  const el = $('#detail'), t = U.edit && S.tasks[U.edit];
  if (!t) { el.hidden = true; $('#app').classList.remove('dopen'); return }
  if (el.contains(document.activeElement) && document.activeElement.matches('input:not([type=checkbox]),textarea')) return;
  el.hidden = false; $('#app').classList.add('dopen');
  const a = G(), done = a.tn[t.id] || 0, fl = focusLen(t.projectId), r = t.repeat, due = t.due || today(), pr = PRIO[t.prio | 0];
  const preset = presetOf(r, due), subs = t.subs || [];
  const repEditor = r && (repOpen || preset === 'custom') ? `<div class="repx">
      <div class="rrow"><span>Every</span><input class="inp" type="number" min="1" max="999" value="${Math.max(1, r.every | 0)}" data-d="rev" aria-label="Repeat every">
        <select class="inp" data-d="runit" aria-label="Unit">${Object.keys(UNITS).map(u => `<option value="${u}"${r.unit === u ? ' selected' : ''}>${(r.every | 0) > 1 ? UNITS[u][1] : UNITS[u][0]}</option>`).join('')}</select></div>
      ${r.unit === 'week' ? `<div class="wdays">${WD.map((w, i) => `<button class="${(r.days || []).includes(i) ? 'on' : ''}" data-d="rday" data-v="${i}" aria-label="${w}">${w[0]}</button>`).join('')}</div>` : ''}
      ${r.unit === 'month' ? `<div class="rrow"><span>On day</span><input class="inp" type="number" min="1" max="31" value="${r.dom || kdate(due).getDate()}" data-d="rdom" aria-label="Day of month"></div>` : ''}
      <div class="rrow"><span>Ends</span><select class="inp" data-d="rend" aria-label="Ends">${[['never', 'Never'], ['date', 'On a date'], ['count', 'After a number of times']].map(([v, l]) => `<option value="${v}"${((r.end && r.end.type) || 'never') === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
        ${r.end && r.end.type === 'date' ? `<input class="inp" type="date" value="${esc(r.end.date || '')}" data-d="rendd" aria-label="End date">` : ''}
        ${r.end && r.end.type === 'count' ? `<input class="inp" type="number" min="1" max="999" value="${r.left ?? r.end.count ?? 10}" data-d="rendc" aria-label="Times" style="width:80px"><span>times</span>` : ''}</div></div>` : '';
  el.innerHTML = `<div class="dhead"><button class="chk${t.done ? ' on' : ''}" data-d="done" aria-label="${t.done ? 'Mark as not done' : 'Complete task'}">${t.done ? icon('tick') : ''}</button>
      ${t.done ? '' : `<button class="playb" data-d="play" aria-label="Start focus on this task">${icon('play')}</button>`}
      ${r ? `<span class="rpi" title="${esc(repeatLabel(r))}">${icon('repeat')}</span>` : ''}
      <input class="dtitle" data-d="title" value="${esc(t.title)}" maxlength="200" aria-label="Task name">
      <button class="ib flag" data-d="prio" title="Priority: ${pr.n}" aria-label="Priority: ${pr.n}" style="color:${pr.c}">${icon('flag')}</button></div>
    <div class="dtags">${(t.tags || []).map(g => `<span class="tag">#${esc(g)}<button data-d="untag" data-v="${esc(g)}" aria-label="Remove tag">×</button></span>`).join('')}<input class="taginp" data-d="tag" placeholder="+ Tags" maxlength="30" aria-label="Add tag"></div>
    <div class="drows">
      <div class="drow"><span class="dl">${icon('timer')}Pomodoro</span><span class="dv"><span class="pomo"><button class="nb" data-d="est" data-v="-1" aria-label="Fewer">−</button><b>${icon('tomato')}${done} / ${t.est || 0}</b><button class="nb" data-d="est" data-v="1" aria-label="More">+</button></span><small>1 pomodoro = ${fl}m</small></span></div>
      <div class="drow"><span class="dl">${icon('cal')}Due date</span><span class="dv"><input class="inp dd${t.due && t.due < today() && isOpen(t) ? ' late' : ''}" type="date" value="${esc(t.due || '')}" data-d="due" aria-label="Due date">${t.due ? `<button class="x" data-d="nodue" aria-label="Clear due date">×</button>` : ''}</span></div>
      <div class="drow"><span class="dl">${icon('list')}Project</span><span class="dv"><select class="inp" data-d="proj" aria-label="Project">${projList().map(p => `<option value="${esc(p.id)}"${(t.projectId || 'inbox') === p.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></span></div>
      <div class="drow"><span class="dl">${icon('bell')}Reminder</span><span class="dv"><input class="inp" type="time" value="${esc(t.remind || '')}" data-d="remind" aria-label="Reminder time">${t.remind ? `<button class="x" data-d="noremind" aria-label="Clear reminder">×</button>` : '<small>None</small>'}</span></div>
      <div class="drow col"><div class="drow0"><span class="dl">${icon('repeat')}Repeat</span><span class="dv"><select class="inp" data-d="rep" aria-label="Repeat">${[['none', 'None'], ['daily', 'Every day'], ['weekdays', 'Every weekday (Mon–Fri)'], ['weekly', `Every week on ${WD[dowOf(due)]}`], ['d2', 'Every 2 days'], ['d10', 'Every 10 days'], ['monthly', `Every month on day ${kdate(due).getDate()}`], ['yearly', 'Every year'], ['custom', preset === 'custom' ? repeatLabel(r) : 'Custom…']].map(([v, l]) => `<option value="${v}"${preset === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></span></div>
        ${r ? `<div class="rnext">${preset !== 'custom' && !repOpen ? `<button class="lnk" data-d="repopen">Customise</button> · ` : ''}${t.skipped ? `Missed. Today's copy: ${esc(t.nextId && S.tasks[t.nextId] ? dueText(S.tasks[t.nextId].due) : 'none')}` : `Next task: ${esc(t.done ? (t.nextId && S.tasks[t.nextId] ? dueText(S.tasks[t.nextId].due) : 'none') : dueText(t.due))}${t.done ? '' : ` → then ${esc(dueText(nextDue(r, due)))}`}`}</div>` : ''}
        ${repEditor}</div>
    </div>
    <div class="dsubs">${subs.map(s => `<div class="sub${s.done ? ' done' : ''}"><button class="chk sm${s.done ? ' on' : ''}" data-d="subdone" data-v="${esc(s.id)}" aria-label="Complete subtask">${s.done ? icon('tick') : ''}</button><span>${esc(s.title)}</span><button class="x" data-d="subdel" data-v="${esc(s.id)}" aria-label="Delete subtask">×</button></div>`).join('')}
      <label class="subadd">${icon('plus')}<input data-d="subadd" placeholder="Add a subtask…" maxlength="120"></label></div>
    <textarea class="dnote" data-d="note" placeholder="Add a note…" maxlength="4000">${esc(t.note || '')}</textarea>
    <div class="dfoot"><button class="ib" data-d="close" aria-label="Close details" title="Close (Esc)">${icon('chevr')}</button><span>Created on ${esc(t.created ? fmtShort(dkey(t.created)) : '—')}${t.done && t.doneAt ? ` · done ${esc(fmtShort(dkey(t.doneAt)))}` : ''}${t.skipped ? ` · missed` : ''}</span>
      <span class="sp"></span><button class="ib" data-d="play" aria-label="Focus on this task" title="Focus on this task">${icon('timer')}</button><button class="ib" data-d="del" aria-label="Delete task" title="Delete task">${icon('trash')}</button></div>`;
}
function upd(patch) { const t = S.tasks[U.edit]; if (!t) return; S.tasks[t.id] = Object.assign({}, t, patch); put('tasks', S.tasks[t.id]) }
function updRep(f) { const t = S.tasks[U.edit]; if (!t || !t.repeat) return; const r = clone(t.repeat); f(r); upd({ repeat: r }) }
$('#detail').addEventListener('click', e => {
  const b = e.target.closest('[data-d]'); if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT' || b.tagName === 'TEXTAREA') return;
  const t = S.tasks[U.edit]; if (!t) return; const v = b.dataset.v;
  switch (b.dataset.d) {
    case 'close': return closeDetail();
    case 'done': setDone(t.id, !t.done); break;
    case 'play': { const T = S.timer; if (T.taskId !== t.id || T.status === 'idle') { setTask(t.id); if (T.status === 'idle') tStart() } openTV(); return }
    case 'prio': upd({ prio: ((t.prio | 0) + 1) % 4 }); break;
    case 'untag': upd({ tags: (t.tags || []).filter(g => g !== v) }); break;
    case 'est': upd({ est: clamp((t.est || 0) + +v, 0, 99) }); break;
    case 'nodue': upd({ due: null, repeat: null }); break;
    case 'noremind': upd({ remind: null }); break;
    case 'repopen': repOpen = true; break;
    case 'rday': updRep(r => { const i = +v; r.days = r.days || []; r.days = r.days.includes(i) ? r.days.filter(x => x !== i) : [...r.days, i].sort(); if (!r.days.length) r.days = [dowOf(t.due || today())] }); break;
    case 'subdone': upd({ subs: (t.subs || []).map(s => s.id === v ? Object.assign({}, s, { done: !s.done }) : s) }); break;
    case 'subdel': upd({ subs: (t.subs || []).filter(s => s.id !== v) }); break;
    case 'del': if (b.dataset.arm !== '1') { b.dataset.arm = '1'; b.style.color = '#ff8a73'; toast('Click the bin again to delete this task'); return }
      { const copy = clone(t); closeDetail(); del('tasks', t.id); if (S.timer.taskId === t.id) { S.timer.taskId = null; saveTimer() } toast('Task deleted', 'Undo', () => put('tasks', copy)) } return;
  }
  renderDetail();
});
$('#detail').addEventListener('change', e => {
  const el = e.target, d = el.dataset.d, t = S.tasks[U.edit]; if (!d || !t) return; const v = el.value;
  switch (d) {
    case 'title': if (v.trim()) upd({ title: v.trim().slice(0, 200) }); break;
    case 'note': upd({ note: v.slice(0, 4000) }); break;
    case 'due': upd({ due: v || null }); if (!v && t.repeat) upd({ repeat: null }); break;
    case 'proj': upd({ projectId: v }); break;
    case 'remind': upd({ remind: v || null, remindedOn: null }); if (v && !t.due) upd({ due: today() }); break;
    case 'rep': {
      if (v === 'none') { upd({ repeat: null }); repOpen = false; break }
      const due = t.due || today(); const r = v === 'custom' ? (t.repeat ? clone(t.repeat) : { every: 1, unit: 'week', days: [dowOf(due)] }) : PRESETS[v](due);
      r.anchor = due; if (v === 'custom') repOpen = true; upd(Object.assign({ repeat: r }, t.due ? {} : { due })); break;
    }
    case 'rev': updRep(r => { r.every = clamp(parseInt(v) || 1, 1, 999) }); break;
    case 'runit': updRep(r => { r.unit = v; if (v === 'week' && !(r.days && r.days.length)) r.days = [dowOf(t.due || today())]; if (v === 'month' || v === 'year') r.dom = r.dom || kdate(t.due || today()).getDate(); if (v !== 'week') delete r.days }); break;
    case 'rdom': updRep(r => { r.dom = clamp(parseInt(v) || 1, 1, 31) }); break;
    case 'rend': updRep(r => { r.end = v === 'never' ? { type: 'never' } : v === 'date' ? { type: 'date', date: (r.end && r.end.date) || addDays(t.due || today(), 30) } : { type: 'count', count: 10 }; delete r.left }); break;
    case 'rendd': updRep(r => { r.end = { type: 'date', date: v || null } }); break;
    case 'rendc': updRep(r => { r.end = { type: 'count', count: clamp(parseInt(v) || 1, 1, 999) }; r.left = r.end.count }); break;
    default: return;
  }
  el.blur(); renderDetail();
});
$('#detail').addEventListener('keydown', e => {
  const el = e.target, t = S.tasks[U.edit]; if (!t) return;
  if (e.key === 'Enter' && el.dataset.d === 'tag') { e.preventDefault(); const g = el.value.trim().replace(/^#/, '').replace(/\s+/g, '-').slice(0, 30); if (g && !(t.tags || []).includes(g)) upd({ tags: [...(t.tags || []), g] }); el.value = ''; renderDetailKeep('tag') }
  if (e.key === 'Enter' && el.dataset.d === 'subadd') { e.preventDefault(); const s = el.value.trim(); if (s) upd({ subs: [...(t.subs || []), { id: 's' + uid(), title: s.slice(0, 120), done: false }] }); el.value = ''; renderDetailKeep('subadd') }
  if (e.key === 'Enter' && el.dataset.d === 'title') { e.preventDefault(); el.blur() }
  if (e.key === 'Escape') { e.stopPropagation(); el.blur() }
});
function renderDetailKeep(d) { document.activeElement.blur(); renderDetail(); const i = $(`#detail [data-d="${d}"]`); if (i) i.focus() }
