import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import {
  WORLD_SIZE,
  WATER_Y,
  getTerrainHeight,
  getTerrainNormal,
  getRoadFactor,
  getRiverCenterX,
  fbm2D,
} from './TerrainHeight';
import { getTextureLibrary } from '../textures/ProceduralTextures';
import { getLoadedAssets } from '../assets/AssetLibrary';

export type TimePreset = 'golden' | 'mist' | 'dusk' | 'rain';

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

  // ===== 2. Cinematic Chiaroscuro Lighting (4096 Shadow Map on Tesla T4) =====
  const hemiLight = new THREE.HemisphereLight(0xb8cfe0, 0x2b241c, 0.52);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffcf94, 3.6);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 260;
  const shadowHalf = 42;
  sunLight.shadow.camera.left = -shadowHalf;
  sunLight.shadow.camera.right = shadowHalf;
  sunLight.shadow.camera.top = shadowHalf;
  sunLight.shadow.camera.bottom = -shadowHalf;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.06;
  sunLight.shadow.radius = 4.0;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Subtle cool mountain sky rim bounce light
  const fillLight = new THREE.DirectionalLight(0x6b92ad, 0.38);
  fillLight.position.set(-140, 75, 120);
  scene.add(fillLight);

  // ===== 3. High-Detail 1200x1200m Terrain Mesh with Rich PBR Detail & Biome Shading =====
  const segments = 256;
  const terrainGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const col = new THREE.Color();

  // Deep, rich, realistic earthy palette (inspired by dark Eastern mountain realism)
  const cGrassValley = new THREE.Color(0x2c4223);
  const cMossLush = new THREE.Color(0x213621);
  const cBambooFloor = new THREE.Color(0x293e20);
  const cRiverPebble = new THREE.Color(0x3b352d);
  const cRoadStone = new THREE.Color(0x5c5345);
  const cCliffBasalt = new THREE.Color(0x383735);
  const cCrimsonCrag = new THREE.Color(0x472a23);
  const cHighLimestone = new THREE.Color(0x5b5f5c);
  const cPeakMistSnow = new THREE.Color(0xadb8bc);

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = getTerrainHeight(vx, vz);
    posAttr.setY(i, vy);

    const n = getTerrainNormal(vx, vz);
    const slope = 1.0 - n.ny;
    const road = getRoadFactor(vx, vz);

    const dFort = Math.hypot(vx - 245, vz + 205);
    const fortBlend = Math.max(0, Math.min(1, 1 - (dFort - 70) / 140));
    const dBamboo = Math.hypot(vx + 215, vz - 215);
    const bambooBlend = Math.max(0, Math.min(1, 1 - (dBamboo - 60) / 140));

    // Organic macro patch variation across meadows & dirt
    const patch = fbm2D(vx * 0.025, vz * 0.025, 3) * 0.5 + 0.5;
    col.copy(cGrassValley).lerp(cMossLush, patch * 0.65);

    if (bambooBlend > 0) col.lerp(cBambooFloor, bambooBlend * 0.85);
    if (vy > 18) col.lerp(cMossLush, Math.min(1, (vy - 18) / 35));

    // Wet dark riverbed & mossy gravel banks
    if (vy < 2.8) {
      const bankT = Math.max(0, Math.min(1, (2.8 - vy) / 3.6));
      col.lerp(cRiverPebble, bankT);
    }

    // Weathered stone & packed-earth pilgrimage roads
    if (road > 0.04 && vy > 1.0) {
      col.lerp(cRoadStone, road * 0.85);
    }

    // Steep stratified cliff rock
    if (slope > 0.12) {
      const rockT = Math.min(1, (slope - 0.12) / 0.22);
      const rockColor = fortBlend > 0.2 ? cCrimsonCrag : cCliffBasalt;
      col.lerp(rockColor, rockT);
    }

    // Scorched dark basalt & crimson earth in Iron-Blood Fortress
    if (fortBlend > 0.05) {
      col.lerp(cCrimsonCrag, fortBlend * 0.62);
    }

    // High mountain limestone & pale snow ridges
    if (vy > 75) {
      col.lerp(cHighLimestone, Math.min(1, (vy - 75) / 45));
    }
    if (vy > 138 && slope < 0.45) {
      col.lerp(cPeakMistSnow, Math.min(0.82, (vy - 138) / 55));
    }

    // Subtle crevice AO darkening
    const ao = 0.88 + 0.16 * n.ny;
    colors[i * 3] = Math.max(0, Math.min(1, col.r * ao));
    colors[i * 3 + 1] = Math.max(0, Math.min(1, col.g * ao));
    colors[i * 3 + 2] = Math.max(0, Math.min(1, col.b * ao));
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  // Multi-scale procedural PBR detail map + smooth normal & roughness maps
  const assets = getLoadedAssets();

  // Real CC0 Photogrammetry 1K PBR ground + craggy karst cliff rock splatting!
  const terrainMap = (assets ? assets.pbr.ground.map : tex.groundDetail.map).clone();
  terrainMap.needsUpdate = true;
  terrainMap.repeat.set(78, 78);
  const terrainNormal = (assets ? assets.pbr.ground.normalMap : tex.groundDetail.normalMap).clone();
  terrainNormal.needsUpdate = true;
  terrainNormal.repeat.set(78, 78);
  const terrainRough = (assets ? assets.pbr.ground.roughnessMap : tex.groundDetail.roughnessMap).clone();
  terrainRough.needsUpdate = true;
  terrainRough.repeat.set(78, 78);

  const cliffSplatMap = (assets ? assets.pbr.cliff.map : tex.cliffRock.map).clone();
  cliffSplatMap.needsUpdate = true;
  cliffSplatMap.repeat.set(36, 36);

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainMap,
    vertexColors: true,
    normalMap: terrainNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: terrainRough,
    roughness: 0.92,
    metalness: 0.04,
  });

  // Custom GLSL slope-based multi-texture terrain splatting (blends real photogrammetry cliff rock onto steep karst slopes)
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uCliffMap = { value: cliffSplatMap };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldNormalSplat;
        varying vec3 vWorldPosSplat;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWorldNormalSplat = normalize(mat3(modelMatrix) * objectNormal);
        vWorldPosSplat = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uCliffMap;
        varying vec3 vWorldNormalSplat;
        varying vec3 vWorldPosSplat;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float slopeAmt = smoothstep(0.16, 0.44, 1.0 - clamp(vWorldNormalSplat.y, 0.0, 1.0));
        vec2 cliffUV = (vWorldPosSplat.xz + vWorldPosSplat.y * 0.85) * 0.042;
        vec3 cliffCol = texture2D(uCliffMap, cliffUV).rgb;
        diffuseColor.rgb = mix(diffuseColor.rgb, cliffCol * 1.18, slopeAmt * 0.92);
        // Damp mossy dark riverbanks near water level
        float bankWet = 1.0 - smoothstep(-0.2, 2.4, vWorldPosSplat.y);
        diffuseColor.rgb *= mix(1.0, 0.62, bankWet * 0.85);`
      )
      .replace(
        '#include <dithering_fragment>',
        `// Chinese Shanshui height-based atmospheric aerial perspective on distant mountain ridges
        float distCam = length(cameraPosition - vWorldPosSplat);
        float heightMist = exp(-max(0.0, vWorldPosSplat.y - 6.0) * 0.032) * smoothstep(75.0, 340.0, distCam);
        vec3 shanshuiMist = mix(vec3(0.46, 0.50, 0.52), vec3(0.76, 0.64, 0.48), clamp(vWorldPosSplat.y / 65.0, 0.0, 1.0));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, shanshuiMist, clamp(heightMist * 0.62, 0.0, 0.68));
        #include <dithering_fragment>`
      );
  };

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // ===== 4. Custom GLSL Animated Fresnel & Sun-Glint River Water =====
  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE * 0.96, WORLD_SIZE * 0.96, 48, 48);
  waterGeo.rotateX(-Math.PI / 2);

  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.35, -0.8).normalize() },
    uSunColor: { value: new THREE.Color(0xffd28e) },
    uDeepColor: { value: new THREE.Color(0x0a1c21) },
    uShallowColor: { value: new THREE.Color(0x183f46) },
    uSkyColor: { value: new THREE.Color(0x648399) },
    uFogColor: { value: new THREE.Color(0x8e918b) },
    uFogDensity: { value: 0.00145 },
  };

  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float wave = sin(wp.x * 0.14 + uTime * 1.4) * 0.06 + cos(wp.z * 0.11 - uTime * 1.1) * 0.05;
        wp.y += wave;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;

      float waveHeight(vec2 p) {
        float w = 0.0;
        w += sin(p.x * 0.42 + p.y * 0.28 + uTime * 1.6) * 0.35;
        w += cos(p.x * 0.85 - p.y * 0.65 - uTime * 2.1) * 0.22;
        w += sin(p.x * 1.9 + p.y * 1.4 + uTime * 2.9) * 0.12;
        w += cos(p.x * 3.4 - p.y * 2.7 + uTime * 3.4) * 0.06;
        return w;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float e = 0.18;
        float hC = waveHeight(p);
        float hX = waveHeight(p + vec2(e, 0.0));
        float hZ = waveHeight(p + vec2(0.0, e));
        vec3 N = normalize(vec3(hC - hX, 1.45, hC - hZ));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 3.6);

        vec3 baseWater = mix(uDeepColor, uShallowColor, 0.35 + 0.25 * hC);
        vec3 col = mix(baseWater, uSkyColor * 0.72, fresnel * 0.68);

        vec3 H = normalize(uSunDir + V);
        float specTight = pow(max(dot(N, H), 0.0), 160.0) * 2.0;
        float specBroad = pow(max(dot(N, H), 0.0), 28.0) * 0.2;
        col += uSunColor * (specTight + specBroad);

        float crest = smoothstep(0.48, 0.72, hC);
        col = mix(col, vec3(0.68, 0.78, 0.8), crest * 0.22);

        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_Y;
  scene.add(waterMesh);

  // ===== 5. Cascading Mountain Waterfall at the Eastern Cliff of Jade-Mist Mountain =====
  const wfX = getRiverCenterX(-220) - 4;
  const wfZ = -228;
  const waterfallGeo = new THREE.CylinderGeometry(4.2, 7.5, 42, 18, 1, true, 0, Math.PI);
  const wfCanvas = document.createElement('canvas');
  wfCanvas.width = 128;
  wfCanvas.height = 256;
  const wfCtx = wfCanvas.getContext('2d')!;
  const grad = wfCtx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(205, 232, 238, 0.85)');
  grad.addColorStop(0.5, 'rgba(150, 208, 218, 0.65)');
  grad.addColorStop(1, 'rgba(225, 244, 248, 0.9)');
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
    opacity: 0.76,
    roughness: 0.25,
    emissive: new THREE.Color(0x7ca6b2),
    emissiveIntensity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const waterfall = new THREE.Mesh(waterfallGeo, wfMat);
  waterfall.position.set(wfX, 18, wfZ);
  waterfall.rotation.y = 0.45;
  scene.add(waterfall);

  // ===== 6. Subtle Layered Mountain Sea-of-Clouds Mist =====
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 256;
  mistCanvas.height = 256;
  const mCtx = mistCanvas.getContext('2d')!;
  const mGrad = mCtx.createRadialGradient(128, 128, 12, 128, 128, 128);
  mGrad.addColorStop(0, 'rgba(218, 224, 228, 0.26)');
  mGrad.addColorStop(0.55, 'rgba(198, 208, 214, 0.11)');
  mGrad.addColorStop(1, 'rgba(190, 200, 208, 0.0)');
  mCtx.fillStyle = mGrad;
  mCtx.fillRect(0, 0, 256, 256);
  const mistTex = new THREE.CanvasTexture(mistCanvas);

  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mistPlanes: THREE.Mesh[] = [];
  const mistConfigs = [
    { x: -165, y: 26, z: -155, s: 210 },
    { x: -255, y: 40, z: -245, s: 195 },
    { x: 185, y: 20, z: -145, s: 185 },
    { x: -195, y: 15, z: 205, s: 205 },
    { x: -320, y: 64, z: -280, s: 260 },
    { x: 310, y: 58, z: -260, s: 250 },
  ];
  const mistGeo = new THREE.PlaneGeometry(1, 1);
  mistGeo.rotateX(-Math.PI / 2);
  for (const mc of mistConfigs) {
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.position.set(mc.x, mc.y, mc.z);
    m.scale.set(mc.s, 1, mc.s);
    m.userData.baseX = mc.x;
    m.userData.speed = 1.1 + Math.random() * 1.2;
    m.userData.phase = Math.random() * Math.PI * 2;
    scene.add(m);
    mistPlanes.push(m);
  }

  // ===== 6b. Soft Volumetric Sunbeam God-Ray Light Shafts =====
  const godRayMat = new THREE.MeshBasicMaterial({
    map: tex.godRay,
    color: 0xffe2a8,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rayConfigs = [
    // Jade-Mist Mountain Temple courtyard shafts
    { x: -214, y: 74, z: -218, w: 18, h: 52, ry: 0.45 },
    { x: -234, y: 76, z: -232, w: 20, h: 54, ry: -0.3 },
    // Qinghe River Town & Stone Bridge shafts
    { x: -18, y: 24, z: 36, w: 18, h: 48, ry: 0.3 },
    { x: 10, y: 22, z: 4, w: 22, h: 50, ry: -0.35 },
    // Whispering Bamboo Sea shrine shafts
    { x: -234, y: 24, z: 234, w: 16, h: 50, ry: 0.5 },
    { x: -248, y: 26, z: 246, w: 18, h: 52, ry: -0.25 },
    // Iron-Blood Fortress background ridge shaft (kept behind the keep so it never splits the boss frame)
    { x: 286, y: 68, z: -248, w: 20, h: 54, ry: 0.35 },
  ];
  for (const rc of rayConfigs) {
    const g = new THREE.Group();
    g.position.set(rc.x, rc.y, rc.z);
    g.rotation.set(0.24, rc.ry, -0.32);
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(rc.w, rc.h), godRayMat);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(rc.w, rc.h), godRayMat);
    p2.rotation.y = Math.PI * 0.5;
    g.add(p1, p2);
    scene.add(g);
  }

  // ===== 7. Atmospheric Time-of-Day & Monsoon Rain Weather =====
  const rainCount = 1400;
  const rainPositions = new Float32Array(rainCount * 6);
  const rainSeeds = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainSeeds[i * 3 + 0] = (Math.random() - 0.5) * 46;
    rainSeeds[i * 3 + 1] = Math.random() * 24;
    rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * 46;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xcbdbe6,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  scene.add(rainLines);

  let currentPreset: TimePreset = 'golden';
  const sunDirection = new THREE.Vector3();
  let envRT: THREE.WebGLRenderTarget | null = null;

  function setTimePreset(preset: TimePreset): void {
    currentPreset = preset;
    const uniforms = sky.material.uniforms;

    let elevation = 14;
    let azimuth = 148;
    if (preset === 'golden') {
      elevation = 13.5;
      azimuth = 146;
      uniforms['turbidity'].value = 8.2;
      uniforms['rayleigh'].value = 2.4;
      uniforms['mieCoefficient'].value = 0.007;
      uniforms['mieDirectionalG'].value = 0.86;
      sunLight.color.setHex(0xffcb8a);
      sunLight.intensity = 3.7;
      hemiLight.color.setHex(0x9fb8cc);
      hemiLight.groundColor.setHex(0x2b2218);
      hemiLight.intensity = 0.52;
      scene.fog = new THREE.FogExp2(0x8e918b, 0.00145);
      mistMat.opacity = 0.38;
    } else if (preset === 'mist') {
      elevation = 28;
      azimuth = 128;
      uniforms['turbidity'].value = 4.5;
      uniforms['rayleigh'].value = 1.6;
      uniforms['mieCoefficient'].value = 0.0045;
      uniforms['mieDirectionalG'].value = 0.78;
      sunLight.color.setHex(0xf0f4f2);
      sunLight.intensity = 2.95;
      hemiLight.color.setHex(0xb8ccd4);
      hemiLight.groundColor.setHex(0x253028);
      hemiLight.intensity = 0.65;
      scene.fog = new THREE.FogExp2(0x95a5ab, 0.00185);
      mistMat.opacity = 0.54;
    } else if (preset === 'rain') {
      // Stormy Monsoon Rain & Mountain Mist
      elevation = 22;
      azimuth = 135;
      uniforms['turbidity'].value = 11.0;
      uniforms['rayleigh'].value = 1.2;
      uniforms['mieCoefficient'].value = 0.008;
      uniforms['mieDirectionalG'].value = 0.72;
      sunLight.color.setHex(0xb4c6d4);
      sunLight.intensity = 2.15;
      hemiLight.color.setHex(0x889fae);
      hemiLight.groundColor.setHex(0x1b2420);
      hemiLight.intensity = 0.74;
      scene.fog = new THREE.FogExp2(0x6d7d86, 0.0024);
      mistMat.opacity = 0.68;
      rainLines.visible = true;
      terrainMat.roughness = 0.56;
    } else {
      // Crimson Dusk
      elevation = 6.5;
      azimuth = 162;
      uniforms['turbidity'].value = 10.5;
      uniforms['rayleigh'].value = 3.4;
      uniforms['mieCoefficient'].value = 0.0095;
      uniforms['mieDirectionalG'].value = 0.88;
      sunLight.color.setHex(0xff8e52);
      sunLight.intensity = 3.2;
      hemiLight.color.setHex(0x6e6580);
      hemiLight.groundColor.setHex(0x1f1715);
      hemiLight.intensity = 0.45;
      scene.fog = new THREE.FogExp2(0x6b4f45, 0.00175);
      mistMat.opacity = 0.34;
    }
    if (preset !== 'rain') {
      rainLines.visible = false;
      terrainMat.roughness = 0.9;
    }

    const phi = THREE.MathUtils.degToRad(90 - elevation);
    const theta = THREE.MathUtils.degToRad(azimuth);
    sunDirection.setFromSphericalCoords(1, phi, theta);
    uniforms['sunPosition'].value.copy(sunDirection);

    const skyOnlyScene = new THREE.Scene();
    const skyClone = new Sky();
    skyClone.scale.setScalar(100);
    skyClone.material.uniforms['turbidity'].value = uniforms['turbidity'].value;
    skyClone.material.uniforms['rayleigh'].value = uniforms['rayleigh'].value;
    skyClone.material.uniforms['mieCoefficient'].value = uniforms['mieCoefficient'].value;
    skyClone.material.uniforms['mieDirectionalG'].value = uniforms['mieDirectionalG'].value;
    skyClone.material.uniforms['sunPosition'].value.copy(sunDirection);
    skyOnlyScene.add(skyClone);

    waterUniforms.uSunDir.value.copy(sunDirection).normalize();
    waterUniforms.uSunColor.value.copy(sunLight.color);
    waterUniforms.uSkyColor.value.copy(hemiLight.color);
    if (scene.fog instanceof THREE.FogExp2) {
      waterUniforms.uFogColor.value.copy(scene.fog.color);
      waterUniforms.uFogDensity.value = scene.fog.density;
    }

    if (assets?.hdriEnvMap && assets?.hdriBgMap) {
      sky.visible = false;
      scene.environment = assets.hdriEnvMap;
      scene.background = assets.hdriBgMap;
      scene.environmentIntensity = preset === 'rain' ? 0.68 : preset === 'dusk' ? 0.72 : preset === 'mist' ? 0.92 : 0.88;
      scene.backgroundIntensity = preset === 'rain' ? 0.62 : preset === 'dusk' ? 0.78 : preset === 'mist' ? 1.05 : 0.95;
    } else {
      sky.visible = true;
      if (envRT) envRT.dispose();
      envRT = pmremGenerator.fromScene(skyOnlyScene, 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.62;
    }
  }

  setTimePreset('golden');

  function update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    const shadowDist = 145;
    sunLight.position.set(
      playerPos.x + sunDirection.x * shadowDist,
      playerPos.y + sunDirection.y * shadowDist,
      playerPos.z + sunDirection.z * shadowDist
    );
    sunLight.target.position.set(playerPos.x, playerPos.y, playerPos.z);
    sunLight.target.updateMatrixWorld();

    waterUniforms.uTime.value = elapsed;
    wfTex.offset.y = elapsed * 0.85;

    for (let i = 0; i < mistPlanes.length; i++) {
      const m = mistPlanes[i];
      m.position.x = m.userData.baseX + Math.sin(elapsed * 0.05 * m.userData.speed + m.userData.phase) * 28;
    }

    if (rainLines.visible) {
      const arr = (rainGeo.attributes.position as THREE.BufferAttribute).array as Float32Array;
      const fall = elapsed * 24;
      for (let i = 0; i < rainCount; i++) {
        const sx = rainSeeds[i * 3 + 0];
        const sy = ((rainSeeds[i * 3 + 1] - fall) % 24 + 24) % 24;
        const sz = rainSeeds[i * 3 + 2];
        const x = playerPos.x + sx;
        const y = playerPos.y + sy - 2.0;
        const z = playerPos.z + sz;
        arr[i * 6 + 0] = x;
        arr[i * 6 + 1] = y;
        arr[i * 6 + 2] = z;
        arr[i * 6 + 3] = x - 0.14;
        arr[i * 6 + 4] = y - 0.78;
        arr[i * 6 + 5] = z - 0.06;
      }
      rainGeo.attributes.position.needsUpdate = true;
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
