// Races (part of main.js, in a file of its own: see SPLIT-PLAN.md).
// Step off a Race Start line and the clock starts; cross a Race Finish line to stop it.
// Works on foot and in cars. The server keeps the best times for each finish line.
import { g, $ } from './g.js';
import { BLOCKS, blockId, itemOf, floorOf } from '../shared/blocks.js';

export const race = { running: false, t0: 0, line: null };

export function updateRace() {
  const now = performance.now();
  const p = g.myCar ? g.myCar.pos : g.player.pos;
  const x = Math.floor(p.x), y = Math.floor(p.y + 0.05), z = Math.floor(p.z);
  const v = g.inGame ? g.world.get(x, y, z) : 0;
  const kind = [itemOf(v), floorOf(v)].map(u => BLOCKS[blockId(u)]?.race).find(Boolean) || null;
  const line = kind ? `${kind}:${x},${y},${z}` : null;
  if (kind === 'start') {
    // On the start line: ready… (the clock starts as you leave it)
    if (!race.running) g.sounds.beep();
    race.running = true;
    race.t0 = now;
  } else if (kind === 'finish' && line !== race.line && race.running) {
    const time = (now - race.t0) / 1000;
    race.running = false;
    g.sounds.claim();
    if (time >= 1) g.net.send({ t: 'race', x, y, z, time });
    g.hud.toast(`🏁 ${time.toFixed(2)} seconds!`);
  }
  if (race.running && kind !== 'start' && race.line?.startsWith('start')) g.sounds.beep(true); // GO!
  race.line = line;
  if (race.running && now - race.t0 > 600000) race.running = false; // gave up?
  const el = $('race');
  el.classList.toggle('hidden', !race.running);
  if (race.running) el.textContent = kind === 'start' ? '🏁 Ready… GO!' : `⏱️ ${((now - race.t0) / 1000).toFixed(2)}`;
}
