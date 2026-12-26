import * as THREE from 'three';
import { SHIP } from '../../shared/constants.js';

export function createOceanEnvironment(scene) {
  const group = new THREE.Group();

  // Warm sunlit gradient sky dome
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 32;
  skyCanvas.height = 256;
  const sctx = skyCanvas.getContext('2d');
  const grad = sctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#1e88e5');
  grad.addColorStop(0.38, '#64b5f6');
  grad.addColorStop(0.62, '#c8efff');
  grad.addColorStop(0.75, '#fff4dc');
  grad.addColorStop(1.0, '#ffd8b0');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 32, 256);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  const skyGeo = new THREE.SphereGeometry(220, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  group.add(sky);

  // Sun disc
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(8.5, 16, 16),
    new THREE.MeshBasicMaterial({ color: '#fff5b8', fog: false })
  );
  sun.position.set(-70, 58, -110);
  group.add(sun);

  // Ocean surface with animated vertices
  const oceanGeo = new THREE.PlaneGeometry(340, 340, 52, 52);
  oceanGeo.rotateX(-Math.PI / 2);
  const posAttr = oceanGeo.attributes.position;
  const baseHeights = new Float32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) {
    baseHeights[i] = posAttr.getY(i);
  }
  const oceanMat = new THREE.MeshStandardMaterial({
    color: '#0fa3b1',
    emissive: '#064d63',
    emissiveIntensity: 0.25,
    roughness: 0.22,
    metalness: 0.12,
    flatShading: true,
    transparent: true,
    opacity: 0.8
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = SHIP.BASE_WATER_Y - 0.15;
  ocean.receiveShadow = true;
  group.add(ocean);

  // Ship foam wake trail behind stern (scaled for grand 4-tier cruise ship!)
  const wakeGroup = new THREE.Group();
  wakeGroup.position.set(0, SHIP.BASE_WATER_Y + 0.1, 24.5);
  const wakeBars = [];
  for (let i = 0; i < 16; i++) {
    const w = 16 + i * 1.45;
    const mat = new THREE.MeshBasicMaterial({
      color: '#e8fbff',
      transparent: true,
      opacity: 0.56 - i * 0.03
    });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 1.5), mat);
    bar.position.z = i * 2.4;
    wakeGroup.add(bar);
    wakeBars.push(bar);
  }
  group.add(wakeGroup);

  // Puffy drifting clouds
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.95,
    metalness: 0.0,
    emissive: '#e8f4ff',
    emissiveIntensity: 0.25
  });
  for (let i = 0; i < 14; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(Math.random() * 3);
    for (let j = 0; j < puffs; j++) {
      const r = 2.6 + Math.random() * 2.2;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      puff.position.set((j - puffs / 2) * 3.1, Math.random() * 1.1, (Math.random() - 0.5) * 1.8);
      puff.scale.y = 0.65;
      cloud.add(puff);
    }
    const angle = (i / 14) * Math.PI * 2;
    const dist = 55 + Math.random() * 75;
    cloud.position.set(Math.cos(angle) * dist, 28 + Math.random() * 20, Math.sin(angle) * dist);
    cloud.userData = { speed: 1.6 + Math.random() * 1.6, baseZ: cloud.position.z };
    group.add(cloud);
    clouds.push(cloud);
  }

  // Circling seagulls
  const gulls = [];
  const gullMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const gull = new THREE.Group();
    const wingGeo = new THREE.BoxGeometry(1.1, 0.06, 0.32);
    const lw = new THREE.Mesh(wingGeo, gullMat);
    lw.position.x = -0.5;
    const rw = new THREE.Mesh(wingGeo, gullMat);
    rw.position.x = 0.5;
    gull.add(lw, rw);
    gull.userData = {
      angle: (i / 6) * Math.PI * 2,
      radius: 14 + Math.random() * 16,
      height: 12 + Math.random() * 8,
      speed: 0.35 + Math.random() * 0.25,
      lw,
      rw
    };
    group.add(gull);
    gulls.push(gull);
  }

  scene.add(group);

  return {
    update(time, waveIntensity = 0, waterLevel = SHIP.BASE_WATER_Y) {
      ocean.position.y = waterLevel - 0.15;
      wakeGroup.position.y = waterLevel + 0.08;
      const amp = 0.55 + waveIntensity * 0.9;
      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const z = posAttr.getZ(i);
        const y =
          Math.sin(x * 0.08 + time * 1.3) * amp * 0.6 +
          Math.cos(z * 0.075 - time * 1.8) * amp * 0.7 +
          Math.sin((x + z) * 0.05 + time * 0.9) * amp * 0.35;
        posAttr.setY(i, baseHeights[i] + y);
      }
      posAttr.needsUpdate = true;

      // Scroll foam wake
      wakeBars.forEach((bar, i) => {
        const shift = ((time * 8 + i * 2.4) % 38.4);
        bar.position.z = shift;
        bar.scale.x = 0.8 + (shift / 38.4) * 1.3;
        bar.material.opacity = Math.max(0, 0.58 * (1 - shift / 38.4));
      });

      // Drift clouds
      for (const c of clouds) {
        c.position.z += c.userData.speed * 0.016;
        if (c.position.z > 135) c.position.z = -135;
      }

      // Circle seagulls
      for (const g of gulls) {
        g.userData.angle += g.userData.speed * 0.016;
        const a = g.userData.angle;
        g.position.set(
          Math.cos(a) * g.userData.radius,
          g.userData.height + Math.sin(time * 2 + a) * 0.6,
          Math.sin(a) * g.userData.radius * 0.9
        );
        g.rotation.y = -a;
        const flap = Math.sin(time * 7 + a * 3) * 0.45;
        g.userData.lw.rotation.z = flap;
        g.userData.rw.rotation.z = -flap;
      }
    }
  };
}
