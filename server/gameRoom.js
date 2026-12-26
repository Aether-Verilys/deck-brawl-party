import {
  SHIP,
  PHYSICS,
  GAME_MODES,
  MODE_LIST,
  PLAYER_COLORS,
  HAT_STYLES,
  SPAWN_POINTS,
  EMOTES,
  isOnShipDeck,
  isInPool,
  getSupportHeightAt,
  getDeckHeightAt,
  getShipHalfWidthAtZ
} from '../shared/constants.js';

const BOT_NAMES = [
  '大副波波', '水手阿橘', '海鸥杰克', '泡泡船员',
  '灯塔小蓝', '珊瑚糖糖', '舵手铁柱', '鲨鱼小贝'
];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function makePlayer({ id, name, color, hat, isBot, spawnIndex }) {
  const sp = SPAWN_POINTS[spawnIndex % SPAWN_POINTS.length];
  return {
    id,
    name,
    color,
    hat,
    isBot,
    x: sp.x,
    y: sp.y !== undefined ? sp.y : getDeckHeightAt(sp.x, sp.z),
    z: sp.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Math.atan2(-sp.x, -sp.z),
    grounded: true,
    alive: true,
    outTime: 0,
    score: 0,
    roundWins: 0,
    dashTimer: 0,
    dashCooldown: 0,
    bumpCooldown: 0,
    stunTimer: 0,
    invulnTimer: 0,
    hasCrown: false,
    crownAccum: 0,
    lastHitBy: null,
    lastHitTime: 0,
    emote: null,
    emoteTimer: 0,
    kills: 0,
    input: {
      moveX: 0,
      moveZ: 0,
      jump: false,
      dash: false,
      bump: false
    },
    botBrain: {
      decisionTimer: Math.random() * 0.4,
      targetX: 0,
      targetZ: 0,
      strafeDir: Math.random() < 0.5 ? -1 : 1
    }
  };
}

export class GameRoom {
  constructor(code, hostId, onBroadcast, onEvent) {
    this.code = code;
    this.hostId = hostId;
    this.onBroadcast = onBroadcast;
    this.onEvent = onEvent;

    this.state = 'lobby'; // 'lobby' | 'countdown' | 'playing' | 'round_end' | 'podium'
    this.mode = 'knockout';
    this.autoRotateModes = true;
    this.botTargetCount = 4; // total players target with bots
    this.totalRounds = 3;
    this.currentRound = 0;

    this.time = 0;
    this.phaseTimer = 0;
    this.roundTimeLeft = 90;

    // Ocean wave tilt simulation
    this.shipRoll = 0;
    this.shipPitch = 0;
    this.waveAlert = false;
    this.waveIntensity = 0;
    this.nextWaveIn = 10;
    this.waveDurationLeft = 0;
    this.waveDirX = 1;
    this.waveDirZ = 0;

    this.players = new Map();
    this.coins = [];
    this.hazards = []; // bouncing giant beach balls / lifebuoys
    this.crown = { x: 0, y: 0.9, z: 0, vx: 0, vy: 0, vz: 0, holderId: null, respawnTimer: 0 };
    this.nextCoinId = 1;
    this.nextHazardId = 1;
    this.lastRoundWinner = null;
    this.lastActivity = Date.now();
  }

  getHumanCount() {
    let n = 0;
    for (const p of this.players.values()) if (!p.isBot) n++;
    return n;
  }

  addHuman(id, name, preferredColor, preferredHat) {
    this.lastActivity = Date.now();
    // If room full of bots, remove one bot to make room
    if (this.players.size >= 8) {
      const bot = [...this.players.values()].find(p => p.isBot);
      if (bot) this.players.delete(bot.id);
      else return null;
    }

    const usedColors = new Set([...this.players.values()].map(p => p.color));
    const color = preferredColor && PLAYER_COLORS.includes(preferredColor)
      ? preferredColor
      : (PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[this.players.size % PLAYER_COLORS.length]);

    const hat = preferredHat && HAT_STYLES.includes(preferredHat)
      ? preferredHat
      : HAT_STYLES[this.players.size % HAT_STYLES.length];

    const cleanName = (name || '水手').toString().trim().slice(0, 12) || '水手';
    const player = makePlayer({
      id,
      name: cleanName,
      color,
      hat,
      isBot: false,
      spawnIndex: this.players.size
    });
    this.players.set(id, player);

    if (!this.hostId || !this.players.has(this.hostId) || this.players.get(this.hostId).isBot) {
      this.hostId = id;
    }

    this.syncBots();
    return player;
  }

  removeHuman(id) {
    const removed = this.players.get(id);
    if (!removed) return;
    if (removed.hasCrown) {
      this.dropCrown(removed.x, removed.z, 0, 0);
    }
    this.players.delete(id);

    if (this.hostId === id) {
      const nextHuman = [...this.players.values()].find(p => !p.isBot);
      this.hostId = nextHuman ? nextHuman.id : null;
    }

    this.syncBots();
  }

