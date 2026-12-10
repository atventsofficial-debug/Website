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
// pictures are the shop's, shown to send the fan to that product: always the piece on its own,
// never on a model. `wear` tells the AI what the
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
//   model: a rigged 3D model of the piece for the live try-on (js/tryon3d.js): `src`, and the
//          colours of its parts (`body`, `sleeve`, `rib`) when one model stands for a family of
//          pieces in different colours. The cut is the model's; logos and patches are not on it.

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

// One varsity jacket, rigged, in the colours of each varsity in the line.
const VARSITY = 'assets/tryon/varsity.glb';

export const OUTFITS = [
  // Both
  { id: 'eternalworks-varsity', flat: true, g: 'u', cat: 'outer', brand: 'Eternalworks', name: 'Varsity jacket', color: 'Black / white', price: 259600, shop: 'blibli', url: 'https://www.blibli.com/p/jaket-pria-eternalworks-varsity-jacket-black-white-jaket-varsity/ps--ETS-70048-00001', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/103/MTA-180678710/eternalworks_jaket_pria_-_eternalworks_varsity_jacket_black_white_jaket_varsity_full06_sbusu1zq.jpg', wear: 'a black varsity jacket with white sleeves, striped ribbed collar, cuffs and hem and snap buttons' , model: { src: VARSITY, body: '#161616', sleeve: '#ecebe6', rib: '#1c1c1c' } },
  { id: 'eternalworks-varsity-maroon', flat: true, g: 'u', cat: 'outer', brand: 'Eternalworks', name: 'Varsity jacket', color: 'Maroon', price: 259600, shop: 'blibli', url: 'https://www.blibli.com/p/jaket-pria-eternalworks-maroon-collar-varsity-jacket-jaket-varsity/ps--ETS-70048-00056', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/104/MTA-180691429/eternalworks_jaket-pria-eternalworks-maroon-collar-varsity-jacket-jaket-varsity_full01.jpg', wear: 'a maroon varsity jacket with white sleeves and a collar, with snap buttons' , model: { src: VARSITY, body: '#5c1824', sleeve: '#ece9e2', rib: '#5c1824' } },
  { id: 'roster-bomber-black', flat: true, g: 'u', cat: 'outer', brand: 'Eternalworks', name: 'Roster bomber', color: 'Black', price: 257400, shop: 'blibli', url: 'https://www.blibli.com/p/roster-bomber-jacket-black/ps--ETS-70048-00066', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/98/MTA-180691440/eternalworks_roster-bomber-jacket-black_full01.jpg', wear: 'a black nylon bomber jacket with a zip and ribbed collar, cuffs and hem' },
  { id: 'balmain-band-tee', flat: true, g: 'u', cat: 'top', brand: 'Balmain', name: 'Band text collar tee', color: 'Black / white', price: 4600000, shop: 'blibli', url: 'https://www.blibli.com/p/kaos-balmain-band-text-collar-line-sleeve-white-black-tshirt-100-original/ps--HYN-70006-12905', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-182129559/kaos_balmain_band_text_collar_line_sleeve_white_black_tshirt_100_original_full01_2a9ae0a4.webp', wear: 'a black t-shirt with BALMAIN text around the collar and white lines on the sleeves' },
  { id: 'stussy-crown-tee', flat: true, g: 'u', cat: 'top', brand: 'Stussy', name: 'Crown band tee', color: 'Black', price: 799000, shop: 'blibli', url: 'https://www.blibli.com/p/kaos-stussy-crown-band-black-white-tshirt-100-original/ps--HYN-70006-13335', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-182301351/stussy_kaos_stussy_crown_band_black_white_tshirt_100-_original_full01_ew37bn00.webp', wear: 'a black t-shirt with a large white Stussy crown S print' },
  { id: 'on-merino-beanie', flat: true, g: 'u', cat: 'hat', brand: 'On', name: 'Merino beanie', color: 'Black', price: 950000, shop: 'blibli', url: 'https://www.blibli.com/p/on-merino-beanie-topi-unisex-pria-wanita-2uf30100553/ps--ONR-70015-00989', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-184973947/on_on_merino_beanie_topi_unisex_pria-wanita_-2uf30100553-_full02_pr9l80a8.webp', wear: 'a black ribbed merino wool beanie with a folded cuff' },
  { id: 'newera-dodgers-9seventy', flat: true, g: 'u', cat: 'hat', brand: 'New Era', name: '9SEVENTY Dodgers cap', color: 'Blue', price: 719000, shop: 'blibli', url: 'https://www.blibli.com/p/new-era-men-sportswear-cap-9seventy-stretch-snapback-los-angeles-dodgers-topi-pria-60643917/ps--NEE-23911-01082', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-182292085/new_era_new_era_men_sportswear_cap_9seventy_stretch_snapback_los_angeles_dodgers_topi_pria_-60643917-_full04_bf5yezn7.jpg', wear: 'a royal blue Los Angeles Dodgers baseball cap with a white LA logo, worn facing forward' },
  { id: 'newera-yankees-camel', flat: true, g: 'u', cat: 'hat', brand: 'New Era', name: '9FORTY Yankees cap', color: 'Camel / green', price: 679000, shop: 'blibli', url: 'https://www.blibli.com/p/new-era-men-sportswear-cap-9forty-af-q225-ny-cml-2tn-ws-new-york-yankees-topi-pria-60670096/ps--NEE-23911-01165', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-183386842/new_era_new_era_men_sportswear_cap_9forty_af_q225_ny_cml_2tn_ws_new_york_yankees_topi_pria_-60670096-_full01_hvlq83u7.webp', wear: 'a camel baseball cap with a green brim and a green New York Yankees logo, worn facing forward' },
  { id: 'newera-yankees-red', flat: true, g: 'u', cat: 'hat', brand: 'New Era', name: '9FORTY Yankees cap', color: 'Red', price: 679000, shop: 'blibli', url: 'https://www.blibli.com/p/new-era-men-sportswear-cap-9forty-team-outline-new-york-yankees-topi-pria-60565119/ps--NEE-23911-01169', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-183386847/new_era_new_era_men_sportswear_cap_9forty_team_outline_new_york_yankees_topi_pria_-60565119-_full01_gc0g2nrc.webp', wear: 'a red baseball cap with a New York Yankees outline logo, worn facing forward' },
  { id: 'levis-relaxed-trucker-light', flat: true, g: 'u', cat: 'outer', brand: 'Levi\'s', name: 'Relaxed trucker jacket', color: 'Light wash', price: 899900, shop: 'blibli', url: 'https://www.blibli.com/p/levi-s-men-s-relaxed-trucker-jacket-a5782-0087/ps--LEO-60036-08861', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/112/MTA-184854667/levi-s_levi-s-men-s-relaxed-trucker-jacket-a5782-0087-_full06.webp', wear: 'a light wash blue denim relaxed trucker jacket with chest pockets, worn open' },
  // Men
  { id: 'harley-flying-eagle', flat: true, g: 'm', cat: 'outer', brand: 'Harley-Davidson', name: 'Flying Eagle bomber', color: 'Black', price: 4150000, shop: 'blibli', url: 'https://www.blibli.com/p/jaket-pria-harley-davidson-men-s-flying-eagle-jacket-97422-24vm/ps--ANE-70338-00016', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/114/MTA-174695892/harley_davidson_jaket_pria_harley-davidson_men-s_flying_eagle_jacket_97422-24vm_full01_t1itksa8.jpg', wear: 'a black bomber jacket with a red eagle embroidered on the chest and ribbed collar, cuffs and hem' },
  { id: 'cardinal-oversize-black', flat: true, g: 'm', cat: 'top', brand: 'Cardinal', name: 'Oversized tee', color: 'Black', price: 259000, shop: 'blibli', url: 'https://www.blibli.com/p/cardinal-t-shirt-oversize-pria-c0038p06e/ps--CAL-70054-18120', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/101/MTA-185822642/brd-33633_full01-1d43b131.webp', wear: 'a dark oversized boxy cotton t-shirt' },
  { id: 'cardinal-oversize-white', flat: true, g: 'm', cat: 'top', brand: 'Cardinal', name: 'Oversized tee', color: 'White', price: 259000, shop: 'blibli', url: 'https://www.blibli.com/p/cardinal-t-shirt-oversize-pria-c0037p08a/ps--CAL-70054-18122', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/105/MTA-185822655/brd-33633_full01-845d26d4.webp', wear: 'a white oversized boxy cotton t-shirt' },
  { id: 'rucas-gradient-blue', flat: true, g: 'm', cat: 'outer', brand: 'RUCAS', name: 'Gradient leather jacket', color: 'Blue', price: 764000, shop: 'blibli', url: 'https://www.blibli.com/p/rucas-gradient-leather-jacket-blue/ps--VOI-70003-49706', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/108/MTA-185381478/rucas_full01.webp', wear: 'a blue gradient leather shirt jacket with a collar and snap front' },
  { id: 'rucas-tailor-grey', flat: true, g: 'm', cat: 'outer', brand: 'RUCAS', name: 'Tailor gradient leather jacket', color: 'Grey', price: 764000, shop: 'blibli', url: 'https://www.blibli.com/p/rucas-tailor-gradient-leather-jacket-grey/ps--VOI-70003-39350', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-182052300/rucas_rucas_tailor_gradient_leather_jacket_grey_full01_o2o50m.webp', wear: 'a grey gradient leather bomber jacket with ribbed collar, cuffs and hem' },
  { id: 'cardinal-classic-leather', flat: true, g: 'm', cat: 'outer', brand: 'Cardinal', name: 'Classic leather jacket', color: 'Black', price: 1505700, shop: 'blibli', url: 'https://www.blibli.com/p/cardinal-casual-jaket-kulit-classic-hitam/ps--CAL-70054-00209', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium//94/MTA-36291235/brd-33633_cardinal-casual-jaket-kulit-classic-hitam-_full01.jpg', wear: 'a black leather trucker-style jacket with a shirt collar and chest pockets' },
  { id: 'levis-relaxed-trucker-dark', flat: true, g: 'm', cat: 'outer', brand: 'Levi\'s', name: 'Relaxed trucker jacket', color: 'Dark rinse', price: 899900, shop: 'blibli', url: 'https://www.blibli.com/p/levi-s-men-s-relaxed-trucker-jacket-a5782-0123/ps--LEO-60036-08862', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/113/MTA-184854668/levi-s_levi-s-men-s-relaxed-trucker-jacket-a5782-0123-_full05.webp', wear: 'a dark rinse denim relaxed trucker jacket with chest pockets and metal buttons, worn open' },
  // Women
  { id: 'levis-trucker-women', flat: true, g: 'f', cat: 'outer', brand: 'Levi\'s', name: 'Original trucker jacket', color: 'Black', price: 1099900, shop: 'blibli', url: 'https://www.blibli.com/p/levi-s-women-s-original-trucker-jacket-29945-0070/ps--LEO-60036-09402', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/106/MTA-185697223/levi-s_full05.webp', wear: 'a washed black denim trucker jacket with chest pockets, worn open' },
  { id: 'adidas-satin-sst', flat: true, g: 'f', cat: 'outer', brand: 'adidas', name: 'Satin SST track jacket', color: 'Black', price: 1600000, shop: 'blibli', url: 'https://www.blibli.com/p/adidas-satin-sst-jacket-ks9371-264/ps--ARO-60057-11964', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/108/MTA-185847426/br-m036969-14158_full01-7632d6c3.webp', wear: 'a glossy black satin cropped track jacket with three white stripes down the sleeves' },
  { id: 'hm-iris-satin-blouse', flat: true, g: 'f', cat: 'top', brand: 'H&M', name: 'Iris fluid blouse', color: 'Beige', price: 390000, shop: 'blibli', url: 'https://www.blibli.com/p/h-m-iris-fluid-blouse-atasan-wanita-beige-1085808003/ps--HMO-70008-00044', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-178296894/h-m_h-m_iris_fluid_blouse_atasan_wanita_-_beige_-1085808003-_full18_m9e7ekqg.jpeg', wear: 'a beige fluid satin long-sleeve shirt blouse, loosely buttoned' },
  { id: 'hm-paola-wrap', flat: true, g: 'f', cat: 'top', brand: 'H&M', name: 'Paola wrap blouse', color: 'Black print', price: 155000, shop: 'blibli', url: 'https://www.blibli.com/p/h-m-paola-wrap-blouse-atasan-wanita-black-1117234005/ps--HMO-70008-00419', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-182140997/h-m_h-m_paola_wrap_blouse_atasan_wanita_-_black_-1117234005-_full02_md9qutjo.jpeg', wear: 'a black and white print long-sleeve wrap blouse' },
  { id: 'hm-gazani-red', flat: true, g: 'f', cat: 'dress', brand: 'H&M', name: 'Gazani knit dress', color: 'Red', price: 139000, shop: 'blibli', url: 'https://www.blibli.com/p/h-m-eq-k-gazani-dress-wanita-red-1118193001/ps--HMO-70008-00326', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-181623574/h-m_-pre_order-_h-m_eq_k_gazani_dress_wanita_-_red_-1118193001-_full05_hsrmz8zj.jpeg', wear: 'a red sleeveless fitted crochet-knit maxi dress' },
  { id: 'wimiu-lace-bustier', flat: true, g: 'f', cat: 'top', brand: 'WIMIU', name: 'Lace bustier top', color: 'Blue', price: 266152, shop: 'blibli', url: 'https://www.blibli.com/p/wimiu-tanktop-tank-top-lace-bustier-brukat-premium-wanita-crop-top-tangtop-kawat-brokat-brallette-busa-tipis-wanita-700035/ps--WIU-70015-00648', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/91/MTA-182037004/wimiu_wimiu_full05.jpg', wear: 'a light blue lace bustier crop top with thin straps' },
  { id: 'hm-iris-green', flat: true, g: 'f', cat: 'top', brand: 'H&M', name: 'Iris fluid blouse', color: 'Green', price: 390000, shop: 'blibli', url: 'https://www.blibli.com/p/h-m-iris-fluid-blouse-atasan-wanita-green-1085808005/ps--HMO-70008-00046', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-178296896/h-m_h-m_iris_fluid_blouse_atasan_wanita_-_green_-1085808005-_full14_haj4cpq5.jpeg', wear: 'an emerald green fluid satin long-sleeve shirt blouse, loosely buttoned' },
  { id: 'hm-iris-zebra', flat: true, g: 'f', cat: 'top', brand: 'H&M', name: 'Iris fluid blouse', color: 'Zebra print', price: 390000, shop: 'blibli', url: 'https://www.blibli.com/p/h-m-iris-fluid-blouse-wanita-black-1085808006/ps--HMO-70008-00269', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-181617409/h-m_-pre_order-_h-m_iris_fluid_blouse_wanita_-_black_-1085808006-_full10_s954aqe2.jpeg', wear: 'a black and white zebra print fluid satin long-sleeve shirt blouse' },
  { id: 'hm-mirabel-black', flat: true, g: 'f', cat: 'dress', brand: 'H&M', name: 'Mirabel midi dress', color: 'Black', price: 119000, shop: 'blibli', url: 'https://www.blibli.com/p/h-m-mirabel-l-s-midi-dress-wanita-black-1121190002/ps--HMO-70008-00232', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-181617371/h-m_-pre_order-_h-m_mirabel_l-s_midi_dress_wanita_-_black_-1121190002-_full09_ma6gvi7b.jpeg', wear: 'a black long-sleeve wrap midi dress with a V neckline' },
  { id: 'hm-vivvi-black', flat: true, g: 'f', cat: 'dress', brand: 'H&M', name: 'Vivvi dress', color: 'Black', price: 119000, shop: 'blibli', url: 'https://www.blibli.com/p/h-m-vivvi-dress-wanita-black-1009167008/ps--HMO-70008-00206', img: 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/medium/catalog-image/MTA-181617346/h-m_h-m_vivvi_dress_wanita_-_black_-1009167008-_full04_eutioa19.jpeg', wear: 'a black textured knit mini dress with long sleeves' },
  // Zalora
  { id: 'tommy-mix-varsity', flat: true, g: 'm', cat: 'outer', brand: 'Tommy Hilfiger', name: 'Mix media varsity bomber', color: 'Navy', price: 2653000, shop: 'zalora', url: 'https://www.zalora.co.id/p/tommy-hilfiger-tommy-hilfiger-mix-media-varsity-bomber-navy-5364287', img: 'https://static-id.zacdn.com/p/tommy-hilfiger-2803-7824635-1.jpg', wear: 'a navy wool varsity bomber with grey sleeves and a ribbed striped collar, cuffs and hem' , model: { src: VARSITY } },
  { id: 'aape-stripe-varsity', flat: true, g: 'm', cat: 'outer', brand: 'AAPE by A Bathing Ape', name: 'Now head patch varsity', color: 'Black / white', price: 4063000, shop: 'zalora', url: 'https://www.zalora.co.id/p/aape-by-bathing-ape-jaket-aape-now-head-patch-pocket-stripe-white-black-varsity-jacket-100-original-black-5476746', img: 'https://static-id.zacdn.com/p/aape-by-bathing-ape-8544-6476745-1.jpg', wear: 'a black varsity jacket with white striped ribbing and a small ape head patch on the chest' , model: { src: VARSITY, body: '#151515', sleeve: '#151515', rib: '#e6e6e6' } },
  { id: 'mlb-ny-varsity', flat: true, g: 'm', cat: 'outer', brand: 'MLB', name: 'NY varsity jacket', color: 'Green / white', price: 4750000, shop: 'zalora', url: 'https://www.zalora.co.id/p/mlb-jaket-mlb-ny-white-green-varsity-jacket-100-original-green-white-4986031', img: 'https://static-id.zacdn.com/p/mlb-3915-1306894-2.jpg', wear: 'a green varsity jacket with white raglan sleeves and New York patches on the chest' , model: { src: VARSITY, body: '#1f4d37', sleeve: '#efece4', rib: '#1f4d37' } },
  { id: 'mango-quilted-leather', flat: true, g: 'm', cat: 'outer', brand: 'Mango Man', name: 'Quilted faux leather jacket', color: 'Brown', price: 2319000, shop: 'zalora', url: 'https://www.zalora.co.id/p/mango-man-quilted-faux-leather-jacket-brown-5487850', img: 'https://static-id.zacdn.com/p/mango-man-2342-0587845-6.jpg', wear: 'a brown faux leather jacket with a short stand collar and zip front' },
  { id: 'fredperry-band-tee', flat: true, g: 'm', cat: 'top', brand: 'Fred Perry', name: 'Band tape shoulder tee', color: 'Ivory / olive', price: 1740000, shop: 'zalora', url: 'https://www.zalora.co.id/p/fred-perry-kaos-fred-perry-band-tape-shoulder-olive-ivory-white-tshirt-100-original-white-5373957', img: 'https://static-id.zacdn.com/p/fred-perry-2552-7593735-2.jpg', wear: 'an ivory crew neck t-shirt with olive striped tape along the shoulders and a small laurel logo' },
  { id: 'boss-derrel-cap', flat: true, g: 'm', cat: 'hat', brand: 'Boss', name: 'Derrel cap', color: 'Black', price: 878900, shop: 'zalora', url: 'https://www.zalora.co.id/p/boss-derrel-cap-boss-orange-black-4769374', img: 'https://static-id.zacdn.com/p/boss-5615-4739674-1.jpg', wear: 'a black six-panel baseball cap with a small tonal logo on the front' },
  { id: 'mlb-yankees-varsity', flat: true, g: 'f', cat: 'outer', brand: 'MLB', name: 'Yankees half varsity jacket', color: 'Black / ivory', price: 4400000, shop: 'zalora', url: 'https://www.zalora.co.id/p/mlb-jaket-mlb-yankees-half-ivory-white-black-varsity-jacket-100-original-black-5267820', img: 'https://static-id.zacdn.com/p/mlb-1152-0287625-1.jpg', wear: 'a black satin varsity jacket with ivory raglan sleeves and Yankees script on the chest' , model: { src: VARSITY, body: '#131313', sleeve: '#ece4d2', rib: '#131313' } },
  { id: 'mango-frogging-crop', flat: true, g: 'f', cat: 'outer', brand: 'Mango', name: 'Cropped jacket with frogging', color: 'Black', price: 1159000, shop: 'zalora', url: 'https://www.zalora.co.id/p/mango-cropped-jacket-with-frogging-closures-black-5474969', img: 'https://static-id.zacdn.com/p/mango-7252-9694745-5.jpg', wear: 'a black cropped jacket with long sleeves and knotted frog closures down the front' },
  { id: 'desigual-space-corset', flat: true, g: 'f', cat: 'top', brand: 'Desigual', name: 'Space Muse bustier corset', color: 'Black print', price: 2699000, shop: 'zalora', url: 'https://www.zalora.co.id/p/desigual-space-muse-bustier-corset-top-black-5412983', img: 'https://static-id.zacdn.com/p/desigual-6303-3892145-6.jpg', wear: 'a printed bustier corset top in brown and orange tones with thin straps' },
  { id: 'mango-corset-straps', flat: true, g: 'f', cat: 'top', brand: 'Mango', name: 'Corset-style top with straps', color: 'Black', price: 739000, shop: 'zalora', url: 'https://www.zalora.co.id/p/mango-corset-style-top-with-straps-black-5477912', img: 'https://static-id.zacdn.com/p/mango-3005-2197745-5.jpg', wear: 'a black fitted corset-style top with wide straps and a straight neckline' },
  { id: 'gap-denim-corset', flat: true, g: 'f', cat: 'top', brand: 'Gap', name: 'Denim corset top', color: 'Light wash', price: 1134920, shop: 'zalora', url: 'https://www.zalora.co.id/p/gap-denim-corset-top-blue-5318933', img: 'https://static-id.zacdn.com/p/gap-2695-3398135-5.jpg', wear: 'a light wash denim corset top with a square neckline, straps and buttons down the front' },
  { id: 'mango-satin-lace', flat: true, g: 'f', cat: 'top', brand: 'Mango', name: 'Satin lace top', color: 'Pastel pink', price: 1439000, shop: 'zalora', url: 'https://www.zalora.co.id/p/mango-satin-lace-top-pink-5384291', img: 'https://static-id.zacdn.com/p/mango-8291-1924835-5.jpg', wear: 'a pastel pink satin camisole top with cream lace trim along the V neckline' },
  { id: 'adidas-sst-baby-tee', flat: true, g: 'f', cat: 'top', brand: 'adidas', name: 'SST baby tee', color: 'Burgundy', price: 600000, shop: 'zalora', url: 'https://www.zalora.co.id/p/adidas-lifestyle-sst-baby-tee-women-burgundy-ks4706-multi-5443964', img: 'https://static-id.zacdn.com/p/adidas-8055-4693445-5.jpg', wear: 'a burgundy fitted cropped baby tee with short sleeves' },
  { id: 'deus-box-baby-tee', flat: true, g: 'f', cat: 'top', brand: 'Deus Ex Machina', name: 'Box baby tee', color: 'Black', price: 685000, shop: 'zalora', url: 'https://www.zalora.co.id/p/deus-ex-machina-box-baby-tee-5478120', img: 'https://static-id.zacdn.com/p/deus-ex-machina-0508-0218745-1.jpg', wear: 'a black fitted baby tee with red ringer trim and a red and white box logo on the chest' },
  { id: 'tommy-script-bucket', flat: true, g: 'f', cat: 'hat', brand: 'Tommy Hilfiger', name: 'Script bucket hat', color: 'Ivory', price: 801000, shop: 'zalora', url: 'https://www.zalora.co.id/p/tommy-hilfiger-tommy-hilfiger-script-bucket-hat-white-5385066', img: 'https://static-id.zacdn.com/p/tommy-hilfiger-3528-6605835-1.jpg', wear: 'an ivory cotton bucket hat with a small script logo' },
];

// The product picture: the shop's, or our own. `big` asks for the larger one, for the AI.
export const imgOf = (o, big = false) => o.img ? (big ? o.img.replace('/catalog/medium/', '/catalog/full/') : o.img) : `assets/outfit/${o.id}.jpg`;

export const outfit = id => OUTFITS.find(o => o.id === id) || null;

// Which items show for the fan's choice of Men / Women: theirs and the ones for both.
// Their own pieces first, then the ones for both.
// The rack mixes the shops: one piece from each shop in turn, so no shop fills the first rows.
export const outfitsFor = (g, cat = 'all') => {
  const list = OUTFITS.filter(o => (o.g === 'u' || o.g === g) && (cat === 'all' || o.cat === cat))
    .sort((a, b) => (a.g === 'u') - (b.g === 'u'));
  const by = new Map();
  for (const o of list) by.set(o.shop, [...(by.get(o.shop) || []), o]);
  const out = [];
  for (let i = 0; out.length < list.length; i++) for (const q of by.values()) if (q[i]) out.push(q[i]);
  return out;
};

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
