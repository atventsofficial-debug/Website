// The try-on catalog (js/tryon.js, worker/tryon.mjs). Each item is a garment the fan can put
// on in front of the camera, and a way to buy it: the shop's search for that garment, through
// the shop's affiliate deeplink once the network approves it (CONFIG.shopLinks).
//
// The line is premium concert wear: leather, satin, sequins, varsity, corsets, dresses and
// western hats, the pieces fans actually dress up in for a show. The Shop buttons search the
// shops' premium ranges (Zalora first, it carries the premium labels).
//
// These are sample items with our own drawings (assets/outfit/<id>.jpg, from
// scripts/outfit-art.py) until the fashion programs are approved; then each item gets the
// product's own picture, price and page (`url`), and the drawing goes. `wear` tells the AI
// what the garment is, in words, beside its picture.
//
//   g:    'm' men, 'f' women, 'u' both
//   cat:  'top' | 'outer' | 'dress' | 'hat'
//   shop: a key of SHOPS
//   q:    what to search for at the shop (when there is no `url` yet)
//   url:  the product's own page, once there is one (wins over q)
//   price: the shop's price in rupiah, once there is a real product (none on the samples)

export const CATS = [
  { id: 'all', label: 'All' },
  { id: 'top', label: 'Tops' },
  { id: 'outer', label: 'Outerwear' },
  { id: 'dress', label: 'Dresses', g: 'f' },
  { id: 'hat', label: 'Hats' },
];

// The categories that apply to Men or Women.
export const catsFor = g => CATS.filter(c => !c.g || c.g === g);

export const SHOPS = {
  zalora: { name: 'Zalora', search: q => `https://www.zalora.co.id/search?q=${encodeURIComponent(q)}` },
  lazada: { name: 'Lazada', search: q => `https://www.lazada.co.id/catalog/?q=${encodeURIComponent(q)}` },
  tokopedia: { name: 'Tokopedia', search: q => `https://www.tokopedia.com/search?q=${encodeURIComponent(q)}` },
  shopee: { name: 'Shopee', search: q => `https://shopee.co.id/search?keyword=${encodeURIComponent(q)}` },
  blibli: { name: 'Blibli', search: q => `https://www.blibli.com/cari/${encodeURIComponent(q)}` },
};

