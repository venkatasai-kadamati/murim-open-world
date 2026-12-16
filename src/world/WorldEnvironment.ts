import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import {
  WORLD_SIZE,
  WATER_Y,
  getTerrainHeight,
  getTerrainNormal,
  getRoadFactor,
  getRiverCenterX,
} from './TerrainHeight';
import { getTextureLibrary } from '../textures/ProceduralTextures';

export type TimePreset = 'golden' | 'mist' | 'dusk';

export interface WorldEnvironmentHandle {
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  sky: Sky;
  waterMesh: THREE.Mesh;
  mistPlanes: THREE.Mesh[];
  setTimePreset: (preset: TimePreset) => void;
  update: (dt: number, elapsed: number, playerPos: THREE.Vector3) => void;
  getCurrentPreset: () => TimePreset;
}

export function createWorldEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer
): WorldEnvironmentHandle {
  const tex = getTextureLibrary();

  // ===== 1. Atmospheric Sky & PMREM IBL =====
  const sky = new Sky();
  sky.scale.setScalar(4500);
  scene.add(sky);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  // ===== 2. Lighting (Sun + Sky Hemisphere + Rim) =====
  const hemiLight = new THREE.HemisphereLight(0xd9e8f5, 0x3b3529, 0.72);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe1b8, 3.1);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 360;
  const shadowHalf = 95;
  sunLight.shadow.camera.left = -shadowHalf;
  sunLight.shadow.camera.right = shadowHalf;
  sunLight.shadow.camera.top = shadowHalf;
  sunLight.shadow.camera.bottom = -shadowHalf;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Subtle cool mountain bounce fill light
  const fillLight = new THREE.DirectionalLight(0x88b4cc, 0.45);
  fillLight.position.set(-140, 80, 120);
  scene.add(fillLight);

  // ===== 3. High-Detail 1200x1200m Terrain Mesh with Slope/Altitude Biome Shading =====
  const segments = 240;
  const terrainGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const col = new THREE.Color();

  const cGrassValley = new THREE.Color(0x3a5233);
  const cMossLush = new THREE.Color(0x2c462e);
  const cBambooFloor = new THREE.Color(0x364d2b);
  const cRiverPebble = new THREE.Color(0x524c42);
  const cRoadStone = new THREE.Color(0x7c7260);
  const cCliffBasalt = new THREE.Color(0x4a4946);
  const cCrimsonCrag = new THREE.Color(0x5c3a32);
  const cHighLimestone = new THREE.Color(0x787b78);
  const cPeakMistSnow = new THREE.Color(0xcbd3d6);

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = getTerrainHeight(vx, vz);
    posAttr.setY(i, vy);

    const n = getTerrainNormal(vx, vz);
    const slope = 1.0 - n.ny; // 0 flat, 1 vertical
    const road = getRoadFactor(vx, vz);

    // Biome proximity weights
    const dFort = Math.hypot(vx - 245, vz + 205);
    const fortBlend = Math.max(0, Math.min(1, 1 - (dFort - 70) / 140));
    const dBamboo = Math.hypot(vx + 215, vz - 215);
    const bambooBlend = Math.max(0, Math.min(1, 1 - (dBamboo - 60) / 140));

    // Start with valley grass
    col.copy(cGrassValley);
    if (bambooBlend > 0) col.lerp(cBambooFloor, bambooBlend * 0.85);
    if (vy > 18) col.lerp(cMossLush, Math.min(1, (vy - 18) / 35));

    // Wet riverbed & banks
    if (vy < 2.8) {
      const bankT = Math.max(0, Math.min(1, (2.8 - vy) / 3.8));
      col.lerp(cRiverPebble, bankT);
    }

    // Roads & courtyards
    if (road > 0.05 && vy > 1.0) {
      col.lerp(cRoadStone, road * 0.88);
    }

    // Steep cliff rock faces
    if (slope > 0.14) {
      const rockT = Math.min(1, (slope - 0.14) / 0.24);
      const rockColor = fortBlend > 0.2 ? cCrimsonCrag : cCliffBasalt;
      col.lerp(rockColor, rockT);
    }

    // Crimson gorge ground tint around Iron-Blood Fortress
    if (fortBlend > 0.05) {
      col.lerp(cCrimsonCrag, fortBlend * 0.52);
    }

    // High mountain limestone & snowy mist peaks
    if (vy > 72) {
      col.lerp(cHighLimestone, Math.min(1, (vy - 72) / 45));
    }
    if (vy > 135 && slope < 0.45) {
      col.lerp(cPeakMistSnow, Math.min(0.85, (vy - 135) / 55));
    }

    // Subtle micro-variation
    const micro = Math.sin(vx * 0.13) * Math.cos(vz * 0.13) * 0.035;
    colors[i * 3] = Math.max(0, Math.min(1, col.r + micro));
    colors[i * 3 + 1] = Math.max(0, Math.min(1, col.g + micro));
    colors[i * 3 + 2] = Math.max(0, Math.min(1, col.b + micro));
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  // Tile procedural normal & roughness across terrain for crisp close-up PBR detail
  const terrainNormal = tex.cliffRock.normalMap.clone();
  terrainNormal.needsUpdate = true;
  terrainNormal.repeat.set(68, 68);
  const terrainRough = tex.cliffRock.roughnessMap.clone();
  terrainRough.needsUpdate = true;
  terrainRough.repeat.set(68, 68);

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: terrainNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: terrainRough,
    roughness: 0.92,
    metalness: 0.04,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  scene.add(terrainMesh);

  // ===== 4. Animated Jade River Water =====
  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const waterNormal = tex.waterNormal.clone();
  waterNormal.needsUpdate = true;
  waterNormal.repeat.set(36, 36);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x164446),
    emissive: new THREE.Color(0x061a1c),
    emissiveIntensity: 0.35,
    normalMap: waterNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    reflectivity: 0.9,
    transparent: true,
    opacity: 0.88,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_Y;
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // ===== 5. Cascading Mountain Waterfall near Jade-Mist Temple =====
  const wfX = getRiverCenterX(-235) - 6;
  const wfZ = -238;
  const waterfallGeo = new THREE.CylinderGeometry(4.5, 8.2, 48, 18, 1, true, 0, Math.PI);
  const wfCanvas = document.createElement('canvas');
  wfCanvas.width = 128;
  wfCanvas.height = 256;
  const wfCtx = wfCanvas.getContext('2d')!;
  const grad = wfCtx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(215, 240, 245, 0.88)');
  grad.addColorStop(0.5, 'rgba(170, 220, 228, 0.68)');
  grad.addColorStop(1, 'rgba(235, 248, 250, 0.92)');
  wfCtx.fillStyle = grad;
  wfCtx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 160; i++) {
    wfCtx.fillStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.45})`;
    wfCtx.fillRect(Math.random() * 128, Math.random() * 256, 2 + Math.random() * 4, 18 + Math.random() * 42);
  }
  const wfTex = new THREE.CanvasTexture(wfCanvas);
  wfTex.wrapS = wfTex.wrapT = THREE.RepeatWrapping;
  const wfMat = new THREE.MeshStandardMaterial({
    map: wfTex,
    transparent: true,
    opacity: 0.78,
    roughness: 0.25,
    emissive: new THREE.Color(0x90b8c2),
    emissiveIntensity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const waterfall = new THREE.Mesh(waterfallGeo, wfMat);
  waterfall.position.set(wfX, 22, wfZ);
  waterfall.rotation.y = 0.55;
  scene.add(waterfall);

  // ===== 6. Drifting Valley & Mountain Mist Layers =====
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 256;
  mistCanvas.height = 256;
  const mCtx = mistCanvas.getContext('2d')!;
  const mGrad = mCtx.createRadialGradient(128, 128, 12, 128, 128, 128);
  mGrad.addColorStop(0, 'rgba(230, 236, 238, 0.34)');
  mGrad.addColorStop(0.55, 'rgba(218, 226, 230, 0.14)');
  mGrad.addColorStop(1, 'rgba(210, 220, 225, 0.0)');
  mCtx.fillStyle = mGrad;
  mCtx.fillRect(0, 0, 256, 256);
  const mistTex = new THREE.CanvasTexture(mistCanvas);

  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mistPlanes: THREE.Mesh[] = [];
  const mistConfigs = [
    { x: -180, y: 28, z: -175, s: 220 },
    { x: -245, y: 42, z: -240, s: 200 },
    { x: 185, y: 22, z: -145, s: 190 },
    { x: -185, y: 16, z: 200, s: 220 },
    { x: 15, y: 9, z: 65, s: 160 },
    { x: -75, y: 20, z: -85, s: 185 },
    { x: 250, y: 34, z: -215, s: 170 },
    { x: -320, y: 68, z: -280, s: 260 },
    { x: 310, y: 62, z: -260, s: 250 },
  ];
  const mistGeo = new THREE.PlaneGeometry(1, 1);
  mistGeo.rotateX(-Math.PI / 2);
  for (const mc of mistConfigs) {
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.position.set(mc.x, mc.y, mc.z);
    m.scale.set(mc.s, 1, mc.s);
    m.userData.baseX = mc.x;
    m.userData.speed = 1.2 + Math.random() * 1.4;
    m.userData.phase = Math.random() * Math.PI * 2;
    scene.add(m);
    mistPlanes.push(m);
  }

  // ===== 7. Time-of-Day Presets (Golden Hour / Jade Mist / Crimson Dusk) =====
  let currentPreset: TimePreset = 'golden';
  const sunDirection = new THREE.Vector3();
  let envRT: THREE.WebGLRenderTarget | null = null;

  function setTimePreset(preset: TimePreset): void {
    currentPreset = preset;
    const uniforms = sky.material.uniforms;

    let elevation = 18;
    let azimuth = 148;
    if (preset === 'golden') {
      elevation = 16;
      azimuth = 146;
      uniforms['turbidity'].value = 7.5;
      uniforms['rayleigh'].value = 2.1;
      uniforms['mieCoefficient'].value = 0.0065;
      uniforms['mieDirectionalG'].value = 0.84;
      sunLight.color.setHex(0xffd7a1);
      sunLight.intensity = 3.35;
      hemiLight.color.setHex(0xd0e2f0);
      hemiLight.groundColor.setHex(0x3f3327);
      hemiLight.intensity = 0.78;
      scene.fog = new THREE.FogExp2(0xbfb9ab, 0.00175);
      mistMat.opacity = 0.48;
    } else if (preset === 'mist') {
      elevation = 32;
      azimuth = 128;
      uniforms['turbidity'].value = 4.2;
      uniforms['rayleigh'].value = 1.5;
      uniforms['mieCoefficient'].value = 0.004;
      uniforms['mieDirectionalG'].value = 0.76;
      sunLight.color.setHex(0xf6f8f5);
      sunLight.intensity = 2.65;
      hemiLight.color.setHex(0xdbe8ec);
      hemiLight.groundColor.setHex(0x344237);
      hemiLight.intensity = 0.92;
      scene.fog = new THREE.FogExp2(0xbecbd0, 0.0023);
      mistMat.opacity = 0.68;
    } else {
      // Crimson Dusk
      elevation = 7.5;
      azimuth = 162;
      uniforms['turbidity'].value = 10.0;
      uniforms['rayleigh'].value = 3.2;
      uniforms['mieCoefficient'].value = 0.009;
      uniforms['mieDirectionalG'].value = 0.88;
      sunLight.color.setHex(0xff9b63);
      sunLight.intensity = 2.95;
      hemiLight.color.setHex(0x8a7d96);
      hemiLight.groundColor.setHex(0x281e1c);
      hemiLight.intensity = 0.65;
      scene.fog = new THREE.FogExp2(0x8f6b5c, 0.0021);
      mistMat.opacity = 0.44;
    }

    const phi = THREE.MathUtils.degToRad(90 - elevation);
    const theta = THREE.MathUtils.degToRad(azimuth);
    sunDirection.setFromSphericalCoords(1, phi, theta);
    uniforms['sunPosition'].value.copy(sunDirection);

    // Rebuild PMREM from the sky for realistic metallic/water IBL
    const skyOnlyScene = new THREE.Scene();
    const skyClone = new Sky();
    skyClone.scale.setScalar(100);
    skyClone.material.uniforms['turbidity'].value = uniforms['turbidity'].value;
    skyClone.material.uniforms['rayleigh'].value = uniforms['rayleigh'].value;
    skyClone.material.uniforms['mieCoefficient'].value = uniforms['mieCoefficient'].value;
    skyClone.material.uniforms['mieDirectionalG'].value = uniforms['mieDirectionalG'].value;
    skyClone.material.uniforms['sunPosition'].value.copy(sunDirection);
    skyOnlyScene.add(skyClone);

    if (envRT) envRT.dispose();
    envRT = pmremGenerator.fromScene(skyOnlyScene, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;
  }

  setTimePreset('golden');

  function update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    // Keep directional shadow frustum tightly centered on the player for crisp real-time shadows anywhere in the 1200m world
    const shadowDist = 145;
    sunLight.position.set(
      playerPos.x + sunDirection.x * shadowDist,
      playerPos.y + sunDirection.y * shadowDist,
      playerPos.z + sunDirection.z * shadowDist
    );
    sunLight.target.position.set(playerPos.x, playerPos.y, playerPos.z);
    sunLight.target.updateMatrixWorld();

    // Animate river water normal flow
    waterNormal.offset.x = elapsed * 0.018;
    waterNormal.offset.y = -elapsed * 0.032;

    // Animate waterfall cascade
    wfTex.offset.y = elapsed * 0.85;

    // Drift valley mist planes
    for (let i = 0; i < mistPlanes.length; i++) {
      const m = mistPlanes[i];
      m.position.x = m.userData.baseX + Math.sin(elapsed * 0.05 * m.userData.speed + m.userData.phase) * 28;
    }
  }

  return {
    sunLight,
    hemiLight,
    sky,
    waterMesh,
    mistPlanes,
    setTimePreset,
    update,
    getCurrentPreset: () => currentPreset,
  };
}
