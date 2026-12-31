// Messages between fans in the 3D view (worker/dm.mjs). A paid pass writes to a fan of the
// same concert and category from the friend's card ("Send a message"), and reads its
// conversations in a sheet opened from the seat tools. A first message is a request until the
// other fan writes back; Block and Report sit in each conversation.
//
// Loaded only for a paid pass in the tour (viewer.js syncDm), so the home page and the 3D
// never carry it otherwise. One socket per pass while the tour is open: it brings the red
// count on the Messages button, and sleeps on the server when nobody writes.
import { $, esc, icon, state } from './ui.js';
import { avatarSrc } from './seatname.js';

const dm = {
  opts: null, passId: '', ws: null, status: 'idle', error: '', wait: 1000, timer: 0, ping: 0,
  me: null, threads: [], unread: 0, max: 300, every: 1500, sentAt: 0,
  open: false, view: 'inbox', tab: 'all', with: '', thread: null, grants: new Map(), note: '', bound: false,
};

const paidPass = () => {
  const p = dm.opts?.pass();
  return p && p.status === 'confirmed' && p.route === 'paid' && p.token ? p : null;
};

const WHY = {
  busy: 'Messages are busy right now. Please try again later.',
  slow: 'One message every few seconds, please.',
  blocked: 'This message could not be sent.',
  'you-blocked': 'You blocked this fan. Unblock them to write.',
  wait: 'Wait for them to write back before sending more.',
  'new-limit': 'You have started many conversations today. Try again tomorrow.',
  empty: 'Links cannot be sent.',
  grant: 'This fan cannot get messages right now.',
};

// ---------------------------------------------------------------- the socket

export function syncDm(opts) {
  dm.opts = opts;
  bind();
  const p = paidPass();
  if (dm.passId && (!p || p.id !== dm.passId)) reset();
  if (p && !dm.ws && dm.status !== 'closed' && dm.status !== 'connecting') connect();
  paintBadge();
}

function reset() {
  stop();
  Object.assign(dm, { passId: '', status: 'idle', error: '', wait: 1000, me: null, threads: [], unread: 0, with: '', thread: null, view: 'inbox', grants: new Map() });
  paint();
}

function stop() {
  clearTimeout(dm.timer);
  clearInterval(dm.ping);
  const ws = dm.ws;
  dm.ws = null;
  if (ws) { ws.onclose = null; try { ws.close(); } catch { /* gone */ } }
}

function retryLater() {
  clearTimeout(dm.timer);
  dm.status = 'idle';
  dm.timer = setTimeout(connect, dm.wait);
  dm.wait = Math.min(dm.wait * 2, 60000);
}

