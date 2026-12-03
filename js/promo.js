// The December promo on the page (PROMO in js/order.js; the quota is counted by the Worker,
// worker/promo.mjs). Three places show it, each where it helps the fan decide:
//
//   - a thin strip above the nav on every page (#promo-strip): that there is a promo, the
//     prices and how many slots are left. It is the one place a visitor from an ad or a story
//     sees it, on whatever page they land;
//   - the price list on Unlock 3D and the 3D price on each concert page: the old price struck
//     out beside the new one, and how many slots are left (data-was, data-promo-left);
//   - the checkout: the promo as a line of the order, and on the payment screen that the
//     price is kept for this order while it is paid.
//
// The slots left are asked of the Worker (GET /api/promo) every 30 seconds while the page is
// in sight, at once when the fan comes back to the tab, and after each order, so the number
// goes down as fans pay. When the quota runs out the page goes back to the normal prices by
// itself. Without the Worker (demo mode) the promo runs by the calendar with the whole quota.
import { PROMO, promoOn, setPromo, inPromoMonth, formatFee, normalFee, feeOf } from './order.js';
import { $$, state, emit } from './ui.js';

const POLL = 30e3;
export const promo = { active: inPromoMonth(), left: PROMO.quota, quota: PROMO.quota };
const num = n => Number(n).toLocaleString('id-ID');

// The Worker's answer (from /api/config or /api/promo) into the page.
export function takePromo(p) {
  if (!p || typeof p !== 'object') return;
  const was = promoOn;
  promo.active = !!p.active;
  promo.quota = Number(p.quota) || PROMO.quota;
  promo.left = Math.max(0, Math.min(promo.quota, Number(p.left) || 0));
  setPromo(promo.active);
  paintPromo();
  // The promo has just ended (or come back): pages drawn with the old prices draw again.
  if (was !== promoOn) emit('promo');
}

// Every price and promo mark on the page, as things stand now.
export function paintPromo() {
  const on = promoOn;
  $$('[data-fee]').forEach(el => { el.textContent = formatFee(); });
  $$('[data-plan-fee="plus"]').forEach(el => { el.textContent = formatFee(feeOf('plus')); });
  $$('[data-plan-fee="upgrade"]').forEach(el => { el.textContent = formatFee(feeOf('plus', true)); });
  $$('[data-was]').forEach(el => {
    const [plan, up] = el.dataset.was.split(':');
    el.textContent = formatFee(normalFee(plan, up === 'up'));
    el.hidden = !on;
  });
  $$('[data-promo]').forEach(el => { el.hidden = !on; });
  $$('[data-promo-left]').forEach(el => { el.textContent = num(promo.left); });
  $$('[data-promo-quota]').forEach(el => { el.textContent = num(promo.quota); });
  $$('[data-promo-bar]').forEach(el => { el.style.setProperty('--left', String(Math.max(0.015, promo.left / promo.quota))); });
  // Few left: the marks turn to the hotter colour.
  $$('[data-promo-low]').forEach(el => el.classList.toggle('is-low', promo.left <= Math.max(50, promo.quota * 0.1)));
  document.body.classList.toggle('has-promo', on);
}

// The struck-out normal price, before the price now, where a price shows large.
export const wasFee = (plan = 'seat', upgrade = false) => `<s class="fee-was" data-was="${plan}${upgrade ? ':up' : ''}"${promoOn ? '' : ' hidden'}>${formatFee(normalFee(plan, upgrade))}</s>`;
// A small "Promo · 873 left" mark.
export const promoTag = () => `<span class="promo-tag" data-promo data-promo-low${promoOn ? '' : ' hidden'}><i aria-hidden="true"></i><span>Promo</span><span class="promo-tag-n"><b data-promo-left>${num(promo.left)}</b> <span data-id="tersisa">left</span></span></span>`;

let timer = null;
async function ask() {
  try {
    const r = await fetch('api/promo', { headers: { accept: 'application/json' }, cache: 'no-store' });
    if (r.ok) takePromo(await r.json());
  } catch { /* offline: keep what the page shows */ }
}
// Keeps the slots left fresh while the page is in sight. The Worker is asked only with live
// payments (the number is counted there), and only in the promo's month.
export function startPromo() {
  paintPromo();
  if (!state.payCfg) return;
  const tick = () => {
    clearTimeout(timer);
    if (!document.hidden && inPromoMonth()) ask();
    timer = setTimeout(tick, POLL);
  };
  timer = setTimeout(tick, POLL);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
}
// After the fan has made an order (a slot is now held for them), the count is asked at once.
export const promoChanged = () => { if (state.payCfg && inPromoMonth()) ask(); };
