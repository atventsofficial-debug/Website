// Writes the venue templates' dot plans (js/dotmap.js dotGeom) to <out>/assets/dots/<template>.json,
// so the concert page and the partner page draw a plan without laying out every seat on the
// visitor's phone (js/pages.js dotMap, fillDots). Run by the build (scripts/build-site.mjs) into
// site/; the files are not kept in the repository, so they always match the layouts shipped.
import fs from 'node:fs';
import path from 'node:path';
import { VENUE_KEYS, getVenue } from '../js/layouts.js';
import { dotGeom } from '../js/dotmap.js';

export function writeDotMaps(out) {
  const dir = path.join(out, 'assets', 'dots');
  fs.mkdirSync(dir, { recursive: true });
  for (const k of VENUE_KEYS) fs.writeFileSync(path.join(dir, `${k}.json`), JSON.stringify(dotGeom(getVenue(k))));
}
