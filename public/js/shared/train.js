// The Loop Express (since v0.51; two tracks and real stations since v0.55; a subway since v1.4):
// a railway all the way round the Outer Loop, under the outside edge of the road.
// There are two tracks side by side: on the inner one the trains go round clockwise (seen from
// above), on the outer one the other way. Four trains run on each track, to a timetable: each
// one slows into every station, stops, opens its doors, waits, shuts them and pulls away again.
// Every player's game works the trains out from the game's clock, so everyone sees the same
// trains in the same places.
//
// The stations are underground rooms (open for everyone: see SUBWAY in underground.js) with
// blocks in: an island platform between the two tracks (level with the trains' floors), posts,
// lights, benches and the station's name, and stairs up to the street. No tickets: walk in
// through the open doors, ride, and walk out at any station you like (see trainui.js). The
// track, its tunnels and the trains are drawn by the game (nothing to knock down); the stations
// only ever go under empty land nobody owns (and then it's theirs).
import { DAY_LENGTH, WORLD, blockId, blockKey, floorOf, itemOf, makeBlock, SIGN, isDeepWaterValue } from './blocks.js';
import { tunnelKey } from './underground.js';
import { RING } from './outerlands.js';
import { FAR_ROADS } from './frontier.js';

// Since v1.4 it's a subway: the trains run in tunnels under the ground (the same way round),
// and the stations are down there too, with stairs down from the street.
export const TRACK_Y = -7.4; // the top of the track (the trains' wheels run on it)
export const FLOOR_Y = 0.4; // a car's floor, above TRACK_Y: level with the platforms (y -7)
export const PLATFORM_Y = -8; // (the platforms' blocks: their tops at y -7)
// (Up on pillars, before v1.4: only for taking the old line down.)
const OLD_TRACK_Y = 12.6, OLD_PLATFORM_Y = 12;
// The tunnels: three blocks wide round each track, from the track bed up to just under the ground.
export const TUBE = { half: 1.5, y0: -8, y1: -1 };
const UP = 7; // (the stairs up from a platform to the street, one block up each)
export const TRAIN_SPEED = 28; // top speed, blocks a second
export const ACCEL = 3; // speeding up and slowing down, blocks a second per second
export const DWELL = 12; // seconds stopped at a station (the doors open for most of it)
export const TRAINS = 4; // on each track
export const CARS = 3, CAR_LENGTH = 7, CAR_GAP = 0.6, CAR_WIDTH = 2.6, CAR_HEIGHT = 2.3;
export const TRAIN_LENGTH = CARS * CAR_LENGTH + (CARS - 1) * CAR_GAP;
export const DOOR_AT = [-1.9, 1.9], DOOR_WIDTH = 1.4; // (each car's doors, both sides: along the car)
export const STOP_BLOCK = 147; // (the old ticket machines: now they tell you when the trains come)
export const STAIRS = 149;
const R = 14; // (how round the corners are)
const APART = 6; // (the two tracks' middles: the platforms fit between them)
const PLATFORM = 26, STEPS = 13; // (a platform's length; its stairs, one block down each)
// The inner track's line round the four sides (a block and a half outside the road's sidewalk).
const N = -RING - 3.5, S = RING + 4.5, W = -RING - 3.5, E = RING + 4.5;

// A track: points a block or so apart all the way round (in the way its trains go), how far
// along each one is, and its length. d: how far out from the inner track's line.
function makeTrack(d, backward) {
  const pts = [], r = R + d, [n, s, w, e] = [N - d, S + d, W - d, E + d];
  const line = (x0, z0, x1, z1) => {
    const k = Math.ceil(Math.hypot(x1 - x0, z1 - z0));
    for (let i = 0; i < k; i++) pts.push([x0 + ((x1 - x0) * i) / k, z0 + ((z1 - z0) * i) / k]);
  };
  const arc = (cx, cz, a0) => {
    const k = Math.ceil((Math.PI / 2) * r);
    for (let i = 0; i < k; i++) {
      const a = a0 + ((Math.PI / 2) * i) / k;
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  };
  line(w + r, n, e - r, n);
  arc(e - r, n + r, -Math.PI / 2);
  line(e, n + r, e, s - r);
  arc(e - r, s - r, 0);
  line(e - r, s, w + r, s);
  arc(w + r, s - r, Math.PI / 2);
  line(w, s - r, w, n + r);
  arc(w + r, n + r, Math.PI);
  if (backward) pts.reverse();
  const at = [0];
  for (let i = 1; i <= pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i % pts.length];
    at.push(at[i - 1] + Math.hypot(bx - ax, bz - az));
  }
  return { pts, at, length: at[pts.length] };
}
// The City Line (since v0.96): from a station in the city out east to the Outer Loop (by the
// East Road station, to change trains), high up beside the road out of town. Two straight tracks
// side by side, one train on each, shuttling back and forth (a cab at each end, so it just
// drives back the other way), half a trip apart: so there's usually one at each end.
export const CITY = { x0: 56, x1: 432, z: -26.5 }; // (the middle between its two tracks)
function makeLine(x0, x1, z, phase) {
  const pts = [];
  for (let x = x0; x <= x1; x++) pts.push([x, z]);
  const at = pts.map(([x]) => x - x0);
  return { pts, at, length: x1 - x0, shuttle: true, trains: 1, phase };
}
// Tracks 0 and 1: the Loop Express, the inner one (clockwise) and the outer one (the other way
// round). Tracks 2 and 3: the City Line.
export const LOOP_TRACKS = [makeTrack(0, false), makeTrack(APART, true)];
export const TRACKS = [...LOOP_TRACKS, makeLine(CITY.x0, CITY.x1, CITY.z - APART / 2, 0), makeLine(CITY.x0, CITY.x1, CITY.z + APART / 2, 0.5)];
export const TRACK = TRACKS[0];
export const trainsOn = track => track.trains ?? TRAINS;
const mod = (a, m) => ((a % m) + m) % m;

