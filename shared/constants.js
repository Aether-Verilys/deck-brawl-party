// Shared geometry & Game Jam constants for 《别扶我！》(Don't Save Me!)
// 3 interlocking systems: (1) Rising Flood (2) Real Center-of-Mass Tilt (3) Swim / Boarding / Save-or-Kick Drama

export const SHIP = {
  HALF_WIDTH: 11.5,
  MIN_Z: -25.0,
  MAX_Z: 24.0,
  DECK_Y: 0,
  BASE_WATER_Y: -6.2,
  POOL: { minX: -4.0, maxX: 4.0, minZ: -3.2, maxZ: 3.4, depth: -0.35 },
  LOWER_DECK: { id: 't0_lower', minX: -9.8, maxX: 9.8, minZ: -16.5, maxZ: 20.5, y: -3.4, thickness: 0.45 },
  FLOOR_HOLES: [
    { id: 'hole_port', minX: -9.2, maxX: -5.8, minZ: -6.2, maxZ: 3.6 },
    { id: 'hole_stbd', minX: 5.8, maxX: 9.2, minZ: -6.2, maxZ: 3.6 },
    { id: 'hole_stern', minX: -2.8, maxX: 2.8, minZ: 5.2, maxZ: 12.6 }
  ],
  PLATFORMS: [
    { id: 't2_bow', minX: -9.8, maxX: 9.8, minZ: -18.0, maxZ: -9.0, y: 3.2, thickness: 0.38, color: '#d49a5d', trim: '#1d3557' },
    { id: 't2_stern', minX: -9.8, maxX: 9.8, minZ: 13.4, maxZ: 22.8, y: 3.2, thickness: 0.38, color: '#d49a5d', trim: '#e63946' },
    { id: 't3_skybridge', minX: -2.4, maxX: 2.4, minZ: -9.2, maxZ: 13.6, y: 6.0, thickness: 0.3, color: '#f8fafc', trim: '#0ea5e9' },
    { id: 't3_roof', minX: -5.4, maxX: 5.4, minZ: -23.4, maxZ: -17.9, y: 5.8, thickness: 0.32, color: '#1d3557', trim: '#ffd166' }
  ],
  RAMPS: [
    { id: 'r_low_port', minX: -8.9, maxX: -6.1, minZ: -5.8, maxZ: 1.4, axis: 'z', yAtMin: 0.0, yAtMax: -3.4 },
    { id: 'r_low_stbd', minX: 6.1, maxX: 8.9, minZ: -5.8, maxZ: 1.4, axis: 'z', yAtMin: 0.0, yAtMax: -3.4 },
    { id: 'r_low_stern', minX: -2.4, maxX: 2.4, minZ: 5.4, maxZ: 12.4, axis: 'z', yAtMin: 0.0, yAtMax: -3.4 },
    { id: 'r_bow_l', minX: -9.6, maxX: -6.6, minZ: -9.2, maxZ: -3.0, axis: 'z', yAtMin: 3.2, yAtMax: 0.0 },
    { id: 'r_bow_r', minX: 6.6, maxX: 9.6, minZ: -9.2, maxZ: -3.0, axis: 'z', yAtMin: 3.2, yAtMax: 0.0 },
    { id: 'r_stern_l', minX: -9.6, maxX: -6.6, minZ: 6.6, maxZ: 13.5, axis: 'z', yAtMin: 0.0, yAtMax: 3.2 },
    { id: 'r_stern_r', minX: 6.6, maxX: 9.6, minZ: 6.6, maxZ: 13.5, axis: 'z', yAtMin: 0.0, yAtMax: 3.2 },
    { id: 'r_roof_c', minX: -2.1, maxX: 2.1, minZ: -18.2, maxZ: -13.6, axis: 'z', yAtMin: 5.8, yAtMax: 3.2 },
    { id: 'r_sky_bow', minX: -2.2, maxX: 2.2, minZ: -13.0, maxZ: -9.0, axis: 'z', yAtMin: 3.2, yAtMax: 6.0 },
    { id: 'r_sky_stern', minX: -2.2, maxX: 2.2, minZ: 13.4, maxZ: 17.8, axis: 'z', yAtMin: 6.0, yAtMax: 3.2 }
  ],
  JUMP_PADS: [
    { id: 'jp_low_l', x: -7.5, z: 2.6, y: -3.4, r: 0.95, power: 15.2 },
    { id: 'jp_low_r', x: 7.5, z: 2.6, y: -3.4, r: 0.95, power: 15.2 },
    { id: 'jp_low_c', x: 0.0, z: 10.6, y: -3.4, r: 0.95, power: 15.2 },
    { id: 'jp_mid_l', x: -4.9, z: -4.8, y: 0.0, r: 0.95, power: 14.8 },
    { id: 'jp_mid_r', x: 4.9, z: -4.8, y: 0.0, r: 0.95, power: 14.8 },
    { id: 'jp_bow_l', x: -5.8, z: -13.6, y: 3.2, r: 0.9, power: 13.8 },
    { id: 'jp_stern_r', x: 5.8, z: 18.2, y: 3.2, r: 0.9, power: 13.8 }
  ],
  PILLARS: [
    { x: -5.8, z: -20.2, r: 1.55, h: 11.2, y: 0, kind: 'funnel' },
    { x: 5.8, z: -20.2, r: 1.55, h: 11.2, y: 0, kind: 'funnel' },
    { x: -4.9, z: 2.2, r: 0.35, h: 2.4, y: 0, kind: 'umbrella' },
    { x: 4.9, z: 2.2, r: 0.35, h: 2.4, y: 0, kind: 'umbrella' },
    { x: -6.8, z: 19.6, r: 0.35, h: 2.4, y: 3.2, kind: 'umbrella' },
    { x: 6.8, z: -11.6, r: 0.35, h: 2.4, y: 3.2, kind: 'umbrella' },
    { x: -3.2, z: -9.8, r: 1.05, h: 3.0, y: -3.4, kind: 'engine' },
    { x: 3.2, z: -9.8, r: 1.05, h: 3.0, y: -3.4, kind: 'engine' }
  ],
  BRIDGE: { minX: -5.4, maxX: 5.4, minZ: -23.4, maxZ: -17.9, topY: 5.8 },
  RAILINGS: [
    { side: 'x', coord: -11.2, from: -16.8, to: -10.5, y: 0 },
    { side: 'x', coord: -11.2, from: -3.0, to: 3.5, y: 0 },
    { side: 'x', coord: -11.2, from: 11.5, to: 18.0, y: 0 },
    { side: 'x', coord: 11.2, from: -16.8, to: -10.5, y: 0 },
    { side: 'x', coord: 11.2, from: -3.0, to: 3.5, y: 0 },
    { side: 'x', coord: 11.2, from: 11.5, to: 18.0, y: 0 },
    { side: 'z', coord: 23.6, from: -10.4, to: -4.8, y: 0 },
    { side: 'z', coord: 23.6, from: 4.8, to: 10.4, y: 0 }
  ]
};

