// Character customization options, shared by the server (to validate) and the browser.

export const LOOK_OPTIONS = {
  // (Since v1.13: lots more to buy round town. See WEAR below.)
  face: ['smile', 'grin', 'cool', 'wink', 'surprised', 'silly', 'sleepy', 'cat', 'robot', 'starry', 'glasses', 'mask', 'hearteyes', 'clown'],
  hair: ['none', 'short', 'spiky', 'long', 'ponytail', 'mohawk', 'afro', 'buns', 'curly', 'pigtails', 'braids', 'topbun', 'flattop', 'fauxhawk', 'princess', 'rainbow', 'galaxy', 'bob', 'pixie', 'locs', 'bowlcut', 'sidepart', 'mullet', 'unicorn', 'flame'],
  hat: ['none', 'cap', 'beanie', 'tophat', 'crown', 'cowboy', 'party', 'wizard', 'viking', 'straw', 'pirate', 'chef', 'bunnyears', 'dino', 'catears', 'halo', 'antlers', 'beret', 'tiara', 'headband', 'visor', 'sombrero', 'propeller', 'flowercrown'],
  shirt: ['tshirt', 'striped', 'hoodie', 'jacket', 'tank', 'jersey', 'dress', 'tuxedo', 'gown', 'hawaiian', 'sweater', 'superhero', 'spacesuit', 'track', 'raincoat'],
  pants: ['jeans', 'shorts', 'skirt', 'sweatpants', 'leggings', 'cargo', 'tutu', 'overalls'],
  extra: ['none', 'backpack', 'cape', 'wings', 'scarf', 'necklace', 'dinotail', 'medal', 'guitar', 'teddy'],
  pet: ['none', 'dog', 'cat', 'bunny', 'pig', 'dragon'],
  petHat: ['none', 'party', 'crown', 'bow', 'shades', 'cape'], // (from the Pet Shop: see shared/tricks.js)
};

export const LOOK_COLORS = ['skin', 'eyes', 'hairColor', 'hatColor', 'shirtColor', 'shirtColor2', 'pantsColor', 'shoesColor', 'extraColor', 'petColor'];

export const OPTION_LABELS = {
  smile: 'Smile', grin: 'Big Grin', cool: 'Sunglasses', wink: 'Wink', surprised: 'Surprised',
  silly: 'Silly', sleepy: 'Sleepy', cat: 'Kitty', robot: 'Robot', starry: 'Star Eyes',
  none: 'None', short: 'Short', spiky: 'Spiky', long: 'Long', ponytail: 'Ponytail',
  mohawk: 'Mohawk', afro: 'Afro', buns: 'Space Buns',
  curly: 'Curly', pigtails: 'Pigtails', braids: 'Braids', topbun: 'Top Bun', flattop: 'Flat Top', fauxhawk: 'Faux-hawk',
  princess: 'Princess Waves', rainbow: 'Rainbow Spikes', galaxy: 'Galaxy Hair',
  cap: 'Cap', beanie: 'Beanie', tophat: 'Top Hat', crown: 'Crown', cowboy: 'Cowboy',
  party: 'Party Hat', wizard: 'Wizard', viking: 'Viking', straw: 'Straw Hat', pirate: 'Pirate Hat', chef: 'Chef\'s Hat', bunnyears: 'Bunny Ears',
  tshirt: 'T-Shirt', striped: 'Stripes', hoodie: 'Hoodie', jacket: 'Jacket', tank: 'Tank Top',
  jersey: 'Sports Jersey', dress: 'Dress',
  jeans: 'Jeans', shorts: 'Shorts', skirt: 'Skirt', sweatpants: 'Sweatpants',
  backpack: 'Backpack', cape: 'Super Cape', wings: 'Wings',
  glasses: 'Glasses', mask: 'Hero Mask', hearteyes: 'Heart Eyes', clown: 'Clown Nose',
  bob: 'Bob', pixie: 'Pixie Cut', locs: 'Locs', bowlcut: 'Bowl Cut', sidepart: 'Side Part', mullet: 'Mullet', unicorn: 'Unicorn Mane', flame: 'Flame Hair',
  dino: 'Dino Hood', catears: 'Cat Ears', halo: 'Halo', antlers: 'Antlers', beret: 'Beret', tiara: 'Tiara', headband: 'Sweatband',
  visor: 'Sun Visor', sombrero: 'Sombrero', propeller: 'Propeller Cap', flowercrown: 'Flower Crown',
  tuxedo: 'Tuxedo', gown: 'Ball Gown', hawaiian: 'Hawaiian Shirt', sweater: 'Cozy Sweater', superhero: 'Super Suit', spacesuit: 'Space Suit',
  track: 'Track Jacket', raincoat: 'Raincoat',
  leggings: 'Rainbow Leggings', cargo: 'Cargo Pants', tutu: 'Tutu', overalls: 'Overalls',
  scarf: 'Cozy Scarf', necklace: 'Pearl Necklace', dinotail: 'Dino Tail', medal: 'Gold Medal', guitar: 'Guitar', teddy: 'Teddy Bear',
  dog: 'Puppy', bunny: 'Bunny', pig: 'Piglet', dragon: 'Baby Dragon', // (the cat pet shares the 'Kitty' label)
};

