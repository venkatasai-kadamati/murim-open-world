import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

// Fast deterministic hash for procedural textures
function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function tileableValueNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);

  const x0 = ((xi % freq) + freq) % freq;
  const y0 = ((yi % freq) + freq) % freq;
  const x1 = (x0 + 1) % freq;
  const y1 = (y0 + 1) % freq;

  const n00 = hash2(x0, y0, seed);
  const n10 = hash2(x1, y0, seed);
  const n01 = hash2(x0, y1, seed);
  const n11 = hash2(x1, y1, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function fbmTileable(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let val = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += amp * tileableValueNoise(u, v, freq, seed + i * 31);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return val / norm;
}

function makeNormalFromHeight(height: Float32Array, size: number, strength: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function buildTextureSet(
  size: number,
  repeat: number,
  painter: (u: number, v: number, x: number, y: number) => { r: number; g: number; b: number; h: number; rough: number },
  normalStrength = 3.2
): PBRTextureSet {
  const cMap = document.createElement('canvas');
  cMap.width = cMap.height = size;
  const ctxMap = cMap.getContext('2d')!;
  const imgMap = ctxMap.createImageData(size, size);

  const cRough = document.createElement('canvas');
  cRough.width = cRough.height = size;
  const ctxRough = cRough.getContext('2d')!;
  const imgRough = ctxRough.createImageData(size, size);

  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const res = painter(u, v, x, y);
      const idx = (y * size + x) * 4;
      imgMap.data[idx] = Math.max(0, Math.min(255, Math.round(res.r)));
      imgMap.data[idx + 1] = Math.max(0, Math.min(255, Math.round(res.g)));
      imgMap.data[idx + 2] = Math.max(0, Math.min(255, Math.round(res.b)));
      imgMap.data[idx + 3] = 255;

      const rv = Math.max(0, Math.min(255, Math.round(res.rough * 255)));
      imgRough.data[idx] = rv;
      imgRough.data[idx + 1] = rv;
      imgRough.data[idx + 2] = rv;
      imgRough.data[idx + 3] = 255;

      heights[y * size + x] = res.h;
    }
  }

  ctxMap.putImageData(imgMap, 0, 0);
  ctxRough.putImageData(imgRough, 0, 0);

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeat, repeat);
  roughnessMap.anisotropy = 8;

  const normalMap = makeNormalFromHeight(heights, size, normalStrength);
  normalMap.repeat.set(repeat, repeat);

  return { map, normalMap, roughnessMap };
}

export interface TextureLibrary {
  cliffRock: PBRTextureSet;
  stoneBrick: PBRTextureSet;
  darkWood: PBRTextureSet;
  redLacquer: PBRTextureSet;
  slateRoof: PBRTextureSet;
  plasterWall: PBRTextureSet;
  waterNormal: THREE.CanvasTexture;
}

let cachedLibrary: TextureLibrary | null = null;

