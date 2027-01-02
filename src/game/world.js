import * as THREE from 'three';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { VOYAGE, SHIP, getZoneAt } from './constants.js';
import { loadRepeatTexture, createFoamStreakTexture } from './textures.js';

export class SeaWorld {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.time = 0;
    this.nightFactor = 0;

    // 1. Official Three.js Preetham atmospheric Sky dome
    this.sky = new Sky();
    this.sky.scale.setScalar(260);
    scene.add(this.sky);
    this.skyUniforms = this.sky.material.uniforms;
    // Vivid cerulean daytime sky settings (Preetham Sky)
    this.skyUniforms.turbidity.value = 2.2;
    this.skyUniforms.rayleigh.value = 3.1;
    this.skyUniforms.mieCoefficient.value = 0.0018;
    this.skyUniforms.mieDirectionalG.value = 0.78;
    this.sunVec = new THREE.Vector3();

    // 2. Official Three.js reflective normal-mapped Water shader!
    const waterNormals = loadRepeatTexture('./textures/waternormals.jpg', 1, 1, false);
    const waterGeo = new THREE.PlaneGeometry(340, 340);
    this.water = new Water(waterGeo, {
      textureWidth: 512,
      textureHeight: 512,
      waterNormals,
      sunDirection: new THREE.Vector3(0.6, 0.5, -0.6).normalize(),
      sunColor: 0xffe4b0,
      waterColor: 0x0b4c6b,
      distortionScale: 2.6,
      fog: true,
    });
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = SHIP.WATER_Y;
    this.water.material.uniforms.size.value = 2.4;
    this.group.add(this.water);

