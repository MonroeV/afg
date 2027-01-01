// Block definitions shared by the server and the browser.
// IDs are saved in the world file, so never reorder or reuse them.
//
// A stored block value is `id + meta * 256 + paint * 4096`:
//   id     (8 bits)  which block it is
//   meta   (4 bits)  doors: which way they face, open, top half; ladders: which way they face;
//                    railings and flat blocks: which edges of the cell have a railing
//   paint  (4 bits)  0 = original colors, 1-15 = painted (see PAINT_COLORS)
// Old saves have paint 0 everywhere, so they load unchanged.
//
// A small thing in the middle of a cell (a torch, a lamp…) can also stand on a floor block
// (sidewalk, road, carpet) or among railings without replacing them. Then the value is
// `item + floor * 65536`: the low 16 bits are the item as above, the high 16 bits the floor.
//
// shape: 'cube' (default), 'door' (two blocks tall, opens), 'flat' (a thin floor
// layer you can walk over, like roads), 'plant' (crossed sprites, no collision) or
// 'model' (a small 3D object such as a lamp; `box` is the part you bump into, if any),
// 'ladder' (flat against a wall) or 'rail' (railings along some edges of the cell).
//
// light: blocks that light up their surroundings. color, power (brightness), range
// (how far the light reaches), always (indoor lamps stay on in the daytime),
// flicker (for flames), y (height of the light inside the block).

const warm = 0xffc98a;

import { FOODS, foodItem } from './food.js';
import { BLUEPRINTS, blueprintItem } from './toys.js';
import { PREMIUM_HAIR, PREMIUM_HATS, OPTION_LABELS, WEAR, hairItem, costumeItem, wearItem } from './avatar.js';

