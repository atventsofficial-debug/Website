// The checkout's "Show my name on my seat" row (index.html #sn-row): the name is the one typed
// once in Full name (its first word, js/seatname.js), shown live in a small pill with the
// fan's avatar and the category chosen. A tap on the pill opens the ten avatars; the first one
// comes from the email, so it stays the same. On by default; the fine print by the pay button
// says only the first name shows and it can be switched off in My Passes.
import { firstNameOf, avatarOf, avatarSrc, avatarNo, AVATARS } from './seatname.js';
import { $ } from './ui.js';

// What the fan chose on this visit: on or off, and an avatar picked by hand (0: from the email).
const pick = { on: true, avatar: 0, bound: false };

export const seatNameChoice = () => ({ show: pick.on, avatar: pick.avatar });
// The Instagram typed in the checkout (optional), saved on the seat once the pass is paid (fans.js).
export const igChoice = form => String(form?.ig?.value || '').trim();
export function resetSeatName() { pick.on = true; pick.avatar = 0; const sw = $('#sn-on'); if (sw) sw.checked = true; }

// The row as the form stands. `event`: the concert's title; `cat`: the category's name, or ''
// before one is chosen; `hidden`: an upgrade keeps the seat pass's own name.
export function paintSeatName(form, { event = '', cat = '', hidden = false } = {}) {
  const row = $('#sn-row');
  if (!row) return;
  bind(form);
  // The switch itself says on or off: the form repaints on its 'input' too, before 'change'.
  pick.on = $('#sn-on').checked;
  row.hidden = hidden;
  $('#sn-fine').hidden = hidden || !pick.on;
  if (hidden) return;
  row.classList.toggle('is-off', !pick.on);
  $('#sn-sub').textContent = event ? `Friends at ${event} see it in the 3D:` : 'Friends at the show see it in the 3D:';
  const name = firstNameOf(form.name.value);
  $('#sn-name').textContent = name || 'Your name';
  $('#sn-name').classList.toggle('is-empty', !name);
  $('#sn-cat').textContent = cat ? `· ${cat}` : '';
  const n = avatarNo(pick.avatar) || avatarOf(form.email.value);
  const img = $('#sn-av'), src = avatarSrc(n);
  if (img.getAttribute('src') !== src) img.src = src;
  $('#sn-prev').hidden = !pick.on;
  $('#sn-char').hidden = !pick.on;
  if (pick.on) openPicker(); else closePicker();
  $$pick().forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.av) === n)));
}

const $$pick = () => [...document.querySelectorAll('#sn-pick [data-av]')];

// The ten avatars load only when the picker first opens.
function openPicker() {
  const box = $('#sn-pick');
  if (!box.childElementCount) {
    box.innerHTML = Array.from({ length: AVATARS }, (_, i) => `<button type="button" class="sn-opt" data-av="${i + 1}" aria-label="Avatar ${i + 1}"><img src="${avatarSrc(i + 1)}" alt="" width="44" height="44" decoding="async"></button>`).join('');
  }
  box.hidden = false;
}
function closePicker() {
  const box = $('#sn-pick');
  if (box) box.hidden = true;
}

function bind(form) {
  if (pick.bound) return;
  pick.bound = true;
  const repaint = () => form.dispatchEvent(new CustomEvent('seatname', { bubbles: false }));
  $('#sn-on').addEventListener('change', e => { pick.on = e.target.checked; repaint(); });
  // The characters are always shown under the pill: a tap on the pill goes to them.
  $('#sn-pill').addEventListener('click', () => $('#sn-pick [aria-pressed="true"]')?.focus());
  $('#sn-pick').addEventListener('click', e => {
    const b = e.target.closest('[data-av]');
    if (!b) return;
    pick.avatar = avatarNo(Number(b.dataset.av));
    repaint();
  });
}
