// The town's people who aren't players: Penny at the Luxe Store, Rex at the tower's
// reception desk and Mayor Maple on the town square. The server runs them (in the room), so
// everyone sees them do the same things. They wander about a little, say hello when you
// come near, pet your pet, love your cool stuff, and react to fireworks, explosions,
// dancing and water balloons.
import { sanitizeLook } from './avatar.js';
import { isTacoTuesday, WEEKDAYS, weekday, seasonAt, SEASONS, SEASON_ICONS } from './seasons.js';
import { meetingOn, nextMeeting, clockAt } from './church.js';
import { BLOCKS, isSolidBlock, blockId, itemOf, shapeOf, blockMeta, blockKey, toggleDoorValue, isNightTime, DOOR_OPEN, DOOR_TOP, SHOP_TOOLS } from './blocks.js';
import { claimAt } from './claims.js';
import { liftColumn, liftStops } from './elevator.js';
import { SHOWERS } from './weather.js';
import { HOLIDAYS, nextGameHoliday } from './holidays.js';
import { showAt } from './cinema.js';
import { gameTime, stallPlaces } from './train.js';
import { VEHICLES, seatCount, toWorld } from './vehicles.js';
import { HOLD } from './cargo.js';
import { buildMap, route, nearestNode, cellKey, cellFlags, doorAt, nearGarage, closeToLand, LAND_AIR, STAND, DOOR, CLIMB, RIDE } from './homenav.js';
import { inZone } from './secretbase.js';
import { RESIDENTS } from './residents.js';
import { Outings, SHOPPERS, worldRope } from './outings.js';
import { LINES as GUARD_LINES } from './guardlines.js';
import { AIR_STAFF, sideOf } from './airline.js';

export const NPC_ACT = { idle: 0, walk: 1, wave: 2, dance: 3, pet: 4, cheer: 5, build: 6, upset: 7, aim: 8 }; // (build: one swing of the arm; upset: stamping and shaking their fists; aim: arm back, about to throw)
// How they're settled (as well as what they're doing): sitting, lying in bed, reading a book.
export const NPC_POSE = { none: 0, sit: 1, lie: 2, read: 3, readStanding: 4, hold: 5, fall: 6, chute: 7, climb: 8, build: 9 }; // (hold: both arms out in front, carrying someone teeny-weeny)

const CHUTE_AFTER = 1.3; // seconds of falling before a parachute opens (clear of the Chinook's rotors)
const pickOne = list => list[Math.floor(Math.random() * list.length)];
const nameKey = name => String(name || '').trim().toLowerCase();

