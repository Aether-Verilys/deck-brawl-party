import * as THREE from 'three';
import { ITEM_TYPES, SHIP } from './constants.js';

export function createItemMesh(type) {
  const g = new THREE.Group();
  const spec = ITEM_TYPES[type];

  if (type === 'treasure') {
    const chestMat = new THREE.MeshStandardMaterial({
      color: 0xdba32c,
      metalness: 0.72,
      roughness: 0.28,
      emissive: 0x5c3800,
      emissiveIntensity: 0.35,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.64), chestMat);
    body.position.y = 0.26;
    body.castShadow = true;
    g.add(body);

    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 10, 1, false, 0, Math.PI), chestMat);
    lid.rotation.z = Math.PI / 2;
    lid.rotation.x = Math.PI / 2;
    lid.position.y = 0.52;
    g.add(lid);

    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.12, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x4b2f14, roughness: 0.7 })
    );
    strap.position.y = 0.48;
    g.add(strap);

    const lock = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.18, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xffe49c, metalness: 0.8 })
    );
    lock.position.set(0, 0.46, 0.39);
    g.add(lock);
  } else if (type === 'coal') {
    const coalMat = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.92, flatShading: true });
    const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), coalMat);
    r1.position.y = 0.22;
    r1.castShadow = true;
    const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), coalMat);
    r2.position.set(0.2, 0.14, 0.12);
    g.add(r1, r2);
  } else if (type === 'plank') {
    const plankMat = new THREE.MeshStandardMaterial({ color: 0xc28a52, roughness: 0.82 });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.11, 0.36), plankMat);
    p1.position.y = 0.08;
    p1.castShadow = true;
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.34), plankMat);
    p2.position.set(0.04, 0.18, 0.03);
    p2.rotation.y = 0.14;
    g.add(p1, p2);
  } else if (type === 'lantern') {
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x2c3e4c, metalness: 0.65, roughness: 0.4 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.12, 12), metalMat);
    base.position.y = 0.06;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 12), metalMat);
    cap.position.y = 0.5;
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.28, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe49c })
    );
    glass.position.y = 0.28;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 14, Math.PI), metalMat);
    handle.position.y = 0.58;
    const light = new THREE.PointLight(0xffd27a, 2.8, 12);
    light.position.y = 0.45;
    g.add(base, cap, glass, handle, light);
    g.userData.light = light;
  } else if (type === 'bucket') {
    const bucketMat = new THREE.MeshStandardMaterial({ color: 0x8aa0b0, metalness: 0.65, roughness: 0.35 });
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.52, 14), bucketMat);
    can.position.y = 0.26;
    can.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 8, 16), bucketMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.52;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.02, 6, 14, Math.PI), bucketMat);
    handle.position.y = 0.52;
    g.add(can, rim, handle);
  } else if (type === 'lifebuoy') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.14, 12, 24),
      new THREE.MeshStandardMaterial({ color: 0xd94e3f, roughness: 0.55 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.16;
    ring.castShadow = true;
    g.add(ring);
    for (let i = 0; i < 4; i++) {
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.158, 8, 6, 0.42),
        new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.5 })
      );
      stripe.rotation.x = Math.PI / 2;
      stripe.rotation.z = (i * Math.PI) / 2;
      stripe.position.y = 0.16;
      g.add(stripe);
    }
  }

  // Subtle target highlight ring beneath pickupable items
  const hl = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.58, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffe08a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
  );
  hl.rotation.x = -Math.PI / 2;
  hl.position.y = 0.07;
  hl.visible = false;
  g.add(hl);
  g.userData.highlightRing = hl;
  g.userData.spec = spec;
  return g;
}

