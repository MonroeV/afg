// The map (since v0.93): a little round map in the corner, north up, with you as an arrow in
// the middle, the town's places as emoji, other players as dots and your own land outlined.
// M (or tapping it) opens the big map of the whole world, with the places' names.
//
// The picture of the world is one pixel per block, the color of the top block of each
// column (lighter the higher it is). It's drawn once when the world loads, then just the
// columns that change, so it costs nothing while you play. The little map is redrawn a few
// times a second from that picture (one drawImage and a few emoji).
//
// Paradise Island (since v1.49) is far out at sea, so it's a map of its own: whichever one you're
// on is what's shown.
import { BLOCKS, WORLD, ISLE, ISLE_SIDE, SNOW_LINE, isleEdge, blockId, itemOf, floorOf, paintOf, PAINT_COLORS } from './shared/blocks.js';
import { nameKey } from './shared/claims.js';
import { MAP_PLACES } from './shared/mapplaces.js';

const SIZE = WORLD.max - WORLD.min + 1;
const SHOW = 112; // blocks across the little map
const EVERY = 1 / 12; // the little map is redrawn this often (seconds)

// (The places on the map, and their emoji and names: shared/mapplaces.js.)
export { MAP_PLACES };

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

// One place's map: its picture (a pixel per block), and what's on it.
function makeArea(x0, z0, size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  return {
    x0, z0, size, canvas, ctx, image: ctx.createImageData(size, size),
    top: new Int8Array(size * size).fill(-1), // the top block's height in each column (-1: none)
    dirty: null, // the part of the picture that changed: [x0, z0, x1, z1]
    pending: new Set(), // columns to look at again
    places: [], view: { x: x0, z: z0, span: size }, // (what the big map shows)
  };
}
const SEA = [64, 164, 206], SAND = [226, 205, 150];

// The average color of a texture (its canvas), as [r, g, b].
function average(image, scratch) {
  const g = scratch.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, 8, 8);
  g.drawImage(image, 0, 0, 8, 8);
  const d = g.getImageData(0, 0, 8, 8).data;
  let r = 0, gr = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    r += d[i];
    gr += d[i + 1];
    b += d[i + 2];
    n++;
  }
  return n ? [r / n, gr / n, b / n] : null;
}

export class Minimap {
  constructor({ world, textures, small, big, bigBox }) {
    this.world = world;
    this.small = small;
    this.big = big;
    this.bigBox = bigBox;
    this.open = false;
    this.timer = 0;
    this.bigTimer = 0;
    this.marks = []; // (jobs: see drawMarks)
    this.route = null; // (a bus route's next bit: [x, z, x, z…])
    this.planes = []; // (the airliners in the sky: airliners.js)
    this.trucks = []; // (the gas trucks, wherever they are: gaspumps.js)
    // The world's picture, and the island's. (a: the one we're on.)
    this.main = makeArea(WORLD.min, WORLD.min, SIZE);
    this.isle = makeArea(ISLE.min.x, ISLE.min.z, ISLE.size);
    this.a = this.main;
    // Each kind of block's color on the map (blocks with no picture, like furniture, are left off:
    // you see what's under them).
    const scratch = document.createElement('canvas');
    scratch.width = scratch.height = 8;
    const byTex = new Map();
    this.colors = [];
    for (const [id, def] of Object.entries(BLOCKS)) {
      if (!def.tex || ['plant', 'ladder', 'picture', 'rail'].includes(def.shape)) continue;
      const name = typeof def.tex === 'string' ? def.tex : def.tex.top;
      if (!byTex.has(name)) byTex.set(name, textures[name]?.map?.image ? average(textures[name].map.image, scratch) : null);
      if (byTex.get(name)) this.colors[Number(id)] = byTex.get(name);
    }
    this.grass = byTex.get('grass_top') || [95, 158, 74];
    this.snow = [232, 238, 245];
    this.paints = PAINT_COLORS.map(c => c && hex(c));
    this.claims = [];
    this.me = '';
    this.bigStatic = document.createElement('canvas'); // (the big map's world and places, drawn again only when they change)
    this.bigStale = true;
  }

