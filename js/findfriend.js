// Find friends (31 Dec 2026, in place of Compare): a sheet over the 3D with one search field.
// It lists the fans who show their first name on their seat (js/seatnames3d.js, the checkout's
// "Show my name on my seat"): with nothing typed, the ones nearest the fan's own seat; typing
// narrows them by name. A tap closes the sheet and takes the camera to that friend: from a seat
// the view turns to them, from above it flies close, and a glass label with their name stays on
// their seat. No door or section list: the 3D itself shows where they are.
import { state, esc, icon } from './ui.js';
import { mates } from './fans.js';

const $ = s => document.querySelector(s);
let names = null, query = '', shown = [];
const load = () => import('./seatnames3d.js').then(m => (names = m)).catch(() => null);

// The button is the tour's: the fan's own pass is open, so there is a seat to measure from.
export function syncFind() {
  const btn = $('#find-btn');
  if (!btn) return;
  const on = !!(state.tour && state.venue && !state.venue.meta?.demo);
  btn.hidden = !on;
  if (!on) closeFind();
}

export function closeFind() {
  const btn = $('#find-btn'), panel = $('#find-panel');
  if (!panel || panel.hidden) return;
  panel.hidden = true;
  btn?.setAttribute('aria-expanded', 'false');
  btn?.classList.remove('is-on');
  $('#stage')?.classList.remove('find-open');
}

// The friend's card, once the camera is on them: their name and seat, and their Instagram when
// they shared it at checkout. The Instagram keeps its own rule (js/fans.js): only fans with a
// pass in the same category see it, so a friend elsewhere says so instead of a button.
const igOf = seat => (mates.data?.fans || []).find(f => f.seat === seat && !f.mine && f.instagram)?.instagram || '';
function showCard(f) {
  if (!f) return;
  const host = $('#stage');
  let card = $('#ff-card');
  if (!card) { card = document.createElement('section'); card.id = 'ff-card'; card.className = 'ff-card'; card.setAttribute('role', 'dialog'); host?.appendChild(card); }
  const ig = igOf(f.id), cat = f.cat || '';
  card.setAttribute('aria-label', f.name);
  card.innerHTML = `
    <button class="ff-card-x" type="button" data-ffc="close" aria-label="Close">${icon('i-x')}</button>
    <div class="ff-card-top"><span class="ff-ring" style="--c:${esc(f.color)}"><img src="${esc(f.avatar)}" alt="" width="52" height="52" decoding="async"></span>
      <div><b data-no-i18n>${esc(f.name)}</b><span><span data-no-i18n>${esc(cat)}</span>${f.where && f.where !== cat ? ` · <span>${esc(f.where)}</span>` : ''}</span>${ig ? `<span class="ff-card-ig" data-no-i18n>@${esc(ig)}</span>` : ''}</div></div>
    ${ig ? `<div class="ff-card-btns">
      <a class="btn btn-coral btn-sm" href="https://ig.me/m/${encodeURIComponent(ig)}" target="_blank" rel="noopener">${icon('i-ig', 'lead')}DM on Instagram</a>
      <a class="btn btn-line btn-sm" href="https://www.instagram.com/${encodeURIComponent(ig)}/" target="_blank" rel="noopener">See profile</a>
    </div>` : `<p class="ff-card-note">${f.sameCat ? 'They have not added their Instagram.' : `Only fans in ${esc(cat || 'their category')} can see their Instagram.`}</p>`}`;
  card.hidden = false;
}
function hideCard() { const c = $('#ff-card'); if (c) c.hidden = true; }
export const closeFriendCard = hideCard;

function openFind() {
  const btn = $('#find-btn'), panel = $('#find-panel');
  // One sheet at a time.
  if (!$('#show-panel')?.hidden) $('#show-btn')?.click();
  for (const [b, p] of [['#set-btn', '#set-panel'], ['#eye-btn', '#eye-panel'], ['#pack-btn', '#pack-panel']]) if ($(p) && !$(p).hidden) $(b)?.click();
  if ($('#access') && !$('#access').hidden) $('#t-access')?.click();
  if ($('#chat-btn')?.getAttribute('aria-expanded') === 'true') $('#chat-btn')?.click();
  panel.hidden = false;
  btn.setAttribute('aria-expanded', 'true');
  btn.classList.add('is-on');
  $('#stage')?.classList.add('find-open');
  query = '';
  paint(true);
  if (!names) load().then(() => { if (!panel.hidden) paintList(); });
}

function paint(focus) {
  const panel = $('#find-panel');
  panel.innerHTML = `
    <div class="show-head set-head"><p class="eyebrow">${icon('i-search')}Find friends</p><h2>Who’s at the show?</h2><button class="sq sq-sm set-x" type="button" data-find-close aria-label="Close find friends" title="Close">${icon('i-x')}</button></div>
    <label class="ff-field">${icon('i-search')}<input type="search" data-find-q placeholder="Type a friend’s name" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="14" aria-label="Type a friend’s name" enterkeyhint="search"></label>
    <p class="ff-k" data-find-k></p>
    <ul class="ff-list" data-find-list></ul>`;
  paintList();
  // On a phone the keyboard would cover the 3D at once: the field is focused only on a computer.
  if (focus && window.matchMedia?.('(min-width: 961px)').matches) panel.querySelector('[data-find-q]')?.focus();
}

function paintList() {
  const panel = $('#find-panel'), box = panel?.querySelector('[data-find-list]'), k = panel?.querySelector('[data-find-k]');
  if (!box) return;
  const r = names?.friendsFor(query);
  if (!r) { k.textContent = ''; box.innerHTML = '<li class="ff-none">Loading names…</li>'; return; }
  k.textContent = query.trim() ? `FOUND · ${r.total}` : r.total ? 'NEAR YOU' : '';
  if (!r.list.length) {
    box.innerHTML = query.trim()
      ? '<li class="ff-none">No friend by that name yet. Only fans who show their name on their seat can be found.</li>'
      : '<li class="ff-none">No fans show their name here yet. Ask your friends to switch on “Show my name on my seat” in My Passes.</li>';
    return;
  }
  shown = r.list;
  box.innerHTML = r.list.map(f => `<li><button type="button" data-find-go="${esc(f.id)}"><span class="ff-ring" style="--c:${esc(f.color)}"><img src="${esc(f.avatar)}" alt="" width="52" height="52" decoding="async"></span><b data-no-i18n>${esc(f.name)}</b><small>${esc(f.where || f.cat)}</small></button></li>`).join('');
}

export function bindFind() {
  const btn = $('#find-btn'), panel = $('#find-panel');
  if (!btn || !panel) return;
  btn.addEventListener('click', () => { if (panel.hidden) openFind(); else closeFind(); });
  // Another tool's sheet takes the place of this one.
  document.addEventListener('click', e => {
    if (!panel.hidden && e.target.closest('#set-btn, #show-btn, #eye-btn, #pack-btn, #t-access, #chat-btn, [data-dock]:not([data-dock="find"])')) closeFind();
  }, true);
  panel.addEventListener('input', e => { if (e.target.matches('[data-find-q]')) { query = e.target.value; paintList(); } });
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { closeFind(); btn.focus(); } });
  panel.addEventListener('click', e => {
    if (e.target.closest('[data-find-close]')) { closeFind(); btn.focus(); return; }
    const go = e.target.closest('[data-find-go]')?.dataset.findGo;
    if (go && names?.goFriend(go)) { document.activeElement?.blur?.(); closeFind(); showCard(shown.find(f => f.id === go)); }
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-ffc="close"]') || e.target.closest('#find-btn, [data-dock="find"]')) hideCard();
  });
}