export const BLOCKS = {
  1: { name: 'Grass', tex: { top: 'grass_top', side: 'grass_side', bottom: 'dirt' } },
  2: { name: 'Dirt', tex: 'dirt' },
  3: { name: 'Stone', tex: 'stone' },
  4: { name: 'Cobblestone', tex: 'cobble' },
  5: { name: 'Brick', tex: 'brick' },
  6: { name: 'Planks', tex: 'planks' },
  7: { name: 'Log', tex: { top: 'log_top', side: 'log_side', bottom: 'log_top' } },
  8: { name: 'Leaves', tex: 'leaves', cutout: true },
  9: { name: 'Glass', tex: 'glass', transparent: true, fragile: true },
  10: { name: 'Sand', tex: 'sand' },
  11: { name: 'Metal Plate', tex: 'metal', metal: true },
  12: { name: 'Marble', tex: 'marble', glossy: true },
  13: { name: 'Concrete', tex: 'concrete' },
  14: { name: 'Red Paint', tex: 'paint_red' },
  15: { name: 'Blue Paint', tex: 'paint_blue' },
  16: { name: 'Yellow Paint', tex: 'paint_yellow' },
  17: { name: 'Black Paint', tex: 'paint_black' },
  18: { name: 'Lamp Block', tex: 'lamp', emissive: true, light: { color: warm, power: 1, range: 30 } },
  19: { name: 'Bounce Pad', tex: 'bounce', bounce: true },
  20: { name: 'Floor Tiles', tex: 'tiles', glossy: true },
  21: { name: 'Door', shape: 'door', tex: { bottom: 'door_bottom', top: 'door_top', edge: 'planks' } },
  22: { name: 'Road', shape: 'flat', tex: 'asphalt' },
  23: { name: 'Road Line', shape: 'flat', tex: 'road_line', turns: 55, along: 'z' },
  24: { name: 'Sidewalk', shape: 'flat', tex: 'sidewalk' },
  25: { name: 'Wood Floor', shape: 'flat', tex: 'planks' },
  26: { name: 'Roof Tiles', tex: 'roof' },
  27: { name: 'Flowers', shape: 'plant', tex: 'flowers' },
  28: { name: 'Rainbow', tex: 'rainbow', glossy: true },
  29: { name: 'Pink Paint', tex: 'paint_pink' },
  30: { name: 'Mint Paint', tex: 'paint_mint' },
  31: { name: 'Sky Paint', tex: 'paint_sky' },
  32: { name: 'Orange Paint', tex: 'paint_orange' },
  33: { name: 'Purple Paint', tex: 'paint_purple' },
  34: { name: 'Green Paint', tex: 'paint_green' },
  35: { name: 'Red Carpet', shape: 'flat', tex: 'paint_red', fragile: true },
  36: { name: 'Water', shape: 'flat', tex: 'water', glossy: true, water: true },
  37: { name: 'Mirror', tex: 'mirror', mirror: true },
  38: { name: 'Gold', tex: 'gold', gold: true },
  // Indoor lights
  39: { name: 'Table Lamp', shape: 'model', model: 'tableLamp', box: [0.25, 0, 0.25, 0.75, 0.7, 0.75], light: { color: 0xffd6a0, power: 0.7, range: 18, always: true, y: 0.6 } },
  40: { name: 'Floor Lamp', shape: 'model', model: 'floorLamp', box: [0.3, 0, 0.3, 0.7, 1, 0.7], light: { color: 0xffd6a0, power: 0.8, range: 22, always: true, y: 0.85 } },
  41: { name: 'Ceiling Light', shape: 'model', model: 'ceilingLight', light: { color: 0xfff1dc, power: 1, range: 24, always: true, y: 0.75 } },
  42: { name: 'Chandelier', shape: 'model', model: 'chandelier', light: { color: 0xffd08a, power: 1.2, range: 28, always: true, flicker: 0.05, y: 0.6 } },
  43: { name: 'Candle', shape: 'model', model: 'candle', box: [0.38, 0, 0.38, 0.62, 0.3, 0.62], light: { color: 0xffa040, power: 0.45, range: 12, always: true, flicker: 0.25, y: 0.35, flame: 0.3 } },
  44: { name: 'Lava Lamp', shape: 'model', model: 'lavaLamp', box: [0.35, 0, 0.35, 0.65, 0.7, 0.65], light: { color: 0xff4fd8, power: 0.5, range: 14, always: true, y: 0.4 } },
  // Outdoor lights (they switch on at dusk)
  45: { name: 'Lantern', shape: 'model', model: 'lantern', box: [0.3, 0, 0.3, 0.7, 0.7, 0.7], light: { color: 0xffb060, power: 0.8, range: 22, flicker: 0.08, y: 0.3 } },
  46: { name: 'Street Lamp', shape: 'model', model: 'streetLamp', box: [0.25, 0, 0.25, 0.75, 1, 0.75], light: { color: 0xffd2a0, power: 1.1, range: 34, y: 0.35 } },
  47: { name: 'Garden Light', shape: 'model', model: 'gardenLight', box: [0.38, 0, 0.38, 0.62, 0.65, 0.62], light: { color: 0xfff0d0, power: 0.5, range: 14, y: 0.55 } },
  48: { name: 'Tiki Torch', shape: 'model', model: 'tikiTorch', box: [0.42, 0, 0.42, 0.58, 1, 0.58], light: { color: 0xff9040, power: 0.8, range: 22, flicker: 0.3, y: 1.05, flame: 0.7 } },
  49: { name: 'Party Lights', shape: 'model', model: 'partyLights', light: { color: 0xffe0f0, power: 0.6, range: 18, y: 0.8 } },
  // Glowing neon blocks
  50: { name: 'Neon Pink', tex: 'neon_pink', emissive: true, light: { color: 0xff3fa4, power: 0.9, range: 22, always: true } },
  51: { name: 'Neon Blue', tex: 'neon_blue', emissive: true, light: { color: 0x3fb4ff, power: 0.9, range: 22, always: true } },
  52: { name: 'Neon Green', tex: 'neon_green', emissive: true, light: { color: 0x5cff6a, power: 0.9, range: 22, always: true } },
  53: { name: 'Ladder', shape: 'ladder', tex: 'planks' },
  54: { name: 'Railing', shape: 'rail', tex: 'railing' },
  // Lines that can be turned (right-click) come in pairs: `turns` is the other way round.
  55: { name: 'Road Line', shape: 'flat', tex: 'road_line_turned', turns: 23, along: 'x', hidden: true },
  56: { name: 'Parking Line', shape: 'flat', tex: 'parking_line', turns: 57, along: 'z' },
  57: { name: 'Parking Line', shape: 'flat', tex: 'parking_line_turned', turns: 56, along: 'x', hidden: true },
  58: { name: 'Parking Sign', tex: 'parking_sign' },
  59: { name: 'Tinted Glass', tex: 'tinted_glass', transparent: true, fragile: true },
  // Furniture. `facing` models turn to face you when you put them down (meta bits 0-1).
  // seat: how high you sit on it (right-click to sit). connects: side by side they join up.
  60: { name: 'Chair', shape: 'model', model: 'chair', facing: true, seat: 0.5, box: [0.15, 0, 0.15, 0.85, 0.5, 0.85] },
  61: { name: 'Couch', shape: 'model', model: 'couchab', facing: true, connects: true, seat: 0.45, box: [0, 0, 0, 1, 0.45, 1] },
  62: { name: 'Table', shape: 'model', model: 'table', box: [0.04, 0, 0.04, 0.96, 1, 0.96] },
  63: { name: 'Bookshelf', tex: { top: 'planks', side: 'bookshelf', bottom: 'planks' } },
  // A bed is two cells long: meta bit 2 marks the foot end.
  64: { name: 'Bed', shape: 'model', model: 'bed', facing: true, springy: true, box: [0, 0, 0, 1, 0.55, 1] },
  // Pictures hang on a wall (meta bits 0-1 which way, bits 2-3 which picture).
  65: { name: 'Painting', shape: 'picture', art: 'painting' },
  66: { name: 'Poster', shape: 'picture', art: 'poster' },
  67: { name: 'Flower Pot', shape: 'model', model: 'flowerPot', box: [0.3, 0, 0.3, 0.7, 0.62, 0.7] },
  68: { name: 'Teddy Bear', shape: 'model', model: 'teddy', facing: true, hug: true, box: [0.25, 0, 0.25, 0.75, 0.7, 0.75] },
  // Fun blocks
  69: { name: 'Music Block', tex: { top: 'music_top', side: 'music_side', bottom: 'music_side' }, music: true }, // meta: the note
  70: { name: 'Speed Pad', shape: 'flat', tex: 'speed_pad', facing: true, speedPad: true },
  71: { name: 'Race Start', shape: 'flat', tex: 'race_start', race: 'start' },
  72: { name: 'Race Finish', shape: 'flat', tex: 'race_finish', race: 'finish' },
  // Office furniture (the skyscrapers are full of it)
  73: { name: 'Desk', shape: 'model', model: 'desk', facing: true, box: [0, 0, 0, 1, 1, 1] },
  74: { name: 'Office Chair', shape: 'model', model: 'officeChair', facing: true, seat: 0.55, box: [0.2, 0, 0.2, 0.8, 0.55, 0.8] },
  75: { name: 'Computer', shape: 'model', model: 'computer', facing: true, box: [0.15, 0, 0.3, 0.85, 0.55, 0.7] },
  76: { name: 'Filing Cabinet', tex: { top: 'metal', side: 'filing', bottom: 'metal' } },
  77: { name: 'Water Cooler', shape: 'model', model: 'waterCooler', box: [0.28, 0, 0.28, 0.72, 1, 0.72] },
  78: { name: 'Whiteboard', shape: 'picture', art: 'office' },
  // Fancy things (the penthouse has them)
  79: { name: 'Grand Piano', shape: 'model', model: 'piano', facing: true, piano: true, box: [0.02, 0, 0.02, 0.98, 0.95, 0.98] },
  80: { name: 'Fish Tank', shape: 'model', model: 'fishTank', box: [0.05, 0, 0.15, 0.95, 0.85, 0.85] },
  81: { name: 'Gold Statue', shape: 'model', model: 'statue', facing: true, box: [0.2, 0, 0.2, 0.8, 1, 0.8] },
  // Only from the Luxe Store (`price` in coins). You can use them once you've bought them.
  82: { name: 'Diamond Block', tex: 'diamond', glossy: true, price: 15 },
  83: { name: 'Golden Throne', shape: 'model', model: 'throne', facing: true, seat: 0.5, box: [0.1, 0, 0.1, 0.9, 0.5, 0.9], price: 25 },
  84: { name: 'Disco Ball', shape: 'model', model: 'discoBall', disco: true, light: { color: 0xff7af0, power: 0.9, range: 22, always: true, y: 0.6 }, price: 20 },
  85: { name: 'Golden Trophy', shape: 'model', model: 'trophy', box: [0.3, 0, 0.3, 0.7, 0.8, 0.7], price: 12 },
  86: { name: 'Cash Register', shape: 'model', model: 'register', facing: true, shop: true, box: [0.15, 0, 0.2, 0.85, 0.5, 0.8] },
  // The snowy country (and its ski resort)
  87: { name: 'Snow', tex: 'snow' },
  88: { name: 'Ice', tex: 'ice', glossy: true, slippery: true },
  89: { name: 'Pine Needles', tex: 'pine', cutout: true },
  90: { name: 'Ski Lift', shape: 'model', model: 'skiLift', facing: true, lift: true, box: [0.1, 0, 0.1, 0.9, 0.45, 0.9] },
  91: { name: 'Snowman', shape: 'model', model: 'snowman', facing: true, box: [0.2, 0, 0.2, 0.8, 1, 0.8] },
  // The pizza place (right-click the oven for a delivery job)
  92: { name: 'Pizza Oven', shape: 'model', model: 'pizzaOven', facing: true, oven: true, box: [0, 0, 0, 1, 1, 1] },
  // From the Luxe Store
  // A sign you can write on (right-click it to change what it says)
  94: { name: 'Sign', shape: 'picture', art: 'sign' },
  93: { name: 'Hot Tub', shape: 'model', model: 'hotTub', hotTub: true, seat: 0.32, box: [0, 0, 0, 1, 0.55, 1], light: { color: 0x5fd8ff, power: 0.35, range: 6, always: true, y: 0.6 }, price: 60 },
  // Sit on it by the water and click to fish (the docks have some; it's one of the Chair styles).
  95: { name: 'Fishing Stool', shape: 'model', model: 'fishingStool', facing: true, seat: 0.4, fishing: true, box: [0.22, 0, 0.22, 0.78, 0.4, 0.78] },
  // At the ski lodge: right-click it for a pair of skis. (Only the lodge has one: `worldOnly`
  // things can't be put down by players.)
  96: { name: 'Ski Rack', shape: 'model', model: 'skiRack', facing: true, skiRack: true, hidden: true, worldOnly: true, box: [0.04, 0, 0.32, 0.96, 1, 0.68] },
  // Outdoor stuff (the campground, the beach, the farm and the quarry have them): one tile in
  // the item menu, with these as its styles.
  97: { name: 'Tent', shape: 'model', model: 'tent', facing: true, box: [0.04, 0, 0.08, 0.96, 0.9, 0.92] },
  98: { name: 'Beach Umbrella', shape: 'model', model: 'beachUmbrella', box: [0.44, 0, 0.44, 0.56, 1, 0.56] },
  99: { name: 'Hay Bale', shape: 'model', model: 'hayBale', facing: true, box: [0.06, 0, 0.1, 0.94, 0.74, 0.9] },
  100: { name: 'Pumpkin', shape: 'model', model: 'pumpkin', box: [0.18, 0, 0.18, 0.82, 0.5, 0.82] },
  101: { name: 'Traffic Cone', shape: 'model', model: 'trafficCone', box: [0.3, 0, 0.3, 0.7, 0.7, 0.7] },
  102: { name: 'Picnic Table', shape: 'model', model: 'picnicTable', facing: true, box: [0, 0, 0.04, 1, 0.76, 0.96] },
  // An elevator: put it at the bottom of a wall (like a ladder) and it goes all the way up. Its
  // doors are at the floors it stops at. (The meta's low bits are which way the doors face; the
  // next two say what this bit of the shaft is: plain, the doors, or the top of the doors.)
  103: { name: 'Elevator', shape: 'model', model: 'elevatorDoor', facing: true, elevator: true, box: [0, 0, 0, 1, 1, 1] },
  // ---------- The Secret Agency (only in its base, and around the world: `worldOnly`) ----------
  // A TOP SECRET file: find all three and you get Top Secret clearance.
  104: { name: 'Top Secret File', shape: 'model', model: 'secretFile', facing: true, secretFile: true, hidden: true, worldOnly: true, box: [0.2, 0, 0.2, 0.8, 0.85, 0.8], light: { color: 0xffd54f, power: 0.35, range: 6, always: true, y: 0.8 } },
  // Spy cameras: watch anybody, anywhere.
  105: { name: 'Spy Console', shape: 'model', model: 'spyConsole', facing: true, spy: 'cams', hidden: true, worldOnly: true, box: [0, 0, 0.1, 1, 0.8, 0.9] },
  // A drone on its launch pad: fly it all over town.
  106: { name: 'Drone Pad', shape: 'model', model: 'dronePad', spy: 'drone', hidden: true, worldOnly: true, box: [0.05, 0, 0.05, 0.95, 0.35, 0.95] },
  // DO NOT PRESS.
  107: { name: 'Big Red Button', shape: 'model', model: 'redButton', spy: 'button', hidden: true, worldOnly: true, box: [0.25, 0, 0.25, 0.75, 1, 0.75] },
  // A wall of glowing screens.
  108: { name: 'Spy Screens', shape: 'model', model: 'spyScreen', facing: true, hidden: true, worldOnly: true, box: [0, 0, 0, 1, 1, 0.12], light: { color: 0x66ffa6, power: 0.4, range: 8, always: true, y: 0.5 } },
  // A table with a glowing map: where everybody is.
  109: { name: 'Radar Table', shape: 'model', model: 'radarTable', spy: 'radar', hidden: true, worldOnly: true, box: [0.05, 0, 0.05, 0.95, 0.85, 0.95], light: { color: 0x40c4ff, power: 0.45, range: 8, always: true, y: 0.9 } },
  // Night-vision goggles, to take (gear: you wear them).
  110: { name: 'Gadget Shelf', shape: 'model', model: 'gogglesRack', facing: true, spy: 'goggles', hidden: true, worldOnly: true, box: [0.04, 0, 0.3, 0.96, 1, 0.7] },
  // A radar dish on the roof.
  111: { name: 'Radar Dish', shape: 'model', model: 'radarDish', hidden: true, worldOnly: true, box: [0.35, 0, 0.35, 0.65, 1, 0.65] },
  // Super clear glass: you can only just see it's there (a thin, faint edge and a little shine).
  112: { name: 'Clear Glass', tex: 'clear_glass', transparent: true, fragile: true, clear: true },
  // ---------- Gas stations (only there: `worldOnly`) ----------
  // A gas pump: right-click it to fill up a vehicle parked beside it (or buy a gas can).
  113: { name: 'Gas Pump', shape: 'model', model: 'gasPump', facing: true, gasPump: true, hidden: true, worldOnly: true, box: [0.18, 0, 0.25, 0.82, 1, 0.75], light: { color: 0xfff3c4, power: 0.25, range: 5, always: true, y: 0.8 } },
  // The car wash's soapy floor: drive over it slowly and your vehicle comes out clean.
  114: { name: 'Car Wash', shape: 'flat', tex: 'car_wash', carWash: true, hidden: true, worldOnly: true },
  // A big spinning car wash brush, hanging from the roof.
  115: { name: 'Wash Brush', shape: 'model', model: 'washBrush', facing: true, hidden: true, worldOnly: true, box: [0, 0.35, 0, 1, 1, 1] },
  // ---------- From the other stores (`store`): buy them once, then build with them ----------
  // The Green Thumb Garden Center
  116: { name: 'Sunflower', shape: 'model', model: 'sunflower', facing: true, price: 3, store: 'garden' },
  117: { name: 'Rose Bush', shape: 'model', model: 'roseBush', price: 4, store: 'garden', box: [0.1, 0, 0.1, 0.9, 0.75, 0.9] },
  118: { name: 'Garden Gnome', shape: 'model', model: 'gnome', facing: true, price: 8, store: 'garden', box: [0.3, 0, 0.3, 0.7, 0.75, 0.7] },
  119: { name: 'Birdbath', shape: 'model', model: 'birdbath', price: 10, store: 'garden', box: [0.15, 0, 0.15, 0.85, 0.8, 0.85] },
  120: { name: 'Fountain', shape: 'model', model: 'fountain', price: 25, store: 'garden', box: [0, 0, 0, 1, 0.45, 1], light: { color: 0x9fe6ff, power: 0.25, range: 5, always: true, y: 0.8 } },
  // The Toy Box
  121: { name: 'Rubber Duck', shape: 'model', model: 'rubberDuck', facing: true, price: 3, store: 'toys', box: [0.3, 0, 0.3, 0.7, 0.4, 0.7] },
  122: { name: 'Beach Ball', shape: 'model', model: 'beachBall', price: 4, store: 'toys', box: [0.2, 0, 0.2, 0.8, 0.6, 0.8] },
  123: { name: 'Toy Robot', shape: 'model', model: 'toyRobot', facing: true, price: 10, store: 'toys', box: [0.25, 0, 0.3, 0.75, 0.85, 0.7] },
  124: { name: 'Toy Train', shape: 'model', model: 'toyTrain', facing: true, price: 15, store: 'toys', box: [0.05, 0, 0.3, 0.95, 0.5, 0.7] },
  125: { name: 'Rocking Horse', shape: 'model', model: 'rockingHorse', facing: true, seat: 0.55, price: 18, store: 'toys', box: [0.1, 0, 0.3, 0.9, 0.55, 0.7] },
  // Happy Paws Pet Shop
  126: { name: 'Pet Bowl', shape: 'model', model: 'petBowl', price: 3, store: 'pets' },
  127: { name: 'Pet Bed', shape: 'model', model: 'petBed', price: 6, store: 'pets', box: [0.05, 0, 0.05, 0.95, 0.2, 0.95] },
  128: { name: 'Fish Bowl', shape: 'model', model: 'fishBowl', price: 8, store: 'pets', box: [0.2, 0, 0.2, 0.8, 0.65, 0.8], light: { color: 0x66d9ff, power: 0.15, range: 3, always: true, y: 0.4 } },
  129: { name: 'Cat Tree', shape: 'model', model: 'catTree', price: 12, store: 'pets', box: [0.1, 0, 0.1, 0.9, 1, 0.9] },
  130: { name: 'Dog House', shape: 'model', model: 'dogHouse', facing: true, price: 20, store: 'pets', box: [0, 0, 0, 1, 1, 1] },
  // ---------- The garden: seeds from the Garden Center (`crop`) ----------
  // Plant them on grass or dirt and water them (the Watering Can, or the rain): each time they're
  // watered they grow a bit more (meta bits 0-1: seeds, sprout, growing, ripe; bit 2: just watered).
  // Ripe? Right-click to pick it, for coins. Fastest in spring, slow in fall; asleep in winter.
  131: { name: 'Carrots', shape: 'model', model: 'carrot', crop: { coins: 2, icon: '🥕' }, price: 2, store: 'garden' },
  132: { name: 'Strawberries', shape: 'model', model: 'strawberry', crop: { coins: 2, icon: '🍓' }, price: 3, store: 'garden' },
  133: { name: 'Sunflower Seeds', shape: 'model', model: 'sunflowerCrop', crop: { coins: 3, icon: '🌻' }, price: 4, store: 'garden' },
  134: { name: 'Pumpkins', shape: 'model', model: 'pumpkinCrop', crop: { coins: 4, icon: '🎃' }, price: 6, store: 'garden' },
  // ---------- For the stores in the outer lands (only there: `worldOnly`) ----------
  135: { name: 'Fruit Stand', shape: 'model', model: 'fruitStand', hidden: true, worldOnly: true, box: [0.05, 0, 0.05, 0.95, 0.75, 0.95] },
  136: { name: 'Grocery Shelf', shape: 'model', model: 'groceryShelf', facing: true, hidden: true, worldOnly: true, box: [0, 0, 0.2, 1, 1, 0.8] },
  // Casa Fiesta (the Mexican restaurant) and Snip & Style (the hair salon).
  137: { name: 'Papel Picado', shape: 'model', model: 'papelPicado', facing: true, hidden: true, worldOnly: true, box: [0, 0.7, 0.4, 1, 1, 0.6] },
  138: { name: 'Piñata', shape: 'model', model: 'pinata', hidden: true, worldOnly: true, box: [0.2, 0.25, 0.2, 0.8, 1, 0.8] },
  139: { name: 'Cactus', shape: 'model', model: 'cactusPot', hidden: true, worldOnly: true, box: [0.2, 0, 0.2, 0.8, 0.95, 0.8] },
  140: { name: 'Salon Chair', shape: 'model', model: 'salonChair', facing: true, seat: 0.5, hidden: true, worldOnly: true, box: [0.12, 0, 0.12, 0.88, 0.55, 0.88] },
  // The church (see church.js).
  141: { name: 'Pew', shape: 'model', model: 'pew', facing: true, seat: 0.45, hidden: true, worldOnly: true, box: [0, 0, 0.1, 1, 0.45, 0.9] },
  142: { name: 'Pulpit', shape: 'model', model: 'pulpit', facing: true, hidden: true, worldOnly: true, box: [0.15, 0, 0.15, 0.85, 1.1, 0.85] },
  143: { name: 'Organ', shape: 'model', model: 'organ', facing: true, hidden: true, worldOnly: true, box: [0.02, 0, 0.3, 0.98, 1, 0.98] },
  144: { name: 'Sacrament Table', shape: 'model', model: 'sacramentTable', facing: true, hidden: true, worldOnly: true, box: [0, 0, 0.1, 1, 0.8, 0.9] },
  145: { name: 'Steeple', shape: 'model', model: 'spire', hidden: true, worldOnly: true, box: [0.2, 0, 0.2, 1.8, 1, 1.8] },
  // A slide: place them in a line going down, one step lower each, all facing the way down
  // (with a Ladder up to the top). Right-click it to slide! (Low, so you can walk over it.)
  // A Loop Express ticket machine (see train.js): right-click it to catch the train.
  147: { name: 'Train Stop', shape: 'model', model: 'trainStop', hidden: true, worldOnly: true, box: [0.25, 0, 0.25, 0.75, 1.6, 0.75], light: { color: 0x9ad6ff, power: 0.4, range: 8, always: true, y: 1.4 } },
  // A ride's gate at Fun Land (see funland.js): right-click it to ride.
  148: { name: 'Ride Gate', shape: 'model', model: 'rideGate', facing: true, hidden: true, worldOnly: true, box: [0.1, 0, 0.35, 0.9, 1.3, 0.65] },
  146: { name: 'Slide', shape: 'model', model: 'slide', facing: true, slide: true, box: [0, 0, 0, 1, 0.12, 1] },
  // Stairs: four little steps up a block, rising away from the way they face (walk straight up
  // them). The Loop Express stations have them, and you can build them too.
  149: { name: 'Stairs', shape: 'model', model: 'stairs', facing: true, box: [0, 0, 0, 1, 1, 1], boxes: [[0, 0, 0, 1, 0.25, 1], [0, 0.25, 0, 1, 0.5, 0.75], [0, 0.5, 0, 1, 0.75, 0.5], [0, 0.75, 0, 1, 1, 0.25]] },
  // Your own drawbridge (since v0.72): a row of Drawbridge blocks across a moat or a gap, and a
  // Lever by one end. Right-click the lever: up it swings, standing tall like a wall; again, and
  // down it comes (see drawbridge.js).
  150: { name: 'Drawbridge', tex: 'drawbridge' },
  151: { name: 'Lever', shape: 'model', model: 'lever', facing: true, box: [0.3, 0, 0.3, 0.7, 0.95, 0.7] },
  // Falling water (since v1.1): a see-through sheet of water that flows down, and you can walk
  // right through it (there might be something behind it...).
  152: { name: 'Waterfall', tex: 'water', transparent: true, glossy: true, pass: true, falls: true },
  // Your own gas pump (since v1.43): on your land, by a road. The gas truck fills it (gastrucks.js).
  153: { name: 'Home Gas Pump', shape: 'model', model: 'homePump', facing: true, gasPump: true, homePump: true, price: 120, box: [0.18, 0, 0.25, 0.82, 1, 0.75] },
  // From Tiki Treasures on Paradise Island (since v1.52). isleOnly: they only go down over there.
  154: { name: 'Tiki Statue', shape: 'model', model: 'tikiStatue', facing: true, price: 15, store: 'tiki', isleOnly: true, box: [0.2, 0, 0.2, 0.8, 1, 0.8] },
  155: { name: 'Surfboard', shape: 'model', model: 'surfboard', facing: true, price: 12, store: 'tiki', isleOnly: true, box: [0.28, 0, 0.35, 0.72, 1, 0.65] },
  156: { name: 'Sandcastle', shape: 'model', model: 'sandcastle', price: 8, store: 'tiki', isleOnly: true, box: [0.1, 0, 0.1, 0.9, 0.7, 0.9] },
  157: { name: 'Pink Flamingo', shape: 'model', model: 'flamingo', facing: true, price: 10, store: 'tiki', isleOnly: true, box: [0.3, 0, 0.2, 0.7, 0.95, 0.8] },
  158: { name: 'Treasure Chest', shape: 'model', model: 'treasureChest', facing: true, price: 25, store: 'tiki', isleOnly: true, box: [0.1, 0, 0.2, 0.9, 0.7, 0.8], light: { color: 0xffd54f, power: 0.5, range: 10, always: true, y: 0.6 } },
  159: { name: 'Mini Volcano', shape: 'model', model: 'miniVolcano', price: 35, store: 'tiki', isleOnly: true, box: [0.08, 0, 0.08, 0.92, 0.8, 0.92], light: { color: 0xff6a2a, power: 0.9, range: 20, always: true, flicker: 0.2, y: 0.9 } },
  // The Salt Lake Temple's pale grey stone (since v1.63; see temple.js), in neat courses.
  160: { name: 'Temple Granite', tex: 'temple_granite', hidden: true, worldOnly: true },
  161: { name: 'Granite Steps', shape: 'model', model: 'graniteSteps', facing: true, hidden: true, worldOnly: true, box: [0, 0, 0, 1, 1, 1], boxes: [[0, 0, 0, 1, 0.25, 1], [0, 0.25, 0, 1, 0.5, 0.75], [0, 0.5, 0, 1, 0.75, 0.5], [0, 0.75, 0, 1, 1, 0.25]] },
};
export const isleOnly = v => !!BLOCKS[v & 255]?.isleOnly || !!BLOCKS[Math.floor(v / 65536) & 255]?.isleOnly;
export const HOME_PUMP = 153;
// Crops: how grown (0 seeds .. 3 ripe) and whether they've just been watered.
export const CROP_RIPE = 3, CROP_WET = 4;
export const isCrop = v => !!BLOCKS[v & 255]?.crop;

