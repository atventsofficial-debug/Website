// The try-on catalog (js/tryon.js, js/looks.js): every piece the people on the runway wear,
// from their top to their feet, and where to buy it. Atvents sells nothing itself: each piece
// is bought on its shop's own page, through the shop's affiliate deeplink once the network
// approves it (CONFIG.shopLinks).
//
// These are real products from the shops' official brand stores, with the shop's own picture
// (`img`, served by the shop) and price. Where the exact piece in the photo is no longer sold,
// the look shows the closest one we found instead and says so (`like` on its pin, js/looks.js).
//
//   g:     'm' men, 'f' women, 'u' both
//   cat:   a key of CATS
//   shop:  a key of SHOPS
//   brand: the label
//   url:   the product's own page
//   q:     what to search for at the shop, when its page is gone (no `url`)
//   img:   the shop's product picture
//   price: the shop's price in rupiah when we checked it (the shop's page is what counts)

export const CATS = [
  { id: 'outer', label: 'Outerwear' },
  { id: 'top', label: 'Tops' },
  { id: 'bottom', label: 'Bottoms' },
  { id: 'shoes', label: 'Shoes' },
  { id: 'acc', label: 'Accessories' },
];

export const SHOPS = {
  zalora: { name: 'Zalora', search: q => `https://www.zalora.co.id/search?q=${encodeURIComponent(q)}` },
  lazada: { name: 'Lazada', search: q => `https://www.lazada.co.id/catalog/?q=${encodeURIComponent(q)}` },
  tokopedia: { name: 'Tokopedia', search: q => `https://www.tokopedia.com/search?q=${encodeURIComponent(q)}` },
  shopee: { name: 'Shopee', search: q => `https://shopee.co.id/search?keyword=${encodeURIComponent(q)}` },
  blibli: { name: 'Blibli', search: q => `https://www.blibli.com/cari/${encodeURIComponent(q)}` },
};

const z = (slug, key) => ({ shop: 'zalora', url: `https://www.zalora.co.id/p/${slug}`, img: `https://static-id.zacdn.com/p/${key}` });

