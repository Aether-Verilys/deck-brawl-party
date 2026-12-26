import * as THREE from 'three';

function createLabelSprite(text, colorHex = '#ffffff', isLocal = false, isEnemyMate = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = isEnemyMate
    ? 'rgba(220, 38, 38, 0.88)'
    : isLocal
      ? 'rgba(255, 209, 102, 0.94)'
      : 'rgba(15, 23, 42, 0.74)';
  ctx.beginPath();
  ctx.roundRect(18, 12, 220, 40, 20);
  ctx.fill();

  ctx.strokeStyle = isEnemyMate ? '#fca5a5' : (isLocal ? '#ffffff' : colorHex);
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isLocal && !isEnemyMate ? '#0f172a' : '#ffffff';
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
  const goldMat = new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.25, metalness: 0.5 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.5 });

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
    case 'bucket': {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.08, 14), accentMat);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 14), accentMat);
      crown.position.y = 0.12;
      hat.add(brim, crown);
      break;
    }
    case 'visor': {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 14, 1, true), whiteMat);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.28), accentMat);
      visor.position.set(0, -0.02, 0.24);
      hat.add(band, visor);
      break;
    }
    case 'pirate': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.2, 3), navyMat);
      base.rotation.y = Math.PI / 2;
      base.position.y = 0.08;
      const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), whiteMat);
      emblem.position.set(0, 0.1, 0.24);
      hat.add(base, emblem);
      break;
    }
    case 'crown_hat': {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.16, 10), goldMat);
      band.position.y = 0.08;
      hat.add(band);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 6), goldMat);
        sp.position.set(Math.cos(a) * 0.18, 0.22, Math.sin(a) * 0.18);
        hat.add(sp);
      }
      break;
    }
    case 'sailor':
    default: {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.18, 14), whiteMat);
      cap.position.y = 0.08;
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 14), navyMat);
      ribbon.position.y = 0.03;
      hat.add(cap, ribbon);
      break;
    }
  }
  return hat;
}

const ANIMAL_PALETTES = {
  cat: { main: '#ffb703', belly: '#fff3b0', snout: '#ffe8d6', nose: '#ff758f' },
  shiba: { main: '#fb8500', belly: '#fff8e7', snout: '#fff8e7', nose: '#1e293b' },
  panda: { main: '#f8fafc', belly: '#1e293b', snout: '#ffffff', nose: '#1e293b' },
  rabbit: { main: '#ffafcc', belly: '#fff0f6', snout: '#ffffff', nose: '#ff4d6d' },
  fox: { main: '#e76f51', belly: '#fff3e0', snout: '#fff8f0', nose: '#1e293b' },
  bear: { main: '#bc6c25', belly: '#dda15e', snout: '#fefae0', nose: '#1e293b' },
  frog: { main: '#52b788', belly: '#d8f3dc', snout: '#95d5b2', nose: '#1b4332' },
  penguin: { main: '#1d3557', belly: '#ffffff', snout: '#fb8500', nose: '#fb8500' }
};