// Premium hairdos: from Stella at Snip & Style (the hair salon), and only for those who've bought
// them (the server checks: see ownLook in game.js). style: price.
export const PREMIUM_HAIR = { curly: 8, pigtails: 8, braids: 10, topbun: 10, flattop: 12, fauxhawk: 12, princess: 15, rainbow: 25, galaxy: 30, bob: 10, pixie: 8, locs: 14, bowlcut: 8, sidepart: 8, mullet: 12, unicorn: 30, flame: 28 };
export const hairItem = style => `hair_${style}`;
// Costume hats: from Mimi at Costume Corner (in the mall), only for those who've bought them.
export const PREMIUM_HATS = { pirate: 12, chef: 10, bunnyears: 15, dino: 18, catears: 12, halo: 20, antlers: 14 };
export const costumeItem = style => `costume_${style}`;
export const HAIR_ICONS = { curly: '🌀', pigtails: '🎈', braids: '🥨', topbun: '🧅', flattop: '🟫', fauxhawk: '🔥', princess: '👸', rainbow: '🌈', galaxy: '🌌', bob: '💁', pixie: '🧚', locs: '🌴', bowlcut: '🥣', sidepart: '💼', mullet: '🎸', unicorn: '🦄', flame: '🔥' };

// Everything else to wear that's bought (since v1.13), and where: option -> style -> [price,
// store, icon]. Trendy Threads is the clothes shop upstairs at the mall (Bella: mall.js); the
// others are the stores round town that it makes sense for (see STORES in blocks.js). Only for
// those who've bought them (ownLook in game.js).
export const WEAR = {
  face: { glasses: [6, 'threads', '👓'], mask: [10, 'costume', '🦸'], hearteyes: [8, 'candy', '😍'], clown: [6, 'funland', '🤡'] },
  hat: { beret: [12, 'threads', '🎨'], tiara: [25, 'threads', '👑'], headband: [6, 'sports', '🎽'], visor: [8, 'sports', '🧢'], sombrero: [12, 'fiesta', '🪅'], propeller: [10, 'funland', '🚁'], flowercrown: [10, 'garden', '🌸'] },
  shirt: { tuxedo: [20, 'threads', '🤵'], gown: [25, 'threads', '👗'], hawaiian: [12, 'threads', '🌺'], sweater: [10, 'threads', '🧶'], superhero: [18, 'costume', '🦸'], spacesuit: [20, 'costume', '👨‍🚀'], track: [14, 'sports', '🏃'], raincoat: [10, 'garden', '☔'] },
  pants: { leggings: [12, 'threads', '🌈'], cargo: [8, 'sports', '👖'], tutu: [10, 'costume', '🩰'], overalls: [10, 'farm', '👨‍🌾'] },
  extra: { scarf: [8, 'threads', '🧣'], necklace: [15, 'threads', '📿'], dinotail: [14, 'costume', '🦖'], medal: [10, 'sports', '🥇'], guitar: [18, 'toys', '🎸'], teddy: [12, 'toys', '🧸'] },
};
export const wearItem = (option, style) => `wear_${option}_${style}`;
// (Pictures for the costume hats, in the stores.)
export const WEAR_ICONS = { pirate: '🏴‍☠️', chef: '👨‍🍳', bunnyears: '🐰', dino: '🦕', catears: '🐱', halo: '😇', antlers: '🦌', ...Object.fromEntries(Object.values(WEAR).flatMap(o => Object.entries(o).map(([s, w]) => [s, w[2]]))) };

// Anything bought to wear: what you'd buy for it ({ item, price, store }), or null if it's free.
export function premiumOf(option, style) {
  if (option === 'hair' && PREMIUM_HAIR[style]) return { item: hairItem(style), price: PREMIUM_HAIR[style], store: 'salon' };
  if (option === 'hat' && PREMIUM_HATS[style]) return { item: costumeItem(style), price: PREMIUM_HATS[style], store: 'costume' };
  const w = WEAR[option]?.[style];
  return w ? { item: wearItem(option, style), price: w[0], store: w[1] } : null;
}

