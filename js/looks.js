// The looks on the try-on runway (js/tryon.js). Each look is a real person from a shop's own
// photo of a piece in the catalog (js/outfits.js), wearing it, cut out of the photo's background
// (BiRefNet) and saved as assets/looks/<id>.webp (`size`, in pixels).
//
// `pins`: every piece the person wears, from the top down, each a numbered dot on the photo at
// x and y (fractions of the picture's width and height). A pin with `like` is not the exact
// piece in the photo, which its shop no longer sells or never listed on its own, but the
// closest one we found at an official store; the page says so. A bag or jewellery we found
// nothing close to is left out rather than guessed.
//
// Only pieces whose shop has a full-length photo of a person wearing them (head to feet, on a
// plain background) can lead a look.
//
// `style`: the kind of show the look is for, a key of STYLES. Each concert names its own
// (`style` in js/events.js), and its page links to the looks for it (#tryon-<style>).
import { outfit } from './outfits.js';

// `note`: what the looks for that kind of show have in common, in a line.
export const STYLES = [
  { id: 'rock', label: 'Rock', note: 'Leather, dark denim and boots you can stand in all night' },
  { id: 'kpop', label: 'K-pop & idol', note: 'Pleats, cropped jackets and a touch of uniform, like the stage outfits' },
  { id: 'pop', label: 'Pop', note: 'Denim, easy sneakers and something light for the singalong' },
  { id: 'rnb', label: 'R&B', note: 'Satin, black and slow, dressed for a late set' },
  { id: 'classical', label: 'Classical', note: 'Suits, long dresses and gamis for a seated hall' },
];
export const styleOf = id => STYLES.find(s => s.id === id) || null;
// The runway shows this many looks at a time; the rest wait in the grid under it. With every
// style on, it shows the first ones in LOOKS, so the list keeps the kinds of show mixed.
export const RUNWAY = 6;

