// What 3D Pass Plus adds depends on what the venue holds tonight (seatplus.js, viewer.js):
// - a concert: show mode (light sticks, the artist walking the stage), the setlist, eye height
//   and directions;
// - a match or a fight: match mode (the crowd on its feet or cheering, the athletes in play or
//   holding still, the house lights), eye height and directions; no light sticks, no setlist;
// - a film: eye height and directions.
export function plusKind(v) {
  if (!v) return 'concert';
  if (v.kind === 'cinema') return 'cinema';
  return v.kind === 'concert' || v.show ? 'concert' : 'sport';
}

// "show mode, the setlist, eye height and directions" for this venue.
export const plusList = v => ({
  concert: 'show mode, the setlist, eye height and directions',
  sport: 'match mode, eye height and directions',
  cinema: 'eye height and directions',
})[plusKind(v)];
