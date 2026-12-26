import {
  SHIP,
  PHYSICS,
  TASKS,
  ANIMALS,
  ANIMAL_IDS,
  GAME_MODES,
  PLAYER_COLORS,
  HAT_STYLES,
  SPAWN_POINTS,
  EMOTES,
  isOnShipDeck,
  isInPool,
  getSupportHeightAt,
  getDeckLabel,
  getShipHalfWidthAtZ
} from '../shared/constants.js';

const BOT_NAMES = [
  '团子猫', '柴柴汪', '滚滚熊', '长耳兔',
  '赤尾狐', '棕小熊', '跳跳蛙', '企鹅仔'
];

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
    id,
    name,
    animal,
    color,
    hat,
    isBot,
    x: sp.x,
    y: sp.y,
    z: sp.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Math.atan2(-sp.x, -sp.z),
    grounded: true,
    alive: true,
    role: 'crew', // 'crew' | 'troublemaker' (only matters in 'sabotage' mode)
    shield: false,
    tasks: [],
    activeTaskId: null,
    activeTaskProgress: 0,
    score: 0,
    kills: 0,
    dashTimer: 0,
    dashCooldown: 0,
    bumpCooldown: 0,
    stunTimer: 0,
    invulnTimer: 0,
    lastHitBy: null,
    lastHitTime: 0,
    emote: null,
    emoteTimer: 0,
    input: { moveX: 0, moveZ: 0, jump: false, dash: false, bump: false },
    botBrain: {
      targetX: sp.x,
      targetY: sp.y,
      targetZ: sp.z,
      timer: 0
    }
  };
}