export function getTextureLibrary(): TextureLibrary {
  if (cachedLibrary) return cachedLibrary;

  // 1. Stratified mossy basalt/granite cliff rock
  const cliffRock = buildTextureSet(
    256,
    1,
    (u, v) => {
      const strata = Math.sin(v * Math.PI * 14 + fbmTileable(u, v, 4, 3, 11) * 5.0) * 0.5 + 0.5;
      const n1 = fbmTileable(u, v, 6, 4, 23);
      const crack = Math.abs(fbmTileable(u, v, 8, 3, 37) - 0.5) * 2.0;
      const moss = Math.max(0, fbmTileable(u, v, 4, 3, 71) - 0.56) * 2.2;
      const h = n1 * 0.65 + strata * 0.25 - (crack < 0.08 ? 0.35 : 0);
      const base = 74 + n1 * 48 + strata * 18;
      return {
        r: base * (1 - moss * 0.45) + moss * 44,
        g: base * 0.98 * (1 - moss * 0.25) + moss * 78,
        b: base * 0.94 * (1 - moss * 0.55) + moss * 34,
        h,
        rough: 0.78 + (1 - n1) * 0.18,
      };
    },
    4.5
  );

  // 2. Carved temple flagstone / masonry
  const stoneBrick = buildTextureSet(
    256,
    2,
    (u, v) => {
      const rows = 6;
      const cols = 3;
      const row = Math.floor(v * rows);
      const offsetU = (u + (row % 2) * (0.5 / cols)) % 1.0;
      const fu = (offsetU * cols) % 1.0;
      const fv = (v * rows) % 1.0;
      const mortar = fu < 0.05 || fu > 0.95 || fv < 0.08 || fv > 0.92;
      const grain = fbmTileable(u, v, 12, 3, 101);
      const blockTint = hash2(Math.floor(offsetU * cols), row, 55) * 22 - 11;
      const moss = mortar ? fbmTileable(u, v, 8, 2, 93) * 0.6 : 0;
      const base = mortar ? 52 : 114 + blockTint + grain * 26;
      return {
        r: base * (1 - moss * 0.4) + moss * 42,
        g: base * 0.98 * (1 - moss * 0.15) + moss * 68,
        b: base * 0.93 * (1 - moss * 0.45) + moss * 32,
        h: mortar ? 0.15 : 0.72 + grain * 0.25,
        rough: mortar ? 0.96 : 0.72 + grain * 0.2,
      };
    },
    4.2
  );

  // 3. Weathered dark cedar timber
  const darkWood = buildTextureSet(
    256,
    2,
    (u, v) => {
      const grain = fbmTileable(u * 0.25, v * 2.0, 8, 4, 211);
      const plankEdge = (u * 4) % 1.0 < 0.03 ? 0.25 : 1.0;
      const ring = Math.sin((u * 18 + grain * 3.5) * Math.PI) * 0.5 + 0.5;
      const bVal = (56 + grain * 34 + ring * 16) * plankEdge;
      return {
        r: bVal * 1.15,
        g: bVal * 0.78,
        b: bVal * 0.52,
        h: plankEdge * (0.4 + grain * 0.4 + ring * 0.2),
        rough: 0.68 + grain * 0.22,
      };
    },
    3.0
  );

  // 4. Aged vermilion temple lacquer
  const redLacquer = buildTextureSet(
    128,
    1,
    (u, v) => {
      const wear = fbmTileable(u, v, 8, 3, 307);
      const grain = fbmTileable(u * 0.4, v * 2.0, 8, 2, 313);
      return {
        r: 138 + wear * 34,
        g: 32 + wear * 16,
        b: 26 + wear * 12,
        h: 0.5 + grain * 0.2,
        rough: 0.36 + wear * 0.28,
      };
    },
    1.6
  );

  // 5. Curved Chinese slate roof tiles
  const slateRoof = buildTextureSet(
    256,
    3,
    (u, v) => {
      const ribs = 10;
      const rows = 8;
      const ribPhase = (u * ribs) % 1.0;
      const rowPhase = (v * rows) % 1.0;
      const arch = Math.sin(ribPhase * Math.PI);
      const lip = rowPhase < 0.14 ? 0.35 : 1.0;
      const noise = fbmTileable(u, v, 8, 3, 409);
      const shade = (46 + arch * 36 + noise * 18) * (rowPhase < 0.14 ? 0.65 : 1.0);
      return {
        r: shade * 0.92,
        g: shade * 0.98,
        b: shade * 1.12,
        h: arch * 0.75 * lip + noise * 0.12,
        rough: 0.58 + noise * 0.22,
      };
    },
    5.2
  );

  // 6. Aged lime-plaster wall
  const plasterWall = buildTextureSet(
    256,
    2,
    (u, v) => {
      const n = fbmTileable(u, v, 6, 4, 521);
      const stain = Math.max(0, 1 - v * 2.6) * fbmTileable(u, v, 8, 2, 541) * 42;
      const base = 202 + n * 24 - stain;
      return {
        r: base,
        g: base * 0.96,
        b: base * 0.88,
        h: 0.5 + n * 0.3,
        rough: 0.86 + n * 0.1,
      };
    },
    2.0
  );

  // 7. Tileable water ripple normal map
  const waterSize = 256;
  const wHeights = new Float32Array(waterSize * waterSize);
  for (let y = 0; y < waterSize; y++) {
    const v = y / waterSize;
    for (let x = 0; x < waterSize; x++) {
      const u = x / waterSize;
      const w1 = Math.sin((u * 4 + v * 2) * Math.PI * 2) * 0.25;
      const w2 = Math.cos((u * 3 - v * 5) * Math.PI * 2) * 0.2;
      const w3 = fbmTileable(u, v, 10, 4, 617) * 0.55;
      wHeights[y * waterSize + x] = w1 + w2 + w3;
    }
  }
  const waterNormal = makeNormalFromHeight(wHeights, waterSize, 2.8);
  waterNormal.repeat.set(14, 14);

  cachedLibrary = {
    cliffRock,
    stoneBrick,
    darkWood,
    redLacquer,
    slateRoof,
    plasterWall,
    waterNormal,
  };
  return cachedLibrary;
}
