// The looks on the try-on runway (js/tryon.js). Each look is a real person from the shop's own
// photo of a piece in the catalog (js/outfits.js), wearing it, cut out of the photo's background
// (BiRefNet) and saved as assets/looks/<id>.webp (`size`, in pixels). A pin marks the piece on the photo, at x and y
// as fractions of the picture's width and height. The look's other pieces (`with`) are not in
// the photo: they are what we would wear with it from the catalog, and the page says so.
//
// Only pieces whose shop has a full-length photo of a person wearing them (head to feet, on a
// plain background) can lead a look.
//
// `turn`: the shop's own photos of the same person in the same look from the other sides
// (front, side, back), for Turn around. The shops shoot those from the thigh up, so they are cut
// out at that framing, lined up on one canvas (`size`, in pixels) and saved as
// assets/looks/turn/<id>-<side>.webp. A look whose shop has no back photo has no `turn`.
import { outfit } from './outfits.js';

export const LOOKS = [
  { id: 'backstage', size: [305, 969], name: 'Backstage', pins: [{ item: 'mango-quilted-leather', x: 0.3, y: 0.3 }], with: ['cardinal-oversize-black', 'boss-derrel-cap'], turn: { size: [552, 1059], sides: ['front', 'side', 'back'] } },
  { id: 'front-row', size: [270, 1100], name: 'Front Row', pins: [{ item: 'adidas-satin-sst', x: 0.3, y: 0.22 }], with: ['deus-box-baby-tee', 'newera-dodgers-9seventy'], turn: { size: [547, 1100], sides: ['front', 'back'] } },
  { id: 'golden-circle', size: [294, 1055], name: 'Golden Circle', pins: [{ item: 'gap-denim-corset', x: 0.48, y: 0.24 }], with: ['levis-trucker-women', 'tommy-script-bucket'], turn: { size: [549, 1091], sides: ['front', 'back'] } },
  { id: 'soundcheck', size: [351, 1100], name: 'Soundcheck', pins: [{ item: 'adidas-sst-baby-tee', x: 0.5, y: 0.2 }], with: ['mlb-yankees-varsity', 'on-merino-beanie'], turn: { size: [499, 1100], sides: ['front', 'back'] } },
  { id: 'encore', size: [304, 1030], name: 'Encore', pins: [{ item: 'mango-corset-straps', x: 0.5, y: 0.25 }], with: ['mango-frogging-crop', 'newera-yankees-red'], turn: { size: [438, 1100], sides: ['front', 'back'] } },
  { id: 'afterparty', size: [364, 1016], name: 'Afterparty', pins: [{ item: 'mango-satin-lace', x: 0.5, y: 0.3 }], with: ['levis-relaxed-trucker-light', 'newera-yankees-camel'], turn: { size: [671, 1100], sides: ['front', 'back'] } },
];

export const photoOf = look => `assets/looks/${look.id}.webp`;
export const turnOf = (look, side) => `assets/looks/turn/${look.id}-${side}.webp`;

// Who the look is for: the piece it leads with decides (a piece for both counts as women's
// only when it leads a woman's look, so its suggestions are hers).
export const genderOf = look => (outfit(look.pins[0].item)?.g === 'm' ? 'm' : 'f');

// The look's pieces, in order: the ones in the photo (numbered like their pins), then the ones
// that go with them. { o, pin } where pin is the number on the photo, or 0.
export const piecesOf = look => [
  ...look.pins.map((p, i) => ({ o: outfit(p.item), pin: i + 1 })),
  ...(look.with || []).map(id => ({ o: outfit(id), pin: 0 })),
].filter(p => p.o);