export const NPCS = [
  {
    id: -1, place: 'store', name: 'Penny', title: 'Penny 🛍️', roam: 2.5, store: 'luxe',
    look: { face: 'grin', hair: 'ponytail', shirt: 'dress', pants: 'skirt', skin: '#f5c9a0', hairColor: '#c23b22', shirtColor: '#ec407a', shirtColor2: '#ffffff', pantsColor: '#ec407a', shoesColor: '#111111' },
    hello: n => [`Hi ${n}! Welcome to the Luxe Store! ✨`, `Hello again, ${n}! Got coins to spend? 🪙`, `${n}! Come and see our shiny things!`],
    tips: ['Right-click me (or the cash register) to see what\'s for sale! 🛍️', 'The Jetpack is our most popular item! 🚀', 'Everything here is one of a kind. Well, almost! ✨'],
  },
  {
    id: -2, place: 'tower', name: 'Rex', title: 'Rex 💼', roam: 2,
    look: { face: 'cool', hair: 'short', shirt: 'jacket', pants: 'jeans', skin: '#8d5a34', hairColor: '#1b1209', shirtColor: '#424242', shirtColor2: '#ffffff', pantsColor: '#111111', shoesColor: '#111111' },
    hello: n => [`Welcome to the tower, ${n}! 💼`, `Hi ${n}! The penthouse is at the top. Take the elevator! 🛗`, `Good to see you, ${n}!`],
    tips: ['Every floor has offices. The top floor has a grand piano! 🎹', 'The elevator in the corner goes all the way up to the roof. Right-click its doors and pick a floor! 🛗', 'You can sit in the office chairs. Very comfy!'],
  },
  {
    id: -3, place: 'plaza', name: 'Mayor Maple', title: 'Mayor Maple 🎩', roam: 7, club: 'gold',
    look: { face: 'smile', hair: 'none', hat: 'tophat', shirt: 'jacket', pants: 'jeans', skin: '#e8b088', hatColor: '#111111', shirtColor: '#6d4c41', shirtColor2: '#ffd54f', pantsColor: '#424242', shoesColor: '#111111' },
    hello: n => [`Hello ${n}! Welcome to town! 🎩`, `Lovely day, ${n}! Have you found the gold coins yet?`, `${n}! Have you been to the Luxe Store? It's fabulous!`],
    tips: ['🌙 They say the town square is magic at midnight... 💃', 'Gold coins pop up all over town. Walk into them to collect them! 🪙', 'Win a race and you get 3 coins! 🏁', 'You get 10 coins every day just for visiting!', 'Spend your coins at the Luxe Store by the road out of town!', 'Need more coins? The Pizza Palace is looking for delivery helpers! 🍕', 'Have you been up north? There\'s a ski resort in the snow! ⛷️', 'Sit on a fishing stool on the dock and catch some fish! 🎣 Every kind is worth coins (well, not the old boots).', 'Found a car you love? Click it with the Land Flag and it can be yours! 🔑', 'Out past the edge of the old map: a beach, a campground, a quarry and a farm! 🗺️'],
  },
  {
    id: -4, place: 'pizza', name: 'Chef Rosa', title: 'Chef Rosa 🍕', roam: 2, club: 'pizza',
    look: { face: 'grin', hair: 'buns', hat: 'tophat', shirt: 'jacket', pants: 'jeans', skin: '#d9a273', hairColor: '#2b1a10', hatColor: '#ffffff', shirtColor: '#ffffff', shirtColor2: '#e53935', pantsColor: '#1d1f24', shoesColor: '#111111' },
    hello: n => [`Hi ${n}! Welcome to the Pizza Palace! 🍕`, `${n}! Want to earn some coins? I need a delivery helper!`, `Hello ${n}! The pizzas are hot and ready! 🔥`],
    tips: ['Right-click me (or the oven) to take a pizza out for delivery. 🍕', 'Deliver it quickly and you get a tip! ⏱️', 'Driving is faster than walking! 🚗', 'Super Sneakers from the Luxe Store make deliveries zoom! 👟'],
  },
  {
    // BZ News' roving reporter: she goes from place to place around town (and to whoever's
    // playing) and reports live. Tune a TV to BZ Live to watch her.
    id: -6, place: 'plaza', name: 'Skye Summers', title: 'Skye Summers 🎤', roam: 2.5, reporter: true,
    look: { face: 'smile', hair: 'long', hat: 'none', shirt: 'jacket', pants: 'skirt', skin: '#f0c4a0', eyes: '#2e6b4f', hairColor: '#e0b04a', shirtColor: '#c62828', shirtColor2: '#ffffff', pantsColor: '#1d1f24', shoesColor: '#1d1f24' },
    hello: n => [`Hi ${n}! You're on BZ Live! Wave to everyone at home! 👋📺`, `Look, everybody, it's ${n}! 🎤`, `${n}! Want to be on TV? You just were! 📺`],
    tips: ['Tune any TV to BZ Live to watch me report! 📺', 'I go wherever the news is! 🎤'],
  },
  {
    id: -5, place: 'lodge', name: 'Coach Frost', title: 'Coach Frost ⛷️', roam: 3, club: 'speed',
    look: { face: 'cool', hair: 'short', hat: 'beanie', shirt: 'hoodie', pants: 'jeans', skin: '#f2c6a5', hairColor: '#c9b38a', hatColor: '#1e88e5', shirtColor: '#e53935', shirtColor2: '#ffffff', pantsColor: '#283593', shoesColor: '#111111' },
    hello: n => [`Hey ${n}! Ready to hit the slopes? ⛷️`, `Welcome to the lodge, ${n}! Warm up by the fire! 🔥`, `${n}! The snow is perfect today! ❄️`],
    tips: ['Grab a pair of skis from the rack by the door, then ride down the slope! ⛷️', 'Right-click the chair at the bottom of the ski lift to ride up to the top! 🚡', 'On skis: hold W to carve toward where you look, S to slow down.', 'The ice rink is super slippery. Have fun skating! ⛸️', 'Try a jump on skis! Press Space! 🏂'],
  },
  {
    // At the weather station: pay Stormy and it rains tacos.
    id: -18, place: 'weather', name: 'Stormy', title: 'Stormy ⛅', roam: 2, weather: true,
    look: { face: 'grin', hair: 'afro', hat: 'none', shirt: 'jacket', pants: 'jeans', skin: '#c68642', hairColor: '#2b1a10', shirtColor: '#1e88e5', shirtColor2: '#fdd835', pantsColor: '#37474f', shoesColor: '#fdd835' },
    hello: n => [`Hi ${n}! Today's forecast: TACOS! 🌮`, `${n}! Want to see something amazing? ⛅🌮`, `Hello ${n}! Sunny, with a chance of tacos! 🌤️🌮`],
    tips: ['Watch the sky for falling tacos! 🌮'],
  },
  {
    // Since v1.19: Architect Archie sells blueprints (shared/toys.js BLUEPRINTS) at the Build Park.
    id: -94, place: 'buildpark', name: 'Archie', title: 'Architect Archie 📐', roam: 3, store: 'blueprints',
    look: { face: 'glasses', hair: 'short', hat: 'none', shirt: 'tshirt', pants: 'jeans', extra: 'none', skin: '#c68642', hairColor: '#1b1209', shirtColor: '#1e88e5', shirtColor2: '#ffffff', pantsColor: '#37474f', shoesColor: '#111111' },
    hello: n => [`Hi ${n}! Want to build something BIG? 📐🏰`, `${n}! One click, one castle! 🏰✨`],
    tips: ['Hold a blueprint and click: instant castle! 🏰', 'Build on your own land and it stays! 🚩', 'I have rockets, pirate ships and robots! 🚀'],
  },
  {
    // Since v1.19: Captain Comet sells superpowers on the town square.
    id: -95, place: 'heroes', name: 'Captain Comet', title: 'Captain Comet 🦸', roam: 0, store: 'heroes',
    look: { face: 'cool', hair: 'spiky', hat: 'none', shirt: 'superhero', pants: 'leggings', extra: 'cape', skin: '#e8b088', hairColor: '#fdd835', hatColor: '#d32f2f', shirtColor: '#1e88e5', shirtColor2: '#d32f2f', pantsColor: '#1e88e5', shoesColor: '#d32f2f', extraColor: '#d32f2f' },
    hello: n => [`Hey ${n}! Ready to be a hero? 🦸⚡`, `${n}! Superpowers, right here! 🕸️✨`],
    tips: ['Every hero needs a superpower! 🦸', 'Save up: heroes work hard! 💪🪙', 'Big jobs pay big coins: 📦🔍'],
  },
  {
    // Since v1.19: Dash's Express Courier: a timed route of deliveries (see startTask in game.js).
    id: -96, place: 'courier', name: 'Dash', title: 'Dash 📦', roam: 0, job: 'courier',
    look: { face: 'grin', hair: 'short', hat: 'cap', shirt: 'jacket', pants: 'shorts', extra: 'none', skin: '#8d5524', hairColor: '#1b1209', hatColor: '#fb8c00', shirtColor: '#fb8c00', shirtColor2: '#3e2723', pantsColor: '#3e2723', shoesColor: '#111111' },
    hello: n => [`${n}! Got packages that need to go FAST! 📦⏱️`, `Hi ${n}! Want a big delivery job? 📦`],
    tips: ['Take every package to its house before time runs out! 📦', 'A car is faster! 🚗💨'],
  },
  {
    // Since v1.19: Inspector Ivy's mysteries: follow the clues round town (see startTask in game.js).
    id: -97, place: 'detective', name: 'Ivy', title: 'Inspector Ivy 🔍', roam: 0, job: 'detective',
    look: { face: 'glasses', hair: 'bob', hat: 'beret', shirt: 'jacket', pants: 'jeans', extra: 'scarf', skin: '#f1c27d', hairColor: '#6d4c41', hatColor: '#5d4037', shirtColor: '#8d6e63', shirtColor2: '#ffffff', pantsColor: '#37474f', shoesColor: '#111111', extraColor: '#c62828' },
    hello: n => [`${n}! I have a mystery for you! 🔍`, `Psst, ${n}! Can you solve a case? 🕵️`],
    tips: ['Follow the clues to find the treasure! 🔍', 'Warmer… warmer… HOT! 🔥'],
  },
  {
    // Since v1.62: Winnie at the Bus Depot: drive a city bus round a route (busline.js).
    id: -124, place: 'busdepot', name: 'Winnie', title: 'Winnie 🚌', roam: 0, job: 'bus',
    look: { face: 'glasses', hair: 'bob', hat: 'cap', shirt: 'jacket', pants: 'jeans', extra: 'none', skin: '#c68642', hairColor: '#4e342e', hatColor: '#1565c0', shirtColor: '#1565c0', shirtColor2: '#ffd54f', pantsColor: '#263238', shoesColor: '#111111' },
    hello: n => [`Hi ${n}! Want to drive a bus? 🚌`, `${n}! I need a bus driver! 🚌🪙`],
    tips: ['Stop at every bus stop to get paid! 🚌', 'Follow the blue line! 🟦', 'Wait for everybody to get on! 🚏'],
  },
  {
    // Since v1.44: builders for hire (builders.js), at the Build Park too.
    id: -98, place: 'buildpark', name: 'Frankie', title: 'Foreman Frankie 👷', roam: 3, foreman: true,
    look: { face: 'grin', hair: 'short', hat: 'cap', shirt: 'jacket', pants: 'jeans', skin: '#8d5524', hairColor: '#1b1209', hatColor: '#fdd835', shirtColor: '#fb8c00', shirtColor2: '#fdd835', pantsColor: '#37474f', shoesColor: '#5d4037' },
    hello: n => [`Hi ${n}! Need some builders? 👷`, `${n}! My crew can build anything! 🏙️🐉`],
    tips: ['Hire three builders and it goes faster! 👷', 'You can hire us from the pause menu too! 👷', 'We can build dragons and volcanoes! 🐉'],
  },
  {
    // At the Build Park: Builder Bea's picture cards (build challenges: see challenges.js).
    id: -19, place: 'buildpark', name: 'Builder Bea', title: 'Builder Bea 🏗️', roam: 4, club: 'builder', challenges: true,
    look: { face: 'grin', hair: 'ponytail', hat: 'cap', shirt: 'jacket', pants: 'jeans', skin: '#e8b088', hairColor: '#8d4a1f', hatColor: '#fdd835', shirtColor: '#fb8c00', shirtColor2: '#fdd835', pantsColor: '#1565c0', shoesColor: '#5d4037' },
    hello: n => [`Hi ${n}! Want a building challenge? 🏗️`, `${n}! Build something amazing on your land! 🔨`, `Hello ${n}! I've got picture cards for you! 🃏`],
    tips: ['Pick a picture card and build what you see! 🃏', 'Build it on your own land, then show me! 🚩'],
  },
  {
    // On the town square: Coach Kai starts games of Tag and Hide-and-seek (see playground.js).
    id: -20, place: 'coach', name: 'Coach Kai', title: 'Coach Kai 🏃', roam: 3, coach: true,
    look: { face: 'grin', hair: 'spiky', hat: 'cap', shirt: 'jersey', pants: 'sweatpants', skin: '#b07548', hairColor: '#1b1209', hatColor: '#e53935', shirtColor: '#e53935', shirtColor2: '#ffffff', pantsColor: '#283593', shoesColor: '#ffffff' },
    hello: n => [`Hey ${n}! Want to play a game? 🏃🙈`, `${n}! Tag or hide-and-seek? 🏃`, `Hi ${n}! Let's play! 🎉`],
    tips: ['Talk to me to start a game! 🏃'],
  },
  // The town's kids: they play on the square, and join in the games when there aren't many players.
  {
    id: -21, place: 'kids', name: 'Max', title: 'Max 🧢', roam: 5, kid: true,
    look: { face: 'grin', hair: 'short', hat: 'cap', shirt: 'tshirt', pants: 'shorts', skin: '#f5c9a0', hairColor: '#c9a35a', hatColor: '#1e88e5', shirtColor: '#43a047', pantsColor: '#5d4037', shoesColor: '#ffffff' },
    hello: n => [`Hi ${n}! Wanna play tag? 🏃`, `${n}! Ask Coach Kai for a game! 🙈`],
    tips: ['Tag! You\'re it! 👉', 'I\'m super fast! 🏃💨'],
  },
  {
    id: -22, place: 'kids', name: 'Zoe', title: 'Zoe 🎀', roam: 5, kid: true,
    look: { face: 'smile', hair: 'buns', shirt: 'dress', pants: 'skirt', skin: '#8d5a34', hairColor: '#1b1209', shirtColor: '#ec407a', shirtColor2: '#ffffff', pantsColor: '#ec407a', shoesColor: '#fdd835' },
    hello: n => [`Hi ${n}! I'm the best at hiding! 🙈`, `${n}! Let's play hide-and-seek! 👀`],
    tips: ['I know the BEST hiding spots! 🤫', 'Hee hee! 🙈'],
  },
  {
    id: -23, place: 'kids', name: 'Ava', title: 'Ava 🌟', roam: 5, kid: true,
    look: { face: 'starry', hair: 'long', shirt: 'striped', pants: 'jeans', skin: '#e8b088', hairColor: '#e0b04a', shirtColor: '#7e57c2', shirtColor2: '#ffffff', pantsColor: '#1565c0', shoesColor: '#e53935' },
    hello: n => [`Hi ${n}! Play with us! 🌟`, `${n}! Bet you can't catch me! 🏃`],
    tips: ['Ready, set, GO! 🏃', 'Tag is my favorite! 🌟'],
  },
  // ---------- The other stores' shopkeepers ----------
  {
    // Out on the Outer Loop: the grocery store (food for your lunchbox 🍱).
    id: -24, place: 'shop_grocery', name: 'Gus', title: 'Gus 🛒', roam: 2, store: 'grocery',
    look: { face: 'grin', hair: 'short', hat: 'cap', shirt: 'tshirt', pants: 'jeans', skin: '#d39a6a', hairColor: '#3b2314', hatColor: '#43a047', shirtColor: '#43a047', shirtColor2: '#ffffff', pantsColor: '#37474f', shoesColor: '#111111' },
    hello: n => [`Hi ${n}! Hungry? 🍎🍌🥪`, `Welcome to FreshMart, ${n}! Everything's fresh! 🛒`, `${n}! Fill up your lunchbox! 🍱`], tips: ['Fresh fruit and sandwiches! 🍎', 'Hungry? You slow down! Eat something! 🍽️'],
  },
  {
    // Casa Fiesta, the Mexican restaurant (Taco Tuesday: free tacos!).
    id: -25, place: 'shop_fiesta', name: 'Luis', title: 'Luis 🌮', roam: 2, store: 'fiesta',
    look: { face: 'grin', hair: 'short', hat: 'none', shirt: 'tshirt', pants: 'jeans', extra: 'none', skin: '#b07548', hairColor: '#1b1209', shirtColor: '#ffffff', shirtColor2: '#e53935', pantsColor: '#37474f', shoesColor: '#3b2314' },
    hello: (n, room) => (isTacoTuesday(room?.day) ? [`¡Hola ${n}! It's TACO TUESDAY! 🌮🎉 Free tacos!`, `${n}! ¡Fiesta! Free tacos today! 🌮🌮🌮`] : [`¡Hola ${n}! Welcome to Casa Fiesta! 🌮`, `${n}! Hungry? Try a burrito! 🌯`]),
    tips: ['Tacos, burritos and cold drinks! 🌮', 'Taco Tuesday: free tacos! 🌮🎉', '¡Buen provecho! 😋'],
  },
  {
    // Mateo plays his guitar at Casa Fiesta (on Taco Tuesday, the whole band plays: 🎺🎸🎶).
    id: -27, place: 'shop_fiesta', name: 'Mateo', title: 'Mateo 🎸', roam: 2, club: 'foodie',
    look: { face: 'cool', hair: 'short', hat: 'cowboy', shirt: 'jacket', pants: 'jeans', extra: 'none', skin: '#d39a6a', hairColor: '#1b1209', hatColor: '#111111', shirtColor: '#111111', shirtColor2: '#ffd54f', pantsColor: '#111111', shoesColor: '#3b2314' },
    hello: (n, room) => (isTacoTuesday(room?.day) ? [`🎺🎸🎶 ¡Fiesta, ${n}!`, `🎶 Dance with us, ${n}! 💃`] : [`🎸 Hola ${n}!`, `🎶 Come back on Taco Tuesday, ${n}! 🌮`]),
    tips: ['I love this song! 🎶', 'The whole band is here! 🎺', 'Come and dance! 💃'],
  },
  {
    // The church: Sister Grace welcomes everyone in the foyer (any day). On Sundays there's a
    // meeting in the chapel (see church.js and churchui.js).
    id: -28, place: 'church', name: 'Sister Grace', title: 'Sister Grace ⛪', roam: 2,
    look: { face: 'smile', hair: 'buns', hat: 'none', shirt: 'dress', pants: 'skirt', extra: 'none', skin: '#8d5a34', hairColor: '#1b1209', shirtColor: '#26a69a', shirtColor2: '#ffffff', pantsColor: '#26a69a', shoesColor: '#111111' },
    hello: (n, room) => {
      const now = meetingOn(room?.day, room?.time);
      if (now) return [`Welcome, ${n}! We're so glad you came! 😊`, `Hi ${n}! ${now.icon} ${now.name} is in the chapel. Come on in!`];
      const next = nextMeeting(room?.day || 0, room?.time || 0), m = next?.meeting;
      const when = !next ? '' : next.days === 0 ? `today at ${clockAt(m.start)}` : `${WEEKDAYS[weekday((room?.day || 0) + next.days)]} at ${clockAt(m.start)}`;
      return [`Hello ${n}! Welcome! 😊`, m ? `Hi ${n}! ${m.icon} ${m.name}: ${when}! Come join us!` : `Hi ${n}! ⛪`];
    },
    tips: ['⛪ Sun 9 AM · 🔥 Sun 7 PM', '🎉 Youth Night: Wed 6 PM! 🎁', 'Everyone is welcome here! 🤝', 'Jesus Christ loves everyone! ❤️'],
  },
  {
    // Trendy Threads, upstairs at the mall (since v1.13): Bella sells clothes and things to wear.
    id: -93, place: 'mall_threads', name: 'Bella', title: 'Bella 👗', roam: 1.5, store: 'threads',
    look: { face: 'glasses', hair: 'bob', hat: 'beret', shirt: 'sweater', pants: 'leggings', extra: 'scarf', skin: '#e8b088', hairColor: '#3b2314', hatColor: '#e53935', shirtColor: '#ab47bc', shirtColor2: '#ffffff', pantsColor: '#37474f', shoesColor: '#111111', extraColor: '#fdd835' },
    hello: n => [`Hi ${n}! Love your style! 👗✨`, `Welcome to Trendy Threads, ${n}! 👓🎩`],
    tips: ['Dresses, glasses, hats and scarves! 👗', 'Try it all on: 🎨 Customize! ✨', 'Hats at Costume Corner too! 🎭', 'Sam has sports stuff downstairs! 🥇', 'New hairdos at Snip & Style! 💇'],
  },
  // Paradise Market, on the island (since v1.52: isle.js).
  {
    id: -221, place: 'shop_tiki', name: 'Nalu', title: 'Nalu 🗿', roam: 1, store: 'tiki', isle: true,
    look: { face: 'grin', hair: 'short', hat: 'none', shirt: 'hawaiian', pants: 'shorts', skin: '#b07548', hairColor: '#1b1209', shirtColor: '#ff7043', shirtColor2: '#ffeb3b', pantsColor: '#fff3e0', shoesColor: '#8d6e63' },
    hello: n => [`Aloha, ${n}! 🗿🌺`, `${n}! Surf is up! 🏄`], tips: ['Tiki heads, flamingos and volcanoes! 🗿', 'Decorate your island home! 🗿', 'Surf is up! 🌊'],
  },
  {
    id: -222, place: 'shop_coconut', name: 'Lani', title: 'Lani 🥥', roam: 1, store: 'coconut', isle: true,
    look: { face: 'smile', hair: 'long', hat: 'none', shirt: 'tshirt', pants: 'skirt', skin: '#c68642', hairColor: '#2b1a10', shirtColor: '#26a69a', shirtColor2: '#ffffff', pantsColor: '#ffca28', shoesColor: '#8d6e63' },
    hello: n => [`Aloha, ${n}! 🥥🍹`, `${n}! Try the pineapple! 🍍`], tips: ['This drink makes you run fast! 🍹', 'Coconuts make you jump high! 🥥', 'Pineapple makes you run fast AND jump high! 🍍'],
  },
  {
    id: -223, place: 'shop_cityhall', name: 'Mika', title: 'Mika 🏗️', roam: 1, store: 'cityhall', isle: true,
    look: { face: 'glasses', hair: 'bob', hat: 'cap', shirt: 'jacket', pants: 'jeans', skin: '#f1c9a5', hairColor: '#3e2723', hatColor: '#ffb300', shirtColor: '#ffb300', shirtColor2: '#ffffff', pantsColor: '#37474f', shoesColor: '#212121' },
    hello: n => [`Hi ${n}! What should the city build next? 🏗️`, `${n}! My builders are super fast! 👷`], tips: ['Pick what the city builders make next! 👷', 'Turbo Builders work twice as fast! ⚡', 'You can buy more island land here! 🏝️'],
  },
  {
    // Down in the subway (since v1.11): the snack stands at two of the stations (train.js).
    id: -91, place: 'subway_snacks', name: 'Min-ji', title: 'Min-ji 🍙', roam: 0, store: 'subway',
    look: { face: 'smile', hair: 'long', hat: 'none', shirt: 'hoodie', pants: 'jeans', extra: 'none', skin: '#f1d0b0', hairColor: '#1b1b1b', hatColor: '#1e88e5', shirtColor: '#1e88e5', shirtColor2: '#ffffff', pantsColor: '#263238', shoesColor: '#fafafa' },
    hello: n => [`Annyeong, ${n}! Kimbap? Banana milk? 🍙🍌`, `Hi ${n}! Snack for the ride? 🚇`],
    tips: ['🚇 Ride through 5 stations without going up! 🤫', 'Snacks and juice for the ride! 🧃', 'Sit down on the train and watch the screens! 📺', 'Some riders dance on the train! 💃', 'Watch the screen doors! 🚪'],
  },
  {
    id: -92, place: 'subway_snacks2', name: 'Jay', title: 'Jay 🥨', roam: 0, store: 'subway',
    look: { face: 'grin', hair: 'short', hat: 'cap', shirt: 'tshirt', pants: 'shorts', extra: 'none', skin: '#8d5524', hairColor: '#2b1a10', hatColor: '#e53935', shirtColor: '#fdd835', shirtColor2: '#ffffff', pantsColor: '#1565c0', shoesColor: '#111111' },
    hello: n => [`Hey ${n}! Hot pretzels! 🥨`, `Welcome down, ${n}! Juice box? 🧃`],
    tips: ['🚇 Ride through 5 stations without going up! 🤫', 'Snacks and juice for the ride! 🧃', 'The next train is on the screen! 📺', 'Wait behind the glass doors! 🚪'],
  },
  {
    // Fun Land: Pete at his snack stand (popcorn, cotton candy, ice cream, corn dogs, lemonade).
    id: -68, place: 'funland_snacks', name: 'Pete', title: 'Pete 🍿', roam: 1.5, store: 'funland',
    look: { face: 'grin', hair: 'short', hat: 'party', shirt: 'striped', pants: 'jeans', extra: 'none', skin: '#f5c9a0', hairColor: '#c23b22', hatColor: '#fdd835', shirtColor: '#e53935', shirtColor2: '#ffffff', pantsColor: '#37474f', shoesColor: '#111111' },
    hello: n => [`Step right up, ${n}! Popcorn! Cotton candy! 🍿🍭`, `Hi ${n}! Ridden the roller coaster yet? 🎢`],
    tips: ['Popcorn, ice cream and hot dogs! 🍿', 'Right-click a ride\'s red gate 🎟️ to ride it!', 'The roller coaster gate is at the end of the middle path! 🎢', 'The Ferris wheel goes REALLY high! Its gate is by the wheel 🎡', 'Bumper cars: hop in one (E) and bump into everybody! 🚗💥', 'Right-click the merry-go-round to ride it! 🎠'],
  },
  {
    // The zoo: Zookeeper Zara (she runs the Zookeepers club).
    id: -69, place: 'zookeeper', name: 'Zookeeper Zara', title: 'Zookeeper Zara 🦓', roam: 3, club: 'zoo',
    look: { face: 'smile', hair: 'braids', hat: 'cowboy', shirt: 'tshirt', pants: 'shorts', extra: 'none', skin: '#8d5a34', hairColor: '#1b1209', hatColor: '#c8a165', shirtColor: '#558b2f', shirtColor2: '#ffffff', pantsColor: '#a1887f', shoesColor: '#5d4037' },
    hello: n => [`Welcome to the zoo, ${n}! 🦁🐘🦒`, `Hi ${n}! The animals love a snack! 🍎`],
    tips: ['Elephants and monkeys love bananas! 🍌', 'Right-click an animal to feed it! 🍱', 'The penguins love their pool! 🐧'],
  },
  {
    // Sunny Acres Farm: Farmer Wren in the yard (she runs the Farmhands club), and Grandma June at
    // the farm stand (fresh eggs, honey toast and apple pie).
    id: -72, place: 'farm', name: 'Farmer Wren', title: 'Farmer Wren 🌾', roam: 4, club: 'farm',
    look: { face: 'grin', hair: 'braids', hat: 'straw', shirt: 'striped', pants: 'jeans', extra: 'none', skin: '#f1c27d', hairColor: '#a0632b', hatColor: '#e8c872', shirtColor: '#c62828', shirtColor2: '#ffffff', pantsColor: '#1e3a8a', shoesColor: '#5d4037' },
    hello: n => [`Howdy, ${n}! Welcome to the farm! 🐄🌻`, `Hi ${n}! The animals love a pat! 🐑`],
    tips: ['Fresh milk and eggs every day! 🥚', 'Right-click an animal to pet it! 🐴', 'Pick the crops in the fields! They grow back 🥕🍓🎃', 'Hop on a tractor and take it for a spin! 🚜', 'The hayloft is up the ladder in the barn! 🌾'],
  },
  {
    id: -73, place: 'farm_stand', name: 'Grandma June', title: 'Grandma June 🥧', roam: 1.5, store: 'farm',
    look: { face: 'smile', hair: 'buns', hat: 'none', shirt: 'dress', pants: 'skirt', extra: 'none', skin: '#ffe0c4', hairColor: '#e8e8e8', hatColor: '#000000', shirtColor: '#7cb342', shirtColor2: '#ffffff', pantsColor: '#7cb342', shoesColor: '#5d4037' },
    hello: n => [`Hello, dear ${n}! Fresh pie today! 🥧`, `Hi ${n}! Hungry? 🥚🍯`],
    tips: ['Eggs, honey and pie! 🥧', 'Baked it this morning! 🥧'],
  },
  {
    // Thunder Raceway: Racer Rio in the pit garage.
    id: -74, place: 'raceway_pit', name: 'Racer Rio', title: 'Racer Rio 🏎️', roam: 3,
    look: { face: 'cool', hair: 'short', hat: 'cap', shirt: 'jersey', pants: 'jeans', extra: 'none', skin: '#c68642', hairColor: '#1b1209', hatColor: '#e53935', shirtColor: '#e53935', shirtColor2: '#ffffff', pantsColor: '#212121', shoesColor: '#ffffff' },
    hello: n => [`Ready to race, ${n}? 🏁`, `Hey ${n}! Grab a kart! 🏎️`],
    tips: ['Go, go, go! 🏁', 'Hop in a kart (E) and drive out onto the track! 🏎️', 'Go all the way round, past the start line: your lap time shows at the top! ⏱️', 'Wait for the lights: red, red, red… GREEN! 🚦', 'Beat your best lap for coins! A new track record: 10 more! 🏆', 'Brake a little before the corners! 🛑'],
  },
  {
    // The Space Center: Commander Nova in Mission Control (she runs the Space Cadets club).
    id: -75, place: 'space_control', name: 'Commander Nova', title: 'Commander Nova 🚀', roam: 3, club: 'space',
    look: { face: 'smile', hair: 'ponytail', hat: 'none', shirt: 'jacket', pants: 'jeans', extra: 'none', skin: '#8d5524', hairColor: '#1b1209', hatColor: '#000000', shirtColor: '#eceff1', shirtColor2: '#1e88e5', pantsColor: '#eceff1', shoesColor: '#263238' },
    hello: n => [`Welcome to the Space Center, ${n}! 🚀`, `Ready for liftoff, ${n}? 👩‍🚀`],
    tips: ['You can see the whole world from up there! 🌍', 'Right-click the gate by the tower to fly! 🚀', 'Friends can hop in too: you wait 15 seconds for them 👫', 'The capsule comes down on parachutes! 🪂', 'Visit the Space Museum next door! 🪐'],
  },
  {
    // The stadium: Referee Rita by the way in (she runs the Soccer Stars club).
    id: -76, place: 'stadium_gate', name: 'Referee Rita', title: 'Referee Rita ⚽', roam: 3, club: 'soccer',
    look: { face: 'grin', hair: 'ponytail', hat: 'cap', shirt: 'striped', pants: 'shorts', extra: 'none', skin: '#e0ac69', hairColor: '#6d3b16', hatColor: '#111111', shirtColor: '#111111', shirtColor2: '#ffffff', pantsColor: '#111111', shoesColor: '#ffffff' },
    hello: n => [`Ready to play, ${n}? ⚽`, `Hi ${n}! The ball's on the field! 🏟️`],
    tips: ['Kick it in the goal! ⚽', 'Run into the ball to kick it! ⚽', 'Sprint (Shift) for a BIG kick! 💥', 'Look up a little to chip it into the air! ⬆️', '🔴 Red scores in the blue goal, 🔵 Blue in the red one!'],
  },
  {
    // Putt Putt Paradise: Caddie Cal by the clubhouse (he runs the Golf Pros club).
    id: -77, place: 'golf_hut', name: 'Caddie Cal', title: 'Caddie Cal ⛳', roam: 3, club: 'golf',
    look: { face: 'grin', hair: 'short', hat: 'cap', shirt: 'tshirt', pants: 'shorts', extra: 'none', skin: '#f1c27d', hairColor: '#a0632b', hatColor: '#ffffff', shirtColor: '#43a047', shirtColor2: '#ffffff', pantsColor: '#f5f5dc', shoesColor: '#ffffff' },
    hello: n => [`Fore! Welcome, ${n}! ⛳`, `Hi ${n}! Nine holes of fun! 🏌️`],
    tips: ['Aim carefully! ⛳', 'Stand on a tee and press G to put your ball down! (On a phone: 💃)', 'G starts the power meter, G again putts! 💪', 'Time the windmill: wait for the gap! 🌬️', 'The loop needs a BIG putt! 🔁', 'Splash! The pond costs you a stroke 💦'],
  },
  {
    // Ramp City Skate Park: Skater Zed by the way in (he runs the Skaters club).
    id: -78, place: 'skatepark_host', name: 'Skater Zed', title: 'Skater Zed 🛹', roam: 4, club: 'skate',
    look: { face: 'cool', hair: 'long', hat: 'beanie', shirt: 'hoodie', pants: 'jeans', extra: 'none', skin: '#c68642', hairColor: '#f3d98b', hatColor: '#e53935', shirtColor: '#6a1b9a', shirtColor2: '#ffffff', pantsColor: '#37474f', shoesColor: '#212121' },
    hello: n => [`Yo ${n}! Grab a board! 🛹`, `Hey ${n}! Hit the ramps! 🤙`],
    tips: ['Try a spin! 🛹', 'Hop on a board or a bike (E), then ride up a ramp FAST! 🛹', 'In the air: A and D spin you round! 🌀', 'Space in the air does a flip! 🙃', 'Land facing the way you\'re going, or backwards for a Fakie! 🤙'],
  },
  {
    // The hospital: Dr. Hart at the reception desk (she runs the Paramedics club).
    id: -79, place: 'hospital_desk', name: 'Dr. Hart', title: 'Dr. Hart 🩺', roam: 2, club: 'medic',
    look: { face: 'smile', hair: 'buns', hat: 'none', shirt: 'jacket', pants: 'jeans', extra: 'none', skin: '#e0ac69', hairColor: '#3b2314', hatColor: '#000000', shirtColor: '#ffffff', shirtColor2: '#90caf9', pantsColor: '#1e88e5', shoesColor: '#ffffff' },
    hello: n => [`Hello ${n}! How are you feeling? 🩺`, `Hi ${n}! Ouchie? Lie down in a bed! 🛏️`],
    tips: ['A rest in bed makes you all better! 🛏️', 'Hurt 🤕? Lie down in one of our beds and you\'ll feel better!', 'The ambulances are out front: G for the siren! 🚑', 'Bring a hurt friend in the ambulance, stop in the bay out front! 🚑', 'Eat well and be careful up high! 🍎'],
  },
  {
    // The school: Ms. Lee in her classroom (she runs the Honor Roll club, and asks quiz questions).
    id: -80, place: 'school_class', name: 'Ms. Lee', title: 'Ms. Lee 🍎', roam: 2, club: 'school', quiz: true,
    look: { face: 'smile', hair: 'long', hat: 'none', shirt: 'dress', pants: 'skirt', extra: 'none', skin: '#f1c27d', hairColor: '#1b1209', hatColor: '#000000', shirtColor: '#7e57c2', shirtColor2: '#ffffff', pantsColor: '#7e57c2', shoesColor: '#3b2314' },
    hello: n => [`Good morning, ${n}! Ready to learn? 🍎`, `Hi ${n}! Want a quiz question? ✏️`],
    tips: ['Learning is fun! 📚', 'Talk to me for a quiz question! Get it right for coins 🪙', 'The library is full of books: right-click a bookshelf to read 📚', 'The school bus is out front: lots of seats for friends! 🚌'],
  },
  {
    // The mall: a shopkeeper at each of its stores.
    id: -81, place: 'mall_food', name: 'Benny', title: 'Benny 🍔', roam: 1.5, store: 'foodcourt',
    look: { face: 'grin', hair: 'short', hat: 'cap', shirt: 'tshirt', pants: 'jeans', extra: 'none', skin: '#d39a6a', hairColor: '#1b1209', hatColor: '#e53935', shirtColor: '#fdd835', shirtColor2: '#ffffff', pantsColor: '#263238', shoesColor: '#111111' },
    hello: n => [`Hungry, ${n}? 🍔🍟`, `Hi ${n}! Fresh noodles! 🍜`],
    tips: ['Burgers, noodles and sushi! 🍔'],
  },
  {
    id: -82, place: 'mall_candy', name: 'Coco', title: 'Coco 🍬', roam: 1.5, store: 'candy',
    look: { face: 'starry', hair: 'pigtails', hat: 'none', shirt: 'striped', pants: 'skirt', extra: 'none', skin: '#f5c9a0', hairColor: '#ec407a', hatColor: '#000000', shirtColor: '#f48fb1', shirtColor2: '#ffffff', pantsColor: '#ab47bc', shoesColor: '#ffffff' },
    hello: n => [`Sweet treats, ${n}! 🍬`, `Hi ${n}! Try a cupcake! 🧁`],
    tips: ['Chocolate, donuts and cupcakes! 🧁'],
  },
  {
    id: -83, place: 'mall_sports', name: 'Sam', title: 'Sporty Sam 🛹', roam: 1.5, store: 'sports',
    look: { face: 'cool', hair: 'spiky', hat: 'cap', shirt: 'jersey', pants: 'shorts', extra: 'none', skin: '#8d5524', hairColor: '#1b1209', hatColor: '#1e88e5', shirtColor: '#1e88e5', shirtColor2: '#ffffff', pantsColor: '#263238', shoesColor: '#ffffff' },
    hello: n => [`Want your own board, ${n}? 🛹`, `Hi ${n}! Bikes and boards! 🚲`],
    tips: ['Pick a board or a bike! 🚲', 'Your own skateboard goes wherever you go! Try the skate park 🛹'],
  },
  {
    id: -84, place: 'mall_costume', name: 'Mimi', title: 'Mimi 🎭', roam: 1.5, store: 'costume',
    look: { face: 'wink', hair: 'curly', hat: 'pirate', shirt: 'dress', pants: 'skirt', extra: 'cape', skin: '#ffe0c4', hairColor: '#c23b22', hatColor: '#1d1f24', shirtColor: '#7b1fa2', shirtColor2: '#ffffff', pantsColor: '#7b1fa2', shoesColor: '#111111', extraColor: '#e53935' },
    hello: n => [`Ahoy, ${n}! Try on a hat! 🏴‍☠️`, `Hi ${n}! Dress up time! 🎭`],
    tips: ['Be a pirate, a chef or a bunny! 🎭'],
  },
  {
    // BuildZone Airport: Ace, who sells aircraft (Sky High Aircraft, since v0.72).
    id: -89, place: 'airport', name: 'Ace', title: 'Ace 🛩️ Sky High Aircraft', roam: 2, store: 'hangar',
    look: { face: 'grin', hair: 'short', hat: 'cap', shirt: 'jacket', pants: 'jeans', extra: 'none', skin: '#f1c27d', hairColor: '#b0702a', hatColor: '#4fc3f7', shirtColor: '#0277bd', shirtColor2: '#ffffff', pantsColor: '#37474f', shoesColor: '#3e2723' },
    hello: n => [`Hey ${n}! Want your very own aircraft? 🛩️`, `${n}! Helicopters, planes, even a jet! ✈️🚁`],
    tips: ['🚁 400 · 🛩️ 350 · ✈️ 600 · 🚀 900 🪙', 'Right-click me to see them! 🛩️', 'Jump out of a helicopter up high and your parachute opens! 🪂', 'Done with it? BuildZone Motors buys it back for half! 💰', 'Low on fuel? Park by a ⛽ pump at the edge of the apron!'],
  },
  {
    // The Starlight Cinema: Usher Ollie at the snack counter.
    id: -85, place: 'cinema_snacks', name: 'Ollie', title: 'Usher Ollie 🎬', roam: 1.5, store: 'cinema',
    look: { face: 'smile', hair: 'short', hat: 'cap', shirt: 'jacket', pants: 'jeans', extra: 'none', skin: '#f1c27d', hairColor: '#3b2314', hatColor: '#b71c1c', shirtColor: '#b71c1c', shirtColor2: '#ffd54f', pantsColor: '#111111', shoesColor: '#111111' },
    hello: n => [`Enjoy the show, ${n}! 🎬`, `Popcorn, ${n}? 🍿`],
    tips: ['Get some popcorn for the movie! 🍿', 'Find a seat in the theater and right-click it to sit! 🪑', 'A new movie starts every couple of minutes! 🎬'],
  },
  {
    // The Bookworm Library (since v1.2): Ms. Page at the front desk lends you books.
    id: -90, place: 'library_desk', name: 'Ms. Page', title: 'Ms. Page 📚', roam: 1.5, library: true,
    look: { face: 'smile', hair: 'topbun', hat: 'none', shirt: 'dress', pants: 'skirt', extra: 'none', skin: '#c68642', hairColor: '#5d4037', hatColor: '#000000', shirtColor: '#7e57c2', shirtColor2: '#ffffff', pantsColor: '#4527a0', shoesColor: '#3e2723', extraColor: '#212121' },
    hello: n => [`Welcome to the library, ${n}! 📚`, `Hello ${n}! Looking for a good book? 📖`],
    tips: ['👻 Shh... someone reads in here at night! 🌙', 'Shh, people are reading! 🤫', 'Right-click me to borrow a book! 📖', 'You can borrow 3 books at a time. 📚', 'Have you been up to the loft? 🪜', 'The book about the tiny ant is my favorite! 🐜', 'Have you read the one about the littlest giant? 🗻'],
  },
  {
    // Castle Brightstone: Queen Elara and King Roland by the throne (the queen runs the Royal
    // Treasure Hunters), and Sir Pip guarding the gate.
    id: -86, place: 'castle_throne', name: 'Queen Elara', title: 'Queen Elara 👑', roam: 2, club: 'castle',
    look: { face: 'smile', hair: 'princess', hat: 'crown', shirt: 'dress', pants: 'skirt', extra: 'cape', skin: '#e0ac69', hairColor: '#d9a441', hatColor: '#ffcf3f', shirtColor: '#6a1b9a', shirtColor2: '#ffd54f', pantsColor: '#6a1b9a', shoesColor: '#ffcf3f', extraColor: '#c62828' },
    hello: n => [`Welcome to my castle, ${n}! 👑`, `Greetings, brave ${n}! Seek the treasure! 🏆`],
    tips: ['Look everywhere for my trophies! 🏆', 'Five golden trophies are hidden in my castle! Find them all! 🏆', 'One is down in the dungeon… 🔒', 'Climb the towers: the view is wonderful! 🏰', 'Try sitting on the throne! 🪑'],
  },
  {
    id: -87, place: 'castle_throne', name: 'King Roland', title: 'King Roland 🤴', roam: 2,
    look: { face: 'grin', hair: 'short', hat: 'crown', shirt: 'jacket', pants: 'jeans', extra: 'cape', skin: '#c68642', hairColor: '#3b2314', hatColor: '#ffcf3f', shirtColor: '#1a237e', shirtColor2: '#ffd54f', pantsColor: '#1a237e', shoesColor: '#3b2314', extraColor: '#c62828' },
    hello: n => [`Hail, ${n}! 🤴`, `A visitor! Welcome, ${n}! 🏰`],
    tips: ['I live in this castle! 🏰', 'Pull the lever by the gate to raise the drawbridge! 🔱', 'The knights keep us safe! 🛡️'],
  },
  {
    id: -88, place: 'castle_gate', name: 'Sir Pip', title: 'Sir Pip 🛡️', roam: 3,
    look: { face: 'cool', hair: 'none', hat: 'viking', shirt: 'jacket', pants: 'jeans', extra: 'cape', skin: '#f1c27d', hairColor: '#1b1209', hatColor: '#9aa3ad', shirtColor: '#9aa3ad', shirtColor2: '#ffffff', pantsColor: '#607d8b', shoesColor: '#37474f', extraColor: '#1e88e5' },
    hello: n => [`Halt! Oh, it's you, ${n}! Come in! 🛡️`, `Welcome to Castle Brightstone, ${n}! ⚔️`],
    tips: ['I guard the castle! 🛡️', 'The lever by the gate works the drawbridge! 🔱', 'Walk along the top of the walls: up the steps by the gate! 🏰'],
  },
  {
    // BuildZone Motors: Dealer Dana, at the sales desk in the showroom.
    id: -71, place: 'dealer_desk', name: 'Dealer Dana', title: 'Dealer Dana 🚗', roam: 1,
    look: { face: 'smile', hair: 'ponytail', hat: 'none', shirt: 'jacket', pants: 'jeans', extra: 'none', skin: '#e0ac69', hairColor: '#6d3b16', hatColor: '#000000', shirtColor: '#1a237e', shirtColor2: '#ffffff', pantsColor: '#263238', shoesColor: '#111111' },
    hello: n => [`Welcome to BuildZone Motors, ${n}! 🚗✨`, `${n}! Looking for a new ride? 🔑`],
    tips: ['Right-click any car to buy it! 💰', '🚗 30 · 🛻 45 · 🚐 60 · 🏎️ 90 · 🚙 120 · 🚌 200 🪙', 'The fanciest ones are in here, in the showroom! ✨', 'Buy one and only you can drive it! 🔑', 'Sold one? A new car rolls onto the lot soon! 🚚', 'Done with a car you bought? Park it here and click it with the 🚩: I\'ll buy it back for half! 💰'],
  },
  {
    // The fire station: Fire Chief Flint (he runs the Firefighters club).
    id: -70, place: 'firechief', name: 'Fire Chief Flint', title: 'Fire Chief Flint 🚒', roam: 3, club: 'fire',
    look: { face: 'smile', hair: 'short', hat: 'cap', shirt: 'tshirt', pants: 'jeans', extra: 'none', skin: '#c68642', hairColor: '#3b2a1a', hatColor: '#d32f2f', shirtColor: '#263238', shirtColor2: '#fdd835', pantsColor: '#263238', shoesColor: '#111111' },
    hello: n => [`Hi ${n}! Ready to fight some fires? 🚒`, `${n}! Hop in a fire truck! 🚨`],
    tips: ['Press G for the siren, and G again for the hose! 🚒', 'When the alarm rings, follow the 🔥 arrow! 🧭', 'Spray burning cars to save them! 🚗💦', 'Stop, drop and roll! 🔥'],
  },
  // ---------- Friendship Park ----------
  // Kids who'd love a best friend (talk to one!), and the leaders of two clubs.
  ...[
    { id: -60, name: 'Sunny', face: 'grin', hair: 'pigtails', shirt: 'striped', pants: 'shorts', skin: '#f5c9a0', hairColor: '#d9a441', shirtColor: '#fdd835', shirtColor2: '#ff7043', pantsColor: '#1e88e5',
      lines: ['This is the best day ever! ☀️', 'Race you! 🏃', 'Let\'s go down the slide! 🎢', 'I love hanging out with you! 💛', 'Ooh, what are we doing next? 😄'] },
    { id: -61, name: 'Milo', face: 'cool', hair: 'spiky', shirt: 'hoodie', pants: 'jeans', skin: '#8d5a34', hairColor: '#1b1209', shirtColor: '#43a047', shirtColor2: '#ffffff', pantsColor: '#37474f',
      lines: ['Cool! 😎', 'Let\'s build something awesome! 🧱', 'Wanna go fly a plane? ✈️', 'You\'re my best buddy! 🤝', 'High five! ✋'] },
    { id: -62, name: 'Rosie', face: 'smile', hair: 'braids', shirt: 'dress', pants: 'skirt', skin: '#e8b088', hairColor: '#c23b22', shirtColor: '#ec407a', shirtColor2: '#ffffff', pantsColor: '#ec407a',
      lines: ['Look at the flowers! 🌸', 'I like your style! 💇', 'Let\'s get a snack! 🍪', 'Friends forever! 💕', 'What a pretty day! 🌈'] },
    { id: -63, name: 'Ollie', face: 'silly', hair: 'curly', shirt: 'tshirt', pants: 'shorts', skin: '#d39a6a', hairColor: '#6b3e1f', shirtColor: '#ff7043', shirtColor2: '#ffffff', pantsColor: '#3949ab',
      lines: ['Hee hee! 😜', 'Bet I can jump higher! 🦘', 'Do you have a pet? I love pets! 🐶', 'Tacos! Tacos! 🌮', 'You\'re so funny! 😂'] },
    { id: -64, name: 'Kiko', face: 'wink', hair: 'topbun', shirt: 'jacket', pants: 'jeans', skin: '#ffe0c4', hairColor: '#1b1209', shirtColor: '#7e57c2', shirtColor2: '#ffffff', pantsColor: '#263238',
      lines: ['Let\'s explore! 🧭', 'Have you been to the top of Sky Tower? 🏙️', 'I wonder what\'s over there! 👀', 'Adventure time! 🗺️', 'Best friends! 🤝'] },
    { id: -65, name: 'Nova', face: 'starry', hair: 'galaxy', shirt: 'tshirt', pants: 'jeans', skin: '#b07548', hairColor: '#2a1b5e', shirtColor: '#283593', shirtColor2: '#ffeb3b', pantsColor: '#311b92',
      lines: ['Did you see the planets last night? 🪐', 'I want to be an astronaut! 🚀', 'Stars are so pretty! ⭐', 'Let\'s watch the Space Show! 📺', 'You\'re out of this world! 🌌'] },
  ].map(k => ({
    id: k.id, place: 'park', name: k.name, title: `${k.name} 🤝`, roam: 6, pal: true, lines: k.lines,
    look: { face: k.face, hair: k.hair, hat: 'none', shirt: k.shirt, pants: k.pants, extra: 'none', skin: k.skin, hairColor: k.hairColor, shirtColor: k.shirtColor, shirtColor2: k.shirtColor2, pantsColor: k.pantsColor, shoesColor: '#ffffff' },
    hello: n => [`Hi ${n}! Wanna be friends? 🤝`, `Hey ${n}! Come play! 😄`],
    tips: k.lines,
  })),
  {
    id: -66, place: 'park', name: 'Scout Juno', title: 'Scout Juno 🧭', roam: 3, club: 'explorer',
    look: { face: 'grin', hair: 'ponytail', hat: 'cowboy', shirt: 'jacket', pants: 'shorts', extra: 'backpack', skin: '#e8b088', hairColor: '#a0632b', hatColor: '#8d6e63', shirtColor: '#6d4c41', shirtColor2: '#ffd54f', pantsColor: '#5d4037', shoesColor: '#3b2314', extraColor: '#43a047' },
    hello: n => [`Hi ${n}! Ready to explore? 🧭`, `${n}! There's so much to see out there! 🗺️`], tips: ['Open your map to find new places! 🗺️'],
  },
  {
    id: -67, place: 'park', name: 'Miss Joy', title: 'Miss Joy 💕', roam: 3, club: 'friends',
    look: { face: 'smile', hair: 'long', hat: 'none', shirt: 'dress', pants: 'skirt', extra: 'none', skin: '#8d5a34', hairColor: '#1b1209', shirtColor: '#f06292', shirtColor2: '#ffffff', pantsColor: '#f06292', shoesColor: '#ffffff' },
    hello: n => [`Welcome to Friendship Park, ${n}! 💕`, `Hi ${n}! Everyone here would love a friend! 🤝`], tips: ['Make a friend, then go on the rides! 🎢'],
  },
  {
    // BuildZone Airport: Captain Sky, a pilot, in the terminal (tips on flying the airplanes).
    id: -29, place: 'airport', name: 'Captain Sky', title: 'Captain Sky ✈️', roam: 2, club: 'pilot',
    look: { face: 'cool', hair: 'short', hat: 'cap', shirt: 'jacket', pants: 'jeans', extra: 'none', skin: '#d39a6a', hairColor: '#3b2314', hatColor: '#263238', shirtColor: '#263238', shirtColor2: '#ffd54f', pantsColor: '#263238', shoesColor: '#111111' },
    hello: n => [`Welcome aboard, ${n}! Ready to fly? ✈️`, `${n}! The planes are out on the apron. Take one up! 🛫`],
    tips: ['🌌 Fly higher than the clouds! ☁️🤫', 'W: throttle up. Fast down the runway, then Space to lift off! 🛫', 'Too slow up there and you stall: nose down to speed up! ⚠️', 'Land gently on the runway: slow and level! 🛬', 'Landed? Hold S to brake! 🛑', 'Follow the yellow lines: out to the taxiway, then along to the runway! 🛫', 'Coming in to land? Two white and two red lights by the runway: just right! 🔴⚪', 'Follow the green lights to the runway! 💚', 'Jump out up high and your parachute opens! 🪂', 'Low on fuel? Park by a ⛽ pump at the edge of the apron! ✈️', 'Climb the ladder in the tower for the best view! 🗼', 'Want to see the sights? Take the slow Sky Cub, in the first hangar! 🐢✈️', 'Feeling brave? The jet is in the second hangar: zoom! 🚀', 'The jet needs lots of runway, and a long, slow landing! 🛬'],
  },
  {
    // Snip & Style, the hair salon (premium hairdos).
    id: -26, place: 'shop_salon', name: 'Stella', title: 'Stella 💇', roam: 2, store: 'salon',
    look: { face: 'wink', hair: 'princess', hat: 'none', shirt: 'dress', pants: 'skirt', extra: 'none', skin: '#f5c9a0', hairColor: '#ff5fa2', shirtColor: '#ec407a', shirtColor2: '#ffffff', pantsColor: '#ec407a', shoesColor: '#ffffff' },
    hello: n => [`Hi ${n}! Ready for a new look? 💇✨`, `${n}, darling! Let's make you fabulous! ✂️`],
    tips: ['A new hairdo looks great on everybody! 💇', '🌈 Rainbow Spikes! 🌌 Galaxy Hair!', 'Change your hair any time: 🎨'],
  },
  {
    id: -15, place: 'shop_garden', name: 'Fern', title: 'Fern 🌻', roam: 2, store: 'garden',
    look: { face: 'smile', hair: 'long', hat: 'cowboy', shirt: 'tshirt', pants: 'jeans', skin: '#e8b088', hairColor: '#a0632b', hatColor: '#d7a86e', shirtColor: '#66bb6a', shirtColor2: '#ffffff', pantsColor: '#5d4037', shoesColor: '#3b2314' },
    hello: n => [`Hi ${n}! Everything's blooming! 🌻`, `Welcome, ${n}! Fancy a garden gnome? 🧙`], tips: ['Flowers, gnomes and fountains! 🌻'],
  },
  {
    id: -16, place: 'shop_toys', name: 'Mr. Jingles', title: 'Mr. Jingles 🧸', roam: 2, store: 'toys',
    look: { face: 'silly', hair: 'afro', hat: 'party', shirt: 'striped', pants: 'shorts', skin: '#f5c9a0', hairColor: '#ff7043', hatColor: '#ab47bc', shirtColor: '#ff7043', shirtColor2: '#fdd835', pantsColor: '#1e88e5', shoesColor: '#e53935' },
    hello: n => [`Toys, toys, toys, ${n}! 🧸`, `${n}! Have you seen the rocking horse? 🐴`], tips: ['Ducks, robots, trains and horses! 🧸'],
  },
  {
    id: -17, place: 'shop_pets', name: 'Pip', title: 'Pip 🐾', roam: 2, store: 'pets',
    look: { face: 'grin', hair: 'short', hat: 'beanie', shirt: 'hoodie', pants: 'jeans', skin: '#8d5a34', hairColor: '#1b1209', hatColor: '#8d6e63', shirtColor: '#a1887f', shirtColor2: '#ffffff', pantsColor: '#37474f', shoesColor: '#111111', pet: 'dog' },
    hello: n => [`Hi ${n}! Treats for your pet? 🐾`, `${n}! Our dog houses are the best! 🏠`], tips: ['Bowls, beds and toys for your pet! 🐾'],
  },
  // ---------- The residents, in their houses (residents.js, quests.js) ----------
  ...RESIDENTS.map((r, i) => ({
    id: r.id, place: `home${i + 1}`, name: r.name, title: `${r.name} ${r.emoji}`, emoji: r.emoji, roam: 1.2, resident: true, look: r.look,
    ...(i === 0 ? { club: 'neighbor' } : {}),
    hello: n => [`Hello, ${n}! 👋`, `Oh, hi ${n}! Come in! 😊`, `${n}! Nice to see you! 🏡`], tips: ['😊'],
  })),
  // ---------- Club leaders (see clubs.js) ----------
  {
    id: -12, place: 'gas1', name: 'Mo', title: 'Mo 🔧', roam: 3, club: 'mechanic',
    look: { face: 'grin', hair: 'short', hat: 'cap', shirt: 'tshirt', pants: 'jeans', skin: '#c68642', hairColor: '#1b1209', hatColor: '#ff8f00', shirtColor: '#1565c0', shirtColor2: '#ff8f00', pantsColor: '#37474f', shoesColor: '#111111' },
    hello: n => [`Hey ${n}! Need gas? ⛽`, `${n}! Bring me a dirty car! 🧽`, `Howdy, ${n}! 🔧`],
    tips: ['Gas, repairs and a car wash! 🔧', 'Want a pump at your house? ⛽🏡 The Luxe Store has them!', 'Our trucks bring gas to your house, if there\'s a road! 🚛🛣️'],
  },
  {
    id: -13, place: 'camp', name: 'Ranger Rae', title: 'Ranger Rae 🌲', roam: 4, club: 'nature',
    look: { face: 'smile', hair: 'ponytail', hat: 'cowboy', shirt: 'tshirt', pants: 'jeans', skin: '#f2c6a5', hairColor: '#8d5524', hatColor: '#2e7d32', shirtColor: '#6d8b3a', shirtColor2: '#f9a825', pantsColor: '#5d4037', shoesColor: '#3e2723' },
    hello: n => [`Hi ${n}! Lovely day outdoors! 🌲`, `${n}! The fish are biting! 🎣`, `Hello ${n}! Plant a tree today? 🌳`],
    tips: ['Plant a tree or go fishing! 🎣'],
  },
  {
    id: -14, place: 'quarry', name: 'Digger Dot', title: 'Digger Dot ⛏️', roam: 3, club: 'tunnel',
    look: { face: 'grin', hair: 'buns', hat: 'cap', shirt: 'jacket', pants: 'jeans', skin: '#d39a6a', hairColor: '#6b3e1f', hatColor: '#fdd835', shirtColor: '#ff7043', shirtColor2: '#fdd835', pantsColor: '#3949ab', shoesColor: '#3b2314' },
    hello: n => [`Hey ${n}! Dig, dig, dig! ⛏️`, `${n}! Want to know a secret? 🤫`, `Howdy, ${n}! Mind the dump trucks! 🚚`],
    tips: ['🗝️ Magic words by the waterfall: open sesame! 🤫', 'There are secret tunnels down below! 🤫'],
  },
  // ---------- The Secret Agency ----------
  // Agent Shadow, on the town square: talk to him to join the Agency (find the three TOP SECRET
  // files for Top Secret clearance).
  {
    id: -7, place: 'agent', name: 'Agent Shadow', title: 'Agent Shadow 🕶️', roam: 1.2, agent: true,
    look: { face: 'cool', hair: 'short', hat: 'none', shirt: 'jacket', pants: 'jeans', skin: '#d39a6a', hairColor: '#1b1209', shirtColor: '#1d1f24', shirtColor2: '#ffffff', pantsColor: '#1d1f24', shoesColor: '#111111' },
    hello: n => [`Psst... ${n}! Over here! 🕶️`, `Psst! ${n}! Want to be a secret agent? Talk to me...`, `Keep it down, ${n}... 🤫 Right-click me.`],
    tips: ['🤫'],
  },
  // The guards at the base's door: only agents with Top Secret clearance get in.
  {
    id: -8, place: 'guard1', name: 'Guard Bruno', title: 'Guard Bruno 💂', roam: 0.6, guard: true, clearance: true,
    look: { face: 'cool', hair: 'short', hat: 'cap', shirt: 'jacket', pants: 'jeans', skin: '#b07548', hairColor: '#1b1209', hatColor: '#263238', shirtColor: '#37474f', shirtColor2: '#ffd54f', pantsColor: '#263238', shoesColor: '#111111' },
    hello: n => [`Halt, ${n}! 🛑`], tips: [],
  },
  {
    id: -9, place: 'guard2', name: 'Guard Tess', title: 'Guard Tess 💂', roam: 0.6, guard: true, clearance: true,
    look: { face: 'cool', hair: 'ponytail', hat: 'cap', shirt: 'jacket', pants: 'jeans', skin: '#f5c9a0', hairColor: '#6b3e1f', hatColor: '#263238', shirtColor: '#37474f', shirtColor2: '#ffd54f', pantsColor: '#263238', shoesColor: '#111111' },
    hello: n => [`Halt, ${n}! 🛑`], tips: [],
  },
  // Inside: Agent Byte watches the spy screens, Dr. Gizmo looks after the drones.
  {
    id: -10, place: 'spyroom', name: 'Agent Byte', title: 'Agent Byte 💻', roam: 2.5, clearance: true,
    look: { face: 'grin', hair: 'spiky', hat: 'none', shirt: 'hoodie', pants: 'jeans', skin: '#ffe0c4', hairColor: '#4fc3f7', shirtColor: '#263238', shirtColor2: '#66ffa6', pantsColor: '#1d1f24', shoesColor: '#111111' },
    hello: n => [`Agent ${n}! Welcome to the spy room! 💻`, `Hey ${n}! The screens are all yours. 🕵️`],
    tips: ['Right-click a console to watch anyone, anywhere, on the spy cameras! (◀ ▶ to switch) 📹', 'The radar table shows where everybody is, right now! 📡', 'Psst: the big red button in the vault? Please don\'t press it. 😬', 'Try the laser hall! Wait for the lasers to blink off, then GO! 🔴'],
  },
  {
    id: -11, place: 'dronebay', name: 'Dr. Gizmo', title: 'Dr. Gizmo 🔬', roam: 2.5, clearance: true,
    look: { face: 'surprised', hair: 'afro', hat: 'none', shirt: 'dress', pants: 'jeans', skin: '#8d5a34', hairColor: '#e8e8e8', shirtColor: '#ffffff', shirtColor2: '#40c4ff', pantsColor: '#283593', shoesColor: '#111111' },
    hello: n => [`Ah, Agent ${n}! Come and see my drones! 🚁`, `${n}! Mind the propellers! 🔬`],
    tips: ['Right-click a drone to fly it! It goes up through the hatch in the roof. 🚁', 'Flying a drone: WASD to fly, Space up, C down, the mouse to look. E to bring it home!', 'Click while flying to drop a shower of sparkles on whoever\'s below! ✨', 'My night-vision goggles are in the vault, past the lasers. Wear them at night! 🥽'],
  },
];

