// Builds a customizable blocky character from a "look" (see shared/avatar.js).
// Faces and clothes are drawn on small canvases; hats, hair and extras are 3D shapes.
import * as THREE from 'three';
import { sanitizeLook } from './shared/avatar.js';
import { fewerParts } from './models.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Body measurements (in blocks). The character's feet are at y = 0.
const LEG = { w: 0.24, h: 0.72, d: 0.26 };
const TORSO = { w: 0.52, h: 0.66, d: 0.28 };
const ARM = { w: 0.2, h: 0.64, d: 0.22 };
const HEAD = 0.5;
const HIP_Y = LEG.h;
const NECK_Y = HIP_Y + TORSO.h;

// ---------- Canvas helpers ----------

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

function shadeHex(hex, k) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return `#${c.getHexString()}`;
}

const material = (texOrColor, extra = {}) =>
  new THREE.MeshStandardMaterial({
    ...(texOrColor instanceof THREE.Texture ? { map: texOrColor } : { color: texOrColor }),
    roughness: 0.75,
    ...extra,
  });

// Hair's color (Galaxy Hair is always the deep purple-blue of the night sky, whatever color's picked).
const GALAXY = '#2a1b5e';
// (Unicorn Mane and Flame Hair are always their own colors too: since v1.13.)
const FIXED_HAIR = { galaxy: GALAXY, unicorn: '#f48fb1', flame: '#ff6d00' };
const hairTint = look => FIXED_HAIR[look.hair] || look.hairColor;
const LONG_HAIR = ['long', 'ponytail', 'buns', 'afro', 'braids', 'pigtails', 'princess', 'galaxy', 'bob', 'locs', 'mullet', 'unicorn'];
const isGown = look => look.shirt === 'dress' || look.shirt === 'gown';

// Lots of little pieces of one material, as one mesh (cheaper to draw). geos: positioned
// geometries.
function merged(parent, geos, m) {
  const mesh = new THREE.Mesh(mergeGeometries(geos), m);
  for (const g of geos) g.dispose();
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
const boxAt = (w, h, d, x, y, z, rx = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z);

// ---------- Faces (drawn on a 16x16 pixel grid) ----------

export function drawFace(ctx, look) {
  const S = 4; // pixels per grid cell on a 64x64 canvas
  const px = (x, y, color, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(x * S, y * S, w * S, h * S);
  };
  const skin = look.skin;
  const dark = '#2b1a12';
  const mouth = '#7a2b2b';
  const blush = 'rgba(255,110,140,0.45)';
  px(0, 0, skin, 16, 16);

  const eyes = (lx = 4, rx = 10, y = 7) => {
    for (const x of [lx, rx]) {
      px(x, y, '#ffffff', 2, 2);
      px(x + 1, y, look.eyes, 1, 2);
      px(x + 1, y, '#000000', 1, 1);
    }
  };
  const smile = (y = 11) => {
    px(5, y - 1, mouth);
    px(10, y - 1, mouth);
    px(6, y, mouth, 4, 1);
  };

  switch (look.face) {
    case 'grin':
      eyes();
      px(5, 10, mouth, 6, 3);
      px(5, 10, '#ffffff', 6, 1);
      px(6, 12, '#ff7b9c', 4, 1);
      px(2, 10, blush, 2, 1); px(12, 10, blush, 2, 1);
      break;
    case 'cool':
      px(3, 6, '#111111', 10, 1);
      px(3, 7, '#111111', 4, 2); px(9, 7, '#111111', 4, 2);
      px(4, 7, '#3d6cff'); px(10, 7, '#3d6cff');
      px(7, 11, mouth, 4, 1); px(11, 10, mouth);
      break;
    case 'wink':
      px(4, 8, dark, 2, 1);
      px(10, 7, '#ffffff', 2, 2); px(11, 7, look.eyes, 1, 2); px(11, 7, '#000', 1, 1);
      smile();
      px(2, 10, blush, 2, 1); px(12, 10, blush, 2, 1);
      break;
    case 'surprised':
      for (const x of [4, 10]) { px(x, 6, '#ffffff', 2, 3); px(x + 1, 7, look.eyes, 1, 1); }
      px(7, 10, mouth, 2, 3);
      px(7, 11, '#3a0d0d', 2, 1);
      break;
    case 'silly':
      px(4, 7, '#ffffff', 2, 2); px(5, 8, '#000');
      px(10, 7, '#ffffff', 2, 2); px(10, 7, '#000');
      px(5, 10, mouth, 6, 1);
      px(8, 11, '#ff6f91', 2, 2);
      break;
    case 'sleepy':
      px(4, 8, dark, 2, 1); px(10, 8, dark, 2, 1);
      px(7, 11, mouth, 2, 1);
      px(13, 2, '#ffffff'); px(14, 1, '#ffffff');
      px(2, 10, blush, 2, 1); px(12, 10, blush, 2, 1);
      break;
    case 'cat':
      eyes();
      px(7, 9, '#ff7b9c', 2, 1);
      px(6, 11, mouth); px(7, 10, mouth); px(8, 10, mouth); px(9, 11, mouth);
      px(1, 9, dark, 3, 1); px(1, 11, dark, 3, 1); px(12, 9, dark, 3, 1); px(12, 11, dark, 3, 1);
      break;
    case 'robot':
      px(1, 4, '#9aa3ad', 14, 11);
      px(2, 6, '#162029', 12, 4);
      px(3, 7, '#45f0ff', 3, 2); px(10, 7, '#45f0ff', 3, 2);
      for (let x = 4; x < 12; x += 2) px(x, 12, '#4c5560', 1, 2);
      break;
    case 'starry': {
      for (const cx of [4.5, 10.5]) {
        px(cx, 6, '#ffd84a', 1, 3);
        px(cx - 1, 7, '#ffd84a', 3, 1);
      }
      px(5, 10, mouth, 6, 2);
      px(6, 11, '#ff7b9c', 4, 1);
      px(2, 10, blush, 2, 1); px(12, 10, blush, 2, 1);
      break;
    }
    case 'angry': // (not one to choose: people in town who've been hit with a snowball, see angryFace)
      px(2, 9, 'rgba(255,40,30,0.5)', 3, 3); px(11, 9, 'rgba(255,40,30,0.5)', 3, 3);
      px(4, 7, '#ffffff', 3, 2); px(9, 7, '#ffffff', 3, 2);
      px(5, 7, '#000000', 2, 2); px(9, 7, '#000000', 2, 2);
      px(3, 5, dark, 2, 1); px(4, 6, dark, 3, 1); px(6, 7, dark);
      px(11, 5, dark, 2, 1); px(9, 6, dark, 3, 1); px(9, 7, dark);
      px(5, 11, mouth, 6, 2); px(4, 13, mouth); px(11, 13, mouth);
      px(6, 11, '#ffffff', 4, 1);
      break;
    // ---------- Bought round town (since v1.13) ----------
    case 'glasses': {
      eyes();
      smile();
      const f = '#263238';
      for (const x of [3, 9]) { px(x, 6, f, 4, 1); px(x, 9, f, 4, 1); px(x, 6, f, 1, 4); px(x + 3, 6, f, 1, 4); }
      px(7, 7, f, 2, 1);
      break;
    }
    case 'mask':
      px(2, 6, '#1a237e', 12, 3);
      px(1, 7, '#1a237e', 1, 1); px(14, 7, '#1a237e', 1, 1);
      for (const x of [4, 10]) { px(x, 7, '#ffffff', 2, 1); px(x + 1, 7, '#000000', 1, 1); }
      smile();
      break;
    case 'hearteyes':
      for (const x of [3, 9]) { px(x, 6, '#e53935'); px(x + 2, 6, '#e53935'); px(x, 7, '#e53935', 3, 1); px(x + 1, 8, '#e53935'); }
      px(5, 10, mouth, 6, 2);
      px(5, 10, '#ffffff', 6, 1);
      px(2, 10, blush, 2, 1); px(12, 10, blush, 2, 1);
      break;
    case 'clown':
      eyes();
      px(7, 8, '#e53935', 2, 2);
      px(4, 11, mouth, 8, 1); px(3, 10, mouth); px(12, 10, mouth);
      px(1, 9, 'rgba(255,82,82,0.6)', 3, 2); px(12, 9, 'rgba(255,82,82,0.6)', 3, 2);
      px(4, 5, '#1e88e5', 2, 1); px(10, 5, '#1e88e5', 2, 1);
      break;
    default:
      eyes();
      smile();
      px(2, 10, blush, 2, 1); px(12, 10, blush, 2, 1);
  }

  // Hair fringe along the top of the face.
  const hair = look.hair, hc = hairTint(look);
  if (hair !== 'none' && hair !== 'mohawk') {
    px(0, 0, hc, 16, 2);
    if (['spiky', 'short', 'fauxhawk', 'flattop', 'rainbow', 'topbun', 'pixie', 'mullet', 'flame'].includes(hair)) { px(0, 2, hc, 3, 1); px(10, 2, hc, 6, 1); }
    if (['long', 'ponytail', 'buns', 'braids', 'pigtails', 'princess', 'galaxy', 'bob', 'locs', 'unicorn'].includes(hair)) { px(0, 2, hc, 2, 6); px(14, 2, hc, 2, 6); px(2, 2, hc, 4, 1); }
    if (hair === 'bowlcut') px(0, 2, hc, 16, 2);
    if (hair === 'sidepart') { px(0, 2, hc, 9, 1); px(0, 3, hc, 5, 1); }
    if (hair === 'afro' || hair === 'curly') px(0, 2, hc, 16, 1);
    if (hair === 'curly') for (let i = 0; i < 16; i += 3) px(i, 3, hc, 2, 1); // (curls)
    if (hair === 'galaxy') { px(3, 0, '#ffffff', 1, 1); px(9, 1, '#fff59d', 1, 1); px(13, 0, '#ffffff', 1, 1); } // (stars!)
  }
}

function headMaterials(look) {
  const hasHair = look.hair !== 'none' && look.hair !== 'mohawk';
  const side = canvas(16, 16, ctx => {
    ctx.fillStyle = look.skin;
    ctx.fillRect(0, 0, 16, 16);
    if (hasHair) {
      ctx.fillStyle = hairTint(look);
      const long = LONG_HAIR.includes(look.hair);
      ctx.fillRect(0, 0, 16, 4);
      ctx.fillRect(10, 0, 6, long ? 14 : 8); // back of the side
    }
    ctx.fillStyle = shadeHex(look.skin, 0.85);
    ctx.fillRect(6, 7, 2, 3); // ear
  });
  // (One material for the sides that look the same, so they're drawn together.)
  const bottom = material(look.skin);
  const back = hasHair ? material(hairTint(look)) : bottom;
  const top = back;
  const face = canvas(64, 64, ctx => drawFace(ctx, look));
  const sideMat = material(side);
  // +x, -x, +y, -y, +z (face, toward -z after we turn it), -z
  return [sideMat, sideMat, top, bottom, back, material(face)];
}

// ---------- Clothes ----------

function torsoTexture(look, front) {
  const s = look.shirt, c1 = look.shirtColor, c2 = look.shirtColor2;
  return canvas(64, 80, (ctx, w, h) => {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, w, h);
    if (s === 'striped') {
      ctx.fillStyle = c2;
      for (let y = 4; y < h; y += 16) ctx.fillRect(0, y, w, 8);
    }
    if (s === 'jersey') {
      ctx.fillStyle = c2;
      ctx.fillRect(0, 0, 6, h); ctx.fillRect(w - 6, 0, 6, h);
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(front ? '10' : '7', w / 2, 56);
    }
    if (s === 'dress' || s === 'gown') {
      ctx.fillStyle = c2;
      ctx.fillRect(0, h - 22, w, 6); // belt
    }
    // (Bought round town: since v1.13.)
    if (s === 'gown') {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (const [x, y] of [[10, 30], [30, 20], [50, 36], [20, 48], [44, 54], [8, 62]]) ctx.fillRect(x, y, 3, 3); // (sparkles)
    }
    if (s === 'hawaiian') {
      for (const [x, y, r] of [[10, 14, 6], [40, 8, 5], [54, 34, 6], [22, 40, 7], [8, 62, 5], [44, 66, 6]]) {
        ctx.fillStyle = '#2e7d32';
        ctx.fillRect(x + r - 2, y + 2, 8, 3);
        ctx.fillStyle = c2;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffeb3b';
        ctx.fillRect(x - 1, y - 1, 3, 3);
      }
    }
    if (s === 'sweater') {
      ctx.fillStyle = c2;
      for (let x = 0; x < w; x += 8) {
        ctx.fillRect(x, 30, 4, 4); ctx.fillRect(x + 4, 34, 4, 4); ctx.fillRect(x, 38, 4, 4);
      }
      ctx.fillStyle = shadeHex(c1, 0.8);
      ctx.fillRect(0, h - 6, w, 6);
    }
    if (s === 'track') {
      ctx.fillStyle = c2;
      ctx.fillRect(0, 0, 4, h); ctx.fillRect(w - 4, 0, 4, h);
    }
    if (!front) {
      if (look.pants === 'overalls') {
        ctx.fillStyle = look.pantsColor;
        ctx.fillRect(10, 0, 8, h); ctx.fillRect(46, 0, 8, h); // (the straps, crossing at the back)
        ctx.fillRect(0, h - 14, w, 14);
      }
      return;
    }
    if (s === 'tuxedo') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(18, 0); ctx.lineTo(46, 0); ctx.lineTo(32, 56); ctx.fill();
      ctx.fillStyle = c2;
      ctx.fillRect(24, 6, 16, 8); // (the bow tie)
      ctx.fillStyle = '#111111';
      for (const y of [22, 34, 46]) ctx.fillRect(31, y, 3, 3);
    }
    if (s === 'superhero') {
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(32, 28, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 5 : 12;
        ctx.lineTo(32 + Math.cos(a) * r, 28 + Math.sin(a) * r);
      }
      ctx.fill();
      ctx.fillRect(0, h - 16, w, 6); // (the belt)
    }
    if (s === 'spacesuit') {
      ctx.fillStyle = '#90a4ae';
      ctx.fillRect(18, 22, 28, 20); // (the control box)
      for (const [x, c] of [[22, '#e53935'], [30, '#43a047'], [38, '#1e88e5']]) {
        ctx.fillStyle = c;
        ctx.fillRect(x, 28, 5, 5);
      }
      ctx.fillStyle = '#1e88e5';
      ctx.fillRect(4, 6, 12, 8); // (a patch)
      ctx.fillStyle = '#ff7043';
      ctx.fillRect(0, h - 20, w, 4);
    }
    if (s === 'track' || s === 'raincoat') {
      ctx.fillStyle = s === 'track' ? '#ffffff' : shadeHex(c1, 0.7);
      ctx.fillRect(31, 0, 2, h); // (the zip)
      if (s === 'raincoat') {
        ctx.fillStyle = '#263238';
        for (let y = 14; y < h; y += 16) ctx.fillRect(26, y, 4, 4);
        ctx.fillStyle = shadeHex(c1, 0.85);
        ctx.fillRect(6, 52, 16, 12); ctx.fillRect(42, 52, 16, 12);
      }
    }
    if (s === 'sweater' || s === 'hawaiian') {
      ctx.fillStyle = s === 'sweater' ? shadeHex(c1, 0.8) : c1;
      ctx.fillRect(20, 0, 24, 5);
      if (s === 'hawaiian') {
        ctx.fillStyle = shadeHex(c1, 0.7);
        ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(32, 14); ctx.lineTo(44, 0); ctx.fill();
      }
    }
    if (look.pants === 'overalls') {
      ctx.fillStyle = look.pantsColor;
      ctx.fillRect(16, 34, 32, h - 34); // (the bib)
      ctx.fillRect(16, 0, 7, 34); ctx.fillRect(41, 0, 7, 34);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(18, 34, 3, 3); ctx.fillRect(43, 34, 3, 3);
      ctx.fillStyle = shadeHex(look.pantsColor, 0.8);
      ctx.fillRect(24, 44, 16, 10);
    }
    if (s === 'tshirt' || isGown(look) || s === 'tank') {
      ctx.fillStyle = look.skin;
      ctx.beginPath();
      ctx.moveTo(22, 0); ctx.lineTo(42, 0); ctx.lineTo(32, 12); ctx.fill();
      ctx.strokeStyle = c2;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (s === 'hoodie') {
      ctx.fillStyle = shadeHex(c1, 0.8);
      ctx.fillRect(14, 50, 36, 22);
      ctx.fillStyle = c2;
      ctx.fillRect(24, 4, 3, 22); ctx.fillRect(37, 4, 3, 22);
    }
    if (s === 'jacket') {
      ctx.fillStyle = c2;
      ctx.fillRect(22, 0, 20, h);
      ctx.fillStyle = shadeHex(c1, 0.7);
      ctx.fillRect(20, 0, 3, h); ctx.fillRect(41, 0, 3, h);
      ctx.fillStyle = '#d9d9d9';
      for (let y = 16; y < h; y += 16) ctx.fillRect(14, y, 4, 4);
    }
    if (s === 'tank') {
      ctx.fillStyle = look.skin;
      ctx.fillRect(0, 0, 12, 18); ctx.fillRect(w - 12, 0, 12, 18);
    }
  });
}

