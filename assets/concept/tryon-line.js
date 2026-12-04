// Design preview: the outfit try-on as a concert line. Real catalog pieces (js/outfits.js).
import { ITEMS, LOOKS } from './data.js?v=4';

const $ = s => document.querySelector(s);
const byId = Object.fromEntries(ITEMS.map(o => [o.id, o]));
const rp = n => 'Rp' + Number(n).toLocaleString('id-ID');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CAT = { outer: 'Outerwear', top: 'Top', dress: 'Dress', hat: 'Headwear' };
const SIZES = { hat: ['One size'], dress: ['XS', 'S', 'M', 'L'], top: ['S', 'M', 'L', 'XL'], outer: ['S', 'M', 'L', 'XL'] };

const params = new URLSearchParams(location.search);
let cur = Math.max(0, LOOKS.findIndex(l => l.no === (params.get('look') || '03')));
let worn = [];
let inTicket = 0;

const look = () => LOOKS[cur];
const pieces = l => l.ids.map(id => byId[id]);
const total = l => pieces(l).reduce((s, o) => s + o.price, 0);

function ticketCard(o, i, n, l) {
  const sizes = SIZES[o.cat];
  return `<li class="pt${worn.includes(o.id) ? ' is-on' : ''}" data-id="${o.id}">
    <div class="pt-stub"><span class="pt-pic"><img src="${esc(o.img)}" alt="" referrerpolicy="no-referrer" loading="lazy"></span></div>
    <div class="pt-body">
      <div class="pt-top mono"><span>${l ? l.no + ' · ' : ''}${String(i + 1).padStart(2, '0')}/${String(n).padStart(2, '0')}</span><span>${CAT[o.cat]}</span></div>
      <div class="pt-sizes mono">${sizes.map((s, k) => `<span class="${k === 1 || sizes.length === 1 ? 'on' : ''}">${s}</span>`).join('')}</div>
      <p class="pt-brand mono">${esc(o.brand)}</p>
      <p class="pt-name">${esc(o.name)}</p>
      <div class="pt-foot"><b>${rp(o.price)}</b><span class="pt-btns"><button type="button" class="pt-try mono" data-try="${o.id}">${worn.includes(o.id) ? 'On' : 'Try'}</button><button type="button" class="pt-add mono" data-add>Add</button></span></div>
    </div>
  </li>`;
}

function paint() {
  const l = look();
  const ps = pieces(l);
  $('#no').textContent = l.no;
  $('#you-no').textContent = l.no;
  $('#look').textContent = l.name;
  $('#chip').textContent = 'No. ' + l.no;
  $('#rail-n').textContent = ps.length + ' pieces';
  $('#rail').innerHTML = ps.map((o, i) => ticketCard(o, i, ps.length, l)).join('');
  const rest = ITEMS.filter(o => !l.ids.includes(o.id) && (o.g === l.g || o.g === 'u')).slice(0, 6);
  $('#rest').innerHTML = rest.map((o, i) => ticketCard(o, i, rest.length)).join('');
  $('#line').innerHTML = LOOKS.map((x, i) => `<button type="button" class="stop mono${i === cur ? ' is-on' : ''}" data-look="${i}"><span>${x.no}</span></button>`).join('');
  $('#lineup').innerHTML = LOOKS.map((x, i) => `<li class="${i === cur ? 'is-on' : ''}" data-look="${i}">
      <div class="lu-stack">${pieces(x).sort((a, b) => order(b) - order(a)).map(o => `<img class="lu-${o.cat}" src="${esc(o.img)}" alt="" referrerpolicy="no-referrer" loading="lazy">`).join('')}</div>
      <span class="lu-no mono">${x.no}</span><span class="lu-name">${esc(x.name)}</span><span class="lu-price mono">${rp(total(x))}</span>
    </li>`).join('');
  paintWorn();
  $('#d-no').textContent = l.no;
  $('#d-n').textContent = ps.length;
  $('#d-total').textContent = rp(total(l));
  $('#tix-n').textContent = inTicket;
  // The ticket
  $('#t-no').textContent = 'No. ' + l.no;
  $('#t-look').textContent = l.name;
  $('#t-items').innerHTML = ps.map((o, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span><span>${esc(o.brand)} ${esc(o.name)}<small>${esc(o.color)} · ${SIZES[o.cat][Math.min(1, SIZES[o.cat].length - 1)]}</small></span><span>${rp(o.price)}</span></li>`).join('');
  $('#t-sub').textContent = rp(total(l));
  $('#t-total').textContent = rp(total(l));
  $('#t-go').href = ps[0].url;
}
const order = o => ({ dress: 0, top: 1, outer: 2, hat: 3 }[o.cat]);

function paintWorn() {
  $('#worn').classList.toggle('has-outer', worn.some(id => byId[id].cat === 'outer'));
  $('#worn').innerHTML = worn.map(id => byId[id]).sort((a, b) => order(a) - order(b))
    .map(o => `<img class="w w-${o.cat}" src="${esc(o.img)}" alt="" referrerpolicy="no-referrer">`).join('');
}

function tryOn(id) {
  const o = byId[id];
  worn = worn.filter(w => byId[w].cat !== o.cat && !(o.cat === 'dress' && byId[w].cat === 'top') && !(o.cat === 'top' && byId[w].cat === 'dress'));
  worn.push(id);
  paint();
}
function tryLook() { worn = []; look().ids.forEach(tryOn); }
function setMode(m) {
  document.querySelector('.page').dataset.mode = m;
  document.querySelectorAll('[data-mode]').forEach(b => { if (b.closest('.seg, .nav')) b.classList.toggle('is-on', b.dataset.mode === m); });
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-look],[data-try],[data-add],[data-try-look],[data-open-ticket],[data-close],[data-mode]');
  if (!t) return;
  if (t.dataset.mode) { e.preventDefault(); setMode(t.dataset.mode); return; }
  if (t.dataset.look) { cur = +t.dataset.look; worn = []; tryLook(); if (t.closest('.lineup')) setMode('line'); return; }
  if (t.dataset.try) { tryOn(t.dataset.try); return; }
  if (t.hasAttribute('data-add')) { inTicket++; paint(); return; }
  if (t.hasAttribute('data-try-look')) { tryLook(); return; }
  if (t.hasAttribute('data-open-ticket')) { $('#sheet').hidden = false; return; }
  if (t.hasAttribute('data-close')) { $('#sheet').hidden = true; }
});

tryLook();
inTicket = Number(params.get('tix') || 0);
paint();
if (params.get('mode')) setMode(params.get('mode'));
if (params.has('ticket')) $('#sheet').hidden = false;