// Flowers (and sunflowers) only grow in the earth: Grass or Dirt under them (the ground counts),
// never on a floor, a table or the street. (A Flower Pot can go anywhere.) Since v0.76.
export const FLOWER_POT = 67;
const FLOWER_IDS = new Set([27, 116]);
export const isFlower = v => !!v && FLOWER_IDS.has((v % 65536) & 255);
export const isSoil = id => id === 1 || id === 2;
// below: the block id under it (1, Grass, for the plain ground).
export const flowerFits = (v, below) => isSoil(below) && (!Math.floor(v / 65536) || isSoil(Math.floor(v / 65536) & 255));
export const cropStage = v => blockMeta(v) & 3;
export const cropWet = v => (blockMeta(v) & CROP_WET) !== 0;
// Elevator shaft parts (in the meta, above the facing bits).
export const ELEVATOR = 103;
export const LIFT_SHAFT = 0, LIFT_DOOR = 1, LIFT_DOOR_TOP = 2;
export const liftRole = v => (((v >> 8) & 15) >> 2) & 3;

// Furniture that faces you: which quarter turn makes its front (+z in the model) face
// someone looking along `yaw`.
export const facingTowards = yaw => ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4;
export const BED_FOOT = 4;
// Notes for the Music Block: two octaves of the major scale, from middle C.
export const NOTE_NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C²', 'D²', 'E²', 'F²', 'G²', 'A²', 'B²', 'C³', 'D³'];
export const NOTE_FREQS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24, 26].map(s => 261.63 * 2 ** (s / 12));
export const SIGN = 94;
export const SIGN_LENGTH = 60; // letters a sign can hold
export const PICTURES = {
  painting: ['Sunset', 'Mountains', 'Flowers', 'Starry Night'],
  poster: ['Cat', 'Puppy', 'Rocket', 'Dinosaur'],
  office: ['Sales Chart', 'Big Ideas', 'World Map', 'Calendar'],
  sign: ['Wood', 'White', 'Green', 'Blue'],
};

