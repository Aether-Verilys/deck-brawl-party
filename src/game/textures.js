import * as THREE from 'three';

const loader = new THREE.TextureLoader();

export function loadRepeatTexture(url, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = loader.load(url, (t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRivetedIronTextures(repeatX = 2, repeatY = 2) {
  const size = 256;
  const col = document.createElement('canvas');
  const bmp = document.createElement('canvas');
  col.width = bmp.width = size;
  col.height = bmp.height = size;
  const c = col.getContext('2d');
  const b = bmp.getContext('2d');

  // Base weathered dark steel
  c.fillStyle = '#2c3740';
  c.fillRect(0, 0, size, size);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, size, size);

  // Subtle metallic grain & rust patches
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 5;
    c.fillStyle = Math.random() < 0.14
      ? 'rgba(128, 66, 36, 0.14)'
      : `rgba(${32 + Math.random() * 35}, ${44 + Math.random() * 35}, ${54 + Math.random() * 35}, 0.18)`;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }

  // Plate seams
  const step = 128;
  c.strokeStyle = 'rgba(12, 18, 22, 0.72)';
  c.lineWidth = 3;
  b.strokeStyle = '#242424';
  b.lineWidth = 4;
  for (let p = 0; p <= size; p += step) {
    c.beginPath(); c.moveTo(0, p); c.lineTo(size, p); c.stroke();
    c.beginPath(); c.moveTo(p, 0); c.lineTo(p, size); c.stroke();
    b.beginPath(); b.moveTo(0, p); b.lineTo(size, p); b.stroke();
    b.beginPath(); b.moveTo(p, 0); b.lineTo(p, size); b.stroke();
  }

  // Rivets along seams
  for (let gy = 0; gy < size; gy += step) {
    for (let gx = 0; gx < size; gx += step) {
      for (let i = 14; i < step; i += 22) {
        const pts = [
          [gx + i, gy + 10],
          [gx + i, gy + step - 10],
          [gx + 10, gy + i],
          [gx + step - 10, gy + i],
        ];
        for (const [rx, ry] of pts) {
          c.fillStyle = '#485865';
          c.beginPath(); c.arc(rx, ry, 3.1, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#1b232a';
          c.beginPath(); c.arc(rx + 0.8, ry + 0.8, 1.8, 0, Math.PI * 2); c.fill();

          b.fillStyle = '#e5e5e5';
          b.beginPath(); b.arc(rx, ry, 3.2, 0, Math.PI * 2); b.fill();
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(col);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bmp);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);
  return { map, bumpMap };
}

export function createHullTimberTextures(repeatX = 6, repeatY = 2) {
  const size = 256;
  const col = document.createElement('canvas');
  const bmp = document.createElement('canvas');
  col.width = bmp.width = size;
  col.height = bmp.height = size;
  const c = col.getContext('2d');
  const b = bmp.getContext('2d');

  const planks = 6;
  const ph = size / planks;
  for (let i = 0; i < planks; i++) {
    const shade = 52 + ((i * 19) % 24);
    c.fillStyle = `rgb(${shade + 22}, ${shade + 2}, ${shade - 12})`;
    c.fillRect(0, i * ph, size, ph);
    b.fillStyle = `rgb(${120 + (i % 2) * 14}, ${120 + (i % 2) * 14}, ${120 + (i % 2) * 14})`;
    b.fillRect(0, i * ph, size, ph);

    // Wood grain lines
    for (let g = 0; g < 16; g++) {
      const y = i * ph + Math.random() * ph;
      c.strokeStyle = `rgba(24, 14, 8, ${0.08 + Math.random() * 0.14})`;
      c.lineWidth = 1 + Math.random() * 1.5;
      c.beginPath();
      c.moveTo(0, y);
      c.bezierCurveTo(size * 0.33, y + (Math.random() - 0.5) * 4, size * 0.66, y + (Math.random() - 0.5) * 4, size, y);
      c.stroke();
    }

    // Horizontal plank caulked seam
    c.fillStyle = '#19110b';
    c.fillRect(0, i * ph, size, 2.5);
    b.fillStyle = '#181818';
    b.fillRect(0, i * ph, size, 3);

    // Vertical butt joint + iron nails
    const jx = ((i * 97 + 45) % (size - 30)) + 15;
    c.fillRect(jx, i * ph, 2, ph);
    b.fillRect(jx, i * ph, 2.5, ph);
    for (const ny of [i * ph + ph * 0.3, i * ph + ph * 0.7]) {
      c.fillStyle = '#252b30';
      c.beginPath(); c.arc(jx - 6, ny, 2.2, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(jx + 8, ny, 2.2, 0, Math.PI * 2); c.fill();
    }
  }

  const map = new THREE.CanvasTexture(col);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bmp);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);
  return { map, bumpMap };
}

export function createSoftSmokeTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.35, 'rgba(235,240,245,0.55)');
  g.addColorStop(0.7, 'rgba(210,220,230,0.16)');
  g.addColorStop(1, 'rgba(200,210,220,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFoamStreakTexture() {
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(235, 250, 255, 0.72)');
  g.addColorStop(0.45, 'rgba(200, 238, 252, 0.34)');
  g.addColorStop(1, 'rgba(180, 225, 245, 0.0)');
  ctx.save();
  ctx.scale(1, 0.52);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h * 2);
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
