// The packing list in the 3D view: a button in the bar (Checklist) and the panel it opens, the
// same list and ticks as on the event page (packing.js). Free for everyone, with or without a pass.
import { $, icon, state } from './ui.js';
import { bindPacking, packFor, packHtml } from './packing.js';

const OTHERS = ['#set-btn', '#show-btn', '#eye-btn', '#t-access', '#chat-btn'];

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
  if (btn.hidden) closePack();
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
    panel.innerHTML = `<div class="show-head set-head"><p class="eyebrow">${icon('i-bag')}Checklist</p><h2>What to bring</h2><button class="sq sq-sm set-x" type="button" data-pack-close aria-label="Close the checklist" title="Close">${icon('i-x')}</button></div>
      <p class="show-lede">Tap each thing once it is in your bag. The list stays on this device.</p>${packHtml(e, { rules: true })}`;
    panel.hidden = false;
    panel.scrollTop = 0;
    btn.setAttribute('aria-expanded', 'true');
    btn.classList.add('is-on');
    $('#stage')?.classList.add('pack-open');
  });
  panel.addEventListener('click', ev => { if (ev.target.closest('[data-pack-close]')) { closePack(); btn.focus(); } });
  OTHERS.forEach(sel => $(sel)?.addEventListener('click', closePack));
}
