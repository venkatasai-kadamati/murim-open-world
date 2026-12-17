import * as THREE from 'three';
import { getTerrainHeight } from './TerrainHeight';

export interface WorldWildlifeHandle {
  update: (time: number, dt: number) => void;
}

interface CraneUnit {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radius: number;
  altitude: number;
  speed: number;
  phase: number;
}

interface LeafParticle {
  x: number;
  y: number;
  z: number;
  baseY: number;
  phase: number;
  speed: number;
  driftR: number;
}

interface SmokePuff {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  phase: number;
  speed: number;
}

export function createWorldWildlife(scene: THREE.Scene): WorldWildlifeHandle {
  // ===== 1. Soaring White Mountain Cranes (Xianhe) =====
  const cranes: CraneUnit[] = [];
  const craneBodyMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.65 });
  const craneTipMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.72 });
  const craneCrownMat = new THREE.MeshStandardMaterial({ color: 0xb82820, roughness: 0.5 });

  const bodyGeo = new THREE.ConeGeometry(0.18, 1.35, 6);
  bodyGeo.rotateX(Math.PI / 2);
  const wingGeo = new THREE.BoxGeometry(1.45, 0.04, 0.42);
  wingGeo.translate(0.72, 0, 0);
  const leftWingGeo = wingGeo.clone();
  leftWingGeo.scale(-1, 1, 1);

  const craneZones = [
    { cx: -225, cz: -232, alt: 70, count: 8, rad: 28 }, // Jade-Mist Mountain Temple
    { cx: -10, cz: 30, alt: 24, count: 6, rad: 38 },    // Qinghe River Town
    { cx: -170, cz: 215, alt: 30, count: 4, rad: 36 },  // Whispering Bamboo Sea
    { cx: 250, cz: -215, alt: 58, count: 4, rad: 38 },  // Iron-Blood Fortress
  ];

  for (const zone of craneZones) {
    for (let i = 0; i < zone.count; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, craneBodyMat);
      g.add(body);

      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), craneCrownMat);
      crown.position.set(0, 0.05, 0.62);
      g.add(crown);

      const leftWing = new THREE.Mesh(leftWingGeo, craneBodyMat);
      leftWing.position.set(-0.08, 0.04, 0.08);
      const leftTip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.045, 0.36), craneTipMat);
      leftTip.position.set(-1.32, 0, -0.02);
      leftWing.add(leftTip);
      g.add(leftWing);

      const rightWing = new THREE.Mesh(wingGeo, craneBodyMat);
      rightWing.position.set(0.08, 0.04, 0.08);
      const rightTip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.045, 0.36), craneTipMat);
      rightTip.position.set(1.32, 0, -0.02);
      rightWing.add(rightTip);
      g.add(rightWing);

      g.scale.setScalar(0.95 + (i % 3) * 0.14);
      scene.add(g);
      cranes.push({
        group: g,
        leftWing,
        rightWing,
        centerX: zone.cx + (i - zone.count * 0.5) * 9,
        centerZ: zone.cz + ((i % 2) - 0.5) * 14,
        radius: zone.rad + (i % 4) * 8,
        altitude: zone.alt + (i % 3) * 6,
        speed: 0.14 + (i % 3) * 0.035,
        phase: (i / zone.count) * Math.PI * 2,
      });
    }
  }

  // ===== 2. Cascading GLSL Animated Mountain Cliff Waterfalls =====
  const waterfallUniforms = {
    uTime: { value: 0 },
  };
  const waterfallMat = new THREE.ShaderMaterial({
    uniforms: waterfallUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        vec2 uv1 = vec2(vUv.x * 7.0, vUv.y * 5.0 + uTime * 2.1);
        vec2 uv2 = vec2(vUv.x * 13.0 + 1.7, vUv.y * 9.0 + uTime * 3.4);
        float streak = noise(uv1) * 0.65 + noise(uv2) * 0.35;
        float edgeFade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        float topBotFade = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        float foam = smoothstep(0.32, 0.78, streak);
        vec3 col = mix(vec3(0.58, 0.76, 0.84), vec3(0.95, 0.97, 1.0), foam);
        float alpha = (0.38 + foam * 0.48) * edgeFade * topBotFade;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const waterfallSpecs = [
    { x: -194, y: 66, z: -268, w: 12.0, h: 48, yaw: 0.22 },   // Jade-Mist Temple eastern mountain cataract
    { x: -248, y: 68, z: -272, w: 10.0, h: 44, yaw: -0.22 },  // Jade-Mist Temple western mountain cataract
    { x: 185, y: 36, z: -245, w: 9.0, h: 38, yaw: -0.55 },    // Iron-Blood Gorge falls
  ];

  // Soft mist puff sprite canvas
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = mistCanvas.height = 64;
  const mctx = mistCanvas.getContext('2d')!;
  const mg = mctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  mg.addColorStop(0, 'rgba(235, 240, 245, 0.55)');
  mg.addColorStop(0.5, 'rgba(210, 224, 232, 0.22)');
  mg.addColorStop(1, 'rgba(210, 224, 232, 0)');
  mctx.fillStyle = mg;
  mctx.fillRect(0, 0, 64, 64);
  const mistTex = new THREE.CanvasTexture(mistCanvas);

  const smokePuffs: SmokePuff[] = [];
  const smokeMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  for (const wf of waterfallSpecs) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(wf.w, wf.h, 4, 8), waterfallMat);
    plane.position.set(wf.x, wf.y, wf.z);
    plane.rotation.y = wf.yaw;
    scene.add(plane);

    // Billowing mist puffs at plunge pool base
    for (let k = 0; k < 4; k++) {
      const puff = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), smokeMat);
      scene.add(puff);
      smokePuffs.push({
        mesh: puff,
        origin: new THREE.Vector3(wf.x + (k - 1.5) * 2.4, wf.y - wf.h * 0.48, wf.z + 1.5),
        phase: k * 1.6,
        speed: 0.35,
      });
    }
  }

  // ===== 3. Curling Temple Incense Smoke Ribbons =====
  const censerPositions: [number, number, number][] = [
    [-220, 58.2, -214], // Jade-Mist Temple main courtyard incense censer
    [-16, getTerrainHeight(-16, 26) + 2.0, 26], // Qinghe Town shrine incense censer
    [258, 44.0, -214], // Iron-Blood Fortress courtyard censer
  ];
  const incenseMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    color: 0xf4e3c8,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const [cx, cy, cz] of censerPositions) {
    for (let k = 0; k < 5; k++) {
      const puff = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), incenseMat);
      scene.add(puff);
      smokePuffs.push({
        mesh: puff,
        origin: new THREE.Vector3(cx, cy, cz),
        phase: k * 1.25,
        speed: 0.48,
      });
    }
  }

  // ===== 4. 240 Drifting Crimson Autumn Maple Leaves (Alpha-Tested Painted 5-Lobe Maple Sprite!) =====
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = leafCanvas.height = 64;
  const lctx = leafCanvas.getContext('2d')!;
  lctx.clearRect(0, 0, 64, 64);
  const lg = lctx.createRadialGradient(32, 36, 4, 32, 32, 28);
  lg.addColorStop(0, '#e87830');
  lg.addColorStop(0.55, '#b8281c');
  lg.addColorStop(1, '#781410');
  lctx.fillStyle = lg;
  lctx.beginPath();
  // 5-lobed stylized Chinese autumn maple leaf silhouette
  lctx.moveTo(32, 6);
  lctx.lineTo(38, 22);
  lctx.lineTo(54, 18);
  lctx.lineTo(44, 33);
  lctx.lineTo(58, 44);
  lctx.lineTo(40, 44);
  lctx.lineTo(35, 58);
  lctx.lineTo(32, 48);
  lctx.lineTo(29, 58);
  lctx.lineTo(24, 44);
  lctx.lineTo(6, 44);
  lctx.lineTo(20, 33);
  lctx.lineTo(10, 18);
  lctx.lineTo(26, 22);
  lctx.closePath();
  lctx.fill();
  const leafTex = new THREE.CanvasTexture(leafCanvas);
  leafTex.colorSpace = THREE.SRGBColorSpace;

  const leafCount = 240;
  const leafGeo = new THREE.PlaneGeometry(0.18, 0.18);
  const leafMat = new THREE.MeshBasicMaterial({
    map: leafTex,
    side: THREE.DoubleSide,
    alphaTest: 0.4,
    transparent: true,
    opacity: 0.92,
  });
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  const leaves: LeafParticle[] = [];
  const leafHubs = [
    { x: -12, z: 24, r: 42 },     // Qinghe River Town
    { x: -220, z: -214, r: 36 },  // Jade-Mist Temple
    { x: -168, z: 214, r: 44 },   // Whispering Bamboo Sea
    { x: 256, z: -214, r: 38 },   // Iron-Blood Fortress
  ];
  for (let i = 0; i < leafCount; i++) {
    const hub = leafHubs[i % leafHubs.length];
    const ang = ((i * 2.39996) % (Math.PI * 2));
    const rad = ((i * 17) % 100) / 100 * hub.r;
    const lx = hub.x + Math.cos(ang) * rad;
    const lz = hub.z + Math.sin(ang) * rad;
    const groundY = getTerrainHeight(lx, lz);
    leaves.push({
      x: lx,
      y: groundY + 1.5 + ((i * 13) % 14),
      z: lz,
      baseY: groundY,
      phase: i * 0.71,
      speed: 0.55 + (i % 5) * 0.14,
      driftR: 1.4 + (i % 4) * 0.55,
    });
  }
  scene.add(leafInst);

  // ===== 5. Glowing Floating River Lanterns (Huadeng) drifting along Qinghe River =====
  const riverLanterns: { group: THREE.Group; baseX: number; baseZ: number; phase: number }[] = [];
  const lanternPetalMat = new THREE.MeshStandardMaterial({
    color: 0xffd280,
    emissive: new THREE.Color(0xff9a38),
    emissiveIntensity: 2.2,
    roughness: 0.4,
  });
  const lanternBaseMat = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.8 });
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group();
    const raft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.08, 8), lanternBaseMat);
    g.add(raft);
    const lotus = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.34, 6), lanternPetalMat);
    lotus.position.y = 0.2;
    g.add(lotus);
    const lx = 10 + (i % 3 - 1) * 4.5 + Math.sin(i * 1.4) * 3.0;
    const lz = -35 + i * 8.5;
    g.position.set(lx, 0.12, lz);
    scene.add(g);
    riverLanterns.push({ group: g, baseX: lx, baseZ: lz, phase: i * 0.9 });
  }

  // ===== 6. Drifting Mountain Cloud Sea (Yunhai) billowing through distant karst valleys =====
  const cloudBanks: { mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number; phase: number }[] = [];
  const cloudMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    color: 0xeae4da,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cloudGeo = new THREE.PlaneGeometry(110, 48);
  cloudGeo.rotateX(-Math.PI / 2);
  const cloudSpots: [number, number, number][] = [
    [-210, 38, -285],
    [-270, 42, -250],
    [-145, 34, -270],
    [-240, 32, -160],
    [220, 28, -275],
    [290, 32, -230],
    [160, 24, -220],
    [-60, 22, -180],
    [60, 20, -160],
    [-220, 22, 160],
    [-120, 18, 260],
    [140, 20, 180],
  ];
  for (let i = 0; i < cloudSpots.length; i++) {
    const [cx, cy, cz] = cloudSpots[i];
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    m.position.set(cx, cy, cz);
    m.rotation.y = (i * 0.65) % (Math.PI * 2);
    m.scale.set(0.9 + (i % 3) * 0.28, 1, 0.9 + ((i + 1) % 3) * 0.25);
    scene.add(m);
    cloudBanks.push({ mesh: m, baseX: cx, baseZ: cz, speed: 0.14 + (i % 4) * 0.04, phase: i * 1.1 });
  }

  const dummy = new THREE.Object3D();

  return {
    update(time: number, dt: number) {
      waterfallUniforms.uTime.value = time;

      // Lazily drift mountain cloud sea (Yunhai)
      for (const cb of cloudBanks) {
        cb.mesh.position.x = cb.baseX + Math.sin(time * cb.speed * 0.2 + cb.phase) * 18.0;
        cb.mesh.position.z = cb.baseZ + Math.cos(time * cb.speed * 0.15 + cb.phase) * 12.0;
      }

      // Gently bob & drift Qinghe River lotus lanterns
      for (const rl of riverLanterns) {
        rl.group.position.y = 0.12 + Math.sin(time * 2.1 + rl.phase) * 0.04;
        rl.group.position.x = rl.baseX + Math.sin(time * 0.45 + rl.phase) * 0.9;
        rl.group.rotation.y = time * 0.35 + rl.phase;
      }

      // Animate soaring cranes
      for (const c of cranes) {
        const angle = c.phase + time * c.speed;
        const nx = c.centerX + Math.cos(angle) * c.radius;
        const nz = c.centerZ + Math.sin(angle) * c.radius;
        const ny = c.altitude + Math.sin(time * 0.8 + c.phase) * 2.4;
        c.group.position.set(nx, ny, nz);
        // Face tangent direction along circle
        c.group.rotation.y = -angle;
        c.group.rotation.z = 0.14;
        const flap = Math.sin(time * 5.2 + c.phase * 3.0) * 0.42;
        c.leftWing.rotation.z = flap;
        c.rightWing.rotation.z = -flap;
      }

      // Animate rising mist & incense smoke plumes
      for (const p of smokePuffs) {
        const cycle = ((time * p.speed + p.phase) % 6.283) / 6.283; // 0..1
        p.mesh.position.set(
          p.origin.x + Math.sin(time * 0.9 + p.phase) * (0.6 + cycle * 1.4),
          p.origin.y + cycle * 6.5,
          p.origin.z + Math.cos(time * 0.7 + p.phase) * (0.4 + cycle * 1.1)
        );
        const sc = 0.65 + cycle * 1.35;
        p.mesh.scale.setScalar(sc);
        p.mesh.rotation.y = time * 0.25 + p.phase;
      }

      // Animate drifting crimson autumn maple leaves
      for (let i = 0; i < leafCount; i++) {
        const l = leaves[i];
        l.y -= l.speed * dt;
        if (l.y < l.baseY + 0.3) l.y = l.baseY + 13.5;
        const wx = l.x + Math.sin(time * 0.85 + l.phase) * l.driftR;
        const wz = l.z + Math.cos(time * 0.65 + l.phase) * l.driftR;
        dummy.position.set(wx, l.y, wz);
        dummy.rotation.set(time * 1.6 + l.phase, time * 1.2 + l.phase, Math.sin(time + l.phase) * 0.8);
        dummy.updateMatrix();
        leafInst.setMatrixAt(i, dummy.matrix);
      }
      leafInst.instanceMatrix.needsUpdate = true;
    },
  };
}
