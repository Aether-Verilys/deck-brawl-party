import {
  SHIP,
  PHYSICS,
  BOARDING_LADDERS,
  JEWEL_SPOTS,
  INITIAL_BALLAST,
  SHIP_VOXELS,
  VOXEL_SIZE,
  BUOYANCY,
  SCORING,
  PROFESSIONS,
  PROFESSION_IDS,
  PLAYER_COLORS,
  HAT_STYLES,
  SPAWN_POINTS,
  EMOTES,
  isInPool,
  getDeckLabel,
  getShipHalfWidthAtZ
} from '../shared/constants.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makePlayer({ id, name, animal, color, hat, isBot, spawnIndex }) {
  const sp = SPAWN_POINTS[spawnIndex % SPAWN_POINTS.length];
  return {
    id, name, animal, color, hat, isBot,
    x: sp.x, y: sp.y, z: sp.z,
    vx: 0, vy: 0, vz: 0,
    yaw: Math.atan2(-sp.x, -sp.z),
    grounded: true,
    life: 'alive', // 'alive' | 'swimming' | 'drowned'
    oxygen: animal === 'cook' ? PHYSICS.SWIM_OXYGEN_SEC + 2.0 : PHYSICS.SWIM_OXYGEN_SEC,
    allyId: null,
    rivalId: null,
    jewels: 0,
    jewelScore: 0,
    saves: 0,
    kicks: 0,
    repairs: 0,
    dashTimer: 0,
    dashCooldown: 0,
    bumpCooldown: 0,
    kickCooldown: 0,
    stunTimer: 0,
    invulnTimer: 0,
    lastHitBy: null,
    lastHitTime: 0,
    emote: null,
    emoteTimer: 0,
    input: { moveX: 0, moveZ: 0, jump: false, dash: false, bump: false },
    botBrain: { lastX: sp.x, lastZ: sp.z, stuckTime: 0, roamTimer: 0, roamX: 0, roamZ: 0, strafeSign: Math.random() < 0.5 ? -1 : 1 }
  };
}

export class GameRoom {
  constructor(code, hostId, onEvent) {
    this.code = code;
    this.hostId = hostId;
    this.onEvent = onEvent;

    this.state = 'lobby';
    this.botTargetCount = 6;
    this.time = 0;
    this.phaseTimer = 0;
    this.voyageTimeLeft = PHYSICS.VOYAGE_DURATION;

    // Constant natural sea level — the ship does NOT sink on a timer!
    // It ONLY sinks/tilts because hull voxels are DESTROYED and leak water!
    this.waterY = SHIP.BASE_WATER_Y;

    // True Voxel Hull State (130 discrete breakable blocks: 98 deck + 32 waterline hull)
    this.voxels = new Map();
    this.resetVoxels();

    // Real hydrostatic buoyancy state
    this.shipY = 0;
    this.shipVy = 0;
    this.shipRoll = 0;
    this.rollVel = 0;
    this.shipPitch = 0;
    this.pitchVel = 0;
    this.rollTorque = 0;
    this.totalBuoyancyPct = 100;
    this.leakCount = 0;

    this.players = new Map();
    this.jewels = [];
    this.ballast = [];
    this.nextJewelId = 1;
    this.finalResults = [];
    this.lastActivity = Date.now();
    this.toastCooldowns = new Map();
  }

  resetVoxels() {
    this.voxels.clear();
    for (const v of SHIP_VOXELS) {
      this.voxels.set(v.id, { ...v, hp: BUOYANCY.VOXEL_MAX_HP, destroyed: false });
    }
  }

  emitToast(text, key = 'general', cooldownMs = 1900) {
    const now = Date.now();
    if (now - (this.toastCooldowns.get(key) || 0) < cooldownMs) return;
    this.toastCooldowns.set(key, now);
    this.onEvent(this.code, 'toast', { text });
  }

  getHumanCount() {
    let n = 0;
    for (const p of this.players.values()) if (!p.isBot) n++;
    return n;
  }

  addHuman(id, _name, preferredProf, preferredColor, preferredHat) {
    this.lastActivity = Date.now();
    if (this.players.size >= 8) {
      const bot = [...this.players.values()].find(p => p.isBot);
      if (bot) this.players.delete(bot.id);
      else return null;
    }

    const usedColors = new Set([...this.players.values()].map(p => p.color));
    const usedProfs = new Set([...this.players.values()].map(p => p.animal));
    let prof = preferredProf && PROFESSION_IDS.includes(preferredProf) ? preferredProf : null;
    if (!prof || usedProfs.has(prof)) {
      prof = PROFESSION_IDS.find(a => !usedProfs.has(a)) || PROFESSION_IDS[this.players.size % PROFESSION_IDS.length];
    }
    const color = preferredColor && PLAYER_COLORS.includes(preferredColor)
      ? preferredColor
      : (PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[this.players.size % PLAYER_COLORS.length]);
    const hat = preferredHat && HAT_STYLES.includes(preferredHat) ? preferredHat : 'sailor';
    const meta = PROFESSIONS.find(a => a.id === prof);
    const player = makePlayer({ id, name: meta ? meta.name : '船员', animal: prof, color, hat, isBot: false, spawnIndex: this.players.size });
    this.players.set(id, player);

    if (!this.hostId || !this.players.has(this.hostId) || this.players.get(this.hostId).isBot) {
      this.hostId = id;
    }
    this.syncBots();
    return player;
  }

  removeHuman(id) {
    this.players.delete(id);
    if (this.hostId === id) {
      const nextHuman = [...this.players.values()].find(p => !p.isBot);
      this.hostId = nextHuman ? nextHuman.id : null;
    }
    this.syncBots();
  }

  syncBots() {
    if (this.state !== 'lobby' && this.state !== 'game_over') return;
    const humans = [...this.players.values()].filter(p => !p.isBot);
    if (humans.length === 0) return;

    const desired = clamp(Math.max(humans.length, this.botTargetCount), humans.length, 8);
    const bots = [...this.players.values()].filter(p => p.isBot);
    while (humans.length + bots.length > desired && bots.length > 0) this.players.delete(bots.pop().id);
    while (humans.length + bots.length < desired) {
      const idx = bots.length + humans.length;
      const usedProfs = new Set([...this.players.values()].map(p => p.animal));
      const prof = PROFESSION_IDS.find(a => !usedProfs.has(a)) || PROFESSION_IDS[idx % PROFESSION_IDS.length];
      const usedColors = new Set([...this.players.values()].map(p => p.color));
      const color = PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[idx % PLAYER_COLORS.length];
      const meta = PROFESSIONS.find(a => a.id === prof);
      const botId = `bot_${this.code}_${Math.random().toString(36).slice(2, 7)}`;
      const bot = makePlayer({ id: botId, name: meta ? meta.name : `船员${idx + 1}`, animal: prof, color, hat: 'sailor', isBot: true, spawnIndex: idx });
      this.players.set(botId, bot);
      bots.push(bot);
    }
  }

