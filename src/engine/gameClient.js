import * as THREE from 'three';
import { createOceanEnvironment } from '../scene/ocean.js';
import { createCruiseShip } from '../scene/ship.js';
import { createCharacterMesh } from '../scene/character.js';
import { TASKS } from '../../shared/constants.js';

function makeBeachBallMesh(radius) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  const colors = ['#ff5a5f', '#ffffff', '#ffd166', '#2ec4b6', '#ffffff', '#4cc9f0'];
  const w = 128 / colors.length;
  colors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(i * w, 0, w + 1, 64);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 18, 14),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 })
  );
  mesh.castShadow = true;
  return mesh;
}

function makeSwimRingMesh(radius) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.72, radius * 0.32, 12, 22),
    new THREE.MeshStandardMaterial({ color: '#ff5a5f', roughness: 0.25 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.castShadow = true;
  g.add(ring);
  const stripe = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.72, radius * 0.33, 10, 8, Math.PI / 2.2),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 })
  );
  stripe.rotation.x = Math.PI / 2;
  const stripe2 = stripe.clone();
  stripe2.rotation.z = Math.PI;
  g.add(stripe, stripe2);
  return g;
}

function createTaskStationMesh(task) {
  const g = new THREE.Group();
  g.position.set(task.x, task.y, task.z);

  const ringMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.88, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);

  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.65,
    roughness: 0.2
  });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), crystalMat);
  crystal.position.y = 1.15;
  g.add(crystal);

  g.userData = { ring, crystal };
  return g;
}

export class GameClient {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2('#c8efff', 0.005);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(56, 1, 0.3, 400);
    this.camera.position.set(0, 14, 24);

    this.hemiLight = new THREE.HemisphereLight('#dff6ff', '#d4a373', 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff8e7', 2.0);
    this.sunLight.position.set(-22, 34, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 95;
    const d = 24;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    const rimLight = new THREE.DirectionalLight('#93c5fd', 0.65);
    rimLight.position.set(18, 12, -24);
    this.scene.add(rimLight);

    this.ocean = createOceanEnvironment(this.scene);
    this.ship = createCruiseShip(this.scene);
    this.deckObjects = this.ship.group;

    this.taskMeshes = new Map();
    for (const t of TASKS) {
      const m = createTaskStationMesh(t);
      m.visible = false;
      this.deckObjects.add(m);
      this.taskMeshes.set(t.id, m);
    }

    this.characterMeshes = new Map();
    this.hazardMeshes = new Map();
    this.particles = [];
    this.shockwaves = [];

    this.localPlayerId = null;
    this.latestState = null;

    this.camYaw = 0;
    this.camPitch = 0.48;
    this.camDist = 13.5;
    this.camTarget = new THREE.Vector3(0, 1.5, 1.5);
    this.shakeTime = 0;
    this.shakePower = 0;

    this.isDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;
    this.bindCameraControls();
    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());

    this.clock = new THREE.Clock();
    this.running = true;
    this.animate();
  }