export const LOOKS = [
  { id: 'fan-chant', size: [267, 1021], name: 'Fan Chant', style: 'kpop', pins: [
    { item: 'mango-tweed-frogging-jacket', x: 0.45, y: 0.25, like: true },
    { item: 'mango-pleated-denim-skirt', x: 0.42, y: 0.55 },
    { item: 'mango-pointed-heels-beige', x: 0.3, y: 0.965, like: true },
  ] },
  { id: 'backstage', size: [305, 969], name: 'Backstage', style: 'rock', pins: [
    { item: 'hamlin-halbert-leather', x: 0.2, y: 0.3, like: true },
    { item: 'hm-regular-tee-black', x: 0.52, y: 0.25, like: true },
    { item: 'lacoste-grained-belt', x: 0.47, y: 0.435, like: true },
    { item: 'ms-smart-trousers-grey', x: 0.4, y: 0.68, like: true },
    { item: 'mango-penny-loafers', x: 0.2, y: 0.96, like: true },
  ] },
  { id: 'golden-circle', size: [294, 1055], name: 'Golden Circle', style: 'pop', pins: [
    { item: 'gap-denim-corset', x: 0.55, y: 0.3 },
    { item: 'cottonon-barrel-jeans', x: 0.35, y: 0.7, like: true },
    { item: 'aldo-antonina-sandals', x: 0.6, y: 0.97, like: true },
  ] },
  { id: 'midnight', size: [403, 1081], name: 'Midnight', style: 'rnb', pins: [
    { item: 'evernoon-pashmina-broken-white', x: 0.6, y: 0.13, like: true },
    { item: 'cardinal-cg-gamis-tencel', x: 0.45, y: 0.5 },
    { item: 'ms-ring-block-heel-sandals', x: 0.38, y: 0.955, like: true },
  ] },
  { id: 'box-seat', size: [315, 984], name: 'Box Seat', style: 'classical', pins: [
    { item: 'ms-stretch-suit-jacket', x: 0.2, y: 0.35 },
    { item: 'ms-easy-iron-shirt', x: 0.42, y: 0.18, like: true },
    { item: 'ms-washable-tie', x: 0.48, y: 0.26, like: true },
    { item: 'ms-stretch-suit-trousers', x: 0.4, y: 0.75, like: true },
    { item: 'ms-leather-derby', x: 0.45, y: 0.975, like: true },
  ] },
  { id: 'mosh-pit', size: [331, 1044], name: 'Mosh Pit', style: 'rock', pins: [
    { item: 'mango-faux-leather-ribbed-collar', x: 0.2, y: 0.3 },
    { item: 'mango-round-neck-tee', x: 0.5, y: 0.27, like: true },
    { item: 'mango-high-waist-straight-jeans', x: 0.36, y: 0.7, like: true },
    { item: 'mango-block-heel-ankle-boots', x: 0.38, y: 0.965, like: true },
  ] },
  { id: 'lightstick', size: [313, 1095], name: 'Lightstick', style: 'kpop', pins: [
    { item: 'mango-two-tone-knit-jacket', x: 0.25, y: 0.25, like: true },
    { item: 'mango-pleated-buckle-skirt', x: 0.5, y: 0.5 },
    { item: 'mango-patent-heels', x: 0.42, y: 0.96, like: true },
  ] },
  { id: 'singalong', size: [378, 1069], name: 'Singalong', style: 'pop', pins: [
    { item: 'gap-icon-denim-jacket', x: 0.22, y: 0.3 },
    { item: 'gap-pioneer-tee', x: 0.5, y: 0.32, like: true },
    { item: 'gap-baggy-rigid-jeans', x: 0.4, y: 0.7, like: true },
    { item: 'converse-chuck-70-black', x: 0.68, y: 0.975, like: true },
  ] },
  { id: 'slow-jam', size: [268, 1054], name: 'Slow Jam', style: 'rnb', pins: [
    { item: 'mango-satin-knot-dress', x: 0.5, y: 0.45 },
    { item: 'aldo-puckerup-heels', x: 0.48, y: 0.975, like: true },
  ] },
  { id: 'unplugged', size: [391, 1078], name: 'Unplugged', style: 'rock', pins: [
    { item: 'lozy-theya-voal-grey', x: 0.56, y: 0.13, like: true },
    { item: 'cardinal-cg-oversize-tunic', x: 0.4, y: 0.35 },
    { item: 'cardinal-femme-regular-trousers', x: 0.3, y: 0.8, like: true },
    { item: 'londonrag-glitter-flats', x: 0.3, y: 0.95, like: true },
  ] },
  { id: 'overture', size: [512, 1100], name: 'Overture', style: 'classical', pins: [
    { item: 'mango-v-neck-satin-dress', x: 0.45, y: 0.4 },
    { item: 'mango-leather-handbag', x: 0.6, y: 0.74, like: true },
    { item: 'mango-strappy-sandals-brown', x: 0.9, y: 0.965, like: true },
  ] },
  { id: 'dance-break', size: [327, 890], name: 'Dance Break', style: 'kpop', pins: [
    { item: 'cottonon-5-panel-hat', x: 0.55, y: 0.045, like: true },
    { item: 'cottonon-panelled-spray-jacket', x: 0.3, y: 0.28 },
    { item: 'cottonon-baggy-balloon-jean', x: 0.4, y: 0.7, like: true },
    { item: 'nb-9060-grey', x: 0.25, y: 0.97, like: true },
  ] },
  { id: 'afterparty', size: [364, 1016], name: 'Afterparty', style: 'rnb', pins: [
    { item: 'mango-satin-lace', x: 0.5, y: 0.36 },
    { item: 'mango-flared-trousers', x: 0.3, y: 0.76, like: true },
    { item: 'aldo-olivie-heels', x: 0.42, y: 0.955, like: true },
  ] },
  { id: 'confetti', size: [313, 1063], name: 'Confetti', style: 'pop', pins: [
    { item: 'evernoon-pashmina-white', x: 0.66, y: 0.08, like: true },
    { item: 'cardinal-femme-gamis-navy', x: 0.45, y: 0.5 },
    { item: 'mango-crossed-strap-sandals-gold', x: 0.68, y: 0.955, like: true },
  ] },
  { id: 'headliner', size: [307, 969], name: 'Headliner', style: 'rock', pins: [
    { item: 'mango-man-faux-leather-pockets', x: 0.22, y: 0.34 },
    { item: 'trendyol-mock-neck-sweater', x: 0.5, y: 0.25, like: true },
    { item: 'ms-smart-trousers-black', x: 0.4, y: 0.72, like: true },
    { item: 'mango-penny-loafers', x: 0.25, y: 0.975, like: true },
  ] },
  { id: 'photocard', size: [370, 965], name: 'Photocard', style: 'kpop', pins: [
    { item: 'mango-knit-polo', x: 0.62, y: 0.24, like: true },
    { item: 'mango-long-sleeve-fitted-tee', x: 0.55, y: 0.16, like: true },
    { item: 'mango-wide-faux-leather-trousers', x: 0.55, y: 0.7 },
    { item: 'mango-pointed-heels-beige', x: 0.63, y: 0.975, like: true },
  ] },
  { id: 'late-set', size: [273, 1100], name: 'Late Set', style: 'rnb', pins: [
    { item: 'mango-draped-strap-top', x: 0.55, y: 0.25 },
    { item: 'mango-wide-pleated-trousers', x: 0.5, y: 0.65, like: true },
    { item: 'trendyol-buckle-sandals', x: 0.5, y: 0.97, like: true },
  ] },
  { id: 'intermission', size: [309, 1073], name: 'Intermission', style: 'classical', pins: [
    { item: 'lozy-dya-voal-grey', x: 0.5, y: 0.14, like: true },
    { item: 'cardinal-femme-gamis-white', x: 0.45, y: 0.5 },
    { item: 'londonrag-clear-strap-heels', x: 0.5, y: 0.96, like: true },
  ] },
  { id: 'front-row', size: [270, 1100], name: 'Front Row', style: 'pop', pins: [
    { item: 'adidas-satin-sst', x: 0.2, y: 0.3 },
    { item: 'adidas-3s-tube-top', x: 0.58, y: 0.26, like: true },
    { item: 'adidas-firebird-shorts', x: 0.62, y: 0.43, like: true },
    { item: 'adidas-trefoil-crew-socks', x: 0.55, y: 0.87, like: true },
    { item: 'adidas-handball-spezial', x: 0.72, y: 0.955, like: true },
  ] },
  { id: 'comeback', size: [255, 908], name: 'Comeback', style: 'kpop', pins: [
    { item: 'sanmarco-pleated-hijab-white', x: 0.55, y: 0.08, like: true },
    { item: 'cardinal-femme-loose-outer', x: 0.25, y: 0.36 },
    { item: 'cardinal-femme-kulot', x: 0.55, y: 0.8, like: true },
    { item: 'andre-valentino-pointed-flats', x: 0.7, y: 0.965, like: true },
  ] },
  { id: 'after-hours', size: [326, 1024], name: 'After Hours', style: 'rnb', pins: [
    { item: 'gap-heavyweight-denim-jacket', x: 0.2, y: 0.3 },
    { item: 'gap-flannel-shirt', x: 0.58, y: 0.4, like: true },
    { item: 'cottonon-super-baggy-jeans', x: 0.45, y: 0.7, like: true },
    { item: 'ms-smart-step-derby', x: 0.25, y: 0.97, like: true },
  ] },
  { id: 'encore', size: [304, 1030], name: 'Encore', style: 'rock', pins: [
    { item: 'mango-corset-straps', x: 0.5, y: 0.29 },
    { item: 'mango-balloon-trousers', x: 0.45, y: 0.62, like: true },
    { item: 'aldo-adwelahar-sandals', x: 0.42, y: 0.975, like: true },
  ] },
  { id: 'soundcheck', size: [351, 1100], name: 'Soundcheck', style: 'pop', pins: [
    { item: 'adidas-sst-baby-tee', x: 0.55, y: 0.26 },
    { item: 'adidas-hyperglam-pants', x: 0.6, y: 0.65, like: true },
    { item: 'adidas-taekwondo-mei', x: 0.3, y: 0.97, like: true },
  ] },
  { id: 'opening-act', size: [403, 1100], name: 'Opening Act', style: 'rock', pins: [
    { item: 'trendyol-faux-leather-biker', x: 0.2, y: 0.35 },
    { item: 'hm-cotton-shirt-white', x: 0.55, y: 0.155, like: true },
    { item: 'trendyol-cable-knit-sweater', x: 0.53, y: 0.24, like: true },
    { item: 'trendyol-pleated-mini-skirt', x: 0.45, y: 0.53, like: true },
    { item: 'evigi-harness-boots', x: 0.25, y: 0.89, like: true },
  ] },
];

