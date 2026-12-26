import { io } from 'socket.io-client';
import { GameClient } from './engine/gameClient.js';
import { sound } from './audio.js';
import { ANIMALS, GAME_MODES, MODE_LIST, PLAYER_COLORS, HAT_STYLES, TASKS, PHYSICS } from '../shared/constants.js';

const HAT_LABELS = {
  sailor: '水手帽',
  captain: '船长帽',
  bucket: '渔夫帽',
  visor: '遮阳帽',
  pirate: '海盗帽',
  crown_hat: '小皇冠'
};

const $ = (id) => document.getElementById(id);

const canvas = $('game-canvas');
const client = new GameClient(canvas);
const socket = io();

const savedName = localStorage.getItem('animal_name') || `团子${Math.floor(Math.random() * 90 + 10)}`;
let selectedAnimal = localStorage.getItem('animal_species') || ANIMALS[0].id;
let selectedColor = localStorage.getItem('animal_color') || PLAYER_COLORS[0];
let selectedHat = localStorage.getItem('animal_hat') || HAT_STYLES[0];
let currentRoomCode = null;
let myId = null;
let latestState = null;

$('input-name').value = savedName;
const roomFromUrl = new URLSearchParams(window.location.search).get('room');
if (roomFromUrl) $('input-code').value = roomFromUrl.toUpperCase().slice(0, 4);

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

function renderPickers() {
  const ap = $('animal-picker');
  ap.innerHTML = '';
  ANIMALS.forEach((a) => {
    const chip = document.createElement('button');
    chip.className = 'animal-chip' + (a.id === selectedAnimal ? ' selected' : '');
    chip.textContent = `${a.icon} ${a.name}`;
    chip.onclick = () => {
      selectedAnimal = a.id;
      localStorage.setItem('animal_species', a.id);
      sound.play('click');
      renderPickers();
    };
    ap.appendChild(chip);
  });

  const cp = $('color-picker');
  cp.innerHTML = '';
  PLAYER_COLORS.forEach((col) => {
    const sw = document.createElement('button');
    sw.className = 'swatch' + (col === selectedColor ? ' selected' : '');
    sw.style.background = col;
    sw.onclick = () => {
      selectedColor = col;
      localStorage.setItem('animal_color', col);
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
      localStorage.setItem('animal_hat', hat);
      sound.play('click');
      renderPickers();
    };
    hp.appendChild(chip);
  });
}
renderPickers();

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
  const name = $('input-name').value.trim() || '小动物';
  localStorage.setItem('animal_name', name);
  return { name, animal: selectedAnimal, color: selectedColor, hat: selectedHat };
}

function onJoined(res) {
  if (!res?.ok) { toast(res?.error || '连接房间失败'); return; }
  currentRoomCode = res.code;
  myId = res.playerId;
  client.setLocalPlayer(myId);
  $('lobby-code').textContent = res.code;
  window.history.replaceState({}, '', `?room=${res.code}`);
  sound.play('click');
  showScreen('lobby');
}

$('btn-quick').onclick = () => { sound.ensure(); socket.emit('quick_play', getProfilePayload(), onJoined); };
$('btn-create').onclick = () => { sound.ensure(); socket.emit('create_room', getProfilePayload(), onJoined); };
$('btn-join').onclick = () => {
  sound.ensure();
  const code = $('input-code').value.trim().toUpperCase();
  if (code.length < 4) { toast('请输入4位房间号'); return; }
  socket.emit('join_room', { ...getProfilePayload(), code }, onJoined);
};

$('mute-btn').onclick = () => {
  const muted = sound.toggleMute();
  $('mute-btn').textContent = muted ? '🔇' : '🔊';
};

$('btn-copy-link').onclick = async () => {
  const url = `${window.location.origin}?room=${currentRoomCode}`;
  try { await navigator.clipboard.writeText(url); toast('✅ 邀请链接已复制，发给好友一起上船！'); }
  catch { toast(`房间号：${currentRoomCode}`); }
};

function leaveRoom() {
  socket.emit('leave_room');
  currentRoomCode = null;
  latestState = null;
  client.clearEntities();
  $('overlay-gameover').classList.add('hidden');
  window.history.replaceState({}, '', window.location.pathname);
  showScreen('home');
}

$('btn-leave').onclick = leaveRoom;
$('hud-leave-btn').onclick = leaveRoom;

$('btn-bot-minus').onclick = () => {
  if (!latestState || latestState.hostId !== myId) return;
  socket.emit('update_settings', { botTargetCount: Math.max(2, latestState.botTargetCount - 1) });
};
$('btn-bot-plus').onclick = () => {
  if (!latestState || latestState.hostId !== myId) return;
  socket.emit('update_settings', { botTargetCount: Math.min(8, latestState.botTargetCount + 1) });
};
$('btn-tm-minus').onclick = () => {
  if (!latestState || latestState.hostId !== myId) return;
  socket.emit('update_settings', { troublemakerCount: Math.max(1, latestState.troublemakerCount - 1) });
};
$('btn-tm-plus').onclick = () => {
  if (!latestState || latestState.hostId !== myId) return;
  socket.emit('update_settings', { troublemakerCount: Math.min(2, latestState.troublemakerCount + 1) });
};

