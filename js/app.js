// Boot and routing. Fan pages are drawn by pages.js, the home page's hero by hero.js, the
// partner page by partners.js, the admin by admin.js and the 3D seat view by viewer.js.
import { getEvent, eventMeta, isConcert, demoFor, placeOf, typeOf } from './events.js';
import { LocalStore, PayStore } from './store.js';
import { bindBuyLinks, importPass, passes, refresh } from './passes.js';
import { bindSoldOut } from './soldpop.js';
import { PAYMENT_ID } from './rules.js';
import { takePromo, startPromo, paintPromo } from './promo.js';
import { watchIdle } from './account.js';
import { upcoming, onSale, featured, stopEventHero, renderHome, renderConcerts, renderEvent, renderUnlock, renderPaid, startBuy, endBuy, refreshEventPass, renderFootage, renderPasses, renderFaq, bindPassButtons, navCount, bindNavSearch } from './pages.js';
import { startHero, stopHero, warmHero } from './hero.js';
import { renderPartners } from './partners.js';
import { renderAdmin } from './admin.js';
import { openViewer, closeViewer, bindViewer, paintViewer, loadScene3d } from './viewer.js';
import { mobileRoute } from './mobile.js';
import { startI18n } from './i18n.js';
import { posterImg } from './media.js';
import { looksFor } from './looks.js';
import { GEAR } from './gear.js';
import { formatFee } from './order.js';
import { teamKey } from './team.js';
import { whenOf } from './when.js';
import { $, $$, esc, state, on, toast, tickCountdowns, captureCampaign, fitGiants, bindSubscribe, pageToTop } from './ui.js';

// Two sides of the site. The route decides which one shows; the toggle in the nav switches.
const SIDE = 'atvents:side';
const HOME_ANCHORS = new Set(['how', 'tour', 'venues', 'news', 'news-form']);
const PARTNER_ANCHORS = new Set(['partner-why', 'partner-uses', 'partner-how', 'partner-demo', 'partner-pricing', 'partner-faq-sec', 'partner-contact']);
const PAGES = new Set(['concerts', 'unlock', 'tryon', 'gear', 'footage', 'passes', 'partners', 'faq', 'contact', 'privacy', 'terms', 'disclosure', 'admin']);
// Links from the earlier site, which sold the tickets itself, land on their nearest page.
const LEGACY = {
  about: 'home',   // the About page was taken down (Nov 2026); old links land on the home page
  events: 'concerts', saved: 'concerts', checkout: 'concerts', tickets: 'passes', organisers: 'partners', host: 'partner-contact',
  pricing: 'partner-pricing', templates: 'partner-demo', 'org-how': 'partner-how', features: 'partner-why', dashboard: 'admin', report: 'admin', campaigns: 'admin',
};

// ---------------------------------------------------------------- boot

// Sandbox payments are for the owner's tests: they open on a device that has visited
// #paytest (#paytest-off ends them). Everyone else keeps the preview until the Worker has
// the production key.
const PAYTEST = 'atvents:paytest';
function payTestSwitch() {
  const h = location.hash;
  if (h !== '#paytest' && h !== '#paytest-off') return false;
  try { if (h === '#paytest') localStorage.setItem(PAYTEST, '1'); else localStorage.removeItem(PAYTEST); } catch { /* ignore */ }
  history.replaceState(null, '', `${location.pathname}${location.search}#unlock`);
  return true;
}
const payTest = () => { try { return localStorage.getItem(PAYTEST) === '1'; } catch { return false; } };

