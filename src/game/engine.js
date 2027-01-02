import * as THREE from 'three';
import { SHIP, VOYAGE, ITEM_TYPES, getZoneAt } from './constants.js';
import { SoundEngine } from './audio.js';
import { SeaWorld } from './world.js';
import { CutawayShip } from './ship.js';
import {
  createItemMesh,
  createCrewMesh,
  createMonsterMesh,
  createFirstPersonRig,
  SoundRingPool,
  clampToDeck,
} from './entities.js';

const GRAVITY = 19.5;
const JUMP_SPEED = 7.4;

export class GameEngine {
  constructor(container, ui) {
    this.container = container;
    this.ui = ui;

    this.sound = new SoundEngine();

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      logarithmicDepthBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.72;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.18, 340);
    this.scene.add(this.camera);

    // First-person hands, sleeves, held item mount & kick boot
    this.fpRig = createFirstPersonRig();
    this.camera.add(this.fpRig.root);
    this.fpRig.root.visible = false;
    this.viewmodelType = null;
    this.viewmodelMesh = null;

    this.fpAnims = {
      grab: 0,
      throw: 0,
      kick: 0,
      landImpact: 0,
      bobPhase: 0,
      moveBlend: 0,
    };

    this.cameraMode = 0; // 0: 第一人称, 1: 全船剖面, 2: 高空航道
    this.cameraTargetPos = new THREE.Vector3(0, 10.2, 35.5);
    this.cameraLook = new THREE.Vector3(0, 2.5, 0);

    this.fpYaw = 0;
    this.fpPitch = -0.1; // subtle downward tilt from elevated bridge straight onto oncoming sea!
    this.dragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;
    this.pointerLocked = false;

    this.world = new SeaWorld(this.scene);
    this.ship = new CutawayShip(this.scene);
    this.soundRings = new SoundRingPool(this.ship.group);

    this.running = false;
    this.paused = false;
    this.ended = false;
    this.enableAI = true;
    this.elapsed = 0;
    this.distance = 0;
    this.shipLatZ = 0;
    this.latVelZ = 0;      // lateral knockback velocity when reef hits ship!
    this.impactYaw = 0;    // ship gets physically knocked crooked (yaw deflection)!
    this.impactRoll = 0;   // sudden roll jolt on reef impact
    this.hull = 100;
    this.fuel = 78;
    this.steerInput = 0;
    this.dayTime = 4;
    this.manualNight = null;
    this.shake = 0;
    this.leakPos = null;
    this.nextItemId = 1;

    this.items = [];
    this.crews = [];
    this.footprints = [];
    this.monster = null;
    this.targetedItem = null;
    this.lastNoise = { x: -10, y: SHIP.LOWER_Y, z: 0, deck: 'lower', strength: 0, time: -99 };
    this.stats = this._emptyStats();

    this._tmpWorldPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');

    this.keys = new Set();
    this._bindEvents();

    this._setupEntities();
    this.ship.setCutaway(false);
    this.camera.fov = 50;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(28, 13.5, 28);
    this.camera.lookAt(0, 3.0, 0);

    this.lastFrame = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _emptyStats() {
    return {
      coalAdded: 0,
      leaksRepaired: 0,
      locksClosed: 0,
      kicksDone: 0,
      buoysThrown: 0,
      bucketsThrown: 0,
      jumpsUsed: 0,
      monsterHits: 0,
      reefsHit: 0,
      helmTime: 0,
    };
  }

