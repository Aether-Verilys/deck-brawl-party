import {
  SHIP,
  PHYSICS,
  ITEMS,
  ITEM_POOL,
  WEATHER_CARDS,
  CRATE_SPOTS,
  SCORING,
  ANIMALS,
  ANIMAL_IDS,
  PLAYER_COLORS,
  HAT_STYLES,
  SPAWN_POINTS,
  EMOTES,
  isInPool,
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
    id,
    name,
    animal,
    color,
    hat,
    isBot,
    x: sp.x, y: sp.y, z: sp.z,
    vx: 0, vy: 0, vz: 0,
    yaw: Math.atan2(-sp.x, -sp.z),
    grounded: true,
    alive: true,
    hp: 100,
    shield: false,
    // Iconic Lifeboat (骇浪求生桌游) secret identity cards!
    allyId: null,
    rivalId: null,
    inventory: [], // array of item IDs (max 3)
    knockouts: 0,
    dashTimer: 0,
    dashCooldown: 0,
    bumpCooldown: 0,
    stunTimer: 0,
    invulnTimer: 0,
    lastHitBy: null,
    lastHitTime: 0,
    deathReason: '',
    emote: null,
    emoteTimer: 0,
    input: { moveX: 0, moveZ: 0, jump: false, dash: false, bump: false },
    botBrain: { targetX: sp.x, targetZ: sp.z, timer: 0 }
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
    this.phaseTimer = 0;
    this.voyageTimeLeft = PHYSICS.VOYAGE_DURATION;

    // Weather Deck (Lifeboat Navigation/Weather cards!)
    this.weather = WEATHER_CARDS[0];
    this.weatherTimeLeft = 12;
    this.shipRoll = 0;
    this.shipPitch = 0;
    this.waveIntensity = 0;
    this.waveDirX = 1;
    this.waveDirZ = 0;
    this.dayNum = 1;

    this.players = new Map();
    this.crates = []; // [{ id, itemId, x, y, z }]
    this.hazards = [];
    this.nextCrateId = 1;
    this.nextHazardId = 1;
    this.finalResults = [];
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
        id: botId,
        name: aMeta ? aMeta.name : `动物${idx + 1}`,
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
    this.phaseTimer = 4.6;
    this.voyageTimeLeft = PHYSICS.VOYAGE_DURATION;
    this.dayNum = 1;
    this.weather = WEATHER_CARDS[0];
    this.weatherTimeLeft = this.weather.duration;
    this.waveIntensity = 0;
    this.shipRoll = 0;
    this.shipPitch = 0;
    this.finalResults = [];

    // Deal SECRET Ally & Rival cards (exact Lifeboat spirit!)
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
      p.alive = true;
      p.hp = 100;
      p.shield = false;
      p.inventory = [];
      p.knockouts = 0;
      p.dashTimer = 0;
      p.dashCooldown = 0;
      p.bumpCooldown = 0;
      p.stunTimer = 0;
      p.invulnTimer = 0.8;
      p.deathReason = '';
      p.lastHitBy = null;
    });

    this.crates = [];
    this.spawnCrates(7);
    this.hazards = [];
    this.spawnHazards(2);

    this.onEvent(this.code, 'sfx', { name: 'horn' });
  }

  returnToLobby() {
    this.state = 'lobby';
    this.waveIntensity = 0;
    this.crates = [];
    this.hazards = [];
    let idx = 0;
    for (const p of this.players.values()) {
      const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      p.x = sp.x; p.y = sp.y; p.z = sp.z;
      p.vx = p.vy = p.vz = 0;
      p.alive = true;
      p.hp = 100;
      p.shield = false;
      idx++;
    }
    this.syncBots();
  }

  spawnCrates(count) {
    const spots = shuffle(CRATE_SPOTS);
    for (let i = 0; i < count; i++) {
      if (this.crates.length >= 9) return;
      const sp = spots[i % spots.length];
      const occupied = this.crates.some(c => Math.hypot(c.x - sp.x, c.z - sp.z) < 1.5 && Math.abs(c.y - sp.y) < 1.5);
      if (occupied) continue;
      const itemId = ITEM_POOL[Math.floor(Math.random() * ITEM_POOL.length)];
      this.crates.push({ id: this.nextCrateId++, itemId, x: sp.x, y: sp.y, z: sp.z });
    }
  }

  spawnHazards(count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      this.hazards.push({
        id: this.nextHazardId++,
        x: i % 2 === 0 ? -4.5 : 4.5,
        z: -6 + Math.random() * 14,
        y: 0.72,
        vx: Math.cos(angle) * 3.8,
        vz: Math.sin(angle) * 3.8,
        r: 0.72,
        kind: i % 2 === 0 ? 'beachball' : 'ring'
      });
    }
  }

  flipNextWeather() {
    this.dayNum += 1;
    // Rotate through Lifeboat weather deck
    const pool = WEATHER_CARDS.filter(w => w.id !== this.weather.id);
    this.weather = pool[Math.floor(Math.random() * pool.length)];
    this.weatherTimeLeft = this.weather.duration;

    if (this.weather.id === 'wave' || this.weather.id === 'storm') {
      const side = Math.floor(Math.random() * 4);
      if (side === 0) { this.waveDirX = 1; this.waveDirZ = 0; }
      else if (side === 1) { this.waveDirX = -1; this.waveDirZ = 0; }
      else if (side === 2) { this.waveDirX = 0.7; this.waveDirZ = 0.7; }
      else { this.waveDirX = -0.7; this.waveDirZ = 0.7; }
      this.onEvent(this.code, 'sfx', { name: 'wave' });
    } else if (this.weather.id === 'calm') {
      this.spawnCrates(4);
      this.onEvent(this.code, 'sfx', { name: 'coin' });
    }
    this.onEvent(this.code, 'toast', { text: `📜 第 ${this.dayNum} 天天气牌：${this.weather.icon} ${this.weather.name}！` });
  }

  attemptLoot(playerId) {
    if (this.state !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive) return;
    if (p.inventory.length >= PHYSICS.MAX_INVENTORY) {
      if (!p.isBot) this.onEvent(this.code, 'toast_one', { playerId, text: '🎒 背包已满 (最多3张物资牌)，先使用一张吧！' });
      return;
    }

    for (let i = 0; i < this.crates.length; i++) {
      const c = this.crates[i];
      if (Math.hypot(p.x - c.x, p.z - c.z) < PHYSICS.LOOT_RANGE && Math.abs(p.y - c.y) < 1.8) {
        this.crates.splice(i, 1);
        p.inventory.push(c.itemId);
        const item = ITEMS[c.itemId];
        this.onEvent(this.code, 'sfx', { name: 'coin' });
        if (!p.isBot) this.onEvent(this.code, 'toast_one', { playerId, text: `🎁 获得物资：${item.icon} ${item.name}！` });
        return;
      }
    }
  }

  useItem(playerId, slotIndex) {
    if (this.state !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive) return;
    const idx = Number(slotIndex);
    if (idx < 0 || idx >= p.inventory.length) return;

    const itemId = p.inventory[idx];
    if (itemId === 'jewel') return; // Passive score item!
    p.inventory.splice(idx, 1);

    if (itemId === 'water') {
      p.hp = Math.min(100, p.hp + 38);
      this.onEvent(this.code, 'sfx', { name: 'coin' });
      this.onEvent(this.code, 'toast', { text: `💧 ${p.name} 喝下淡水，体力恢复！` });
    } else if (itemId === 'lifebuoy') {
      p.shield = true;
      this.onEvent(this.code, 'sfx', { name: 'boing' });
      this.onEvent(this.code, 'toast', { text: `🛟 ${p.name} 套上救生圈护盾！` });
    } else if (itemId === 'oar') {
      this.waveIntensity = Math.max(0, this.waveIntensity - 0.65);
      p.dashCooldown = 0;
      p.bumpCooldown = 0;
      this.onEvent(this.code, 'sfx', { name: 'go' });
      this.onEvent(this.code, 'toast', { text: `🚣 ${p.name} 用力划桨，稳住了船身！` });
    } else if (itemId === 'flare') {
      this.onEvent(this.code, 'bump', { x: p.x, y: p.y, z: p.z });
      this.onEvent(this.code, 'sfx', { name: 'hit' });
      this.onEvent(this.code, 'toast', { text: `🧨 ${p.name} 引爆了信号弹冲击波！` });
      for (const other of this.players.values()) {
        if (other.id === p.id || !other.alive) continue;
        const dx = other.x - p.x;
        const dz = other.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 5.5 && Math.abs(other.y - p.y) < 2.2) {
          const nx = d > 0.01 ? dx / d : 1;
          const nz = d > 0.01 ? dz / d : 0;
          other.vx += nx * 16.5; other.vz += nz * 16.5; other.vy = 6.2;
          other.grounded = false; other.stunTimer = 0.35;
          other.lastHitBy = p.id; other.lastHitTime = this.time;
        }
      }
    }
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
          p.x = cx + (dx / dist) * r;
          p.z = cz + (dz / dist) * r;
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
    bot.input.moveX = 0; bot.input.moveZ = 0;
    bot.input.jump = false; bot.input.dash = false; bot.input.bump = false;
    if (!bot.alive) return;

    // Auto-use survival items!
    const waterIdx = bot.inventory.indexOf('water');
    if (waterIdx !== -1 && bot.hp < 55) this.useItem(bot.id, waterIdx);
    const buoyIdx = bot.inventory.indexOf('lifebuoy');
    if (buoyIdx !== -1 && !bot.shield) this.useItem(bot.id, buoyIdx);

    const hw = getShipHalfWidthAtZ(bot.z);
    if (Math.abs(bot.x) > hw - 2.3 || bot.z > SHIP.MAX_Z - 2.4 || bot.z < -17.0) {
      const d = Math.hypot(-bot.x, 1.0 - bot.z) || 1;
      bot.input.moveX = -bot.x / d;
      bot.input.moveZ = (1.0 - bot.z) / d;
      return;
    }

    // Resist big wave
    if (this.waveIntensity > 0.35) {
      bot.input.moveX = clamp(-this.waveDirX * 0.9 - bot.x * 0.12, -1, 1);
      bot.input.moveZ = clamp(-this.waveDirZ * 0.9 - bot.z * 0.1, -1, 1);
      return;
    }

    // Go loot nearby supply crate if inventory not full
    if (bot.inventory.length < PHYSICS.MAX_INVENTORY && this.crates.length > 0) {
      let bestC = null; let bestD = 9;
      for (const c of this.crates) {
        const d = Math.hypot(c.x - bot.x, c.z - bot.z);
        if (d < bestD) { bestD = d; bestC = c; }
      }
      if (bestC) {
        if (bestD < PHYSICS.LOOT_RANGE) { this.attemptLoot(bot.id); return; }
        bot.input.moveX = (bestC.x - bot.x) / (bestD || 1);
        bot.input.moveZ = (bestC.z - bot.z) / (bestD || 1);
        return;
      }
    }

    // Actively hunt secret RIVAL (avoid pushing secret ALLY!)
    const rival = this.players.get(bot.rivalId);
    if (rival && rival.alive) {
      const dx = rival.x - bot.x;
      const dz = rival.z - bot.z;
      const d = Math.hypot(dx, dz) || 1;
      bot.input.moveX = dx / d;
      bot.input.moveZ = dz / d;
      if (d < 3.6 && bot.dashCooldown <= 0 && Math.random() < 0.065) bot.input.dash = true;
      if (d < 2.8 && bot.bumpCooldown <= 0 && Math.random() < 0.05) bot.input.bump = true;
    }
  }

  step(dt) {
    this.time += dt;

    if (this.state === 'lobby' || this.state === 'game_over') {
      this.shipRoll = Math.sin(this.time * 0.7) * 0.028;
      this.shipPitch = Math.cos(this.time * 0.5) * 0.016;
      for (const p of this.players.values()) {
        if (p.emoteTimer > 0) { p.emoteTimer -= dt; if (p.emoteTimer <= 0) p.emote = null; }
      }
      return;
    }

    if (this.state === 'secret_reveal') {
      this.phaseTimer -= dt;
      this.shipRoll = Math.sin(this.time * 0.7) * 0.028;
      this.shipPitch = Math.cos(this.time * 0.5) * 0.016;
      if (this.phaseTimer <= 0) {
        this.state = 'playing';
        this.onEvent(this.code, 'sfx', { name: 'go' });
      }
      return;
    }

    // === PLAYING ===
    this.voyageTimeLeft = Math.max(0, this.voyageTimeLeft - dt);
    this.weatherTimeLeft -= dt;
    if (this.weatherTimeLeft <= 0) {
      this.flipNextWeather();
    }

    const targetWave = this.weather.id === 'storm' ? 0.95 : (this.weather.id === 'wave' ? 0.85 : 0);
    this.waveIntensity += (targetWave - this.waveIntensity) * Math.min(1, dt * 1.4);

    const ambientRoll = Math.sin(this.time * 0.75) * 0.032;
    const ambientPitch = Math.cos(this.time * 0.55) * 0.018;
    this.shipRoll += (ambientRoll + this.waveDirX * this.waveIntensity * 0.145 - this.shipRoll) * Math.min(1, dt * 3.5);
    this.shipPitch += (ambientPitch - this.waveDirZ * this.waveIntensity * 0.08 - this.shipPitch) * Math.min(1, dt * 3.5);

    if (this.crates.length < 4 && Math.random() < dt * 0.35) this.spawnCrates(2);

    for (const p of this.players.values()) {
      if (p.emoteTimer > 0) { p.emoteTimer -= dt; if (p.emoteTimer <= 0) p.emote = null; }
      if (p.isBot) this.updateBotAI(p, dt);
      if (!p.alive) continue;

      // Weather effect: 🥵 Scorching Sun drains HP on exposed upper decks (0层底舱阴凉处 immune!)
      if (this.weather.id === 'sun' && p.y >= 1.8) {
        p.hp = Math.max(0, p.hp - dt * 5.2);
        if (p.hp <= 0) {
          p.alive = false;
          p.deathReason = '中暑晕倒';
          this.onEvent(this.code, 'sfx', { name: 'splash' });
          this.onEvent(this.code, 'toast', { text: `🥵 ${p.name} 在甲板上晒晕倒下了！快躲进0层底舱！` });
          continue;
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
            if (other.shield) { other.shield = false; this.onEvent(this.code, 'sfx', { name: 'boing' }); continue; }
            const nx = dist > 0.001 ? dx / dist : 1;
            const nz = dist > 0.001 ? dz / dist : 0;
            const power = PHYSICS.BUMP_KNOCKBACK * (this.weather.id === 'storm' ? 1.2 : 1.0);
            other.vx += nx * power; other.vz += nz * power; other.vy = Math.max(other.vy, 5.2);
            other.grounded = false; other.stunTimer = 0.25; other.hp = Math.max(10, other.hp - 8);
            other.lastHitBy = p.id; other.lastHitTime = this.time;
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
        p.vx += (mx * maxSpeed - p.vx) * Math.min(1, dt * (p.grounded ? PHYSICS.ACCEL / 2.2 : 5.5));
        p.vz += (mz * maxSpeed - p.vz) * Math.min(1, dt * (p.grounded ? PHYSICS.ACCEL / 2.2 : 5.5));
      } else {
        p.vx *= Math.pow(0.28, dt); p.vz *= Math.pow(0.28, dt);
      }

      if (this.waveIntensity > 0.08) {
        const shieldMult = p.shield ? 0.45 : 1.0;
        const deckMult = p.y < -1.4 ? 0.42 : (p.y >= 4.9 ? 0.78 : 1.0);
        p.vx += this.waveDirX * this.waveIntensity * PHYSICS.WAVE_SLIDE_FORCE * shieldMult * deckMult * dt;
        p.vz += this.waveDirZ * this.waveIntensity * PHYSICS.WAVE_SLIDE_FORCE * shieldMult * deckMult * dt;
      }

      const prevY = p.y;
      p.x += p.vx * dt; p.z += p.vz * dt;
      p.vy -= PHYSICS.GRAVITY * dt; p.y += p.vy * dt;

      this.resolveStaticCollisions(p, PHYSICS.PLAYER_RADIUS);

      const supportY = getSupportHeightAt(p.x, p.z, prevY, 0.78);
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

      if (p.y < SHIP.WATER_Y) {
        p.alive = false;
        p.deathReason = '坠入大海';
        if (p.lastHitBy && this.time - p.lastHitTime < 5.0) {
          const attacker = this.players.get(p.lastHitBy);
          if (attacker) attacker.knockouts += 1;
        }
        this.onEvent(this.code, 'splash', { x: p.x, z: p.z, name: p.name });
        this.onEvent(this.code, 'sfx', { name: 'splash' });
      }
    }

    // Player vs player dash knockback
    const alivePlayers = [...this.players.values()].filter(p => p.alive);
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
            if (b.shield) { b.shield = false; a.dashTimer = 0; this.onEvent(this.code, 'sfx', { name: 'boing' }); }
            else {
              b.vx = nx * PHYSICS.DASH_KNOCKBACK; b.vz = nz * PHYSICS.DASH_KNOCKBACK;
              b.vy = 5.4; b.grounded = false; b.stunTimer = 0.28; b.hp = Math.max(10, b.hp - 12);
              b.lastHitBy = a.id; b.lastHitTime = this.time; a.dashTimer = 0;
              this.onEvent(this.code, 'hit', { x: (a.x + b.x) / 2, y: a.y + 0.8, z: (a.z + b.z) / 2 });
              this.onEvent(this.code, 'sfx', { name: 'hit' });
            }
          } else if (b.dashTimer > 0 && a.invulnTimer <= 0) {
            if (a.shield) { a.shield = false; b.dashTimer = 0; this.onEvent(this.code, 'sfx', { name: 'boing' }); }
            else {
              a.vx = -nx * PHYSICS.DASH_KNOCKBACK; a.vz = -nz * PHYSICS.DASH_KNOCKBACK;
              a.vy = 5.4; a.grounded = false; a.stunTimer = 0.28; a.hp = Math.max(10, a.hp - 12);
              a.lastHitBy = b.id; a.lastHitTime = this.time; b.dashTimer = 0;
              this.onEvent(this.code, 'hit', { x: (a.x + b.x) / 2, y: b.y + 0.8, z: (a.z + b.z) / 2 });
              this.onEvent(this.code, 'sfx', { name: 'hit' });
            }
          }
        }
      }
    }

    // Hazards
    for (const h of this.hazards) {
      h.vx += this.waveDirX * this.waveIntensity * 4.2 * dt;
      h.vz += this.waveDirZ * this.waveIntensity * 4.2 * dt;
      const spd = Math.hypot(h.vx, h.vz);
      if (spd > 6.6) { h.vx = (h.vx / spd) * 6.6; h.vz = (h.vz / spd) * 6.6; }
      if (spd < 2.6) { h.vx *= 1.02; h.vz *= 1.02; }
      h.x += h.vx * dt; h.z += h.vz * dt;
      const hw = getShipHalfWidthAtZ(h.z) - h.r;
      if (Math.abs(h.x) > hw) { h.x = Math.sign(h.x) * hw; h.vx *= -0.95; }
      if (h.z > SHIP.MAX_Z - h.r) { h.z = SHIP.MAX_Z - h.r; h.vz *= -0.95; }
      if (h.z < -16.5 + h.r) { h.z = -16.5 + h.r; h.vz *= -0.95; }
      h.y = (getSupportHeightAt(h.x, h.z, 0.4, 0.5) ?? 0) + h.r * 0.85;
      for (const p of alivePlayers) {
        if (Math.abs(p.y - h.y) > 1.4) continue;
        const d = Math.hypot(p.x - h.x, p.z - h.z);
        if (d < h.r + PHYSICS.PLAYER_RADIUS && d > 0.001) {
          const nx = (p.x - h.x) / d; const nz = (p.z - h.z) / d;
          if (!p.shield) { p.vx += nx * 8.5; p.vz += nz * 8.5; p.vy = Math.max(p.vy, 3.6); }
          h.vx -= nx * 3.5; h.vz -= nz * 3.5;
          this.onEvent(this.code, 'sfx', { name: 'boing' });
        }
      }
    }

    // Rescue ship arrives OR <= 1 animal left -> Classic Lifeboat Secret Scoring!
    if (this.voyageTimeLeft <= 0 || alivePlayers.length <= 1) {
      this.finishVoyage();
    }
  }

  finishVoyage() {
    this.state = 'game_over';
    this.waveIntensity = 0;

    // Tally true Lifeboat secret objectives!
    const results = [];
    for (const p of this.players.values()) {
      const ally = this.players.get(p.allyId);
      const rival = this.players.get(p.rivalId);
      const survivePts = p.alive ? SCORING.SURVIVE_SELF : 0;
      const allyPts = ally?.alive ? SCORING.ALLY_ALIVE : 0;
      const rivalPts = (rival && !rival.alive) ? SCORING.RIVAL_OVERBOARD : 0;
      const itemPts = p.alive ? p.inventory.reduce((sum, id) => sum + (ITEMS[id]?.score || 0), 0) : 0;
      const koPts = p.knockouts * SCORING.KNOCKOUT_BONUS;
      const total = survivePts + allyPts + rivalPts + itemPts + koPts;

      results.push({
        id: p.id,
        name: p.name,
        animal: p.animal,
        alive: p.alive,
        allyName: ally?.name || '-',
        allyAlive: Boolean(ally?.alive),
        rivalName: rival?.name || '-',
        rivalOut: Boolean(rival && !rival.alive),
        survivePts,
        allyPts,
        rivalPts,
        itemPts,
        koPts,
        total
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

    let nearCrateId = null;
    if (viewer && viewer.alive && this.state === 'playing') {
      for (const c of this.crates) {
        if (Math.hypot(viewer.x - c.x, viewer.z - c.z) < PHYSICS.LOOT_RANGE && Math.abs(viewer.y - c.y) < 1.8) {
          nearCrateId = c.id;
          break;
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
      dayNum: this.dayNum,
      weather: this.weather,
      shipRoll: Number(this.shipRoll.toFixed(4)),
      shipPitch: Number(this.shipPitch.toFixed(4)),
      waveIntensity: Number(this.waveIntensity.toFixed(2)),
      crates: this.crates,
      hazards: this.hazards,
      finalResults: this.finalResults,
      players: [...this.players.values()].map(p => ({
        id: p.id, name: p.name, animal: p.animal, color: p.color, hat: p.hat, isBot: p.isBot,
        x: Number(p.x.toFixed(2)), y: Number(p.y.toFixed(2)), z: Number(p.z.toFixed(2)),
        vx: Number(p.vx.toFixed(2)), vz: Number(p.vz.toFixed(2)), yaw: Number(p.yaw.toFixed(2)),
        grounded: p.grounded, alive: p.alive, hp: Math.round(p.hp), shield: p.shield,
        dashing: p.dashTimer > 0, dashCd: Number(p.dashCooldown.toFixed(2)),
        bumpCd: Number(p.bumpCooldown.toFixed(2)), stunned: p.stunTimer > 0, emote: p.emote
      })),
      me: viewer ? {
        id: viewer.id,
        alive: viewer.alive,
        hp: Math.round(viewer.hp),
        shield: viewer.shield,
        inventory: viewer.inventory,
        deckLabel: getDeckLabel(viewer.y),
        nearCrateId,
        ally: ally ? { id: ally.id, name: ally.name, animal: ally.animal, alive: ally.alive } : null,
        rival: rival ? { id: rival.id, name: rival.name, animal: rival.animal, alive: rival.alive } : null
      } : null
    };
  }
}
