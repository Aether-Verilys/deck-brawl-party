import * as THREE from 'three';
import { SHIP, BOARDING_LADDERS, HULL_CELLS, getShipHalfWidthAtZ } from '../../shared/constants.js';

function createWoodDeckTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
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
  tex.repeat.set(5, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLowerDeckTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 60, 60);
  ctx.strokeRect(66, 2, 60, 60);
  ctx.strokeRect(2, 66, 60, 60);
  ctx.strokeRect(66, 66, 60, 60);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHazardStripeTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#e63946';
  for (let i = -64; i < 128; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0); ctx.lineTo(i + 16, 0); ctx.lineTo(i - 16, 64); ctx.lineTo(i - 32, 64);
    ctx.closePath(); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildShipShape(margin = 0, includeHoles = false) {
  const shape = new THREE.Shape();
  const steps = 32;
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

  // Punch REAL stairwell & hatch holes right through the Main Deck so players see down into Tier 0!
  if (includeHoles) {
    for (const h of SHIP.FLOOR_HOLES) {
      const hole = new THREE.Path();
      // ExtrudeGeometry rotated -PI/2 maps shape Y to -Z!
      hole.moveTo(h.minX, -h.maxZ);
      hole.lineTo(h.maxX, -h.maxZ);
      hole.lineTo(h.maxX, -h.minZ);
      hole.lineTo(h.minX, -h.minZ);
      hole.closePath();
      shape.holes.push(hole);
    }
  }
  return shape;
}

