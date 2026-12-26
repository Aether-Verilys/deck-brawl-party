import {
  SHIP,
  PHYSICS,
  BOARDING_LADDERS,
  JEWEL_SPOTS,
  INITIAL_BALLAST,
  HULL_CELLS,
  BUOYANCY,
  FLOOD_ACTS,
  SCORING,
  ANIMALS,
  ANIMAL_IDS,
  PLAYER_COLORS,
  HAT_STYLES,
  SPAWN_POINTS,
  EMOTES,
  getSupportHeightAt,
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
    // Life state: 'alive' | 'swimming' | 'drowned'
    life: 'alive',
    oxygen: PHYSICS.SWIM_OXYGEN_SEC,
    // Secret Lifeboat identity cards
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
    clueText: null,
    clueTimer: 0,
    input: { moveX: 0, moveZ: 0, jump: false, dash: false, bump: false }
  };
}

export class GameRoom {
  constructor(code, hostId, onEvent) {
    this.code = code;
    this.hostId = hostId;
    this.onEvent = onEvent;

    this.state = 'lobby'; // 'lobby' | 'secret_reveal' | 'playing' | 'game_over'
    this.botTargetCount = 6;
    this.time = 0;
    this.elapsed = 0;
    this.phaseTimer = 0;
    this.voyageTimeLeft = PHYSICS.VOYAGE_DURATION;

    // System 1: Rising Flood Water
    this.waterY = SHIP.BASE_WATER_Y;
    this.currentAct = FLOOD_ACTS[0];

    // System 2: Real Hydrostatic Buoyancy Physics (8 Destructible Compartments!)
    this.shipY = 0;
    this.shipVy = 0;
    this.shipRoll = 0;
    this.rollVel = 0;
    this.shipPitch = 0;
    this.pitchVel = 0;
    this.rollTorque = 0;
    this.pitchTorque = 0;
    this.totalBuoyancyPct = 100;
    this.stressTimer = 18;
    this.hull = HULL_CELLS.map(c => ({
      ...c,
      hp: BUOYANCY.CELL_MAX_HP,
      broken: false,
      flood: 0
    }));

    this.players = new Map();
    this.jewels = []; // [{ id, x, y, z, value }]
    this.ballast = []; // [{ id, x, y, z, vx, vz, mass }]
    this.nextJewelId = 1;
    this.finalResults = [];
    this.lastActivity = Date.now();
    this.toastCooldowns = new Map();
  }

  emitToast(text, key = 'general', cooldownMs = 1800) {
    const now = Date.now();
    const last = this.toastCooldowns.get(key) || 0;
    if (now - last < cooldownMs) return;
    this.toastCooldowns.set(key, now);
    this.onEvent(this.code, 'toast', { text });
  }

  getHumanCount() {
    let n = 0;
    for (const p of this.players.values()) if (!p.isBot) n++;
    return n;
  }

