import { io } from 'socket.io-client';
import { GameClient } from './engine/gameClient.js';
import { sound } from './audio.js';
import { TASKS, ROLES, PLAYER_COLORS, HAT_STYLES } from '../shared/constants.js';

const HAT_LABELS = {
  sailor: '水手帽',
  captain: '船长帽',
  detective: '侦探帽',
  chef: '厨师帽',
  pirate: '海盗帽',
  tophat: '礼帽'
};

const $ = (id) => document.getElementById(id);

const canvas = $('game-canvas');
const client = new GameClient(canvas);
const socket = io();

const savedName = localStorage.getItem('goose_name') || `大鹅${Math.floor(Math.random() * 90 + 10)}`;
let selectedColor = localStorage.getItem('goose_color') || PLAYER_COLORS[0];
let selectedHat = localStorage.getItem('goose_hat') || HAT_STYLES[0];
let currentRoomCode = null;
let myId = null;
let latestState = null;
let lastChatLen = 0;

$('input-name').value = savedName;
const roomFromUrl = new URLSearchParams(window.location.search).get('room');
if (roomFromUrl) $('input-code').value = roomFromUrl.toUpperCase().slice(0, 4);

function toast(msg, ms = 2500) {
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
  const cp = $('color-picker');
  cp.innerHTML = '';
  PLAYER_COLORS.forEach((col) => {
    const sw = document.createElement('button');
    sw.className = 'swatch' + (col === selectedColor ? ' selected' : '');
    sw.style.background = col;
    sw.onclick = () => {
      selectedColor = col;
      localStorage.setItem('goose_color', col);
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
      localStorage.setItem('goose_hat', hat);
      sound.play('click');
      renderPickers();
    };
    hp.appendChild(chip);
  });
}
renderPickers();

function getProfilePayload() {
  const name = $('input-name').value.trim() || '大鹅';
  localStorage.setItem('goose_name', name);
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
  try { await navigator.clipboard.writeText(url); toast('✅ 邀请链接已复制，叫好友一起玩鹅鸭杀！'); }
  catch { toast(`房间号：${currentRoomCode}`); }
};

function leaveRoom() {
  socket.emit('leave_room');
  currentRoomCode = null;
  latestState = null;
  client.clearEntities();
  ['overlay-role', 'overlay-meeting', 'overlay-eject', 'overlay-gameover'].forEach(id => $(id).classList.add('hidden'));
  window.history.replaceState({}, '', window.location.pathname);
  showScreen('home');
}

$('btn-leave').onclick = leaveRoom;
$('hud-leave-btn').onclick = leaveRoom;

$('btn-bot-minus').onclick = () => {
  if (!latestState || latestState.hostId !== myId) return;
  socket.emit('update_settings', { botTargetCount: Math.max(4, latestState.botTargetCount - 1) });
};
$('btn-bot-plus').onclick = () => {
  if (!latestState || latestState.hostId !== myId) return;
  socket.emit('update_settings', { botTargetCount: Math.min(8, latestState.botTargetCount + 1) });
};
$('btn-duck-minus').onclick = () => {
  if (!latestState || latestState.hostId !== myId) return;
  socket.emit('update_settings', { duckCount: Math.max(1, latestState.duckCount - 1) });
};
$('btn-duck-plus').onclick = () => {
  if (!latestState || latestState.hostId !== myId) return;
  socket.emit('update_settings', { duckCount: Math.min(2, latestState.duckCount + 1) });
};

$('btn-start').onclick = () => { sound.ensure(); socket.emit('start_game'); };
$('btn-play-again').onclick = () => { $('overlay-gameover').classList.add('hidden'); socket.emit('start_game'); };
$('btn-back-lobby').onclick = () => { $('overlay-gameover').classList.add('hidden'); socket.emit('return_lobby'); };

// Contextual action buttons
$('btn-act-interact').onclick = () => socket.emit('action_interact');
$('btn-act-report').onclick = () => socket.emit('action_report');
$('btn-act-kill').onclick = () => socket.emit('action_kill');
$('btn-act-sabotage').onclick = () => socket.emit('action_sabotage');

document.querySelectorAll('.emote-btn').forEach((btn) => {
  btn.onclick = () => socket.emit('emote', Number(btn.dataset.emote));
});

$('btn-vote-skip').onclick = () => socket.emit('vote', 'skip');
$('chat-form').onsubmit = (e) => {
  e.preventDefault();
  const txt = $('chat-input').value.trim();
  if (!txt) return;
  socket.emit('chat', txt);
  $('chat-input').value = '';
};