function sleeveFraction(shirt) {
  if (shirt === 'tank') return 0;
  if (shirt === 'gown') return 0.18;
  if (['hoodie', 'jacket', 'tuxedo', 'sweater', 'superhero', 'spacesuit', 'track', 'raincoat'].includes(shirt)) return 0.88;
  return 0.38;
}

function armTexture(look) {
  const sleeve = sleeveFraction(look.shirt);
  return canvas(16, 64, (ctx, w, h) => {
    ctx.fillStyle = look.skin;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = look.shirtColor;
    ctx.fillRect(0, 0, w, h * sleeve);
    if (look.shirt === 'striped' && sleeve) {
      ctx.fillStyle = look.shirtColor2;
      for (let y = 4; y < h * sleeve; y += 16) ctx.fillRect(0, y, w, 8);
    }
    if (['jacket', 'hoodie', 'sweater', 'raincoat', 'tuxedo'].includes(look.shirt)) {
      ctx.fillStyle = shadeHex(look.shirtColor, 0.75);
      ctx.fillRect(0, h * sleeve - 4, w, 4);
    }
    if (look.shirt === 'track') {
      ctx.fillStyle = look.shirtColor2;
      ctx.fillRect(2, 0, 3, h * sleeve); ctx.fillRect(10, 0, 3, h * sleeve);
    }
    if (look.shirt === 'superhero' || look.shirt === 'spacesuit') {
      ctx.fillStyle = look.shirt === 'spacesuit' ? '#90a4ae' : look.shirtColor2;
      ctx.fillRect(0, h * sleeve - 8, w, 8); // (gloves / cuffs)
    }
  });
}

