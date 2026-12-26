import { io } from 'socket.io-client';
import { GameClient } from './engine/gameClient.js';
import { createLocalRoomAdapter } from './net/localAdapter.js';
import { sound } from './audio.js';
import { ANIMALS, PLAYER_COLORS, HAT_STYLES, PHYSICS } from '../shared/constants.js';

const HAT_LABELS = { sailor: '水手帽', captain: '船长帽', bucket: '渔夫帽', visor: '遮阳帽', pirate: '海盗帽', crown_hat: '小皇冠' };
const $ = (id) => document.getElementById(id);

const canvas = $('game-canvas');
const client = new GameClient(canvas);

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
    localAdapter = createLocalRoomAdapter({ onState: handleState, onEvent: handleServerEvent });
  }
  if (!serverFailedNoticeShown) {
    serverFailedNoticeShown = true;
    toast(reasonText || '🎮 当前为单机/AI模式（可直接游玩！）', 3600);
  }
  return localAdapter;
}

let selectedAnimal = localStorage.getItem('dsm_prof') || ANIMALS[0].id;
let selectedColor = localStorage.getItem('dsm_color') || PLAYER_COLORS[0];
let currentRoomCode = null;
let myId = null;
let latestState = null;

const roomFromUrl = new URLSearchParams(window.location.search).get('room');
if (roomFromUrl) $('input-code').value = roomFromUrl.toUpperCase().slice(0, 4);

let toastTimer = null;
function toast(msg, ms = 1800) {
  const box = $('toast-container');
  // Replace existing toast so messages NEVER stack or spam the screen!
  box.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  box.appendChild(el);
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.remove(); toastTimer = null; }, ms);
}

function showScreen(name) {
  ['home', 'lobby', 'hud'].forEach((s) => $(`screen-${s}`).classList.toggle('active', s === name));
}

function renderPickers() {
  const ap = $('animal-picker'); ap.innerHTML = '';
  ANIMALS.forEach((a) => {
    const chip = document.createElement('button');
    chip.className = 'animal-chip' + (a.id === selectedAnimal ? ' selected' : '');
    chip.title = a.perk || '';
    chip.textContent = `${a.icon} ${a.name}`;
    chip.onclick = () => {
      selectedAnimal = a.id;
      localStorage.setItem('dsm_prof', a.id);
      sound.play('click');
      renderPickers();
    };
    ap.appendChild(chip);
  });
  const activeProf = ANIMALS.find(a => a.id === selectedAnimal) || ANIMALS[0];
  const perkEl = $('prof-perk-preview');
  if (perkEl && activeProf?.perk) perkEl.textContent = `· ${activeProf.perk}`;

  const cp = $('color-picker'); cp.innerHTML = '';
  PLAYER_COLORS.forEach((col) => {
    const sw = document.createElement('button');
    sw.className = 'swatch' + (col === selectedColor ? ' selected' : '');
    sw.style.background = col;
    sw.onclick = () => { selectedColor = col; localStorage.setItem('dsm_color', col); sound.play('click'); renderPickers(); };
    cp.appendChild(sw);
  });
}
renderPickers();

function getProfilePayload() {
  const prof = ANIMALS.find(a => a.id === selectedAnimal) || ANIMALS[0];
  return { name: prof.name, animal: selectedAnimal, color: selectedColor, hat: 'sailor' };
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
  const adapter = activateLocalMode('🎮 未检测到联机后端，已自动切换为单机/AI模式！');
  adapter.emit(event, payload, cb);
}

socket.on('connect', () => { if (!currentRoomCode) usingLocalMode = false; });
socket.on('connect_error', () => { if (!currentRoomCode) activateLocalMode('🎮 已自动启用单机/AI模式！'); });

$('btn-quick').onclick = () => { sound.ensure(); ensureTransportAndEmit('quick_play', getProfilePayload(), onJoined); };
$('btn-create').onclick = () => { sound.ensure(); ensureTransportAndEmit('create_room', getProfilePayload(), onJoined); };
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
let revealDismissed = false;
$('overlay-secret').onclick = () => {
  revealDismissed = true;
  $('overlay-secret').classList.add('hidden');
};

