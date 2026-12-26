// Shared ship geometry, multi-deck platforms, ramps, jump pads, and physics constants
// Used by both Node.js server and browser Three.js client

export const SHIP = {
  HALF_WIDTH: 7.8,
  MIN_Z: -16.5, // Bow tip
  MAX_Z: 16.2,  // Stern edge
  DECK_Y: 0,
  WATER_Y: -3.2,
  POOL: {
    minX: -3.2,
    maxX: 3.2,
    minZ: -2.6,
    maxZ: 2.8,
    depth: -0.35
  },
  // Tier 2 & Tier 3 elevated walkable platforms (can walk BOTH underneath and on top!)
  PLATFORMS: [
    // Tier 2 — Forward Upper Sun Deck (bow)
    { id: 't2_bow', minX: -6.8, maxX: 6.8, minZ: -11.4, maxZ: -5.2, y: 2.8, thickness: 0.35, color: '#d49a5d', trim: '#1d3557' },
    // Tier 2 — Aft Upper Party Deck (stern)
    { id: 't2_stern', minX: -6.8, maxX: 6.8, minZ: 8.8, maxZ: 15.6, y: 2.8, thickness: 0.35, color: '#d49a5d', trim: '#e63946' },
    // Tier 3 — Center Sky Bridge connecting Bow Tier 2 & Stern Tier 2 high above the pool!
    { id: 't3_skybridge', minX: -1.9, maxX: 1.9, minZ: -5.3, maxZ: 8.9, y: 5.2, thickness: 0.28, color: '#f8fafc', trim: '#0ea5e9' },
    // Tier 3 — Bridge / Wheelhouse Roof Lookout (highest perch on the ship!)
    { id: 't3_roof', minX: -3.8, maxX: 3.8, minZ: -15.4, maxZ: -11.3, y: 5.0, thickness: 0.3, color: '#1d3557', trim: '#ffd166' }
  ],
  // Walkable ramps connecting vertical tiers (smooth height lerp along axis)
  RAMPS: [
    // Port (-X): Main Deck (z=-0.6, y=0) -> Bow Tier 2 (z=-5.3, y=2.8)
    { id: 'r_bow_l', minX: -6.7, maxX: -4.6, minZ: -5.3, maxZ: -0.6, axis: 'z', yAtMin: 2.8, yAtMax: 0.0 },
    // Starboard (+X): Main Deck (z=-0.6, y=0) -> Bow Tier 2 (z=-5.3, y=2.8)
    { id: 'r_bow_r', minX: 4.6, maxX: 6.7, minZ: -5.3, maxZ: -0.6, axis: 'z', yAtMin: 2.8, yAtMax: 0.0 },
    // Port (-X): Main Deck (z=4.2, y=0) -> Stern Tier 2 (z=8.9, y=2.8)
    { id: 'r_stern_l', minX: -6.7, maxX: -4.6, minZ: 4.2, maxZ: 8.9, axis: 'z', yAtMin: 0.0, yAtMax: 2.8 },
    // Starboard (+X): Main Deck (z=4.2, y=0) -> Stern Tier 2 (z=8.9, y=2.8)
    { id: 'r_stern_r', minX: 4.6, maxX: 6.7, minZ: 4.2, maxZ: 8.9, axis: 'z', yAtMin: 0.0, yAtMax: 2.8 },
    // Center ramp: Bow Tier 2 (z=-10.2, y=2.8) -> Bridge Roof (z=-11.6, y=5.0)
    { id: 'r_roof_c', minX: -1.6, maxX: 1.6, minZ: -11.6, maxZ: -8.6, axis: 'z', yAtMin: 5.0, yAtMax: 2.8 },
    // Center ramp: Bow Tier 2 (z=-7.2, y=2.8) -> Sky Bridge (z=-5.2, y=5.2)
    { id: 'r_sky_bow', minX: -1.7, maxX: 1.7, minZ: -8.3, maxZ: -5.2, axis: 'z', yAtMin: 2.8, yAtMax: 5.2 },
    // Center ramp: Stern Tier 2 (z=12.0, y=2.8) -> Sky Bridge (z=8.8, y=5.2)
    { id: 'r_sky_stern', minX: -1.7, maxX: 1.7, minZ: 8.8, maxZ: 12.0, axis: 'z', yAtMin: 5.2, yAtMax: 2.8 }
  ],
  // Bouncy inflatable jump pads launching players to upper decks!
  JUMP_PADS: [
    // Main deck left & right -> launch to Tier 2 / Sky level
    { id: 'jp_mid_l', x: -3.9, z: 1.8, y: 0.0, r: 0.92, power: 13.8 },
    { id: 'jp_mid_r', x: 3.9, z: 1.8, y: 0.0, r: 0.92, power: 13.8 },
    // Bow Tier 2 -> launch high toward Sky Bridge / Roof
    { id: 'jp_bow_l', x: -4.2, z: -8.6, y: 2.8, r: 0.85, power: 12.8 },
    // Stern Tier 2 -> launch high toward Sky Bridge
    { id: 'jp_stern_r', x: 4.2, z: 12.4, y: 2.8, r: 0.85, power: 12.8 }
  ],
  // Solid cylindrical obstacles on deck (with vertical height!)
  PILLARS: [
    // Dual funnels moved slightly outward so the center Sky Bridge runs cleanly between them!
    { x: -3.7, z: -12.6, r: 1.25, h: 9.2, kind: 'funnel' },
    { x: 3.7, z: -12.6, r: 1.25, h: 9.2, kind: 'funnel' },
    // Umbrellas on Main Deck & Tier 2
    { x: -5.4, z: 1.8, r: 0.35, h: 2.4, y: 0, kind: 'umbrella' },
    { x: 5.4, z: 1.8, r: 0.35, h: 2.4, y: 0, kind: 'umbrella' },
    { x: -4.8, z: 13.4, r: 0.35, h: 2.4, y: 2.8, kind: 'umbrella' },
    { x: 4.8, z: -6.8, r: 0.35, h: 2.4, y: 2.8, kind: 'umbrella' }
  ],
  // Wheelhouse / bridge cabin at bow (solid up to y = 5.0, roof is walkable!)
  BRIDGE: {
    minX: -3.8,
    maxX: 3.8,
    minZ: -15.4,
    maxZ: -11.3,
    topY: 5.0
  },
  // Protective railing segments along Tier 1 edges (leaving big open knockout gaps!)
  RAILINGS: [
    // Port (-X) segments
    { side: 'x', coord: -7.55, from: -11.2, to: -6.0, y: 0 },
    { side: 'x', coord: -7.55, from: -1.8, to: 1.6, y: 0 },
    { side: 'x', coord: -7.55, from: 6.2, to: 10.6, y: 0 },
    // Starboard (+X) segments
    { side: 'x', coord: 7.55, from: -11.2, to: -6.0, y: 0 },
    { side: 'x', coord: 7.55, from: -1.8, to: 1.6, y: 0 },
    { side: 'x', coord: 7.55, from: 6.2, to: 10.6, y: 0 },
    // Stern (+Z) corner rails (big center gap!)
    { side: 'z', coord: 15.95, from: -7.4, to: -3.6, y: 0 },
    { side: 'z', coord: 15.95, from: 3.6, to: 7.4, y: 0 }
  ]
};

