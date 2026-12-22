// Ready for the show (#tryon): beside the outfits, the other things a fan brings to a concert,
// by kind. Each one walks the same runway as the looks (js/tryon.js), on a lit stand, and the
// side lists the kind with a button to find it on Shopee. Atvents sells nothing itself.
//
// `pack` ties an item to a line of the packing checklist in the 3D Pass (js/packing.js): an item
// a fan has ticked there shows as packed here, the rest as still to get.
// `pic` is one of our cut-out photos (assets/packing/<pic>.webp).
// `url`, `img`, `price`: the product picked on Shopee (an official Shopee Mall store), its photo
// on Shopee and its price there when it was picked (`pick` says which, for whoever updates it).
// `q` is what to search for where an item has no product picked (or on another shop).
// `aff` is that link: a deeplink made in the Involve Asia dashboard (invol.co/...) for the
// product or search page on Shopee, Tokopedia or another shop in Indonesia, with `shop` naming
// the shop. While an item has none, its button goes to a plain Shopee search, which earns nothing.
//
// A first set, to show the page: more items and their own photos come once the layout is agreed.

import { SHOPS, buyLink } from './outfits.js';

export const GEAR_CATS = [
  { id: 'gadget', label: 'Electronics', title: 'Charged till the encore', lede: 'A full battery for the e-ticket, the maps home and every clip. Scroll to bring the next one forward, tap one to see it.' },
  { id: 'comfort', label: 'Comfort', title: 'Comfortable for hours', lede: 'Hours outside in Jakarta heat or rain, then a packed stand. The small things that make it easy.' },
  { id: 'merch', label: 'Fan merch', title: 'For the fan in you', lede: 'The official light stick and what goes with it. Buy from the official store so it syncs with the show.' },
];

export const GEAR = [
  { id: 'powerbank', cat: 'gadget', pic: 'power', pack: 'power', name: 'Power bank 10,000 mAh', why: 'Small enough for a clear bag, enough for two full charges.', q: 'power bank 10000mah slim' , url: 'https://shopee.co.id/product/27769962/3315605042', img: 'https://down-id.img.susercontent.com/file/id-11134207-822wh-mpbsv4ojc6q5fb_tn', price: 228000, pick: 'ACMIC F10PRO 10000mAh, Mall' },
  { id: 'phone-strap', cat: 'gadget', pic: 'phone', pack: 'phone', name: 'Phone strap and case', why: 'Keeps the phone on you in the crowd, hands free for the light stick.', q: 'phone strap lanyard case' , url: 'https://shopee.co.id/product/4400239/29317692015', img: 'https://down-id.img.susercontent.com/file/id-11134207-7rase-m2m2p73abdrm55_tn', price: 35000, pick: 'NANVAN NVN-TL07, Mall' },
  { id: 'mask', cat: 'comfort', pic: 'mask', pack: 'mask', name: 'Face masks', why: 'For the queue and the packed concourse.', q: 'masker 3 ply isi 50' , url: 'https://shopee.co.id/product/897246205/18585616285', img: 'https://down-id.img.susercontent.com/file/id-11134207-8224q-mijxis3d6kuf05_tn', price: 24600, pick: 'ONEMED box of 50, Mall' },
  { id: 'wipes', cat: 'comfort', pic: 'wipes', pack: 'wipes', name: 'Wet wipes and hand sanitizer', why: 'For your hands before you eat, and the seat before you sit.', q: 'tisu basah travel pack' , url: 'https://shopee.co.id/product/461011499/41371208331', img: 'https://down-id.img.susercontent.com/file/id-11134207-81ztj-mf1y544pv7d76c_tn', price: 33000, pick: 'Wateru Wipes Pocket 8x8, Mall' },
  { id: 'sunscreen', cat: 'comfort', pic: 'sun', pack: 'sun', name: 'Sunscreen SPF 50', why: 'The queue starts in the afternoon sun.', q: 'sunscreen spf 50 travel size' , url: 'https://shopee.co.id/product/78713320/56251881171', img: 'https://down-id.img.susercontent.com/file/id-11134207-8224t-mhbpif7lupzfd4_tn', price: 65550, pick: 'Skin Aqua UV Moisture Milk 40 g, Mall' },
  { id: 'deo', cat: 'comfort', pic: 'deo', pack: 'deo', name: 'Deodorant stick', why: 'For hours of jumping in a full stand.', q: 'deodorant stick travel' , url: 'https://shopee.co.id/product/19351258/900037621', img: 'https://down-id.img.susercontent.com/file/sg-11134201-8258t-mu3gqlwum800ed_tn', price: 46900, pick: 'Lady Speed Stick 45 g, Mall' },
  { id: 'lightstick', cat: 'merch', pic: 'stick', pack: 'stick', name: 'Official light stick', why: 'Only the official one syncs with the show. Bring spare batteries.', q: 'official lightstick' },
];

export const gearOf = cat => GEAR.filter(g => g.cat === cat);
export const gearCat = id => GEAR_CATS.find(c => c.id === id) || null;
// Which shop an item's button goes to: its own Involve Asia link where it has one, else the
// first shop whose Involve Asia deeplink is set in CONFIG.shopLinks, in this order (Shopee
// first), searching that shop for the item. With none set it is a plain Shopee search, which
// earns nothing. Every affiliate link carries a click id (aff_sub), the campaign (aff_sub2)
// and the item (aff_sub4), so the Involve Asia report can be matched back (Admin, Import).
export const SHOP_ORDER = ['shopee', 'tokopedia', 'lazada', 'blibli'];
export const shopKey = (g, links = {}) => (g.aff ? g.shop || 'shopee' : SHOP_ORDER.find(k => links[k]) || 'shopee');
export const shopOf = (g, links = {}) => (g.aff && g.shopName) || SHOPS[shopKey(g, links)]?.name || 'Shopee';
export const shopeeHref = (g, links = {}, { sub = '', src = '' } = {}) => {
  if (g.aff) return g.aff;
  const shop = shopKey(g, links);
  // An item picked on Shopee (`url`) opens on that product page; elsewhere, a search for it.
  return buyLink({ id: g.id, shop, q: g.q, url: shop === 'shopee' ? g.url : '' }, { links, sub, src });
};

// What the fan has ticked in any concert's packing checklist in this browser.
export function packedKeys() {
  const out = new Set();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('atv-pack-')) continue;
      const v = JSON.parse(localStorage.getItem(k) || '[]');
      if (Array.isArray(v)) v.forEach(x => out.add(String(x)));
    }
  } catch { /* ignore */ }
  return out;
}