  syncBots() {
    if (this.state !== 'lobby' && this.state !== 'podium') return;
    const humans = [...this.players.values()].filter(p => !p.isBot);
    if (humans.length === 0) return;

    const desiredTotal = clamp(Math.max(humans.length, this.botTargetCount), humans.length, 8);
    const bots = [...this.players.values()].filter(p => p.isBot);

    while (humans.length + bots.length > desiredTotal && bots.length > 0) {
      const b = bots.pop();
      this.players.delete(b.id);
    }

    while (humans.length + bots.length < desiredTotal) {
      const idx = bots.length + humans.length;
      const usedColors = new Set([...this.players.values()].map(p => p.color));
      const color = PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[idx % PLAYER_COLORS.length];
      const usedNames = new Set([...this.players.values()].map(p => p.name));
      const name = BOT_NAMES.find(n => !usedNames.has(n)) || `水手${idx + 1}`;
      const botId = `bot_${this.code}_${Math.random().toString(36).slice(2, 7)}`;
      const bot = makePlayer({
        id: botId,
        name,
        color,
        hat: HAT_STYLES[idx % HAT_STYLES.length],
        isBot: true,
        spawnIndex: idx
      });
      this.players.set(botId, bot);
      bots.push(bot);
    }
  }

  setSettings({ mode, botTargetCount, totalRounds, autoRotateModes }) {
    if (mode && GAME_MODES[mode.toUpperCase()]) {
      this.mode = mode.toLowerCase();
    }
    if (typeof botTargetCount === 'number') {
      this.botTargetCount = clamp(Math.round(botTargetCount), 1, 8);
      this.syncBots();
    }
    if (typeof totalRounds === 'number') {
      this.totalRounds = clamp(Math.round(totalRounds), 1, 5);
    }
    if (typeof autoRotateModes === 'boolean') {
      this.autoRotateModes = autoRotateModes;
    }
    this.lastActivity = Date.now();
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
    p.emoteTimer = 2.0;
    this.onEvent(this.code, 'emote', { playerId, symbol });
  }

  startMatch(requestedMode) {
    this.syncBots();
    if (this.players.size < 1) return;
    if (requestedMode && GAME_MODES[requestedMode.toUpperCase()]) {
      this.mode = requestedMode.toLowerCase();
    }
    this.currentRound = 0;
    for (const p of this.players.values()) {
      p.roundWins = 0;
      p.kills = 0;
    }
    this.startNextRound();
  }

  startNextRound() {
    this.currentRound += 1;
    if (this.currentRound > 1 && this.autoRotateModes) {
      const idx = MODE_LIST.indexOf(this.mode);
      this.mode = MODE_LIST[(idx + 1) % MODE_LIST.length];
    }

    const modeCfg = GAME_MODES[this.mode.toUpperCase()] || GAME_MODES.KNOCKOUT;
    this.roundTimeLeft = modeCfg.duration;
    this.state = 'countdown';
    this.phaseTimer = 3.2;
    this.lastRoundWinner = null;

    this.waveAlert = false;
    this.waveIntensity = 0;
    this.waveDurationLeft = 0;
    this.nextWaveIn = this.mode === 'survivor' ? 5.0 : 9.0;
    this.shipRoll = 0;
    this.shipPitch = 0;

    this.coins = [];
    this.hazards = [];

    let i = 0;
    for (const p of this.players.values()) {
      const sp = SPAWN_POINTS[i % SPAWN_POINTS.length];
      p.x = sp.x;
      p.z = sp.z;
      p.y = sp.y !== undefined ? sp.y : getDeckHeightAt(sp.x, sp.z);
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.yaw = Math.atan2(-sp.x, -sp.z);
      p.grounded = true;
      p.alive = true;
      p.outTime = 0;
      p.score = 0;
      p.dashTimer = 0;
      p.dashCooldown = 0;
      p.bumpCooldown = 0;
      p.stunTimer = 0;
      p.invulnTimer = 0.6;
      p.hasCrown = false;
      p.crownAccum = 0;
      p.lastHitBy = null;
      p.lastHitTime = 0;
      i++;
    }

    // Mode-specific setup
    if (this.mode === 'crown') {
      // Spawn the golden crown dramatically on the Tier 3 Sky Bridge above the pool!
      this.crown = { x: 0, y: 6.4, z: 1.8, vx: 0, vy: 0, vz: 0, holderId: null, respawnTimer: 0 };
      this.spawnHazards(1);
    } else if (this.mode === 'survivor') {
      this.crown = { x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, holderId: null, respawnTimer: 0 };
      for (let c = 0; c < 10; c++) this.spawnCoin();
      this.spawnHazards(3);
    } else {
      this.crown = { x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, holderId: null, respawnTimer: 0 };
      this.spawnHazards(2);
    }

    this.onEvent(this.code, 'sfx', { name: 'horn' });
    this.onEvent(this.code, 'round_start', {
      round: this.currentRound,
      totalRounds: this.totalRounds,
      mode: this.mode,
      modeInfo: modeCfg
    });
  }

