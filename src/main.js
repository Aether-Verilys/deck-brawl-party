import { io } from 'socket.io-client';
import { GameClient } from './engine/gameClient.js';
import { createLocalRoomAdapter } from './net/localAdapter.js';
import { sound } from './audio.js';
import { ANIMALS, ITEMS, PLAYER_COLORS, HAT_STYLES, PHYSICS } from '../shared/constants.js';

const HAT_LABELS = { sailor: '水手帽', captain: '船长帽', bucket: '渔夫帽', visor: '遮阳帽', pirate: '海盗帽', crown_hat: '小皇冠' };
const $ = (id) => document.getElementById(id);

const canvas = $('game-canvas');
const client = new GameClient(canvas);

// Allow pointing a static frontend (e.g. Vercel) at a dedicated Socket.IO backend via VITE_SERVER_URL or ?server=...
const configuredServerUrl = (
  new URLSearchParams(window.location.search).get('server') ||
  import.meta.env.VITE_SERVER_URL ||
  ''
).trim();

const socket = io(configuredServerUrl || undefined, {
  reconnectionAttempts: 2,
  timeout: 3500
});

let usingLocalMode = false;
let localAdapter = null;
let serverFailedNoticeShown = false;

function getTransport() {
  if (usingLocalMode && localAdapter) return localAdapter;
  return socket;
}

function activateLocalMode(reasonText) {
  if (!usingLocalMode) {
    usingLocalMode = true;
    localAdapter = createLocalRoomAdapter({
      onState: handleState,
      onEvent: handleServerEvent
    });
  }
  if (!serverFailedNoticeShown) {
    serverFailedNoticeShown = true;
    toast(reasonText || '🎮 当前为单机/AI模式（Vercel 不支持 WebSocket，多人联机请部署服务端并配置 VITE_SERVER_URL）', 4200);
  }
  return localAdapter;
}

const savedName = localStorage.getItem('lb_name') || `团子${Math.floor(Math.random() * 90 + 10)}`;
let selectedAnimal = localStorage.getItem('lb_animal') || ANIMALS[0].id;
let selectedColor = localStorage.getItem('lb_color') || PLAYER_COLORS[0];
let selectedHat = localStorage.getItem('lb_hat') || HAT_STYLES[0];
let currentRoomCode = null;
let myId = null;
let latestState = null;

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
  ['home', 'lobby', 'hud'].forEach((s) => $(`screen-${s}`).classList.toggle('active', s === name));
}

function renderPickers() {
  const ap = $('animal-picker'); ap.innerHTML = '';
  ANIMALS.forEach((a) => {
    const chip = document.createElement('button');
    chip.className = 'animal-chip' + (a.id === selectedAnimal ? ' selected' : '');
    chip.textContent = `${a.icon} ${a.name}`;
    chip.onclick = () => { selectedAnimal = a.id; localStorage.setItem('lb_animal', a.id); sound.play('click'); renderPickers(); };
    ap.appendChild(chip);
  });

  const cp = $('color-picker'); cp.innerHTML = '';
  PLAYER_COLORS.forEach((col) => {
    const sw = document.createElement('button');
    sw.className = 'swatch' + (col === selectedColor ? ' selected' : '');
    sw.style.background = col;
    sw.onclick = () => { selectedColor = col; localStorage.setItem('lb_color', col); sound.play('click'); renderPickers(); };
    cp.appendChild(sw);
  });

  const hp = $('hat-picker'); hp.innerHTML = '';
  HAT_STYLES.forEach((hat) => {
    const chip = document.createElement('button');
    chip.className = 'hat-chip' + (hat === selectedHat ? ' selected' : '');
    chip.textContent = HAT_LABELS[hat] || hat;
    chip.onclick = () => { selectedHat = hat; localStorage.setItem('lb_hat', hat); sound.play('click'); renderPickers(); };
    hp.appendChild(chip);
  });
}
renderPickers();

function getProfilePayload() {
  const name = $('input-name').value.trim() || '小动物';
  localStorage.setItem('lb_name', name);
  return { name, animal: selectedAnimal, color: selectedColor, hat: selectedHat };
}

function onJoined(res) {
  if (!res?.ok) { toast(res?.error || '连接房间失败'); return; }
  currentRoomCode = res.code; myId = res.playerId;
  client.setLocalPlayer(myId);
  $('lobby-code').textContent = res.code;
  window.history.replaceState({}, '', `?room=${res.code}`);
  sound.play('click');
  showScreen('lobby');
}

function ensureTransportAndEmit(event, payload, cb) {
  if (socket.connected && !usingLocalMode) {
    socket.emit(event, payload, cb);
    return;
  }
  // If we're on a static host (e.g. Vercel) or backend is unreachable, seamlessly play locally with AI!
  const adapter = activateLocalMode('🎮 未检测到联机后端，已自动切换为单机/AI模式（可直接游玩！）');
  adapter.emit(event, payload, cb);
}

