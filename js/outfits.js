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
  { id: 'hijab', label: 'Hijab' },
  { id: 'hat', label: 'Hats' },
  { id: 'outer', label: 'Outerwear' },
  { id: 'top', label: 'Tops' },
  { id: 'dress', label: 'Dresses and gamis' },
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
  // Fan Chant
  { id: 'mango-tweed-frogging-jacket', g: 'f', cat: 'outer', brand: 'Mango', name: 'Tweed jacket with frogging closures', color: 'Beige', price: 2391080, ...z('mango-tweed-jacket-with-decorative-frogging-closures-beige-5406740', 'mango-5199-0476045-1.jpg') },
  { id: 'mango-pleated-denim-skirt', g: 'f', cat: 'bottom', brand: 'Mango', name: 'Pleated denim skirt', color: 'Dark wash', price: 946680, ...z('mango-pleated-denim-skirt-blue-5389403', 'mango-7321-3049835-1.jpg') },
  { id: 'mango-pointed-heels-beige', g: 'f', cat: 'shoes', brand: 'Mango', name: 'Pointed-toe slingback heels', color: 'Beige', price: 965080, ...z('mango-pointed-toe-high-heels-beige-5416961', 'mango-8242-1696145-1.jpg') },
  // Lightstick
  { id: 'mango-two-tone-knit-jacket', g: 'f', cat: 'outer', brand: 'Mango', name: 'Two-tone knit jacket', color: 'Dark brown / blue', price: 735080, ...z('mango-jaket-rajut-dua-warna-5496663', 'mango-8000-3666945-1.jpg') },
  { id: 'mango-pleated-buckle-skirt', g: 'f', cat: 'bottom', brand: 'Mango', name: 'Pleated skirt with buckle details', color: 'Red check', price: 771880, ...z('mango-pleated-skirt-with-buckle-details-red-5457048', 'mango-7656-8407545-1.jpg') },
  { id: 'mango-patent-heels', g: 'f', cat: 'shoes', brand: 'Mango', name: 'Patent slingback heels', color: 'Black', price: 946680, ...z('mango-patent-heels-black-5420712', 'mango-5633-2170245-1.jpg') },
  // Photocard (the heels are Fan Chant's)
  { id: 'mango-knit-polo', g: 'f', cat: 'top', brand: 'Mango', name: 'Knitted polo-neck top', color: 'Red', price: 569000, ...z('mango-knitted-polo-neck-sweater-red-5362503', 'mango-6334-3052635-1.jpg') },
  { id: 'mango-long-sleeve-fitted-tee', g: 'f', cat: 'top', brand: 'Mango', name: 'Long-sleeved fitted tee', color: 'Ecru', price: 385480, ...z('mango-long-sleeved-fitted-t-shirt-beige-5418562', 'mango-8074-2658145-1.jpg') },
  { id: 'mango-wide-faux-leather-trousers', g: 'f', cat: 'bottom', brand: 'Mango', name: 'Wide-leg faux-leather trousers', color: 'Brown', price: 1066280, ...z('mango-wide-leg-faux-leather-trousers-brown-5420638', 'mango-6808-8360245-1.jpg') },
  // Dance Break
  { id: 'cottonon-5-panel-hat', g: 'u', cat: 'hat', brand: 'Cotton On', name: '5-panel cap', color: 'Green', price: 226607, ...z('cotton-on-cotton-on-aksesoris-5-panel-hat-green-5488647', 'cotton-on-4410-7468845-1.jpg') },
  { id: 'cottonon-panelled-spray-jacket', g: 'm', cat: 'outer', brand: 'Cotton On', name: 'Panelled spray jacket', color: 'Grey', price: 947508, ...z('cotton-on-cotton-on-outerwear-panelled-spray-jacket-grey-5385644', 'cotton-on-8264-4465835-1.jpg') },
  { id: 'cottonon-baggy-balloon-jean', g: 'm', cat: 'bottom', brand: 'Cotton On', name: 'Baggy balloon jeans', color: 'Black', price: 520747, ...z('cotton-on-cotton-on-jeanswears-baggy-balloon-jean-black-5488615', 'cotton-on-2742-5168845-1.jpg') },
  { id: 'nb-9060-grey', g: 'u', cat: 'shoes', brand: 'New Balance', name: '9060', color: 'Grey', price: 1310126, ...z('new-balance-9060-lifestyle-shoes-grey-5250749', 'new-balance-2827-9470525-1.jpg') },
  // Comeback
  { id: 'sanmarco-pleated-hijab-white', g: 'f', cat: 'hijab', brand: 'San Marco', name: 'Pleated shawl hijab', color: 'Optical white', price: 123372, ...z('san-marco-hijab-wanita-full-pleats-plain-shawl-syal-wanita-plisket-optical-white-white-4754178', 'san-marco-2549-8714574-1.jpg') },
  { id: 'cardinal-femme-loose-outer', g: 'f', cat: 'outer', brand: 'Cardinal', name: 'Femme loose fit outer', color: 'Pale grey', price: 109710, ...z('cardinal-femme-outer-loose-fit-grey-4016134', 'cardinal-9006-4316104-1.jpg') },
  { id: 'cardinal-femme-kulot', g: 'f', cat: 'bottom', brand: 'Cardinal', name: 'Femme culottes', color: 'Grey blue', price: 192510, ...z('cardinal-femme-celana-sopan-kulot-grey-4757302', 'cardinal-4057-2037574-1.jpg') },
  { id: 'andre-valentino-pointed-flats', g: 'f', cat: 'shoes', brand: 'Andre Valentino', name: 'Pointed flats', color: 'Light blue', price: 827448, ...z('andre-valentino-ladies-shoes-22035za-blue-3729881', 'andre-valentino-2726-1889273-1.jpg') },
  // Singalong
  { id: 'gap-icon-denim-jacket', g: 'm', cat: 'outer', brand: 'Gap', name: 'Icon denim jacket', color: 'Dark wash', price: 1315158, ...z('gap-icon-denim-jacket-blue-5056401', 'gap-9877-1046505-1.jpg') },
  { id: 'gap-pioneer-tee', g: 'm', cat: 'top', brand: 'Gap', name: 'Pioneer tee', color: 'White', price: 544863, ...z('gap-short-sleeves-pioneer-tee-white-5382017', 'gap-2237-7102835-1.jpg') },
  { id: 'gap-baggy-rigid-jeans', g: 'm', cat: 'bottom', brand: 'Gap', name: 'Baggy fit rigid jeans', color: 'Black', price: 682088, ...z('gap-baggy-fit-rigid-jeans-black-4832473', 'gap-5001-3742384-1.jpg') },
  { id: 'converse-chuck-70-black', g: 'u', cat: 'shoes', brand: 'Converse', name: 'Chuck 70', color: 'Black', price: 922329, ...z('converse-chuck-70-black-5320994', 'converse-0160-4990235-1.jpg') },
  // Confetti
  { id: 'evernoon-pashmina-white', g: 'f', cat: 'hijab', brand: 'Evernoon', name: 'Melissa pleated pashmina', color: 'White', price: 107640, ...z('evernoon-melissa-pashmina-plisket-garis-hijab-wanita-relaxed-fit-white-white-5147395', 'evernoon-0072-5937415-1.jpg') },
  { id: 'cardinal-femme-gamis-navy', g: 'f', cat: 'dress', brand: 'Cardinal', name: 'Femme loose fit gamis', color: 'Navy', price: 413655, ...z('cardinal-femme-loose-fit-gamis-navy-5279462', 'cardinal-3728-2649725-1.jpg') },
  { id: 'mango-crossed-strap-sandals-gold', g: 'f', cat: 'shoes', brand: 'Mango', name: 'Heeled sandals with crossed straps', color: 'Gold', price: 965080, ...z('mango-heeled-sandals-with-crossed-straps-gold-5389296', 'mango-7237-6929835-1.jpg') },
  // Slow Jam
  { id: 'mango-satin-knot-dress', g: 'f', cat: 'dress', brand: 'Mango', name: 'Satin dress with decorative knot', color: 'Red', price: 1066280, ...z('mango-satin-dress-with-decorative-knot-red-5477864', 'mango-3125-4687745-1.jpg') },
  { id: 'aldo-puckerup-heels', g: 'f', cat: 'shoes', brand: 'ALDO', name: 'Puckerup heeled shoes', color: 'Black', price: 1051670, ...z('aldo-aldo-puckerup-women-s-heeled-shoes-black-black-5455712', 'aldo-0384-2175545-1.jpg') },
  // Late Set
  { id: 'mango-draped-strap-top', g: 'f', cat: 'top', brand: 'Mango', name: 'Draped strap top', color: 'Black', price: 321080, ...z('mango-draped-strap-top-black-5356612', 'mango-7225-2166535-1.jpg') },
  { id: 'mango-wide-pleated-trousers', g: 'f', cat: 'bottom', brand: 'Mango', name: 'Wide-leg pleated trousers', color: 'Black', price: 1020280, ...z('mango-wide-leg-pleated-trousers-black-5375200', 'mango-8905-0025735-1.jpg') },
  { id: 'trendyol-buckle-sandals', g: 'f', cat: 'shoes', brand: 'Trendyol', name: 'Gold buckle thong sandals', color: 'Black', price: 274827, ...z('trendyol-gold-buckle-detail-sandals-black-5338538', 'trendyol-6905-8358335-1.jpg') },
  // After Hours
  { id: 'gap-heavyweight-denim-jacket', g: 'm', cat: 'outer', brand: 'Gap', name: 'Heavyweight denim jacket', color: 'Dark wash', price: 1651382, ...z('gap-heavyweight-denim-jacket-blue-5450736', 'gap-7424-6370545-1.jpg') },
  { id: 'gap-flannel-shirt', g: 'm', cat: 'top', brand: 'Gap', name: 'Relaxed flannel shirt', color: 'Olive check', price: 1209506, ...z('gap-relaxed-straight-hem-flannel-shirt-multi-5420172', 'gap-4239-2710245-1.jpg') },
  { id: 'cottonon-super-baggy-jeans', g: 'm', cat: 'bottom', brand: 'Cotton On', name: 'Super baggy jeans', color: 'Dark indigo', price: 827908, ...z('cotton-on-super-baggy-jeans-blue-5471419', 'cotton-on-5704-9141745-1.jpg') },
  { id: 'ms-smart-step-derby', g: 'm', cat: 'shoes', brand: 'Marks & Spencer', name: 'Smart Step leather derby shoes', color: 'Black', price: 611300, ...z('marks-spencer-wide-fit-smart-step-leather-derby-shoes-black-5458458', 'marks-spencer-4242-8548545-1.jpg') },
  // Midnight
  { id: 'evernoon-pashmina-broken-white', g: 'f', cat: 'hijab', brand: 'Evernoon', name: 'Melissa pleated pashmina', color: 'Broken white', price: 107640, ...z('evernoon-melissa-pashmina-plisket-garis-hijab-wanita-relaxed-fit-broken-white-white-2982259', 'evernoon-1567-9522892-1.jpg') },
  { id: 'cardinal-cg-gamis-tencel', g: 'f', cat: 'dress', brand: 'Cardinal', name: 'CG Tencel gamis', color: 'Black', price: 192510, ...z('cardinal-cg-gamis-tencel-black-4843449', 'cardinal-3826-9443484-1.jpg') },
  { id: 'ms-ring-block-heel-sandals', g: 'f', cat: 'shoes', brand: 'Marks & Spencer', name: 'Ring detail block heel sandals', color: 'Black', price: 514280, ...z('marks-spencer-ring-detail-ankle-strap-block-heel-sandals-black-5432920', 'marks-spencer-2837-0292345-1.jpg') },
  // Overture
  { id: 'mango-v-neck-satin-dress', g: 'f', cat: 'dress', brand: 'Mango', name: 'V-neck satin dress', color: 'Blue', price: 1379080, ...z('mango-v-neck-satin-dress-blue-5474988', 'mango-7269-8894745-1.jpg') },
  { id: 'mango-leather-handbag', g: 'f', cat: 'acc', brand: 'Mango', name: 'Leather handbag', color: 'Black', price: 1517080, ...z('mango-leather-handbag-black-5475012', 'mango-7290-2105745-1.jpg') },
  { id: 'mango-strappy-sandals-brown', g: 'f', cat: 'shoes', brand: 'Mango', name: 'Strappy heeled sandals', color: 'Brown', price: 992680, ...z('mango-strappy-heeled-sandals-brown-5316025', 'mango-9505-5206135-1.jpg') },
  // Box Seat
  { id: 'ms-stretch-suit-jacket', g: 'm', cat: 'outer', brand: 'Marks & Spencer', name: 'Slim fit stretch suit jacket', color: 'Blue', price: 790280, ...z('marks-spencer-slim-fit-stretch-suit-jacket-blue-5380828', 'marks-spencer-0221-8280835-1.jpg') },
  { id: 'ms-easy-iron-shirt', g: 'm', cat: 'top', brand: 'Marks & Spencer', name: 'Easy iron cotton blend shirt', color: 'White', price: 369930, ...z('marks-spencer-regular-fit-easy-iron-cotton-blend-shirt-white-5407883', 'marks-spencer-7460-3887045-1.jpg') },
  { id: 'ms-washable-tie', g: 'm', cat: 'acc', brand: 'Marks & Spencer', name: 'Machine washable tie', color: 'Burgundy', price: 160936, ...z('marks-spencer-machine-washable-tie-purple-5378946', 'marks-spencer-4965-6498735-1.jpg') },
  { id: 'ms-stretch-suit-trousers', g: 'm', cat: 'bottom', brand: 'Marks & Spencer', name: 'Slim fit stretch suit trousers', color: 'Blue', price: 422280, ...z('marks-spencer-slim-fit-stretch-ultimate-suit-trousers-blue-5378865', 'marks-spencer-4803-5688735-1.jpg') },
  { id: 'ms-leather-derby', g: 'm', cat: 'shoes', brand: 'Marks & Spencer', name: 'Leather derby shoes', color: 'Black', price: 1066280, ...z('marks-spencer-leather-derby-shoes-black-5475726', 'marks-spencer-1126-6275745-1.jpg') },
  // Intermission
  { id: 'lozy-dya-voal-grey', g: 'f', cat: 'hijab', brand: 'Lozy Hijab', name: 'Dya voal square hijab', color: 'Grey', price: 91080, ...z('lozy-hijab-dya-voal-grey-griss-grey-4417279', 'lozy-hijab-3607-9727144-1.jpg') },
  { id: 'cardinal-femme-gamis-white', g: 'f', cat: 'dress', brand: 'Cardinal', name: 'Femme loose fit gamis', color: 'White', price: 464625, ...z('cardinal-femme-loose-fit-gamis-white-5222248', 'cardinal-7912-8422225-1.jpg') },
  { id: 'londonrag-clear-strap-heels', g: 'f', cat: 'shoes', brand: 'London Rag', name: 'Clear strap block heel sandals', color: 'White', price: 2116257, ...z('london-rag-sandal-hak-blok-tali-bening-warna-putih-white-4800162', 'london-rag-1821-2610084-1.jpg') },
  // Unplugged
  { id: 'lozy-theya-voal-grey', g: 'f', cat: 'hijab', brand: 'Lozy Hijab', name: 'Theya voal square hijab', color: 'Castrol grey', price: 63480, ...z('lozy-hijab-theya-voal-square-castrol-grey-new-grey-4648604', 'lozy-hijab-0212-4068464-1.jpg') },
  { id: 'cardinal-cg-oversize-tunic', g: 'f', cat: 'top', brand: 'Cardinal', name: 'CG oversize tunic', color: 'Green check', price: 109710, ...z('cardinal-cg-tunik-oversize-green-4420620', 'cardinal-7772-0260244-1.jpg') },
  { id: 'cardinal-femme-regular-trousers', g: 'f', cat: 'bottom', brand: 'Cardinal', name: 'Femme regular fit trousers', color: 'Beige', price: 236187, ...z('cardinal-femme-regular-fit-celana-beige-5177048', 'cardinal-2728-8407715-1.jpg') },
  { id: 'londonrag-glitter-flats', g: 'f', cat: 'shoes', brand: 'London Rag', name: 'Glitter ballet mules', color: 'Green', price: 584880, ...z('london-rag-sepatu-balet-glitter-hijau-green-4818596', 'london-rag-6301-6958184-1.jpg') },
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