async function boot() {
  payTestSwitch();
  // The prices by the calendar at once (the promo month), before the Worker's answer below.
  try { paintPromo(); } catch { /* painted again once the settings arrive */ }
  // The home page's first poster starts now, while the settings below are on their way.
  try { if (homeFirst()) warmHero(); } catch { /* the slide fetches it itself */ }
  try {
    const r = await fetch('api/config', { headers: { accept: 'application/json' } });
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) {
      const c = await r.json();
      // The Worker on Cloudflare: real payments, everything else in this browser.
      // Sandbox payments open on the staging copy, after #paytest, and for the team.
      if (c.mode === 'pay') {
        state.payCfg = c;
        // The December promo, as the Worker counts it: on or not, and the slots left.
        takePromo(c.promo || { active: false });
        if (!c.sandbox || c.staging || payTest() || (c.team && teamKey())) state.store = new PayStore(c);
        if (c.staging) stagingBadge();
      }
    }
  } catch { /* static hosting: demo mode, everything stays in this browser */ }
  state.store ||= new LocalStore();
  // DEMO ONLY (this branch): the whole venue booked out, js/demo-full.js.
  if (window.ATV_DEMO) (await import('./demo-full.js')).startDemo();
  $$('[data-brand]').forEach(el => { el.textContent = state.cfg.brand; });
  // Every price on the page, struck out beside the promo price in December (js/promo.js).
  startPromo();
  $$('[data-contact]').forEach(el => { const v = state.cfg.contact[el.dataset.contact]; el.textContent = v || ''; const line = el.closest('.contact-line'); if (line) line.hidden = !v; });
  captureCampaign();
  // A returning partner who opens the bare address lands on their own side.
  try { if (!location.hash && localStorage.getItem(SIDE) === 'partners') history.replaceState(null, '', `${location.pathname}${location.search}#partners`); } catch { /* ignore */ }
  const burger = $('#burger');
  burger.addEventListener('click', () => setMenu(!menuOpen()));
  $('#menu').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menuOpen()) { setMenu(false); burger.focus(); } });
  document.addEventListener('pointerdown', e => { if (menuOpen() && !e.target.closest('#menu, #burger, [data-tab="more"]')) setMenu(false); });
  setInterval(tickCountdowns, 1000);
  bindSoldOut();
  bindBuyLinks();
  bindPassButtons();
  bindNavSearch();
  startI18n();
  if ($('#foot-alert')) bindSubscribe($('#foot-alert'), { kind: 'newsletter', done: 'You’re on the list. The next big concert lands in your inbox.' }, $('#foot-alert-msg'));
  bindViewer();
  navCount();
  // Signed in to My 3D passes, or out (by hand, or idle: js/account.js).
  if (state.store.live && state.store.account) watchIdle();
  on('me', () => {
    navCount();
    if (state.view === 'passes') renderPasses();
    if (state.view === 'unlock' && location.hash === '#unlock') renderUnlock();
  });
  // The promo has just run out: the pages that show prices draw again at the normal ones.
  on('promo', () => { if (['home', 'concerts', 'event'].includes(state.view)) route(); });
  on('passes', () => {
    navCount();
    if (state.view === 'passes') renderPasses();
    if (state.view === 'seats') paintViewer();
    if (state.view === 'event') refreshEventPass();
  });
  window.addEventListener('hashchange', () => { if (payTestSwitch()) location.reload(); else route(); });
  route();
  // With live payments, every paid pass on this device is checked with the Worker before it
  // opens (passes.js): the wallet alone opens nothing.
  if (state.store.live) passes.all().filter(p => p.status === 'verifying').forEach(p => refresh(p));
}

// Will the first page drawn be the home page? (No address, or one of its anchors, and not a
// returning partner, whom boot sends to their own side.)
function homeFirst() {
  const h = location.hash.slice(1);
  if (h) return HOME_ANCHORS.has(h);
  try { return localStorage.getItem(SIDE) !== 'partners'; } catch { return true; }
}

// On the staging copy, a badge in the corner, so it is never taken for the live site.
function stagingBadge() {
  const b = document.createElement('a');
  b.className = 'staging-badge';
  b.href = '#admin';
  b.textContent = 'STAGING · Sandbox';
  document.body.append(b);
}

// ---------------------------------------------------------------- routing

