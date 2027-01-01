// Music blocks: stepping on them, and changing their note (part of main.js: see SPLIT-PLAN.md).
import * as THREE from 'three';
import { BLOCKS, blockId, blockMeta, itemOf, blockKey, NOTE_NAMES, NOTE_FREQS } from '../shared/blocks.js';
import { g } from './g.js';

g.nextNote = 0; // (on g: placing a music block, in main.js, moves these along)
g.musicTipShown = false;
const musicCells = new Map(); // who -> the music block they're standing on

// The instrument comes from the paint on the block: none is a piano, dark is a drum,
// white or gray is a bell, red and orange are video game beeps, yellow and green a flute,
// blue and purple a bell.
function instrumentAt(x, y, z) {
  const faces = g.world.facePaint(blockKey(x, y, z));
  const c = faces ? [faces[2], ...faces].find(f => f >= 0) : undefined;
  if (c === undefined) return 'piano';
  const hsl = new THREE.Color(c).getHSL({});
  if (hsl.l < 0.22) return 'drum';
  if (hsl.s < 0.2) return 'bell';
  if (hsl.h < 0.11 || hsl.h > 0.9) return 'game';
  if (hsl.h < 0.45) return 'flute';
  return 'bell';
}

export function playMusic(x, y, z, volume = 1) {
  const v = g.world.get(x, y, z);
  if (!BLOCKS[blockId(itemOf(v))]?.music) return;
  g.sounds.note(NOTE_FREQS[blockMeta(v)], instrumentAt(x, y, z), volume);
  g.effects.note(x + 0.5, y + 1.3, z + 0.5);
}

// Stepping onto a music block plays its note (anyone's steps, not just yours).
export function stepMusic(id, pos) {
  const x = Math.floor(pos.x), y = Math.floor(pos.y - 0.05), z = Math.floor(pos.z);
  const above = pos.y - (y + 1); // how far above the top of that block our feet are
  const v = above > -0.1 && above < 0.25 ? g.world.get(x, y, z) : 0;
  const key = BLOCKS[blockId(itemOf(v))]?.music ? `${x},${y},${z}` : null;
  if (key === (musicCells.get(id) ?? null)) return;
  musicCells.set(id, key);
  if (key) playMusic(x, y, z, id === g.myId ? 1 : g.loudness(x, y, z, 30));
}

export function changeNote(x, y, z, v) {
  if (!g.canBuildAt(x, z)) return g.notifyLand(x, z);
  const n = (blockMeta(v) + 1) % 16;
  if (g.setBlock(x, y, z, g.withMeta(v, n))) {
    playMusic(x, y, z);
    g.hud.toast(`🎵 ${NOTE_NAMES[n]}`);
  }
}
