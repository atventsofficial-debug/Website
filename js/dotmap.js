// Top-down dot plan of a venue, drawn from the same seat data as the 3D (the concert page's
// 3D panel, the partner page's demos). Pure: no DOM, tested in test/dotmap.test.mjs.
//
// Its dots are a sample of the venue's seats, and laying out every seat of a big venue (38,500
// at GBK) held a phone's main thread for seconds on the concert page, for a picture of 1,400
// dots. So the build lays each template out once and writes its plan's shapes to
// assets/dots/<template>.json (scripts/dot-maps.mjs, dotGeom); the page fetches that small file
// and only paints the categories' colours (dotSvg). A show that moves seats between categories
// (`zone` in js/events.js) is drawn from its own seats, as before.

export const DOT_W = 400, DOT_H = 300;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// The plan's shapes: the stage or pitch (`focus`, markup), the dots of each category as one
// path each (`paths`), and the dot's radius (`r`). Depends only on the template's seats and
// stage, so it is the same for every show on that template.
export function dotGeom(v, seats = v.seats) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const s of seats) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); }
  const [fx, , fz] = v.focus;
  x0 = Math.min(x0, fx, v.show === 'end' ? -58 : fx); x1 = Math.max(x1, fx); z0 = Math.min(z0, fz); z1 = Math.max(z1, fz);
  const W = DOT_W, H = DOT_H, pad = 28;
  const k = Math.min((W - pad * 2) / (x1 - x0 || 1), (H - pad * 2) / (z1 - z0 || 1));
  const ox = (W - (x1 - x0) * k) / 2, oz = (H - (z1 - z0) * k) / 2;
  const px = x => (ox + (x - x0) * k).toFixed(1), pz = z => (oz + (z - z0) * k).toFixed(1);
  const step = Math.max(1, Math.round(seats.length / 1400));
  const r = Math.max(0.9, Math.min(2.4, k * 0.26));
  const paths = {};
  seats.forEach((s, i) => {
    if (i % step) return;
    paths[s.cat] = (paths[s.cat] || '') + `M${px(s.x)} ${pz(s.z)}h0`;
  });
  const rect = (x, z, w, h, rx, cls) => `<rect x="${(+px(x) - w * k / 2).toFixed(1)}" y="${(+pz(z) - h * k / 2).toFixed(1)}" width="${(w * k).toFixed(1)}" height="${(h * k).toFixed(1)}" rx="${rx}" class="${cls}"/>`;
  // Stadium concerts: the pitch in outline, the stage (sizes as in venues3d.js) in colour.
  const focus = v.show === 'round' ? `${rect(0, 0, 105, 68, 4, 'pitch')}<circle cx="${px(0)}" cy="${pz(0)}" r="${(9.8 * k).toFixed(1)}" class="focus"/>`
    : v.show === 'end' ? `${rect(0, 0, 105, 68, 4, 'pitch')}${rect(-48, 0, 16, 52, 2, 'focus')}`
      : v.court === 'tennis' ? rect(fx, fz, 23.77, 10.97, 1, 'focus')
      : v.ring === 'ropes' ? rect(fx, fz, 7.8, 7.8, 1, 'focus')
      : v.kind === 'combat' ? `<circle cx="${px(fx)}" cy="${pz(fz)}" r="${(4.5 * k).toFixed(1)}" class="focus"/>`
        : v.kind === 'stadium' ? rect(fx, fz, 105, 68, 4, 'focus')
          : v.kind === 'cinema' ? `<rect x="${(+px(fx) - 4.8 * k).toFixed(1)}" y="${(+pz(fz) - 2).toFixed(1)}" width="${(9.6 * k).toFixed(1)}" height="4" rx="2" class="focus"/>`
            : rect(fx, fz, 20, 9, 2, 'focus');
  return { focus, paths, r };
}

// The plan as an SVG. `byCat` colours each category as the 3D legend does (from `v.catById`);
// otherwise the plan is one colour.
export function dotSvg(g, v, { byCat = !!v.zoneColors } = {}) {
  const dot = `stroke-width="${(g.r * 2).toFixed(2)}" stroke-linecap="round"`;
  const paths = byCat
    ? Object.entries(g.paths).map(([cat, d]) => `<path d="${d}" stroke="${esc(v.catById[cat]?.color)}" ${dot}/>`).join('')
    : `<path class="free" d="${Object.values(g.paths).join('')}" ${dot}/>`;
  return `<svg class="tpl-map" viewBox="0 0 ${DOT_W} ${DOT_H}" aria-hidden="true">${g.focus}
    ${paths}</svg>`;
}

// The plan drawn from the seats themselves (a venue already laid out, or one with `zone`).
export const dotMap = (v, opts) => dotSvg(dotGeom(v), v, opts);

// Whether a show's venue (events.js getEvent) has its seats laid out already, so drawing
// from them costs nothing.
export const seatsBuilt = v => !Object.getOwnPropertyDescriptor(v, 'seats')?.get;

// Whether the build's plan of the template fits this show: not when it moves seats between
// categories.
export const usesTemplateDots = v => !v.meta?.zone;
