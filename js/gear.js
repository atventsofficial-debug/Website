// Ready for the show (#tryon): beside the outfits, the other things a fan brings to a concert,
// by kind. Each one walks the same runway as the looks (js/tryon.js), on a lit stand, and the
// side lists the kind with a button to find it on Shopee. Atvents sells nothing itself.
//
// `pack` ties an item to a line of the packing checklist in the 3D Pass (js/packing.js): an item
// a fan has ticked there shows as packed here, the rest as still to get.
// `pic` is one of our cut-out photos (assets/packing/<pic>.webp).
// `url`, `img`, `price`: the product picked on Shopee, its photo there and its lowest price when
// picked. Picked as the best seller for the item on Shopee (search sorted by sales) from a shop
// with healthy reviews: product rated 4.8 or more, mostly thousands of reviews or more, chats answered.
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
  { id: 'cable', cat: 'gadget', pic: 'power', shopOnly: true, name: 'USB-C fast charging cable', why: 'The power bank is no use without one. A short one fits the clear bag.', q: 'kabel data type c fast charging', url: 'https://shopee.co.id/product/1082522935/18194548055', img: 'https://down-id.img.susercontent.com/file/id-11134207-822ws-mlvf1dpfq0i75a_tn', price: 35000, pick: 'UGREEN USB-C 3A cable', seller: 'UGREEN Official Store', rating: '4.9', reviews: '63,6RB' },
  { id: 'fan', cat: 'gadget', pic: 'power', shopOnly: true, name: 'Handheld mini fan', why: 'Hours in the queue in Jakarta heat, and a hot packed stand.', q: 'kipas angin mini portable', url: 'https://shopee.co.id/product/297771167/50704518256', img: 'https://down-id.img.susercontent.com/file/id-11134207-81ztq-musono6w6rcx99_tn', price: 194000, pick: 'Goojodoq GFS017, 100 speeds', seller: 'GOOJODOQ Official Store', rating: '5.0', reviews: '10,7RB' },
  { id: 'poncho', cat: 'comfort', pic: 'wipes', shopOnly: true, name: 'Rain poncho', why: 'Umbrellas stay at the gate. A poncho folds into a pocket.', q: 'jas hujan ponco eva', url: 'https://shopee.co.id/product/914988/43672530303', img: 'https://down-id.img.susercontent.com/file/id-11134207-81zti-mv1kpxeksc214c_tn', price: 8799, pick: 'LBX clear EVA poncho with hood', seller: 'lbagstore', rating: '4.8', reviews: '12,2RB' },
  { id: 'earplugs', cat: 'comfort', pic: 'mask', shopOnly: true, name: 'Concert earplugs', why: 'Takes the edge off the speakers and still lets you hear every word.', q: 'earplug silicone noise reduction', url: 'https://shopee.co.id/product/297771167/41317766059', img: 'https://down-id.img.susercontent.com/file/id-11134207-81ztc-mvh7ng4wvoy20d_tn', price: 45900, pick: 'Goojodoq J234, 24 dB, 4 sizes', seller: 'GOOJODOQ Official Store', rating: '4.9', reviews: '5,1RB' },
  { id: 'towel', cat: 'comfort', pic: 'wipes', shopOnly: true, name: 'Cooling towel', why: 'Wet it, wave it, round the neck. Cool for the whole show.', q: 'cooling towel handuk dingin', url: 'https://shopee.co.id/product/19260065/8651716967', img: 'https://down-id.img.susercontent.com/file/fa11a3191b3742babbc84da10eea6d56_tn', price: 36050, pick: 'EIGER Compact Cooling Towel', seller: 'Eiger Adventure Official Store', rating: '4.9', reviews: '1,5RB' },
  { id: 'clear-bag', cat: 'comfort', pic: 'wallet', shopOnly: true, name: 'Clear sling bag', why: 'Big bags are stopped at the gate. A clear one goes through the check fast.', q: 'tas konser transparan pvc', url: 'https://shopee.co.id/product/152724024/15699232227', img: 'https://down-id.img.susercontent.com/file/id-11134207-7qul0-ljzbhghivob3b6_tn', price: 48000, pick: 'Clear PVC sling with a light stick holder', seller: 'kstuffind', rating: '4.9', reviews: '341' },
  { id: 'lightstick', cat: 'merch', pic: 'stick', pack: 'stick', name: 'Official light stick', why: 'Only the official one syncs with the show. Bring spare batteries.', q: 'official lightstick' },
  { id: 'batteries', cat: 'merch', pic: 'stick', pack: 'stick', name: 'Spare AAA batteries', why: 'Most light sticks take AAA. A flat one mid-show means a dark seat.', q: 'baterai alkaline aaa', url: 'https://shopee.co.id/product/256364012/25519588886', img: 'https://down-id.img.susercontent.com/file/id-11134207-7r98r-lt0n7jur5ft2c8_tn', price: 31000, pick: 'ABC Alkaline AA/AAA, pack of 6', seller: 'AGEN SEMUA OFFICIAL', rating: '4.9', reviews: '13RB' },
  { id: 'stick-bag', cat: 'merch', pic: 'stick', shopOnly: true, name: 'Light stick case', why: 'Carries the light stick on your shoulder and keeps it safe in the crowd.', q: 'tas lightstick pvc', url: 'https://shopee.co.id/product/329789709/27756687665', img: 'https://down-id.img.susercontent.com/file/id-11134207-7r992-lykxr0dbe2g803_tn', price: 59899, pick: 'Clear round light stick bag', seller: 'taska.ie', rating: '4.9', reviews: '353' },
];

// The try-on runway walks only the items with their own cut-out photo; `shopOnly` ones are on
// the shop page (js/shop.js) alone.
export const gearOf = cat => GEAR.filter(g => g.cat === cat && !g.shopOnly);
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
