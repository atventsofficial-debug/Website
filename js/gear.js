// Ready for the show (#tryon): beside the outfits, the other things a fan brings to a concert,
// by kind. Each one walks the same runway as the looks (js/tryon.js), on a lit stand, and the
// side lists the kind with a button to find it on Shopee. Atvents sells nothing itself.
//
// `pack` ties an item to a line of the packing checklist in the 3D Pass (js/packing.js): an item
// a fan has ticked there shows as packed here, the rest as still to get.
// `pic` is one of our cut-out photos (assets/packing/<pic>.webp).
// `url`, `img`, `price`: the product picked on Shopee, its photo there and its lowest price when
// picked. Picked as the best seller for the item on Shopee (search sorted by sales) from a shop
// with healthy reviews: product rated 4.8 or more, tens of thousands of reviews, chats answered.
// `pick` names the product, `seller` the shop, `rating`/`reviews` as Shopee showed them.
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
  { id: 'powerbank', cat: 'gadget', pic: 'power', pack: 'power', name: 'Power bank 10,000 mAh', why: 'Small enough for a clear bag, enough for two full charges.', q: 'power bank 10000mah slim' , url: 'https://shopee.co.id/product/1082522935/21785647904', img: 'https://down-id.img.susercontent.com/file/id-11134207-81ztn-mw57mq0wavwk45_tn', price: 296000, pick: 'UGREEN Slim 10,000 mAh 20W', seller: 'UGREEN Official Store', rating: '4.9', reviews: '16,1RB' },
  { id: 'phone-strap', cat: 'gadget', pic: 'phone', pack: 'phone', name: 'Phone strap and case', why: 'Keeps the phone on you in the crowd, hands free for the light stick.', q: 'phone strap lanyard case' , url: 'https://shopee.co.id/product/4400239/29317692015', img: 'https://down-id.img.susercontent.com/file/id-11134207-7rasc-m2m2p73abe8l99_tn', price: 35000, pick: 'NANVAN NVN-TL07 crossbody strap', seller: 'Nanvan Official Store', rating: '4.9', reviews: '14,6RB' },
  { id: 'mask', cat: 'comfort', pic: 'mask', pack: 'mask', name: 'Face masks', why: 'For the queue and the packed concourse.', q: 'masker 3 ply isi 50' , url: 'https://shopee.co.id/product/295626254/21185747156', img: 'https://down-id.img.susercontent.com/file/id-11134207-7r992-lt8aywxte7uc99_tn', price: 9500, pick: 'Duckbill 3 ply, box of 50', seller: 'BINTARA STORE', rating: '4.8', reviews: '250,8RB' },
  { id: 'wipes', cat: 'comfort', pic: 'wipes', pack: 'wipes', name: 'Wet wipes and hand sanitizer', why: 'For your hands before you eat, and the seat before you sit.', q: 'tisu basah travel pack' , url: 'https://shopee.co.id/product/1525769098/25644639751', img: 'https://down-id.img.susercontent.com/file/id-11134207-7ra0h-mbw6zr8e9d8334_tn', price: 10999, pick: 'Pure Water wet wipes, alcohol free', seller: 'mamaTisu', rating: '4.8', reviews: '78,1RB' },
  { id: 'sunscreen', cat: 'comfort', pic: 'sun', pack: 'sun', name: 'Sunscreen SPF 50', why: 'The queue starts in the afternoon sun.', q: 'sunscreen spf 50 travel size' , url: 'https://shopee.co.id/product/59763733/28218154859', img: 'https://down-id.img.susercontent.com/file/id-11134207-81ztf-mwf5uam6pamn15_tn', price: 40180, pick: 'Wardah UV Shield SPF 50', seller: 'Wardah Official Shop', rating: '4.9', reviews: '274,5RB' },
  { id: 'deo', cat: 'comfort', pic: 'deo', pack: 'deo', name: 'Deodorant stick', why: 'For hours of jumping in a full stand.', q: 'deodorant stick travel' , url: 'https://shopee.co.id/product/19351258/900037621', img: 'https://down-id.img.susercontent.com/file/sg-11134201-8258t-mu3gqlwum800ed_tn', price: 46900, pick: 'Lady Speed Stick 45 g', seller: 'Colgate Palmolive Official Shop', rating: '4.9', reviews: '79,4RB' },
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