// === SOCKET STATE HANDLER ===
socket.on('state', (state) => {
  if (!currentRoomCode) return;
  latestState = state;
  client.updateState(state);

  const isHost = state.hostId === myId;
  const me = state.me;

  if (state.state === 'lobby') {
    showScreen('lobby');
    ['overlay-role', 'overlay-meeting', 'overlay-eject', 'overlay-gameover'].forEach(id => $(id).classList.add('hidden'));
    $('lobby-code').textContent = state.code;
    $('player-count').textContent = `${state.players.length}/8`;
    $('bot-count-val').textContent = state.botTargetCount;
    $('duck-count-val').textContent = state.duckCount;
    $('btn-start').classList.toggle('hidden', !isHost);
    $('host-wait-msg').classList.toggle('hidden', isHost);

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

  // Active match states
  showScreen('hud');

  // Task progress bar & personal checklist
  const tp = state.taskProgress || { done: 0, total: 1, ratio: 0 };
  $('task-ratio-text').textContent = `${tp.done}/${tp.total}`;
  $('task-bar-fill').style.width = `${Math.round(tp.ratio * 100)}%`;

  if (me) {
    const rInfo = me.roleInfo || ROLES.goose;
    $('role-icon').textContent = rInfo.icon;
    $('role-name').textContent = rInfo.name;
    $('role-name').style.color = rInfo.color;
    $('alive-status').textContent = me.alive ? '存活中' : '👻 幽灵观战中';
    $('hud-deck-pill').textContent = `📍 ${me.deckLabel}`;

    const taskListEl = $('my-task-list');
    taskListEl.innerHTML = (me.tasks || []).map((pt) => {
      const cfg = TASKS.find(t => t.id === pt.id);
      if (!cfg) return '';
      const prefix = me.role === 'duck' ? '🎭 假装 ' : (pt.done ? '✅ ' : `${cfg.icon} `);
      return `<div class="my-task-item ${pt.done ? 'done' : ''}">${prefix}${cfg.name} · <span style="opacity:0.75">${cfg.deck}</span></div>`;
    }).join('');

    // Active task progress bar
    if (me.activeTaskId) {
      const cfg = TASKS.find(t => t.id === me.activeTaskId);
      $('task-channel-label').textContent = `正在${cfg ? cfg.name : '做任务'}...`;
      $('task-channel-fill').style.width = `${Math.round(me.activeTaskProgress * 100)}%`;
      $('task-channel-bar').classList.remove('hidden');
    } else {
      $('task-channel-bar').classList.add('hidden');
    }

    // Action buttons state
    const canInteract = Boolean(me.alive && (me.nearTaskId || me.nearBell));
    $('btn-act-interact').classList.toggle('ready', canInteract);
    $('interact-text').textContent = me.nearBell ? '敲船钟' : (me.nearTaskId ? '做任务' : '交互');

    $('btn-act-report').classList.toggle('ready', Boolean(me.alive && me.nearBody));

    const canHaveKill = me.role === 'duck' || me.role === 'sheriff';
    $('btn-act-kill').classList.toggle('hidden', !canHaveKill);
    if (canHaveKill) {
      const ready = Boolean(me.alive && me.nearKillTarget && me.killCooldown <= 0);
      $('btn-act-kill').classList.toggle('ready', ready);
      $('kill-text').textContent = me.killCooldown > 0 ? `${Math.ceil(me.killCooldown)}s` : '击倒';
    }

    const isDuck = me.role === 'duck';
    $('btn-act-sabotage').classList.toggle('hidden', !isDuck);
    if (isDuck) {
      const ready = Boolean(me.alive && !state.sabotageActive && state.sabotageCooldown <= 0);
      $('btn-act-sabotage').classList.toggle('ready', ready);
      $('sabotage-text').textContent = state.sabotageActive
        ? `${Math.ceil(state.sabotageTimer)}s`
        : state.sabotageCooldown > 0 ? `${Math.ceil(state.sabotageCooldown)}s` : '停电';
    }
  }

  $('sabotage-banner').classList.toggle('hidden', !state.sabotageActive);

  // Role Reveal Overlay
  if (state.state === 'role_reveal' && me?.roleInfo) {
    $('overlay-role').classList.remove('hidden');
    $('reveal-icon').textContent = me.roleInfo.icon;
    $('reveal-role-name').textContent = me.roleInfo.name;
    $('reveal-role-name').style.color = me.roleInfo.color;
    $('reveal-role-desc').textContent = me.roleInfo.desc;
  } else {
    $('overlay-role').classList.add('hidden');
  }

  // Meeting Overlay
  if (state.state === 'meeting') {
    $('overlay-meeting').classList.remove('hidden');
    $('meeting-timer').textContent = `${Math.ceil(state.phaseTimer)}s`;
    $('meeting-title').textContent = state.meetingReason === 'body'
      ? `${state.meetingCaller} 在【${state.meetingBodyDeck}】发现了倒下的 ${state.meetingBodyName}`
      : `${state.meetingCaller} 敲响了紧急船钟！`;

    const myVoteDone = Boolean(state.players.find(p => p.id === myId)?.voted);
    const voteList = $('vote-list');
    voteList.innerHTML = '';
    state.players.forEach((p) => {
      const card = document.createElement('button');
      card.className = 'vote-card' + (p.alive ? '' : ' dead');
      card.disabled = !p.alive || !me?.alive || myVoteDone;
      card.innerHTML = `
        <span style="display:flex;align-items:center;gap:6px">
          <span class="player-dot" style="background:${p.color}"></span>
          ${p.name}
        </span>
        <span>${p.alive ? (p.voted ? '✅' : '') : '👻'}</span>
      `;
      card.onclick = () => socket.emit('vote', p.id);
      voteList.appendChild(card);
    });
    $('btn-vote-skip').disabled = !me?.alive || myVoteDone;

    if (state.chatLog.length !== lastChatLen) {
      lastChatLen = state.chatLog.length;
      const log = $('chat-log');
      log.innerHTML = state.chatLog.map(m =>
        m.system
          ? `<div class="chat-msg system">${m.text}</div>`
          : `<div class="chat-msg"><b style="color:${m.color === '#f8fafc' ? '#0f2544' : m.color}">${m.name}：</b>${m.text}</div>`
      ).join('');
      log.scrollTop = log.scrollHeight;
    }
  } else {
    $('overlay-meeting').classList.add('hidden');
    lastChatLen = 0;
  }

  // Ejection Overlay
  if (state.state === 'eject' && state.lastEject) {
    $('overlay-eject').classList.remove('hidden');
    const ej = state.lastEject;
    if (ej.tied) {
      $('eject-title').textContent = '⚖️ 平票！无人被放逐';
      $('eject-sub').textContent = '回到甲板继续调查...';
    } else if (ej.skipped) {
      $('eject-title').textContent = '⏭ 大家选择了跳过';
      $('eject-sub').textContent = '回到甲板继续调查...';
    } else {
      const rInfo = ROLES[ej.role] || ROLES.goose;
      $('eject-title').textContent = `💦 ${ej.name} 被请下了游轮！`;
      $('eject-sub').textContent = `TA 的真实身份是：${rInfo.icon} ${rInfo.name}`;
    }
  } else {
    $('overlay-eject').classList.add('hidden');
  }

  // Game Over Overlay
  if (state.state === 'game_over') {
    $('overlay-gameover').classList.remove('hidden');
    $('gameover-title').textContent = state.winnerTeam === 'duck' ? '🦆 伪装鸭胜利！' : '🪿 船员鹅胜利！';
    $('gameover-reason').textContent = state.winReason || '';
    $('gameover-roles').innerHTML = state.players.map((p) => {
      const rInfo = ROLES[p.role] || ROLES.goose;
      return `<div class="podium-row"><span>${p.name}${p.id === myId ? ' (你)' : ''}</span><span style="color:${rInfo.color}">${rInfo.icon} ${rInfo.name}</span></div>`;
    }).join('');
    $('btn-play-again').classList.toggle('hidden', !isHost);
    $('btn-back-lobby').classList.toggle('hidden', !isHost);
  } else {
    $('overlay-gameover').classList.add('hidden');
  }
});

socket.on('event', ({ type, payload }) => {
  if (type === 'sfx') sound.play(payload.name);
  else if (type === 'toast') toast(payload.text, 3000);
});

// === INPUT ===
const keys = new Set();
let pendingJump = false;

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const code = e.code;
  keys.add(code);
  if (code === 'Space') { e.preventDefault(); pendingJump = true; }
  if (code === 'KeyE') socket.emit('action_interact');
  if (code === 'KeyR') socket.emit('action_report');
  if (code === 'KeyK') socket.emit('action_kill');
  if (code === 'KeyQ') socket.emit('action_sabotage');
  if (code === 'Digit1') socket.emit('emote', 1);
  if (code === 'Digit2') socket.emit('emote', 2);
  if (code === 'Digit3') socket.emit('emote', 3);
  if (code === 'Digit4') socket.emit('emote', 4);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

setInterval(() => {
  if (!currentRoomCode || !latestState || latestState.state !== 'playing') {
    pendingJump = false;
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
    jump: pendingJump
  });
  pendingJump = false;
}, 33);