export function getShipHalfWidthAtZ(z) {
  if (z >= -9.0) {
    if (z <= 14.0) return SHIP.HALF_WIDTH;
    const t = Math.min(1, (z - 14.0) / (SHIP.MAX_Z - 14.0));
    return SHIP.HALF_WIDTH * (1 - 0.14 * t * t);
  }
  const t = Math.min(1, (-9.0 - z) / (-9.0 - SHIP.MIN_Z));
  return SHIP.HALF_WIDTH * Math.max(0.18, Math.cos(t * Math.PI * 0.48));
}

export function isOnShipDeck(x, z, margin = 0.25) {
  if (z < SHIP.MIN_Z - margin || z > SHIP.MAX_Z + margin) return false;
  const hw = getShipHalfWidthAtZ(z) + margin;
  return Math.abs(x) <= hw;
}

export function isInPool(x, z) {
  const p = SHIP.POOL;
  return x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ;
}

/**
 * Returns every walkable surface height at world (x, z) on the multi-deck ship.
 * Used for true vertical multi-layer collision & jumping.
 */
export function getAllSurfaceHeightsAt(x, z, margin = 0.15) {
  const heights = [];

  if (isOnShipDeck(x, z, margin)) {
    if (isInPool(x, z)) heights.push(SHIP.POOL.depth);
    else heights.push(SHIP.DECK_Y);
  }

  for (const pl of SHIP.PLATFORMS) {
    if (x >= pl.minX - margin && x <= pl.maxX + margin && z >= pl.minZ - margin && z <= pl.maxZ + margin) {
      heights.push(pl.y);
    }
  }

  for (const r of SHIP.RAMPS) {
    if (x >= r.minX - margin && x <= r.maxX + margin && z >= r.minZ - margin && z <= r.maxZ + margin) {
      let t = 0;
      if (r.axis === 'z') t = (z - r.minZ) / (r.maxZ - r.minZ);
      else t = (x - r.minX) / (r.maxX - r.minX);
      t = Math.max(0, Math.min(1, t));
      heights.push(r.yAtMin + (r.yAtMax - r.yAtMin) * t);
    }
  }

  return heights;
}

