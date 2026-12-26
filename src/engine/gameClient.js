import * as THREE from 'three';
import { createOceanEnvironment } from '../scene/ocean.js';
import { createCruiseShip } from '../scene/ship.js';
import { createCharacterMesh } from '../scene/character.js';
import { SHIP } from '../../shared/constants.js';

function createJewelMesh(value) {
  const g = new THREE.Group();
  const col = value >= 15 ? '#ffd166' : (value >= 12 ? '#f472b6' : '#a855f7');
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(value >= 12 ? 0.56 : 0.44),
    new THREE.MeshStandardMaterial({
      color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.6
    })
  );
  gem.position.y = 0.85;
  g.add(gem);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.72, 20),
    new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  g.userData = { gem, ring };
  return g;
}

function createBallastMesh() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 1.15, 1.55),
    new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.35 })
  );
  box.position.y = 0.58;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);

  // Bright yellow caution stripe band so players immediately recognize pushable heavy weights!
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 0.24, 1.62),
    new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#f59e0b', emissiveIntensity: 0.35, roughness: 0.4 })
  );
  stripe.position.y = 0.6;
  g.add(stripe);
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
    this.camera.position.set(0, 18, 34);

    this.hemiLight = new THREE.HemisphereLight('#dff6ff', '#d4a373', 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff8e7', 2.0);
    this.sunLight.position.set(-22, 34, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 110;
    const d = 30;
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

    this.characterMeshes = new Map();
    this.swimRipples = new Map();
    this.jewelMeshes = new Map();
    this.ballastMeshes = new Map();
    this.particles = [];
    this.shockwaves = [];

    this.localPlayerId = null;
    this.latestState = null;

    this.camYaw = 0;
    this.camPitch = 0.48;
    this.camDist = 14.2;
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
      this.isDragging = true; this.lastMouseX = e.clientX; this.lastMouseY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX; this.lastMouseY = e.clientY;
      this.camYaw -= dx * 0.007;
      this.camPitch = Math.max(0.22, Math.min(1.05, this.camPitch + dy * 0.005));
    });
    window.addEventListener('pointerup', () => { this.isDragging = false; });
    this.canvas.addEventListener('wheel', (e) => {
      this.camDist = Math.max(7.2, Math.min(24.0, this.camDist + e.deltaY * 0.008));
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
    const seen = new Set();
    for (const p of state.players) {
      seen.add(p.id);
      const isLocal = p.id === this.localPlayerId;
      const isRival = Boolean(me?.rival?.id === p.id);
      let entry = this.characterMeshes.get(p.id);
      if (!entry || entry.animal !== p.animal) {
        if (entry) this.deckObjects.remove(entry.root);
        entry = createCharacterMesh(p, isLocal, isRival);
        entry.animal = p.animal;
        this.deckObjects.add(entry.root);
        this.characterMeshes.set(p.id, entry);
      }
      entry.data = p;
      entry.targetPos.set(p.x, p.y, p.z);
      entry.targetYaw = p.yaw;
      entry.root.visible = p.life !== 'drowned';
      entry.setEnemyMate(isRival);
      entry.setEmote(p.emote || null);

      // Pulsing splash ripple under SWIMMING characters so everyone spots who needs saving / kicking!
      let ripple = this.swimRipples.get(p.id);
      if (p.life === 'swimming') {
        if (!ripple) {
          ripple = new THREE.Mesh(
            new THREE.RingGeometry(0.65, 1.05, 22),
            new THREE.MeshBasicMaterial({ color: '#e0f7ff', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
          );
          ripple.rotation.x = -Math.PI / 2;
          this.scene.add(ripple);
          this.swimRipples.set(p.id, ripple);
        }
        ripple.visible = true;
        ripple.position.set(p.x, (state.waterY ?? SHIP.BASE_WATER_Y) + 0.14, p.z);
      } else if (ripple) {
        ripple.visible = false;
      }
    }
    for (const [id, entry] of this.characterMeshes.entries()) {
      if (!seen.has(id)) {
        this.deckObjects.remove(entry.root);
        this.characterMeshes.delete(id);
        const rip = this.swimRipples.get(id);
        if (rip) { this.scene.remove(rip); this.swimRipples.delete(id); }
      }
    }

    // Gleaming Jewels
    const seenJ = new Set();
    for (const j of state.jewels || []) {
      seenJ.add(j.id);
      let mesh = this.jewelMeshes.get(j.id);
      if (!mesh) {
        mesh = createJewelMesh(j.value);
        this.deckObjects.add(mesh);
        this.jewelMeshes.set(j.id, mesh);
      }
      mesh.position.set(j.x, j.y, j.z);
    }
    for (const [id, mesh] of this.jewelMeshes.entries()) {
      if (!seenJ.has(id)) { this.deckObjects.remove(mesh); this.jewelMeshes.delete(id); }
    }

    // Heavy Ballast Crates
    const seenB = new Set();
    for (const bl of state.ballast || []) {
      seenB.add(bl.id);
      let mesh = this.ballastMeshes.get(bl.id);
      if (!mesh) {
        mesh = createBallastMesh();
        this.deckObjects.add(mesh);
        this.ballastMeshes.set(bl.id, mesh);
      }
      mesh.position.lerp(new THREE.Vector3(bl.x, bl.y, bl.z), 0.35);
    }
    for (const [id, mesh] of this.ballastMeshes.entries()) {
      if (!seenB.has(id)) { this.deckObjects.remove(mesh); this.ballastMeshes.delete(id); }
    }
  }

  clearEntities() {
    for (const e of this.characterMeshes.values()) this.deckObjects.remove(e.root);
    this.characterMeshes.clear();
    for (const r of this.swimRipples.values()) this.scene.remove(r);
    this.swimRipples.clear();
    for (const m of this.jewelMeshes.values()) this.deckObjects.remove(m);
    this.jewelMeshes.clear();
    for (const m of this.ballastMeshes.values()) this.deckObjects.remove(m);
    this.ballastMeshes.clear();
    this.latestState = null;
  }

  spawnSplash(x, z, y = SHIP.BASE_WATER_Y) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 4.5;
      this.addParticle(
        new THREE.Vector3(x, y + 0.3, z),
        new THREE.Vector3(Math.cos(a) * spd, 4.5 + Math.random() * 4.5, Math.sin(a) * spd),
        '#e0f7ff', 0.28 + Math.random() * 0.16, 0.75, this.scene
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

  spawnVoxelBreak(payload) {
    const { x, y, z, kind, sx = 2.4, sy = 0.4, sz = 2.4, color = null } = payload || {};
    const col = color || (kind === 'hull' ? '#f8fafc' : '#d49a5d');

    // 1. Drop the FULL-SIZED actual tumbling 3D voxel block into the ocean!
    const fallGeo = new THREE.BoxGeometry(sx, sy, sz);
    const fallMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.7, transparent: true, opacity: 1 });
    const block = new THREE.Mesh(fallGeo, fallMat);
    block.position.set(x, kind === 'hull' ? y : (y - sy / 2), z);
    block.add(new THREE.LineSegments(new THREE.EdgesGeometry(fallGeo), new THREE.LineBasicMaterial({ color: '#1e293b' })));
    this.deckObjects.add(block);
    this.particles.push({
      mesh: block,
      vel: new THREE.Vector3((Math.random() - 0.5) * 2.2, 2.2, (Math.random() - 0.5) * 2.2),
      spin: new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4),
      life: 1.9,
      age: 0,
      parent: this.deckObjects
    });

    // 2. Burst 10 smaller wood/steel debris cubes around the break!
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.6 + Math.random() * 4.5;
      this.addParticle(
        new THREE.Vector3(x + (Math.random() - 0.5) * 1.2, y + 0.25, z + (Math.random() - 0.5) * 1.2),
        new THREE.Vector3(Math.cos(a) * spd, 4.2 + Math.random() * 5.0, Math.sin(a) * spd),
        i % 3 === 0 ? '#78350f' : col,
        0.32 + Math.random() * 0.2,
        1.0,
        this.deckObjects
      );
    }
    this.shake(0.38, 0.2);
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
    const shipY = st ? (st.shipY ?? 0) : Math.sin(time * 1.05) * 0.16;
    const waterY = st ? (st.waterY ?? SHIP.BASE_WATER_Y) : SHIP.BASE_WATER_Y;
    const actNum = st?.act?.act ?? 1;

    // Constant calm sky; only dim slightly if many hull voxels are breached & leaking!
    const leakRatio = st ? Math.min(1, (st.leakCount || 0) / 10) : 0;
    this.sunLight.intensity += ((2.0 - leakRatio * 0.85) - this.sunLight.intensity) * Math.min(1, dt * 2);
    this.hemiLight.intensity += ((1.15 - leakRatio * 0.35) - this.hemiLight.intensity) * Math.min(1, dt * 2);
    this.fog.density += ((0.005 + leakRatio * 0.004) - this.fog.density) * Math.min(1, dt * 2);
    this.fog.color.lerp(new THREE.Color(leakRatio > 0.45 ? '#64748b' : '#c8efff'), Math.min(1, dt * 2));

    this.ocean.update(time, leakRatio * 0.65, waterY);
    const localMeshForCutaway = this.localPlayerId ? this.characterMeshes.get(this.localPlayerId) : null;
    this.ship.update(time, roll, pitch, localMeshForCutaway?.data?.y ?? 0, waterY, shipY, st?.destroyedIds || null, st?.damaged || null);

    for (const mesh of this.jewelMeshes.values()) {
      mesh.userData.gem.rotation.y = time * 2.5;
      mesh.userData.gem.position.y = 0.85 + Math.sin(time * 3.8) * 0.15;
      mesh.userData.ring.scale.setScalar(1 + Math.sin(time * 4.4) * 0.12);
    }

    for (const rip of this.swimRipples.values()) {
      if (!rip.visible) continue;
      const s = 1 + Math.sin(time * 7.5) * 0.22;
      rip.scale.setScalar(s);
    }

    for (const [id, entry] of this.characterMeshes.entries()) {
      const p = entry.data;
      if (!p) continue;
      entry.root.position.lerp(entry.targetPos, Math.min(1, dt * 16));
      let diff = entry.targetYaw - entry.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      entry.root.rotation.y += diff * Math.min(1, dt * 14);

      if (entry.label) {
        const bob = Math.sin(time * 3.2 + id.length) * 0.08;
        entry.label.position.y = (entry.labelBaseY || 2.52) + bob;
        if (p.life === 'swimming') {
          const pulse = 1.0 + Math.sin(time * 10) * 0.12;
          entry.label.scale.set(2.35 * pulse, 0.62 * pulse, 1);
        } else {
          entry.label.scale.set(2.35, 0.62, 1);
        }
      }
      if (p.life === 'swimming') {
        // Frantic swimming flail!
        const flail = Math.sin(time * 18 + id.length);
        entry.bodyPivot.position.y = -0.25 + flail * 0.14;
        entry.armL.rotation.x = flail * 1.4;
        entry.armR.rotation.x = -flail * 1.4;
      } else {
        const speed = Math.hypot(p.vx || 0, p.vz || 0);
        if (speed > 0.6 && p.grounded) {
          const w = Math.sin(time * 14 + id.length);
          entry.armL.rotation.x = w * 0.9; entry.armR.rotation.x = -w * 0.9;
          entry.footL.position.z = 0.06 + w * 0.18; entry.footR.position.z = 0.06 - w * 0.18;
          entry.bodyPivot.position.y = Math.abs(w) * 0.13;
        } else {
          entry.armL.rotation.x *= 0.85; entry.armR.rotation.x *= 0.85;
          entry.bodyPivot.position.y = Math.sin(time * 3.2 + id.length) * 0.04;
        }
      }
      if (p.dashing) { entry.bodyPivot.rotation.x = 0.35; entry.bodyPivot.scale.set(0.92, 0.94, 1.14); }
      else if (p.stunned) { entry.bodyPivot.rotation.x = -0.25; entry.bodyPivot.rotation.z = Math.sin(time * 28) * 0.2; }
      else { entry.bodyPivot.rotation.x *= 0.85; entry.bodyPivot.rotation.z *= 0.85; entry.bodyPivot.scale.lerp(new THREE.Vector3(1, 1, 1), 0.2); }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i]; pt.age += dt;
      if (pt.age >= pt.life) { pt.parent.remove(pt.mesh); pt.mesh.geometry.dispose(); pt.mesh.material.dispose(); this.particles.splice(i, 1); continue; }
      pt.vel.y -= 14 * dt; pt.mesh.position.addScaledVector(pt.vel, dt);
      if (pt.spin) { pt.mesh.rotation.x += pt.spin.x * dt; pt.mesh.rotation.y += pt.spin.y * dt; pt.mesh.rotation.z += pt.spin.z * dt; }
      pt.mesh.material.opacity = 1 - pt.age / pt.life;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i]; sw.age += dt;
      if (sw.age >= sw.maxAge) { this.deckObjects.remove(sw.mesh); sw.mesh.geometry.dispose(); sw.mesh.material.dispose(); this.shockwaves.splice(i, 1); continue; }
      const t = sw.age / sw.maxAge; sw.mesh.scale.setScalar(1 + t * 4.2); sw.mesh.material.opacity = (1 - t) * 0.85;
    }

    const inMatch = st && (st.state === 'playing' || st.state === 'secret_reveal');
    const localEntry = this.localPlayerId ? this.characterMeshes.get(this.localPlayerId) : null;

    if (inMatch && localEntry && localEntry.data?.life !== 'drowned') {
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