// Hash routes are plain tokens: #event-<id>, #seats-<id>--<category>, #seats-<id>@<seat>,
// #demo-<layout>, #unlock-<id>, #unlock-<plan>, #unlock-<id>--<plan>, #plus-<id>, #upgrade-<pass id>, #paid-<order id> (back from the payment page),
// #pass-<id>-<token>.
// A concert still to come: its passes are bought from its 3D (#buy-<id>). One that has taken
// place keeps the old page, which says so.
const onSaleId = id => isConcert(id) && upcoming(eventMeta(id));
function parse(hash) {
  let h = hash.split('?')[0];
  if (LEGACY[h]) h = LEGACY[h];
  if (h.startsWith('events-')) h = 'concerts';
  if (h.startsWith('order-')) h = 'passes';
  if (!h || h === 'home' || h === 'top') return { view: 'home' };
  if (HOME_ANCHORS.has(h)) return { view: 'home', anchor: h };
  if (PARTNER_ANCHORS.has(h)) return { view: 'partners', anchor: h };
  if (PAGES.has(h)) return { view: h };
  // #tryon-<style>: the outfit page on one kind of show (the concert pages link there).
  // #gear, #gear-<kind>: the shop for the other things to bring (js/gear.js), a page of its own
  // on the same runway. The old #tryon-<kind> addresses still land there.
  if (/^(gear|tryon)-(gadget|comfort|merch)$/.test(h)) return { view: 'gear', cat: h.split('-')[1] };
  if (/^tryon-[a-z]{2,12}$/.test(h)) return { view: 'tryon', style: h.slice(6) };
  // #unlock: the price list. #unlock-<id>: the price list for that concert (the concert page's
  // Unlock button). Choose on it: #unlock-seat / #unlock-plus, the concerts for that pass, or
  // straight to the seat form, #unlock-<id>--seat / #unlock-<id>--plus.
  // Every way into one concert's form (#unlock-<id>, #unlock-<id>--seat / --plus, #plus-<id>,
  // from the home page, the menu's list, the live chat, a pass to fill in again) now goes to
  // that concert's #buy-<id>, the same for every concert in the catalogue: the plan chosen
  // comes along.
  if (h === 'unlock-seat' || h === 'unlock-plus') return { view: 'unlock', plan: h.slice(7), stage: 'list' };
  const form = /^unlock-(.+)--(seat|plus)$/.exec(h);
  if (form && onSaleId(form[1])) return { redirect: `#buy-${form[1]}`, plan: form[2] };
  if (form && isConcert(form[1])) return { view: 'unlock', id: form[1], plan: form[2], stage: 'form' };
  if (h.startsWith('unlock-') && onSaleId(h.slice(7))) return { redirect: `#buy-${h.slice(7)}` };
  if (h.startsWith('unlock-') && isConcert(h.slice(7))) return { view: 'unlock', id: h.slice(7) };
  if (h.startsWith('plus-') && onSaleId(h.slice(5))) return { redirect: `#buy-${h.slice(5)}`, plan: 'plus' };
  // #buy-<id>: the concert's 3D, and the seat form over it as a popup (pages.js startBuy).
  if (h.startsWith('buy-') && isConcert(h.slice(4))) return { view: 'seats', id: h.slice(4), buy: true };
  // An upgrade to Plus of a pass on this device.
  if (h.startsWith('upgrade-') && /^[A-Za-z0-9_-]{3,40}$/.test(h.slice(8))) return { view: 'unlock', upgrade: h.slice(8) };
  if (h.startsWith('paid-') && PAYMENT_ID.test(h.slice(5))) return { view: 'unlock', paid: h.slice(5), focus: 'pay-sheet' };
  if (h.startsWith('event-') && isConcert(h.slice(6))) return { view: 'event', id: h.slice(6) };
  if (h.startsWith('tour-')) {
    const p = passes.get(h.slice(5));
    if (p && getEvent(p.eventId)) return { view: 'seats', id: p.eventId, tour: p.id };
    return { view: 'passes' };
  }
  const [path, seat] = h.split('@');
  if (path.startsWith('demo-') && demoFor(path.slice(5))) return { view: 'seats', id: demoFor(path.slice(5)).id, seat };
  if (path.startsWith('seats-')) {
    const [id, cat] = path.slice(6).split('--');
    if (getEvent(id)) return { view: 'seats', id, cat, seat };
  }
  return { view: 'home' };
}

// The menu fades and slides in (see .menu in the stylesheet) and is hidden again once it has
// faded out, so it leaves the tab order. A quick second click turns it round halfway.
let menuTimer = 0;
const menuOpen = () => $('#burger').getAttribute('aria-expanded') === 'true';
function setMenu(open) {
  if (open === menuOpen()) return;
  const menu = $('#menu');
  $('#burger').setAttribute('aria-expanded', open);
  clearTimeout(menuTimer);
  // The page behind an open menu stays put: it scrolls again once the menu is closed. On a
  // computer the menu fills the screen under the header, so the page goes back to its top
  // (the burger is only in reach within the header's height of it).
  document.documentElement.classList.toggle('menu-lock', open);
  if (open) {
    if (scrollY && !matchMedia('(max-width: 760px)').matches) scrollTo({ top: 0, behavior: 'instant' });
    paintMenu();
    menu.hidden = false;
    void menu.offsetWidth;   // lay it out closed first, so the opening animates
    menu.classList.add('is-open');
  } else {
    menu.classList.remove('is-open');
    menuTimer = setTimeout(() => { menu.hidden = true; }, 260);
  }
}