export class GameRoom {
  constructor(code, hostId, onEvent) {
    this.code = code;
    this.hostId = hostId;
    this.onEvent = onEvent;

    this.state = 'lobby'; // 'lobby' | 'countdown' | 'playing' | 'game_over'
    this.mode = 'storm'; // 'storm' | 'sabotage'
    this.botTargetCount = 6;
    this.troublemakerCount = 1;

    this.time = 0;
    this.phaseTimer = 0;
    this.roundTimeLeft = 90;

    // Storm wave engine
    this.shipRoll = 0;
    this.shipPitch = 0;
    this.waveAlert = false;
    this.waveIntensity = 0;
    this.nextWaveIn = 8;
    this.waveDurationLeft = 0;
    this.waveDirX = 1;
    this.waveDirZ = 0;
    this.megaStormActive = false;
    this.megaStormTimer = 0;
    this.megaStormCooldown = 12;

    this.players = new Map();
    this.hazards = [];
    this.nextHazardId = 1;
    this.winnerText = '';
    this.winReason = '';
    this.lastActivity = Date.now();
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
    const animal = preferredAnimal && ANIMAL_IDS.includes(preferredAnimal)
      ? preferredAnimal
      : ANIMAL_IDS[this.players.size % ANIMAL_IDS.length];
    const color = preferredColor && PLAYER_COLORS.includes(preferredColor)
      ? preferredColor
      : (PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[this.players.size % PLAYER_COLORS.length]);
    const hat = preferredHat && HAT_STYLES.includes(preferredHat)
      ? preferredHat
      : HAT_STYLES[this.players.size % HAT_STYLES.length];

    const cleanName = (name || '小动物').toString().trim().slice(0, 12) || '小动物';
    const player = makePlayer({
      id,
      name: cleanName,
      animal,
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
      const b = bots.pop();
      this.players.delete(b.id);
    }

    while (humans.length + bots.length < desiredTotal) {
      const idx = bots.length + humans.length;
      const usedAnimals = new Set([...this.players.values()].map(p => p.animal));
      const animal = ANIMAL_IDS.find(a => !usedAnimals.has(a)) || ANIMAL_IDS[idx % ANIMAL_IDS.length];
      const usedColors = new Set([...this.players.values()].map(p => p.color));
      const color = PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[idx % PLAYER_COLORS.length];
      const animalMeta = ANIMALS.find(a => a.id === animal);
      const name = animalMeta ? animalMeta.name : (BOT_NAMES[idx % BOT_NAMES.length]);

      const botId = `bot_${this.code}_${Math.random().toString(36).slice(2, 7)}`;
      const bot = makePlayer({
        id: botId,
        name,
        animal,
        color,
        hat: HAT_STYLES[idx % HAT_STYLES.length],
        isBot: true,
        spawnIndex: idx
      });
      this.players.set(botId, bot);
      bots.push(bot);
    }
  }

  setSettings({ mode, botTargetCount, troublemakerCount }) {
    if (mode && GAME_MODES[mode.toUpperCase()]) {
      this.mode = mode.toLowerCase();
    }
    if (typeof botTargetCount === 'number') {
      this.botTargetCount = clamp(Math.round(botTargetCount), 2, 8);
      this.syncBots();
    }
    if (typeof troublemakerCount === 'number') {
      this.troublemakerCount = clamp(Math.round(troublemakerCount), 1, 2);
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
  }

  startMatch() {
    this.syncBots();
    const list = [...this.players.values()];
    if (list.length < 2) return;

    const modeCfg = GAME_MODES[this.mode.toUpperCase()] || GAME_MODES.STORM;
    this.state = 'countdown';
    this.phaseTimer = 3.2;
    this.roundTimeLeft = modeCfg.duration;
    this.winnerText = '';
    this.winReason = '';

    this.waveAlert = false;
    this.waveIntensity = 0;
    this.waveDurationLeft = 0;
    this.nextWaveIn = 6.5;
    this.megaStormActive = false;
    this.megaStormTimer = 0;
    this.megaStormCooldown = 10;
    this.shipRoll = 0;
    this.shipPitch = 0;

    this.hazards = [];
    this.spawnHazards(3);

    const shuffled = shuffle(list);
    const tmCount = this.mode === 'sabotage'
      ? Math.min(this.troublemakerCount, Math.max(1, Math.floor(list.length / 4) || 1))
      : 0;

    shuffled.forEach((p, idx) => {
      p.role = idx < tmCount ? 'troublemaker' : 'crew';
      const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      p.x = sp.x; p.y = sp.y; p.z = sp.z;
      p.vx = p.vy = p.vz = 0;
      p.yaw = Math.atan2(-sp.x, -sp.z);
      p.grounded = true;
      p.alive = true;
      p.shield = false;
      p.score = 0;
      p.kills = 0;
      p.dashTimer = 0;
      p.dashCooldown = 0;
      p.bumpCooldown = 0;
      p.stunTimer = 0;
      p.invulnTimer = 0.6;
      p.activeTaskId = null;
      p.activeTaskProgress = 0;
      p.tasks = shuffle(TASKS).slice(0, 3).map(t => ({ id: t.id, done: false }));
    });

    this.onEvent(this.code, 'sfx', { name: 'horn' });
  }

  returnToLobby() {
    this.state = 'lobby';
    this.waveAlert = false;
    this.waveIntensity = 0;
    this.megaStormActive = false;
    this.hazards = [];
    let idx = 0;
    for (const p of this.players.values()) {
      const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      p.x = sp.x; p.y = sp.y; p.z = sp.z;
      p.vx = p.vy = p.vz = 0;
      p.alive = true;
      p.shield = false;
      idx++;
    }
    this.syncBots();
  }

  spawnHazards(count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      this.hazards.push({
        id: this.nextHazardId++,
        x: i % 2 === 0 ? -4.2 : 4.2,
        z: -5 + Math.random() * 12,
        y: 0.72,
        vx: Math.cos(angle) * 3.8,
        vz: Math.sin(angle) * 3.8,
        r: 0.72,
        kind: i % 2 === 0 ? 'beachball' : 'ring'
      });
    }
  }

  getRepairProgress() {
    let total = 0;
    let done = 0;
    for (const p of this.players.values()) {
      if (p.role === 'troublemaker') continue;
      for (const t of p.tasks) {
        total += 1;
        if (t.done) done += 1;
      }
    }
    return { done, total, ratio: total > 0 ? done / total : 0 };
  }

  attemptInteract(playerId) {
    if (this.state !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive || p.role === 'troublemaker') return;

    for (const pt of p.tasks) {
      if (pt.done) continue;
      const cfg = TASKS.find(t => t.id === pt.id);
      if (cfg && Math.hypot(p.x - cfg.x, p.z - cfg.z) < PHYSICS.TASK_RANGE && Math.abs(p.y - cfg.y) < 1.6) {
        p.activeTaskId = cfg.id;
        p.activeTaskProgress = 0;
        this.onEvent(this.code, 'sfx', { name: 'click' });
        return;
      }
    }
  }

  attemptMegaWave(playerId) {
    if (this.state !== 'playing' || this.mode !== 'sabotage') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive || p.role !== 'troublemaker') return;
    if (this.megaStormActive || this.megaStormCooldown > 0) return;

    this.megaStormActive = true;
    this.megaStormTimer = 8.5;
    this.megaStormCooldown = PHYSICS.MEGA_WAVE_COOLDOWN;
    this.waveAlert = false;
    this.waveDurationLeft = 6.5;
    this.waveIntensity = 1.0;
    this.waveDirX = Math.random() < 0.5 ? 1 : -1;
    this.waveDirZ = 0.25;
    this.onEvent(this.code, 'sfx', { name: 'wave' });
    this.onEvent(this.code, 'toast', { text: '⛈️ 捣蛋动物召唤了超级骇浪！快上高层甲板！' });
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
        if (dist > 0.0001) {
          const nx = dx / dist;
          const nz = dz / dist;
          p.x = cx + nx * r;
          p.z = cz + nz * r;
        } else {
          p.z = b.maxZ + r;
        }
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
    bot.input.moveX = 0;
    bot.input.moveZ = 0;
    bot.input.jump = false;
    bot.input.dash = false;
    bot.input.bump = false;
    if (!bot.alive) return;

    const hw = getShipHalfWidthAtZ(bot.z);
    if (Math.abs(bot.x) > hw - 1.9 || bot.z > SHIP.MAX_Z - 2.0 || bot.z < -11.5) {
      const d = Math.hypot(-bot.x, 1.0 - bot.z) || 1;
      bot.input.moveX = -bot.x / d;
      bot.input.moveZ = (1.0 - bot.z) / d;
      if (Math.random() < 0.04) bot.input.jump = true;
      return;
    }

    if (this.waveIntensity > 0.3) {
      bot.input.moveX = clamp(-this.waveDirX * 0.9 - bot.x * 0.15, -1, 1);
      bot.input.moveZ = clamp(-this.waveDirZ * 0.9 - bot.z * 0.1, -1, 1);
      if (bot.y < 2.2 && bot.grounded && Math.random() < 0.03) bot.input.jump = true;
      return;
    }

    // Troublemaker bot summons mega wave if ready
    if (this.mode === 'sabotage' && bot.role === 'troublemaker' && !this.megaStormActive && this.megaStormCooldown <= 0 && Math.random() < 0.008) {
      this.attemptMegaWave(bot.id);
    }

    // Nearest enemy to shove
    let nearest = null;
    let nearestDist = Infinity;
    for (const other of this.players.values()) {
      if (other.id === bot.id || !other.alive) continue;
      if (this.mode === 'sabotage' && bot.role === other.role) continue;
      const d = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (d < nearestDist) { nearestDist = d; nearest = other; }
    }

    // Crew bots repair tasks when no enemy is super close
    const nextTask = bot.role !== 'troublemaker' ? bot.tasks.find(t => !t.done) : null;
    if (nextTask && nearestDist > 3.8) {
      const cfg = TASKS.find(t => t.id === nextTask.id);
      if (cfg) {
        const d = Math.hypot(cfg.x - bot.x, cfg.z - bot.z);
        if (d < 1.8 && Math.abs(bot.y - cfg.y) < 1.6) {
          this.attemptInteract(bot.id);
          return;
        }
        bot.input.moveX = (cfg.x - bot.x) / (d || 1);
        bot.input.moveZ = (cfg.z - bot.z) / (d || 1);
        if (cfg.y > bot.y + 1.0 && bot.grounded && Math.random() < 0.04) bot.input.jump = true;
        return;
      }
    }

    if (nearest) {
      const d = nearestDist || 1;
      bot.input.moveX = (nearest.x - bot.x) / d;
      bot.input.moveZ = (nearest.z - bot.z) / d;
      if (d < 3.4 && bot.dashCooldown <= 0 && Math.random() < 0.06) bot.input.dash = true;
      if (d < 2.6 && bot.bumpCooldown <= 0 && Math.random() < 0.05) bot.input.bump = true;
    }
  }