  _bindEvents() {
    this._onResize = () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', this._onResize);

    this._onKeyDown = (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (code === 'Escape' && this.running && !this.ended) {
        e.preventDefault();
        this.togglePause();
        return;
      }
      if (!this.keys.has(code)) {
        this.keys.add(code);
        if (this.running && !this.paused && !this.ended) {
          this._handleActionKey(code);
        }
      }
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    const dom = this.renderer.domElement;
    this._onMouseDown = (e) => {
      if (!this.running || this.paused || this.ended || this.cameraMode !== 0) return;
      this.dragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      if (!this.pointerLocked && dom.requestPointerLock) {
        try {
          const p = dom.requestPointerLock();
          if (p && p.catch) p.catch(() => {});
        } catch {
          // drag fallback works seamlessly
        }
      }
    };
    this._onMouseUp = () => {
      this.dragging = false;
    };
    this._onMouseMove = (e) => {
      if (!this.running || this.paused || this.ended || this.cameraMode !== 0) return;
      let dx = 0;
      let dy = 0;
      if (document.pointerLockElement === dom) {
        dx = e.movementX || 0;
        dy = e.movementY || 0;
      } else if (this.dragging) {
        dx = e.clientX - this.lastMouseX;
        dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      } else {
        return;
      }
      const sens = 0.0034;
      this.fpYaw -= dx * sens;
      this.fpPitch = Math.max(-0.95, Math.min(0.85, this.fpPitch - dy * sens));
    };
    this._onPointerLockChange = () => {
      const wasLocked = this.pointerLocked;
      this.pointerLocked = document.pointerLockElement === dom;
      this.ui.setPointerLocked(this.pointerLocked);
      // Standard FPS UX: pressing Esc while pointer-locked unlocks AND pauses!
      if (wasLocked && !this.pointerLocked && this.running && !this.ended && this.cameraMode === 0 && !this.paused) {
        this.setPaused(true);
      }
    };

    dom.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
  }

  _setupEntities() {
    for (const it of this.items) {
      if (it.mesh.parent) it.mesh.parent.remove(it.mesh);
    }
    for (const c of this.crews) {
      if (c.mesh.parent) c.mesh.parent.remove(c.mesh);
    }
    for (const fp of this.footprints) this.ship.group.remove(fp.mesh);
    if (this.monster && this.monster.mesh.parent) this.ship.group.remove(this.monster.mesh);
    this.soundRings.clear();

    this.items = [];
    this.crews = [];
    this.footprints = [];

    // Spawn player ON THE ELEVATED CAPTAIN'S BRIDGE (panoramic view over bow & sea!)
    const player = this._createCrew('你', 0x2b7ca0, 0xf0b85a, true, -8.8, 0.0, 'upper', SHIP.BRIDGE_Y);
    this.crews.push(player);
    this.player = player;

    if (this.enableAI) {
      this.crews.push(this._createCrew('阿海', 0x4b9976, 0xd84f40, false, 7.6, -1.6, 'upper', SHIP.UPPER_Y));
      this.crews.push(this._createCrew('大壮', 0xc97b38, 0x3b596e, false, 7.4, 1.4, 'lower', SHIP.LOWER_Y));
    }

    // Starter items placed cleanly inside the 4 compartments & upper deck
    this.spawnItem('lifebuoy', -13.0, SHIP.UPPER_Y, -2.5, 'upper');
    this.spawnItem('lifebuoy', -13.8, SHIP.UPPER_Y, -2.0, 'upper');

    this.spawnItem('lantern', 8.5, SHIP.UPPER_Y, 2.2, 'upper');
    this.spawnItem('bucket', 5.6, SHIP.UPPER_Y, 2.4, 'upper');

    // Room 4 (Bow Cargo Room)
    this.spawnItem('coal', 7.8, SHIP.LOWER_Y, 0.8, 'lower');
    this.spawnItem('coal', 9.2, SHIP.LOWER_Y, 1.8, 'lower');
    this.spawnItem('plank', 10.6, SHIP.LOWER_Y, -2.2, 'lower');
    this.spawnItem('treasure', 8.8, SHIP.LOWER_Y, 2.5, 'lower');

    // Room 1 (Monster Warehouse)
    this.spawnItem('treasure', -11.4, SHIP.LOWER_Y, 1.2, 'lower');
    this.spawnItem('treasure', -9.2, SHIP.LOWER_Y, -1.4, 'lower');
    this.spawnItem('coal', -12.4, SHIP.LOWER_Y, -1.2, 'lower');
    this.spawnItem('plank', -8.0, SHIP.LOWER_Y, 1.8, 'lower');
    this.spawnItem('bucket', -7.2, SHIP.LOWER_Y, 0.6, 'lower');

    const mMesh = createMonsterMesh();
    mMesh.position.set(-10.8, SHIP.LOWER_Y, 0.0);
    this.ship.group.add(mMesh);
    this.monster = {
      mesh: mMesh,
      x: -10.8,
      y: SHIP.LOWER_Y,
      z: 0.0,
      vy: 0,
      deck: 'lower',
      state: 'guard',
      targetX: -10.8,
      targetZ: 0.0,
      targetDeck: 'lower',
      attackCooldown: 0,
      growlCooldown: 2,
      wanderTimer: 2,
    };
  }

  _createCrew(name, color, hatColor, isPlayer, x, z, deck, startY = null) {
    const mesh = createCrewMesh(color, hatColor, isPlayer);
    const y = startY !== null ? startY : (deck === 'upper' ? SHIP.UPPER_Y : SHIP.LOWER_Y);
    mesh.position.set(x, y, z);
    this.ship.group.add(mesh);
    return {
      name,
      isPlayer,
      mesh,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      onGround: true,
      facing: 0,
      deck,
      held: null,
      inWater: false,
      fallingToSea: false, // true when physically soaring off deck rail or out escape window into ocean!
      hasBuoy: false,
      wetTimer: 0,
      footprintTimer: 0,
      steering: false,
      stunTimer: 0,
      alive: true,
      aiTimer: 0.5 + Math.random(),
      aiGoal: null,
      waterRelX: -18,
      waterRelZ: 0,
      walkPhase: 0,
      climb: null,
    };
  }

  spawnItem(type, x, y, z, deck, parentIsWorld = false) {
    const mesh = createItemMesh(type);
    mesh.position.set(x, y, z);
    (parentIsWorld ? this.scene : this.ship.group).add(mesh);
    const item = {
      id: this.nextItemId++,
      type,
      mesh,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      deck,
      inWorld: parentIsWorld,
      holder: null,
      thrown: false,
    };
    this.items.push(item);
    return item;
  }

  start(enableAI) {
    this.sound.unlock();
    this.enableAI = enableAI;
    this.running = true;
    this.paused = false;
    this.ended = false;
    this.ui.setPaused(false);
    this.elapsed = 0;
    this.distance = 0;
    this.shipLatZ = 0;
    this.latVelZ = 0;
    this.impactYaw = 0;
    this.impactRoll = 0;
    this.hull = 100;
    this.fuel = 78;
    this.steerInput = 0;
    this.dayTime = 4;
    this.manualNight = null;
    this.cameraMode = 0;
    this.fpYaw = 0;
    this.fpPitch = -0.11;
    this.ship.lightsOn = true;
    this.ship.hatchOpen = true;
    this.ship.hatchLocked = false;
    this.ship.leaking = false;
    this.ship.setCutaway(false);
    this.leakPos = null;
    this.stats = this._emptyStats();
    this.world.reset();
    this._setupEntities();
    this.ui.setCameraMode(0);
    this.ui.toast('🚢 已登上抬高飞桥！可俯瞰前方暗礁，甲板与下舱窗户均可直接跳海', 'ok');
    this.sound.playHorn(true);
  }

  togglePause() {
    if (!this.running || this.ended) return;
    this.setPaused(!this.paused);
  }

  setPaused(val) {
    this.paused = val;
    this.keys.clear();
    this.dragging = false;
    if (val && document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.ui.setPaused(val);
  }

  toggleDayNight() {
    const curNight = this._isNight();
    this.manualNight = !curNight;
    this.sound.playDayNight(!curNight);
    this.ui.toast(!curNight ? '🌙 天黑了！仓库里的怪物开始躁动…' : '☀️ 天亮了！快结伴下舱搬煤摸宝', !curNight ? 'danger' : 'ok');
  }

  cycleCamera() {
    this.cameraMode = (this.cameraMode + 1) % 3;
    const isCutaway = this.cameraMode === 1;
    this.ship.setCutaway(isCutaway);
    if (this.cameraMode !== 0 && document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.ui.setCameraMode(this.cameraMode);
    const names = ['第一人称视角', '全船剖面视角', '高空航道视角'];
    this.ui.toast(`📷 ${names[this.cameraMode]}`);
  }

  toggleMute() {
    const next = !this.sound.muted;
    this.sound.setMuted(next);
    return next;
  }

  _isNight() {
    if (this.manualNight !== null) return this.manualNight;
    const phase = (this.dayTime % VOYAGE.DAY_CYCLE_SECONDS) / VOYAGE.DAY_CYCLE_SECONDS;
    return phase > 0.5;
  }

  _emitNoise(x, y, z, deck, strength, color = 0xf7d58b) {
    this.soundRings.emit(x, y, z, color, 2.8 + strength * 0.8);
    this.lastNoise = { x, y, z, deck, strength, time: this.elapsed };
    if (this.monster && strength >= 2.2) {
      if (this.monster.deck === deck || this.ship.hatchOpen || strength >= 4.5) {
        this.monster.targetX = x;
        this.monster.targetZ = z;
        this.monster.targetDeck = deck;
        this.monster.state = 'investigate';
      }
    }
  }

  _handleActionKey(code) {
    const p = this.player;
    if (!p || !p.alive || p.fallingToSea || p.climb) return;

    if (code === 'KeyT') {
      this.toggleDayNight();
      return;
    }
    if (code === 'KeyV') {
      this.cycleCamera();
      return;
    }
    if (code === 'Space') {
      this._tryJump(p);
      return;
    }
    if (code === 'KeyE') {
      this._tryInteract(p);
      return;
    }
    if (code === 'KeyG') {
      if (p.held) {
        this.fpAnims.throw = 1.0;
        this._throwItem(p, p.held);
      }
      return;
    }
    if (code === 'KeyF') {
      this._tryLockOrSteer(p);
      return;
    }
    if (code === 'KeyK') {
      this.fpAnims.kick = 1.0;
      this._tryKick(p);
    }
  }

  _dist2D(ax, az, bx, bz) {
    return Math.hypot(ax - bx, az - bz);
  }

  // Exact floor height at (x, z), including Elevated Bridge, Bridge Stairs, and Main Cabin Stairs!
  _getFloorHeight(x, z, currentDeck, currentY = null) {
    if (currentDeck === 'upper') {
      // 1. On Elevated Captain's Bridge platform
      const br = SHIP.BRIDGE;
      if (x >= br.MIN_X && x <= br.MAX_X && z >= br.MIN_Z && z <= br.MAX_Z) {
        // Only stand on top of bridge if already above or near bridge height (prevents snapping up through walls)
        if (currentY === null || currentY >= SHIP.UPPER_Y + 0.85) {
          return SHIP.BRIDGE_Y;
        }
      }
      // 2. On Walkable Bridge Stairs (X: -4.0 -> -6.4, Z: 1.2 -> 3.1)
      const bs = SHIP.BRIDGE_STAIR;
      if (x <= bs.BOT_X && x >= bs.TOP_X && z >= bs.Z_MIN && z <= bs.Z_MAX) {
        const t = (bs.BOT_X - x) / (bs.BOT_X - bs.TOP_X);
        return THREE.MathUtils.lerp(SHIP.UPPER_Y, SHIP.BRIDGE_Y, t);
      }
    }

    // 3. Main Staircase between Upper Deck & Lower Cabin
    const st = SHIP.STAIR;
    if (z >= st.Z_MIN && z <= st.Z_MAX && x >= st.BOT_X && x <= st.TOP_X) {
      if (!this.ship.hatchLocked) {
        const t = (x - st.BOT_X) / (st.TOP_X - st.BOT_X);
        return THREE.MathUtils.lerp(SHIP.LOWER_Y, SHIP.UPPER_Y, t);
      }
      if (currentDeck === 'upper') return SHIP.UPPER_Y + 0.16;
    }

    return currentDeck === 'upper' ? SHIP.UPPER_Y : SHIP.LOWER_Y;
  }

  _tryJump(c) {
    if (c.inWater || c.steering) return;
    if (c.onGround) {
      c.vy = JUMP_SPEED;
      c.onGround = false;
      this.sound.playJump();
      this._emitNoise(c.x, c.y, c.z, c.deck, 1.8, 0xffe49c);
    }
  }

  // Launch character into real physical gravity fall straight into the ocean (no teleport!)
  _launchOverboard(c, pushVx, pushVz, boostVy = 2.2) {
    if (c.held) {
      this._releaseItem(c, c.held, c.x, c.y + 0.25, c.z, c.deck);
    }
    this.stats.jumpsUsed++;
    c.fallingToSea = true;
    c.steering = false;
    c.onGround = false;
    c.vx = pushVx;
    c.vz = pushVz;
    c.vy = Math.max(c.vy, boostVy);
    // Detach into world coordinates so ship bobbing doesn't yank you mid-air!
    this.ship.group.updateMatrixWorld(true);
    const wp = this._tmpWorldPos.set(c.x, c.y, c.z);
    this.ship.group.localToWorld(wp);
    c.waterRelX = wp.x;
    c.y = wp.y;
    c.waterRelZ = wp.z;
    this.scene.add(c.mesh);
    c.mesh.position.set(c.waterRelX, c.y, c.waterRelZ);
  }

  _startLadderClimb(c) {
    const side = c.waterRelX >= 0 ? 'bow' : 'stern';
    const endX = side === 'bow' ? 12.6 : -12.6;
    const endZ = Math.max(-2.6, Math.min(2.6, c.waterRelZ * 0.35));
    c.climb = {
      t: 0,
      dur: 0.58,
      startX: c.waterRelX,
      startY: SHIP.WATER_Y,
      startZ: c.waterRelZ,
      endX,
      endY: SHIP.UPPER_Y,
      endZ,
    };
    this.sound.playPickup();
  }

  _tryLockOrSteer(c) {
    if (c.inWater) return;
    if (c.deck === 'upper' && this._dist2D(c.x, c.z, SHIP.STAIR.HATCH_X, SHIP.STAIR.HATCH_Z) < 3.5 && c.y < SHIP.UPPER_Y + 1.0) {
      this.ship.hatchLocked = !this.ship.hatchLocked;
      if (this.ship.hatchLocked) {
        this.ship.hatchOpen = false;
        this.stats.locksClosed++;
        this.ui.toast('🔒 正门舱门已上锁！下舱的人出不来啦', 'danger');
      } else {
        this.ship.hatchOpen = true;
        this.ui.toast('🔓 正门舱门已解锁');
      }
      this.fpAnims.grab = 0.8;
      this.sound.playHatch(this.ship.hatchLocked);
      this._emitNoise(SHIP.STAIR.HATCH_X, SHIP.UPPER_Y, SHIP.STAIR.HATCH_Z, 'upper', 2.8, 0xffa69e);
      return;
    }

    if (c.deck === 'upper' && c.y >= SHIP.BRIDGE_Y - 0.5 &&
      this._dist2D(c.x, c.z, SHIP.STATIONS.helm.x, SHIP.STATIONS.helm.z) < 2.8) {
      c.steering = !c.steering;
      if (c.steering && this.cameraMode === 0) {
        this.fpYaw = 0;
        this.fpPitch = -0.11;
      }
      this.ui.toast(c.steering ? '⚓ 已握住飞桥船舵（A/D 转向，F/E 松手）' : '已松开船舵');
    }
  }

  _tryKick(c) {
    if (c.inWater) return;
    this.sound.playKick();
    for (const other of this.crews) {
      if (other === c || !other.alive || other.inWater || other.fallingToSea || other.deck !== c.deck) continue;
      if (this._dist2D(c.x, c.z, other.x, other.z) < 2.6) {
        this.stats.kicksDone++;
        if (c.deck === 'upper') {
          const outZ = other.z >= 0 ? 7.5 : -7.5;
          this._launchOverboard(other, Math.cos(c.facing) * 3.5, outZ, 5.2);
          this.ui.toast(`🥾 ${c.name} 一脚把 ${other.name} 踹下海了！快丢救生圈！`, 'danger');
        } else {
          other.vx += Math.cos(c.facing) * 9;
          other.vz += Math.sin(c.facing) * 9;
          other.vy = 3.5;
          other.onGround = false;
          other.stunTimer = 0.6;
          this.ui.toast(`🥾 ${c.name} 把 ${other.name} 踹飞了！`);
        }
        return;
      }
    }
  }

  _finishLadderClimb(c) {
    c.inWater = false;
    c.hasBuoy = false;
    c.mesh.userData.buoyWear.visible = false;
    c.deck = 'upper';
    c.x = c.climb.endX;
    c.y = c.climb.endY;
    c.z = c.climb.endZ;
    c.vy = 0;
    c.onGround = true;
    c.climb = null;
    this.ship.group.add(c.mesh);
    c.mesh.position.set(c.x, c.y, c.z);
    if (c.isPlayer) this.ui.toast('💦 顺着绳梯爬回甲板了！（脚下会留湿脚印）', 'ok');
  }

  _tryInteract(c) {
    if (c.inWater) {
      if (Math.abs(c.waterRelX) < 19.6 && Math.abs(c.waterRelZ) < 8.8) {
        this._startLadderClimb(c);
      }
      return;
    }

    if (c.isPlayer) this.fpAnims.grab = 1.0;

    if (c.held && c.held.type === 'coal' && c.deck === 'lower' &&
      this._dist2D(c.x, c.z, SHIP.STATIONS.boiler.x, SHIP.STATIONS.boiler.z) < 3.2) {
      this._consumeItem(c, c.held);
      this.fuel = Math.min(100, this.fuel + 34);
      this.stats.coalAdded++;
      this.sound.playCoal();
      this._emitNoise(SHIP.STATIONS.boiler.x, SHIP.LOWER_Y, SHIP.STATIONS.boiler.z, 'lower', 4.8, 0xff8844);
      this.ui.toast('🔥 已添煤！烟囱冒烟加速，但动静惊动了仓库…', 'ok');
      return;
    }

    if (c.held && c.held.type === 'plank' && this.ship.leaking && this.leakPos &&
      c.deck === 'lower' && this._dist2D(c.x, c.z, this.leakPos.x, this.leakPos.z) < 3.2) {
      this._consumeItem(c, c.held);
      this.ship.leaking = false;
      this.leakPos = null;
      this.hull = Math.min(100, this.hull + 20);
      this.stats.leaksRepaired++;
      this.sound.playRepair();
      this._emitNoise(c.x, c.y, c.z, c.deck, 3.8, 0x7fd8ff);
      this.ui.toast('🛠️ 漏洞已修补！船体恢复稳定', 'ok');
      return;
    }

    if (c.deck === 'lower' && this._dist2D(c.x, c.z, SHIP.STATIONS.lightSwitch.x, SHIP.STATIONS.lightSwitch.z) < 2.6) {
      this.ship.lightsOn = !this.ship.lightsOn;
      this.sound.playSwitch(this.ship.lightsOn);
      this.ui.toast(this.ship.lightsOn ? '💡 下层灯闸已开启' : '🌑 下层灯闸已关闭！瞬间漆黑');
      return;
    }

    if (c.deck === 'upper' && c.y >= SHIP.BRIDGE_Y - 0.5 &&
      this._dist2D(c.x, c.z, SHIP.STATIONS.helm.x, SHIP.STATIONS.helm.z) < 2.8) {
      c.steering = !c.steering;
      if (c.steering && c.isPlayer && this.cameraMode === 0) {
        this.fpYaw = 0;
        this.fpPitch = -0.11;
      }
      if (c.isPlayer) {
        this.ui.toast(c.steering ? '⚓ 正在飞桥掌舵（A/D 转向，E/F 松手）' : '已松开船舵');
      }
      return;
    }

    if (!c.held) {
      const best = c.isPlayer ? this.targetedItem : this._findNearestItem(c);
      if (best) {
        this._pickupItem(c, best);
        return;
      }
    } else {
      const fx = Math.cos(c.facing);
      const fz = Math.sin(c.facing);
      const dropX = c.x + fx * 0.9;
      const dropZ = c.z + fz * 0.9;
      const dropY = this._getFloorHeight(dropX, dropZ, c.deck, c.y);
      this._releaseItem(c, c.held, dropX, dropY, dropZ, c.deck);
    }
  }

  _findNearestItem(c) {
    let best = null;
    let bestDist = 2.9;
    for (const it of this.items) {
      if (it.holder || it.deck !== c.deck || it.thrown) continue;
      if (Math.abs(it.y - c.y) > 1.2) continue;
      const d = this._dist2D(c.x, c.z, it.x, it.z);
      if (d < bestDist) {
        bestDist = d;
        best = it;
      }
    }
    return best;
  }

  _pickupItem(c, it) {
    c.held = it;
    it.holder = c;
    it.deck = 'held';
    it.thrown = false;
    it.inWorld = false;
    if (it.mesh.userData.highlightRing) it.mesh.userData.highlightRing.visible = false;
    c.mesh.userData.carryAnchor.add(it.mesh);
    it.mesh.position.set(0, 0, 0);
    this.sound.playPickup();
  }

  _consumeItem(c, it) {
    c.mesh.userData.carryAnchor.remove(it.mesh);
    c.held = null;
    const idx = this.items.indexOf(it);
    if (idx !== -1) this.items.splice(idx, 1);
  }

  _releaseItem(c, it, x, y, z, deck) {
    c.mesh.userData.carryAnchor.remove(it.mesh);
    c.held = null;
    it.holder = null;
    it.deck = deck;
    it.x = x;
    it.y = y;
    it.z = z;
    it.vx = 0;
    it.vy = 0;
    it.vz = 0;
    this.ship.group.add(it.mesh);
    this.ship.resolveCollisions(it, 0.45);
    it.mesh.position.set(it.x, it.y, it.z);
  }

  _throwItem(c, it) {
    const spec = ITEM_TYPES[it.type];
    const dirX = Math.cos(c.facing);
    const dirZ = Math.sin(c.facing);
    const speed = spec.throwSpeed;

    c.mesh.userData.carryAnchor.remove(it.mesh);
    c.held = null;
    it.holder = null;
    it.thrown = true;
    it.deck = c.deck;

    if (it.type === 'lifebuoy') {
      const target = this.crews.find((o) => o.inWater && !o.hasBuoy);
      this.stats.buoysThrown++;
      if (target) {
        it.deck = 'water';
        it.inWorld = true;
        this.scene.add(it.mesh);
        target.hasBuoy = true;
        target.mesh.userData.buoyWear.visible = true;
        this.sound.playSplash();
        this.ui.toast(`🛟 救生圈精准抛给 ${target.name}！游回速度大幅提升`, 'ok');
        this._consumeLooseItem(it);
        return;
      }
      it.deck = 'water';
      it.inWorld = true;
      this.scene.add(it.mesh);
      it.x = -19.0;
      it.y = SHIP.WATER_Y;
      it.z = c.z;
      it.vx = -2.8;
      it.vy = 2.6;
      it.vz = dirZ * 2.2;
      it.mesh.position.set(it.x, it.y, it.z);
      this.sound.playSplash();
      this.ui.toast('🛟 救生圈丢海里了！');
      return;
    }

    if (it.type === 'bucket') this.stats.bucketsThrown++;

    this.ship.group.add(it.mesh);
    it.x = c.x + dirX * 0.75;
    it.y = c.y + 1.3;
    it.z = c.z + dirZ * 0.75;
    it.vx = dirX * speed;
    it.vy = 4.6;
    it.vz = dirZ * speed;
    it.mesh.position.set(it.x, it.y, it.z);
    this.sound.playThrow();
  }

  _consumeLooseItem(it) {
    if (it.mesh.parent) it.mesh.parent.remove(it.mesh);
    const idx = this.items.indexOf(it);
    if (idx !== -1) this.items.splice(idx, 1);
  }

  _countTreasuresOnShip() {
    let n = 0;
    for (const it of this.items) {
      if (it.type === 'treasure' && it.deck !== 'water') n++;
    }
    return n;
  }

  _countBuoysRemaining() {
    let n = 0;
    for (const it of this.items) {
      if (it.type === 'lifebuoy' && it.deck !== 'water') n++;
    }
    return n;
  }

  _addFootprint(x, y, z) {
    const fp = new THREE.Mesh(
      new THREE.CircleGeometry(0.2, 10),
      new THREE.MeshBasicMaterial({ color: 0x265f82, transparent: true, opacity: 0.72, depthWrite: false })
    );
    fp.rotation.x = -Math.PI / 2;
    fp.position.set(x, y + 0.03, z);
    this.ship.group.add(fp);
    this.footprints.push({ mesh: fp, age: 0 });
  }

  _animateCharacterLimbs(c, moving, dt) {
    const { legL, legR, armL, armR } = c.mesh.userData;
    if (!legL) return;
    if (c.inWater) {
      c.walkPhase += dt * 7.5;
      const s = Math.sin(c.walkPhase) * 0.75;
      armL.rotation.z = 1.1 + s * 0.5;
      armR.rotation.z = 1.1 - s * 0.5;
      legL.rotation.z = -s * 0.4;
      legR.rotation.z = s * 0.4;
      return;
    }
    if (!c.onGround || c.fallingToSea) {
      legL.rotation.z = 0.42;
      legR.rotation.z = -0.35;
      armL.rotation.z = -0.55;
      armR.rotation.z = 0.55;
      return;
    }
    if (moving) {
      c.walkPhase += dt * 11;
      const s = Math.sin(c.walkPhase) * 0.55;
      legL.rotation.z = s;
      legR.rotation.z = -s;
      if (c.held) {
        armL.rotation.z = 1.25;
        armR.rotation.z = 1.25;
      } else {
        armL.rotation.z = -s * 0.75;
        armR.rotation.z = s * 0.75;
      }
    } else {
      legL.rotation.z *= 0.84;
      legR.rotation.z *= 0.84;
      if (c.held) {
        armL.rotation.z = 1.25;
        armR.rotation.z = 1.25;
      } else {
        armL.rotation.z *= 0.84;
        armR.rotation.z *= 0.84;
      }
    }
  }

  _updateFallingAndClimb(c, dt) {
    // Physical ballistic splash into ocean (from jumping off deck OR jumping right out escape window!)
    if (c.fallingToSea) {
      c.vy -= GRAVITY * dt;
      c.waterRelX += c.vx * dt;
      c.y += c.vy * dt;
      c.waterRelZ += c.vz * dt;
      c.mesh.position.set(c.waterRelX, c.y, c.waterRelZ);
      this._animateCharacterLimbs(c, false, dt);
      if (c.y <= SHIP.WATER_Y - 0.08) {
        c.fallingToSea = false;
        c.inWater = true;
        c.deck = 'water';
        c.hasBuoy = false;
        c.wetTimer = 14;
        c.y = SHIP.WATER_Y - 0.1;
        c.vy = 0;
        c.vx = 0;
        c.vz = 0;
        this.sound.playSplash();
        this.soundRings.emit(Math.max(-14.5, Math.min(14.5, c.waterRelX)), SHIP.LOWER_Y, 0, 0x69c7f0, 5.5);
        if (c.isPlayer) {
          this.ui.toast('🌊 扑通落水！没救生圈游得慢，游回船舷绳梯按 E 爬船');
        }
      }
      return true;
    }

    if (c.climb) {
      const cl = c.climb;
      cl.t += dt;
      const u = Math.min(1, cl.t / cl.dur);
      const ease = u * u * (3 - 2 * u);
      c.waterRelX = THREE.MathUtils.lerp(cl.startX, cl.endX, ease);
      const curY = THREE.MathUtils.lerp(cl.startY, cl.endY, ease);
      c.waterRelZ = THREE.MathUtils.lerp(cl.startZ, cl.endZ, ease);
      c.mesh.position.set(c.waterRelX, curY, c.waterRelZ);
      if (u >= 1) {
        this._finishLadderClimb(c);
      }
      return true;
    }
    return false;
  }

  _updatePlayer(dt) {
    const p = this.player;
    if (!p || !p.alive) return;

    if (this._updateFallingAndClimb(p, dt)) return;

    if (p.stunTimer > 0) {
      p.stunTimer -= dt;
      return;
    }

    const left = this.keys.has('KeyA');
    const right = this.keys.has('KeyD');
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const turnLeft = this.keys.has('ArrowLeft');
    const turnRight = this.keys.has('ArrowRight');
    const run = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    if (p.steering) {
      this.stats.helmTime += dt;
      this.steerInput = (right || turnRight ? 1 : 0) - (left || turnLeft ? 1 : 0);
      p.facing = 0;
      p.mesh.rotation.y = 0;
      this.fpAnims.moveBlend *= 0.85;
      return;
    }

    this.steerInput *= Math.max(0, 1 - dt * 5);

    if (this.cameraMode === 0) {
      if (turnLeft) this.fpYaw += 2.1 * dt;
      if (turnRight) this.fpYaw -= 2.1 * dt;
    }

    let mx = 0;
    let mz = 0;
    if (this.cameraMode === 0) {
      const fwdX = Math.cos(this.fpYaw);
      const fwdZ = -Math.sin(this.fpYaw);
      const rightX = Math.sin(this.fpYaw);
      const rightZ = Math.cos(this.fpYaw);
      const inputFwd = (up ? 1 : 0) - (down ? 1 : 0);
      const inputStrafe = (right ? 1 : 0) - (left ? 1 : 0);
      mx = fwdX * inputFwd + rightX * inputStrafe;
      mz = fwdZ * inputFwd + rightZ * inputStrafe;
      p.facing = Math.atan2(fwdZ, fwdX);
      p.mesh.rotation.y = this.fpYaw;
    } else {
      mx = (right || turnRight ? 1 : 0) - (left || turnLeft ? 1 : 0);
      mz = (down ? 1 : 0) - (up ? 1 : 0);
      if (mx || mz) {
        p.facing = Math.atan2(mz, mx);
        p.mesh.rotation.y = -p.facing;
      }
    }

    if (p.inWater) {
      const swimSpeed = p.hasBuoy ? 6.4 : 2.6;
      const len = Math.hypot(mx, mz) || 1;
      const moving = mx !== 0 || mz !== 0;
      p.waterRelX += ((moving ? (mx / len) * swimSpeed : 0) - 0.55) * dt;
      p.waterRelZ += (moving ? (mz / len) * swimSpeed : 0) * dt;
      p.waterRelX = Math.max(-28, Math.min(22, p.waterRelX));
      p.waterRelZ = Math.max(-14, Math.min(14, p.waterRelZ));
      p.mesh.position.set(p.waterRelX, SHIP.WATER_Y - 0.92 + Math.sin(this.elapsed * 6) * 0.08, p.waterRelZ);
      this._animateCharacterLimbs(p, moving, dt);
      return;
    }

    const baseMove = p.held && ITEM_TYPES[p.held.type].heavy ? 4.4 : 6.4;
    const speed = run ? baseMove * 1.38 : baseMove;

    const moving = mx !== 0 || mz !== 0;
    let moveVx = 0;
    let moveVz = 0;
    if (moving) {
      const len = Math.hypot(mx, mz);
      moveVx = (mx / len) * speed;
      moveVz = (mz / len) * speed;
      p.x += moveVx * dt;
      p.z += moveVz * dt;
      this.fpAnims.moveBlend = Math.min(1, this.fpAnims.moveBlend + dt * 7);
      this.fpAnims.bobPhase += dt * (run ? 13 : 9.2);
      if (run && p.onGround && Math.random() < dt * 2.2) {
        this._emitNoise(p.x, p.y, p.z, p.deck, 2.3, 0xffe49c);
      }
      if (p.wetTimer > 0 && p.onGround) {
        p.wetTimer -= dt;
        p.footprintTimer -= dt;
        if (p.footprintTimer <= 0) {
          this._addFootprint(p.x, p.y, p.z);
          p.footprintTimer = 0.28;
        }
      }
    } else {
      this.fpAnims.moveBlend = Math.max(0, this.fpAnims.moveBlend - dt * 7);
    }

    if (Math.abs(this.steerInput) > 0.6) {
      p.z += this.steerInput * 1.15 * dt;
    }

    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.vx *= Math.max(0, 1 - dt * 6);
    p.vz *= Math.max(0, 1 - dt * 6);

    // 1. DIRECT JUMP OFF UPPER DECK INTO SEA! (Jump Space toward ANY railing edge!)
    if (p.deck === 'upper' && !p.onGround && p.y > SHIP.UPPER_Y + 0.42) {
      const overSide = Math.abs(p.z) > SHIP.FRONT_WALL_Z - 0.65;
      const overStern = p.x < SHIP.STERN_X + 0.65;
      const overBow = p.x > SHIP.BOW_X - 0.4;
      if (overSide || overStern || overBow) {
        const pushX = overStern ? -5.5 : overBow ? 5.5 : moveVx * 0.7;
        const pushZ = overSide ? (p.z > 0 ? 5.6 : -5.6) : moveVz * 0.7;
        this._launchOverboard(p, pushX, pushZ, 2.8);
        return;
      }
    }

    // 2. DIRECT PHYSICAL JUMP OUT OF LOWER CABIN ESCAPE WINDOWS (NO E KEY NEEDED!)
    if (p.deck === 'lower' && !p.onGround && p.y > SHIP.LOWER_Y + 0.35 && Math.abs(p.z) < 1.15) {
      const outStern = p.x < SHIP.STERN_X + 0.85;
      const outBow = p.x > SHIP.BOW_X - 0.85;
      if (outStern || outBow) {
        if (p.held && ITEM_TYPES[p.held.type].heavy) {
          this.ui.toast('⚠️ 大金箱太沉了，跳不出逃生窗！先按 E 放下', 'danger');
        } else {
          const dirX = outBow ? 1 : -1;
          this._launchOverboard(p, dirX * 6.2, moveVz * 0.4 + (p.z >= 0 ? 1.2 : -1.2), 2.4);
          return;
        }
      }
    }

    const clamped = clampToDeck(p.x, p.z, p.deck);
    p.x = clamped.x;
    p.z = clamped.z;
    this.ship.resolveCollisions(p, 0.44);

    // Floor height + gravity + staircase transitions (Main Stairs AND Elevated Bridge Stairs!)
    const targetFloor = this._getFloorHeight(p.x, p.z, p.deck, p.y);
    const st = SHIP.STAIR;
    const onStairs = !this.ship.hatchLocked && p.x >= st.BOT_X && p.x <= st.TOP_X && p.z >= st.Z_MIN && p.z <= st.Z_MAX;
    if (onStairs) {
      const t = (p.x - st.BOT_X) / (st.TOP_X - st.BOT_X);
      p.deck = t >= 0.5 ? 'upper' : 'lower';
    }

    if (!p.onGround || p.y > targetFloor + 0.45) {
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;
      if (p.y <= targetFloor) {
        p.y = targetFloor;
        if (p.vy < -3.2) {
          this.fpAnims.landImpact = Math.min(1, Math.abs(p.vy) / 9);
          this.sound.playLand();
        }
        p.vy = 0;
        p.onGround = true;
      }
    } else {
      p.y += (targetFloor - p.y) * Math.min(1, dt * 18);
      p.vy = 0;
      p.onGround = true;
    }

    if (p.deck === 'lower' && !onStairs && p.y > SHIP.UPPER_Y - 1.85) {
      p.y = SHIP.UPPER_Y - 1.85;
      if (p.vy > 0) p.vy = 0;
    }

    this._animateCharacterLimbs(p, moving, dt);
    p.mesh.position.set(p.x, p.y, p.z);
  }

  _updateAICrew(dt) {
    for (const c of this.crews) {
      if (c.isPlayer || !c.alive) continue;
      if (this._updateFallingAndClimb(c, dt)) continue;

      if (c.inWater) {
        const sp = c.hasBuoy ? 5.2 : 2.3;
        const tx = c.waterRelX >= 0 ? 12.8 : -12.8;
        const tz = 0;
        const dx = tx - c.waterRelX;
        const dz = tz - c.waterRelZ;
        const d = Math.hypot(dx, dz) || 1;
        c.waterRelX += ((dx / d) * sp - 0.5) * dt;
        c.waterRelZ += (dz / d) * sp * dt;
        c.mesh.position.set(c.waterRelX, SHIP.WATER_Y - 0.92 + Math.sin(this.elapsed * 5 + c.x) * 0.08, c.waterRelZ);
        this._animateCharacterLimbs(c, true, dt);
        if (d < 3.4) this._startLadderClimb(c);
        continue;
      }

      if (c.stunTimer > 0) {
        c.stunTimer -= dt;
        continue;
      }

      c.aiTimer -= dt;
      let tx = c.x;
      let tz = c.z;

      if (c.held && c.held.type === 'coal') {
        if (c.deck === 'upper' && !this.ship.hatchLocked) {
          tx = SHIP.STAIR.BOT_X;
          tz = SHIP.STAIR.HATCH_Z;
        } else {
          // Route cleanly through partition doorway at Z=1.2 into boiler room
          if (c.x > SHIP.PARTITIONS.BOILER_X + 0.3) {
            tx = SHIP.PARTITIONS.BOILER_X - 0.6;
            tz = 1.2;
          } else {
            tx = SHIP.STATIONS.boiler.x;
            tz = SHIP.STATIONS.boiler.z + 1.8;
            if (this._dist2D(c.x, c.z, tx, tz) < 2.2) {
              this._consumeItem(c, c.held);
              this.fuel = Math.min(100, this.fuel + 30);
              this.sound.playCoal();
              this._emitNoise(SHIP.STATIONS.boiler.x, SHIP.LOWER_Y, SHIP.STATIONS.boiler.z, 'lower', 4.2, 0xff8844);
            }
          }
        }
      } else if (this.ship.leaking && this.leakPos && c.deck === 'lower') {
        const plank = this.items.find((it) => it.type === 'plank' && !it.holder && it.deck === 'lower');
        if (c.held && c.held.type === 'plank') {
          tx = this.leakPos.x;
          tz = this.leakPos.z;
          if (this._dist2D(c.x, c.z, tx, tz) < 2.4) {
            this._consumeItem(c, c.held);
            this.ship.leaking = false;
            this.leakPos = null;
            this.hull = Math.min(100, this.hull + 18);
            this.sound.playRepair();
            this.ui.toast(`🛠️ ${c.name} 帮忙把洞补上了！`, 'ok');
          }
        } else if (plank) {
          tx = plank.x;
          tz = plank.z;
          if (this._dist2D(c.x, c.z, tx, tz) < 1.8) this._pickupItem(c, plank);
        }
      } else if (this.fuel < 48 && c.deck === 'lower') {
        const coal = this.items.find((it) => it.type === 'coal' && !it.holder && it.deck === 'lower' && it.x > 5.8);
        if (coal) {
          tx = coal.x;
          tz = coal.z;
          if (this._dist2D(c.x, c.z, tx, tz) < 1.8) this._pickupItem(c, coal);
        }
      } else {
        if (c.aiTimer <= 0) {
          c.aiTimer = 2.8 + Math.random() * 2.5;
          c.aiGoal = c.deck === 'upper'
            ? { x: -2.0 + Math.random() * 14, z: 0.4 + Math.random() * 3.4 }
            : { x: 6.8 + Math.random() * 6.5, z: -2.0 + Math.random() * 4.5 };
        }
        if (c.aiGoal) {
          tx = c.aiGoal.x;
          tz = c.aiGoal.z;
        }
      }

      const dx = tx - c.x;
      const dz = tz - c.z;
      const dist = Math.hypot(dx, dz);
      const moving = dist > 0.4;
      if (moving) {
        const sp = 3.2;
        c.x += (dx / dist) * sp * dt;
        c.z += (dz / dist) * sp * dt;
        c.facing = Math.atan2(dz, dx);
        c.mesh.rotation.y = -c.facing;
      }

      if (Math.abs(this.steerInput) > 0.6) {
        c.z += this.steerInput * 1.1 * dt;
      }

      const clamped = clampToDeck(c.x, c.z, c.deck);
      c.x = clamped.x;
      c.z = clamped.z;
      this.ship.resolveCollisions(c, 0.44);

      const floorY = this._getFloorHeight(c.x, c.z, c.deck, c.y);
      const st = SHIP.STAIR;
      if (!this.ship.hatchLocked && c.x >= st.BOT_X && c.x <= st.TOP_X && c.z >= st.Z_MIN && c.z <= st.Z_MAX) {
        c.deck = (c.x - st.BOT_X) / (st.TOP_X - st.BOT_X) >= 0.5 ? 'upper' : 'lower';
      }
      if (!c.onGround || c.y > floorY + 0.25) {
        c.vy -= GRAVITY * dt;
        c.y += c.vy * dt;
        if (c.y <= floorY) {
          c.y = floorY;
          c.vy = 0;
          c.onGround = true;
        }
      } else {
        c.y = floorY;
      }

      this._animateCharacterLimbs(c, moving, dt);
      c.mesh.position.set(c.x, c.y, c.z);
    }
  }

  _updateMonster(dt, isNight) {
    const m = this.monster;
    if (!m) return;

    m.attackCooldown = Math.max(0, m.attackCooldown - dt);
    m.growlCooldown -= dt;

    // Monster stays inside its warehouse room (X <= WAREHOUSE_X - 0.8) by default!
    const roomMaxX = SHIP.PARTITIONS.WAREHOUSE_X - 0.8; // -7.0
    const playerInWarehouse =
      this.player &&
      !this.player.inWater &&
      !this.player.fallingToSea &&
      this.player.deck === 'lower' &&
      this.player.x < SHIP.PARTITIONS.WAREHOUSE_X + 0.5;

    const freshNoise = this.elapsed - this.lastNoise.time < 5.0;
    const loudNearbyNoise =
      freshNoise &&
      this.lastNoise.deck === 'lower' &&
      (this.lastNoise.x < SHIP.PARTITIONS.WAREHOUSE_X + 2.5 || this.lastNoise.strength >= 5.5);

    if (playerInWarehouse) {
      // Intruder stepped into the monster's warehouse room -> chase inside room!
      m.targetX = Math.min(roomMaxX + 0.4, this.player.x);
      m.targetZ = this.player.z;
      m.state = 'chase';
    } else if (loudNearbyNoise) {
      // Lured by a loud bucket clang or nearby noise -> investigates up to doorway / room edge
      const maxReachX = this.lastNoise.strength >= 5.5 ? SHIP.PARTITIONS.BOILER_X - 1.2 : roomMaxX;
      m.targetX = Math.min(maxReachX, this.lastNoise.x);
      m.targetZ = this.lastNoise.z;
      m.state = 'investigate';
    } else {
      // Default: patrol & guard strictly inside its own warehouse room (day & night)
      m.wanderTimer -= dt;
      if (m.wanderTimer <= 0) {
        m.wanderTimer = isNight ? 2.2 : 3.6;
        m.targetX = -13.6 + Math.random() * 6.2; // stays within [-13.6 .. -7.4]
        m.targetZ = -2.4 + Math.random() * 4.8;
      }
      m.state = isNight ? 'patrol' : 'guard';
    }

    const dx = m.targetX - m.x;
    const dz = m.targetZ - m.z;
    const dist = Math.hypot(dx, dz);
    const speed = m.state === 'chase' ? 4.3 : m.state === 'investigate' ? 3.2 : (isNight ? 2.4 : 1.7);
    const moving = dist > 0.35;
    if (moving) {
      m.x += (dx / dist) * speed * dt;
      m.z += (dz / dist) * speed * dt;
      m.mesh.rotation.y = -Math.atan2(dz, dx);
    }

    const clamped = clampToDeck(m.x, m.z, 'lower');
    m.x = clamped.x;
    m.z = clamped.z;
    // Keep monster inside warehouse unless specifically lured out to boiler room by a loud bucket clang
    if (!loudNearbyNoise || this.lastNoise.strength < 5.5) {
      m.x = Math.min(roomMaxX, m.x);
    }
    m.deck = 'lower';
    this.ship.resolveCollisions(m, 0.65);
    m.y = SHIP.LOWER_Y;
    m.mesh.position.set(m.x, m.y, m.z);

    if (m.mesh.userData.armL) {
      const s = moving ? Math.sin(this.elapsed * speed * 2.5) * 0.45 : Math.sin(this.elapsed * 2.2) * 0.1;
      m.mesh.userData.armL.rotation.z = s;
      m.mesh.userData.armR.rotation.z = -s;
      m.mesh.userData.legL.rotation.z = -s * 0.9;
      m.mesh.userData.legR.rotation.z = s * 0.9;
    }
    m.mesh.userData.eyeLight.intensity = isNight ? 4.4 : 2.0;

    if (m.growlCooldown <= 0 && (m.state === 'chase' || m.state === 'investigate')) {
      this.sound.playMonsterGrowl();
      m.growlCooldown = 6 + Math.random() * 3;
    }

    for (const c of this.crews) {
      if (!c.alive || c.inWater || c.fallingToSea || c.climb || c.deck !== m.deck) continue;
      if (Math.abs(c.y - m.y) > 1.3) continue;
      const d = this._dist2D(m.x, m.z, c.x, c.z);
      if (d < 1.35) {
        const nx = (c.x - m.x) / (d || 0.01);
        const nz = (c.z - m.z) / (d || 0.01);
        c.x += nx * (1.35 - d);
        c.z += nz * (1.35 - d);
      }
      if (m.attackCooldown <= 0 && d < 1.75) {
        m.attackCooldown = 2.8;
        this.sound.playMonsterGrowl();
        this.shake = 0.7;
        if (c.held) {
          this._releaseItem(c, c.held, c.x + (Math.random() - 0.5) * 1.6, c.y, c.z + (Math.random() - 0.5) * 1.6, c.deck);
        }
        c.vx = (c.x >= m.x ? 1 : -1) * 8.5;
        c.vy = 3.8;
        c.onGround = false;
        c.stunTimer = 0.8;
        if (c.isPlayer) {
          this.hull = Math.max(0, this.hull - 8);
          this.stats.monsterHits++;
          this.ui.toast('👹 被怪物拍飞了！手里东西掉了，快逃！', 'danger');
        } else {
          this.ui.toast(`👹 ${c.name} 被怪物吓飞了！`, 'danger');
        }
        break;
      }
    }
  }

  _updateEntitySeparation() {
    for (let i = 0; i < this.crews.length; i++) {
      for (let j = i + 1; j < this.crews.length; j++) {
        const a = this.crews[i];
        const b = this.crews[j];
        if (!a.alive || !b.alive || a.inWater || b.inWater || a.fallingToSea || b.fallingToSea || a.deck !== b.deck) continue;
        if (Math.abs(a.y - b.y) > 1.2) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0 && d < 1.05) {
          const push = (1.05 - d) * 0.5;
          a.x -= (dx / d) * push;
          a.z -= (dz / d) * push;
          b.x += (dx / d) * push;
          b.z += (dz / d) * push;
        }
      }
    }
  }

  _updateItems(dt) {
    const p = this.player;
    const prevTarget = this.targetedItem;
    this.targetedItem = p && !p.held && !p.inWater && !p.fallingToSea ? this._findNearestItem(p) : null;
    if (prevTarget && prevTarget !== this.targetedItem && prevTarget.mesh.userData.highlightRing) {
      prevTarget.mesh.userData.highlightRing.visible = false;
    }
    if (this.targetedItem && this.targetedItem.mesh.userData.highlightRing) {
      this.targetedItem.mesh.userData.highlightRing.visible = true;
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.holder) continue;

      if (it.deck === 'water') {
        it.x -= dt * 1.1;
        it.y = SHIP.WATER_Y + Math.sin(this.elapsed * 3.5 + it.id) * 0.1;
        it.mesh.position.set(it.x, it.y, it.z);
        if (it.x < -38) this._consumeLooseItem(it);
        continue;
      }

      if (it.thrown) {
        it.vy -= 14 * dt;
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.z += it.vz * dt;
        const floorY = this._getFloorHeight(it.x, it.z, it.deck, it.y);

        if (it.deck === 'upper' && this.ship.hatchOpen &&
          it.x >= SHIP.STAIR.BOT_X && it.x <= SHIP.STAIR.TOP_X &&
          it.z >= SHIP.STAIR.Z_MIN && it.z <= SHIP.STAIR.Z_MAX && it.y < SHIP.UPPER_Y + 0.1) {
          it.deck = 'lower';
        }

        if (it.y <= floorY) {
          it.y = floorY;
          it.vy = 0;
          it.vx *= 0.25;
          it.vz *= 0.25;
          it.thrown = false;
          this.ship.resolveCollisions(it, 0.45);
          if (it.type === 'bucket') {
            this.sound.playBucketClang();
            this._emitNoise(it.x, floorY, it.z, it.deck, 6.2, 0xffd27a);
            this.ui.toast('🛢️ 咣当！空铁桶巨响把怪物引过去了！', 'ok');
          }
        }

        if (Math.abs(it.z) > SHIP.FRONT_WALL_Z + 0.4 || Math.abs(it.x) > SHIP.BOW_X + 0.4) {
          it.deck = 'water';
          it.inWorld = true;
          this.scene.add(it.mesh);
          this.sound.playSplash();
        }
      } else {
        if (Math.abs(this.steerInput) > 0.6) {
          it.z += this.steerInput * (ITEM_TYPES[it.type].heavy ? 1.4 : 0.9) * dt;
          it.z = Math.max(SHIP.WALL_BACK_Z + 0.7, Math.min(SHIP.FRONT_WALL_Z - 0.7, it.z));
          this.ship.resolveCollisions(it, 0.45);
        }
        it.y = this._getFloorHeight(it.x, it.z, it.deck, it.y);
      }

      it.mesh.position.set(it.x, it.y, it.z);
    }
  }

  _updateFootprints(dt) {
    for (let i = this.footprints.length - 1; i >= 0; i--) {
      const fp = this.footprints[i];
      fp.age += dt;
      if (fp.age > 9) {
        this.ship.group.remove(fp.mesh);
        this.footprints.splice(i, 1);
      } else {
        fp.mesh.material.opacity = (1 - fp.age / 9) * 0.7;
      }
    }
  }

  // Exact tapered hull half-width at ship-local X so rocks NEVER enter hull or bow!
  _hullHalfWidthAt(x) {
    if (x < -16.0 || x > 20.4) return 0;
    if (x <= 12.0) return 5.25;
    const t = (x - 12.0) / (20.4 - 12.0);
    return Math.max(0.4, 5.25 * (1 - t * t));
  }

  _updateObstaclesAndShip(dt) {
    const fuelRatio = Math.max(0, this.fuel / 100);
    const speed = VOYAGE.BASE_SPEED + fuelRatio * (VOYAGE.COAL_BOOST_SPEED - VOYAGE.BASE_SPEED);
    this.distance += speed * dt;
    this.fuel = Math.max(0, this.fuel - dt * 1.3);
    this.sound.updateBoiler(fuelRatio);

    // Apply steering + reef impact lateral knockback velocity!
    this.shipLatZ += (this.steerInput * VOYAGE.STEER_SPEED + this.latVelZ) * dt;
    this.latVelZ *= Math.max(0, 1 - dt * 3.8);
    this.impactYaw *= Math.max(0, 1 - dt * 2.4);
    this.impactRoll *= Math.max(0, 1 - dt * 3.2);
    this.shipLatZ = Math.max(-VOYAGE.STEER_RANGE, Math.min(VOYAGE.STEER_RANGE, this.shipLatZ));

    // Rigid hull-vs-reef collision: ship deflects sideways & gets knocked crooked (ZERO clipping!)
    for (const o of this.world.obstacles) {
      if (o.collected) continue;
      const relX = o.routeDist - this.distance;
      const relZ = o.zOffset - this.shipLatZ;

      if (o.type === 'reef') {
        const clampedX = Math.max(-15.8, Math.min(20.2, relX));
        const dx = relX - clampedX;
        const hullW = this._hullHalfWidthAt(clampedX);
        const minClearZ = hullW + o.radius + 0.45;
        if (Math.abs(dx) < o.radius + 0.6 && Math.abs(relZ) < minClearZ) {
          // Physically push ship OUTSIDE the boulder every frame so boulder NEVER clips inside hull!
          const pushSign = relZ >= 0 ? -1 : 1; // rock at +Z pushes ship toward -Z
          const overlap = minClearZ - Math.abs(relZ);
          this.shipLatZ = Math.max(-VOYAGE.STEER_RANGE, Math.min(VOYAGE.STEER_RANGE, this.shipLatZ + pushSign * (overlap + 0.15)));
          this.latVelZ = pushSign * 7.8;

          if (!o.hit) {
            o.hit = true;
            this.stats.reefsHit++;
            this.hull = Math.max(0, this.hull - 18);
            this.shake = 0.9;
            // Knock ship visibly crooked (yaw + roll shock)!
            this.impactYaw = pushSign * 0.24;
            this.impactRoll = -pushSign * 0.22;
            this.sound.playReefHit();
            this.ship.leaking = true;
            this.leakPos = { x: 2.8 + Math.random() * 2.2, y: SHIP.LOWER_Y + 0.1, z: (Math.random() - 0.5) * 2.5 };
            this.ui.toast('💥 撞到暗礁！船被撞歪了，下层漏水快拿木板补！', 'danger');
          }
        }
      } else if (o.type === 'flotsam') {
        if (Math.abs(relX) < 16.0 && Math.abs(relZ) < 5.2 + o.radius * 0.6) {
          o.collected = true;
          this.sound.playSalvage();
          const spawnType = o.kind === 'treasure' ? 'treasure' : o.kind === 'plank' ? 'plank' : 'coal';
          this.spawnItem(spawnType, 11.2 + (Math.random() - 0.5) * 1.6, SHIP.UPPER_Y, 0.8 + (Math.random() - 0.5), 'upper');
          this.ui.toast(`🪝 打捞成功！获得【${ITEM_TYPES[spawnType].name}】`, 'ok');
        }
      }
    }

    if (this.ship.leaking) {
      this.hull = Math.max(0, this.hull - dt * 1.5);
    }

    if (this.hull <= 0) {
      this._finishGame(false);
    } else if (this.distance >= VOYAGE.TOTAL_DISTANCE) {
      this._finishGame(true);
    }
  }

  _updateFPRig(dt) {
    const p = this.player;
    const isFP = this.running && this.cameraMode === 0 && !!p;
    this.fpRig.root.visible = isFP;
    if (!isFP) return;

    this.fpAnims.grab = Math.max(0, this.fpAnims.grab - dt * 4.5);
    this.fpAnims.throw = Math.max(0, this.fpAnims.throw - dt * 3.6);
    this.fpAnims.kick = Math.max(0, this.fpAnims.kick - dt * 3.4);
    this.fpAnims.landImpact = Math.max(0, this.fpAnims.landImpact - dt * 5.0);

    const desiredType = p.held ? p.held.type : null;
    if (desiredType !== this.viewmodelType) {
      if (this.viewmodelMesh) {
        this.fpRig.itemMount.remove(this.viewmodelMesh);
        this.viewmodelMesh = null;
      }
      this.viewmodelType = desiredType;
      if (desiredType) {
        this.viewmodelMesh = createItemMesh(desiredType);
        this.viewmodelMesh.scale.setScalar(desiredType === 'treasure' ? 0.42 : 0.52);
        this.fpRig.itemMount.add(this.viewmodelMesh);
      }
    }

    const { leftArm, rightArm, itemMount, kickLeg } = this.fpRig;
    const breath = Math.sin(this.elapsed * 2.2) * 0.008;
    const bobX = Math.cos(this.fpAnims.bobPhase) * 0.022 * this.fpAnims.moveBlend;
    const bobY = Math.abs(Math.sin(this.fpAnims.bobPhase)) * 0.028 * this.fpAnims.moveBlend;
    const jumpOff = p.onGround ? -this.fpAnims.landImpact * 0.09 : Math.max(-0.08, Math.min(0.08, -p.vy * 0.01));

    if (p.inWater) {
      const sw = Math.sin(this.elapsed * 6.5);
      leftArm.position.set(-0.34, -0.28 + sw * 0.07, -0.45 - Math.max(0, sw) * 0.14);
      rightArm.position.set(0.34, -0.28 - sw * 0.07, -0.45 - Math.max(0, -sw) * 0.14);
      leftArm.rotation.set(0.2 + sw * 0.25, 0.15, 0);
      rightArm.rotation.set(0.2 - sw * 0.25, -0.15, 0);
    } else if (p.fallingToSea) {
      // Arms raised slightly while soaring off deck/window into sea!
      leftArm.position.set(-0.36, -0.22, -0.48);
      rightArm.position.set(0.36, -0.22, -0.48);
      leftArm.rotation.set(0.32, 0.2, 0.15);
      rightArm.rotation.set(0.32, -0.2, -0.15);
    } else if (p.steering) {
      const turnTilt = this.steerInput * 0.14;
      leftArm.position.set(-0.34, -0.24 - turnTilt * 0.4, -0.58);
      rightArm.position.set(0.34, -0.24 + turnTilt * 0.4, -0.58);
      leftArm.rotation.set(0.15, 0.2, turnTilt);
      rightArm.rotation.set(0.15, -0.2, turnTilt);
    } else {
      const heavyHold = desiredType === 'treasure';
      const grabPush = Math.sin(this.fpAnims.grab * Math.PI) * 0.18;
      const throwSwing = Math.sin(this.fpAnims.throw * Math.PI);

      leftArm.position.set(
        (heavyHold ? -0.22 : -0.36) + bobX,
        (heavyHold ? -0.28 : -0.36) + breath - bobY + jumpOff,
        heavyHold ? -0.54 : -0.42
      );
      leftArm.rotation.set(heavyHold ? 0.25 : 0.08 + bobY * 2, heavyHold ? 0.32 : 0.12, 0);

      rightArm.position.set(
        (heavyHold ? 0.22 : 0.35) + bobX,
        (desiredType ? -0.27 : -0.36) + breath - bobY + jumpOff + throwSwing * 0.12,
        (desiredType ? -0.52 : -0.42) - grabPush - throwSwing * 0.2
      );
      rightArm.rotation.set(
        (desiredType ? 0.25 : 0.08) + throwSwing * 0.55 - grabPush * 0.9,
        heavyHold ? -0.32 : -0.14,
        0
      );

      if (this.viewmodelMesh) {
        itemMount.position.set(
          heavyHold ? bobX : 0.32 + bobX,
          (heavyHold ? -0.26 : -0.22) + breath - bobY + jumpOff,
          heavyHold ? -0.78 : -0.72
        );
      }
    }

    if (this.fpAnims.kick > 0) {
      kickLeg.visible = true;
      const k = Math.sin(this.fpAnims.kick * Math.PI);
      kickLeg.position.set(0.1, -0.44 + k * 0.42, -0.22 - k * 0.56);
      kickLeg.rotation.set(0.28 * k, -0.08 * k, -0.08 * k);
    } else {
      kickLeg.visible = false;
    }
  }

  _updateCamera(dt) {
    const p = this.player;

    if (!this.running) {
      this.camera.fov = 50;
      this.camera.updateProjectionMatrix();
      const ang = this.elapsed * 0.14;
      this.camera.position.set(Math.cos(ang) * 32, 13.5, Math.sin(ang) * 28 + 6);
      this.camera.lookAt(0, 3.0, 0);
      return;
    }

    if (this.cameraMode === 0 && p) {
      if (this.camera.fov !== 72) {
        this.camera.fov = 72;
        this.camera.updateProjectionMatrix();
      }
      p.mesh.visible = false;
      const walkBobY = (p.onGround && !p.inWater && !p.fallingToSea)
        ? Math.sin(this.fpAnims.bobPhase * 2) * 0.045 * this.fpAnims.moveBlend
        : 0;
      const landDip = -this.fpAnims.landImpact * 0.12;

      if (p.climb || p.fallingToSea) {
        this.camera.position.set(p.waterRelX, p.mesh.position.y + SHIP.EYE_HEIGHT, p.waterRelZ);
      } else if (p.inWater) {
        this.camera.position.set(p.waterRelX, SHIP.WATER_Y + 0.55 + Math.sin(this.elapsed * 5) * 0.08, p.waterRelZ);
      } else {
        this.ship.group.updateMatrixWorld(true);
        const localEye = this._tmpWorldPos.set(p.x, p.y + SHIP.EYE_HEIGHT + walkBobY + landDip, p.z);
        this.ship.group.localToWorld(localEye);
        this.camera.position.copy(localEye);
      }
      if (this.shake > 0) {
        this.shake = Math.max(0, this.shake - dt * 2.2);
        this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.4;
        this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.4;
      }
      this._euler.set(this.fpPitch, this.fpYaw - Math.PI / 2, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(this._euler);
      if (!p.inWater && !p.climb && !p.fallingToSea) {
        this._tmpQuat.copy(this.ship.group.quaternion);
        this.camera.quaternion.premultiply(new THREE.Quaternion().slerp(this._tmpQuat, 0.45));
      }
      return;
    }

    if (p) p.mesh.visible = true;
    if (this.camera.fov !== 48) {
      this.camera.fov = 48;
      this.camera.updateProjectionMatrix();
    }

    if (this.cameraMode === 1) {
      this.cameraTargetPos.set(0, 10.2, 35.5);
      this.cameraLook.set(0, 2.5, 0);
    } else {
      this.cameraTargetPos.set(16, 28, 25);
      this.cameraLook.set(14, 1.5, 0);
    }
    this.camera.position.lerp(this.cameraTargetPos, Math.min(1, dt * 4.5));
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2.2);
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
    }
    this.camera.lookAt(this.cameraLook);
  }

