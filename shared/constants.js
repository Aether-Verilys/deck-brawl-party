// Shared grand 4-tier cruise ship geometry, animals, AND Lifeboat (骇浪求生桌游) constants

export const SHIP = {
  HALF_WIDTH: 11.5,
  MIN_Z: -25.0,
  MAX_Z: 24.0,
  DECK_Y: 0,
  WATER_Y: -6.2,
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

export const ANIMALS = [
  { id: 'cat', name: '小猫咪', icon: '🐱' },
  { id: 'shiba', name: '小柴犬', icon: '🐶' },
  { id: 'panda', name: '大熊猫', icon: '🐼' },
  { id: 'rabbit', name: '长耳兔', icon: '🐰' },
  { id: 'fox', name: '小狐狸', icon: '🦊' },
  { id: 'bear', name: '小棕熊', icon: '🐻' },
  { id: 'frog', name: '小青蛙', icon: '🐸' },
  { id: 'penguin', name: '小企鹅', icon: '🐧' }
];

export const ANIMAL_IDS = ANIMALS.map(a => a.id);
export const HAT_STYLES = ['sailor', 'captain', 'bucket', 'visor', 'pirate', 'crown_hat'];

// Classic Lifeboat (骇浪求生桌游) Item Cards spawning across all 4 decks!
export const ITEMS = {
  lifebuoy: { id: 'lifebuoy', name: '救生圈', icon: '🛟', color: '#ff5a5f', score: 6, desc: '按 1/点击：给自己套上护盾（挡1次撞击）' },
  water:    { id: 'water',    name: '淡水',   icon: '💧', color: '#38bdf8', score: 4, desc: '按 1/点击：回复 +35 体力并解渴！' },
  jewel:    { id: 'jewel',    name: '珠宝',   icon: '💎', color: '#a855f7', score: 15, desc: '珍贵宝物！存活到救援抵达 +15 分！' },
  oar:      { id: 'oar',      name: '船桨',   icon: '🚣', color: '#f59e0b', score: 8, desc: '按 1/点击：平息巨浪并冲刺加速！' },
  flare:    { id: 'flare',    name: '信号弹', icon: '🧨', color: '#ef4444', score: 5, desc: '按 1/点击：引爆强力冲击波击飞周围！' }
};

export const ITEM_POOL = ['water', 'water', 'lifebuoy', 'lifebuoy', 'oar', 'jewel', 'jewel', 'flare'];

// Classic Lifeboat Weather / Voyage Deck Events (cycles throughout the voyage!)
export const WEATHER_CARDS = [
  { id: 'calm',  name: '风平浪静', icon: '☀️', desc: '甲板补给刷新，快去四层甲板搜集物资牌！', duration: 13 },
  { id: 'wave',  name: '侧舷骇浪', icon: '🌊', desc: '船体剧烈倾斜！去【0层底舱】避浪，或拿护盾！', duration: 12 },
  { id: 'sun',   name: '烈日暴晒', icon: '🥵', desc: '上层甲板持续掉体力！躲进【0层底舱】或喝淡水！', duration: 12 },
  { id: 'storm', name: '暴风骤雨', icon: '⛈️', desc: '天黑浪急，推人更远，保护好你的秘密好友！', duration: 13 }
];

// Supply crate spawn locations spanning ALL 4 vertical decks!
export const CRATE_SPOTS = [
  { x: 0.0, y: -3.4, z: -9.8 },   // 0层底舱引擎室
  { x: -3.8, y: -3.4, z: 16.5 },  // 0层底舱船尾
  { x: 3.8, y: -3.4, z: 16.5 },   // 0层底舱右后
  { x: -1.8, y: -0.35, z: 0.2 },  // 1层泳池
  { x: 9.2, y: 0.0, z: -1.2 },    // 1层右舷
  { x: -9.2, y: 0.0, z: -1.2 },   // 1层左舷
  { x: -5.6, y: 3.2, z: -12.6 },  // 2层船头
  { x: 5.6, y: 3.2, z: -12.6 },   // 2层船头右
  { x: -5.4, y: 3.2, z: 18.6 },   // 2层船尾
  { x: 0.0, y: 5.8, z: -20.8 },   // 3层驾驶舱屋顶
  { x: 0.0, y: 6.0, z: 2.0 }      // 3层空中连桥
];

// Lifeboat (骇浪求生) scoring constants
export const SCORING = {
  SURVIVE_SELF: 25,
  ALLY_ALIVE: 30,
  RIVAL_OVERBOARD: 30,
  KNOCKOUT_BONUS: 8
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
  if (y < -1.4) return '0层底舱阴凉处';
  return '1层主甲板';
}

export const PLAYER_COLORS = [
  '#ff5a5f', '#2ec4b6', '#ffbe0b', '#5e60ce',
  '#ff9f1c', '#4cc9f0', '#f15bb5', '#80ed99'
];

export const EMOTES = { 1: '👋', 2: '❤️', 3: '😈', 4: '😂' };

export const PHYSICS = {
  TICK_RATE: 30,
  PLAYER_RADIUS: 0.54,
  MOVE_SPEED: 8.2,
  POOL_SPEED_MULT: 0.82,
  ACCEL: 28,
  GRAVITY: 26,
  JUMP_FORCE: 10.8,
  DASH_SPEED: 19.4,
  DASH_DURATION: 0.22,
  DASH_COOLDOWN: 1.0,
  DASH_KNOCKBACK: 14.5,
  BUMP_RADIUS: 3.2,
  BUMP_KNOCKBACK: 13.0,
  BUMP_COOLDOWN: 2.5,
  WAVE_SLIDE_FORCE: 11.2,
  LOOT_RANGE: 2.2,
  MAX_INVENTORY: 3,
  VOYAGE_DURATION: 96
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