  setSettings({ botTargetCount }) {
    if (typeof botTargetCount === 'number') {
      this.botTargetCount = clamp(Math.round(botTargetCount), 3, 8);
      this.syncBots();
    }
  }

  setInput(playerId, input) {
    const p = this.players.get(playerId);
    if (!p || p.isBot) return;
    this.lastActivity = Date.now();
    p.input.moveX = clamp(Number(input.moveX) || 0, -1, 1);
    p.input.moveZ = clamp(Number(input.moveZ) || 0, -1, 1);
    if (input.jump) p.input.jump = true;
    if (input.dash) p.input.dash = true;
    if (input.bump) p.input.bump = true;
  }

  triggerEmote(playerId, emoteId) {
    const p = this.players.get(playerId);
    const symbol = EMOTES[emoteId];
    if (!p || !symbol) return;
    p.emote = symbol;
    p.emoteTimer = 2.2;
  }

  startMatch() {
    this.syncBots();
    const list = [...this.players.values()];
    if (list.length < 3) return;

    this.state = 'secret_reveal';
    this.phaseTimer = 2.8;
    this.voyageTimeLeft = PHYSICS.VOYAGE_DURATION;
    this.waterY = SHIP.BASE_WATER_Y;
    this.resetVoxels();
    this.shipY = 0; this.shipVy = 0;
    this.shipRoll = 0; this.rollVel = 0;
    this.shipPitch = 0; this.pitchVel = 0;
    this.rollTorque = 0;
    this.totalBuoyancyPct = 100;
    this.leakCount = 0;
    this.finalResults = [];

    // Randomly assign a UNIQUE Lifeboat profession to EVERY player on match start!
    const ids = list.map(p => p.id);
    const shuffledProfs = shuffle(PROFESSION_IDS);
    list.forEach((p, idx) => {
      const assignedProf = shuffledProfs[idx % shuffledProfs.length];
      const meta = PROFESSIONS.find(pr => pr.id === assignedProf);
      p.animal = assignedProf;
      p.name = meta ? meta.name : '船员';

      const others = shuffle(ids.filter(id => id !== p.id));
      p.allyId = others[0] || p.id;
      p.rivalId = others[1] || others[0] || p.id;
      const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      p.x = sp.x; p.y = sp.y; p.z = sp.z;
      p.vx = p.vy = p.vz = 0;
      p.yaw = Math.atan2(-sp.x, -sp.z);
      p.grounded = true;
      p.life = 'alive';
      p.oxygen = p.animal === 'cook' ? PHYSICS.SWIM_OXYGEN_SEC + 2.0 : PHYSICS.SWIM_OXYGEN_SEC;
      p.jewels = 0; p.jewelScore = 0; p.saves = 0; p.kicks = 0; p.repairs = 0;
      p.dashTimer = 0; p.dashCooldown = 0; p.bumpCooldown = 0; p.kickCooldown = 0;
      p.stunTimer = 0; p.invulnTimer = 0.8;
      p.emote = null; p.emoteTimer = 0;
      p.lastHitBy = null;
    });

    this.jewels = JEWEL_SPOTS.map(sp => ({ id: this.nextJewelId++, x: sp.x, y: sp.y, z: sp.z, value: sp.value }));
    this.ballast = INITIAL_BALLAST.map((b, i) => ({ id: i + 1, x: b.x, y: b.y, z: b.z, vx: 0, vz: 0, mass: b.mass }));
    this.onEvent(this.code, 'sfx', { name: 'horn' });
  }

  returnToLobby() {
    this.state = 'lobby';
    this.resetVoxels();
    this.shipY = 0; this.shipVy = 0;
    this.shipRoll = 0; this.rollVel = 0;
    this.shipPitch = 0; this.pitchVel = 0;
    this.totalBuoyancyPct = 100;
    this.leakCount = 0;
    this.jewels = [];
    this.ballast = [];
    let idx = 0;
    for (const p of this.players.values()) {
      const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      p.x = sp.x; p.y = sp.y; p.z = sp.z;
      p.vx = p.vy = p.vz = 0;
      p.life = 'alive';
      idx++;
    }
    this.syncBots();
  }

  // Real physical support check respecting DESTROYED Main Deck voxels!
  getVoxelSupportHeightAt(x, z, refY, stepUp = 0.78) {
    const heights = [];

    // Tier 0 Lower Deck
    const ld = SHIP.LOWER_DECK;
    if (x >= ld.minX - 0.15 && x <= ld.maxX + 0.15 && z >= ld.minZ - 0.15 && z <= ld.maxZ + 0.15) {
      heights.push(ld.y);
    }

    // Pool floor
    if (isInPool(x, z)) {
      heights.push(SHIP.POOL.depth);
    }

    // Tier 1 Main Deck — ONLY SOLID where an intact deck voxel exists!
    for (const v of this.voxels.values()) {
      if (v.destroyed || (v.kind !== 'deck' && v.kind !== 'upper')) continue;
      if (Math.abs(x - v.x) <= v.sx * 0.56 && Math.abs(z - v.z) <= v.sz * 0.56) {
        heights.push(v.y);
      }
    }

    // All Ramps
    for (const r of SHIP.RAMPS) {
      if (x >= r.minX - 0.22 && x <= r.maxX + 0.22 && z >= r.minZ - 0.22 && z <= r.maxZ + 0.22) {
        const t = Math.max(0, Math.min(1, r.axis === 'z' ? (z - r.minZ) / (r.maxZ - r.minZ) : (x - r.minX) / (r.maxX - r.minX)));
        heights.push(r.yAtMin + (r.yAtMax - r.yAtMin) * t);
      }
    }

    let best = null;
    for (const h of heights) {
      if (h <= refY + stepUp) {
        if (best === null || h > best) best = h;
      }
    }
    return best;
  }