  _finishGame(victory) {
    this.ended = true;
    this.running = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.sound.playHorn(victory);
    const treasures = this._countTreasuresOnShip();
    const tags = this._computeFunTags(victory, treasures);
    this.ui.showEnd({
      victory,
      treasures,
      hull: Math.round(this.hull),
      elapsed: Math.round(this.elapsed),
      tags,
    });
  }

  _computeFunTags(victory, treasures) {
    const tags = [];
    if (victory && treasures >= 3) tags.push('💎 满载而归');
    if (this.stats.kicksDone >= 1) tags.push('🥾 甲板踹人狂魔');
    if (this.stats.buoysThrown >= 1) tags.push('🛟 救生圈好队友');
    if (this.stats.bucketsThrown >= 1) tags.push('🛢️ 铁桶引怪大师');
    if (this.stats.locksClosed >= 1) tags.push('🔒 锁门专业户');
    if (this.stats.jumpsUsed >= 1) tags.push('🌊 跳海跳窗王');
    if (this.stats.coalAdded >= 2) tags.push('🔥 锅炉好劳模');
    if (this.stats.leaksRepaired >= 1) tags.push('🛠️ 救船补洞侠');
    if (this.stats.helmTime > 25) tags.push('⚓ 稳如老舵手');
    if (this.stats.reefsHit >= 2) tags.push('💥 暗礁粉碎机');
    if (tags.length === 0) tags.push('😎 平安划水船员');
    return tags.slice(0, 4);
  }