socket.on('connect', () => {
  // If a real server connects before user starts a local room, prefer multiplayer!
  if (!currentRoomCode) {
    usingLocalMode = false;
  }
});

socket.on('connect_error', () => {
  if (!currentRoomCode) {
    activateLocalMode('🎮 当前托管环境不支持 WebSocket，已自动启用单机/AI模式！');
  }
});

$('btn-quick').onclick = () => {
  sound.ensure();
  ensureTransportAndEmit('quick_play', getProfilePayload(), onJoined);
};
$('btn-create').onclick = () => {
  sound.ensure();
  ensureTransportAndEmit('create_room', getProfilePayload(), onJoined);
};
$('btn-join').onclick = () => {
  sound.ensure();
  const code = $('input-code').value.trim().toUpperCase();
  if (code.length < 4) { toast('请输入4位房间号'); return; }
  ensureTransportAndEmit('join_room', { ...getProfilePayload(), code }, onJoined);
};

$('mute-btn').onclick = () => { $('mute-btn').textContent = sound.toggleMute() ? '🔇' : '🔊'; };

$('btn-copy-link').onclick = async () => {
  try { await navigator.clipboard.writeText(`${window.location.origin}?room=${currentRoomCode}`); toast('✅ 邀请链接已复制！'); }
  catch { toast(`房间号：${currentRoomCode}`); }
};

function leaveRoom() {
  getTransport().emit('leave_room');
  currentRoomCode = null; latestState = null;
  client.clearEntities();
  $('overlay-secret').classList.add('hidden');
  $('overlay-gameover').classList.add('hidden');
  window.history.replaceState({}, '', window.location.pathname);
  showScreen('home');
}

$('btn-leave').onclick = leaveRoom;
$('hud-leave-btn').onclick = leaveRoom;

$('btn-bot-minus').onclick = () => { if (latestState?.hostId === myId) getTransport().emit('update_settings', { botTargetCount: Math.max(3, latestState.botTargetCount - 1) }); };
$('btn-bot-plus').onclick = () => { if (latestState?.hostId === myId) getTransport().emit('update_settings', { botTargetCount: Math.min(8, latestState.botTargetCount + 1) }); };
$('btn-start').onclick = () => { sound.ensure(); getTransport().emit('start_game'); };
$('btn-play-again').onclick = () => { $('overlay-gameover').classList.add('hidden'); getTransport().emit('start_game'); };
$('btn-back-lobby').onclick = () => { $('overlay-gameover').classList.add('hidden'); getTransport().emit('return_lobby'); };
$('skill-loot').onclick = () => getTransport().emit('action_loot');

