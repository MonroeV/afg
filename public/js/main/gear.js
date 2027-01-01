// Gear: things you wear (part of main.js: see SPLIT-PLAN.md).
import { GOGGLES, itemName } from '../items.js';
import { g } from './g.js';

// Things you wear (put on and taken off in the item menu's 🎒 Gear, in the Fun tab).

const GEAR_ON = {
  sneakers: '👟 Super Sneakers on! Super fast running, super high jumps!',
  jetpack: '🚀 Jetpack on! Hold Space to blast off.',
  trail: '🌈 Rainbow Trail on! Run around to leave sparkles.',
  skis: '⛷️ Skis on! They work on snow: point downhill and go!',
  lightning: '⚡ Lightning power on!',
  flightcape: '🦸 Flight Cape on! Press Space twice to fly.',
};
export function gearChanged(item, on) {
  g.hud.toast(on ? GEAR_ON[item] : `🎒 ${itemName(item)} off.`);
  g.saveSettings();
}

// Picked up skis at the lodge's ski rack (or, already having some, put them on or off there).
export function startGear() {
  g.net.on('gear_found', ({ gear, again }) => {
    if (again) return g.hud.toggleGear(gear);
    g.settings.gear[gear] = true;
    g.hud.foundGear.add(gear);
    g.hud.renderGearHud();
    g.sounds.coin();
    g.effects.sparkle(g.player.pos.x, g.player.pos.y + 1, g.player.pos.z, 20);
    g.hud.toast(gear === GOGGLES ? "🥽 Night-vision goggles! They're on: at night, everything glows green and bright. (Take them off in 🎒 Gear, in the 🎉 Fun tab.)"
      : "🎿 You've got skis! They're on: ride the lift and ski down. (They're in 🎒 Gear, in the 🎉 Fun tab.)");
    g.saveSettings();
  });
}
