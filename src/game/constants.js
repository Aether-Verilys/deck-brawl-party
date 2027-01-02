// 《暗潮号》 SS Blacktide — Core constants (Elevated Bridge + 4 Lower Compartments + Physical Jump-Out)

export const SHIP = {
  STERN_X: -15.2,
  BOW_X: 15.2,
  BOW_TIP_X: 20.2,
  HALF_WIDTH: 5.0,
  WATER_Y: -0.45,
  LOWER_Y: 0.35,       // +0.8m above water -> 100% dry cabin!
  UPPER_Y: 3.85,       // 3.5m lower cabin headroom
  BRIDGE_Y: 5.65,      // +1.8m elevated captain's bridge for panoramic sea visibility!
  EYE_HEIGHT: 1.62,
  DECK_THICKNESS: 0.28,
  WALL_BACK_Z: -4.95,
  FRONT_WALL_Z: 4.95,

  // Elevated captain's bridge platform footprint
  BRIDGE: {
    MIN_X: -11.4,
    MAX_X: -6.4,
    MIN_Z: -3.2,
    MAX_Z: 3.2,
  },

  // Walkable bridge stairs connecting Upper Deck (X=-4.2) up to Elevated Bridge (X=-6.4)
  BRIDGE_STAIR: {
    BOT_X: -4.0,
    TOP_X: -6.4,
    Z_MIN: 1.2,
    Z_MAX: 3.1,
  },

  // Main walkable staircase connecting Upper Deck (X=4.6) down to Lower Cabin (X=0.2)
  STAIR: {
    TOP_X: 4.6,
    BOT_X: 0.2,
    Z_MIN: -2.4,
    Z_MAX: -0.2,
    HATCH_X: 2.4,
    HATCH_Z: -1.3,
  },

  // Lower cabin partition wall X coordinates (4 distinct rooms with framed doorways!)
  PARTITIONS: {
    WAREHOUSE_X: -6.2, // Room 1: Warehouse (-15.2..-6.2) | Room 2: Boiler (-6.2..-0.4)
    BOILER_X: -0.6,    // Room 2: Boiler (-6.2..-0.6)    | Room 3: Stair Hall (-0.6..+5.8)
    CARGO_X: 5.8,      // Room 3: Stair Hall (-0.6..+5.8) | Room 4: Bow Cargo (+5.8..+15.2)
  },

  // Real hollow escape windows cut directly into stern & bow bulkheads (jump straight through!)
  WINDOWS: {
    stern: { x: -15.2, z: 0.0, sillY: 1.15, width: 2.2, height: 1.75, exitDirX: -1 },
    bow: { x: 15.2, z: 0.0, sillY: 1.15, width: 2.2, height: 1.75, exitDirX: 1 },
  },

  // Key interactive stations (ship-local coordinates)
  STATIONS: {
    buoyRack: { x: -13.2, y: 3.85, z: -3.2, label: '救生圈架' },
    helm: { x: -7.8, y: 5.65, z: 0.0, label: '飞桥船舵' },
    chimney: { x: -3.2, y: 3.85, z: -3.4, label: '烟囱' },
    hatchTop: { x: 4.8, y: 3.85, z: -1.3, label: '正门舱门' },
    hatchBottom: { x: -0.2, y: 0.35, z: -1.3, label: '正门楼梯' },
    lightSwitch: { x: 4.6, y: 0.35, z: -4.5, label: '灯闸' },
    salvageHook: { x: 12.2, y: 3.85, z: 0.6, label: '船舷 / 打捞钩' },
    warehouse: { x: -10.5, y: 0.35, z: 0.0, label: '仓库（怪守着）' },
    boiler: { x: -3.4, y: 0.35, z: -2.9, label: '锅炉' },
    cargoPile: { x: 9.2, y: 0.35, z: 1.6, label: '宝物 / 煤堆' },
    jumpStern: { x: -14.2, y: 0.35, z: 0.0, label: '后逃生窗' },
    jumpBow: { x: 14.2, y: 0.35, z: 0.0, label: '前逃生窗' },
  },

  WAREHOUSE_X: -6.2,
};

export const VOYAGE = {
  TOTAL_DISTANCE: 480,
  BASE_SPEED: 2.6,
  COAL_BOOST_SPEED: 6.8,
  MAX_SPEED: 8.0,
  STEER_RANGE: 22,
  STEER_SPEED: 9.0,
  DAY_CYCLE_SECONDS: 72,
};

export const ROUTE_ZONES = [
  { id: 'calm', name: '平静浅海', start: 0.0, end: 0.24, fogDensity: 0.0032, waveDistort: 2.2, waveAmp: 0.14 },
  { id: 'reefs', name: '暗礁区', start: 0.24, end: 0.50, fogDensity: 0.0048, waveDistort: 3.2, waveAmp: 0.22 },
  { id: 'flotsam', name: '浮货 / 残骸带', start: 0.50, end: 0.76, fogDensity: 0.0055, waveDistort: 3.0, waveAmp: 0.2 },
  { id: 'fog', name: '迷雾 / 急流区', start: 0.76, end: 1.0, fogDensity: 0.015, waveDistort: 4.5, waveAmp: 0.34 },
];

export const ITEM_TYPES = {
  treasure: {
    id: 'treasure',
    name: '大金箱',
    short: '💎',
    color: 0xdba32c,
    heavy: true,
    throwSpeed: 8.2,
    useHint: '带回 B 港算宝物',
  },
  coal: {
    id: 'coal',
    name: '煤块',
    short: '🪨',
    color: 0x2f3338,
    heavy: false,
    throwSpeed: 10.5,
    useHint: '靠近锅炉 [E] 添加燃料',
  },
  plank: {
    id: 'plank',
    name: '修船木板',
    short: '🪵',
    color: 0xb68149,
    heavy: false,
    throwSpeed: 9.8,
    useHint: '靠近漏水处 [E] 修补',
  },
  lantern: {
    id: 'lantern',
    name: '油灯',
    short: '🔦',
    color: 0xf7d58b,
    heavy: false,
    throwSpeed: 9.0,
    useHint: '照亮黑夜与仓库',
  },
  bucket: {
    id: 'bucket',
    name: '空铁桶',
    short: '🛢️',
    color: 0x7e94a4,
    heavy: false,
    throwSpeed: 12.8,
    useHint: '[G] 扔出巨响引怪',
  },
  lifebuoy: {
    id: 'lifebuoy',
    name: '救生圈',
    short: '🛟',
    color: 0xd94e3f,
    heavy: false,
    throwSpeed: 13.5,
    useHint: '[G] 抛海里加快队友游回',
  },
};

export function getZoneAt(progress) {
  const p = Math.max(0, Math.min(1, progress));
  for (const z of ROUTE_ZONES) {
    if (p >= z.start && p <= z.end) return z;
  }
  return ROUTE_ZONES[ROUTE_ZONES.length - 1];
}