  // Damage the nearest intact VOXEL right on YOUR deck level (or waterline hull from water!)
  damageNearestVoxel(x, y, z, amount, attackerName = '', hullFromWater = false) {
    let best = null;
    let bestScore = Infinity;
    for (const v of this.voxels.values()) {
      if (v.destroyed) continue;
      if (hullFromWater && v.kind !== 'hull') continue;
      const dy = Math.abs(y - v.y);
      if (!hullFromWater && dy > 2.6) continue;
      if (hullFromWater && dy > 6.5) continue;
      const d = Math.hypot(x - v.x, z - v.z);
      if (d > BUOYANCY.BREAK_RANGE) continue;
      const score = d + dy * (hullFromWater ? 0.25 : 1.4);
      if (score < bestScore) { bestScore = score; best = v; }
    }
    if (!best) return null;

    best.hp = Math.max(0, best.hp - amount);
    this.onEvent(this.code, 'hit', { x: best.x, y: best.y + 0.4, z: best.z });

    if (best.hp <= 0) {
      best.destroyed = true;
      this.onEvent(this.code, 'voxel_break', {
        id: best.id, x: best.x, y: best.y, z: best.z,
        sx: best.sx, sy: best.sy, sz: best.sz,
        kind: best.kind, color: best.color || null
      });
      if (best.kind === 'hull') {
        this.onEvent(this.code, 'splash', { x: best.x, z: best.z, y: this.waterY + 0.5 });
        this.onEvent(this.code, 'sfx', { name: 'splash' });
        this.emitToast(`💦 船舷体素被踹穿漏水！${attackerName ? attackerName + '干的' : ''}`, `leak_${best.id}`, 1800);
      } else {
        this.onEvent(this.code, 'sfx', { name: 'hit' });
        this.emitToast(`💥 ${best.kind === 'upper' ? '上层' : '甲板'}方块掉落！`, `deck_${best.id}`, 1800);
      }
    } else {
      this.onEvent(this.code, 'sfx', { name: 'boing' });
    }
    return best;
  }

  // Rebuild/patch the nearest damaged or destroyed VOXEL!
  repairNearestVoxel(p) {
    let best = null;
    let bestD = BUOYANCY.REPAIR_RANGE;
    for (const v of this.voxels.values()) {
      if (!v.destroyed && v.hp >= BUOYANCY.VOXEL_MAX_HP) continue;
      const d = Math.hypot(p.x - v.x, p.z - v.z);
      if (d < bestD) { bestD = d; best = v; }
    }
    if (!best) return false;
    best.destroyed = false;
    best.hp = BUOYANCY.VOXEL_MAX_HP;
    p.repairs += 1;
    p.emote = '🔧'; p.emoteTimer = 1.6;
    this.onEvent(this.code, 'sfx', { name: 'coin' });
    this.emitToast(`🔧 ${p.name} 补好一块${best.kind === 'hull' ? '船舷' : '甲板'}`, 'repair', 1800);
    return true;
  }

  attemptInteract(playerId) {
    if (this.state !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || p.life === 'drowned') return;

    if (p.life === 'swimming') {
      const bRange = p.animal === 'mechanic' ? PHYSICS.BOARD_RANGE * 1.18 : PHYSICS.BOARD_RANGE;
      for (const lad of BOARDING_LADDERS) {
        if (Math.hypot(p.x - lad.x, p.z - lad.z) < bRange) {
          p.x = lad.boardX; p.z = lad.boardZ;
          p.y = Math.max(lad.boardY, this.waterY - this.shipY + 1.2) + 0.5;
          p.vx = 0; p.vy = 5.5; p.vz = 0;
          p.life = 'alive';
          p.oxygen = p.animal === 'cook' ? PHYSICS.SWIM_OXYGEN_SEC + 2.0 : PHYSICS.SWIM_OXYGEN_SEC;
          p.invulnTimer = 1.2;
          p.emote = '😮‍💨'; p.emoteTimer = 1.8;
          this.onEvent(this.code, 'sfx', { name: 'jump' });
          this.emitToast(`🪜 ${p.name} 爬回甲板`, 'climb', 2400);
          return;
        }
      }
      // Or scramble straight back into 0层底舱 through any breached waterline hull voxel!
      for (const v of this.voxels.values()) {
        if (v.kind === 'hull' && v.destroyed && Math.hypot(p.x - v.x, p.z - v.z) < 3.6) {
          p.x = v.x * 0.78; p.z = v.z * 0.86; p.y = -2.6;
          p.vx = 0; p.vy = 4.2; p.vz = 0;
          p.life = 'alive';
          p.oxygen = p.animal === 'cook' ? PHYSICS.SWIM_OXYGEN_SEC + 2.0 : PHYSICS.SWIM_OXYGEN_SEC;
          p.invulnTimer = 1.2;
          this.onEvent(this.code, 'sfx', { name: 'jump' });
          this.emitToast(`🪜 ${p.name} 从船舷破洞钻回了底舱`, 'climb', 2200);
          return;
        }
      }
      return;
    }

    const sRange = p.animal === 'mechanic' ? PHYSICS.SAVE_RANGE * 1.18 : PHYSICS.SAVE_RANGE;
    for (const target of this.players.values()) {
      if (target.id === p.id || target.life !== 'swimming') continue;
      if (Math.hypot(p.x - target.x, p.z - target.z) < sRange) {
        target.x = p.x * 0.85; target.z = p.z * 0.85;
        target.y = Math.max(p.y, this.waterY - this.shipY + 1.4) + 0.6;
        target.vx = 0; target.vy = 4.0; target.vz = 0;
        target.life = 'alive';
        target.oxygen = target.animal === 'cook' ? PHYSICS.SWIM_OXYGEN_SEC + 2.0 : PHYSICS.SWIM_OXYGEN_SEC;
        target.invulnTimer = 1.5;
        p.saves += 1; p.emote = '😇'; p.emoteTimer = 2.4;
        this.onEvent(this.code, 'sfx', { name: 'crown' });
        this.emitToast(`😇 ${p.name} 扶起了 ${target.name}`, 'save', 2200);
        return;
      }
    }

    this.repairNearestVoxel(p);
  }