// 4 glowing emerald Boarding Ladders (上船口) around the cruise ship hull!
// Swimming players can swim here and press E/Space to climb back aboard before drowning!
export const BOARDING_LADDERS = [
  { id: 'lad_port_mid', x: -12.1, z: -6.8, boardX: -9.6, boardZ: -6.8, boardY: 0.0 },
  { id: 'lad_stbd_mid', x: 12.1, z: -6.8, boardX: 9.6, boardZ: -6.8, boardY: 0.0 },
  { id: 'lad_stern_c',  x: 0.0,   z: 24.6, boardX: 0.0,  boardZ: 21.0, boardY: 3.2 },
  { id: 'lad_port_aft', x: -12.1, z: 16.5, boardX: -9.0, boardZ: 16.5, boardY: 3.2 },
  { id: 'lad_stbd_aft', x: 12.1,  z: 16.5, boardX: 9.0,  boardZ: 16.5, boardY: 3.2 }
];

// High-value Jewel spawn spots — densely packed in Tier 0 Lower Deck to tempt greedy players!
export const JEWEL_SPOTS = [
  // 0层底舱 (HIGH REWARD, FLOODED FIRST!)
  { x: 0.0, y: -3.4, z: -12.0, value: 12 },
  { x: -4.5, y: -3.4, z: -6.0, value: 10 },
  { x: 4.5, y: -3.4, z: -6.0, value: 10 },
  { x: -4.0, y: -3.4, z: 15.8, value: 10 },
  { x: 4.0, y: -3.4, z: 15.8, value: 10 },
  { x: 0.0, y: -3.4, z: 1.5, value: 12 },
  // 1层主甲板
  { x: 0.0, y: -0.35, z: 0.0, value: 10 },
  { x: -9.4, y: 0.0, z: -1.0, value: 8 },
  { x: 9.4, y: 0.0, z: -1.0, value: 8 },
  // 2层观景甲板
  { x: -6.0, y: 3.2, z: -13.0, value: 8 },
  { x: 6.0, y: 3.2, z: -13.0, value: 8 },
  // 3层高空 (final showdown!)
  { x: 0.0, y: 6.0, z: 2.0, value: 15 },
  { x: 0.0, y: 5.8, z: -20.8, value: 15 }
];