$('btn-start').onclick = () => { revealDismissed = false; sound.ensure(); getTransport().emit('start_game'); };
$('btn-play-again').onclick = () => { revealDismissed = false; $('overlay-gameover').classList.add('hidden'); getTransport().emit('start_game'); };
$('btn-back-lobby').onclick = () => { $('overlay-gameover').classList.add('hidden'); getTransport().emit('return_lobby'); };
$('skill-interact').onclick = () => getTransport().emit('action_interact');
$('skill-kick').onclick = () => getTransport().emit('action_kick');
document.querySelectorAll('.emote-btn').forEach((btn) => { btn.onclick = () => getTransport().emit('emote', Number(btn.dataset.emote)); });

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
        </div>
      `;
      list.appendChild(row);
    });
    return;
  }

  showScreen('hud');
  $('hud-act-pill').textContent = state.act?.name || '第一幕';
  $('hud-timer').textContent = Math.ceil(state.voyageTimeLeft);

  // Live Ship Balance Tilt Needle + Hydrostatic Buoyancy % + 2x4 Mini-Hull Status Grid
  const pct = Math.max(5, Math.min(95, 50 + (state.rollTorque || 0) * 45));
  $('tilt-needle').style.left = `${pct}%`;
  const bpct = state.buoyancyPct ?? 100;
  const bpEl = $('buoyancy-pct');
  if (bpEl) {
    bpEl.textContent = `${bpct}%`;
    bpEl.style.color = bpct < 50 ? '#f87171' : (bpct < 80 ? '#fbbf24' : '#34d399');
  }
  const grid = $('mini-hull-grid');
  if (grid && state.hull) {
    // Arrange row 1 = Port (left), row 2 = Starboard (right), bow -> stern
    const order = ['p_bow', 'p_mid_f', 'p_mid_a', 'p_stern', 's_bow', 's_mid_f', 's_mid_a', 's_stern'];
    grid.innerHTML = order.map((id) => {
      const c = state.hull.find(h => h.id === id);
      const cls = c?.broken ? 'broken' : (c && c.hp < 95 ? 'warn' : '');
      return `<span class="hull-cell-dot ${cls}" title="${c?.name || ''} ${c?.hp ?? 100}%"></span>`;
    }).join('');
  }

  if (me) {
    $('hud-deck-pill').textContent = `📍 ${me.deckLabel}`;
    $('mini-ally').textContent = me.ally ? `${me.ally.name}${me.ally.life === 'drowned' ? ' (溺亡)' : (me.ally.life === 'swimming' ? ' (落海🆘)' : '')}` : '---';
    $('mini-rival').textContent = me.rival ? `${me.rival.name}${me.rival.life === 'drowned' ? ' (已出局✅)' : (me.rival.life === 'swimming' ? ' (落海快踹!)' : '')}` : '---';
    $('mini-jewels').textContent = `${me.jewels} 颗 (+${me.jewelScore}分)`;

    // Swimming Oxygen Panic Bar
    if (me.life === 'swimming') {
      $('swim-alert').classList.remove('hidden');
      $('swim-text').textContent = me.nearLadder
        ? `🪜 已到绿色上船口！快按 [E] 或 [空格] 爬回甲板！（${me.oxygen.toFixed(1)}s）`
        : `🫧 溺水倒计时 ${me.oxygen.toFixed(1)}s！快游向发光的绿色「上船口」！`;
      $('oxygen-fill').style.width = `${Math.max(0, Math.min(100, (me.oxygen / PHYSICS.SWIM_OXYGEN_SEC) * 100))}%`;
    } else {
      $('swim-alert').classList.add('hidden');
    }

    // Save / Kick / Hull Repair / Breach Context Prompt (compact bar above bottom controls)
    if (me.life === 'alive' && me.saveTargetName) {
      $('context-prompt').classList.remove('hidden');
      $('context-text').textContent = `发现落海的 ${me.saveTargetName}！ [E] 扶起 (+6分) / [K] 踹下去 (-2.6s)`;
      $('skill-interact').classList.add('highlight');
      $('skill-kick').classList.add('danger');
      $('interact-label').textContent = `扶 ${me.saveTargetName}`;
    } else if (me.life === 'alive' && me.nearHullCell && (me.nearHullCell.broken || me.nearHullCell.hp < 100)) {
      $('context-prompt').classList.remove('hidden');
      const hc = me.nearHullCell;
      $('context-text').textContent = hc.broken
        ? `🚨 ${hc.name} 破洞进水中！ [E] 堵漏抢修 (+5分)`
        : `🛠️ ${hc.name} 耐久 ${hc.hp}%  [E] 抢修 / [K] 踹破!`;
      $('skill-interact').classList.add('highlight');
      $('skill-kick').classList.remove('danger');
      $('interact-label').textContent = hc.broken ? '堵漏!' : '修船/扶人';
    } else {
      $('context-prompt').classList.add('hidden');
      $('skill-interact').classList.toggle('highlight', Boolean(me.nearLadder));
      $('skill-kick').classList.remove('danger');
      $('interact-label').textContent = me.nearLadder ? '爬上船口!' : '扶人/堵漏';
    }
  }

  // Roster
  $('hud-scores').innerHTML = state.players.slice(0, 6).map((p) => {
    const aMeta = ANIMALS.find(a => a.id === p.animal);
    const cls = p.life === 'drowned' ? 'drowned' : (p.life === 'swimming' ? 'swimming' : '');
    return `<span class="hud-score-item ${cls}">${aMeta ? aMeta.icon : '🐾'} ${p.name}${p.life === 'swimming' ? '🆘' : ''}</span>`;
  }).join('');

  // Secret reveal (click anywhere to dismiss early!)
  if (state.state === 'secret_reveal' && me && !revealDismissed) {
    $('overlay-secret').classList.remove('hidden');
    $('rev-ally-name').textContent = me.ally ? me.ally.name : '---';
    $('rev-rival-name').textContent = me.rival ? me.rival.name : '---';
  } else {
    $('overlay-secret').classList.add('hidden');
    if (state.state !== 'secret_reveal') revealDismissed = false;
  }

  // Skill CDs
  const meFull = state.players.find(p => p.id === myId);
  if (meFull) {
    $('skill-dash-cd').style.transform = `scaleY(${Math.min(1, meFull.dashCd / PHYSICS.DASH_COOLDOWN)})`;
    $('skill-bump-cd').style.transform = `scaleY(${Math.min(1, meFull.bumpCd / PHYSICS.BUMP_COOLDOWN)})`;
    $('skill-kick-cd').style.transform = `scaleY(${Math.min(1, (meFull.kickCd || 0) / 0.9)})`;
  }

  // Final Scoreboard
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
          <span>${medal} ${aMeta ? aMeta.icon : '🐾'} ${r.name}${r.survived ? '' : '(溺亡)'}</span>
          <span>❤️${r.allyName}${r.allyAlive ? '+30' : '+0'}</span>
          <span>🗡️${r.rivalName}${r.rivalDrowned ? '+30' : '+0'}</span>
          <span>💎${r.jewels} 😇${r.saves} 😈${r.kicks}</span>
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
  else if (type === 'toast') toast(payload.text, 1750);
  else if (type === 'splash') {
    client.spawnSplash(payload.x, payload.z, payload.y);
    // Only show splash alert for YOU, your secret Ally, or your secret Rival (zero spam!)
    const me = latestState?.me;
    const isImportant = payload.name && (
      payload.name === latestState?.players?.find(p => p.id === myId)?.name ||
      payload.name === me?.ally?.name ||
      payload.name === me?.rival?.name
    );
    if (isImportant) toast(`💦 ${payload.name} 落海了！`, 1600);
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
  if (code === 'KeyF') pendingBump = true;
  if (code === 'KeyE') getTransport().emit('action_interact');
  if (code === 'KeyK') getTransport().emit('action_kick');
  if (code === 'Digit1') getTransport().emit('emote', 1);
  if (code === 'Digit2') getTransport().emit('emote', 2);
  if (code === 'Digit3') getTransport().emit('emote', 3);
  if (code === 'Digit4') getTransport().emit('emote', 4);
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