  attemptKickNearby(playerId) {
    if (this.state !== 'playing') return false;
    const p = this.players.get(playerId);
    if (!p || p.life === 'drowned' || p.kickCooldown > 0) return false;

    // Swimming player actions: splash-slap nearby swimmers OR punch hull voxels from the water!
    // STRICT RULE: NO combat/kick/punch actions allowed while in the water!
    if (p.life !== 'alive') return false;

    // 1. Kick swimming player
    for (const target of this.players.values()) {
      if (target.id === p.id || target.life !== 'swimming') continue;
      if (Math.hypot(p.x - target.x, p.z - target.z) < PHYSICS.SAVE_RANGE) {
        p.kickCooldown = 0.8;
        const d = Math.hypot(target.x - p.x, target.z - p.z) || 1;
        target.vx = ((target.x - p.x) / d) * 14.5;
        target.vz = ((target.z - p.z) / d) * 14.5;
        target.oxygen = Math.max(0.2, target.oxygen - 2.6);
        p.kicks += 1; p.emote = '😈'; p.emoteTimer = 2.4;
        this.onEvent(this.code, 'hit', { x: target.x, y: target.y + 0.5, z: target.z });
        this.onEvent(this.code, 'sfx', { name: 'hit' });
        this.emitToast(`😈 ${p.name} 踹飞了 ${target.name}`, 'kick', 2200);
        return true;
      }
    }

    p.kickCooldown = 0.7;

    // 2. Kick on-deck rival player
    let bestTarget = null; let bestDist = 3.2;
    for (const target of this.players.values()) {
      if (target.id === p.id || target.life !== 'alive' || Math.abs(target.y - p.y) > 1.8) continue;
      const d = Math.hypot(target.x - p.x, target.z - p.z);
      if (d < bestDist) { bestDist = d; bestTarget = target; }
    }
    if (bestTarget) {
      const d = bestDist || 1;
      const kb = p.animal === 'firstmate' ? 16.0 : 13.8;
      bestTarget.vx += ((bestTarget.x - p.x) / d) * kb;
      bestTarget.vz += ((bestTarget.z - p.z) / d) * kb;
      bestTarget.vy = Math.max(bestTarget.vy, 5.0);
      bestTarget.grounded = false; bestTarget.stunTimer = 0.25;
      bestTarget.lastHitBy = p.id; bestTarget.lastHitTime = this.time;
      this.onEvent(this.code, 'hit', { x: bestTarget.x, y: bestTarget.y + 0.8, z: bestTarget.z });
      this.onEvent(this.code, 'sfx', { name: 'hit' });
      return true;
    }

    // 3. Kick heavy ballast crate
    for (const bl of this.ballast) {
      const d = Math.hypot(bl.x - p.x, bl.z - p.z);
      if (d < 3.4 && Math.abs(bl.y - p.y) < 1.6 && d > 0.01) {
        bl.vx += ((bl.x - p.x) / d) * 14.0;
        bl.vz += ((bl.z - p.z) / d) * 14.0;
        this.onEvent(this.code, 'sfx', { name: 'boing' });
        return true;
      }
    }

    // 4. Kick & DESTROY nearest deck/hull VOXEL! (Always aimed forward!)
    const hitX = p.x + Math.sin(p.yaw) * 1.4;
    const hitZ = p.z + Math.cos(p.yaw) * 1.4;
    const hit = this.damageNearestVoxel(hitX, p.y, hitZ, BUOYANCY.KICK_DAMAGE, p.name);
    if (hit) return true;

    this.onEvent(this.code, 'dash', { x: hitX, y: p.y, z: hitZ });
    this.onEvent(this.code, 'sfx', { name: 'dash' });
    return false;
  }

  resolveStaticCollisions(p, r) {
    for (const pil of SHIP.PILLARS) {
      const baseY = pil.y ?? 0;
      if (p.y > baseY + (pil.h ?? 6) - 0.15 || p.y + 1.2 < baseY) continue;
      const dx = p.x - pil.x; const dz = p.z - pil.z;
      const dist = Math.hypot(dx, dz); const minD = r + pil.r;
      if (dist < minD) {
        const nx = dist > 0.0001 ? dx / dist : 1; const nz = dist > 0.0001 ? dz / dist : 0;
        p.x = pil.x + nx * minD; p.z = pil.z + nz * minD;
      }
    }
    const b = SHIP.BRIDGE;
    if (p.y < b.topY - 0.55) {
      const cx = clamp(p.x, b.minX, b.maxX); const cz = clamp(p.z, b.minZ, b.maxZ);
      const dx = p.x - cx; const dz = p.z - cz; const dist = Math.hypot(dx, dz);
      if (dist < r) {
        if (dist > 0.0001) { p.x = cx + (dx / dist) * r; p.z = cz + (dz / dist) * r; }
        else p.z = b.maxZ + r;
      }
    }
    if (p.y < 1.05 && p.y > -0.9) {
      for (const rail of SHIP.RAILINGS) {
        if (rail.side === 'x' && p.z >= rail.from && p.z <= rail.to) {
          const diff = p.x - rail.coord;
          if (Math.abs(diff) < r + 0.14) {
            const ps = rail.coord < 0 ? 1 : -1;
            if (diff * ps >= -0.6) { p.x = rail.coord + ps * (r + 0.14); if (p.vx * ps < 0) p.vx = -p.vx * 0.4; }
          }
        } else if (rail.side === 'z' && p.x >= rail.from && p.x <= rail.to) {
          const diff = p.z - rail.coord;
          if (Math.abs(diff) < r + 0.14 && diff <= 0.6) { p.z = rail.coord - (r + 0.14); if (p.vz > 0) p.vz = -p.vz * 0.4; }
        }
      }
    }
  }

