import * as THREE from 'three';
import { createOceanEnvironment } from '../scene/ocean.js';
import { createCruiseShip } from '../scene/ship.js';
import { createCharacterMesh } from '../scene/character.js';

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

function makeCrownMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffd166',
    emissive: '#f59e0b',
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.75
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.48, 0.34, 12), mat);
  g.add(base);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 6), mat);
    spike.position.set(Math.cos(a) * 0.38, 0.34, Math.sin(a) * 0.38);
    g.add(spike);
  }
  const glow = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.95, 24),
    new THREE.MeshBasicMaterial({ color: '#fef08a', side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = -0.3;
  g.add(glow);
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
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#c8efff', 0.0055);

    this.camera = new THREE.PerspectiveCamera(56, 1, 0.3, 400);
    this.camera.position.set(0, 14, 24);

    // Bright sunny lighting
    const hemi = new THREE.HemisphereLight('#dff6ff', '#d4a373', 1.15);
    this.scene.add(hemi);

    const sunLight = new THREE.DirectionalLight('#fff8e7', 2.0);
    sunLight.position.set(-22, 34, 18);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 95;
    const d = 24;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    this.scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#93c5fd', 0.65);
    rimLight.position.set(18, 12, -24);
    this.scene.add(rimLight);

    this.ocean = createOceanEnvironment(this.scene);
    this.ship = createCruiseShip(this.scene);

    // Dynamic containers parented to ship so everything tilts naturally with the deck!
    this.deckObjects = this.ship.group;

    this.characterMeshes = new Map();
    this.coinMeshes = new Map();
    this.hazardMeshes = new Map();
    this.crownMesh = makeCrownMesh();
    this.crownMesh.visible = false;
    this.deckObjects.add(this.crownMesh);

    this.particles = [];
    this.shockwaves = [];

    this.localPlayerId = null;
    this.latestState = null;

    // Third-person camera orbit state
    this.camYaw = 0; // 0 means looking from stern (+Z) toward bow (-Z)
    this.camPitch = 0.48;
    this.camDist = 11.8;
    this.camTarget = new THREE.Vector3(0, 1.5, 2);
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
    window.addEventListener('pointerup', () => {
      this.isDragging = false;
    });
    this.canvas.addEventListener('wheel', (e) => {
      this.camDist = Math.max(7.2, Math.min(19.5, this.camDist + e.deltaY * 0.008));
    }, { passive: true });
  }

  orbit(deltaYaw) {
    this.camYaw += deltaYaw;
  }

  getCameraYaw() {
    return this.camYaw;
  }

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

  setLocalPlayer(id) {
    this.localPlayerId = id;
  }

  updateState(state) {
    this.latestState = state;
    if (!state) return;

    // Sync characters
    const seen = new Set();
    for (const p of state.players) {
      seen.add(p.id);
      let entry = this.characterMeshes.get(p.id);
      if (!entry) {
        entry = createCharacterMesh(p, p.id === this.localPlayerId);
        this.deckObjects.add(entry.root);
        this.characterMeshes.set(p.id, entry);
      }
      entry.data = p;
      entry.targetPos.set(p.x, p.y, p.z);
      entry.targetYaw = p.yaw;
      entry.root.visible = p.alive;
      entry.crownGroup.visible = Boolean(p.hasCrown && p.alive);
      entry.setEmote(p.emote || null);
    }
    for (const [id, entry] of this.characterMeshes.entries()) {
      if (!seen.has(id)) {
        this.deckObjects.remove(entry.root);
        this.characterMeshes.delete(id);
      }
    }

    // Sync coins
    const seenCoins = new Set();
    for (const c of state.coins || []) {
      seenCoins.add(c.id);
      let mesh = this.coinMeshes.get(c.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(c.value > 1 ? 0.52 : 0.38, c.value > 1 ? 0.52 : 0.38, 0.14, 16),
          new THREE.MeshStandardMaterial({
            color: c.value > 1 ? '#fb8500' : '#ffd166',
            emissive: c.value > 1 ? '#f59e0b' : '#eab308',
            emissiveIntensity: 0.4,
            metalness: 0.75,
            roughness: 0.2
          })
        );
        mesh.rotation.x = Math.PI / 2;
        this.deckObjects.add(mesh);
        this.coinMeshes.set(c.id, mesh);
      }
      mesh.position.set(c.x, c.y, c.z);
    }
    for (const [id, mesh] of this.coinMeshes.entries()) {
      if (!seenCoins.has(id)) {
        this.deckObjects.remove(mesh);
        this.coinMeshes.delete(id);
      }
    }

    // Sync bouncing hazards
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

    // Sync free crown
    if (state.crown && !state.crown.holderId) {
      this.crownMesh.visible = true;
      this.crownMesh.position.set(state.crown.x, state.crown.y, state.crown.z);
    } else {
      this.crownMesh.visible = false;
    }
  }

  clearEntities() {
    for (const e of this.characterMeshes.values()) this.deckObjects.remove(e.root);
    this.characterMeshes.clear();
    for (const m of this.coinMeshes.values()) this.deckObjects.remove(m);
    this.coinMeshes.clear();
    for (const m of this.hazardMeshes.values()) this.deckObjects.remove(m);
    this.hazardMeshes.clear();
    this.crownMesh.visible = false;
    this.latestState = null;
  }

  spawnSplash(x, z) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 4.5;
      this.addParticle(
        new THREE.Vector3(x, -2.6, z),
        new THREE.Vector3(Math.cos(a) * spd, 4.5 + Math.random() * 4.5, Math.sin(a) * spd),
        '#e0f7ff',
        0.24 + Math.random() * 0.16,
        0.75,
        this.scene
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
        i % 2 === 0 ? '#ffd166' : '#ffffff',
        0.18,
        0.4,
        this.deckObjects
      );
    }
    this.shake(0.42, 0.2);
  }

  spawnDashPuff(x, y, z) {
    for (let i = 0; i < 6; i++) {
      this.addParticle(
        new THREE.Vector3(x + (Math.random() - 0.5) * 0.6, y + 0.3, z + (Math.random() - 0.5) * 0.6),
        new THREE.Vector3((Math.random() - 0.5) * 2.2, 1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 2.2),
        '#ffffff',
        0.22,
        0.35,
        this.deckObjects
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
        colors[i % colors.length],
        0.24,
        1.8 + Math.random() * 0.8,
        this.deckObjects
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

    this.ocean.update(time, waveInt);
    this.ship.update(time, roll, pitch);

    // Rotate coins & crown
    for (const m of this.coinMeshes.values()) {
      m.rotation.z = time * 3.0;
    }
    if (this.crownMesh.visible) {
      this.crownMesh.rotation.y = time * 1.8;
      this.crownMesh.position.y += Math.sin(time * 4) * 0.004;
    }

    // Smoothly interpolate character positions & run procedural bouncy animations
    for (const [id, entry] of this.characterMeshes.entries()) {
      const p = entry.data;
      if (!p) continue;
      entry.root.position.lerp(entry.targetPos, Math.min(1, dt * 16));

      // Shortest angle lerp
      let diff = entry.targetYaw - entry.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      entry.root.rotation.y += diff * Math.min(1, dt * 14);

      const speed = Math.hypot(p.vx || 0, p.vz || 0);
      if (speed > 0.6 && p.grounded) {
        const w = Math.sin(time * 14 + id.length);
        entry.armL.rotation.x = w * 0.9;
        entry.armR.rotation.x = -w * 0.9;
        entry.footL.position.z = w * 0.18;
        entry.footR.position.z = -w * 0.18;
        entry.bodyPivot.position.y = Math.abs(w) * 0.14;
      } else {
        entry.armL.rotation.x *= 0.85;
        entry.armR.rotation.x *= 0.85;
        entry.footL.position.z *= 0.85;
        entry.footR.position.z *= 0.85;
        entry.bodyPivot.position.y = Math.sin(time * 3.2 + id.length) * 0.04;
      }

      // Squash/tilt during dash or stun
      if (p.dashing) {
        entry.bodyPivot.rotation.x = 0.38;
        entry.bodyPivot.scale.set(0.92, 0.94, 1.15);
      } else if (p.stunned) {
        entry.bodyPivot.rotation.x = -0.25;
        entry.bodyPivot.rotation.z = Math.sin(time * 28) * 0.2;
      } else {
        entry.bodyPivot.rotation.x *= 0.85;
        entry.bodyPivot.rotation.z *= 0.85;
        entry.bodyPivot.scale.lerp(new THREE.Vector3(1, 1, 1), 0.2);
      }

      if (entry.crownGroup.visible) {
        entry.crownGroup.rotation.y = time * 2.2;
      }
    }

    // Update particles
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
      pt.mesh.rotation.y += dt * 3;
      pt.mesh.material.opacity = 1 - pt.age / pt.life;
    }

    // Update shockwave rings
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

    // Camera logic: third-person follow during gameplay, scenic orbit on title/lobby/podium
    const inMatch = st && (st.state === 'playing' || st.state === 'countdown');
    const localEntry = this.localPlayerId ? this.characterMeshes.get(this.localPlayerId) : null;

    if (inMatch && localEntry && localEntry.data?.alive) {
      const targetPos = localEntry.root.position;
      this.camTarget.lerp(new THREE.Vector3(targetPos.x, targetPos.y + 1.35, targetPos.z), Math.min(1, dt * 8));
      const desiredX = this.camTarget.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
      const desiredY = this.camTarget.y + Math.sin(this.camPitch) * this.camDist;
      const desiredZ = this.camTarget.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
      this.camera.position.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), Math.min(1, dt * 7));
    } else if (inMatch) {
      // Spectator smooth overhead
      this.camTarget.lerp(new THREE.Vector3(0, 1.0, 2.0), dt * 3);
      const a = time * 0.18;
      this.camera.position.lerp(new THREE.Vector3(Math.sin(a) * 20, 15, Math.cos(a) * 20), dt * 3);
    } else {
      // Title / Lobby / Podium showcase orbit around the sunlit cruise ship
      const a = time * 0.16 + 0.55;
      this.camTarget.lerp(new THREE.Vector3(0, 1.2, 0.5), dt * 3);
      this.camera.position.lerp(new THREE.Vector3(Math.sin(a) * 23, 12.2 + Math.sin(time * 0.4) * 1.2, Math.cos(a) * 25), dt * 3);
    }

    // Apply camera shake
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
