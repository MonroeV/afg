// Land claims: a player can claim up to 18 x 18 blocks (from the ground to the sky), and up to
// 48 x 48 with More Land from the Luxe Store (since v1.42: home land, not vacation land).
// Only someone using the owner's name can build or break there. Doors still work for everyone.

// Whose: "Mia's", but "…Latter-day Saints'" (a name ending in s just gets the apostrophe).
export const possessive = name => (/s$/i.test(name) ? `${name}'` : `${name}'s`);

export const CLAIM_MAX = 18; // longest side, in blocks
export const LAND_STEP = 6, LAND_STEPS = 5; // More Land: this much longer each time, this many times
export const landMax = more => CLAIM_MAX + LAND_STEP * Math.max(0, Math.min(LAND_STEPS, Math.floor(more) || 0));
export const isleMax = more => CLAIM_MAX + LAND_STEP * Math.max(0, Math.min(ISLE_STEPS, Math.floor(more) || 0)); // (More Island Land)
export const ISLE_STEPS = 3;
// Which piece of someone's land it is: 'home', 'vacation', or 'isle' (on Paradise Island, as well
// as the others; since v1.49).
export const landKind = c => (c.isle ? 'isle' : c.vacation ? 'vacation' : 'home');
export const CLAIM_EXPIRE_DAYS = 30;

export const nameKey = name => String(name || '').trim().toLowerCase();

export function normalizeRect(x0, z0, x1, z1) {
  return { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) };
}

export function claimSize(r) {
  return [r.x1 - r.x0 + 1, r.z1 - r.z0 + 1];
}

export function claimSizeOk(r, max = CLAIM_MAX) {
  const [w, d] = claimSize(r);
  return w >= 1 && d >= 1 && w <= max && d <= max;
}

export function claimAt(claims, x, z) {
  for (const c of claims) if (x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1) return c;
  return null;
}

export function rectsOverlap(a, b) {
  return a.x0 <= b.x1 && a.x1 >= b.x0 && a.z0 <= b.z1 && a.z1 >= b.z0;
}

// Marking out land that's partly on your own already (old) makes that bigger: the two together, if
// that's not too big. (All inside it: just what you marked, to make it smaller.)
export function growRect(rect, old, max) {
  if (!old || !rectsOverlap(rect, old)) return rect;
  if (rect.x0 >= old.x0 && rect.x1 <= old.x1 && rect.z0 >= old.z0 && rect.z1 <= old.z1) return rect;
  const both = { x0: Math.min(rect.x0, old.x0), z0: Math.min(rect.z0, old.z0), x1: Math.max(rect.x1, old.x1), z1: Math.max(rect.z1, old.z1) };
  return claimSizeOk(both, max) ? both : rect;
}

// Can this player change the block at (x, z)?
export function canBuild(claims, name, x, z) {
  const c = claimAt(claims, x, z);
  return !c || c.key === nameKey(name);
}