function legTexture(look) {
  const p = look.pants;
  return canvas(16, 72, (ctx, w, h) => {
    ctx.fillStyle = look.skin;
    ctx.fillRect(0, 0, w, h);
    const pantsEnd = p === 'shorts' ? 0.42 : p === 'skirt' || p === 'tutu' ? 0.1 : 0.88;
    ctx.fillStyle = look.pantsColor;
    ctx.fillRect(0, 0, w, h * pantsEnd);
    // (Bought round town: since v1.13.)
    if (p === 'leggings') {
      const bands = ['#e53935', '#ff9800', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'];
      for (let i = 0; i * 6 < h * pantsEnd; i++) {
        ctx.fillStyle = bands[i % bands.length];
        ctx.fillRect(0, i * 6, w, 6);
      }
    }
    if (p === 'cargo') {
      ctx.fillStyle = shadeHex(look.pantsColor, 0.78);
      ctx.fillRect(1, 26, 14, 12);
      ctx.fillStyle = shadeHex(look.pantsColor, 1.2);
      ctx.fillRect(1, 26, 14, 2);
    }
    if (p === 'overalls') {
      ctx.fillStyle = shadeHex(look.pantsColor, 0.75);
      ctx.fillRect(0, h * pantsEnd - 4, w, 4);
      ctx.fillRect(7, 0, 1, h * pantsEnd);
    }
    if (p === 'jeans') {
      ctx.fillStyle = shadeHex(look.pantsColor, 1.25);
      ctx.fillRect(7, 0, 1, h * pantsEnd);
      ctx.fillStyle = shadeHex(look.pantsColor, 0.75);
      ctx.fillRect(0, h * pantsEnd - 4, w, 4);
    }
    if (p === 'sweatpants') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 2, h * pantsEnd);
      ctx.fillStyle = shadeHex(look.pantsColor, 0.8);
      ctx.fillRect(0, h * pantsEnd - 5, w, 5);
    }
    if (isGown(look)) {
      ctx.fillStyle = look.skin;
      ctx.fillRect(0, 0, w, h * 0.88);
    }
    // Shoes with a white sole.
    ctx.fillStyle = look.shoesColor;
    ctx.fillRect(0, h * 0.86, w, h * 0.14);
    ctx.fillStyle = '#f2f2f2';
    ctx.fillRect(0, h - 3, w, 3);
  });
}

// ---------- 3D bits ----------

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  if (Array.isArray(mat)) fewerParts(m.geometry, mat); // (sides that look the same: drawn together)
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// A ball of hair (curls, buns).
function ball(head, geometry, m, x, y, z) {
  const b = new THREE.Mesh(geometry, m);
  b.position.set(x, y, z);
  b.castShadow = true;
  head.add(b);
}

function addHair(head, look) {
  const m = material(look.hairColor);
  const top = HEAD / 2;
  switch (look.hair) {
    case 'short':
      head.add(box(0.53, 0.08, 0.53, m, 0, top + 0.03, 0.01));
      break;
    case 'spiky':
      head.add(box(0.53, 0.07, 0.53, m, 0, top + 0.03, 0.01));
      for (let i = 0; i < 7; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 4), m);
        spike.position.set(-0.18 + (i % 4) * 0.12, top + 0.12, i < 4 ? -0.08 : 0.1);
        spike.rotation.set(i < 4 ? -0.3 : 0.3, 0, -0.4 + (i % 4) * 0.25);
        spike.castShadow = true;
        head.add(spike);
      }
      break;
    case 'long':
      head.add(box(0.53, 0.08, 0.53, m, 0, top + 0.03, 0.01));
      head.add(box(0.53, 0.62, 0.1, m, 0, -0.06, 0.26));
      break;
    case 'ponytail': {
      head.add(box(0.53, 0.08, 0.53, m, 0, top + 0.03, 0.01));
      const tail = box(0.14, 0.38, 0.14, m, 0, 0.0, 0.33);
      tail.rotation.x = 0.35;
      head.add(tail);
      head.add(box(0.16, 0.08, 0.16, material('#ff5fa2'), 0, 0.18, 0.29));
      break;
    }
    case 'mohawk':
      head.add(box(0.1, 0.2, 0.5, m, 0, top + 0.1, 0.02));
      break;
    case 'afro': {
      const afro = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), m);
      afro.scale.set(1, 0.85, 1);
      afro.position.set(0, 0.17, 0.06);
      afro.castShadow = true;
      head.add(afro);
      break;
    }
    case 'buns':
      head.add(box(0.53, 0.08, 0.53, m, 0, top + 0.03, 0.01));
      for (const x of [-0.2, 0.2]) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), m);
        bun.position.set(x, top + 0.1, 0.05);
        bun.castShadow = true;
        head.add(bun);
      }
      break;
    // ---------- Premium hairdos (from Snip & Style) ----------
    case 'curly': {
      // Lots of bouncy curls all over the top and round the back.
      head.add(box(0.53, 0.08, 0.53, m, 0, top + 0.03, 0.01));
      const g = new THREE.SphereGeometry(0.09, 8, 6);
      for (let i = 0; i < 9; i++) ball(head, g, m, -0.2 + (i % 3) * 0.2, top + 0.08 + (i % 2) * 0.03, -0.18 + Math.floor(i / 3) * 0.19);
      for (const x of [-0.27, 0.27]) for (const y of [0.12, -0.02]) for (const z of [0.05, 0.2]) ball(head, g, m, x, y, z);
      for (const x of [-0.16, 0, 0.16]) ball(head, g, m, x, 0.06, 0.28);
      break;
    }
    case 'pigtails':
      // Two bunches sticking out at the sides, with bobbles.
      head.add(box(0.53, 0.08, 0.53, m, 0, top + 0.03, 0.01));
      head.add(box(0.53, 0.3, 0.08, m, 0, 0.1, 0.27));
      for (const sx of [-1, 1]) {
        const tail = box(0.13, 0.32, 0.13, m, sx * 0.36, 0.0, 0.12);
        tail.rotation.z = sx * 0.6;
        head.add(tail);
        head.add(box(0.1, 0.1, 0.1, material('#ffd54f'), sx * 0.29, 0.13, 0.12));
      }
      break;
    case 'braids':
      // Two long braids down the back (a row of plaits each), with bows on the ends.
      head.add(box(0.53, 0.08, 0.53, m, 0, top + 0.03, 0.01));
      head.add(box(0.53, 0.36, 0.08, m, 0, 0.06, 0.27));
      for (const x of [-0.17, 0.17]) {
        for (let i = 0; i < 6; i++) {
          const plait = box(0.12, 0.11, 0.1, m, x, -0.14 - i * 0.1, 0.3 + i * 0.012);
          plait.rotation.z = i % 2 ? 0.25 : -0.25;
          head.add(plait);
        }
        head.add(box(0.16, 0.07, 0.08, material('#ec407a'), x, -0.76, 0.37));
      }
      break;
    case 'topbun': {
      // One big bun right on top, with a hair band.
      head.add(box(0.53, 0.08, 0.53, m, 0, top + 0.03, 0.01));
      ball(head, new THREE.SphereGeometry(0.16, 12, 10), m, 0, top + 0.17, 0.04);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 14), material('#ec407a'));
      band.rotation.x = Math.PI / 2;
      band.position.set(0, top + 0.08, 0.04);
      head.add(band);
      break;
    }
    case 'flattop':
      // Tall and flat as a table on top.
      head.add(box(0.54, 0.24, 0.54, m, 0, top + 0.1, 0.01));
      break;
    case 'fauxhawk':
      // Short at the sides, swept up into a row of spikes down the middle.
      head.add(box(0.53, 0.05, 0.53, m, 0, top + 0.02, 0.01));
      for (let i = 0; i < 4; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24 - i * 0.03, 4), m);
        spike.position.set(0, top + 0.13 - i * 0.015, -0.17 + i * 0.13);
        spike.rotation.x = -0.35;
        spike.castShadow = true;
        head.add(spike);
      }
      break;
    case 'princess': {
      // Long flowing waves right down the back, curls at the sides, and a sparkly tiara.
      head.add(box(0.53, 0.08, 0.53, m, 0, top + 0.03, 0.01));
      head.add(box(0.55, 0.95, 0.1, m, 0, -0.22, 0.27));
      const g = new THREE.SphereGeometry(0.07, 8, 6);
      for (const x of [-0.29, 0.29]) for (let i = 0; i < 5; i++) ball(head, g, m, x, 0.1 - i * 0.13, 0.12 + (i % 2) * 0.04);
      for (let i = 0; i < 4; i++) ball(head, g, m, -0.2 + i * 0.13, -0.68, 0.29);
      const gold = material('#ffd54f', { metalness: 0.8, roughness: 0.25 });
      head.add(box(0.36, 0.04, 0.04, gold, 0, top + 0.07, -0.18));
      for (const [x, h] of [[-0.12, 0.06], [0, 0.1], [0.12, 0.06]]) head.add(box(0.04, h, 0.03, gold, x, top + 0.09 + h / 2, -0.18));
      head.add(box(0.05, 0.05, 0.03, material('#ff4081', { emissive: '#ff4081', emissiveIntensity: 0.5 }), 0, top + 0.15, -0.2));
      break;
    }
    case 'rainbow': {
      // A fan of spikes in every color of the rainbow.
      head.add(box(0.53, 0.07, 0.53, m, 0, top + 0.03, 0.01));
      const colors = ['#e53935', '#ff9800', '#fdd835', '#43a047', '#1e88e5', '#3949ab', '#8e24aa'];
      colors.forEach((c, i) => {
        const a = -0.9 + i * 0.3;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 4), material(c, { emissive: c, emissiveIntensity: 0.25 }));
        spike.position.set(Math.sin(a) * 0.2, top + 0.12 + Math.cos(a) * 0.06, 0.04);
        spike.rotation.z = -a * 0.9;
        spike.castShadow = true;
        head.add(spike);
      });
      break;
    }
    case 'galaxy': {
      // The night sky: deep purple-blue with a soft glow, twinkling stars all through it.
      const sky = material(GALAXY, { emissive: '#3a1f8a', emissiveIntensity: 0.55, roughness: 0.3 });
      head.add(box(0.54, 0.09, 0.54, sky, 0, top + 0.035, 0.01));
      head.add(box(0.55, 0.7, 0.1, sky, 0, -0.1, 0.27));
      for (const x of [-0.27, 0.27]) head.add(box(0.07, 0.42, 0.42, sky, x, 0.02, 0.05));
      const star = material('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1 }), gold = material('#fff59d', { emissive: '#fff59d', emissiveIntensity: 1 });
      for (const [x, y, z, gld] of [[-0.15, top + 0.085, -0.1], [0.12, top + 0.085, 0.12, 1], [0.2, top + 0.085, -0.15], [-0.1, -0.05, 0.325, 1], [0.15, -0.3, 0.325], [-0.18, -0.36, 0.325], [0.05, 0.15, 0.325, 1], [0.31, 0.1, 0.1], [-0.31, -0.08, -0.02, 1], [0.31, -0.1, 0.2]]) {
        head.add(box(0.035, 0.035, 0.035, gld ? gold : star, x, y, z));
      }
      break;
    }
    // ---------- More from Snip & Style (since v1.13) ----------
    case 'bob':
      // Chin-length all round, straight across.
      merged(head, [boxAt(0.54, 0.08, 0.54, 0, top + 0.03, 0.01), boxAt(0.07, 0.38, 0.5, -0.28, 0.02, 0.02), boxAt(0.07, 0.38, 0.5, 0.28, 0.02, 0.02), boxAt(0.55, 0.42, 0.08, 0, 0.02, 0.27)], m);
      break;
    case 'pixie':
      // Short and choppy, with a little swoop over the forehead.
      merged(head, [boxAt(0.54, 0.1, 0.54, 0, top + 0.04, 0.01), boxAt(0.3, 0.07, 0.1, -0.08, top - 0.02, -0.25, 0, 0.3), boxAt(0.12, 0.08, 0.12, 0.2, top + 0.1, 0.1, 0.4, 0)], m);
      break;
    case 'locs': {
      // Lots of long locs hanging down round the sides and the back.
      const g = [boxAt(0.54, 0.09, 0.54, 0, top + 0.035, 0.01)];
      for (let i = 0; i < 11; i++) {
        const a = -Math.PI / 2 + (i / 10) * Math.PI, x = Math.sin(a) * 0.28, z = 0.04 + Math.cos(a) * 0.24;
        g.push(boxAt(0.07, 0.6 + (i % 3) * 0.06, 0.07, x, -0.08 - (i % 3) * 0.03, z));
      }
      merged(head, g, m);
      break;
    }
    case 'bowlcut':
      // Round as a bowl, straight across the front.
      merged(head, [boxAt(0.57, 0.18, 0.57, 0, top + 0.01, 0.01), boxAt(0.57, 0.1, 0.04, 0, top - 0.11, -0.27), boxAt(0.04, 0.22, 0.5, -0.285, top - 0.15, 0.03), boxAt(0.04, 0.22, 0.5, 0.285, top - 0.15, 0.03)], m);
      break;
    case 'sidepart':
      // Neat, parted on one side, swept over.
      merged(head, [boxAt(0.54, 0.08, 0.54, 0, top + 0.03, 0.01), boxAt(0.32, 0.08, 0.54, 0.1, top + 0.09, 0.01, 0, -0.12)], m);
      break;
    case 'mullet':
      // Short at the front, long at the back!
      merged(head, [boxAt(0.54, 0.09, 0.54, 0, top + 0.035, 0.01), boxAt(0.44, 0.6, 0.08, 0, -0.14, 0.28), boxAt(0.36, 0.12, 0.08, 0, -0.48, 0.3)], m);
      break;
    case 'unicorn': {
      // A long mane in every pastel color, and a golden horn!
      const colors = ['#f48fb1', '#ce93d8', '#90caf9', '#a5d6a7', '#fff59d'];
      head.add(box(0.54, 0.09, 0.54, material(colors[0]), 0, top + 0.035, 0.01));
      colors.forEach((c, i) => head.add(box(0.11, 0.85, 0.09, material(c, { emissive: c, emissiveIntensity: 0.15 }), -0.22 + i * 0.11, -0.16, 0.28)));
      for (const sx of [-1, 1]) head.add(box(0.07, 0.4, 0.4, material(colors[sx > 0 ? 2 : 1]), sx * 0.28, 0.04, 0.06));
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 8), material('#ffd54f', { metalness: 0.6, roughness: 0.3, emissive: '#ffb300', emissiveIntensity: 0.3 }));
      horn.position.set(0, top + 0.2, -0.14);
      horn.rotation.x = -0.35;
      horn.castShadow = true;
      head.add(horn);
      break;
    }
    case 'flame': {
      // Hair on fire (not really): flickering flames in red, orange and yellow.
      head.add(box(0.54, 0.08, 0.54, material('#ff6d00', { emissive: '#ff3d00', emissiveIntensity: 0.4 }), 0, top + 0.03, 0.01));
      for (const [c, h, r, n] of [['#e53935', 0.34, 0.1, 6], ['#ff9800', 0.26, 0.08, 5], ['#ffeb3b', 0.18, 0.06, 4]]) {
        const g = [];
        for (let i = 0; i < n; i++) {
          const x = -0.2 + (i / Math.max(1, n - 1)) * 0.4, z = (i % 2 ? 0.1 : -0.06) + (c === '#ffeb3b' ? -0.08 : 0);
          g.push(new THREE.ConeGeometry(r, h, 5).translate(x, top + 0.07 + h / 2, z));
        }
        merged(head, g, material(c, { emissive: c, emissiveIntensity: 0.6 }));
      }
      break;
    }
  }
}

