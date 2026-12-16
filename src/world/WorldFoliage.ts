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
import { getLoadedAssets } from '../assets/AssetLibrary';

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

// Merge multiple non-indexed or indexed BufferGeometries with matching pos/normal/uv
function mergeCardGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    positions.set(pos.array as Float32Array, vOffset * 3);
    normals.set(norm.array as Float32Array, vOffset * 3);
    uvs.set(uv.array as Float32Array, vOffset * 2);

    if (g.index) {
      const idx = g.index.array;
      for (let k = 0; k < idx.length; k++) {
        indices[iOffset + k] = idx[k] + vOffset;
      }
      iOffset += idx.length;
    } else {
      for (let k = 0; k < pos.count; k++) {
        indices[iOffset + k] = k + vOffset;
      }
      iOffset += pos.count;
    }
    vOffset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

export interface WorldFoliageHandle {
  update: (elapsed: number, playerPos: THREE.Vector3) => void;
}

export function createWorldFoliage(scene: THREE.Scene): WorldFoliageHandle {
  const rand = mulberry32(20261216);
  const tex = getTextureLibrary();
  const assets = getLoadedAssets();
  const dummy = new THREE.Object3D();
  const colorVar = new THREE.Color();

  function isInsidePlaza(x: number, z: number): boolean {
    if (Math.hypot(x - 0, z - 45) < 42) return true;
    if (Math.hypot(x + 220, z + 225) < 48) return true;
    if (Math.hypot(x - 245, z + 205) < 52) return true;
    if (Math.hypot(x + 245, z - 255) < 22) return true;
    return false;
  }

  // ===== 1. High-Poly Sculpted Gnarled Huangshan Mountain Pines & Autumn Maples (780 Instanced GLBs + 1K Scanned Bark PBR) =====
  const pineCount = 780;
  const trunkGeo = assets?.models.gnarledPineTrunk ?? new THREE.CylinderGeometry(0.18, 0.44, 7.6, 7);
  if (!assets?.models.gnarledPineTrunk) trunkGeo.translate(0, 3.8, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    map: assets?.pbr.bark.map ?? tex.darkWood.map,
    normalMap: assets?.pbr.bark.normalMap ?? tex.darkWood.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: assets?.pbr.bark.roughnessMap ?? null,
    roughness: 0.94,
    color: 0x85715c,
  });

  // Build organic layered horizontal + tilted pine bough canopy out of 7 crossed foliage cards
  const boughPlanes: THREE.BufferGeometry[] = [];
  const tierConfigs = [
    { y: 4.5, s: 5.6, rx: -0.25, ry: 0.0 },
    { y: 5.3, s: 5.2, rx: 0.2, ry: Math.PI * 0.38 },
    { y: 6.2, s: 4.6, rx: -0.18, ry: Math.PI * 0.72 },
    { y: 7.1, s: 4.0, rx: 0.15, ry: Math.PI * 1.15 },
    { y: 8.1, s: 3.3, rx: -0.15, ry: Math.PI * 1.6 },
    // Crossed vertical silhouette cards so trees look full from ground level too
    { y: 6.2, s: 4.8, rx: 0, ry: 0.25, vertical: true },
    { y: 6.2, s: 4.8, rx: 0, ry: 1.82, vertical: true },
  ];
  for (const tc of tierConfigs) {
    const p = new THREE.PlaneGeometry(tc.s, tc.s);
    if (!tc.vertical) {
      p.rotateX(-Math.PI / 2 + tc.rx);
    }
    p.rotateY(tc.ry);
    p.translate(0, tc.y, 0);
    boughPlanes.push(p);
  }
  const pineCanopyGeo = mergeCardGeometries(boughPlanes);

  const pineCanopyMat = new THREE.MeshStandardMaterial({
    map: tex.pineBough,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.02,
  });

  const pineTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
  const pineCanopies = new THREE.InstancedMesh(pineCanopyGeo, pineCanopyMat, pineCount);
  pineTrunks.castShadow = true;
  pineCanopies.castShadow = true;
  pineTrunks.receiveShadow = true;
  pineCanopies.receiveShadow = true;

  let pIdx = 0;
  for (let attempts = 0; attempts < 11000 && pIdx < pineCount; attempts++) {
    const x = (rand() * 2 - 1) * (WORLD_HALF - 70);
    const z = (rand() * 2 - 1) * (WORLD_HALF - 70);
    if (isInsidePlaza(x, z)) continue;
    if (getRoadFactor(x, z) > 0.25) continue;
    if (Math.hypot(x + 215, z - 215) < 125) continue;

    const y = getTerrainHeight(x, z);
    if (y < 2.6 || y > 118) continue;
    const n = getTerrainNormal(x, z);
    if (n.ny < 0.68) continue;

    const s = 0.8 + rand() * 0.95;
    dummy.position.set(x, y - 0.35, z);
    dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
    dummy.scale.set(s, s * (0.9 + rand() * 0.35), s);
    dummy.updateMatrix();

    pineTrunks.setMatrixAt(pIdx, dummy.matrix);
    pineCanopies.setMatrixAt(pIdx, dummy.matrix);

    const dFort = Math.hypot(x - 245, z + 205);
    if (dFort < 185 && rand() < 0.65) {
      // Autumn/scorched bronze-crimson mountain cypresses near Iron-Blood Fortress
      colorVar.setHex(0xb8764a).offsetHSL((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.08);
    } else {
      colorVar.setHex(0xa8c29e).offsetHSL((rand() - 0.5) * 0.03, 0, (rand() - 0.5) * 0.1);
    }
    pineCanopies.setColorAt(pIdx, colorVar);
    pIdx++;
  }
  pineTrunks.count = pineCanopies.count = pIdx;
  scene.add(pineTrunks, pineCanopies);

  // ===== 2. Whispering Bamboo Sea (1500 Tall Culms + Layered Painted Bamboo Leaf Fronds!) =====
  const bambooCount = 1500;
  const bambooGeo = new THREE.CylinderGeometry(0.075, 0.125, 14.2, 6);
  bambooGeo.translate(0, 7.1, 0);
  const bambooMat = new THREE.MeshStandardMaterial({
    color: 0x456f34,
    roughness: 0.38,
    metalness: 0.06,
  });

  // Crossed delicate bamboo frond planes at top 40% of stalk
  const bf1 = new THREE.PlaneGeometry(4.4, 5.2);
  bf1.translate(0, 11.4, 0);
  const bf2 = new THREE.PlaneGeometry(4.4, 5.2);
  bf2.rotateY(Math.PI * 0.5);
  bf2.translate(0, 11.8, 0);
  const bf3 = new THREE.PlaneGeometry(3.8, 4.2);
  bf3.rotateY(Math.PI * 0.25);
  bf3.translate(0, 8.6, 0);
  const bambooLeafGeo = mergeCardGeometries([bf1, bf2, bf3]);

  const bambooLeafMat = new THREE.MeshStandardMaterial({
    map: tex.bambooLeaf,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.72,
  });

  const bambooStalks = new THREE.InstancedMesh(bambooGeo, bambooMat, bambooCount);
  const bambooLeaves = new THREE.InstancedMesh(bambooLeafGeo, bambooLeafMat, bambooCount);
  bambooStalks.castShadow = true;
  bambooLeaves.castShadow = true;

  let bIdx = 0;
  for (let attempts = 0; attempts < 6500 && bIdx < bambooCount; attempts++) {
    let x: number;
    let z: number;
    if (rand() < 0.82) {
      const ang = rand() * Math.PI * 2;
      const rad = 22 + Math.sqrt(rand()) * 165;
      x = -215 + Math.cos(ang) * rad;
      z = 215 + Math.sin(ang) * rad;
    } else {
      x = -85 + (rand() - 0.5) * 140;
      z = 85 + (rand() - 0.5) * 130;
    }
    if (isInsidePlaza(x, z)) continue;
    if (getRoadFactor(x, z) > 0.22) continue;
    const y = getTerrainHeight(x, z);
    if (y < 2.2 || y > 48) continue;
    const n = getTerrainNormal(x, z);
    if (n.ny < 0.78) continue;

    const s = 0.72 + rand() * 0.7;
    dummy.position.set(x, y - 0.3, z);
    dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
    dummy.scale.set(s, s * (0.85 + rand() * 0.45), s);
    dummy.updateMatrix();
    bambooStalks.setMatrixAt(bIdx, dummy.matrix);
    bambooLeaves.setMatrixAt(bIdx, dummy.matrix);

    colorVar.setHex(0x88b872).offsetHSL((rand() - 0.5) * 0.03, 0, (rand() - 0.5) * 0.1);
    bambooStalks.setColorAt(bIdx, colorVar);
    bambooLeaves.setColorAt(bIdx, colorVar);
    bIdx++;
  }
  bambooStalks.count = bambooLeaves.count = bIdx;
  scene.add(bambooStalks, bambooLeaves);

  // ===== 3. Weeping River Willows & Peach Blossoms (Alpha-Tested Cascading Fronds!) =====
  const willowCount = 76;
  const wTrunkGeo = new THREE.CylinderGeometry(0.22, 0.44, 4.8, 7);
  wTrunkGeo.translate(0, 2.4, 0);

  const wfCards: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const p = new THREE.PlaneGeometry(6.4, 5.8);
    p.rotateY((k / 4) * Math.PI);
    p.translate(0, 5.0, 0);
    wfCards.push(p);
  }
  const wCanopyGeo = mergeCardGeometries(wfCards);
  const wCanopyMat = new THREE.MeshStandardMaterial({
    map: tex.willowFrond,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.8,
  });

  const willowTrunks = new THREE.InstancedMesh(wTrunkGeo, trunkMat, willowCount);
  const willowCanopies = new THREE.InstancedMesh(wCanopyGeo, wCanopyMat, willowCount);
  willowTrunks.castShadow = willowCanopies.castShadow = true;

  let wIdx = 0;
  for (let i = 0; i < 450 && wIdx < willowCount; i++) {
    const z = -90 + rand() * 310;
    const rc = getRiverCenterX(z);
    const rw = getRiverWidth(z);
    const side = rand() < 0.5 ? -1 : 1;
    const x = rc + side * (rw * 0.92 + 3 + rand() * 15);
    if (getRoadFactor(x, z) > 0.35) continue;
    const y = getTerrainHeight(x, z);
    if (y < 1.2 || y > 12) continue;

    const s = 0.85 + rand() * 0.5;
    dummy.position.set(x, y - 0.3, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, side * -0.09);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    willowTrunks.setMatrixAt(wIdx, dummy.matrix);
    willowCanopies.setMatrixAt(wIdx, dummy.matrix);

    if (rand() < 0.25) {
      colorVar.setHex(0xeba8b4); // Subtle peach blossom tint
    } else {
      colorVar.setHex(0x9fc288).offsetHSL((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.08);
    }
    willowCanopies.setColorAt(wIdx, colorVar);
    wIdx++;
  }
  willowTrunks.count = willowCanopies.count = wIdx;
  scene.add(willowTrunks, willowCanopies);

  // ===== 4. Real CC0 Photogrammetry Scanned Mossy Cliff & River Boulders (Instanced) =====
  const rockCount = 240;
  const rockGeo = assets?.models.boulderGeo ?? new THREE.DodecahedronGeometry(1.6, 1);
  const rockMat =
    assets?.models.boulderMat ??
    new THREE.MeshStandardMaterial({
      map: assets?.pbr.cliff.map ?? tex.cliffRock.map,
      normalMap: assets?.pbr.cliff.normalMap ?? tex.cliffRock.normalMap,
      roughnessMap: assets?.pbr.cliff.roughnessMap ?? tex.cliffRock.roughnessMap,
      roughness: 0.9,
      metalness: 0.05,
    });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.castShadow = true;
  rocks.receiveShadow = true;

  let rIdx = 0;
  for (let attempts = 0; attempts < 2400 && rIdx < rockCount; attempts++) {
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

  // ===== 5. Dense Instanced Crossed Grass & Fern Tufts (8,500 alpha-tested clumps!) =====
  const grassCount = 8500;
  const gp1 = new THREE.PlaneGeometry(1.25, 0.95);
  gp1.translate(0, 0.45, 0);
  const gp2 = new THREE.PlaneGeometry(1.25, 0.95);
  gp2.rotateY(Math.PI * 0.5);
  gp2.translate(0, 0.45, 0);
  const grassGeo = mergeCardGeometries([gp1, gp2]);

  const grassMat = new THREE.MeshStandardMaterial({
    map: tex.grassBlade,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.9,
    metalness: 0.0,
  });

  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  grassMesh.receiveShadow = true;

  let gIdx = 0;
  for (let attempts = 0; attempts < 20000 && gIdx < grassCount; attempts++) {
    const x = (rand() * 2 - 1) * 350;
    const z = (rand() * 2 - 1) * 350;
    if (isInsidePlaza(x, z)) continue;
    if (getRoadFactor(x, z) > 0.2) continue;
    const y = getTerrainHeight(x, z);
    if (y < 2.0 || y > 62) continue;
    const n = getTerrainNormal(x, z);
    if (n.ny < 0.84) continue;

    const s = 0.7 + rand() * 1.1;
    dummy.position.set(x, y - 0.05, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.75 + rand() * 0.65), s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gIdx, dummy.matrix);

    const dFort = Math.hypot(x - 245, z + 205);
    if (dFort < 140) {
      colorVar.setHex(0x8e7248).offsetHSL(0, 0, (rand() - 0.5) * 0.1);
    } else {
      colorVar.setHex(0x9cb87c).offsetHSL((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.12);
    }
    grassMesh.setColorAt(gIdx, colorVar);
    gIdx++;
  }
  grassMesh.count = gIdx;
  scene.add(grassMesh);

  // ===== 6. Floating Atmospheric Motes / Petals / Embers following Player =====
  const moteCount = 340;
  const motePos = new Float32Array(moteCount * 3);
  const moteOffsets = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    moteOffsets[i * 3] = (rand() - 0.5) * 80;
    moteOffsets[i * 3 + 1] = rand() * 24;
    moteOffsets[i * 3 + 2] = (rand() - 0.5) * 80;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  // Soft circular bokeh sprite texture so motes never appear as harsh squares
  const mc = document.createElement('canvas');
  mc.width = mc.height = 64;
  const mctx = mc.getContext('2d')!;
  const mgrad = mctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  mgrad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  mgrad.addColorStop(0.45, 'rgba(255,244,210,0.65)');
  mgrad.addColorStop(1.0, 'rgba(255,230,180,0.0)');
  mctx.fillStyle = mgrad;
  mctx.fillRect(0, 0, 64, 64);
  const moteTex = new THREE.CanvasTexture(mc);

  const moteMat = new THREE.PointsMaterial({
    map: moteTex,
    color: 0xf7e3b2,
    size: 0.28,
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
      const py = playerPos.y + (((oy + elapsed * (dFort < 140 ? 1.8 : -0.45)) % 24) + 24) % 24 - 2;
      const pz = playerPos.z + oz + Math.cos(elapsed * 0.38 + i * 1.3) * 3.5;
      pos.setXYZ(i, px, py, pz);
    }
    pos.needsUpdate = true;
  }

  return { update };
}