// Where along a track (0 to its length) is, and which way it's heading there.
export function trackPoint(s, track = TRACK) {
  const { pts, at, length } = track;
  if (track.shuttle) {
    // (A straight line, there and back: no going round.)
    const k = Math.max(0, Math.min(length, s)), [x0, z0] = pts[0], [x1, z1] = pts.at(-1);
    return { x: x0 + ((x1 - x0) * k) / length, z: z0 + ((z1 - z0) * k) / length, yaw: Math.atan2(-(x1 - x0), -(z1 - z0)) };
  }
  s = mod(s, length);
  let lo = 0, hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (at[mid] <= s) lo = mid;
    else hi = mid - 1;
  }
  const [ax, az] = pts[lo], [bx, bz] = pts[(lo + 1) % pts.length];
  const k = (s - at[lo]) / Math.max(1e-6, at[lo + 1] - at[lo]);
  return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, yaw: Math.atan2(-(bx - ax), -(bz - az)) };
}

// The nearest spot on a track to (x, z): how far along it is.
export function nearestOnTrack(x, z, track = TRACK) {
  const { pts, at } = track;
  let best = 0, bestD = Infinity;
  for (let i = 0; i < pts.length - (track.shuttle ? 1 : 0); i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
    const len2 = (bx - ax) ** 2 + (bz - az) ** 2, k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (len2 || 1)));
    const px = ax + (bx - ax) * k, pz = az + (bz - az) * k, d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < bestD) [best, bestD] = [at[i] + k * Math.sqrt(len2), d];
  }
  return best;
}

export const gameTime = (day, time) => (day || 0) * DAY_LENGTH + (time || 0);
// How far behind the front of its train a car's middle is.
export const carBack = c => c * (CAR_LENGTH + CAR_GAP) + CAR_LENGTH / 2;

// ---------- The timetable ----------

// How long a run of D blocks takes (from standing to standing), and how far along it is after
// τ seconds, and how fast it's going.
function runTime(D) {
  const ta = TRAIN_SPEED / ACCEL, da = (TRAIN_SPEED * ta) / 2;
  return D >= 2 * da ? 2 * ta + (D - 2 * da) / TRAIN_SPEED : 2 * Math.sqrt(D / ACCEL);
}
function runAt(D, T, tau) {
  const ta = TRAIN_SPEED / ACCEL, da = (TRAIN_SPEED * ta) / 2;
  if (D >= 2 * da) {
    if (tau < ta) return [0.5 * ACCEL * tau * tau, ACCEL * tau];
    if (tau < T - ta) return [da + TRAIN_SPEED * (tau - ta), TRAIN_SPEED];
    const r = T - tau;
    return [D - 0.5 * ACCEL * r * r, ACCEL * r];
  }
  if (tau < T / 2) return [0.5 * ACCEL * tau * tau, ACCEL * tau];
  const r = T - tau;
  return [D - 0.5 * ACCEL * r * r, ACCEL * r];
}

// Each track's timetable, from its stations (where each train's front stops): a stop (with its
// doors) and a run to the next, all the way round. { track, legs: [{ t0, s0, D, run, station }], lap }
export function timetables(stations) {
  return TRACKS.map((track, ti) => {
    const stops = (stations || []).filter(st => Number.isFinite(st.s?.[ti])).map(st => ({ s: st.s[ti], id: st.id })).sort((a, b) => a.s - b.s);
    const n = trainsOn(track), phase = track.phase || 0;
    if (track.shuttle) {
      // There and back: stop at one end, run to the other, stop, run back.
      if (stops.length < 2) return { track, legs: [], lap: 1, n: 0, phase };
      const [a, b] = [stops[0], stops.at(-1)], D = b.s - a.s, run = runTime(D);
      return { track, n, phase, lap: 2 * (DWELL + run), legs: [{ t0: 0, s0: a.s, D, run, dir: 1, station: a.id, next: b.id }, { t0: DWELL + run, s0: b.s, D, run, dir: -1, station: b.id, next: a.id }] };
    }
    if (!stops.length) return { track, legs: [], lap: track.length / TRAIN_SPEED, n, phase };
    const legs = [];
    let t = 0;
    stops.forEach((st, i) => {
      const next = stops[(i + 1) % stops.length], D = mod(next.s - st.s, track.length) || track.length, run = runTime(D);
      legs.push({ t0: t, s0: st.s, D, run, dir: 1, station: st.id, next: next.id });
      t += DWELL + run;
    });
    return { track, legs, lap: t, n, phase };
  });
}

// Train k on a track at game time t: its front (how far along), its speed, and (stopped at a
// station) which one, and how open its doors are (0 shut to 1 open).
export function trainAt(table, k, t) {
  const { legs, lap, track } = table, n = table.n || TRAINS;
  if (!legs.length) return track.shuttle ? { s: TRAIN_LENGTH, v: 0, station: null, doors: 0 } : { s: mod(t * TRAIN_SPEED + (k * track.length) / n, track.length), v: TRAIN_SPEED, station: null, doors: 0 };
  const tt = mod(t + (k * lap) / n + (table.phase || 0) * lap, lap);
  let leg = legs[legs.length - 1];
  for (const l of legs) if (l.t0 <= tt) leg = l;
  const tau = tt - leg.t0;
  if (tau < DWELL) {
    // Stopped: the doors slide open, stay open, slide shut; then a moment to go.
    const doors = tau < 1 ? 0 : tau < 2 ? tau - 1 : tau < DWELL - 3 ? 1 : tau < DWELL - 2 ? DWELL - 2 - tau : 0;
    return { s: leg.s0, v: 0, station: leg.station, doors, wait: DWELL - tau, next: leg.next };
  }
  const [d, v] = runAt(leg.D, leg.run, tau - DWELL);
  return { s: track.shuttle ? leg.s0 + leg.dir * d : mod(leg.s0 + d, track.length), v, station: null, doors: 0, next: leg.next };
}