function addHat(head, look) {
  const color = look.hatColor;
  const m = material(color);
  // Hats sit on top of big hairdos.
  const top = HEAD / 2 + ({ afro: 0.2, buns: 0.06, spiky: 0.06, mohawk: 0.1, curly: 0.1, topbun: 0.2, flattop: 0.2, fauxhawk: 0.12, rainbow: 0.16, flame: 0.2, unicorn: 0.04, bowlcut: 0.03, sidepart: 0.08, pixie: 0.04 }[look.hair] || 0);
  const add = mesh => {
    mesh.castShadow = true;
    head.add(mesh);
    return mesh;
  };
  switch (look.hat) {
    case 'cap':
      add(box(0.55, 0.16, 0.55, m, 0, top + 0.05, 0));
      add(box(0.5, 0.04, 0.28, m, 0, top - 0.01, -0.36));
      add(box(0.08, 0.04, 0.08, material('#ffffff'), 0, top + 0.14, 0));
      break;
    case 'beanie':
      add(box(0.56, 0.24, 0.56, m, 0, top + 0.06, 0));
      add(box(0.58, 0.08, 0.58, material(shadeHex(color, 0.75)), 0, top - 0.04, 0));
      add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), material('#ffffff'))).position.set(0, top + 0.22, 0);
      break;
    case 'tophat':
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 20), m)).position.y = top + 0.01;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.42, 20), m)).position.y = top + 0.22;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.07, 20), material('#111111'))).position.y = top + 0.07;
      break;
    case 'crown': {
      const gold = material('#ffcf3f', { metalness: 0.9, roughness: 0.25 });
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.1, 5, 1, true), gold)).position.y = top + 0.05;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = add(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), gold));
        spike.position.set(Math.sin(a) * 0.24, top + 0.16, Math.cos(a) * 0.24);
      }
      add(new THREE.Mesh(new THREE.OctahedronGeometry(0.05), material(color, { emissive: color, emissiveIntensity: 0.4 }))).position.set(0, top + 0.07, -0.27);
      break;
    }
    case 'cowboy':
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 24), m)).position.y = top;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.26, 16), m)).position.y = top + 0.14;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.06, 16), material(shadeHex(color, 0.6)))).position.y = top + 0.05;
      break;
    case 'pirate': {
      // A black pirate's hat, turned up at the front, with a white skull-and-bones patch.
      const black = material('#1d1f24');
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.05, 3), black)).position.y = top + 0.02;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.24, 12), black)).position.y = top + 0.14;
      const front = add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.04), black));
      front.position.set(0, top + 0.12, -0.27);
      front.rotation.x = -0.25;
      add(new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), material('#ffffff'))).position.set(0, top + 0.15, -0.3);
      break;
    }
    case 'chef': {
      // A tall white chef's hat: a band, and a big puffy top.
      const white = material('#ffffff');
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.22, 16), white)).position.y = top + 0.1;
      for (const [x, z] of [[0, 0], [0.12, 0.08], [-0.12, 0.08], [0.1, -0.1], [-0.1, -0.1]]) add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), white)).position.set(x, top + 0.36, z);
      break;
    }
    case 'bunnyears': {
      // Bunny ears on a headband (pink inside).
      add(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.025, 6, 16, Math.PI), m)).position.y = top - 0.08;
      for (const sx of [-1, 1]) {
        const ear = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.38, 4, 8), m));
        ear.position.set(sx * 0.12, top + 0.28, 0);
        ear.rotation.z = -sx * 0.18;
        const inner = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.3, 4, 8), material('#f48fb1')));
        inner.position.set(sx * 0.12, top + 0.28, -0.045);
        inner.rotation.z = -sx * 0.18;
      }
      break;
    }
    case 'straw': {
      // A floppy straw sun hat: a wide brim, a low crown and a ribbon round it.
      const straw = canvas(32, 32, (ctx, w, h) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = shadeHex(color, 0.8);
        for (let i = 0; i < w; i += 4) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + 8, h);
          ctx.stroke();
        }
      });
      const sm = material(straw);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 0.04, 24), sm)).position.y = top;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.2, 16), sm)).position.y = top + 0.11;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.06, 16), material('#e53935'))).position.y = top + 0.05;
      break;
    }
    case 'party': {
      const stripes = canvas(32, 32, (ctx, w, h) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ffffff';
        for (let y = 0; y < h; y += 8) ctx.fillRect(0, y, w, 4);
      });
      add(new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 16), material(stripes))).position.y = top + 0.22;
      add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), material('#ffd84a'))).position.y = top + 0.46;
      break;
    }
    case 'wizard': {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 24), m)).position.y = top;
      const cone = add(new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.7, 16), m));
      cone.position.set(0, top + 0.34, 0.04);
      cone.rotation.x = 0.18;
      add(new THREE.Mesh(new THREE.OctahedronGeometry(0.06), material('#ffd84a', { emissive: '#ffd84a', emissiveIntensity: 0.6 }))).position.set(0, top + 0.25, -0.24);
      break;
    }
    // ---------- More hats (since v1.13): Costume Corner, Trendy Threads, and round town ----------
    case 'dino': {
      // A dinosaur hood, with spikes down the middle.
      merged(head, [boxAt(0.6, 0.2, 0.6, 0, top + 0.02, 0.02), boxAt(0.6, 0.55, 0.08, 0, -0.05, 0.3), boxAt(0.08, 0.5, 0.56, -0.3, -0.02, 0.03), boxAt(0.08, 0.5, 0.56, 0.3, -0.02, 0.03)], m);
      const g = [];
      for (let i = 0; i < 5; i++) g.push(new THREE.ConeGeometry(0.07, 0.16, 4).translate(0, top + 0.18, -0.2 + i * 0.11 + (i > 3 ? 0 : 0)));
      g.push(new THREE.ConeGeometry(0.06, 0.14, 4).rotateX(Math.PI / 2).translate(0, 0.0, 0.38));
      merged(head, g, material('#ffca28'));
      break;
    }
    case 'catears': {
      add(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.025, 6, 16, Math.PI), m)).position.y = top - 0.08;
      merged(head, [-1, 1].map(s => new THREE.ConeGeometry(0.1, 0.2, 4).rotateY(Math.PI / 4).translate(s * 0.17, top + 0.1, 0)), m);
      merged(head, [-1, 1].map(s => new THREE.ConeGeometry(0.05, 0.12, 4).rotateY(Math.PI / 4).translate(s * 0.17, top + 0.08, -0.04)), material('#f48fb1'));
      break;
    }
    case 'halo': {
      const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 24), material('#ffe082', { emissive: '#ffd54f', emissiveIntensity: 0.9 })));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = top + 0.22;
      break;
    }
    case 'antlers': {
      const g = [];
      for (const s of [-1, 1]) {
        g.push(boxAt(0.05, 0.3, 0.05, s * 0.16, top + 0.13, 0, 0, -s * 0.35));
        g.push(boxAt(0.04, 0.14, 0.04, s * 0.26, top + 0.22, 0, 0, -s * 1.0));
        g.push(boxAt(0.04, 0.12, 0.04, s * 0.2, top + 0.3, 0, 0, s * 0.3));
      }
      merged(head, g, material('#8d6e63'));
      add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), material('#e53935', { emissive: '#e53935', emissiveIntensity: 0.4 }))).position.set(0, 0.03, -0.28); // (a red nose!)
      break;
    }
    case 'beret': {
      const b = add(new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.3, 0.09, 18), m));
      b.position.set(0.04, top + 0.04, 0);
      b.rotation.z = -0.2;
      add(new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), m)).position.set(0.05, top + 0.1, 0);
      break;
    }
    case 'tiara': {
      const gold = material('#ffd54f', { metalness: 0.8, roughness: 0.25 });
      merged(head, [boxAt(0.4, 0.04, 0.04, 0, top + 0.02, -0.2), ...[[-0.15, 0.1], [-0.075, 0.15], [0, 0.21], [0.075, 0.15], [0.15, 0.1]].map(([x, h]) => boxAt(0.035, h, 0.03, x, top + 0.04 + h / 2, -0.2))], gold);
      add(new THREE.Mesh(new THREE.OctahedronGeometry(0.04), material(color, { emissive: color, emissiveIntensity: 0.6 }))).position.set(0, top + 0.17, -0.22);
      break;
    }
    case 'headband':
      add(box(0.56, 0.08, 0.56, m, 0, top - 0.07, 0));
      break;
    case 'visor':
      merged(head, [boxAt(0.56, 0.07, 0.56, 0, top - 0.05, 0), boxAt(0.5, 0.03, 0.26, 0, top - 0.07, -0.38, 0.15)], m);
      break;
    case 'sombrero': {
      const trim = material('#ffd54f');
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.74, 0.04, 24), m)).position.y = top;
      add(new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.03, 6, 28), trim)).rotation.x = Math.PI / 2;
      head.children[head.children.length - 1].position.y = top + 0.02;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.26, 0.36, 16), m)).position.y = top + 0.19;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.06, 16), trim)).position.y = top + 0.06;
      break;
    }
    case 'propeller': {
      // A beanie cap in four colors, with a propeller that spins.
      const seg = ['#e53935', '#fdd835', '#1e88e5', '#43a047'];
      seg.forEach((c, i) => {
        const q = add(new THREE.Mesh(new THREE.SphereGeometry(0.29, 8, 6, (i * Math.PI) / 2, Math.PI / 2, 0, Math.PI / 2), material(c)));
        q.position.y = top - 0.05;
      });
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 6), material('#9e9e9e'))).position.y = top + 0.27;
      const prop = new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(0.5, 0.02, 0.07), new THREE.BoxGeometry(0.07, 0.02, 0.5)]), material(color));
      prop.position.y = top + 0.34;
      prop.castShadow = true;
      head.add(prop);
      return { propeller: prop };
    }
    case 'flowercrown': {
      const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.025, 6, 20), material('#66bb6a')));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = top + 0.02;
      for (const [c, k] of [['#f48fb1', 0], ['#fff176', 1], ['#ffffff', 2], ['#ce93d8', 3]]) {
        const g = [];
        for (let i = k; i < 12; i += 4) {
          const a = (i / 12) * Math.PI * 2;
          g.push(new THREE.SphereGeometry(0.055, 6, 5).translate(Math.sin(a) * 0.27, top + 0.04, Math.cos(a) * 0.27));
        }
        merged(head, g, material(c));
      }
      break;
    }
    case 'viking': {
      const helmet = add(new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), material('#9aa3ad', { metalness: 0.8, roughness: 0.35 })));
      helmet.position.y = top - 0.04;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.07, 18), m)).position.y = top - 0.02;
      for (const s of [-1, 1]) {
        const horn = add(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 10), material('#f3ead2')));
        horn.position.set(s * 0.33, top + 0.1, 0);
        horn.rotation.z = -s * 0.9;
      }
      break;
    }
  }
}