// What each tile in the menu holds, counted when it opens: the events on sale (the next
// ones' covers on its tile), the looks, the shop's picks and the price of a seat view.
let menuPoster = '';
let menuRun = '';
function paintMenu() {
  const n = { events: `${onSale().length} on sale`, looks: `${looksFor().length} looks`, gear: `${GEAR.length} picks` };
  $$('#menu [data-menu-count]').forEach(b => { b.textContent = n[b.dataset.menuCount] ?? ''; });
  $$('#menu [data-menu-fee]').forEach(el => { el.textContent = `From ${formatFee()}`; });
  // The next three shows on sale, one date each, fanned out on the Events tile.
  const shows = [];
  for (const e of [featured(), ...onSale()]) if (e && !shows.some(x => x.title === e.title) && posterImg(e)) shows.push(e);
  const key = shows.slice(0, 3).map(e => e.id).join();
  if (key && key !== menuPoster) {
    $('#menu [data-menu-poster]').innerHTML = shows.slice(0, 3).map(e => posterImg(e)).join('');
    menuPoster = key;
  }
  // The shows coming up, one date each, running along the foot. The line is there twice so
  // it can loop without a gap; the second copy is only for the eye.
  const next = onSale().filter((e, i, all) => typeOf(e) !== 'cinema' && all.findIndex(x => x.title === e.title) === i).slice(0, 8);
  const runKey = next.map(e => e.id).join();
  const run = $('#menu [data-menu-ticker]');
  if (run && runKey !== menuRun) {
    const line = copy => next.map(e => { const d = whenOf(e).block; return `<a href="#event-${esc(e.id)}"${copy ? ' tabindex="-1"' : ''}><b>${esc(e.title)}</b><span>${esc(placeOf(e).name)}</span><time>${d.dow} ${d.day} ${d.mon}</time></a><i class="tick-sep" aria-hidden="true">✦</i>`; }).join('');
    run.innerHTML = next.length ? `<div>${line(false)}</div><div aria-hidden="true">${line(true)}</div>` : '';
    run.style.setProperty('--dur', `${next.length * 8}s`);
    menuRun = runKey;
  }
}

// The page the visitor is on, named at the top of the menu; its own tile is marked.
const NOW_ON = {
  home: 'Home', concerts: 'Events', unlock: 'Unlock a 3D view', tryon: 'Check your outfit', gear: 'Show essentials', footage: 'Footage', passes: 'My 3D passes',
  faq: 'Questions', contact: 'Contact', privacy: 'Privacy', terms: 'Terms', disclosure: 'Affiliate disclosure',
  partners: 'Overview', 'partner-uses': 'Who it’s for', 'partner-demo': 'Try a venue', 'partner-pricing': 'Pricing', 'partner-contact': 'Book a demo',
};
function paintNow(key, view) {
  const el = $('#menu-now');
  if (el) el.textContent = NOW_ON[key] || NOW_ON[view] || 'Home';
}