// When the next train on a track stops at a station (seconds from now), if one ever does.
export function nextTrain(table, stationId, t) {
  const leg = table.legs.find(l => l.station === stationId);
  if (!leg) return null;
  let best = Infinity;
  const n = table.n || TRAINS;
  for (let k = 0; k < n; k++) {
    const tt = mod(t + (k * table.lap) / n + (table.phase || 0) * table.lap, table.lap), d = mod(leg.t0 - tt, table.lap);
    best = Math.min(best, d > table.lap - DWELL + 2 ? 0 : d); // (one there now, doors still open: 0)
  }
  return best;
}

// ---------- The stations ----------

// Where they go: by the places out on the Outer Loop, and where the roads from town come out
// to it. (Places close together share a station.)
const STOP_PLACES = [
  ['shop_grocery', '🛒', 'FreshMart'], ['shop_fiesta', '🌮', 'Casa Fiesta'], ['shop_salon', '💇', 'Snip & Style'],
  ['church', '⛪', 'Church'], ['airport', '✈️', 'Airport'], ['skytowers', '🏙️', 'Sky Tower'], ['park', '🤝', 'Friendship Park'],
  ['funland', '🎢', 'Fun Land'], ['zoo', '🦁', 'Zoo'], ['firestation', '🚒', 'Fire Station'], ['dealer', '🚗', 'BuildZone Motors'], ['farm', '🐄', 'Sunny Acres Farm'], ['raceway', '🏎️', 'Thunder Raceway'], ['space', '🚀', 'Space Center'], ['stadium', '⚽', 'Stadium'], ['golf', '⛳', 'Mini Golf'], ['skatepark', '🛹', 'Skate Park'], ['hospital', '🏥', 'Hospital'], ['school', '🏫', 'School'], ['mall', '🛍️', 'Mall'], ['cinema', '🎬', 'Cinema'], ['castle', '🏰', 'Castle'],
];
const ROAD_STOPS = [[-RING, FAR_ROADS.west, '🏘️', 'West Road'], [RING, -60, '🏘️', 'East Road'], [-100, -RING, '🏘️', 'North Road']];
const MERGE = 60;
export function trainStops(places) {
  const stops = [];
  const add = (x, z, icon, name) => {
    const s = nearestOnTrack(x, z), near = stops.find(o => Math.abs(o.s - s) < MERGE || TRACK.length - Math.abs(o.s - s) < MERGE);
    if (near) {
      if (!near.icon.includes(icon)) near.icon += icon;
      near.name += ` · ${name}`;
      return;
    }
    stops.push({ s, icon, name });
  };
  for (const [key, icon, name] of STOP_PLACES) if (places?.[key] && Number.isFinite(places[key].x)) add(places[key].x, places[key].z, icon, name);
  for (const [x, z, icon, name] of ROAD_STOPS) add(x, z, icon, name);
  return stops.sort((a, b) => a.s - b.s);
}

// The stations: one by each stop (under empty land nobody owns, along a straight bit of the
// track as near the stop as there's room). Safe to run again: stations already built stay
// (`old`), and new places get stations too. Returns the stations, their signs, and their land.
// canUse(x, z): free land up top (for the stairs); under(x, z): land nobody owns, to dig under
// (a road's fine); dug(x, y, z): is that underground cell dug out already (a secret tunnel)?
export function buildTrainLine({ get, set, canUse, under = canUse, places, old = [], dug = () => false }) {
  const fits = stationFits(get, canUse, under, dug);
  const all = (Array.isArray(old) ? old : []).filter(st => Number.isFinite(st?.x)).map(st => ({ ...st }));
  const city = all.filter(st => st.line === 'city'), stations = all.filter(st => st.line !== 'city'); // (the City Line's own: kept as they are)
  const signs = [], claims = [];
  let nextId = all.reduce((m, st) => Math.max(m, st.id + 1), 0);
  const renamed = new Set();
  const make = (st, icon, name, line) => {
    const made = { ...st, id: nextId++, icon, name, under: true, ...(line ? { line } : {}) };
    buildStation(made, set, signs, `🚇 ${icon} ${name}`);
    claims.push(stationClaim(made));
    return made;
  };
  for (const stop of trainStops(places)) {
    // (Already a station by this stop? Then that's it, with its name brought up to date.)
    const have = stations.find(st => Math.abs(mod(st.sc - stop.s + TRACK.length / 2, TRACK.length) - TRACK.length / 2) < MERGE + 30);
    if (have) {
      // (Two stops sharing a station this time round: it gets both their names.)
      const both = renamed.has(have) && !have.name.includes(stop.name);
      const icon = both ? have.icon + (have.icon.includes(stop.icon) ? '' : stop.icon) : stop.icon, name = both ? `${have.name} · ${stop.name}` : stop.name;
      renamed.add(have);
      if (have.name !== name) {
        Object.assign(have, { icon, name });
        for (const [x, y, z] of have.signs || []) signs.push([x, y, z, `${have.under ? '🚇' : '🚉'} ${have.icon} ${name}`]);
      }
      continue;
    }
    const st = findStation(stop, stations, fits);
    if (!st) continue;
    const made = make(st, stop.icon, stop.name);
    stations.push(made);
    renamed.add(made); // (named this time round: another stop sharing it adds its name)
  }
  // The City Line: its two stations (one in the city, one out by the Loop), once there's room
  // for both.
  if (!city.length) {
    const a = findLineStation(1, fits), b = a && findLineStation(-1, fits, a);
    if (a && b) for (const [st, icon, name] of [[a, '🏙️', 'City'], [b, '🔁', 'Outer Loop']]) city.push(make(st, icon, name, 'city'));
  }
  return { stations: [...stations.sort((a, b) => a.sc - b.sc), ...city], signs, claims };
}
const pillarBlock = y => (y % 4 === 3 ? 12 : 13);