// Things players hold that the town's people just have to comment on.
// (Since v1.3, town folk out shopping: outings.js.)
NPCS.push(...SHOPPERS);

const COOL = {
  fireworks: 'Ooh, fireworks! Light one up! 🎆', balloon: 'What a pretty balloon! 🎈', waterballoon: "Don't you dare splash me with that! 😆",
  bubbles: 'Bubbles! I love bubbles! 🫧', jetpack: "A JETPACK?! That's the coolest thing ever! 🚀", trail: 'Ooh, sparkly! ✨',
  showtime: 'A whole fireworks show? Can I watch? 🎇', camera: 'Say cheese! 📸', ball: 'Playing fetch? 🎾',
  82: 'Is that a real diamond?! 💎', 83: 'A throne fit for a king! 👑', 84: 'Party time! 🪩', 85: "A golden trophy! You're a champion! 🏆",
  wrench: 'A wrench! Are you a mechanic? 🔧', skis: 'Off to the slopes? ⛷️', sneakers: 'Whoa, those sneakers! You must be SO fast! 👟',
  goldpaint: 'Gold paint?! Make my car gold next! ✨', vacationflag: 'A Vacation Flag! Where are you going on vacation? 🏖️', 93: 'A hot tub! So fancy! 🛁', 68: 'Aww, a teddy bear! 🧸', 79: 'A grand piano! Can you play it? 🎹',
};
// What Skye says on location (then a sign-off or two), and when she drops in on a player.
const BEATS = {
  plaza: { label: 'at the town square', lines: ["Good day, BuildZone! I'm live at the town square!", 'Mayor Maple says the flowers have never looked better!', 'Builders are busy all over town today. Just look at it!', 'Remember: gold coins are hiding all over town! 🪙'] },
  store: { label: 'at the Luxe Store', lines: ["I'm live at the Luxe Store, the fanciest shop in town! ✨", 'Is that... a real diamond block? Wow! 💎', 'Shoppers say the Jetpack is out of this world! 🚀', 'Penny says there\'s something sparkly for everyone!'] },
  weather: { label: 'at the weather station', lines: ["I'm live at the weather station! Today's forecast: sunny, with a chance of TACOS! 🌮", 'Stormy says the tacos fall when you pay! ⛅🌮', 'Look at that mast spin! That\'s a lot of wind! 🌬️'] },
  buildpark: { label: 'at the Build Park', lines: ["I'm at the Build Park! Rockets, volcanoes, fish tanks and a merry-go-round! 🚀🌋🐠🎠", 'Try them all, then build your own! 🧱', 'I just made a wish at the wishing well! ⭐'] },
  pizza: { label: 'at the Pizza Palace', lines: ['Live from the Pizza Palace, where the ovens never sleep! 🍕', 'Chef Rosa needs delivery helpers. Coins for pizza!', 'Mmm, can you smell that? Fresh pizza! 😋', 'Pizzas are flying out the door today!'] },
  tower: { label: 'at the tower', lines: ["I'm here at the tower, the tallest building in town! 🏢", "There's a grand piano all the way up at the top! 🎹", 'The view from the roof is amazing. Take the elevator! 🛗'] },
  camp: { label: 'at Sunny Shores Campground', lines: ['Live from Sunny Shores Campground! The campfires are crackling! 🔥', 'Camper vans as far as the eye can see! 🚐', 'In a camper van, press G and the roof pops up! ⛺', "The beach is just down the path. Surf's up! 🏖️"] },
  quarry: { label: 'at Big Rock Quarry', lines: ["I'm at Big Rock Quarry, where the dump trucks rumble! 🚚", 'Drive a dump truck under the chute to fill it with dirt! ⛏️', 'Then press G to dump it wherever you like! 🪨', 'Hard hats on, everybody! 👷'] },
  farm: { label: 'at Happy Acres Farm', lines: ['Live from Happy Acres Farm! Look at all those pumpkins! 🎃', 'The flower fields are in full bloom! 🌸', 'Hop in a pickup truck: a friend can ride in the back! 🛻', 'Nobody lives here yet. Claim it and it could be yours! 🚜'] },
  lodge: { label: 'at the ski lodge', lines: ['Brrr! Live from the ski lodge, up north! ❄️', 'The slopes are covered in fresh snow today! ⛷️', 'Grab some skis from the rack by the door and ride the lift to the top! 🚡', 'Coach Frost says: stay warm by the fire! 🔥'] },
  // (Since v0.81: everywhere else in town too.)
  zoo: { label: 'at the zoo', lines: ['Live from the BuildZone Zoo! The animals are wide awake! 🦁', "The penguins are waddling about. They're the stars of the show! 🐧", 'Feed the animals and watch them munch! 🥕', 'Did that giraffe just wink at the camera? 🦒'] },
  airport: { label: 'at the airport', lines: ["I'm live at the airport, where the planes take off over the bay! ✈️", 'Captain Sky says the runway is clear for take-off! 🛫', 'Low on fuel? Park by a pump at the edge of the apron! ⛽', 'You can even jump out of a helicopter with a parachute! 🪂'] },
  castle: { label: 'at the castle', lines: ['Live from the castle! Hear ye, hear ye! 🏰', 'Pull the lever and the drawbridge goes up! 🌉', 'They say there are golden treasures hidden all over the castle... 🏆', 'The view from the tower is fit for a king! 👑'] },
  cinema: { label: 'at the movies', lines: ["I'm live at the cinema! Grab some popcorn! 🍿", '@movie', 'Sit in the front row for the best view! 🎬', 'Shh! The movie is starting! 🤫'] },
  stadium: { label: 'at the stadium', lines: ['Live from the stadium! What a crowd! 🏟️', 'Kick the ball into the goal and the crowd goes wild! ⚽', 'Everybody do the wave! 🙌', "It's a beautiful day for a game! ☀️"] },
  space: { label: 'at the space center', lines: ['Live from the space center! 3... 2... 1... 🚀', 'The rocket goes all the way to space! 🌌', 'Mission control says all systems are go! 🛰️', 'Astronauts, check your helmets! 👩‍🚀'] },
  funland: { label: 'at Fun Land', lines: ["Live from Fun Land! Hear that screaming? It's the roller coaster! 🎢", 'The Ferris wheel is turning and the cotton candy is sweet! 🎡', 'Bumper cars: bump, bump, BUMP! 🚗💥', 'Win a prize at the games! 🧸'] },
  mall: { label: 'at the mall', lines: ['Live from the BuildZone Mall! So many shops! 🛍️', 'The food court smells delicious! 🍔', 'Try on a costume at the costume shop! 🦸', 'The candy shop is the sweetest place in town! 🍭'] },
  hospital: { label: 'at the hospital', lines: ['Live from the hospital, keeping BuildZone healthy! 🏥', 'Feeling hurt? A rest in a hospital bed fixes you right up! 🛏️', 'The ambulance is ready to roll! 🚑', 'Remember: eat your veggies! 🥦'] },
  school: { label: 'at the school', lines: ['Live from BuildZone Elementary! 🏫', 'Ms. Lee has a quiz for anyone brave enough! ✏️', 'The playground is the busiest place at recess! 🛝', "Study hard and you'll be a super builder! 📚"] },
  church: { label: 'at the church', lines: ['Live from the church on the hill, as peaceful as can be. ⛪', 'Everyone is welcome here! 🤗', 'The stained glass looks beautiful in the sunshine! 🌈', '@sunday'] },
  shop_fiesta: { label: 'at Casa Fiesta', lines: ['¡Hola! Live from Casa Fiesta! 🌮', '@tuesday', 'The salsa is extra spicy today! 🌶️', 'Smash the piñata for a surprise! 🪅'] },
  golf: { label: 'at mini golf', lines: ['Live from mini golf! Fore! ⛳', 'Can anyone get a hole in one today? 🏌️', 'Watch out for the windmill! 🌬️', 'Keep your score low and your smile big! 😄'] },
  raceway: { label: 'at the raceway', lines: ['Live from the raceway! Start your engines! 🏎️', 'The go-karts are zooming round the track! 🏁', 'Who will set the fastest lap today? ⏱️', 'Vroom vroom! 💨'] },
  skatepark: { label: 'at the skate park', lines: ['Live from the skate park! Look at those tricks! 🛹', 'Ride up the ramp fast and fly! 🚀', 'Kickflip! 360! Totally rad! 🤙', 'BMX bikes do tricks here too! 🚲'] },
  firestation: { label: 'at the fire station', lines: ["Live from the fire station, home of BuildZone's bravest! 🚒", 'If you see smoke, call for help! 🔥', "The fire truck's hose can put out any fire! 💦", 'Ring the bell! 🔔'] },
  park: { label: 'at Friendship Park', lines: ['Live from Friendship Park! Everyone is making friends! 🤝', 'Whee! The slides are super fast today! 🛝', 'Ask a kid to be your best friend! 💛', 'What a lovely day for the park! 🌳'] },
  dealer: { label: 'at the car dealership', lines: ['Live from the car dealership! Shiny new cars! 🚗', 'Done with a car? Sell it back here! 🔑', 'You can own up to five vehicles! 🚙', 'That sports car is SO fast! 🏎️'] },
};
const SIGN_OFFS = ["This is Skye Summers, BZ News, live! 🎤", "Stay tuned, I'll be back with more news! 📺"];
const GUEST_LINES = name => [
  `Breaking news! I'm here with ${name}, one of the best builders in town! 🎤`,
  `${name}, say hi to everyone watching at home! 👋`,
  `What are you building today, ${name}? It looks amazing!`,
  `${name}, you're a star! ⭐ Back to you in the studio!`,
];

// Now and then, between the news: did you know, a joke, a riddle, an animal fact. (Since v0.81;
// lots more since v0.84.)
const FACTS = [
  // About BuildZone: things to find out.
  'Did you know? Plant a lone log on the grass and it grows into a tree! 🌳',
  'Did you know? Paint any side of a block a different color with the Paint Brush! 🖌️',
  'Did you know? Gold coins hide all over town, and diamonds are worth 5! 💎',
  'Did you know? A Lever next to Drawbridge blocks makes your own drawbridge! 🌉',
  'Did you know? Bodyguards keep me out of your house if you ask them! 😅',
  'Did you know? Water your garden and it grows faster in spring! 🌱',
  'Did you know? Snowball fights happen in winter! Throw one! ⛄',
  'Did you know? Clubs give you badges and special perks! 🏅',
  'Did you know? There are golden treasures hidden all over the castle! 🏰',
  'Did you know? You can jump out of a helicopter and open a parachute! 🪂',
  'Did you know? Airplanes fill up with fuel at the pumps by the apron! ⛽',
  'Did you know? The Loop Express train goes all the way round town! 🚂',
  'Did you know? You can fish from the stools by the lake! Some fish are super rare! 🎣',
  'Did you know? Chef Rosa pays coins for every pizza you deliver! 🍕',
  'Did you know? You can swim in deep water! Splash! 🏊',
  'Did you know? The cinema shows a new movie every few minutes! 🎬',
  'Did you know? Flowers only grow in the earth. Indoors, use a Flower Pot! 🌷',
  'Did you know? Vehicles stuck in a squeeze pop free all by themselves! ✨',
  'Did you know? Your pet can learn tricks at the Pet Shop! 🐶',
  'Did you know? Feeding the zoo animals makes them really happy! 🦒',
  'Did you know? Ms. Lee at the school has quiz questions for you! ✏️',
  'Did you know? On Taco Tuesday the first tacos are free! 🌮',
  // About the real world.
  'Fun fact! An octopus has three hearts! 🐙',
  'Fun fact! Honey never goes bad. Archaeologists have found honey thousands of years old! 🍯',
  'Fun fact! A day on Venus is longer than a whole year on Venus! 🪐',
  'Fun fact! Bananas are berries, but strawberries are not! 🍌',
  'Fun fact! Sea otters hold hands when they sleep so they don\'t float away! 🦦',
  'Fun fact! A group of flamingos is called a flamboyance! 🦩',
  'Fun fact! You can\'t hum while holding your nose. Try it! 👃',
  'Fun fact! Cows have best friends and get sad when they\'re apart! 🐄',
  'Fun fact! The Moon has moonquakes! 🌕',
  'Fun fact! Butterflies taste with their feet! 🦋',
  'Fun fact! A snail can sleep for three years! 🐌',
  'Fun fact! The Eiffel Tower grows a little taller in the summer heat! 🗼',
  'Fun fact! Penguins give pebbles as presents! 🐧',
  'Fun fact! Your nose can remember about 50,000 different smells! 👃',
  'Fun fact! Sharks were around before trees were! 🦈',
  'Fun fact! A bolt of lightning is hotter than the surface of the Sun! ⚡',
  'Fun fact! Koalas sleep up to 22 hours a day! 🐨',
  'Fun fact! There are more stars in space than grains of sand on all of Earth\'s beaches! ✨',
  'Fun fact! A baby kangaroo is about the size of a jelly bean when it\'s born! 🦘',
  'Fun fact! Some turtles can breathe through their bottoms! 🐢',
];
const JOKES = [
  'Joke time! Why did the cookie go to the doctor? It felt crummy! 🍪',
  'Joke time! What do you call a sleeping dinosaur? A dino-snore! 🦕',
  'Joke time! Why are fish so smart? They live in schools! 🐟',
  'Joke time! What do you call a bear with no teeth? A gummy bear! 🐻',
  "Joke time! Why can't a bike stand up by itself? It's two tired! 🚲",
  'Joke time! What did the ocean say to the beach? Nothing, it just waved! 🌊',
  'Joke time! What has hands but cannot clap? A clock! ⏰',
  'Joke time! Why did the scarecrow win an award? He was outstanding in his field! 🌾',
  'Joke time! What do you call a dog that does magic? A labracadabrador! 🐕',
  'Joke time! Why did the math book look sad? It had too many problems! 📚',
  'Joke time! What do you call cheese that isn\'t yours? Nacho cheese! 🧀',
  'Joke time! Why don\'t eggs tell jokes? They\'d crack each other up! 🥚',
  'Joke time! What did one wall say to the other? I\'ll meet you at the corner! 🧱',
  'Joke time! Why did the builder bring a ladder to school? To go to high school! 🪜',
  'Joke time! What kind of tree fits in your hand? A palm tree! 🌴',
  'Joke time! How does the moon cut his hair? Eclipse it! 🌙',
  'Joke time! What do you call a fish with no eyes? A fsh! 🐠',
  'Joke time! Why did the banana go to the doctor? It wasn\'t peeling well! 🍌',
  'Joke time! What do you call a pig that does karate? A pork chop! 🐷',
  'Joke time! Why are ghosts bad at lying? You can see right through them! 👻',
  'Joke time! What do cows read? Cattle-logs! 🐮',
  'Joke time! What do you call a sleeping bull? A bulldozer! 🐂',
  'Joke time! Why did the golfer wear two pairs of pants? In case he got a hole in one! ⛳',
  'Joke time! How do you make a tissue dance? Put a little boogie in it! 🤧',
  'Joke time! What do you call a train carrying gum? A chew-chew train! 🚂',
  'Joke time! What did the zero say to the eight? Nice belt! 8️⃣',
  'Joke time! Why did the tomato blush? It saw the salad dressing! 🍅',
  'Joke time! What do you call an alligator in a vest? An investigator! 🐊',
  'Joke time! What did the left eye say to the right eye? Between us, something smells! 👀',
  'Joke time! How do astronauts throw a party? They planet! 🪐',
  'Joke time! Why did the kid bring a ladder to the store? Prices were going up! 🛒',
  'Joke time! What do you call a snowman with a six-pack? An abdominal snowman! ⛄',
  'Joke time! What did the pizza say to the topping? I never sausage a pretty face! 🍕',
  'Joke time! Why can\'t Elsa have a balloon? She\'ll let it go! 🎈',
  'Joke time! What do bees chew? Bumble gum! 🐝',
  'Joke time! Why did the cow cross the road? To get to the udder side! 🐄',
  'Joke time! How do you talk to a giant? Use big words! 🦒',
  'Joke time! What do you call a duck that gets all A\'s? A wise quacker! 🦆',
  'Joke time! Why was the broom late? It over-swept! 🧹',
  'Joke time! What kind of music do planets like? Neptunes! 🎵',
];
// [question, answer]: the answer is her next line.
const RIDDLES = [
  ['Riddle time! What has keys but can\'t open locks? 🤔', 'A piano! 🎹'],
  ['Riddle time! What gets wetter the more it dries? 🤔', 'A towel! 🛁'],
  ['Riddle time! What has a neck but no head? 🤔', 'A bottle! 🍾'],
  ['Riddle time! What can you catch but not throw? 🤔', 'A cold! 🤧'],
  ['Riddle time! What goes up but never comes down? 🤔', 'Your age! 🎂'],
  ['Riddle time! What has one eye but can\'t see? 🤔', 'A needle! 🪡'],
  ['Riddle time! What has lots of teeth but can\'t bite? 🤔', 'A comb! 💇'],
  ['Riddle time! What runs but never walks? 🤔', 'A river! 🏞️'],
  ['Riddle time! What is full of holes but still holds water? 🤔', 'A sponge! 🧽'],
  ['Riddle time! What has hands but can\'t hold anything? 🤔', 'A clock! 🕰️'],
  ['Riddle time! What can travel all around the world while staying in a corner? 🤔', 'A stamp! ✉️'],
  ['Riddle time! What has legs but doesn\'t walk? 🤔', 'A table! 🪑'],
  ['Riddle time! What building has the most stories? 🤔', 'The library! 📚'],
  ['Riddle time! What has a head and a tail but no body? 🤔', 'A coin! 🪙'],
  ['Riddle time! What kind of room has no doors or windows? 🤔', 'A mushroom! 🍄'],
  ['Riddle time! What gets bigger the more you take away? 🤔', 'A hole! 🕳️'],
];
const ANIMALS = [
  "Animal of the day: the giraffe! Its tongue is so long it can lick its own ears! 🦒",
  'Animal of the day: the elephant! It can hear with its feet! 🐘',
  'Animal of the day: the penguin! It can jump almost two meters out of the water! 🐧',
  'Animal of the day: the lion! Its roar can be heard eight kilometers away! 🦁',
  'Animal of the day: the zebra! No two zebras have the same stripes! 🦓',
  'Animal of the day: the panda! It eats bamboo for about 12 hours every day! 🐼',
  'Animal of the day: the monkey! Some monkeys use rocks as tools to crack nuts! 🐒',
  'Animal of the day: the chicken! It can remember more than 100 faces! 🐔',
  'Animal of the day: the pig! Pigs are super smart and can learn their names! 🐷',
  'Animal of the day: the horse! Horses can sleep standing up! 🐴',
  'Animal of the day: the hummingbird! It can fly backwards! 🐦',
  'Animal of the day: the dolphin! Dolphins have names for each other! 🐬',
  'Animal of the day: the bunny! Happy bunnies jump and twist in the air. It\'s called a binky! 🐰',
  'Animal of the day: the polar bear! Its skin is black under all that white fur! 🐻‍❄️',
  'Animal of the day: the owl! It can turn its head almost all the way around! 🦉',
];
const shuffle = list => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
// A line from a list that hasn't been said yet (when they all have, that list starts over).
// used: what's been said, shared by all the lists (each list only clears its own).
const pickFrom = (list, used) => {
  let fresh = list.filter(l => !used.has(l));
  if (!fresh.length) {
    for (const l of list) used.delete(l);
    fresh = list;
  }
  const pick = fresh[Math.floor(Math.random() * fresh.length)];
  used.add(pick);
  return pick;
};