// Heavy movable Ballast Iron Crates (压舱铁箱) — push them left/right to tilt the WHOLE ship!
export const INITIAL_BALLAST = [
  { x: -3.2, y: 0.0, z: -6.2, mass: 3.2 },
  { x: 3.2,  y: 0.0, z: -6.2, mass: 3.2 },
  { x: -2.0, y: 3.2, z: -14.2, mass: 2.8 },
  { x: 2.0,  y: 3.2, z: 18.0, mass: 2.8 },
  { x: -1.8, y: -3.4, z: 15.0, mass: 3.5 },
  { x: 1.8,  y: -3.4, z: 15.0, mass: 3.5 }
];

// 8 classic Lifeboat (骇浪求生) Crew Professions with 3D animal avatars & subtle perks!
export const PROFESSIONS = [
  { id: 'captain',   name: '船长',   icon: '👑', avatar: 'shiba',   perk: '稳舵：体重倾斜-15%' },
  { id: 'firstmate', name: '大副',   icon: '⚓', avatar: 'fox',     perk: '强壮：推人力度+15%' },
  { id: 'noble',     name: '贵族',   icon: '💎', avatar: 'cat',     perk: '鉴宝：珠宝分+25%' },
  { id: 'cook',      name: '厨师',   icon: '🍳', avatar: 'bear',    perk: '耐力：海里氧气+2s' },
  { id: 'doctor',    name: '船医',   icon: '🩺', avatar: 'rabbit',  perk: '仁心：扶人额外+3分' },
  { id: 'mechanic',  name: '轮机长', icon: '🔧', avatar: 'panda',   perk: '灵巧：扶/爬距离+18%' },
  { id: 'kid',       name: '熊孩子', icon: '🧸', avatar: 'frog',    perk: '灵活：移动速度+8%' },
  { id: 'steward',   name: '服务生', icon: '🧳', avatar: 'penguin', perk: '泳将：游泳速度+22%' }
];

export const PROFESSION_IDS = PROFESSIONS.map(p => p.id);
// Keep aliases for backwards-compatibility where needed
export const ANIMALS = PROFESSIONS;
export const ANIMAL_IDS = PROFESSION_IDS;
export const HAT_STYLES = ['sailor', 'captain', 'bucket', 'visor', 'pirate', 'crown_hat'];

// Discrete Breakable VOXEL Grid for Main Deck (y=0) & Outer Waterline Hull Walls!
// Destroying a deck voxel opens a REAL physical fall-through hole!
// Destroying a hull voxel triggers a water leak & permanently reduces buoyancy at that exact (x, z)!
export const VOXEL_SIZE = 2.6;