  returnToLobby() {
    this.state = 'lobby';
    this.waveAlert = false;
    this.waveIntensity = 0;
    this.waveDurationLeft = 0;
    this.shipRoll = 0;
    this.shipPitch = 0;
    this.coins = [];
    this.hazards = [];
    let i = 0;
    for (const p of this.players.values()) {
      const sp = SPAWN_POINTS[i % SPAWN_POINTS.length];
      p.x = sp.x;
      p.z = sp.z;
      p.y = sp.y !== undefined ? sp.y : getDeckHeightAt(sp.x, sp.z);
      p.vx = p.vy = p.vz = 0;
      p.alive = true;
      p.hasCrown = false;
      p.score = 0;
      i++;
    }
    this.syncBots();
  }

  spawnCoin() {
    if (this.coins.length >= 14) return;
    for (let tries = 0; tries < 20; tries++) {
      const z = -9.5 + Math.random() * 23.0;
      const hw = getShipHalfWidthAtZ(z) - 1.2;
      const x = (Math.random() * 2 - 1) * hw;
      if (this.collidesWithStatic(x, z, 0.9)) continue;
      this.coins.push({
        id: this.nextCoinId++,
        x,
        z,
        y: getDeckHeightAt(x, z) + 0.65,
        value: Math.random() < 0.18 ? 3 : 1,
        bobPhase: Math.random() * Math.PI * 2
      });
      return;
    }
  }