  setPlaces(landmarks) {
    // (Little shops last: where it's crowded, the big places get their names written first.)
    const minor = k => /^(gas|shop_)|^(pizza|tower|weather|buildpark|store)$/.test(k);
    const all = (landmarks || []).filter(([k]) => MAP_PLACES[k]).sort(([a], [b]) => minor(a) - minor(b))
      .map(([k, x, z]) => ({ x, z, icon: MAP_PLACES[k][0], name: MAP_PLACES[k][1] }));
    this.main.places = all.filter(p => p.x < ISLE_SIDE);
    this.isle.places = all.filter(p => p.x > ISLE_SIDE);
    // The big map shows the part of the world with places in it (the far edges are just grass).
    let x0 = 0, z0 = 0, x1 = 0, z1 = 0;
    for (const p of this.main.places) {
      x0 = Math.min(x0, p.x);
      z0 = Math.min(z0, p.z);
      x1 = Math.max(x1, p.x);
      z1 = Math.max(z1, p.z);
    }
    const span = Math.min(SIZE, Math.max(x1 - x0, z1 - z0) + 120);
    const clamp = v => Math.max(WORLD.min, Math.min(WORLD.max + 1 - span, Math.round(v - span / 2)));
    this.main.view = { x: clamp((x0 + x1) / 2), z: clamp((z0 + z1) / 2), span };
    this.bigStale = true;
  }

  setClaims(claims, name) {
    this.me = nameKey(name || '');
    this.claims = claims || [];
    this.bigStale = true;
  }

  // The color a block shows on the map, or null for none.
  colorOf(v) {
    const item = itemOf(v), id = blockId(item);
    const c = this.colors[id] || this.colors[blockId(floorOf(v))];
    if (!c) return null;
    const paint = paintOf(this.colors[id] ? item : floorOf(v));
    return (paint && this.paints[paint]) || c;
  }

  // Find a column's top block again, and color its pixel.
  column(a, x, z) {
    const i = (z - a.z0) * a.size + (x - a.x0);
    let y = WORLD.maxY, c = null;
    for (; y >= 0; y--) {
      const v = this.world.get(x, y, z);
      if (v && (c = this.colorOf(v))) break;
    }
    a.top[i] = y;
    this.paint(a, i, x, z, y, c);
  }

  paint(a, i, x, z, y, c) {
    const d = a.image.data, j = i * 4;
    let r, g, b;
    if (c) {
      // (Higher is lighter, so buildings stand out from the roads round them.)
      const k = 0.72 + 0.36 * Math.min(1, (y + 1) / 12);
      [r, g, b] = [c[0] * k, c[1] * k, c[2] * k];
    } else if (a === this.isle && isleEdge(x, z) > 0.76) [r, g, b] = isleEdge(x, z) < 1 ? SAND : SEA;
    else [r, g, b] = a === this.main && z < SNOW_LINE ? this.snow : this.grass;
    d[j] = r;
    d[j + 1] = g;
    d[j + 2] = b;
    d[j + 3] = 255;
    const px = x - a.x0, pz = z - a.z0;
    if (!a.dirty) a.dirty = [px, pz, px, pz];
    else {
      const r0 = a.dirty;
      r0[0] = Math.min(r0[0], px);
      r0[1] = Math.min(r0[1], pz);
      r0[2] = Math.max(r0[2], px);
      r0[3] = Math.max(r0[3], pz);
    }
  }

  // The map somewhere's on (or null: at the bottom of the sea).
  areaAt(x, z) {
    const a = x > ISLE_SIDE ? this.isle : this.main;
    return x >= a.x0 && z >= a.z0 && x < a.x0 + a.size && z < a.z0 + a.size ? a : null;
  }

  // The whole world, when it loads.
  rebuild() {
    const areas = [this.main, this.isle];
    for (const a of areas) {
      a.top.fill(-1);
      a.best = new Int32Array(a.size * a.size); // (the top block's value in each column)
    }
    for (const [k, v] of this.world.blocks) {
      const p = k.indexOf(','), q = k.indexOf(',', p + 1);
      const y = +k.slice(p + 1, q);
      if (y < 0) continue;
      const x = +k.slice(0, p), z = +k.slice(q + 1), a = this.areaAt(x, z);
      if (!a) continue;
      const i = (z - a.z0) * a.size + (x - a.x0);
      if (y > a.top[i] && this.colorOf(v)) {
        a.top[i] = y;
        a.best[i] = v;
      }
    }
    for (const a of areas) {
      const { top, best, size } = a;
      for (let i = 0; i < size * size; i++) {
        const x = (i % size) + a.x0, z = Math.floor(i / size) + a.z0;
        this.paint(a, i, x, z, top[i], top[i] >= 0 ? this.colorOf(best[i]) : null);
      }
      a.best = null;
      a.pending.clear();
      this.flush(a);
    }
  }