// A station's land: its room underground and its stairs (nobody builds or digs there).
export function stationClaim(st) {
  const { rect } = layout(st);
  return { owner: 'Subway', key: `subway${st.id}`, x0: rect[0], z0: rect[1], x1: rect[2], z1: rect[3], createdAt: 0, permanent: true };
}

// The part of a City Line track its trains use (since v0.98): from the back of a train at the
// first station to the front of one at the last, [from, to] along it. The rest isn't built (no
// track), so it doesn't stick out past the stations. null: no stations.
export function lineRange(stations, ti) {
  const ss = (stations || []).map(st => st.s?.[ti]).filter(Number.isFinite);
  if (!ss.length) return null;
  return [Math.max(0, Math.min(...ss) - TRAIN_LENGTH - 1), Math.min(TRACKS[ti].length, Math.max(...ss) + 1)];
}

// ---------- The stations underground ----------
// Across the track (c, from `across`): the inner track's three columns, the platform's three
// (between the tracks), the outer track's three. Along it (a): the platform (PLATFORM long),
// two more each end, and the stairs up from one end (UP of them, in the platform's columns: the
// last one in the ground layer itself, so its top is the street).

export function layout(st) {
  const { ax, a0, across, end } = st;
  const cell = (a, c) => (ax ? [a, c] : [c, a]);
  const room = [a0 - 2, a0 + PLATFORM + 1]; // (along: the room's ends)
  const stairA = d => (end > 0 ? a0 + PLATFORM + d : a0 - 1 - d); // (d: 0 at the bottom, UP at the street)
  const tracks = [across - 3, across - 2, across - 1, across + 3, across + 4, across + 5], island = [across, across + 1, across + 2];
  // (The land: the room, the stairs and the wall round them up top.)
  const as = [room[0], room[1], stairA(UP), stairA(-1)], cs = [across - 3, across + 5];
  const xs = [], zs = [];
  for (const a of as) for (const c of cs) {
    const [x, z] = cell(a, c);
    xs.push(x);
    zs.push(z);
  }
  return { cell, room, stairA, tracks, island, rect: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
}

// Every open cell of a station underground (add(x, y, z)), and the cells where its tunnels
// carry on out of it (portal(x, y, z): solid, but not drawn as a wall: the tunnels are there).
export function stationCells(st, add, portal = () => {}) {
  const { cell, room, stairA, tracks, island } = layout(st);
  const stairs = new Set();
  for (let d = 0; d < UP; d++) stairs.add(stairA(d));
  for (let a = room[0]; a <= room[1]; a++) {
    for (const c of tracks) {
      const [x, z] = cell(a, c);
      for (let y = PLATFORM_Y; y <= -2; y++) add(x, y, z);
    }
    if (stairs.has(a)) continue;
    const platform = a >= st.a0 && a < st.a0 + PLATFORM;
    for (const c of island) {
      const [x, z] = cell(a, c);
      for (let y = platform ? PLATFORM_Y : PLATFORM_Y + 1; y <= -2; y++) add(x, y, z);
    }
  }
  for (let d = 0; d < UP; d++)
    for (const c of island) {
      const [x, z] = cell(stairA(d), c);
      for (let y = PLATFORM_Y + 1 + d; y <= -1; y++) add(x, y, z);
    }
  for (const a of [room[0] - 1, room[1] + 1])
    for (const c of tracks) {
      const [x, z] = cell(a, c);
      for (let y = PLATFORM_Y; y <= -2; y++) portal(x, y, z);
    }
}

// All the stations' open cells and portals ("x,y,z"), for SUBWAY (underground.js).
export function subwayCells(stations) {
  const cells = new Set(), portals = new Set();
  for (const st of stations || []) {
    if (!st?.under || !Number.isFinite(st.a0)) continue;
    stationCells(st, (x, y, z) => cells.add(tunnelKey(x, y, z)), (x, y, z) => portals.add(tunnelKey(x, y, z)));
  }
  return { cells, portals };
}

// Along each track, the bits inside the stations' rooms: no tunnel drawn there ([from, to]
// along the track, for trainui.js).
export function stationSpans(stations, ti) {
  const track = TRACKS[ti], out = [];
  for (const st of stations || []) {
    if (!st?.under || !Number.isFinite(st.s?.[ti])) continue;
    const { room } = layout(st), mid = st.across + 1.5;
    const ends = [room[0], room[1] + 1].map(a => (st.ax ? nearestOnTrack(a, mid, track) : nearestOnTrack(mid, a, track)));
    const [lo, hi] = ends[0] < ends[1] ? ends : [ends[1], ends[0]];
    if (!track.shuttle && hi - lo > track.length / 2) out.push([hi, track.length], [0, lo]); // (right over the start of the loop)
    else out.push([lo, hi]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

// Can a station go here? Its room and stairs under empty land nobody owns (nothing built
// underground, no secret tunnels, no deep water over it), and up top, room round the top of the
// stairs.
function stationFits(get, canUse, under, dug) {
  return st => {
    const { cell, room, stairA, island } = layout(st);
    for (let a = Math.min(room[0], stairA(UP)) - 1; a <= Math.max(room[1], stairA(UP)) + 1; a++)
      for (let c = st.across - 4; c <= st.across + 6; c++) {
        const [x, z] = cell(a, c);
        if (!under(x, z) || isDeepWaterValue(get(x, 0, z))) return false;
        for (let y = PLATFORM_Y - 1; y <= -1; y++) if (get(x, y, z) || dug(x, y, z)) return false;
      }
    // (The stairs come up through the street: nothing in the way there, or round them.)
    for (let d = -1; d <= UP + 1; d++)
      for (const c of [island[0] - 1, ...island, island[2] + 1]) {
        const [x, z] = cell(stairA(d), c);
        if (!canUse(x, z)) return false;
        for (let y = 0; y <= 2; y++) if (get(x, y, z)) return false;
      }
    return true;
  };
}

// A City Line station: from the city end (from = 1) or the Loop end (-1), the first spot along
// it with room.
function findLineStation(from, fits, other) {
  const [t2, t3] = TRACKS.slice(LOOP_TRACKS.length), half = Math.ceil(TRAIN_LENGTH / 2) + 1;
  const cz = CITY.z, across = Math.floor(cz - 1.5);
  for (let i = 0; i < 160; i++) {
    const cx = from > 0 ? CITY.x0 + half + i : CITY.x1 - half - i, a0 = cx - PLATFORM / 2;
    if (other && Math.abs(other.x - cx) < 120) return null; // (the two ends: well apart)
    for (const end of [-from, from]) {
      const st = { x: cx, z: cz, sc: -1, ax: 1, az: 0, ox: 0, oz: 1, a0, across, end };
      if (!fits(st)) continue;
      const s = [];
      for (const [k, track] of [[2, t2], [3, t3]]) s[k] = Math.min(track.length, nearestOnTrack(cx, cz, track) + TRAIN_LENGTH / 2);
      return { ...st, s };
    }
  }
  return null;
}

// Somewhere for a station near a stop: a straight bit of track where it fits, not too near
// another station.
function findStation(stop, stations, fits) {
  for (let i = 0; i <= 40; i++) {
    const shift = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 4, sc = mod(stop.s + shift, TRACK.length);
    const p = trackPoint(sc), yaw = p.yaw;
    // (A straight bit: the same way all along, platform, stairs and all.)
    const reach = PLATFORM / 2 + UP + 6;
    if ([-reach, -reach / 2, reach / 2, reach].some(d => Math.abs(Math.sin(trackPoint(sc + d).yaw - yaw)) > 1e-3 || Math.abs(Math.cos(trackPoint(sc + d).yaw - yaw) - 1) > 1e-3)) continue;
    if (stations.some(o => Math.abs(mod(o.sc - sc + TRACK.length / 2, TRACK.length) - TRACK.length / 2) < PLATFORM + 2 * UP + 12)) continue;
    // The axes: along the track (ax, az), and out across it (ox, oz: away from the middle of the
    // world, toward the outer track).
    const ax = Math.round(-Math.sin(yaw)), az = Math.round(-Math.cos(yaw));
    const ox = Math.abs(p.x) > Math.abs(p.z) ? Math.sign(p.x) : 0, oz = ox ? 0 : Math.sign(p.z);
    // The platform's middle (between the tracks): 3 across, PLATFORM along.
    const mx = p.x + ox * (APART / 2), mz = p.z + oz * (APART / 2);
    const along = ax ? Math.round(mx) : Math.round(mz), across = Math.floor((ox ? mx : mz) - 1.5);
    const a0 = along - PLATFORM / 2;
    const [cx, cz] = ax ? [along, across + 1.5] : [across + 1.5, along];
    for (const end of [1, -1]) {
      const st = { x: cx, z: cz, ax, az, ox, oz, a0, across, end };
      if (!fits(st)) continue;
      // Where each track's trains stop: their middles beside the middle of the platform.
      const s = LOOP_TRACKS.map(track => mod(nearestOnTrack(cx, cz, track) + TRAIN_LENGTH / 2, track.length));
      return { ...st, sc: nearestOnTrack(cx, cz), s };
    }
  }
  return null;
}

// The blocks of a station underground: the platform (stone, yellow edges: mind the gap!), posts,
// lights, benches, its name, the stairs; and up top, a low wall round the top of the stairs,
// lanterns, and its name again.
export function buildStation(st, set, signs, text) {
  const { cell, stairA, island } = layout(st);
  const { a0 } = st, mid = island[1];
  const faceDir = (dx, dz) => (dz > 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3);
  const B = { stone: 3, white: 12, yellow: 16, lamp: 41, chair: 60, lantern: 45, tiles: 20 };
  const P = PLATFORM_Y;
  const put = (a, y, c, v) => {
    const [x, z] = cell(a, c);
    set(x, y, z, v);
  };
  const first = signs.length;
  for (let a = a0; a < a0 + PLATFORM; a++) for (const c of island) put(a, P, c, c === mid ? B.stone : B.yellow);
  // Posts down the middle (up to the ceiling), lights hanging between, benches facing each track.
  for (const a of [a0 + 1, a0 + 9, a0 + 16, a0 + PLATFORM - 2]) for (let y = P + 1; y <= -2; y++) put(a, y, mid, B.white);
  for (const a of [a0 + 5, a0 + 13, a0 + 20]) put(a, -2, mid, B.lamp);
  for (const a of [a0 + 3, a0 + 12, a0 + 22]) for (const c of [island[0], island[2]]) put(a, -2, c, B.lamp);
  const [ix, iz] = [-st.ox, -st.oz];
  for (const [a, out] of [[a0 + 4, 1], [a0 + 6, -1], [a0 + 19, 1], [a0 + 21, -1]]) put(a, P + 1, mid, makeBlock(B.chair, out > 0 ? faceDir(st.ox, st.oz) : faceDir(ix, iz)));
  // The station's name on the middle post (one each way).
  for (const [a, out] of [[a0 + 8, -1], [a0 + 10, 1]]) {
    const [x, z] = cell(a, mid);
    set(x, P + 3, z, makeBlock(SIGN, out > 0 ? faceDir(st.ox, st.oz) : faceDir(ix, iz)));
    signs.push([x, P + 3, z, text]);
  }
  // The stairs up (three wide; down toward the platform).
  const dir = st.ax ? [1, 0] : [0, 1], down = st.end > 0 ? [-dir[0], -dir[1]] : dir;
  for (let d = 0; d < UP; d++) for (const c of island) put(stairA(d), P + 1 + d, c, makeBlock(STAIRS, faceDir(...down)));
  // Up top: a low wall round the stairwell, lanterns at the top, and the name over the far end.
  for (let d = -1; d < UP; d++) for (const c of [island[0] - 1, island[2] + 1]) put(stairA(d), 0, c, B.white);
  for (const c of island) put(stairA(-1), 0, c, B.white);
  for (const c of [island[0] - 1, island[2] + 1]) put(stairA(UP), 0, c, B.lantern);
  const [sx, sz] = cell(stairA(-1), mid);
  set(sx, 1, sz, makeBlock(SIGN, faceDir(-down[0], -down[1])));
  signs.push([sx, 1, sz, text]);
  st.signs = signs.slice(first).map(([x, y, z]) => [x, y, z]);
}

// ---------- Snack stands (since v1.11) ----------

// Two stations have a little snack stand at the quiet end of the platform (away from the stairs),
// like the kiosks in Seoul's subway: a counter across the platform, an awning, and someone behind
// it (npcs.js: Min-ji and Jay). Drawn by subwayfun.js (nothing underground is a block). Which
// two: the one nearest the town square, and the one halfway down the list from it.
export const STALLS = ['subway_snacks', 'subway_snacks2'];

export function stallStations(stations) {
  const list = (Array.isArray(stations) ? stations : []).filter(st => st?.under && Number.isFinite(st.a0)).slice().sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z) || a.id - b.id);
  return list.length ? [list[0], list[Math.floor(list.length / 2)]].filter((st, i, all) => all.indexOf(st) === i) : [];
}

// A stand: back (where the seller stands) and front (the counter), along the platform; out: the
// way it faces, toward the platform.
export function stallAt(st) {
  const { cell, island } = layout(st);
  const s = st.end > 0 ? 1 : -1, back = s > 0 ? st.a0 - 2 : st.a0 + PLATFORM + 1, front = back + s;
  return { cell, island, back, front, out: st.ax ? [s, 0] : [0, s] };
}

// Where each seller stands (npcs.js).
export function stallPlaces(stations) {
  const places = {};
  stallStations(stations).forEach((st, i) => {
    const { cell, island, back, out } = stallAt(st);
    const [bx, bz] = cell(back, island[1]);
    places[STALLS[i]] = { x: bx + 0.5, y: PLATFORM_Y + 1, z: bz + 0.5, face: Math.atan2(-out[0], -out[1]), area: [bx, bz, bx, bz] }; // (between the fridge and the shelves)
  });
  return places;
}

// ---------- The old line, up on pillars (before v1.4) ----------

// What an old station's blocks were (from where it was), each [x, y, z, block]. (Its platform's
// middle was concrete before v0.55's fix: `alt`.)
function elevatedBlocks(st) {
  const out = [], { ax, a0, across, end } = st;
  const cell = (a, c) => (ax ? [a, c] : [c, a]);
  const faceDir = (dx, dz) => (dz > 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3);
  const B = { concrete: 13, stone: 3, white: 12, yellow: 16, lamp: 41, chair: 60, lantern: 45 };
  const P = OLD_PLATFORM_Y, mid = across + 1;
  const set = (x, y, z, v, alt) => out.push([x, y, z, v, alt]);
  for (let a = a0; a < a0 + PLATFORM; a++)
    for (let c = across; c < across + 3; c++) {
      const [x, z] = cell(a, c);
      set(x, P, z, c === mid ? B.stone : B.yellow, c === mid ? B.concrete : undefined);
      set(x, P + 4, z, B.white);
    }
  for (const a of [a0 + 1, a0 + 9, a0 + 16, a0 + PLATFORM - 2]) {
    const [x, z] = cell(a, mid);
    for (let y = P + 1; y < P + 4; y++) set(x, y, z, B.concrete);
  }
  for (const a of [a0 + 5, a0 + 13, a0 + 20]) {
    const [x, z] = cell(a, mid);
    set(x, P + 3, z, B.lamp);
  }
  const [ix, iz] = [-st.ox, -st.oz];
  for (const [a, out2] of [[a0 + 4, 1], [a0 + 6, -1], [a0 + 19, 1], [a0 + 21, -1]]) {
    const [x, z] = cell(a, mid);
    set(x, P + 1, z, makeBlock(B.chair, out2 > 0 ? faceDir(st.ox, st.oz) : faceDir(ix, iz)));
  }
  for (const [a, out2] of [[a0 + 12, -1], [a0 + 13, 1]]) {
    const [x, z] = cell(a, mid);
    set(x, P + 3, z, makeBlock(SIGN, out2 > 0 ? faceDir(st.ox, st.oz) : faceDir(ix, iz)));
  }
  const down = end > 0 ? [st.ax, st.az] : [-st.ax, -st.az];
  for (let d = 0; d < STEPS; d++)
    for (let c = across; c < across + 3; c++) {
      const a = end > 0 ? a0 + PLATFORM + d : a0 - 1 - d, [x, z] = cell(a, c), y = P - d;
      set(x, y, z, makeBlock(STAIRS, faceDir(...down)));
      for (let yy = 0; yy < y; yy++) set(x, yy, z, B.concrete);
    }
  const foot = end > 0 ? a0 + PLATFORM + STEPS : a0 - 1 - STEPS;
  for (const c of [across - 1, across + 3]) {
    const [x, z] = cell(foot, c);
    set(x, 0, z, B.lantern);
  }
  return out;
}

// Where the old pillars stood: under the Loop's tracks every 24 blocks along the straight
// parts, and under the City Line's (as v0.98 left them).
function oldPillars(stations) {
  const out = [];
  for (const track of LOOP_TRACKS)
    for (let s = 0; s < track.length; s += 24) {
      const p = trackPoint(s, track);
      if (Math.abs(Math.abs(p.x) - Math.abs(p.z)) < R * 2 + 20) continue;
      out.push([Math.floor(p.x), Math.floor(p.z)]);
    }
  const city = (stations || []).filter(st => st.line === 'city' && !st.under);
  if (city.length >= 2) for (let ti = LOOP_TRACKS.length; ti < TRACKS.length; ti++) out.push(...linePillars(ti, city));
  return out;
}

// v1.4: the old line comes down: the old stations (those not underground) and the pillars. Just
// our own blocks, exactly as we put them, on land nobody owns (anything anyone's changed or put
// there stays). Returns how many blocks came down, and the old stations' sign spots.
export function takeDownElevated({ get, remove, canUse, stations }) {
  let gone = 0;
  const signs = [];
  for (const st of stations || []) {
    if (st.under || !Number.isFinite(st.a0)) continue;
    for (const [x, y, z, v, alt] of elevatedBlocks(st)) {
      if (!canUse(x, z)) continue;
      const have = get(x, y, z);
      if (have !== v && (alt === undefined || have !== alt)) continue;
      remove(x, y, z);
      gone++;
    }
    for (const [x, y, z] of st.signs || []) if (!get(x, y, z)) signs.push([x, y, z]);
  }
  for (const [x, z] of oldPillars(stations)) {
    if (!canUse(x, z) || get(x, Math.floor(OLD_TRACK_Y), z)) continue;
    let ours = true;
    for (let y = 0; y < Math.floor(OLD_TRACK_Y) && ours; y++) ours = get(x, y, z) === pillarBlock(y);
    if (!ours) continue;
    for (let y = 0; y < Math.floor(OLD_TRACK_Y); y++) remove(x, y, z);
    gone++;
  }
  return { gone, signs };
}

// The strip of ground the old stations stood over, between the tracks: "x,z" -> true for its middle,
// false for its edges. (Only the straight parts: that's where stations go.)
function oldStrip() {
  const strip = new Map(), add = (ax, a, across) => {
    for (let c = 0; c < 3; c++) strip.set(ax ? `${a},${across + c}` : `${across + c},${a}`, c === 1);
  };
  for (let s = 0; s < TRACK.length; s++) {
    const p = trackPoint(s), ax = Math.abs(Math.sin(p.yaw)) > 0.999;
    if (!ax && Math.abs(Math.cos(p.yaw)) < 0.999) continue;
    add(ax, Math.floor(ax ? p.x : p.z), Math.floor((ax ? p.z + Math.sign(p.z) * APART / 2 : p.x + Math.sign(p.x) * APART / 2) - 1.5));
  }
  for (let x = CITY.x0; x < CITY.x1; x++) add(true, x, Math.floor(CITY.z - 1.5));
  return strip;
}

// v1.51: bits of the old line that takeDownElevated left standing (it kept 5 blocks clear of every
// parked vehicle, so a car by the stairs saved a piece of them), and anything else on the stations'
// own land that doesn't belong there. Two parts:
//   - where the old stations and pillars stood: only blocks of ours, at the heights we put them;
//   - on a station's land: everything but the station itself, the street over it (paving, lamps,
//     whatever the world was made with) and part of a big build that reaches in from next door.
// land(x, z): 'free' (nobody's), 'subway' (a station's) or null (anyone else's: never touched).
// town(k, v): did the world maker put this here? mine(k): did a player (as far as we know)?
// Returns how many blocks went.
export function tidyStations({ world, get, set, remove, land, town, mine, stations }) {
  const ST = (stations || []).filter(st => st?.under && Number.isFinite(st.a0)), own = new Map();
  for (const st of ST) buildStation({ ...st }, (x, y, z, v) => own.set(blockKey(x, y, z), v), [], '');
  const P = OLD_PLATFORM_Y, id = v => (v ? blockId(itemOf(v)) : 0), gone = new Set();
  const drop = (x, y, z) => {
    const k = blockKey(x, y, z);
    if (gone.has(k) || own.has(k)) return;
    gone.add(k);
    remove(x, y, z);
  };
  // The old stations: their stairs (with the concrete under them), platforms and roofs.
  const strip = oldStrip(), old = [];
  for (const [k, v] of world) {
    const [x, y, z] = k.split(',').map(Number);
    if (y < 0 || y > P + 4) continue;
    const mid = strip.get(`${x},${z}`);
    if (mid === undefined || !land(x, z) || own.has(k) || town(k, v) || mine(k)) continue;
    const b = id(v);
    if (b === STAIRS ? y <= P : y === P ? (mid ? b === 3 || b === 13 : b === 16) : y === P + 4 ? b === 12 : y > P && mid && [13, 41, 60, SIGN].includes(b)) old.push([x, y, z, b]);
  }
  for (const [x, y, z, b] of old) {
    if (b === STAIRS) for (let yy = y - 1; yy >= 0 && get(x, yy, z) === 13; yy--) drop(x, yy, z);
    if (b === STAIRS && !y) for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (get(x + dx, 0, z + dz) === 45 && land(x + dx, z + dz)) drop(x + dx, 0, z + dz); // (the lanterns at the foot of them)
    drop(x, y, z);
  }
  // The old pillars.
  const pillars = oldPillars([]);
  for (let ti = LOOP_TRACKS.length; ti < TRACKS.length; ti++) pillars.push(...linePillars(ti, ST.filter(st => st.line === 'city'), true));
  const top = Math.floor(OLD_TRACK_Y);
  for (const [x, z] of pillars) {
    if (!land(x, z) || get(x, top, z)) continue;
    let ours = true;
    for (let y = 0; y < top && ours; y++) ours = get(x, y, z) === pillarBlock(y);
    if (ours) for (let y = 0; y < top; y++) drop(x, y, z);
  }
  // The stations' land.
  const street = v => PAVING.has(id(v)) || (PAVING.has(blockId(floorOf(v))) && [45, 46].includes(id(v)));
  const lampPost = (x, y, z) => {
    while (id(get(x, y, z)) === 17) y++;
    return id(get(x, y, z)) === 46;
  };
  const stays = (x, y, z, v) => {
    const k = blockKey(x, y, z);
    return own.get(k) === v || town(k, v) || (y === 0 && street(v)) || lampPost(x, y, z);
  };
  for (const st of ST) {
    const [x0, z0, x1, z1] = layout(st).rect, seen = new Set();
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = 0; y <= WORLD.maxY; y++) {
      const v = get(x, y, z), k = blockKey(x, y, z);
      if (!v || seen.has(k) || land(x, z) !== 'subway' || stays(x, y, z, v)) continue;
      // (All of what it's joined to: a big build from next door keeps its corner.)
      const group = [[x, y, z]];
      let outside = 0;
      seen.add(k);
      for (let i = 0; i < group.length && outside < BIG_BUILD; i++) {
        const [gx, gy, gz] = group[i];
        for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
          const n = [gx + dx, gy + dy, gz + dz], nk = blockKey(...n), nv = n[1] >= 0 && get(...n);
          if (!nv || seen.has(nk) || stays(...n, nv)) continue;
          seen.add(nk);
          group.push(n);
          if (n[0] < x0 || n[0] > x1 || n[2] < z0 || n[2] > z1) outside++;
        }
      }
      if (outside >= BIG_BUILD) continue;
      for (const [gx, gy, gz] of group) if (gx >= x0 && gx <= x1 && gz >= z0 && gz <= z1) drop(gx, gy, gz);
    }
    // (And in its rooms and stairs underground.)
    stationCells(st, (x, y, z) => get(x, y, z) && drop(x, y, z));
  }
  // Anything of a station's own that a leftover was in the way of.
  for (const [k, v] of own) {
    const [x, y, z] = k.split(',').map(Number);
    if (get(x, y, z) === v || land(x, z) !== 'subway') continue;
    if (get(x, y, z)) {
      gone.add(k);
      remove(x, y, z);
    }
    set(x, y, z, v);
  }
  return gone.size;
}
const PAVING = new Set([22, 23, 24, 55]), BIG_BUILD = 40;