$('btn-start').onclick = () => { sound.ensure(); socket.emit('start_game'); };
$('btn-play-again').onclick = () => { $('overlay-gameover').classList.add('hidden'); socket.emit('start_game'); };
$('btn-back-lobby').onclick = () => { $('overlay-gameover').classList.add('hidden'); socket.emit('return_lobby'); };

$('skill-repair').onclick = () => socket.emit('action_interact');
$('skill-megawave').onclick = () => socket.emit('action_megawave');

document.querySelectorAll('.emote-btn').forEach((btn) => {
  btn.onclick = () => socket.emit('emote', Number(btn.dataset.emote));
});

socket.on('state', (state) => {
  if (!currentRoomCode) return;
  latestState = state;
  client.updateState(state);

  const isHost = state.hostId === myId;
  const me = state.me;

  if (state.state === 'lobby') {
    showScreen('lobby');
    $('overlay-gameover').classList.add('hidden');
    $('lobby-code').textContent = state.code;
    $('player-count').textContent = `${state.players.length}/8`;
    $('bot-count-val').textContent = state.botTargetCount;
    $('tm-count-val').textContent = state.troublemakerCount;
    $('tm-setting-row').classList.toggle('hidden', state.mode !== 'sabotage');
    $('btn-start').classList.toggle('hidden', !isHost);
    $('host-wait-msg').classList.toggle('hidden', isHost);

    renderModeCards(state.mode, isHost);

    const list = $('lobby-players');
    list.innerHTML = '';
    state.players.forEach((p) => {
      const aMeta = ANIMALS.find(a => a.id === p.animal);
      const row = document.createElement('div');
      row.className = 'player-item';
      row.innerHTML = `
        <div class="player-item-left">
          <span>${aMeta ? aMeta.icon : '🐾'}</span>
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

  // Active match
  showScreen('hud');
  $('hud-timer').textContent = Math.ceil(state.roundTimeLeft);

  const rep = state.repairProgress || { done: 0, total: 1, ratio: 0 };
  $('task-ratio-text').textContent = `${rep.done}/${rep.total}`;
  $('task-bar-fill').style.width = `${Math.round(rep.ratio * 100)}%`;

  if (me) {
    $('hud-deck-pill').textContent = `📍 ${me.deckLabel}`;
    $('shield-pill').classList.toggle('hidden', !me.shield);

    const isSab = state.mode === 'sabotage';
    $('role-badge').classList.toggle('hidden', !isSab);
    if (isSab) {
      const isTM = me.role === 'troublemaker';
      $('role-icon').textContent = isTM ? '⛈️' : '🐾';
      $('role-name').textContent = isTM ? '捣蛋动物' : '船员动物';
      $('role-name').style.color = isTM ? '#ff5a5f' : '#80ed99';
      $('alive-status').textContent = me.alive ? '存活中' : '🌊 已落水';
    }

    const taskListEl = $('my-task-list');
    if (me.role === 'troublemaker') {
      taskListEl.innerHTML = `<div class="my-task-item">⛈️ 按 <b>Q</b> 召唤超级骇浪，把船员动物推下海！</div>`;
    } else {
      taskListEl.innerHTML = (me.tasks || []).map((pt) => {
        const cfg = TASKS.find(t => t.id === pt.id);
        if (!cfg) return '';
        return `<div class="my-task-item ${pt.done ? 'done' : ''}">${pt.done ? '✅' : cfg.icon} ${cfg.name} · <span style="opacity:0.75">${cfg.deck}</span></div>`;
      }).join('');
    }

    if (me.activeTaskId) {
      const cfg = TASKS.find(t => t.id === me.activeTaskId);
      $('task-channel-label').textContent = `正在${cfg ? cfg.name : '抢修'}...`;
      $('task-channel-fill').style.width = `${Math.round(me.activeTaskProgress * 100)}%`;
      $('task-channel-bar').classList.remove('hidden');
    } else {
      $('task-channel-bar').classList.add('hidden');
    }

    $('skill-repair').classList.toggle('hidden', me.role === 'troublemaker');
    $('skill-repair').classList.toggle('highlight', Boolean(me.nearTaskId && me.alive));
    $('skill-megawave').classList.toggle('hidden', !(isSab && me.role === 'troublemaker'));
    if (isSab && me.role === 'troublemaker') {
      $('megawave-text').textContent = state.megaStormActive
        ? `⛈️ 狂浪中 ${Math.ceil(state.megaStormCooldown)}s`
        : state.megaStormCooldown > 0 ? `⛈️ ${Math.ceil(state.megaStormCooldown)}s` : '⛈️ 超级骇浪';
    }
  }

  // Scoreboard
  const scoresEl = $('hud-scores');
  scoresEl.innerHTML = state.players.slice(0, 6).map((p) => {
    const aMeta = ANIMALS.find(a => a.id === p.animal);
    return `
      <span class="hud-score-item ${p.alive ? '' : 'out'}">
        <span>${aMeta ? aMeta.icon : '🐾'}</span>
        <span>${p.name}</span>
        <span>${p.shield ? '🛡️' : ''}</span>
      </span>
    `;
  }).join('');

  $('wave-banner').classList.toggle('hidden', !state.waveAlert && state.waveIntensity < 0.25 && !state.megaStormActive);
  $('wave-banner').textContent = state.megaStormActive
    ? '⛈️ 超级骇浪暴走中！快上二三层甲板！'
    : '🌊 骇浪来袭！抓稳甲板或上高层！';

  if (state.state === 'countdown') {
    const n = Math.ceil(state.phaseTimer);
    $('countdown-overlay').textContent = n > 0 ? String(n) : '冲啊!';
    $('countdown-overlay').classList.remove('hidden');
  } else {
    $('countdown-overlay').classList.add('hidden');
  }

  const meFull = state.players.find(p => p.id === myId);
  if (meFull) {
    $('skill-dash-cd').style.transform = `scaleY(${Math.min(1, meFull.dashCd / PHYSICS.DASH_COOLDOWN)})`;
    $('skill-bump-cd').style.transform = `scaleY(${Math.min(1, meFull.bumpCd / PHYSICS.BUMP_COOLDOWN)})`;
  }

  if (state.state === 'game_over') {
    $('overlay-gameover').classList.remove('hidden');
    $('gameover-title').textContent = state.winnerText || '航行结束';
    $('gameover-reason').textContent = state.winReason || '';
    $('gameover-list').innerHTML = state.players.map((p) => {
      const aMeta = ANIMALS.find(a => a.id === p.animal);
      const roleTag = state.mode === 'sabotage' ? (p.role === 'troublemaker' ? '⛈️ 捣蛋' : '🐾 船员') : `${p.score}分`;
      return `<div class="podium-row"><span>${aMeta ? aMeta.icon : '🐾'} ${p.name}${p.alive ? ' (幸存)' : ' (落水)'}</span><span>${roleTag} · ${p.kills}击飞</span></div>`;
    }).join('');
    $('btn-play-again').classList.toggle('hidden', !isHost);
    $('btn-back-lobby').classList.toggle('hidden', !isHost);
  } else {
    $('overlay-gameover').classList.add('hidden');
  }
});

socket.on('event', ({ type, payload }) => {
  if (type === 'sfx') sound.play(payload.name);
  else if (type === 'toast') toast(payload.text, 2400);
  else if (type === 'splash') {
    client.spawnSplash(payload.x, payload.z);
    if (payload.name) toast(`💦 ${payload.name} 被骇浪卷进大海啦！`, 1800);
  } else if (type === 'hit') client.spawnHitSparks(payload.x, payload.y, payload.z);
  else if (type === 'dash') client.spawnDashPuff(payload.x, payload.y, payload.z);
  else if (type === 'bump') client.spawnBumpRing(payload.x, payload.y, payload.z);
  else if (type === 'confetti') client.spawnConfettiBurst();
});

// === INPUT ===
const keys = new Set();
let pendingJump = false;
let pendingDash = false;
let pendingBump = false;

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const code = e.code;
  keys.add(code);
  if (code === 'Space') { e.preventDefault(); pendingJump = true; }
  if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyJ') pendingDash = true;
  if (code === 'KeyF' || code === 'KeyK') pendingBump = true;
  if (code === 'KeyE') socket.emit('action_interact');
  if (code === 'KeyQ') socket.emit('action_megawave');
  if (code === 'Digit1') socket.emit('emote', 1);
  if (code === 'Digit2') socket.emit('emote', 2);
  if (code === 'Digit3') socket.emit('emote', 3);
  if (code === 'Digit4') socket.emit('emote', 4);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

setInterval(() => {
  if (!currentRoomCode || !latestState || latestState.state !== 'playing') {
    pendingJump = pendingDash = pendingBump = false;
    return;
  }
  let ix = 0, iz = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1;

  const yaw = client.getCameraYaw();
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  socket.emit('input', {
    moveX: ix * cos + iz * sin,
    moveZ: -ix * sin + iz * cos,
    jump: pendingJump,
    dash: pendingDash,
    bump: pendingBump
  });
  pendingJump = pendingDash = pendingBump = false;
}, 33);
