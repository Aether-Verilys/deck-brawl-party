import { GameEngine } from './game/engine.js';

const el = (id) => document.getElementById(id);

const ui = {
  toast(text, kind = '') {
    const feed = el('toastFeed');
    const div = document.createElement('div');
    div.className = `toast ${kind}`;
    div.textContent = text;
    feed.appendChild(div);
    while (feed.children.length > 4) {
      feed.removeChild(feed.firstChild);
    }
    setTimeout(() => {
      div.remove();
    }, 3600);
  },

  updateHUD(s) {
    el('phasePill').textContent = s.isNight ? '🌙 黑夜' : '☀️ 白天';
    el('zonePill').textContent = s.zoneName;
    const pct = `${(s.progress * 100).toFixed(1)}%`;
    el('routeFill').style.width = pct;
    el('routeShip').style.left = pct;

    const hull = Math.round(s.hull);
    const fuel = Math.round(s.fuel);
    el('hullVal').textContent = `${hull}%`;
    el('hullBar').style.width = `${hull}%`;
    el('hullBar').style.background = hull < 35 ? '#e05252' : hull < 65 ? '#e89b3c' : '#3fb88d';

    el('fuelVal').textContent = `${fuel}%`;
    el('fuelBar').style.width = `${fuel}%`;
    el('fuelBar').style.background = fuel < 25 ? '#e05252' : '#e89b3c';

    el('treasureVal').textContent = `💎 ${s.treasures}`;
    el('buoyVal').textContent = `🛟 ${s.buoys}`;
    el('heldVal').textContent = s.held;

    el('leakChip').classList.toggle('hidden', !s.leaking);
    el('monsterAlertChip').classList.toggle('hidden', !s.monsterAlert);

    const promptPill = el('promptPill');
    if (s.prompt) {
      promptPill.textContent = s.prompt;
      promptPill.classList.remove('hidden');
    } else {
      promptPill.classList.add('hidden');
    }
  },

  setCameraMode(mode) {
    const names = ['第一人称', '剖面', '航道'];
    el('btnCamera').textContent = names[mode] || '视角';
    el('crosshair').classList.toggle('hidden', mode !== 0);
  },

  setPointerLocked(locked) {
    el('crosshair').style.borderColor = locked ? '#ffd984' : 'rgba(255, 244, 214, 0.85)';
  },

  setPaused(paused) {
    el('pauseOverlay').classList.toggle('hidden', !paused);
    if (paused) {
      el('crosshair').classList.add('hidden');
    } else if (engine.cameraMode === 0 && engine.running) {
      el('crosshair').classList.remove('hidden');
    }
  },

  showEnd({ victory, treasures, hull, elapsed, tags }) {
    el('hud').classList.add('hidden');
    el('pauseOverlay').classList.add('hidden');
    el('crosshair').classList.add('hidden');
    el('endOverlay').classList.remove('hidden');
    el('endBadge').textContent = victory ? '航程成功 · 抵达 B 港' : '航程失败 · 船体沉没';
    el('endTitle').textContent = victory ? '顺利靠岸！' : '暗潮吞没了小船…';
    el('endSummary').textContent = victory
      ? `全船活着抵达 B 港，共带回 ${treasures} 口大金箱，船体剩余耐久 ${hull}%。`
      : `遗憾没能撑到 B 港，船上当时共有 ${treasures} 口大金箱。`;

    el('endStats').innerHTML = `
      <div class="end-stat"><div class="ek">带回大金箱</div><div class="ev">💎 ${treasures}</div></div>
      <div class="end-stat"><div class="ek">剩余耐久</div><div class="ev">${hull}%</div></div>
      <div class="end-stat"><div class="ek">总用时</div><div class="ev">${elapsed}s</div></div>
    `;

    el('endTags').innerHTML = tags.map((t) => `<span class="fun-tag">${t}</span>`).join('');
  },
};

const engine = new GameEngine(el('canvas-container'), ui);

el('btnStart').addEventListener('click', () => {
  const enableAI = el('chkAI').checked;
  el('startOverlay').classList.add('hidden');
  el('hud').classList.remove('hidden');
  engine.start(enableAI);
});

el('btnRestart').addEventListener('click', () => {
  const enableAI = el('chkAI').checked;
  el('endOverlay').classList.add('hidden');
  el('hud').classList.remove('hidden');
  engine.start(enableAI);
});

el('btnToggleTime').addEventListener('click', () => engine.toggleDayNight());
el('btnCamera').addEventListener('click', () => engine.cycleCamera());
el('btnPause').addEventListener('click', () => engine.togglePause());
el('btnResume').addEventListener('click', () => engine.setPaused(false));
el('btnPauseRestart').addEventListener('click', () => {
  const enableAI = el('chkAI').checked;
  el('pauseOverlay').classList.add('hidden');
  el('hud').classList.remove('hidden');
  engine.start(enableAI);
});
el('btnMute').addEventListener('click', () => {
  const muted = engine.toggleMute();
  el('muteIcon').innerHTML = muted
    ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
    : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>';
});