  // A block changed (look at its column on the next redraw).
  changed(x, y, z) {
    const a = y >= 0 && this.areaAt(x, z);
    if (a) a.pending.add((z - a.z0) * a.size + (x - a.x0));
  }

  flush(a) {
    let n = 0;
    for (const i of a.pending) {
      this.column(a, (i % a.size) + a.x0, Math.floor(i / a.size) + a.z0);
      a.pending.delete(i);
      if (++n > 600) break; // (lots at once, like a whole house: a bit each time)
    }
    const r = a.dirty;
    if (!r) return;
    a.ctx.putImageData(a.image, 0, 0, r[0], r[1], r[2] - r[0] + 1, r[3] - r[1] + 1);
    a.dirty = null;
    this.bigStale = true;
  }

  // A spot clicked on the big map, as [x, z] in the world (or null: not on the map). (Map Warp.)
  worldAt(clientX, clientY) {
    const r = this.big.getBoundingClientRect(), v = this.a.view;
    const fx = (clientX - r.left) / r.width, fz = (clientY - r.top) / r.height;
    if (!(fx >= 0 && fx <= 1 && fz >= 0 && fz <= 1)) return null;
    return [v.x + fx * v.span, v.z + fz * v.span];
  }

  toggle(on = !this.open) {
    this.open = on;
    this.bigBox.classList.toggle('hidden', !on);
    this.bigTimer = 0;
  }

  // at = where you are, angle = which way you're looking (0 = north, clockwise), others = the other
  // players (a Map of things with a pos).
  update(dt, at, angle, others) {
    this.timer -= dt;
    this.bigTimer -= dt;
    const a = at.x > ISLE_SIDE ? this.isle : this.main;
    if (a !== this.a) {
      this.a = a;
      this.bigStale = true;
    }
    const small = this.timer <= 0, big = this.open && this.bigTimer <= 0;
    if (!small && !big) return;
    if (a.pending.size || a.dirty) this.flush(a);
    if (small) {
      this.timer = EVERY;
      this.drawSmall(at, angle, others);
    }
    if (big) {
      this.bigTimer = 0.25;
      this.drawBig(at, angle, others);
    }
  }

  // Outlines of your own land, in yellow. (x, z) on the map = (ox + x * k, oz + z * k)
  drawClaims(g, ox, oz, k, width) {
    g.strokeStyle = '#ffd54f';
    g.lineWidth = width;
    for (const c of this.claims) {
      if (nameKey(c.owner || '') !== this.me) continue;
      g.strokeRect(ox + c.x0 * k, oz + c.z0 * k, (c.x1 - c.x0 + 1) * k, (c.z1 - c.z0 + 1) * k);
    }
  }

