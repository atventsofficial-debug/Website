// Icons for the kinds of place round a venue (Directions): drawn in the badge in place of
// letters, in the list, on the place's card and on its pin on the map.
const P = {
  rail: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10.5h14M8.5 21 7 17M15.5 21l1.5-4"/><circle cx="9" cy="13.8" r=".6"/><circle cx="15" cy="13.8" r=".6"/>',
  bus: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 10.5h16M7.5 18v2.5M16.5 18v2.5"/><circle cx="8" cy="14.3" r=".6"/><circle cx="16" cy="14.3" r=".6"/>',
  parking: '<path d="M9.5 18V6h3.8a3.4 3.4 0 0 1 0 6.8H9.5"/>',
  wc: '<g fill="currentColor" stroke="none"><circle cx="6.8" cy="4.3" r="2"/><path d="M4.6 7.8h4.4a1 1 0 0 1 1 1v5.6H8.4V21H5.2v-6.6H3.6V8.8a1 1 0 0 1 1-1z"/><circle cx="17.2" cy="4.3" r="2"/><path d="M15.6 7.8h3.2l2.7 7.6h-2.5V21h-3.6v-5.6h-2.5z"/><rect x="11.35" y="3" width="1.3" height="18" rx=".6"/></g>',
  pray: '<path d="M12 3.5c-3.4 2-5.5 4.2-5.5 7.5h11c0-3.3-2.1-5.5-5.5-7.5zM12 1.8v1.7M5 11h14v10H5zM10 21v-3.5a2 2 0 0 1 4 0V21"/>',
  atm: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5h.01M17.5 14.5h.01"/>',
  gate: '<path d="M4 21V9l8-5.5L20 9v12"/><path d="M9 21v-6.5a3 3 0 0 1 6 0V21"/>',
  booth: '<path d="M4 9.5 6 4h12l2 5.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.5V20h13v-7.5M10.5 20v-4h3v4"/>',
  freebie: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5.5 12v8.5h13V12M12 8v12.5M12 8c-1.2-2.8-4.8-3.6-4.8-1.4C7.2 8 10 8 12 8zM12 8c1.2-2.8 4.8-3.6 4.8-1.4C16.8 8 14 8 12 8z"/>',
  ticket: '<path d="M3 8.5V6.5a1.5 1.5 0 0 1 1.5-1.5h15A1.5 1.5 0 0 1 21 6.5v2a3.5 3.5 0 0 0 0 7v2a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-2a3.5 3.5 0 0 0 0-7z"/><path d="M14.5 5.5v2M14.5 11v2M14.5 16.5v2"/>',
  plaza: '<circle cx="8" cy="7" r="2.6"/><circle cx="16.5" cy="7.5" r="2.2"/><path d="M3 20v-2.5A5 5 0 0 1 8 12.5a5 5 0 0 1 5 5V20M14 12.9a4.3 4.3 0 0 1 7 3.4V20"/>',
  door: '<path d="M4 21h16M6.5 21V4.5A1.5 1.5 0 0 1 8 3h8a1.5 1.5 0 0 1 1.5 1.5V21"/><path d="M14 12.5h.01"/>',
  medic: '<path d="M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6z"/>',
  water: '<path d="M10 2.5h4M10.5 2.5v3.2L8 9.2v11a1.3 1.3 0 0 0 1.3 1.3h5.4a1.3 1.3 0 0 0 1.3-1.3v-11l-2.5-3.5V2.5"/><path d="M8 13.5h8"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6h.01"/>',
  locker: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 12h14M10 7.5h4M10 16.5h4"/>',
  merch: '<path d="M5 8h14l-1.2 12.5H6.2z"/><path d="M9 10.5V6.8a3 3 0 0 1 6 0v3.7"/>',
  sponsor: '<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8-9 9z"/><circle cx="8.2" cy="8.2" r="1.4"/>',
  photo: '<path d="M4 7.5h3.2L8.8 5h6.4l1.6 2.5H20a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.4"/>',
  food: '<path d="M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3M17.5 21V3c-2.3 1.3-3.6 4-3.6 7.6V13h3.6"/>',
};
const OF = { mrt: 'rail', krl: 'rail', lrt: 'rail', tj: 'bus', bus: 'bus', parking: 'parking', wc: 'wc', pray: 'pray', atm: 'atm', gate: 'gate', booth: 'booth', freebie: 'freebie', ticket: 'ticket', plaza: 'plaza', door: 'door', medic: 'medic', water: 'water', info: 'info', locker: 'locker', merch: 'merch', sponsor: 'sponsor', photo: 'photo', food: 'food' };
// The icon's SVG for a kind, or '' for a kind without one (the letters stay).
export const kindIcon = kind => (OF[kind] ? `<svg class="kind-ic" viewBox="0 0 24 24" aria-hidden="true">${P[OF[kind]]}</svg>` : '');