  addHuman(id, name, preferredAnimal, preferredColor, preferredHat) {
    this.lastActivity = Date.now();
    if (this.players.size >= 8) {
      const bot = [...this.players.values()].find(p => p.isBot);
      if (bot) this.players.delete(bot.id);
      else return null;
    }

    const usedColors = new Set([...this.players.values()].map(p => p.color));
    const usedProfs = new Set([...this.players.values()].map(p => p.animal));
    // Assign requested profession if free, otherwise pick the first available profession so every crew role is unique!
    let animal = preferredAnimal && ANIMAL_IDS.includes(preferredAnimal) ? preferredAnimal : null;
    if (!animal || usedProfs.has(animal)) {
      animal = ANIMAL_IDS.find(a => !usedProfs.has(a)) || ANIMAL_IDS[this.players.size % ANIMAL_IDS.length];
    }
    const color = preferredColor && PLAYER_COLORS.includes(preferredColor)
      ? preferredColor
      : (PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[this.players.size % PLAYER_COLORS.length]);
    const hat = preferredHat && HAT_STYLES.includes(preferredHat)
      ? preferredHat
      : HAT_STYLES[this.players.size % HAT_STYLES.length];

    // Display name IS directly the profession name! (No custom nickname needed!)
    const profMeta = ANIMALS.find(a => a.id === animal);
    const cleanName = profMeta ? profMeta.name : '船员';
    const player = makePlayer({ id, name: cleanName, animal, color, hat, isBot: false, spawnIndex: this.players.size });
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

    const desiredTotal = clamp(Math.max(humans.length, this.botTargetCount), humans.length, 8);
    const bots = [...this.players.values()].filter(p => p.isBot);
    while (humans.length + bots.length > desiredTotal && bots.length > 0) {
      this.players.delete(bots.pop().id);
    }
    while (humans.length + bots.length < desiredTotal) {
      const idx = bots.length + humans.length;
      const usedAnimals = new Set([...this.players.values()].map(p => p.animal));
      const animal = ANIMAL_IDS.find(a => !usedAnimals.has(a)) || ANIMAL_IDS[idx % ANIMAL_IDS.length];
      const usedColors = new Set([...this.players.values()].map(p => p.color));
      const color = PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[idx % PLAYER_COLORS.length];
      const aMeta = ANIMALS.find(a => a.id === animal);
      const botId = `bot_${this.code}_${Math.random().toString(36).slice(2, 7)}`;
      const bot = makePlayer({
        id: botId, name: aMeta ? aMeta.name : `船员${idx + 1}`,
        animal, color, hat: HAT_STYLES[idx % HAT_STYLES.length], isBot: true, spawnIndex: idx
      });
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
    this.elapsed = 0;
    this.voyageTimeLeft = PHYSICS.VOYAGE_DURATION;
    this.waterY = SHIP.BASE_WATER_Y;
    this.currentAct = FLOOD_ACTS[0];
    this.shipY = 0; this.shipVy = 0;
    this.shipRoll = 0; this.rollVel = 0;
    this.shipPitch = 0; this.pitchVel = 0;
    this.rollTorque = 0; this.pitchTorque = 0;
    this.totalBuoyancyPct = 100;
    this.stressTimer = 16;
    this.hull = HULL_CELLS.map(c => ({
      ...c, hp: BUOYANCY.CELL_MAX_HP, broken: false, flood: 0
    }));
    this.finalResults = [];

    const ids = list.map(p => p.id);
    list.forEach((p, idx) => {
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
      p.jewels = 0;
      p.jewelScore = 0;
      p.saves = 0;
      p.kicks = 0;
      p.repairs = 0;
      p.dashTimer = 0; p.dashCooldown = 0; p.bumpCooldown = 0; p.kickCooldown = 0;
      p.stunTimer = 0; p.invulnTimer = 0.8;
      p.emote = null; p.emoteTimer = 0;
      p.clueText = null; p.clueTimer = 0;
      p.lastHitBy = null;
    });

    // Spawn jewels (heavily loaded in 0层底舱!)
    this.jewels = JEWEL_SPOTS.map((sp) => ({
      id: this.nextJewelId++,
      x: sp.x, y: sp.y, z: sp.z, value: sp.value
    }));

    // Spawn heavy movable Ballast Iron Crates (压舱铁箱!)
    this.ballast = INITIAL_BALLAST.map((b, i) => ({
      id: i + 1,
      x: b.x, y: b.y, z: b.z,
      vx: 0, vz: 0, mass: b.mass
    }));

    this.onEvent(this.code, 'sfx', { name: 'horn' });
  }

  returnToLobby() {
    this.state = 'lobby';
    this.waterY = SHIP.BASE_WATER_Y;
    this.currentAct = FLOOD_ACTS[0];
    this.shipRoll = 0;
    this.shipPitch = 0;
    this.jewels = [];
    this.ballast = [];
    let idx = 0;
    for (const p of this.players.values()) {
      const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      p.x = sp.x; p.y = sp.y; p.z = sp.z;
      p.vx = p.vy = p.vz = 0;
      p.life = 'alive';
      p.oxygen = p.animal === 'cook' ? PHYSICS.SWIM_OXYGEN_SEC + 2.0 : PHYSICS.SWIM_OXYGEN_SEC;
      idx++;
    }
    this.syncBots();
  }

  damageHullAt(x, z, amount, attackerName = '') {
    let best = null; let bestD = BUOYANCY.INTERACT_RANGE;
    for (const c of this.hull) {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (!best || best.broken) return null;
    best.hp = Math.max(0, best.hp - amount);
    this.onEvent(this.code, 'hit', { x: best.x, y: 0.4, z: best.z });
    if (best.hp <= 0) {
      best.broken = true;
      best.flood = Math.max(best.flood, 0.18);
      this.onEvent(this.code, 'splash', { x: best.x, z: best.z, y: this.waterY + 0.5 });
      this.onEvent(this.code, 'sfx', { name: 'splash' });
      this.emitToast(`💥 ${best.name}破洞进水！${attackerName ? attackerName + '干的！' : ''}`, `breach_${best.id}`, 2400);
    } else {
      this.onEvent(this.code, 'sfx', { name: 'boing' });
    }
    return best;
  }

  repairNearestHull(p) {
    let best = null; let bestD = BUOYANCY.INTERACT_RANGE;
    for (const c of this.hull) {
      if (c.hp >= BUOYANCY.CELL_MAX_HP && c.flood <= 0.01) continue;
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (!best) return false;
    best.hp = Math.min(BUOYANCY.CELL_MAX_HP, best.hp + BUOYANCY.REPAIR_AMOUNT);
    best.flood = Math.max(0, best.flood - 0.55);
    if (best.hp >= 35) best.broken = false;
    p.repairs += 1;
    p.emote = '🔧'; p.emoteTimer = 1.8;
    this.onEvent(this.code, 'sfx', { name: 'coin' });
    this.emitToast(`🔧 ${p.name} 堵住了${best.name}漏水`, 'repair', 2200);
    return true;
  }

  // Context action [E]:
  // - If SWIMMING near a green Boarding Ladder -> CLIMB ABOARD!
  // - If ALIVE near a SWIMMING player -> SAVE / 扶一把!
  // - If ALIVE near a damaged/breached hull compartment -> REPAIR / 堵漏抢修!
  attemptInteract(playerId) {
    if (this.state !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || p.life === 'drowned') return;

    // 1. Swimming self-rescue via Boarding Ladder!
    if (p.life === 'swimming') {
      const boardRange = p.animal === 'mechanic' ? PHYSICS.BOARD_RANGE * 1.18 : PHYSICS.BOARD_RANGE;
      for (const lad of BOARDING_LADDERS) {
        if (Math.hypot(p.x - lad.x, p.z - lad.z) < boardRange) {
          p.x = lad.boardX;
          p.z = lad.boardZ;
          p.y = Math.max(lad.boardY, this.waterY + 1.2) + 0.5;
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
      return;
    }

    // 2. On-deck animal saves a nearby swimming animal! ("扶一把！")
    const saveRange = p.animal === 'mechanic' ? PHYSICS.SAVE_RANGE * 1.18 : PHYSICS.SAVE_RANGE;
    for (const target of this.players.values()) {
      if (target.id === p.id || target.life !== 'swimming') continue;
      if (Math.hypot(p.x - target.x, p.z - target.z) < saveRange) {
        target.x = p.x * 0.85;
        target.z = p.z * 0.85;
        target.y = Math.max(p.y, this.waterY + 1.4) + 0.6;
        target.vx = 0; target.vy = 4.0; target.vz = 0;
        target.life = 'alive';
        target.oxygen = target.animal === 'cook' ? PHYSICS.SWIM_OXYGEN_SEC + 2.0 : PHYSICS.SWIM_OXYGEN_SEC;
        target.invulnTimer = 1.5;

        p.saves += 1;
        p.emote = '😇'; p.emoteTimer = 2.6;
        p.clueText = `刚扶了 ${target.name}`; p.clueTimer = 5.0;

        this.onEvent(this.code, 'sfx', { name: 'crown' });
        this.emitToast(`😇 ${p.name} 扶起了 ${target.name}`, 'save', 2200);
        return;
      }
    }

    // 3. Otherwise repair nearest damaged/flooding hull compartment!
    this.repairNearestHull(p);
  }

  // [K] Kick!
  // - If a SWIMMING player is nearby -> kick them farther & drain -2.6s oxygen (+4 pts, 😈 clue!)
  // - Otherwise -> melee-kick the nearest ON-DECK player or heavy ballast crate right by you!
  attemptKickNearby(playerId) {
    if (this.state !== 'playing') return false;
    const p = this.players.get(playerId);
    if (!p || p.life !== 'alive') return false;
    if (p.kickCooldown > 0) return false;

    // 1. Priority: kick a swimming player near the edge!
    for (const target of this.players.values()) {
      if (target.id === p.id || target.life !== 'swimming') continue;
      if (Math.hypot(p.x - target.x, p.z - target.z) < PHYSICS.SAVE_RANGE) {
        p.kickCooldown = 0.85;
        const dx = target.x - p.x;
        const dz = target.z - p.z;
        const d = Math.hypot(dx, dz) || 1;
        target.vx = (dx / d) * 14.5;
        target.vz = (dz / d) * 14.5;
        target.oxygen = Math.max(0.2, target.oxygen - 2.6);

        p.kicks += 1;
        p.emote = '😈'; p.emoteTimer = 2.6;
        p.clueText = `刚踹了 ${target.name}`; p.clueTimer = 5.0;

        this.onEvent(this.code, 'hit', { x: target.x, y: target.y + 0.5, z: target.z });
        this.onEvent(this.code, 'sfx', { name: 'hit' });
        this.emitToast(`😈 ${p.name} 踹飞了 ${target.name}`, 'kick', 2200);
        return true;
      }
    }

    // 2. Fallback: kick the nearest ON-DECK alive player within melee reach!
    p.kickCooldown = 0.9;
    let bestTarget = null;
    let bestDist = 3.2;
    for (const target of this.players.values()) {
      if (target.id === p.id || target.life !== 'alive') continue;
      if (Math.abs(target.y - p.y) > 1.8) continue;
      const d = Math.hypot(target.x - p.x, target.z - p.z);
      if (d < bestDist) { bestDist = d; bestTarget = target; }
    }
    if (bestTarget) {
      const dx = bestTarget.x - p.x;
      const dz = bestTarget.z - p.z;
      const d = Math.hypot(dx, dz) || 1;
      const kb = p.animal === 'firstmate' ? 16.0 : 13.8;
      bestTarget.vx += (dx / d) * kb;
      bestTarget.vz += (dz / d) * kb;
      bestTarget.vy = Math.max(bestTarget.vy, 5.0);
      bestTarget.grounded = false;
      bestTarget.stunTimer = 0.25;
      bestTarget.lastHitBy = p.id;
      bestTarget.lastHitTime = this.time;
      this.onEvent(this.code, 'hit', { x: bestTarget.x, y: bestTarget.y + 0.8, z: bestTarget.z });
      this.onEvent(this.code, 'sfx', { name: 'hit' });
      return true;
    }

    // 3. Or kick a heavy ballast crate!
    let hitCrate = false;
    for (const bl of this.ballast) {
      const dx = bl.x - p.x;
      const dz = bl.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 3.4 && Math.abs(bl.y - p.y) < 1.6 && d > 0.01) {
        bl.vx += (dx / d) * 14.0;
        bl.vz += (dz / d) * 14.0;
        hitCrate = true;
      }
    }
    if (hitCrate) {
      this.onEvent(this.code, 'hit', { x: p.x + Math.sin(p.yaw), y: p.y + 0.6, z: p.z + Math.cos(p.yaw) });
      this.onEvent(this.code, 'sfx', { name: 'boing' });
      return true;
    }

    // 4. Kick nearest ship hull compartment to BREAK it & flood that side!
    const brokenCell = this.damageHullAt(p.x, p.z, BUOYANCY.KICK_DAMAGE, p.name);
    if (brokenCell) return true;

    // 5. Tactile whiff feedback so pressing K always feels responsive!
    this.onEvent(this.code, 'dash', { x: p.x + Math.sin(p.yaw) * 0.8, y: p.y, z: p.z + Math.cos(p.yaw) * 0.8 });
    this.onEvent(this.code, 'sfx', { name: 'dash' });
    return false;
  }

  resolveStaticCollisions(p, r) {
    for (const pil of SHIP.PILLARS) {
      const baseY = pil.y ?? 0;
      const topY = baseY + (pil.h ?? 6.0);
      if (p.y > topY - 0.15 || p.y + 1.2 < baseY) continue;
      const dx = p.x - pil.x;
      const dz = p.z - pil.z;
      const dist = Math.hypot(dx, dz);
      const minD = r + pil.r;
      if (dist < minD) {
        const nx = dist > 0.0001 ? dx / dist : 1;
        const nz = dist > 0.0001 ? dz / dist : 0;
        p.x = pil.x + nx * minD;
        p.z = pil.z + nz * minD;
        const vn = p.vx * nx + p.vz * nz;
        if (vn < 0) { p.vx -= 1.35 * vn * nx; p.vz -= 1.35 * vn * nz; }
      }
    }

    const b = SHIP.BRIDGE;
    if (p.y < b.topY - 0.55) {
      const cx = clamp(p.x, b.minX, b.maxX);
      const cz = clamp(p.z, b.minZ, b.maxZ);
      const dx = p.x - cx;
      const dz = p.z - cz;
      const dist = Math.hypot(dx, dz);
      if (dist < r) {
        if (dist > 0.0001) { p.x = cx + (dx / dist) * r; p.z = cz + (dz / dist) * r; }
        else { p.z = b.maxZ + r; }
      }
    }

    if (p.y < 1.05 && p.y > -0.9) {
      for (const rail of SHIP.RAILINGS) {
        if (rail.side === 'x') {
          if (p.z >= rail.from && p.z <= rail.to) {
            const diff = p.x - rail.coord;
            if (Math.abs(diff) < r + 0.14) {
              const pushSign = rail.coord < 0 ? 1 : -1;
              if (diff * pushSign >= -0.6) {
                p.x = rail.coord + pushSign * (r + 0.14);
                if (p.vx * pushSign < 0) p.vx = -p.vx * 0.45;
              }
            }
          }
        } else if (p.x >= rail.from && p.x <= rail.to) {
          const diff = p.z - rail.coord;
          if (Math.abs(diff) < r + 0.14 && diff <= 0.6) {
            p.z = rail.coord - (r + 0.14);
            if (p.vz > 0) p.vz = -p.vz * 0.45;
          }
        }
      }
    }
  }

  updateBotAI(bot, dt) {
    bot.input.moveX = 0; bot.input.moveZ = 0;
    bot.input.jump = false; bot.input.dash = false; bot.input.bump = false;
    if (bot.life === 'drowned') return;

    // 1. If SWIMMING -> frantically swim to nearest glowing green Boarding Ladder!
    if (bot.life === 'swimming') {
      let bestLad = BOARDING_LADDERS[0];
      let bestD = Infinity;
      for (const lad of BOARDING_LADDERS) {
        const d = Math.hypot(lad.x - bot.x, lad.z - bot.z);
        if (d < bestD) { bestD = d; bestLad = lad; }
      }
      bot.input.moveX = (bestLad.x - bot.x) / (bestD || 1);
      bot.input.moveZ = (bestLad.z - bot.z) / (bestD || 1);
      if (bestD < PHYSICS.BOARD_RANGE) this.attemptInteract(bot.id);
      return;
    }

    // 2. If swimming Ally is nearby -> SAVE them! If Rival -> KICK them!
    for (const other of this.players.values()) {
      if (other.id === bot.id || other.life !== 'swimming') continue;
      const d = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (other.id === bot.allyId && d < 6.0) {
        bot.input.moveX = (other.x - bot.x) / (d || 1);
        bot.input.moveZ = (other.z - bot.z) / (d || 1);
        if (d < PHYSICS.SAVE_RANGE) this.attemptInteract(bot.id);
        return;
      }
      if (other.id === bot.rivalId && d < 6.0) {
        bot.input.moveX = (other.x - bot.x) / (d || 1);
        bot.input.moveZ = (other.z - bot.z) / (d || 1);
        if (d < PHYSICS.SAVE_RANGE && Math.random() < 0.08) this.attemptKickNearby(bot.id);
        return;
      }
    }

    // 3. Escape rising flood!
    if (bot.y < this.waterY + 2.4) {
      const targetZ = bot.z < 0 ? -13.5 : 16.5;
      const d = Math.hypot(-bot.x, targetZ - bot.z) || 1;
      bot.input.moveX = -bot.x / d;
      bot.input.moveZ = (targetZ - bot.z) / d;
      if (bot.grounded && Math.random() < 0.06) bot.input.jump = true;
      return;
    }

    // 4. Act 1: Grab dry jewels (especially in 0层底舱!)
    if (this.currentAct.act === 1 && this.jewels.length > 0) {
      const dryJewels = this.jewels.filter(j => j.y > this.waterY + 1.0);
      if (dryJewels.length > 0) {
        let bestJ = dryJewels[0]; let bestD = Infinity;
        for (const j of dryJewels) {
          const d = Math.hypot(j.x - bot.x, j.z - bot.z);
          if (d < bestD) { bestD = d; bestJ = j; }
        }
        if (bestD < 12) {
          bot.input.moveX = (bestJ.x - bot.x) / (bestD || 1);
          bot.input.moveZ = (bestJ.z - bot.z) / (bestD || 1);
          return;
        }
      }
    }

    // 5. Hunt secret RIVAL & avoid edges!
    const rival = this.players.get(bot.rivalId);
    if (rival && rival.life === 'alive') {
      const dx = rival.x - bot.x;
      const dz = rival.z - bot.z;
      const d = Math.hypot(dx, dz) || 1;
      bot.input.moveX = dx / d;
      bot.input.moveZ = dz / d;
      if (d < 3.6 && bot.dashCooldown <= 0 && Math.random() < 0.06) bot.input.dash = true;
      if (d < 2.8 && bot.bumpCooldown <= 0 && Math.random() < 0.05) bot.input.bump = true;
    }
  }

  step(dt) {
    this.time += dt;

    if (this.state === 'lobby' || this.state === 'game_over') {
      this.shipRoll = Math.sin(this.time * 0.7) * 0.025;
      this.shipPitch = Math.cos(this.time * 0.5) * 0.015;
      return;
    }

    if (this.state === 'secret_reveal') {
      this.phaseTimer -= dt;
      this.shipRoll = Math.sin(this.time * 0.7) * 0.025;
      if (this.phaseTimer <= 0) {
        this.state = 'playing';
        this.onEvent(this.code, 'sfx', { name: 'go' });
      }
      return;
    }

    // === PLAYING ===
    this.elapsed += dt;
    this.voyageTimeLeft = Math.max(0, PHYSICS.VOYAGE_DURATION - this.elapsed);

    // === SYSTEM 1: Rising Flood Progression (3-Act Movie Pacing!) ===
    let newAct = FLOOD_ACTS[0];
    for (const a of FLOOD_ACTS) if (this.elapsed >= a.startElapsed) newAct = a;
    if (newAct.act !== this.currentAct.act) {
      this.currentAct = newAct;
      this.onEvent(this.code, 'sfx', { name: 'wave' });
      this.onEvent(this.code, 'toast', { text: `🚨 ${newAct.name} — ${newAct.sub}` });
    }
    this.waterY += (this.currentAct.targetWaterY - this.waterY) * Math.min(1, dt * 0.22);

    // === SYSTEM 2: REAL 8-COMPARTMENT HYDROSTATIC BUOYANCY PHYSICS ===
    // 1. Update compartment flooding & occasional Act 2/3 structural stress cracks
    let intactBuoyancy = 0;
    for (const c of this.hull) {
      if (c.broken) {
        c.flood = Math.min(1, c.flood + BUOYANCY.FLOOD_RATE * dt);
      } else if (c.flood > 0) {
        c.flood = Math.max(0, c.flood - 0.04 * dt);
      }
      intactBuoyancy += (1 - c.flood);
    }
    this.totalBuoyancyPct = Math.round((intactBuoyancy / this.hull.length) * 100);

    if (this.currentAct.act >= 2) {
      this.stressTimer -= dt;
      if (this.stressTimer <= 0) {
        this.stressTimer = this.currentAct.act === 3 ? 11 : 16;
        const candidates = this.hull.filter(c => !c.broken);
        if (candidates.length > 0) {
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          this.damageHullAt(pick.x, pick.z, 55, '巨浪');
        }
      }
    }

    // 2. Archimedes Hydrostatic Lift & Torque integration across all 8 cells!
    let netLift = 0;
    let netRollTorque = 0;
    let netPitchTorque = 0;
    const waveOsc = Math.sin(this.time * 1.15) * (0.28 + this.currentAct.act * 0.22);

    for (const c of this.hull) {
      const cornerY = this.shipY - c.x * Math.sin(this.shipRoll) + c.z * Math.sin(this.shipPitch);
      const localWaveY = this.waterY + Math.sin(this.time * 1.1 + c.x * 0.14 + c.z * 0.09) * (0.45 + this.currentAct.act * 0.25);
      const submersion = clamp(localWaveY - (cornerY - BUOYANCY.BASE_DRAFT), 0, 10);
      const healthFactor = Math.max(0.08, 1 - c.flood * 0.92);
      const upwardForce = submersion * BUOYANCY.SPRING_K * healthFactor;

      netLift += upwardForce * 0.24;
      netRollTorque += (-c.x / SHIP.HALF_WIDTH) * upwardForce * 0.052;
      netPitchTorque += (-c.z / SHIP.MAX_Z) * upwardForce * 0.028;
    }

    // 3. Add real dynamic weight of alive crew members & heavy ballast iron crates!
    let totalWeight = BUOYANCY.GRAVITY_WEIGHT;
    for (const p of this.players.values()) {
      if (p.life !== 'alive') continue;
      const wMult = p.animal === 'captain' ? 0.85 : (p.animal === 'kid' ? 0.82 : 1.0);
      totalWeight += 0.26 * wMult;
      netRollTorque += (p.x / SHIP.HALF_WIDTH) * 0.34 * wMult;
      netPitchTorque += (p.z / SHIP.MAX_Z) * 0.14 * wMult;
    }
    for (const bl of this.ballast) {
      totalWeight += 0.45;
      netRollTorque += (bl.x / SHIP.HALF_WIDTH) * 0.58;
      netPitchTorque += (bl.z / SHIP.MAX_Z) * 0.22;
    }

    // 4. Integrate vertical heave (shipY), roll, and pitch with spring damping!
    const heaveAcc = (netLift - totalWeight + waveOsc) - this.shipVy * BUOYANCY.HEAVE_DAMP;
    this.shipVy += heaveAcc * dt;
    this.shipY = clamp(this.shipY + this.shipVy * dt, -5.2, 2.2);

    const rollAcc = netRollTorque - this.shipRoll * 1.6 - this.rollVel * BUOYANCY.ROT_DAMP;
    this.rollVel += rollAcc * dt;
    this.shipRoll = clamp(this.shipRoll + this.rollVel * dt, -BUOYANCY.MAX_ROLL, BUOYANCY.MAX_ROLL);

    const pitchAcc = netPitchTorque - this.shipPitch * 1.8 - this.pitchVel * BUOYANCY.ROT_DAMP;
    this.pitchVel += pitchAcc * dt;
    this.shipPitch = clamp(this.shipPitch + this.pitchVel * dt, -BUOYANCY.MAX_PITCH, BUOYANCY.MAX_PITCH);

    this.rollTorque = clamp(this.shipRoll / BUOYANCY.MAX_ROLL, -1, 1);
    this.pitchTorque = clamp(this.shipPitch / BUOYANCY.MAX_PITCH, -1, 1);

    // Slide heavy Ballast Iron Crates according to REAL ship tilt!
    for (const bl of this.ballast) {
      bl.vx += Math.sin(this.shipRoll) * 11.5 * dt;
      bl.vz += -Math.sin(this.shipPitch) * 7.5 * dt;
      bl.vx *= Math.pow(0.28, dt);
      bl.vz *= Math.pow(0.28, dt);
      bl.x += bl.vx * dt;
      bl.z += bl.vz * dt;
      const hw = getShipHalfWidthAtZ(bl.z) - 1.4;
      if (Math.abs(bl.x) > hw) {
        if (Math.abs(bl.vx) > 4.2) this.damageHullAt(bl.x, bl.z, BUOYANCY.CRATE_SLAM_DAMAGE, '压舱铁箱');
        bl.x = Math.sign(bl.x) * hw; bl.vx *= -0.45;
      }
      if (bl.z > SHIP.MAX_Z - 1.6) { bl.z = SHIP.MAX_Z - 1.6; bl.vz *= -0.4; }
      if (bl.z < -20.0) { bl.z = -20.0; bl.vz *= -0.4; }
      const sy = getSupportHeightAt(bl.x, bl.z, bl.y, 0.7);
      if (sy !== null) bl.y = sy;
    }

    // Update players
    for (const p of this.players.values()) {
      if (p.emoteTimer > 0) { p.emoteTimer -= dt; if (p.emoteTimer <= 0) p.emote = null; }
      if (p.clueTimer > 0) { p.clueTimer -= dt; if (p.clueTimer <= 0) p.clueText = null; }
      if (p.life === 'drowned') continue;

      if (p.isBot) this.updateBotAI(p, dt);

      // === SWIMMING STATE (Don't die immediately — struggle & swim to a ladder!) ===
      if (p.life === 'swimming') {
        p.oxygen -= dt;
        let mx = p.input.moveX;
        let mz = p.input.moveZ;
        const mLen = Math.hypot(mx, mz);
        if (mLen > 1) { mx /= mLen; mz /= mLen; }
        const swimSpd = p.animal === 'steward' ? PHYSICS.SWIM_SPEED * 1.22 : PHYSICS.SWIM_SPEED;
        if (mLen > 0.05) {
          p.yaw = Math.atan2(mx, mz);
          p.vx += (mx * swimSpd - p.vx) * Math.min(1, dt * 6);
          p.vz += (mz * swimSpd - p.vz) * Math.min(1, dt * 6);
        } else {
          p.vx *= Math.pow(0.25, dt);
          p.vz *= Math.pow(0.25, dt);
        }
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.y = this.waterY - 0.15;
        // Keep swimming animals near the ship so ladders & rescuers stay reachable!
        p.x = clamp(p.x, -17.5, 17.5);
        p.z = clamp(p.z, -29.0, 29.0);

        // Pressing Space near a ladder climbs aboard too!
        if (p.input.jump) {
          p.input.jump = false;
          this.attemptInteract(p.id);
        }
        p.input.dash = false; p.input.bump = false;

        if (p.oxygen <= 0) {
          p.life = 'drowned';
          // Drop jewels on deck? Keep 0 if drowned!
          if (p.lastHitBy && this.time - p.lastHitTime < 9.0) {
            const attacker = this.players.get(p.lastHitBy);
            if (attacker) attacker.kicks += 1;
          }
          this.onEvent(this.code, 'sfx', { name: 'splash' });
          this.onEvent(this.code, 'toast', { text: `🫧 ${p.name} 体力耗尽溺亡了！` });
        }
        continue;
      }

      // === ALIVE ON SHIP ===
      p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      p.bumpCooldown = Math.max(0, p.bumpCooldown - dt);
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);

      let mx = p.input.moveX;
      let mz = p.input.moveZ;
      const mLen = Math.hypot(mx, mz);
      if (mLen > 1) { mx /= mLen; mz /= mLen; }

      if (p.stunTimer <= 0 && mLen > 0.05) {
        const targetYaw = Math.atan2(mx, mz);
        let diff = targetYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, dt * 14);
      }

      if (p.input.dash && p.dashCooldown <= 0 && p.stunTimer <= 0) {
        p.dashCooldown = PHYSICS.DASH_COOLDOWN;
        p.dashTimer = PHYSICS.DASH_DURATION;
        const dx = mLen > 0.1 ? mx : Math.sin(p.yaw);
        const dz = mLen > 0.1 ? mz : Math.cos(p.yaw);
        p.vx = dx * PHYSICS.DASH_SPEED;
        p.vz = dz * PHYSICS.DASH_SPEED;
        if (p.grounded) p.vy = 2.6;
        p.grounded = false;
        this.onEvent(this.code, 'dash', { x: p.x, y: p.y, z: p.z });
        this.onEvent(this.code, 'sfx', { name: 'dash' });
      }
      p.input.dash = false;

      if (p.input.bump && p.bumpCooldown <= 0 && p.stunTimer <= 0) {
        p.bumpCooldown = PHYSICS.BUMP_COOLDOWN;
        this.onEvent(this.code, 'bump', { x: p.x, y: p.y, z: p.z });
        this.onEvent(this.code, 'sfx', { name: 'bump' });
        // Also kicks any swimming animal nearby!
        this.attemptKickNearby(p.id);
        for (const other of this.players.values()) {
          if (other.id === p.id || other.life !== 'alive' || other.invulnTimer > 0) continue;
          const dx = other.x - p.x;
          const dz = other.z - p.z;
          const dist = Math.hypot(dx, dz);
          if (dist < PHYSICS.BUMP_RADIUS && Math.abs(other.y - p.y) < 1.8) {
            const nx = dist > 0.001 ? dx / dist : 1;
            const nz = dist > 0.001 ? dz / dist : 0;
            other.vx += nx * PHYSICS.BUMP_KNOCKBACK;
            other.vz += nz * PHYSICS.BUMP_KNOCKBACK;
            other.vy = Math.max(other.vy, 5.2);
            other.grounded = false; other.stunTimer = 0.25;
            other.lastHitBy = p.id; other.lastHitTime = this.time;
          }
        }
        // Also damage nearby hull compartment with shockwave!
        this.damageHullAt(p.x, p.z, BUOYANCY.BUMP_DAMAGE, p.name);
        // Push heavy Ballast Iron Crates!
        for (const bl of this.ballast) {
          const dx = bl.x - p.x; const dz = bl.z - p.z;
          const d = Math.hypot(dx, dz);
          if (d < 3.4 && Math.abs(bl.y - p.y) < 1.6 && d > 0.01) {
            bl.vx += (dx / d) * 11.5; bl.vz += (dz / d) * 11.5;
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

      // Slide directly proportional to REAL ship tilt angle!
      p.vx += Math.sin(this.shipRoll) * PHYSICS.WAVE_SLIDE_FORCE * dt;
      p.vz += -Math.sin(this.shipPitch) * PHYSICS.WAVE_SLIDE_FORCE * 0.7 * dt;

      const prevY = p.y;
      p.x += p.vx * dt; p.z += p.vz * dt;
      p.vy -= PHYSICS.GRAVITY * dt; p.y += p.vy * dt;

      this.resolveStaticCollisions(p, PHYSICS.PLAYER_RADIUS);

      // Push ballast crates with dash!
      for (const bl of this.ballast) {
        if (Math.abs(bl.y - p.y) > 1.4) continue;
        const dx = bl.x - p.x; const dz = bl.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.35 && d > 0.001) {
          const nx = dx / d; const nz = dz / d;
          const push = p.dashTimer > 0 ? 11.0 : 4.2;
          bl.vx += nx * push * dt * 12; bl.vz += nz * push * dt * 12;
          p.x -= nx * (1.35 - d) * 0.5; p.z -= nz * (1.35 - d) * 0.5;
        }
      }

      const supportY = getSupportHeightAt(p.x, p.z, prevY, 0.78);
      if (supportY !== null && p.y <= supportY && p.vy <= 0 && prevY >= supportY - 0.85) {
        p.y = supportY; p.vy = 0; p.grounded = true;
      } else if (supportY === null || p.y > supportY + 0.14) {
        p.grounded = false;
      }

      // Jump pads
      if (p.vy <= 2.0) {
        for (const jp of SHIP.JUMP_PADS) {
          if (Math.hypot(p.x - jp.x, p.z - jp.z) < jp.r + 0.35 && Math.abs(p.y - jp.y) < 0.75) {
            p.vy = jp.power; p.grounded = false;
            this.onEvent(this.code, 'sfx', { name: 'boing' });
            break;
          }
        }
      }

      // Collect gleaming Jewels!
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

      // Hit the LIVE rising ocean relative to the ship's REAL buoyancy heave (shipY)!
      const worldPlayerY = this.shipY + p.y - p.x * Math.sin(this.shipRoll) + p.z * Math.sin(this.shipPitch);
      if (worldPlayerY < this.waterY - 0.35) {
        p.life = 'swimming';
        p.oxygen = p.animal === 'cook' ? PHYSICS.SWIM_OXYGEN_SEC + 2.0 : PHYSICS.SWIM_OXYGEN_SEC;
        p.y = this.waterY - this.shipY - 0.15;
        p.vy = 0;
        p.emote = '🆘'; p.emoteTimer = 3.0;
        this.onEvent(this.code, 'splash', { x: p.x, z: p.z, y: this.waterY, name: p.name });
        this.onEvent(this.code, 'sfx', { name: 'splash' });
      }
    }

    // Player vs player dash collisions
    const alivePlayers = [...this.players.values()].filter(p => p.life === 'alive');
    for (let i = 0; i < alivePlayers.length; i++) {
      for (let j = i + 1; j < alivePlayers.length; j++) {
        const a = alivePlayers[i]; const b = alivePlayers[j];
        if (Math.abs(a.y - b.y) > 1.4) continue;
        const dx = b.x - a.x; const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minD = PHYSICS.PLAYER_RADIUS * 2;
        if (dist < minD && dist > 0.0001) {
          const nx = dx / dist; const nz = dz / dist;
          const overlap = (minD - dist) * 0.52;
          a.x -= nx * overlap; a.z -= nz * overlap;
          b.x += nx * overlap; b.z += nz * overlap;
          if (a.dashTimer > 0 && b.invulnTimer <= 0) {
            const kb = a.animal === 'firstmate' ? PHYSICS.DASH_KNOCKBACK * 1.15 : PHYSICS.DASH_KNOCKBACK;
            b.vx = nx * kb; b.vz = nz * kb;
            b.vy = 5.4; b.grounded = false; b.stunTimer = 0.28;
            b.lastHitBy = a.id; b.lastHitTime = this.time; a.dashTimer = 0;
            this.onEvent(this.code, 'hit', { x: (a.x + b.x) / 2, y: a.y + 0.8, z: (a.z + b.z) / 2 });
            this.onEvent(this.code, 'sfx', { name: 'hit' });
          } else if (b.dashTimer > 0 && a.invulnTimer <= 0) {
            const kb = b.animal === 'firstmate' ? PHYSICS.DASH_KNOCKBACK * 1.15 : PHYSICS.DASH_KNOCKBACK;
            a.vx = -nx * kb; a.vz = -nz * kb;
            a.vy = 5.4; a.grounded = false; a.stunTimer = 0.28;
            a.lastHitBy = b.id; a.lastHitTime = this.time; b.dashTimer = 0;
            this.onEvent(this.code, 'hit', { x: (a.x + b.x) / 2, y: b.y + 0.8, z: (a.z + b.z) / 2 });
            this.onEvent(this.code, 'sfx', { name: 'hit' });
          }
        }
      }
    }

    // Rescue arrives OR everyone drowned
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
        savePts +
        p.kicks * SCORING.KICK_BONUS +
        p.repairs * SCORING.REPAIR_BONUS;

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
    let nearHullCell = null;
    if (viewer && this.state === 'playing') {
      if (viewer.life === 'swimming') {
        const bRange = viewer.animal === 'mechanic' ? PHYSICS.BOARD_RANGE * 1.18 : PHYSICS.BOARD_RANGE;
        nearLadder = BOARDING_LADDERS.some(l => Math.hypot(viewer.x - l.x, viewer.z - l.z) < bRange);
      } else if (viewer.life === 'alive') {
        const sRange = viewer.animal === 'mechanic' ? PHYSICS.SAVE_RANGE * 1.18 : PHYSICS.SAVE_RANGE;
        const t = [...this.players.values()].find(o =>
          o.id !== viewer.id && o.life === 'swimming' && Math.hypot(viewer.x - o.x, viewer.z - o.z) < sRange
        );
        if (t) saveTargetName = t.name;
        let bestD = BUOYANCY.INTERACT_RANGE;
        for (const c of this.hull) {
          const d = Math.hypot(viewer.x - c.x, viewer.z - c.z);
          if (d < bestD) { bestD = d; nearHullCell = { id: c.id, name: c.name, hp: Math.round(c.hp), broken: c.broken }; }
        }
      }
    }

    return {
      code: this.code,
      hostId: this.hostId,
      state: this.state,
      botTargetCount: this.botTargetCount,
      phaseTimer: Number(this.phaseTimer.toFixed(1)),
      voyageTimeLeft: Number(this.voyageTimeLeft.toFixed(1)),
      waterY: Number(this.waterY.toFixed(2)),
      act: this.currentAct,
      shipY: Number(this.shipY.toFixed(2)),
      shipRoll: Number(this.shipRoll.toFixed(4)),
      shipPitch: Number(this.shipPitch.toFixed(4)),
      rollTorque: Number(this.rollTorque.toFixed(2)),
      buoyancyPct: this.totalBuoyancyPct,
      hull: this.hull.map(c => ({ id: c.id, name: c.name, hp: Math.round(c.hp), broken: c.broken, flood: Number(c.flood.toFixed(2)) })),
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
        id: viewer.id,
        life: viewer.life,
        oxygen: Number(viewer.oxygen.toFixed(1)),
        jewels: viewer.jewels,
        jewelScore: viewer.jewelScore,
        deckLabel: viewer.life === 'swimming' ? '🌊 海里挣扎中' : getDeckLabel(viewer.y),
        nearLadder,
        saveTargetName,
        nearHullCell,
        ally: ally ? { id: ally.id, name: ally.name, life: ally.life } : null,
        rival: rival ? { id: rival.id, name: rival.name, life: rival.life } : null
      } : null
    };
  }
}