export const OUTFITS = [
  // Backstage
  { id: 'hamlin-halbert-leather', g: 'm', cat: 'outer', brand: 'Hamlin', name: 'Halbert leather jacket', color: 'Dark brown', price: 1152576, ...z('hamlin-halbert-outerwear-jaket-kulit-pria-waterproof-windproof-material-leather-original-dark-brown-brown-5115535', 'hamlin-0319-5355115-1.jpg') },
  { id: 'hm-regular-tee-black', g: 'm', cat: 'top', brand: 'H&M', name: 'Regular fit tee', color: 'Black', price: 126003, ...z('hm-regular-fit-t-shirt-black-2754919', 'hm-5470-9194572-1.jpg') },
  { id: 'lacoste-grained-belt', g: 'm', cat: 'acc', brand: 'Lacoste', name: 'Grained leather belt', color: 'Black', price: 1011080, ...z('lacoste-grained-leather-belt-black-black-4697839', 'lacoste-5697-9387964-1.jpg') },
  { id: 'ms-smart-trousers-grey', g: 'm', cat: 'bottom', brand: 'Marks & Spencer', name: 'Regular fit smart trousers', color: 'Grey', price: 404930, ...z('marks-spencer-regular-fit-crease-resist-smart-trousers-grey-5378824', 'marks-spencer-4728-4288735-1.jpg') },
  { id: 'mango-penny-loafers', g: 'm', cat: 'shoes', brand: 'Mango Man', name: 'Leather penny loafers', color: 'Black', price: 2133480, ...z('mango-man-leather-penny-loafers-black-5351232', 'mango-man-1422-2321535-1.jpg') },
  // Front Row
  { id: 'adidas-satin-sst', g: 'f', cat: 'outer', brand: 'adidas', name: 'Satin SST track jacket', color: 'Black', price: 1600000, shop: 'blibli', url: 'https://www.blibli.com/p/adidas-satin-sst-jacket-ks9371-264/ps--ARO-60057-11964', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/108/MTA-185847426/br-m036969-14158_full01-7632d6c3.webp' },
  { id: 'adidas-3s-tube-top', g: 'f', cat: 'top', brand: 'adidas', name: '3-Stripes tube top', color: 'White', price: 316500, ...z('adidas-3s-tube-top-white-5404189', 'adidas-8719-9814045-1.jpg') },
  { id: 'adidas-firebird-shorts', g: 'f', cat: 'bottom', brand: 'adidas', name: 'Firebird classic shorts', color: 'Black', price: 640000, ...z('adidas-firebird-classic-shorts-black-5237476', 'adidas-9189-6747325-1.jpg') },
  { id: 'adidas-trefoil-crew-socks', g: 'u', cat: 'acc', brand: 'adidas', name: 'Trefoil crew socks, 3 pairs', color: 'White', price: 193200, ...z('adidas-trefoil-cushion-crew-socks-3-pairs-white-3979118', 'adidas-5692-8119793-1.jpg') },
  { id: 'adidas-handball-spezial', g: 'f', cat: 'shoes', brand: 'adidas', name: 'Handball Spezial', color: 'Pink', price: 669260, ...z('adidas-handball-spezial-shoes-pink-5237340', 'adidas-3610-0437325-1.jpg') },
  // Golden Circle
  { id: 'gap-denim-corset', g: 'f', cat: 'top', brand: 'Gap', name: 'Denim corset top', color: 'Light wash', price: 1134920, ...z('gap-denim-corset-top-blue-5318933', 'gap-2695-3398135-5.jpg') },
  { id: 'cottonon-barrel-jeans', g: 'f', cat: 'bottom', brand: 'Cotton On', name: 'Barrel jeans', color: 'Mid blue', price: 445280, ...z('cotton-on-cotton-on-jeanswears-barrel-jean-blue-5464815', 'cotton-on-1204-5184645-1.jpg') },
  { id: 'aldo-antonina-sandals', g: 'f', cat: 'shoes', brand: 'ALDO', name: 'Antonina thong sandals', color: 'Black', price: 322000, ...z('aldo-aldo-antonina-women-s-heeled-sandals-black-black-5259374', 'aldo-6984-4739525-1.jpg') },
  // Soundcheck. The baby tee's page at Zalora is gone, so its button searches the shop.
  { id: 'adidas-sst-baby-tee', g: 'f', cat: 'top', brand: 'adidas', name: 'SST baby tee', color: 'Burgundy', price: 600000, shop: 'zalora', q: 'adidas SST baby tee', img: 'https://static-id.zacdn.com/p/adidas-8055-4693445-5.jpg' },
  { id: 'adidas-hyperglam-pants', g: 'f', cat: 'bottom', brand: 'adidas', name: 'Hyperglam wide woven pants', color: 'Burgundy / navy', price: 736000, ...z('adidas-hyperglam-color-block-wide-woven-pants-multi-5485001', 'adidas-3524-1005845-1.jpg') },
  { id: 'adidas-taekwondo-mei', g: 'f', cat: 'shoes', brand: 'adidas', name: 'Taekwondo Mei', color: 'Black', price: 1118720, ...z('adidas-taekwondo-mei-shoes-black-5191228', 'adidas-6282-8221915-1.jpg') },
  // Encore
  { id: 'mango-corset-straps', g: 'f', cat: 'top', brand: 'Mango', name: 'Corset-style top with straps', color: 'Black', price: 739000, ...z('mango-corset-style-top-with-straps-black-5477912', 'mango-3005-2197745-5.jpg') },
  { id: 'mango-balloon-trousers', g: 'f', cat: 'bottom', brand: 'Mango', name: 'Balloon trousers with buckle belt', color: 'Black', price: 1066280, ...z('mango-balloon-trousers-with-buckle-belt-black-5443883', 'mango-7669-3883445-1.jpg') },
  { id: 'aldo-adwelahar-sandals', g: 'f', cat: 'shoes', brand: 'ALDO', name: 'Adwelahar flat sandals', color: 'Black', price: 533850, ...z('aldo-aldo-adwelahar-women-s-flat-sandals-black-black-5292543', 'aldo-8495-3452925-1.jpg') },
  // Afterparty
  { id: 'mango-satin-lace', g: 'f', cat: 'top', brand: 'Mango', name: 'Satin lace top', color: 'Pastel pink', price: 1439000, ...z('mango-satin-lace-top-pink-5384291', 'mango-8291-1924835-5.jpg') },
  { id: 'mango-flared-trousers', g: 'f', cat: 'bottom', brand: 'Mango', name: 'Flared trousers with seams', color: 'White', price: 1066280, ...z('mango-flared-trousers-with-seams-white-5389260', 'mango-9323-0629835-1.jpg') },
  { id: 'aldo-olivie-heels', g: 'f', cat: 'shoes', brand: 'ALDO', name: 'Olivie heeled sandals', color: 'White', price: 1213066, ...z('aldo-olivie-heels-white-5243054', 'aldo-2621-4503425-1.jpg') },
  // Headliner (the loafers are Backstage's)
  { id: 'mango-man-faux-leather-pockets', g: 'm', cat: 'outer', brand: 'Mango Man', name: 'Faux-leather jacket with pockets', color: 'Black', price: 2133480, ...z('mango-man-faux-leather-jacket-with-pockets-black-5500061', 'mango-man-8262-1600055-1.jpg') },
  { id: 'trendyol-mock-neck-sweater', g: 'm', cat: 'top', brand: 'Trendyol', name: 'Relaxed mock neck sweater', color: 'Anthracite', price: 402638, ...z('trendyol-anthracite-001-relaxed-mock-neck-plain-sweater-tmnaw26kz00013-grey-5338178', 'trendyol-3070-8718335-1.jpg') },
  { id: 'ms-smart-trousers-black', g: 'm', cat: 'bottom', brand: 'Marks & Spencer', name: 'Regular fit smart trousers', color: 'Black', price: 394930, ...z('marks-spencer-regular-fit-crease-resist-smart-trousers-black-5378825', 'marks-spencer-4727-5288735-1.jpg') },
  // Mosh Pit
  { id: 'mango-faux-leather-ribbed-collar', g: 'f', cat: 'outer', brand: 'Mango', name: 'Faux leather jacket with ribbed collar', color: 'Black', price: 2391080, ...z('mango-faux-leather-jacket-with-ribbed-collar-black-5420753', 'mango-1576-3570245-1.jpg') },
  { id: 'mango-round-neck-tee', g: 'f', cat: 'top', brand: 'Mango', name: 'Round neck cotton tee', color: 'White', price: 275080, ...z('mango-rounded-neck-cotton-t-shirt-white-5323656', 'mango-6412-6563235-1.jpg') },
  { id: 'mango-high-waist-straight-jeans', g: 'f', cat: 'bottom', brand: 'Mango', name: 'High-waist straight jeans', color: 'Tinted wash', price: 1480280, ...z('mango-high-waist-straight-jeans-blue-5412889', 'mango-0967-9882145-1.jpg') },
  { id: 'mango-block-heel-ankle-boots', g: 'f', cat: 'shoes', brand: 'Mango', name: 'Leather ankle boots with block heel', color: 'Black', price: 1756280, ...z('mango-leather-ankle-boots-with-block-heel-black-5484438', 'mango-8620-8344845-1.jpg') },
  // Opening Act
  { id: 'trendyol-faux-leather-biker', g: 'f', cat: 'outer', brand: 'Trendyol', name: 'Faux leather biker jacket', color: 'Brown', price: 1001880, ...z('trendyol-faux-leather-biker-jacket-brown-4932405', 'trendyol-1042-5042394-1.jpg') },
  { id: 'hm-cotton-shirt-white', g: 'f', cat: 'top', brand: 'H&M', name: 'Cotton shirt', color: 'White', price: 225000, ...z('hm-shirt-white-5424809', 'hm-8726-9084245-1.jpg') },
  { id: 'trendyol-cable-knit-sweater', g: 'f', cat: 'top', brand: 'Trendyol', name: 'Fine cable-knit sweater', color: 'Black', price: 306938, ...z('trendyol-black-horse-embroidered-hair-knit-thin-knitwear-sweater-twoaw26kz00122-black-5393027', 'trendyol-9238-7203935-1.jpg') },
  { id: 'trendyol-pleated-mini-skirt', g: 'f', cat: 'bottom', brand: 'Trendyol', name: 'Pleated mini skirt', color: 'Black', price: 347346, ...z('trendyol-black-1-cotton-gabardine-pleated-detailed-mini-skirt-twoss26et17-black-5328058', 'trendyol-4895-8508235-1.jpg') },
  { id: 'evigi-harness-boots', g: 'f', cat: 'shoes', brand: 'Evigi', name: 'Leather harness boots', color: 'Dark brown', price: 3220000, ...z('evigi-evigi-brown-leather-harness-ankle-boots-5442340', 'evigi-0994-0432445-1.jpg') },
];

// The product picture, the shop's own. `big` asks for the larger one.
export const imgOf = (o, big = false) => (big ? o.img.replace('/catalog/medium/', '/catalog/full/') : o.img);

export const outfit = id => OUTFITS.find(o => o.id === id) || null;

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
