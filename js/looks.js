// The looks on the outfit page's runway (js/tryon.js). Each look is a real person from a shop's own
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
// (`style` in js/events.js), and its page links to the looks for it (#tryon-<style>). The
// kind of show is what a fan would wear to that show: rock is leather, denim, band tees and boots;
// K-pop is the idols' preppy and street looks; pop is bright, playful and sporty; R&B is satin,
// all-black and smooth; classical is a suit, an evening dress or a formal gamis.
import { outfit } from './outfits.js';

export const STYLES = [
  { id: 'rock', label: 'Rock' },
  { id: 'kpop', label: 'K-pop & idol' },
  { id: 'pop', label: 'Pop' },
  { id: 'rnb', label: 'R&B' },
  { id: 'classical', label: 'Classical' },
];
export const styleOf = id => STYLES.find(s => s.id === id) || null;
// The runway shows this many looks at a time. A kind of show has no more than that, so picking it
// walks all its looks; with every kind on, the runway shows the first ones in LOOKS, so the list
// keeps the kinds of show mixed.
export const RUNWAY = 8;

export const LOOKS = [
  { id: 'fan-chant', size: [267, 1021], name: 'Fan Chant', style: 'kpop', pins: [
    { item: 'mango-tweed-frogging-jacket', x: 0.45, y: 0.25, like: true },
    { item: 'mango-pleated-denim-skirt', x: 0.42, y: 0.55 },
    { item: 'mango-pointed-heels-beige', x: 0.3, y: 0.965, like: true },
  ] },
  { id: 'stage-dive', size: [335, 1056], name: 'Stage Dive', style: 'rock', pins: [
    { item: 'trendyol-fur-lined-coat', x: 0.15, y: 0.3 },
    { item: 'trendyol-oversize-hoodie-grey', x: 0.5, y: 0.2, like: true },
    { item: 'levis-578-baggy-grey', x: 0.45, y: 0.7, like: true },
    { item: 'ms-smart-step-derby', x: 0.2, y: 0.97, like: true },
  ] },
  { id: 'backstage', size: [305, 969], name: 'Backstage', style: 'rnb', pins: [
    { item: 'hamlin-halbert-leather', x: 0.2, y: 0.3, like: true },
    { item: 'hm-regular-tee-black', x: 0.52, y: 0.25, like: true },
    { item: 'lacoste-grained-belt', x: 0.47, y: 0.435, like: true },
    { item: 'ms-smart-trousers-grey', x: 0.4, y: 0.68, like: true },
    { item: 'mango-penny-loafers', x: 0.2, y: 0.96, like: true },
  ] },
  { id: 'music-show', size: [290, 961], name: 'Music Show', style: 'kpop', pins: [
    { item: 'mango-check-suit-jacket', x: 0.75, y: 0.3 },
    { item: 'hm-cotton-shirt-white', x: 0.35, y: 0.3, like: true },
    { item: 'mango-wide-pleated-trousers', x: 0.45, y: 0.75, like: true },
    { item: 'mango-patent-heels', x: 0.5, y: 0.985, like: true },
  ] },
  { id: 'golden-circle', size: [294, 1055], name: 'Golden Circle', style: 'pop', pins: [
    { item: 'gap-denim-corset', x: 0.55, y: 0.3 },
    { item: 'cottonon-barrel-jeans', x: 0.35, y: 0.7, like: true },
    { item: 'aldo-antonina-sandals', x: 0.6, y: 0.97, like: true },
  ] },
  { id: 'velvet-rope', size: [288, 1035], name: 'Velvet Rope', style: 'rnb', pins: [
    { item: 'mango-velvet-suit-jacket', x: 0.2, y: 0.3 },
    { item: 'mango-high-waist-straight-jeans', x: 0.45, y: 0.7, like: true },
    { item: 'aldo-puckerup-heels', x: 0.25, y: 0.975, like: true },
  ] },
  { id: 'midnight', size: [403, 1081], name: 'Midnight', style: 'classical', pins: [
    { item: 'evernoon-pashmina-broken-white', x: 0.6, y: 0.13, like: true },
    { item: 'cardinal-cg-gamis-tencel', x: 0.45, y: 0.5 },
    { item: 'ms-ring-block-heel-sandals', x: 0.38, y: 0.955, like: true },
  ] },
  { id: 'light-show', size: [274, 1064], name: 'Light Show', style: 'pop', pins: [
    { item: 'adidas-firebird-metallic-top', x: 0.2, y: 0.3 },
    { item: 'adidas-firebird-metallic-pants', x: 0.45, y: 0.7 },
    { item: 'adidas-samba-og-red', x: 0.3, y: 0.97, like: true },
  ] },
  { id: 'box-seat', size: [315, 984], name: 'Box Seat', style: 'classical', pins: [
    { item: 'ms-stretch-suit-jacket', x: 0.2, y: 0.35 },
    { item: 'ms-easy-iron-shirt', x: 0.42, y: 0.18, like: true },
    { item: 'ms-washable-tie', x: 0.48, y: 0.26, like: true },
    { item: 'ms-stretch-suit-trousers', x: 0.4, y: 0.75, like: true },
    { item: 'ms-leather-derby', x: 0.45, y: 0.975, like: true },
  ] },
  { id: 'quiet-storm', size: [295, 1009], name: 'Quiet Storm', style: 'rnb', pins: [
    { item: 'mango-funnel-leather-black', x: 0.7, y: 0.25 },
    { item: 'mango-straight-leather-skirt', x: 0.6, y: 0.63, like: true },
    { item: 'mango-patent-heels', x: 0.8, y: 0.97, like: true },
  ] },
  { id: 'mosh-pit', size: [331, 1044], name: 'Mosh Pit', style: 'rock', pins: [
    { item: 'mango-faux-leather-ribbed-collar', x: 0.2, y: 0.3 },
    { item: 'mango-round-neck-tee', x: 0.5, y: 0.27, like: true },
    { item: 'mango-high-waist-straight-jeans', x: 0.36, y: 0.7, like: true },
    { item: 'mango-block-heel-ankle-boots', x: 0.38, y: 0.965, like: true },
  ] },
  { id: 'curtain-call', size: [351, 1100], name: 'Curtain Call', style: 'classical', pins: [
    { item: 'trendyol-classic-coat', x: 0.2, y: 0.3 },
    { item: 'trendyol-mock-neck-sweater', x: 0.48, y: 0.14, like: true },
    { item: 'ms-smart-trousers-grey', x: 0.4, y: 0.7, like: true },
    { item: 'ms-leather-derby', x: 0.3, y: 0.975, like: true },
  ] },
  { id: 'lightstick', size: [313, 1095], name: 'Lightstick', style: 'kpop', pins: [
    { item: 'mango-two-tone-knit-jacket', x: 0.25, y: 0.25, like: true },
    { item: 'mango-pleated-buckle-skirt', x: 0.5, y: 0.5 },
    { item: 'mango-patent-heels', x: 0.42, y: 0.96, like: true },
  ] },
  { id: 'power-chord', size: [357, 988], name: 'Power Chord', style: 'rock', pins: [
    { item: 'mango-funnel-leather-burgundy', x: 0.2, y: 0.3 },
    { item: 'mango-high-waist-straight-jeans', x: 0.45, y: 0.7, like: true },
    { item: 'evigi-harness-boots', x: 0.3, y: 0.975, like: true },
  ] },
  { id: 'singalong', size: [378, 1069], name: 'Singalong', style: 'pop', pins: [
    { item: 'gap-icon-denim-jacket', x: 0.22, y: 0.3 },
    { item: 'gap-pioneer-tee', x: 0.5, y: 0.32, like: true },
    { item: 'gap-baggy-rigid-jeans', x: 0.4, y: 0.7, like: true },
    { item: 'converse-chuck-70-black', x: 0.68, y: 0.975, like: true },
  ] },
  { id: 'fanmeet', size: [357, 1093], name: 'Fanmeet', style: 'kpop', pins: [
    { item: 'trendyol-college-bomber', x: 0.25, y: 0.32 },
    { item: 'gap-pioneer-tee', x: 0.42, y: 0.42, like: true },
    { item: 'cottonon-super-baggy-jeans', x: 0.45, y: 0.72, like: true },
    { item: 'nb-530-white', x: 0.3, y: 0.975, like: true },
  ] },
  { id: 'slow-jam', size: [268, 1054], name: 'Slow Jam', style: 'rnb', pins: [
    { item: 'mango-satin-knot-dress', x: 0.5, y: 0.45 },
    { item: 'aldo-puckerup-heels', x: 0.48, y: 0.975, like: true },
  ] },
  { id: 'ovation', size: [318, 1047], name: 'Ovation', style: 'classical', pins: [
    { item: 'mango-belted-suit-blazer-red', x: 0.3, y: 0.3 },
    { item: 'mango-high-waist-suit-trousers-red', x: 0.45, y: 0.75 },
    { item: 'mango-pointed-heels-beige', x: 0.22, y: 0.975, like: true },
  ] },
  { id: 'unplugged', size: [391, 1078], name: 'Unplugged', style: 'pop', pins: [
    { item: 'lozy-theya-voal-grey', x: 0.56, y: 0.13, like: true },
    { item: 'cardinal-cg-oversize-tunic', x: 0.4, y: 0.35 },
    { item: 'cardinal-femme-regular-trousers', x: 0.3, y: 0.8, like: true },
    { item: 'londonrag-glitter-flats', x: 0.3, y: 0.95, like: true },
  ] },
  { id: 'hi-touch', size: [412, 1089], name: 'Hi-Touch', style: 'kpop', pins: [
    { item: 'trendyol-check-lined-shirt-jacket', x: 0.2, y: 0.3 },
    { item: 'gap-pioneer-tee', x: 0.42, y: 0.2, like: true },
    { item: 'levis-578-baggy-grey', x: 0.5, y: 0.7, like: true },
    { item: 'nb-9060-grey', x: 0.6, y: 0.95, like: true },
  ] },
  { id: 'overture', size: [512, 1100], name: 'Overture', style: 'classical', pins: [
    { item: 'mango-v-neck-satin-dress', x: 0.45, y: 0.4 },
    { item: 'mango-leather-handbag', x: 0.6, y: 0.74, like: true },
    { item: 'mango-strappy-sandals-brown', x: 0.9, y: 0.965, like: true },
  ] },
  { id: 'fan-cam', size: [329, 1075], name: 'Fan Cam', style: 'pop', pins: [
    { item: 'cardinal-cg-corduroy-jacket', x: 0.2, y: 0.3 },
    { item: 'mango-round-neck-tee', x: 0.6, y: 0.29, like: true },
    { item: 'trendyol-pleated-mini-skirt', x: 0.45, y: 0.47, like: true },
    { item: 'nb-530-white', x: 0.3, y: 0.94, like: true },
  ] },
  { id: 'dance-break', size: [327, 890], name: 'Dance Break', style: 'kpop', pins: [
    { item: 'cottonon-5-panel-hat', x: 0.55, y: 0.045, like: true },
    { item: 'cottonon-panelled-spray-jacket', x: 0.3, y: 0.28 },
    { item: 'cottonon-baggy-balloon-jean', x: 0.4, y: 0.7, like: true },
    { item: 'nb-9060-grey', x: 0.25, y: 0.97, like: true },
  ] },
  { id: 'feedback', size: [306, 963], name: 'Feedback', style: 'rock', pins: [
    { item: 'mango-faux-fur-biker', x: 0.2, y: 0.3 },
    { item: 'hm-cotton-shirt-white', x: 0.47, y: 0.145, like: true },
    { item: 'mango-wide-pleated-trousers', x: 0.5, y: 0.75, like: true },
    { item: 'mango-patent-heels', x: 0.9, y: 0.975, like: true },
  ] },
  { id: 'afterparty', size: [364, 1016], name: 'Afterparty', style: 'rnb', pins: [
    { item: 'mango-satin-lace', x: 0.5, y: 0.36 },
    { item: 'mango-flared-trousers', x: 0.3, y: 0.76, like: true },
    { item: 'aldo-olivie-heels', x: 0.42, y: 0.955, like: true },
  ] },
  { id: 'merch-line', size: [368, 1100], name: 'Merch Line', style: 'pop', pins: [
    { item: 'lozy-lesti-instan-black', x: 0.65, y: 0.06, like: true },
    { item: 'lezahra-sporty-cargo-set', x: 0.2, y: 0.3 },
    { item: 'nb-530-white', x: 0.85, y: 0.965, like: true },
  ] },
  { id: 'confetti', size: [313, 1063], name: 'Confetti', style: 'classical', pins: [
    { item: 'evernoon-pashmina-white', x: 0.66, y: 0.08, like: true },
    { item: 'cardinal-femme-gamis-navy', x: 0.45, y: 0.5 },
    { item: 'mango-crossed-strap-sandals-gold', x: 0.68, y: 0.955, like: true },
  ] },
  { id: 'falsetto', size: [379, 1001], name: 'Falsetto', style: 'rnb', pins: [
    { item: 'lozy-lesti-instan-black', x: 0.35, y: 0.1, like: true },
    { item: 'jenahara-felir-dress', x: 0.45, y: 0.5 },
    { item: 'londonrag-clear-strap-heels', x: 0.65, y: 0.965, like: true },
  ] },
  { id: 'headliner', size: [307, 969], name: 'Headliner', style: 'rock', pins: [
    { item: 'mango-man-faux-leather-pockets', x: 0.22, y: 0.34 },
    { item: 'trendyol-mock-neck-sweater', x: 0.5, y: 0.25, like: true },
    { item: 'ms-smart-trousers-black', x: 0.4, y: 0.72, like: true },
    { item: 'mango-penny-loafers', x: 0.25, y: 0.975, like: true },
  ] },
  { id: 'matinee', size: [322, 1004], name: 'Matinee', style: 'classical', pins: [
    { item: 'lozy-dya-voal-grey', x: 0.6, y: 0.08, like: true },
    { item: 'jenahara-halia-jacket', x: 0.2, y: 0.35 },
    { item: 'cardinal-femme-regular-trousers', x: 0.5, y: 0.75, like: true },
    { item: 'andre-valentino-pointed-flats', x: 0.3, y: 0.98, like: true },
  ] },
  { id: 'photocard', size: [370, 965], name: 'Photocard', style: 'kpop', pins: [
    { item: 'mango-knit-polo', x: 0.62, y: 0.24, like: true },
    { item: 'mango-long-sleeve-fitted-tee', x: 0.55, y: 0.16, like: true },
    { item: 'mango-wide-faux-leather-trousers', x: 0.55, y: 0.7 },
    { item: 'mango-pointed-heels-beige', x: 0.63, y: 0.975, like: true },
  ] },
  { id: 'crowd-surf', size: [330, 989], name: 'Crowd Surf', style: 'rock', pins: [
    { item: 'lozy-lesti-instan-black', x: 0.55, y: 0.06, like: true },
    { item: 'jenahara-demor-shirt', x: 0.3, y: 0.3 },
    { item: 'jenahara-hanorwide-pants', x: 0.45, y: 0.75, like: true },
    { item: 'nb-530-white', x: 0.35, y: 0.975, like: true },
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
  { id: 'after-hours', size: [326, 1024], name: 'After Hours', style: 'rock', pins: [
    { item: 'gap-heavyweight-denim-jacket', x: 0.2, y: 0.3 },
    { item: 'gap-flannel-shirt', x: 0.58, y: 0.4, like: true },
    { item: 'cottonon-super-baggy-jeans', x: 0.45, y: 0.7, like: true },
    { item: 'ms-smart-step-derby', x: 0.25, y: 0.97, like: true },
  ] },
  { id: 'encore', size: [304, 1030], name: 'Encore', style: 'rnb', pins: [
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

// A look with a hijab, one of its pieces: a women's look like the others.
export const hijabOf = look => look.pins.some(p => outfit(p.item)?.cat === 'hijab');
const forWho = (l, g) => g === 'all' || genderOf(l) === g;
// The looks for a choice of who ('all', 'f' or 'm'; women's take in the looks with a hijab)
// and style ('all' or a key of STYLES).
export const looksFor = (g = 'all', style = 'all') => LOOKS.filter(l => forWho(l, g) && (style === 'all' || l.style === style));
// The styles that have a look for that choice of who, in the order of STYLES.
export const stylesFor = (g = 'all') => STYLES.filter(s => looksFor(g, s.id).length);
