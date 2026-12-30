// Admin Atvents: the official account in the live chat (worker/chat.mjs), which keeps a
// concert's room going. It says hello to each fan who comes in, asks the room a question when
// it has gone quiet (where are you sitting, which song you are waiting for, the days left to
// the show), and answers a few things fans ask: the date and venue, and a hello back.
//
// It always speaks as itself. Its messages carry `admin: true`, which only the room can set
// (a fan's message is built from their ticket), and the page shows them with an Admin badge.
// It never speaks as a fan and never claims a purchase, a seat or a number it does not have:
// what it says comes from the concert (worker/catalog.json, through the Worker), the fan's
// own ticket, and how many fans the room really has online.
//
// Pure, with no clock or randomness of its own, so the tests can run it in Node.
import { line } from '../js/order.js';

export const ADMIN_NAME = 'Admin Atvents';
// The room asks something after QUIET_MS without a word. Each question nobody answers
// doubles the wait, up to MAX_QUIET; a fan's message starts it again from QUIET_MS.
export const QUIET_MS = 90 * 1000, MAX_QUIET = 20 * 6e4;
// At most one answer to the fans every REPLY_GAP, however busy the room.
export const REPLY_GAP = 20 * 1000;
const DAY = 864e5, JAKARTA = 7 * 36e5;

// A name a fan cannot take in the chat: nobody may pass as the team.
const RESERVED = /admin|atvents|moderator|\bmod\b|official|resmi/i;
export const reservedName = v => RESERVED.test(line(v));

// A message from the admin, the shape the room sends (no category or seat).
export const botMsg = (text, now, k = '') => ({ k: k || `a${now.toString(36)}`, name: ADMIN_NAME, admin: true, text, at: now });

// The show as the room keeps it: { title, when, venue, start, cats: { id: name } }.
export function showOf(e) {
  if (!e || typeof e !== 'object') return null;
  const s = v => (typeof v === 'string' ? v.slice(0, 120) : '');
  const cats = {};
  for (const [id, name] of Object.entries(e.cats || {}).slice(0, 40)) if (typeof name === 'string') cats[String(id).slice(0, 40)] = name.slice(0, 60);
  return { title: s(e.title), when: s(e.when), venue: s(e.venue), start: Number(e.start) || 0, cats };
}
const catName = (show, cat) => show?.cats?.[cat] || '';

// Whole days from today to the show's day, in Jakarta.
export function daysTo(show, now) {
  if (!show?.start) return null;
  const day = t => Math.floor((t + JAKARTA) / DAY);
  return day(show.start) - day(now);
}

// ---------------------------------------------------------------- hello

// Only the fan who just came in sees this.
export function welcomeText(show, who) {
  const name = line(who?.name) || 'kamu', c = catName(show, who?.cat);
  const where = c ? ` Kamu di ${c} ya? Sapa yang lain, siapa tahu ada yang duduk dekat kamu 🙌` : ' Sapa yang lain dan cerita kamu duduk di mana 🙌';
  return show?.title ? `Hai ${name}! 👋 Selamat datang di live chat ${show.title}.${where}` : `Hai ${name}! 👋 Selamat datang di live chat.${where}`;
}

// ---------------------------------------------------------------- when the room is quiet

function countdown(show, now) {
  const d = daysTo(show, now);
  if (d === null || !show.title) return '';
  if (d > 1) return `H-${d} menuju ${show.title}! Siapa yang udah nggak sabar? 🙌`;
  if (d === 1) return `Besok ${show.title}! Udah siap semua? Tiket, outfit, power bank 🔋`;
  if (d === 0) return `Hari ini ${show.title}! Cek jam open gate dari promotor ya, see you${show.venue ? ` di ${show.venue}` : ''} 🎉`;
  return `Gimana ${show.title} kemarin? Ceritain momen favorit kalian dong ✨`;
}