export function createCruiseShip(scene) {
  const shipGroup = new THREE.Group();

  const woodTex = createWoodDeckTexture();
  const lowerTex = createLowerDeckTexture();
  const hazardTex = createHazardStripeTexture();

  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
  const navyMat = new THREE.MeshStandardMaterial({ color: '#1d3557', roughness: 0.4 });
  const glassRailMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd', emissive: '#38bdf8', emissiveIntensity: 0.14,
    transparent: true, opacity: 0.42, roughness: 0.1
  });

  // Materials that smoothly fade translucent when the player goes DOWN into Tier 0 Lower Deck!
  const cutawayMats = [];

  // === LOWER HULL BASE (sits cleanly BELOW Tier 0 Lower Deck at y = -3.4!) ===
  const hullShape = buildShipShape(0.35, false);
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 2.8,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.25,
    bevelSegments: 2
  });
  hullGeo.rotateX(-Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, whiteMat);
  hull.position.y = -6.75; // Top sits around -3.70, safely under Tier 0 (-3.4)!
  hull.castShadow = true;
  hull.receiveShadow = true;
  shipGroup.add(hull);

  // Navy & Coral accent waterline stripes wrapping lower hull
  const stripeShape = buildShipShape(0.42, false);
  const stripeGeo = new THREE.ExtrudeGeometry(stripeShape, { depth: 0.85, bevelEnabled: false });
  stripeGeo.rotateX(-Math.PI / 2);
  const navyStripe = new THREE.Mesh(stripeGeo, navyMat);
  navyStripe.position.y = -5.4;
  shipGroup.add(navyStripe);

  const coralStripe = new THREE.Mesh(
    stripeGeo,
    new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.4 })
  );
  coralStripe.scale.y = 0.55;
  coralStripe.position.y = -4.35;
  shipGroup.add(coralStripe);

  // === TIER 0: LOWER DECK (ENGINE ROOM & CARGO BAY BELOW MAIN DECK!) ===
  const ld = SHIP.LOWER_DECK;
  const ldW = ld.maxX - ld.minX;
  const ldL = ld.maxZ - ld.minZ;
  const ldFloor = new THREE.Mesh(
    new THREE.BoxGeometry(ldW, ld.thickness, ldL),
    new THREE.MeshStandardMaterial({ map: lowerTex, roughness: 0.65 })
  );
  ldFloor.position.set(0, ld.y - ld.thickness / 2, (ld.minZ + ld.maxZ) / 2);
  ldFloor.receiveShadow = true;
  shipGroup.add(ldFloor);

  // Painted yellow safety stripe around Tier 0 perimeter
  const ldTrim = new THREE.Mesh(
    new THREE.BoxGeometry(ldW + 0.14, 0.14, ldL + 0.14),
    new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.5 })
  );
  ldTrim.position.set(0, ld.y - ld.thickness - 0.02, (ld.minZ + ld.maxZ) / 2);
  shipGroup.add(ldTrim);

  // Warm interior bulkhead lights down in Tier 0 so it looks inviting & super readable!
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
  [-11, -3, 6, 15].forEach((z) => {
    const l1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), bulbMat);
    l1.position.set(-8.6, -0.8, z);
    const l2 = l1.clone();
    l2.position.x = 8.6;
    shipGroup.add(l1, l2);
  });

  // 2 glowing cyan Engine Turbine Cores in Lower Deck!
  const engineRings = [];
  SHIP.PILLARS.filter(pil => pil.kind === 'engine').forEach((pil) => {
    const eg = new THREE.Group();
    eg.position.set(pil.x, pil.y, pil.z);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(pil.r * 0.72, pil.r * 0.85, pil.h, 16),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.3 })
    );
    core.position.y = pil.h / 2;
    eg.add(core);
    const glow = new THREE.Mesh(
      new THREE.TorusGeometry(pil.r * 0.92, 0.14, 8, 20),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 0.9 })
    );
    glow.rotation.x = Math.PI / 2;
    glow.position.y = 1.5;
    eg.add(glow);
    engineRings.push(glow);
    shipGroup.add(eg);
  });

  // Sturdy structural hull pillars connecting Lower Deck (-3.4) up to Main Deck (0.0)
  [
    [-10.2, -14.5], [10.2, -14.5],
    [-10.2, -7.8],  [10.2, -7.8],
    [-10.2, 5.4],   [10.2, 5.4],
    [-10.2, 18.8],  [10.2, 18.8]
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.4, 0.65), whiteMat);
    p.position.set(px, -1.7, pz);
    p.castShadow = true;
    shipGroup.add(p);
  });

  // === TIER 1: GRAND MAIN DECK (with real physical stairwell holes!) ===
  const deckShape = buildShipShape(0, true);
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.28, bevelEnabled: false });
  deckGeo.rotateX(-Math.PI / 2);
  const deckMat = new THREE.MeshStandardMaterial({
    map: woodTex, roughness: 0.75, transparent: true, opacity: 1.0
  });
  cutawayMats.push(deckMat);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = -0.28;
  deck.receiveShadow = true;
  shipGroup.add(deck);

  // Glowing safety curb outlining each floor hole so players immediately spot the stairs DOWN to Tier 0!
  const hatchTrimMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
  for (const h of SHIP.FLOOR_HOLES) {
    const hw = h.maxX - h.minX;
    const hl = h.maxZ - h.minZ;
    const hcx = (h.minX + h.maxX) / 2;
    const hcz = (h.minZ + h.maxZ) / 2;
    const edges = [
      { x: hcx, z: h.minZ, w: hw + 0.25, l: 0.2 },
      { x: hcx, z: h.maxZ, w: hw + 0.25, l: 0.2 },
      { x: h.minX, z: hcz, w: 0.2, l: hl + 0.25 },
      { x: h.maxX, z: hcz, w: 0.2, l: hl + 0.25 }
    ];
    for (const e of edges) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(e.w, 0.14, e.l), hatchTrimMat);
      curb.position.set(e.x, 0.05, e.z);
      shipGroup.add(curb);
    }
  }

  // Central Swimming Pool & Rubber Duck
  const p = SHIP.POOL;
  const poolW = p.maxX - p.minX;
  const poolL = p.maxZ - p.minZ;
  const poolCx = (p.minX + p.maxX) / 2;
  const poolCz = (p.minZ + p.maxZ) / 2;

  const poolBorderMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35, transparent: true, opacity: 1.0 });
  cutawayMats.push(poolBorderMat);
  const poolBorder = new THREE.Mesh(new THREE.BoxGeometry(poolW + 0.7, 0.12, poolL + 0.7), poolBorderMat);
  poolBorder.position.set(poolCx, 0.02, poolCz);
  poolBorder.receiveShadow = true;
  shipGroup.add(poolBorder);

  const poolWaterMat = new THREE.MeshStandardMaterial({
    color: '#22d3ee', emissive: '#0891b2', emissiveIntensity: 0.35,
    roughness: 0.12, transparent: true, opacity: 0.86
  });
  const poolWater = new THREE.Mesh(new THREE.BoxGeometry(poolW, 0.14, poolL), poolWaterMat);
  poolWater.position.set(poolCx, 0.04, poolCz);
  shipGroup.add(poolWater);

  const duck = new THREE.Group();
  const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.3 }));
  duckBody.scale.set(1.1, 0.75, 1.3);
  const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.3 }));
  duckHead.position.set(0, 0.48, 0.34);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 8), new THREE.MeshStandardMaterial({ color: '#fb8500', roughness: 0.4 }));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.44, 0.68);
  duck.add(duckBody, duckHead, beak);
  duck.position.set(poolCx + 1.4, 0.2, poolCz - 0.9);
  shipGroup.add(duck);

  // === TIER 2 & TIER 3 ELEVATED DECKS ===
  for (const pl of SHIP.PLATFORMS) {
    const w = pl.maxX - pl.minX;
    const l = pl.maxZ - pl.minZ;
    const cx = (pl.minX + pl.maxX) / 2;
    const cz = (pl.minZ + pl.maxZ) / 2;

    const topMat = pl.color === '#d49a5d'
      ? new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72, transparent: true, opacity: 1.0 })
      : new THREE.MeshStandardMaterial({ color: pl.color, roughness: 0.42, transparent: true, opacity: 1.0 });
    cutawayMats.push(topMat);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, pl.thickness, l), topMat);
    slab.position.set(cx, pl.y - pl.thickness / 2, cz);
    slab.castShadow = true;
    slab.receiveShadow = true;
    shipGroup.add(slab);

    const trimMat = new THREE.MeshStandardMaterial({ color: pl.trim || '#1d3557', roughness: 0.38, transparent: true, opacity: 1.0 });
    cutawayMats.push(trimMat);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.16, l + 0.16), trimMat);
    trim.position.set(cx, pl.y - pl.thickness - 0.02, cz);
    shipGroup.add(trim);

    if (pl.id === 't2_bow' || pl.id === 't2_stern') {
      const colH = pl.y - pl.thickness;
      [
        [pl.minX + 0.7, pl.minZ + 0.7],
        [pl.maxX - 0.7, pl.minZ + 0.7],
        [pl.minX + 0.7, pl.maxZ - 0.7],
        [pl.maxX - 0.7, pl.maxZ - 0.7]
      ].forEach(([px, pz]) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, colH, 10), whiteMat);
        col.position.set(px, colH / 2, pz);
        col.castShadow = true;
        shipGroup.add(col);
      });

      const sideH = 0.78;
      const gL = new THREE.Mesh(new THREE.BoxGeometry(0.1, sideH, l * 0.48), glassRailMat);
      gL.position.set(pl.minX + 0.1, pl.y + sideH / 2, cz);
      const gR = gL.clone();
      gR.position.x = pl.maxX - 0.1;
      shipGroup.add(gL, gR);
    }

    if (pl.id === 't3_skybridge') {
      const railGlow = new THREE.MeshStandardMaterial({
        color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.42, roughness: 0.2
      });
      [-w / 2 + 0.09, w / 2 - 0.09].forEach((ox) => {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, l), railGlow);
        strip.position.set(ox, pl.y + 0.08, cz);
        shipGroup.add(strip);
      });
      [-4.2, 4.2].forEach((az) => {
        const archP1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.5, 8), whiteMat);
        archP1.position.set(-w / 2, pl.y + 1.25, az);
        const archP2 = archP1.clone();
        archP2.position.x = w / 2;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.18, 0.18), railGlow);
        bar.position.set(0, pl.y + 2.5, az);
        shipGroup.add(archP1, archP2, bar);
      });
    }
  }

  // === ALL 10 WALKABLE RAMPS (Tier 0 <-> 1 <-> 2 <-> 3!) ===
  const rampMat = new THREE.MeshStandardMaterial({ color: '#c8874b', roughness: 0.72 });
  const rampLowerMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.6 });
  for (const r of SHIP.RAMPS) {
    const w = r.maxX - r.minX;
    const dz = r.maxZ - r.minZ;
    const dy = r.yAtMax - r.yAtMin;
    const len = Math.hypot(dz, dy);
    const angle = Math.atan2(dy, dz);
    const cx = (r.minX + r.maxX) / 2;
    const cy = (r.yAtMin + r.yAtMax) / 2;
    const cz = (r.minZ + r.maxZ) / 2;

    const rGroup = new THREE.Group();
    rGroup.position.set(cx, cy, cz);
    rGroup.rotation.x = -angle;

    const isLowerRamp = r.yAtMin < 0 || r.yAtMax < 0;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, len), isLowerRamp ? rampLowerMat : rampMat);
    plank.position.y = -0.12;
    plank.castShadow = true;
    plank.receiveShadow = true;
    rGroup.add(plank);

    [-w / 2 + 0.09, w / 2 - 0.09].forEach((ox) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, len), isLowerRamp ? hatchTrimMat : whiteMat);
      curb.position.set(ox, 0.06, 0);
      rGroup.add(curb);
    });
    shipGroup.add(rGroup);
  }

  // === BOUNCY JUMP PADS ===
  const jumpPadMeshes = [];
  const jpBaseMat = new THREE.MeshStandardMaterial({ color: '#06b6d4', emissive: '#0891b2', emissiveIntensity: 0.5, roughness: 0.25 });
  const jpRingMat = new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#f59e0b', emissiveIntensity: 0.4, roughness: 0.3 });
  for (const jp of SHIP.JUMP_PADS) {
    const pad = new THREE.Group();
    pad.position.set(jp.x, jp.y, jp.z);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(jp.r, jp.r * 1.08, 0.22, 18), jpBaseMat);
    disc.position.y = 0.11;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(jp.r * 0.72, 0.12, 8, 18), jpRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.24;
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 6), whiteMat);
    arrow.position.y = 0.72;
    pad.add(disc, ring, arrow);
    pad.userData = { arrow };
    shipGroup.add(pad);
    jumpPadMeshes.push(pad);
  }

  // === WHEELHOUSE / BRIDGE ===
  const b = SHIP.BRIDGE;
  const bW = b.maxX - b.minX;
  const bL = b.maxZ - b.minZ;
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(0, 0, (b.minZ + b.maxZ) / 2);

  const cabinBody = new THREE.Mesh(new THREE.BoxGeometry(bW, b.topY - 0.15, bL), whiteMat);
  cabinBody.position.y = (b.topY - 0.15) / 2;
  cabinBody.castShadow = true;
  cabinBody.receiveShadow = true;
  bridgeGroup.add(cabinBody);

  const winMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.3, roughness: 0.12, metalness: 0.5
  });
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.08, 0.95, bL * 0.78), winMat);
  winBand.position.y = 4.4;
  bridgeGroup.add(winBand);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.2, 8), whiteMat);
  mast.position.set(0, b.topY + 1.6, -bL * 0.38);
  bridgeGroup.add(mast);
  const radar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 0.34), new THREE.MeshStandardMaterial({ color: '#e63946' }));
  radar.position.set(0, b.topY + 3.2, -bL * 0.38);
  bridgeGroup.add(radar);
  shipGroup.add(bridgeGroup);

  // === DUAL TALL STRIPED FUNNELS ===
  const smokePuffs = [];
  const smokeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', transparent: true, opacity: 0.72, roughness: 1 });
  SHIP.PILLARS.filter(pil => pil.kind === 'funnel').forEach((pil) => {
    const fGroup = new THREE.Group();
    fGroup.position.set(pil.x, 0, pil.z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(pil.r, pil.r * 1.06, 3.2, 18), whiteMat);
    base.position.y = 1.6;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(pil.r * 0.84, pil.r * 0.96, 6.8, 18), new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.4 }));
    body.position.y = 6.4;
    const whiteRing = new THREE.Mesh(new THREE.CylinderGeometry(pil.r * 0.9, pil.r * 0.92, 1.3, 18), whiteMat);
    whiteRing.position.y = 6.8;
    const topRim = new THREE.Mesh(new THREE.CylinderGeometry(pil.r * 0.86, pil.r * 0.86, 0.9, 18), navyMat);
    topRim.position.y = 10.2;
    fGroup.add(base, body, whiteRing, topRim);
    shipGroup.add(fGroup);

    for (let i = 0; i < 5; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.78, 8, 8), smokeMat.clone());
      puff.userData = { originX: pil.x, originZ: pil.z, phase: i * 0.2 };
      shipGroup.add(puff);
      smokePuffs.push(puff);
    }
  });

  // === UMBRELLAS ===
  const umbrellaColors = ['#ff5a5f', '#2ec4b6', '#ffbe0b', '#f15bb5'];
  SHIP.PILLARS.filter(pil => pil.kind === 'umbrella').forEach((pil, idx) => {
    const uGroup = new THREE.Group();
    uGroup.position.set(pil.x, pil.y ?? 0, pil.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 3.0, 8), whiteMat);
    pole.position.y = 1.5;
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.52, 0.14, 12), whiteMat);
    table.position.y = 0.82;
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 0.62, 8),
      new THREE.MeshStandardMaterial({ color: umbrellaColors[idx % umbrellaColors.length], roughness: 0.6 })
    );
    canopy.position.y = 3.05;
    canopy.castShadow = true;
    uGroup.add(pole, table, canopy);
    shipGroup.add(uGroup);
  });

  // === TIER 1 RAILINGS & HAZARD GAPS ===
  const redRingMat = new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.4 });
  for (const r of SHIP.RAILINGS) {
    const len = Math.abs(r.to - r.from);
    const mid = (r.from + r.to) / 2;
    const isX = r.side === 'x';
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(isX ? 0.18 : len, 0.16, isX ? len : 0.18), whiteMat);
    topBar.position.set(isX ? r.coord : mid, 1.05, isX ? mid : r.coord);
    const midBar = topBar.clone();
    midBar.position.y = 0.55;
    shipGroup.add(topBar, midBar);

    const posts = Math.max(2, Math.round(len / 2.8) + 1);
    for (let i = 0; i < posts; i++) {
      const t = posts === 1 ? 0.5 : i / (posts - 1);
      const v = r.from + t * (r.to - r.from);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), whiteMat);
      post.position.set(isX ? r.coord : v, 0.55, isX ? v : r.coord);
      shipGroup.add(post);
    }
    if (isX && len > 4.0) {
      const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.14, 8, 16), redRingMat);
      buoy.rotation.y = Math.PI / 2;
      buoy.position.set(r.coord + (r.coord < 0 ? -0.2 : 0.2), 0.72, mid);
      shipGroup.add(buoy);
    }
  }

  // Painted yellow-red hazard stripes along open knockout gaps!
  const hazardMat = new THREE.MeshBasicMaterial({ map: hazardTex });
  [
    { x: -11.1, z: -6.7, w: 0.62, l: 7.4 },
    { x: -11.1, z: 7.5, w: 0.62, l: 7.8 },
    { x: 11.1, z: -6.7, w: 0.62, l: 7.4 },
    { x: 11.1, z: 7.5, w: 0.62, l: 7.8 },
    { x: 0, z: 23.5, w: 9.4, l: 0.62 }
  ].forEach((g) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(g.w, 0.08, g.l), hazardMat);
    strip.position.set(g.x, 0.05, g.z);
    shipGroup.add(strip);
  });

  // Festive string lights draped between bow & stern upper decks
  const lightColors = ['#ffd166', '#ff5a5f', '#4cc9f0', '#80ed99', '#f15bb5'];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const z = -9.0 + t * 22.4;
      const sag = Math.sin(t * Math.PI) * 1.4;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 8, 8),
        new THREE.MeshBasicMaterial({ color: lightColors[i % lightColors.length] })
      );
      bulb.position.set(side * 9.3, 6.2 - sag, z);
      shipGroup.add(bulb);
    }
  }

  // === GLOWING EMERALD BOARDING LADDERS (上船口) ===
  const ladderBeaconRings = [];
  const ladMat = new THREE.MeshStandardMaterial({
    color: '#10b981', emissive: '#059669', emissiveIntensity: 0.75, roughness: 0.3
  });
  const rungMat = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.4 });
  for (const lad of BOARDING_LADDERS) {
    const lg = new THREE.Group();
    lg.position.set(lad.x, 0, lad.z);
    const isStern = Math.abs(lad.z) > 22;
    if (!isStern) lg.rotation.y = Math.PI / 2;

    // Two vertical rails running from deep water (-6.2) up to the boarding deck!
    const h = lad.boardY + 6.8;
    const midY = (lad.boardY - 6.8) / 2;
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.18), ladMat);
    p1.position.set(-0.65, midY, 0);
    const p2 = p1.clone();
    p2.position.x = 0.65;
    lg.add(p1, p2);

    // Yellow horizontal rungs
    for (let ry = -5.5; ry <= lad.boardY; ry += 1.05) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.14), rungMat);
      rung.position.set(0, ry, 0);
      lg.add(rung);
    }

    // Glowing floating water-surface ring so drowning animals spot the ladder immediately!
    const bRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.55, 24),
      new THREE.MeshBasicMaterial({ color: '#34d399', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    bRing.rotation.x = -Math.PI / 2;
    lg.add(bRing);
    ladderBeaconRings.push({ ring: bRing, ladder: lg });
    shipGroup.add(lg);
  }

  // === 8 DESTRUCTIBLE BUOYANCY HULL COMPARTMENT PANELS & LEAK GEYSERS ===
  const hullPanelMap = new Map();
  for (const c of HULL_CELLS) {
    const g = new THREE.Group();
    g.position.set(c.x, 0.04, c.z);

    // Subtle colored deck structural plate showing intact/damaged/breached state
    const mat = new THREE.MeshBasicMaterial({
      color: '#10b981', transparent: true, opacity: 0.14, depthWrite: false
    });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(c.w * 0.72, 0.05, c.l * 0.72), mat);
    g.add(plate);

    // Glowing crack border frame (lights up orange/red when damaged or breached!)
    const borderMat = new THREE.MeshBasicMaterial({
      color: '#ef4444', transparent: true, opacity: 0, side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.55, 16), borderMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    g.add(ring);

    // Animated water geyser jet spraying up when hull compartment is BREACHED!
    const geyserMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8', transparent: true, opacity: 0.72
    });
    const geyser = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 3.6, 10, 1, true), geyserMat);
    geyser.position.y = 1.6;
    geyser.visible = false;
    g.add(geyser);

    shipGroup.add(g);
    hullPanelMap.set(c.id, { group: g, mat, borderMat, ring, geyser });
  }

  scene.add(shipGroup);

  let currentAlpha = 1.0;

  return {
    group: shipGroup,
    update(time, shipRoll = 0, shipPitch = 0, localPlayerY = 0, waterLevel = SHIP.BASE_WATER_Y, shipY = 0, hullState = null) {
      shipGroup.rotation.z = -shipRoll;
      shipGroup.rotation.x = shipPitch;
      shipGroup.position.y = shipY;

      // Update destructible hull compartment visuals & breach geysers!
      if (hullState) {
        for (const h of hullState) {
          const entry = hullPanelMap.get(h.id);
          if (!entry) continue;
          if (h.broken) {
            entry.mat.color.set('#dc2626');
            entry.mat.opacity = 0.35 + Math.sin(time * 8) * 0.12;
            entry.borderMat.color.set('#ef4444');
            entry.borderMat.opacity = 0.85;
            entry.ring.scale.setScalar(1 + Math.sin(time * 6) * 0.18);
            entry.geyser.visible = true;
            entry.geyser.scale.set(1 + Math.sin(time * 12) * 0.2, 0.8 + h.flood * 0.9 + Math.sin(time * 14) * 0.2, 1 + Math.sin(time * 12) * 0.2);
          } else if (h.hp < 95) {
            entry.mat.color.set('#f59e0b');
            entry.mat.opacity = 0.25;
            entry.borderMat.color.set('#fbbf24');
            entry.borderMat.opacity = 0.55;
            entry.geyser.visible = false;
          } else {
            entry.mat.color.set('#10b981');
            entry.mat.opacity = 0.0;
            entry.borderMat.opacity = 0;
            entry.geyser.visible = false;
          }
        }
      }

      radar.rotation.y = time * 2.2;
      duck.position.y = 0.2 + Math.sin(time * 2.4) * 0.05;
      duck.rotation.y = Math.sin(time * 0.7) * 0.4;

      // Spin engine core rings in Lower Deck
      for (const ring of engineRings) {
        ring.rotation.z = time * 2.2;
        ring.position.y = 1.45 + Math.sin(time * 3.0) * 0.28;
      }

      for (const pad of jumpPadMeshes) {
        pad.userData.arrow.position.y = 0.72 + Math.sin(time * 5.0) * 0.18;
        pad.userData.arrow.rotation.y = time * 2.4;
      }

      for (const puff of smokePuffs) {
        const t = ((time * 0.45 + puff.userData.phase) % 1);
        puff.position.set(
          puff.userData.originX + Math.sin(time * 1.6 + puff.userData.phase * 10) * 0.4,
          10.8 + t * 5.8,
          puff.userData.originZ + t * 5.2
        );
        puff.scale.setScalar(0.6 + t * 1.6);
        puff.material.opacity = Math.max(0, 0.7 * (1 - t));
      }

      // Keep glowing boarding ladder beacon rings riding on the live rising ocean surface!
      for (const lb of ladderBeaconRings) {
        lb.ring.position.y = waterLevel + 0.18;
        const s = 1 + Math.sin(time * 5.0) * 0.16;
        lb.ring.scale.setScalar(s);
      }

      // Smooth X-ray cutaway transparency when the player descends into Tier 0 Lower Deck!
      const targetAlpha = (localPlayerY < -1.15 && waterLevel < -1.5) ? 0.24 : 1.0;
      currentAlpha += (targetAlpha - currentAlpha) * 0.14;
      for (const mat of cutawayMats) {
        mat.opacity = currentAlpha;
        mat.depthWrite = currentAlpha > 0.6;
      }
      poolWaterMat.opacity = currentAlpha < 0.6 ? 0.16 : 0.86;
    }
  };
}
