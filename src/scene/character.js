import * as THREE from 'three';

function createLabelSprite(text, colorHex = '#ffffff', isLocal = false, isDuckMate = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = isDuckMate
    ? 'rgba(220, 38, 38, 0.88)'
    : isLocal
      ? 'rgba(255, 209, 102, 0.94)'
      : 'rgba(15, 23, 42, 0.74)';
  ctx.beginPath();
  ctx.roundRect(18, 12, 220, 40, 20);
  ctx.fill();

  ctx.strokeStyle = isDuckMate ? '#fca5a5' : (isLocal ? '#ffffff' : colorHex);
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isLocal && !isDuckMate ? '#0f172a' : '#ffffff';
  ctx.fillText(text.slice(0, 10), 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.25, 0.56, 1);
  return sprite;
}

function createEmoteSprite(symbol) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(64, 60, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '60px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 64, 64);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.15, 1.15, 1);
  return sprite;
}

function buildHat(hatStyle, accentColor) {
  const hat = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 });
  const navyMat = new THREE.MeshStandardMaterial({ color: '#1d3557', roughness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.25, metalness: 0.4 });
  const brownMat = new THREE.MeshStandardMaterial({ color: '#8d5524', roughness: 0.65 });
  const blackMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 });

  switch (hatStyle) {
    case 'captain': {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 14), navyMat);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.27, 0.18, 14), whiteMat);
      top.position.y = 0.1;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.24), navyMat);
      visor.position.set(0, -0.02, 0.24);
      const badge = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), goldMat);
      badge.position.set(0, 0.11, 0.29);
      hat.add(brim, top, visor, badge);
      break;
    }
    case 'detective': {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.06, 14), brownMat);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), brownMat);
      crown.scale.set(1, 0.9, 1.25);
      crown.position.y = 0.08;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 12), blackMat);
      band.position.y = 0.04;
      hat.add(brim, crown, band);
      break;
    }
    case 'chef': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12), whiteMat);
      base.position.y = 0.08;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), whiteMat);
      puff.scale.y = 0.72;
      puff.position.y = 0.28;
      hat.add(base, puff);
      break;
    }
    case 'pirate': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.22, 3), blackMat);
      base.rotation.y = Math.PI / 2;
      base.position.y = 0.09;
      const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), whiteMat);
      emblem.position.set(0, 0.1, 0.24);
      hat.add(base, emblem);
      break;
    }
    case 'tophat': {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 14), blackMat);
      const tall = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.38, 14), blackMat);
      tall.position.y = 0.2;
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.228, 0.07, 14), new THREE.MeshStandardMaterial({ color: '#e63946' }));
      ribbon.position.y = 0.08;
      hat.add(brim, tall, ribbon);
      break;
    }
    case 'sailor':
    default: {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.26, 0.18, 14), whiteMat);
      cap.position.y = 0.08;
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.27, 0.06, 14), navyMat);
      ribbon.position.y = 0.03;
      hat.add(cap, ribbon);
      break;
    }
  }
  return hat;
}