  step(dt) {
    this.time += dt;

    if (this.state === 'playing') {
      if (this.megaStormActive) {
        this.megaStormTimer -= dt;
        if (this.megaStormTimer <= 0) this.megaStormActive = false;
      } else {
        this.megaStormCooldown = Math.max(0, this.megaStormCooldown - dt);
      }

      this.nextWaveIn -= dt;
      if (this.waveDurationLeft > 0) {
        this.waveDurationLeft -= dt;
        this.waveIntensity = Math.min(1, this.waveIntensity + dt * 1.45);
        this.waveAlert = false;
        if (this.waveDurationLeft <= 0) {
          this.nextWaveIn = this.mode === 'storm' ? 7.0 : 9.5;
        }
      } else {
        this.waveIntensity = Math.max(0, this.waveIntensity - dt * 1.2);
        if (this.nextWaveIn <= 2.4 && this.nextWaveIn > 0 && !this.waveAlert) {
          this.waveAlert = true;
          const side = Math.floor(Math.random() * 4);
          if (side === 0) { this.waveDirX = 1; this.waveDirZ = 0; }
          else if (side === 1) { this.waveDirX = -1; this.waveDirZ = 0; }
          else if (side === 2) { this.waveDirX = 0.65; this.waveDirZ = 0.75; }
          else { this.waveDirX = -0.65; this.waveDirZ = 0.75; }
          this.onEvent(this.code, 'sfx', { name: 'wave' });
        }
        if (this.nextWaveIn <= 0) {
          this.waveDurationLeft = 4.8;
        }
      }
    } else {
      this.waveAlert = false;
      this.waveIntensity = 0;
    }

    const ambientRoll = Math.sin(this.time * 0.75) * 0.032;
    const ambientPitch = Math.cos(this.time * 0.55) * 0.018;
    const mult = this.megaStormActive ? 1.3 : 1.0;
    const targetRoll = ambientRoll + this.waveDirX * this.waveIntensity * 0.155 * mult;
    const targetPitch = ambientPitch - this.waveDirZ * this.waveIntensity * 0.09 * mult;
    this.shipRoll += (targetRoll - this.shipRoll) * Math.min(1, dt * 4.0);
    this.shipPitch += (targetPitch - this.shipPitch) * Math.min(1, dt * 4.0);

    if (this.state === 'lobby' || this.state === 'game_over') {
      for (const p of this.players.values()) {
        if (p.emoteTimer > 0) { p.emoteTimer -= dt; if (p.emoteTimer <= 0) p.emote = null; }
      }
      return;
    }

    if (this.state === 'countdown') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.state = 'playing';
        this.onEvent(this.code, 'sfx', { name: 'go' });
      }
      return;
    }

    // === PLAYING ===
    this.roundTimeLeft = Math.max(0, this.roundTimeLeft - dt);

    for (const p of this.players.values()) {
      if (p.emoteTimer > 0) { p.emoteTimer -= dt; if (p.emoteTimer <= 0) p.emote = null; }
      if (p.isBot) this.updateBotAI(p, dt);
      if (!p.alive) continue;

      // Task channeling
      if (p.activeTaskId) {
        const cfg = TASKS.find(t => t.id === p.activeTaskId);
        if (!cfg || Math.hypot(p.x - cfg.x, p.z - cfg.z) > PHYSICS.TASK_RANGE + 0.6 || Math.abs(p.y - cfg.y) > 1.8) {
          p.activeTaskId = null;
          p.activeTaskProgress = 0;
        } else {
          p.activeTaskProgress += dt / cfg.duration;
          if (p.activeTaskProgress >= 1) {
            const pt = p.tasks.find(t => t.id === cfg.id);
            if (pt) pt.done = true;
            p.activeTaskId = null;
            p.activeTaskProgress = 0;
            p.shield = true;
            p.score += 10;
            // Completing a stabilization task calms the current rogue wave!
            this.waveIntensity = Math.max(0, this.waveIntensity - 0.45);
            this.onEvent(this.code, 'sfx', { name: 'coin' });
            this.onEvent(this.code, 'toast', { text: `🛡️ ${p.name} 完成抢修，获得护盾并稳住了船体！` });
          }
        }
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

      if (p.stunTimer <= 0 && mLen > 0.05) {
        const targetYaw = Math.atan2(mx, mz);
        let diff = targetYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, dt * 14);
      }

      const inPool = isInPool(p.x, p.z) && p.y <= 0.1;
      const maxSpeed = PHYSICS.MOVE_SPEED * (inPool ? PHYSICS.POOL_SPEED_MULT : 1.0);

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
        for (const other of this.players.values()) {
          if (other.id === p.id || !other.alive || other.invulnTimer > 0) continue;
          const dx = other.x - p.x;
          const dz = other.z - p.z;
          const dist = Math.hypot(dx, dz);
          if (dist < PHYSICS.BUMP_RADIUS && Math.abs(other.y - p.y) < 1.8) {
            if (other.shield) {
              other.shield = false;
              this.onEvent(this.code, 'sfx', { name: 'boing' });
              continue;
            }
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
          }
        }
      }
      p.input.bump = false;

      if (p.input.jump && p.grounded && p.stunTimer <= 0) {
        p.vy = PHYSICS.JUMP_FORCE;
        p.grounded = false;
        this.onEvent(this.code, 'sfx', { name: 'jump' });
      }
      p.input.jump = false;

      if (p.dashTimer <= 0 && p.stunTimer <= 0) {
        p.vx += (mx * maxSpeed - p.vx) * Math.min(1, dt * (p.grounded ? PHYSICS.ACCEL / 2.2 : 5.5));
        p.vz += (mz * maxSpeed - p.vz) * Math.min(1, dt * (p.grounded ? PHYSICS.ACCEL / 2.2 : 5.5));
      } else {
        p.vx *= Math.pow(0.28, dt);
        p.vz *= Math.pow(0.28, dt);
      }

      // Storm wave sliding force (shielded animals resist half the slide!)
      if (this.waveIntensity > 0.08) {
        const shieldMult = p.shield ? 0.45 : 1.0;
        const deckMult = p.y >= 4.2 ? 0.75 : 1.0; // Higher decks slightly safer from deck wash!
        p.vx += this.waveDirX * this.waveIntensity * PHYSICS.WAVE_SLIDE_FORCE * shieldMult * deckMult * dt;
        p.vz += this.waveDirZ * this.waveIntensity * PHYSICS.WAVE_SLIDE_FORCE * shieldMult * deckMult * dt;
      }

      const prevY = p.y;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.vy -= PHYSICS.GRAVITY * dt;
      p.y += p.vy * dt;

      this.resolveStaticCollisions(p, PHYSICS.PLAYER_RADIUS);

      const supportY = getSupportHeightAt(p.x, p.z, prevY, 0.72);
      if (supportY !== null && p.y <= supportY && p.vy <= 0 && prevY >= supportY - 0.85) {
        p.y = supportY;
        p.vy = 0;
        p.grounded = true;
      } else if (supportY === null || p.y > supportY + 0.14) {
        p.grounded = false;
      }

      // Jump pads
      if (p.vy <= 2.0) {
        for (const jp of SHIP.JUMP_PADS) {
          if (Math.hypot(p.x - jp.x, p.z - jp.z) < jp.r + 0.35 && Math.abs(p.y - jp.y) < 0.75) {
            p.vy = jp.power;
            p.grounded = false;
            this.onEvent(this.code, 'sfx', { name: 'boing' });
            break;
          }
        }
      }

      // Fell overboard into the stormy ocean!
      if (p.y < SHIP.WATER_Y) {
        p.alive = false;
        p.activeTaskId = null;
        if (p.lastHitBy && this.time - p.lastHitTime < 5.0) {
          const attacker = this.players.get(p.lastHitBy);
          if (attacker) { attacker.kills += 1; attacker.score += 15; }
        }
        this.onEvent(this.code, 'splash', { x: p.x, z: p.z, name: p.name });
        this.onEvent(this.code, 'sfx', { name: 'splash' });
      }
    }

    // Player vs player dash collisions
    const alivePlayers = [...this.players.values()].filter(p => p.alive);
    for (let i = 0; i < alivePlayers.length; i++) {
      for (let j = i + 1; j < alivePlayers.length; j++) {
        const a = alivePlayers[i];
        const b = alivePlayers[j];
        if (Math.abs(a.y - b.y) > 1.4) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minD = PHYSICS.PLAYER_RADIUS * 2;
        if (dist < minD && dist > 0.0001) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = (minD - dist) * 0.52;
          a.x -= nx * overlap; a.z -= nz * overlap;
          b.x += nx * overlap; b.z += nz * overlap;

          if (a.dashTimer > 0 && b.invulnTimer <= 0) {
            if (b.shield) {
              b.shield = false;
              a.dashTimer = 0;
              this.onEvent(this.code, 'sfx', { name: 'boing' });
            } else {
              b.vx = nx * PHYSICS.DASH_KNOCKBACK; b.vz = nz * PHYSICS.DASH_KNOCKBACK;
              b.vy = 5.4; b.grounded = false; b.stunTimer = 0.28;
              b.lastHitBy = a.id; b.lastHitTime = this.time;
              a.dashTimer = 0; a.vx *= -0.2; a.vz *= -0.2;
              this.onEvent(this.code, 'hit', { x: (a.x + b.x) / 2, y: a.y + 0.8, z: (a.z + b.z) / 2 });
              this.onEvent(this.code, 'sfx', { name: 'hit' });
            }
          } else if (b.dashTimer > 0 && a.invulnTimer <= 0) {
            if (a.shield) {
              a.shield = false;
              b.dashTimer = 0;
              this.onEvent(this.code, 'sfx', { name: 'boing' });
            } else {
              a.vx = -nx * PHYSICS.DASH_KNOCKBACK; a.vz = -nz * PHYSICS.DASH_KNOCKBACK;
              a.vy = 5.4; a.grounded = false; a.stunTimer = 0.28;
              a.lastHitBy = b.id; a.lastHitTime = this.time;
              b.dashTimer = 0; b.vx *= -0.2; b.vz *= -0.2;
              this.onEvent(this.code, 'hit', { x: (a.x + b.x) / 2, y: b.y + 0.8, z: (a.z + b.z) / 2 });
              this.onEvent(this.code, 'sfx', { name: 'hit' });
            }
          }
        }
      }
    }

    // Bouncing hazards
    for (const h of this.hazards) {
      h.vx += this.waveDirX * this.waveIntensity * 4.2 * dt;
      h.vz += this.waveDirZ * this.waveIntensity * 4.2 * dt;
      const spd = Math.hypot(h.vx, h.vz);
      if (spd > 6.6) { h.vx = (h.vx / spd) * 6.6; h.vz = (h.vz / spd) * 6.6; }
      if (spd < 2.6) { h.vx *= 1.02; h.vz *= 1.02; }

      h.x += h.vx * dt;
      h.z += h.vz * dt;
      const hw = getShipHalfWidthAtZ(h.z) - h.r;
      if (Math.abs(h.x) > hw) { h.x = Math.sign(h.x) * hw; h.vx *= -0.95; }
      if (h.z > SHIP.MAX_Z - h.r) { h.z = SHIP.MAX_Z - h.r; h.vz *= -0.95; }
      if (h.z < -10.5 + h.r) { h.z = -10.5 + h.r; h.vz *= -0.95; }
      h.y = (getSupportHeightAt(h.x, h.z, 0.4, 0.5) ?? 0) + h.r * 0.85;

      for (const p of alivePlayers) {
        if (Math.abs(p.y - h.y) > 1.4) continue;
        const dx = p.x - h.x;
        const dz = p.z - h.z;
        const d = Math.hypot(dx, dz);
        if (d < h.r + PHYSICS.PLAYER_RADIUS && d > 0.001) {
          const nx = dx / d;
          const nz = dz / d;
          if (!p.shield) {
            p.vx += nx * 8.5; p.vz += nz * 8.5; p.vy = Math.max(p.vy, 3.6);
          }
          h.vx -= nx * 3.5; h.vz -= nz * 3.5;
          this.onEvent(this.code, 'sfx', { name: 'boing' });
        }
      }
    }

    // Win conditions (pure real-time, zero voting!)
    if (this.mode === 'sabotage') {
      const aliveCrew = alivePlayers.filter(p => p.role === 'crew').length;
      const aliveTM = alivePlayers.filter(p => p.role === 'troublemaker').length;
      const rep = this.getRepairProgress();
      if (rep.total > 0 && rep.done >= rep.total) {
        this.finishGame('🐾 船员动物胜利！', '三层甲板全部抢修稳固，成功抵御暴风！');
      } else if (aliveTM === 0) {
        this.finishGame('🐾 船员动物胜利！', '所有捣蛋动物已被推下大海！');
      } else if (aliveCrew === 0 || this.roundTimeLeft <= 0) {
        this.finishGame('⛈️ 捣蛋动物胜利！', '游轮在骇浪中失控，船员没能完成抢修！');
      }
    } else {
      if (alivePlayers.length <= 1 || this.roundTimeLeft <= 0) {
        const ranked = [...alivePlayers].sort((a, b) => b.score - a.score);
        const w = ranked[0];
        this.finishGame(w ? `🏆 ${w.name} 成为骇浪求生王！` : '🌊 全员落水！', '暴风海航行结束！');
      }
    }
  }

  finishGame(title, reason) {
    this.state = 'game_over';
    this.winnerText = title;
    this.winReason = reason;
    this.waveAlert = false;
    this.waveIntensity = 0;
    this.megaStormActive = false;
    this.onEvent(this.code, 'sfx', { name: 'victory' });
    this.onEvent(this.code, 'confetti', {});
  }

  getSnapshotFor(viewerId) {
    const viewer = this.players.get(viewerId);
    const viewerIsTM = this.mode === 'sabotage' && viewer?.role === 'troublemaker';
    const revealAll = this.state === 'game_over';

    const players = [];
    for (const p of this.players.values()) {
      const canSeeRole = revealAll || p.id === viewerId || (viewerIsTM && p.role === 'troublemaker');
      players.push({
        id: p.id,
        name: p.name,
        animal: p.animal,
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
        shield: p.shield,
        role: canSeeRole ? p.role : null,
        score: p.score,
        kills: p.kills,
        dashing: p.dashTimer > 0,
        dashCd: Number(p.dashCooldown.toFixed(2)),
        bumpCd: Number(p.bumpCooldown.toFixed(2)),
        stunned: p.stunTimer > 0,
        emote: p.emote
      });
    }

    let nearTaskId = null;
    if (viewer && viewer.alive && viewer.role !== 'troublemaker' && this.state === 'playing') {
      for (const pt of viewer.tasks) {
        if (pt.done) continue;
        const cfg = TASKS.find(t => t.id === pt.id);
        if (cfg && Math.hypot(viewer.x - cfg.x, viewer.z - cfg.z) < PHYSICS.TASK_RANGE && Math.abs(viewer.y - cfg.y) < 1.6) {
          nearTaskId = cfg.id;
          break;
        }
      }
    }

    return {
      code: this.code,
      hostId: this.hostId,
      state: this.state,
      mode: this.mode,
      botTargetCount: this.botTargetCount,
      troublemakerCount: this.troublemakerCount,
      phaseTimer: Number(this.phaseTimer.toFixed(1)),
      roundTimeLeft: Number(this.roundTimeLeft.toFixed(1)),
      shipRoll: Number(this.shipRoll.toFixed(4)),
      shipPitch: Number(this.shipPitch.toFixed(4)),
      waveAlert: this.waveAlert,
      waveIntensity: Number(this.waveIntensity.toFixed(2)),
      megaStormActive: this.megaStormActive,
      megaStormCooldown: Number(this.megaStormCooldown.toFixed(1)),
      repairProgress: this.getRepairProgress(),
      winnerText: this.winnerText,
      winReason: this.winReason,
      players,
      hazards: this.hazards.map(h => ({
        id: h.id, x: Number(h.x.toFixed(2)), y: Number(h.y.toFixed(2)), z: Number(h.z.toFixed(2)), r: h.r, kind: h.kind
      })),
      me: viewer ? {
        id: viewer.id,
        role: viewer.role,
        alive: viewer.alive,
        shield: viewer.shield,
        tasks: viewer.tasks,
        activeTaskId: viewer.activeTaskId,
        activeTaskProgress: Number(viewer.activeTaskProgress.toFixed(2)),
        deckLabel: getDeckLabel(viewer.y),
        nearTaskId
      } : null
    };
  }
}