export function buildShipVoxels() {
  const voxels = [];
  let id = 1;

  // 1. Main Deck breakable wooden plank voxels (y = 0)
  for (let z = -19.5; z <= 21.0; z += VOXEL_SIZE) {
    const hw = getShipHalfWidthAtZ(z) - 1.2;
    for (let x = -hw; x <= hw; x += VOXEL_SIZE) {
      // Snap cleanly centered across symmetry axis
      const cx = Number(x.toFixed(2));
      const cz = Number(z.toFixed(2));
      // Skip central swimming pool
      if (cx > SHIP.POOL.minX - 0.6 && cx < SHIP.POOL.maxX + 0.6 && cz > SHIP.POOL.minZ - 0.6 && cz < SHIP.POOL.maxZ + 0.6) continue;
      // Skip wheelhouse cabin footprint
      if (cx > SHIP.BRIDGE.minX - 0.5 && cx < SHIP.BRIDGE.maxX + 0.5 && cz > SHIP.BRIDGE.minZ - 0.5 && cz < SHIP.BRIDGE.maxZ + 0.5) continue;
      // Skip permanent stairwell openings down to 0层底舱
      if (isInFloorHole(cx, cz)) continue;
      voxels.push({
        id: id++,
        kind: 'deck',
        x: cx,
        y: 0,
        z: cz,
        sx: VOXEL_SIZE - 0.08,
        sy: 0.42,
        sz: VOXEL_SIZE - 0.08
      });
    }
  }

  // 2. Outer Waterline Hull Wall voxels (breaking these causes REAL LEAKS & kills local buoyancy!)
  const wallH = 3.1;
  const wallY = -1.75;
  for (let z = -15.5; z <= 20.5; z += 3.0) {
    const hw = getShipHalfWidthAtZ(z);
    // Port (-X) wall voxel
    voxels.push({ id: id++, kind: 'hull', side: -1, x: Number((-hw + 0.3).toFixed(2)), y: wallY, z: Number(z.toFixed(2)), sx: 0.85, sy: wallH, sz: 2.86 });
    // Starboard (+X) wall voxel
    voxels.push({ id: id++, kind: 'hull', side: 1, x: Number((hw - 0.3).toFixed(2)), y: wallY, z: Number(z.toFixed(2)), sx: 0.85, sy: wallH, sz: 2.86 });
  }
  // Stern (+Z) waterline hull wall voxels
  for (let x = -7.8; x <= 7.8; x += 3.1) {
    voxels.push({ id: id++, kind: 'hull', side: 0, x: Number(x.toFixed(2)), y: wallY, z: 23.2, sx: 2.95, sy: wallH, sz: 0.85 });
  }

  // 3. Tier 2 & Tier 3 UPPER DECKS — real breakable voxel blocks too!
  for (const pl of SHIP.PLATFORMS) {
    const stepX = pl.id === 't3_skybridge' ? 2.4 : 3.2;
    const stepZ = pl.id === 't3_skybridge' ? 3.2 : 3.0;
    const cols = Math.max(1, Math.round((pl.maxX - pl.minX) / stepX));
    const rows = Math.max(1, Math.round((pl.maxZ - pl.minZ) / stepZ));
    const cellW = (pl.maxX - pl.minX) / cols;
    const cellL = (pl.maxZ - pl.minZ) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        voxels.push({
          id: id++,
          kind: 'upper',
          platformId: pl.id,
          color: pl.color,
          trim: pl.trim,
          x: Number((pl.minX + (c + 0.5) * cellW).toFixed(2)),
          y: pl.y,
          z: Number((pl.minZ + (r + 0.5) * cellL).toFixed(2)),
          sx: Number((cellW - 0.1).toFixed(2)),
          sy: pl.thickness,
          sz: Number((cellL - 0.1).toFixed(2))
        });
      }
    }
  }

  return voxels;
}

export const SHIP_VOXELS = buildShipVoxels();

export const BUOYANCY = {
  VOXEL_MAX_HP: 100,
  KICK_DAMAGE: 60,        // 2 crisp kicks visibly shatter ANY voxel block!
  BUMP_DAMAGE: 52,
  CRATE_SLAM_DAMAGE: 40,
  FLOOD_PER_LEAK: 0.14,
  REPAIR_RANGE: 5.2,
  BREAK_RANGE: 5.4,
  BASE_DRAFT: 6.0,
  GRAVITY_WEIGHT: 8.6,
  SPRING_K: 0.24,         // upward force per submerged intact hull voxel
  HEAVE_DAMP: 2.4,
  ROT_DAMP: 3.1,
  MAX_ROLL: 0.44,
  MAX_PITCH: 0.26
};

// Keep compatible constant so existing imports don't break
export const HULL_CELLS = [];

export const FLOOD_ACTS = [
  { act: 1, startElapsed: 0, name: '体素浮力航行', sub: '踹爆甲板开洞 / 踹穿船舷漏水！按 E 修补！', targetWaterY: -6.0 }
];

export const SCORING = {
  SURVIVE_SELF: 25,
  ALLY_ALIVE: 30,
  RIVAL_DROWNED: 30,
  SAVE_BONUS: 6,
  KICK_BONUS: 4,
  REPAIR_BONUS: 6
};