// ---------- The Luxe Store ----------
// Things you buy with coins. Blocks have their price in BLOCKS; these are the other things.
// `got` says where to find it once it's yours. Gear (`gear: true`) is something you wear: you put
// it on and take it off in the 🎒 Gear part of the item menu, instead of holding it.
// What you can have the city builders build (citycrew.js knows how): id → [name, icon, price].
export const CITY_ORDERS = {
  maze: ['Maze', '🌿', 15], wheel: ['Ferris Wheel', '🎡', 30], waterpark: ['Water Park', '🏊', 35], castle: ['Castle', '🏰', 40],
  rocket: ['Rocket', '🚀', 40], dragon: ['Dragon', '🐉', 45], skyscraper: ['Skyscraper', '🏙️', 50],
};
// The stores that are only on Paradise Island (and only sell to you there).
export const ISLE_STORES = ['tiki', 'coconut', 'cityhall'];
export const SHOP_TOOLS = {
  jetpack: { name: 'Jetpack', price: 40, gear: true, about: 'Wear it and hold Space to blast off with rocket flames!', got: 'Put it on in 🎒 Gear (press E, then the 🎉 Fun tab).' },
  trail: { name: 'Rainbow Trail', price: 18, gear: true, about: 'Wear it and leave a trail of rainbow sparkles behind you.', got: 'Put it on in 🎒 Gear (press E, then the 🎉 Fun tab).' },
  showtime: { name: 'Firework Show', price: 30, about: 'One click launches a whole fireworks show around you.', got: "It's in your items now (press E, 🎉 Fun tab)." },
  goldpaint: { name: 'Gold Car Paint', price: 75, about: 'Paint any car, boat or helicopter shiny solid gold!', got: "Gold is a new color in the 🎨 Paint tab: pick it, then paint a car with the Paint Brush." },
  sneakers: { name: 'Super Sneakers', price: 90, gear: true, about: 'Wear them to run super fast and jump super high!', got: 'Put them on in 🎒 Gear (press E, then the 🎉 Fun tab).' },
  // Used up when you claim with it: one flag, one vacation spot.
  // The most expensive thing in the store, and only for Secret Agency agents: two bodyguards who
  // guard your land (home land) and only let in you and the guests on your list.
  bodyguards: { name: 'Bodyguards', price: 300, clearance: true, about: 'Two bodyguards guard your land: nobody gets in but you and the guests on your list! (Agents with Top Secret clearance only.)', got: 'They\'re on duty at your land now! Right-click one of them to choose who\'s allowed in.' },
  // A family who lives on your land (home land): name them and choose how they look.
  family: { name: 'A Family', price: 160, about: 'A family moves into your house! Name them and choose how each of them looks.', got: 'They live on your land now! Right-click one of them to change their names and looks.' },
  // A surprise: something from one of the stores that you don't have yet. (Used up: buy as many as you like.)
  // The Garden Center's watering can: water your seeds so they grow.
  wateringcan: { name: 'Watering Can', price: 5, store: 'garden', about: 'Water your seeds and watch them grow! (The rain waters them too.)', got: "It's in your items now (press E, 🌳 Town tab)." },
  // The Pet Shop: treats (to teach your pet tricks) and hats for your pet.
  treats: { name: 'Pet Treats', price: 4, store: 'pets', about: 'Teach your pet tricks! Hold the treats and right-click your pet.', got: "Hold them (press E, 🎉 Fun tab) and right-click your pet!" },
  pethat_party: { name: 'Pet Party Hat', price: 6, store: 'pets', petHat: 'party', about: 'A party hat for your pet!', got: 'Your pet is wearing it! (Right-click your pet to change hats.)' },
  pethat_bow: { name: 'Pet Bow', price: 6, store: 'pets', petHat: 'bow', about: 'A big pink bow for your pet!', got: 'Your pet is wearing it! (Right-click your pet to change hats.)' },
  pethat_shades: { name: 'Pet Sunglasses', price: 9, store: 'pets', petHat: 'shades', about: 'Super cool sunglasses for your pet!', got: 'Your pet is wearing them! (Right-click your pet to change hats.)' },
  pethat_cape: { name: 'Pet Super Cape', price: 12, store: 'pets', petHat: 'cape', about: 'A super cape: your pet is a superhero!', got: 'Your pet is wearing it! (Right-click your pet to change hats.)' },
  pethat_crown: { name: 'Pet Crown', price: 15, store: 'pets', petHat: 'crown', about: 'A golden crown fit for a royal pet!', got: 'Your pet is wearing it! (Right-click your pet to change hats.)' },
  // The grocery store's food: buy as much as you like (it goes in your lunchbox 🍱; see food.js).
  ...Object.fromEntries(Object.entries(PREMIUM_HATS).map(([style, price]) => [costumeItem(style), { name: OPTION_LABELS[style], price, store: 'costume', hat: style, about: `🎭 A fun costume hat: ${OPTION_LABELS[style]}!`, got: '🎭 On it goes! (Change hats any time: 🎨 Customize.)' }])),
  // Your very own skateboard or BMX bike (Sporty Sam's, at the mall): it rolls out right beside you.
  ride_skateboard: { name: 'Your Own Skateboard', price: 25, store: 'sports', vehicle: 'skateboard', again: true, about: '🛹 A skateboard that\'s all yours (only you can ride it). Ramps: A/D spin, Space flip!', got: '' },
  // Sky High Aircraft, at the airport (since v0.72): your very own helicopter or airplane.
  ride_heli: { name: 'Your Own Helicopter', price: 400, store: 'hangar', vehicle: 'heli', again: true, about: '🚁 A helicopter that\'s all yours (only you can fly it). Jump out up high: your parachute opens! 🪂', got: '' },
  ride_cub: { name: 'Your Own Sky Cub', price: 350, store: 'hangar', vehicle: 'cub', again: true, about: '🛩️ A slow little sightseeing plane, all yours. Easy to fly, lands almost anywhere!', got: '' },
  ride_plane: { name: 'Your Own Airplane', price: 600, store: 'hangar', vehicle: 'plane', again: true, about: '✈️ A propeller plane that\'s all yours (a friend can fly with you).', got: '' },
  ride_jet: { name: 'Your Own Jet', price: 900, store: 'hangar', vehicle: 'jet', again: true, about: '🚀 A super fast jet, all yours. It needs lots of runway!', got: '' },
  // (Since v1.42: the same easy one as on the heliport.)
  ride_chinook: { name: 'Your Own Chinook', price: 800, store: 'hangar', vehicle: 'chinook', again: true, about: '🚁🚁 A giant helicopter, all yours! Easy to fly. Walk inside, and bring your cars and family!', got: '' },
  ride_bmx: { name: 'Your Own BMX Bike', price: 35, store: 'sports', vehicle: 'bmx', again: true, about: '🚲 A BMX bike that\'s all yours (only you can ride it). Hit the ramps!', got: '' },
  ...Object.fromEntries(Object.entries(PREMIUM_HAIR).map(([style, price]) => [hairItem(style), { name: OPTION_LABELS[style], price, store: 'salon', hair: style, about: `✂️ A cool new hairdo: ${OPTION_LABELS[style]}!`, got: '💇 Your new hairdo is on! (Change it any time: 🎨 Customize.)' }])),
  ...Object.fromEntries(Object.entries(FOODS).filter(([, f]) => f.store).map(([id, f]) => [foodItem(id), { name: f.name, price: f.price, store: f.store, again: true, food: id, about: f.boost ? `${{ fast: '🏃💨 Run super fast', high: '🦘 Jump super high', both: '🏃 Run fast and jump high' }[f.boost]} for a minute! (Only on Paradise Island.)` : `${f.icon} Fills you up (+${f.fill}). It goes in your lunchbox 🍱 till you eat it.`, got: '' }])),
  // Clothes, hats, faces and things to wear (since v1.13), from all round town: see WEAR in avatar.js.
  ...Object.fromEntries(Object.entries(WEAR).flatMap(([option, styles]) => Object.entries(styles).map(([style, [price, store, icon]]) => [wearItem(option, style), { name: OPTION_LABELS[style], price, store, wear: [option, style], about: `${icon} ${OPTION_LABELS[style]}! Put it on any time: 🎨 Customize.`, got: `${icon} Put it on any time: 🎨 Customize.` }]))),
  mysterybox: { name: 'Mystery Box', price: 12, again: true, about: 'A surprise from one of the stores: something you don\'t have yet!', got: '' },
  // Blueprints (since v1.19, Architect Archie at the Build Park): hold one and click, and a whole
  // building goes up (shared/toys.js). Yours to keep: build it as often as you like.
  ...Object.fromEntries(Object.entries(BLUEPRINTS).map(([id, [, name, icon, price]]) => [blueprintItem(id), { name: `${name} Blueprint`, price, store: 'blueprints', icon, blueprint: id, about: `${icon} A whole ${name}, again and again!`, got: 'Hold it (press E, 🧰 Tools tab) and click where it should go! 📐' }])),
  vacationflag: { name: 'Vacation Flag', price: 150, about: 'Claim a second piece of land for a vacation home! It stays where you plant it.', got: 'Hold your Land Flag and press X to switch it to vacation land.' },
  // (Since v1.42: your home land can be bigger, a step at a time. How many you have is `land` in
  // your wallet: see landMax in claims.js.)
  moreland: { name: 'More Land', price: 150, icon: '🏡', again: true, about: 'Your home land can be bigger!', got: '' },
  // The City Builders' Office on Paradise Island (since v1.52): what the builders put up next
  // (city: see City.ask in citycrew.js), builders twice as fast for a while, and more island land.
  ...Object.fromEntries(Object.entries(CITY_ORDERS).map(([id, [name, icon, price]]) => [`city_${id}`, { name: `Build a ${name}!`, price, store: 'cityhall', icon, again: true, city: id, about: `${icon} The city builders build it, near you, right now!`, got: '' }])),
  city_turbo: { name: 'Turbo Builders', price: 25, store: 'cityhall', icon: '⚡', again: true, city: 'turbo', about: '⚡ The city builders work twice as fast for 3 minutes!', got: '' },
  isleland: { name: 'More Island Land', price: 120, store: 'cityhall', icon: '🏝️', again: true, about: 'Your island land can be bigger!', got: '' },
  // Superpowers (since v1.19), at Captain Comet's Hero HQ on the town square: big things to save up for.
  teleport: { name: 'Teleport', price: 1000, store: 'heroes', icon: '✨', about: '✨ Click anywhere you can see, and ZAP: you\'re there!', got: "It's in your items (press E, 🎉 Fun tab). Hold it and click where to go! ✨" },
  lightning: { name: 'Lightning Speed', price: 1200, store: 'heroes', icon: '⚡', gear: true, about: '⚡ Run super, SUPER fast, with lightning at your feet!', got: 'Put it on in 🎒 Gear (press E, then the 🎉 Fun tab). ⚡' },
  webshooter: { name: 'Web Shooter', price: 1500, store: 'heroes', icon: '🕸️', about: '🕸️ Click a wall or a roof: zip! Swing across town!', got: "It's in your items (press E, 🎉 Fun tab). Hold it, click up high and hold the button! 🕸️" },
  flightcape: { name: 'Super Flight Cape', price: 2500, store: 'heroes', icon: '🦸', gear: true, about: '🦸 Double-tap Space and FLY! Double-tap again to stop.', got: 'Put it on in 🎒 Gear (press E, then the 🎉 Fun tab), then double-tap Space! 🦸' },
  // (Since v1.35: the big one. Click a spot on the big map and you're there, once a minute.)
  mapwarp: { name: 'Map Warp', price: 3000, store: 'heroes', icon: '🗺️', about: '🗺️✨ Click ANYWHERE on the map, and WHOOSH: you\'re there! (Once a minute.)', got: "It's in your items (press E, 🎉 Fun tab). Hold it and click: the map opens. Click where to go! 🗺️✨" },
};
// Gear you find in the world instead of buying: [name, where you get it].
export const FOUND_GEAR = {
  skis: { name: 'Skis', where: 'Pick up a pair from the rack in the ski lodge, up north.' },
  goggles: { name: 'Night-Vision Goggles', where: 'A gadget from the Secret Agency\'s vault (Top Secret clearance only!).' },
};
// The Paint Brush's gold (once you've bought Gold Car Paint): cars turn shiny gold, blocks gold-colored.
export const GOLD_PAINT = 17;
export const GOLD_HEX = '#d9a21b';
export const SHOP_ABOUT = {
  154: '🗿 Big, grumpy and very old. (Only on Paradise Island.)', 155: '🏄 Surf\'s up! (Only on Paradise Island.)', 156: '🏰 No tide can knock it down. (Only on Paradise Island.)',
  157: '🦩 One leg is enough! (Only on Paradise Island.)', 158: '🏴‍☠️ Full of glowing gold! (Only on Paradise Island.)', 159: '🌋 Bubbling hot lava. (Only on Paradise Island.)',
  82: 'A sparkling block of pure diamond.', 83: 'Sit like royalty (right-click to sit).',
  84: 'A mirror ball that fills the room with party light.', 85: 'For the champion of BuildZone!',
  93: 'Warm, glowing and full of bubbles. Right-click to sit in it.',
  116: 'Tall, sunny and always smiling.', 117: 'A bush full of red roses.', 118: 'A cheeky little gnome for your garden.',
  119: 'For the birds to splash in.', 120: 'A splashing fountain that sparkles.',
  121: 'Squeak! Every bath needs one.', 122: 'A big bouncy beach ball.', 123: 'Beep boop! A friendly little robot.',
  124: 'Choo choo! All aboard!', 125: 'Giddy up! Right-click to ride it.',
  126: 'Dinner time for your pet!', 127: 'A comfy bed for a sleepy pet.', 128: 'A bowl with a goldfish in it.',
  129: 'For cats to climb, scratch and nap on.', 130: 'A cozy house for a dog.',
  153: '⛽ Free gas on your own land! Put it by a road 🛣️ and the gas truck 🚛 fills it up.',
  131: 'Plant them on grass, water them, and pick crunchy carrots!', 132: 'Plant them on grass, water them, and pick sweet strawberries!',
  133: 'Plant them on grass, water them, and grow a giant sunflower!', 134: 'Plant them on grass, water them, and grow a big orange pumpkin!',
};
// The stores (each has its own building and shopkeeper in town). Blocks and things for sale say which
// store has them (`store`); anything that doesn't is at the Luxe Store.
export const STORES = {
  luxe: { name: 'The Luxe Store', icon: '✨', color: '#ffd54f', keeper: 'Penny' },
  // Since v1.19: blueprints (Architect Archie, at the Build Park) and superpowers (Captain Comet,
  // on the town square).
  blueprints: { name: "Archie's Blueprints", icon: '📐', color: '#1e88e5', keeper: 'Archie' },
  heroes: { name: 'Hero HQ', icon: '🦸', color: '#d32f2f', keeper: 'Captain Comet' },
  garden: { name: 'Green Thumb Garden Center', icon: '🌻', color: '#66bb6a', keeper: 'Fern' },
  toys: { name: 'The Toy Box', icon: '🧸', color: '#ff8a65', keeper: 'Mr. Jingles' },
  pets: { name: 'Happy Paws Pet Shop', icon: '🐾', color: '#a1887f', keeper: 'Pip' },
  grocery: { name: 'FreshMart Grocery', icon: '🛒', color: '#43a047', keeper: 'Gus' },
  fiesta: { name: 'Casa Fiesta', icon: '🌮', color: '#ff7043', keeper: 'Luis' },
  funland: { name: "Pete's Snacks", icon: '🍿', color: '#e53935', keeper: 'Pete' },
  salon: { name: 'Snip & Style', icon: '💇', color: '#ec407a', keeper: 'Stella' },
  farm: { name: 'Sunny Acres Farm Stand', icon: '🥚', color: '#8d6e63', keeper: 'June' },
  foodcourt: { name: 'Mall Food Court', icon: '🍔', color: '#ef6c00', keeper: 'Benny' },
  candy: { name: 'The Sweet Spot', icon: '🍬', color: '#ec407a', keeper: 'Coco' },
  costume: { name: 'Costume Corner', icon: '🎭', color: '#7b1fa2', keeper: 'Mimi' },
  sports: { name: 'Sporty Sam\'s', icon: '🛹', color: '#1e88e5', keeper: 'Sam' },
  hangar: { name: 'Sky High Aircraft', icon: '🛩️', color: '#4fc3f7', keeper: 'Ace' },
  cinema: { name: 'Starlight Snacks', icon: '🍿', color: '#b71c1c', keeper: 'Ollie' },
  subway: { name: 'Subway Snacks', icon: '🍙', color: '#1e88e5', keeper: 'Min-ji' },
  threads: { name: 'Trendy Threads', icon: '👗', color: '#ab47bc', keeper: 'Bella' },
  // On Paradise Island (since v1.52: buildMarket in isle.js).
  tiki: { name: 'Tiki Treasures', icon: '🗿', color: '#ff7043', keeper: 'Nalu' },
  coconut: { name: 'The Coconut Hut', icon: '🥥', color: '#26a69a', keeper: 'Lani' },
  cityhall: { name: "City Builders' Office", icon: '🏗️', color: '#ffb300', keeper: 'Mika' },
};
export const storeOf = item => (typeof item === 'number' ? BLOCKS[item]?.store : SHOP_TOOLS[item]?.store) || 'luxe';
// What's for sale, cheapest first: [item, price].
export const SHOP_ITEMS = [
  ...Object.entries(BLOCKS).filter(([, d]) => d.price).map(([id, d]) => [Number(id), d.price]),
  ...Object.entries(SHOP_TOOLS).map(([id, t]) => [id, t.price]),
].sort((a, b) => a[1] - b[1]);
export const isExclusive = v => !!BLOCKS[v & 255]?.price || !!BLOCKS[Math.floor(v / 65536) & 255]?.price;

