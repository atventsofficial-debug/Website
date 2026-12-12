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
import { outfit } from './outfits.js';

export const LOOKS = [
  { id: 'backstage', size: [305, 969], name: 'Backstage', pins: [
    { item: 'hamlin-halbert-leather', x: 0.2, y: 0.3, like: true },
    { item: 'hm-regular-tee-black', x: 0.52, y: 0.25, like: true },
    { item: 'lacoste-grained-belt', x: 0.47, y: 0.435, like: true },
    { item: 'ms-smart-trousers-grey', x: 0.4, y: 0.68, like: true },
    { item: 'mango-penny-loafers', x: 0.2, y: 0.96, like: true },
  ] },
  { id: 'front-row', size: [270, 1100], name: 'Front Row', pins: [
    { item: 'adidas-satin-sst', x: 0.2, y: 0.3 },
    { item: 'adidas-3s-tube-top', x: 0.58, y: 0.26, like: true },
    { item: 'adidas-firebird-shorts', x: 0.62, y: 0.43, like: true },
    { item: 'adidas-trefoil-crew-socks', x: 0.55, y: 0.87, like: true },
    { item: 'adidas-handball-spezial', x: 0.72, y: 0.955, like: true },
  ] },
  { id: 'golden-circle', size: [294, 1055], name: 'Golden Circle', pins: [
    { item: 'gap-denim-corset', x: 0.55, y: 0.3 },
    { item: 'cottonon-barrel-jeans', x: 0.35, y: 0.7, like: true },
    { item: 'aldo-antonina-sandals', x: 0.6, y: 0.97, like: true },
  ] },
  { id: 'soundcheck', size: [351, 1100], name: 'Soundcheck', pins: [
    { item: 'adidas-sst-baby-tee', x: 0.55, y: 0.26 },
    { item: 'adidas-hyperglam-pants', x: 0.6, y: 0.65, like: true },
    { item: 'adidas-taekwondo-mei', x: 0.3, y: 0.97, like: true },
  ] },
  { id: 'encore', size: [304, 1030], name: 'Encore', pins: [
    { item: 'mango-corset-straps', x: 0.5, y: 0.29 },
    { item: 'mango-balloon-trousers', x: 0.45, y: 0.62, like: true },
    { item: 'aldo-adwelahar-sandals', x: 0.42, y: 0.975, like: true },
  ] },
  { id: 'afterparty', size: [364, 1016], name: 'Afterparty', pins: [
    { item: 'mango-satin-lace', x: 0.5, y: 0.36 },
    { item: 'mango-flared-trousers', x: 0.3, y: 0.76, like: true },
    { item: 'aldo-olivie-heels', x: 0.42, y: 0.955, like: true },
  ] },
];

export const photoOf = look => `assets/looks/${look.id}.webp`;

// Who the look is for: the piece it leads with decides.
export const genderOf = look => (outfit(look.pins[0].item)?.g === 'm' ? 'm' : 'f');

// The look's pieces, from the top down, numbered like their dots: { o, pin, like }.
export const piecesOf = look => look.pins.map((p, i) => ({ o: outfit(p.item), pin: i + 1, like: !!p.like })).filter(p => p.o);