const PET_WORDS = { dog: 'puppy', cat: 'kitty', bunny: 'bunny', pig: 'piggy', dragon: 'dragon' };

const LEAVES = 8;
const PATROL_OUT = 4; // how far off the land bodyguards will step to get round it
const PATROL_STEP = 5; // blocks between the spots they walk to, round the edge
const SECOND = 1000;
// Hit with a snowball or a water balloon (since v1.60): first they're cross, for a good few seconds,
// and only then do they start throwing back. (Seconds.)
const CROSS = 3.2, AIM = 1.5, AGAIN = 1.1, MOST = 5; // (MOST: throws at a time, however often they're hit)
const UPSET = {
  snow: ['Hey! That was freezing! 😠❄️', "Brrr! That's cold! Not funny! 😠❄️"],
  water: ["Hey! I'm all wet now! 😠💦", "Hey! I'm soaked! That's not funny! 😠💦"],
  near: ['Hey! Watch it! 😠', 'Hey! You nearly hit me! 😠'],
  more: ['Stop that! 😡', 'Hey! Cut it out! 😡'],
  ready: ["Right, that's it! Now it's my turn! 😤", 'Oh, you asked for it! Here it comes! 😤', "Okay, now I'm cross! Get ready! 😤"],
  gone: ['Hey! Come back here! 😠', "And don't do that again! 😤"],
  even: ["There! Now we're even! 😌", 'Ha! How do you like it? 😝'],
};
const SNOWBALL = '#f4f8ff'; // (main.js SNOW_COLOR: a snowball, not a water balloon)
const INTERVIEW_GAP = 5 * 60 * SECOND; // (Skye interviews someone again only after this long)

export class NpcCrew {
  constructor(room) {
    this.room = room;
    this.list = [];
    this.clock = 0;
    this.outings = new Outings(this, Object.fromEntries(NPCS.filter(d => d.store && d.place && !d.isle).map(d => [d.store, d.place])));
    this.tripClock = 0;
  }

  // Puts everyone where they work (if that place is in this world).
  setup(places) {
    this.list = [];
    this.lands = []; // land with bodyguards: nobody but its own guards (and guests) goes in
    this.noSkye = this.noSkye || []; // [x0, z0, x1, z1]: land whose bodyguards keep Skye (the reporter) out
    this.zone = places?.base?.zone || null; // the Secret Agency's base: clearance only
    this.familySig = null; // (families come back in a moment: see syncFamilies)
    for (const def of [...NPCS, ...AIR_STAFF]) {
      // (Since v1.19 the town square has Captain Comet's Hero HQ, Dash the courier and Inspector Ivy.)
      const square = { heroes: [5.5, -5.5, 2.356], courier: [6.5, 2.5, -1.571], detective: [-6.5, 2.5, 1.571] }[def.place];
      const place = square ? { x: square[0], y: 0, z: square[1], face: square[2], area: [-7, -7, 7, 7] }
        : def.place === 'plaza' ? { x: 4.5, y: 0, z: 6.5, face: 0, area: [-7, -7, 7, 7] }
        : def.place === 'coach' ? { x: -4.5, y: 0, z: 6.5, face: 0, area: [-7, -7, 7, 7] }
          : def.place === 'kids' ? { x: -3.5 + (def.id % 3) * 2, y: 0, z: -3.5, face: Math.PI, area: [-9, -9, 9, 9] }
            : places?.[def.place] || stallPlaces(places?.train?.stations)[def.place];
      if (!place) continue;
      // (The park's kids spread out round it.)
      const spread = def.pal ? [((-def.id) % 3 - 1) * 5, (Math.floor((-def.id) / 3) % 2 ? 1 : -1) * 4] : [0, 0];
      const home = this.findStand(place.x + spread[0], place.y ?? 0, place.z + spread[1], def) || this.findStand(place.x, place.y ?? 0, place.z, def) || [place.x, place.y ?? 0, place.z];
      this.list.push({
        def, id: def.id, home, area: place.area, face: place.face ?? 0,
        pos: home.slice(), yaw: place.face ?? 0, goal: null, wait: 2 + Math.random() * 4,
        action: NPC_ACT.idle, actionT: 0, saidAt: 0, look: sanitizeLook(def.look),
        seen: new Map(), // client id -> when we last said hello
        noticed: new Map(), // "client id:item" -> when we last said something about it
        petted: new Map(), // client id -> when we last petted their pet
        task: null, // what we're busy with: walking over to pet a pet
      });
    }
    this.outings.setup(places);
  }

  info() {
    return this.list.map(n => ({ id: n.id, name: n.def.title, look: n.look, pos: n.pos.map(v => Math.round(v * 100) / 100) }));
  }

  states() {
    const r = v => Math.round(v * 100) / 100;
    // (ride: the vehicle they're in: a passenger (fares.js), or driving (outings.js). An elevator
    // ride isn't one.)
    const ride = n => n.drive || (typeof n.ride === 'number' ? n.ride : 0);
    // (Climbing a rope: where it hangs, and how far there is to go; or its two ends.)
    const rope = p => (p.v ? [r(p.x), r(p.z), r(p.left)] : [r(p.x), r(p.z), r(p.top), r(p.from)]);
    // (Walking down the inside of the Chinook to jump out: where, in there. Each game puts them
    // there itself, so they keep up with it however it's flying.)
    return this.list.map(n => (n.trip?.rope ? [n.id, r(n.pos[0]), r(n.pos[1]), r(n.pos[2]), r(n.yaw), n.action, n.pose || 0, n.trip.rope.v, rope(n.trip.rope)] : n.jump?.stage === 'walk' ? [n.id, r(n.pos[0]), r(n.pos[1]), r(n.pos[2]), r(n.yaw), n.action, 0, n.jump.id, [r(n.jump.x), r(n.jump.z)]] : ride(n) ? [n.id, r(n.pos[0]), r(n.pos[1]), r(n.pos[2]), r(n.yaw), n.action, n.pose || 0, ride(n)] : [n.id, r(n.pos[0]), r(n.pos[1]), r(n.pos[2]), r(n.yaw), n.action, n.pose || 0]));
  }

  // ---------- Where they can walk ----------

  solid(x, y, z) {
    return y < 0 ? this.room.groundSolid(x, y, z) : isSolidBlock(itemOf(this.room.get(x, y, z)));
  }

  // def: who's asking (the base is only for the Agency's own people).
  standable(x, y, z, def = null) {
    if (!this.mayGo(x, y, z, def)) return false;
    const v = this.room.get(x, y, z);
    return !this.solid(x, y, z) && !this.solid(x, y + 1, z) && this.solid(x, y - 1, z) && blockId(itemOf(v)) !== 36 && blockId(v >> 16) !== 36;
  }

  // Somewhere this person is let in: not the Agency's base without clearance, and not land
  // with bodyguards that aren't theirs.
  mayGo(x, y, z, def = null) {
    if (this.zone && !def?.clearance && !(def?.with && this.room.cleared(def.with)) && inZone(this.zone, x + 0.5, y, z + 0.5)) return false;
    if (def?.reporter && this.skyeKeptOut(x, z)) return false;
    if (def?.land && !this.guardsOwn(def, x, z)) {
      // (Bodyguards can step off the land to get round it, but never onto anybody else's.)
      const claim = claimAt(this.room.claims || [], x, z);
      if (claim && claim.key !== def.land) return false;
    }
    for (const l of this.lands) if (def?.land !== l.key && def?.home !== l.key && !(def?.reporter && l.skye) && !(def?.with && this.room.welcomeOn(l, def.with)) && x >= l.rect[0] && x <= l.rect[2] && z >= l.rect[1] && z <= l.rect[3]) return false;
    return true;
  }

  // Is this on the land this bodyguard looks after?
  guardsOwn(def, x, z) {
    for (const l of this.lands) if (l.key === def.land) return x >= l.rect[0] && x <= l.rect[2] && z >= l.rect[1] && z <= l.rect[3];
    return false;
  }

  // The nearest spot to stand on, near (x, y, z).
  findStand(x, y, z, def = null) {
    for (let r = 0; r <= 3; r++)
      for (let dx = -r; dx <= r; dx++)
        for (let dz = -r; dz <= r; dz++) {
          const cx = Math.floor(x) + dx, cz = Math.floor(z) + dz;
          if (this.standable(cx, y, cz, def)) return [cx + 0.5, y, cz + 0.5];
        }
    return null;
  }