  updateBotAI(bot, dt) {
    bot.input.moveX = 0; bot.input.moveZ = 0;
    bot.input.jump = false; bot.input.dash = false; bot.input.bump = false;
    if (bot.life === 'drowned') return;

    if (bot.life === 'swimming') {
      let bestLad = BOARDING_LADDERS[0]; let bestD = Infinity;
      for (const lad of BOARDING_LADDERS) {
        const d = Math.hypot(lad.x - bot.x, lad.z - bot.z);
        if (d < bestD) { bestD = d; bestLad = lad; }
      }
      bot.input.moveX = (bestLad.x - bot.x) / (bestD || 1);
      bot.input.moveZ = (bestLad.z - bot.z) / (bestD || 1);
      if (bestD < PHYSICS.BOARD_RANGE) this.attemptInteract(bot.id);
      return;
    }

    const brain = bot.botBrain || (bot.botBrain = {
      lastX: bot.x, lastZ: bot.z, stuckTime: 0, roamTimer: 0, roamX: 0, roamZ: 0, strafeSign: Math.random() < 0.5 ? -1 : 1
    });

    // === Anti-Stuck Detector: if bot barely moved in 1.0s, force a random escape roam across the ship! ===
    const moved = Math.hypot(bot.x - brain.lastX, bot.z - brain.lastZ);
    if (moved < 0.35) brain.stuckTime += dt;
    else { brain.stuckTime = 0; brain.lastX = bot.x; brain.lastZ = bot.z; }

    if (brain.stuckTime > 1.0) {
      brain.stuckTime = 0;
      brain.roamTimer = 2.4 + Math.random() * 1.6;
      brain.roamX = (Math.random() * 2 - 1) * 8.2;
      brain.roamZ = (Math.random() * 2 - 1) * 16.5;
      brain.strafeSign = -brain.strafeSign;
      if (bot.grounded) bot.input.jump = true;
    }

    // === Boids Separation Force: prevents NPC bots from EVER piling up in a clump! ===
    let sepX = 0, sepZ = 0;
    for (const other of this.players.values()) {
      if (other.id === bot.id || other.life !== 'alive' || Math.abs(other.y - bot.y) > 2.2) continue;
      const dx = bot.x - other.x; const dz = bot.z - other.z;
      const d = Math.hypot(dx, dz);
      if (d < 3.2) {
        const push = (3.2 - d) / 3.2;
        const ang = d > 0.01 ? Math.atan2(dz, dx) : Math.random() * Math.PI * 2;
        sepX += Math.cos(ang) * push * 1.8;
        sepZ += Math.sin(ang) * push * 1.8;
      }
    }

    if (brain.roamTimer > 0) {
      brain.roamTimer -= dt;
      const d = Math.hypot(brain.roamX - bot.x, brain.roamZ - bot.z) || 1;
      bot.input.moveX = clamp((brain.roamX - bot.x) / d + sepX, -1, 1);
      bot.input.moveZ = clamp((brain.roamZ - bot.z) / d + sepZ, -1, 1);
      return;
    }

    // Keep safely away from edges
    const hw = getShipHalfWidthAtZ(bot.z);
    if (Math.abs(bot.x) > hw - 2.3 || bot.z > SHIP.MAX_Z - 2.4 || bot.z < -20.0) {
      const d = Math.hypot(-bot.x, 2.0 - bot.z) || 1;
      bot.input.moveX = clamp(-bot.x / d + sepX * 0.5, -1, 1);
      bot.input.moveZ = clamp((2.0 - bot.z) / d + sepZ * 0.5, -1, 1);
      return;
    }

    for (const other of this.players.values()) {
      if (other.id === bot.id || other.life !== 'swimming') continue;
      const d = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (other.id === bot.allyId && d < 6.0) {
        bot.input.moveX = (other.x - bot.x) / (d || 1); bot.input.moveZ = (other.z - bot.z) / (d || 1);
        if (d < PHYSICS.SAVE_RANGE) this.attemptInteract(bot.id);
        return;
      }
      if (other.id === bot.rivalId && d < 6.0) {
        bot.input.moveX = (other.x - bot.x) / (d || 1); bot.input.moveZ = (other.z - bot.z) / (d || 1);
        if (d < PHYSICS.SAVE_RANGE && Math.random() < 0.08) this.attemptKickNearby(bot.id);
        return;
      }
    }

    // Chase rival with flanking strafe + separation so bots stay lively & spread out!
    const rival = this.players.get(bot.rivalId);
    if (rival && rival.life === 'alive') {
      const dx = rival.x - bot.x; const dz = rival.z - bot.z;
      const d = Math.hypot(dx, dz) || 1;
      const nx = dx / d; const nz = dz / d;
      const strafeAmt = d < 4.8 ? 0.62 * brain.strafeSign : 0;
      bot.input.moveX = clamp(nx - nz * strafeAmt + sepX, -1, 1);
      bot.input.moveZ = clamp(nz + nx * strafeAmt + sepZ, -1, 1);
      if (d < 3.8 && bot.dashCooldown <= 0 && Math.random() < 0.045) bot.input.dash = true;
      if (d < 3.1 && bot.bumpCooldown <= 0 && Math.random() < 0.03) bot.input.bump = true;
      if (d < 3.2 && bot.kickCooldown <= 0 && Math.random() < 0.04) this.attemptKickNearby(bot.id);
    } else if (Math.abs(sepX) > 0.1 || Math.abs(sepZ) > 0.1) {
      bot.input.moveX = clamp(sepX, -1, 1);
      bot.input.moveZ = clamp(sepZ, -1, 1);
    }
  }