// Paint colors for the Paint Brush (index 1-15; 0 means "not painted").
export const PAINT_COLORS = [
  null, '#e53935', '#ff7a1a', '#fdd835', '#9ccc3c', '#2e9e4f', '#1fb5a0', '#26c6da', '#5aa9f0',
  '#2f5ec4', '#7e4dd2', '#d23fbf', '#f48fb1', '#f5f5f5', '#8a8f98', '#1d1f24',
];
export const PAINT_NAMES = [
  'Original', 'Red', 'Orange', 'Yellow', 'Lime', 'Green', 'Teal', 'Cyan', 'Sky Blue',
  'Blue', 'Purple', 'Magenta', 'Pink', 'White', 'Gray', 'Black',
];

export const BLOCK_IDS = Object.keys(BLOCKS).map(Number);

export const blockId = v => v & 255;
export const blockMeta = v => (v >> 8) & 15;
export const paintOf = v => (v >> 12) & 15;
export const SPLIT = 65536;
export const itemOf = v => v % SPLIT; // the item in the middle (or the whole block)
export const floorOf = v => Math.floor(v / SPLIT); // the floor or railing under it (0 if none)
export const stack = (item, floor) => item + floor * SPLIT;
export const withPaint = (v, paint) => stack((itemOf(v) & 0x0fff) | (paint << 12), floorOf(v));
export const makeBlock = (id, meta = 0) => id | (meta << 8);
export const shapeOf = v => BLOCKS[v & 255]?.shape || 'cube';