function addCatEars(head, look) {
  const m = material(look.hair === 'none' ? look.skin : hairTint(look));
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 4), m);
    ear.position.set(s * 0.17, HEAD / 2 + 0.1, 0);
    ear.rotation.y = Math.PI / 4;
    ear.castShadow = true;
    head.add(ear);
  }
}

function addExtra(torso, look, parts) {
  const m = material(look.extraColor);
  if (look.extra === 'backpack') {
    torso.add(box(0.42, 0.46, 0.18, m, 0, 0, 0.23));
    torso.add(box(0.3, 0.16, 0.06, material(shadeHex(look.extraColor, 0.75)), 0, -0.1, 0.34));
    for (const x of [-0.15, 0.15]) torso.add(box(0.06, 0.6, 0.02, material(shadeHex(look.extraColor, 0.6)), x, 0.02, -0.15));
  } else if (look.extra === 'cape') {
    const pivot = new THREE.Group();
    pivot.position.set(0, TORSO.h / 2, 0.16);
    const cape = box(0.56, 0.95, 0.03, material(look.extraColor, { side: THREE.DoubleSide }), 0, -0.47, 0);
    pivot.add(cape);
    torso.add(pivot);
    parts.cape = pivot;
  } else if (look.extra === 'scarf') {
    // (Bought round town since v1.13: the scarf, pearls, a dino tail, a gold medal, a guitar, a teddy.)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 16), m);
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(1.15, 0.7, 1);
    ring.position.y = TORSO.h / 2 - 0.02;
    ring.castShadow = true;
    torso.add(ring);
    torso.add(box(0.12, 0.34, 0.05, material(shadeHex(look.extraColor, 0.85)), 0.12, TORSO.h / 2 - 0.2, -0.17));
  } else if (look.extra === 'necklace') {
    const g = [];
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI / 2 + (i / 8) * Math.PI;
      g.push(new THREE.SphereGeometry(0.03, 6, 5).translate(Math.sin(a) * 0.17, TORSO.h / 2 - 0.04 - Math.cos(a) * 0.1, -0.15));
    }
    merged(torso, g, material('#fafafa', { roughness: 0.2, metalness: 0.3 }));
  } else if (look.extra === 'dinotail') {
    const pivot = new THREE.Group();
    pivot.position.set(0, -TORSO.h / 2 + 0.1, 0.14);
    merged(pivot, [boxAt(0.22, 0.2, 0.3, 0, 0, 0.15, -0.3), boxAt(0.15, 0.14, 0.28, 0, -0.08, 0.42, -0.45), boxAt(0.09, 0.08, 0.22, 0, -0.18, 0.64, -0.55)], m);
    merged(pivot, [0.12, 0.36, 0.56].map((z, i) => new THREE.ConeGeometry(0.04, 0.1, 4).translate(0, 0.12 - i * 0.09, z)), material('#ffca28'));
    torso.add(pivot);
    parts.tail = pivot;
  } else if (look.extra === 'medal') {
    merged(torso, [boxAt(0.04, 0.24, 0.02, -0.07, TORSO.h / 2 - 0.1, -0.15, 0, 0.35), boxAt(0.04, 0.24, 0.02, 0.07, TORSO.h / 2 - 0.1, -0.15, 0, -0.35)], material(look.extraColor));
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 14), material('#ffd54f', { metalness: 0.85, roughness: 0.25, emissive: '#ffb300', emissiveIntensity: 0.2 }));
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, TORSO.h / 2 - 0.27, -0.16);
    torso.add(disc);
  } else if (look.extra === 'guitar') {
    const g = new THREE.Group();
    g.position.set(0, -0.02, 0.2);
    g.rotation.z = 0.6;
    merged(g, [new THREE.CylinderGeometry(0.17, 0.17, 0.08, 14).rotateX(Math.PI / 2).translate(0, -0.18, 0), new THREE.CylinderGeometry(0.13, 0.13, 0.08, 14).rotateX(Math.PI / 2).translate(0, 0.02, 0)], m);
    merged(g, [boxAt(0.06, 0.48, 0.04, 0, 0.36, 0), boxAt(0.09, 0.1, 0.05, 0, 0.62, 0)], material('#6d4c41'));
    torso.add(g);
  } else if (look.extra === 'teddy') {
    const fur = material('#a1887f'), g = [];
    g.push(new THREE.SphereGeometry(0.13, 10, 8).translate(0.12, 0.02, 0.24));
    g.push(new THREE.SphereGeometry(0.1, 10, 8).translate(0.12, 0.22, 0.26));
    for (const s of [-1, 1]) g.push(new THREE.SphereGeometry(0.04, 6, 5).translate(0.12 + s * 0.08, 0.31, 0.26));
    merged(torso, g, fur);
    torso.add(box(0.05, 0.04, 0.03, material('#3e2723'), 0.12, 0.21, 0.36));
  } else if (look.extra === 'wings') {
    const wm = material(look.extraColor, { emissive: look.extraColor, emissiveIntensity: 0.15, transparent: true, opacity: 0.9 });
    parts.wings = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.08, 0.1, 0.16);
      const wing = box(0.55, 0.5, 0.03, wm, s * 0.28, 0.1, 0);
      wing.rotation.z = s * 0.3;
      pivot.add(wing);
      pivot.rotation.y = s * 0.5;
      torso.add(pivot);
      parts.wings.push(pivot);
    }
  }
}

