import { io } from 'socket.io-client';
import { GameClient } from './engine/gameClient.js';
import { sound } from './audio.js';
import { GAME_MODES, MODE_LIST, PLAYER_COLORS, HAT_STYLES, PHYSICS } from '../shared/constants.js';

const HAT_LABELS = {
  sailor: '水手帽',
  captain: '船长帽',
  bucket: '渔夫帽',
  visor: '遮阳帽',
  pirate: '海盗帽',
  bandana: '头巾'
};

const $ = (id) => document.getElementById(id);

const canvas = $('game-canvas');
const client = new GameClient(canvas);
const socket = io();

// Local preferences
const savedName = localStorage.getItem('deck_name') || `水手${Math.floor(Math.random() * 90 + 10)}`;
let selectedColor = localStorage.getItem('deck_color') || PLAYER_COLORS[0];
let selectedHat = localStorage.getItem('deck_hat') || HAT_STYLES[0];
let currentRoomCode = null;
let myId = null;
let latestState = null;

$('input-name').value = savedName;

// Pre-fill room code from URL query `?room=XXXX`
const urlParams = new URLSearchParams(window.location.search);
const roomFromUrl = urlParams.get('room');
if (roomFromUrl) {
  $('input-code').value = roomFromUrl.toUpperCase().slice(0, 4);
}

function toast(msg, ms = 2400) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('toast-container').appendChild(el);
  setTimeout(() => el.remove(), ms);
}

function showScreen(name) {
  ['home', 'lobby', 'hud'].forEach((s) => {
    $(`screen-${s}`).classList.toggle('active', s === name);
  });
}

// Render color & hat pickers
function renderPickers() {
  const cp = $('color-picker');
  cp.innerHTML = '';
  PLAYER_COLORS.forEach((col) => {
    const sw = document.createElement('button');
    sw.className = 'swatch' + (col === selectedColor ? ' selected' : '');
    sw.style.background = col;
    sw.onclick = () => {
      selectedColor = col;
      localStorage.setItem('deck_color', col);
      sound.play('click');
      renderPickers();
    };
    cp.appendChild(sw);
  });

  const hp = $('hat-picker');
  hp.innerHTML = '';
  HAT_STYLES.forEach((hat) => {
    const chip = document.createElement('button');
    chip.className = 'hat-chip' + (hat === selectedHat ? ' selected' : '');
    chip.textContent = HAT_LABELS[hat] || hat;
    chip.onclick = () => {
      selectedHat = hat;
      localStorage.setItem('deck_hat', hat);
      sound.play('click');
      renderPickers();
    };
    hp.appendChild(chip);
  });
}
renderPickers();

// Render mode selector cards in lobby
function renderModeCards(activeMode, isHost) {
  const box = $('mode-cards');
  box.innerHTML = '';
  MODE_LIST.forEach((mKey) => {
    const cfg = GAME_MODES[mKey.toUpperCase()];
    const card = document.createElement('button');
    card.className = 'mode-card' + (activeMode === mKey ? ' selected' : '');
    card.disabled = !isHost;
    card.innerHTML = `
      <span class="mode-icon">${cfg.icon}</span>
      <div>
        <div class="mode-title">${cfg.name}</div>
        <div class="mode-desc">${cfg.desc}</div>
      </div>
    `;
    card.onclick = () => {
      if (!isHost) return;
      sound.play('click');
      socket.emit('update_settings', { mode: mKey });
    };
    box.appendChild(card);
  });
}

function getProfilePayload() {
  const name = $('input-name').value.trim() || '水手';
  localStorage.setItem('deck_name', name);
  return { name, color: selectedColor, hat: selectedHat };
}

function onJoined(res) {
  if (!res?.ok) {
    toast(res?.error || '连接房间失败');
    return;
  }
  currentRoomCode = res.code;
  myId = res.playerId;
  client.setLocalPlayer(myId);
  $('lobby-code').textContent = res.code;
  window.history.replaceState({}, '', `?room=${res.code}`);
  sound.play('click');
  showScreen('lobby');
}