  spawnHazards(count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const isLeft = i % 2 === 0;
      this.hazards.push({
        id: this.nextHazardId++,
        x: isLeft ? -4.2 : 4.2,
        z: -5 + Math.random() * 12,
        y: 0.72,
        vx: Math.cos(angle) * 3.8,
        vz: Math.sin(angle) * 3.8,
        r: 0.72,
        kind: i % 2 === 0 ? 'beachball' : 'ring'
      });
    }
  }

  dropCrown(x, z, vx = 0, vz = 0) {
    this.crown.holderId = null;
    this.crown.x = clamp(x, -6.5, 6.5);
    this.crown.z = clamp(z, -9.5, 14.0);
    this.crown.y = getDeckHeightAt(this.crown.x, this.crown.z) + 1.2;
    this.crown.vx = vx;
    this.crown.vy = 7.2;
    this.crown.vz = vz;
    for (const p of this.players.values()) p.hasCrown = false;
  }

  collidesWithStatic(x, z, r) {
    // Pillars (check base)
    for (const pil of SHIP.PILLARS) {
      const dx = x - pil.x;
      const dz = z - pil.z;
      const minD = r + pil.r;
      if (dx * dx + dz * dz < minD * minD) return true;
    }
    return false;
  }

  resolveStaticCollisions(p, r) {
    // Pillars (respect pillar vertical height & base deck y!)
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
        if (vn < 0) {
          p.vx -= 1.35 * vn * nx;
          p.vz -= 1.35 * vn * nz;
        }
      }
    }

    // Bridge cabin box (ONLY collide when BELOW its walkable roof at y = 5.0!)
    const b = SHIP.BRIDGE;
    if (p.y < b.topY - 0.55) {
      const cx = clamp(p.x, b.minX, b.maxX);
      const cz = clamp(p.z, b.minZ, b.maxZ);
      const dx = p.x - cx;
      const dz = p.z - cz;
      const dist = Math.hypot(dx, dz);
      if (dist < r) {
        if (dist > 0.0001) {
          const nx = dx / dist;
          const nz = dz / dist;
          p.x = cx + nx * r;
          p.z = cz + nz * r;
          const vn = p.vx * nx + p.vz * nz;
          if (vn < 0) {
            p.vx -= 1.2 * vn * nx;
            p.vz -= 1.2 * vn * nz;
          }
        } else {
          p.z = b.maxZ + r;
        }
      }
    }

    // Protective railings along Tier 1 (low bouncy guardrails when player is near Tier 1 deck height)
    if (p.y < 1.05 && p.y > -0.9) {
      for (const rail of SHIP.RAILINGS) {
        if (rail.side === 'x') {
          if (p.z >= rail.from && p.z <= rail.to) {
            const diff = p.x - rail.coord;
            if (Math.abs(diff) < r + 0.14) {
              const pushSign = rail.coord < 0 ? 1 : -1;
              // Only keep player inside if they came from inside
              if (diff * pushSign >= -0.6) {
                p.x = rail.coord + pushSign * (r + 0.14);
                if (p.vx * pushSign < 0) p.vx = -p.vx * 0.45;
              }
            }
          }
        } else {
          if (p.x >= rail.from && p.x <= rail.to) {
            const diff = p.z - rail.coord;
            if (Math.abs(diff) < r + 0.14 && diff <= 0.6) {
              p.z = rail.coord - (r + 0.14);
              if (p.vz > 0) p.vz = -p.vz * 0.45;
            }
          }
        }
      }
    }
  }

  updateBotAI(bot, dt) {
    const brain = bot.botBrain;
    brain.decisionTimer -= dt;
    bot.input.moveX = 0;
    bot.input.moveZ = 0;
    bot.input.jump = false;
    bot.input.dash = false;
    bot.input.bump = false;

    if (!bot.alive) return;

    // 1. Self-preservation: stay well inside ship edges!
    const hw = getShipHalfWidthAtZ(bot.z);
    if (Math.abs(bot.x) > hw - 1.9 || bot.z > SHIP.MAX_Z - 2.1 || bot.z < -10.0) {
      const tx = 0;
      const tz = 1.5;
      const dx = tx - bot.x;
      const dz = tz - bot.z;
      const d = Math.hypot(dx, dz) || 1;
      bot.input.moveX = dx / d;
      bot.input.moveZ = dz / d;
      if (Math.random() < 0.04) bot.input.jump = true;
      return;
    }

    // 2. Resist big wave tilt
    if (this.waveIntensity > 0.35 && Math.hypot(bot.x, bot.z) > 4.5) {
      bot.input.moveX = clamp(-this.waveDirX * 0.9 - bot.x * 0.15, -1, 1);
      bot.input.moveZ = clamp(-this.waveDirZ * 0.9 - bot.z * 0.1, -1, 1);
      return;
    }

    // Find nearest alive opponent
    let nearestEnemy = null;
    let nearestDist = Infinity;
    for (const other of this.players.values()) {
      if (other.id === bot.id || !other.alive) continue;
      const d = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestEnemy = other;
      }
    }

    if (this.mode === 'crown') {
      if (bot.hasCrown) {
        // Run away from nearest enemy
        if (nearestEnemy) {
          const dx = bot.x - nearestEnemy.x;
          const dz = bot.z - nearestEnemy.z;
          const d = Math.hypot(dx, dz) || 1;
          bot.input.moveX = clamp(dx / d - bot.x * 0.12, -1, 1);
          bot.input.moveZ = clamp(dz / d - (bot.z - 1.5) * 0.1, -1, 1);
          if (nearestDist < 2.5 && bot.bumpCooldown <= 0) bot.input.bump = true;
        }
        return;
      } else {
        // Chase crown holder or dropped crown
        const tx = this.crown.holderId && this.players.has(this.crown.holderId)
          ? this.players.get(this.crown.holderId).x
          : this.crown.x;
        const tz = this.crown.holderId && this.players.has(this.crown.holderId)
          ? this.players.get(this.crown.holderId).z
          : this.crown.z;
        const dx = tx - bot.x;
        const dz = tz - bot.z;
        const d = Math.hypot(dx, dz) || 1;
        bot.input.moveX = dx / d;
        bot.input.moveZ = dz / d;
        if (d < 3.2 && this.crown.holderId && bot.dashCooldown <= 0 && Math.random() < 0.08) {
          bot.input.dash = true;
        }
        return;
      }
    }

    if (this.mode === 'survivor' && this.coins.length > 0) {
      let bestCoin = null;
      let bestD = Infinity;
      for (const c of this.coins) {
        const d = Math.hypot(c.x - bot.x, c.z - bot.z);
        if (d < bestD) { bestD = d; bestCoin = c; }
      }
      if (bestCoin) {
        const dx = bestCoin.x - bot.x;
        const dz = bestCoin.z - bot.z;
        const d = Math.hypot(dx, dz) || 1;
        bot.input.moveX = dx / d;
        bot.input.moveZ = dz / d;
        if (nearestEnemy && nearestDist < 2.3 && bot.bumpCooldown <= 0 && Math.random() < 0.05) {
          bot.input.bump = true;
        }
        return;
      }
    }

    // Knockout mode: chase and shove opponents!
    if (nearestEnemy) {
      const dx = nearestEnemy.x - bot.x;
      const dz = nearestEnemy.z - bot.z;
      const d = Math.hypot(dx, dz) || 1;
      bot.input.moveX = clamp(dx / d, -1, 1);
      bot.input.moveZ = clamp(dz / d, -1, 1);

      if (d < 3.6 && bot.dashCooldown <= 0 && Math.random() < 0.065) {
        bot.input.dash = true;
      }
      if (d < 2.7 && bot.bumpCooldown <= 0 && Math.random() < 0.05) {
        bot.input.bump = true;
      }
      if (Math.random() < 0.012 && bot.grounded) {
        bot.input.jump = true;
      }
    }
  }

  step(dt) {
    this.time += dt;

    // Update ocean & ship gentle rocking
    if (this.state === 'playing') {
      this.nextWaveIn -= dt;
      if (this.waveDurationLeft > 0) {
        this.waveDurationLeft -= dt;
        this.waveIntensity = Math.min(1, this.waveIntensity + dt * 1.4);
        this.waveAlert = false;
        if (this.waveDurationLeft <= 0) {
          this.nextWaveIn = this.mode === 'survivor' ? 7.5 : 11.5;
        }
      } else {
        this.waveIntensity = Math.max(0, this.waveIntensity - dt * 1.2);
        if (this.nextWaveIn <= 2.4 && this.nextWaveIn > 0) {
          if (!this.waveAlert) {
            this.waveAlert = true;
            const side = Math.floor(Math.random() * 4);
            if (side === 0) { this.waveDirX = 1; this.waveDirZ = 0; }
            else if (side === 1) { this.waveDirX = -1; this.waveDirZ = 0; }
            else if (side === 2) { this.waveDirX = 0.65; this.waveDirZ = 0.75; }
            else { this.waveDirX = -0.65; this.waveDirZ = 0.75; }
            this.onEvent(this.code, 'wave_warning', { dirX: this.waveDirX, dirZ: this.waveDirZ });
            this.onEvent(this.code, 'sfx', { name: 'wave' });
          }
        }
        if (this.nextWaveIn <= 0) {
          this.waveDurationLeft = 4.6;
        }
      }
    } else {
      this.waveAlert = false;
      this.waveIntensity = 0;
    }

    const ambientRoll = Math.sin(this.time * 0.75) * 0.032;
    const ambientPitch = Math.cos(this.time * 0.55) * 0.018;
    const targetRoll = ambientRoll + this.waveDirX * this.waveIntensity * 0.145;
    const targetPitch = ambientPitch - this.waveDirZ * this.waveIntensity * 0.085;
    this.shipRoll += (targetRoll - this.shipRoll) * Math.min(1, dt * 4.0);
    this.shipPitch += (targetPitch - this.shipPitch) * Math.min(1, dt * 4.0);

    // State machine
    if (this.state === 'lobby') {
      this.stepIdlePlayers(dt);
      return;
    }

    if (this.state === 'countdown') {
      this.phaseTimer -= dt;
      this.stepIdlePlayers(dt);
      if (this.phaseTimer <= 0) {
        this.state = 'playing';
        this.onEvent(this.code, 'sfx', { name: 'go' });
      }
      return;
    }

    if (this.state === 'round_end') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.currentRound >= this.totalRounds) {
          this.state = 'podium';
          this.phaseTimer = 10;
          this.onEvent(this.code, 'sfx', { name: 'victory' });
        } else {
          this.startNextRound();
        }
      }
      return;
    }

    if (this.state === 'podium') {
      this.stepIdlePlayers(dt);
      return;
    }

    // === PLAYING ===
    this.roundTimeLeft = Math.max(0, this.roundTimeLeft - dt);

    // Spawn coins periodically in survivor mode
    if (this.mode === 'survivor' && Math.random() < dt * 1.6) {
      this.spawnCoin();
    }

    // Update players
    for (const p of this.players.values()) {
      if (p.emoteTimer > 0) {
        p.emoteTimer -= dt;
        if (p.emoteTimer <= 0) p.emote = null;
      }

      if (p.isBot) this.updateBotAI(p, dt);

      if (!p.alive) {
        p.outTime += dt;
        // Respawn in crown & survivor modes
        if ((this.mode === 'crown' || this.mode === 'survivor') && p.outTime >= 2.2) {
          const sp = SPAWN_POINTS[Math.floor(Math.random() * SPAWN_POINTS.length)];
          p.x = sp.x;
          p.z = sp.z;
          p.y = 4.2;
          p.vx = 0; p.vy = 0; p.vz = 0;
          p.alive = true;
          p.grounded = false;
          p.invulnTimer = 1.4;
          p.stunTimer = 0;
        }
        continue;
      }

      p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      p.bumpCooldown = Math.max(0, p.bumpCooldown - dt);
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);

      let mx = p.input.moveX;
      let mz = p.input.moveZ;
      const mLen = Math.hypot(mx, mz);
      if (mLen > 1) { mx /= mLen; mz /= mLen; }

      if (p.stunTimer <= 0 && (Math.abs(mx) > 0.05 || Math.abs(mz) > 0.05)) {
        const targetYaw = Math.atan2(mx, mz);
        let diff = targetYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, dt * 14);
      }

      const inPool = isInPool(p.x, p.z) && p.y <= 0.1;
      const maxSpeed = PHYSICS.MOVE_SPEED * (inPool ? PHYSICS.POOL_SPEED_MULT : 1.0) * (p.hasCrown ? 0.94 : 1.0);

      // Dash-shove
      if (p.input.dash && p.dashCooldown <= 0 && p.stunTimer <= 0) {
        p.dashCooldown = PHYSICS.DASH_COOLDOWN;
        p.dashTimer = PHYSICS.DASH_DURATION;
        const dx = mLen > 0.1 ? mx : Math.sin(p.yaw);
        const dz = mLen > 0.1 ? mz : Math.cos(p.yaw);
        p.vx = dx * PHYSICS.DASH_SPEED;
        p.vz = dz * PHYSICS.DASH_SPEED;
        if (p.grounded) p.vy = 2.6;
        p.grounded = false;
        this.onEvent(this.code, 'dash', { playerId: p.id, x: p.x, y: p.y, z: p.z });
        this.onEvent(this.code, 'sfx', { name: 'dash' });
      }
      p.input.dash = false;

      // Radial belly bump / wave horn
      if (p.input.bump && p.bumpCooldown <= 0 && p.stunTimer <= 0) {
        p.bumpCooldown = PHYSICS.BUMP_COOLDOWN;
        this.onEvent(this.code, 'bump', { playerId: p.id, x: p.x, y: p.y, z: p.z });
        this.onEvent(this.code, 'sfx', { name: 'bump' });
        for (const other of this.players.values()) {
          if (other.id === p.id || !other.alive || other.invulnTimer > 0) continue;
          const dx = other.x - p.x;
          const dz = other.z - p.z;
          const dist = Math.hypot(dx, dz);
          if (dist < PHYSICS.BUMP_RADIUS) {
            const nx = dist > 0.001 ? dx / dist : Math.sin(p.yaw);
            const nz = dist > 0.001 ? dz / dist : Math.cos(p.yaw);
            const power = PHYSICS.BUMP_KNOCKBACK * (1 - dist / (PHYSICS.BUMP_RADIUS + 1.2));
            other.vx += nx * power;
            other.vz += nz * power;
            other.vy = Math.max(other.vy, 5.2);
            other.grounded = false;
            other.stunTimer = 0.25;
            other.lastHitBy = p.id;
            other.lastHitTime = this.time;
            if (other.hasCrown) {
              this.dropCrown(other.x, other.z, nx * 6.5, nz * 6.5);
            }
          }
        }
      }
      p.input.bump = false;

      // Jump
      if (p.input.jump && p.grounded && p.stunTimer <= 0) {
        p.vy = PHYSICS.JUMP_FORCE;
        p.grounded = false;
        this.onEvent(this.code, 'sfx', { name: 'jump' });
      }
      p.input.jump = false;

      // Movement acceleration
      if (p.dashTimer <= 0 && p.stunTimer <= 0) {
        p.vx += (mx * maxSpeed - p.vx) * Math.min(1, dt * (p.grounded ? PHYSICS.ACCEL / 2.2 : 5.5));
        p.vz += (mz * maxSpeed - p.vz) * Math.min(1, dt * (p.grounded ? PHYSICS.ACCEL / 2.2 : 5.5));
      } else {
        // Gentle drag during dash/stun
        p.vx *= Math.pow(0.28, dt);
        p.vz *= Math.pow(0.28, dt);
      }

      // Apply big wave sliding force
      if (this.waveIntensity > 0.08) {
        const waveMult = this.mode === 'survivor' ? 1.25 : 0.92;
        p.vx += this.waveDirX * this.waveIntensity * PHYSICS.WAVE_SLIDE_FORCE * waveMult * dt;
        p.vz += this.waveDirZ * this.waveIntensity * PHYSICS.WAVE_SLIDE_FORCE * waveMult * dt;
      }

      // Integrate velocity
      const prevY = p.y;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.vy -= PHYSICS.GRAVITY * dt;
      p.y += p.vy * dt;

      // Static obstacles + railings
      this.resolveStaticCollisions(p, PHYSICS.PLAYER_RADIUS);

      // Multi-deck floor & ramp check (supports walking under upper decks & smoothly climbing ramps!)
      const supportY = getSupportHeightAt(p.x, p.z, prevY, 0.72);
      if (supportY !== null && p.y <= supportY && p.vy <= 0 && prevY >= supportY - 0.85) {
        p.y = supportY;
        p.vy = 0;
        p.grounded = true;
      } else if (supportY === null || p.y > supportY + 0.14) {
        p.grounded = false;
      }

      // Check bouncy inflatable jump pads!
      if (p.vy <= 2.0) {
        for (const jp of SHIP.JUMP_PADS) {
          const d = Math.hypot(p.x - jp.x, p.z - jp.z);
          if (d < jp.r + 0.35 && Math.abs(p.y - jp.y) < 0.75) {
            p.vy = jp.power;
            p.grounded = false;
            this.onEvent(this.code, 'sfx', { name: 'boing' });
            this.onEvent(this.code, 'dash', { playerId: p.id, x: jp.x, y: jp.y + 0.2, z: jp.z });
            break;
          }
        }
      }

      // Fell into ocean!
      if (p.y < SHIP.WATER_Y) {
        p.alive = false;
        p.outTime = 0;
        if (p.hasCrown) {
          this.dropCrown(0, 0, 0, 0);
        }
        if (p.lastHitBy && this.time - p.lastHitTime < 5.0) {
          const attacker = this.players.get(p.lastHitBy);
          if (attacker) {
            attacker.kills += 1;
            attacker.score += this.mode === 'knockout' ? 2 : 1;
          }
        }
        this.onEvent(this.code, 'splash', { playerId: p.id, x: p.x, z: p.z, name: p.name });
        this.onEvent(this.code, 'sfx', { name: 'splash' });
      }

      // Crown score tick
      if (this.mode === 'crown' && p.hasCrown && p.alive) {
        p.crownAccum += dt;
        if (p.crownAccum >= 0.5) {
          p.crownAccum -= 0.5;
          p.score += 1;
        }
      }
    }

    // Player vs player collisions & dash knockback
    const alivePlayers = [...this.players.values()].filter(p => p.alive);
    for (let i = 0; i < alivePlayers.length; i++) {
      for (let j = i + 1; j < alivePlayers.length; j++) {
        const a = alivePlayers[i];
        const b = alivePlayers[j];
        if (Math.abs(a.y - b.y) > 1.35) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minD = PHYSICS.PLAYER_RADIUS * 2;
        if (dist < minD && dist > 0.0001) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = (minD - dist) * 0.52;
          a.x -= nx * overlap;
          a.z -= nz * overlap;
          b.x += nx * overlap;
          b.z += nz * overlap;

          // Dash hit check
          if (a.dashTimer > 0 && b.invulnTimer <= 0) {
            b.vx = nx * PHYSICS.DASH_KNOCKBACK;
            b.vz = nz * PHYSICS.DASH_KNOCKBACK;
            b.vy = 5.4;
            b.grounded = false;
            b.stunTimer = 0.28;
            b.lastHitBy = a.id;
            b.lastHitTime = this.time;
            a.dashTimer = 0;
            a.vx *= -0.2;
            a.vz *= -0.2;
            if (b.hasCrown) this.dropCrown(b.x, b.z, nx * 6.0, nz * 6.0);
            this.onEvent(this.code, 'hit', { x: (a.x + b.x) / 2, y: a.y + 0.8, z: (a.z + b.z) / 2 });
            this.onEvent(this.code, 'sfx', { name: 'hit' });
          } else if (b.dashTimer > 0 && a.invulnTimer <= 0) {
            a.vx = -nx * PHYSICS.DASH_KNOCKBACK;
            a.vz = -nz * PHYSICS.DASH_KNOCKBACK;
            a.vy = 5.4;
            a.grounded = false;
            a.stunTimer = 0.28;
            a.lastHitBy = b.id;
            a.lastHitTime = this.time;
            b.dashTimer = 0;
            b.vx *= -0.2;
            b.vz *= -0.2;
            if (a.hasCrown) this.dropCrown(a.x, a.z, -nx * 6.0, -nz * 6.0);
            this.onEvent(this.code, 'hit', { x: (a.x + b.x) / 2, y: b.y + 0.8, z: (a.z + b.z) / 2 });
            this.onEvent(this.code, 'sfx', { name: 'hit' });
          } else {
            // Soft elastic bump
            const relVx = b.vx - a.vx;
            const relVz = b.vz - a.vz;
            const vn = relVx * nx + relVz * nz;
            if (vn < 0) {
              const imp = -vn * 0.65;
              a.vx -= nx * imp;
              a.vz -= nz * imp;
              b.vx += nx * imp;
              b.vz += nz * imp;
            }
          }
        }
      }
    }

    // Update bouncing deck hazards (beach balls / swim rings)
    for (const h of this.hazards) {
      h.vx += this.waveDirX * this.waveIntensity * 3.8 * dt;
      h.vz += this.waveDirZ * this.waveIntensity * 3.8 * dt;
      const spd = Math.hypot(h.vx, h.vz);
      if (spd > 6.4) { h.vx = (h.vx / spd) * 6.4; h.vz = (h.vz / spd) * 6.4; }
      if (spd < 2.5) { h.vx *= 1.02; h.vz *= 1.02; }

      h.x += h.vx * dt;
      h.z += h.vz * dt;
      const hw = getShipHalfWidthAtZ(h.z) - h.r;
      if (Math.abs(h.x) > hw) { h.x = Math.sign(h.x) * hw; h.vx *= -0.95; }
      if (h.z > SHIP.MAX_Z - h.r) { h.z = SHIP.MAX_Z - h.r; h.vz *= -0.95; }
      if (h.z < -10.5 + h.r) { h.z = -10.5 + h.r; h.vz *= -0.95; }
      h.y = (getSupportHeightAt(h.x, h.z, 0.4, 0.5) ?? 0) + h.r * 0.85;

      // Bounce off players
      for (const p of alivePlayers) {
        const dx = p.x - h.x;
        const dz = p.z - h.z;
        const d = Math.hypot(dx, dz);
        const minD = h.r + PHYSICS.PLAYER_RADIUS;
        if (d < minD && d > 0.001) {
          const nx = dx / d;
          const nz = dz / d;
          p.vx += nx * 8.5;
          p.vz += nz * 8.5;
          p.vy = Math.max(p.vy, 3.6);
          h.vx -= nx * 3.5;
          h.vz -= nz * 3.5;
          this.onEvent(this.code, 'sfx', { name: 'boing' });
        }
      }
    }

    // Update coins
    if (this.mode === 'survivor') {
      for (let i = this.coins.length - 1; i >= 0; i--) {
        const c = this.coins[i];
        c.bobPhase += dt * 4;
        for (const p of alivePlayers) {
          if (Math.hypot(p.x - c.x, p.z - c.z) < 1.15 && Math.abs(p.y - c.y) < 1.5) {
            p.score += c.value;
            this.coins.splice(i, 1);
            this.onEvent(this.code, 'sfx', { name: 'coin' });
            break;
          }
        }
      }
    }

    // Update crown
    if (this.mode === 'crown') {
      if (this.crown.holderId) {
        const holder = this.players.get(this.crown.holderId);
        if (!holder || !holder.alive) {
          this.dropCrown(0, 0, 0, 0);
        } else {
          this.crown.x = holder.x;
          this.crown.y = holder.y + 1.95;
          this.crown.z = holder.z;
        }
      } else {
        this.crown.x += this.crown.vx * dt;
        this.crown.z += this.crown.vz * dt;
        this.crown.vy -= 18 * dt;
        this.crown.y += this.crown.vy * dt;
        this.crown.vx *= Math.pow(0.18, dt);
        this.crown.vz *= Math.pow(0.18, dt);
        const deckY = getDeckHeightAt(this.crown.x, this.crown.z) + 0.7;
        if (!isOnShipDeck(this.crown.x, this.crown.z, -0.5)) {
          this.crown.x = 0; this.crown.z = 0; this.crown.y = 2.5;
          this.crown.vx = 0; this.crown.vy = 0; this.crown.vz = 0;
        } else if (this.crown.y < deckY) {
          this.crown.y = deckY;
          this.crown.vy = Math.abs(this.crown.vy) > 1.5 ? -this.crown.vy * 0.45 : 0;
        }
        // Pickup check
        for (const p of alivePlayers) {
          if (Math.hypot(p.x - this.crown.x, p.z - this.crown.z) < 1.15 && Math.abs(p.y + 0.6 - this.crown.y) < 1.4) {
            this.crown.holderId = p.id;
            p.hasCrown = true;
            this.onEvent(this.code, 'sfx', { name: 'crown' });
            break;
          }
        }
      }
    }

    // Round end checks
    if (this.mode === 'knockout') {
      if (alivePlayers.length <= 1 || this.roundTimeLeft <= 0) {
        this.finishRound(alivePlayers[0] || null);
      }
    } else if (this.roundTimeLeft <= 0) {
      const sorted = [...this.players.values()].sort((a, b) => b.score - a.score);
      this.finishRound(sorted[0] || null);
    }
  }

  stepIdlePlayers(dt) {
    for (const p of this.players.values()) {
      const sy = getSupportHeightAt(p.x, p.z, p.y, 0.8);
      if (sy !== null) p.y = sy;
      if (p.emoteTimer > 0) {
        p.emoteTimer -= dt;
        if (p.emoteTimer <= 0) p.emote = null;
      }
    }
  }

  finishRound(winner) {
    this.state = 'round_end';
    this.phaseTimer = 4.2;
    this.waveAlert = false;
    this.waveIntensity = 0;
    if (winner) {
      winner.roundWins += 1;
      this.lastRoundWinner = { id: winner.id, name: winner.name, color: winner.color, score: winner.score };
    } else {
      this.lastRoundWinner = null;
    }
    this.onEvent(this.code, 'sfx', { name: 'victory' });
    this.onEvent(this.code, 'round_end', {
      winner: this.lastRoundWinner,
      mode: this.mode
    });
  }

  getSnapshot() {
    const players = [];
    for (const p of this.players.values()) {
      players.push({
        id: p.id,
        name: p.name,
        color: p.color,
        hat: p.hat,
        isBot: p.isBot,
        x: Number(p.x.toFixed(2)),
        y: Number(p.y.toFixed(2)),
        z: Number(p.z.toFixed(2)),
        vx: Number(p.vx.toFixed(2)),
        vz: Number(p.vz.toFixed(2)),
        yaw: Number(p.yaw.toFixed(2)),
        grounded: p.grounded,
        alive: p.alive,
        score: p.score,
        roundWins: p.roundWins,
        kills: p.kills,
        hasCrown: p.hasCrown,
        dashing: p.dashTimer > 0,
        dashCd: Number(p.dashCooldown.toFixed(2)),
        bumpCd: Number(p.bumpCooldown.toFixed(2)),
        stunned: p.stunTimer > 0,
        emote: p.emote
      });
    }

    return {
      code: this.code,
      hostId: this.hostId,
      state: this.state,
      mode: this.mode,
      autoRotateModes: this.autoRotateModes,
      botTargetCount: this.botTargetCount,
      totalRounds: this.totalRounds,
      currentRound: this.currentRound,
      phaseTimer: Number(this.phaseTimer.toFixed(1)),
      roundTimeLeft: Number(this.roundTimeLeft.toFixed(1)),
      shipRoll: Number(this.shipRoll.toFixed(4)),
      shipPitch: Number(this.shipPitch.toFixed(4)),
      waveAlert: this.waveAlert,
      waveIntensity: Number(this.waveIntensity.toFixed(2)),
      waveDirX: this.waveDirX,
      waveDirZ: this.waveDirZ,
      lastRoundWinner: this.lastRoundWinner,
      players,
      coins: this.coins.map(c => ({
        id: c.id, x: Number(c.x.toFixed(2)), y: Number(c.y.toFixed(2)), z: Number(c.z.toFixed(2)), value: c.value
      })),
      hazards: this.hazards.map(h => ({
        id: h.id, x: Number(h.x.toFixed(2)), y: Number(h.y.toFixed(2)), z: Number(h.z.toFixed(2)), r: h.r, kind: h.kind
      })),
      crown: this.mode === 'crown' ? {
        x: Number(this.crown.x.toFixed(2)),
        y: Number(this.crown.y.toFixed(2)),
        z: Number(this.crown.z.toFixed(2)),
        holderId: this.crown.holderId
      } : null
    };
  }
}
