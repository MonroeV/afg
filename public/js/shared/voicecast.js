// Out loud (since v1.53): whose voice everybody in town has, and which recording goes with what
// they've just said. The recordings are in sounds/people/<voice>/<clip>.m4a, made with VoiceStudio
// by tools/record-people.py; the browser plays them (voices.js). The server has nothing to do with
// it: it sends the same words as always, and a browser that can manage it looks for the recording.
//
// Nobody's name is recorded: "Hi Sam! Welcome to the Luxe Store!" is said as "Hi! Welcome to the
// Luxe Store!".

// Each voice (made up, nobody real), and its name in VoiceStudio.
export const VOICES = {
  w: 'Young Woman (Qwen ref)', m: 'Mom (Qwen ref)', g: 'Grandma (Qwen ref)', n: 'Narrator (Qwen ref)', t: 'Teen Girl (Qwen ref)', l: 'Little Girl (Qwen ref)',
  y: 'Young Man (Qwen ref)', d: 'Dad (Qwen ref)', p: 'Grandpa (Qwen ref)', b: 'British Gent (Qwen ref)', v: 'Deep Voice (Qwen ref)', o: 'Teen Boy (Qwen ref)', s: 'Sam (Qwen ref)',
};
// What anybody might say ("I love this song!") is only recorded in four voices: whose the rest borrow.
export const BASE = { w: 'w', m: 'w', g: 'w', n: 'w', t: 'w', l: 'l', y: 'y', d: 'y', p: 'y', b: 'y', v: 'y', o: 'y', s: 's' };

const CAST = { // (npcs.js ids)
  t: [-1, -91, -82, -84, -66, -42, -122], w: [-6, -19, -93, -222, -72, -71, -26, -15, -13, -9, -120], m: [-4, -28, -223, -69, -76, -79, -67, -44, -14, -124],
  n: [-97, -75, -80, -90, -86], g: [-73, -40], l: [-22, -23, -60, -62, -64], s: [-21, -61, -63, -65],
  y: [-5, -18, -20, -27, -221, -74], d: [-2, -94, -25, -89, -29, -43, -45, -12], p: [-24, -77, -16, -41, -11, -121], b: [-3, -87, -88],
  v: [-95, -98, -70, -7, -8, -123], o: [-96, -92, -68, -78, -81, -83, -85, -17, -10],
};
const BY_ID = new Map(Object.entries(CAST).flatMap(([v, ids]) => ids.map(id => [id, v])));
// The church's leaders (church.js LEADERS).
export const CHURCH_CAST = { bishop: 'd', sister: 'w', brother: 'y', organist: 'g', lopez: 'm', kim: 'o', hale: 'p' };

const LONG_HAIR = new Set(['ponytail', 'buns', 'long', 'bob', 'braids', 'pigtails', 'princess', 'topbun']);
// Anybody else (families, passengers, airport staff, builders): from how they look.
export function voiceOf(id, look = {}, small = false) {
  const known = BY_ID.get(id);
  if (known) return known;
  const she = LONG_HAIR.has(look.hair) || look.shirt === 'dress' || look.pants === 'skirt';
  return small ? (she ? 'l' : 's') : she ? 'w' : 'y';
}

const EMOJI = /\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200d|\ufe0f|\u20e3|[\u{e0020}-\u{e007f}]/gu;
export const noEmoji = text => text.replace(/[\d#*]\ufe0f?\u20e3/gu, ' ').replace(EMOJI, ' ').replace(/\s+/g, ' ').trim();
const words = text => noEmoji(text).normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// (Said a hundred ways, recorded once.)
const SAME = [[/^aww what a cute .+/, 'aww so cute'], [/^whos a good .+ you are$/, 'whos a good friend you are'], [/^hello little .+/, 'hello little one']];

// Lines with no words in them, that have something to say all the same (the airport, and the flight).
const bare = text => text.replace(/[\s….]/g, '');
export const SPOKEN = Object.fromEntries(Object.entries({
  '👋✈️': 'Hello! Come on over!', '🎫👍 ➡️ 🛂': "You've got your ticket! Passport control is next.", '🛂👉': 'Next stop, passport control!',
  '🎫❓ 👈': 'Not yet! Get your ticket at check-in first.', '🛂👍 ➡️ 🎒': 'All good! Security is next.', '🛂 🤔 ✅': 'Hmm, let me see... Yes, that is you! Go on through.',
  '🛂 Smile! 📸 ✅': 'Smile for the camera! Perfect. Go on through.', '🛂❓ 👈': 'Wait! Show your passport first, please.', '🎒👍 ➡️ 🚪': 'Your bag is fine! Off to the gate!',
  '🎒 ➡️ 📺👀': "Bag on the belt, please! Let's have a look inside.", '🎫❓': 'Where is your ticket? Go to check-in first!', '🛂❓': 'Show your passport first, please!', '🎒❓': 'Your bag needs to go through security first!',
  '🎫✅ ✈️ 🏝️': 'Thank you! Welcome aboard!', '🎫✅ ✈️ 🏠': 'Thank you! Welcome aboard!', '🛬👋': 'Hello, and welcome!', '👋😊': 'Hello there!',
  '👋😊 ✈️ 🏝️': 'Welcome aboard! Next stop, Paradise Island!', '👋😊 ✈️ 🏠': 'Welcome aboard! Next stop, home!', '💺🔒': 'Buckle up, please! Here we go!', '🍝🍔🍣❓': 'What would you like to eat?',
  '💺🔒 🛬 🏝️': "Seat belts on, please! We're landing on Paradise Island!", '💺🔒 🛬 🏠': "Seat belts on, please! We're nearly home!",
  ...Object.fromEntries(['🍝', '🍔', '🍣', '🥞', '🍕', '🥗'].map(i => [`${i} 😊`, 'Here you go! Enjoy your meal!'])),
  '🎫 🏝️ Have a great flight, !': 'Here is your ticket! Have a great flight!', '🎫 🏠 Have a great flight, !': 'Here is your ticket! Have a great flight!',
  '👷🏠🏰🏙️': 'What shall we build today, boss?',
}).map(([k, v]) => [bare(k), v]));

// A clip's name, from its words (punctuation, capitals and emoji make no difference).
export function clipOf(text) {
  let w = words(text);
  for (const [re, to] of SAME) if (re.test(w)) w = to;
  if (!w) return '';
  let h = 0x811c9dc5;
  for (let i = 0; i < w.length; i++) h = Math.imul(h ^ w.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36);
}

// The recording for these words in this voice, or null. has(file): is there one? names: the
// players' names, to leave out. No recording of all of it (something in it is different every
// time)? Then as many of its first sentences as there is one of: "Thank you! Enjoy your …".
export function findClip(has, voice, text, names = []) {
  for (const n of names) if (n) text = text.split(n).join(' ');
  text = SPOKEN[bare(text)] || text;
  let parts = text.match(/[^.!?…]+[.!?…]*/g) || [];
  parts = parts.filter(s => words(s));
  for (let k = parts.length; k > 0; k--) {
    const clip = clipOf(parts.slice(0, k).join(' '));
    for (const v of voice === BASE[voice] ? [voice] : [voice, BASE[voice]]) if (has(`${v}/${clip}`)) return `${v}/${clip}`;
  }
  return null;
}
