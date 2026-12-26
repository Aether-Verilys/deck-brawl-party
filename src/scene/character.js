import * as THREE from 'three';
import { PROFESSIONS } from '../../shared/constants.js';

function createAnimatedLabelSprite(text, accentHex = '#ffffff', isLocal = false, isRival = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 68;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 68);

  // Drop shadow pill
  ctx.fillStyle = isRival
    ? 'rgba(220, 38, 38, 0.92)'
    : isLocal
      ? 'rgba(255, 209, 102, 0.96)'
      : 'rgba(15, 23, 42, 0.8)';
  ctx.beginPath();
  ctx.roundRect(24, 12, 208, 44, 22);
  ctx.fill();

  ctx.strokeStyle = isRival ? '#fca5a5' : (isLocal ? '#ffffff' : accentHex);
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = 'bold 26px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isLocal && !isRival ? '#0f172a' : '#ffffff';
  ctx.fillText(text.slice(0, 8), 128, 35);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.62, 1);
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
  sprite.scale.set(1.18, 1.18, 1);
  return sprite;
}

// Distinct silhouette + uniform + signature hat + prop for all 8 Lifeboat Crew Professions!
const CREW_LOOKS = {
  captain:   { suit: '#1d3557', trim: '#ffd166', pants: '#0f172a', skin: '#f5cfa8', scale: 1.04 },
  firstmate: { suit: '#334155', trim: '#e63946', pants: '#1e293b', skin: '#efc198', scale: 1.06 },
  noble:     { suit: '#9d174d', trim: '#fcd34d', pants: '#831843', skin: '#ffe2cc', scale: 0.98 },
  cook:      { suit: '#f8fafc', trim: '#ef4444', pants: '#334155', skin: '#f4c7a1', scale: 1.08 },
  doctor:    { suit: '#ffffff', trim: '#14b8a6', pants: '#0f766e', skin: '#f8d5b8', scale: 1.0 },
  mechanic:  { suit: '#2563eb', trim: '#facc15', pants: '#1d4ed8', skin: '#e8b48a', scale: 1.02 },
  kid:       { suit: '#facc15', trim: '#f97316', pants: '#0284c7', skin: '#ffe0c4', scale: 0.80 },
  steward:   { suit: '#b91c1c', trim: '#ffd166', pants: '#1e293b', skin: '#f6cfad', scale: 0.96 }
};

