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

// 8 Buoyancy Hull Compartments (2 Port/Starboard x 4 Bow-to-Stern)
// Every compartment contributes REAL Archimedes upward force & torque!
// Breaking a compartment floods it, kills its buoyancy, and physically sinks/tilts that corner!
export const HULL_CELLS = [
  { id: 'p_bow',   name: '左船头', side: -1, x: -7.5, z: -14.0, w: 7.4, l: 8.6 },
  { id: 's_bow',   name: '右船头', side:  1, x:  7.5, z: -14.0, w: 7.4, l: 8.6 },
  { id: 'p_mid_f', name: '左前舷', side: -1, x: -8.6, z:  -4.2, w: 5.6, l: 9.0 },
  { id: 's_mid_f', name: '右前舷', side:  1, x:  8.6, z:  -4.2, w: 5.6, l: 9.0 },
  { id: 'p_mid_a', name: '左后舷', side: -1, x: -8.6, z:   5.8, w: 5.6, l: 9.0 },
  { id: 's_mid_a', name: '右后舷', side:  1, x:  8.6, z:   5.8, w: 5.6, l: 9.0 },
  { id: 'p_stern', name: '左船尾', side: -1, x: -7.5, z:  16.0, w: 7.4, l: 8.8 },
  { id: 's_stern', name: '右船尾', side:  1, x:  7.5, z:  16.0, w: 7.4, l: 8.8 }
];

export const BUOYANCY = {
  CELL_MAX_HP: 100,
  KICK_DAMAGE: 36,
  BUMP_DAMAGE: 26,
  CRATE_SLAM_DAMAGE: 18,
  REPAIR_AMOUNT: 45,
  FLOOD_RATE: 0.14,       // seconds to fully flood once breached (~7s)
  INTERACT_RANGE: 5.4,
  BASE_DRAFT: 6.0,        // natural equilibrium depth below ship local y=0
  GRAVITY_WEIGHT: 9.2,    // total dry weight
  SPRING_K: 3.1,          // hydrostatic lift per meter submerged per cell
  HEAVE_DAMP: 2.2,
  ROT_DAMP: 3.2,
  MAX_ROLL: 0.42,         // ~24 degrees max dramatic tilt!
  MAX_PITCH: 0.24         // ~14 degrees Titanic bow/stern tilt!
};

// 3-Act Flood Progression (ocean gently swells + structural stress ramps up!)
export const FLOOD_ACTS = [
  { act: 1, startElapsed: 0,  name: '第一幕 · 破坏夺宝', sub: '踢爆船舱(K)或搬铁箱砸船！让它真的倾斜！', targetWaterY: -6.0 },
  { act: 2, startElapsed: 26, name: '第二幕 · 舱室进水!', sub: '船体浮力骤降！堵漏(E)或踢爆对手脚下！', targetWaterY: -3.2 },
  { act: 3, startElapsed: 54, name: '第三幕 · 沉没倒计时!', sub: '巨浪+破洞！浮力归零前逃上 3 层屋顶！', targetWaterY: -0.6 }
];

export const SCORING = {
  SURVIVE_SELF: 25,
  ALLY_ALIVE: 30,
  RIVAL_DROWNED: 30,
  SAVE_BONUS: 6,
  KICK_BONUS: 4,
  REPAIR_BONUS: 5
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