export const OUTFITS = [
  // Both
  { id: 'biker-black', g: 'u', cat: 'outer', name: 'Leather biker jacket', color: 'Black', shop: 'zalora', q: 'jaket kulit biker hitam premium', wear: 'a black genuine leather biker jacket with wide snap lapels, an off-centre silver zip, silver zip pockets and a buckled belt at the hem, worn open' },
  { id: 'varsity-black', g: 'u', cat: 'outer', name: 'Varsity jacket', color: 'Black / cream', shop: 'zalora', q: 'jaket varsity wol kulit premium', wear: 'a black wool varsity jacket with cream leather sleeves, striped ribbed collar, cuffs and hem, cream snap buttons and a large cream letter A patch on the chest' },
  { id: 'denim-washed-black', g: 'u', cat: 'outer', name: 'Washed denim jacket', color: 'Washed black', shop: 'zalora', q: 'jaket denim washed black premium', wear: 'a washed black denim trucker jacket with copper buttons, chest pockets and contrast stitching, worn open' },
  { id: 'tour-tee-black', g: 'u', cat: 'top', name: 'Heavyweight tour tee', color: 'Black', shop: 'zalora', q: 'kaos heavyweight oversized premium hitam', wear: 'a black heavyweight boxy cotton t-shirt with a cream print on the chest: the word Encore in italic serif, a five-point star and WORLD TOUR in capitals' },
  { id: 'cowboy-black', g: 'u', cat: 'hat', name: 'Felt cowboy hat', color: 'Black', shop: 'zalora', q: 'topi koboi felt hitam', wear: 'a black wool felt cowboy hat with a pinched crown, a curved brim and a black band with a silver concho' },
  { id: 'cap-wool-black', g: 'u', cat: 'hat', name: 'Wool baseball cap', color: 'Black', shop: 'zalora', q: 'topi baseball wol premium hitam', wear: 'a plain black wool baseball cap, worn facing forward' },
  // Men
  { id: 'bomber-satin-black', g: 'm', cat: 'outer', name: 'Satin bomber', color: 'Black', shop: 'zalora', q: 'jaket bomber satin pria hitam', wear: 'a glossy black satin bomber jacket with black ribbed collar, cuffs and hem and a silver zip, zipped half way' },
  { id: 'shirt-satin-black', g: 'm', cat: 'top', name: 'Satin camp shirt', color: 'Black', shop: 'zalora', q: 'kemeja satin pria hitam lengan pendek', wear: 'a glossy black satin short-sleeve camp-collar shirt, buttoned' },
  { id: 'tee-heavy-white', g: 'm', cat: 'top', name: 'Heavyweight boxy tee', color: 'Off-white', shop: 'zalora', q: 'kaos heavyweight boxy putih pria', wear: 'an off-white heavyweight boxy cotton t-shirt with a thick ribbed collar' },
  { id: 'tour-tee-red', g: 'm', cat: 'top', name: 'Stadium tour tee', color: 'Red', shop: 'tokopedia', q: 'kaos oversized premium merah pria', wear: 'a deep red heavyweight boxy t-shirt with a cream print on the chest: Live Forever in italic serif, a five-point star and STADIUM in capitals' },
  { id: 'biker-brown', g: 'm', cat: 'outer', name: 'Leather biker jacket', color: 'Brown', shop: 'zalora', q: 'jaket kulit biker coklat pria', wear: 'a dark brown genuine leather biker jacket with wide snap lapels, an off-centre silver zip and a buckled belt at the hem, worn open' },
  { id: 'beanie-black', g: 'm', cat: 'hat', name: 'Merino beanie', color: 'Black', shop: 'zalora', q: 'beanie wol merino hitam', wear: 'a black fine-rib merino wool beanie with a folded cuff' },
  // Women
  { id: 'sequin-top-silver', g: 'f', cat: 'top', name: 'Sequin halter top', color: 'Silver', shop: 'zalora', q: 'sequin halter top silver wanita', wear: 'a sparkling silver sequin halter top' },
  { id: 'corset-black', g: 'f', cat: 'top', name: 'Lace-up corset top', color: 'Black', shop: 'zalora', q: 'corset top hitam wanita', wear: 'a black satin corset top with a sweetheart neckline, boning, a silver lace-up front and thin straps' },
  { id: 'mesh-top-black', g: 'f', cat: 'top', name: 'Sheer mesh top', color: 'Black', shop: 'zalora', q: 'mesh top lengan panjang hitam wanita', wear: 'a sheer black mesh long-sleeve fitted top' },
  { id: 'cami-satin-champagne', g: 'f', cat: 'top', name: 'Satin cami', color: 'Champagne', shop: 'zalora', q: 'satin cami top champagne', wear: 'a champagne silk satin camisole with thin straps' },
  { id: 'biker-crop-burgundy', g: 'f', cat: 'outer', name: 'Cropped leather jacket', color: 'Burgundy', shop: 'zalora', q: 'jaket kulit crop wanita burgundy', wear: 'a burgundy genuine leather cropped biker jacket with snap lapels, an off-centre silver zip and a buckled belt at the waist, worn open' },
  { id: 'blazer-black', g: 'f', cat: 'outer', name: 'Oversized blazer', color: 'Black', shop: 'zalora', q: 'blazer oversized hitam wanita premium', wear: 'a black oversized tailored blazer with notch lapels and two buttons, worn open' },
  { id: 'dress-sequin-black', g: 'f', cat: 'dress', name: 'Sequin mini dress', color: 'Black', shop: 'zalora', q: 'dress sequin hitam mini', wear: 'a black sparkling sequin mini dress with short sleeves' },
  { id: 'dress-slip-red', g: 'f', cat: 'dress', name: 'Satin slip dress', color: 'Red', shop: 'zalora', q: 'slip dress satin merah', wear: 'a red silk satin slip dress with a V neckline and thin straps, midi length' },
  { id: 'cowboy-pink', g: 'f', cat: 'hat', name: 'Cowboy hat', color: 'Pink', shop: 'shopee', q: 'topi koboi pink wanita', wear: 'a pink felt cowboy hat with a curved brim and a band with a silver concho' },
  { id: 'cowboy-cream', g: 'f', cat: 'hat', name: 'Cowboy hat', color: 'Cream', shop: 'zalora', q: 'topi koboi cream wanita', wear: 'a cream felt cowboy hat with a curved brim and a dark band with a silver concho' },
];

export const outfit = id => OUTFITS.find(o => o.id === id) || null;

// Which items show for the fan's choice of Men / Women: theirs and the ones for both.
// Their own pieces first, then the ones for both.
export const outfitsFor = (g, cat = 'all') => OUTFITS.filter(o => (o.g === 'u' || o.g === g) && (cat === 'all' || o.cat === cat))
  .sort((a, b) => (a.g === 'u') - (b.g === 'u'));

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
      : o.cat === 'dress'
        ? 'Dress the person in the dress from the second image, in place of what they are wearing now.'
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
