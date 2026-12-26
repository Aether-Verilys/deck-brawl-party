import * as THREE from 'three';
import { createCharacterMesh } from '../scene/character.js';

/**
 * Lightweight standalone spinning 3D character turntable for the random-profession reveal card!
 */
export function createCharacterPreview(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(190, 210, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 190 / 210, 0.1, 20);
  camera.position.set(0, 1.35, 3.6);
  camera.lookAt(0, 0.95, 0);

  scene.add(new THREE.HemisphereLight('#ffffff', '#94a3b8', 1.35));
  const key = new THREE.DirectionalLight('#fff8e7', 1.8);
  key.position.set(2.5, 4, 3);
  scene.add(key);

  let currentMesh = null;
  let currentProf = null;
  let animId = null;
  let angle = 0;

  const loop = () => {
    animId = requestAnimationFrame(loop);
    angle += 0.025;
    if (currentMesh) {
      currentMesh.root.rotation.y = angle;
      currentMesh.bodyPivot.position.y = Math.sin(angle * 2) * 0.06;
    }
    renderer.render(scene, camera);
  };
  loop();

  return {
    show(profId, color = '#ffd166') {
      if (currentProf === profId && currentMesh) return;
      currentProf = profId;
      if (currentMesh) scene.remove(currentMesh.root);
      currentMesh = createCharacterMesh({ name: '', animal: profId, color, hat: 'sailor' }, false, false);
      if (currentMesh.label) currentMesh.label.visible = false;
      currentMesh.root.position.y = 0.05;
      scene.add(currentMesh.root);
    },
    destroy() {
      if (animId) cancelAnimationFrame(animId);
      renderer.dispose();
    }
  };
}
