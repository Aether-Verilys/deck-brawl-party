// Shared grand 4-tier cruise ship geometry, floor cutouts, lower deck, ramps, jump pads, animals, tasks & physics

export const SHIP = {
  HALF_WIDTH: 11.5,
  MIN_Z: -25.0, // Grand bow tip
  MAX_Z: 24.0,  // Grand stern edge
  DECK_Y: 0,
  WATER_Y: -6.2,
  POOL: {
    minX: -4.0,
    maxX: 4.0,
    minZ: -3.2,
    maxZ: 3.4,
    depth: -0.35
  },
  // Tier 0 — Lower Deck (engine room & cargo promenade BELOW Main Deck!)
  LOWER_DECK: {
    id: 't0_lower',
    minX: -9.8,
    maxX: 9.8,
    minZ: -16.5,
    maxZ: 20.5,
    y: -3.4,
    thickness: 0.45
  },
  // Physical stairwell / hatch cutouts in Tier 1 Main Deck so players can drop & walk down to Tier 0!
  FLOOR_HOLES: [
    // Port stairwell opening (left midship)
    { id: 'hole_port', minX: -9.2, maxX: -5.8, minZ: -6.2, maxZ: 3.6 },
    // Starboard stairwell opening (right midship)
    { id: 'hole_stbd', minX: 5.8, maxX: 9.2, minZ: -6.2, maxZ: 3.6 },
    // Stern cargo hatch opening (center-aft)
    { id: 'hole_stern', minX: -2.8, maxX: 2.8, minZ: 5.2, maxZ: 12.6 }
  ],
  // Tier 2 & Tier 3 elevated walkable platforms (can walk BOTH underneath and on top!)
  PLATFORMS: [
    // Tier 2 — Forward Upper Sun Deck (bow)
    { id: 't2_bow', minX: -9.8, maxX: 9.8, minZ: -18.0, maxZ: -9.0, y: 3.2, thickness: 0.38, color: '#d49a5d', trim: '#1d3557' },
    // Tier 2 — Aft Upper Party Deck (stern)
    { id: 't2_stern', minX: -9.8, maxX: 9.8, minZ: 13.4, maxZ: 22.8, y: 3.2, thickness: 0.38, color: '#d49a5d', trim: '#e63946' },
    // Tier 3 — Center Sky Bridge connecting Bow Tier 2 & Stern Tier 2 high above the pool & hatch!
    { id: 't3_skybridge', minX: -2.4, maxX: 2.4, minZ: -9.2, maxZ: 13.6, y: 6.0, thickness: 0.3, color: '#f8fafc', trim: '#0ea5e9' },
    // Tier 3 — Wheelhouse Roof Lookout (highest perch on the ship!)
    { id: 't3_roof', minX: -5.4, maxX: 5.4, minZ: -23.4, maxZ: -17.9, y: 5.8, thickness: 0.32, color: '#1d3557', trim: '#ffd166' }
  ],
  // Walkable ramps connecting ALL 4 vertical tiers (Tier 0 <-> Tier 1 <-> Tier 2 <-> Tier 3)
  RAMPS: [
    // === Tier 0 Lower Deck (-3.4) <-> Tier 1 Main Deck (0.0) ===
    // Port stairwell ramp: z=-5.8 (y=0.0) down to z=1.4 (y=-3.4)
    { id: 'r_low_port', minX: -8.9, maxX: -6.1, minZ: -5.8, maxZ: 1.4, axis: 'z', yAtMin: 0.0, yAtMax: -3.4 },
    // Starboard stairwell ramp: z=-5.8 (y=0.0) down to z=1.4 (y=-3.4)
    { id: 'r_low_stbd', minX: 6.1, maxX: 8.9, minZ: -5.8, maxZ: 1.4, axis: 'z', yAtMin: 0.0, yAtMax: -3.4 },
    // Stern cargo hatch ramp: z=5.4 (y=0.0) down to z=12.4 (y=-3.4)
    { id: 'r_low_stern', minX: -2.4, maxX: 2.4, minZ: 5.4, maxZ: 12.4, axis: 'z', yAtMin: 0.0, yAtMax: -3.4 },

    // === Tier 1 Main Deck (0.0) <-> Tier 2 Upper Decks (3.2) ===
    // Port Bow ramp
    { id: 'r_bow_l', minX: -9.6, maxX: -6.6, minZ: -9.2, maxZ: -3.0, axis: 'z', yAtMin: 3.2, yAtMax: 0.0 },
    // Starboard Bow ramp
    { id: 'r_bow_r', minX: 6.6, maxX: 9.6, minZ: -9.2, maxZ: -3.0, axis: 'z', yAtMin: 3.2, yAtMax: 0.0 },
    // Port Stern ramp
    { id: 'r_stern_l', minX: -9.6, maxX: -6.6, minZ: 6.6, maxZ: 13.5, axis: 'z', yAtMin: 0.0, yAtMax: 3.2 },
    // Starboard Stern ramp
    { id: 'r_stern_r', minX: 6.6, maxX: 9.6, minZ: 6.6, maxZ: 13.5, axis: 'z', yAtMin: 0.0, yAtMax: 3.2 },

    // === Tier 2 Upper Decks (3.2) <-> Tier 3 Sky Bridge & Roof (5.8 - 6.0) ===
    { id: 'r_roof_c', minX: -2.1, maxX: 2.1, minZ: -18.2, maxZ: -13.6, axis: 'z', yAtMin: 5.8, yAtMax: 3.2 },
    { id: 'r_sky_bow', minX: -2.2, maxX: 2.2, minZ: -13.0, maxZ: -9.0, axis: 'z', yAtMin: 3.2, yAtMax: 6.0 },
    { id: 'r_sky_stern', minX: -2.2, maxX: 2.2, minZ: 13.4, maxZ: 17.8, axis: 'z', yAtMin: 6.0, yAtMax: 3.2 }
  ],
  // Bouncy inflatable jump pads across ALL 4 decks!
  JUMP_PADS: [
    // Lower deck jump pads -> rocket straight up through stairwell openings onto Main Deck!
    { id: 'jp_low_l', x: -7.5, z: 2.6, y: -3.4, r: 0.95, power: 15.2 },
    { id: 'jp_low_r', x: 7.5, z: 2.6, y: -3.4, r: 0.95, power: 15.2 },
    { id: 'jp_low_c', x: 0.0, z: 10.6, y: -3.4, r: 0.95, power: 15.2 },
    // Main deck jump pads -> rocket up toward Tier 2!
    { id: 'jp_mid_l', x: -4.9, z: -4.8, y: 0.0, r: 0.95, power: 14.8 },
    { id: 'jp_mid_r', x: 4.9, z: -4.8, y: 0.0, r: 0.95, power: 14.8 },
    // Tier 2 jump pads -> rocket up toward Tier 3 Sky Bridge / Roof!
    { id: 'jp_bow_l', x: -5.8, z: -13.6, y: 3.2, r: 0.9, power: 13.8 },
    { id: 'jp_stern_r', x: 5.8, z: 18.2, y: 3.2, r: 0.9, power: 13.8 }
  ],
  PILLARS: [
    // Giant iconic funnels flanking the wheelhouse
    { x: -5.8, z: -20.2, r: 1.55, h: 11.2, y: 0, kind: 'funnel' },
    { x: 5.8, z: -20.2, r: 1.55, h: 11.2, y: 0, kind: 'funnel' },
    // Umbrellas across Main Deck & Tier 2
    { x: -4.9, z: 2.2, r: 0.35, h: 2.4, y: 0, kind: 'umbrella' },
    { x: 4.9, z: 2.2, r: 0.35, h: 2.4, y: 0, kind: 'umbrella' },
    { x: -6.8, z: 19.6, r: 0.35, h: 2.4, y: 3.2, kind: 'umbrella' },
    { x: 6.8, z: -11.6, r: 0.35, h: 2.4, y: 3.2, kind: 'umbrella' },
    // Lower deck engine cores (solid landmarks!)
    { x: -3.2, z: -9.8, r: 1.05, h: 3.0, y: -3.4, kind: 'engine' },
    { x: 3.2, z: -9.8, r: 1.05, h: 3.0, y: -3.4, kind: 'engine' }
  ],
  BRIDGE: {
    minX: -5.4,
    maxX: 5.4,
    minZ: -23.4,
    maxZ: -17.9,
    topY: 5.8
  },
  // Protective railings along Tier 1 edges (leaving wide knockout gaps!)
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

// Storm stabilization & repair stations across ALL 4 vertical decks (including Lower Deck!)
export const TASKS = [
  { id: 'lower_engine', name: '冷却下层引擎阀', deck: '0层底舱', icon: '⚙️', x: 0.0, y: -3.4, z: -9.8, duration: 2.0 },
  { id: 'lower_drain', name: '开启底舱排水总闸', deck: '0层底舱', icon: '🚰', x: -3.8, y: -3.4, z: 16.5, duration: 2.0 },
  { id: 'pump_pool', name: '启动泳池排水泵', deck: '1层主甲板', icon: '🛟', x: -1.8, y: -0.35, z: 0.2, duration: 1.8 },
  { id: 'anchor_winch', name: '加固右舷锚链', deck: '1层主甲板', icon: '⚓', x: 9.8, y: 0.0, z: -1.2, duration: 1.8 },
  { id: 'bow_helm', name: '校准航海舵轮', deck: '2层船头', icon: '🧭', x: -5.6, y: 3.2, z: -12.6, duration: 2.0 },
  { id: 'stern_gen', name: '重启船尾发电机', deck: '2层船尾', icon: '⚡', x: -5.4, y: 3.2, z: 18.6, duration: 2.0 },
  { id: 'roof_radar', name: '稳固驾驶舱雷达', deck: '3层屋顶', icon: '📡', x: 0.0, y: 5.8, z: -20.8, duration: 2.2 },
  { id: 'sky_beacon', name: '点亮连桥灯塔', deck: '3层连桥', icon: '💡', x: 0.0, y: 6.0, z: 2.0, duration: 1.8 }
];

export const GAME_MODES = {
  STORM: {
    id: 'storm',
    name: '骇浪求生',
    icon: '🌊',
    desc: '四层巨型游轮暴风求生！下层底舱避浪、三层高空躲水，抢修拿护盾活到最后！',
    duration: 95
  },
  SABOTAGE: {
    id: 'sabotage',
    name: '暴风潜伏战',
    icon: '⚡',
    desc: '无投票纯动作对抗！船员抢修稳固邮轮，捣蛋动物召唤超级骇浪把大家推下海！',
    duration: 110
  }
};

export const MODE_LIST = ['storm', 'sabotage'];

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

/**
 * Returns every walkable surface height across ALL 4 VERTICAL TIERS (Tier 0, 1, 2, 3) + ramps!
 */
export function getAllSurfaceHeightsAt(x, z, margin = 0.15) {
  const heights = [];

  // Tier 0 — Lower Deck (engine room & cargo bay)
  const ld = SHIP.LOWER_DECK;
  if (x >= ld.minX - margin && x <= ld.maxX + margin && z >= ld.minZ - margin && z <= ld.maxZ + margin) {
    heights.push(ld.y);
  }

  // Tier 1 — Main Deck (subtract stairwell/hatch holes so players smoothly drop down!)
  if (isOnShipDeck(x, z, margin) && !isInFloorHole(x, z)) {
    if (isInPool(x, z)) heights.push(SHIP.POOL.depth);
    else heights.push(SHIP.DECK_Y);
  }

  // Tier 2 & Tier 3 Platforms
  for (const pl of SHIP.PLATFORMS) {
    if (x >= pl.minX - margin && x <= pl.maxX + margin && z >= pl.minZ - margin && z <= pl.maxZ + margin) {
      heights.push(pl.y);
    }
  }

  // All Ramps (Lower <-> Main <-> Upper <-> Sky)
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
  if (y < -1.4) return '0层底舱引擎室';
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
  MOVE_SPEED: 8.2,
  POOL_SPEED_MULT: 0.82,
  ACCEL: 28,
  GRAVITY: 26,
  JUMP_FORCE: 10.8,
  DASH_SPEED: 19.2,
  DASH_DURATION: 0.22,
  DASH_COOLDOWN: 1.0,
  DASH_KNOCKBACK: 14.5,
  BUMP_RADIUS: 3.2,
  BUMP_KNOCKBACK: 13.0,
  BUMP_COOLDOWN: 2.5,
  WAVE_SLIDE_FORCE: 11.4,
  TASK_RANGE: 2.35,
  MEGA_WAVE_COOLDOWN: 16
};

export const SPAWN_POINTS = [
  { x: -5.2, z: -12.0, y: 3.2 }, // Bow Tier 2 Left
  { x: 5.2, z: -12.0, y: 3.2 },  // Bow Tier 2 Right
  { x: -5.2, z: 17.5, y: 3.2 },  // Stern Tier 2 Left
  { x: 5.2, z: 17.5, y: 3.2 },   // Stern Tier 2 Right
  { x: -4.2, z: -1.2, y: 0.0 },  // Main Deck Left
  { x: 4.2, z: -1.2, y: 0.0 },   // Main Deck Right
  { x: -3.8, z: -13.2, y: -3.4 },// Lower Deck Left!
  { x: 3.8, z: -13.2, y: -3.4 }  // Lower Deck Right!
];