export function createCrewMesh(colorHex, hatColor, isPlayer = false) {
  const g = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.7 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x26323c, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2cfb0, roughness: 0.75 });
  const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.65 });

  // Articulated legs
  const legGeo = new THREE.CapsuleGeometry(0.11, 0.34, 4, 8);
  const legL = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(0, 0.28, 0.13);
  legL.castShadow = true;
  const legR = legL.clone();
  legR.position.z = -0.13;
  g.add(legL, legR);

  // Coat torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.68, 12), coatMat);
  torso.position.y = 0.82;
  torso.castShadow = true;
  g.add(torso);

  // Scarf/collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.06, 8, 14), hatMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.16;
  g.add(collar);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.08, 0.36, 4, 8);
  const armL = new THREE.Mesh(armGeo, coatMat);
  armL.position.set(0, 0.86, 0.33);
  const armR = armL.clone();
  armR.position.z = -0.33;
  g.add(armL, armR);

  // Head + peaked sailor cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), skinMat);
  head.position.y = 1.38;
  head.castShadow = true;
  g.add(head);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a2228 });
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), eyeMat);
  e1.position.set(0.23, 1.41, 0.09);
  const e2 = e1.clone();
  e2.position.z = -0.09;
  g.add(e1, e2);

  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.18, 14), hatMat);
  hat.position.y = 1.62;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.32), new THREE.MeshStandardMaterial({ color: 0x1e2830 }));
  visor.position.set(0.2, 1.54, 0);
  g.add(hat, visor);

  if (isPlayer) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.54, 24),
      new THREE.MeshBasicMaterial({ color: 0xf7d58b, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    g.add(ring);
  }

  const carryAnchor = new THREE.Group();
  carryAnchor.position.set(0.45, 0.95, 0);
  g.add(carryAnchor);
  g.userData.carryAnchor = carryAnchor;

  const buoyWear = new THREE.Mesh(
    new THREE.TorusGeometry(0.44, 0.13, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xd94e3f, roughness: 0.55 })
  );
  buoyWear.rotation.x = Math.PI / 2;
  buoyWear.position.y = 0.65;
  buoyWear.visible = false;
  g.add(buoyWear);
  g.userData.buoyWear = buoyWear;
  g.userData.legL = legL;
  g.userData.legR = legR;
  g.userData.armL = armL;
  g.userData.armR = armR;

  return g;
}

export function createMonsterMesh() {
  const g = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x24161c,
    roughness: 0.78,
    metalness: 0.15,
    flatShading: true,
  });
  const spineMat = new THREE.MeshStandardMaterial({ color: 0x6b2830, roughness: 0.6 });

  // Muscular legs
  const legGeo = new THREE.CapsuleGeometry(0.18, 0.55, 6, 10);
  const legL = new THREE.Mesh(legGeo, skinMat);
  legL.position.set(-0.08, 0.45, 0.28);
  const legR = legL.clone();
  legR.position.z = -0.28;
  g.add(legL, legR);

  // Hunched broad torso
  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), skinMat);
  torso.scale.set(1.05, 1.25, 0.92);
  torso.position.set(0.05, 1.28, 0);
  torso.castShadow = true;
  g.add(torso);

  // Dorsal spine ridges
  for (let i = 0; i < 4; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 6), spineMat);
    spike.position.set(-0.45 + i * 0.12, 1.05 + i * 0.26, 0);
    spike.rotation.z = 0.85;
    g.add(spike);
  }

  // Forward-leaning horned head & jaw
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), skinMat);
  head.position.set(0.55, 1.85, 0);
  head.castShadow = true;
  g.add(head);

  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.52, 6), spineMat);
    horn.position.set(0.45, 2.25, side * 0.26);
    horn.rotation.z = -0.45;
    horn.rotation.x = side * 0.35;
    g.add(horn);
  }

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const eye1 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), eyeMat);
  eye1.position.set(0.95, 1.92, 0.18);
  const eye2 = eye1.clone();
  eye2.position.z = -0.18;
  g.add(eye1, eye2);

  const eyeLight = new THREE.PointLight(0xff3322, 2.2, 8.5);
  eyeLight.position.set(1.05, 1.9, 0);
  g.add(eyeLight);

  // Long clawed arms
  const armL = new THREE.Group();
  armL.position.set(0.25, 1.45, 0.65);
  const forearmL = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.9, 5, 8), skinMat);
  forearmL.rotation.z = -0.9;
  forearmL.position.set(0.35, -0.25, 0);
  armL.add(forearmL);
  const clawL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 5), spineMat);
  clawL.rotation.z = -1.2;
  clawL.position.set(0.82, -0.5, 0);
  armL.add(clawL);

  const armR = armL.clone();
  armR.position.z = -0.65;
  g.add(armL, armR);

  g.userData.eyeLight = eyeLight;
  g.userData.armL = armL;
  g.userData.armR = armR;
  g.userData.legL = legL;
  g.userData.legR = legR;

  return g;
}

