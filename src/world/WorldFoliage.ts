import * as THREE from 'three';
import {
  WORLD_HALF,
  WATER_Y,
  getTerrainHeight,
  getTerrainNormal,
  getRoadFactor,
  getRiverCenterX,
  getRiverWidth,
} from './TerrainHeight';
import { getTextureLibrary } from '../textures/ProceduralTextures';

// Deterministic PRNG so the forest layout is reproducible and stable
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface WorldFoliageHandle {
  update: (elapsed: number, playerPos: THREE.Vector3) => void;
}

export function createWorldFoliage(scene: THREE.Scene): WorldFoliageHandle {
  const rand = mulberry32(20261216);
  const tex = getTextureLibrary();
  const dummy = new THREE.Object3D();

  // Helper to keep architecture plazas clear
  function isInsidePlaza(x: number, z: number): boolean {
    if (Math.hypot(x - 0, z - 45) < 42) return true; // Qinghe Town center
    if (Math.hypot(x + 220, z + 225) < 44) return true; // Temple courtyard
    if (Math.hypot(x - 245, z + 205) < 48) return true; // Fortress courtyard
    if (Math.hypot(x + 245, z - 255) < 20) return true; // Bamboo shrine
    return false;
  }

  // ===== 1. Gnarled Mountain Pines (Instanced trunks + 3 tiered needle crowns) =====
  const pineCount = 460;
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.48, 6.4, 7);
  trunkGeo.translate(0, 3.2, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    map: tex.darkWood.map,
    normalMap: tex.darkWood.normalMap,
    roughness: 0.9,
    color: 0x5c4a3c,
  });

  const crown1Geo = new THREE.ConeGeometry(3.2, 3.8, 7);
  crown1Geo.translate(0, 5.4, 0);
  const crown2Geo = new THREE.ConeGeometry(2.5, 3.2, 7);
  crown2Geo.translate(0.2, 7.6, -0.15);
  const crown3Geo = new THREE.ConeGeometry(1.7, 2.5, 7);
  crown3Geo.translate(-0.15, 9.4, 0.15);

  const pineNeedleMat = new THREE.MeshStandardMaterial({
    color: 0x263f2a,
    roughness: 0.88,
    metalness: 0.02,
  });

  const pineTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
  const pineCrown1 = new THREE.InstancedMesh(crown1Geo, pineNeedleMat, pineCount);
  const pineCrown2 = new THREE.InstancedMesh(crown2Geo, pineNeedleMat, pineCount);
  const pineCrown3 = new THREE.InstancedMesh(crown3Geo, pineNeedleMat, pineCount);
  pineTrunks.castShadow = pineCrown1.castShadow = pineCrown2.castShadow = true;
  pineTrunks.receiveShadow = pineCrown1.receiveShadow = true;

  let pIdx = 0;
  const colorVar = new THREE.Color();
  for (let attempts = 0; attempts < 5000 && pIdx < pineCount; attempts++) {
    const x = (rand() * 2 - 1) * (WORLD_HALF - 70);
    const z = (rand() * 2 - 1) * (WORLD_HALF - 70);
    if (isInsidePlaza(x, z)) continue;
    if (getRoadFactor(x, z) > 0.25) continue;
    // Leave bamboo sea primarily for bamboo
    if (Math.hypot(x + 215, z - 215) < 125) continue;

    const y = getTerrainHeight(x, z);
    if (y < 4.0 || y > 118) continue;
    const n = getTerrainNormal(x, z);
    if (n.ny < 0.72) continue;

    const s = 0.75 + rand() * 0.95;
    dummy.position.set(x, y - 0.35, z);
    dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
    dummy.scale.set(s, s * (0.9 + rand() * 0.35), s);
    dummy.updateMatrix();

    pineTrunks.setMatrixAt(pIdx, dummy.matrix);
    pineCrown1.setMatrixAt(pIdx, dummy.matrix);
    pineCrown2.setMatrixAt(pIdx, dummy.matrix);
    pineCrown3.setMatrixAt(pIdx, dummy.matrix);

    // Subtle color tint — darker/autumn near Crimson Fortress
    const dFort = Math.hypot(x - 245, z + 205);
    if (dFort < 185 && rand() < 0.65) {
      colorVar.setHex(0x6b3a24).offsetHSL((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.08);
    } else {
      colorVar.setHex(0x28432b).offsetHSL((rand() - 0.5) * 0.04, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.08);
    }
    pineCrown1.setColorAt(pIdx, colorVar);
    pineCrown2.setColorAt(pIdx, colorVar);
    pineCrown3.setColorAt(pIdx, colorVar);
    pIdx++;
  }
  pineTrunks.count = pineCrown1.count = pineCrown2.count = pineCrown3.count = pIdx;
  scene.add(pineTrunks, pineCrown1, pineCrown2, pineCrown3);

  // ===== 2. Whispering Bamboo Sea (1400 tall swaying emerald stalks) =====
  const bambooCount = 1400;
  const bambooGeo = new THREE.CylinderGeometry(0.08, 0.13, 13.5, 6);
  bambooGeo.translate(0, 6.75, 0);
  const bambooMat = new THREE.MeshStandardMaterial({
    color: 0x4d7a3c,
    roughness: 0.42,
    metalness: 0.06,
  });
  const bambooLeafGeo = new THREE.ConeGeometry(1.5, 4.4, 5);
  bambooLeafGeo.translate(0, 12.2, 0);
  const bambooLeafMat = new THREE.MeshStandardMaterial({
    color: 0x3b6930,
    roughness: 0.78,
  });

  const bambooStalks = new THREE.InstancedMesh(bambooGeo, bambooMat, bambooCount);
  const bambooLeaves = new THREE.InstancedMesh(bambooLeafGeo, bambooLeafMat, bambooCount);
  bambooStalks.castShadow = true;
  bambooStalks.receiveShadow = true;

  let bIdx = 0;
  for (let attempts = 0; attempts < 6000 && bIdx < bambooCount; attempts++) {
    // 80% concentrated in SW Bamboo Sea, 20% in scenic groves near Qinghe Town & Temple foothills
    let x: number;
    let z: number;
    if (rand() < 0.8) {
      const ang = rand() * Math.PI * 2;
      const rad = 22 + Math.sqrt(rand()) * 165;
      x = -215 + Math.cos(ang) * rad;
      z = 215 + Math.sin(ang) * rad;
    } else {
      x = -95 + (rand() - 0.5) * 140;
      z = 85 + (rand() - 0.5) * 130;
    }
    if (isInsidePlaza(x, z)) continue;
    if (getRoadFactor(x, z) > 0.2) continue;
    const y = getTerrainHeight(x, z);
    if (y < 2.2 || y > 48) continue;
    const n = getTerrainNormal(x, z);
    if (n.ny < 0.78) continue;

    const s = 0.7 + rand() * 0.75;
    dummy.position.set(x, y - 0.3, z);
    dummy.rotation.set((rand() - 0.5) * 0.12, rand() * Math.PI * 2, (rand() - 0.5) * 0.12);
    dummy.scale.set(s, s * (0.85 + rand() * 0.45), s);
    dummy.updateMatrix();
    bambooStalks.setMatrixAt(bIdx, dummy.matrix);
    bambooLeaves.setMatrixAt(bIdx, dummy.matrix);

    colorVar.setHex(0x4a7838).offsetHSL((rand() - 0.5) * 0.03, 0, (rand() - 0.5) * 0.09);
    bambooStalks.setColorAt(bIdx, colorVar);
    bambooLeaves.setColorAt(bIdx, colorVar);
    bIdx++;
  }
  bambooStalks.count = bambooLeaves.count = bIdx;
  scene.add(bambooStalks, bambooLeaves);

  // ===== 3. Riverbank Weeping Willows & Peach Blossom Trees near Qinghe Town =====
  const willowCount = 72;
  const wTrunkGeo = new THREE.CylinderGeometry(0.24, 0.45, 4.6, 7);
  wTrunkGeo.translate(0, 2.3, 0);
  const wCanopyGeo = new THREE.DodecahedronGeometry(3.3, 1);
  wCanopyGeo.scale(1.25, 0.85, 1.25);
  wCanopyGeo.translate(0, 5.2, 0);
  const wCanopyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
  });

  const willowTrunks = new THREE.InstancedMesh(wTrunkGeo, trunkMat, willowCount);
  const willowCanopies = new THREE.InstancedMesh(wCanopyGeo, wCanopyMat, willowCount);
  willowTrunks.castShadow = willowCanopies.castShadow = true;

  let wIdx = 0;
  for (let i = 0; i < 400 && wIdx < willowCount; i++) {
    const z = -90 + rand() * 310;
    const rc = getRiverCenterX(z);
    const rw = getRiverWidth(z);
    const side = rand() < 0.5 ? -1 : 1;
    const x = rc + side * (rw * 0.92 + 3 + rand() * 16);
    if (getRoadFactor(x, z) > 0.35) continue;
    const y = getTerrainHeight(x, z);
    if (y < 1.2 || y > 12) continue;

    const s = 0.8 + rand() * 0.55;
    dummy.position.set(x, y - 0.3, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, side * -0.1);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    willowTrunks.setMatrixAt(wIdx, dummy.matrix);
    willowCanopies.setMatrixAt(wIdx, dummy.matrix);

    // Mix weeping green willows with occasional Murim peach-blossom trees
    if (rand() < 0.24) {
      colorVar.setHex(0xd48b99).offsetHSL(0, 0, (rand() - 0.5) * 0.08);
    } else {
      colorVar.setHex(0x4b6e3c).offsetHSL((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.08);
    }
    willowCanopies.setColorAt(wIdx, colorVar);
    wIdx++;
  }
  willowTrunks.count = willowCanopies.count = wIdx;
  scene.add(willowTrunks, willowCanopies);

  // ===== 4. Mossy Cliff & River Boulders (Instanced) =====
  const rockCount = 340;
  const rockGeo = new THREE.DodecahedronGeometry(1.6, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    map: tex.cliffRock.map,
    normalMap: tex.cliffRock.normalMap,
    roughnessMap: tex.cliffRock.roughnessMap,
    roughness: 0.9,
    metalness: 0.05,
  });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.castShadow = true;
  rocks.receiveShadow = true;

  let rIdx = 0;
  for (let attempts = 0; attempts < 2200 && rIdx < rockCount; attempts++) {
    const x = (rand() * 2 - 1) * (WORLD_HALF - 90);
    const z = (rand() * 2 - 1) * (WORLD_HALF - 90);
    if (isInsidePlaza(x, z)) continue;
    if (getRoadFactor(x, z) > 0.25) continue;
    const y = getTerrainHeight(x, z);
    if (y < WATER_Y - 1.2 || y > 115) continue;

    const sx = 0.7 + rand() * 2.8;
    const sy = 0.5 + rand() * 1.9;
    const sz = 0.7 + rand() * 2.6;
    dummy.position.set(x, y - sy * 0.25, z);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rocks.setMatrixAt(rIdx, dummy.matrix);
    rIdx++;
  }
  rocks.count = rIdx;
  scene.add(rocks);

  // ===== 5. Dense Instanced Grass & Fern Tufts across valleys =====
  const grassCount = 3200;
  const grassGeo = new THREE.ConeGeometry(0.32, 0.95, 4);
  grassGeo.translate(0, 0.45, 0);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
  });
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  grassMesh.receiveShadow = true;

  let gIdx = 0;
  for (let attempts = 0; attempts < 9000 && gIdx < grassCount; attempts++) {
    const x = (rand() * 2 - 1) * 340;
    const z = (rand() * 2 - 1) * 340;
    if (isInsidePlaza(x, z)) continue;
    if (getRoadFactor(x, z) > 0.2) continue;
    const y = getTerrainHeight(x, z);
    if (y < 2.2 || y > 62) continue;
    const n = getTerrainNormal(x, z);
    if (n.ny < 0.85) continue;

    const s = 0.65 + rand() * 1.15;
    dummy.position.set(x, y - 0.08, z);
    dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    dummy.scale.set(s, s * (0.7 + rand() * 0.7), s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gIdx, dummy.matrix);

    colorVar.setHex(0x466335).offsetHSL((rand() - 0.5) * 0.05, 0, (rand() - 0.5) * 0.1);
    grassMesh.setColorAt(gIdx, colorVar);
    gIdx++;
  }
  grassMesh.count = gIdx;
  scene.add(grassMesh);

  // ===== 6. Floating Atmospheric Motes / Petals / Embers following Player =====
  const moteCount = 320;
  const motePos = new Float32Array(moteCount * 3);
  const moteOffsets = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    moteOffsets[i * 3] = (rand() - 0.5) * 80;
    moteOffsets[i * 3 + 1] = rand() * 24;
    moteOffsets[i * 3 + 2] = (rand() - 0.5) * 80;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xf7e3b2,
    size: 0.24,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  scene.add(motes);

  function update(elapsed: number, playerPos: THREE.Vector3): void {
    const pos = moteGeo.attributes.position as THREE.BufferAttribute;
    // Shift mote color toward glowing embers when near Iron-Blood Fortress
    const dFort = Math.hypot(playerPos.x - 245, playerPos.z + 205);
    if (dFort < 140) {
      moteMat.color.setHex(0xff783b);
    } else {
      moteMat.color.setHex(0xf7e3b2);
    }

    for (let i = 0; i < moteCount; i++) {
      const ox = moteOffsets[i * 3];
      const oy = moteOffsets[i * 3 + 1];
      const oz = moteOffsets[i * 3 + 2];
      const px = playerPos.x + ox + Math.sin(elapsed * 0.45 + i) * 3.5;
      const py = playerPos.y + ((oy + elapsed * (dFort < 140 ? 1.8 : -0.45)) % 24 + 24) % 24 - 2;
      const pz = playerPos.z + oz + Math.cos(elapsed * 0.38 + i * 1.3) * 3.5;
      pos.setXYZ(i, px, py, pz);
    }
    pos.needsUpdate = true;
  }

  return { update };
}