export const photoOf = look => `assets/looks/${look.id}.webp`;

// Who the look is for: the first piece made for men or for women decides (a cap or sneakers can
// be for both).
export const genderOf = look => (look.pins.map(p => outfit(p.item)?.g).find(g => g === 'm' || g === 'f') === 'm' ? 'm' : 'f');

// The look's pieces, from the top down, numbered like their dots: { o, pin, like }.
export const piecesOf = look => look.pins.map((p, i) => ({ o: outfit(p.item), pin: i + 1, like: !!p.like })).filter(p => p.o);
// What the whole look comes to.
export const totalOf = look => piecesOf(look).reduce((n, p) => n + (p.o.price || 0), 0);

// A Muslimah look: the person wears a hijab, one of its pieces.
export const hijabOf = look => look.pins.some(p => outfit(p.item)?.cat === 'hijab');
const forWho = (l, g) => g === 'all' || (g === 'hijab' ? hijabOf(l) : genderOf(l) === g);
// The looks for a choice of who ('all', 'f', 'hijab' or 'm'; women's take in the Muslimah
// looks too) and style ('all' or a key of STYLES).
export const looksFor = (g = 'all', style = 'all') => LOOKS.filter(l => forWho(l, g) && (style === 'all' || l.style === style));
// The styles that have a look for that choice of who, in the order of STYLES.
export const stylesFor = (g = 'all') => STYLES.filter(s => looksFor(g, s.id).length);