    // 3. Soft feathered foam wake behind stern (no blocky rectangles!)
    this.foamTex = createFoamStreakTexture();
    this.wakeSprites = [];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.foamTex,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.0), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(-10.5 - i * 1.6, SHIP.WATER_Y + 0.09, 0);
      this.group.add(m);
      this.wakeSprites.push({ mesh: m, side: i % 2 === 0 ? 1 : -1, offset: i * 1.6 });
    }

    // 4. Atmospheric Fog (smooth exponential fog, NO polygon spheres!)
    this.fog = new THREE.FogExp2(0x9bcbe3, 0.0045);
    scene.fog = this.fog;

    // 5. Lights
    this.hemiLight = new THREE.HemisphereLight(0xdff3ff, 0x204054, 1.15);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1cc, 2.0);
    this.sunLight.position.set(28, 34, -18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 95;
    const sc = 24;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0006;
    scene.add(this.sunLight);

    this.moonLight = new THREE.DirectionalLight(0x88b4ff, 0.0);
    this.moonLight.position.set(-22, 26, 16);
    scene.add(this.moonLight);

    // Night moon disc & stars
    this.moonOrb = new THREE.Mesh(
      new THREE.SphereGeometry(2.8, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xe3eeff })
    );
    this.moonOrb.position.set(42, 34, -68);
    scene.add(this.moonOrb);

    const starGeo = new THREE.BufferGeometry();
    const starPts = [];
    for (let i = 0; i < 320; i++) {
      const r = 105 + Math.random() * 40;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      starPts.push(
        Math.sin(phi) * Math.cos(theta) * r,
        Math.cos(phi) * r * 0.85,
        Math.sin(phi) * Math.sin(theta) * r
      );
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPts, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.65,
      transparent: true,
      opacity: 0,
      fog: false,
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    scene.add(this.stars);

    // 6. Port A & Port B (Lighthouse!)
    this.portA = this._buildPort(false);
    this.portB = this._buildPort(true);
    this.group.add(this.portA);
    this.group.add(this.portB);

    // 7. Route obstacles & flotsam
    this.obstacles = [];
    this.crateTex = loadRepeatTexture('./textures/crate.gif', 1, 1, true);
    this._generateRoute();

    // Color interpolation targets
    this._dayWater = new THREE.Color(0x0c5474);
    this._nightWater = new THREE.Color(0x04131f);
    this._daySun = new THREE.Color(0xffe6b3);
    this._nightSun = new THREE.Color(0x7faeff);
    this._dayFog = new THREE.Color(0x9acbe2);
    this._nightFog = new THREE.Color(0x0c1b29);
    this._tmpColor = new THREE.Color();
  }

  _buildPort(isLighthouse) {
    const g = new THREE.Group();
    const dockMat = new THREE.MeshStandardMaterial({ color: 0x6f5136, roughness: 0.85 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x80909a, roughness: 0.82 });

    const pier = new THREE.Mesh(new THREE.BoxGeometry(11, 2.2, 13), dockMat);
    pier.position.set(0, 0.35, -13);
    pier.receiveShadow = true;
    g.add(pier);

    if (isLighthouse) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.5, 2.0, 12), stoneMat);
      base.position.set(0, 2.2, -13);
      g.add(base);

      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.75, 10.5, 12),
        new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.62 })
      );
      tower.position.set(0, 8.2, -13);
      g.add(tower);

      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(1.38, 1.54, 2.6, 12),
        new THREE.MeshStandardMaterial({ color: 0xc44438, roughness: 0.65 })
      );
      stripe.position.set(0, 7.6, -13);
      g.add(stripe);

      const lampRoom = new THREE.Mesh(
        new THREE.SphereGeometry(1.05, 14, 10),
        new THREE.MeshBasicMaterial({ color: 0xffe49c })
      );
      lampRoom.position.set(0, 13.8, -13);
      g.add(lampRoom);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.45, 1.7, 12),
        new THREE.MeshStandardMaterial({ color: 0x263c4c })
      );
      roof.position.set(0, 15.1, -13);
      g.add(roof);

      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(4.8, 28, 24, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xffe8a3,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.rotation.z = Math.PI / 2;
      beam.position.set(-14, 13.8, -13);
      g.add(beam);
      this.beaconBeam = beam;

      const beaconLight = new THREE.PointLight(0xffdd80, 3.2, 34);
      beaconLight.position.set(0, 13.9, -11.5);
      g.add(beaconLight);
    } else {
      const shed = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 3.2, 4.4),
        new THREE.MeshStandardMaterial({ color: 0x9c6d42, roughness: 0.8 })
      );
      shed.position.set(-1, 2.8, -13);
      g.add(shed);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(3.8, 2.0, 4),
        new THREE.MeshStandardMaterial({ color: 0x2b4d63 })
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.set(-1, 5.4, -13);
      g.add(roof);
    }
    return g;
  }

  _generateRoute() {
    for (const o of this.obstacles) {
      this.group.remove(o.mesh);
    }
    this.obstacles = [];

    const reefMat = new THREE.MeshStandardMaterial({
      color: 0x435461,
      roughness: 0.9,
      flatShading: true,
    });
    const crateMat = new THREE.MeshStandardMaterial({ map: this.crateTex, roughness: 0.8 });
    const coalMat = new THREE.MeshStandardMaterial({ color: 0x252a30, roughness: 0.95 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe8b238,
      metalness: 0.72,
      roughness: 0.24,
      emissive: 0x5c3a00,
      emissiveIntensity: 0.4,
    });

    const addReef = (dist, zOff, scale = 1) => {
      const grp = new THREE.Group();
      const rock1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.0 * scale, 1), reefMat);
      rock1.scale.set(1.25, 1.35, 1.0);
      rock1.position.y = 0.65 * scale;
      rock1.castShadow = true;
      rock1.receiveShadow = true;
      grp.add(rock1);
      const rock2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15 * scale, 0), reefMat);
      rock2.position.set(1.3 * scale, 0.2, 0.75 * scale);
      grp.add(rock2);
      const foam = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6 * scale, 5.0 * scale),
        new THREE.MeshBasicMaterial({
          map: this.foamTex,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        })
      );
      foam.rotation.x = -Math.PI / 2;
      foam.position.y = SHIP.WATER_Y + 0.1;
      grp.add(foam);
      this.group.add(grp);
      this.obstacles.push({
        mesh: grp,
        type: 'reef',
        routeDist: dist,
        zOffset: zOff,
        radius: 2.1 * scale,
        hit: false,
      });
    };

    const addFlotsam = (dist, zOff, kind) => {
      let mesh;
      if (kind === 'treasure') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.98, 0.98), goldMat);
      } else if (kind === 'coal') {
        mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), coalMat);
      } else {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 1.0), crateMat);
      }
      mesh.castShadow = true;
      this.group.add(mesh);
      this.obstacles.push({
        mesh,
        type: 'flotsam',
        kind,
        routeDist: dist,
        zOffset: zOff,
        radius: 2.7,
        collected: false,
      });
    };

    // Zone 1: Calm Shallows (scaled for 32m ship)
    addFlotsam(52, 7.6, 'coal');
    addFlotsam(82, -6.8, 'treasure');
    addFlotsam(108, 4.5, 'coal');

    // Zone 2: Reefs
    addReef(138, 0.5, 1.35);
    addReef(166, -8.5, 1.45);
    addFlotsam(172, 7.2, 'coal');
    addReef(196, 6.8, 1.3);
    addReef(220, -3.5, 1.5);
    addFlotsam(228, 8.8, 'treasure');
    addReef(244, 8.2, 1.25);

    // Zone 3: Flotsam & Wreckage
    addFlotsam(268, -6.2, 'treasure');
    addFlotsam(286, 5.8, 'coal');
    addReef(300, -0.5, 1.2);
    addFlotsam(316, -8.2, 'plank');
    addFlotsam(330, 7.0, 'treasure');
    addReef(346, 5.4, 1.35);
    addFlotsam(362, -4.5, 'coal');
    addFlotsam(376, 1.5, 'treasure');

    // Zone 4: Fog & Currents
    addReef(398, -6.8, 1.45);
    addReef(422, 7.2, 1.35);
    addFlotsam(436, -2.5, 'coal');
    addReef(450, 1.2, 1.5);
    addFlotsam(462, 7.8, 'treasure');
    addReef(470, -7.2, 1.3);
  }

  reset() {
    this._generateRoute();
    this.time = 0;
  }

  update(dt, distance, shipLatZ, targetNightFactor) {
    this.time += dt;
    this.nightFactor += (targetNightFactor - this.nightFactor) * Math.min(1, dt * 2.2);

    const progress = Math.max(0, Math.min(1, distance / VOYAGE.TOTAL_DISTANCE));
    const zone = getZoneAt(progress);

    // Sky sun elevation smoothly dips below horizon at night (Preetham Sky!)
    const elevDeg = THREE.MathUtils.lerp(32, -6, this.nightFactor);
    const phi = THREE.MathUtils.degToRad(90 - elevDeg);
    const theta = THREE.MathUtils.degToRad(135);
    this.sunVec.setFromSphericalCoords(1, phi, theta);
    this.skyUniforms.sunPosition.value.copy(this.sunVec);
    this.skyUniforms.turbidity.value = THREE.MathUtils.lerp(0.85, 9.5, this.nightFactor);
    this.skyUniforms.rayleigh.value = THREE.MathUtils.lerp(1.6, 0.45, this.nightFactor);
    this.skyUniforms.mieCoefficient.value = THREE.MathUtils.lerp(0.0005, 0.003, this.nightFactor);

    // Animate Three.js Water shader!
    const wu = this.water.material.uniforms;
    wu.time.value += dt * (0.72 + zone.waveDistort * 0.14);
    wu.distortionScale.value = THREE.MathUtils.lerp(wu.distortionScale.value, zone.waveDistort, dt * 1.5);
    wu.sunDirection.value.copy(this.sunVec).normalize();

    this._tmpColor.copy(this._dayWater).lerp(this._nightWater, this.nightFactor);
    wu.waterColor.value.copy(this._tmpColor);
    this._tmpColor.copy(this._daySun).lerp(this._nightSun, this.nightFactor);
    wu.sunColor.value.copy(this._tmpColor);

    // Subtle UV scroll to match boat sailing forward
    const normMap = wu.normalSampler.value;
    if (normMap) {
      normMap.offset.x = (distance * 0.04) % 1;
      normMap.offset.y = (shipLatZ * 0.04) % 1;
    }

    // Fog & ambient lighting
    this._tmpColor.copy(this._dayFog).lerp(this._nightFog, this.nightFactor);
    this.fog.color.copy(this._tmpColor);
    const targetDensity = zone.fogDensity + this.nightFactor * 0.0085;
    this.fog.density += (targetDensity - this.fog.density) * Math.min(1, dt * 1.8);

    this.sunLight.intensity = 2.6 * (1 - this.nightFactor * 0.85);
    this.moonLight.intensity = 1.05 * this.nightFactor;
    this.hemiLight.intensity = 1.45 - this.nightFactor * 0.72;
    this.moonOrb.visible = this.nightFactor > 0.2;
    this.moonOrb.position.y = THREE.MathUtils.lerp(6, 36, this.nightFactor);
    this.starMat.opacity = Math.max(0, (this.nightFactor - 0.35) * 1.5);

    // Soft feathered wake streaks trailing behind stern
    for (let i = 0; i < this.wakeSprites.length; i++) {
      const ws = this.wakeSprites[i];
      const prog = ((this.time * 6.5 + ws.offset) % 24) / 24;
      ws.mesh.position.x = -9.6 - prog * 24;
      ws.mesh.position.z = ws.side * (1.2 + prog * 3.8);
      ws.mesh.scale.set(1 + prog * 1.8, 1 + prog * 1.6, 1);
      ws.mesh.material.opacity = (1 - prog) * (0.48 - this.nightFactor * 0.22);
    }

    // Landmarks relative to 32m boat
    this.portA.position.set(-22 - distance, 0, -shipLatZ);
    this.portB.position.set(VOYAGE.TOTAL_DISTANCE - distance + 22, 0, -shipLatZ);
    if (this.beaconBeam) {
      this.beaconBeam.rotation.y = Math.sin(this.time * 1.0) * 0.55;
    }

    // Obstacles & flotsam (boulders stay SOLID — ship physically deflects around them!)
    for (const o of this.obstacles) {
      const relX = o.routeDist - distance;
      const relZ = o.zOffset - shipLatZ;
      const bobY = o.type === 'flotsam' ? SHIP.WATER_Y + 0.32 + Math.sin(this.time * 2.8 + o.routeDist) * 0.14 : 0;
      o.mesh.position.set(relX, bobY, relZ);
      o.mesh.visible = !o.collected && relX > -45 && relX < 120;
      if (o.type === 'flotsam' && o.mesh.visible) {
        o.mesh.rotation.y += dt * 0.85;
      }
    }
  }
}