async function connect() {
  stop();
  const p = paidPass();
  if (!p || !state.store?.dmTicket) return;
  dm.passId = p.id;
  dm.status = 'connecting';
  let d;
  try { d = await state.store.dmTicket(p); } catch (err) {
    if (dm.passId !== p.id) return;
    if ([403, 404, 410, 503].includes(err?.status) && err?.code !== 'device') { dm.status = 'closed'; dm.error = err.message || ''; paint(); paintBadge(); return; }
    if (err?.retryAfter) dm.wait = Math.max(dm.wait, err.retryAfter * 1000);
    retryLater();
    return;
  }
  if (dm.passId !== p.id) return;
  dm.me = d.me || null;
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/dm/${encodeURIComponent(d.eventId)}?ticket=${encodeURIComponent(d.ticket)}`);
  dm.ws = ws;
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } onMessage(m); };
  ws.onclose = ev => {
    if (dm.ws !== ws) return;
    dm.ws = null;
    clearInterval(dm.ping);
    if (ev.code === 4410) { dm.status = 'closed'; dm.error = 'Messages for this concert have been deleted.'; paint(); paintBadge(); return; }
    retryLater();
  };
  dm.ping = setInterval(() => { if (ws.readyState === 1 && !document.hidden) ws.send('{"t":"ping"}'); }, 45000);
}

const send = data => { if (dm.ws?.readyState === 1) { dm.ws.send(JSON.stringify(data)); return true; } return false; };

function setList(m) {
  dm.threads = m.threads || [];
  dm.unread = m.unread || 0;
}

function onMessage(m) {
  if (m.t === 'hello') {
    dm.status = 'live'; dm.wait = 1000; dm.max = m.max || dm.max; dm.every = m.every || dm.every;
    setList(m);
    if (dm.open && dm.view === 'thread' && dm.with) send({ t: 'open', with: dm.with });
  } else if (m.t === 'list') {
    setList(m);
  } else if (m.t === 'thread') {
    if (m.with !== dm.with) return;
    dm.thread = { msgs: m.msgs || [], name: m.name || dm.thread?.name || '', avatar: m.avatar || dm.thread?.avatar || 1, request: m.request, waiting: m.waiting, left: m.left };
    const t = dm.threads.find(x => x.with === m.with);
    if (t) { dm.unread = Math.max(0, dm.unread - t.unread); t.unread = 0; }
  } else if (m.t === 'msg') {
    let t = dm.threads.find(x => x.with === m.with);
    if (!t) { t = { with: m.with, name: m.name, avatar: m.avatar, unread: 0, request: !!m.request && !m.msg.mine, waiting: !!m.waiting }; dm.threads.unshift(t); }
    else { dm.threads.splice(dm.threads.indexOf(t), 1); dm.threads.unshift(t); }
    t.last = { text: m.msg.text, at: m.msg.at, mine: m.msg.mine };
    if (m.msg.mine) { t.request = false; t.waiting = !!m.waiting; } else { t.request = !!m.request; if (!m.request) t.waiting = false; }
    const looking = dm.open && dm.view === 'thread' && dm.with === m.with && !document.hidden;
    if (looking) {
      dm.thread ||= { msgs: [], name: m.name, avatar: m.avatar };
      if (!dm.thread.msgs.some(x => x.k === m.msg.k)) dm.thread.msgs.push(m.msg);
      if (m.msg.mine) { dm.thread.request = false; dm.thread.waiting = !!m.waiting; dm.thread.left = m.left; dm.note = ''; }
      else { if (!m.request) { dm.thread.waiting = false; dm.thread.left = null; } dm.thread.request = !!m.request; send({ t: 'read', with: m.with }); }
    } else if (!m.msg.mine) { t.unread = (t.unread || 0) + 1; dm.unread++; }
  } else if (m.t === 'err') {
    if (m.why === 'grant' && dm.with) dm.grants.delete(dm.with);
    dm.note = WHY[m.why] || 'This message could not be sent.';
  } else if (m.t === 'reported') {
    dm.note = '';
    dm.view = 'inbox'; dm.with = ''; dm.thread = null;
    dm.toast = 'Thanks. The team will look at it, and this fan is blocked.';
  }
  paint();
  paintBadge();
}

// ---------------------------------------------------------------- the red count

function paintBadge() {
  const n = paidPass() ? dm.unread : 0, txt = n > 99 ? '99+' : String(n);
  for (const b of document.querySelectorAll('#dm-btn .chat-badge, #app-side .dock-b[data-dock="dm"] .chat-badge, #app-side .dock-toggle .dm-badge')) {
    b.hidden = !n;
    b.textContent = txt;
  }
  $('#dm-btn')?.classList.toggle('is-on', dm.open);
  $('#dm-btn')?.setAttribute('aria-expanded', String(dm.open));
}

// ---------------------------------------------------------------- the sheet

const when = at => {
  const d = new Date(at), now = new Date();
  const hm = d.toLocaleTimeString(document.documentElement.lang || [], { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === now.toDateString() ? hm : `${d.getDate()}/${d.getMonth() + 1} ${hm}`;
};
const av = (n, size = 44) => `<img class="dm-av" src="${esc(avatarSrc(n))}" alt="" width="${size}" height="${size}" decoding="async">`;

function paint() {
  const box = $('#dm-panel');
  if (!box) return;
  box.hidden = !dm.open;
  $('#stage')?.classList.toggle('dm-open', dm.open);
  if (!dm.open) return;
  const close = `<button class="sq sq-sm set-x" type="button" data-dm="close" aria-label="Close messages" title="Close">${icon('i-x')}</button>`;
  if (dm.status === 'closed') { box.innerHTML = `<div class="show-head set-head"><p class="eyebrow">${icon('i-send')}Messages</p>${close}</div><p class="dm-empty">${esc(dm.error || 'Messages are closed.')}</p>`; return; }
  if (dm.view === 'thread') return paintThread(box, close);
  const reqs = dm.threads.filter(t => t.request), all = dm.threads.filter(t => !t.request);
  const list = dm.tab === 'req' ? reqs : all;
  const reqN = reqs.reduce((n, t) => n + (t.unread || 0), 0) || reqs.length;
  box.innerHTML = `
    <div class="show-head set-head"><p class="eyebrow">${icon('i-send')}Messages</p><h2>Your messages</h2>${close}</div>
    <div class="dm-tabs" role="tablist">
      <button type="button" role="tab" data-dm-tab="all" aria-selected="${dm.tab !== 'req'}">Chats</button>
      <button type="button" role="tab" data-dm-tab="req" aria-selected="${dm.tab === 'req'}">Requests${reqs.length ? ` <span class="dm-n" data-no-i18n>${reqN}</span>` : ''}</button>
    </div>
    ${dm.toast ? `<p class="dm-note is-ok">${esc(dm.toast)}</p>` : ''}
    ${dm.status !== 'live' ? '<p class="dm-empty">Connecting…</p>' : list.length ? `<ul class="dm-list">${list.map(t => `<li><button type="button" data-dm-open="${esc(t.with)}">${av(t.avatar)}<span class="dm-li"><b data-no-i18n>${esc(t.name)}</b><small>${t.last ? `${t.last.mine ? '<span>You:</span> ' : ''}<span data-no-i18n>${esc(t.last.text)}</span>` : ''}</small></span>${t.unread ? `<i class="dm-dot" data-no-i18n>${t.unread}</i>` : t.last ? `<time data-no-i18n>${esc(when(t.last.at))}</time>` : ''}</button></li>`).join('')}</ul>`
      : `<p class="dm-empty">${dm.tab === 'req' ? 'No message requests.' : 'No messages yet. Open a friend’s card in Find friends and tap Send a message.'}</p>`}`;
  dm.toast = '';
}

function paintThread(box, close) {
  const t = dm.thread || { msgs: [] }, other = dm.threads.find(x => x.with === dm.with);
  const name = t.name || other?.name || 'Fan', avatar = t.avatar || other?.avatar || 1;
  const msgs = t.msgs.map(m => `<li class="${m.mine ? 'is-mine' : ''}"><p data-no-i18n>${esc(m.text)}</p><time data-no-i18n>${esc(when(m.at))}</time></li>`).join('');
  const banner = t.request ? `<p class="dm-note">${esc(name)} wants to send you a message. Write back to accept, or block them.</p>`
    : t.waiting ? `<p class="dm-note">Waiting for ${esc(name)} to write back.${t.left != null ? ` You can send ${t.left} more.` : ''}</p>` : '';
  box.innerHTML = `
    <div class="dm-top">
      <button class="sq sq-sm" type="button" data-dm="back" aria-label="Back to messages" title="Back">${icon('i-back')}</button>
      ${av(avatar, 40)}<b class="dm-name" data-no-i18n>${esc(name)}</b>
      <button class="sq sq-sm${dm.menu ? ' is-on' : ''}" type="button" data-dm="menu" aria-expanded="${!!dm.menu}" aria-label="More" title="More">${icon('i-more')}</button>
      ${close}
    </div>
    ${dm.menu || t.request ? `<div class="dm-actions"><button type="button" data-dm="block">Block</button><button type="button" data-dm="report">Report</button></div>` : ''}
    ${banner}
    <ul class="dm-msgs" data-dm-msgs>${msgs || `<li class="dm-start">Say hi to ${esc(name)}. They see your first name and avatar, never your Instagram or email.</li>`}</ul>
    ${dm.note ? `<p class="dm-note is-err">${esc(dm.note)}</p>` : ''}
    <form class="dm-say" data-dm="say" novalidate>
      <input name="text" type="text" maxlength="${dm.max}" placeholder="Write a message" autocomplete="off" enterkeyhint="send" aria-label="Write a message">
      <button class="dm-send" type="submit" aria-label="Send">${icon('i-send')}</button>
    </form>`;
  const list = box.querySelector('[data-dm-msgs]');
  if (list) list.scrollTop = list.scrollHeight;
}

// One sheet at a time, as the other tools.
function closeOthers() {
  if (!$('#find-panel')?.hidden) $('#find-btn')?.click();
  if (!$('#show-panel')?.hidden) $('#show-btn')?.click();
  for (const [b, p] of [['#set-btn', '#set-panel'], ['#eye-btn', '#eye-panel'], ['#pack-btn', '#pack-panel']]) if ($(p) && !$(p).hidden) $(b)?.click();
  if ($('#access') && !$('#access').hidden) $('#t-access')?.click();
  if ($('#chat-btn')?.getAttribute('aria-expanded') === 'true') $('#chat-btn')?.click();
}

function setOpen(open) {
  if (open) closeOthers();
  dm.open = open;
  if (open && !dm.ws && paidPass()) connect();
  if (!open) { dm.view = 'inbox'; dm.with = ''; dm.thread = null; dm.note = ''; }
  paint();
  paintBadge();
}

function openThread(seat, info = null) {
  dm.view = 'thread';
  dm.menu = false;
  dm.with = seat;
  dm.note = '';
  const t = dm.threads.find(x => x.with === seat);
  dm.thread = { msgs: [], name: info?.name || t?.name || '', avatar: info?.avatar || t?.avatar || 1 };
  send({ t: 'open', with: seat });
  paint();
}

// From a friend's card: this fan's conversation, started if there is none yet.
export async function openDmWith(opts, f) {
  syncDm(opts);
  const p = paidPass();
  if (!p || !f?.seat) return;
  if (!dm.open) setOpen(true);
  openThread(f.seat, { name: f.name, avatar: f.avatar });
  if (dm.threads.some(x => x.with === f.seat) || dm.grants.has(f.seat)) return;
  try {
    const g = await state.store.dmTo(p, f.seat);
    dm.grants.set(f.seat, g.grant);
    if (dm.with === f.seat && dm.thread) { dm.thread.name = g.to?.name || dm.thread.name; dm.thread.avatar = g.to?.avatar || dm.thread.avatar; paint(); }
  } catch (err) {
    if (dm.with === f.seat) { dm.note = err?.message || WHY.grant; paint(); }
  }
}

export function toggleDm(opts) { syncDm(opts); setOpen(!dm.open); }
export function closeDm() { if (dm.open) setOpen(false); }

function bind() {
  if (dm.bound) return;
  const box = $('#dm-panel');
  if (!box) return;
  dm.bound = true;
  box.addEventListener('click', e => {
    const act = e.target.closest('[data-dm]')?.dataset.dm;
    if (act === 'close') { setOpen(false); return; }
    if (act === 'menu') { dm.menu = !dm.menu; paint(); return; }
    if (act === 'back') { dm.view = 'inbox'; dm.with = ''; dm.thread = null; dm.note = ''; send({ t: 'list' }); paint(); return; }
    if (act === 'block' && dm.with) {
      send({ t: 'block', with: dm.with });
      dm.toast = 'Blocked. They cannot write to you any more.';
      dm.view = 'inbox'; dm.with = ''; dm.thread = null; paint();
      return;
    }
    if (act === 'report' && dm.with) { send({ t: 'report', with: dm.with, why: 'reported from the conversation' }); return; }
    const tab = e.target.closest('[data-dm-tab]')?.dataset.dmTab;
    if (tab) { dm.tab = tab; paint(); return; }
    const seat = e.target.closest('[data-dm-open]')?.dataset.dmOpen;
    if (seat) openThread(seat);
  });
  box.addEventListener('submit', e => {
    if (!e.target.closest('[data-dm="say"]')) return;
    e.preventDefault();
    const input = e.target.elements.text, text = String(input.value || '').trim();
    if (!text || !dm.with) return;
    if (Date.now() - dm.sentAt < dm.every) { dm.note = WHY.slow; paint(); return; }
    const grant = dm.grants.get(dm.with);
    if (!send({ t: 'send', with: dm.with, text, ...(grant ? { grant } : {}) })) { dm.note = 'Reconnecting… try again in a moment.'; paint(); return; }
    dm.sentAt = Date.now();
    dm.note = '';
    input.value = '';
  });
  box.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
  // Another tool's sheet takes the place of this one.
  document.addEventListener('click', e => {
    if (dm.open && e.target.closest('#set-btn, #show-btn, #eye-btn, #pack-btn, #t-access, #chat-btn, #find-btn, [data-dock]:not([data-dock="dm"])')) setOpen(false);
  }, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dm.open && dm.view === 'thread' && dm.with) send({ t: 'open', with: dm.with }); });
}
