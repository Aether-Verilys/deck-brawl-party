import {
  SHIP,
  PHYSICS,
  TASKS,
  ROLES,
  EMERGENCY_BELL,
  PLAYER_COLORS,
  HAT_STYLES,
  SPAWN_POINTS,
  EMOTES,
  isInPool,
  getSupportHeightAt,
  getDeckLabel,
  getShipHalfWidthAtZ
} from '../shared/constants.js';

const BOT_NAMES = [
  '大白鹅', '烤鸭王', '水手嘎嘎', '船长波波',
  '侦探毛球', '小黄鸭', '厨神鹅', '海盗嘎子'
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

function makePlayer({ id, name, color, hat, isBot, spawnIndex }) {
  const sp = SPAWN_POINTS[spawnIndex % SPAWN_POINTS.length];
  return {
    id,
    name,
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
    role: 'goose', // 'goose' | 'sheriff' | 'duck'
    tasks: [], // [{ id, done }]
    activeTaskId: null,
    activeTaskProgress: 0,
    killCooldown: 10,
    lastDeck: getDeckLabel(sp.y),
    emote: null,
    emoteTimer: 0,
    input: {
      moveX: 0,
      moveZ: 0,
      jump: false
    },
    botBrain: {
      targetX: sp.x,
      targetZ: sp.z,
      targetY: sp.y,
      timer: 0,
      taskWait: 0,
      chatSent: false,
      voteSent: false,
      voteDelay: 2 + Math.random() * 6,
      chatDelay: 1 + Math.random() * 5
    }
  };
}

export class GameRoom {
  constructor(code, hostId, onEvent) {
    this.code = code;
    this.hostId = hostId;
    this.onEvent = onEvent;

    this.state = 'lobby'; // 'lobby' | 'role_reveal' | 'playing' | 'meeting' | 'eject' | 'game_over'
    this.botTargetCount = 6; // 6 players is the sweet spot for Goose Goose Duck!
    this.duckCount = 1;

    this.time = 0;
    this.phaseTimer = 0;

    // Gentle ocean sway
    this.shipRoll = 0;
    this.shipPitch = 0;

    // Sabotage (lights out blackout!)
    this.sabotageActive = false;
    this.sabotageTimer = 0;
    this.sabotageCooldown = 14;

    // Meeting & voting state
    this.meetingCaller = null;
    this.meetingReason = ''; // 'body' | 'bell'
    this.meetingBodyDeck = '';
    this.meetingBodyName = '';
    this.votes = {}; // voterId -> targetId | 'skip'
    this.chatLog = []; // [{ id, name, color, text, system }]
    this.lastEject = null; // { name, role, color, tied, skipped }
    this.winnerTeam = null; // 'goose' | 'duck'
    this.winReason = '';

    this.players = new Map();
    this.bodies = []; // [{ id, victimId, name, color, x, y, z, deck }]
    this.lastActivity = Date.now();
  }

  getHumanCount() {
    let n = 0;
    for (const p of this.players.values()) if (!p.isBot) n++;
    return n;
  }

  addHuman(id, name, preferredColor, preferredHat) {
    this.lastActivity = Date.now();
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

    const cleanName = (name || '大鹅').toString().trim().slice(0, 12) || '大鹅';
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
      const usedColors = new Set([...this.players.values()].map(p => p.color));
      const color = PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[idx % PLAYER_COLORS.length];
      const usedNames = new Set([...this.players.values()].map(p => p.name));
      const name = BOT_NAMES.find(n => !usedNames.has(n)) || `鹅仔${idx + 1}`;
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

  setSettings({ botTargetCount, duckCount }) {
    if (typeof botTargetCount === 'number') {
      this.botTargetCount = clamp(Math.round(botTargetCount), 4, 8);
      this.syncBots();
    }
    if (typeof duckCount === 'number') {
      this.duckCount = clamp(Math.round(duckCount), 1, Math.min(2, Math.floor(this.players.size / 3) || 1));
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

    this.state = 'role_reveal';
    this.phaseTimer = PHYSICS.ROLE_REVEAL_DURATION;
    this.bodies = [];
    this.votes = {};
    this.chatLog = [];
    this.lastEject = null;
    this.winnerTeam = null;
    this.winReason = '';
    this.sabotageActive = false;
    this.sabotageTimer = 0;
    this.sabotageCooldown = 14;

    // Assign roles: 1-2 Ducks, 1 Sheriff (if >= 4 players), rest Geese
    const shuffled = shuffle(list);
    const actualDucks = Math.min(this.duckCount, Math.max(1, Math.floor(list.length / 4) || 1));
    shuffled.forEach((p, idx) => {
      if (idx < actualDucks) p.role = 'duck';
      else if (idx === actualDucks && list.length >= 4) p.role = 'sheriff';
      else p.role = 'goose';

      const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      p.x = sp.x;
      p.y = sp.y;
      p.z = sp.z;
      p.vx = p.vy = p.vz = 0;
      p.yaw = Math.atan2(-sp.x, -sp.z);
      p.grounded = true;
      p.alive = true;
      p.killCooldown = p.role === 'duck' ? 10 : 12;
      p.activeTaskId = null;
      p.activeTaskProgress = 0;
      p.lastDeck = getDeckLabel(sp.y);
      p.emote = null;
      p.emoteTimer = 0;

      // Assign 4 random tasks across the 3 decks!
      const chosenTasks = shuffle(TASKS).slice(0, 4).map(t => ({ id: t.id, done: false }));
      p.tasks = chosenTasks;
    });

    this.onEvent(this.code, 'sfx', { name: 'horn' });
  }

  returnToLobby() {
    this.state = 'lobby';
    this.bodies = [];
    this.sabotageActive = false;
    this.winnerTeam = null;
    let idx = 0;
    for (const p of this.players.values()) {
      const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      p.x = sp.x; p.y = sp.y; p.z = sp.z;
      p.vx = p.vy = p.vz = 0;
      p.alive = true;
      p.activeTaskId = null;
      p.activeTaskProgress = 0;
      idx++;
    }
    this.syncBots();
  }

  getTaskProgress() {
    let total = 0;
    let done = 0;
    for (const p of this.players.values()) {
      if (p.role === 'duck') continue;
      for (const t of p.tasks) {
        total += 1;
        if (t.done) done += 1;
      }
    }
    return { done, total, ratio: total > 0 ? done / total : 0 };
  }

  attemptKill(killerId) {
    if (this.state !== 'playing') return;
    const killer = this.players.get(killerId);
    if (!killer || !killer.alive) return;
    if (killer.role !== 'duck' && killer.role !== 'sheriff') return;
    if (killer.killCooldown > 0) return;

    let bestTarget = null;
    let bestDist = PHYSICS.KILL_RANGE;
    for (const p of this.players.values()) {
      if (p.id === killer.id || !p.alive) continue;
      if (killer.role === 'duck' && p.role === 'duck') continue;
      if (Math.abs(p.y - killer.y) > 1.7) continue;
      const d = Math.hypot(p.x - killer.x, p.z - killer.z);
      if (d < bestDist) {
        bestDist = d;
        bestTarget = p;
      }
    }
    if (!bestTarget) return;

    killer.killCooldown = PHYSICS.KILL_COOLDOWN;
    this.eliminateToBody(bestTarget);
    this.onEvent(this.code, 'sfx', { name: 'hit' });

    // Sheriff penalty if mistakenly shooting a good Goose!
    if (killer.role === 'sheriff' && bestTarget.role !== 'duck') {
      this.eliminateToBody(killer);
    }

    this.checkWinCondition();
  }

  eliminateToBody(victim) {
    victim.alive = false;
    victim.activeTaskId = null;
    victim.activeTaskProgress = 0;
    this.bodies.push({
      id: `body_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      victimId: victim.id,
      name: victim.name,
      color: victim.color,
      x: victim.x,
      y: victim.y,
      z: victim.z,
      deck: getDeckLabel(victim.y)
    });
  }

  attemptInteract(playerId) {
    if (this.state !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive) return;

    // 1. Check Emergency Bell on Tier 3 Sky Bridge!
    if (Math.hypot(p.x - EMERGENCY_BELL.x, p.z - EMERGENCY_BELL.z) < EMERGENCY_BELL.radius &&
        Math.abs(p.y - EMERGENCY_BELL.y) < 1.6) {
      this.callMeeting(p, 'bell', null);
      return;
    }

    // 2. Check nearby incomplete task
    if (p.role === 'duck') {
      // Ducks can fake doing a task!
      this.onEvent(this.code, 'sfx', { name: 'click' });
      return;
    }

    for (const pt of p.tasks) {
      if (pt.done) continue;
      const cfg = TASKS.find(t => t.id === pt.id);
      if (!cfg) continue;
      if (Math.hypot(p.x - cfg.x, p.z - cfg.z) < PHYSICS.TASK_RANGE && Math.abs(p.y - cfg.y) < 1.6) {
        p.activeTaskId = cfg.id;
        p.activeTaskProgress = 0;
        this.onEvent(this.code, 'sfx', { name: 'click' });
        return;
      }
    }
  }

  attemptReport(playerId) {
    if (this.state !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive) return;
    for (const b of this.bodies) {
      if (Math.hypot(p.x - b.x, p.z - b.z) < PHYSICS.REPORT_RANGE && Math.abs(p.y - b.y) < 1.8) {
        this.callMeeting(p, 'body', b);
        return;
      }
    }
  }

  attemptSabotage(playerId) {
    if (this.state !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive || p.role !== 'duck') return;
    if (this.sabotageActive || this.sabotageCooldown > 0) return;

    this.sabotageActive = true;
    this.sabotageTimer = PHYSICS.SABOTAGE_DURATION;
    this.sabotageCooldown = PHYSICS.SABOTAGE_COOLDOWN;
    this.onEvent(this.code, 'sfx', { name: 'wave' });
    this.onEvent(this.code, 'toast', { text: '🌑 游轮突然停电了！小心伪装鸭！' });
  }

  callMeeting(caller, reason, body) {
    if (this.state !== 'playing') return;
    this.state = 'meeting';
    this.phaseTimer = PHYSICS.MEETING_DURATION;
    this.meetingCaller = caller.name;
    this.meetingReason = reason;
    this.meetingBodyDeck = body ? body.deck : '';
    this.meetingBodyName = body ? body.name : '';
    this.votes = {};
    this.sabotageActive = false;

    const intro = reason === 'body'
      ? `🚨 ${caller.name} 在【${body.deck}】发现了 ${body.name} 倒下！`
      : `🔔 ${caller.name} 敲响了三层连桥的紧急船钟！`;
    this.chatLog = [{ id: 'sys', name: '系统', color: '#ffd166', text: intro, system: true }];

    for (const p of this.players.values()) {
      p.activeTaskId = null;
      p.activeTaskProgress = 0;
      p.botBrain.chatSent = false;
      p.botBrain.voteSent = false;
      p.botBrain.chatDelay = 1.4 + Math.random() * 6.0;
      p.botBrain.voteDelay = 4.0 + Math.random() * 9.0;
    }

    this.onEvent(this.code, 'sfx', { name: 'horn' });
  }

  addChat(playerId, text) {
    if (this.state !== 'meeting') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive) return;
    const clean = (text || '').toString().trim().slice(0, 60);
    if (!clean) return;
    this.chatLog.push({
      id: p.id,
      name: p.name,
      color: p.color,
      text: clean,
      system: false
    });
    if (this.chatLog.length > 40) this.chatLog.shift();
  }

  castVote(playerId, targetId) {
    if (this.state !== 'meeting') return;
    const voter = this.players.get(playerId);
    if (!voter || !voter.alive) return;
    if (this.votes[playerId]) return;
    if (targetId !== 'skip' && (!this.players.has(targetId) || !this.players.get(targetId).alive)) return;

    this.votes[playerId] = targetId;
    this.onEvent(this.code, 'sfx', { name: 'click' });

    // Check if all alive players have voted
    const aliveCount = [...this.players.values()].filter(p => p.alive).length;
    if (Object.keys(this.votes).length >= aliveCount) {
      this.resolveMeetingVotes();
    }
  }

  resolveMeetingVotes() {
    const counts = {};
    for (const target of Object.values(this.votes)) {
      counts[target] = (counts[target] || 0) + 1;
    }
    let bestTarget = 'skip';
    let bestCount = 0;
    let tied = false;
    for (const [t, c] of Object.entries(counts)) {
      if (c > bestCount) { bestCount = c; bestTarget = t; tied = false; }
      else if (c === bestCount) { tied = true; }
    }

    if (tied || bestTarget === 'skip' || !this.players.has(bestTarget)) {
      this.lastEject = { name: null, role: null, color: null, tied, skipped: !tied };
    } else {
      const victim = this.players.get(bestTarget);
      victim.alive = false;
      this.lastEject = {
        name: victim.name,
        role: victim.role,
        color: victim.color,
        tied: false,
        skipped: false
      };
      this.onEvent(this.code, 'sfx', { name: 'splash' });
    }

    this.bodies = [];
    this.state = 'eject';
    this.phaseTimer = PHYSICS.EJECT_DURATION;
  }

  checkWinCondition() {
    const alive = [...this.players.values()].filter(p => p.alive);
    const ducks = alive.filter(p => p.role === 'duck').length;
    const geese = alive.filter(p => p.role !== 'duck').length;
    const prog = this.getTaskProgress();

    if (ducks === 0) {
      this.winnerTeam = 'goose';
      this.winReason = '所有伪装鸭已被放逐！船员鹅大获全胜！';
      this.state = 'game_over';
      this.onEvent(this.code, 'sfx', { name: 'victory' });
      return true;
    }
    if (prog.total > 0 && prog.done >= prog.total) {
      this.winnerTeam = 'goose';
      this.winReason = '全部游轮任务已完成！船员鹅胜利！';
      this.state = 'game_over';
      this.onEvent(this.code, 'sfx', { name: 'victory' });
      return true;
    }
    if (ducks >= geese) {
      this.winnerTeam = 'duck';
      this.winReason = '伪装鸭已经掌控了游轮！';
      this.state = 'game_over';
      this.onEvent(this.code, 'sfx', { name: 'victory' });
      return true;
    }
    return false;
  }

  updateBotPlaying(bot, dt) {
    bot.input.moveX = 0;
    bot.input.moveZ = 0;
    bot.input.jump = false;
    if (!bot.alive) return;

    const brain = bot.botBrain;
    if (brain.taskWait > 0) {
      brain.taskWait -= dt;
      return;
    }

    // 1. Report nearby body!
    for (const b of this.bodies) {
      if (Math.hypot(bot.x - b.x, bot.z - b.z) < 4.5 && Math.abs(bot.y - b.y) < 1.8) {
        if (bot.role !== 'duck') {
          const dx = b.x - bot.x;
          const dz = b.z - bot.z;
          const d = Math.hypot(dx, dz) || 1;
          bot.input.moveX = dx / d;
          bot.input.moveZ = dz / d;
          if (d < PHYSICS.REPORT_RANGE) {
            this.callMeeting(bot, 'body', b);
            return;
          }
        }
      }
    }

    // 2. AI Duck opportunistically knocks out a lone Goose!
    if (bot.role === 'duck' && bot.killCooldown <= 0) {
      let target = null;
      let witnesses = 0;
      for (const other of this.players.values()) {
        if (other.id === bot.id || !other.alive) continue;
        const d = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (other.role !== 'duck' && d < 5.5 && Math.abs(other.y - bot.y) < 1.6) {
          if (!target) target = other;
          else witnesses++;
        }
      }
      if (target && witnesses === 0) {
        const dx = target.x - bot.x;
        const dz = target.z - bot.z;
        const d = Math.hypot(dx, dz) || 1;
        bot.input.moveX = dx / d;
        bot.input.moveZ = dz / d;
        if (d < PHYSICS.KILL_RANGE - 0.25) {
          this.attemptKill(bot.id);
        }
        return;
      }
      if (!this.sabotageActive && this.sabotageCooldown <= 0 && Math.random() < 0.004) {
        this.attemptSabotage(bot.id);
      }
    }

    // 3. Pick a task or wander destination across the 3 decks
    brain.timer -= dt;
    const dist = Math.hypot(brain.targetX - bot.x, brain.targetZ - bot.z);
    if (brain.timer <= 0 || dist < 1.2) {
      const nextTask = bot.tasks.find(t => !t.done);
      if (nextTask && bot.role !== 'duck') {
        const cfg = TASKS.find(t => t.id === nextTask.id);
        if (cfg) {
          brain.targetX = cfg.x;
          brain.targetZ = cfg.z;
          brain.targetY = cfg.y;
          brain.timer = 7.0;
          if (Math.hypot(bot.x - cfg.x, bot.z - cfg.z) < 1.8 && Math.abs(bot.y - cfg.y) < 1.5) {
            nextTask.done = true;
            brain.taskWait = 2.0;
            this.checkWinCondition();
            return;
          }
        }
      } else {
        const spot = TASKS[Math.floor(Math.random() * TASKS.length)];
        brain.targetX = spot.x + (Math.random() - 0.5) * 2.5;
        brain.targetZ = spot.z + (Math.random() - 0.5) * 2.5;
        brain.targetY = spot.y;
        brain.timer = 5.0;
      }
    }

    const dx = brain.targetX - bot.x;
    const dz = brain.targetZ - bot.z;
    const d = Math.hypot(dx, dz) || 1;
    bot.input.moveX = dx / d;
    bot.input.moveZ = dz / d;

    // Help bots use jump pads / hop occasionally to climb layers
    if (brain.targetY > bot.y + 1.0 && bot.grounded && Math.random() < 0.04) {
      bot.input.jump = true;
    }
  }

  updateBotMeeting(bot, dt) {
    if (!bot.alive) return;
    const brain = bot.botBrain;

    if (!brain.chatSent) {
      brain.chatDelay -= dt;
      if (brain.chatDelay <= 0) {
        brain.chatSent = true;
        const aliveOthers = [...this.players.values()].filter(p => p.alive && p.id !== bot.id);
        const randomName = aliveOthers.length ? aliveOthers[Math.floor(Math.random() * aliveOthers.length)].name : '有人';
        const lines = bot.role === 'duck'
          ? [
              `我刚刚在${bot.lastDeck}做任务呢！`,
              `别看我，${randomName}刚刚从我旁边跑过去了`,
              `这把信息太少了，先跳过吧？`,
              `我发誓我是好鹅！`
            ]
          : [
              `我刚刚在${bot.lastDeck}认真做任务`,
              this.meetingBodyDeck ? `有人看到谁刚离开【${this.meetingBodyDeck}】吗？` : `大家报一下刚才所在楼层！`,
              `我觉得 ${randomName} 有点可疑…`,
              `不确定就先跳过，大家注意安全！`
            ];
        this.addChat(bot.id, lines[Math.floor(Math.random() * lines.length)]);
      }
    }

    if (!brain.voteSent) {
      brain.voteDelay -= dt;
      if (brain.voteDelay <= 0) {
        brain.voteSent = true;
        const candidates = [...this.players.values()].filter(p => p.alive && p.id !== bot.id);
        if (candidates.length === 0 || Math.random() < 0.42) {
          this.castVote(bot.id, 'skip');
        } else {
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          this.castVote(bot.id, pick.id);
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
  }

  keepOnDeck(p) {
    // Keep geese/ducks safely inside the ship hull boundaries (social deduction, not knockout!)
    p.z = clamp(p.z, SHIP.MIN_Z + 0.9, SHIP.MAX_Z - 0.9);
    const hw = getShipHalfWidthAtZ(p.z) - 0.65;
    p.x = clamp(p.x, -hw, hw);
  }

  step(dt) {
    this.time += dt;
    this.shipRoll = Math.sin(this.time * 0.7) * 0.025;
    this.shipPitch = Math.cos(this.time * 0.5) * 0.015;

    if (this.state === 'lobby' || this.state === 'game_over') {
      for (const p of this.players.values()) {
        if (p.emoteTimer > 0) { p.emoteTimer -= dt; if (p.emoteTimer <= 0) p.emote = null; }
      }
      return;
    }

    if (this.state === 'role_reveal') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.state = 'playing';
      }
      return;
    }

    if (this.state === 'meeting') {
      this.phaseTimer -= dt;
      for (const p of this.players.values()) {
        if (p.isBot) this.updateBotMeeting(p, dt);
      }
      if (this.phaseTimer <= 0) {
        this.resolveMeetingVotes();
      }
      return;
    }

    if (this.state === 'eject') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (!this.checkWinCondition()) {
          // Reset alive players around the ship & continue playing
          let idx = 0;
          for (const p of this.players.values()) {
            const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
            p.x = sp.x; p.y = sp.y; p.z = sp.z;
            p.vx = p.vy = p.vz = 0;
            p.killCooldown = Math.max(p.killCooldown, 8);
            idx++;
          }
          this.state = 'playing';
        }
      }
      return;
    }

    // === PLAYING ===
    if (this.sabotageActive) {
      this.sabotageTimer -= dt;
      if (this.sabotageTimer <= 0) this.sabotageActive = false;
    } else {
      this.sabotageCooldown = Math.max(0, this.sabotageCooldown - dt);
    }

    for (const p of this.players.values()) {
      if (p.emoteTimer > 0) { p.emoteTimer -= dt; if (p.emoteTimer <= 0) p.emote = null; }
      if (p.killCooldown > 0 && p.alive) p.killCooldown = Math.max(0, p.killCooldown - dt);

      if (p.isBot) this.updateBotPlaying(p, dt);

      // Task channeling progress
      if (p.activeTaskId && p.alive) {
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
            this.onEvent(this.code, 'sfx', { name: 'coin' });
            this.checkWinCondition();
          }
        }
      }

      let mx = p.input.moveX;
      let mz = p.input.moveZ;
      const len = Math.hypot(mx, mz);
      if (len > 1) { mx /= len; mz /= len; }

      if (len > 0.05) {
        const targetYaw = Math.atan2(mx, mz);
        let diff = targetYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, dt * 14);
      }

      const inPool = p.alive && isInPool(p.x, p.z) && p.y <= 0.1;
      const spd = (p.alive ? PHYSICS.MOVE_SPEED : PHYSICS.GHOST_SPEED) * (inPool ? PHYSICS.POOL_SPEED_MULT : 1.0);
      p.vx = mx * spd;
      p.vz = mz * spd;

      if (p.input.jump && p.grounded) {
        p.vy = PHYSICS.JUMP_FORCE;
        p.grounded = false;
        if (p.alive) this.onEvent(this.code, 'sfx', { name: 'jump' });
      }
      p.input.jump = false;

      const prevY = p.y;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.vy -= PHYSICS.GRAVITY * dt;
      p.y += p.vy * dt;

      if (p.alive) this.resolveStaticCollisions(p, PHYSICS.PLAYER_RADIUS);
      this.keepOnDeck(p);

      const supportY = getSupportHeightAt(p.x, p.z, prevY, 0.72);
      if (supportY !== null && p.y <= supportY && p.vy <= 0 && prevY >= supportY - 0.85) {
        p.y = supportY;
        p.vy = 0;
        p.grounded = true;
      } else if (supportY === null) {
        p.y = Math.max(0, p.y);
      } else if (p.y > supportY + 0.14) {
        p.grounded = false;
      }

      if (p.alive && p.grounded) {
        p.lastDeck = getDeckLabel(p.y);
      }

      // Jump pads launch geese/ducks effortlessly between vertical decks!
      if (p.vy <= 2.0) {
        for (const jp of SHIP.JUMP_PADS) {
          if (Math.hypot(p.x - jp.x, p.z - jp.z) < jp.r + 0.35 && Math.abs(p.y - jp.y) < 0.75) {
            p.vy = jp.power;
            p.grounded = false;
            if (p.alive) this.onEvent(this.code, 'sfx', { name: 'boing' });
            break;
          }
        }
      }
    }
  }

  getSnapshotFor(viewerId) {
    const viewer = this.players.get(viewerId);
    const viewerIsDuck = viewer?.role === 'duck';
    const revealAll = this.state === 'game_over';

    const players = [];
    for (const p of this.players.values()) {
      const canSeeRole = revealAll || p.id === viewerId || (viewerIsDuck && p.role === 'duck');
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
        role: canSeeRole ? p.role : null,
        voted: Boolean(this.votes[p.id]),
        emote: p.emote
      });
    }

    // Nearby context hints for local player's action buttons
    let nearTaskId = null;
    let nearBody = false;
    let nearBell = false;
    let nearKillTarget = false;
    if (viewer && viewer.alive && this.state === 'playing') {
      if (Math.hypot(viewer.x - EMERGENCY_BELL.x, viewer.z - EMERGENCY_BELL.z) < EMERGENCY_BELL.radius &&
          Math.abs(viewer.y - EMERGENCY_BELL.y) < 1.6) {
        nearBell = true;
      }
      for (const b of this.bodies) {
        if (Math.hypot(viewer.x - b.x, viewer.z - b.z) < PHYSICS.REPORT_RANGE && Math.abs(viewer.y - b.y) < 1.8) {
          nearBody = true;
          break;
        }
      }
      if (viewer.role !== 'duck') {
        for (const pt of viewer.tasks) {
          if (pt.done) continue;
          const cfg = TASKS.find(t => t.id === pt.id);
          if (cfg && Math.hypot(viewer.x - cfg.x, viewer.z - cfg.z) < PHYSICS.TASK_RANGE && Math.abs(viewer.y - cfg.y) < 1.6) {
            nearTaskId = cfg.id;
            break;
          }
        }
      }
      if (viewer.role === 'duck' || viewer.role === 'sheriff') {
        for (const other of this.players.values()) {
          if (other.id === viewer.id || !other.alive) continue;
          if (viewer.role === 'duck' && other.role === 'duck') continue;
          if (Math.hypot(other.x - viewer.x, other.z - viewer.z) < PHYSICS.KILL_RANGE && Math.abs(other.y - viewer.y) < 1.7) {
            nearKillTarget = true;
            break;
          }
        }
      }
    }

    return {
      code: this.code,
      hostId: this.hostId,
      state: this.state,
      botTargetCount: this.botTargetCount,
      duckCount: this.duckCount,
      phaseTimer: Number(this.phaseTimer.toFixed(1)),
      shipRoll: Number(this.shipRoll.toFixed(4)),
      shipPitch: Number(this.shipPitch.toFixed(4)),
      sabotageActive: this.sabotageActive,
      sabotageTimer: Number(this.sabotageTimer.toFixed(1)),
      sabotageCooldown: Number(this.sabotageCooldown.toFixed(1)),
      taskProgress: this.getTaskProgress(),
      meetingCaller: this.meetingCaller,
      meetingReason: this.meetingReason,
      meetingBodyDeck: this.meetingBodyDeck,
      meetingBodyName: this.meetingBodyName,
      chatLog: this.chatLog,
      lastEject: this.lastEject,
      winnerTeam: this.winnerTeam,
      winReason: this.winReason,
      players,
      bodies: this.bodies,
      me: viewer ? {
        id: viewer.id,
        role: viewer.role,
        roleInfo: ROLES[viewer.role],
        alive: viewer.alive,
        tasks: viewer.tasks,
        activeTaskId: viewer.activeTaskId,
        activeTaskProgress: Number(viewer.activeTaskProgress.toFixed(2)),
        killCooldown: Number(viewer.killCooldown.toFixed(1)),
        deckLabel: getDeckLabel(viewer.y),
        nearTaskId,
        nearBody,
        nearBell,
        nearKillTarget
      } : null
    };
  }
}
