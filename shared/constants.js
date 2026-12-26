// Shared ship geometry, multi-deck platforms, ramps, jump pads, tasks, roles, and constants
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
  // Walkable ramps connecting vertical tiers
  RAMPS: [
    { id: 'r_bow_l', minX: -6.7, maxX: -4.6, minZ: -5.3, maxZ: -0.6, axis: 'z', yAtMin: 2.8, yAtMax: 0.0 },
    { id: 'r_bow_r', minX: 4.6, maxX: 6.7, minZ: -5.3, maxZ: -0.6, axis: 'z', yAtMin: 2.8, yAtMax: 0.0 },
    { id: 'r_stern_l', minX: -6.7, maxX: -4.6, minZ: 4.2, maxZ: 8.9, axis: 'z', yAtMin: 0.0, yAtMax: 2.8 },
    { id: 'r_stern_r', minX: 4.6, maxX: 6.7, minZ: 4.2, maxZ: 8.9, axis: 'z', yAtMin: 0.0, yAtMax: 2.8 },
    { id: 'r_roof_c', minX: -1.6, maxX: 1.6, minZ: -11.6, maxZ: -8.6, axis: 'z', yAtMin: 5.0, yAtMax: 2.8 },
    { id: 'r_sky_bow', minX: -1.7, maxX: 1.7, minZ: -8.3, maxZ: -5.2, axis: 'z', yAtMin: 2.8, yAtMax: 5.2 },
    { id: 'r_sky_stern', minX: -1.7, maxX: 1.7, minZ: 8.8, maxZ: 12.0, axis: 'z', yAtMin: 5.2, yAtMax: 2.8 }
  ],
  // Bouncy inflatable jump pads launching players to upper decks
  JUMP_PADS: [
    { id: 'jp_mid_l', x: -3.9, z: 1.8, y: 0.0, r: 0.92, power: 13.8 },
    { id: 'jp_mid_r', x: 3.9, z: 1.8, y: 0.0, r: 0.92, power: 13.8 },
    { id: 'jp_bow_l', x: -4.2, z: -8.6, y: 2.8, r: 0.85, power: 12.8 },
    { id: 'jp_stern_r', x: 4.2, z: 12.4, y: 2.8, r: 0.85, power: 12.8 }
  ],
  PILLARS: [
    { x: -3.7, z: -12.6, r: 1.25, h: 9.2, kind: 'funnel' },
    { x: 3.7, z: -12.6, r: 1.25, h: 9.2, kind: 'funnel' },
    { x: -5.4, z: 1.8, r: 0.35, h: 2.4, y: 0, kind: 'umbrella' },
    { x: 5.4, z: 1.8, r: 0.35, h: 2.4, y: 0, kind: 'umbrella' },
    { x: -4.8, z: 13.4, r: 0.35, h: 2.4, y: 2.8, kind: 'umbrella' },
    { x: 4.8, z: -6.8, r: 0.35, h: 2.4, y: 2.8, kind: 'umbrella' }
  ],
  BRIDGE: {
    minX: -3.8,
    maxX: 3.8,
    minZ: -15.4,
    maxZ: -11.3,
    topY: 5.0
  },
  RAILINGS: [
    { side: 'x', coord: -7.55, from: -11.2, to: -6.0, y: 0 },
    { side: 'x', coord: -7.55, from: -1.8, to: 1.6, y: 0 },
    { side: 'x', coord: -7.55, from: 6.2, to: 10.6, y: 0 },
    { side: 'x', coord: 7.55, from: -11.2, to: -6.0, y: 0 },
    { side: 'x', coord: 7.55, from: -1.8, to: 1.6, y: 0 },
    { side: 'x', coord: 7.55, from: 6.2, to: 10.6, y: 0 },
    { side: 'z', coord: 15.95, from: -7.4, to: -3.6, y: 0 },
    { side: 'z', coord: 15.95, from: 3.6, to: 7.4, y: 0 }
  ]
};

export const EMERGENCY_BELL = {
  x: 0.0,
  y: 5.2,
  z: 1.8,
  radius: 2.1,
  label: '三层连桥 · 紧急船钟'
};

