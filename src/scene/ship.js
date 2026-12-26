import * as THREE from 'three';
import { SHIP, getShipHalfWidthAtZ } from '../../shared/constants.js';

function createWoodDeckTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d49a5d';
  ctx.fillRect(0, 0, 256, 256);

  const plankH = 32;
  for (let i = 0; i < 8; i++) {
    const shade = (i % 2 === 0 ? 6 : -6) + (Math.random() * 8 - 4);
    ctx.fillStyle = `rgb(${212 + shade}, ${154 + shade}, ${94 + shade})`;
    ctx.fillRect(0, i * plankH, 256, plankH - 2);
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(0, (i + 1) * plankH - 2, 256, 2);
    const seamX = ((i * 73) % 200) + 28;
    ctx.fillRect(seamX, i * plankH, 2, plankH);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHazardStripeTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#e63946';
  for (let i = -64; i < 128; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 16, 0);
    ctx.lineTo(i - 16, 64);
    ctx.lineTo(i - 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildShipShape(margin = 0) {
  const shape = new THREE.Shape();
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const z = SHIP.MAX_Z - (i / steps) * (SHIP.MAX_Z - SHIP.MIN_Z);
    const hw = getShipHalfWidthAtZ(z) + margin;
    if (i === 0) shape.moveTo(hw, -z);
    else shape.lineTo(hw, -z);
  }
  for (let i = steps; i >= 0; i--) {
    const z = SHIP.MAX_Z - (i / steps) * (SHIP.MAX_Z - SHIP.MIN_Z);
    const hw = getShipHalfWidthAtZ(z) + margin;
    shape.lineTo(-hw, -z);
  }
  shape.closePath();
  return shape;
}

export function createCruiseShip(scene) {
  const shipGroup = new THREE.Group();

  const woodTex = createWoodDeckTexture();
  const hazardTex = createHazardStripeTexture();
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
  const navyMat = new THREE.MeshStandardMaterial({ color: '#1d3557', roughness: 0.4 });
  const glassRailMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    emissive: '#38bdf8',
    emissiveIntensity: 0.12,
    transparent: true,
    opacity: 0.42,
    roughness: 0.1
  });

  // === HULL (extruded boat silhouette, kept cleanly below deck y=0) ===
  const hullShape = buildShipShape(0.32);
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 4.1,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.25,
    bevelSegments: 2
  });
  hullGeo.rotateX(-Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, whiteMat);
  hull.position.y = -4.65;
  hull.castShadow = true;
  hull.receiveShadow = true;
  shipGroup.add(hull);

  // Navy & Coral accent waterline stripes
  const stripeShape = buildShipShape(0.4);
  const stripeGeo = new THREE.ExtrudeGeometry(stripeShape, { depth: 0.72, bevelEnabled: false });
  stripeGeo.rotateX(-Math.PI / 2);
  const navyStripe = new THREE.Mesh(stripeGeo, navyMat);
  navyStripe.position.y = -2.25;
  shipGroup.add(navyStripe);

  const coralStripe = new THREE.Mesh(
    stripeGeo,
    new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.4 })
  );
  coralStripe.scale.y = 0.55;
  coralStripe.position.y = -1.35;
  shipGroup.add(coralStripe);

  // === TIER 1: MAIN WOODEN DECK ===
  const deckShape = buildShipShape(0);
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.22, bevelEnabled: false });
  deckGeo.rotateX(-Math.PI / 2);
  const deckMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.75 });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = -0.22;
  deck.receiveShadow = true;
  shipGroup.add(deck);

  // Central swimming pool & rubber duck
  const p = SHIP.POOL;
  const poolW = p.maxX - p.minX;
  const poolL = p.maxZ - p.minZ;
  const poolCx = (p.minX + p.maxX) / 2;
  const poolCz = (p.minZ + p.maxZ) / 2;

  const poolBorder = new THREE.Mesh(
    new THREE.BoxGeometry(poolW + 0.65, 0.12, poolL + 0.65),
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35 })
  );
  poolBorder.position.set(poolCx, 0.02, poolCz);
  poolBorder.receiveShadow = true;
  shipGroup.add(poolBorder);

  const poolWater = new THREE.Mesh(
    new THREE.BoxGeometry(poolW, 0.14, poolL),
    new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#0891b2',
      emissiveIntensity: 0.35,
      roughness: 0.12,
      transparent: true,
      opacity: 0.88
    })
  );
  poolWater.position.set(poolCx, 0.04, poolCz);
  shipGroup.add(poolWater);

  // Cute inflatable rubber duck floating in the pool
  const duck = new THREE.Group();
  const duckBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.3 })
  );
  duckBody.scale.set(1.1, 0.75, 1.3);
  const duckHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.3 })
  );
  duckHead.position.set(0, 0.42, 0.3);
  const beak = new THREE.Mesh(
    new THREE.ConeGeometry(0.12, 0.28, 8),
    new THREE.MeshStandardMaterial({ color: '#fb8500', roughness: 0.4 })
  );
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.38, 0.6);
  duck.add(duckBody, duckHead, beak);
  duck.position.set(poolCx + 1.1, 0.18, poolCz - 0.8);
  shipGroup.add(duck);

  // === TIER 2 & TIER 3 ELEVATED DECKS ===
  for (const pl of SHIP.PLATFORMS) {
    const w = pl.maxX - pl.minX;
    const l = pl.maxZ - pl.minZ;
    const cx = (pl.minX + pl.maxX) / 2;
    const cz = (pl.minZ + pl.maxZ) / 2;

    const topMat = pl.color === '#d49a5d'
      ? new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72 })
      : new THREE.MeshStandardMaterial({ color: pl.color, roughness: 0.42 });

    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, pl.thickness, l), topMat);
    slab.position.set(cx, pl.y - pl.thickness / 2, cz);
    slab.castShadow = true;
    slab.receiveShadow = true;
    shipGroup.add(slab);

    // Colorful perimeter trim band so players immediately read each vertical tier!
    const trimMat = new THREE.MeshStandardMaterial({ color: pl.trim || '#1d3557', roughness: 0.38 });
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.16, l + 0.16), trimMat);
    trim.position.set(cx, pl.y - pl.thickness - 0.02, cz);
    shipGroup.add(trim);

    // Support columns underneath Tier 2 decks (skip roof which sits on cabin)
    if (pl.id === 't2_bow' || pl.id === 't2_stern') {
      const colH = pl.y - pl.thickness;
      [
        [pl.minX + 0.6, pl.minZ + 0.6],
        [pl.maxX - 0.6, pl.minZ + 0.6],
        [pl.minX + 0.6, pl.maxZ - 0.6],
        [pl.maxX - 0.6, pl.maxZ - 0.6]
      ].forEach(([px, pz]) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, colH, 10), whiteMat);
        col.position.set(px, colH / 2, pz);
        col.castShadow = true;
        shipGroup.add(col);
      });

      // Decorative translucent glass balcony accents along outer side edges
      const sideH = 0.72;
      const gL = new THREE.Mesh(new THREE.BoxGeometry(0.08, sideH, l * 0.45), glassRailMat);
      gL.position.set(pl.minX + 0.1, pl.y + sideH / 2, cz);
      const gR = gL.clone();
      gR.position.x = pl.maxX - 0.1;
      shipGroup.add(gL, gR);
    }

    // Sleek glowing suspension trim along Sky Bridge sides (purely visual — still knockable off the side!)
    if (pl.id === 't3_skybridge') {
      const railGlow = new THREE.MeshStandardMaterial({
        color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.4, roughness: 0.2
      });
      [-w / 2 + 0.08, w / 2 - 0.08].forEach((ox) => {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, l), railGlow);
        strip.position.set(ox, pl.y + 0.07, cz);
        shipGroup.add(strip);
      });
      // Two tall white portal arches framing the sky bridge over the pool
      [-2.2, 2.2].forEach((az) => {
        const archP1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.2, 8), whiteMat);
        archP1.position.set(-w / 2, pl.y + 1.1, az);
        const archP2 = archP1.clone();
        archP2.position.x = w / 2;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.16, 0.16), railGlow);
        bar.position.set(0, pl.y + 2.2, az);
        shipGroup.add(archP1, archP2, bar);
      });
    }
  }

  // === WALKABLE RAMPS / STAIRCASES CONNECTING TIERS ===
  const rampMat = new THREE.MeshStandardMaterial({ color: '#c8874b', roughness: 0.72 });
  const rampRailMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 });
  for (const r of SHIP.RAMPS) {
    const w = r.maxX - r.minX;
    const dz = r.maxZ - r.minZ;
    const dy = r.yAtMax - r.yAtMin;
    const len = Math.hypot(dz, dy);
    const angle = Math.atan2(dy, dz); // slope around X axis
    const cx = (r.minX + r.maxX) / 2;
    const cy = (r.yAtMin + r.yAtMax) / 2;
    const cz = (r.minZ + r.maxZ) / 2;

    const rGroup = new THREE.Group();
    rGroup.position.set(cx, cy, cz);
    rGroup.rotation.x = -angle;

    const plank = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, len), rampMat);
    plank.position.y = -0.11;
    plank.castShadow = true;
    plank.receiveShadow = true;
    rGroup.add(plank);

    // Side stringer curbs for crisp visual readability
    [-w / 2 + 0.08, w / 2 - 0.08].forEach((ox) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, len), rampRailMat);
      curb.position.set(ox, 0.06, 0);
      rGroup.add(curb);
    });

    shipGroup.add(rGroup);
  }

  // === BOUNCY INFLATABLE JUMP PADS ===
  const jumpPadMeshes = [];
  const jpBaseMat = new THREE.MeshStandardMaterial({
    color: '#06b6d4', emissive: '#0891b2', emissiveIntensity: 0.45, roughness: 0.25
  });
  const jpRingMat = new THREE.MeshStandardMaterial({
    color: '#ffd166', emissive: '#f59e0b', emissiveIntensity: 0.35, roughness: 0.3
  });
  for (const jp of SHIP.JUMP_PADS) {
    const pad = new THREE.Group();
    pad.position.set(jp.x, jp.y, jp.z);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(jp.r, jp.r * 1.08, 0.22, 18), jpBaseMat);
    disc.position.y = 0.11;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(jp.r * 0.72, 0.11, 8, 18), jpRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.24;
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.45, 6), whiteMat);
    arrow.position.y = 0.65;

    pad.add(disc, ring, arrow);
    pad.userData = { arrow, baseY: jp.y };
    shipGroup.add(pad);
    jumpPadMeshes.push(pad);
  }

  // === BRIDGE / WHEELHOUSE (bow, flat walkable roof at y = 5.0!) ===
  const b = SHIP.BRIDGE;
  const bW = b.maxX - b.minX;
  const bL = b.maxZ - b.minZ;
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(0, 0, (b.minZ + b.maxZ) / 2);

  const cabinBody = new THREE.Mesh(
    new THREE.BoxGeometry(bW, b.topY - 0.15, bL),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 })
  );
  cabinBody.position.y = (b.topY - 0.15) / 2;
  cabinBody.castShadow = true;
  cabinBody.receiveShadow = true;
  bridgeGroup.add(cabinBody);

  // Panoramic tinted bridge windows wrapping cabin
  const winMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.3,
    roughness: 0.12,
    metalness: 0.5
  });
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.08, 0.85, bL * 0.78), winMat);
  winBand.position.y = 3.9;
  bridgeGroup.add(winBand);

  // Tall radar mast at bow edge (out of player walking way)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.8, 8), whiteMat);
  mast.position.set(0, b.topY + 1.4, -bL * 0.38);
  bridgeGroup.add(mast);
  const radar = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.18, 0.3),
    new THREE.MeshStandardMaterial({ color: '#e63946' })
  );
  radar.position.set(0, b.topY + 2.8, -bL * 0.38);
  bridgeGroup.add(radar);

  shipGroup.add(bridgeGroup);

  // === DUAL STRIPED SMOKESTACKS (flanking bridge, rising high above Tier 3!) ===
  const smokePuffs = [];
  const smokeMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    transparent: true,
    opacity: 0.72,
    roughness: 1
  });

  SHIP.PILLARS.filter(pil => pil.kind === 'funnel').forEach((pil) => {
    const fGroup = new THREE.Group();
    fGroup.position.set(pil.x, 0, pil.z);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(pil.r, pil.r * 1.06, 2.8, 18), whiteMat);
    base.position.y = 1.4;
    base.castShadow = true;
    fGroup.add(base);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(pil.r * 0.84, pil.r * 0.96, 5.4, 18),
      new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.4 })
    );
    body.position.y = 5.4;
    body.castShadow = true;
    fGroup.add(body);

    const whiteRing = new THREE.Mesh(
      new THREE.CylinderGeometry(pil.r * 0.9, pil.r * 0.92, 1.05, 18),
      whiteMat
    );
    whiteRing.position.y = 5.8;
    fGroup.add(whiteRing);

    const topRim = new THREE.Mesh(new THREE.CylinderGeometry(pil.r * 0.86, pil.r * 0.86, 0.75, 18), navyMat);
    topRim.position.y = 8.4;
    fGroup.add(topRim);

    shipGroup.add(fGroup);

    for (let i = 0; i < 5; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), smokeMat.clone());
      puff.position.set(pil.x, 9.2 + i * 1.2, pil.z + i * 0.8);
      puff.userData = { originX: pil.x, originZ: pil.z, phase: i * 0.2 };
      shipGroup.add(puff);
      smokePuffs.push(puff);
    }
  });

  // === BEACH UMBRELLAS (across Tier 1 & Tier 2!) ===
  const umbrellaColors = ['#ff5a5f', '#2ec4b6', '#ffbe0b', '#f15bb5'];
  SHIP.PILLARS.filter(pil => pil.kind === 'umbrella').forEach((pil, idx) => {
    const baseY = pil.y ?? 0;
    const uGroup = new THREE.Group();
    uGroup.position.set(pil.x, baseY, pil.z);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.8, 8), whiteMat);
    pole.position.y = 1.4;
    pole.castShadow = true;
    uGroup.add(pole);

    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.46, 0.12, 12), whiteMat);
    table.position.y = 0.78;
    uGroup.add(table);

    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.55, 0.58, 8),
      new THREE.MeshStandardMaterial({ color: umbrellaColors[idx % umbrellaColors.length], roughness: 0.6 })
    );
    canopy.position.y = 2.85;
    canopy.castShadow = true;
    uGroup.add(canopy);

    shipGroup.add(uGroup);
  });

  // === PROTECTIVE RAILINGS & HAZARD GAPS (Tier 1) ===
  const redRingMat = new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.4 });

  for (const r of SHIP.RAILINGS) {
    const len = Math.abs(r.to - r.from);
    const mid = (r.from + r.to) / 2;
    const isX = r.side === 'x';

    const topBar = new THREE.Mesh(
      new THREE.BoxGeometry(isX ? 0.16 : len, 0.14, isX ? len : 0.16),
      whiteMat
    );
    topBar.position.set(isX ? r.coord : mid, 1.05, isX ? mid : r.coord);
    topBar.castShadow = true;
    shipGroup.add(topBar);

    const midBar = topBar.clone();
    midBar.position.y = 0.55;
    shipGroup.add(midBar);

    const posts = Math.max(2, Math.round(len / 2.2) + 1);
    for (let i = 0; i < posts; i++) {
      const t = posts === 1 ? 0.5 : i / (posts - 1);
      const v = r.from + t * (r.to - r.from);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6), whiteMat);
      post.position.set(isX ? r.coord : v, 0.55, isX ? v : r.coord);
      shipGroup.add(post);
    }

    if (isX && len > 3.0) {
      const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 8, 16), redRingMat);
      buoy.rotation.y = Math.PI / 2;
      buoy.position.set(r.coord + (r.coord < 0 ? -0.18 : 0.18), 0.7, mid);
      shipGroup.add(buoy);
    }
  }

  // Painted yellow-red hazard stripes along open knockout gaps!
  const hazardMat = new THREE.MeshBasicMaterial({ map: hazardTex });
  const gapZones = [
    { x: -7.5, z: -3.9, w: 0.52, l: 4.1 },
    { x: -7.5, z: 3.9, w: 0.52, l: 4.5 },
    { x: -7.5, z: 12.6, w: 0.52, l: 3.8 },
    { x: 7.5, z: -3.9, w: 0.52, l: 4.1 },
    { x: 7.5, z: 3.9, w: 0.52, l: 4.5 },
    { x: 7.5, z: 12.6, w: 0.52, l: 3.8 },
    { x: 0, z: 15.88, w: 7.1, l: 0.52 }
  ];
  for (const g of gapZones) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(g.w, 0.08, g.l), hazardMat);
    strip.position.set(g.x, 0.04, g.z);
    shipGroup.add(strip);
  }

  // Hull portholes along both sides
  const portGeo = new THREE.CircleGeometry(0.42, 12);
  const portMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  for (let z = -8; z <= 12; z += 3.3) {
    const pL = new THREE.Mesh(portGeo, portMat);
    pL.position.set(-8.12, -0.75, z);
    pL.rotation.y = -Math.PI / 2;
    const pR = new THREE.Mesh(portGeo, portMat);
    pR.position.set(8.12, -0.75, z);
    pR.rotation.y = Math.PI / 2;
    shipGroup.add(pL, pR);
  }

  // Festive string lights draped between Tier 2 bow and stern decks
  const lightColors = ['#ffd166', '#ff5a5f', '#4cc9f0', '#80ed99', '#f15bb5'];
  for (let side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const z = -5.2 + t * 14.0;
      const sag = Math.sin(t * Math.PI) * 1.1;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 8),
        new THREE.MeshBasicMaterial({ color: lightColors[i % lightColors.length] })
      );
      bulb.position.set(side * 6.4, 5.2 - sag, z);
      shipGroup.add(bulb);
    }
  }

  scene.add(shipGroup);

  return {
    group: shipGroup,
    update(time, shipRoll = 0, shipPitch = 0) {
      shipGroup.rotation.z = -shipRoll;
      shipGroup.rotation.x = shipPitch;
      shipGroup.position.y = Math.sin(time * 1.1) * 0.14;

      // Spin radar
      radar.rotation.y = time * 2.2;

      // Bob duck in pool
      duck.position.y = 0.16 + Math.sin(time * 2.4) * 0.05;
      duck.rotation.y = Math.sin(time * 0.7) * 0.4;

      // Animate bouncing jump pad arrows
      for (const pad of jumpPadMeshes) {
        pad.userData.arrow.position.y = 0.68 + Math.sin(time * 5.0) * 0.18;
        pad.userData.arrow.rotation.y = time * 2.4;
      }

      // Animate funnel smoke puffs
      for (const puff of smokePuffs) {
        const t = ((time * 0.45 + puff.userData.phase) % 1);
        puff.position.set(
          puff.userData.originX + Math.sin(time * 1.6 + puff.userData.phase * 10) * 0.35,
          9.0 + t * 5.2,
          puff.userData.originZ + t * 4.5
        );
        const s = 0.55 + t * 1.45;
        puff.scale.setScalar(s);
        puff.material.opacity = Math.max(0, 0.7 * (1 - t));
      }
    }
  };
}