function handleState(state) {
  if (!currentRoomCode) return;
  latestState = state;
  client.updateState(state);

  const isHost = state.hostId === myId;
  const me = state.me;

  if (state.state === 'lobby') {
    showScreen('lobby');
    $('overlay-secret').classList.add('hidden');
    $('overlay-gameover').classList.add('hidden');
    $('lobby-code').textContent = state.code;
    $('player-count').textContent = `${state.players.length}/8`;
    $('bot-count-val').textContent = state.botTargetCount;
    $('btn-start').classList.toggle('hidden', !isHost);
    $('host-wait-msg').classList.toggle('hidden', isHost);

    const list = $('lobby-players'); list.innerHTML = '';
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

  showScreen('hud');
  $('hud-day-pill').textContent = `第 ${state.dayNum} 天`;
  $('hud-timer').textContent = Math.ceil(state.voyageTimeLeft);

  const w = state.weather || { id: 'calm', icon: '☀️', name: '风平浪静', desc: '' };
  const wb = $('weather-banner');
  wb.className = `weather-banner ${w.id}`;
  wb.textContent = `${w.icon} ${w.name} · ${w.desc}`;

  if (me) {
    $('hud-deck-pill').textContent = `📍 ${me.deckLabel}`;
    $('hp-text').textContent = `${me.hp}/100`;
    $('hp-bar-fill').style.width = `${me.hp}%`;
    $('shield-pill').classList.toggle('hidden', !me.shield);
    $('mini-ally').textContent = me.ally ? `${me.ally.name}${me.ally.alive ? '' : ' (落水)'}` : '---';
    $('mini-rival').textContent = me.rival ? `${me.rival.name}${me.rival.alive ? '' : ' (已出局✅)'}` : '---';
    $('skill-loot').classList.toggle('highlight', Boolean(me.nearCrateId && me.alive));

    const slotsEl = $('inv-slots');
    slotsEl.innerHTML = '';
    if (!me.inventory || me.inventory.length === 0) {
      slotsEl.innerHTML = '<span style="font-size:11.5px;opacity:0.6">空</span>';
    } else {
      me.inventory.forEach((itemId, idx) => {
        const it = ITEMS[itemId];
        if (!it) return;
        const btn = document.createElement('button');
        btn.className = 'inv-slot' + (itemId === 'jewel' ? ' passive' : '');
        btn.title = it.desc;
        btn.textContent = `${idx + 1}:${it.icon}${it.name}`;
        btn.onclick = () => getTransport().emit('use_item', idx);
        slotsEl.appendChild(btn);
      });
    }
  }

  // Roster
  $('hud-scores').innerHTML = state.players.slice(0, 6).map((p) => {
    const aMeta = ANIMALS.find(a => a.id === p.animal);
    return `<span class="hud-score-item ${p.alive ? '' : 'out'}">${aMeta ? aMeta.icon : '🐾'} ${p.name}${p.shield ? '🛡️' : ''}</span>`;
  }).join('');

  // Secret reveal
  if (state.state === 'secret_reveal' && me) {
    $('overlay-secret').classList.remove('hidden');
    $('rev-ally-name').textContent = me.ally ? me.ally.name : '---';
    $('rev-rival-name').textContent = me.rival ? me.rival.name : '---';
  } else {
    $('overlay-secret').classList.add('hidden');
  }

  // Skill CDs
  const meFull = state.players.find(p => p.id === myId);
  if (meFull) {
    $('skill-dash-cd').style.transform = `scaleY(${Math.min(1, meFull.dashCd / PHYSICS.DASH_COOLDOWN)})`;
    $('skill-bump-cd').style.transform = `scaleY(${Math.min(1, meFull.bumpCd / PHYSICS.BUMP_COOLDOWN)})`;
  }

  // Lifeboat Settlement Table
  if (state.state === 'game_over') {
    $('overlay-gameover').classList.remove('hidden');
    const results = state.finalResults || [];
    const champ = results[0];
    $('gameover-title').textContent = champ ? `🏆 ${champ.name} 总分 ${champ.total} 夺冠！` : '航行结束';
    $('gameover-list').innerHTML = results.map((r, i) => {
      const aMeta = ANIMALS.find(a => a.id === r.animal);
      const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
      return `
        <div class="score-row">
          <span>${medal} ${aMeta ? aMeta.icon : '🐾'} ${r.name}${r.alive ? '' : '(落水)'}</span>
          <span>❤️好友 ${r.allyName} ${r.allyAlive ? '+30' : '+0'}</span>
          <span>🗡️仇敌 ${r.rivalName} ${r.rivalOut ? '+30' : '+0'}</span>
          <span class="score-pts">${r.total}分</span>
        </div>
      `;
    }).join('');
    $('btn-play-again').classList.toggle('hidden', !isHost);
    $('btn-back-lobby').classList.toggle('hidden', !isHost);
  } else {
    $('overlay-gameover').classList.add('hidden');
  }
}

function handleServerEvent({ type, payload }) {
  if (type === 'sfx') sound.play(payload.name);
  else if (type === 'toast') toast(payload.text, 2400);
  else if (type === 'splash') {
    client.spawnSplash(payload.x, payload.z);
    if (payload.name) toast(`💦 ${payload.name} 坠入大海啦！`, 1800);
  } else if (type === 'hit') client.spawnHitSparks(payload.x, payload.y, payload.z);
  else if (type === 'dash') client.spawnDashPuff(payload.x, payload.y, payload.z);
  else if (type === 'bump') client.spawnBumpRing(payload.x, payload.y, payload.z);
  else if (type === 'confetti') client.spawnConfettiBurst();
}

socket.on('state', handleState);
socket.on('event', handleServerEvent);

const keys = new Set();
let pendingJump = false, pendingDash = false, pendingBump = false;

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const code = e.code;
  keys.add(code);
  if (code === 'Space') { e.preventDefault(); pendingJump = true; }
  if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyJ') pendingDash = true;
  if (code === 'KeyF' || code === 'KeyK') pendingBump = true;
  if (code === 'KeyE') getTransport().emit('action_loot');
  if (code === 'Digit1') getTransport().emit('use_item', 0);
  if (code === 'Digit2') getTransport().emit('use_item', 1);
  if (code === 'Digit3') getTransport().emit('use_item', 2);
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
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  getTransport().emit('input', {
    moveX: ix * cos + iz * sin,
    moveZ: -ix * sin + iz * cos,
    jump: pendingJump, dash: pendingDash, bump: pendingBump
  });
  pendingJump = pendingDash = pendingBump = false;
}, 33);