export function createCharacterMesh(playerData, isLocal = false, isEnemyMate = false) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Map Lifeboat profession ID to its 3D animal avatar model
  const avatarMap = {
    captain: 'shiba', firstmate: 'fox', noble: 'cat', cook: 'bear',
    doctor: 'rabbit', mechanic: 'panda', kid: 'frog', steward: 'penguin'
  };
  const animal = avatarMap[playerData.animal] || playerData.animal || 'cat';
  const pal = ANIMAL_PALETTES[animal] || ANIMAL_PALETTES.cat;

  const mainMat = new THREE.MeshStandardMaterial({ color: pal.main, roughness: 0.55 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: pal.belly, roughness: 0.6 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: pal.snout, roughness: 0.55 });
  const noseMat = new THREE.MeshStandardMaterial({ color: pal.nose, roughness: 0.4 });
  const blackMat = new THREE.MeshBasicMaterial({ color: '#1e293b' });
  const scarfMat = new THREE.MeshStandardMaterial({ color: playerData.color || '#ff5a5f', roughness: 0.45 });

  // Chubby animal torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.34, 6, 14), mainMat);
  torso.position.y = 0.56;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Cute belly patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), bellyMat);
  belly.scale.set(0.95, 1.08, 0.55);
  belly.position.set(0, 0.54, 0.2);
  bodyPivot.add(belly);

  // Color-coded sailor scarf around neck!
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 8, 16), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.92;
  bodyPivot.add(scarf);

  // Round animal head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), mainMat);
  head.position.set(0, 1.24, 0.02);
  head.castShadow = true;
  bodyPivot.add(head);

  // Snout / Beak
  if (animal === 'penguin') {
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 8), snoutMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 1.2, 0.42);
    bodyPivot.add(beak);
  } else if (animal === 'frog') {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), snoutMat);
    cheek.scale.set(1.25, 0.55, 0.7);
    cheek.position.set(0, 1.15, 0.22);
    bodyPivot.add(cheek);
  } else {
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), snoutMat);
    snout.scale.set(1.15, 0.85, 0.85);
    snout.position.set(0, 1.18, 0.32);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), noseMat);
    nose.position.set(0, 1.23, 0.43);
    bodyPivot.add(snout, nose);
  }

  // Eyes (special patches for Panda & big top eyes for Frog!)
  if (animal === 'frog') {
    const bulgeGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const bL = new THREE.Mesh(bulgeGeo, mainMat);
    bL.position.set(-0.18, 1.54, 0.16);
    const bR = bL.clone();
    bR.position.x = 0.18;
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), blackMat);
    eL.position.set(-0.18, 1.55, 0.25);
    const eR = eL.clone();
    eR.position.x = 0.18;
    bodyPivot.add(bL, bR, eL, eR);
  } else {
    if (animal === 'panda') {
      const patchMat = new THREE.MeshBasicMaterial({ color: '#1e293b' });
      const pL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), patchMat);
      pL.scale.set(1.1, 1.25, 0.4);
      pL.position.set(-0.14, 1.29, 0.31);
      const pR = pL.clone();
      pR.position.x = 0.14;
      bodyPivot.add(pL, pR);
    }
    const eyeMat = animal === 'panda' ? new THREE.MeshBasicMaterial({ color: '#ffffff' }) : blackMat;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
    eyeL.position.set(-0.14, 1.3, 0.34);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.14;
    bodyPivot.add(eyeL, eyeR);
  }

  // Animal-specific Ears!
  if (animal === 'cat' || animal === 'fox' || animal === 'shiba') {
    const earGeo = new THREE.ConeGeometry(0.12, 0.26, 4);
    const earL = new THREE.Mesh(earGeo, mainMat);
    earL.position.set(-0.22, 1.58, 0);
    earL.rotation.z = 0.28;
    const earR = earL.clone();
    earR.position.x = 0.22;
    earR.rotation.z = -0.28;
    bodyPivot.add(earL, earR);
  } else if (animal === 'panda' || animal === 'bear') {
    const earMat = animal === 'panda' ? new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 }) : mainMat;
    const earL = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), earMat);
    earL.position.set(-0.26, 1.54, 0);
    const earR = earL.clone();
    earR.position.x = 0.26;
    bodyPivot.add(earL, earR);
  } else if (animal === 'rabbit') {
    const earGeo = new THREE.CapsuleGeometry(0.075, 0.34, 4, 8);
    const earL = new THREE.Mesh(earGeo, mainMat);
    earL.position.set(-0.15, 1.72, 0);
    earL.rotation.z = 0.16;
    const earR = earL.clone();
    earR.position.x = 0.15;
    earR.rotation.z = -0.16;
    bodyPivot.add(earL, earR);
  }

  // Cute Tail
  if (animal === 'cat' || animal === 'fox') {
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.34, 4, 8), mainMat);
    tail.position.set(0, 0.45, -0.44);
    tail.rotation.x = -0.85;
    bodyPivot.add(tail);
  } else if (animal === 'rabbit' || animal === 'panda' || animal === 'bear') {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), snoutMat);
    puff.position.set(0, 0.38, -0.38);
    bodyPivot.add(puff);
  }

  // Hat (sits neatly on head)
  const hat = buildHat(playerData.hat, playerData.color || '#ff5a5f');
  hat.position.set(0, animal === 'rabbit' ? 1.56 : 1.58, 0.02);
  bodyPivot.add(hat);

  // Arms / Paws / Flippers
  const armGeo = animal === 'penguin'
    ? new THREE.BoxGeometry(0.1, 0.36, 0.2)
    : new THREE.CapsuleGeometry(0.11, 0.24, 4, 8);
  const armL = new THREE.Mesh(armGeo, mainMat);
  armL.position.set(-0.44, 0.62, 0);
  armL.rotation.z = 0.3;
  armL.castShadow = true;
  const armR = armL.clone();
  armR.position.x = 0.44;
  armR.rotation.z = -0.3;
  bodyPivot.add(armL, armR);

  // Feet
  const footMat = animal === 'penguin' ? snoutMat : mainMat;
  const footGeo = new THREE.SphereGeometry(0.14, 8, 8);
  const footL = new THREE.Mesh(footGeo, footMat);
  footL.scale.set(1, 0.65, 1.3);
  footL.position.set(-0.18, 0.1, 0.06);
  const footR = footL.clone();
  footR.position.x = 0.18;
  bodyPivot.add(footL, footR);

  // Local player ring under feet
  if (isLocal) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.75, 24),
      new THREE.MeshBasicMaterial({ color: '#ffd166', side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    root.add(ring);
  }

  // Repair Shield Bubble (visible when player completes a stabilization task!)
  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 18, 14),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.26,
      wireframe: false,
      depthWrite: false
    })
  );
  shieldBubble.position.y = 0.88;
  shieldBubble.visible = false;
  root.add(shieldBubble);

  let label = createLabelSprite(playerData.name, playerData.color, isLocal, isEnemyMate);
  label.position.set(0, 2.38, 0);
  root.add(label);

  return {
    root,
    bodyPivot,
    armL,
    armR,
    footL,
    footR,
    shieldBubble,
    label,
    isLocal,
    isEnemyMate,
    emoteSprite: null,
    currentEmote: null,
    targetPos: new THREE.Vector3(playerData.x, playerData.y, playerData.z),
    targetYaw: playerData.yaw || 0,
    setEnemyMate(flag) {
      if (this.isEnemyMate === flag) return;
      this.isEnemyMate = flag;
      this.root.remove(this.label);
      this.label.material.map?.dispose();
      this.label.material.dispose();
      this.label = createLabelSprite(this.data?.name || playerData.name, playerData.color, this.isLocal, flag);
      this.label.position.set(0, 2.38, 0);
      this.root.add(this.label);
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