// Home buttons
$('btn-quick').onclick = () => {
  sound.ensure();
  socket.emit('quick_play', getProfilePayload(), onJoined);
};

$('btn-create').onclick = () => {
  sound.ensure();
  socket.emit('create_room', getProfilePayload(), onJoined);
};

$('btn-join').onclick = () => {
  sound.ensure();
  const code = $('input-code').value.trim().toUpperCase();
  if (code.length < 4) {
    toast('请输入4位房间号');
    return;
  }
  socket.emit('join_room', { ...getProfilePayload(), code }, onJoined);
};

$('mute-btn').onclick = () => {
  const muted = sound.toggleMute();
  $('mute-btn').textContent = muted ? '🔇' : '🔊';
};

// Lobby actions
$('btn-copy-link').onclick = async () => {
  const url = `${window.location.origin}?room=${currentRoomCode}`;
  try {
    await navigator.clipboard.writeText(url);
    toast('✅ 邀请链接已复制，发给好友一起上船！');
  } catch {
    toast(`房间号：${currentRoomCode}`);
  }
};

function leaveRoom() {
  socket.emit('leave_room');
  currentRoomCode = null;
  latestState = null;
  client.clearEntities();
  $('overlay-round-end').classList.add('hidden');
  $('overlay-podium').classList.add('hidden');
  window.history.replaceState({}, '', window.location.pathname);
  showScreen('home');
}

$('btn-leave').onclick = leaveRoom;
$('hud-leave-btn').onclick = leaveRoom;

$('btn-bot-minus').onclick = () => {
  if (!latestState || latestState.hostId !== myId) return;
  socket.emit('update_settings', { botTargetCount: Math.max(1, latestState.botTargetCount - 1) });
};
$('btn-bot-plus').onclick = () => {
  if (!latestState || latestState.hostId !== myId) return;
  socket.emit('update_settings', { botTargetCount: Math.min(8, latestState.botTargetCount + 1) });
};
$('btn-round-minus').onclick = () => {
  if (!latestState || latestState.hostId !== myId) return;
  socket.emit('update_settings', { totalRounds: Math.max(1, latestState.totalRounds - 1) });
};
$('btn-round-plus').onclick = () => {
  if (!latestState || latestState.hostId !== myId) return;
  socket.emit('update_settings', { totalRounds: Math.min(5, latestState.totalRounds + 1) });
};
$('toggle-rotate').onchange = (e) => {
  if (!latestState || latestState.hostId !== myId) return;
  socket.emit('update_settings', { autoRotateModes: e.target.checked });
};

$('btn-start').onclick = () => {
  sound.ensure();
  socket.emit('start_game', { mode: latestState?.mode });
};

$('btn-play-again').onclick = () => {
  $('overlay-podium').classList.add('hidden');
  socket.emit('start_game', { mode: latestState?.mode });
};

$('btn-back-lobby').onclick = () => {
  $('overlay-podium').classList.add('hidden');
  socket.emit('return_lobby');
};

// Emote buttons
document.querySelectorAll('.emote-btn').forEach((btn) => {
  btn.onclick = () => socket.emit('emote', Number(btn.dataset.emote));
});

