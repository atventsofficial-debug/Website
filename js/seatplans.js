// Seat plans drawn from the promoter's own plan, shown on the concert page in place of the dot
// plan (pages.js dotMap) when a show has one. Each is redrawn as an SVG over the promoter's
// image, in the shape and order the promoter gives, with the categories in the site's colours
// so the plan matches the price list beside it.
//
// evt-nflying-jakarta: Karalas Live, the LAYOUT image on nflyingjakarta2027.com (Loket),
// 1440x800, redrawn at December 2026.
export const PROMO_PLANS = {
  'evt-nflying-jakarta': `<svg class="tpl-map promo-map" viewBox="205 130 776 582" role="img" aria-label="Seat plan from the promoter, Karalas Live">
<defs><filter id="pp-dk-nflying"><feColorMatrix type="matrix" values=".62 0 0 0 0  0 .62 0 0 0  0 0 .62 0 0  0 0 0 1 0"/></filter></defs>
<rect x="407" y="287" width="372" height="48" rx="5" fill="#141416"/>
<rect x="407" y="278" width="372" height="48" rx="5" fill="#3a3a40"/>
<text x="593" y="309" class="lb stage">STAGE</text>
<g class="blk" data-cat="cockpita"><polygon points="428.0,356.0 583.0,356.0 583.0,424.0 415.0,424.0" fill="#4aa6e6" filter="url(#pp-dk-nflying)"/><polygon points="428.0,347.0 583.0,347.0 583.0,415.0 415.0,415.0" fill="#4aa6e6"><title>Cockpit A</title></polygon></g>
<g class="blk" data-cat="runwaya"><polygon points="415.0,424.0 583.0,424.0 583.0,493.0 540.0,493.0 540.0,531.0 392.0,531.0" fill="#ef7a3a" filter="url(#pp-dk-nflying)"/><polygon points="415.0,415.0 583.0,415.0 583.0,484.0 540.0,484.0 540.0,522.0 392.0,522.0" fill="#ef7a3a"><title>Runway A</title></polygon></g>
<g class="blk" data-cat="cloud9a"><polygon points="366.0,363.0 408.0,350.0 377.0,530.0 324.0,520.0" fill="#4fbf3a" filter="url(#pp-dk-nflying)"/><polygon points="366.0,354.0 408.0,341.0 377.0,521.0 324.0,511.0" fill="#4fbf3a"><title>Cloud 9 A</title></polygon></g>
<g class="blk" data-cat="skylinea"><polygon points="314.0,380.0 354.0,366.0 322.0,517.0 274.0,509.0" fill="#f2cf3a" filter="url(#pp-dk-nflying)"/><polygon points="314.0,371.0 354.0,357.0 322.0,508.0 274.0,500.0" fill="#f2cf3a"><title>Skyline A</title></polygon></g>
<g class="blk" data-cat="horizona"><polygon points="263.0,401.0 304.0,386.0 270.0,506.0 226.0,495.0" fill="#c9cbd0" filter="url(#pp-dk-nflying)"/><polygon points="263.0,392.0 304.0,377.0 270.0,497.0 226.0,486.0" fill="#c9cbd0"><title>Horizon A</title></polygon></g>
<g class="blk" data-cat="cockpitb"><polygon points="758.0,356.0 603.0,356.0 603.0,424.0 771.0,424.0" fill="#4aa6e6" filter="url(#pp-dk-nflying)"/><polygon points="758.0,347.0 603.0,347.0 603.0,415.0 771.0,415.0" fill="#4aa6e6"><title>Cockpit B</title></polygon></g>
<g class="blk" data-cat="runwayb"><polygon points="771.0,424.0 603.0,424.0 603.0,493.0 646.0,493.0 646.0,531.0 794.0,531.0" fill="#ef7a3a" filter="url(#pp-dk-nflying)"/><polygon points="771.0,415.0 603.0,415.0 603.0,484.0 646.0,484.0 646.0,522.0 794.0,522.0" fill="#ef7a3a"><title>Runway B</title></polygon></g>
<g class="blk" data-cat="cloud9b"><polygon points="820.0,363.0 778.0,350.0 809.0,530.0 862.0,520.0" fill="#4fbf3a" filter="url(#pp-dk-nflying)"/><polygon points="820.0,354.0 778.0,341.0 809.0,521.0 862.0,511.0" fill="#4fbf3a"><title>Cloud 9 B</title></polygon></g>
<g class="blk" data-cat="skylineb"><polygon points="872.0,380.0 832.0,366.0 864.0,517.0 912.0,509.0" fill="#f2cf3a" filter="url(#pp-dk-nflying)"/><polygon points="872.0,371.0 832.0,357.0 864.0,508.0 912.0,500.0" fill="#f2cf3a"><title>Skyline B</title></polygon></g>
<g class="blk" data-cat="horizonb"><polygon points="923.0,401.0 882.0,386.0 916.0,506.0 960.0,495.0" fill="#c9cbd0" filter="url(#pp-dk-nflying)"/><polygon points="923.0,392.0 882.0,377.0 916.0,497.0 960.0,486.0" fill="#c9cbd0"><title>Horizon B</title></polygon></g>
<rect x="589" y="345" width="8" height="140" fill="#2a2a2e"/>
<rect x="543" y="493" width="100" height="62" rx="4" fill="#141416"/>
<rect x="543" y="484" width="100" height="62" rx="4" fill="#3a3a40"/>
<text x="593" y="519" class="lb sm" fill="#bdbdc4">FOH</text>
<g transform="translate(502.2,383.0) rotate(0.0)"><text class="lb" y="-2">COCKPIT A</text><text class="lb sub" y="11">(STANDING)</text></g>
<g transform="translate(493.2,455.5) rotate(0.0)"><text class="lb" y="-2">RUNWAY A</text><text class="lb sub" y="11">(STANDING)</text></g>
<g transform="translate(368.8,431.8) rotate(-79.2)"><text class="lb" y="4">CLOUD 9 A</text></g>
<g transform="translate(316.0,434.0) rotate(-79.2)"><text class="lb" y="4">SKYLINE A</text></g>
<g transform="translate(265.8,438.0) rotate(-79.2)"><text class="lb" y="4">HORIZON A</text></g>
<g transform="translate(683.8,383.0) rotate(0.0)"><text class="lb" y="-2">COCKPIT B</text><text class="lb sub" y="11">(STANDING)</text></g>
<g transform="translate(692.8,455.5) rotate(0.0)"><text class="lb" y="-2">RUNWAY B</text><text class="lb sub" y="11">(STANDING)</text></g>
<g transform="translate(817.2,431.8) rotate(79.2)"><text class="lb" y="4">CLOUD 9 B</text></g>
<g transform="translate(870.0,434.0) rotate(79.2)"><text class="lb" y="4">SKYLINE B</text></g>
<g transform="translate(920.2,438.0) rotate(79.2)"><text class="lb" y="4">HORIZON B</text></g>
<style>.promo-map .lb{font-family:Inter,system-ui,sans-serif;font-weight:800;font-size:15px;fill:#fff;text-anchor:middle;letter-spacing:.04em;paint-order:stroke;stroke:rgba(0,0,0,.28);stroke-width:2px}.promo-map .lb.sub{font-size:8px;font-weight:700;letter-spacing:.08em;stroke-width:1.2px}.promo-map .lb.sm{font-size:11px;fill:#bdbdc4;stroke:none}.promo-map .lb.stage{font-size:20px;stroke:none}.promo-map .blk polygon{stroke:rgba(0,0,0,.18);stroke-width:.6}</style>
</svg>`,
};

export const promoPlan = eventId => PROMO_PLANS[eventId] || null;
