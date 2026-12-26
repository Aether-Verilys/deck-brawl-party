import * as THREE from 'three';
import { createOceanEnvironment } from '../scene/ocean.js';
import { createCruiseShip } from '../scene/ship.js';
import { createCharacterMesh, createBodyMesh } from '../scene/character.js';
import { TASKS, EMERGENCY_BELL } from '../../shared/constants.js';

function createTaskStationMesh(task) {
  const g = new THREE.Group();
  g.position.set(task.x, task.y, task.z);

  const ringMat = new THREE.MeshBasicMaterial({
    color: '#ffd166',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.88, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);

  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#ffd166',
    emissive: '#f59e0b',
    emissiveIntensity: 0.65,
    roughness: 0.2
  });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), crystalMat);
  crystal.position.y = 1.15;
  g.add(crystal);

  g.userData = { ring, crystal, ringMat, crystalMat };
  return g;
}

function createEmergencyBellMesh() {
  const g = new THREE.Group();
  g.position.set(EMERGENCY_BELL.x, EMERGENCY_BELL.y, EMERGENCY_BELL.z);

  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.44, 0.9, 12),
    new THREE.MeshStandardMaterial({ color: '#1d3557', roughness: 0.4 })
  );
  ped.position.y = 0.45;
  g.add(ped);

  const bellMat = new THREE.MeshStandardMaterial({
    color: '#ffd166',
    emissive: '#f59e0b',
    emissiveIntensity: 0.4,
    metalness: 0.78,
    roughness: 0.2
  });
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.42, 0.46, 16), bellMat);
  bell.position.y = 1.16;
  g.add(bell);

  const topKnob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), bellMat);
  topKnob.position.y = 1.44;
  g.add(topKnob);

  const redRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.92, 24),
    new THREE.MeshBasicMaterial({ color: '#ff5a5f', side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  redRing.rotation.x = -Math.PI / 2;
  redRing.position.y = 0.08;
  g.add(redRing);

  g.userData = { bell, redRing };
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

    // Lighting (dynamically dims during Duck blackout sabotage!)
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

    // Task station beacons across all 3 decks
    this.taskMeshes = new Map();
    for (const t of TASKS) {
      const m = createTaskStationMesh(t);
      m.visible = false;
      this.deckObjects.add(m);
      this.taskMeshes.set(t.id, m);
    }

    // Emergency Bell on Tier 3 Sky Bridge
    this.bellMesh = createEmergencyBellMesh();
    this.deckObjects.add(this.bellMesh);

    this.characterMeshes = new Map();
    this.bodyMeshes = new Map();
    this.localPlayerId = null;
    this.latestState = null;

    this.camYaw = 0;
    this.camPitch = 0.48;
    this.camDist = 11.4;
    this.camTarget = new THREE.Vector3(0, 2.0, 1.5);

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
      this.camDist = Math.max(6.8, Math.min(20.0, this.camDist + e.deltaY * 0.008));
    }, { passive: true });
  }

  orbit(deltaYaw) {
    this.camYaw += deltaYaw;
  }

  getCameraYaw() {
    return this.camYaw;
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

    const me = state.me;
    const viewerIsDuck = me?.role === 'duck';
    const viewerIsAlive = me ? me.alive : true;

    // Sync characters (Geese & Ducks!)
    const seen = new Set();
    for (const p of state.players) {
      seen.add(p.id);
      const isLocal = p.id === this.localPlayerId;
      const isDuckMate = viewerIsDuck && !isLocal && p.role === 'duck';
      let entry = this.characterMeshes.get(p.id);
      if (!entry) {
        entry = createCharacterMesh(p, isLocal, isDuckMate);
        this.deckObjects.add(entry.root);
        this.characterMeshes.set(p.id, entry);
      }
      entry.data = p;
      entry.targetPos.set(p.x, p.y, p.z);
      entry.targetYaw = p.yaw;
      entry.setDuckMate(isDuckMate);
      entry.setEmote(p.emote || null);

      // Ghosts are only visible to other ghosts (and self)!
      if (p.alive) {
        entry.root.visible = true;
        entry.setGhostMode(false);
      } else {
        entry.root.visible = !viewerIsAlive || isLocal;
        entry.setGhostMode(true);
      }
    }
    for (const [id, entry] of this.characterMeshes.entries()) {
      if (!seen.has(id)) {
        this.deckObjects.remove(entry.root);
        this.characterMeshes.delete(id);
      }
    }

    // Sync knocked-out bodies
    const seenBodies = new Set();
    for (const b of state.bodies || []) {
      seenBodies.add(b.id);
      let mesh = this.bodyMeshes.get(b.id);
      if (!mesh) {
        mesh = createBodyMesh(b);
        this.deckObjects.add(mesh);
        this.bodyMeshes.set(b.id, mesh);
      }
      mesh.position.set(b.x, b.y, b.z);
    }
    for (const [id, mesh] of this.bodyMeshes.entries()) {
      if (!seenBodies.has(id)) {
        this.deckObjects.remove(mesh);
        this.bodyMeshes.delete(id);
      }
    }

    // Highlight local player's assigned incomplete tasks across the 3 decks!
    const myTasks = new Map((me?.tasks || []).map(t => [t.id, t.done]));
    const inPlay = state.state === 'playing';
    for (const [taskId, mesh] of this.taskMeshes.entries()) {
      if (!inPlay) {
        mesh.visible = false;
        continue;
      }
      if (myTasks.has(taskId)) {
        const done = myTasks.get(taskId);
        mesh.visible = !done;
        mesh.userData.ringMat.color.set(viewerIsDuck ? '#94a3b8' : '#ffd166');
        mesh.userData.crystalMat.color.set(viewerIsDuck ? '#cbd5e1' : '#ffd166');
        mesh.userData.crystalMat.emissive.set(viewerIsDuck ? '#475569' : '#f59e0b');
      } else {
        mesh.visible = false;
      }
    }
  }

  clearEntities() {
    for (const e of this.characterMeshes.values()) this.deckObjects.remove(e.root);
    this.characterMeshes.clear();
    for (const m of this.bodyMeshes.values()) this.deckObjects.remove(m);
    this.bodyMeshes.clear();
    for (const m of this.taskMeshes.values()) m.visible = false;
    this.latestState = null;
  }

  animate() {
    if (!this.running) return;
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    const time = this.clock.elapsedTime;

    const st = this.latestState;
    const roll = st ? st.shipRoll : 0;
    const pitch = st ? st.shipPitch : 0;
    const blackout = Boolean(st?.sabotageActive && st?.me?.role !== 'duck');

    // Smoothly transition lighting for Duck blackout sabotage!
    const targetSun = blackout ? 0.25 : 2.0;
    const targetHemi = blackout ? 0.28 : 1.15;
    const targetFogD = blackout ? 0.032 : 0.005;
    this.sunLight.intensity += (targetSun - this.sunLight.intensity) * Math.min(1, dt * 4);
    this.hemiLight.intensity += (targetHemi - this.hemiLight.intensity) * Math.min(1, dt * 4);
    this.fog.density += (targetFogD - this.fog.density) * Math.min(1, dt * 4);
    this.fog.color.lerp(new THREE.Color(blackout ? '#0b132b' : '#c8efff'), Math.min(1, dt * 4));

    this.ocean.update(time, 0);
    this.ship.update(time, roll, pitch);

    // Animate task beacons & emergency bell
    for (const mesh of this.taskMeshes.values()) {
      if (!mesh.visible) continue;
      mesh.userData.crystal.rotation.y = time * 2.4;
      mesh.userData.crystal.position.y = 1.15 + Math.sin(time * 3.8) * 0.16;
      const s = 1 + Math.sin(time * 4.5) * 0.12;
      mesh.userData.ring.scale.setScalar(s);
    }
    this.bellMesh.userData.bell.rotation.z = Math.sin(time * 2.2) * 0.08;

    // Spin dizzy stars above knocked-out bodies
    for (const mesh of this.bodyMeshes.values()) {
      mesh.userData.stars.rotation.y = time * 3.0;
    }

    // Smooth goose/duck waddle animation
    for (const [id, entry] of this.characterMeshes.entries()) {
      const p = entry.data;
      if (!p) continue;
      entry.root.position.lerp(entry.targetPos, Math.min(1, dt * 16));

      let diff = entry.targetYaw - entry.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      entry.root.rotation.y += diff * Math.min(1, dt * 14);

      const speed = Math.hypot(p.vx || 0, p.vz || 0);
      if (speed > 0.5) {
        const w = Math.sin(time * 14 + id.length);
        entry.bodyPivot.rotation.z = w * 0.12; // Classic cute goose waddle!
        entry.armL.rotation.x = w * 0.7;
        entry.armR.rotation.x = -w * 0.7;
        entry.footL.position.z = 0.1 + w * 0.16;
        entry.footR.position.z = 0.1 - w * 0.16;
        entry.bodyPivot.position.y = Math.abs(w) * 0.12;
      } else {
        entry.bodyPivot.rotation.z *= 0.85;
        entry.armL.rotation.x *= 0.85;
        entry.armR.rotation.x *= 0.85;
        entry.bodyPivot.position.y = Math.sin(time * 3.0 + id.length) * 0.04;
      }
    }

    // Third-person camera
    const inPlay = st && (st.state === 'playing' || st.state === 'role_reveal');
    const localEntry = this.localPlayerId ? this.characterMeshes.get(this.localPlayerId) : null;

    if (inPlay && localEntry) {
      const tp = localEntry.root.position;
      this.camTarget.lerp(new THREE.Vector3(tp.x, tp.y + 1.45, tp.z), Math.min(1, dt * 8));
      const dx = this.camTarget.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
      const dy = this.camTarget.y + Math.sin(this.camPitch) * this.camDist;
      const dz = this.camTarget.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
      this.camera.position.lerp(new THREE.Vector3(dx, dy, dz), Math.min(1, dt * 7));
    } else {
      const a = time * 0.15 + 0.55;
      this.camTarget.lerp(new THREE.Vector3(0, 2.0, 0.5), dt * 3);
      this.camera.position.lerp(new THREE.Vector3(Math.sin(a) * 24, 13.5 + Math.sin(time * 0.4) * 1.1, Math.cos(a) * 26), dt * 3);
    }

    this.camera.lookAt(this.camTarget);
    this.renderer.render(this.scene, this.camera);
  }
}
