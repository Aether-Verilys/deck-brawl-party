import * as THREE from 'three';
import { SHIP } from './constants.js';
import {
  loadRepeatTexture,
  createRivetedIronTextures,
  createHullTimberTextures,
  createSoftSmokeTexture,
} from './textures.js';

export class CutawayShip {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);

    this.lightsOn = true;
    this.hatchOpen = true;
    this.hatchLocked = false;
    this.leaking = false;

    this.smokeSprites = [];
    this.leakDrops = [];
    this.frontWallGroup = new THREE.Group(); // hidden ONLY in cutaway diorama mode
    this.group.add(this.frontWallGroup);

    this.upperColliders = [];
    this.lowerColliders = [];

    this.deckTex = loadRepeatTexture('./textures/wood_diffuse.jpg', 7, 3, true);
    this.deckBump = loadRepeatTexture('./textures/wood_bump.jpg', 7, 3, false);
    this.crateTex = loadRepeatTexture('./textures/crate.gif', 1, 1, true);
    this.smokeTex = createSoftSmokeTexture();
    const ironTex = createRivetedIronTextures(3, 2);
    const hullTimber = createHullTimberTextures(6, 2);

    this.mats = {
      hullWood: new THREE.MeshStandardMaterial({
        map: hullTimber.map,
        bumpMap: hullTimber.bumpMap,
        bumpScale: 0.06,
        roughness: 0.84,
      }),
      deckUpper: new THREE.MeshStandardMaterial({
        color: 0xc29566,
        map: this.deckTex,
        bumpMap: this.deckBump,
        bumpScale: 0.045,
        roughness: 0.74,
      }),
      deckLower: new THREE.MeshStandardMaterial({
        color: 0x71523c,
        map: this.deckTex,
        bumpMap: this.deckBump,
        bumpScale: 0.05,
        roughness: 0.86,
      }),
      iron: new THREE.MeshStandardMaterial({
        map: ironTex.map,
        bumpMap: ironTex.bumpMap,
        bumpScale: 0.05,
        roughness: 0.48,
        metalness: 0.65,
      }),
      paintedSteel: new THREE.MeshStandardMaterial({
        color: 0x264457,
        bumpMap: ironTex.bumpMap,
        bumpScale: 0.03,
        roughness: 0.56,
        metalness: 0.35,
      }),
      brass: new THREE.MeshStandardMaterial({
        color: 0xe6b249,
        roughness: 0.32,
        metalness: 0.78,
      }),
      copper: new THREE.MeshStandardMaterial({
        color: 0xc87447,
        roughness: 0.38,
        metalness: 0.72,
      }),
      darkTimber: new THREE.MeshStandardMaterial({
        color: 0x3b2a1e,
        roughness: 0.88,
      }),
      partitionWood: new THREE.MeshStandardMaterial({
        color: 0x523b2a,
        map: hullTimber.map,
        roughness: 0.86,
      }),
      crate: new THREE.MeshStandardMaterial({
        map: this.crateTex,
        roughness: 0.84,
      }),
      rope: new THREE.MeshStandardMaterial({
        color: 0xb99d72,
        roughness: 0.94,
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: 0xcce8f5,
        transparent: true,
        opacity: 0.16,
        roughness: 0.08,
        metalness: 0.1,
        depthWrite: false,
      }),
    };

    this._buildLoftedHull();
    this._buildUpperDeck();
    this._buildLowerCabin();
    this._buildEffects();
  }

  _addCollider(deck, cx, cz, sx, sz, height = 3.0, baseY = null) {
    const floor = baseY !== null ? baseY : (deck === 'upper' ? SHIP.UPPER_Y : SHIP.LOWER_Y);
    const list = deck === 'upper' ? this.upperColliders : this.lowerColliders;
    list.push({
      minX: cx - sx * 0.5,
      maxX: cx + sx * 0.5,
      minZ: cz - sz * 0.5,
      maxZ: cz + sz * 0.5,
      minY: floor,
      maxY: floor + height,
    });
  }

  setCutaway(isCutaway) {
    this.frontWallGroup.visible = !isCutaway;
  }

  // Lofted curved outer hull kept strictly OUTSIDE interior floor/bulkhead edges (zero Z-fighting!)
  _createLoftedHullSide(sideSign) {
    const stations = [
      [-15.75, 4.65, 5.08, 5.26, -0.88, SHIP.UPPER_Y + 0.68],
      [-12.5, 4.95, 5.18, 5.34, -1.02, SHIP.UPPER_Y + 0.68],
      [-5.0, 5.02, 5.22, 5.36, -1.06, SHIP.UPPER_Y + 0.68],
      [6.0, 5.0, 5.2, 5.36, -1.06, SHIP.UPPER_Y + 0.68],
      [12.5, 4.88, 5.12, 5.26, -0.96, SHIP.UPPER_Y + 0.72],
      [15.4, 4.55, 4.95, 5.14, -0.84, SHIP.UPPER_Y + 0.8],
      [18.2, 1.9, 2.75, 3.25, -0.58, SHIP.UPPER_Y + 1.05],
      [20.25, 0.04, 0.05, 0.07, -0.25, SHIP.UPPER_Y + 1.28],
    ];

    const positions = [];
    const uvs = [];
    const indices = [];
    const vLevels = 4;

    for (let i = 0; i < stations.length; i++) {
      const [x, wKeel, wMid, wDeck, yKeel, yGunwale] = stations[i];
      const u = i / (stations.length - 1);
      const pts = [
        [x, yKeel, sideSign * wKeel],
        [x, SHIP.LOWER_Y - 0.1, sideSign * ((wKeel + wMid) * 0.52)],
        [x, (SHIP.LOWER_Y + SHIP.UPPER_Y) * 0.5, sideSign * wMid],
        [x, yGunwale, sideSign * wDeck],
      ];
      for (let j = 0; j < vLevels; j++) {
        positions.push(pts[j][0], pts[j][1], pts[j][2]);
        uvs.push(u * 6, j / (vLevels - 1));
      }
    }

    for (let i = 0; i < stations.length - 1; i++) {
      for (let j = 0; j < vLevels - 1; j++) {
        const a = i * vLevels + j;
        const b = (i + 1) * vLevels + j;
        const c = (i + 1) * vLevels + (j + 1);
        const d = i * vLevels + (j + 1);
        if (sideSign > 0) {
          indices.push(a, b, c, a, c, d);
        } else {
          indices.push(a, c, b, a, d, c);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // Strictly disjoint bulkhead panels + proud brass window trim (zero coplanar faces!)
  _buildHollowBulkhead(xPos, win) {
    const floorY = SHIP.LOWER_Y;
    const ceilY = SHIP.UPPER_Y - SHIP.DECK_THICKNESS; // stops cleanly UNDER upper deck!
    const cabinH = ceilY - floorY;
    const midY = (floorY + ceilY) * 0.5;
    const totalHalfW = 4.92;
    const winHalfW = win.width * 0.5;
    const sideW = totalHalfW - winHalfW;
    const wallT = 0.36;

    // Left & right solid wings (strictly outside [-winHalfW, +winHalfW])
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(wallT, cabinH, sideW), this.mats.hullWood);
    leftWing.position.set(xPos, midY, -(winHalfW + sideW * 0.5));
    leftWing.receiveShadow = true;
    this.group.add(leftWing);

    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(wallT, cabinH, sideW), this.mats.hullWood);
    rightWing.position.set(xPos, midY, winHalfW + sideW * 0.5);
    rightWing.receiveShadow = true;
    this.group.add(rightWing);

    // Bottom wall strictly below sillY (within [-winHalfW, +winHalfW])
    const sillH = win.sillY - floorY;
    const sillWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, sillH, win.width), this.mats.hullWood);
    sillWall.position.set(xPos, floorY + sillH * 0.5, win.z);
    this.group.add(sillWall);

    // Top header strictly above winTopY
    const topY = win.sillY + win.height;
    const headH = ceilY - topY;
    if (headH > 0.04) {
      const headWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, headH, win.width), this.mats.hullWood);
      headWall.position.set(xPos, topY + headH * 0.5, win.z);
      this.group.add(headWall);
    }

    // Proud brass window casing (0.56 thick vs 0.36 wall -> zero Z-fighting on any face!)
    const sillLedge = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, win.width + 0.36), this.mats.brass);
    sillLedge.position.set(xPos, win.sillY + 0.07, win.z);
    this.group.add(sillLedge);

    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, win.width + 0.36), this.mats.brass);
    frameTop.position.set(xPos, topY - 0.07, win.z);
    this.group.add(frameTop);

    const jambH = win.height - 0.28;
    for (const s of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.56, jambH, 0.14), this.mats.brass);
      jamb.position.set(xPos, win.sillY + 0.14 + jambH * 0.5, win.z + s * (winHalfW + 0.08));
      this.group.add(jamb);
    }

    // Hinged storm shutter swung clearly outside the wall
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.1, win.height - 0.16, win.width * 0.45), this.mats.paintedSteel);
    shutter.position.set(xPos + win.exitDirX * 0.56, win.sillY + win.height * 0.5, win.z + winHalfW + 0.28);
    shutter.rotation.y = win.exitDirX * 0.72;
    this.group.add(shutter);

    // Exterior rope ladder hanging down toward water
    const ladderX = xPos + win.exitDirX * 0.72;
    for (const rz of [-0.46, 0.46]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), this.mats.rope);
      rope.position.set(ladderX, win.sillY - 0.9, win.z + rz);
      this.group.add(rope);
    }
    for (let ry = 0; ry < 4; ry++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.98), this.mats.darkTimber);
      rung.position.set(ladderX, win.sillY - 0.25 - ry * 0.45, win.z);
      this.group.add(rung);
    }
  }

  _buildLoftedHull() {
    const hullDoubleMat = this.mats.hullWood.clone();
    hullDoubleMat.side = THREE.DoubleSide;

    const portHull = new THREE.Mesh(this._createLoftedHullSide(-1), hullDoubleMat);
    portHull.castShadow = true;
    portHull.receiveShadow = true;
    this.group.add(portHull);

    const starboardHull = new THREE.Mesh(this._createLoftedHullSide(1), hullDoubleMat);
    starboardHull.castShadow = true;
    starboardHull.receiveShadow = true;
    this.frontWallGroup.add(starboardHull);

    // Underside keel bottom strictly BELOW lowerFloor bottom (y = -0.55..-1.02)
    const bottomShape = new THREE.Shape();
    bottomShape.moveTo(-15.7, -4.5);
    bottomShape.lineTo(-12.5, -4.85);
    bottomShape.lineTo(6.0, -4.92);
    bottomShape.lineTo(12.5, -4.78);
    bottomShape.lineTo(15.35, -4.45);
    bottomShape.quadraticCurveTo(18.0, -2.0, 20.1, 0);
    bottomShape.quadraticCurveTo(18.0, 2.0, 15.35, 4.45);
    bottomShape.lineTo(12.5, 4.78);
    bottomShape.lineTo(6.0, 4.92);
    bottomShape.lineTo(-12.5, 4.85);
    bottomShape.lineTo(-15.7, 4.5);
    bottomShape.closePath();
    const bottomGeo = new THREE.ExtrudeGeometry(bottomShape, { depth: 0.42, bevelEnabled: false });
    bottomGeo.rotateX(Math.PI / 2);
    const bottomMesh = new THREE.Mesh(bottomGeo, this.mats.darkTimber);
    bottomMesh.position.y = -0.58;
    this.group.add(bottomMesh);

    // Dry lower cabin wood floor (strictly inside bulkheads X:[-15.0..+15.0], Z:[-4.90..+4.90])
    const lowerFloor = new THREE.Mesh(new THREE.BoxGeometry(30.0, 0.34, 9.8), this.mats.deckLower);
    lowerFloor.position.set(0, SHIP.LOWER_Y - 0.17, 0);
    lowerFloor.receiveShadow = true;
    this.group.add(lowerFloor);

    // Interior timber hull ribs strictly between floor & upper deck underside, clear of hull walls!
    const ceilY = SHIP.UPPER_Y - SHIP.DECK_THICKNESS;
    const ribH = ceilY - SHIP.LOWER_Y - 0.04;
    const ribMidY = SHIP.LOWER_Y + ribH * 0.5 + 0.02;
    for (let rx = -13.0; rx <= 13.0; rx += 2.6) {
      const ribBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, ribH, 0.24), this.mats.darkTimber);
      ribBack.position.set(rx, ribMidY, -4.82);
      this.group.add(ribBack);

      const ribFront = new THREE.Mesh(new THREE.BoxGeometry(0.24, ribH, 0.24), this.mats.darkTimber);
      ribFront.position.set(rx, ribMidY, 4.82);
      this.frontWallGroup.add(ribFront);
    }

    // Hollow escape window bulkheads at stern & bow
    this._buildHollowBulkhead(SHIP.STERN_X, SHIP.WINDOWS.stern);
    this._buildHollowBulkhead(SHIP.BOW_X, SHIP.WINDOWS.bow);

    // === STRICTLY DISJOINT UPPER DECK SLABS (ZERO OVERLAP = ZERO Z-FIGHTING!) ===
    // 1. deckLeft: X ∈ [-15.4 .. +0.2], Z ∈ [-5.08 .. +5.08]
    const deckLeft = new THREE.Mesh(new THREE.BoxGeometry(15.6, SHIP.DECK_THICKNESS, 10.16), this.mats.deckUpper);
    deckLeft.position.set(-7.6, SHIP.UPPER_Y - SHIP.DECK_THICKNESS * 0.5, 0);
    deckLeft.castShadow = true;
    deckLeft.receiveShadow = true;
    this.group.add(deckLeft);

    // 2. deckRight: X ∈ [+4.6 .. +15.38], Z ∈ [-5.08 .. +5.08]
    const deckRight = new THREE.Mesh(new THREE.BoxGeometry(10.78, SHIP.DECK_THICKNESS, 10.16), this.mats.deckUpper);
    deckRight.position.set(9.99, SHIP.UPPER_Y - SHIP.DECK_THICKNESS * 0.5, 0);
    deckRight.castShadow = true;
    deckRight.receiveShadow = true;
    this.group.add(deckRight);

    // 3. deckMidFront: strictly X ∈ [+0.205 .. +4.595], Z ∈ [-0.20 .. +5.08]
    const deckMidFront = new THREE.Mesh(new THREE.BoxGeometry(4.39, SHIP.DECK_THICKNESS, 5.28), this.mats.deckUpper);
    deckMidFront.position.set(2.4, SHIP.UPPER_Y - SHIP.DECK_THICKNESS * 0.5, 2.44);
    deckMidFront.receiveShadow = true;
    this.group.add(deckMidFront);

    // 4. deckMidBack: strictly X ∈ [+0.205 .. +4.595], Z ∈ [-5.08 .. -2.40]
    const deckMidBack = new THREE.Mesh(new THREE.BoxGeometry(4.39, SHIP.DECK_THICKNESS, 2.68), this.mats.deckUpper);
    deckMidBack.position.set(2.4, SHIP.UPPER_Y - SHIP.DECK_THICKNESS * 0.5, -3.74);
    deckMidBack.receiveShadow = true;
    this.group.add(deckMidBack);

    // 5. Tapered bow deck platform: starts STRICTLY at X = 15.385 (zero overlap with deckRight!)
    const bowShape = new THREE.Shape();
    bowShape.moveTo(15.385, -5.06);
    bowShape.quadraticCurveTo(18.2, -3.3, 20.1, 0);
    bowShape.quadraticCurveTo(18.2, 3.3, 15.385, 5.06);
    bowShape.closePath();
    const bowDeckGeo = new THREE.ExtrudeGeometry(bowShape, { depth: SHIP.DECK_THICKNESS, bevelEnabled: false });
    bowDeckGeo.rotateX(Math.PI / 2);
    const bowDeck = new THREE.Mesh(bowDeckGeo, this.mats.deckUpper);
    bowDeck.position.y = SHIP.UPPER_Y;
    bowDeck.castShadow = true;
    bowDeck.receiveShadow = true;
    this.group.add(bowDeck);

    // Bowsprit cleanly clear of bow tip
    const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.24, 5.4, 12), this.mats.darkTimber);
    bowsprit.rotation.z = -Math.PI / 2 + 0.18;
    bowsprit.position.set(21.0, SHIP.UPPER_Y + 0.88, 0);
    this.group.add(bowsprit);

    const brassTip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 10), this.mats.brass);
    brassTip.rotation.z = -Math.PI / 2 + 0.18;
    brassTip.position.set(23.85, SHIP.UPPER_Y + 1.4, 0);
    this.group.add(brassTip);

    // Raised bulwark cap rails cleanly positioned atop hull gunwales
    const railBack = new THREE.Mesh(new THREE.BoxGeometry(30.6, 0.14, 0.26), this.mats.darkTimber);
    railBack.position.set(0, SHIP.UPPER_Y + 0.74, -5.26);
    this.group.add(railBack);
    const topRailBack = new THREE.Mesh(new THREE.BoxGeometry(30.6, 0.08, 0.08), this.mats.brass);
    topRailBack.position.set(0, SHIP.UPPER_Y + 1.06, -5.26);
    this.group.add(topRailBack);

    const railFront = new THREE.Mesh(new THREE.BoxGeometry(30.6, 0.14, 0.26), this.mats.darkTimber);
    railFront.position.set(0, SHIP.UPPER_Y + 0.74, 5.26);
    this.frontWallGroup.add(railFront);
    const topRailFront = new THREE.Mesh(new THREE.BoxGeometry(30.6, 0.08, 0.08), this.mats.brass);
    topRailFront.position.set(0, SHIP.UPPER_Y + 1.06, 5.26);
    this.frontWallGroup.add(topRailFront);

    for (let x = -14.4; x <= 14.4; x += 3.6) {
      const postB = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.26, 8), this.mats.brass);
      postB.position.set(x, SHIP.UPPER_Y + 0.91, -5.26);
      this.group.add(postB);
      const postF = postB.clone();
      postF.position.z = 5.26;
      this.frontWallGroup.add(postF);
    }

    // Stern bulwark cleanly sitting atop deckLeft (y starts at UPPER_Y + 0.01)
    const sternBulwark = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.72, 10.2), this.mats.hullWood);
    sternBulwark.position.set(-15.56, SHIP.UPPER_Y + 0.37, 0);
    this.group.add(sternBulwark);
    const sternCap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 10.4), this.mats.brass);
    sternCap.position.set(-15.56, SHIP.UPPER_Y + 0.78, 0);
    this.group.add(sternCap);

    // Tall bow mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 7.6, 12), this.mats.darkTimber);
    mast.position.set(11.6, SHIP.UPPER_Y + 3.82, -3.6);
    mast.castShadow = true;
    this.group.add(mast);
    this._addCollider('upper', 11.6, -3.6, 0.6, 0.6, 6.0);

    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 8), this.mats.darkTimber);
    yard.rotation.x = Math.PI / 2;
    yard.position.set(11.6, SHIP.UPPER_Y + 5.8, -3.6);
    this.group.add(yard);

    this.flag = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 1.15),
      new THREE.MeshStandardMaterial({ color: 0xe08a24, side: THREE.DoubleSide })
    );
    this.flag.position.set(10.3, SHIP.UPPER_Y + 6.9, -3.6);
    this.group.add(this.flag);
  }

  _buildUpperDeck() {
    // === ELEVATED CAPTAIN'S BRIDGE (strictly stacked, ZERO coplanar floor overlap!) ===
    const br = SHIP.BRIDGE;
    const brW = br.MAX_X - br.MIN_X; // 5.0
    const brD = br.MAX_Z - br.MIN_Z; // 6.4
    const brCX = (br.MIN_X + br.MAX_X) * 0.5; // -8.9
    const floorT = 0.18;
    const baseH = SHIP.BRIDGE_Y - SHIP.UPPER_Y - floorT; // 1.62m -> stops cleanly UNDER bridgeFloor!

    const bridgeBase = new THREE.Mesh(new THREE.BoxGeometry(brW, baseH, brD), this.mats.paintedSteel);
    bridgeBase.position.set(brCX, SHIP.UPPER_Y + baseH * 0.5 + 0.005, 0);
    bridgeBase.castShadow = true;
    bridgeBase.receiveShadow = true;
    this.group.add(bridgeBase);
    this._addCollider('upper', brCX, 0, brW, brD, SHIP.BRIDGE_Y - SHIP.UPPER_Y - 0.05, SHIP.UPPER_Y);

    // Bridge floor sits cleanly ABOVE bridgeBase: Y ∈ [BRIDGE_Y - 0.18 .. BRIDGE_Y]
    const bridgeFloor = new THREE.Mesh(new THREE.BoxGeometry(brW + 0.28, floorT, brD + 0.28), this.mats.deckUpper);
    bridgeFloor.position.set(brCX, SHIP.BRIDGE_Y - floorT * 0.5, 0);
    bridgeFloor.receiveShadow = true;
    this.group.add(bridgeFloor);

    // 6-step wooden bridge staircase
    const bs = SHIP.BRIDGE_STAIR;
    const bSteps = 6;
    for (let i = 0; i < bSteps; i++) {
      const t = (i + 0.5) / bSteps;
      const sx = THREE.MathUtils.lerp(bs.BOT_X, bs.TOP_X, t);
      const sy = THREE.MathUtils.lerp(SHIP.UPPER_Y, SHIP.BRIDGE_Y, t);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, bs.Z_MAX - bs.Z_MIN), this.mats.deckUpper);
      step.position.set(sx, sy - 0.06, (bs.Z_MIN + bs.Z_MAX) * 0.5);
      step.castShadow = true;
      step.receiveShadow = true;
      this.group.add(step);
    }

    // Bridge roof sits cleanly ABOVE pillar tops
    const cabCeilingH = 3.2;
    const roofT = 0.24;
    const roofBottomY = SHIP.BRIDGE_Y + cabCeilingH;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(brW + 0.44, roofT, brD + 0.44), this.mats.paintedSteel);
    roof.position.set(brCX, roofBottomY + roofT * 0.5, 0);
    roof.castShadow = true;
    this.group.add(roof);

    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(brW + 0.58, 0.1, brD + 0.58), this.mats.brass);
    roofTrim.position.set(brCX, roofBottomY + roofT + 0.055, 0);
    this.group.add(roofTrim);

    // 4 Corner pillars strictly spanning [BRIDGE_Y + 0.005 .. roofBottomY - 0.005]
    const pillarH = cabCeilingH - 0.02;
    for (const [px, pz] of [
      [br.MIN_X + 0.16, br.MIN_Z + 0.16],
      [br.MIN_X + 0.16, br.MAX_Z - 0.16],
      [br.MAX_X - 0.16, br.MIN_Z + 0.16],
      [br.MAX_X - 0.16, br.MAX_Z - 0.16],
    ]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, pillarH, 0.24), this.mats.paintedSteel);
      pillar.position.set(px, SHIP.BRIDGE_Y + pillarH * 0.5 + 0.01, pz);
      this.group.add(pillar);
      this._addCollider('upper', px, pz, 0.34, 0.34, cabCeilingH, SHIP.BRIDGE_Y);
    }

    // Front waist console + framed glass windshield (strictly non-overlapping Y & X!)
    const winX = br.MAX_X - 0.14;
    const frontWaist = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.86, 3.74), this.mats.paintedSteel);
    frontWaist.position.set(winX, SHIP.BRIDGE_Y + 0.44, -1.0);
    this.group.add(frontWaist);
    this._addCollider('upper', winX, -1.0, 0.4, 3.8, 0.95, SHIP.BRIDGE_Y);

    const winTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 3.92), this.mats.paintedSteel);
    winTop.position.set(winX, SHIP.BRIDGE_Y + 2.94, -1.0);
    this.group.add(winTop);

    const mullionH = 2.0; // spans [0.87 .. 2.87]
    for (const wz of [-2.88, -1.0, 0.88]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.18, mullionH, 0.12), this.mats.paintedSteel);
      mullion.position.set(winX, SHIP.BRIDGE_Y + 0.87 + mullionH * 0.5, wz);
      this.group.add(mullion);
    }

    // Two distinct glass panes cleanly fitting inside the mullions!
    for (const pz of [-1.94, -0.06]) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.94, 1.72), this.mats.glass);
      pane.position.set(winX, SHIP.BRIDGE_Y + 1.87, pz);
      this.group.add(pane);
    }

    // Rear bridge safety rail cleanly between corner pillars
    const bridgeRailBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.92, brD - 0.6), this.mats.brass);
    bridgeRailBack.position.set(br.MIN_X + 0.16, SHIP.BRIDGE_Y + 0.47, 0);
    this.group.add(bridgeRailBack);

    // Helm pedestal + Compass binnacle + Telegraph + Spoked Brass Wheel
    const hx = SHIP.STATIONS.helm.x;
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.94, 0.7), this.mats.darkTimber);
    pedestal.position.set(hx + 0.65, SHIP.BRIDGE_Y + 0.48, 0);
    this.group.add(pedestal);
    this._addCollider('upper', hx + 0.65, 0, 0.7, 0.85, 1.05, SHIP.BRIDGE_Y);

    const binnacle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.34, 14), this.mats.brass);
    binnacle.position.set(hx + 0.65, SHIP.BRIDGE_Y + 1.13, 0);
    this.group.add(binnacle);

    const teleStand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.9, 10), this.mats.brass);
    teleStand.position.set(hx + 0.65, SHIP.BRIDGE_Y + 0.46, 0.96);
    this.group.add(teleStand);
    const teleDial = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 14), this.mats.brass);
    teleDial.rotation.x = Math.PI / 2;
    teleDial.position.set(hx + 0.65, SHIP.BRIDGE_Y + 0.96, 0.96);
    this.group.add(teleDial);

    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(hx + 0.3, SHIP.BRIDGE_Y + 1.06, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.048, 14, 36), this.mats.brass);
    rim.rotation.y = Math.PI / 2;
    wheelGroup.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.16, 14), this.mats.brass);
    hub.rotation.z = Math.PI / 2;
    wheelGroup.add(hub);
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.14, 8), this.mats.darkTimber);
      spoke.rotation.x = (i / 6) * Math.PI * 2;
      wheelGroup.add(spoke);
    }
    this.group.add(wheelGroup);
    this.wheel = wheelGroup;

    // Riveted Chimney with strictly proud red stripe (zero radial Z-fighting!)
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.74, 5.2, 18), this.mats.iron);
    chimney.position.set(SHIP.STATIONS.chimney.x, SHIP.UPPER_Y + 2.61, SHIP.STATIONS.chimney.z);
    chimney.castShadow = true;
    this.group.add(chimney);
    this._addCollider('upper', SHIP.STATIONS.chimney.x, SHIP.STATIONS.chimney.z, 1.55, 1.55, 5.2);

    const cowl = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 10, 20), this.mats.brass);
    cowl.rotation.x = Math.PI / 2;
    cowl.position.set(SHIP.STATIONS.chimney.x, SHIP.UPPER_Y + 5.22, SHIP.STATIONS.chimney.z);
    this.group.add(cowl);

    // At y=4.1 of 5.2 height, chimney radius is ~0.614 -> band top 0.65, bottom 0.675 (strictly proud!)
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.675, 0.68, 18),
      new THREE.MeshStandardMaterial({ color: 0xc44438, roughness: 0.56 })
    );
    band.position.set(SHIP.STATIONS.chimney.x, SHIP.UPPER_Y + 4.1, SHIP.STATIONS.chimney.z);
    this.group.add(band);

    // Stern lifebuoy rack
    const rackPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.7, 0.24), this.mats.iron);
    rackPost.position.set(SHIP.STATIONS.buoyRack.x, SHIP.UPPER_Y + 0.86, SHIP.STATIONS.buoyRack.z);
    this.group.add(rackPost);

    // Deck bollards & coiled ropes
    for (const [bx, bz] of [[-13.0, 3.8], [9.5, 3.8], [9.5, -3.8]]) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.48, 10), this.mats.iron);
      bollard.position.set(bx, SHIP.UPPER_Y + 0.25, bz);
      this.group.add(bollard);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 16), this.mats.rope);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(bx + 0.52, SHIP.UPPER_Y + 0.09, bz);
      this.group.add(coil);
    }

    // Bow salvage davit crane
    const cranePost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.8, 10), this.mats.iron);
    cranePost.position.set(SHIP.STATIONS.salvageHook.x - 0.2, SHIP.UPPER_Y + 1.91, -0.8);
    this.group.add(cranePost);
    this._addCollider('upper', SHIP.STATIONS.salvageHook.x - 0.2, -0.8, 0.5, 0.5, 3.8);

    const craneArm = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.22, 0.22), this.mats.iron);
    craneArm.position.set(SHIP.STATIONS.salvageHook.x + 1.25, SHIP.UPPER_Y + 3.68, -0.8);
    this.group.add(craneArm);
    const pulley = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 12), this.mats.brass);
    pulley.rotation.x = Math.PI / 2;
    pulley.position.set(SHIP.STATIONS.salvageHook.x + 2.45, SHIP.UPPER_Y + 3.44, -0.8);
    this.group.add(pulley);
    const craneLine = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.7, 6), this.mats.rope);
    craneLine.position.set(SHIP.STATIONS.salvageHook.x + 2.45, SHIP.UPPER_Y + 2.1, -0.8);
    this.group.add(craneLine);

    // Main Hatch Coaming + Handrails + 12-step Walkable Staircase (strictly non-overlapping!)
    const st = SHIP.STAIR;
    const coamLeft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 2.2), this.mats.darkTimber);
    coamLeft.position.set(st.BOT_X - 0.14, SHIP.UPPER_Y + 0.18, st.HATCH_Z);
    this.group.add(coamLeft);
    this._addCollider('upper', st.BOT_X - 0.14, st.HATCH_Z, 0.32, 2.4, 0.85);

    for (const sz of [st.Z_MIN - 0.12, st.Z_MAX + 0.12]) {
      const guard = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.84, 0.14), this.mats.darkTimber);
      guard.position.set(st.HATCH_X, SHIP.UPPER_Y + 0.43, sz);
      this.group.add(guard);
      this._addCollider('upper', st.HATCH_X, sz, 4.5, 0.24, 0.95);
    }

    this.hatchDoor = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.16, 2.16),
      new THREE.MeshStandardMaterial({ color: 0x9b4036, map: this.deckTex, roughness: 0.65 })
    );
    this.hatchDoor.position.set(st.HATCH_X, SHIP.UPPER_Y + 0.12, st.HATCH_Z);
    this.group.add(this.hatchDoor);

    this.lockIndicator = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.52, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xf7d58b, emissive: 0xaa6c00, emissiveIntensity: 0.85, metalness: 0.7 })
    );
    this.lockIndicator.position.set(st.HATCH_X, SHIP.UPPER_Y + 0.55, st.HATCH_Z);
    this.lockIndicator.visible = false;
    this.group.add(this.lockIndicator);

    const stepCount = 12;
    for (let i = 0; i < stepCount; i++) {
      const t = (i + 0.5) / stepCount;
      const sx = THREE.MathUtils.lerp(st.BOT_X, st.TOP_X, t);
      const sy = THREE.MathUtils.lerp(SHIP.LOWER_Y, SHIP.UPPER_Y, t);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 2.1), this.mats.deckUpper);
      step.position.set(sx, sy - 0.06, st.HATCH_Z);
      step.castShadow = true;
      step.receiveShadow = true;
      this.group.add(step);
    }
    for (const sz of [st.Z_MIN - 0.08, st.Z_MAX + 0.08]) {
      this._addCollider('lower', st.HATCH_X + 0.8, sz, 3.0, 0.22, 3.4);
    }

    // Warm bridge overhead lamp
    this.deckLantern = new THREE.PointLight(0xffd796, 8.0, 24, 1.4);
    this.deckLantern.position.set(brCX, roofBottomY - 0.32, 0);
    this.group.add(this.deckLantern);
    const lBulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffe4a0 }));
    lBulb.position.copy(this.deckLantern.position);
    this.group.add(lBulb);
  }

  // Strictly disjoint partition wall + proud doorway frame (ZERO Z-fighting!)
  _buildPartitionWall(xPos, doorZ = 0, doorW = 2.6, withBars = false) {
    const floorY = SHIP.LOWER_Y + 0.005;
    const ceilY = SHIP.UPPER_Y - SHIP.DECK_THICKNESS - 0.005;
    const cabinH = ceilY - floorY;
    const midY = (floorY + ceilY) * 0.5;
    const minZ = -4.88;
    const maxZ = 4.88;
    const doorMin = doorZ - doorW * 0.5;
    const doorMax = doorZ + doorW * 0.5;
    const doorH = 2.52;

    const buildWing = (zStart, zEnd) => {
      const span = zEnd - zStart;
      if (span <= 0.2) return;
      const cz = zStart + span * 0.5;
      if (withBars) {
        const wainH = 1.05;
        const wainscot = new THREE.Mesh(new THREE.BoxGeometry(0.24, wainH, span), this.mats.partitionWood);
        wainscot.position.set(xPos, floorY + wainH * 0.5, cz);
        this.group.add(wainscot);
        const barH = cabinH - wainH;
        for (let z = zStart + 0.32; z < zEnd - 0.2; z += 0.55) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, barH, 8), this.mats.iron);
          bar.position.set(xPos, floorY + wainH + barH * 0.5, z);
          this.group.add(bar);
        }
      } else {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.24, cabinH, span), this.mats.partitionWood);
        wall.position.set(xPos, midY, cz);
        wall.castShadow = true;
        wall.receiveShadow = true;
        this.group.add(wall);
      }
      this._addCollider('lower', xPos, cz, 0.36, span, cabinH);
    };

    buildWing(minZ, doorMin - 0.08);
    buildWing(doorMax + 0.08, maxZ);

    // Proud doorway lintel & jamb posts (0.36 X thickness vs 0.24 wall -> crisp bevel, zero Z-fighting!)
    const lintelH = ceilY - (floorY + doorH);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.36, lintelH, doorW + 0.32), this.mats.darkTimber);
    lintel.position.set(xPos, floorY + doorH + lintelH * 0.5, doorZ);
    this.group.add(lintel);

    for (const jz of [doorMin, doorMax]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.36, doorH, 0.16), this.mats.darkTimber);
      jamb.position.set(xPos, floorY + doorH * 0.5, jz);
      this.group.add(jamb);
    }
  }

  _buildLowerCabin() {
    const ceilY = SHIP.UPPER_Y - SHIP.DECK_THICKNESS;
    for (let bx = -13.0; bx <= 13.0; bx += 2.6) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 9.5), this.mats.darkTimber);
      beam.position.set(bx, ceilY - 0.14, 0);
      this.group.add(beam);
    }

    // 4 Compartments with clean doorways
    this._buildPartitionWall(SHIP.PARTITIONS.WAREHOUSE_X, 0.6, 2.8, true);
    this._buildPartitionWall(SHIP.PARTITIONS.BOILER_X, 1.2, 2.8, false);
    this._buildPartitionWall(SHIP.PARTITIONS.CARGO_X, 0.6, 2.8, false);

    // Room 2: Detailed Cast-Iron Steam Boiler (straps & firebox cleanly proud of cylinder!)
    const bx = SHIP.STATIONS.boiler.x;
    const bz = SHIP.STATIONS.boiler.z;
    const boilerBody = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.34, 2.55, 22), this.mats.iron);
    boilerBody.position.set(bx, SHIP.LOWER_Y + 1.28, bz);
    boilerBody.castShadow = true;
    this.group.add(boilerBody);
    this._addCollider('lower', bx, bz, 2.85, 2.85, 3.2);

    for (const by of [0.65, 1.95]) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(1.37, 0.055, 8, 24), this.mats.brass);
      strap.rotation.x = Math.PI / 2;
      strap.position.set(bx, SHIP.LOWER_Y + by, bz);
      this.group.add(strap);
    }
    const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.68, 14), this.mats.iron);
    flue.position.set(bx, SHIP.LOWER_Y + 2.88, bz);
    this.group.add(flue);

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.6, 10), this.mats.copper);
    pipe.position.set(bx + 1.52, SHIP.LOWER_Y + 1.9, bz);
    this.group.add(pipe);
    const valve = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 8, 16), new THREE.MeshStandardMaterial({ color: 0xc44438, metalness: 0.4 }));
    valve.position.set(bx + 1.52, SHIP.LOWER_Y + 1.45, bz + 0.22);
    this.group.add(valve);

    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 16), this.mats.brass);
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(bx + 0.72, SHIP.LOWER_Y + 1.92, bz + 1.32);
    this.group.add(gauge);

    // Protruding firebox housing so glowing embers & grate bars sit cleanly in front of cylinder!
    const firebox = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.15, 0.34), this.mats.iron);
    firebox.position.set(bx, SHIP.LOWER_Y + 0.86, bz + 1.3);
    this.group.add(firebox);

    this.boilerFireMat = new THREE.MeshBasicMaterial({ color: 0xff7b33 });
    this.boilerFire = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), this.boilerFireMat);
    this.boilerFire.position.set(bx, SHIP.LOWER_Y + 0.86, bz + 1.5);
    this.group.add(this.boilerFire);

    for (let gx = -0.34; gx <= 0.34; gx += 0.17) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 0.05), this.mats.iron);
      bar.position.set(bx + gx, SHIP.LOWER_Y + 0.86, bz + 1.56);
      this.group.add(bar);
    }

    this.boilerLight = new THREE.PointLight(0xff7733, 9.5, 18, 1.4);
    this.boilerLight.position.set(bx, SHIP.LOWER_Y + 1.3, bz + 1.9);
    this.group.add(this.boilerLight);

    // Room 3: Light switch box cleanly proud of back wall
    this.switchBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.68, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xe2a43c, emissive: 0xaa6600, emissiveIntensity: 0.78 })
    );
    this.switchBox.position.set(SHIP.STATIONS.lightSwitch.x, SHIP.LOWER_Y + 1.5, -4.62);
    this.group.add(this.switchBox);

    // 4 Warm caged overhead lamps (one per compartment!)
    this.cabinLights = [];
    const lampXs = [-10.5, -3.2, 2.6, 10.2];
    this.bulbMat1 = new THREE.MeshBasicMaterial({ color: 0xffe8b8 });
    for (const lx of lampXs) {
      const pl = new THREE.PointLight(0xffe0ad, 16, 18, 1.4);
      pl.position.set(lx, ceilY - 0.56, 0.4);
      this.group.add(pl);
      this.cabinLights.push(pl);

      const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.34, 8, 1, true), this.mats.brass);
      cage.position.set(lx, ceilY - 0.45, 0.4);
      this.group.add(cage);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), this.bulbMat1);
      bulb.position.set(lx, ceilY - 0.45, 0.4);
      this.group.add(bulb);
    }

    // Room 1: Warehouse clutter (strictly clear of walls and floor!)
    const clutterCoords = [
      [-13.0, -3.5, 1.15],
      [-11.4, -3.7, 0.95],
      [-8.5, -3.6, 1.05],
      [-12.6, 3.5, 0.95],
      [-9.8, 3.6, 0.92],
      [-7.8, 3.5, 1.05],
    ];
    clutterCoords.forEach(([x, z, s], idx) => {
      if (idx % 2 === 0) {
        const barrel = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * s, 0.5 * s, 1.15 * s, 14), this.mats.hullWood);
        body.position.y = 0.58 * s + 0.01;
        body.castShadow = true;
        barrel.add(body);
        for (const hy of [0.28 * s, 0.88 * s]) {
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.51 * s, 0.03 * s, 6, 16), this.mats.iron);
          hoop.rotation.x = Math.PI / 2;
          hoop.position.y = hy;
          barrel.add(hoop);
        }
        barrel.position.set(x, SHIP.LOWER_Y, z);
        this.group.add(barrel);
      } else {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(1.15 * s, 1.05 * s, 1.05 * s), this.mats.crate);
        crate.position.set(x, SHIP.LOWER_Y + 0.53 * s + 0.01, z);
        crate.rotation.y = idx * 0.35;
        crate.castShadow = true;
        this.group.add(crate);
      }
      this._addCollider('lower', x, z, 1.1 * s, 1.1 * s, 1.15 * s);
    });

    // Room 4: Raised wooden cargo pallet (clearly proud of floor by 0.10m!)
    const pallet = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 3.6), this.mats.darkTimber);
    pallet.position.set(SHIP.STATIONS.cargoPile.x, SHIP.LOWER_Y + 0.06, SHIP.STATIONS.cargoPile.z);
    pallet.receiveShadow = true;
    this.group.add(pallet);
  }

  _buildEffects() {
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        color: 0xe6ecf0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const s = new THREE.Sprite(mat);
      s.position.set(SHIP.STATIONS.chimney.x, SHIP.UPPER_Y + 5.4, SHIP.STATIONS.chimney.z);
      this.group.add(s);
      this.smokeSprites.push({ sprite: s, age: i * 0.2, life: 3.2 });
    }

    const dropGeo = new THREE.SphereGeometry(0.14, 6, 6);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0x8de0ff });
    for (let i = 0; i < 16; i++) {
      const d = new THREE.Mesh(dropGeo, dropMat);
      d.visible = false;
      this.group.add(d);
      this.leakDrops.push({ mesh: d, phase: Math.random() });
    }
  }

  resolveCollisions(ent, radius = 0.42) {
    const list = ent.deck === 'upper' ? this.upperColliders : this.lowerColliders;
    for (const c of list) {
      if (ent.y >= c.maxY - 0.1 || ent.y + 1.6 <= c.minY + 0.1) continue;
      const closestX = Math.max(c.minX, Math.min(c.maxX, ent.x));
      const closestZ = Math.max(c.minZ, Math.min(c.maxZ, ent.z));
      const dx = ent.x - closestX;
      const dz = ent.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = radius - dist;
          ent.x += (dx / dist) * overlap;
          ent.z += (dz / dist) * overlap;
        } else {
          const dLeft = Math.abs(ent.x - c.minX);
          const dRight = Math.abs(c.maxX - ent.x);
          const dBack = Math.abs(ent.z - c.minZ);
          const dFront = Math.abs(c.maxZ - ent.z);
          const m = Math.min(dLeft, dRight, dBack, dFront);
          if (m === dLeft) ent.x = c.minX - radius;
          else if (m === dRight) ent.x = c.maxX + radius;
          else if (m === dBack) ent.z = c.minZ - radius;
          else ent.z = c.maxZ + radius;
        }
      }
    }
  }

  update(dt, { fuelRatio, steerInput, impactYaw = 0, impactRoll = 0, waveAmp, time, monsterNearLower, leakPos }) {
    this.wheel.rotation.x += steerInput * dt * -3.4;
    this.flag.rotation.y = Math.sin(time * 5.2) * 0.22;

    const targetRotX = this.hatchOpen ? -1.42 : 0;
    this.hatchDoor.rotation.z = 0;
    this.hatchDoor.rotation.x += (targetRotX - this.hatchDoor.rotation.x) * Math.min(1, dt * 8);
    this.hatchDoor.position.y = SHIP.UPPER_Y + 0.12 + (this.hatchOpen ? 1.15 : 0);
    this.hatchDoor.position.x = SHIP.STAIR.HATCH_X;
    this.hatchDoor.position.z = SHIP.STAIR.HATCH_Z - (this.hatchOpen ? 1.15 : 0);
    this.lockIndicator.visible = this.hatchLocked;

    const flicker = monsterNearLower ? (Math.sin(time * 28) > 0.25 ? 0.42 : 1.0) : 1.0;
    for (const pl of this.cabinLights) {
      pl.intensity = this.lightsOn ? 16 * flicker : 0.35;
    }
    this.bulbMat1.color.setHex(this.lightsOn ? 0xffe8b8 : 0x3b352a);
    this.switchBox.material.emissiveIntensity = this.lightsOn ? 0.78 : 0.05;

    this.boilerLight.intensity = 2.5 + fuelRatio * 8.0 + Math.sin(time * 12) * 0.5;
    const fireScale = 0.55 + fuelRatio * 0.75 + Math.sin(time * 14) * 0.08;
    this.boilerFire.scale.set(fireScale, fireScale, 1);

    const smokeIntensity = Math.max(0.18, fuelRatio);
    for (const p of this.smokeSprites) {
      p.age += dt * (0.7 + smokeIntensity * 1.1);
      if (p.age > p.life) p.age = 0;
      const t = p.age / p.life;
      p.sprite.position.set(
        SHIP.STATIONS.chimney.x - t * 6.5,
        SHIP.UPPER_Y + 5.4 + t * 5.2,
        SHIP.STATIONS.chimney.z + Math.sin(t * 4.2 + p.life) * 0.45
      );
      const sc = 1.4 + t * (3.2 + smokeIntensity * 2.5);
      p.sprite.scale.set(sc, sc, 1);
      p.sprite.material.opacity = Math.sin(t * Math.PI) * (0.28 + smokeIntensity * 0.4);
      const shade = fuelRatio > 0.7 ? 0x626c75 : 0xecf2f6;
      p.sprite.material.color.setHex(shade);
    }

    for (const d of this.leakDrops) {
      d.mesh.visible = this.leaking && !!leakPos;
      if (this.leaking && leakPos) {
        d.phase = (d.phase + dt * 1.9) % 1;
        d.mesh.position.set(
          leakPos.x + Math.sin(d.phase * 12 + d.mesh.id) * 0.55,
          leakPos.y + Math.sin(d.phase * Math.PI) * 1.85,
          leakPos.z + Math.cos(d.phase * 10 + d.mesh.id) * 0.55
        );
      }
    }

    const targetRoll = steerInput * 0.08 + impactRoll;
    const waveRoll = Math.sin(time * 1.5) * (0.014 + waveAmp * 0.055);
    const wavePitch = Math.cos(time * 1.2) * (0.01 + waveAmp * 0.038);
    this.group.rotation.x += (targetRoll + waveRoll - this.group.rotation.x) * Math.min(1, dt * 6.5);
    this.group.rotation.z += (wavePitch - this.group.rotation.z) * Math.min(1, dt * 4.5);
    this.group.rotation.y += (impactYaw - this.group.rotation.y) * Math.min(1, dt * 7.5);
    this.group.position.y = Math.sin(time * 1.8) * (0.05 + waveAmp * 0.1);
  }
}