export class SoundRingPool {
  constructor(parent) {
    this.parent = parent;
    this.rings = [];
  }

  emit(x, y, z, colorHex = 0xf7d58b, maxRadius = 7.5) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.5, 28),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y + 0.14, z);
    this.parent.add(mesh);
    this.rings.push({ mesh, age: 0, life: 0.9, maxRadius });
  }

  update(dt) {
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.life) {
        this.parent.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.life;
      const sc = 1 + t * r.maxRadius;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = (1 - t) * 0.85;
    }
  }

  clear() {
    for (const r of this.rings) {
      this.parent.remove(r.mesh);
    }
    this.rings = [];
  }
}

export function createFirstPersonRig() {
  const root = new THREE.Group();

  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x286f91, roughness: 0.72 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0xe6b249, roughness: 0.45, metalness: 0.4 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1cca9, roughness: 0.78 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x25323c, roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.7 });

  const makeArm = (side) => {
    const arm = new THREE.Group();
    // Forearm sleeve
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 0.48, 12), sleeveMat);
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.set(0, 0, 0.12);
    arm.add(sleeve);

    // Brass-trimmed wrist cuff
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.074, 0.055, 12), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0, -0.11);
    arm.add(cuff);

    // Palm
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.13), skinMat);
    palm.position.set(0, -0.005, -0.2);
    arm.add(palm);

    // Curled fingers + thumb
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.065, 0.08), skinMat);
    fingers.position.set(0, -0.025, -0.29);
    fingers.rotation.x = 0.45;
    arm.add(fingers);

    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.085), skinMat);
    thumb.position.set(-side * 0.068, 0.02, -0.21);
    thumb.rotation.y = side * 0.45;
    arm.add(thumb);

    arm.position.set(side * 0.34, -0.34, -0.42);
    return arm;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  root.add(leftArm, rightArm);

  // Held item mount attached relative to right hand / center cradle
  const itemMount = new THREE.Group();
  itemMount.position.set(0.32, -0.24, -0.74);
  root.add(itemMount);

  // First-person kick leg + boot (hidden except during K kick!)
  const kickLeg = new THREE.Group();
  const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.65, 10), pantsMat);
  shin.rotation.x = Math.PI / 2;
  shin.position.set(0, 0, -0.2);
  const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.34), bootMat);
  boot.position.set(0, 0.02, -0.58);
  kickLeg.add(shin, boot);
  kickLeg.position.set(0.16, -0.68, -0.35);
  kickLeg.visible = false;
  root.add(kickLeg);

  return { root, leftArm, rightArm, itemMount, kickLeg };
}

export function clampToDeck(x, z, deck) {
  const minX = SHIP.STERN_X + 0.65;
  const maxX = SHIP.BOW_X - 0.65;
  const minZ = SHIP.WALL_BACK_Z + 0.65;
  const maxZ = SHIP.FRONT_WALL_Z - 0.65;
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    z: Math.max(minZ, Math.min(maxZ, z)),
    y: deck === 'upper' ? SHIP.UPPER_Y : SHIP.LOWER_Y,
  };
}
