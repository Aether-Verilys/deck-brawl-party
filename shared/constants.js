// Shared ship geometry, multi-deck platforms, ramps, jump pads, animals, storm tasks & physics

export const SHIP = {
  HALF_WIDTH: 7.8,
  MIN_Z: -16.5,
  MAX_Z: 16.2,
  DECK_Y: 0,
  WATER_Y: -3.2,
  POOL: {
    minX: -3.2,
    maxX: 3.2,
    minZ: -2.6,
    maxZ: 2.8,
    depth: -0.35
  },
  PLATFORMS: [
    { id: 't2_bow', minX: -6.8, maxX: 6.8, minZ: -11.4, maxZ: -5.2, y: 2.8, thickness: 0.35, color: '#d49a5d', trim: '#1d3557' },
    { id: 't2_stern', minX: -6.8, maxX: 6.8, minZ: 8.8, maxZ: 15.6, y: 2.8, thickness: 0.35, color: '#d49a5d', trim: '#e63946' },
    { id: 't3_skybridge', minX: -1.9, maxX: 1.9, minZ: -5.3, maxZ: 8.9, y: 5.2, thickness: 0.28, color: '#f8fafc', trim: '#0ea5e9' },
    { id: 't3_roof', minX: -3.8, maxX: 3.8, minZ: -15.4, maxZ: -11.3, y: 5.0, thickness: 0.3, color: '#1d3557', trim: '#ffd166' }
  ],
  RAMPS: [
    { id: 'r_bow_l', minX: -6.7, maxX: -4.6, minZ: -5.3, maxZ: -0.6, axis: 'z', yAtMin: 2.8, yAtMax: 0.0 },
    { id: 'r_bow_r', minX: 4.6, maxX: 6.7, minZ: -5.3, maxZ: -0.6, axis: 'z', yAtMin: 2.8, yAtMax: 0.0 },
    { id: 'r_stern_l', minX: -6.7, maxX: -4.6, minZ: 4.2, maxZ: 8.9, axis: 'z', yAtMin: 0.0, yAtMax: 2.8 },
    { id: 'r_stern_r', minX: 4.6, maxX: 6.7, minZ: 4.2, maxZ: 8.9, axis: 'z', yAtMin: 0.0, yAtMax: 2.8 },
    { id: 'r_roof_c', minX: -1.6, maxX: 1.6, minZ: -11.6, maxZ: -8.6, axis: 'z', yAtMin: 5.0, yAtMax: 2.8 },
    { id: 'r_sky_bow', minX: -1.7, maxX: 1.7, minZ: -8.3, maxZ: -5.2, axis: 'z', yAtMin: 2.8, yAtMax: 5.2 },
    { id: 'r_sky_stern', minX: -1.7, maxX: 1.7, minZ: 8.8, maxZ: 12.0, axis: 'z', yAtMin: 5.2, yAtMax: 2.8 }
  ],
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

export const ANIMALS = [
  { id: 'cat', name: '小猫咪', icon: '🐱', defaultColor: '#ffb703' },
  { id: 'shiba', name: '小柴犬', icon: '🐶', defaultColor: '#fb8500' },
  { id: 'panda', name: '大熊猫', icon: '🐼', defaultColor: '#f8fafc' },
  { id: 'rabbit', name: '长耳兔', icon: '🐰', defaultColor: '#ffafcc' },
  { id: 'fox', name: '小狐狸', icon: '🦊', defaultColor: '#e76f51' },
  { id: 'bear', name: '小棕熊', icon: '🐻', defaultColor: '#bc6c25' },
  { id: 'frog', name: '小青蛙', icon: '🐸', defaultColor: '#52b788' },
  { id: 'penguin', name: '小企鹅', icon: '🐧', defaultColor: '#3a86ff' }
];

export const ANIMAL_IDS = ANIMALS.map(a => a.id);

export const HAT_STYLES = ['sailor', 'captain', 'bucket', 'visor', 'pirate', 'crown_hat'];

// Storm stabilization & repair stations across all 3 vertical decks
export const TASKS = [
  { id: 'pump_pool', name: '启动泳池排水泵', deck: '1层主甲板', icon: '🛟', x: -1.6, y: -0.35, z: 0.2, duration: 1.8 },
  { id: 'anchor_winch', name: '加固右舷锚链', deck: '1层右舷', icon: '⚓', x: 6.2, y: 0.0, z: -0.2, duration: 1.8 },
  { id: 'bow_helm', name: '校准航海舵轮', deck: '2层船头', icon: '🧭', x: -3.6, y: 2.8, z: -7.2, duration: 2.0 },
  { id: 'bow_raft', name: '检查应急救生筏', deck: '2层船头', icon: '⛵', x: 3.6, y: 2.8, z: -8.6, duration: 1.8 },
  { id: 'stern_gen', name: '重启船尾发电机', deck: '2层船尾', icon: '⚡', x: -3.6, y: 2.8, z: 12.8, duration: 2.0 },
  { id: 'stern_horn', name: '校准雾笛警报', deck: '2层船尾', icon: '📢', x: 3.2, y: 2.8, z: 10.6, duration: 1.8 },
  { id: 'roof_radar', name: '稳固驾驶舱雷达', deck: '3层屋顶', icon: '📡', x: 0.0, y: 5.0, z: -13.2, duration: 2.2 },
  { id: 'sky_beacon', name: '点亮连桥灯塔', deck: '3层连桥', icon: '💡', x: 0.0, y: 5.2, z: 1.8, duration: 1.8 }
];

export const GAME_MODES = {
  STORM: {
    id: 'storm',
    name: '骇浪求生',
    icon: '🌊',
    desc: '在剧烈摇晃的三层游轮上躲避巨浪与滚动障碍，抢修设备拿护盾，活到最后！',
    duration: 90
  },
  SABOTAGE: {
    id: 'sabotage',
    name: '暴风潜伏战',
    icon: '⚡',
    desc: '无投票纯动作对抗！船员动物抢修稳固邮轮，捣蛋动物召唤超级骇浪把大家推下海！',
    duration: 105
  }
};

export const MODE_LIST = ['storm', 'sabotage'];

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
      let t = r.axis === 'z'
        ? (z - r.minZ) / (r.maxZ - r.minZ)
        : (x - r.minX) / (r.maxX - r.minX);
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

export function getDeckLabel(y) {
  if (y >= 4.2) return '3层高空甲板';
  if (y >= 1.8) return '2层观景甲板';
  return '1层主甲板';
}

export const PLAYER_COLORS = [
  '#ff5a5f', '#2ec4b6', '#ffbe0b', '#5e60ce',
  '#ff9f1c', '#4cc9f0', '#f15bb5', '#80ed99'
];

export const EMOTES = {
  1: '👋',
  2: '🌊',
  3: '🔥',
  4: '😂'
};

export const PHYSICS = {
  TICK_RATE: 30,
  PLAYER_RADIUS: 0.54,
  MOVE_SPEED: 7.6,
  POOL_SPEED_MULT: 0.8,
  ACCEL: 28,
  GRAVITY: 26,
  JUMP_FORCE: 10.6,
  DASH_SPEED: 18.5,
  DASH_DURATION: 0.22,
  DASH_COOLDOWN: 1.05,
  DASH_KNOCKBACK: 14.5,
  BUMP_RADIUS: 3.1,
  BUMP_KNOCKBACK: 13.0,
  BUMP_COOLDOWN: 2.5,
  WAVE_SLIDE_FORCE: 11.2,
  TASK_RANGE: 2.2,
  MEGA_WAVE_COOLDOWN: 16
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