export function getShipHalfWidthAtZ(z) {
  if (z >= -13.5) {
    if (z <= 20.5) return SHIP.HALF_WIDTH;
    const t = Math.min(1, (z - 20.5) / (SHIP.MAX_Z - 20.5));
    return SHIP.HALF_WIDTH * (1 - 0.16 * t * t);
  }
  const t = Math.min(1, (-13.5 - z) / (-13.5 - SHIP.MIN_Z));
  return SHIP.HALF_WIDTH * Math.max(0.18, Math.cos(t * Math.PI * 0.48));
}

export function isOnShipDeck(x, z, margin = 0.25) {
  if (z < SHIP.MIN_Z - margin || z > SHIP.MAX_Z + margin) return false;
  const hw = getShipHalfWidthAtZ(z) + margin;
  return Math.abs(x) <= hw;
}

export function isInFloorHole(x, z) {
  for (const h of SHIP.FLOOR_HOLES) {
    if (x > h.minX && x < h.maxX && z > h.minZ && z < h.maxZ) return true;
  }
  return false;
}

export function isInPool(x, z) {
  const p = SHIP.POOL;
  return x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ;
}

export function getAllSurfaceHeightsAt(x, z, margin = 0.15) {
  const heights = [];
  const ld = SHIP.LOWER_DECK;
  if (x >= ld.minX - margin && x <= ld.maxX + margin && z >= ld.minZ - margin && z <= ld.maxZ + margin) {
    heights.push(ld.y);
  }
  if (isOnShipDeck(x, z, margin) && !isInFloorHole(x, z)) {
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
      let t = r.axis === 'z'
        ? (z - r.minZ) / (r.maxZ - r.minZ)
        : (x - r.minX) / (r.maxX - r.minX);
      t = Math.max(0, Math.min(1, t));
      heights.push(r.yAtMin + (r.yAtMax - r.yAtMin) * t);
    }
  }
  return heights;
}

export function getSupportHeightAt(x, z, refY, stepUp = 0.78) {
  const heights = getAllSurfaceHeightsAt(x, z, 0.22);
  let best = null;
  for (const h of heights) {
    if (h <= refY + stepUp) {
      if (best === null || h > best) best = h;
    }
  }
  return best;
}

export function getDeckLabel(y) {
  if (y >= 4.9) return '3层高空甲板';
  if (y >= 2.2) return '2层观景甲板';
  if (y < -1.4) return '0层底舱';
  return '1层主甲板';
}

export const PLAYER_COLORS = [
  '#ff5a5f', '#2ec4b6', '#ffbe0b', '#5e60ce',
  '#ff9f1c', '#4cc9f0', '#f15bb5', '#80ed99'
];

export const EMOTES = { 1: '👋', 2: '😇', 3: '😈', 4: '🆘' };

export const PHYSICS = {
  TICK_RATE: 30,
  PLAYER_RADIUS: 0.54,
  MOVE_SPEED: 8.4,
  SWIM_SPEED: 5.6,
  SWIM_OXYGEN_SEC: 8.5, // Time you can struggle in water before drowning!
  POOL_SPEED_MULT: 0.85,
  ACCEL: 28,
  GRAVITY: 26,
  JUMP_FORCE: 10.9,
  DASH_SPEED: 19.6,
  DASH_DURATION: 0.22,
  DASH_COOLDOWN: 0.95,
  DASH_KNOCKBACK: 15.0,
  BUMP_RADIUS: 3.3,
  BUMP_KNOCKBACK: 13.5,
  BUMP_COOLDOWN: 2.3,
  WAVE_SLIDE_FORCE: 18.0, // Strong physical coupling between ship tilt angle and sliding!
  SAVE_RANGE: 4.8,        // Standing near edge above a swimming animal lets you SAVE them!
  BOARD_RANGE: 3.2,       // Swimming near a green boarding ladder lets you climb aboard!
  JEWEL_RANGE: 1.55,
  VOYAGE_DURATION: 88
};

export const SPAWN_POINTS = [
  { x: -5.2, z: -12.0, y: 3.2 },
  { x: 5.2, z: -12.0, y: 3.2 },
  { x: -5.2, z: 17.5, y: 3.2 },
  { x: 5.2, z: 17.5, y: 3.2 },
  { x: -4.2, z: -1.2, y: 0.0 },
  { x: 4.2, z: -1.2, y: 0.0 },
  { x: -3.8, z: -13.2, y: -3.4 },
  { x: 3.8, z: -13.2, y: -3.4 }
];
