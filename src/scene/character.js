import * as THREE from 'three';

function createLabelSprite(text, colorHex = '#ffffff', isLocal = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);

  // Pill background
  ctx.fillStyle = isLocal ? 'rgba(255, 209, 102, 0.94)' : 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.roundRect(18, 12, 220, 40, 20);
  ctx.fill();

  ctx.strokeStyle = isLocal ? '#ffffff' : colorHex;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isLocal ? '#0f172a' : '#ffffff';
  ctx.fillText(text.slice(0, 10), 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.3, 0.58, 1);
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
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.5 });

  switch (hatStyle) {
    case 'captain': {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 14), navyMat);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.38, 0.24, 14), whiteMat);
      top.position.y = 0.14;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.28), navyMat);
      visor.position.set(0, -0.02, 0.35);
      const badge = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), goldMat);
      badge.position.set(0, 0.16, 0.4);
      hat.add(brim, top, visor, badge);
      break;
    }
    case 'bucket': {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.1, 14), accentMat);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.32, 14), accentMat);
      crown.position.y = 0.18;
      hat.add(brim, crown);
      break;
    }
    case 'visor': {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.12, 14, 1, true), whiteMat);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.36), accentMat);
      visor.position.set(0, -0.02, 0.32);
      hat.add(band, visor);
      break;
    }
    case 'pirate': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.42, 0.26, 3), navyMat);
      base.rotation.y = Math.PI / 2;
      base.position.y = 0.12;
      const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), whiteMat);
      emblem.position.set(0, 0.14, 0.34);
      hat.add(base, emblem);
      break;
    }
    case 'bandana': {
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 12), accentMat);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), accentMat);
      knot.position.set(0, 0, -0.44);
      hat.add(wrap, knot);
      break;
    }
    case 'sailor':
    default: {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.24, 14), whiteMat);
      cap.position.y = 0.12;
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.38, 0.08, 14), navyMat);
      ribbon.position.y = 0.04;
      hat.add(cap, ribbon);
      break;
    }
  }
  return hat;
}

export function createCharacterMesh(playerData, isLocal = false) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const outfitMat = new THREE.MeshStandardMaterial({ color: playerData.color, roughness: 0.42 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#ffe5d0', roughness: 0.55 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1e293b' });

  // Torso (cute bean capsule)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.42, 6, 14), outfitMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Sailor collar stripe
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 6, 14), whiteMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.02;
  bodyPivot.add(collar);

  // Face patch
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 10), skinMat);
  face.scale.set(1.0, 0.85, 0.72);
  face.position.set(0, 1.12, 0.22);
  bodyPivot.add(face);

  // Expressive eyes
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), eyeMat);
  eyeL.position.set(-0.12, 1.16, 0.44);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.12;
  bodyPivot.add(eyeL, eyeR);

  // Hat
  const hat = buildHat(playerData.hat, playerData.color);
  hat.position.y = 1.38;
  bodyPivot.add(hat);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.12, 0.28, 4, 8);
  const armL = new THREE.Mesh(armGeo, outfitMat);
  armL.position.set(-0.48, 0.78, 0);
  armL.rotation.z = 0.3;
  armL.castShadow = true;
  const armR = armL.clone();
  armR.position.x = 0.48;
  armR.rotation.z = -0.3;
  bodyPivot.add(armL, armR);

  // Feet
  const footGeo = new THREE.SphereGeometry(0.16, 8, 8);
  const footMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 });
  const footL = new THREE.Mesh(footGeo, footMat);
  footL.scale.set(1, 0.7, 1.3);
  footL.position.set(-0.19, 0.14, 0.05);
  const footR = footL.clone();
  footR.position.x = 0.19;
  bodyPivot.add(footL, footR);

  // Local player ring under feet
  if (isLocal) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.76, 24),
      new THREE.MeshBasicMaterial({ color: '#ffd166', side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    root.add(ring);
  }

  // Name tag sprite
  const label = createLabelSprite(playerData.name, playerData.color, isLocal);
  label.position.set(0, 2.25, 0);
  root.add(label);

  // Mini crown indicator when wearing crown
  const crownGroup = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffd166', emissive: '#f59e0b', emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.7
  });
  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.22, 10), goldMat);
  crownGroup.add(crownBand);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 6), goldMat);
    spike.position.set(Math.cos(a) * 0.22, 0.2, Math.sin(a) * 0.22);
    crownGroup.add(spike);
  }
  crownGroup.position.set(0, 1.82, 0);
  crownGroup.visible = false;
  root.add(crownGroup);

  return {
    root,
    bodyPivot,
    armL,
    armR,
    footL,
    footR,
    crownGroup,
    emoteSprite: null,
    currentEmote: null,
    targetPos: new THREE.Vector3(playerData.x, playerData.y, playerData.z),
    targetYaw: playerData.yaw || 0,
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
        this.emoteSprite.position.set(0, 2.95, 0);
        this.root.add(this.emoteSprite);
      }
    }
  };
}