  step(dt) {
    this.time += dt;
    if (this.state === 'lobby' || this.state === 'game_over') {
      this.shipRoll = Math.sin(this.time * 0.7) * 0.02;
      this.shipPitch = Math.cos(this.time * 0.5) * 0.012;
      this.shipY = Math.sin(this.time * 1.0) * 0.14;
      return;
    }
    if (this.state === 'secret_reveal') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) { this.state = 'playing'; this.onEvent(this.code, 'sfx', { name: 'go' }); }
      return;
    }

    this.voyageTimeLeft = Math.max(0, this.voyageTimeLeft - dt);

    // === REAL VOXEL HYDROSTATIC BUOYANCY (NO TIMER SINKING!) ===
    // Every INTACT outer hull voxel gives Archimedes lift; every DESTROYED hull voxel leaks & loses lift!
    let netLift = 0;
    let netRollTorque = 0;
    let netPitchTorque = 0;
    let totalHull = 0;
    let intactHull = 0;
    const waveOsc = Math.sin(this.time * 1.1) * 0.25;

    for (const v of this.voxels.values()) {
      if (v.kind !== 'hull') continue;
      totalHull++;
      if (v.destroyed) continue;
      intactHull++;

      const cornerY = this.shipY - v.x * Math.sin(this.shipRoll) + v.z * Math.sin(this.shipPitch);
      const localWaveY = this.waterY + Math.sin(this.time * 1.05 + v.x * 0.14 + v.z * 0.09) * 0.42;
      const submersion = clamp(localWaveY - (cornerY - BUOYANCY.BASE_DRAFT), 0, 10);
      const lift = submersion * BUOYANCY.SPRING_K;
      netLift += lift * 0.22;
      netRollTorque += (-v.x / SHIP.HALF_WIDTH) * lift * 0.11;
      netPitchTorque += (-v.z / SHIP.MAX_Z) * lift * 0.055;
    }

    this.leakCount = totalHull - intactHull;
    this.totalBuoyancyPct = totalHull > 0 ? Math.round((intactHull / totalHull) * 100) : 100;

    // Add real dynamic weights of crew & heavy ballast iron crates!
    let totalWeight = BUOYANCY.GRAVITY_WEIGHT;
    for (const p of this.players.values()) {
      if (p.life !== 'alive') continue;
      const wMult = p.animal === 'captain' ? 0.85 : (p.animal === 'kid' ? 0.82 : 1.0);
      totalWeight += 0.22 * wMult;
      netRollTorque += (p.x / SHIP.HALF_WIDTH) * 0.28 * wMult;
      netPitchTorque += (p.z / SHIP.MAX_Z) * 0.12 * wMult;
    }
    for (const bl of this.ballast) {
      totalWeight += 0.42;
      netRollTorque += (bl.x / SHIP.HALF_WIDTH) * 0.52;
      netPitchTorque += (bl.z / SHIP.MAX_Z) * 0.2;
    }

    const heaveAcc = (netLift - totalWeight + waveOsc) - this.shipVy * BUOYANCY.HEAVE_DAMP;
    this.shipVy += heaveAcc * dt;
    this.shipY = clamp(this.shipY + this.shipVy * dt, -5.8, 2.0);

    const rollAcc = netRollTorque - this.shipRoll * 1.45 - this.rollVel * BUOYANCY.ROT_DAMP;
    this.rollVel += rollAcc * dt;
    this.shipRoll = clamp(this.shipRoll + this.rollVel * dt, -BUOYANCY.MAX_ROLL, BUOYANCY.MAX_ROLL);

    const pitchAcc = netPitchTorque - this.shipPitch * 1.7 - this.pitchVel * BUOYANCY.ROT_DAMP;
    this.pitchVel += pitchAcc * dt;
    this.shipPitch = clamp(this.shipPitch + this.pitchVel * dt, -BUOYANCY.MAX_PITCH, BUOYANCY.MAX_PITCH);

    this.rollTorque = clamp(this.shipRoll / BUOYANCY.MAX_ROLL, -1, 1);

    // Slide heavy Ballast Iron Crates & slam voxels!
    for (const bl of this.ballast) {
      bl.vx += Math.sin(this.shipRoll) * 11.5 * dt;
      bl.vz += -Math.sin(this.shipPitch) * 7.5 * dt;
      bl.vx *= Math.pow(0.28, dt); bl.vz *= Math.pow(0.28, dt);
      bl.x += bl.vx * dt; bl.z += bl.vz * dt;
      const hw = getShipHalfWidthAtZ(bl.z) - 1.4;
      if (Math.abs(bl.x) > hw) {
        if (Math.abs(bl.vx) > 4.0) this.damageNearestVoxel(bl.x, bl.y, bl.z, BUOYANCY.CRATE_SLAM_DAMAGE, '压舱铁箱');
        bl.x = Math.sign(bl.x) * hw; bl.vx *= -0.45;
      }
      if (bl.z > SHIP.MAX_Z - 1.6) { bl.z = SHIP.MAX_Z - 1.6; bl.vz *= -0.45; }
      if (bl.z < -20.0) { bl.z = -20.0; bl.vz *= -0.45; }
      const sy = this.getVoxelSupportHeightAt(bl.x, bl.z, bl.y, 0.7);
      if (sy !== null) bl.y = sy;
    }

    // Update players
    for (const p of this.players.values()) {
      if (p.emoteTimer > 0) { p.emoteTimer -= dt; if (p.emoteTimer <= 0) p.emote = null; }
      if (p.life === 'drowned') continue;
      if (p.isBot) this.updateBotAI(p, dt);

      if (p.life === 'swimming') {
        p.oxygen -= dt;
        // STRICT RULE: ZERO dash/bump/kick actions in water! Only pure swimming & ladder climbing!
        p.input.dash = false;
        p.input.bump = false;
        p.dashTimer = 0;

        const mLen = Math.hypot(p.input.moveX, p.input.moveZ);
        const mx = mLen > 1 ? p.input.moveX / mLen : p.input.moveX;
        const mz = mLen > 1 ? p.input.moveZ / mLen : p.input.moveZ;
        const swimSpd = p.animal === 'steward' ? PHYSICS.SWIM_SPEED * 1.22 : PHYSICS.SWIM_SPEED;

        if (mLen > 0.05) {
          p.yaw = Math.atan2(mx, mz);
          p.vx += (mx * swimSpd - p.vx) * Math.min(1, dt * 6);
          p.vz += (mz * swimSpd - p.vz) * Math.min(1, dt * 6);
        } else {
          p.vx *= Math.pow(0.25, dt); p.vz *= Math.pow(0.25, dt);
        }

        p.x = clamp(p.x + p.vx * dt, -17.5, 17.5);
        p.z = clamp(p.z + p.vz * dt, -29.0, 29.0);
        p.y = this.waterY - this.shipY - 0.15;

        // [Space] Jump/Climb ladder!
        if (p.input.jump) {
          p.input.jump = false;
          this.attemptInteract(p.id);
        }
        if (p.oxygen <= 0) {
          p.life = 'drowned';
          this.onEvent(this.code, 'sfx', { name: 'splash' });
          this.emitToast(`🫧 ${p.name} 溺亡出局！`, `drown_${p.id}`, 1800);
        }
        continue;
      }

      p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      p.bumpCooldown = Math.max(0, p.bumpCooldown - dt);
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);

      const mLen = Math.hypot(p.input.moveX, p.input.moveZ);
      const mx = mLen > 1 ? p.input.moveX / mLen : p.input.moveX;
      const mz = mLen > 1 ? p.input.moveZ / mLen : p.input.moveZ;
      if (p.stunTimer <= 0 && mLen > 0.05) {
        let diff = Math.atan2(mx, mz) - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, dt * 14);
      }

      if (p.input.dash && p.dashCooldown <= 0 && p.stunTimer <= 0) {
        p.dashCooldown = PHYSICS.DASH_COOLDOWN; p.dashTimer = PHYSICS.DASH_DURATION;
        const dx = mLen > 0.1 ? mx : Math.sin(p.yaw); const dz = mLen > 0.1 ? mz : Math.cos(p.yaw);
        p.vx = dx * PHYSICS.DASH_SPEED; p.vz = dz * PHYSICS.DASH_SPEED;
        if (p.grounded) p.vy = 2.6; p.grounded = false;
        this.onEvent(this.code, 'dash', { x: p.x, y: p.y, z: p.z });
        this.onEvent(this.code, 'sfx', { name: 'dash' });
      }
      p.input.dash = false;

      if (p.input.bump && p.bumpCooldown <= 0 && p.stunTimer <= 0) {
        p.bumpCooldown = PHYSICS.BUMP_COOLDOWN;
        this.onEvent(this.code, 'bump', { x: p.x, y: p.y, z: p.z });
        this.onEvent(this.code, 'sfx', { name: 'bump' });
        this.damageNearestVoxel(p.x, p.y, p.z, BUOYANCY.BUMP_DAMAGE, p.name);
        for (const other of this.players.values()) {
          if (other.id === p.id || other.life !== 'alive' || other.invulnTimer > 0) continue;
          const d = Math.hypot(other.x - p.x, other.z - p.z);
          if (d < PHYSICS.BUMP_RADIUS && Math.abs(other.y - p.y) < 1.8) {
            const nx = d > 0.001 ? (other.x - p.x) / d : 1;
            const nz = d > 0.001 ? (other.z - p.z) / d : 0;
            other.vx += nx * PHYSICS.BUMP_KNOCKBACK; other.vz += nz * PHYSICS.BUMP_KNOCKBACK;
            other.vy = Math.max(other.vy, 5.2); other.grounded = false; other.stunTimer = 0.25;
            other.lastHitBy = p.id; other.lastHitTime = this.time;
          }
        }
        for (const bl of this.ballast) {
          const d = Math.hypot(bl.x - p.x, bl.z - p.z);
          if (d < 3.4 && Math.abs(bl.y - p.y) < 1.6 && d > 0.01) {
            bl.vx += ((bl.x - p.x) / d) * 11.5; bl.vz += ((bl.z - p.z) / d) * 11.5;
          }
        }
      }
      p.input.bump = false;

      if (p.input.jump && p.grounded && p.stunTimer <= 0) {
        p.vy = PHYSICS.JUMP_FORCE; p.grounded = false;
        this.onEvent(this.code, 'sfx', { name: 'jump' });
      }
      p.input.jump = false;

      if (p.dashTimer <= 0 && p.stunTimer <= 0) {
        const moveSpd = p.animal === 'kid' ? PHYSICS.MOVE_SPEED * 1.08 : PHYSICS.MOVE_SPEED;
        p.vx += (mx * moveSpd - p.vx) * Math.min(1, dt * (p.grounded ? PHYSICS.ACCEL / 2.2 : 5.5));
        p.vz += (mz * moveSpd - p.vz) * Math.min(1, dt * (p.grounded ? PHYSICS.ACCEL / 2.2 : 5.5));
      } else {
        p.vx *= Math.pow(0.28, dt); p.vz *= Math.pow(0.28, dt);
      }

      p.vx += Math.sin(this.shipRoll) * PHYSICS.WAVE_SLIDE_FORCE * dt;
      p.vz += -Math.sin(this.shipPitch) * PHYSICS.WAVE_SLIDE_FORCE * 0.7 * dt;

      const prevY = p.y;
      p.x += p.vx * dt; p.z += p.vz * dt;
      p.vy -= PHYSICS.GRAVITY * dt; p.y += p.vy * dt;
      this.resolveStaticCollisions(p, PHYSICS.PLAYER_RADIUS);

      for (const bl of this.ballast) {
        if (Math.abs(bl.y - p.y) > 1.4) continue;
        const d = Math.hypot(bl.x - p.x, bl.z - p.z);
        if (d < 1.35 && d > 0.001) {
          const nx = (bl.x - p.x) / d; const nz = (bl.z - p.z) / d;
          const push = p.dashTimer > 0 ? 11.0 : 4.2;
          bl.vx += nx * push * dt * 12; bl.vz += nz * push * dt * 12;
          p.x -= nx * (1.35 - d) * 0.5; p.z -= nz * (1.35 - d) * 0.5;
        }
      }

      const supportY = this.getVoxelSupportHeightAt(p.x, p.z, prevY, 0.78);
      if (supportY !== null && p.y <= supportY && p.vy <= 0 && prevY >= supportY - 0.85) {
        p.y = supportY; p.vy = 0; p.grounded = true;
      } else if (supportY === null || p.y > supportY + 0.14) {
        p.grounded = false;
      }

      if (p.vy <= 2.0) {
        for (const jp of SHIP.JUMP_PADS) {
          if (Math.hypot(p.x - jp.x, p.z - jp.z) < jp.r + 0.35 && Math.abs(p.y - jp.y) < 0.75) {
            p.vy = jp.power; p.grounded = false;
            this.onEvent(this.code, 'sfx', { name: 'boing' });
            break;
          }
        }
      }

      for (let i = this.jewels.length - 1; i >= 0; i--) {
        const j = this.jewels[i];
        if (Math.hypot(p.x - j.x, p.z - j.z) < PHYSICS.JEWEL_RANGE && Math.abs(p.y - j.y) < 1.6) {
          this.jewels.splice(i, 1);
          p.jewels += 1;
          const pts = p.animal === 'noble' ? Math.round(j.value * 1.25) : j.value;
          p.jewelScore += pts;
          this.onEvent(this.code, 'sfx', { name: 'coin' });
          if (!p.isBot) this.onEvent(this.code, 'toast_one', { playerId: p.id, text: `💎 +${pts} 珠宝分` });
        }
      }

      const worldPlayerY = this.shipY + p.y - p.x * Math.sin(this.shipRoll) + p.z * Math.sin(this.shipPitch);
      if (worldPlayerY < this.waterY - 0.35) {
        p.life = 'swimming';
        p.oxygen = p.animal === 'cook' ? PHYSICS.SWIM_OXYGEN_SEC + 2.0 : PHYSICS.SWIM_OXYGEN_SEC;
        p.y = this.waterY - this.shipY - 0.15;
        p.vy = 0; p.emote = '🆘'; p.emoteTimer = 3.0;
        this.onEvent(this.code, 'splash', { x: p.x, z: p.z, y: this.waterY, name: p.name });
        this.onEvent(this.code, 'sfx', { name: 'splash' });
      }
    }

    const alivePlayers = [...this.players.values()].filter(p => p.life === 'alive');
    for (let i = 0; i < alivePlayers.length; i++) {
      for (let j = i + 1; j < alivePlayers.length; j++) {
        const a = alivePlayers[i]; const b = alivePlayers[j];
        if (Math.abs(a.y - b.y) > 1.4) continue;
        const dx = b.x - a.x; const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const minD = PHYSICS.PLAYER_RADIUS * 2.15;
        if (d < minD) {
          const ang = d > 0.001 ? Math.atan2(dz, dx) : (i * 2.399 + j);
          const nx = Math.cos(ang); const nz = Math.sin(ang);
          const overlap = Math.min(0.6, (minD - d) * 0.58);
          a.x -= nx * overlap; a.z -= nz * overlap;
          b.x += nx * overlap; b.z += nz * overlap;
          if (a.dashTimer > 0 && b.invulnTimer <= 0) {
            const kb = a.animal === 'firstmate' ? PHYSICS.DASH_KNOCKBACK * 1.15 : PHYSICS.DASH_KNOCKBACK;
            b.vx = nx * kb; b.vz = nz * kb; b.vy = 5.4; b.grounded = false; b.stunTimer = 0.28;
            b.lastHitBy = a.id; b.lastHitTime = this.time; a.dashTimer = 0;
            this.onEvent(this.code, 'hit', { x: (a.x + b.x) / 2, y: a.y + 0.8, z: (a.z + b.z) / 2 });
            this.onEvent(this.code, 'sfx', { name: 'hit' });
          } else if (b.dashTimer > 0 && a.invulnTimer <= 0) {
            const kb = b.animal === 'firstmate' ? PHYSICS.DASH_KNOCKBACK * 1.15 : PHYSICS.DASH_KNOCKBACK;
            a.vx = -nx * kb; a.vz = -nz * kb; a.vy = 5.4; a.grounded = false; a.stunTimer = 0.28;
            a.lastHitBy = b.id; a.lastHitTime = this.time; b.dashTimer = 0;
            this.onEvent(this.code, 'hit', { x: (a.x + b.x) / 2, y: b.y + 0.8, z: (a.z + b.z) / 2 });
            this.onEvent(this.code, 'sfx', { name: 'hit' });
          }
        }
      }
    }

    const notDrowned = [...this.players.values()].filter(p => p.life !== 'drowned');
    if (this.voyageTimeLeft <= 0 || notDrowned.length <= 1) {
      this.finishVoyage();
    }
  }

  finishVoyage() {
    this.state = 'game_over';
    const results = [];
    for (const p of this.players.values()) {
      const ally = this.players.get(p.allyId);
      const rival = this.players.get(p.rivalId);
      const survived = p.life !== 'drowned';
      const allyAlive = Boolean(ally && ally.life !== 'drowned');
      const rivalDrowned = Boolean(rival && rival.life === 'drowned');
      const savePts = p.saves * (p.animal === 'doctor' ? SCORING.SAVE_BONUS + 3 : SCORING.SAVE_BONUS);
      const total =
        (survived ? SCORING.SURVIVE_SELF : 0) +
        (allyAlive ? SCORING.ALLY_ALIVE : 0) +
        (rivalDrowned ? SCORING.RIVAL_DROWNED : 0) +
        (survived ? p.jewelScore : 0) +
        savePts + p.kicks * SCORING.KICK_BONUS + p.repairs * SCORING.REPAIR_BONUS;
      results.push({
        id: p.id, name: p.name, animal: p.animal, survived,
        allyName: ally?.name || '-', allyAlive,
        rivalName: rival?.name || '-', rivalDrowned,
        jewels: p.jewels, saves: p.saves, kicks: p.kicks, total
      });
    }
    results.sort((a, b) => b.total - a.total);
    this.finalResults = results;
    this.onEvent(this.code, 'sfx', { name: 'victory' });
    this.onEvent(this.code, 'confetti', {});
  }

  getSnapshotFor(viewerId) {
    const viewer = this.players.get(viewerId);
    const ally = viewer ? this.players.get(viewer.allyId) : null;
    const rival = viewer ? this.players.get(viewer.rivalId) : null;

    let nearLadder = false;
    let saveTargetName = null;
    let nearBrokenVoxel = false;
    if (viewer && this.state === 'playing') {
      if (viewer.life === 'swimming') {
        const bRange = viewer.animal === 'mechanic' ? PHYSICS.BOARD_RANGE * 1.18 : PHYSICS.BOARD_RANGE;
        nearLadder =
          BOARDING_LADDERS.some(l => Math.hypot(viewer.x - l.x, viewer.z - l.z) < bRange) ||
          [...this.voxels.values()].some(v => v.kind === 'hull' && v.destroyed && Math.hypot(viewer.x - v.x, viewer.z - v.z) < 3.6);
      } else if (viewer.life === 'alive') {
        const sRange = viewer.animal === 'mechanic' ? PHYSICS.SAVE_RANGE * 1.18 : PHYSICS.SAVE_RANGE;
        const t = [...this.players.values()].find(o => o.id !== viewer.id && o.life === 'swimming' && Math.hypot(viewer.x - o.x, viewer.z - o.z) < sRange);
        if (t) saveTargetName = t.name;
        for (const v of this.voxels.values()) {
          if ((v.destroyed || v.hp < BUOYANCY.VOXEL_MAX_HP) && Math.hypot(viewer.x - v.x, viewer.z - v.z) < BUOYANCY.REPAIR_RANGE) {
            nearBrokenVoxel = true; break;
          }
        }
      }
    }

    // Compact voxel diff arrays (super lightweight over Socket.IO!)
    const destroyedIds = [];
    const damaged = [];
    for (const v of this.voxels.values()) {
      if (v.destroyed) destroyedIds.push(v.id);
      else if (v.hp < BUOYANCY.VOXEL_MAX_HP) damaged.push([v.id, Math.round(v.hp)]);
    }

    return {
      code: this.code,
      hostId: this.hostId,
      state: this.state,
      botTargetCount: this.botTargetCount,
      phaseTimer: Number(this.phaseTimer.toFixed(1)),
      voyageTimeLeft: Number(this.voyageTimeLeft.toFixed(1)),
      waterY: Number(this.waterY.toFixed(2)),
      shipY: Number(this.shipY.toFixed(2)),
      shipRoll: Number(this.shipRoll.toFixed(4)),
      shipPitch: Number(this.shipPitch.toFixed(4)),
      rollTorque: Number(this.rollTorque.toFixed(2)),
      buoyancyPct: this.totalBuoyancyPct,
      leakCount: this.leakCount,
      destroyedIds,
      damaged,
      jewels: this.jewels,
      ballast: this.ballast.map(b => ({ id: b.id, x: Number(b.x.toFixed(2)), y: Number(b.y.toFixed(2)), z: Number(b.z.toFixed(2)) })),
      finalResults: this.finalResults,
      players: [...this.players.values()].map(p => ({
        id: p.id, name: p.name, animal: p.animal, color: p.color, hat: p.hat, isBot: p.isBot,
        x: Number(p.x.toFixed(2)), y: Number(p.y.toFixed(2)), z: Number(p.z.toFixed(2)),
        vx: Number(p.vx.toFixed(2)), vz: Number(p.vz.toFixed(2)), yaw: Number(p.yaw.toFixed(2)),
        grounded: p.grounded, life: p.life, oxygen: Number(p.oxygen.toFixed(1)),
        dashing: p.dashTimer > 0, dashCd: Number(p.dashCooldown.toFixed(2)),
        bumpCd: Number(p.bumpCooldown.toFixed(2)), kickCd: Number(p.kickCooldown.toFixed(2)), stunned: p.stunTimer > 0, emote: p.emote
      })),
      me: viewer ? {
        id: viewer.id, prof: viewer.animal, name: viewer.name,
        life: viewer.life, oxygen: Number(viewer.oxygen.toFixed(1)),
        jewels: viewer.jewels, jewelScore: viewer.jewelScore,
        deckLabel: viewer.life === 'swimming' ? '🌊 海里挣扎中' : getDeckLabel(viewer.y),
        nearLadder, saveTargetName, nearBrokenVoxel,
        ally: ally ? { id: ally.id, name: ally.name, life: ally.life } : null,
        rival: rival ? { id: rival.id, name: rival.name, life: rival.life } : null
      } : null
    };
  }
}