// A look with only what this player owns (anything else back to everyday things).
export function ownedOnly(look, owned) {
  const has = new Set(owned || []);
  const plain = { face: 'smile', hair: 'short', hat: 'none', shirt: 'tshirt', pants: 'jeans', extra: 'none' };
  for (const option of Object.keys(plain)) {
    const p = premiumOf(option, look[option]);
    if (p && !has.has(p.item)) look[option] = plain[option];
  }
  return look;
}

export const SKIN_TONES = ['#ffe0c4', '#f5c9a0', '#e8b088', '#d39a6a', '#b07548', '#8d5a34', '#6b4226', '#4a2c18', '#7fd17a', '#8fb8ff'];

export const PALETTE = [
  '#e53935', '#ff7043', '#ffb300', '#fdd835', '#7cb342', '#2e7d32', '#26c6da', '#1e88e5',
  '#3949ab', '#8e24aa', '#ec407a', '#f8bbd0', '#ffffff', '#9e9e9e', '#424242', '#111111',
  '#6d4c41', '#d7a86e',
];

export const HAIR_COLORS = ['#1b1209', '#3b2314', '#6b3e1f', '#a0632b', '#d9a441', '#f3d98b', '#c23b22', '#e8e8e8', '#ff5fa2', '#4fc3f7', '#7c4dff', '#66bb6a'];

export const DEFAULT_LOOK = {
  face: 'smile', hair: 'short', hat: 'none', shirt: 'tshirt', pants: 'jeans', extra: 'none', pet: 'none', petHat: 'none',
  skin: '#f5c9a0', eyes: '#3b2314', hairColor: '#3b2314', hatColor: '#e53935',
  shirtColor: '#1e88e5', shirtColor2: '#ffffff', pantsColor: '#3949ab', shoesColor: '#ffffff', extraColor: '#e53935',
  petColor: '#d7a86e',
};

const isColor = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

// Player names: letters, numbers, spaces, dashes and dots, up to 16 characters.
// (A name is also how someone's coins, land and spot are looked up, so it can't be one of the
// words every JavaScript object already has: "constructor" or "__proto__" would break that.)
export const cleanName = s => {
  const name = String(s ?? '').replace(/[^\w \-.]/g, '').trim().slice(0, 16) || 'Builder';
  return name.toLowerCase() in Object.prototype ? `${name.slice(0, 15)}1` : name;
};

export const PET_COLORS = ['#d7a86e', '#8d5a34', '#f5f5f5', '#424242', '#ff9a3c', '#f8bbd0', '#9e9e9e', '#7cb342', '#8e24aa', '#26c6da'];

// Makes sure a look sent by a player only contains known options and real colors.
export function sanitizeLook(look) {
  const out = { ...DEFAULT_LOOK };
  if (!look || typeof look !== 'object') return out;
  for (const [key, options] of Object.entries(LOOK_OPTIONS)) {
    if (options.includes(look[key])) out[key] = look[key];
  }
  for (const key of LOOK_COLORS) {
    if (isColor(look[key])) out[key] = look[key].toLowerCase();
  }
  return out;
}

export function randomLook(rand = Math.random) {
  const pick = list => list[Math.floor(rand() * list.length)];
  return {
    face: pick(LOOK_OPTIONS.face.filter(f => !WEAR.face[f])),
    hair: pick(LOOK_OPTIONS.hair.filter(h => !PREMIUM_HAIR[h])),
    hat: rand() < 0.4 ? 'none' : pick(LOOK_OPTIONS.hat.filter(h => !PREMIUM_HATS[h] && !WEAR.hat[h])),
    shirt: pick(LOOK_OPTIONS.shirt.filter(s => !WEAR.shirt[s])),
    pants: pick(LOOK_OPTIONS.pants.filter(s => !WEAR.pants[s])),
    extra: rand() < 0.5 ? 'none' : pick(LOOK_OPTIONS.extra.filter(s => !WEAR.extra[s])),
    pet: rand() < 0.3 ? 'none' : pick(LOOK_OPTIONS.pet.slice(1)),
    skin: pick(SKIN_TONES.slice(0, 8)),
    eyes: pick(['#3b2314', '#1e88e5', '#2e7d32', '#111111', '#8e24aa']),
    hairColor: pick(HAIR_COLORS),
    hatColor: pick(PALETTE),
    shirtColor: pick(PALETTE),
    shirtColor2: pick(PALETTE),
    pantsColor: pick(PALETTE),
    shoesColor: pick(PALETTE),
    extraColor: pick(PALETTE),
    petColor: pick(PET_COLORS),
  };
}