/**
 * Returns the highest walkable surface height at (x, z) that is at or just below refY + stepUp.
 * Returns null if player is over open ocean.
 */
export function getSupportHeightAt(x, z, refY, stepUp = 0.72) {
  const heights = getAllSurfaceHeightsAt(x, z, 0.22);
  let best = null;
  for (const h of heights) {
    if (h <= refY + stepUp) {
      if (best === null || h > best) best = h;
    }
  }
  return best;
}

// Convenience helper returning the highest surface at (x, z) (used for spawning coins/crown on top decks)
export function getDeckHeightAt(x, z) {
  const heights = getAllSurfaceHeightsAt(x, z, 0.05);
  if (heights.length === 0) return SHIP.DECK_Y;
  return Math.max(...heights);
}

export const GAME_MODES = {
  KNOCKOUT: {
    id: 'knockout',
    name: '甲板乱斗',
    desc: '把其他水手撞进大海，坚持到最后！',
    duration: 90,
    icon: '🥊'
  },
  CROWN: {
    id: 'crown',
    name: '船长帽争夺',
    desc: '抢夺金色船长帽并保持穿戴，得分最高获胜！',
    duration: 75,
    icon: '👑'
  },
  SURVIVOR: {
    id: 'survivor',
    name: '巨浪寻宝',
    desc: '躲避巨浪与滚动泳圈，收集多层甲板金币！',
    duration: 70,
    icon: '🪙'
  }
};

export const MODE_LIST = ['knockout', 'crown', 'survivor'];

export const PLAYER_COLORS = [
  '#ff5a5f', // Coral Red
  '#2ec4b6', // Turquoise
  '#ffbe0b', // Sunny Yellow
  '#5e60ce', // Royal Indigo
  '#ff9f1c', // Tangerine
  '#4cc9f0', // Sky Cyan
  '#f15bb5', // Bubblegum Pink
  '#80ed99'  // Mint Green
];

export const HAT_STYLES = ['sailor', 'captain', 'bucket', 'visor', 'pirate', 'bandana'];

export const EMOTES = {
  1: '👋',
  2: '😂',
  3: '🔥',
  4: '👑'
};

export const PHYSICS = {
  TICK_RATE: 30,
  PLAYER_RADIUS: 0.56,
  MOVE_SPEED: 7.6,
  POOL_SPEED_MULT: 0.8,
  ACCEL: 28,
  FRICTION: 10,
  GRAVITY: 26,
  JUMP_FORCE: 10.6,
  DASH_SPEED: 18.5,
  DASH_DURATION: 0.22,
  DASH_COOLDOWN: 1.05,
  DASH_KNOCKBACK: 14.5,
  BUMP_RADIUS: 3.1,
  BUMP_KNOCKBACK: 13.0,
  BUMP_COOLDOWN: 2.5,
  WAVE_SLIDE_FORCE: 8.8
};

// Varied spawn points across Tier 1 AND Tier 2!
export const SPAWN_POINTS = [
  { x: -3.8, z: -7.5, y: 2.8 }, // Bow Tier 2 Left
  { x: 3.8, z: -7.5, y: 2.8 },  // Bow Tier 2 Right
  { x: -3.6, z: 11.8, y: 2.8 }, // Stern Tier 2 Left
  { x: 3.6, z: 11.8, y: 2.8 },  // Stern Tier 2 Right
  { x: -4.2, z: 0.4, y: 0.0 },  // Main Deck Left
  { x: 4.2, z: 0.4, y: 0.0 },   // Main Deck Right
  { x: 0.0, z: 1.8, y: 5.2 },   // Sky Bridge Center!
  { x: 0.0, z: -13.2, y: 5.0 }  // Wheelhouse Roof!
];