  arrow(g, x, y, angle, s) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.beginPath();
    g.moveTo(0, -s);
    g.lineTo(s * 0.7, s * 0.75);
    g.lineTo(0, s * 0.4);
    g.lineTo(-s * 0.7, s * 0.75);
    g.closePath();
    g.fillStyle = '#ff3b30';
    g.strokeStyle = '#fff';
    g.lineWidth = Math.max(1.5, s * 0.22);
    g.fill();
    g.stroke();
    g.restore();
  }

  // Jobs on the map (since v0.95: 🤒 and 🙋 waiting for a ride, 📍 where to take them):
  // marks = [{ x, z, icon }]. On the small map one that's off the edge sits at the edge, pointing
  // the way.
  drawMarks(g, ox, oz, k, size, W = 0) {
    if (this.route) {
      g.strokeStyle = '#2196f3';
      g.lineWidth = Math.max(2.5, size / 5);
      g.lineJoin = g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i < this.route.length; i += 2) g.lineTo(ox + this.route[i] * k, oz + this.route[i + 1] * k);
      g.stroke();
    }
    if (!this.marks.length && !this.trucks.length && !this.planes.length) return;
    g.font = `${Math.round(size)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    const pulse = 1 + 0.12 * Math.sin(performance.now() / 180);
    for (const list of [this.trucks, this.planes, this.marks]) for (const m of list) {
      let x = ox + m.x * k, y = oz + m.z * k;
      if (W) {
        // (Round map: keep it just inside the circle.)
        const dx = x - W / 2, dy = y - W / 2, d = Math.hypot(dx, dy), r = W / 2 - size * 0.6;
        if (d > r && m.near) continue; // (a gas truck off the edge: not shown)
        if (d > r) [x, y] = [W / 2 + (dx / d) * r, W / 2 + (dy / d) * r];
      }
      g.save();
      g.translate(x, y);
      g.scale(pulse, pulse);
      g.fillText(m.icon, 0, 0);
      g.restore();
    }
  }

  dots(g, list, ox, oz, k, r) {
    g.fillStyle = '#4fc3f7';
    g.strokeStyle = '#fff';
    g.lineWidth = r * 0.5;
    for (const { pos, cloaked } of list.values()) {
      if (cloaked) continue; // (in the Nighthawk, gone invisible)
      g.beginPath();
      g.arc(ox + pos.x * k, oz + pos.z * k, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  }

  drawSmall(at, angle, others) {
    const c = this.small, W = c.width, g = c.getContext('2d'), k = W / SHOW, a = this.a;
    const sx = at.x - a.x0 - SHOW / 2, sz = at.z - a.z0 - SHOW / 2;
    g.imageSmoothingEnabled = false;
    g.fillStyle = a === this.isle ? '#40a4ce' : '#26323a'; // (out at sea)
    g.fillRect(0, 0, W, W);
    g.drawImage(a.canvas, sx, sz, SHOW, SHOW, 0, 0, W, W);
    // (map spot of world (x, z) = ((x - at.x) * k + W/2, ...))
    const ox = W / 2 - at.x * k, oz = W / 2 - at.z * k;
    this.drawClaims(g, ox, oz, k, W / 90);
    g.font = `${Math.round(W / 9)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const reach = SHOW / 2 + 4;
    for (const p of a.places) if (Math.abs(p.x - at.x) < reach && Math.abs(p.z - at.z) < reach) g.fillText(p.icon, ox + p.x * k, oz + p.z * k);
    this.dots(g, others, ox, oz, k, W / 45);
    this.drawMarks(g, ox, oz, k, W / 8, W);
    this.arrow(g, W / 2, W / 2, angle, W / 14);
    // North.
    g.font = `bold ${Math.round(W / 11)}px system-ui, sans-serif`;
    g.lineWidth = W / 40;
    g.strokeStyle = 'rgba(0,0,0,0.7)';
    g.strokeText('N', W / 2, W / 14);
    g.fillStyle = '#fff';
    g.fillText('N', W / 2, W / 14);
  }

  drawBig(at, angle, others) {
    const c = this.big, W = c.width, a = this.a, v = a.view, k = W / v.span, ox = -v.x * k, oz = -v.z * k;
    if (this.bigStale) {
      // The world, your land and the places' emoji and names: drawn once, then just copied.
      this.bigStale = false;
      const s = this.bigStatic;
      if (s.width !== W) s.width = s.height = W;
      const g = s.getContext('2d');
      g.imageSmoothingEnabled = true;
      g.drawImage(a.canvas, v.x - a.x0, v.z - a.z0, v.span, v.span, 0, 0, W, W);
      this.drawClaims(g, ox, oz, k, W / 300);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const big = Math.round(W / 26), small = Math.round(W / 56), named = [];
      g.font = `${big}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      for (const p of a.places) g.fillText(p.icon, ox + p.x * k, oz + p.z * k);
      // The names on top, each only where there's room for it.
      g.font = `bold ${small}px system-ui, sans-serif`;
      g.lineWidth = small / 4;
      g.strokeStyle = 'rgba(0,0,0,0.75)';
      g.fillStyle = '#fff';
      for (const p of a.places) {
        const x = ox + p.x * k, y = oz + p.z * k + big * 0.85;
        if (named.some(([nx, ny]) => Math.abs(nx - x) < small * 6 && Math.abs(ny - y) < small * 1.6)) continue;
        named.push([x, y]);
        g.strokeText(p.name, x, y);
        g.fillText(p.name, x, y);
      }
    }
    const g = c.getContext('2d');
    g.drawImage(this.bigStatic, 0, 0);
    this.dots(g, others, ox, oz, k, W / 160);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    this.drawMarks(g, ox, oz, k, W / 22);
    this.arrow(g, ox + at.x * k, oz + at.z * k, angle, W / 50);
  }
}