// Solid blocks stop players and cars. Roads, carpets, flowers and hanging lights don't.
export const isSolidBlock = v => {
  if (BLOCKS[v & 255]?.pass) return false;
  const shape = shapeOf(v);
  if (shape === 'model') return !!BLOCKS[v & 255].box;
  return v !== 0 && shape !== 'flat' && shape !== 'plant' && shape !== 'ladder' && shape !== 'rail' && shape !== 'picture';
};
export const isReplaceable = v => {
  const shape = shapeOf(v);
  return shape === 'flat' || shape === 'plant';
};

const BED = 64;
export function isValidBlock(v) {
  if (!Number.isInteger(v) || v < 0 || v >= SPLIT * SPLIT) return false;
  if (v >= SPLIT) {
    // An item standing on a floor or among railings.
    const item = itemOf(v), floor = floorOf(v);
    const shape = shapeOf(item);
    return item > 0 && (shape === 'model' || shape === 'door') && isValidBlock(item) && canHoldItem(floor) && isValidBlock(floor);
  }
  if (v === 0) return true;
  const def = BLOCKS[v & 255];
  if (!def) return false;
  const meta = blockMeta(v);
  if (def.shape === 'door' || def.shape === 'flat') return true;
  if (def.shape === 'rail') return meta > 0;
  if (def.light && (v & 255) !== STREET_LAMP) return meta === 0 || meta === LIGHT_OFF;
  if (def.crop) return meta < 8; // (how grown, and watered)
  if (def.music || def.shape === 'picture') return true; // the note, or which way and which picture
  if (def.facing) return meta < ((v & 255) === BED ? 8 : 4);
  return def.shape === 'ladder' ? meta < 4 : meta === 0;
}