  // Can we walk in a straight line from a to b (on one level)?
  clearLine(a, b, def = null) {
    const d = Math.hypot(b[0] - a[0], b[2] - a[2]), steps = Math.ceil(d / 0.3);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!this.standable(Math.floor(a[0] + (b[0] - a[0]) * t), a[1], Math.floor(a[2] + (b[2] - a[2]) * t), def)) return false;
    }
    return true;
  }

  // ---------- Talking ----------

  // voice: a recording of the line, for those close by to hear (a bodyguard's: guardlines.js).
  // loud: shouted (heard from farther off).
  say(n, text, force = false, voice = null, loud = false) {
    const now = Date.now();
    if (!force && now - n.saidAt < 2.5 * SECOND) return false;
    n.saidAt = now;
    this.room.broadcast({ t: 'npc_say', id: n.id, text, ...(voice ? { voice } : {}), ...(loud ? { loud } : {}) });
    return true;
  }

  act(n, action, seconds) {
    n.action = action;
    n.actionT = seconds;
  }

  face(n, x, z) {
    n.yaw = Math.atan2(-(x - n.pos[0]), -(z - n.pos[2]));
  }

  near(n, x, y, z, r) {
    return Math.abs(y - n.pos[1]) < 4 && Math.hypot(x - n.pos[0], z - n.pos[2]) < r;
  }

  // ---------- Every tick ----------

  update(dt) {
    if (!this.list.length) return;
    const now = Date.now();
    const players = [...this.room.clients.values()].filter(c => c.joined && !c.car);
    // (One of them in trouble mustn't stop everybody else: it's written down, and they go home.)
    for (const n of this.list) {
      try {
        this.updateOne(n, dt, players, now);
      } catch (err) {
        if (!this.room.onError) throw err;
        this.room.onError(`${n.def.name} (one of the town's people)`, err);
        this.putBack(n);
      }
      if (!n.pos.every(Number.isFinite)) this.putBack(n);
    }
    if (this.gone) this.tellAll();
    this.clock += dt;
    this.shutDoors(this.clock * 1000);
    if ((this.tripClock += dt) > 5) {
      this.tripClock = 0;
      this.outings.familyTrips(now, isNightTime(this.room.time ?? 0));
    }
  }

  updateOne(n, dt, players, now) {
    n.actionT -= dt;
    if (n.actionT <= 0 && n.action !== NPC_ACT.walk) n.action = NPC_ACT.idle;
    if (n.upset && this.upsetTick(n, dt)) return; // (hit with a snowball: they stop everything)
    if (n.game) return; // (a kid in a game of tag or hide-and-seek: playground.js moves them)
    if (n.jump) {
      this.jumpTick(n, dt);
      return;
    }
    if (n.catch || n.escort || n.cute || n.helping) {
      this.guardChase(n, dt); // (a bodyguard running after an intruder, or walking them off the land, or carrying a teeny-weeny one)
      return;
    }
    if (n.follow) {
      if (n.def.home) this.followFamily(n, dt, now);
      else this.followFriend(n, dt, now); // (someone's best friend: they come everywhere with them)
      return;
    }
    if (n.leaveAt && now > n.leaveAt) {
      this.removeVisitor(n); // (a passenger, dropped off a while ago: off they go)
      return;
    }
    if (n.def.builder) return; // (hard at work: builders.js moves them)
    if (n.def.fare) {
      // (Waiting for a ride: see fares.js.)
      this.notice(n, players, now);
      this.room.fares?.npcTick(n, players);
      return;
    }
    if (n.trip || n.def.shopper) {
      this.outings.move(n, dt, players, now); // (out and about: outings.js)
      return;
    }
    if (n.def.reporter) this.report(n, dt, players);
    this.notice(n, players, now);
    if (n.nav) this.homeMove(n, dt, players);
    else this.move(n, dt, players);
  }

  // Lost (a sum went wrong, and they're nowhere at all): back home, with nothing on their mind.
  // Nowhere is worse than it sounds: each game thinks you're looking right at them, wherever you
  // look, so nobody and nothing else can be clicked.
  putBack(n) {
    n.pos = n.home.slice();
    if (!Number.isFinite(n.yaw)) n.yaw = 0;
    n.goal = n.task = n.path = n.chase = n.plan = n.catch = n.escort = n.cute = n.helping = null;
    n.stuckT = 0;
    n.wait = 2;
    n.action = NPC_ACT.idle;
  }

  // Say hello, admire things, go and pet pets.
  notice(n, players, now) {
    if (n.task || n.actionT > 0) return;
    if (n.def.guard) return this.guardWatch(n, players, now);
    if (n.def.land) return this.bodyguardWatch(n, players, now);
    for (const c of players) {
      const [x, y, z] = c.pos;
      if (!this.near(n, x, y, z, 5)) continue;
      if (now - (n.seen.get(c.id) || 0) > 120 * SECOND) {
        n.seen.set(c.id, now);
        this.face(n, x, z);
        this.act(n, NPC_ACT.wave, 2);
        this.say(n, pickOne(n.def.hello(c.name, this.room)), true);
        return;
      }
      const hold = c.hold;
      const line = COOL[hold];
      const key = `${c.id}:${hold}`;
      if (line && now - (n.noticed.get(key) || 0) > 180 * SECOND && this.near(n, x, y, z, 6)) {
        n.noticed.set(key, now);
        this.face(n, x, z);
        this.act(n, NPC_ACT.cheer, 1.5);
        this.say(n, line);
        return;
      }
      // A pet! Go over and give it a pat.
      const pet = Array.isArray(c.pet) ? c.pet : null;
      if (pet && c.look?.pet !== 'none' && now - (n.petted.get(c.id) || 0) > 75 * SECOND && this.near(n, pet[0], pet[1], pet[2], 7)) {
        n.petted.set(c.id, now);
        n.task = { kind: 'pet', client: c.id, until: now + 8 * SECOND };
        return;
      }
    }
  }

  move(n, dt, players) {
    const now = Date.now();
    let target = null;
    if (n.task?.kind === 'pet') {
      const c = this.room.clients.get(n.task.client);
      const pet = c && Array.isArray(c.pet) ? c.pet : null;
      if (!pet || now > n.task.until) {
        n.task = null;
      } else {
        const d = Math.hypot(pet[0] - n.pos[0], pet[2] - n.pos[2]);
        if (d < 1.1) return this.patPet(n, c, pet);
        target = [pet[0] - ((pet[0] - n.pos[0]) / d) * 0.8, n.pos[1], pet[2] - ((pet[2] - n.pos[2]) / d) * 0.8];
      }
    }
    if (n.actionT > 0 && n.action !== NPC_ACT.walk) return; // busy waving, dancing, petting
    if (!target) {
      if (!n.goal) {
        n.wait -= dt;
        // Standing about: look at whoever is nearby.
        const c = players.find(p => this.near(n, p.pos[0], p.pos[1], p.pos[2], 6));
        if (c) n.yaw = turn(n.yaw, Math.atan2(-(c.pos[0] - n.pos[0]), -(c.pos[2] - n.pos[2])), dt * 4);
        else if (Math.hypot(n.pos[0] - n.home[0], n.pos[2] - n.home[2]) < 0.6) n.yaw = turn(n.yaw, n.face, dt * 2);
        if (n.wait <= 0) n.goal = this.wanderGoal(n);
        n.action = NPC_ACT.idle;
        if (!n.goal) return;
      }
      target = n.goal;
    }
    // Walk toward the target, if the way is clear.
    const dx = target[0] - n.pos[0], dz = target[2] - n.pos[2], d = Math.hypot(dx, dz);
    if (d < 0.15) {
      n.goal = null;
      n.wait = 2 + Math.random() * 5;
      n.action = NPC_ACT.idle;
      return;
    }
    const step = Math.min(d, 1.4 * dt);
    const next = [n.pos[0] + (dx / d) * step, n.pos[1], n.pos[2] + (dz / d) * step];
    if (!this.standable(Math.floor(next[0]), n.pos[1], Math.floor(next[2]), n.def)) {
      n.goal = null;
      if (n.task) n.task = null;
      n.wait = 1;
      n.action = NPC_ACT.idle;
      return;
    }
    n.pos = next;
    n.yaw = turn(n.yaw, Math.atan2(-dx, -dz), dt * 8);
    n.action = NPC_ACT.walk;
  }

  // Crouch down and give someone's pet a pat.
  patPet(n, c, pet) {
    this.face(n, pet[0], pet[2]);
    this.act(n, NPC_ACT.pet, 2.5);
    const kind = c.look?.pet || 'dog';
    this.say(n, kind === 'dragon' ? 'A baby dragon?! How amazing! 🐉' : pickOne([`Aww, what a cute ${PET_WORDS[kind] || kind}! 🐾`, `Who's a good ${PET_WORDS[kind] || kind}? You are! 💕`, `Hello, little ${PET_WORDS[kind] || kind}! 🐾`]), true);
    this.room.broadcast({ t: 'fx', kind: 'hearts', x: pet[0], y: pet[1] + 0.6, z: pet[2], color: '#ffffff', seed: 0 });
    c.send({ t: 'npc_pet' });
    n.task = null;
    n.goal = null;
    n.path = null;
    n.chase = null;
  }

  // Somewhere nearby to stroll to (home, now and then).
  wanderGoal(n) {
    if (Math.random() < 0.3) return n.home.slice();
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * n.def.roam;
      const x = n.home[0] + Math.cos(a) * r, z = n.home[2] + Math.sin(a) * r;
      if (n.area && (x < n.area[0] || x > n.area[2] + 1 || z < n.area[1] || z > n.area[3] + 1)) continue;
      const spot = [Math.floor(x) + 0.5, n.home[1], Math.floor(z) + 0.5];
      if (this.standable(Math.floor(x), n.home[1], Math.floor(z), n.def) && this.clearLine(n.pos, spot, n.def)) return spot;
    }
    return null;
  }

  // ---------- Getting about at home (families and bodyguards) ----------
  // They have a map of their land and just round it (homenav.js): every room, every floor (up
  // the stairs, up ladders, and in elevators), the yard. They stroll from place to place, go and
  // say hi when the owner comes home, and pat pets. They keep away from garage doors.
  // The bodyguards have a map of their own (since v1.59): just the ground outside, on the land and
  // a few steps round it. They walk round and round the edge, and never go indoors, unless it's to
  // fetch somebody who's got in and shouldn't have.

  homeWorld(n) {
    const def = n.def, [x0, z0, x1, z1] = n.nav.rect;
    const own = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
    return {
      get: (x, y, z) => this.room.get(x, y, z),
      solid: (x, y, z) => this.solid(x, y, z),
      stand: (x, y, z) => this.standable(x, y, z, def),
      own,
      // (Their own land, and anywhere just round it that isn't somebody else's.)
      allowed: (x, z) => own(x, z) || !claimAt(this.room.claims || [], x, z),
      garages: n.map?.garages || [],
    };
  }

  cellOf(n) {
    return [Math.floor(n.pos[0]), Math.round(n.pos[1]), Math.floor(n.pos[2])];
  }

  // The same, but only what's outside, at ground level: no doors, and nothing with a roof over it
  // (leaves don't count).
  patrolWorld(n) {
    const w = this.homeWorld(n), stand = w.stand, own = w.own;
    return {
      ...w,
      outdoors: true,
      garages: [],
      own: () => false, // (so no doors: see cellFlags)
      allowed: (x, z) => own(x, z) || this.mayGo(x, 0, z, n.def),
      stand: (x, y, z) => y <= 2 && stand(x, y, z) && !this.indoors(x, y, z),
    };
  }

  indoors(x, y, z) {
    for (let yy = y + 2; yy < y + 12; yy++) if (this.solid(x, yy, z) && blockId(itemOf(this.room.get(x, yy, z))) !== LEAVES) return true;
    return false;
  }

  // Is this a bodyguard on patrol (so: outside only), not one who's after somebody?
  patrolling(n) {
    return !!n.def.land && !n.catch && !n.escort && !n.cute && !n.helping && !n.goingOut;
  }

  // The map of where they live (shared by everyone who lives there, and made again every half
  // a minute or so, or sooner when the way's been blocked). Bodyguards on patrol share another.
  homeMap(n, soon = false) {
    const outside = this.patrolling(n), key = outside ? `${n.nav.key}|patrol` : n.nav.key;
    if (n.mapKey !== key) [n.mapKey, n.mapAt, n.map, n.ownMap] = [key, 0, null, null];
    const now = Date.now(), here = cellKey(...this.cellOf(n));
    this.homeMaps ??= new Map();
    const shared = this.homeMaps.get(key);
    const good = m => m && now - m.at < (soon || m.stale ? 3000 : 30000) && m.map.nodes.has(here);
    if (good(shared)) return (n.map = shared.map);
    if (good(n.ownMap)) return (n.map = n.ownMap.map);
    if (n.mapAt && now - n.mapAt < 3000) return n.map?.nodes.has(here) ? n.map : null;
    n.mapAt = now;
    const map = this.buildHome(n, this.cellOf(n), outside);
    const entry = { map, at: now };
    if (!shared || now - shared.at > 3000 || map.nodes.size >= shared.map.nodes.size) this.homeMaps.set(key, entry);
    else n.ownMap = entry;
    return (n.map = map);
  }

  buildHome(n, seed, outside = false) {
    const [x0, z0, x1, z1] = n.nav.rect, M = n.def.land ? PATROL_OUT : 3;
    return buildMap(outside ? this.patrolWorld(n) : this.homeWorld(n), [x0 - M, z0 - M, x1 + M, z1 + M], seed);
  }

  // The way round the edge of the land, clockwise: a spot every few blocks, each the nearest bit
  // of ground to the edge (just inside it or a few steps outside, whichever's clear), or null
  // where there's no room (up against somebody else's land, say). [{ key, x, z, out: [dx, dz] }]
  patrolRing(n, map) {
    if (map.ring) return map.ring;
    const [x0, z0, x1, z1] = n.nav.rect, points = [];
    const side = (len, at) => {
      const k = Math.max(1, Math.round(len / PATROL_STEP));
      for (let i = 0; i < k; i++) points.push(at((i / k) * len));
    };
    side(x1 - x0, d => [x0 + d, z0, 0, -1]);
    side(z1 - z0, d => [x1, z0 + d, 1, 0]);
    side(x1 - x0, d => [x1 - d, z1, 0, 1]);
    side(z1 - z0, d => [x0, z1 - d, -1, 0]);
    const near = [...map.nodes].filter(([, m]) => m.f === STAND && (m.x < x0 + 3 || m.x > x1 - 3 || m.z < z0 + 3 || m.z > z1 - 3));
    return (map.ring = points.map(([px, pz, dx, dz]) => {
      let best = null, bestD = PATROL_OUT + 1.5;
      for (const [key, m] of near) {
        const d = Math.hypot(m.x - px, m.z - pz) + m.y;
        if (d < bestD) [best, bestD] = [{ key, x: m.x + 0.5, z: m.z + 0.5, out: [dx, dz] }, d];
      }
      return best;
    }));
  }

  // Where to walk next on patrol: the next spot round the edge. If the way's blocked (no going
  // onto the neighbours' land), back round the other way. Now and then they stop for a look out,
  // or stand guard at the front door a while. Returns { key, spot }, like homePlan.
  patrolPlan(n) {
    const map = n.map, ring = map?.nodes.size ? this.patrolRing(n, map) : [], N = ring.length;
    const off = r => Math.hypot(r.x - n.pos[0], r.z - n.pos[2]);
    let at = n.ringAt;
    if (!ring[at] || off(ring[at]) > 2) {
      at = -1;
      for (let i = 0; i < N; i++) if (ring[i] && (at < 0 || off(ring[i]) < off(ring[at]))) at = i;
    }
    if (at < 0) return null;
    const here = cellKey(...this.cellOf(n));
    const mate = this.list.find(o => o !== n && o.def.land === n.def.land);
    n.ringWay ||= n.id % 2 ? 1 : -1;
    if (n.post && mate?.doing?.kind !== 'post' && n.lastSpot !== 'post' && Math.hypot(n.post[0] - n.pos[0], n.post[2] - n.pos[2]) < 8 && Math.random() < 0.4) {
      const key = nearestNode(map, n.post[0], n.post[1], n.post[2], 2);
      if (key) return { key, spot: { kind: 'post', id: 'post', face: [n.post[0] - Math.sin(n.face) * 4, n.post[2] - Math.cos(n.face) * 4] } };
    }
    let best = null;
    for (const way of [n.ringWay, -n.ringWay]) {
      // (The next one we're not already at: near a corner, two can be the same spot.)
      let i = at;
      do i = (i + way + N) % N; while (ring[i]?.key === here && i !== at);
      const steps = i !== at && ring[i] && route(map, here, ring[i].key)?.length;
      if (steps && (!best || steps < best.steps)) best = { i, way, steps };
      if (best && best.steps < PATROL_STEP * 4) break;
    }
    if (!best) return at >= 0 && ring[at].key !== here ? { key: ring[at].key, spot: null } : null;
    n.ringAt = best.i;
    n.ringWay = best.way;
    const r = ring[best.i];
    const look = Math.random() < 0.2 ? { kind: 'look', id: `look${best.i}`, face: [r.x + r.out[0] * 4, r.z + r.out[1] * 4] } : null;
    return { key: r.key, spot: look };
  }

  // The best place outside for a land's bodyguards to start: near (x, y, z) if you can get round
  // the land from there, or else wherever you can get round most of it.
  patrolStart(n, near = null) {
    const [x0, z0, x1, z1] = n.nav.rect, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    let best = null, most = 0;
    for (const [x, z] of [...(near ? [[near[0], near[2]]] : []), [mx, z1 + 1], [mx, z0 - 1], [x0 - 1, mz], [x1 + 1, mz], [x0 - 1, z0 - 1], [x1 + 1, z1 + 1], [x0 - 1, z1 + 1], [x1 + 1, z0 - 1]]) {
      const spot = this.findOutside(x, z, n.def);
      if (!spot || best?.map.nodes.has(cellKey(Math.floor(spot[0]), 0, Math.floor(spot[2])))) continue;
      const map = this.buildHome(n, [Math.floor(spot[0]), 0, Math.floor(spot[2])], true);
      const ring = this.patrolRing(n, map), got = ring.filter(Boolean).length;
      if (got > most) [best, most] = [{ spot, map }, got];
      if (got > ring.length * 0.6) break;
    }
    return best?.spot || null;
  }

  // Neighbours right up against every side? Up on the roof, then, at the edge (or null).
  onTheRoof(n) {
    const [x0, z0, x1, z1] = n.nav.rect;
    for (let y = 40; y > 0; y--)
      for (let i = 0; i <= x1 - x0; i++)
        for (const z of [z1, z0]) {
          const x = n.id % 2 ? x0 + i : x1 - i;
          if (this.standable(x, y, z, n.def) && !this.indoors(x, y, z)) return [x + 0.5, y, z + 0.5];
        }
    return null;
  }

  // The nearest spot on the ground outside, near (x, z).
  findOutside(x, z, def) {
    for (let r = 0; r <= PATROL_OUT; r++)
      for (let dx = -r; dx <= r; dx++)
        for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const cx = Math.floor(x) + dx, cz = Math.floor(z) + dz;
          if (this.standable(cx, 0, cz, def) && !this.indoors(cx, 0, cz)) return [cx + 0.5, 0, cz + 0.5];
        }
    return null;
  }

  // A bodyguard who's indoors (they've been in to fetch somebody, or someone built a room round
  // them): out through the doors if there's a way, or they just pop up outside.
  goOutside(n) {
    const spot = this.patrolStart(n, n.post);
    n.wait = spot ? 0 : 15;
    if (!spot) {
      const [x, y, z] = this.cellOf(n);
      if (this.indoors(x, y, z)) n.pos = this.onTheRoof(n) || n.pos;
      return;
    }
    n.goingOut = true;
    const map = this.homeMap(n), goal = map && nearestNode(map, spot[0], spot[1], spot[2], 1.5);
    const path = goal && route(map, cellKey(...this.cellOf(n)), goal);
    if (path?.length) return this.setPath(n, path, goal);
    n.goingOut = false;
    n.pos = spot;
  }

  // What to do next, and where: lie on a bed, sit on a chair or the couch (maybe with a book),
  // read at a bookshelf, look out of a window, or just wander off to another room, another
  // floor or the yard. Always somewhere away from everyone else who lives there, so they spread
  // out round the house instead of trailing after each other. (Bodyguards: patrolPlan.) Returns { key, spot } (spot: null for a stroll).
  homePlan(n) {
    const map = n.map;
    if (!map?.nodes.size) return null;
    const here = this.cellOf(n);
    const mates = this.list.filter(o => o !== n && o.nav?.key === n.nav.key);
    const theirs = [];
    for (const o of mates) {
      theirs.push(o.doing?.back || o.pos);
      const g = o.goalKey && map.nodes.get(o.goalKey);
      if (g) theirs.push([g.x + 0.5, g.y, g.z + 0.5]);
    }
    const busy = new Set(mates.flatMap(o => [o.plan?.id, o.doing?.id]).filter(Boolean));
    // (Not a bed somebody's asleep in.)
    const sleepers = [...this.room.clients.values()].filter(c => c.joined && (c.sleeping || c.flags & 1) && c.pos); // (1: lying down, see FLAG in avatars.js)
    for (const sp of map.spots || []) if (sp.kind === 'bed' && sleepers.some(c => Math.hypot(c.pos[0] - sp.pos[0], c.pos[2] - sp.pos[2]) < 1.5 && Math.abs(c.pos[1] - sp.pos[1]) < 1)) busy.add(sp.id);
    // How far from the nearest of them (another floor counts as far).
    const room = m => theirs.reduce((best, p) => Math.min(best, Math.hypot(p[0] - m.x - 0.5, p[2] - m.z - 0.5) + Math.abs(p[1] - m.y) * 3), 99);
    const usable = m => m && m.f === STAND && !nearGarage(map.garages, m.x, m.y, m.z, 3) && !m.to.some(e => e[1] === RIDE);
    const far = m => m.y !== here[1] || Math.hypot(m.x - here[0], m.z - here[2]) > 3;
    // The best few of some candidates (the roomiest), then one of those at random.
    const choose = list => {
      const scored = list.map(c => ({ ...c, room: room(map.nodes.get(c.key)) + Math.random() * 3 })).sort((x, y) => y.room - x.room);
      const roomy = scored.filter(c => c.room >= 4);
      const pool = (roomy.length ? roomy : scored).slice(0, 3);
      return pool.length ? pickOne(pool) : null;
    };
    const kinds = { bed: [], seat: [], shelf: [], window: [] };
    for (const s of map.spots || []) {
      if (busy.has(s.id) || s.id === n.lastSpot) continue;
      if (!usable(map.nodes.get(s.from)) && s.kind !== 'bed' && s.kind !== 'seat') continue;
      kinds[s.kind].push({ key: s.from, spot: s });
    }
    // Somewhere to stroll to: usually another floor or another room, in the house more often
    // than out in the yard.
    const stroll = [];
    const levels = new Map();
    for (const [k, m] of map.nodes) {
      if (!usable(m) || !far(m)) continue;
      if (!levels.has(m.y)) levels.set(m.y, []);
      levels.get(m.y).push({ key: k, m });
    }
    const floors = [...levels.values()].filter(l => l.length >= 4); // (not the steps of the stairs)
    if (floors.length) {
      const level = pickOne(floors);
      const inside = level.filter(c => c.m.roof), outside = level.filter(c => !c.m.roof);
      const pool = inside.length && (!outside.length || Math.random() < 0.65) ? inside : outside;
      for (let i = 0; i < 24 && pool.length; i++) stroll.push({ key: pickOne(pool).key, spot: null });
    }
    const night = isNightTime(this.room.time ?? 0);
    const weights = { stroll: 1.2, seat: 2.4, bed: night ? 6 : 1, shelf: 1, window: 0.8 };
    const options = Object.entries(weights).map(([kind, w]) => [kind === 'stroll' ? stroll : kinds[kind] || [], w]).filter(([l]) => l.length);
    let total = options.reduce((t, [, w]) => t + w, 0);
    while (options.length) {
      let r = Math.random() * total, i = 0;
      while (i < options.length - 1 && (r -= options[i][1]) > 0) i++;
      const c = choose(options[i][0]);
      if (c) return c;
      total -= options[i][1];
      options.splice(i, 1);
    }
    return null;
  }

  // Someone wants this bed: whoever's lying in it sits up on the edge, then gets out (and says
  // night night, and goes off somewhere else).
  helpUp(c, id) {
    const n = this.list.find(m => m.id === id), d = n?.doing;
    if (!d || d.kind !== 'bed' || !c.pos || Math.hypot(c.pos[0] - n.pos[0], c.pos[2] - n.pos[2]) > 4) return;
    const back = d.back;
    n.pos = [n.pos[0] + (back[0] - n.pos[0]) * 0.45, back[1] - 0.16, n.pos[2] + (back[2] - n.pos[2]) * 0.45]; // (on the edge of the bed)
    this.face(n, back[0], back[2]);
    n.pose = NPC_POSE.sit;
    n.doing = { kind: 'up', id: d.id, t: 1.3, back, face: null, helper: c.name };
    this.say(n, pickOne(['Oh! Is it your turn? 😴', 'Yawn… okay, okay! 😄', 'Mmm… bedtime already? 😊']), true);
  }

  // Doing something (lying in bed, sitting, reading, looking out of the window) until it's time
  // to get up. Saying hello to the boss gets them up (unless they're asleep).
  homeDoing(n, dt, players, now) {
    const d = n.doing;
    d.t -= dt;
    if (d.kind === 'up') {
      // Out of bed, a wave goodnight, and off they go in a moment.
      if (d.t > 0) return;
      this.stopDoing(n);
      this.act(n, NPC_ACT.wave, 1.5);
      this.say(n, pickOne([`Night night, ${d.helper}! 🌙`, 'Sweet dreams! 💤', 'Sleep tight! 🌙']), true);
      n.wait = 2;
      return;
    }
    if (n.task?.kind === 'pet') n.task = null; // (too comfy to go and pat pets)
    const chase = d.kind === 'bed' ? null : this.homeChase(n, players, now);
    if (d.t <= 0 || chase || !this.stillThere(d)) return this.stopDoing(n);
    if (d.face) n.yaw = turn(n.yaw, Math.atan2(-(d.face[0] - n.pos[0]), -(d.face[1] - n.pos[2])), dt * 4);
    n.action = NPC_ACT.idle;
  }

  // Is the bed (or chair) still there?
  stillThere(d) {
    if (d.kind !== 'bed' && d.kind !== 'seat') return true;
    const [x, y, z] = d.id.split(',').map(Number), def = BLOCKS[blockId(itemOf(this.room.get(x, y, z)))];
    return d.kind === 'bed' ? def === BLOCKS[64] : !!def?.seat;
  }

  startDoing(n, spot) {
    if (!this.stillThere({ kind: spot.kind, id: spot.id })) return this.restAWhile(n);
    const night = isNightTime(this.room.time ?? 0);
    const [lo, hi] = { bed: night ? [90, 220] : [40, 110], seat: [25, 75], shelf: [12, 28], window: [8, 20], post: [15, 35], look: [2, 5] }[spot.kind];
    n.doing = { kind: spot.kind, id: spot.id, t: lo + Math.random() * (hi - lo), back: n.pos.slice(), face: spot.face || null };
    n.lastSpot = spot.id;
    if (spot.pos) {
      n.pos = spot.pos.slice();
      n.yaw = spot.yaw;
    }
    if (spot.face) this.face(n, spot.face[0], spot.face[1]);
    n.pose = spot.kind === 'bed' ? NPC_POSE.lie : spot.kind === 'seat' ? (Math.random() < 0.4 ? NPC_POSE.read : NPC_POSE.sit) : spot.kind === 'shelf' ? NPC_POSE.readStanding : NPC_POSE.none;
    n.action = NPC_ACT.idle;
  }

  stopDoing(n) {
    const d = n.doing;
    n.doing = null;
    n.pose = NPC_POSE.none;
    if (d?.back) n.pos = d.back.slice();
    // (Up, and off somewhere else: not hanging about by the couch.)
    n.wait = 0.5 + Math.random() * 2;
    n.action = NPC_ACT.idle;
  }

  // A little while standing about before the next thing.
  restAWhile(n) {
    if (n.def.land) return void (n.wait = 0); // (bodyguards keep walking)
    n.wait = 6 + Math.random() * 16;
    n.action = NPC_ACT.idle;
  }

  // Someone (or something) to go over to: a pet to pat, the boss coming home, or (for
  // bodyguards) somebody who's not on the guest list. { id, x, y, z, near }
  homeChase(n, players, now) {
    if (n.task?.kind === 'pet') {
      const c = this.room.clients.get(n.task.client);
      const pet = c && Array.isArray(c.pet) ? c.pet : null;
      if (!pet || now > n.task.until) n.task = null;
      else return { id: `pet:${c.id}`, x: pet[0], y: pet[1], z: pet[2], near: 1.1, pet, c };
    }
    const [x0, z0, x1, z1] = n.nav.rect;
    const onLand = (p, m) => p[0] >= x0 - m && p[0] <= x1 + 1 + m && p[2] >= z0 - m && p[2] <= z1 + 1 + m && Math.abs(p[1] - n.pos[1]) < 9;
    const land = n.def.land && this.lands.find(l => l.key === n.def.land);
    let best = null, bossHome = false;
    for (const c of players) {
      if (!c.pos || c.sleeping) continue;
      const boss = nameKey(c.name) === n.nav.key, seenKey = n.def.land ? `${c.id}:true` : c.id;
      if (land && !this.room.welcomeOn(land, c)) {
        // (Up in the air above it is nothing to do with us.)
        if (!onLand(c.pos, 2) || !this.closeTo(land, c.pos)) continue;
        if (onLand(c.pos, 0)) return { id: c.id, x: c.pos[0], y: c.pos[1], z: c.pos[2], near: 2 };
        // Just outside: shadow them along the edge (like a puppy), staying between them and the
        // land. Just one of us: whoever's nearest and free.
        const nearest = this.list.filter(g => g.def.land === land.key && !g.catch && !g.escort && !g.ride)
          .sort((a, b) => Math.hypot(a.pos[0] - c.pos[0], a.pos[2] - c.pos[2]) - Math.hypot(b.pos[0] - c.pos[0], b.pos[2] - c.pos[2]))[0];
        if (nearest !== n) continue;
        const sx = Math.min(x1 + 0.5, Math.max(x0 + 0.5, c.pos[0])), sz = Math.min(z1 + 0.5, Math.max(z0 + 0.5, c.pos[2]));
        return { id: c.id, x: sx, y: n.pos[1], z: sz, near: 0.6, shadow: true, lx: c.pos[0], lz: c.pos[2] };
      }
      if (!boss || !onLand(c.pos, 4)) continue;
      bossHome = true;
      // (Just come home: go and say hi. Not every time they walk past, though.)
      if (now - (n.bossHome ||= now) < 25 * SECOND && now - (n.seen.get(seenKey) || 0) > 120 * SECOND) best = { id: c.id, x: c.pos[0], y: c.pos[1], z: c.pos[2], near: 3 };
    }
    if (!bossHome) n.bossHome = 0;
    return best;
  }

  // Are they on this land, or within a few blocks of something on it (not just flying over)?
  closeTo(land, p, r) {
    this.getBlock ??= (x, y, z) => this.room.get(x, y, z);
    return closeToLand(this.getBlock, land.rect, p[0], p[1], p[2], r);
  }

  homeMove(n, dt, players) {
    if (n.ride) return this.rideLift(n, dt);
    if (n.stay) {
      // Staying put by someone we've just seen off (so they can ask to come in).
      const c = this.room.clients.get(n.stay.client);
      if (!c?.joined || !c.pos || Date.now() > n.stay.until || Math.hypot(c.pos[0] - n.pos[0], c.pos[2] - n.pos[2]) > 12) n.stay = null;
      else {
        n.yaw = turn(n.yaw, Math.atan2(-(c.pos[0] - n.pos[0]), -(c.pos[2] - n.pos[2])), dt * 4);
        if (n.actionT <= 0) n.action = NPC_ACT.idle;
        return;
      }
    }
    if (n.doing) return this.homeDoing(n, dt, players, Date.now());
    const step = n.path?.[n.pathI];
    const between = step && (step.how === CLIMB || Math.abs(n.pos[1] - Math.round(n.pos[1])) > 0.01);
    if (n.actionT > 0 && n.action !== NPC_ACT.walk && !between) return; // busy waving, dancing, petting
    const now = Date.now();
    const chase = between || n.goingOut ? null : this.homeChase(n, players, now);
    if (between || n.goingOut) {
      // (Finish the step, or the climb, first.)
    } else if (chase) {
      const d = Math.hypot(chase.x - n.pos[0], chase.z - n.pos[2]);
      n.shadow = !!chase.shadow;
      if (d < chase.near && Math.abs(chase.y - n.pos[1]) < 1.5) {
        if (chase.pet) return this.patPet(n, chase.c, chase.pet);
        if (n.chase) [n.path, n.chase] = [null, null];
        this.face(n, chase.lx ?? chase.x, chase.lz ?? chase.z);
        n.action = NPC_ACT.idle;
        return;
      }
      n.shadowT = (n.shadowT ?? 0) - dt;
      const moved = chase.shadow && n.chase && Math.hypot(n.chase.x - chase.x, n.chase.z - chase.z) > 1 && n.shadowT <= 0;
      if (moved) n.shadowT = 0.3;
      if (n.chase?.id !== chase.id || now - n.chaseAt > 1500 || moved) {
        n.chase = chase;
        n.chaseAt = now;
        const map = this.homeMap(n);
        const goal = map && nearestNode(map, chase.x, chase.y, chase.z, 5);
        const path = goal && route(map, cellKey(...this.cellOf(n)), goal);
        if (path?.length) {
          this.setPath(n, path, goal);
          n.plan = null;
        } else if (chase.pet) n.task = null; // (can't get there from here)
      }
    } else if (n.chase) [n.path, n.chase, n.shadow] = [null, null, false];
    if (!n.path) {
      n.action = NPC_ACT.idle;
      n.wait -= dt;
      const c = players.find(p => this.near(n, p.pos[0], p.pos[1], p.pos[2], 6));
      if (c) n.yaw = turn(n.yaw, Math.atan2(-(c.pos[0] - n.pos[0]), -(c.pos[2] - n.pos[2])), dt * 4);
      if (n.wait > 0) return;
      n.goingOut = false;
      const map = this.homeMap(n);
      if (n.def.land && !(map && this.patrolRing(n, map).some(Boolean))) return this.goOutside(n);
      const plan = map && (n.def.land ? this.patrolPlan(n) : this.homePlan(n));
      const path = plan && route(map, cellKey(...this.cellOf(n)), plan.key);
      if (!path) {
        n.wait = 2 + Math.random() * 3;
        return;
      }
      if (!path.length) return plan.spot ? this.startDoing(n, plan.spot) : this.restAWhile(n);
      this.setPath(n, path, plan.key);
      n.plan = plan.spot;
    }
    this.followPath(n, dt);
  }

  setPath(n, path, goal) {
    n.path = path;
    n.pathI = 0;
    n.stepOk = false;
    n.goalKey = goal;
  }

  // Is the next bit of the way still there? (Someone might have built in the way.)
  stepOk(n, step) {
    if (step.how === RIDE) {
      const get = (x, y, z) => this.room.get(x, y, z), y = Math.round(n.pos[1]);
      const col = liftColumn(get, step.sx, y, step.sz);
      return !!col && liftStops((a, b, c) => this.solid(a, b, c), step.sx, step.sz, col.lo, col.hi, col.facing).includes(step.y);
    }
    const f = cellFlags(this.homeWorld(n), step.x, step.y, step.z);
    return !!f && (f & DOOR) === (step.f & DOOR);
  }

  followPath(n, dt) {
    const step = n.path[n.pathI];
    if (!n.stepOk) {
      if (!this.stepOk(n, step)) {
        // Blocked: stop, and look again in a moment (with a new map).
        const shared = this.homeMaps?.get(n.mapKey || n.nav.key);
        if (shared) shared.stale = true;
        if (n.ownMap) n.ownMap.stale = true;
        [n.path, n.chase, n.goalKey, n.plan] = [null, null, null, null];
        n.wait = 1;
        n.action = NPC_ACT.idle;
        return;
      }
      n.stepOk = true;
      if (step.how === RIDE) return this.startRide(n, step);
      if (step.f & DOOR) this.openDoor(n, step.x, step.y, step.z);
    }
    const tx = step.x + 0.5, tz = step.z + 0.5, ty = step.y;
    const dx = tx - n.pos[0], dz = tz - n.pos[2], d = Math.hypot(dx, dz), dy = ty - n.pos[1];
    if (step.how === CLIMB) {
      n.pos[1] += Math.sign(dy) * Math.min(Math.abs(dy), (n.catch ? n.catch.speed / 2 : 1.8) * dt);
    } else {
      const s = Math.min(d, (n.catch ? n.catch.speed : n.escort ? 3 : n.shadow ? 5 : n.def.land ? 1.7 : n.trip?.coming ? 3.6 : 1.4) * dt); // (bodyguards run after intruders)
      if (d > 1e-6) {
        n.pos[0] += (dx / d) * s;
        n.pos[2] += (dz / d) * s;
        n.yaw = turn(n.yaw, Math.atan2(-dx, -dz), dt * 8);
      }
      // Up a step straight away, but down one only once we're over it.
      if (dy > 0 || (dy < 0 && d < 0.55)) n.pos[1] += Math.sign(dy) * Math.min(Math.abs(dy), 5 * dt);
    }
    n.action = NPC_ACT.walk;
    if (d < 0.02 && Math.abs(ty - n.pos[1]) < 0.01) {
      n.pos = [tx, ty, tz];
      this.stepDone(n);
    }
  }

  stepDone(n) {
    n.pathI++;
    n.stepOk = false;
    if (n.pathI < n.path.length) return;
    const plan = n.plan;
    [n.path, n.chase, n.goalKey, n.plan] = [null, null, null, null];
    if (plan) this.startDoing(n, plan);
    else this.restAWhile(n);
  }

  // ---------- Doors and elevators at home ----------

  // Open a door to go through it (it's shut again once they're through: see shutDoors).
  openDoor(n, x, y, z) {
    const d = doorAt((a, b, c) => this.room.get(a, b, c), x, y, z);
    if (!d || blockMeta(itemOf(this.room.get(x, d.lo, z))) & DOOR_OPEN) return;
    const cells = [];
    for (let yy = d.lo; yy <= d.hi; yy++) {
      const v = toggleDoorValue(this.room.get(x, yy, z));
      this.room.world.set(blockKey(x, yy, z), v);
      cells.push(x, yy, z, v);
    }
    this.room.broadcast({ t: 'many', cells });
    this.room.onDirty?.();
    (this.doorsOpen ??= []).push({ x, z, lo: d.lo, cells, at: this.clock * 1000 });
  }

  // Doors they opened, shut once nobody's in the doorway (unless someone's changed them since).
  shutDoors(now) {
    if (this.liftsOpen?.length) {
      this.liftsOpen = this.liftsOpen.filter(l => {
        if (now < l.at) return true;
        this.liftDoors(l.x, l.z, l.y, false);
        return false;
      });
    }
    if (!this.doorsOpen?.length) return;
    this.doorsOpen = this.doorsOpen.filter(o => {
      if (now - o.at < 1200) return true;
      const inDoor = p => p && Math.abs(p[0] - o.x - 0.5) < 1 && Math.abs(p[2] - o.z - 0.5) < 1 && Math.abs(p[1] - o.lo) < 2;
      if (now - o.at < 30 * SECOND && (this.list.some(n => inDoor(n.pos)) || [...this.room.clients.values()].some(c => c.joined && inDoor(c.pos)))) return true;
      for (let i = 0; i < o.cells.length; i += 4) if (this.room.get(o.cells[i], o.cells[i + 1], o.cells[i + 2]) !== o.cells[i + 3]) return false;
      const cells = [];
      for (let i = 0; i < o.cells.length; i += 4) {
        const [x, y, z, v] = o.cells.slice(i, i + 4), shut = toggleDoorValue(v);
        this.room.world.set(blockKey(x, y, z), shut);
        cells.push(x, y, z, shut);
      }
      this.room.broadcast({ t: 'many', cells });
      this.room.onDirty?.();
      return false;
    });
  }

  // An elevator's doors at one floor sliding open or shut (on everyone's screen).
  liftDoors(x, z, y, open, ding = false) {
    this.room.broadcast({ t: 'lift_doors', x, z, y, open, ding });
  }

  startRide(n, step) {
    const y0 = Math.round(n.pos[1]);
    n.ride = { x: step.sx, z: step.sz, y0, y1: step.y, from: [n.pos[0], n.pos[2]], out: [step.x + 0.5, step.z + 0.5], phase: 'call', t: 0, travel: Math.max(1.4, Math.abs(step.y - y0) / 6 + 1) };
    this.face(n, step.sx + 0.5, step.sz + 0.5);
    this.liftDoors(step.sx, step.sz, y0, true);
    n.action = NPC_ACT.idle;
  }

  // Riding: in through the doors, they shut, up (or down) the shaft, ding, out.
  rideLift(n, dt) {
    const r = n.ride, cx = r.x + 0.5, cz = r.z + 0.5;
    r.t += dt;
    const k = t => Math.min(1, r.t / t);
    const next = phase => [r.phase, r.t] = [phase, 0];
    if (r.phase === 'call') {
      n.action = NPC_ACT.idle;
      if (r.t > 0.8) next('in');
    } else if (r.phase === 'in') {
      n.action = NPC_ACT.walk;
      n.pos = [r.from[0] + (cx - r.from[0]) * k(0.5), r.y0, r.from[1] + (cz - r.from[1]) * k(0.5)];
      if (r.t >= 0.5) {
        n.yaw = Math.atan2(-(r.out[0] - cx), -(r.out[1] - cz)); // (turned round to face the doors)
        this.liftDoors(r.x, r.z, r.y0, false);
        next('shut');
      }
    } else if (r.phase === 'shut') {
      n.action = NPC_ACT.idle;
      if (r.t >= 0.5) next('go');
    } else if (r.phase === 'go') {
      const e = k(r.travel), s = e * e * (3 - 2 * e);
      n.pos = [cx, r.y0 + (r.y1 - r.y0) * s, cz];
      if (r.t >= r.travel) {
        this.liftDoors(r.x, r.z, r.y1, true, true);
        next('open');
      }
    } else if (r.phase === 'open') {
      if (r.t >= 0.5) next('out');
    } else {
      n.action = NPC_ACT.walk;
      n.pos = [cx + (r.out[0] - cx) * k(0.5), r.y1, cz + (r.out[1] - cz) * k(0.5)];
      if (r.t >= 0.5) {
        (this.liftsOpen ??= []).push({ x: r.x, z: r.z, y: r.y1, at: this.clock * 1000 + 1200 });
        n.ride = null;
        n.pos = [r.out[0], r.y1, r.out[1]];
        this.stepDone(n);
      }
    }
  }

  // Where someone who lives here starts out: indoors on the ground floor if there's an indoors
  // (not by the garage door), else somewhere on the land.
  homeStart(n, seeds) {
    let map = null;
    for (const s of seeds) {
      const m = this.buildHome(n, [Math.floor(s[0]), Math.round(s[1]), Math.floor(s[2])]);
      if (!map || m.nodes.size > map.nodes.size) map = m;
      if (map.nodes.size >= 30) break;
    }
    if (!map?.nodes.size) return;
    const [x0, z0, x1, z1] = n.nav.rect;
    const spots = [...map.nodes.values()].filter(m => m.f === STAND && !nearGarage(map.garages, m.x, m.y, m.z, 3) && !m.to.some(e => e[1] === RIDE));
    const onLand = spots.filter(m => m.x >= x0 && m.x <= x1 && m.z >= z0 && m.z <= z1);
    const low = Math.min(...(onLand.length ? onLand : spots).map(m => m.y));
    const pool = [onLand.filter(m => m.roof && m.y === low), onLand.filter(m => m.roof), onLand, spots].find(l => l.length);
    if (!pool) return;
    const taken = p => this.list.some(o => o !== n && o.nav && Math.hypot(o.pos[0] - p.x - 0.5, o.pos[2] - p.z - 0.5) < 1.2);
    const free = pool.filter(p => !taken(p));
    const m = pickOne(free.length ? free : pool);
    n.home = n.pos = [m.x + 0.5, m.y, m.z + 0.5];
    n.pos = n.home.slice();
    n.map = map;
    this.homeMaps ??= new Map();
    this.homeMaps.set(n.nav.key, { map, at: Date.now() });
  }

  // ---------- Things happening around them ----------

  react(x, y, z, range, action, lines, cooldownKey) {
    const now = Date.now();
    for (const n of this.list) {
      if (!this.near(n, x, y - Math.min(30, Math.max(0, y - n.pos[1])), z, range)) continue;
      if (now - (n[cooldownKey] || 0) < 8 * SECOND) continue;
      n[cooldownKey] = now;
      this.face(n, x, z);
      this.act(n, action, 2.5);
      n.goal = null;
      this.say(n, pickOne(lines), true);
    }
  }

  onFirework(x, y, z) {
    this.react(x, y, z, 80, NPC_ACT.cheer, ['Wooow! 🎆', 'So pretty! ✨', 'Again! Again! 🎇', 'Ooooh! Aaaah! 🎆'], 'fireworkAt');
    if (Math.random() < 0.4) this.breaking(pickOne(['This just in: fireworks over BuildZone! Look up! 🎆', 'What a show! Somebody is setting off fireworks! 🎇']));
  }

  onExplosion(x, y, z) {
    this.react(x, y, z, 80, NPC_ACT.cheer, ['WHOA!! 💥', 'Yikes! Is everyone okay?! 😱', 'That car went BOOM! 💥'], 'boomAt');
    this.breaking(pickOne(['BREAKING NEWS: a car just went BOOM! Don\'t worry, everyone is OK! 💥', 'This just in: an explosion in town! A new car is on its way! 🚗', 'BREAKING NEWS: KABOOM! Somebody call the mechanic! 🔧']));
  }

  // It's raining tacos! Everyone near a player cheers (and Skye reports it).
  // It's raining something (paid for at the weather station): everyone near a player cheers, and
  // Skye reports it.
  onShower(kind, who) {
    const lines = {
      taco: ['TACOS! 🌮', 'Yum yum! 🌮😋', "It's raining tacos! 🌮🌮", 'Catch one! 🌮'],
      icecream: ['ICE CREAM! 🍦', 'Ice cream! 😋🍦', 'I want the strawberry one! 🍓🍦', 'Brain freeze! 🥶🍦'],
      pizza: ['PIZZA! 🍕', 'Pepperoni from the sky! 🍕😋', 'Pizza party! 🍕🎉', 'Catch a slice! 🍕'],
      donut: ['DONUTS! 🍩', 'Sprinkles! 🍩✨', 'Donut worry, be happy! 🍩😄', 'Yum! 🍩'],
      pets: ['Puppies! 🐶', 'Kitties! 🐱', "It's raining cats and dogs! 🐱🐶", 'Look, little parachutes! 🪂'],
    }[kind] || ['Wow! ⛅'];
    const players = [...this.room.clients.values()].filter(c => c.joined && c.pos);
    for (const n of this.list) {
      if (!players.some(c => this.near(n, c.pos[0], c.pos[1], c.pos[2], 30))) continue;
      this.face(n, n.pos[0], n.pos[2] - 1);
      this.act(n, NPC_ACT.cheer, 3);
      n.goal = null;
      this.say(n, pickOne(lines), true);
    }
    const what = { taco: 'TACOS', icecream: 'ICE CREAM', pizza: 'PIZZA', donut: 'DONUTS', pets: 'CATS AND DOGS (on little parachutes!)' }[kind] || 'something amazing';
    const icon = SHOWERS[kind]?.icon || '⛅';
    this.breaking(`BREAKING NEWS: it's raining ${what} all over BuildZone, thanks to ${who}! ${icon}${icon}`);
  }

  onDance(c) {
    const [x, y, z] = c.pos;
    for (const n of this.list) {
      if (!this.near(n, x, y, z, 10) || n.task) continue;
      this.face(n, x, z);
      this.act(n, NPC_ACT.dance, 4);
      n.goal = null;
      this.say(n, pickOne(['I love this song! 💃', 'Dance party! 🕺', 'Look at my moves! 💃']));
    }
  }

  // A water balloon (or a snowball) flying past: work out whether it hits anyone. Since v1.58
  // whoever it hits, or only just misses, throws some back (when they've finished being cross).
  onThrow(c, p, v, color) {
    let [x, y, z] = p, [vx, vy, vz] = v, close = null, best = 1.8, when = 0;
    for (let t = 0; t < 3; t += 0.05) {
      vy -= 20 * 0.05;
      x += vx * 0.05;
      y += vy * 0.05;
      z += vz * 0.05;
      if (y < 0 || isSolidBlock(itemOf(this.room.get(Math.floor(x), Math.floor(y), Math.floor(z))))) break;
      for (const n of this.list) {
        const d = Math.max(Math.abs(x - n.pos[0]), Math.abs(z - n.pos[2]));
        if (d > best || y < n.pos[1] || y > n.pos[1] + 1.9 + (d < 0.45 ? 0 : 0.6)) continue;
        close = n;
        best = d;
        when = t;
        if (d < 0.45) break;
      }
      if (best < 0.45) break;
    }
    if (!close) return;
    const n = close, hit = best < 0.45;
    setTimeout(() => this.list.includes(n) && this.getUpset(n, c, color, hit), when * 1000);
  }

  getUpset(n, c, color, hit) {
    const u = n.upset, snow = color === SNOWBALL;
    if (u) {
      // (Again? More to throw back, at whoever that was. They don't start being cross all over again.)
      Object.assign(u, { client: c.id, color });
      if (hit) u.throws = Math.min(MOST - u.thrown, u.throws + 1);
      if (hit && u.stage === 'cross') this.say(n, pickOne(UPSET.more), false, null, true);
      return;
    }
    if (n.doing && !this.busyNow(n)) this.stopDoing(n); // (up off the couch, or out of bed)
    if (n.task?.kind === 'pet') n.task = null;
    n.upset = { client: c.id, color, stage: 'cross', t: CROSS, throws: hit ? 3 : 1, thrown: 0 };
    if (!this.busyNow(n)) this.face(n, c.pos[0], c.pos[2]);
    this.room.broadcast({ t: 'npc_upset', id: n.id, color }); // (what they'll have in their hand)
    this.say(n, pickOne(hit ? (snow ? UPSET.snow : UPSET.water) : UPSET.near), true, null, true);
  }

  // Something else is moving them about, so they can't stop for a tantrum: they only say it and throw.
  busyNow(n) {
    return !!(n.game || n.jump || n.catch || n.escort || n.cute || n.helping || n.ride || n.def.builder || n.trip?.rope || n.path?.[n.pathI]?.how === CLIMB || [NPC_POSE.fall, NPC_POSE.chute, NPC_POSE.climb].includes(n.pose));
  }

  // Cross (stamping, fists shaking, glaring at whoever did it), then arm back, then they start
  // throwing. True while they're doing nothing else.
  upsetTick(n, dt) {
    const u = n.upset, c = this.room.clients.get(u.client), still = !this.busyNow(n);
    const show = action => {
      if (!still) return;
      n.action = action;
      n.actionT = 0.3;
    };
    if (still && c?.pos) n.yaw = turn(n.yaw, Math.atan2(-(c.pos[0] - n.pos[0]), -(c.pos[2] - n.pos[2])), dt * 8);
    u.t -= dt;
    if (u.stage === 'cross') {
      show(NPC_ACT.upset);
      if (u.t > 0) return still;
      u.stage = 'aim';
      u.t = AIM;
      this.say(n, pickOne(UPSET.ready), true, null, true);
    } else if (u.stage === 'aim') {
      show(NPC_ACT.aim);
      if (u.t > 0) return still;
      if (!c || !this.throwBack(n, c, u.color)) return this.calmDown(n, UPSET.gone);
      u.thrown++;
      u.throws--;
      u.stage = 'threw';
      u.t = 0.5;
    } else if (u.stage === 'threw') {
      if (u.t > 0) return still; // (the swing of the arm)
      u.stage = u.throws > 0 ? 'aim' : 'done';
      u.t = AGAIN;
    } else {
      show(NPC_ACT.idle);
      if (u.t <= 0) return this.calmDown(n, UPSET.even);
    }
    return still;
  }

  calmDown(n, lines) {
    n.upset = null;
    this.say(n, pickOne(lines), true, null, true);
    n.actionT = 0;
    n.action = NPC_ACT.idle;
    n.wait = Math.max(n.wait || 0, 1.5);
    return false;
  }

  // Their turn: at whoever threw it, wherever they are now. (Keep moving and it misses, and now and
  // then their aim's a bit off.)
  throwBack(n, c, color) {
    if (!c.joined || !c.pos || c.car || [NPC_POSE.lie, NPC_POSE.fall, NPC_POSE.chute].includes(n.pose)) return false;
    const [dx, dz] = [c.pos[0] - n.pos[0], c.pos[2] - n.pos[2]], d = Math.hypot(dx, dz);
    if (d < 0.8 || d > 22 || Math.abs(c.pos[1] - n.pos[1]) > 10) return false;
    const off = Math.random() < 0.3 ? 1.3 : 0.15, wild = () => (Math.random() - 0.5) * 2 * off;
    const p = [n.pos[0] + (dx / d) * 0.6, n.pos[1] + 1.45, n.pos[2] + (dz / d) * 0.6], T = Math.max(0.25, d / 15);
    const v = [(c.pos[0] + wild() - p[0]) / T, (c.pos[1] + 1.1 - p[1]) / T + 10 * T, (c.pos[2] + wild() - p[2]) / T];
    // (Not into a wall or the ceiling.)
    for (let t = 0.05; t < T - 0.05; t += 0.05) if (isSolidBlock(itemOf(this.room.get(Math.floor(p[0] + v[0] * t), Math.floor(p[1] + v[1] * t - 10 * t * t), Math.floor(p[2] + v[2] * t))))) return false;
    this.face(n, c.pos[0], c.pos[2]);
    this.act(n, NPC_ACT.build, 0.6); // (a swing of the arm)
    const round = a => a.map(k => Math.round(k * 100) / 100);
    this.room.broadcast({ t: 'throw', id: n.id, p: round(p), v: round(v), color });
    return true;
  }

  // Someone right-clicked one of us.
  onTalk(c, id) {
    const n = this.list.find(m => m.id === id);
    if (!n || !this.near(n, c.pos[0], c.pos[1], c.pos[2], 9)) return;
    this.face(n, c.pos[0], c.pos[2]);
    this.act(n, NPC_ACT.wave, 1.5);
    if (n.def.foreman) {
      this.say(n, '👷 What shall we build today, boss?');
      c.send({ t: 'builders_open' });
    } else if (n.def.air) {
      this.say(n, this.room.air.talk(c, n.def.air), true); // (the airport: see airline.js)
    } else if (n.def.store) {
      this.say(n, n.def.store === 'luxe' ? pickOne([`Take a look, ${c.name}! ✨`, 'Everything sparkles here! 💎', 'What catches your eye? 🛍️']) : pickOne([`Have a look, ${c.name}! 🛍️`, 'What would you like? 😊']), true);
      c.send({ t: 'shop_open', store: n.def.store });
    } else if (n.def.resident) {
      this.say(n, this.room.quests.talk(c, n), true);
    } else if (n.def.home) {
      // Someone's family (from the Luxe Store): the owner can change them; anyone else gets a hello.
      if (nameKey(c.name) === n.def.home) {
        this.say(n, pickOne([`Hi! 🏡`, `What's up? 😊`, `Love you! 💖`]), true);
        const w = this.room.wallet(c), id0 = this.familyIds?.get(n.def.home) ?? 0;
        // (Who's out, and whether someone's already off shopping for you: see outings.js.)
        const away = this.list.filter(m => m.def.home === n.def.home && m.trip).map(m => id0 - m.id);
        c.send({ t: 'family_open', members: w.family || [], away, errand: !!w.errand, coins: w.coins, along: this.alongWith(c) });
      } else this.say(n, pickOne([`Hi ${c.name}! This is ${n.def.owner}'s house! 🏡`, `Hello! Are you a friend of ${n.def.owner}'s? 👋`]), true);
    } else if (n.def.library) {
      this.say(n, pickOne([`Pick a book, ${c.name}! 📚`, 'Happy reading! 📖', 'Shh… 🤫📚']), true);
      c.send({ t: 'library_open', books: this.room.wallet(c).books || [] });
    } else if (n.def.weather) {
      const raining = this.room.showerLeft() > 0 ? this.room.shower.kind : null;
      this.say(n, raining ? `Look up! ${SHOWERS[raining].icon.repeat(3)}` : pickOne([`What shall it rain, ${c.name}? ⛅`, 'Tacos? Ice cream? Cats and dogs? ⛅🌮🍦🐶']), true);
      if (!raining) c.send({ t: 'weather_open', coins: this.room.wallet(c).coins });
    } else if (n.def.place === 'pizza') {
      this.room.startJob(c);
    } else if (n.def.job) {
      this.room.startTask?.(c, n.def.job); // (Dash's courier routes, Inspector Ivy's mysteries)
    } else if (n.def.land) {
      const land = this.lands.find(l => l.key === n.def.land);
      if (land && land.key === nameKey(c.name)) {
        this.say(n, pickOne(['Yes, boss! Who gets in? 📋', 'Your guest list, boss! 🕶️']), true);
        c.send({ t: 'guests_open', guests: land.guests, visit: [...(this.room.passes?.get(land.key)?.keys() || [])], skye: !!this.room.wallets?.[land.key]?.letSkye }); // (visit: 🚪 just this visit)
      } else if (land && this.room.welcomeOn(land, c)) this.say(n, pickOne([`${c.name}! You're on the list. Come on in! ✅`, `Welcome, ${c.name}! ${land.owner} said you're a guest. 🫡`]), true);
      else if (land && this.room.clientNamed(land.key)) {
        // Not on the list: shall they ask the boss? (See guard_ask in game.js.)
        this.say(n, pickOne([`🛑 Guests only, ${c.name}! Want me to ask ${n.def.owner}? 🔔`, `${n.def.owner}'s house! Shall I ask the boss? 🔔`]), true);
        c.send({ t: 'guard_offer', key: land.key, owner: land.owner });
      } else this.say(n, pickOne([`🛑 Sorry ${c.name}, guests only. 📵 ${n.def.owner} isn't home, so I can't ask.`, `📵 The boss isn't home, ${c.name}. Try again later!`]), true);
    } else if (n.def.agent) {
      this.say(n, this.mission(c), true);
      c.send({ t: 'club_open', club: 'agency' });
    } else if (n.def.guard) {
      this.say(n, this.room.cleared(c) ? pickOne([`Welcome back, Agent ${c.name}! 🫡 In you go.`, `Agent ${c.name}! The door's open for you. 🫡`]) : pickOne([`🛑 No clearance, no entry, ${c.name}! Agent Shadow on the town square can tell you how to get some.`, '🛑 This is a TOP SECRET area! Only agents with Top Secret clearance get in.']), true);
    } else if (n.def.coach) {
      const g = this.room.playground.game;
      this.say(n, g ? pickOne([`A game's on! Jump in, ${c.name}! 🏃`, 'Go go go! 🎉']) : pickOne([`Tag or hide-and-seek, ${c.name}? 🏃🙈`, 'Pick a game! 🎉']), true);
      if (g) this.room.playground.join(c);
      else c.send({ t: 'games_open' });
    } else if (n.def.kid && this.room.playground.game?.ids.includes(n.id)) {
      this.say(n, pickOne(['Hee hee! 😆', 'Can\'t catch me! 🏃']), true);
    } else if (n.def.pal) {
      // A kid at Friendship Park: be best friends? (Your answer: the pal message, in game.js.)
      const mine = n.follow === c.id, other = n.follow && !mine ? this.room.clients.get(n.follow) : null;
      if (other) this.say(n, pickOne([`I'm hanging out with ${other.name} right now! 😊`, `${other.name} is my best friend! 💕`]), true);
      else {
        this.say(n, mine ? pickOne([`I'm right here, ${c.name}! 😄`, 'Best friends! 💕']) : pickOne([`Want to be best friends, ${c.name}? 🤝`, `Hi ${c.name}! Be my friend? 😊`]), true);
        const current = this.list.find(m => m.id === this.room.wallet(c).pal);
        c.send({ t: 'pal_open', id: n.id, name: n.def.name, mine, current: !mine && current ? current.def.name : null });
      }
    } else if (n.def.challenges) {
      this.say(n, pickOne([`Let's see what you've built, ${c.name}! 🔍`, 'Pick a card and build it! 🃏', 'Build it on your land, then show me! 🏗️']), true);
      this.room.sendChallenges(c);
    } else if (n.def.quiz) {
      // Ms. Lee: a quiz question (see quizAsk in game.js).
      this.say(n, pickOne([`Here's one for you, ${c.name}! ✏️`, 'Think carefully! 🤔', 'Quiz time! 🍎']), true);
      this.room.quizAsk(c);
    } else if (n.def.club) {
      // A club's leader: shows you what to do (in the badge book: pictures, not lots of words).
      const done = this.room.perk(c, n.def.club);
      this.say(n, done ? pickOne([`You're a star, ${c.name}! ⭐`, `Thanks for all your help, ${c.name}! 🏅`]) : pickOne([`Join my club, ${c.name}! 🏅`, `Can you help me, ${c.name}? 🙂`, `Here's what to do! 👇`]), true);
      c.send({ t: 'club_open', club: n.def.club });
    } else {
      // (On a holiday, now and then they wish you a happy one.)
      const h = HOLIDAYS[this.room.holiday];
      this.say(n, h && Math.random() < 0.4 ? `${h.greeting} ${h.icon} Found any ${h.treat.name} yet? ${h.treat.icon}` : pickOne(n.def.tips), true);
    }
  }

  // ---------- Best friends ----------
  // A kid from Friendship Park who's someone's best friend walks along with them (running to
  // catch up, hopping up and down steps), sits when they sit, chats now and then, and pops up
  // beside them if they've gone far ahead (in a car, flying, through a teleporter). When their
  // friend leaves the game they go home to the park.
  followFriend(n, dt, now) {
    const c = this.room.clients.get(n.follow);
    if (!c?.joined) {
      n.follow = null;
      n.pos = n.home.slice();
      n.pose = 0;
      n.action = NPC_ACT.idle;
      return;
    }
    if (c.region === 'air') return; // (on an airliner: they catch up when it lands)
    const [px, py, pz] = c.pos;
    const dx = px - n.pos[0], dz = pz - n.pos[2], d = Math.hypot(dx, dz), dy = py - n.pos[1];
    const near = n.def.pal ? 2.2 : 2.2 + (Math.abs(n.id) % 8) * 0.5; // (a whole family: not all in one spot)
    n.stuckT ??= 0;
    if (d > 28 || Math.abs(dy) > 4 || n.stuckT > 2.5) {
      // Too far behind: pop up just beside them.
      for (const [sx, sz] of [[-1.6, 1.2], [1.6, 1.2], [0, 2], [-1.6, -1.2], [1.6, -1.2]].map(([ox, oz]) => [px + ox, pz + oz])) {
        const spot = this.findStand(sx, Math.floor(py + 0.05), sz, n.def); // (down in the subway or a tunnel too)
        if (!spot) continue;
        n.pos = spot;
        n.stuckT = 0;
        this.room.broadcast({ t: 'fx', kind: 'sparkle', x: spot[0], y: spot[1] + 0.5, z: spot[2] });
        break;
      }
      n.stuckT = 0;
      return;
    }
    const sitting = !!(c.flags & 2);
    if (d > near) {
      n.pose = 0;
      const k = 1 - (near - 0.4) / d; // (up to just beside them)
      this.stepTo(n, n.pos[0] + dx * k, n.pos[2] + dz * k, d > 6 ? 5.6 : 3.4, dt);
    } else {
      n.stuckT = 0;
      if (n.action === NPC_ACT.walk) n.action = NPC_ACT.idle;
      n.yaw = turn(n.yaw, Math.atan2(-dx, -dz), dt * 4);
      n.pose = sitting ? NPC_POSE.sit : 0;
    }
    // A chat now and then.
    n.chatAt ??= now + 20 * SECOND;
    if (n.def.pal && now > n.chatAt) {
      n.chatAt = now + (35 + Math.random() * 40) * SECOND;
      this.say(n, pickOne(n.def.lines));
      if (Math.random() < 0.3) this.act(n, NPC_ACT.cheer, 1.5);
    }
    // Hanging out together (the Best Friends club counts the minutes), and a snack now and then
    // once you've got its badge.
    if (d < 10 && n.def.pal) {
      n.together = (n.together || 0) + dt;
      if (n.together >= 60) {
        n.together = 0;
        this.room.hangout(c, n);
      }
    }
  }

  // ---------- Your family, along for the ride (since v1.38) ----------
  // Called over (from the Chinook, or their own panel), someone's whole family comes along: they
  // get in whatever their person's in (as many as there are seats for), hop out when they do and
  // walk with them, until they're sent back. Then each walks back to where they were (outings.js
  // goHome) and carries on with what they were doing (n.before; their trip is kept meanwhile).

  ridersIn(id) {
    let k = 0;
    for (const n of this.list) if (n.ride === id) k++;
    return k;
  }

  // Off the airliner: whoever's along with someone (their family, their best friend) is too.
  flewWith(c) {
    let k = 0;
    for (const n of this.list) {
      if (n.follow !== c.id) continue;
      const side = (k % 2 ? 1 : -1) * (1.5 + (k >> 1));
      n.pos = this.findStand(c.pos[0] + side, c.pos[1], c.pos[2] + 1, n.def) || c.pos.slice(0, 3);
      Object.assign(n, { ride: 0, stuckT: 0, trip: null, path: null, pose: 0 });
      k++;
    }
  }

  // How many of their family are out with them.
  alongWith(c) {
    let k = 0;
    for (const n of this.list) if (n.def.home && n.follow === c.id) k++;
    return k;
  }

  // Here they all come. Returns how many.
  callFamily(c) {
    const key = nameKey(c.name);
    let k = 0;
    for (const n of this.list) {
      if (n.def.home !== key || n.game || sideOf(n.pos[0]) !== sideOf(c.pos[0])) continue; // (not from over the sea)
      k++;
      if (n.follow) continue;
      if (n.jump) {
        // (Not jumped yet? Back to your seat. On the way down: they come once they've landed.)
        if (n.jump.stage === 'walk') Object.assign(n, { ride: n.jump.id, outT: 0, jump: null });
        n.follow = c.id;
        n.trip = null;
        continue;
      }
      const [x, , z] = n.pos, driving = n.drive || (typeof n.ride === 'number' && n.ride);
      if (driving) this.outings.cancel(n); // (out in the car: it's put back first)
      this.joinIn(n, c, (k - 1) * 0.4);
      if (driving) n.pos = [x, 0, z]; // (and they come from where they'd got to)
      if (k === 1) this.say(n, pickOne([`Coming, ${c.name}! 🏃`, 'Wait for us! 🏃', 'Yay! A ride! 🎉']), true);
    }
    return k;
  }

  // (wait: seconds before they set off.)
  joinIn(n, c, wait = 0) {
    // (Called again on the way home: still going back to the same place after.)
    const lift = typeof n.ride === 'object' ? n.ride : null;
    n.before ||= { pos: n.pos.slice(), yaw: n.yaw, pose: n.pose || 0, action: n.action, ride: null, trip: n.trip || null, doing: n.doing || null, path: n.path || null, pathI: n.pathI || 0, stepOk: false, goalKey: n.goalKey || null, plan: n.plan || null, wait: n.wait };
    n.def.with = c; // (they may go wherever their person may: see mayGo)
    Object.assign(n, { follow: c.id, ride: lift, pose: n.doing ? n.pose : 0, stuckT: 0, outT: 0, action: NPC_ACT.idle, chatAt: Date.now() + (10 + Math.random() * 40) * SECOND });
  }

  // Hanging in the air with nothing to hold: a parachute.
  letGo(n) {
    n.trip = null;
    n.ride = n.pose = 0;
    n.jump = { stage: 'fall', id: 0, t: 0, vel: [0, 0, 0] };
  }

  // Getting out of v, on the ground: down the ramp, or beside it. (i: which of them.)
  hopOut(n, v, i) {
    const spec = VEHICLES[v.kind], [x, , z] = toWorld(spec.cans ? [((i % 3) - 1) * 1.2, 0, spec.length / 2 + 1 + Math.floor(i / 3)] : [(i % 2 ? -1 : 1) * (spec.width / 2 + 0.8), 0, 0], v.x, v.y, v.z, v.h);
    n.pos = this.findStand(x, Math.round(v.y), z, n.def) || [x, v.y, z];
  }

  dismissFamily(c) {
    const all = this.list.filter(n => n.def.home && n.follow === c.id);
    // Up in the air: they can't just get out. A parachute jump! (Whoever's nearest the ramp first.)
    const jumpers = [];
    for (const n of all) {
      const v = n.ride && this.room.vehicles.get(n.ride), spec = VEHICLES[v?.kind];
      if (!spec?.flying || !this.room.airborne(v)) continue;
      const seat = spec.seats?.[1 + v.passengers.length + jumpers.length] || [1, 0, 0];
      jumpers.push({ n, v, spec, x: (Math.sign(seat[0]) || 1) * 1.2, z: Math.max(-3.9, seat[2]) });
    }
    jumpers.sort((a, b) => b.z - a.z).forEach(({ n, v, spec, x, z }, i) => {
      n.jump = { stage: 'walk', id: v.id, x, z, wait: 0.3 + i * 0.9, t: 0, vel: [0, 0, 0] };
      n.follow = null;
      n.ride = 0;
      n.pose = 0;
      n.action = NPC_ACT.idle;
      if (!spec.cans) this.jumpOut(n, v, [(i % 2 ? 1 : -1) * (spec.plane ? 1.8 : spec.width / 2 + 0.6), 0.6, 0]); // (no ramp to walk down: out of the door)
      if (!i) this.say(n, pickOne(['Geronimo! 🪂', 'Bye! Jump! 🪂', 'Wheee! 🪂']), true);
    });
    all.filter(n => !n.jump).forEach((n, i) => {
      if (!i && !jumpers.length) this.say(n, pickOne(['That was fun! 💖', 'See you at home! 👋']), true);
      const v = n.ride && this.room.vehicles.get(n.ride);
      if (v) {
        // Out they get first: down the ramp, or beside it.
        const spec = VEHICLES[v.kind], [x, , z] = toWorld(spec.cans ? [((i % 3) - 1) * 1.2, 0, spec.length / 2 + 1 + Math.floor(i / 3)] : [(i % 2 ? -1 : 1) * (spec.width / 2 + 0.8), 0, 0], v.x, v.y, v.z, v.h);
        n.pos = this.findStand(x, Math.round(v.y), z, n.def) || [x, v.y, z];
      }
      this.sendBack(n, 1 + i * 0.5);
    });
    return all.length;
  }

  // Out they go, at `at` (in the vehicle's own space), falling clear behind it.
  jumpOut(n, v, at) {
    const j = n.jump, back = v.h + Math.PI;
    j.stage = 'fall';
    j.t = 0;
    n.pos = toWorld(at, v.x, v.y, v.z, v.h);
    n.yaw = back;
    const [vx = 0, , vz = 0] = v.vel || [];
    j.vel = [vx * 0.5 - Math.sin(back) * 3.5, 0, vz * 0.5 - Math.cos(back) * 3.5];
  }

  // Jumping out of the Chinook: a walk down to the ramp, off the end, a moment's fall (to get well
  // clear of the rotors) before the parachute opens, and a gentle float down. Then home.
  jumpTick(n, dt) {
    const j = n.jump, v = this.room.vehicles.get(j.id);
    n.action = NPC_ACT.idle;
    if (j.stage === 'walk') {
      if (!v || !this.room.airborne(v)) return this.jumped(n); // (landed, or gone: no need)
      j.wait -= dt;
      if (j.wait <= 0) {
        j.z += 2.8 * dt;
        if (j.z > 3.6) j.x += (Math.sign(j.x) * 0.5 - j.x) * Math.min(1, dt * 4);
        n.action = NPC_ACT.walk;
      }
      n.pos = toWorld([j.x, HOLD.y, j.z], v.x, v.y, v.z, v.h);
      n.yaw = v.h + Math.PI;
      if (j.z >= 6.1) this.jumpOut(n, v, [j.x, 0.1, 6.3]);
      return;
    }
    j.t += dt;
    if (j.stage === 'down') {
      if (j.t > 2.5) this.jumped(n);
      return;
    }
    const open = j.t > CHUTE_AFTER;
    n.pose = open ? NPC_POSE.chute : NPC_POSE.fall;
    j.vel[1] = open ? j.vel[1] + (-4 - j.vel[1]) * Math.min(1, dt * 3) : Math.max(-20, j.vel[1] - 14 * dt);
    const slow = Math.exp(-(open ? 1 : 0.3) * dt);
    j.vel[0] *= slow;
    j.vel[2] *= slow;
    if (j.to && open) {
      // Off a roof: gliding out over the street first, then down.
      const dx = j.to[0] - n.pos[0], dz = j.to[1] - n.pos[2], d = Math.hypot(dx, dz), s = Math.min(5, d * 2) / (d || 1);
      [j.vel[0], j.vel[2]] = [dx * s, dz * s];
      n.yaw = turn(n.yaw, Math.atan2(-dx, -dz), dt * 4);
      if (d > 0.6 && j.t < 12) j.vel[1] = Math.max(-1, Math.min(3, (j.high - n.pos[1]) * 3));
    }
    const [x, y, z] = n.pos, nx = x + j.vel[0] * dt, nz = z + j.vel[2] * dt, ny = y + j.vel[1] * dt;
    const free = !this.solid(Math.floor(nx), Math.floor(y), Math.floor(nz)); // (into a wall: straight down beside it)
    n.pos = [free ? nx : x, ny, free ? nz : z];
    const fx = Math.floor(n.pos[0]), fz = Math.floor(n.pos[2]);
    // Down? (The highest thing to stand on that they've come down to; the ground, at the very least.)
    let top = ny <= 0 ? 0 : null;
    for (let cy = Math.floor(y); cy > 0 && cy >= ny && top === null; cy--) if (this.solid(fx, cy - 1, fz)) top = cy;
    if (top === null) return;
    n.pos[1] = top;
    n.pose = 0;
    j.stage = 'down';
    j.t = 0;
    this.act(n, NPC_ACT.cheer, 1.5);
  }

  jumped(n) {
    n.jump = null;
    if (!n.follow) this.sendBack(n);
  }

  // Off home, on foot. (wait: seconds of waving first.)
  sendBack(n, wait = 0.3) {
    const roped = !!n.trip?.rope;
    n.follow = n.trip = null;
    n.ride = 0;
    n.pose = 0;
    n.action = NPC_ACT.idle;
    if (!n.before) return;
    if (sideOf(n.pos[0]) === 'isle') n.pos = n.before.pos.slice(); // (from Paradise Island: the next flight home)
    if (roped && n.pos[1] > 2.5) return this.letGo(n);
    const [x, y, z] = n.pos;
    if (y > 2.5 && !this.homeMaps?.get(n.nav.key)?.map.nodes.has(cellKey(...this.cellOf(n)))) {
      // Up on a roof somewhere: a big hop, and they float down to the street.
      const to = this.streetBelow(x, y, z, n.def);
      if (to) {
        n.jump = { stage: 'fall', id: 0, t: CHUTE_AFTER - 0.35, vel: [0, 7, 0], to, high: y + 1.5 };
        return;
      }
    }
    this.outings.goHome(n, wait);
    if (y < -0.5 || (y > 2.5 && !this.homeMaps?.get(n.nav.key)?.map.nodes.has(cellKey(...this.cellOf(n))))) {
      // (Down in the subway, or nowhere to float down to: a rope to the street.)
      const spot = this.findStand(x, 0, z, n.def);
      if (spot) n.trip.rope = worldRope(spot[0], 0, spot[2], y);
    }
  }

  // The nearest bit of open ground to a roof, with nothing over it up to there. [x, z] or null.
  streetBelow(x, y, z, def) {
    const open = (cx, cz) => {
      if (!this.standable(cx, 0, cz, def)) return false;
      for (let cy = 2; cy <= y + 2; cy++) if (this.solid(cx, cy, cz)) return false;
      return true;
    };
    for (let r = 2; r <= 40; r += 2)
      for (let i = 0; i < 16; i++) {
        const cx = Math.floor(x + Math.sin(i * Math.PI / 8) * r), cz = Math.floor(z + Math.cos(i * Math.PI / 8) * r);
        if (open(cx, cz)) return [cx + 0.5, cz + 0.5];
      }
    return null;
  }

  followFamily(n, dt, now) {
    const c = this.room.clients.get(n.follow);
    if (!c?.joined) return this.sendBack(n);
    if (c.region === 'air') return; // (on an airliner: they catch up when it lands)
    const v = this.room.vehicles.get(c.car || c.inside) || null;
    if (now > n.chatAt) {
      n.chatAt = now + (40 + Math.random() * 60) * SECOND;
      this.say(n, pickOne(n.ride && VEHICLES[v?.kind]?.flying ? ['Wheee! 🚁', 'I can see our house! 🏡', 'Higher! ⬆️', 'So many clouds! ☁️'] : ['This is fun! 🎉', 'Love you! 💖', 'Where to next? 🗺️']));
    }
    if (n.trip?.coming) return this.outings.come(n, n.trip, dt, c, v);
    if (n.ride) {
      const in_ = this.room.vehicles.get(n.ride);
      // (A moment after their person's out, or they'd hop out every time you get up from the wheel.)
      n.outT = in_ && v === in_ ? 0 : n.outT + dt;
      if (in_ && n.outT < 1) {
        n.pos = [in_.x, in_.y, in_.z];
        n.yaw = in_.h;
        n.action = NPC_ACT.idle;
        return;
      }
      if (in_?.hover && !v) return void (n.outT = 0); // (their person's just gone down the rope: they wait up here)
      n.ride = 0;
      n.stuckT = 0;
      if (in_ && this.room.airborne(in_)) return this.letGo(n); // (their person's jumped out! After them)
      if (in_) this.hopOut(n, in_, Math.abs(n.id) % 8);
    }
    if (!v) {
      // (Left behind, or stuck, or they're up somewhere high: all the way to them, however it takes.)
      const [px, py, pz] = c.pos, stuck = n.stuckT > 1.5;
      if (stuck || Math.abs(py - n.pos[1]) > 4 || Math.hypot(px - n.pos[0], pz - n.pos[2]) > 28) return this.outings.comeTo(n, 0, stuck);
      return this.followFriend(n, dt, now);
    }
    const spec = VEHICLES[v.kind];
    n.pose = 0;
    n.action = NPC_ACT.idle;
    if ((v.driver ? 1 : 0) + v.passengers.length + this.ridersIn(v.id) >= seatCount(spec) - (v.driver ? 0 : 1)) return; // (no room: they wait here)
    const [x, , z] = toWorld(spec.cans ? [0, 0, spec.length / 2 + 0.4] : [spec.width / 2 + 0.6, 0, 0], v.x, v.y, v.z, v.h);
    const d = Math.hypot(x - n.pos[0], z - n.pos[2]);
    const up = this.room.airborne(v);
    if (d > 28 || n.stuckT > 1.5 || (up && !spec.plane)) return this.outings.comeTo(n, 0, n.stuckT > 1.5); // (up in a helicopter already: they climb a rope)
    if (d < 1.3 || Math.abs(v.speed || 0) > 3 || up) {
      n.ride = v.id;
      n.outT = n.stuckT = 0;
      return;
    }
    this.stepTo(n, x, z, 4.6, dt);
  }

  // A step toward (x, z), up and down steps. (n.stuckT: how long they've been stuck.)
  stepTo(n, x, z, speed, dt) {
    const dx = x - n.pos[0], dz = z - n.pos[2], d = Math.hypot(dx, dz) || 1, step = Math.min(d, speed * dt);
    const nx = n.pos[0] + (dx / d) * step, nz = n.pos[2] + (dz / d) * step, y = Math.floor(n.pos[1] + 0.05);
    const fy = [y, y + 1, y - 1].find(t => (t >= 0 || y < 0) && this.standable(Math.floor(nx), t, Math.floor(nz), n.def));
    if (fy === undefined) n.stuckT += dt;
    else {
      n.pos = [nx, fy, nz];
      n.stuckT = Math.max(0, n.stuckT - dt);
    }
    n.yaw = turn(n.yaw, Math.atan2(-dx, -dz), dt * 8);
    n.action = NPC_ACT.walk;
  }

  // ---------- The Secret Agency ----------

  // What Agent Shadow tells you: how to get clearance (and how you're getting on).
  mission(c) {
    const w = this.room.wallet(c), need = this.room.filesNeeded(), found = w.agent.files.length;
    if (w.agent.clear) return pickOne([`Agent ${c.name}! 🕶️ Your clearance is good. The base is hidden out in the south-east, past the campground. Show the guards your badge!`, `Good work, Agent ${c.name}. The drones, the spy cameras and the lasers are waiting for you at the base. Shhh! 🤫`]);
    const left = this.room.filesLeft(w);
    if (!found) return `Psst, ${c.name}... 🕶️ The Secret Agency needs new agents. Find our ${need} TOP SECRET files: one is ${left[0]}, one is ${left[1] || 'hidden'}, and one is ${left[2] || 'hidden'}. Right-click each one. Find them all and you'll get Top Secret clearance!`;
    return `You've found ${found} of ${need} TOP SECRET files, ${c.name}. 🕵️ Still to find: ${left.join(', and ')}.`;
  }

  // A guard at the base's door: stops anyone without clearance, salutes agents.
  guardWatch(n, players, now) {
    for (const c of players) {
      const [x, y, z] = c.pos;
      if (!this.near(n, x, y, z, 5)) continue;
      const clear = this.room.cleared(c);
      const key = `${c.id}:${clear}`;
      if (now - (n.seen.get(key) || 0) < (clear ? 90 : 25) * SECOND) continue;
      n.seen.set(key, now);
      this.face(n, x, z);
      this.act(n, NPC_ACT.wave, 1.5);
      this.say(n, clear ? pickOne([`Welcome, Agent ${c.name}! 🫡`, `Agent ${c.name}! Go right in. 🫡`, `Badge checked. Good to see you, Agent ${c.name}! 🕶️`])
        : pickOne([`🛑 Halt, ${c.name}! This is a TOP SECRET area. No clearance, no entry!`, `🛑 Stop right there, ${c.name}! Secret Agency agents only.`, `🛑 Sorry ${c.name}, Top Secret clearance only! Ask Agent Shadow on the town square. 🕶️`]), true);
      return;
    }
  }

  // ---------- Bodyguards (from the Luxe Store) ----------

  // Two bodyguards for each guarded land: they come and go with it (and look the part).
  syncGuards(lands) {
    this.lands = lands;
    const want = new Set(lands.map(l => l.key));
    this.list = this.list.filter(n => !n.def.land || want.has(n.def.land));
    this.guardIds ??= new Map();
    for (const land of lands) {
      const mine = this.list.filter(n => n.def.land === land.key);
      if (mine.length) {
        // (The land might have moved or changed size.)
        for (const n of mine) if (String(n.nav.rect) !== String(land.rect)) {
          [n.nav.rect, n.path, n.map, n.ownMap, n.mapAt, n.doing, n.ringAt] = [land.rect, null, null, null, 0, null, undefined];
          for (const k of [land.key, `${land.key}|patrol`]) this.homeMaps?.delete(k);
          const [x, y, z, face] = this.guardSpots(land)[mine.indexOf(n) % 2];
          n.post = this.findOutside(x, z, n.def) || [x, y, z];
          n.face = face;
        }
        continue;
      }
      if (!this.guardIds.has(land.key)) this.guardIds.set(land.key, -100 - this.guardIds.size * 2);
      const id0 = this.guardIds.get(land.key);
      const spots = this.guardSpots(land);
      ['Max', 'Jo'].forEach((who, i) => {
        const def = {
          id: id0 - i, name: who, title: `${who} 🛡️ ${land.owner}'s bodyguard`, roam: 0.6, land: land.key, owner: land.owner,
          look: { face: 'cool', hair: i ? 'buns' : 'short', hat: 'none', shirt: 'jacket', pants: 'jeans', skin: i ? '#e8b088' : '#6b4226', hairColor: '#1b1209', shirtColor: '#111316', shirtColor2: '#ffffff', pantsColor: '#111316', shoesColor: '#111111' },
          hello: () => [], tips: [],
        };
        const [x, y, z, face] = spots[i];
        const nav = { key: land.key, rect: land.rect };
        const post = this.findOutside(x, z, def), home = this.patrolStart({ def, nav }, post || [x, y, z]) || post || this.onTheRoof({ def, nav, id: def.id }) || this.findStand(x, y, z, def) || [x, y, z];
        this.list.push({
          def, id: def.id, home, area: [Math.floor(home[0]) - 1, Math.floor(home[2]) - 1, Math.floor(home[0]) + 1, Math.floor(home[2]) + 1], face,
          pos: home.slice(), yaw: face, goal: null, wait: 3 + i * 4, action: NPC_ACT.idle, actionT: 0, saidAt: 0, look: sanitizeLook(def.look),
          seen: new Map(), noticed: new Map(), petted: new Map(), task: null,
          nav, post: post || home.slice(), // (they patrol, and keep coming back to the front door)
        });
      });
    }
  }

  // Someone just visiting (a passenger waiting for a ride, or just dropped off: see fares.js),
  // standing at `at`. life: seconds until they leave (0: until removeVisitor).
  // quiet: don't tell everybody yet (more are coming: tellAll does).
  addVisitor(def, at, life = 0, quiet = false) {
    const home = def.builder ? at.slice() : this.findStand(at[0], at[1], at[2], def); // (builders fly)
    if (!home) return null;
    const [hx, , hz] = home;
    const n = {
      def, id: def.id, home, area: [Math.floor(hx) - 3, Math.floor(hz) - 3, Math.floor(hx) + 3, Math.floor(hz) + 3], face: Math.random() * Math.PI * 2,
      pos: home.slice(), yaw: 0, goal: null, wait: 3, action: NPC_ACT.idle, actionT: 0, saidAt: 0, look: sanitizeLook(def.look),
      seen: new Map(), noticed: new Map(), petted: new Map(), task: null, pose: 0, leaveAt: life ? Date.now() + life * SECOND : 0,
    };
    this.list = this.list.filter(o => o.id !== n.id);
    this.list.push(n);
    if (!quiet) this.tellAll();
    return n;
  }

  tellAll() {
    this.gone = false;
    this.room.broadcast({ t: 'npcs', list: this.info() });
  }

  // (Everybody hears in a moment: lots of them at once, hopping off a bus say, is one message.)
  removeVisitor(n) {
    const was = this.list.length;
    this.list = this.list.filter(o => o !== n);
    if (this.list.length !== was) this.gone = true;
  }

  // Families (from the Luxe Store) living on their owners' land: [{ key, owner, rect, members }].
  syncFamilies(families) {
    const sig = JSON.stringify(families);
    if (sig === this.familySig) return false;
    this.familySig = sig;
    const along = new Map(this.list.filter(n => n.def.home && n.follow).map(n => [n.def.home, n.follow])); // (out with someone: they still are)
    this.list = this.list.filter(n => !n.def.home);
    this.familyIds ??= new Map();
    for (const fam of families) {
      if (!this.familyIds.has(fam.key)) this.familyIds.set(fam.key, -300 - this.familyIds.size * 8);
      const id0 = this.familyIds.get(fam.key);
      const [x0, z0, x1, z1] = fam.rect;
      fam.members.forEach((m, i) => {
        const def = {
          id: id0 - i, name: m.name, title: `${m.name} 🏡`, roam: Math.max(2, Math.min(5, (x1 - x0) / 2)), home: fam.key, owner: fam.owner,
          look: m.look,
          hello: n => (nameKey(n) === fam.key ? [`Welcome home, ${n}! 🏡`, `${n}! You're home! 🥰`, 'Hi! 👋'] : [`Hi ${n}! 👋`]), tips: [],
        };
        const cx = (x0 + x1) / 2 + (i - 1) * 1.2, cz = (z0 + z1) / 2;
        const home = this.findStand(cx, 0, cz, def) || [cx + 0.5, 0, cz + 0.5];
        const n = {
          def, id: def.id, home, area: [x0, z0, x1, z1], face: 0,
          pos: home.slice(), yaw: Math.random() * Math.PI * 2, goal: null, wait: 3 + Math.random() * 12, action: NPC_ACT.idle, actionT: 0, saidAt: 0, look: sanitizeLook(def.look),
          seen: new Map(), noticed: new Map(), petted: new Map(), task: null,
          nav: { key: fam.key, rect: fam.rect },
        };
        this.list.push(n);
        // (Indoors, if there's a house: tried from the middle of the land, and from its front door.)
        this.homeStart(n, [home, ...this.guardSpots({ rect: fam.rect }).map(s => s.slice(0, 3))]);
        const c = this.room.clients.get(along.get(fam.key));
        if (c) this.joinIn(n, c);
      });
    }
    for (const id of new Set(along.values())) {
      const c = this.room.clients.get(id), n = c ? this.alongWith(c) : 0;
      c?.send({ t: 'family_along', on: n > 0, n, quiet: true }); // (the family changed while they're out: how many now)
    }
    return true;
  }

  // Someone's family member number i (on their land), or null.
  familyMember(key, i) {
    const id0 = this.familyIds?.get(key);
    return id0 === undefined ? null : this.list.find(n => n.def.home === key && n.id === id0 - i) || null;
  }

  // Where a land's bodyguards stand: either side of its front door (outside it), or, with no
  // door, either side of the middle of the edge that's nearest the middle of town.
  guardSpots(land) {
    const [x0, z0, x1, z1] = land.rect, room = this.room;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const covered = (x, z) => {
      for (let y = 2; y < 14; y++) if (this.solid(x, y, z)) return 1;
      return 0;
    };
    // A front door: of the two sides you can walk through it from, the outside is the one with
    // less roof over the next few steps (and, if that's even, the one farther from the middle).
    let best = null;
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) {
        const v = room.get(x, 0, z);
        if (shapeOf(itemOf(v)) !== 'door' || blockMeta(itemOf(v)) & DOOR_TOP) continue;
        if (doorAt((a, b, c) => room.get(a, b, c), x, 0, z)?.garage) continue; // (that's for the car)
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ox = x + dx, oz = z + dz;
          if (this.solid(ox, 0, oz) || this.solid(ox, 1, oz)) continue;
          const roof = covered(ox, oz) + covered(ox + dx, oz + dz) + covered(ox + 2 * dx, oz + 2 * dz);
          const score = roof * 10 - Math.hypot(ox - cx, oz - cz);
          if (!best || score < best.score) best = { score, ox, oz, dx, dz };
        }
      }
    if (best) {
      const { ox, oz, dx, dz } = best;
      const face = Math.atan2(-dx, -dz); // (looking out, away from the door)
      return [[ox + dx + 0.5 + dz * 1.5, 0, oz + dz + 0.5 - dx * 1.5, face], [ox + dx + 0.5 - dz * 1.5, 0, oz + dz + 0.5 + dx * 1.5, face]];
    }
    const edges = [[(x0 + x1) / 2, z0 - 0.5, 0, 1], [(x0 + x1) / 2, z1 + 1.5, 0, -1], [x0 - 0.5, (z0 + z1) / 2, 1, 0], [x1 + 1.5, (z0 + z1) / 2, -1, 0]];
    edges.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
    const [ex, ez, ix, iz] = edges[0];
    const face = Math.atan2(ix, iz); // (looking out, away from the land)
    return [[ex + 0.5 + iz * 1.5, 0, ez + 0.5 - ix * 1.5, face], [ex + 0.5 - iz * 1.5, 0, ez + 0.5 + ix * 1.5, face]];
  }

  // A bodyguard: stops anyone who isn't the owner or a guest, says hi to the boss and the guests.
  bodyguardWatch(n, players, now) {
    const land = this.lands.find(l => l.key === n.def.land);
    if (!land) return;
    const handled = new Set(this.list.filter(g => g.def.land === land.key).map(g => (g.catch || g.escort)?.client).filter(Boolean)); // (a partner's already on it)
    for (const c of players) {
      const [x, y, z] = c.pos;
      if (!this.near(n, x, y, z, 5) || handled.has(c.id)) continue;
      const boss = nameKey(c.name) === land.key, ok = this.room.welcomeOn(land, c);
      const key = `${c.id}:${ok}`;
      if (now - (n.seen.get(key) || 0) < (ok ? 120 : 25) * SECOND) continue;
      // (Just walking by, or flying over? Carry on.)
      const [x0, z0, x1, z1] = land.rect;
      if (!ok && (x < x0 - 2 || x > x1 + 3 || z < z0 - 2 || z > z1 + 3 || !this.closeTo(land, c.pos))) continue;
      n.seen.set(key, now);
      this.face(n, x, z);
      this.act(n, NPC_ACT.wave, 1.5);
      this.say(n, boss ? pickOne([`Welcome home, boss! 🫡`, `All quiet here, boss. 🕶️`]) : ok ? `Welcome, ${c.name}! You're on the list. ✅`
        : pickOne([`🛑 Halt, ${c.name}! This is ${land.owner}'s house. Guests only!`, `🛑 Sorry ${c.name}, you're not on ${land.owner}'s guest list.`]), true);
      return;
    }
  }

  // Someone's on guarded land who shouldn't be (see intrude in game.js). On foot: the nearest
  // bodyguard runs over, catches them and walks them off (guardChase). In a vehicle, a stop sign; tunnelling underneath, a bucket of
  // water. (Their own screens do the rest: see guardcatch.js.) gentle: they were welcome a
  // moment ago (taken off the list, or their visit's over).
  catchIntruder(c, land, how, gentle = false) {
    const guards = this.list.filter(n => n.def.land === land.key);
    if (!guards.length) return;
    const [x, y, z] = c.pos;
    const far = n => Math.hypot(n.pos[0] - x, n.pos[2] - z) + Math.abs(n.pos[1] - y) * 8;
    if (how === 'foot') {
      if (guards.some(n => n.catch?.client === c.id || n.escort?.client === c.id)) return;
      const n = guards.filter(g => !g.catch && !g.escort && !g.ride).sort((a, b) => far(a) - far(b))[0];
      if (!n) return c.send({ t: 'guard_shoo', id: guards[0].id });
      if (n.doing) this.stopDoing(n);
      n.actionT = 0;
      n.stay = null;
      // left: seconds to catch them in; speed: always a good bit faster than them (see guardChase).
      n.catch = { client: c.id, left: 12, gentle, speed: 11, v: 0, acc: 0, prev: c.pos.slice() };
      n.catchAt = null;
      [n.path, n.chase, n.plan] = [null, null, null];
      this.say(n, gentle ? 'Time\'s up, friend! 🕶️' : pickOne(['🛑 HALT!', '🛑 HEY! Stop right there!', '🛑 Not so fast!']), true);
      return;
    }
    const n = guards.sort((a, b) => far(a) - far(b))[0];
    if (how === 'car') {
      this.face(n, x, z);
      this.act(n, NPC_ACT.wave, 2);
      this.say(n, `🚧 STOP! No vehicles on ${land.owner}'s land!`, true);
    } else {
      this.say(n, pickOne(['👂 I hear digging! 🪣💦', '🪣 Somebody\'s tunnelling! FLUSH! 💦']), true);
    }
  }

  guardChase(n, dt) {
    const now = Date.now();
    if (n.escort) return this.guardEscort(n, dt, now);
    if (n.cute) return this.guardCute(n, dt, now);
    if (n.helping) {
      // (Coming over to see: the one holding them moves us. Nobody holding anyone any more? Done.)
      if (!this.list.some(g => g.cute?.other === n.id)) n.helping = null;
      return;
    }
    const k = n.catch, c = this.room.clients.get(k.client);
    const land = this.lands.find(l => l.key === n.def.land);
    k.left -= dt;
    if (!c?.joined || !c.pos || k.left <= 0 || !land) {
      // Couldn't get to them in time: shoo!
      n.catch = null;
      [n.path, n.chase] = [null, null];
      n.wait = 1;
      if (c?.joined) {
        c.send({ t: 'guard_shoo', id: n.id });
        this.act(n, NPC_ACT.wave, 1.5);
        this.say(n, k.gentle ? 'Time\'s up! Off you go! 👋' : pickOne(['SHOO! 👋', 'Off you go! SHOO! 👋']), true);
        this.stayBy(n, c.id, now);
      }
      return;
    }
    const [x, y, z] = c.pos, d = Math.hypot(x - n.pos[0], z - n.pos[2]);
    // Off the land again before we got to them? That'll do: no fuss.
    const [x0, z0, x1, z1] = land.rect, m = 0.5;
    if (x < x0 - m || x > x1 + 1 + m || z < z0 - m || z > z1 + 1 + m || !this.closeTo(land, c.pos, LAND_AIR + 1)) return this.releaseIntruder(c, land.key);
    // How fast are they going? (We're always a good bit faster.)
    k.acc += dt;
    if (k.acc >= 0.1) {
      const v = Math.hypot(x - k.prev[0], z - k.prev[2]) / k.acc;
      k.v = k.v * 0.5 + Math.min(30, v) * 0.5;
      k.prev = [x, y, z];
      k.acc = 0;
      k.speed = Math.min(25, Math.max(11, k.v * 1.35));
    }
    // (Teeny-weeny: they can't hide from us under a table or in a nook. We just reach in.)
    if (d < ((c.size ?? 1) < 1 ? 2.2 : 1.4) && Math.abs(y - n.pos[1]) < 1.6) return this.caughtIntruder(n, c, land, now);
    // Still running after a few seconds? The other bodyguard joins in, from wherever they are.
    k.t = (k.t || 0) + dt;
    if (k.t > 4 && !k.called) {
      k.called = true;
      const other = this.list.find(g => g !== n && g.def.land === n.def.land && !g.catch && !g.escort && !g.ride);
      if (other) {
        if (other.doing) this.stopDoing(other);
        other.stay = null;
        other.catch = { ...k, prev: k.prev.slice(), called: true, replan: 0 };
        other.catchAt = null;
        [other.path, other.chase, other.plan] = [null, null, null];
        this.say(other, pickOne(['I\'ll head them off! 🕶️', 'Coming round the other side! 🏃']), true);
      }
    }
    // In plain sight on the same level: straight at them. (Otherwise the way round: below.)
    if (Math.abs(y - n.pos[1]) < 0.5 && d < 14 && this.clearLine(n.pos, [x, n.pos[1], z], n.def)) {
      n.path = null;
      n.catchAt = null;
      return this.runAt(n, x, z, d, k.speed, dt);
    }
    // Run there: through the house and yard (doors, stairs) if there's a way, or straight at them.
    // (A new way only when they've moved off from where we were heading.)
    const moved = !n.catchAt || Math.hypot(n.catchAt[0] - x, n.catchAt[2] - z) > 1.5 || Math.abs(n.catchAt[1] - y) > 0.5;
    k.replan = (k.replan ?? 0) - dt;
    if ((!n.path || moved) && k.replan <= 0) {
      k.replan = 0.3;
      n.catchAt = [x, y, z];
      const map = this.homeMap(n);
      const goal = map && nearestNode(map, x, y, z, 3);
      const path = goal && route(map, cellKey(...this.cellOf(n)), goal);
      if (path?.length) this.setPath(n, path, goal);
      else n.path = null;
    }
    if (n.path) return this.followPath(n, dt);
    this.runAt(n, x, z, d, k.speed, dt);
  }

  runAt(n, x, z, d, speed, dt) {
    if (d < 0.05) { // (right under them: they're up on the roof)
      n.action = NPC_ACT.idle;
      return;
    }
    const step = Math.min(d, speed * dt), nx = n.pos[0] + ((x - n.pos[0]) / d) * step, nz = n.pos[2] + ((z - n.pos[2]) / d) * step;
    if (this.standable(Math.floor(nx), Math.round(n.pos[1]), Math.floor(nz), n.def)) {
      n.pos[0] = nx;
      n.pos[2] = nz;
      n.yaw = turn(n.yaw, Math.atan2(-(x - n.pos[0]), -(z - n.pos[2])), dt * 10);
      n.action = NPC_ACT.walk;
    } else n.action = NPC_ACT.idle;
  }

  // Caught! The way out (through the doors and down the stairs, on our map of the place), for
  // them to be walked along, and us a step behind.
  caughtIntruder(n, c, land, now) {
    const k = n.catch, [x, y, z] = c.pos;
    for (const g of this.list) if (g !== n && g.catch?.client === c.id) [g.catch, g.path, g.chase] = [null, null, null]; // (we've got them)
    // The shortest way off the land: out of whichever side's quickest to get to (through the doors).
    const map = this.homeMap(n), from = map && nearestNode(map, x, y, z, 2);
    let to = this.exitSpot(land.rect, c.pos, null, n.def), steps = null;
    if (from) {
      for (const side of [0, 1, 2, 3]) {
        const spot = this.exitSpot(land.rect, c.pos, side, n.def), goal = nearestNode(map, spot[0], spot[1], spot[2], 2);
        const r = goal && route(map, from, goal);
        if (r && (!steps || r.length < steps.length)) [steps, to] = [r, spot];
      }
    }
    const path = steps?.length ? steps.map(st => [st.x + 0.5, st.y, st.z + 0.5]) : [to];
    if (steps?.length && Math.hypot(path.at(-1)[0] - to[0], path.at(-1)[2] - to[2]) > 0.3) path.push(to);
    if ((c.size ?? 1) < 1) return this.cuteCatch(n, c, steps, to, k.gentle);
    c.send({ t: 'guard_caught', id: n.id, path, gentle: k.gentle });
    n.catch = null;
    [n.chase, n.plan] = [null, null];
    if (steps?.length > 1) {
      this.setPath(n, steps.slice(0, -1), null); // (a step behind them, all the way out)
      n.escort = { client: c.id, gentle: k.gentle, left: path.length / 3 + 4, along: true };
    } else {
      n.path = null;
      const wx = to[0] - x, wz = to[2] - z, wl = Math.hypot(wx, wz) || 1;
      n.escort = { to: [to[0] - (wz / wl) * 0.8, to[1], to[2] + (wx / wl) * 0.8], client: c.id, gentle: k.gentle, left: wl / 3 + 2.5 };
    }
    this.face(n, x, z);
    this.say(n, k.gentle ? 'This way, friend. 🕶️' : pickOne(['Gotcha! This way, please. 🕶️', 'Caught you! Out you go! 🕶️', 'Nice try! Off we go. 🕶️']), true);
  }

  // Caught someone teeny-weeny (since v1.34): we pick them up and hold them in both hands (their
  // game puts them there: guardcatch.js), "So cute! Come and see this!", and the other bodyguard
  // comes over to look: "Cute! Still, you have to ask for permission first..." Then we carry them
  // off the land (the same way out as anyone) and put them down. Both lines are recordings.
  cuteCatch(n, c, steps, to, gentle) {
    const [x, , z] = c.pos;
    c.send({ t: 'guard_caught', id: n.id, path: [to], gentle, held: true });
    n.catch = null;
    [n.path, n.chase, n.plan] = [null, null, null];
    n.pose = NPC_POSE.hold;
    n.action = NPC_ACT.idle;
    this.face(n, x, z);
    const other = this.list.find(g => g !== n && g.def.land === n.def.land && !g.catch && !g.escort && !g.cute && !g.ride);
    if (other) {
      if (other.doing) this.stopDoing(other);
      other.stay = null;
      [other.path, other.chase, other.plan] = [null, null, null];
      other.helping = n.id;
    }
    n.cute = { client: c.id, t: 0, stage: 0, steps, to, other: other?.id ?? null };
    this.say(n, `${GUARD_LINES.l01.text} 🥰`, true, 'l01');
  }

  guardCute(n, dt, now) {
    const s = n.cute, c = this.room.clients.get(s.client), other = s.other !== null ? this.list.find(g => g.id === s.other && g.helping === n.id) : null;
    s.t += dt;
    if (!c?.joined) return this.endCute(n, null, now);
    n.pose = NPC_POSE.hold;
    if (s.stage === 0) {
      // The other one comes over, to stand at our side, a little forward, for a good look (round
      // through the house, if that's the way). Never in front of us: that's where they are.
      let close = true;
      if (other) {
        const fx = -Math.sin(n.yaw), fz = -Math.cos(n.yaw), rx = -fz, rz = fx;
        const sx = n.pos[0] + rx * 1.3 + fx * 0.5, sz = n.pos[2] + rz * 1.3 + fz * 0.5, d = Math.hypot(sx - other.pos[0], sz - other.pos[2]);
        close = d < 0.5;
        if (!close && !s.planned) {
          s.planned = true;
          const map = this.homeMap(other), goal = map && nearestNode(map, sx, n.pos[1], sz, 3);
          const path = goal && route(map, cellKey(...this.cellOf(other)), goal);
          if (path?.length) this.setPath(other, path, goal);
        }
        if (!close && other.path) this.followPath(other, dt);
        else if (!close) this.runAt(other, sx, sz, d, 4, dt);
        else {
          other.path = null;
          other.action = NPC_ACT.idle;
          this.face(other, c.pos[0], c.pos[2]); // (looking at the little one)
        }
      }
      if ((close && s.t > GUARD_LINES.l01.dur + 0.5) || s.t > 9) {
        s.stage = 1;
        s.t = 0;
        const who = other || n;
        if (other) {
          other.path = null;
          other.action = NPC_ACT.idle;
          this.face(other, c.pos[0], c.pos[2]);
        }
        this.say(who, `${GUARD_LINES.l02.text} 🔔`, true, 'l02');
      }
    } else if (s.stage === 1) {
      if (s.t > GUARD_LINES.l02.dur + 0.6) {
        // Off we go, carrying them.
        s.stage = 2;
        s.t = 0;
        if (other) {
          other.helping = null;
          this.act(other, NPC_ACT.wave, 1.5);
          this.stayBy(other, c.id, now);
        }
        if (s.steps?.length > 1) this.setPath(n, s.steps, null);
      }
    } else {
      if (n.path) this.followPath(n, dt);
      else {
        const dx = s.to[0] - n.pos[0], dz = s.to[2] - n.pos[2], d = Math.hypot(dx, dz);
        if (d < 0.6) return this.endCute(n, c, now);
        const step = Math.min(d, 3 * dt);
        n.pos[0] += (dx / d) * step;
        n.pos[2] += (dz / d) * step;
        n.pos[1] = s.to[1];
        n.yaw = turn(n.yaw, Math.atan2(-dx, -dz), dt * 8);
        n.action = NPC_ACT.walk;
      }
      if (s.t > 25) this.endCute(n, c, now);
    }
  }

  // Put them down, off the land (or let go, if they've gone).
  endCute(n, c, now) {
    const s = n.cute;
    n.cute = null;
    n.pose = NPC_POSE.none;
    [n.path, n.chase, n.plan] = [null, null, null];
    for (const g of this.list) if (g.helping === n.id) g.helping = null;
    if (!c) return;
    c.send({ t: 'guard_putdown', id: n.id, at: s.to });
    this.face(n, s.to[0], s.to[2]);
    this.act(n, NPC_ACT.wave, 1.5);
    this.say(n, pickOne(['Bye-bye, little one! 👋', 'Ask first next time, tiny friend! 🔔']), true);
    this.stayBy(n, c.id, now);
  }

  // Walking them off (along the way out, or straight there), then a word, and we stay put a
  // while so they can ask to come in.
  guardEscort(n, dt, now) {
    const e = n.escort;
    e.left -= dt;
    let there = e.left <= 0;
    if (!there && e.along) {
      if (n.path) this.followPath(n, dt);
      there = !n.path;
    } else if (!there) {
      const dx = e.to[0] - n.pos[0], dz = e.to[2] - n.pos[2], d = Math.hypot(dx, dz);
      if (d < 0.1) there = true;
      else {
        const step = Math.min(d, 3 * dt), nx = n.pos[0] + (dx / d) * step, nz = n.pos[2] + (dz / d) * step;
        if (!this.mayGo(Math.floor(nx), e.to[1], Math.floor(nz), n.def)) e.left = 0; // (not onto the neighbours' land)
        else [n.pos[0], n.pos[2]] = [nx, nz];
        n.pos[1] = e.to[1];
        n.yaw = turn(n.yaw, Math.atan2(-dx, -dz), dt * 8);
        n.action = NPC_ACT.walk;
      }
    }
    if (!there) return;
    n.escort = null;
    [n.path, n.chase, n.plan] = [null, null, null];
    const c = this.room.clients.get(e.client);
    if (c?.pos) this.face(n, c.pos[0], c.pos[2]);
    this.act(n, NPC_ACT.wave, 1.5);
    this.say(n, e.gentle ? pickOne(['Come back soon! 👋', 'Bye now! 🕶️']) : pickOne(['And stay out! 🕶️', 'Guests only! Want me to ask the boss? 🔔', 'Have a nice day! Ask first next time. 🔔']), true);
    this.stayBy(n, e.client, now);
  }

  // Stay right here a while, facing them (so they can ask to come in), and no more "halt!"
  // from either of us straight away.
  stayBy(n, client, now) {
    n.stay = { client, until: now + 60 * SECOND };
    n.wait = 2;
    for (const g of this.list) if (g.def.land === n.def.land) g.seen.set(`${client}:false`, now);
  }

  // They got back off the land before we caught them: fine by us. (Or their game says so.)
  releaseIntruder(c, key) {
    const n = this.list.find(g => g.def.land === key && g.catch?.client === c.id);
    if (!n) return;
    n.catch = null;
    [n.path, n.chase, n.plan] = [null, null, null];
    if (c.pos) this.face(n, c.pos[0], c.pos[2]);
    this.act(n, NPC_ACT.wave, 1.5);
    this.say(n, pickOne(['Thanks! Guests only. 🔔', 'Ask the boss first! 🔔', 'Thank you! 🕶️']), true);
    c.send({ t: 'guard_release', id: n.id });
    this.stayBy(n, c.id, Date.now());
  }

  // Just outside the land, nearest to (where they are): somewhere to stand, a step or two out.
  // side: just that side (0 west, 1 east, 2 north, 3 south); otherwise the nearest.
  exitSpot([x0, z0, x1, z1], p, side = null, def = null) {
    const y = Math.max(0, Math.round(p[1])), fx = Math.floor(p[0]), fz = Math.floor(p[2]);
    // [x, z, along-x, along-z]: the cells just past each edge, and which way that edge runs.
    const all = [[x0 - 2, fz, 0, 1], [x1 + 2, fz, 0, 1], [fx, z0 - 2, 1, 0], [fx, z1 + 2, 1, 0]];
    const ways = side !== null ? [all[side]] : all.sort((a, b) => Math.hypot(a[0] + 0.5 - p[0], a[1] + 0.5 - p[2]) - Math.hypot(b[0] + 0.5 - p[0], b[1] + 0.5 - p[2]));
    for (const [cx, cz, ax, az] of ways) {
      for (const back of [0, 1]) for (const o of [0, 1, -1, 2, -2, 3, -3]) {
        const x = cx + ax * o + (cx < x0 ? back : cx > x1 ? -back : 0), z = cz + az * o + (cz < z0 ? back : cz > z1 ? -back : 0);
        if (this.standable(x, y, z, def)) return [x + 0.5, y, z + 0.5];
      }
    }
    const [cx, cz] = ways[0];
    return [cx + 0.5, y, cz + 0.5];
  }

  // Someone without clearance tried the base's door: the nearest guard tells them.
  halt(c) {
    const now = Date.now();
    if (now - (c.haltedAt || 0) < 4 * SECOND) return;
    c.haltedAt = now;
    const guard = this.list.filter(n => n.def.guard).sort((a, b) => Math.hypot(a.pos[0] - c.pos[0], a.pos[2] - c.pos[2]) - Math.hypot(b.pos[0] - c.pos[0], b.pos[2] - c.pos[2]))[0];
    if (!guard) return;
    this.face(guard, c.pos[0], c.pos[2]);
    this.act(guard, NPC_ACT.wave, 1.5);
    this.say(guard, pickOne([`🛑 Locked! You need Top Secret clearance, ${c.name}.`, `🛑 Nice try, ${c.name}! Clearance only. Talk to Agent Shadow on the town square. 🕶️`]), true);
  }

  // Bodyguards keep Skye off this spot (their owner hasn't ticked her on the guest list)?
  skyeKeptOut(x, z) {
    return (this.noSkye || []).some(r => x >= r[0] && x <= r[2] + 1 && z >= r[1] && z <= r[3] + 1);
  }

  // ---------- The news ----------
  // Skye does a "segment" in one place, then cuts to the next one (she's off to her next story):
  // the town square, the Luxe Store, the Pizza Palace, the tower, the ski lodge, or wherever
  // someone's playing. She talks to the camera every few seconds.

  report(n, dt, players) {
    n.beatT = (n.beatT ?? 0) - dt;
    n.lineT = (n.lineT ?? 3) - dt;
    // (Somewhere the bodyguards won't have her, now: off to her next story.)
    if (n.beatT <= 0 || this.skyeKeptOut(n.pos[0], n.pos[2])) return this.nextBeat(n, players);
    const story = n.story;
    if (!story) return;
    if (story.guest) {
      const c = this.room.clients.get(story.guest);
      // (Walked off? That's a wrap.)
      if (!c?.joined || Math.hypot(c.pos[0] - n.pos[0], c.pos[2] - n.pos[2]) > 14) return this.nextBeat(n, players);
      this.face(n, c.pos[0], c.pos[2]);
    } else this.lookForGuest(n, dt, players);
    if (n.lineT <= 0 && !n.task && story.i < story.lines.length) {
      // (A line every 12-16 seconds: since v0.81. An interview goes a bit quicker.)
      n.lineT = story.guest ? 8 + Math.random() * 2 : 12 + Math.random() * 4;
      this.say(n, story.lines[story.i++], true);
      if (story.guest && story.i === 2) this.act(n, NPC_ACT.wave, 1.5);
    }
  }

  // Since v0.81 Skye never pops up beside you: walk up to her (and stay a couple of seconds) and
  // she interviews you, live on BZ Live! (Not again for a few minutes.)
  lookForGuest(n, dt, players) {
    const now = Date.now();
    for (const c of players) {
      const near = !c.sleeping && Math.abs(c.pos[1] - n.pos[1]) < 3 && Math.hypot(c.pos[0] - n.pos[0], c.pos[2] - n.pos[2]) < 5;
      c.skyeNearT = near ? (c.skyeNearT || 0) + dt : 0;
      if (c.skyeNearT < 2 || now - (c.skyeInterviewAt || 0) < INTERVIEW_GAP) continue;
      c.skyeInterviewAt = now;
      c.skyeNearT = 0;
      n.story = { key: n.story?.key, label: `with ${c.name}`, guest: c.id, lines: this.guestLines(c), i: 0 };
      n.beatT = n.story.lines.length * 9 + 4;
      n.lineT = 0.8;
      this.face(n, c.pos[0], c.pos[2]);
      this.room.broadcast({ t: 'news', place: n.story.label, guest: c.id });
      return;
    }
  }

  nextBeat(n, players) {
    const places = this.room.places || {};
    const spots = Object.entries(BEATS).map(([key, beat]) => ({ key, beat, p: key === 'plaza' ? { x: 3.5, y: 0, z: 3.5 } : places[key] })).filter(s => s.p && !this.skyeKeptOut(s.p.x, s.p.z));
    const recent = (n.recent ??= []);
    const choices = spots.filter(s => !recent.includes(s.key));
    const s = (choices.length ? choices : spots)[Math.floor(Math.random() * (choices.length || spots.length))];
    if (!s) return;
    recent.push(s.key);
    if (recent.length > Math.min(8, spots.length - 1)) recent.shift();
    const stand = this.findStand(s.p.x, s.p.y ?? 0, s.p.z) || [s.p.x, s.p.y ?? 0, s.p.z];
    const story = { key: s.key, label: s.beat.label, guest: 0, lines: this.storyLines(s.beat), i: 0 };
    n.pos = stand.slice();
    n.home = stand.slice();
    n.area = [Math.floor(stand[0]) - 3, Math.floor(stand[2]) - 3, Math.floor(stand[0]) + 3, Math.floor(stand[2]) + 3];
    n.goal = null;
    n.task = null;
    n.wait = 3;
    n.story = story;
    n.beatT = story.lines.length * 14 + 4;
    n.lineT = 1.2;
    this.room.broadcast({ t: 'news', place: story.label, guest: 0 });
  }

  // One news segment (since v0.81): hello from the place, the latest news from around town (if
  // there is any), the holiday, one more thing about the place, now and then the weather, a fun
  // fact or a joke, and a sign-off. Each line once.
  storyLines(beat) {
    const room = this.room, used = (this.usedLines ??= new Set());
    const fill = l => {
      if (l === '@movie') {
        const show = showAt(gameTime(room.day, room.time));
        return `Now showing: ${show.feature.title}! 🎬`;
      }
      if (l === '@sunday') return weekday(room.day) === 0 ? "It's Sunday: everyone's welcome at the meeting today! 🙏" : 'Sunday is meeting day here. Everyone is welcome! 🙏';
      if (l === '@tuesday') return isTacoTuesday(room.day) ? "It's Taco Tuesday! The first tacos are FREE! 🎉🌮" : 'Come back on Tuesday: Taco Tuesday means free tacos! 🌮';
      return l;
    };
    const place = beat.lines.map(fill);
    const lines = [place[0]];
    const news = this.freshHeadline();
    if (news) lines.push(`News just in: ${news}`);
    const h = HOLIDAYS[room.holiday];
    if (h && (news ? Math.random() < 0.35 : Math.random() < 0.6)) lines.push(this.holidayLine(h));
    lines.push(pickFrom(place.slice(1), used));
    if (!news && Math.random() < 0.6) lines.push(pickFrom(place.slice(1), used));
    if (Math.random() < 0.6) lines.push(...[this.feature(used)].flat());
    lines.push(pickOne(SIGN_OFFS));
    return [...new Set(lines)];
  }

  // The newest bit of news she hasn't told yet (from the last 20 minutes).
  freshHeadline() {
    const now = Date.now();
    this.feed = (this.feed || []).filter(f => now - f.at < 20 * 60 * SECOND);
    for (let i = this.feed.length - 1; i >= 0; i--) {
      if (this.feed[i].told) continue;
      this.feed[i].told = true;
      return this.feed[i].text;
    }
    return null;
  }

  holidayLine(h) {
    let best = null;
    for (const [key, count] of this.room.treatCounts || []) if (!best || count > best[1]) best = [key, count];
    const name = best && (this.room.treatNames?.get(best[0]) || best[0]);
    return best && Math.random() < 0.7
      ? `${h.icon} Happy ${h.name.replace(/^the /, '')}! ${name} leads the hunt with ${best[1]} ${h.treat.name}! ${h.treat.icon}`
      : `${h.icon} It's ${h.name}! ${h.treat.icon} ${h.treat.name[0].toUpperCase()}${h.treat.name.slice(1)} are hidden all over town. Go find them!`;
  }

  // Something between the news (since v0.81; more since v0.84): the weather (and what's coming
  // up), how the town's doing, a fun fact, a joke, a riddle (the answer comes next), or an animal.
  // An array is two lines in a row.
  feature(used) {
    const r = Math.random();
    if (r < 0.14) {
      const room = this.room, se = seasonAt(room.day, room.time), next = nextGameHoliday(room.day);
      const sky = room.weather?.rain ? (room.snowing?.() ? 'snowing! ❄️' : 'raining! ☔') : `${SEASONS[se.i]} ${SEASON_ICONS[se.i]}`;
      const soon = next && !room.holiday ? ` Coming up: ${HOLIDAYS[next[0]].name} ${HOLIDAYS[next[0]].icon} ${next[1] === 1 ? 'tomorrow' : `in ${next[1]} days`}!` : '';
      return `Here's the weather: it's ${sky}${soon}`;
    }
    if (r < 0.26) return this.townReport() || pickFrom(FACTS, used);
    if (r < 0.5) return pickFrom(FACTS, used);
    if (r < 0.74) return pickFrom(JOKES, used);
    if (r < 0.88) return pickFrom(RIDDLES, used);
    return pickFrom(ANIMALS, used);
  }

  // How the town's doing, from the game itself.
  townReport() {
    const room = this.room, out = [];
    const online = [...room.clients.values()].filter(c => c.joined).length;
    if (online > 1) out.push(`Town report: there are ${online} builders in BuildZone right now! Say hi! 👋`);
    if (room.coins?.size) out.push(`Town report: ${room.coins.size} coins are lying around town. Go find them! 🪙`);
    const lap = room.laps?.[0];
    if (lap) out.push(`Town report: the lap record at Thunder Raceway is ${(lap.ms / 1000).toFixed(1)} seconds, set by ${lap.name}! 🏎️`);
    const golf = room.golfBoard?.[0];
    if (golf) out.push(`Town report: the best round at Putt Putt Paradise is ${golf.total}, by ${golf.name}! ⛳`);
    const homes = (room.claims || []).filter(c => c.createdAt && !c.vacation).length; // (players' land: the town's own places have no date)
    if (homes > 2) out.push(`Town report: ${homes} builders have their own land in town! 🏠`);
    return out.length ? pickOne(out) : null;
  }

  // An interview, about the person she's talking to (since v0.84): their pet, badges, land,
  // vehicles, fish, the holiday treats they've found, what they're riding. Three of those (or the
  // usual questions), between her hello and her sign-off.
  guestLines(c) {
    const room = this.room, name = c.name, w = room.wallet(c), about = [];
    const pet = c.look?.pet;
    if (pet && pet !== 'none') about.push(pet === 'dragon' ? `${name}, is that a real baby dragon?! 🐉 Amazing!` : `Is that your ${PET_WORDS[pet] || pet}, ${name}? So cute! 🐾`);
    const badges = w?.badges?.length || 0;
    if (badges) about.push(badges === 1 ? `I hear you earned a club badge, ${name}! 🏅` : `${name} has ${badges} club badges! What a star! 🏅`);
    if (room.homeOf?.(c)) about.push(`${name} has their very own land in town! What are you building there? 🏠`);
    const rides = room.ownedVehicles?.(nameKey(name)) || [];
    if (rides.length) about.push(rides.length === 1 ? `Nice ride, ${name}! I've seen your ${VEHICLES[rides[0].kind]?.name || 'vehicle'} around town! 🚗` : `${name} owns ${rides.length} vehicles! Which is your favorite? 🚗`);
    const fish = (w?.fish || []).filter(f => f !== 'Old Boot').length;
    if (fish > 1) about.push(`${name} has caught ${fish} kinds of fish! What's the biggest? 🎣`);
    const h = HOLIDAYS[room.holiday], treats = room.treatCounts?.get(nameKey(name));
    if (h && treats) about.push(`${name} has found ${treats} ${h.treat.name} this ${h.name.replace(/^the /, '')}! ${h.treat.icon}`);
    const riding = [...room.vehicles.values()].find(v => v.driver === c.id);
    if (riding) about.push(`Look at ${name} in that ${VEHICLES[riding.kind]?.name || 'vehicle'}! Beep beep! 🚙`);
    const general = GUEST_LINES(name);
    const middle = shuffle(about).slice(0, 3);
    for (const line of [general[1], general[2]]) if (middle.length < 3) middle.push(line);
    return [general[0], ...middle, general[3]];
  }

  // Where Skye stands to interview someone: a few blocks away and off to one side of where
  // they're looking, so she's in view but never in the way of what they're building.
  besideGuest(c, def = null) {
    const a = c.rot[0], y = Math.floor(c.pos[1] + 0.05);
    const side = Math.random() < 0.5 ? 1 : -1;
    for (const turn of [55, 40, 70, 90, 30]) {
      for (const s of [side, -side]) {
        for (const d of [3.8, 4.5, 3.4]) {
          const b = a + s * turn * Math.PI / 180;
          const x = c.pos[0] - Math.sin(b) * d, z = c.pos[2] - Math.cos(b) * d;
          const cx = Math.floor(x), cz = Math.floor(z);
          if (!this.standable(cx, y, cz, def)) continue;
          const spot = [cx + 0.5, y, cz + 0.5];
          if (Math.hypot(spot[0] - c.pos[0], spot[2] - c.pos[2]) >= 3.2) return spot;
        }
      }
    }
    return null;
  }

  newsInfo() {
    const n = this.list.find(m => m.def.reporter);
    return n?.story ? { place: n.story.label, guest: n.story.guest } : null;
  }

  // Something that happened, for Skye's news (the last dozen, for 20 minutes).
  headline(text) {
    this.feed ??= [];
    this.feed.push({ text, at: Date.now() });
    if (this.feed.length > 12) this.feed.shift();
  }

  // A holiday has begun!
  onHoliday(id) {
    const h = HOLIDAYS[id];
    if (h) this.breaking(`${h.icon} It's ${h.name} in BuildZone! ${h.greeting} Find the ${h.treat.name} hidden all over town! ${h.treat.icon}`);
  }

  // Big news: Skye reports it wherever she is.
  breaking(text) {
    const n = this.list.find(m => m.def.reporter);
    if (n) {
      this.say(n, text, true);
      n.lineT = 7;
    }
  }

  // The chef sends someone off with a pizza (or cheers when they're back).
  chefSays(text) {
    const n = this.list.find(m => m.def.place === 'pizza');
    if (n) this.say(n, text, true);
  }

  onBuy(c, item) {
    const n = this.list.find(m => m.def.place === 'store');
    const name = typeof item === 'number' ? BLOCKS[item]?.name : SHOP_TOOLS[item]?.name;
    if (n && name) this.say(n, `Thank you, ${c.name}! Enjoy your ${name}! ✨`, true);
  }
}

// Turns an angle a toward b by at most `step`.
function turn(a, b, step) {
  let d = b - a;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return a + Math.max(-step, Math.min(step, d));
}
