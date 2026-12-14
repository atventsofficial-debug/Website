// Writes js/seatcounts.js: how many seats each venue template has, and the lowest price its
// categories list. The home page and the partner page show the counts, and counting them by
// building every seat took a phone seconds (layouts.js seatCount). The home page and the
// concert list show the prices "from", and even laying a template out without its seats
// (layouts.js venueInfo) held a phone's first paint for about half a second (events.js minPrice). The build runs this before bundling, so a deploy always
// has the numbers of the layouts it ships; test/seatcounts.test.mjs checks the committed file.
import fs from 'node:fs';
import path from 'node:path';
import { VENUE_KEYS, getVenue } from '../js/layouts.js';

// The lowest category price of a template, or null when it lists none.
const fromPrice = v => {
  const known = v.categories.map(c => c.price).filter(p => p != null);
  return known.length ? Math.min(...known) : null;
};

export const seatCountsSource = () => {
  const lines = VENUE_KEYS.map(k => `  '${k}': ${getVenue(k).seats.length},`);
  const prices = VENUE_KEYS.map(k => `  '${k}': ${fromPrice(getVenue(k))},`);
  return `// Written by scripts/seat-counts.mjs (npm run build:site): do not edit by hand.\nexport const SEAT_COUNTS = {\n${lines.join('\n')}\n};\n\n// The lowest price each template's categories list (events.js minPrice), or null.\nexport const FROM_PRICES = {\n${prices.join('\n')}\n};\n`;
};

export function writeSeatCounts(root) {
  const file = path.join(root, 'js', 'seatcounts.js');
  const src = seatCountsSource();
  if (fs.readFileSync(file, 'utf8') !== src) fs.writeFileSync(file, src);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  writeSeatCounts(path.resolve(new URL('..', import.meta.url).pathname));
}