// ---------- Character ----------

export function buildCharacter(rawLook) {
  const look = sanitizeLook(rawLook);
  if (look.shirt === 'spacesuit') look.shirtColor = '#eceff1'; // (space suits are white)
  const group = new THREE.Group();
  const parts = { group, look };

  // Legs (pivot at the hips)
  const legMat = material(legTexture(look));
  const legMats = [legMat, legMat, material(look.pantsColor), material(look.shoesColor), legMat, legMat];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.13, HIP_Y, 0);
    pivot.add(box(LEG.w, LEG.h, LEG.d, legMats, 0, -LEG.h / 2, 0));
    group.add(pivot);
    parts[s < 0 ? 'legL' : 'legR'] = pivot;
  }
  if (look.pants === 'skirt' || look.pants === 'tutu' || isGown(look)) {
    // (A ball gown's skirt goes right down to the shoes; a tutu sticks out, all puffy.)
    const gown = look.shirt === 'gown', tutu = !isGown(look) && look.pants === 'tutu';
    const color = isGown(look) ? look.shirtColor : look.pantsColor;
    const skirt = new THREE.Mesh(gown ? new THREE.CylinderGeometry(0.3, 0.5, 0.66, 10) : tutu ? new THREE.CylinderGeometry(0.3, 0.55, 0.16, 12) : new THREE.CylinderGeometry(0.3, 0.42, isGown(look) ? 0.45 : 0.3, 8), material(color, tutu ? { transparent: true, opacity: 0.9 } : {}));
    skirt.position.y = HIP_Y - (gown ? 0.31 : tutu ? 0.06 : isGown(look) ? 0.2 : 0.13);
    skirt.rotation.y = Math.PI / 8;
    skirt.castShadow = true;
    group.add(skirt);
  }

  // Torso
  const side = material(look.shirt === 'striped' ? torsoTexture(look, false) : look.shirtColor);
  const torsoMats = [side, side, look.shirt === 'striped' ? material(look.shirtColor) : side, material(look.pantsColor), material(torsoTexture(look, false)), material(torsoTexture(look, true))];
  const torso = box(TORSO.w, TORSO.h, TORSO.d, torsoMats, 0, HIP_Y + TORSO.h / 2, 0);
  group.add(torso);
  parts.torso = torso;
  if (look.shirt === 'hoodie' || look.shirt === 'raincoat') torso.add(box(0.4, 0.16, 0.1, material(shadeHex(look.shirtColor, 0.85)), 0, TORSO.h / 2 - 0.02, 0.17));
  if (look.shirt === 'spacesuit') torso.add(box(0.36, 0.44, 0.14, material('#eceff1'), 0, 0.02, 0.21)); // (the air pack)
  addExtra(torso, look, parts);

  // Arms (pivot at the shoulders)
  const armMat = material(armTexture(look));
  const sleeveTop = material(sleeveFraction(look.shirt) ? look.shirtColor : look.skin);
  const armMats = [armMat, armMat, sleeveTop, material(look.skin), armMat, armMat];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * (TORSO.w / 2 + ARM.w / 2 + 0.01), NECK_Y - 0.04, 0);
    pivot.add(box(ARM.w, ARM.h, ARM.d, armMats, 0, -ARM.h / 2 + 0.04, 0));
    group.add(pivot);
    parts[s < 0 ? 'armL' : 'armR'] = pivot;
  }

  // Head (pivot at the neck). The face is on the -z side, which is "forward".
  const head = new THREE.Group();
  head.position.y = NECK_Y;
  const headInner = new THREE.Group();
  headInner.position.y = HEAD / 2;
  headInner.add(box(HEAD, HEAD, HEAD, headMaterials(look)));
  addHair(headInner, look);
  if (look.face === 'cat' && look.hat === 'none') addCatEars(headInner, look);
  const hat = addHat(headInner, look);
  if (hat?.propeller) parts.propeller = hat.propeller;
  head.add(headInner);
  group.add(head);
  parts.head = head;
  fewerDraws(parts);

  parts.dispose = () => {
    group.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const m of [].concat(o.material)) {
        m.map?.dispose();
        m.dispose();
      }
    });
  };
  return parts;
}

// ---------- Fewer things to draw (since v1.24) ----------
// A person used to be 15 to 25 things for the graphics chip to draw: every side of every box
// with its own picture or color was drawn by itself (shirt front, back and sides, sleeves,
// hands, shoes, the face, the hair...). With 20 people about, that was over 300 draws on the
// town square alone. Now all of a person's pictures and plain colors go on one picture sheet
// (an atlas), and each part that moves by itself (the body, each arm and leg, the head with its
// hair and hat) is joined into one mesh that uses it: about 6 draws a person, looking just the
// same. Shiny, glowing, see-through and moving bits (a cape, wings, a dino tail, a propeller)
// stay as they were.

// Matte, plain materials made by `material` (a picture or a color, nothing special).
const plain = m => m?.isMeshStandardMaterial && !m.transparent && m.side === THREE.FrontSide && m.metalness === 0 && m.roughness === 0.75 &&
  m.emissive.getHex() === 0 && !m.alphaTest && (m.map ? m.map.image instanceof HTMLCanvasElement && m.color.getHex() === 0xffffff : true);
const PAD = 2; // (each picture's edge pixels repeated round it, so neighbors don't bleed in from afar)
const SWATCH = 4; // (a plain color: a little square of it)
const SHEET_W = 256;

