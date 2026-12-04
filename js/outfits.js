// The try-on catalog (js/tryon.js, worker/tryon.mjs). Each item is a garment the fan can put
// on in front of the camera, and a way to buy it: the shop's search for that garment, through
// the shop's affiliate deeplink once the network approves it (CONFIG.shopLinks).
//
// These are sample items with our own drawings (assets/outfit/<id>.jpg, from
// scripts/outfit-art.py) until the fashion programs are approved; then each item gets the
// product's own picture, price and page (`url`), and the drawing goes. `wear` tells the AI
// what the garment is, in words, beside its picture.
//
//   g:    'm' men, 'f' women, 'u' both
//   cat:  'top' | 'outer' | 'hat'
//   shop: a key of SHOPS
//   q:    what to search for at the shop (when there is no `url` yet)
//   url:  the product's own page, once there is one (wins over q)
//   price: the shop's price in rupiah, once there is a real product (none on the samples)

export const CATS = [
  { id: 'all', label: 'All' },
  { id: 'top', label: 'Tops' },
  { id: 'outer', label: 'Outerwear' },
  { id: 'hat', label: 'Hats' },
];

export const SHOPS = {
  zalora: { name: 'Zalora', search: q => `https://www.zalora.co.id/search?q=${encodeURIComponent(q)}` },
  lazada: { name: 'Lazada', search: q => `https://www.lazada.co.id/catalog/?q=${encodeURIComponent(q)}` },
  tokopedia: { name: 'Tokopedia', search: q => `https://www.tokopedia.com/search?q=${encodeURIComponent(q)}` },
  shopee: { name: 'Shopee', search: q => `https://shopee.co.id/search?keyword=${encodeURIComponent(q)}` },
};

export const OUTFITS = [
  // Both
  { id: 'tee-black-stage', g: 'u', cat: 'top', name: 'Stage Night tee', color: 'Black', shop: 'tokopedia', q: 'kaos hitam konser graphic', wear: 'a black short-sleeve cotton crew-neck t-shirt with an orange circle-and-triangle graphic and the words STAGE NIGHT printed on the chest' },
  { id: 'tee-white', g: 'u', cat: 'top', name: 'Everyday tee', color: 'White', shop: 'zalora', q: 'kaos polos putih', wear: 'a plain white short-sleeve cotton crew-neck t-shirt' },
  { id: 'hoodie-black-zip', g: 'u', cat: 'outer', name: 'Zip hoodie', color: 'Black', shop: 'zalora', q: 'hoodie zipper hitam', wear: 'a black zip-up cotton hoodie with the hood down, worn open over what they have on' },
  { id: 'denim-jacket', g: 'u', cat: 'outer', name: 'Denim jacket', color: 'Mid blue', shop: 'zalora', q: 'jaket denim', wear: 'a mid-blue denim trucker jacket with metal buttons and chest pockets, worn open' },
  { id: 'windbreaker-yellow', g: 'u', cat: 'outer', name: 'Festival windbreaker', color: 'Yellow', shop: 'lazada', q: 'jaket windbreaker kuning', wear: 'a bright yellow lightweight windbreaker jacket with a darker band across the chest, zipped up' },
  { id: 'cap-black', g: 'u', cat: 'hat', name: 'Baseball cap', color: 'Black', shop: 'tokopedia', q: 'topi baseball hitam', wear: 'a plain black baseball cap, worn facing forward' },
  { id: 'bucket-black', g: 'u', cat: 'hat', name: 'Bucket hat', color: 'Black', shop: 'shopee', q: 'bucket hat hitam', wear: 'a black cotton bucket hat' },
  // Men
  { id: 'tee-cobalt', g: 'm', cat: 'top', name: 'Boxy tee', color: 'Cobalt', shop: 'zalora', q: 'kaos oversize biru pria', wear: 'a cobalt blue boxy short-sleeve t-shirt' },
  { id: 'jersey-red', g: 'm', cat: 'top', name: 'Number 10 jersey', color: 'Red', shop: 'tokopedia', q: 'jersey merah nomor 10', wear: 'a red football jersey with white sleeves edges, a white V collar and a big white number 10 on the chest' },
  { id: 'longsleeve-sand', g: 'm', cat: 'top', name: 'Long-sleeve tee', color: 'Sand', shop: 'zalora', q: 'kaos lengan panjang pria krem', wear: 'a sand-beige long-sleeve cotton t-shirt' },
  { id: 'hoodie-grey', g: 'm', cat: 'outer', name: 'Pullover hoodie', color: 'Grey', shop: 'lazada', q: 'hoodie abu pria', wear: 'a heather grey pullover hoodie with a front pocket, hood down' },
  { id: 'bomber-olive', g: 'm', cat: 'outer', name: 'Bomber jacket', color: 'Olive', shop: 'zalora', q: 'jaket bomber olive pria', wear: 'an olive green bomber jacket with dark ribbed collar, cuffs and hem, zipped half way' },
  { id: 'cap-navy', g: 'm', cat: 'hat', name: 'Dad cap', color: 'Navy', shop: 'shopee', q: 'topi dad cap navy', wear: 'a navy blue baseball cap, worn facing forward' },
  { id: 'beanie-orange', g: 'm', cat: 'hat', name: 'Rib beanie', color: 'Orange', shop: 'lazada', q: 'kupluk beanie oranye', wear: 'an orange ribbed knit beanie with a folded cuff' },
  // Women
  { id: 'crop-pink', g: 'f', cat: 'top', name: 'Baby tee', color: 'Pink', shop: 'zalora', q: 'baby tee crop pink', wear: 'a light pink cropped fitted baby tee' },
  { id: 'crop-black', g: 'f', cat: 'top', name: 'Crop tee', color: 'Black', shop: 'shopee', q: 'crop tee hitam wanita', wear: 'a black cropped fitted t-shirt' },
  { id: 'tank-white', g: 'f', cat: 'top', name: 'Rib tank', color: 'Ivory', shop: 'zalora', q: 'tank top rib putih wanita', wear: 'an ivory ribbed knit tank top' },
  { id: 'blouse-lilac', g: 'f', cat: 'top', name: 'Puff-sleeve blouse', color: 'Lilac', shop: 'zalora', q: 'blouse puff sleeve lilac', wear: 'a lilac puff-sleeve blouse with a round neck and soft gathers' },
  { id: 'blouse-white', g: 'f', cat: 'top', name: 'Cotton blouse', color: 'White', shop: 'lazada', q: 'blouse putih wanita katun', wear: 'a white cotton puff-sleeve blouse' },
  { id: 'cardigan-butter', g: 'f', cat: 'outer', name: 'Knit cardigan', color: 'Butter', shop: 'zalora', q: 'cardigan rajut kuning', wear: 'a butter yellow knit V-neck cardigan with white buttons, buttoned' },
  { id: 'cardigan-sage', g: 'f', cat: 'outer', name: 'Knit cardigan', color: 'Sage', shop: 'tokopedia', q: 'cardigan rajut hijau sage', wear: 'a sage green knit V-neck cardigan with white buttons, buttoned' },
  { id: 'hoodie-lilac', g: 'f', cat: 'outer', name: 'Oversized hoodie', color: 'Lilac', shop: 'shopee', q: 'hoodie oversize lilac wanita', wear: 'a lilac oversized pullover hoodie, hood down' },
  { id: 'bucket-cream', g: 'f', cat: 'hat', name: 'Bucket hat', color: 'Cream', shop: 'zalora', q: 'bucket hat cream wanita', wear: 'a cream canvas bucket hat' },
  { id: 'beret-red', g: 'f', cat: 'hat', name: 'Wool beret', color: 'Red', shop: 'lazada', q: 'baret merah wanita', wear: 'a deep red wool beret worn tilted' },
];