// A road (or parking) line turned the other way round, keeping its paint and anything on it.
export const turnLine = v => {
  const other = BLOCKS[blockId(v)]?.turns;
  return other ? v - blockId(v) + other : v;
};

// Water (boats float on it), even with something standing in it.
export const isWaterBlock = v => blockId(itemOf(v)) === 36 || blockId(floorOf(v)) === 36;
// Water on the ground (just water, nothing standing in it) is deep enough to swim in (since
// v0.73): this many blocks down, to a sandy bottom.
export const WATER_DEPTH = 2;
export const isDeepWaterValue = v => blockId(v) === 36 && !floorOf(v);

// ---------- Light switches ----------
// Lamps can be switched off and on with a right-click (meta bit 1). Street lamps can't:
// they come on by themselves when it gets dark.
export const LIGHT_OFF = 1;
const STREET_LAMP = 46;
export const switchable = v => !!BLOCKS[v & 255]?.light && (v & 255) !== STREET_LAMP && !BLOCKS[v & 255].worldOnly; // (not the Agency's things)
export const lightOff = v => switchable(v) && (blockMeta(v) & LIGHT_OFF) !== 0;
export const toggleLight = v => stack(itemOf(v) ^ (LIGHT_OFF << 8), floorOf(v));

// A door opened or closed (keeping whatever it stands on).
export const setDoorOpen = (v, open) => stack((itemOf(v) & ~(DOOR_OPEN << 8)) | (open ? DOOR_OPEN << 8 : 0), floorOf(v));

// ---------- Painted sides ----------
// Every side of a block can have its own paint color. Paint is kept beside the blocks, by
// spot: "x,y,z" for the block (or the item in the middle), "x,y,z|f" for the floor or
// railing under an item. Each entry is six colors, in the order +x, -x, +y, -y, +z, -z:
// an RGB number (0xrrggbb), or -1 for "not painted".
export const faceIndex = ([nx, ny, nz]) => (nx > 0 ? 0 : nx < 0 ? 1 : ny > 0 ? 2 : ny < 0 ? 3 : nz > 0 ? 4 : nz < 0 ? 5 : 2);
export const validFaces = f => Array.isArray(f) && f.length === 6 && f.every(c => Number.isInteger(c) && c >= -1 && c <= 0xffffff);
export const hexToRgb = hex => parseInt(hex.slice(1), 16);
export const rgbToHex = c => `#${c.toString(16).padStart(6, '0')}`;

