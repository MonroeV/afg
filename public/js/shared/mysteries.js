// 🔍 Inspector Ivy's cases (since v1.30): real little stories a kid can solve on their own.
// Each case has three suspects and three clues, at three places round town:
//   - The first two clues each clear one suspect: someone who lives there saw them somewhere
//     else (and has a little story of their own going on).
//   - The third clue matches the last suspect's thing (glitter for the one who loves glitter...).
//   - Then everyone gathers by the last clue, and you say who did it. A wrong guess: they say why
//     it can't have been them, and you try again. The right one: they own up. Nobody's ever bad:
//     they always had a kind (or silly) reason.
// The server (game.js mystery, caseClue, case_guess) picks a case and checks the guess; the
// player's game (mysteryui.js) shows the clues and plays the scenes. Every line is recorded
// with VoiceStudio (tools/record-mystery.py writes each recording's length into `dur` below); a
// line with no recording yet just shows its words for as long as they take to read.

import { NPCS } from './npcs.js';
import { RESIDENTS } from './residents.js';

// Somebody in town, by name (the scenes are acted by the town's own people): { id, look }.
export const townPerson = name => NPCS.find(n => n.name === name) || RESIDENTS.find(r => r.name === name) || null;

// A line: its recording's name, who says it, the words, how long the recording is (0: none yet),
// and something to do while they say it ('wave', 'dance' or 'jump').
// (tools/record-mystery.py reads these: keep each one on one line, the words in double quotes.)
const L = (id, who, text, dur = 0, act = '') => ({ id, who, text, dur, act });

// Who's who: what they're called on screen, and their voice (a VoiceStudio voice's name).
export const CAST = {
  Ivy: { name: 'Inspector Ivy', emoji: '🕵️', voice: 'Rochelle' },
  'Queen Elara': { name: 'Queen Elara', emoji: '👸', voice: 'Young Woman (Qwen ref)' },
  'King Roland': { name: 'King Roland', emoji: '🤴', voice: 'Deep Voice (Qwen ref)' },
  'Sir Pip': { name: 'Sir Pip', emoji: '🛡️', voice: 'Teen Boy (Qwen ref)' },
  Mimi: { name: 'Mimi', emoji: '🎭', voice: 'Teen Girl (Qwen ref)' },
  'Chef Rosa': { name: 'Chef Rosa', emoji: '🍕', voice: 'Austin' },
  'Scout Juno': { name: 'Scout Juno', emoji: '🧭', voice: 'Little Girl (Qwen ref)' },
  Benny: { name: 'Benny', emoji: '🍔', voice: 'Blaine' },
  Pip: { name: 'Pip', emoji: '🐾', voice: 'Sebastian' },
  'Grandpa Joe': { name: 'Grandpa Joe', emoji: '👴', voice: 'Grandpa (Qwen ref)' },
  'Dr. Maya': { name: 'Dr. Maya', emoji: '👩‍⚕️', voice: 'Young Woman (Qwen ref)' },
  Lily: { name: 'Lily', emoji: '👧', voice: 'Little Girl (Qwen ref)' },
  'Ranger Rae': { name: 'Ranger Rae', emoji: '🌲', voice: 'Teen Girl (Qwen ref)' },
  'Dr. Hart': { name: 'Dr. Hart', emoji: '🩺', voice: 'Austin' },
  'Mr. Jingles': { name: 'Mr. Jingles', emoji: '🧸', voice: 'British Gent (Qwen ref)' },
  'Farmer Wren': { name: 'Farmer Wren', emoji: '🚜', voice: 'Austin' },
  'Skater Zed': { name: 'Skater Zed', emoji: '🛹', voice: 'Teen Boy (Qwen ref)' },
  'Coach Kai': { name: 'Coach Kai', emoji: '🏃', voice: 'Sebastian' },
  'Racer Rio': { name: 'Racer Rio', emoji: '🏎️', voice: 'Young Man (Qwen ref)' },
  Gus: { name: 'Gus', emoji: '🛒', voice: 'Daryl' },
  'Referee Rita': { name: 'Referee Rita', emoji: '🏟️', voice: 'Teen Girl (Qwen ref)' },
  'Grandma June': { name: 'Grandma June', emoji: '🥧', voice: 'Grandma (Qwen ref)' },
  'Ms. Page': { name: 'Ms. Page', emoji: '📚', voice: 'Young Woman (Qwen ref)' },
  'Mayor Maple': { name: 'Mayor Maple', emoji: '🎩', voice: 'British Gent (Qwen ref)' },
  'Captain Comet': { name: 'Captain Comet', emoji: '🦸', voice: 'Blaine' },
  Ollie: { name: 'Ollie', emoji: '🍿', voice: 'Teen Boy (Qwen ref)' },
  'Ms. Lee': { name: 'Ms. Lee', emoji: '🍎', voice: 'Austin' },
  'Sister Grace': { name: 'Sister Grace', emoji: '⛪', voice: 'Grandma (Qwen ref)' },
  'Miss Joy': { name: 'Miss Joy', emoji: '💕', voice: 'Teen Girl (Qwen ref)' },
  'Zookeeper Zara': { name: 'Zookeeper Zara', emoji: '🦁', voice: 'Young Woman (Qwen ref)' },
  'Digger Dot': { name: 'Digger Dot', emoji: '⛏️', voice: 'Little Girl (Qwen ref)' },
  'Captain Sky': { name: 'Captain Sky', emoji: '✈️', voice: 'Daryl' },
  'Grandma Rose': { name: 'Grandma Rose', emoji: '👵', voice: 'Grandma (Qwen ref)' },
  'Coach Frost': { name: 'Coach Frost', emoji: '⛷️', voice: 'Deep Voice (Qwen ref)' },
  Ace: { name: 'Ace', emoji: '🛩️', voice: 'Young Man (Qwen ref)' },
  Fern: { name: 'Fern', emoji: '🌻', voice: 'Teen Girl (Qwen ref)' },
};

