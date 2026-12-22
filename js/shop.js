// #gear: Show essentials, a shop page for the things a fan brings to a concert besides the
// outfit (js/gear.js). Atvents sells nothing itself: each card goes to the item on an online
// shop in Indonesia through an Involve Asia affiliate link, and shows that shop's own photo and
// price once the item has its own product link (`img`, `price`, `aff` in js/gear.js). Until then
// the card shows our cut-out photo and the button searches the shop for it.
//
// Items the fan has ticked in a 3D Pass packing checklist (js/packing.js) show as in the bag.

import { esc, icon, state, campaign } from './ui.js';
import { GEAR, GEAR_CATS, gearCat, shopeeHref, shopOf, packedKeys } from './gear.js';

const LINKS = () => state.cfg?.shopLinks || {};
const el = id => document.getElementById(id);
// When the prices in js/gear.js were read off Shopee. The shop's own price is the one that counts.
const PRICED = '22 Dec 2026';
const rp = n => `Rp${Number(n).toLocaleString('id-ID')}`;
const clickId = () => [...crypto.getRandomValues(new Uint8Array(9))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const ui = { cat: 'all', todo: false, bound: false };

export function renderShop(cat = '') {
  const root = el('gs-root');
  if (!root) return;
  ui.cat = gearCat(cat) ? cat : 'all';
  if (!ui.bound) { root.innerHTML = shell(); bind(root); ui.bound = true; }
  paint();
}

function shell() {
  return `<header class="gs-head">
      <p class="eyebrow">Show essentials</p>
      <h1>Everything to bring, in one place</h1>
      <p class="gs-lede">Picked for a concert day in Jakarta: the battery for your e-ticket, the small things for hours in a stand, and the official merch. Each one opens straight on the shop.</p>
    </header>
    <div class="gs-bar">
      <div class="gs-cats" id="gs-cats" role="group" aria-label="Kind"></div>
      <button type="button" class="gs-todo" id="gs-todo" aria-pressed="false">Not in my bag yet</button>
    </div>
    <ul class="gs-grid" id="gs-grid"></ul>
    <p class="gs-note">Atvents sells nothing itself. The buttons open the item on the shop through our affiliate link: you pay the shop’s own price, and Atvents may earn a small commission. Prices and stock are the shop’s.</p>
    <div class="gs-bag" id="gs-bag"></div>`;
}

function paint() {
  const have = packedKeys();
  const cats = [{ id: 'all', label: 'All' }, ...GEAR_CATS];
  el('gs-cats').innerHTML = cats.map(c => {
    const n = c.id === 'all' ? GEAR.length : GEAR.filter(g => g.cat === c.id).length;
    return `<button type="button" data-gs-cat="${c.id}" aria-pressed="${c.id === ui.cat}">${esc(c.label)}<b>${n}</b></button>`;
  }).join('');
  el('gs-todo').setAttribute('aria-pressed', String(ui.todo));
  const list = GEAR.filter(g => (ui.cat === 'all' || g.cat === ui.cat) && !(ui.todo && have.has(g.pack)));
  el('gs-grid').innerHTML = list.length ? list.map(g => card(g, have.has(g.pack))).join('')
    : `<li class="gs-empty">Everything here is in your bag already.</li>`;
  const done = GEAR.filter(g => have.has(g.pack)).length;
  el('gs-bag').innerHTML = `<span class="gs-bag-ic">${icon('i-bag')}</span>
    <span class="gs-bag-tx"><b>Your bag</b><small>${have.size ? `${done} of ${GEAR.length} packed` : 'Tick things off in your 3D Pass checklist'}</small></span>
    <span class="gs-bag-meter" aria-hidden="true"><i style="width:${Math.round(done / GEAR.length * 100)}%"></i></span>
    <a class="gs-bag-go" href="#passes">Checklist ${icon('i-arrow')}</a>`;
}

function card(g, packed) {
  const links = LINKS(), shop = shopOf(g, links);
  const href = shopeeHref(g, links, { sub: `g-${clickId()}`, src: campaign()?.src || 'gear' });
  const pic = g.img
    ? `<img src="${esc(g.img)}" alt="${esc(g.name)}" loading="lazy" referrerpolicy="no-referrer">`
    : `<img class="is-cut" src="assets/packing/${esc(g.pic)}.webp" alt="${esc(g.name)}" width="240" height="240" loading="lazy">`;
  return `<li class="gs-card${packed ? ' is-in' : ''}">
      <a class="gs-pic" href="${esc(href)}" target="_blank" rel="sponsored noopener" data-shop="${esc(g.id)}" tabindex="-1" aria-hidden="true">${pic}
        <span class="gs-shop">${esc(shop)}</span>${packed ? `<span class="gs-in">${icon('i-check')}In your bag</span>` : ''}</a>
      <div class="gs-body">
        <p class="gs-kind">${esc(gearCat(g.cat)?.label || '')}</p>
        <h3>${esc(g.name)}</h3>
        ${g.pick ? `<p class="gs-pick">${esc(g.pick)}</p><p class="gs-seller"><span class="gs-star">★ ${esc(g.rating)}</span> · <span>${esc(g.reviews)} reviews</span> · <span>${esc(g.seller)}</span></p>` : ''}
        <p class="gs-why">${esc(g.why)}</p>
        <div class="gs-foot">
          <span class="gs-price${g.price ? '' : ' is-none'}">${g.price ? `<small class="gs-from">From</small>${rp(g.price)}<small>Shopee price on ${PRICED}</small>` : 'See price on the shop'}</span>
          <a class="gs-buy" href="${esc(href)}" target="_blank" rel="sponsored noopener" data-shop="${esc(g.id)}">Buy on ${esc(shop)}${icon('i-out')}</a>
        </div>
      </div>
    </li>`;
}

function bind(root) {
  root.addEventListener('click', ev => {
    const c = ev.target.closest('[data-gs-cat]');
    if (c) {
      ui.cat = c.dataset.gsCat;
      const hash = ui.cat === 'all' ? '#gear' : `#gear-${ui.cat}`;
      if (location.hash !== hash) history.replaceState(history.state, '', hash);
      paint();
      return;
    }
    if (ev.target.closest('#gs-todo')) { ui.todo = !ui.todo; paint(); }
  });
  // Coming back from the 3D Pass checklist: show what was ticked there meanwhile.
  addEventListener('storage', e => { if (ui.bound && e.key?.startsWith('atv-pack-')) paint(); });
}
