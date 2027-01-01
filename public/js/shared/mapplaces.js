// The places on the map (minimap.js; since v0.95 also where passengers wait and want to go: see
// fares.js): key in the room's places → [emoji, name].
// (On the big map, the short name. Secret places aren't here.)
export const MAP_PLACES = {
  plaza: ['⛲', 'Town Square'], store: ['💎', 'Luxe Store'], tower: ['🏢', 'Tower'], pizza: ['🍕', 'Pizza'],
  lodge: ['🎿', 'Ski Lodge'], camp: ['⛺', 'Camp'], quarry: ['⛏️', 'Quarry'], farm: ['🚜', 'Farm'],
  gas1: ['⛽', 'Gas'], gas2: ['⛽', 'Gas'], shop_garden: ['🌻', 'Garden'], shop_toys: ['🧸', 'Toys'],
  shop_pets: ['🐶', 'Pets'], shop_grocery: ['🛒', 'Grocery'], shop_fiesta: ['🪅', 'Fiesta'], shop_salon: ['💇', 'Salon'],
  church: ['⛪', 'Church'], park: ['🌳', 'Park'], funland: ['🎡', 'Funland'], zoo: ['🦁', 'Zoo'],
  firestation: ['🚒', 'Fire Station'], dealer: ['🚗', 'Cars'], raceway: ['🏎️', 'Raceway'], space: ['🚀', 'Space Center'],
  stadium: ['🏟️', 'Stadium'], golf: ['⛳', 'Golf'], skatepark: ['🛹', 'Skatepark'], hospital: ['🏥', 'Hospital'],
  library: ['📚', 'Library'], school: ['🏫', 'School'], mall: ['🛍️', 'Mall'], cinema: ['🎬', 'Cinema'], castle: ['🏰', 'Castle'], temple: ['🏛️', 'Temple'],
  airport: ['✈️', 'Airport'], heliport: ['🚁', 'Heliport'], busdepot: ['🚌', 'Bus Depot'], skytowers: ['🏙️', 'Sky Towers'], weather: ['🌦️', 'Weather'], buildpark: ['🧱', 'Build Park'],
  intlair: ['🛫', 'Flights'], isle_air: ['🏝️', 'Airport'], shop_tiki: ['🗿', 'Tiki'], shop_coconut: ['🥥', 'Coconuts'], shop_cityhall: ['🏗️', 'Builders'],
  maze: ['🌿', 'Hedge Maze'], igloos: ['⛄', 'Igloo Village'], snowfort: ['❄️', 'Snowball Fort'], orchard: ['🍎', 'Orchard'], pool: ['🏊', 'Splash Pool'], mountain: ['⛰️', 'Misty Mountain'],
};