export function createCharacterMesh(playerData, isLocal = false, isRival = false) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const profId = playerData.animal || 'captain';
  const profMeta = PROFESSIONS.find(p => p.id === profId) || PROFESSIONS[0];
  const look = CREW_LOOKS[profId] || CREW_LOOKS.captain;

  bodyPivot.scale.setScalar(look.scale);

  const suitMat = new THREE.MeshStandardMaterial({ color: look.suit, roughness: 0.48 });
  const trimMat = new THREE.MeshStandardMaterial({ color: look.trim, roughness: 0.35, metalness: 0.25 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: look.pants, roughness: 0.6 });
  const skinMat = new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.55 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.25, metalness: 0.7 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });

  // === TORSO / UNIFORM ===
  const torso = new THREE.Mesh(
    profId === 'noble'
      ? new THREE.CylinderGeometry(0.30, 0.50, 0.76, 12)
      : new THREE.CapsuleGeometry(0.35, 0.38, 6, 14),
    suitMat
  );
  torso.position.y = profId === 'noble' ? 0.56 : 0.68;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Accent scarf/collar/belt for player-chosen color differentiation
  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(0.35, 0.065, 6, 16),
    new THREE.MeshStandardMaterial({ color: playerData.color || look.trim, roughness: 0.4 })
  );
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.56;
  bodyPivot.add(belt);

  // === HEAD & EXPRESSIVE FACE ===
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 14, 12), skinMat);
  head.position.set(0, 1.32, 0.02);
  head.castShadow = true;
  bodyPivot.add(head);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), eyeMat);
  eyeL.position.set(-0.11, 1.35, 0.31);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.11;
  bodyPivot.add(eyeL, eyeR);

  // === DISTINCT PROFESSION HEADGEAR & PROPS ===
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.28, 4, 8), suitMat);
  armL.position.set(-0.42, 0.74, 0);
  armL.rotation.z = 0.24;
  armL.castShadow = true;
  const armR = armL.clone();
  armR.position.x = 0.42;
  armR.rotation.z = -0.24;
  bodyPivot.add(armL, armR);

  if (profId === 'captain') {
    // White peaked captain cap with gold badge + epaulets + mustache!
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 14), darkMat);
    brim.position.set(0, 1.59, 0.03);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.30, 0.20, 14), whiteMat);
    top.position.set(0, 1.70, 0.02);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.24), darkMat);
    visor.position.set(0, 1.57, 0.27);
    const badge = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), goldMat);
    badge.position.set(0, 1.70, 0.32);
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 0.12), darkMat);
    beard.position.set(0, 1.22, 0.31);
    // Golden shoulder epaulets
    const epL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.22), goldMat);
    epL.position.set(-0.36, 1.00, 0);
    const epR = epL.clone(); epR.position.x = 0.36;
    bodyPivot.add(brim, top, visor, badge, beard, epL, epR);
  } else if (profId === 'firstmate') {
    // Navy sailor beanie + thick crimson scarf + spyglass in right hand!
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.30, 0.18, 12), darkMat);
    cap.position.set(0, 1.62, 0);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.09, 8, 14), trimMat);
    scarf.rotation.x = Math.PI / 2; scarf.position.set(0, 1.04, 0.02);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.45, 10), goldMat);
    glass.rotation.x = Math.PI / 2; glass.position.set(0.46, 0.72, 0.28);
    bodyPivot.add(cap, scarf, glass);
  } else if (profId === 'noble') {
    // Sparkling gold tiara + pearl necklace + glowing fan/purse!
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.14, 10), goldMat);
    crown.position.set(0, 1.66, 0.02);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshStandardMaterial({ color: '#ec4899', emissive: '#db2777', emissiveIntensity: 0.6 }));
    gem.position.set(0, 1.76, 0.14);
    const necklace = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 14), whiteMat);
    necklace.rotation.x = Math.PI / 2; necklace.position.set(0, 1.05, 0.04);
    const purse = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.12), goldMat);
    purse.position.set(0.5, 0.56, 0.14);
    bodyPivot.add(crown, gem, necklace, purse);
  } else if (profId === 'cook') {
    // Tall iconic puffy white Chef Toque + red neckerchief + shiny ladle!
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.22, 12), whiteMat);
    base.position.set(0, 1.64, 0);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), whiteMat);
    puff.scale.y = 0.72; puff.position.set(0, 1.88, 0);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.55, 0.08), whiteMat);
    apron.position.set(0, 0.52, 0.34);
    const ladleStick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.56, 6), new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.8 }));
    ladleStick.position.set(0.46, 0.86, 0.18); ladleStick.rotation.x = 0.5;
    const ladleHead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9 }));
    ladleHead.position.set(0.46, 1.08, 0.32);
    bodyPivot.add(base, puff, apron, ladleStick, ladleHead);
  } else if (profId === 'doctor') {
    // Medical cap with bright red cross + teal stethoscope loop!
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.16, 12), whiteMat);
    cap.position.set(0, 1.62, 0);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.04), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    crossH.position.set(0, 1.63, 0.29);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.04), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    crossV.position.set(0, 1.63, 0.29);
    const steth = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 14), trimMat);
    steth.rotation.x = Math.PI / 2; steth.position.set(0, 1.02, 0.05);
    bodyPivot.add(cap, crossH, crossV, steth);
  } else if (profId === 'mechanic') {
    // Bright yellow hard hat + headlamp + heavy wrench!
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 10, 0, Math.PI * 2, 0, Math.PI / 1.8), trimMat);
    hat.position.set(0, 1.44, 0.02);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 14), trimMat);
    rim.position.set(0, 1.54, 0.04);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
    lamp.position.set(0, 1.62, 0.33);
    const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 0.06), new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.8 }));
    wrench.position.set(0.48, 0.82, 0.18); wrench.rotation.x = 0.3;
    bodyPivot.add(hat, rim, lamp, wrench);
  } else if (profId === 'kid') {
    // Cute propeller beanie cap + oversized red school backpack!
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ef4444' }));
    beanie.position.set(0, 1.45, 0.02);
    const prop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.08), trimMat);
    prop.position.set(0, 1.81, 0.02);
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.28), new THREE.MeshStandardMaterial({ color: '#ef4444' }));
    pack.position.set(0, 0.72, -0.34);
    bodyPivot.add(beanie, prop, pack);
  } else if (profId === 'steward') {
    // Crimson pillbox bellhop cap + silver serving tray in right hand!
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.18, 12), suitMat);
    cap.position.set(0, 1.64, 0.06); cap.rotation.x = -0.18;
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.05, 12), goldMat);
    strap.position.set(0, 1.58, 0.05); strap.rotation.x = -0.18;
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.05, 14), new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.85 }));
    tray.position.set(0.48, 0.82, 0.24);
    bodyPivot.add(cap, strap, tray);
  }

  // Legs / Shoes
  const footGeo = new THREE.SphereGeometry(0.14, 8, 8);
  const footL = new THREE.Mesh(footGeo, pantsMat);
  footL.scale.set(1, 0.68, 1.35);
  footL.position.set(-0.18, 0.12, 0.04);
  const footR = footL.clone();
  footR.position.x = 0.18;
  bodyPivot.add(footL, footR);

  // Local player ring under feet
  if (isLocal) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.8, 24),
      new THREE.MeshBasicMaterial({ color: '#ffd166', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    root.add(ring);
  }

  // Animated floating nameplate displaying ONLY ICON + PROFESSION!
  const labelText = `${profMeta.icon} ${profMeta.name}`;
  let label = createAnimatedLabelSprite(labelText, playerData.color || look.trim, isLocal, isRival);
  label.position.set(0, 2.52, 0);
  root.add(label);

  // Invisible dummy shield placeholder to avoid breaking existing refs if any
  const shieldBubble = new THREE.Group();
  shieldBubble.visible = false;
  root.add(shieldBubble);

  return {
    root,
    bodyPivot,
    armL,
    armR,
    footL,
    footR,
    shieldBubble,
    label,
    labelBaseY: 2.52,
    isLocal,
    isEnemyMate: isRival,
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
      this.label = createAnimatedLabelSprite(labelText, playerData.color || look.trim, this.isLocal, flag);
      this.label.position.set(0, this.labelBaseY, 0);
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
        this.emoteSprite.position.set(0, 3.15, 0);
        this.root.add(this.emoteSprite);
      }
    }
  };
}
