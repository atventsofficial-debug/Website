// The packing list in the 3D view: a button in the bar (Checklist) and the panel it opens, the
// list of packing.js. It comes with a 3D pass: without one the panel says so and links to the pass.
import { $, esc, icon, state } from './ui.js';
import { canView, openPass } from './passes.js';
import { bindPacking, packFor, packHtml } from './packing.js';

const OTHERS = ['#set-btn', '#show-btn', '#eye-btn', '#t-access', '#chat-btn'];

// A confirmed pass of the concert, as for the seat view itself (demo venues are open).
const unlocked = () => !!state.venue && (canView(state.venue) || !!openPass(state.venue.eventId));
let shown = ''; // what the open panel was painted for: the concert, and with or without a pass

function paint(panel) {
  const e = state.venue.meta, open = unlocked();
  shown = `${e.id}:${open}`;
  panel.innerHTML = `<div class="show-head set-head"><p class="eyebrow">${icon('i-bag')}Checklist</p><h2>What to bring</h2><button class="sq sq-sm set-x" type="button" data-pack-close aria-label="Close the checklist" title="Close">${icon('i-x')}</button></div>
    ${open ? `<p class="show-lede">Tap each thing once it is in your bag. The list stays on this device.</p>${packHtml(e, { rules: true })}`
    : `<p class="plus-lock">${icon('i-lock')}<span>The checklist of what to bring and what is not allowed comes with a 3D pass.</span></p>
    <a class="btn btn-coral btn-sm" href="#unlock-${esc(state.venue.eventId)}">Get a 3D pass ${icon('i-arrow')}</a>`}`;
  panel.scrollTop = 0;
}

export function closePack() {
  const btn = $('#pack-btn'), panel = $('#pack-panel');
  if (!panel || panel.hidden) return;
  panel.hidden = true;
  btn?.setAttribute('aria-expanded', 'false');
  btn?.classList.remove('is-on');
  $('#stage')?.classList.remove('pack-open');
}

// Called on every change of the view's mode: the button shows where the promoter's rules are known.
export function syncPack() {
  const btn = $('#pack-btn');
  if (!btn) return;
  btn.hidden = !packFor(state.venue?.meta);
  btn.classList.toggle('is-locked', !btn.hidden && !unlocked());
  const panel = $('#pack-panel');
  if (btn.hidden) closePack();
  else if (panel && !panel.hidden && shown !== `${state.venue.meta.id}:${unlocked()}`) paint(panel);
}

export function bindPack() {
  const btn = $('#pack-btn'), panel = $('#pack-panel');
  if (!btn || !panel) return;
  bindPacking(panel);
  btn.addEventListener('click', () => {
    if (!panel.hidden) { closePack(); return; }
    const e = state.venue?.meta;
    if (!packFor(e)) return;
    // One panel at a time beside the buttons.
    OTHERS.forEach(sel => { const b = $(sel); if (b?.getAttribute('aria-expanded') === 'true' || (sel === '#t-access' && b?.classList.contains('is-on'))) b.click(); });
    paint(panel);
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    btn.classList.add('is-on');
    $('#stage')?.classList.add('pack-open');
  });
  panel.addEventListener('click', ev => { if (ev.target.closest('[data-pack-close]')) { closePack(); btn.focus(); } });
  OTHERS.forEach(sel => $(sel)?.addEventListener('click', closePack));
}