// Paint stays when a block changes state (a door opening, a light switching off, a road line
// turning) but not when it becomes a different block.
const paintKind = v => (v ? Math.min(blockId(v), BLOCKS[blockId(v)]?.turns ?? 999) : 0);
// Updates the paint map `paints` when spot k changes from `old` to `v`. A floor keeps its
// paint when something is put on it or taken off it (the paint moves between "k" and "k|f").
export function carryPaint(paints, k, old, v) {
  const f = `${k}|f`;
  const move = (from, to) => {
    const p = paints.get(from);
    paints.delete(from);
    paints.delete(to);
    if (p) paints.set(to, p);
  };
  if (!floorOf(old) && floorOf(v) && paintKind(itemOf(old)) === paintKind(floorOf(v))) return move(k, f);
  if (floorOf(old) && !floorOf(v) && paintKind(floorOf(old)) === paintKind(itemOf(v))) return move(f, k);
  if (paintKind(itemOf(old)) !== paintKind(itemOf(v))) paints.delete(k);
  if (paintKind(floorOf(old)) !== paintKind(floorOf(v))) paints.delete(f);
}

// ---------- Railings ----------
// A railing runs along one or more edges of a cell (meta bits: 1 = -z side, 2 = +x,
// 4 = +z, 8 = -x). It stops you walking (or falling) off that side but not the others.
// Railings can stand in their own cell, or on a flat block like a sidewalk or carpet.
export const RAIL_EDGES = [1, 2, 4, 8];
const RAIL_THICK = 0.12;
export const RAIL_HEIGHT = 1.6; // taller than it looks, so you can't jump over it (jumps reach 1.45)

// (A speed pad's meta is the way it points, not railings.)
const partRails = v => {
  const shape = shapeOf(v);
  return v && (shape === 'rail' || (shape === 'flat' && !BLOCKS[v & 255].facing)) ? blockMeta(v) : 0;
};
export const railMask = v => partRails(itemOf(v)) | partRails(floorOf(v));

// Floors and railings can have an item (a torch, a lamp…) standing in the middle of them.
export const canHoldItem = v => v > 0 && v < SPLIT && (shapeOf(v) === 'flat' || shapeOf(v) === 'rail') && !BLOCKS[v & 255].facing;

// The railing pieces as boxes inside the cell: [x0, y0, z0, x1, y1, z1] from its corner.
export function railBoxes(mask, height = RAIL_HEIGHT) {
  const t = RAIL_THICK, out = [];
  if (mask & 1) out.push([0, 0, 0, 1, height, t]);
  if (mask & 2) out.push([1 - t, 0, 0, 1, height, 1]);
  if (mask & 4) out.push([0, 0, 1 - t, 1, height, 1]);
  if (mask & 8) out.push([0, 0, 0, t, height, 1]);
  return out;
}

// Which edge of a cell is closest to a point (fx, fz from the cell's corner).
export function nearestRailEdge(fx, fz) {
  const d = [fz, 1 - fx, 1 - fz, fx];
  return RAIL_EDGES[d.indexOf(Math.min(...d))];
}

// Little things (lamps and lanterns by the road, flower pots, traffic cones, pumpkins…) don't stop
// vehicles: cars just drive on past them. (People still bump into them.)
const SMALL_PROPS = new Set(Object.entries(BLOCKS).filter(([, d]) => d.shape === 'model' && d.box && d.box[3] - d.box[0] <= 0.65 && d.box[5] - d.box[2] <= 0.65).map(([id]) => Number(id)));
export const isSmallProp = v => SMALL_PROPS.has(itemOf(v) & 255);
// Railings stop cars too.
export const blocksVehicles = v => (isSolidBlock(v) && !isSmallProp(v)) || railMask(v) > 0;

// ---------- Doors ----------
// meta bits: 0-1 facing (quarter turns), 2 open, 3 top half.
export const DOOR_OPEN = 4;
export const DOOR_TOP = 8;
export const toggleDoorValue = v => v ^ (DOOR_OPEN << 8);
export const doorFacingFromYaw = yaw => ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4;

// The door panel as a box inside its cell, relative to the cell's corner.
// hinge: which side (-1 left, +1 right) an open door swings to.
export function doorBox(meta, hinge = -1) {
  const open = meta & DOOR_OPEN;
  // Panel in local space, centred on the cell (x/z from -0.5 to 0.5).
  const [x0, z0, x1, z1] = !open ? [-0.5, -0.09, 0.5, 0.09] : hinge < 0 ? [-0.5, -0.5, -0.32, 0.5] : [0.32, -0.5, 0.5, 0.5];
  const a = (meta & 3) * Math.PI / 2;
  const c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
  const xs = [], zs = [];
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
    xs.push(x * c + z * s);
    zs.push(-x * s + z * c);
  }
  return [Math.min(...xs) + 0.5, 0, Math.min(...zs) + 0.5, Math.max(...xs) + 0.5, 1, Math.max(...zs) + 0.5];
}

// ---------- World ----------

// Playable area (block coordinates, inclusive): 640 x 640 blocks. (It was 448 x 448 before the
// far country came: see farcountry.js.)
export const WORLD = { min: -640, max: 639, maxY: 127 }; // (it was 640 x 640 and 64 high until v0.44)
// The world as it was before that (the far country was made to fit it; the outer lands are beyond).
export const OLD_WORLD = { min: -320, max: 319 };
// North of this line (smaller z) it's the snowy country: the ground is snow.
export const SNOW_LINE = -138;
export const isSnowyAt = (x, z) => z < SNOW_LINE;
// A hole dug in the ground grows its grass back after this long (if nobody is standing in it).
export const HOLE_HEAL = 120;

export const SPAWN = { x: 0.5, y: 0, z: 5.5 };

// One full day + night, in seconds; the first DAY_FRACTION of it is daytime.
export const DAY_LENGTH = 600;
export const DAY_FRACTION = 0.62;
export const isNightTime = time => ((time % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH / DAY_LENGTH >= DAY_FRACTION;

export const blockKey = (x, y, z) => `${x},${y},${z}`;

// Paradise Island (since v1.49): a second bit of land, far out at sea to the east. Nothing joins it
// to the rest of the world: only the airline goes there (airline.js), and the city builders never
// stop building on it (citycrew.js). A square with round corners and a wavy shore, out to
// ISLE.r from its middle. Everything past ISLE_SIDE is the island's side of the world.
export const ISLE = { cx: 1160, cz: 30, r: 160, min: { x: 1000, z: -130 }, size: 320 };
export const ISLE_SIDE = 700;
// How far out a spot is: 1 at the shore, less on land.
export function isleEdge(x, z) {
  const a = (x + 0.5 - ISLE.cx) / 158, b = (z + 0.5 - ISLE.cz) / 158, a2 = a * a, b2 = b * b;
  return a2 * a2 + b2 * b2 + 0.04 * Math.sin(x * 0.07) * Math.cos(z * 0.09);
}
export const onIsle = (x, z) => x >= ISLE.min.x && x < ISLE.min.x + ISLE.size && isleEdge(x, z) < 1;
// Is this column off the edge of the world (and in the sea, if it's near the island)?
export const offMap = (x, z) => (x > ISLE_SIDE ? !onIsle(x, z) : x < WORLD.min || x > WORLD.max || z < WORLD.min || z > WORLD.max);

export function inBounds(x, y, z) {
  return Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(z) && y >= 0 && y <= WORLD.maxY && !offMap(x, z);
}

// Words that don't belong on a sign (or in the chat) in a game for kids (whole words, any capitals). Each letter
// becomes a heart.
const RUDE = ['fuck', 'fucking', 'shit', 'bitch', 'bastard', 'ass', 'asshole', 'dick', 'cock', 'pussy', 'cunt', 'damn', 'crap', 'piss', 'slut', 'whore', 'fag', 'retard', 'nigger', 'nigga', 'sex', 'sexy', 'porn', 'kill yourself', 'kys', 'stupid', 'idiot', 'dumb', 'loser', 'hate you'];
const RUDE_RE = new RegExp(`\\b(${RUDE.map(w => w.replace(/ /g, '\\s+')).join('|')})\\b`, 'gi');

// Text people type (signs and chat), tidied up: no more than `max` letters, no odd invisible
// characters, and no rude words.
export function cleanWords(text, max) {
  return String(text ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g, ' ').replace(/\s+/g, ' ').trim()
    .slice(0, max).replace(RUDE_RE, w => '♥'.repeat(w.replace(/\s/g, '').length));
}

export const cleanSignText = text => cleanWords(text, SIGN_LENGTH);
