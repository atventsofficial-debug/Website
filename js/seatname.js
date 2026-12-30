// Name on your seat: the rules shared by the browser and the Worker (worker/seatnames.mjs).
//
// At checkout the fan's first name (the first word of the name on the order) goes on their
// seat in the 3D, with one of ten illustrated avatars, unless they switch it off. Other fans
// see only that first name, the avatar, the category and where the seat is: never the email,
// the full name or the order.

export const NAME_MAX = 14;
export const AVATARS = 10;

// Letters (any script), digits, spaces and . - ' @ only; no tags, quotes or emoji. Runs of
// spaces fold to one, and the result is cut to NAME_MAX characters, then trimmed.
export function cleanSeatName(s) {
  const clean = String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .'@-]/gu, '').replace(/\s+/g, ' ').trim();
  return [...clean].slice(0, NAME_MAX).join('').trim();
}

// The first word of a full name, as it shows on the seat ("Agus Pratama" -> "Agus").
export const firstNameOf = full => cleanSeatName(String(full ?? '').trim().split(/\s+/)[0] || '');

// The avatar a fan starts with: from their email, so the same fan gets the same one on every
// device until they pick another. 1 to AVATARS.
export function avatarOf(email) {
  let h = 2166136261;
  for (const ch of String(email ?? '').trim().toLowerCase()) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return (h % AVATARS) + 1;
}
export const avatarNo = n => (Number.isInteger(n) && n >= 1 && n <= AVATARS ? n : 0);
export const avatarSrc = n => `assets/avatars/a${avatarNo(n) || 1}.webp`;

// What the order carries from the checkout: show the name or not, and the avatar picked.
export function checkSeatName(v) {
  if (!v || typeof v !== 'object') return null;
  return { show: v.show !== false, avatar: avatarNo(Number(v.avatar)) };
}
