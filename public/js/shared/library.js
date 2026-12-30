// The Bookworm Library, out by the Outer Loop (since v1.2): shelves full of books, reading tables,
// a front desk with Ms. Page the librarian, a cozy kids' corner under a loft, and up the ladder
// on the loft a hidden reading nook (a secret spot: secrets.js). Talk to Ms. Page to look at the
// books: read any of them there, or check out up to MAX_BOOKS to read anywhere (🎒, the Fun tab),
// and bring them back to borrow others. The books themselves are below (BOOKS): a few short
// pages each, a big picture and a line or two. One of them, about a tiny ant, has some magic
// words in it (the teeny-weeny code: see TINY_CODE in main.js), and so does the one about the
// littlest giant (GIANT_CODE, since v1.32).
import { makeBlock, stack, SIGN, DOOR_TOP } from './blocks.js';
import { findBigSite } from './airport.js';
import { RING } from './outerlands.js';

export const MAX_BOOKS = 3;
// [picture, words] for each page.
export const BOOKS = [
  {
    id: 'ant', icon: '🐜', title: 'Tiny Ant\'s Big Wish', color: '#8d6e63', pages: [
      ['🐜🌳', 'Tiny Ant lived under a big, big tree.'],
      ['🐭🚪', 'Her friend Mouse lived in a little house with a little door.'],
      ['🐜😢', '"I want to visit Mouse," said Tiny Ant. But even the little door was stuck!'],
      ['🪲✨', 'Wise old Beetle said: "Close your eyes, and whisper the magic words…"'],
      ['🤫', '"…TEENY WEENY ME!"'],
      ['🐜🔍🚪', 'Tiny Ant shrank and shrank, and squeezed right under the door!'],
      ['🐜🐭🧀', 'She and Mouse had cheese and cake all afternoon. 🎉'],
      ['🤫💬', 'Psst! The magic words work for you too. Say them in the chat! Say them again to grow back.'],
    ],
  },
  {
    id: 'giant', icon: '🗻', title: 'The Littlest Giant', color: '#6d4c41', pages: [
      ['🗻🗻🧍', 'Pip was a giant, but the littlest giant of all.'],
      ['🍎🌳😟', 'The other giants picked apples from the tops of the trees. Pip could only reach the bottom.'],
      ['🦉✨', 'A wise old owl said: "Stand up tall, and shout the magic words…"'],
      ['📣', '"…GINORMOUS ME!"'],
      ['🧍⬆️⬆️', 'Pip grew and grew, right up past the trees!'],
      ['🍎🍎🍎😄', 'Pip picked apples for everyone. 🎉'],
      ['🤫💬', 'Psst! The magic words work for you too. Say them in the chat! Say them again to shrink back.'],
    ],
  },
  {
    id: 'nightbird', icon: '🦇', title: 'The Bird Nobody Saw', color: '#263238', pages: [
      ['🌑🐦‍⬛', 'Once there was a bird as black as midnight. Nobody ever saw it.'],
      ['📡❓', 'Not the owls. Not the radar. Nobody!'],
      ['🕶️🤫', 'Only the secret agents knew: it slept deep, deep under their feet.'],
      ['🔴🔴🔴', '"Dance past the red lights," they said, "to the room with the red button."'],
      ['🙅🔴', '"But don\'t press it! Just whisper…"'],
      ['🌙', '"…FLY BY NIGHT."'],
      ['🦇✨', 'Whoosh! 🤫'],
    ],
  },
  {
    id: 'dragon', icon: '🐉', title: 'The Kind Dragon', color: '#43a047', pages: [
      ['🏰🐉', 'Everyone in the castle was scared of the dragon.'],
      ['🐉😔', 'But the dragon just wanted a friend.'],
      ['👧🍪', 'One day a girl brought him a cookie.'],
      ['🐉😊🔥', 'He was so happy, he toasted marshmallows for the whole town!'],
      ['🐉👧🏰', 'Now he guards the castle. The end! 💚'],
    ],
  },
  {
    id: 'moon', icon: '🚀', title: 'Max Goes to the Moon', color: '#3949ab', pages: [
      ['👦🔭', 'Max looked at the moon every night.'],
      ['🔧🚀', 'He built a rocket out of blocks.'],
      ['3️⃣2️⃣1️⃣🔥', '3… 2… 1… BLAST OFF!'],
      ['🌕👣', 'Max bounced on the moon. Boing! Boing!'],
      ['🌍🏠', 'Then he flew home in time for dinner. 🍝'],
      ['💡', 'Tip: you can ride a real rocket at the Space Center! 🚀'],
    ],
  },
  {
    id: 'puppy', icon: '🐶', title: 'Biscuit the Brave Puppy', color: '#ef6c00', pages: [
      ['🐶', 'Biscuit was the smallest puppy in town.'],
      ['⛈️😨', 'One night there was a big storm.'],
      ['🐱🌳', 'A kitten was stuck up a tree!'],
      ['🐶📢', 'Biscuit barked and barked until the firefighters came. 🚒'],
      ['🐱🐶❤️', 'The kitten was safe, and Biscuit got a medal. 🏅'],
    ],
  },
  {
    id: 'castle', icon: '🏆', title: 'The Castle Treasure', color: '#f9a825', pages: [
      ['👑', 'Queen Elara hid five golden trophies in her castle.'],
      ['🏰⬆️', 'One is high up in a tower.'],
      ['🔒⬇️', 'One is deep down in the dungeon.'],
      ['🔍', 'And the others? You\'ll have to look!'],
      ['🏆🏆🏆🏆🏆', 'Find all five and become a Royal Treasure Hunter! 👑'],
    ],
  },
  {
    id: 'tacos', icon: '🌮', title: 'The Day It Rained Tacos', color: '#e53935', pages: [
      ['⛅', 'Stormy the weather girl can make it rain… anything!'],
      ['🌮🌮🌮', 'One day she made it rain tacos!'],
      ['🐶😋', 'The dogs were very happy.'],
      ['🍦🐱', 'Next time: ice cream? Or cats and dogs?'],
      ['💡', 'Visit the weather station and pick what it rains! ⛅'],
    ],
  },
  {
    id: 'dino', icon: '🦖', title: 'Dino Day', color: '#6d4c41', pages: [
      ['🦖', 'T. rex had tiny arms but a BIG roar. RAWR!'],
      ['🦕🌿', 'Long-neck ate the leaves from the very top of the trees.'],
      ['🥚🐣', 'Crack! A baby dino hatched!'],
      ['🦖🦕🐣', 'They all had a dino dance party. 💃'],
    ],
  },
  {
    id: 'build', icon: '🧱', title: 'How to Build a Super House', color: '#5d4037', pages: [
      ['🚩', 'First, claim some land so nobody else builds on it.'],
      ['🧱🧱', 'Build the walls. Leave a gap for the door! 🚪'],
      ['🪟', 'Put in windows so you can see out.'],
      ['🛋️🛏️📺', 'Fill it with comfy things.'],
      ['🏡✨', 'Invite your friends over!'],
    ],
  },
  {
    id: 'tunnel', icon: '🕳️', title: 'The Secret Under the Grass', color: '#37474f', pages: [
      ['🕳️', 'Dig a hole in the grass and it grows back after a while.'],
      ['🤔⬇️', 'But what\'s under the ground?'],
      ['⛏️🔒', 'Only the Tunnel Diggers know. They dig secret tunnels down there!'],
      ['🤫', 'Want to join? Ask around town…'],
    ],
  },
  {
    id: 'waterfall', icon: '💧', title: 'Behind the Waterfall', color: '#0277bd', pages: [
      ['⛰️', 'Far in the north woods stands Misty Mountain.'],
      ['💧💧💧', 'A waterfall pours down its front.'],
      ['🚶💧', 'Some say you can walk right through it…'],
      ['💎✨', '…and find a cave full of crystals behind!'],
    ],
  },
  // (More since v1.9.)
  {
    id: 'subway', icon: '🚇', title: 'Riding the Subway', color: '#1e88e5', pages: [
      ['🚇⬇️', 'Down, down the stairs to the subway!'],
      ['🚪✨', 'Glass doors keep everyone safe from the tracks.'],
      ['🚆💨', 'Whoosh! Here comes the train. Ding-dong, the doors open.'],
      ['💃🕺', 'Sometimes people dance on the train!'],
      ['🏫🏥⛳', 'Where will you get off today?'],
    ],
  },
  {
    id: 'garden', icon: '🌻', title: 'Sunny the Sunflower', color: '#fbc02d', pages: [
      ['🌱', 'A tiny seed went into the ground.'],
      ['🌧️☀️', 'Rain fell. The sun shone.'],
      ['🌿📏', 'Sunny grew, and grew, and grew…'],
      ['🌻😊', '…until she was taller than the fence!'],
      ['🐝💛', 'And the bees came to say hello. Bzzz!'],
    ],
  },
  {
    id: 'pirate', icon: '🏴‍☠️', title: 'Captain Pip and the Lost Map', color: '#4e342e', pages: [
      ['🏴‍☠️⛵', 'Captain Pip sailed the seven seas.'],
      ['🗺️❌', 'He found a map! X marks the spot.'],
      ['🏝️⛏️', 'Dig, dig, dig on the sandy island…'],
      ['📦✨', 'A treasure chest! What\'s inside?'],
      ['🍪🍪🍪', 'Cookies! The best treasure of all. 🦜'],
    ],
  },
  {
    id: 'robot', icon: '🤖', title: 'Bolt the Helpful Robot', color: '#607d8b', pages: [
      ['🤖', 'Bolt was a little robot who loved to help.'],
      ['🧹', 'He swept the floors. Beep boop!'],
      ['🌷💧', 'He watered the flowers.'],
      ['🔋😴', 'At night he plugged in for a nap.'],
      ['🤖❤️👧', 'His best friend was Lily. They built a tower together! 🧱'],
    ],
  },
  {
    id: 'snow', icon: '⛄', title: 'Frost Goes to the Beach', color: '#81d4fa', pages: [
      ['⛄', 'Frost the snowman lived up north, where it always snows.'],
      ['☀️🏖️', 'He dreamed of the beach and the sun.'],
      ['🧊🚚', 'His friends packed him in a cooler full of ice…'],
      ['⛄🏖️😎', '…and took him to the beach for one sunny afternoon!'],
      ['⛄❄️🏠', 'Then back home, just in time. Brrr, cozy!'],
    ],
  },
  {
    id: 'ocean', icon: '🐳', title: 'Under the Sea', color: '#006064', pages: [
      ['🌊', 'Deep down under the waves…'],
      ['🐠🐟🐡', 'Fish of every color swim by.'],
      ['🐙', 'An octopus has eight arms. Can you count them?'],
      ['🐢', 'A sea turtle can be older than your grandma!'],
      ['🐳💦', 'And the biggest of all: the blue whale. Splash!'],
    ],
  },
  {
    id: 'firetruck', icon: '🚒', title: 'Flint and the Big Red Truck', color: '#c62828', pages: [
      ['🚒', 'Fire Chief Flint drives the big red truck.'],
      ['🔥🏠', 'Uh oh! Smoke!'],
      ['🚨💨', 'Lights on! Nee-naw, nee-naw!'],
      ['💦💦', 'Spray the hose! The fire is out.'],
      ['👩‍🚒🏅', 'Want to be a firefighter too? Visit the fire station!'],
    ],
  },
  {
    id: 'space', icon: '🪐', title: 'The Planets Say Hello', color: '#283593', pages: [
      ['☀️', 'The Sun is a star. It keeps us warm.'],
      ['🔴', 'Mars is red and dusty.'],
      ['🪐💍', 'Saturn has big rings made of ice and rock.'],
      ['🌍💙', 'And Earth is our home. Hi, Earth!'],
    ],
  },
  {
    id: 'cat', icon: '🐱', title: 'Muffin\'s Nine Naps', color: '#ff8a65', pages: [
      ['🐱😴', 'Muffin the cat took a nap on the couch.'],
      ['📦😴', 'Then a nap in a box.'],
      ['🌞😴', 'Then a nap in a sunny spot.'],
      ['🧺😴', 'Then a nap in the laundry basket!'],
      ['🐱🍽️', 'Then… dinner time! Muffin was wide awake. 😹'],
    ],
  },
  {
    id: 'race', icon: '🏎️', title: 'The Great Go-Kart Race', color: '#d81b60', pages: [
      ['🏎️🏎️🏎️', 'Everyone lined up at the start.'],
      ['🚦', 'Red… yellow… GREEN!'],
      ['🍌😱', 'Watch out for the twisty turns!'],
      ['🐢🏁', 'Slow and steady Tilly the turtle crossed the line first!'],
      ['🏆🎉', 'Hooray! Try the go-kart track yourself!'],
    ],
  },
  {
    id: 'jokes', icon: '😂', title: 'Silly Jokes', color: '#7cb342', pages: [
      ['🐔❓', 'Why did the chicken cross the playground?'],
      ['🛝😂', 'To get to the other SLIDE!'],
      ['🐄❓', 'What do you call a cow with no legs?'],
      ['🥩😂', 'Ground beef!'],
      ['🦷❓', 'What time do you go to the dentist?'],
      ['🕑😂', 'Tooth-hurty! (2:30)'],
    ],
  },
  {
    id: 'kindness', icon: '💝', title: 'The Kindness Club', color: '#ec407a', pages: [
      ['👋😊', 'Say hi to someone new.'],
      ['🎁', 'Share something nice.'],
      ['🤝', 'Help a friend build their house.'],
      ['💝', 'Kindness is a little magic you can do every day!'],
    ],
  },
];
export const BOOK_IDS = BOOKS.map(b => b.id);
// Pulling a book off one of the library's shelves (since v1.9): which book is at that spot. (The
// same spot always has the same book.)
export const bookOnShelf = (x, y, z) => BOOKS[((((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) % BOOKS.length) + BOOKS.length) % BOOKS.length];
export const bookById = id => BOOKS.find(b => b.id === id) || null;

const B = {
  sidewalk: 24, floor: 25, brick: 5, planks: 6, glass: 9, door: 21, chair: 60, couch: 61, table: 62, shelf: 63, desk: 73,
  plant: 67, light: 41, lantern: 45, streetLamp: 46, flowers: 27, ladder: 53, lamp: 18, register: 86,
};
const faceDir = (dx, dz) => (dz > 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3);
export const LIBRARY = { L: 32, D: 28 };
const BLD = [2, 29, 5, 26], H = 8; // (the walls go up to y 7, the roof is at y 8)
const LOFT = 22, LOFT_Y = 4; // (the loft's floor: v from LOFT to the back wall, at y 4)

export function buildLibrary({ get, set, canUse, near = [-RING + 60, 380] }) {
  const site = findBigSite({ ...LIBRARY, tall: 10, near, get, canUse });
  return site ? libraryAt(site, set) : null;
}

function libraryAt(site, set) {
  const { L, D } = LIBRARY;
  const put = (u, y, v, b) => {
    const [x, z] = site.at(u, v);
    set(x, y, z, b);
  };
  const [fx, fz] = site.dirV, [ux, uz] = site.dirU;
  const outward = faceDir(-fx, -fz), inward = faceDir(fx, fz), right = faceDir(ux, uz), left = faceDir(-ux, -uz);
  const signs = [];
  const sign = (u, y, v, facing, text) => {
    const [x, z] = site.at(u, v);
    set(x, y, z, makeBlock(SIGN, facing));
    signs.push([x, y, z, text]);
  };
  const [b0, b1, bv0, bv1] = BLD;
  const doorFacing = site.road.axis === 'x' ? 0 : 1;
  const floored = b => stack(b, B.floor);

  // ---------- Out front ----------
  for (let u = 1; u <= L - 2; u++) for (let v = 0; v <= 4; v++) put(u, 0, v, B.sidewalk);
  for (let u = 2; u <= L - 3; u++) if (u < 13 || u > 18) put(u, 0, 4, B.flowers);
  for (const u of [1, L - 2]) put(u, 0, 0, B.streetLamp);
  for (const u of [12, 19]) put(u, 0, 3, B.lamp);

  // ---------- The building ----------
  for (let u = b0; u <= b1; u++)
    for (let v = bv0; v <= bv1; v++) {
      const edgeU = u === b0 || u === b1, edgeV = v === bv0 || v === bv1;
      put(u, H, v, B.brick);
      if (!edgeU && !edgeV) {
        put(u, 0, v, B.floor);
        continue;
      }
      for (let y = 0; y < H; y++) {
        if (v === bv0 && u >= 15 && u <= 16 && y < 2) continue; // (the doors)
        const window = y >= 2 && y <= 4 && ((edgeV && u % 3 === 0 && u > b0 + 1 && u < b1 - 1) || (edgeU && v % 3 === 0 && v > bv0 + 1 && v < LOFT));
        put(u, y, v, window ? B.glass : B.brick);
      }
    }
  for (const u of [15, 16]) {
    put(u, 0, bv0, makeBlock(B.door, doorFacing));
    put(u, 1, bv0, makeBlock(B.door, doorFacing | DOOR_TOP));
  }
  sign(15, 2, bv0 - 1, outward, '📚 BOOKWORM LIBRARY · Borrow a book! 📖');

  // ---------- Inside ----------
  // The front desk (Ms. Page stands behind it), by the door.
  for (let u = 5; u <= 9; u++) put(u, 0, 9, floored(makeBlock(B.desk, outward)));
  put(7, 1, 9, makeBlock(B.register, outward));
  sign(10, 2, bv0 + 1, inward, '📖 Talk to Ms. Page to borrow up to 3 books!');
  // Bookshelves, three high, in rows down both sides (gaps to walk between).
  for (const v of [13, 16, 19]) for (const [u0, u1] of [[4, 11], [20, 27]]) for (let u = u0; u <= u1; u++) for (let y = 0; y < 3; y++) put(u, y, v, B.shelf);
  // Shelves along the side walls too.
  for (let v = 11; v < LOFT - 1; v++) for (const u of [b0 + 1, b1 - 1]) for (let y = 0; y < 3; y++) if (v % 3 !== 0) put(u, y, v, B.shelf);
  // Reading tables with chairs, down the middle.
  for (const v of [12, 16]) for (const u of [14, 17]) {
    put(u, 0, v, floored(B.table));
    put(u, 0, v - 1, floored(makeBlock(B.chair, inward)));
    put(u, 0, v + 1, floored(makeBlock(B.chair, outward)));
  }
  for (const [u, v] of [[3, 6], [28, 6], [13, 20], [18, 20]]) put(u, 0, v, floored(B.plant));
  for (const v of [9, 15]) for (const u of [8, 23]) put(u, H - 1, v, B.light);
  put(15, H - 1, 12, B.light);

  // ---------- The loft, the kids' corner under it, and the hidden nook ----------
  // The loft: a wooden floor across the back, up a ladder on the right.
  for (let u = b0 + 1; u < b1; u++) for (let v = LOFT; v < bv1; v++) put(u, LOFT_Y, v, B.planks);
  for (let y = 0; y <= LOFT_Y + 1; y++) put(b1 - 2, y, LOFT - 1, makeBlock(B.ladder, outward));
  // Under it: the kids' corner, couches round a rug, with lanterns.
  for (let u = 10; u <= 21; u++) for (let v = LOFT; v < bv1; v++) put(u, 0, v, B.floor);
  for (let u = 12; u <= 19; u++) put(u, 0, bv1 - 1, floored(makeBlock(B.couch, outward)));
  for (const v of [LOFT + 1, LOFT + 2]) {
    put(11, 0, v, floored(makeBlock(B.couch, right)));
    put(20, 0, v, floored(makeBlock(B.couch, left)));
  }
  for (const u of [10, 21]) put(u, 0, bv1 - 1, floored(B.lantern));
  sign(15, 2, LOFT, outward, '🧸 Kids\' Corner · Shh, story time! 🤫');
  // On the loft: shelves along the back, chairs, a lantern; and over on the left, behind a
  // shelf, a cozy little nook (a secret spot).
  for (let u = 8; u <= 26; u++) for (let y = LOFT_Y + 1; y < H; y++) put(u, y, bv1 - 1, B.shelf);
  for (const u of [12, 17, 22]) put(u, LOFT_Y + 1, LOFT + 1, makeBlock(B.chair, inward));
  put(24, LOFT_Y + 1, LOFT, B.lantern);
  for (let v = LOFT; v <= LOFT + 1; v++) for (let y = LOFT_Y + 1; y < LOFT_Y + 3; y++) put(7, y, v, B.shelf); // (the shelf hiding the nook: walk round behind it)
  put(4, LOFT_Y + 1, bv1 - 1, makeBlock(B.couch, right));
  put(5, LOFT_Y + 1, bv1 - 1, makeBlock(B.couch, right));
  put(3, LOFT_Y + 1, LOFT, B.lantern);

  // Where things are, in the world.
  const at = (u, v) => site.pos(u, v);
  const [ax0, az0] = site.at(0, 0), [ax1, az1] = site.at(L - 1, D - 1);
  const rect = [Math.min(ax0, ax1), Math.min(az0, az1), Math.max(ax0, ax1), Math.max(az0, az1)];
  const [dx, dz] = at(7.5, 10.5), [qa, qb] = [at(5, 10), at(10, 12)];
  const [nx, nz] = site.at(4, LOFT + 1);
  const [cx, cz] = at(15.5, 12);
  return {
    signs,
    area: [rect[0] - 1, rect[1] - 1, rect[2] + 1, rect[3] + 1],
    claim: { owner: 'Bookworm Library', key: 'library', x0: rect[0], z0: rect[1], x1: rect[2], z1: rect[3], createdAt: 0, permanent: true },
    places: {
      // nook: the hidden reading nook on the loft (a secret spot)
      library: { x: cx, y: 0, z: cz, rect, nook: [nx + 0.5, LOFT_Y + 1, nz + 0.5] },
      library_desk: { x: dx, y: 0, z: dz, face: Math.atan2(-fx, -fz), area: [Math.min(qa[0], qb[0]), Math.min(qa[1], qb[1]), Math.max(qa[0], qb[0]), Math.max(qa[1], qb[1])] },
    },
  };
}