export function createCharacterMesh(playerData, isLocal = false, isDuckMate = false) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const featherMat = new THREE.MeshStandardMaterial({
    color: playerData.color,
    roughness: 0.5,
    transparent: true,
    opacity: 1.0
  });
  const billMat = new THREE.MeshStandardMaterial({
    color: '#fb8500',
    roughness: 0.35,
    transparent: true,
    opacity: 1.0
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1e293b' });
  const blushMat = new THREE.MeshBasicMaterial({ color: '#ff99ac', transparent: true, opacity: 0.65 });

  // Plump oval goose/duck body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.44, 14, 12), featherMat);
  body.scale.set(0.96, 1.0, 1.18);
  body.position.set(0, 0.58, -0.02);
  body.castShadow = true;
  bodyPivot.add(body);

  // Cute upturned tail tuft
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 8), featherMat);
  tail.position.set(0, 0.72, -0.52);
  tail.rotation.x = -Math.PI * 0.35;
  bodyPivot.add(tail);

  // Graceful neck + round head (unmistakably Goose Goose Duck!)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.56, 12), featherMat);
  neck.position.set(0, 1.1, 0.14);
  neck.castShadow = true;
  bodyPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), featherMat);
  head.position.set(0, 1.42, 0.16);
  head.castShadow = true;
  bodyPivot.add(head);

  // Flat bright orange duck bill
  const bill = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.32), billMat);
  bill.position.set(0, 1.37, 0.44);
  bodyPivot.add(bill);

  // Round glossy eyes
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), eyeMat);
  eyeL.position.set(-0.12, 1.48, 0.38);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.12;
  bodyPivot.add(eyeL, eyeR);

  // Rosy blush cheeks
  const blushL = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 6), blushMat);
  blushL.scale.set(1, 0.6, 0.4);
  blushL.position.set(-0.17, 1.38, 0.35);
  const blushR = blushL.clone();
  blushR.position.x = 0.17;
  bodyPivot.add(blushL, blushR);

  // Hat on top of head
  const hat = buildHat(playerData.hat, playerData.color);
  hat.position.set(0, 1.66, 0.16);
  bodyPivot.add(hat);

  // Stubby side wings
  const wingGeo = new THREE.SphereGeometry(0.2, 10, 8);
  const wingL = new THREE.Mesh(wingGeo, featherMat);
  wingL.scale.set(0.42, 0.85, 1.35);
  wingL.position.set(-0.42, 0.64, -0.02);
  wingL.rotation.z = 0.25;
  wingL.castShadow = true;
  const wingR = wingL.clone();
  wingR.position.x = 0.42;
  wingR.rotation.z = -0.25;
  bodyPivot.add(wingL, wingR);

  // Orange webbed feet
  const footGeo = new THREE.BoxGeometry(0.2, 0.08, 0.34);
  const footL = new THREE.Mesh(footGeo, billMat);
  footL.position.set(-0.19, 0.06, 0.1);
  const footR = footL.clone();
  footR.position.x = 0.19;
  bodyPivot.add(footL, footR);

  // Local player golden ring under feet
  if (isLocal) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.74, 24),
      new THREE.MeshBasicMaterial({ color: '#ffd166', side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    root.add(ring);
  }

  // Name tag sprite
  let label = createLabelSprite(playerData.name, playerData.color, isLocal, isDuckMate);
  label.position.set(0, 2.38, 0);
  root.add(label);

  return {
    root,
    bodyPivot,
    armL: wingL,
    armR: wingR,
    footL,
    footR,
    featherMat,
    billMat,
    label,
    isLocal,
    isDuckMate,
    emoteSprite: null,
    currentEmote: null,
    targetPos: new THREE.Vector3(playerData.x, playerData.y, playerData.z),
    targetYaw: playerData.yaw || 0,
    setDuckMate(flag) {
      if (this.isDuckMate === flag) return;
      this.isDuckMate = flag;
      this.root.remove(this.label);
      this.label.material.map?.dispose();
      this.label.material.dispose();
      this.label = createLabelSprite(this.data?.name || playerData.name, playerData.color, this.isLocal, flag);
      this.label.position.set(0, 2.38, 0);
      this.root.add(this.label);
    },
    setGhostMode(isGhost) {
      this.featherMat.opacity = isGhost ? 0.38 : 1.0;
      this.billMat.opacity = isGhost ? 0.38 : 1.0;
    },
    setEmote(symbol) {
      if (this.currentEmote === symbol) return;
      if (this.emoteSprite) {
        this.root.remove(this.emoteSprite);
        this.emoteSprite.material.map?.dispose();
        this.emoteSprite.material.dispose();
        this.emoteSprite = null;
      }
      this.currentEmote = symbol;
      if (symbol) {
        this.emoteSprite = createEmoteSprite(symbol);
        this.emoteSprite.position.set(0, 3.0, 0);
        this.root.add(this.emoteSprite);
      }
    }
  };
}

/**
 * Cartoon knocked-out goose/duck body left behind on deck for other players to REPORT!
 */
export function createBodyMesh(bodyData) {
  const g = new THREE.Group();
  const featherMat = new THREE.MeshStandardMaterial({ color: bodyData.color || '#f8fafc', roughness: 0.55 });
  const billMat = new THREE.MeshStandardMaterial({ color: '#fb8500', roughness: 0.4 });

  // Lying-flat plump oval body + little feet poking up
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), featherMat);
  torso.scale.set(1.05, 0.52, 1.3);
  torso.position.y = 0.22;
  torso.castShadow = true;
  g.add(torso);

  const footL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.28), billMat);
  footL.position.set(-0.18, 0.46, -0.3);
  footL.rotation.x = 0.8;
  const footR = footL.clone();
  footR.position.x = 0.18;
  g.add(footL, footR);

  // Subtle red alert ring on the floor under the body so players can spot it clearly
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.86, 24),
    new THREE.MeshBasicMaterial({ color: '#ef4444', side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  // Floating spinning stars ring above body
  const stars = new THREE.Group();
  const starMat = new THREE.MeshBasicMaterial({ color: '#ffd166' });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), starMat);
    s.position.set(Math.cos(a) * 0.42, 0.9, Math.sin(a) * 0.42);
    stars.add(s);
  }
  g.add(stars);
  g.userData = { stars, ring };

  return g;
}