  bindCameraControls() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.camYaw -= dx * 0.007;
      this.camPitch = Math.max(0.22, Math.min(1.05, this.camPitch + dy * 0.005));
    });
    window.addEventListener('pointerup', () => { this.isDragging = false; });
    this.canvas.addEventListener('wheel', (e) => {
      this.camDist = Math.max(7.0, Math.min(20.0, this.camDist + e.deltaY * 0.008));
    }, { passive: true });
  }

  orbit(deltaYaw) { this.camYaw += deltaYaw; }
  getCameraYaw() { return this.camYaw; }

  shake(power = 0.38, duration = 0.22) {
    this.shakePower = Math.max(this.shakePower, power);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  handleResize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setLocalPlayer(id) { this.localPlayerId = id; }

  updateState(state) {
    this.latestState = state;
    if (!state) return;

    const me = state.me;
    const viewerIsTM = state.mode === 'sabotage' && me?.role === 'troublemaker';

    const seen = new Set();
    for (const p of state.players) {
      seen.add(p.id);
      const isLocal = p.id === this.localPlayerId;
      const isEnemyMate = viewerIsTM && !isLocal && p.role === 'troublemaker';
      let entry = this.characterMeshes.get(p.id);
      if (!entry || entry.animal !== p.animal) {
        if (entry) this.deckObjects.remove(entry.root);
        entry = createCharacterMesh(p, isLocal, isEnemyMate);
        entry.animal = p.animal;
        this.deckObjects.add(entry.root);
        this.characterMeshes.set(p.id, entry);
      }
      entry.data = p;
      entry.targetPos.set(p.x, p.y, p.z);
      entry.targetYaw = p.yaw;
      entry.root.visible = p.alive;
      entry.shieldBubble.visible = Boolean(p.shield && p.alive);
      entry.setEnemyMate(isEnemyMate);
      entry.setEmote(p.emote || null);
    }
    for (const [id, entry] of this.characterMeshes.entries()) {
      if (!seen.has(id)) {
        this.deckObjects.remove(entry.root);
        this.characterMeshes.delete(id);
      }
    }

    // Hazards
    const seenHaz = new Set();
    for (const h of state.hazards || []) {
      seenHaz.add(h.id);
      let mesh = this.hazardMeshes.get(h.id);
      if (!mesh) {
        mesh = h.kind === 'beachball' ? makeBeachBallMesh(h.r) : makeSwimRingMesh(h.r);
        this.deckObjects.add(mesh);
        this.hazardMeshes.set(h.id, mesh);
      }
      mesh.position.set(h.x, h.y, h.z);
      mesh.rotation.y += 0.04;
      if (h.kind === 'beachball') mesh.rotation.x += 0.05;
    }
    for (const [id, mesh] of this.hazardMeshes.entries()) {
      if (!seenHaz.has(id)) {
        this.deckObjects.remove(mesh);
        this.hazardMeshes.delete(id);
      }
    }

    // Task stations
    const myTasks = new Map((me?.tasks || []).map(t => [t.id, t.done]));
    const showTasks = state.state === 'playing' && me?.role !== 'troublemaker';
    for (const [taskId, mesh] of this.taskMeshes.entries()) {
      mesh.visible = Boolean(showTasks && myTasks.has(taskId) && !myTasks.get(taskId));
    }
  }

  clearEntities() {
    for (const e of this.characterMeshes.values()) this.deckObjects.remove(e.root);
    this.characterMeshes.clear();
    for (const m of this.hazardMeshes.values()) this.deckObjects.remove(m);
    this.hazardMeshes.clear();
    for (const m of this.taskMeshes.values()) m.visible = false;
    this.latestState = null;
  }

  spawnSplash(x, z) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 4.5;
      this.addParticle(
        new THREE.Vector3(x, -5.6, z),
        new THREE.Vector3(Math.cos(a) * spd, 5.0 + Math.random() * 4.5, Math.sin(a) * spd),
        '#e0f7ff', 0.28 + Math.random() * 0.18, 0.75, this.scene
      );
    }
    this.shake(0.25, 0.16);
  }

  spawnHitSparks(x, y, z) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3.0 + Math.random() * 4.0;
      this.addParticle(
        new THREE.Vector3(x, y, z),
        new THREE.Vector3(Math.cos(a) * spd, 2.0 + Math.random() * 3.5, Math.sin(a) * spd),
        i % 2 === 0 ? '#ffd166' : '#ffffff', 0.18, 0.4, this.deckObjects
      );
    }
    this.shake(0.42, 0.2);
  }

  spawnDashPuff(x, y, z) {
    for (let i = 0; i < 6; i++) {
      this.addParticle(
        new THREE.Vector3(x + (Math.random() - 0.5) * 0.6, y + 0.3, z + (Math.random() - 0.5) * 0.6),
        new THREE.Vector3((Math.random() - 0.5) * 2.2, 1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 2.2),
        '#ffffff', 0.22, 0.35, this.deckObjects
      );
    }
  }

  spawnBumpRing(x, y, z) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.85, 28),
      new THREE.MeshBasicMaterial({ color: '#4cc9f0', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y + 0.25, z);
    this.deckObjects.add(ring);
    this.shockwaves.push({ mesh: ring, age: 0, maxAge: 0.42 });
    this.shake(0.28, 0.16);
  }

  spawnConfettiBurst() {
    const colors = ['#ff5a5f', '#ffd166', '#2ec4b6', '#4cc9f0', '#f15bb5', '#80ed99'];
    for (let i = 0; i < 55; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 7.0;
      this.addParticle(
        new THREE.Vector3((Math.random() - 0.5) * 6, 4.5, (Math.random() - 0.5) * 6),
        new THREE.Vector3(Math.cos(a) * spd, 4 + Math.random() * 7, Math.sin(a) * spd),
        colors[i % colors.length], 0.24, 1.8 + Math.random() * 0.8, this.deckObjects
      );
    }
  }

  addParticle(pos, vel, color, size, life, parent) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, size),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
    );
    mesh.position.copy(pos);
    parent.add(mesh);
    this.particles.push({ mesh, vel, life, age: 0, parent });
  }

  animate() {
    if (!this.running) return;
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    const time = this.clock.elapsedTime;

    const st = this.latestState;
    const roll = st ? st.shipRoll : 0;
    const pitch = st ? st.shipPitch : 0;
    const waveInt = st ? st.waveIntensity : 0;
    const megaStorm = Boolean(st?.megaStormActive);

    // Stormy atmosphere darkening during mega waves
    const targetSun = megaStorm ? 0.55 : (waveInt > 0.4 ? 1.25 : 2.0);
    const targetHemi = megaStorm ? 0.55 : 1.15;
    const targetFog = megaStorm ? 0.015 : 0.005;
    this.sunLight.intensity += (targetSun - this.sunLight.intensity) * Math.min(1, dt * 3);
    this.hemiLight.intensity += (targetHemi - this.hemiLight.intensity) * Math.min(1, dt * 3);
    this.fog.density += (targetFog - this.fog.density) * Math.min(1, dt * 3);
    this.fog.color.lerp(new THREE.Color(megaStorm ? '#334155' : '#c8efff'), Math.min(1, dt * 3));

    this.ocean.update(time, waveInt);
    const localMeshForCutaway = this.localPlayerId ? this.characterMeshes.get(this.localPlayerId) : null;
    const localY = localMeshForCutaway?.data?.y ?? 0;
    this.ship.update(time, roll, pitch, localY);

    for (const mesh of this.taskMeshes.values()) {
      if (!mesh.visible) continue;
      mesh.userData.crystal.rotation.y = time * 2.4;
      mesh.userData.crystal.position.y = 1.15 + Math.sin(time * 3.8) * 0.16;
      mesh.userData.ring.scale.setScalar(1 + Math.sin(time * 4.5) * 0.12);
    }

    for (const [id, entry] of this.characterMeshes.entries()) {
      const p = entry.data;
      if (!p) continue;
      entry.root.position.lerp(entry.targetPos, Math.min(1, dt * 16));

      let diff = entry.targetYaw - entry.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      entry.root.rotation.y += diff * Math.min(1, dt * 14);

      const speed = Math.hypot(p.vx || 0, p.vz || 0);
      if (speed > 0.6 && p.grounded) {
        const w = Math.sin(time * 14 + id.length);
        entry.armL.rotation.x = w * 0.9;
        entry.armR.rotation.x = -w * 0.9;
        entry.footL.position.z = 0.06 + w * 0.18;
        entry.footR.position.z = 0.06 - w * 0.18;
        entry.bodyPivot.position.y = Math.abs(w) * 0.13;
      } else {
        entry.armL.rotation.x *= 0.85;
        entry.armR.rotation.x *= 0.85;
        entry.bodyPivot.position.y = Math.sin(time * 3.2 + id.length) * 0.04;
      }

      if (p.dashing) {
        entry.bodyPivot.rotation.x = 0.35;
        entry.bodyPivot.scale.set(0.92, 0.94, 1.14);
      } else if (p.stunned) {
        entry.bodyPivot.rotation.x = -0.25;
        entry.bodyPivot.rotation.z = Math.sin(time * 28) * 0.2;
      } else {
        entry.bodyPivot.rotation.x *= 0.85;
        entry.bodyPivot.rotation.z *= 0.85;
        entry.bodyPivot.scale.lerp(new THREE.Vector3(1, 1, 1), 0.2);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      if (pt.age >= pt.life) {
        pt.parent.remove(pt.mesh);
        pt.mesh.geometry.dispose();
        pt.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      pt.vel.y -= 14 * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      pt.mesh.rotation.x += dt * 4;
      pt.mesh.material.opacity = 1 - pt.age / pt.life;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      if (sw.age >= sw.maxAge) {
        this.deckObjects.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = sw.age / sw.maxAge;
      sw.mesh.scale.setScalar(1 + t * 4.2);
      sw.mesh.material.opacity = (1 - t) * 0.85;
    }

    const inMatch = st && (st.state === 'playing' || st.state === 'countdown');
    const localEntry = this.localPlayerId ? this.characterMeshes.get(this.localPlayerId) : null;

    if (inMatch && localEntry && localEntry.data?.alive) {
      const tp = localEntry.root.position;
      this.camTarget.lerp(new THREE.Vector3(tp.x, tp.y + 1.4, tp.z), Math.min(1, dt * 8));
      const dx = this.camTarget.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
      const dy = this.camTarget.y + Math.sin(this.camPitch) * this.camDist;
      const dz = this.camTarget.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
      this.camera.position.lerp(new THREE.Vector3(dx, dy, dz), Math.min(1, dt * 7));
    } else if (inMatch) {
      this.camTarget.lerp(new THREE.Vector3(0, 1.5, 1.5), dt * 3);
      const a = time * 0.18;
      this.camera.position.lerp(new THREE.Vector3(Math.sin(a) * 30, 20, Math.cos(a) * 32), dt * 3);
    } else {
      const a = time * 0.15 + 0.55;
      this.camTarget.lerp(new THREE.Vector3(0, 1.5, 0.5), dt * 3);
      this.camera.position.lerp(new THREE.Vector3(Math.sin(a) * 34, 18.5 + Math.sin(time * 0.4) * 1.4, Math.cos(a) * 36), dt * 3);
    }

    let sx = 0, sy = 0;
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      sx = (Math.random() - 0.5) * this.shakePower;
      sy = (Math.random() - 0.5) * this.shakePower;
      this.shakePower *= 0.9;
    }
    this.camera.lookAt(this.camTarget.x + sx, this.camTarget.y + sy, this.camTarget.z);
    this.renderer.render(this.scene, this.camera);
  }
}