const PROMPTS = [
  () => 'Absen dulu dong! Kalian duduk di mana? Tulis kategori dan section kalian 👇',
  (show, now) => countdown(show, now),
  show => (show?.title ? `Lagu apa yang paling kalian tunggu di ${show.title}? 🎶` : 'Lagu apa yang paling kalian tunggu? 🎶'),
  () => 'Berangkat dari kota mana nih? Ada yang jauh-jauh dari luar kota? 🚗✈️',
  (show, now, online) => (online >= 3 ? `Lagi ada ${online} fans online di chat ini. Sapa satu sama lain dong 👋` : ''),
  () => 'Udah siapin outfit buat nanti? Spill dong 👗🧢',
  () => 'Tips dari Admin: tap kursi lain di 3D buat bandingin view-nya dengan kursi kalian 👀',
  () => 'Siapa yang nonton bareng temen, siapa yang solo? Yang solo, cari barengan di sini aja 🤝',
  () => 'Pertama kali nonton live, atau udah langganan? 😆',
  () => 'Udah lihat view dari kursi kalian di 3D? Panggungnya kelihatan jelas? 🏟️',
];
export const PROMPT_COUNT = PROMPTS.length;

// The question for turn i: the next one with something to say.
export function nudgeText(show, i, now, online = 0) {
  for (let j = 0; j < PROMPTS.length; j++) {
    const t = PROMPTS[(i + j) % PROMPTS.length](show, now, online);
    if (t) return { text: t, next: i + j + 1 };
  }
  return { text: '', next: i + 1 };
}

// When the room asks next: QUIET_MS after the last word, longer for each question in a row
// that nobody answered.
export function nextNudgeAt(bot) {
  const last = Math.max(bot.lastHuman || 0, bot.lastBot || 0, bot.since || 0);
  return last + Math.min(MAX_QUIET, QUIET_MS * 2 ** Math.max(0, (bot.streak || 0) - 1));
}

// ---------------------------------------------------------------- answers

const ASKS_ADMIN = /(^|[^\p{L}])(admin|min)([^\p{L}]|$)/iu;
const ASKS_WHEN = /\b(kapan|tanggal|tgl|jam berapa|jamnya|open gate|opengate|mulai jam|when)\b/i;
const ASKS_WHERE = /\b(dimana|di mana|lokasi|venue|tempatnya|where)\b.*\?|\?.*\b(lokasi|venue)\b/i;
const SAYS_SEAT = /\b(duduk|kursi|seat|kategori|cat ?\d|festival|tribun|section|row|baris|vip)\b/i;
const SAYS_HI = /^(halo+|hai+|hi+|hello+|hallo+|hey+|helo+|hola|permisi|pagi|siang|sore|malam)\b/i;

// What the admin answers to a fan's message, or '' to stay quiet.
export function replyTo(msg, show) {
  const t = line(msg?.text), name = line(msg?.name) || 'kak';
  if (!t || msg?.admin) return '';
  const c = catName(show, msg.cat);
  if (ASKS_WHEN.test(t) && show?.title && show.when) {
    return `${show.title}: ${show.when}${show.venue ? ` di ${show.venue}` : ''}. Jam open gate ikuti info resmi promotor ya, ${name} 🙏`;
  }
  if (ASKS_WHERE.test(t) && show?.venue) return `${show.title ? `${show.title} di ` : 'Venuenya di '}${show.venue}, ${name} 📍`;
  if (ASKS_ADMIN.test(t)) return `Halo ${name}! 👋 Admin di sini. Ada pertanyaan soal pass atau pembayaran? Tulis ke halo@atvents.com ya.`;
  if (SAYS_SEAT.test(t) && c) return `Asik, ${name} di ${c} 🙌 Siapa lagi yang di ${c}?`;
  if (SAYS_HI.test(t)) return c ? `Hai ${name}! 👋 Selamat gabung. Ada yang di ${c} juga?` : `Hai ${name}! 👋 Selamat gabung.`;
  return '';
}