// Lays out every picture and color on one sheet. Returns the sheet's texture and, for each
// material, where its picture is: [x, y, w, h] in pixels (without the padding).
function makeSheet(mats) {
  const items = new Map(); // key -> { w, h, image | color, mats: [] }
  for (const m of mats) {
    const key = m.map ? m.map.uuid : `#${m.color.getHexString()}`;
    if (!items.has(key)) items.set(key, m.map ? { w: m.map.image.width, h: m.map.image.height, image: m.map.image, mats: [] } : { w: SWATCH, h: SWATCH, color: key, mats: [] });
    items.get(key).mats.push(m);
  }
  // Shelves, tallest first.
  const list = [...items.values()].sort((a, b) => b.h - a.h);
  let x = 0, y = 0, shelf = 0;
  for (const it of list) {
    const w = it.w + PAD * 2, h = it.h + PAD * 2;
    if (x + w > SHEET_W) {
      x = 0;
      y += shelf;
      shelf = 0;
    }
    it.x = x + PAD;
    it.y = y + PAD;
    x += w;
    shelf = Math.max(shelf, h);
  }
  const H = Math.ceil((y + shelf) / 4) * 4;
  const c = document.createElement('canvas');
  c.width = SHEET_W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const where = new Map();
  for (const it of list) {
    const { x: ix, y: iy, w, h } = it;
    if (it.color) {
      ctx.fillStyle = it.color;
      ctx.fillRect(ix - PAD, iy - PAD, w + PAD * 2, h + PAD * 2);
    } else {
      const img = it.image;
      ctx.drawImage(img, ix, iy);
      // The edges, stretched out into the padding (and the corners).
      ctx.drawImage(img, 0, 0, w, 1, ix, iy - PAD, w, PAD);
      ctx.drawImage(img, 0, h - 1, w, 1, ix, iy + h, w, PAD);
      ctx.drawImage(img, 0, 0, 1, h, ix - PAD, iy, PAD, h);
      ctx.drawImage(img, w - 1, 0, 1, h, ix + w, iy, PAD, h);
      for (const [sx, sy, dx, dy] of [[0, 0, -PAD, -PAD], [w - 1, 0, w, -PAD], [0, h - 1, -PAD, h], [w - 1, h - 1, w, h]]) ctx.drawImage(img, sx, sy, 1, 1, ix + dx, iy + dy, PAD, PAD);
    }
    for (const m of it.mats) where.set(m, it.color ? [ix + w / 2, iy + h / 2, 0, 0] : [ix, iy, w, h]);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return { tex, where, W: SHEET_W, H };
}

// One mesh's shape, moved into its part's own space, its picture coordinates moved onto the
// sheet. (Only what every mesh has: where, which way it faces, and the picture.)
function onSheet(mesh, toPart, sheet) {
  const src = mesh.geometry, geo = new THREE.BufferGeometry();
  for (const a of ['position', 'normal', 'uv']) geo.setAttribute(a, src.attributes[a].clone());
  const count = geo.attributes.position.count;
  geo.setIndex(src.index ? src.index.clone() : [...Array(count).keys()]);
  const uv = geo.attributes.uv, mats = [].concat(mesh.material);
  // Which material each vertex has (from the groups: a box's sides can each have their own).
  const ranges = src.groups.length && Array.isArray(mesh.material) ? src.groups : [{ start: 0, count: geo.index.count, materialIndex: 0 }];
  const done = new Uint8Array(count);
  for (const g of ranges) {
    const [x, y, w, h] = sheet.where.get(mats[g.materialIndex]);
    for (let i = g.start; i < g.start + g.count; i++) {
      const v = geo.index.getX(i);
      if (done[v]) continue;
      done[v] = 1;
      const u = uv.getX(v), t = uv.getY(v);
      uv.setXY(v, (x + u * w) / sheet.W, 1 - (y + (1 - t) * h) / sheet.H);
    }
  }
  return geo.applyMatrix4(toPart);
}

function fewerDraws(parts) {
  const { group } = parts;
  group.updateMatrixWorld(true);
  const roots = [group, parts.legL, parts.legR, parts.armL, parts.armR, parts.head];
  // (Things that move on their own: left as they are, with everything on them.)
  const keep = new Set([...roots, parts.cape, parts.tail, parts.propeller, ...(parts.wings || [])].filter(Boolean));
  const plan = [];
  for (const root of roots) {
    const meshes = [];
    const look = node => {
      for (const child of node.children) {
        if (keep.has(child) || !child.visible) continue;
        if (child.isMesh && !child.isInstancedMesh && [].concat(child.material).every(plain)) meshes.push(child);
        look(child);
      }
    };
    look(root);
    if (meshes.length) plan.push([root, meshes]);
  }
  if (!plan.length) return;
  const sheet = makeSheet([...new Set(plan.flatMap(([, meshes]) => meshes.flatMap(m => [].concat(m.material))))]);
  const mat = new THREE.MeshStandardMaterial({ map: sheet.tex, roughness: 0.75 });
  const inverse = new THREE.Matrix4(), toPart = new THREE.Matrix4();
  for (const [root, meshes] of plan) {
    inverse.copy(root.matrixWorld).invert();
    const geos = meshes.map(m => onSheet(m, toPart.multiplyMatrices(inverse, m.matrixWorld), sheet));
    const one = new THREE.Mesh(mergeGeometries(geos), mat);
    for (const g of geos) g.dispose();
    one.castShadow = true;
    // The old pieces go (anything hanging on one stays just where it was).
    for (const m of meshes) {
      for (const child of [...m.children]) m.parent.attach(child);
      m.parent.remove(m);
    }
    root.add(one);
  }
}

// Their own face, but furious: goes just in front of it (see Avatar.setMood).
export function angryFace(ch) {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(HEAD, HEAD), material(canvas(64, 64, ctx => drawFace(ctx, { ...ch.look, face: 'angry' }))));
  face.position.set(0, HEAD / 2, -HEAD / 2 - 0.006);
  face.rotation.y = Math.PI;
  return face;
}

// Poses the character. state: { walk, speed (0..1), pitch, swing (0..1, 1 = done),
// dance (seconds left), sitting, time, mood ('upset' or 'aim': see Avatar.setMood) }
export function animateCharacter(ch, s) {
  const t = s.time || 0;
  let swingL = 0, swingR = 0, legL = 0, legR = 0, armLz = 0, armRz = 0, bob = 0, headZ = 0, headY = 0;
  const walk = Math.sin(s.walk || 0) * (s.speed || 0) * 0.8;
  legL = walk;
  legR = -walk;
  swingL = -walk;
  swingR = walk;

  if (s.dance > 0) {
    const d = t * 8;
    armLz = -2.4 + Math.sin(d) * 0.4;
    armRz = 2.4 + Math.sin(d + Math.PI) * 0.4;
    swingL = swingR = 0;
    legL = Math.max(0, Math.sin(d)) * 0.5;
    legR = Math.max(0, -Math.sin(d)) * 0.5;
    bob = Math.abs(Math.sin(d)) * 0.08;
    headZ = Math.sin(d) * 0.2;
  } else if (s.wave > 0) {
    armRz = 2.6;
    swingR = Math.sin(t * 12) * 0.3;
  }
  // (A positive turn swings a leg or arm forward, the way the face looks.) `sit` blends
  // smoothly from standing (0) to sitting (1).
  const sit = s.sit ?? (s.sitting ? 1 : 0);
  if (sit > 0) {
    legL += (Math.PI / 2 - legL) * sit;
    legR += (Math.PI / 2 - legR) * sit;
    swingL += (0.55 - swingL) * sit;
    swingR += (0.55 - swingR) * sit;
  }
  // Crouching: knees forward and a little lower, arms out in front for balance.
  let crouchDrop = 0;
  if (s.crouch) {
    legL = 0.75 + walk * 0.4;
    legR = 0.75 - walk * 0.4;
    swingL = 0.6 - walk * 0.3;
    swingR = 0.6 + walk * 0.3;
    crouchDrop = 0.72 * (1 - Math.cos(0.75)) + 0.05;
  }
  if (s.swing !== undefined && s.swing < 1) swingR = -1.8 * Math.sin(s.swing * Math.PI);
  // Swimming (treading water): arms sweeping out to the sides and back, legs kicking.
  if (s.swim) {
    const k = t * 4.5;
    swingL = swingR = 0.5 + Math.sin(k) * 0.35;
    armLz = -1.6 - Math.cos(k) * 0.5;
    armRz = 1.6 + Math.cos(k) * 0.5;
    legL = Math.sin(k * 1.6) * 0.45;
    legR = -Math.sin(k * 1.6) * 0.45;
    bob = Math.sin(k) * 0.03;
  }

  if (s.mood === 'upset') {
    // Stamping their feet, shaking both fists, and shaking their head.
    const k = t * 11;
    legL = Math.max(0, Math.sin(k)) * 0.9;
    legR = Math.max(0, -Math.sin(k)) * 0.9;
    bob = Math.abs(Math.sin(k)) * 0.07;
    swingL = 2.3 + Math.sin(t * 24) * 0.3;
    swingR = 2.3 - Math.sin(t * 24) * 0.3;
    armLz = -0.5;
    armRz = 0.5;
    headY = Math.sin(t * 9) * 0.3;
  } else if (s.mood === 'aim') {
    // One arm up high with it in their hand, the other one pointing at you.
    swingR = 2.9 + Math.sin(t * 16) * 0.12;
    swingL = 1.5;
    armRz = 0.3;
  }

  ch.legL.rotation.x = legL;
  ch.legR.rotation.x = legR;
  ch.armL.rotation.set(swingL, 0, armLz * 0.5);
  ch.armR.rotation.set(swingR, 0, armRz * 0.5);
  ch.group.position.y = bob - crouchDrop;
  ch.head.rotation.set(Math.max(-0.8, Math.min(0.8, s.pitch || 0)), headY, headZ);
  if (ch.cape) ch.cape.rotation.x = 0.08 + (s.speed || 0) * 0.9 + Math.sin(t * 6) * 0.05 * (s.speed || 0);
  if (ch.propeller) ch.propeller.rotation.y = t * (4 + (s.speed || 0) * 14);
  if (ch.tail) ch.tail.rotation.y = Math.sin(t * 3) * 0.25 + Math.sin(s.walk || 0) * (s.speed || 0) * 0.3;
  if (ch.wings) {
    const flap = Math.sin(t * (s.flying ? 14 : 2)) * (s.flying ? 0.5 : 0.1);
    ch.wings[0].rotation.y = -0.5 - flap;
    ch.wings[1].rotation.y = 0.5 + flap;
  }
}

// ---------- Pets ----------

function petFace(kind, color) {
  return canvas(32, 32, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    const px = (x, y, c, pw = 1, ph = 1) => {
      ctx.fillStyle = c;
      ctx.fillRect(x * 4, y * 4, pw * 4, ph * 4);
    };
    if (kind === 'dragon') {
      px(1, 2, '#fff59d', 2, 2); px(5, 2, '#fff59d', 2, 2);
      px(2, 2, '#111', 1, 2); px(5, 2, '#111', 1, 2);
      px(2, 6, '#3a0d0d'); px(5, 6, '#3a0d0d');
      return;
    }
    px(1, 2, '#111', 2, 2); px(5, 2, '#111', 2, 2);
    px(1, 2, '#fff'); px(5, 2, '#fff');
    px(3, 4, kind === 'pig' ? '#e57373' : kind === 'bunny' || kind === 'cat' ? '#ff8fab' : '#222', 2, 1);
    px(3, 6, '#5d2a2a', 2, 1);
    px(0, 5, 'rgba(255,120,150,0.5)'); px(7, 5, 'rgba(255,120,150,0.5)');
  });
}