// Interactive tasks scattered across ALL 3 vertical decks!
export const TASKS = [
  { id: 'pool_clean', name: '清理泳池浮标', deck: '1层主甲板', icon: '🛟', x: -1.6, y: -0.35, z: 0.2, duration: 2.2 },
  { id: 'life_ring', name: '检查右舷救生圈', deck: '1层右舷', icon: '🧰', x: 6.4, y: 0.0, z: -0.2, duration: 2.0 },
  { id: 'bow_compass', name: '校准航海罗盘', deck: '2层船头', icon: '🧭', x: -3.6, y: 2.8, z: -7.2, duration: 2.4 },
  { id: 'bow_umbrella', name: '固定观景遮阳伞', deck: '2层船头', icon: '⛱️', x: 3.6, y: 2.8, z: -8.6, duration: 2.0 },
  { id: 'stern_bar', name: '调制甲板特饮', deck: '2层船尾', icon: '🍹', x: -3.6, y: 2.8, z: 12.8, duration: 2.2 },
  { id: 'stern_speaker', name: '修复派对音箱', deck: '2层船尾', icon: '🔊', x: 3.2, y: 2.8, z: 10.6, duration: 2.3 },
  { id: 'roof_radar', name: '调试驾驶舱雷达', deck: '3层屋顶', icon: '📡', x: 0.0, y: 5.0, z: -13.2, duration: 2.6 },
  { id: 'sky_beacon', name: '重启连桥信号灯', deck: '3层连桥', icon: '💡', x: 0.0, y: 5.2, z: 6.4, duration: 2.2 }
];

export const ROLES = {
  goose: {
    id: 'goose',
    name: '船员鹅',
    team: 'goose',
    icon: '🪿',
    color: '#2ec4b6',
    desc: '完成三层甲板上的任务，或通过开会投出所有伪装鸭！'
  },
  sheriff: {
    id: 'sheriff',
    name: '警长鹅',
    team: 'goose',
    icon: '⭐',
    color: '#ffd166',
    desc: '可主动击倒可疑的伪装鸭！但如果误伤好鹅，自己也会倒下！'
  },
  duck: {
    id: 'duck',
    name: '伪装鸭',
    team: 'duck',
    icon: '🦆',
    color: '#ff5a5f',
    desc: '混入鹅群假装做任务，暗中击倒船员鹅并破坏停电，直到鸭子主导游轮！'
  }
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

export function getDeckHeightAt(x, z) {
  const heights = getAllSurfaceHeightsAt(x, z, 0.05);
  if (heights.length === 0) return SHIP.DECK_Y;
  return Math.max(...heights);
}

export function getDeckLabel(y) {
  if (y >= 4.2) return '3层高空甲板';
  if (y >= 1.8) return '2层观景甲板';
  return '1层主甲板';
}

export const PLAYER_COLORS = [
  '#f8fafc', // Snow Goose White
  '#ffbe0b', // Golden Duck
  '#4cc9f0', // Sky Blue
  '#ff7b7b', // Coral Pink
  '#80ed99', // Mint Green
  '#a78bfa', // Lavender
  '#ff9f1c', // Tangerine
  '#f15bb5'  // Bubblegum
];

export const HAT_STYLES = ['sailor', 'captain', 'detective', 'chef', 'pirate', 'tophat'];

export const EMOTES = {
  1: '👋',
  2: '❓',
  3: '🚨',
  4: '😂'
};

export const PHYSICS = {
  TICK_RATE: 30,
  PLAYER_RADIUS: 0.52,
  MOVE_SPEED: 7.4,
  GHOST_SPEED: 8.6,
  POOL_SPEED_MULT: 0.82,
  GRAVITY: 26,
  JUMP_FORCE: 10.6,
  KILL_RANGE: 2.35,
  REPORT_RANGE: 2.8,
  TASK_RANGE: 2.15,
  KILL_COOLDOWN: 15,
  SABOTAGE_COOLDOWN: 24,
  SABOTAGE_DURATION: 14,
  MEETING_DURATION: 45,
  EJECT_DURATION: 4.5,
  ROLE_REVEAL_DURATION: 4.2
};

export const SPAWN_POINTS = [
  { x: -3.8, z: -7.5, y: 2.8 },
  { x: 3.8, z: -7.5, y: 2.8 },
  { x: -3.6, z: 11.8, y: 2.8 },
  { x: 3.6, z: 11.8, y: 2.8 },
  { x: -4.2, z: 0.4, y: 0.0 },
  { x: 4.2, z: 0.4, y: 0.0 },
  { x: -0.9, z: 1.8, y: 5.2 },
  { x: 0.9, z: 1.8, y: 5.2 }
];