// Where a City Line track's pillars went (before v1.4): every 24 blocks, and one near each end.
// (all: every 24 blocks the whole way, as v0.96 built them.)
function linePillars(ti, stations, all = false) {
  const track = TRACKS[ti], r = all ? [0, track.length] : lineRange(stations, ti), out = [];
  if (!r) return out;
  const at = s => {
    const p = trackPoint(s, track);
    return [Math.floor(p.x), Math.floor(p.z)];
  };
  const grid = [];
  for (let s = 12; s < track.length; s += 24) if (s >= r[0] && s <= r[1]) grid.push(s);
  if (!all) for (const s of [r[0] + 1.5, r[1] - 1.5]) if (!grid.some(g => Math.abs(g - s) < 6)) grid.push(s); // (the ends: unless there's one near)
  for (const s of grid) out.push(at(s));
  return out;
}

// Worlds from v0.96: their City Line had pillars all along it, out past the stations. Those
// (just ours: only columns still exactly as built, on land nobody owns) come down, and the ends
// get theirs. Returns how many came down. (The old line, up on pillars: see takeDownElevated.)
export function trimCityLine({ get, set, remove, canUse, stations }) {
  const city = (stations || []).filter(st => st.line === 'city' && !st.under);
  if (city.length < 2) return 0;
  let gone = 0;
  for (let ti = LOOP_TRACKS.length; ti < TRACKS.length; ti++) {
    const keep = new Set(linePillars(ti, city).map(([x, z]) => `${x},${z}`));
    for (const [x, z] of linePillars(ti, city, true)) {
      if (keep.has(`${x},${z}`) || !canUse(x, z)) continue;
      let ours = true;
      for (let y = 0; y < Math.floor(OLD_TRACK_Y) && ours; y++) ours = get(x, y, z) === pillarBlock(y);
      if (!ours || get(x, Math.floor(OLD_TRACK_Y), z)) continue;
      for (let y = 0; y < Math.floor(OLD_TRACK_Y); y++) remove(x, y, z);
      gone++;
    }
    for (const [x, z] of linePillars(ti, city)) {
      if (!canUse(x, z)) continue;
      let clear = true;
      for (let y = 0; y <= Math.ceil(OLD_TRACK_Y) + 1 && clear; y++) clear = !get(x, y, z);
      if (clear) for (let y = 0; y < Math.floor(OLD_TRACK_Y); y++) set(x, y, z, pillarBlock(y));
    }
  }
  return gone;
}

// (v0.55's stations had concrete down the middle of their platforms, beside the yellow edges:
// which the game took for Build Book beds. Right-click one from a train and you lay down on the
// platform. Their middles become stone, as new stations' are: only our own concrete, there.)
export function fixPlatforms({ get, set, stations }) {
  let fixed = 0;
  for (const st of stations || []) {
    if (st.under || !Number.isFinite(st.a0) || !Number.isFinite(st.across)) continue;
    for (let a = st.a0; a < st.a0 + PLATFORM; a++) {
      const [x, z] = st.ax ? [a, st.across + 1] : [st.across + 1, a];
      if (get(x, OLD_PLATFORM_Y, z) === 13) {
        set(x, OLD_PLATFORM_Y, z, 3);
        fixed++;
      }
    }
  }
  return fixed;
}