// A small blocky pet. Its front faces -z, like the characters.
export function buildPet(kind, color) {
  const group = new THREE.Group();
  const body = new THREE.Group(); // bobs up and down while hopping
  group.add(body);
  const m = material(color);
  const dark = material(shadeHex(color, 0.7));
  const light = material(shadeHex(color, 1.25));
  const pet = { group, body, kind, legs: [], wings: [] };

  const sizes = {
    dog: { w: 0.3, h: 0.26, d: 0.5, head: 0.3, leg: 0.2 },
    cat: { w: 0.24, h: 0.22, d: 0.44, head: 0.26, leg: 0.18 },
    bunny: { w: 0.28, h: 0.26, d: 0.34, head: 0.26, leg: 0.1 },
    pig: { w: 0.36, h: 0.3, d: 0.5, head: 0.3, leg: 0.14 },
    dragon: { w: 0.3, h: 0.28, d: 0.5, head: 0.3, leg: 0.16 },
  }[kind];
  const by = sizes.leg + sizes.h / 2;
  body.add(box(sizes.w, sizes.h, sizes.d, m, 0, by, 0));

  // Head with a face on the front.
  const faceMat = material(petFace(kind, color));
  const head = new THREE.Group();
  head.position.set(0, by + sizes.h * 0.45, -sizes.d / 2 - sizes.head * 0.3);
  head.add(box(sizes.head, sizes.head, sizes.head, [m, m, m, m, m, faceMat]));
  body.add(head);
  pet.head = head;

  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x * (sizes.w / 2 - 0.05), sizes.leg, z * (sizes.d / 2 - 0.07));
      pivot.add(box(0.08, sizes.leg, 0.08, dark, 0, -sizes.leg / 2, 0));
      body.add(pivot);
      pet.legs.push(pivot);
    }

  const tail = new THREE.Group();
  tail.position.set(0, by + sizes.h * 0.2, sizes.d / 2);
  body.add(tail);
  pet.tail = tail;
  const hs = sizes.head / 2;
  switch (kind) {
    case 'dog':
      tail.add(box(0.06, 0.06, 0.24, m, 0, 0.06, 0.1)).rotation.x = 0.6;
      for (const x of [-1, 1]) head.add(box(0.07, 0.16, 0.12, dark, x * (hs + 0.03), 0.02, 0));
      head.add(box(0.14, 0.1, 0.1, light, 0, -0.07, -hs - 0.04));
      break;
    case 'cat':
      tail.add(box(0.05, 0.3, 0.05, m, 0, 0.15, 0.02));
      for (const x of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.11, 4), m);
        ear.position.set(x * 0.08, hs + 0.04, 0);
        ear.rotation.y = Math.PI / 4;
        head.add(ear);
      }
      break;
    case 'bunny':
      tail.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), material('#ffffff')));
      for (const x of [-1, 1]) head.add(box(0.06, 0.26, 0.04, m, x * 0.07, hs + 0.12, 0.02));
      break;
    case 'pig':
      head.add(box(0.14, 0.1, 0.06, material(shadeHex(color, 0.85)), 0, -0.04, -hs - 0.03));
      tail.add(box(0.04, 0.04, 0.1, m, 0, 0.04, 0.04)).rotation.x = -0.8;
      for (const x of [-1, 1]) head.add(box(0.07, 0.06, 0.04, dark, x * 0.09, hs + 0.02, 0));
      break;
    case 'dragon': {
      tail.add(box(0.1, 0.08, 0.34, m, 0, 0, 0.16));
      for (let i = 0; i < 3; i++) body.add(box(0.05, 0.08, 0.06, material('#ffd84a'), 0, by + sizes.h / 2 + 0.04, -0.12 + i * 0.12));
      for (const x of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), material('#fff3c4'));
        horn.position.set(x * 0.08, hs + 0.05, 0.03);
        head.add(horn);
        const pivot = new THREE.Group();
        pivot.position.set(x * sizes.w / 2, by + sizes.h / 2, 0);
        const wing = box(0.36, 0.03, 0.26, material(shadeHex(color, 1.3), { side: THREE.DoubleSide }), x * 0.18, 0, 0);
        pivot.add(wing);
        body.add(pivot);
        pet.wings.push(pivot);
      }
      break;
    }
  }
  pet.size = sizes;
  pet.bodyY = by;
  group.traverse(o => o.isMesh && (o.castShadow = true));
  pet.dispose = () => group.traverse(o => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const mat of [].concat(o.material)) {
      mat.map?.dispose();
      mat.dispose();
    }
  });
  return pet;
}

// A hat (or bow, sunglasses or cape) from the Pet Shop on a pet: 'none' takes it off.
export function setPetHat(pet, hat) {
  if (pet.hat === hat) return;
  if (pet.hatGroup) {
    pet.hatGroup.parent.remove(pet.hatGroup);
    pet.hatGroup.traverse(o => o.isMesh && (o.geometry.dispose(), o.material.dispose()));
    pet.hatGroup = null;
  }
  pet.hat = hat;
  if (!hat || hat === 'none') return;
  const g = new THREE.Group();
  const hs = pet.size.head / 2;
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
  const add = (geo, m, x, y, z) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  switch (hat) {
    case 'party': {
      add(new THREE.ConeGeometry(0.075, 0.2, 14), mat('#e040fb'), 0, hs + 0.1, 0.02).rotation.z = 0.15;
      add(new THREE.SphereGeometry(0.03, 8, 6), mat('#ffeb3b'), -0.015, hs + 0.205, 0.02);
      for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.06 - i * 0.017, 0.008, 4, 14).rotateX(Math.PI / 2), mat(['#ffeb3b', '#4dd0e1', '#ff7043'][i]), 0.006 * i, hs + 0.035 + i * 0.05, 0.02);
      break;
    }
    case 'crown': {
      const gold = mat('#ffc107', { metalness: 0.8, roughness: 0.25 });
      add(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#ffc107', metalness: 0.8, roughness: 0.25, side: THREE.DoubleSide }), 0, hs + 0.03, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        add(new THREE.ConeGeometry(0.022, 0.06, 4), gold, Math.cos(a) * 0.08, hs + 0.085, Math.sin(a) * 0.08);
      }
      add(new THREE.SphereGeometry(0.018, 8, 6), mat('#e53935', { emissive: '#5a0000' }), 0, hs + 0.03, -0.085);
      break;
    }
    case 'bow': {
      const pink = mat('#ff4f9a');
      for (const x of [-1, 1]) add(new THREE.ConeGeometry(0.075, 0.13, 4).rotateZ(-x * Math.PI / 2), pink, x * 0.075, hs + 0.05, 0.02); // (the two loops, pointing in)
      add(new THREE.SphereGeometry(0.042, 8, 6), pink, 0, hs + 0.05, 0.02);
      break;
    }
    case 'shades': {
      const black = mat('#111111', { roughness: 0.15, metalness: 0.4 });
      for (const x of [-1, 1]) add(new THREE.BoxGeometry(0.085, 0.055, 0.02), black, x * 0.06, 0.04, -hs - 0.012);
      add(new THREE.BoxGeometry(0.05, 0.015, 0.02), black, 0, 0.055, -hs - 0.012);
      for (const x of [-1, 1]) add(new THREE.BoxGeometry(0.012, 0.015, hs * 1.6), black, x * (hs + 0.004), 0.055, -hs * 0.2);
      break;
    }
    case 'cape': {
      // On the back, not the head: hung from the shoulders and flowing out behind.
      const red = new THREE.MeshStandardMaterial({ color: '#e53935', roughness: 0.6, side: THREE.DoubleSide });
      const cape = new THREE.Mesh(new THREE.PlaneGeometry(pet.size.w + 0.08, pet.size.d * 0.9).rotateX(-Math.PI / 2 + 0.25), red);
      cape.position.set(0, pet.bodyY + pet.size.h / 2 + 0.02, 0.02);
      cape.castShadow = true;
      g.add(cape);
      add(new THREE.BoxGeometry(pet.size.w + 0.04, 0.04, 0.05), mat('#ffd54f'), 0, pet.bodyY + pet.size.h / 2 + 0.01, -pet.size.d / 2 + 0.06);
      pet.body.add(g);
      pet.hatGroup = g;
      return;
    }
  }
  pet.head.add(g);
  pet.hatGroup = g;
}

// moving: 0..1, time in seconds
export function animatePet(pet, moving, time) {
  const hop = pet.kind === 'bunny' ? 14 : 12;
  const swing = Math.sin(time * hop) * 0.7 * moving;
  pet.legs.forEach((l, i) => (l.rotation.x = i % 3 === 0 ? swing : -swing));
  pet.body.position.y = pet.kind === 'bunny' ? Math.abs(Math.sin(time * 7)) * 0.18 * moving : Math.abs(Math.sin(time * hop)) * 0.03 * moving;
  pet.tail.rotation.y = Math.sin(time * (pet.kind === 'dog' ? 14 : 3)) * (pet.kind === 'dog' ? 0.6 : 0.3);
  pet.head.rotation.x = Math.sin(time * 2) * 0.08;
  if (pet.kind === 'dragon') {
    // Dragons fly beside you.
    pet.body.position.y = 0.9 + Math.sin(time * 3) * 0.12;
    pet.wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * Math.sin(time * 10) * 0.6));
  }
}