// === Socket state & events ===
socket.on('state', (state) => {
  if (!currentRoomCode) return;
  latestState = state;
  client.updateState(state);

  const isHost = state.hostId === myId;

  if (state.state === 'lobby') {
    showScreen('lobby');
    $('overlay-round-end').classList.add('hidden');
    $('overlay-podium').classList.add('hidden');
    $('lobby-code').textContent = state.code;
    $('player-count').textContent = `${state.players.length}/8`;
    $('bot-count-val').textContent = state.botTargetCount;
    $('round-count-val').textContent = state.totalRounds;
    $('toggle-rotate').checked = state.autoRotateModes;
    $('toggle-rotate').disabled = !isHost;
    $('btn-start').classList.toggle('hidden', !isHost);
    $('host-wait-msg').classList.toggle('hidden', isHost);

    renderModeCards(state.mode, isHost);

    const list = $('lobby-players');
    list.innerHTML = '';
    state.players.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'player-item';
      row.innerHTML = `
        <div class="player-item-left">
          <span class="player-dot" style="background:${p.color}"></span>
          <span>${p.name}${p.id === myId ? ' (你)' : ''}</span>
        </div>
        <div style="display:flex;gap:4px">
          ${p.id === state.hostId ? '<span class="tag host">房主</span>' : ''}
          ${p.isBot ? '<span class="tag bot">AI</span>' : ''}
          <span class="tag">${HAT_LABELS[p.hat] || ''}</span>
        </div>
      `;
      list.appendChild(row);
    });
    return;
  }

  // Playing / Countdown / Round End / Podium
  showScreen('hud');
  const modeCfg = GAME_MODES[(state.mode || 'knockout').toUpperCase()] || GAME_MODES.KNOCKOUT;
  $('hud-mode-icon').textContent = modeCfg.icon;
  $('hud-mode-name').textContent = modeCfg.name;
  $('hud-round').textContent = `R${state.currentRound}/${state.totalRounds}`;
  $('hud-timer').textContent = Math.ceil(state.roundTimeLeft);

  // Compact scoreboard
  const scoresEl = $('hud-scores');
  const sorted = [...state.players].sort((a, b) => (b.score - a.score) || (b.roundWins - a.roundWins));
  scoresEl.innerHTML = sorted.slice(0, 6).map((p) => `
    <span class="hud-score-item ${p.alive ? '' : 'out'}">
      <span class="player-dot" style="background:${p.color};width:10px;height:10px;"></span>
      <span>${p.name}</span>
      <span>${p.hasCrown ? '👑' : ''}${state.mode === 'knockout' ? `🏆${p.roundWins}` : `${p.score}`}</span>
    </span>
  `).join('');

  // Wave warning banner
  $('wave-banner').classList.toggle('hidden', !state.waveAlert && state.waveIntensity < 0.25);

  // Countdown overlay
  if (state.state === 'countdown') {
    const n = Math.ceil(state.phaseTimer);
    $('countdown-overlay').textContent = n > 0 ? String(n) : '冲啊!';
    $('countdown-overlay').classList.remove('hidden');
  } else {
    $('countdown-overlay').classList.add('hidden');
  }

  // Skill cooldown bars for local player
  const me = state.players.find(p => p.id === myId);
  if (me) {
    const dashFrac = Math.min(1, me.dashCd / PHYSICS.DASH_COOLDOWN);
    const bumpFrac = Math.min(1, me.bumpCd / PHYSICS.BUMP_COOLDOWN);
    $('skill-dash-cd').style.transform = `scaleY(${dashFrac})`;
    $('skill-bump-cd').style.transform = `scaleY(${bumpFrac})`;
  }

  // Round end overlay
  if (state.state === 'round_end') {
    $('overlay-round-end').classList.remove('hidden');
    $('overlay-podium').classList.add('hidden');
    const w = state.lastRoundWinner;
    $('round-winner-name').textContent = w ? `🎉 ${w.name} 赢得本回合！` : '🤝 平局！';
    $('round-winner-sub').textContent = state.currentRound >= state.totalRounds ? '即将揭晓总冠军...' : '下一回合即将开赛...';
  } else {
    $('overlay-round-end').classList.add('hidden');
  }

  // Podium overlay
  if (state.state === 'podium') {
    $('overlay-podium').classList.remove('hidden');
    const ranked = [...state.players].sort((a, b) => (b.roundWins - a.roundWins) || (b.kills - a.kills) || (b.score - a.score));
    const champ = ranked[0];
    $('podium-champion').textContent = champ ? `👑 ${champ.name}` : '---';
    $('podium-list').innerHTML = ranked.slice(0, 5).map((p, i) => `
      <div class="podium-row">
        <span>${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`} ${p.name}</span>
        <span>${p.roundWins} 胜 · ${p.kills} 击飞</span>
      </div>
    `).join('');
    $('btn-play-again').classList.toggle('hidden', !isHost);
    $('btn-back-lobby').classList.toggle('hidden', !isHost);
  } else {
    $('overlay-podium').classList.add('hidden');
  }
});

socket.on('event', ({ type, payload }) => {
  if (type === 'sfx') sound.play(payload.name);
  else if (type === 'splash') {
    client.spawnSplash(payload.x, payload.z);
    if (payload.name) toast(`💦 ${payload.name} 掉进大海啦！`, 1800);
  } else if (type === 'hit') {
    client.spawnHitSparks(payload.x, payload.y, payload.z);
  } else if (type === 'dash') {
    client.spawnDashPuff(payload.x, payload.y, payload.z);
  } else if (type === 'bump') {
    client.spawnBumpRing(payload.x, payload.y, payload.z);
  } else if (type === 'round_end') {
    client.spawnConfettiBurst();
  }
});

// === INPUT HANDLING (Keyboard + Camera-Relative Movement + Touch) ===
const keys = new Set();
let pendingJump = false;
let pendingDash = false;
let pendingBump = false;
let touchMoveX = 0;
let touchMoveZ = 0;

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const code = e.code;
  keys.add(code);

  if (code === 'Space') { e.preventDefault(); pendingJump = true; }
  if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyJ') pendingDash = true;
  if (code === 'KeyF' || code === 'KeyK') pendingBump = true;

  if (code === 'Digit1') socket.emit('emote', 1);
  if (code === 'Digit2') socket.emit('emote', 2);
  if (code === 'Digit3') socket.emit('emote', 3);
  if (code === 'Digit4') socket.emit('emote', 4);
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

// Touch virtual joystick
const joy = $('touch-joystick');
const knob = $('touch-knob');
let joyActive = false;
let joyCenter = { x: 0, y: 0 };

joy.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  joyActive = true;
  const rect = joy.getBoundingClientRect();
  joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
});
window.addEventListener('pointermove', (e) => {
  if (!joyActive) return;
  const dx = e.clientX - joyCenter.x;
  const dy = e.clientY - joyCenter.y;
  const maxR = 34;
  const d = Math.hypot(dx, dy);
  const clamped = Math.min(d, maxR);
  const nx = d > 0 ? dx / d : 0;
  const ny = d > 0 ? dy / d : 0;
  knob.style.transform = `translate(${nx * clamped}px, ${ny * clamped}px)`;
  touchMoveX = nx * (clamped / maxR);
  touchMoveZ = ny * (clamped / maxR);
});
window.addEventListener('pointerup', () => {
  if (!joyActive) return;
  joyActive = false;
  touchMoveX = 0;
  touchMoveZ = 0;
  knob.style.transform = 'translate(0, 0)';
});

$('touch-jump').addEventListener('pointerdown', (e) => { e.stopPropagation(); pendingJump = true; });
$('touch-dash').addEventListener('pointerdown', (e) => { e.stopPropagation(); pendingDash = true; });
$('touch-bump').addEventListener('pointerdown', (e) => { e.stopPropagation(); pendingBump = true; });

// Send player inputs at ~30Hz
setInterval(() => {
  if (keys.has('KeyQ')) client.orbit(0.055);
  if (keys.has('KeyE')) client.orbit(-0.055);

  if (!currentRoomCode || !latestState || latestState.state !== 'playing') {
    pendingJump = pendingDash = pendingBump = false;
    return;
  }

  let ix = touchMoveX;
  let iz = touchMoveZ;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1;

  // Convert input from camera-space into world ship-space
  const yaw = client.getCameraYaw();
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const moveX = ix * cos + iz * sin;
  const moveZ = -ix * sin + iz * cos;

  socket.emit('input', {
    moveX,
    moveZ,
    jump: pendingJump,
    dash: pendingDash,
    bump: pendingBump
  });

  pendingJump = false;
  pendingDash = false;
  pendingBump = false;
}, 33);
