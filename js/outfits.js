// The try-on catalog (js/tryon.js, worker/tryon.mjs). Each item is a garment the fan can put
// on in front of the camera, and a way to buy it: the shop's search for that garment, through
// the shop's affiliate deeplink once the network approves it (CONFIG.shopLinks).
//
// The line is premium concert wear: leather, satin, sequins, varsity, corsets, dresses and
// western hats, the pieces fans actually dress up in for a show. The Shop buttons search the
// shops' premium ranges (Zalora first, it carries the premium labels).
//
// These are real products from the shops' official brand stores (Blibli first, its affiliate
// program is approved), with the shop's own picture (`img`, served by the shop) and price. The
// pictures are the shop's, shown to send the fan to that product. `wear` tells the AI what the
// garment is, in words, beside its picture.
//
//   g:    'm' men, 'f' women, 'u' both
//   cat:  'top' | 'outer' | 'dress' | 'hat'
//   shop: a key of SHOPS
//   brand: the label
//   q:    what to search for at the shop (when there is no `url`)
//   url:  the product's own page (wins over q)
//   img:  the shop's product picture; none: our own assets/outfit/<id>.jpg
//   flat: the picture shows the piece on its own, not worn by a model (tells the AI)
//   price: the shop's price in rupiah when we checked it (the shop's page is what counts)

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
  { id: 'eternalworks-varsity', flat: true, g: 'u', cat: 'outer', brand: 'Eternalworks', name: 'Varsity jacket', color: 'Black / white', price: 259600, shop: 'blibli', url: 'https://www.blibli.com/p/jaket-pria-eternalworks-varsity-jacket-black-white-jaket-varsity/ps--ETS-70048-00001', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/103/MTA-180678710/eternalworks_jaket_pria_-_eternalworks_varsity_jacket_black_white_jaket_varsity_full06_sbusu1zq.jpg', wear: 'a black varsity jacket with white sleeves, striped ribbed collar, cuffs and hem and snap buttons' },
  { id: 'eternalworks-varsity-maroon', flat: true, g: 'u', cat: 'outer', brand: 'Eternalworks', name: 'Varsity jacket', color: 'Maroon', price: 259600, shop: 'blibli', url: 'https://www.blibli.com/p/jaket-pria-eternalworks-maroon-collar-varsity-jacket-jaket-varsity/ps--ETS-70048-00056', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/104/MTA-180691429/eternalworks_jaket-pria-eternalworks-maroon-collar-varsity-jacket-jaket-varsity_full01.jpg', wear: 'a maroon varsity jacket with white sleeves and a collar, with snap buttons' },
  { id: 'roster-bomber-black', flat: true, g: 'u', cat: 'outer', brand: 'Eternalworks', name: 'Roster bomber', color: 'Black', price: 257400, shop: 'blibli', url: 'https://www.blibli.com/p/roster-bomber-jacket-black/ps--ETS-70048-00066', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/98/MTA-180691440/eternalworks_roster-bomber-jacket-black_full01.jpg', wear: 'a black nylon bomber jacket with a zip and ribbed collar, cuffs and hem' },
  { id: 'balmain-band-tee', flat: true, g: 'u', cat: 'top', brand: 'Balmain', name: 'Band text collar tee', color: 'Black / white', price: 4600000, shop: 'blibli', url: 'https://www.blibli.com/p/kaos-balmain-band-text-collar-line-sleeve-white-black-tshirt-100-original/ps--HYN-70006-12905', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-182129559/kaos_balmain_band_text_collar_line_sleeve_white_black_tshirt_100_original_full01_2a9ae0a4.webp', wear: 'a black t-shirt with BALMAIN text around the collar and white lines on the sleeves' },
  { id: 'stussy-crown-tee', flat: true, g: 'u', cat: 'top', brand: 'Stussy', name: 'Crown band tee', color: 'Black', price: 799000, shop: 'blibli', url: 'https://www.blibli.com/p/kaos-stussy-crown-band-black-white-tshirt-100-original/ps--HYN-70006-13335', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-182301351/stussy_kaos_stussy_crown_band_black_white_tshirt_100-_original_full01_ew37bn00.webp', wear: 'a black t-shirt with a large white Stussy crown S print' },
  { id: 'on-merino-beanie', flat: true, g: 'u', cat: 'hat', brand: 'On', name: 'Merino beanie', color: 'Black', price: 950000, shop: 'blibli', url: 'https://www.blibli.com/p/on-merino-beanie-topi-unisex-pria-wanita-2uf30100553/ps--ONR-70015-00989', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-184973947/on_on_merino_beanie_topi_unisex_pria-wanita_-2uf30100553-_full02_pr9l80a8.webp', wear: 'a black ribbed merino wool beanie with a folded cuff' },
  { id: 'newera-dodgers-9seventy', flat: true, g: 'u', cat: 'hat', brand: 'New Era', name: '9SEVENTY Dodgers cap', color: 'Blue', price: 719000, shop: 'blibli', url: 'https://www.blibli.com/p/new-era-men-sportswear-cap-9seventy-stretch-snapback-los-angeles-dodgers-topi-pria-60643917/ps--NEE-23911-01082', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-182292085/new_era_new_era_men_sportswear_cap_9seventy_stretch_snapback_los_angeles_dodgers_topi_pria_-60643917-_full04_bf5yezn7.jpg', wear: 'a royal blue Los Angeles Dodgers baseball cap with a white LA logo, worn facing forward' },
  { id: 'newera-yankees-camel', flat: true, g: 'u', cat: 'hat', brand: 'New Era', name: '9FORTY Yankees cap', color: 'Camel / green', price: 679000, shop: 'blibli', url: 'https://www.blibli.com/p/new-era-men-sportswear-cap-9forty-af-q225-ny-cml-2tn-ws-new-york-yankees-topi-pria-60670096/ps--NEE-23911-01165', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-183386842/new_era_new_era_men_sportswear_cap_9forty_af_q225_ny_cml_2tn_ws_new_york_yankees_topi_pria_-60670096-_full01_hvlq83u7.webp', wear: 'a camel baseball cap with a green brim and a green New York Yankees logo, worn facing forward' },
  { id: 'newera-yankees-red', flat: true, g: 'u', cat: 'hat', brand: 'New Era', name: '9FORTY Yankees cap', color: 'Red', price: 679000, shop: 'blibli', url: 'https://www.blibli.com/p/new-era-men-sportswear-cap-9forty-team-outline-new-york-yankees-topi-pria-60565119/ps--NEE-23911-01169', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-183386847/new_era_new_era_men_sportswear_cap_9forty_team_outline_new_york_yankees_topi_pria_-60565119-_full01_gc0g2nrc.webp', wear: 'a red baseball cap with a New York Yankees outline logo, worn facing forward' },
  // Men
  { id: 'cardinal-leather-biker', g: 'm', cat: 'outer', brand: 'Cardinal', name: 'Leather biker jacket', color: 'Black', price: 900000, shop: 'blibli', url: 'https://www.blibli.com/p/jaket-kulit-pria-cardinal-c0105j01a/ps--CAL-70054-01701', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium//101/MTA-47027539/brd-33633_jaket-kulit-pria-cardinal-c0105j01a_full01.jpg', wear: 'a black leather biker jacket with wide lapels and an off-centre zip, worn open' },
  { id: 'hamlin-halbert-red', g: 'm', cat: 'outer', brand: 'Hamlin', name: 'Halbert leather jacket', color: 'Red', price: 1392000, shop: 'blibli', url: 'https://www.blibli.com/p/hamlin-halbert-outerwear-jaket-kulit-pria-waterproof-windproof-material-leather-original-red/ps--HAO-60119-04273', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium//101/MTA-36647471/hamlin_hamlin_halbert_outerwear_jaket_kulit_pria_waterproof_-_windproof_material_leather_original_-_red_full01_jkq7o7ng.jpg', wear: 'a red leather jacket with a stand collar and a centre zip' },
  { id: 'levis-trucker-men', g: 'm', cat: 'outer', brand: 'Levi\'s', name: 'Trucker jacket', color: 'Rinse blue', price: 1099900, shop: 'blibli', url: 'https://www.blibli.com/p/levi-s-men-s-trucker-jacket-72334-0134/ps--LEO-60036-01005', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium//89/MTA-4124357/levi-s_levi-s_the_rinse_trucker_jacket_pria_full06.jpg', wear: 'a dark rinse blue denim trucker jacket with chest pockets and metal buttons, worn open' },
  { id: 'harley-flying-eagle', flat: true, g: 'm', cat: 'outer', brand: 'Harley-Davidson', name: 'Flying Eagle bomber', color: 'Black', price: 4150000, shop: 'blibli', url: 'https://www.blibli.com/p/jaket-pria-harley-davidson-men-s-flying-eagle-jacket-97422-24vm/ps--ANE-70338-00016', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/114/MTA-174695892/harley_davidson_jaket_pria_harley-davidson_men-s_flying_eagle_jacket_97422-24vm_full01_t1itksa8.jpg', wear: 'a black bomber jacket with a red eagle embroidered on the chest and ribbed collar, cuffs and hem' },
  { id: 'cardinal-oversize-black', g: 'm', cat: 'top', brand: 'Cardinal', name: 'Oversized tee', color: 'Black', price: 259000, shop: 'blibli', url: 'https://www.blibli.com/p/cardinal-t-shirt-oversize-pria-c0038p06e/ps--CAL-70054-18120', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/101/MTA-185822642/brd-33633_full01-1d43b131.webp', wear: 'a dark oversized boxy cotton t-shirt' },
  { id: 'cardinal-oversize-white', flat: true, g: 'm', cat: 'top', brand: 'Cardinal', name: 'Oversized tee', color: 'White', price: 259000, shop: 'blibli', url: 'https://www.blibli.com/p/cardinal-t-shirt-oversize-pria-c0037p08a/ps--CAL-70054-18122', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/105/MTA-185822655/brd-33633_full01-845d26d4.webp', wear: 'a white oversized boxy cotton t-shirt' },
  // Women
  { id: 'hamlin-glenice-brown', g: 'f', cat: 'outer', brand: 'Hamlin', name: 'Glenice leather biker', color: 'Brown', price: 1413000, shop: 'blibli', url: 'https://www.blibli.com/p/hamlin-glenice-jaket-kulit-casual-wanita-windproof-stylish-design-material-leather-original-brown/ps--HAO-60119-03834', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium//89/MTA-35254511/hamlin_hamlin_glenice_jaket_kulit_casual_wanita_windproof_stylish_design_material_leather_original_-_brown_full01_n0vq1tvp.jpg', wear: 'a tan brown leather biker jacket with wide lapels and an off-centre zip' },
  { id: 'hamlin-poppy-black', g: 'f', cat: 'outer', brand: 'Hamlin', name: 'Poppy leather jacket', color: 'Black', price: 1590000, shop: 'blibli', url: 'https://www.blibli.com/p/hamlin-poppy-jaket-kulit-wanita-big-pocket-motif-polos-material-leather-original-black/ps--HAO-60119-06242', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium//92/MTA-70463034/hamlin_hamlin_poppy_jaket_kulit_wanita_big_pocket_motif_polos_material_leather_original_-_black_full01_b4a2s2ln.jpg', wear: 'a black leather jacket with a shirt collar and big pockets, worn open' },
  { id: 'levis-trucker-women', g: 'f', cat: 'outer', brand: 'Levi\'s', name: 'Original trucker jacket', color: 'Black', price: 1099900, shop: 'blibli', url: 'https://www.blibli.com/p/levi-s-women-s-original-trucker-jacket-29945-0070/ps--LEO-60036-09402', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/106/MTA-185697223/levi-s_full01.webp', wear: 'a washed black denim trucker jacket with chest pockets, worn open' },
  { id: 'adidas-satin-sst', g: 'f', cat: 'outer', brand: 'adidas', name: 'Satin SST track jacket', color: 'Black', price: 1600000, shop: 'blibli', url: 'https://www.blibli.com/p/adidas-satin-sst-jacket-ks9371-264/ps--ARO-60057-11964', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/108/MTA-185847426/br-m036969-14158_full01-7632d6c3.webp', wear: 'a glossy black satin cropped track jacket with three white stripes down the sleeves' },
  { id: 'bobo-chiasa-denim', g: 'f', cat: 'outer', brand: 'Bobo Tokyo', name: 'Chiasa denim jacket', color: 'Washed black', price: 699000, shop: 'blibli', url: 'https://www.blibli.com/p/bobo-tokyo-denim-jacket-wanita-chiasa-denim-jacket/ps--BOT-70090-01252', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/110/MTA-185187557/brd-140044_full01-7bf07b77.webp', wear: 'an oversized washed black denim jacket, worn open' },
  { id: 'uluwatu-thapa-bustier', g: 'f', cat: 'top', brand: 'Uluwatu Lace', name: 'Thapa lace bustier', color: 'White', price: 999000, shop: 'blibli', url: 'https://www.blibli.com/p/uluwatu-lace-women-top-thapa-bustier/ps--ULH-70012-00008', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/109/MTA-182297539/uluwatu_handmade_balinese_lace_uluwatu_lace_-_thapa_bustier_full01_vcy9y2n3.jpg', wear: 'a white handmade lace bustier corset top with thin straps' },
  { id: 'hm-iris-satin-blouse', g: 'f', cat: 'top', brand: 'H&M', name: 'Iris fluid blouse', color: 'Beige', price: 390000, shop: 'blibli', url: 'https://www.blibli.com/p/h-m-iris-fluid-blouse-atasan-wanita-beige-1085808003/ps--HMO-70008-00044', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-178296894/h-m_h-m_iris_fluid_blouse_atasan_wanita_-_beige_-1085808003-_full21_gu4nydt0.jpeg', wear: 'a beige fluid satin long-sleeve shirt blouse, loosely buttoned' },
  { id: 'hm-paola-wrap', flat: true, g: 'f', cat: 'top', brand: 'H&M', name: 'Paola wrap blouse', color: 'Black print', price: 155000, shop: 'blibli', url: 'https://www.blibli.com/p/h-m-paola-wrap-blouse-atasan-wanita-black-1117234005/ps--HMO-70008-00419', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-182140997/h-m_h-m_paola_wrap_blouse_atasan_wanita_-_black_-1117234005-_full02_md9qutjo.jpeg', wear: 'a black and white print long-sleeve wrap blouse' },
  { id: 'minimal-noctelle-black', g: 'f', cat: 'dress', brand: 'Minimal x Ashley Kantjana', name: 'Noctelle jacquard dress', color: 'Black', price: 615912, shop: 'blibli', url: 'https://www.blibli.com/p/minimal-x-ashley-kantjana-noctelle-dress-wanita-jacquard-puffy-sleeve-black/ps--MIS-70449-03043', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/102/MTA-185851505/brd-02044_full01-33663d6b.webp', wear: 'a black jacquard dress with puffy short sleeves and a buttoned bodice' },
  { id: 'hm-gazani-red', g: 'f', cat: 'dress', brand: 'H&M', name: 'Gazani knit dress', color: 'Red', price: 139000, shop: 'blibli', url: 'https://www.blibli.com/p/h-m-eq-k-gazani-dress-wanita-red-1118193001/ps--HMO-70008-00326', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-181623574/h-m_-pre_order-_h-m_eq_k_gazani_dress_wanita_-_red_-1118193001-_full06_cn1iolue.jpeg', wear: 'a red sleeveless fitted crochet-knit maxi dress' },
  { id: 'hm-grape-red', g: 'f', cat: 'dress', brand: 'H&M', name: 'Grape fitted dress', color: 'Red', price: 212000, shop: 'blibli', url: 'https://www.blibli.com/p/h-m-divided-eq-grape-dress-wanita-red-1109168001/ps--HMO-70008-00273', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-181617414/divided_-pre_order-_h-m_divided_eq_grape_dress_wanita_-_red_-1109168001-_full08_on23wrsp.jpeg', wear: 'a red fitted short-sleeve V-neck mini dress' },
];

// The product picture: the shop's, or our own. `big` asks for the larger one, for the AI.
export const imgOf = (o, big = false) => o.img ? (big ? o.img.replace('/catalog/medium/', '/catalog/full/') : o.img) : `assets/outfit/${o.id}.jpg`;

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