export const CASES = [
  {
    id: 'crown', icon: '👑', title: 'The Missing Crown', victim: 'Queen Elara', prize: 'crown',
    suspects: [
      { who: 'King Roland', trait: '🍰', about: 'Always hungry' },
      { who: 'Sir Pip', trait: '🥾', about: 'Big clanky boots' },
      { who: 'Mimi', trait: '✨', about: 'Loves glitter' },
    ],
    culprit: 'Mimi',
    intro: [
      L('crown-i1', 'Ivy', "Detective, you're just in time! We have a royal emergency!", 3.49, 'wave'),
      L('crown-i2', 'Queen Elara', "My crown is gone! Last night it was on its pillow, and this morning... poof!", 5.57),
      L('crown-i3', 'Ivy', "Three people visited the castle last night. King Roland, Sir Pip, and Mimi from the costume shop.", 6.53),
      L('crown-i4', 'Ivy', "Let's find three clues, and work out who took it. Our first clue is at the Pizza Palace!", 6.10),
    ],
    clues: [
      {
        place: 'pizza', witness: 'Chef Rosa', prop: 'pizzaboxes', icon: '🍕', note: 'King Roland ate pizza here all night', clears: 'King Roland',
        lines: [
          L('crown-c1a', 'Chef Rosa', "Look at all these boxes! I made a brand new pizza for the king. The Royal Pepperoni!", 6.28),
          L('crown-c1b', 'Chef Rosa', "King Roland ate eleven slices, and fell asleep right here. He was here all night long!", 6.22),
          L('crown-c1c', 'Ivy', "So King Roland was here, not at the castle. It wasn't him! Next clue: the park.", 7.88, 'jump'),
        ],
      },
      {
        place: 'park', witness: 'Scout Juno', prop: 'tinyprints', icon: '👣', note: 'Tiny tippy-toe footprints', clears: 'Sir Pip',
        lines: [
          L('crown-c2a', 'Scout Juno', "I'm counting squirrels for my nature badge. Forty-one so far! And look what I found!", 4.95),
          L('crown-c2b', 'Scout Juno', "Tiny, tippy-toe footprints. Sir Pip has great big clanky boots. These are way too small for him!", 6.60),
          L('crown-c2c', 'Ivy', "Great scouting! So it wasn't Sir Pip either. One more clue, at the mall.", 4.02),
        ],
      },
      {
        place: 'mall', witness: 'Benny', prop: 'glitter', icon: '✨', note: 'A sparkly trail of glitter', points: 'Mimi',
        lines: [
          L('crown-c3a', 'Benny', "Somebody walked through my food court last night, and now there's glitter in my noodles!", 3.90),
          L('crown-c3b', 'Benny', "Sparkly glitter, all the way from the castle to right here. Who loves glitter that much?", 4.49),
          L('crown-c3c', 'Ivy', "We have all three clues. Let's get everybody together!", 3.25),
        ],
      },
    ],
    lineup: [L('crown-l1', 'Ivy', "Everybody's here. Detective, who took the Queen's crown?", 3.38)],
    wrong: {
      'King Roland': L('crown-w1', 'King Roland', "Me? I was busy eating pizza all night! Ask Chef Rosa!", 5.71),
      'Sir Pip': L('crown-w2', 'Sir Pip', "Not me! My boots are much too big for tiny footprints. Clank, clank!", 5.85),
    },
    reveal: [
      L('crown-r1', 'Mimi', "It was me! I'm sorry! I borrowed the crown to measure it...", 4.32),
      L('crown-r2', 'Mimi', "...so I could make a matching one for the Queen's birthday party. Surprise!", 4.21, 'dance'),
      L('crown-r3', 'Queen Elara', "A matching crown, all sparkly? Oh Mimi, I love it!", 4.22, 'wave'),
      L('crown-r4', 'Ivy', "Case closed! And next time, Mimi, just ask first. Well done, Detective!", 4.81, 'jump'),
    ],
  },
  {
    id: 'puppy', icon: '🐶', title: 'The Missing Puppy', victim: 'Pip', prize: 'puppy',
    suspects: [
      { who: 'Grandpa Joe', trait: '🎣', about: 'Goes fishing every day' },
      { who: 'Dr. Maya', trait: '🩺', about: 'Takes care of everyone' },
      { who: 'Lily', trait: '🫧', about: 'Loves blowing bubbles' },
    ],
    culprit: 'Lily',
    intro: [
      L('puppy-i1', 'Ivy', "Detective! Pip from the Pet Shop needs our help!", 3.77, 'wave'),
      L('puppy-i2', 'Pip', "Biscuit, the fluffiest puppy in my shop, is gone! Somebody took him for a walk and never came back!", 8.47),
      L('puppy-i3', 'Ivy', "This morning, Grandpa Joe, Dr. Maya, and Lily all came by to play with Biscuit.", 4.44),
      L('puppy-i4', 'Ivy', "Let's follow the clues. The first one is out at the campground!", 4.64),
    ],
    clues: [
      {
        place: 'camp', witness: 'Ranger Rae', prop: 'fishbucket', icon: '🎣', note: 'Grandpa Joe went fishing all morning', clears: 'Grandpa Joe',
        lines: [
          L('puppy-c1a', 'Ranger Rae', "I'm trying to roast the perfect marshmallow. That's my ninth one. They keep catching fire!", 6.24),
          L('puppy-c1b', 'Ranger Rae', "That's Grandpa Joe's fishing bucket. He fished with me all morning, and caught one tiny fish named Gerald.", 6.78),
          L('puppy-c1c', 'Ivy', "So Grandpa Joe was fishing, not walking Biscuit. It wasn't him! Next, the hospital.", 5.54, 'jump'),
        ],
      },
      {
        place: 'hospital', witness: 'Dr. Hart', prop: 'pawprints', icon: '🐾', note: 'Muddy paw prints going past the hospital', clears: 'Dr. Maya',
        lines: [
          L('puppy-c2a', 'Dr. Hart', "What a day! Dr. Maya and I spent the whole morning putting a bandage on a very wiggly llama.", 7.75),
          L('puppy-c2b', 'Dr. Hart', "But look! Muddy paw prints, going right past the door. Dr. Maya was inside with me the whole time.", 8.07),
          L('puppy-c2c', 'Ivy', "So it wasn't Dr. Maya either. Let's see where the paw prints go. The Toy Box!", 5.89),
        ],
      },
      {
        place: 'shop_toys', witness: 'Mr. Jingles', prop: 'bubbles', icon: '🫧', note: 'Lots of bubbles, and paw prints in them', points: 'Lily',
        lines: [
          L('puppy-c3a', 'Mr. Jingles', "Somebody bought my biggest bubble wand this morning. Now there are bubbles everywhere!", 4.76),
          L('puppy-c3b', 'Mr. Jingles', "Bubbles, bubbles, and little paw prints, right in the middle. Now who loves bubbles?", 5.20),
          L('puppy-c3c', 'Ivy', "That's all three clues! Let's get everybody together.", 2.94),
        ],
      },
    ],
    lineup: [L('puppy-l1', 'Ivy', "Everybody's here. Detective, who took Biscuit?", 2.73)],
    wrong: {
      'Grandpa Joe': L('puppy-w1', 'Grandpa Joe', "Not me! I was fishing all morning with Ranger Rae. Gerald can tell you!", 6.23),
      'Dr. Maya': L('puppy-w2', 'Dr. Maya', "It wasn't me! I was helping a wiggly llama at the hospital all morning.", 4.65),
    },
    reveal: [
      L('puppy-r1', 'Lily', "It was me. Biscuit jumped in a big muddy puddle...", 3.72),
      L('puppy-r2', 'Lily', "...so I gave him a bubble bath! Then he looked so happy, I forgot to take him back.", 4.78, 'dance'),
      L('puppy-r3', 'Pip', "A bubble bath! He's never been so fluffy! Lily, would you like to be Biscuit's walker, every Saturday?", 7.79, 'wave'),
      L('puppy-r4', 'Ivy', "Case closed! Just remember to bring him home next time. Great work, Detective!", 4.50, 'jump'),
    ],
  },
  {
    id: 'apples', icon: '🍎', title: 'The Vanishing Apples', victim: 'Farmer Wren', prize: 'apples',
    suspects: [
      { who: 'Coach Kai', trait: '🏃', about: 'Always running' },
      { who: 'Racer Rio', trait: '🏎️', about: 'Drives a race car' },
      { who: 'Skater Zed', trait: '🛹', about: 'Skateboards everywhere' },
    ],
    culprit: 'Skater Zed',
    intro: [
      L('apples-i1', 'Ivy', "Detective, over here! There's trouble at the farm!", 3.69, 'wave'),
      L('apples-i2', 'Farmer Wren', "Every golden apple for the Apple Festival is gone! The trees were full yesterday, and now they're bare!", 7.48),
      L('apples-i3', 'Ivy', "Coach Kai, Racer Rio, and Skater Zed were all near the farm last night.", 4.59),
      L('apples-i4', 'Ivy', "Let's find the clues. The first one is at the grocery store!", 3.27),
    ],
    clues: [
      {
        place: 'shop_grocery', witness: 'Gus', prop: 'oranges', icon: '🍊', note: 'Coach Kai bought oranges, not apples', clears: 'Coach Kai',
        lines: [
          L('apples-c1a', 'Gus', "I'm building the biggest orange pyramid in the world. It has fallen down six times!", 6.66),
          L('apples-c1b', 'Gus', "Coach Kai was here last night buying two hundred oranges for the big game. Oranges, not apples!", 6.96),
          L('apples-c1c', 'Ivy', "So Coach Kai was busy with oranges. It wasn't him! Next stop, the stadium.", 4.85, 'jump'),
        ],
      },
      {
        place: 'stadium', witness: 'Referee Rita', prop: 'tiretracks', icon: '🏁', note: "Racer Rio's car never left the stadium", clears: 'Racer Rio',
        lines: [
          L('apples-c2a', 'Referee Rita', "Racer Rio was here all night, teaching snails to race. They are very, very slow.", 6.06),
          L('apples-c2b', 'Referee Rita', "See his tire tracks? They go round and round, and never leave the stadium!", 3.80),
          L('apples-c2c', 'Ivy', "So it wasn't Racer Rio either. The last clue is back at the farm!", 4.88),
        ],
      },
      {
        place: 'farm', witness: 'Grandma June', prop: 'wheeltracks', icon: '🛹', note: 'Four little wheel tracks', points: 'Skater Zed',
        lines: [
          L('apples-c3a', 'Grandma June', "Last night I heard a whoosh, whoosh, whoosh, going back and forth, back and forth.", 7.07),
          L('apples-c3b', 'Grandma June', "And this morning I found these: four little wheel tracks, all the way to the barn! Who rides on four little wheels?", 5.96),
          L('apples-c3c', 'Ivy', "That's all three clues. Let's get everybody together!", 3.41),
        ],
      },
    ],
    lineup: [L('apples-l1', 'Ivy', "Everybody's here. Detective, who took the golden apples?", 3.43)],
    wrong: {
      'Coach Kai': L('apples-w1', 'Coach Kai', "Not me! I was buying oranges for the big game. Two hundred of them!", 6.52),
      'Racer Rio': L('apples-w2', 'Racer Rio', "It wasn't me! I was racing snails at the stadium all night. Slowly!", 4.62),
    },
    reveal: [
      L('apples-r1', 'Skater Zed', "Okay, it was me! A huge storm was coming last night...", 3.97),
      L('apples-r2', 'Skater Zed', "...so I rolled every apple into the barn on my skateboard, to keep them dry! I forgot to tell anyone.", 5.84, 'dance'),
      L('apples-r3', 'Farmer Wren', "You saved the Apple Festival! Zed, you're our Apple Hero!", 4.77, 'wave'),
      L('apples-r4', 'Ivy', "Case closed! Apples for everyone! Great work, Detective!", 3.86, 'jump'),
    ],
  },
  {
    id: 'book', icon: '📚', title: 'The Missing Dragon Book', victim: 'Ms. Page', prize: 'book',
    suspects: [
      { who: 'Captain Comet', trait: '🦸', about: 'Flies around town' },
      { who: 'Mayor Maple', trait: '🎩', about: 'Always making speeches' },
      { who: 'Ollie', trait: '🍿', about: 'Always has popcorn' },
    ],
    culprit: 'Ollie',
    intro: [
      L('book-i1', 'Ivy', "Detective, the library needs us!", 2.41, 'wave'),
      L('book-i2', 'Ms. Page', "The Big Book of Dragons is missing! Story time is tonight, and every kid in town is coming!", 5.49),
      L('book-i3', 'Ivy', "Captain Comet, Mayor Maple, and Ollie from the cinema all looked at that book yesterday.", 4.87),
      L('book-i4', 'Ivy', "Let's find the clues. The first one is at the school!", 3.30),
    ],
    clues: [
      {
        place: 'school', witness: 'Ms. Lee', prop: 'chalkboard', icon: '🖍️', note: 'Captain Comet was teaching at the school', clears: 'Captain Comet',
        lines: [
          L('book-c1a', 'Ms. Lee', "Captain Comet came to my class yesterday, to teach us how to fly. Well, how to jump really high.", 7.81),
          L('book-c1b', 'Ms. Lee', "He stayed all afternoon. He even drew himself on my chalkboard. With very big muscles.", 7.47),
          L('book-c1c', 'Ivy', "So Captain Comet was at the school. It wasn't him! Next clue, the church.", 5.95, 'jump'),
        ],
      },
      {
        place: 'church', witness: 'Sister Grace', prop: 'podium', icon: '📜', note: 'Mayor Maple practiced a speech all afternoon', clears: 'Mayor Maple',
        lines: [
          L('book-c2a', 'Sister Grace', "Mayor Maple was here all afternoon, practicing a speech for the town picnic.", 4.89),
          L('book-c2b', 'Sister Grace', "She said, Hello citizens, forty times! Here are her speech cards. No dragon book at all.", 7.08),
          L('book-c2c', 'Ivy', "So it wasn't Mayor Maple either. One more clue, at the park.", 3.64),
        ],
      },
      {
        place: 'park', witness: 'Miss Joy', prop: 'popcorn', icon: '🍿', note: 'A trail of popcorn, and a dragon bookmark', points: 'Ollie',
        lines: [
          L('book-c3a', 'Miss Joy', "The ducks are so happy today! Somebody dropped a long trail of popcorn through the park.", 5.20),
          L('book-c3b', 'Miss Joy', "And look, a dragon bookmark, right at the end! Who always has popcorn?", 4.12),
          L('book-c3c', 'Ivy', "That's all three clues. Let's get everybody together!", 2.88),
        ],
      },
    ],
    lineup: [L('book-l1', 'Ivy', "Everybody's here. Detective, who took the dragon book?", 2.80)],
    wrong: {
      'Captain Comet': L('book-w1', 'Captain Comet', "Not me, citizen! I was teaching kids to jump at the school all afternoon!", 3.77),
      'Mayor Maple': L('book-w2', 'Mayor Maple', "Not me! I was practicing my speech at the church. Hello, citizens!", 5.77),
    },
    reveal: [
      L('book-r1', 'Ollie', "It was me. I'm sorry! The kids in line at the movies were so bored...", 4.69),
      L('book-r2', 'Ollie', "...so I borrowed the dragon book, and read it to them. With popcorn! They loved it!", 5.52, 'dance'),
      L('book-r3', 'Ms. Page', "Ollie! You're a wonderful reader. Will you read it at story time tonight?", 4.84, 'wave'),
      L('book-r4', 'Ivy', "Case closed! Books are for sharing, but always check them out first. Well done, Detective!", 5.08, 'jump'),
    ],
  },
  {
    id: 'egg', icon: '🥚', title: 'The Mystery of the Dragon Egg', victim: 'Zookeeper Zara', prize: 'egg',
    suspects: [
      { who: 'Digger Dot', trait: '⛏️', about: 'Digs holes everywhere' },
      { who: 'Captain Sky', trait: '✈️', about: 'Flies planes at night' },
      { who: 'Grandma Rose', trait: '🧶', about: 'Knits with pink yarn' },
    ],
    culprit: 'Grandma Rose',
    intro: [
      L('egg-i1', 'Ivy', "Detective! Something very strange has happened at the zoo!", 4.19, 'wave'),
      L('egg-i2', 'Zookeeper Zara', "Our giant dragon egg is gone! It was in its nest last night. Now there's just an empty nest!", 7.02),
      L('egg-i3', 'Ivy', "Digger Dot, Captain Sky, and Grandma Rose all visited the egg yesterday.", 4.12),
      L('egg-i4', 'Ivy', "Let's follow the clues. The first one is up at the ski lodge!", 3.59),
    ],
    clues: [
      {
        place: 'lodge', witness: 'Coach Frost', prop: 'shovel', icon: '❄️', note: 'Digger Dot dug a snow tunnel all night', clears: 'Digger Dot',
        lines: [
          L('egg-c1a', 'Coach Frost', "Brr! Digger Dot was up here all night, digging the longest snow tunnel I have ever seen.", 5.95),
          L('egg-c1b', 'Coach Frost', "There's her shovel. She dug and dug until sunrise. She never went near the zoo!", 5.29),
          L('egg-c1c', 'Ivy', "So Digger Dot was digging snow. It wasn't her! Next clue, the airport.", 4.99, 'jump'),
        ],
      },
      {
        place: 'airport', witness: 'Ace', prop: 'clipboard', icon: '📋', note: 'Captain Sky was flying all night', clears: 'Captain Sky',
        lines: [
          L('egg-c2a', 'Ace', "Captain Sky flew the night mail plane last night. Around the mountain, three times!", 5.62),
          L('egg-c2b', 'Ace', "Here's the flight log. Took off at sunset, landed at sunrise. No time for egg stealing!", 5.45),
          L('egg-c2c', 'Ivy', "So it wasn't Captain Sky either. One more clue, at the garden center.", 4.08),
        ],
      },
      {
        place: 'shop_garden', witness: 'Fern', prop: 'yarn', icon: '🧶', note: 'A long trail of pink yarn', points: 'Grandma Rose',
        lines: [
          L('egg-c3a', 'Fern', "My flowers are all tangled up! There's pink yarn wrapped around every single one.", 5.61),
          L('egg-c3b', 'Fern', "A long, long trail of pink yarn, all the way from the zoo. Who knits with pink yarn?", 4.86),
          L('egg-c3c', 'Ivy', "That's all three clues. Let's get everybody together!", 3.08),
        ],
      },
    ],
    lineup: [L('egg-l1', 'Ivy', "Everybody's here. Detective, who took the dragon egg?", 3.77)],
    wrong: {
      'Digger Dot': L('egg-w1', 'Digger Dot', "Not me! I was digging a snow tunnel all night. Dig, dig, dig!", 4.65),
      'Captain Sky': L('egg-w2', 'Captain Sky', "It wasn't me! I was flying the mail plane all night. Check the flight log!", 4.71),
    },
    reveal: [
      L('egg-r1', 'Grandma Rose', "Oh dear, it was me. The poor egg looked so cold last night...", 5.44),
      L('egg-r2', 'Grandma Rose', "...so I knitted it a cozy blanket, and kept it warm by my fire. And look! It hatched!", 6.69, 'wave'),
      L('egg-r3', 'Zookeeper Zara', "A baby dragon! Grandma Rose, you'll be its very own grandma!", 4.56, 'dance'),
      L('egg-r4', 'Ivy', "Case closed, and welcome to town, little dragon! Wonderful work, Detective!", 4.97, 'jump'),
    ],
  },
];

export const CASE = Object.fromEntries(CASES.map(c => [c.id, c]));

// Every line of every case (for the recordings: tools/record-mystery.py).
export const caseLines = c => [...c.intro, ...c.clues.flatMap(k => k.lines), ...c.lineup, ...Object.values(c.wrong), ...c.reveal];

// The music under the scenes (made with ACE-Step: tools/make-mystery-music.py), in sounds/.
export const CASE_MUSIC = {
  intro: 'mystery-theme.m4a', // a new case: sneaky detective jazz
  clue: 'mystery-clue.m4a', // a clue: curious, tiptoeing
  lineup: 'mystery-lineup.m4a', // who did it? a drum roll
  reveal: 'mystery-solved.m4a', // solved! happy and warm
};