function setSide(side) {
  document.body.dataset.mode = side;
  $$('a[data-mode]').forEach(a => { if (a.dataset.mode === side) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  $('#logo').href = side === 'partners' ? '#partners' : '#home';
  try { localStorage.setItem(SIDE, side); } catch { /* ignore */ }
}

let buyPlan = '';   // the plan an old #unlock-<id>--<plan> address chose, for #buy-<id>
async function route() {
  // A pass link from another device. The token is a secret, so it leaves the address bar
  // and the history before anything else happens.
  const link = location.hash.match(/^#pass-((?:P|PAY)-[A-Z0-9]{4,24})-([A-Za-z0-9_.-]{16,800})$/);
  if (link) {
    // A paid pass opens on its own page ("You're in"); an older pass goes to My 3D passes.
    const to = hash => history.replaceState(null, '', `${location.pathname}${location.search}#${hash}`);
    to(PAYMENT_ID.test(link[1]) ? `paid-${link[1]}` : 'passes');
    try {
      const p = await importPass(link[1], link[2]);
      if (p?.status === 'device') { to('passes'); toast('This pass is already open on two other devices. Get a code by email to open it here.'); } else toast('Pass added to this device.');
    } catch { to('passes'); toast('That pass link did not work. Write to us with your payment reference.'); }
  }
  const r = parse(location.hash.slice(1));
  // An old address for a concert's form: on to its #buy-<id>, in place of it in the history.
  if (r.redirect) { buyPlan = r.plan || ''; location.replace(r.redirect); return; }
  const prev = state.view;
  state.view = r.view;
  $$('[data-view-id]').forEach(v => { v.hidden = v.dataset.viewId !== r.view; });
  document.body.dataset.view = r.view;
  // The outfit page is its own service, apart from the 3D passes
  setSide(r.view === 'partners' ? 'partners' : 'fans');
  setMenu(false);
  const inApp = r.view === 'seats';
  $('#nav').hidden = inApp;
  $('#footer').hidden = inApp;
  document.body.style.overflow = inApp ? 'hidden' : '';
  const key = r.view === 'event' ? 'concerts' : r.nav || r.anchor || r.view;
  $$('[data-nav]').forEach(a => { if (a.dataset.nav === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  paintNow(key, r.view);

  if (r.view !== 'home') stopHero();
  if (r.view !== 'event') stopEventHero();
  if (!r.buy) endBuy();
  if (!inApp) closeViewer();
  // The outfit page's runway and 3D view stop as soon as the fan leaves it.
  if (r.view !== 'tryon' && prev === 'tryon') import('./tryon.js').then(m => m.stopTryOn()).catch(() => {});

  switch (r.view) {
    case 'home': renderHome(); startHero(); break;
    case 'concerts': renderConcerts(); break;
    case 'event': renderEvent(r.id); warm3d(); break;   // likely next: the 3D venue
    case 'seats': openViewer(r.id, { cat: r.cat, seat: r.seat, back: r.buy ? `#event-${r.id}` : state.page, tour: r.tour }); if (r.buy) { startBuy(r.id, { fromViewer: prev === 'seats', plan: buyPlan }); buyPlan = ''; } break;
    case 'unlock': if (r.paid) renderPaid(r.paid); else renderUnlock(r.id, { plan: r.plan || '', upgrade: r.upgrade || '', stage: r.stage || '' }); break;
    case 'tryon': import('./tryon.js').then(m => m.renderTryOn(r.style || '')).catch(() => toast('The outfit page did not load. Refresh the page.')); break;
    case 'gear': import('./shop.js').then(m => m.renderShop(r.cat || '')).catch(() => toast('The page did not load. Refresh the page.')); break;
    case 'footage': renderFootage(); break;
    case 'passes': renderPasses({ check: true }); break;
    case 'partners': renderPartners(); break;
    case 'faq': renderFaq(); break;
    case 'admin': renderAdmin(); break;
    default: break;
  }
  fitGiants($(`[data-view-id="${r.view}"]`) || document);
  mobileRoute(r.view);
  if (inApp) return;
  // The viewer's back button returns to the page it was opened from.
  state.page = location.hash || '#home';
  // An anchor in the page, or the part the page is about (the checkout of #paid-<id>).
  const target = document.getElementById(r.anchor || r.focus || '');
  if (target && !target.hidden) requestAnimationFrame(() => target.scrollIntoView());
  else if (prev !== r.view || r.view !== 'concerts') pageToTop();
}

// The 3D code (about half a megabyte) is the likely next step from a concert page, so it is
// fetched ahead, but only once the page has loaded and the visitor has started using it: the
// first scroll, touch, key or mouse move. Fetched with the page, or the moment it had loaded,
// it still shared a phone's connection with the hero picture, and visitors who only read the
// page paid for it in data. Not for visitors saving data; they fetch it when they open the 3D.
const WARM_ON = ['scroll', 'pointerdown', 'pointermove', 'keydown', 'touchstart'];
let warming = false;
function warm3d() {
  if (warming || navigator.connection?.saveData) return;
  warming = true;
  const fetch3d = () => (window.requestIdleCallback || setTimeout)(() => loadScene3d().catch(() => {}), { timeout: 2000 });
  const onUse = () => {
    WARM_ON.forEach(t => removeEventListener(t, onUse, true));
    fetch3d();
  };
  const listen = () => WARM_ON.forEach(t => addEventListener(t, onUse, { capture: true, passive: true }));
  if (document.readyState === 'complete') listen(); else addEventListener('load', listen, { once: true });
}

window.atvents = state;   // for the browser console
boot();