  _computePrompt() {
    const p = this.player;
    if (!p || !this.running || p.fallingToSea || p.climb) return '';

    if (p.inWater) {
      const canClimb = Math.abs(p.waterRelX) < 19.6 && Math.abs(p.waterRelZ) < 8.8;
      return canClimb
        ? '[E] 顺着绳梯爬回甲板'
        : p.hasBuoy
          ? '🛟 抓着救生圈，快游回绳梯！'
          : '🏊 没救生圈游得慢，往船舷绳梯游…';
    }
    if (p.steering) {
      return '⚓ 飞桥掌舵中：[A/D] 转向 · [E/F] 松开船舵';
    }

    if (p.held && p.held.type === 'coal' && p.deck === 'lower' &&
      this._dist2D(p.x, p.z, SHIP.STATIONS.boiler.x, SHIP.STATIONS.boiler.z) < 3.2) {
      return '[E] 把煤块添进锅炉';
    }
    if (p.held && p.held.type === 'plank' && this.ship.leaking && this.leakPos &&
      p.deck === 'lower' && this._dist2D(p.x, p.z, this.leakPos.x, this.leakPos.z) < 3.2) {
      return '[E] 用木板修补漏洞';
    }
    if (p.deck === 'lower' && this._dist2D(p.x, p.z, SHIP.STATIONS.lightSwitch.x, SHIP.STATIONS.lightSwitch.z) < 2.6) {
      return `[E] ${this.ship.lightsOn ? '关闭' : '开启'}下层灯闸`;
    }
    if (p.deck === 'upper' && p.y < SHIP.UPPER_Y + 1.0 &&
      this._dist2D(p.x, p.z, SHIP.STAIR.HATCH_X, SHIP.STAIR.HATCH_Z) < 3.5) {
      return this.ship.hatchLocked ? '[F] 解锁正门舱门' : '正门楼梯（可直接走下去）· [F] 锁门';
    }
    if (p.deck === 'upper' && p.y >= SHIP.BRIDGE_Y - 0.5 &&
      this._dist2D(p.x, p.z, SHIP.STATIONS.helm.x, SHIP.STATIONS.helm.z) < 2.8) {
      return '[E/F] 握住船舵开船';
    }

    if (!p.held && this.targetedItem) {
      const sp = ITEM_TYPES[this.targetedItem.type];
      return `[E] 拾取 ${sp.short} ${sp.name}`;
    }

    for (const o of this.crews) {
      if (o === p || o.inWater || o.fallingToSea || o.deck !== p.deck) continue;
      if (Math.abs(o.y - p.y) > 1.2) continue;
      if (this._dist2D(p.x, p.z, o.x, o.z) < 2.6) {
        return `[K] 把 ${o.name} 踢下海`;
      }
    }

    if (p.held) {
      return `[G] 扔出 ${ITEM_TYPES[p.held.type].name} · ${ITEM_TYPES[p.held.type].useHint}`;
    }
    return '';
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    if (!this.running) {
      this.elapsed += dt;
      this.world.update(dt, 0, 0, 0.06 + Math.sin(this.elapsed * 0.25) * 0.06);
      this.ship.update(dt, {
        fuelRatio: 0.72,
        steerInput: 0,
        waveAmp: 0.14,
        time: this.elapsed,
        monsterNearLower: false,
        leakPos: null,
      });
      this._updateFPRig(dt);
      this._updateCamera(dt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.paused) {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    const prevNight = this._isNight();
    this.elapsed += dt;
    this.dayTime += dt;
    const isNight = this._isNight();
    if (isNight !== prevNight && this.manualNight === null) {
      this.sound.playDayNight(isNight);
      this.ui.toast(isNight ? '🌙 黑夜降临！怪物变得躁动，小心正门舱门' : '☀️ 天亮了！快下舱摸宝搬煤', isNight ? 'danger' : 'ok');
    }

    const progress = Math.max(0, Math.min(1, this.distance / VOYAGE.TOTAL_DISTANCE));
    const zone = getZoneAt(progress);

    this._updateObstaclesAndShip(dt);
    this._updatePlayer(dt);
    this._updateAICrew(dt);
    this._updateEntitySeparation();
    this._updateMonster(dt, isNight);
    this._updateItems(dt);
    this._updateFootprints(dt);
    this.soundRings.update(dt);

    const monsterNearLower = this.monster && this.monster.deck === 'lower' && this.monster.x > -4.5;
    this.world.update(dt, this.distance, this.shipLatZ, isNight ? 1 : 0);
    this.ship.update(dt, {
      fuelRatio: Math.max(0, this.fuel / 100),
      steerInput: this.steerInput,
      impactYaw: this.impactYaw,
      impactRoll: this.impactRoll,
      waveAmp: zone.waveAmp,
      time: this.elapsed,
      monsterNearLower,
      leakPos: this.leakPos,
    });
    this._updateFPRig(dt);
    this._updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.ui.updateHUD({
      isNight,
      zoneName: zone.name,
      progress,
      hull: this.hull,
      fuel: this.fuel,
      treasures: this._countTreasuresOnShip(),
      buoys: this._countBuoysRemaining(),
      leaking: this.ship.leaking,
      monsterAlert: this.monster && (this.monster.state === 'chase' || this.monster.state === 'investigate' || this.monster.deck === 'upper'),
      held: this.player && this.player.held ? `${ITEM_TYPES[this.player.held.type].short} ${ITEM_TYPES[this.player.held.type].name}` : '空手',
      prompt: this._computePrompt(),
    });
  }
}