export const outfit = id => OUTFITS.find(o => o.id === id) || null;

// Which items show for the fan's choice of Men / Women: theirs and the ones for both.
export const outfitsFor = (g, cat = 'all') => OUTFITS.filter(o => (o.g === 'u' || o.g === g) && (cat === 'all' || o.cat === cat));

// The shop page for an item: its own page once there is one, else the shop's search for it.
export function shopPage(o) {
  if (o.url) return o.url;
  const s = SHOPS[o.shop];
  return s ? s.search(o.q || o.name) : '';
}

// The link the Buy button opens. With a deeplink template for that shop (CONFIG.shopLinks,
// same placeholders as the ticket links: {url}, {sub}, {src}, plus {item}), the shop page goes
// through it and the shop pays a commission on the sale; with none, the shop page as it is.
export function buyLink(o, { links = {}, sub = '', src = '' } = {}) {
  const page = shopPage(o);
  const tpl = links[o.shop] || '';
  if (!tpl || !page) return page;
  const enc = encodeURIComponent;
  return tpl.replace('{url}', enc(page)).replace('{sub}', enc(sub)).replace('{src}', enc(src)).replace('{item}', enc(o.id)).replace('{event}', enc('outfit'));
}

// What the AI is asked to do: the person in the first picture, wearing the garment in the
// second. The rest of the photo stays as it is.
export function tryOnPrompt(o) {
  const where = o.cat === 'hat'
    ? 'Put the hat from the second image on the person’s head, sitting naturally for their head size and angle.'
    : o.cat === 'outer'
      ? 'Dress the person in the jacket or layer from the second image, over what they are wearing now.'
      : 'Replace the top the person is wearing with the garment from the second image.';
  return [
    'Virtual try-on. The first image is a live camera photo of a person. The second image is a product picture of a garment.',
    where,
    `The garment is ${o.wear}.`,
    'Keep everything else exactly as in the first image: the same face and identity, hair, skin tone, body shape, pose, hands and anything they hold, the background, the framing and the lighting.',
    'The garment must fit their body realistically, with natural folds, shadows and the room’s light on it, and keep its colour, print and details from the product picture.',
    'Return one photorealistic image with the same size and framing as the first image, and no text.',
  ].join(' ');
}
