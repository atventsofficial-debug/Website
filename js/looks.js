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

export const STYLES = [
  { id: 'rock', label: 'Rock' },
  { id: 'kpop', label: 'K-pop & idol' },
  { id: 'pop', label: 'Pop' },
  { id: 'rnb', label: 'R&B' },
  { id: 'classical', label: 'Classical' },
];
export const styleOf = id => STYLES.find(s => s.id === id) || null;
// The runway shows this many looks at a time; the rest wait in the grid under it. With every
// style on, it shows the first ones in LOOKS, so the list keeps the kinds of show mixed.
export const RUNWAY = 6;

export const LOOKS = [
  { id: 'backstage', size: [305, 969], name: 'Backstage', style: 'rock', pins: [
    { item: 'hamlin-halbert-leather', x: 0.2, y: 0.3, like: true },
    { item: 'hm-regular-tee-black', x: 0.52, y: 0.25, like: true },
    { item: 'lacoste-grained-belt', x: 0.47, y: 0.435, like: true },
    { item: 'ms-smart-trousers-grey', x: 0.4, y: 0.68, like: true },
    { item: 'mango-penny-loafers', x: 0.2, y: 0.96, like: true },
  ] },
  { id: 'front-row', size: [270, 1100], name: 'Front Row', style: 'kpop', pins: [
    { item: 'adidas-satin-sst', x: 0.2, y: 0.3 },
    { item: 'adidas-3s-tube-top', x: 0.58, y: 0.26, like: true },
    { item: 'adidas-firebird-shorts', x: 0.62, y: 0.43, like: true },
    { item: 'adidas-trefoil-crew-socks', x: 0.55, y: 0.87, like: true },
    { item: 'adidas-handball-spezial', x: 0.72, y: 0.955, like: true },
  ] },
  { id: 'golden-circle', size: [294, 1055], name: 'Golden Circle', style: 'pop', pins: [
    { item: 'gap-denim-corset', x: 0.55, y: 0.3 },
    { item: 'cottonon-barrel-jeans', x: 0.35, y: 0.7, like: true },
    { item: 'aldo-antonina-sandals', x: 0.6, y: 0.97, like: true },
  ] },
  { id: 'mosh-pit', size: [331, 1044], name: 'Mosh Pit', style: 'rock', pins: [
    { item: 'mango-faux-leather-ribbed-collar', x: 0.2, y: 0.3 },
    { item: 'mango-round-neck-tee', x: 0.5, y: 0.27, like: true },
    { item: 'mango-high-waist-straight-jeans', x: 0.36, y: 0.7, like: true },
    { item: 'mango-block-heel-ankle-boots', x: 0.38, y: 0.965, like: true },
  ] },
  { id: 'afterparty', size: [364, 1016], name: 'Afterparty', style: 'rnb', pins: [
    { item: 'mango-satin-lace', x: 0.5, y: 0.36 },
    { item: 'mango-flared-trousers', x: 0.3, y: 0.76, like: true },
    { item: 'aldo-olivie-heels', x: 0.42, y: 0.955, like: true },
  ] },
  { id: 'headliner', size: [307, 969], name: 'Headliner', style: 'rock', pins: [
    { item: 'mango-man-faux-leather-pockets', x: 0.22, y: 0.34 },
    { item: 'trendyol-mock-neck-sweater', x: 0.5, y: 0.25, like: true },
    { item: 'ms-smart-trousers-black', x: 0.4, y: 0.72, like: true },
    { item: 'mango-penny-loafers', x: 0.25, y: 0.975, like: true },
  ] },
  { id: 'soundcheck', size: [351, 1100], name: 'Soundcheck', style: 'kpop', pins: [
    { item: 'adidas-sst-baby-tee', x: 0.55, y: 0.26 },
    { item: 'adidas-hyperglam-pants', x: 0.6, y: 0.65, like: true },
    { item: 'adidas-taekwondo-mei', x: 0.3, y: 0.97, like: true },
  ] },
  { id: 'encore', size: [304, 1030], name: 'Encore', style: 'rock', pins: [
    { item: 'mango-corset-straps', x: 0.5, y: 0.29 },
    { item: 'mango-balloon-trousers', x: 0.45, y: 0.62, like: true },
    { item: 'aldo-adwelahar-sandals', x: 0.42, y: 0.975, like: true },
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

// Who the look is for: the piece it leads with decides.
export const genderOf = look => (outfit(look.pins[0].item)?.g === 'm' ? 'm' : 'f');

// The look's pieces, from the top down, numbered like their dots: { o, pin, like }.
export const piecesOf = look => look.pins.map((p, i) => ({ o: outfit(p.item), pin: i + 1, like: !!p.like })).filter(p => p.o);
// What the whole look comes to.
export const totalOf = look => piecesOf(look).reduce((n, p) => n + (p.o.price || 0), 0);

// The looks for a choice of who ('all', 'f' or 'm') and style ('all' or a key of STYLES).
export const looksFor = (g = 'all', style = 'all') => LOOKS.filter(l => (g === 'all' || genderOf(l) === g) && (style === 'all' || l.style === style));
// The styles that have a look for that choice of who, in the order of STYLES.
export const stylesFor = (g = 'all') => STYLES.filter(s => looksFor(g, s.id).length);
