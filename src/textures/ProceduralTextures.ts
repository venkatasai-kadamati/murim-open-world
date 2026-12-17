import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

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
  normalStrength = 2.6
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

// ===== Painted Alpha-Tested Organic Foliage Cards =====
function createPineBoughTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Draw woody central & radiating branches
  ctx.strokeStyle = '#3b2b1e';
  ctx.lineCap = 'round';
  const branches: [number, number, number, number, number][] = [
    [256, 480, 256, 95, 14],
    [256, 390, 95, 250, 9],
    [256, 390, 415, 250, 9],
    [256, 290, 82, 165, 8],
    [256, 290, 430, 165, 8],
    [256, 200, 145, 92, 6],
    [256, 200, 368, 92, 6],
  ];
  for (const [x1, y1, x2, y2, w] of branches) {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Paint hundreds of crisp layered pine needle fans along every branch
  let seed = 42;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (const [x1, y1, x2, y2] of branches) {
    const steps = 26;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const bx = x1 + (x2 - x1) * t + (rnd() - 0.5) * 28;
      const by = y1 + (y2 - y1) * t + (rnd() - 0.5) * 24;
      const needles = 14;
      for (let n = 0; n < needles; n++) {
        const ang = -Math.PI + rnd() * Math.PI * 2;
        const len = 26 + rnd() * 44;
        const shade = 26 + Math.floor(rnd() * 38);
        ctx.strokeStyle = `rgb(${shade}, ${shade + 26 + Math.floor(rnd() * 20)}, ${shade + 4})`;
        ctx.lineWidth = 3.2 + rnd() * 2.2;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createBambooLeafTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  let seed = 1337;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Thin green twigs
  ctx.strokeStyle = '#365428';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(256, 480);
  ctx.quadraticCurveTo(240, 260, 260, 80);
  ctx.stroke();

  // Sharp lance-shaped Chinese bamboo leaf clusters
  for (let i = 0; i < 68; i++) {
    const cx = 110 + rnd() * 292;
    const cy = 65 + rnd() * 340;
    const ang = (rnd() - 0.5) * Math.PI * 1.45 + Math.PI * 0.15;
    const len = 52 + rnd() * 58;
    const wid = 8 + rnd() * 6;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    const g = 74 + Math.floor(rnd() * 58);
    ctx.fillStyle = `rgb(${Math.floor(g * 0.58)}, ${g}, ${Math.floor(g * 0.42)})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.4, -wid, len, 0);
    ctx.quadraticCurveTo(len * 0.4, wid, 0, 0);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createWillowFrondTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  let seed = 889;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Cascading weeping willow strands from top crown
  for (let s = 0; s < 28; s++) {
    const startX = 64 + (s / 27) * 384 + (rnd() - 0.5) * 14;
    const startY = 24 + rnd() * 60;
    const len = 280 + rnd() * 195;
    ctx.strokeStyle = '#5c7842';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(startX + (rnd() - 0.5) * 35, startY + len * 0.5, startX + (rnd() - 0.5) * 20, startY + len);
    ctx.stroke();

    for (let y = startY + 12; y < startY + len; y += 14) {
      const side = rnd() < 0.5 ? -1 : 1;
      const g = 92 + Math.floor(rnd() * 52);
      ctx.fillStyle = `rgb(${Math.floor(g * 0.72)}, ${g}, ${Math.floor(g * 0.52)})`;
      ctx.beginPath();
      ctx.ellipse(startX + side * 9, y, 13, 4.5, side * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createGrassBladeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const blades = 13;
  for (let i = 0; i < blades; i++) {
    const bx = 32 + (i / (blades - 1)) * 192;
    const lean = (i - blades * 0.5) * 11 + Math.sin(i * 2.1) * 16;
    const h = 150 + (i % 3) * 32;
    const grad = ctx.createLinearGradient(bx, 256, bx + lean, 256 - h);
    grad.addColorStop(0, '#2a3d20');
    grad.addColorStop(0.55, '#4c6e34');
    grad.addColorStop(1, '#849e52');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - 7, 256);
    ctx.quadraticCurveTo(bx + lean * 0.35 - 3, 256 - h * 0.55, bx + lean, 256 - h);
    ctx.quadraticCurveTo(bx + lean * 0.35 + 4, 256 - h * 0.55, bx + 7, 256);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createFireSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 82, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255, 250, 215, 1.0)');
  grad.addColorStop(0.28, 'rgba(255, 178, 56, 0.92)');
  grad.addColorStop(0.62, 'rgba(218, 68, 22, 0.52)');
  grad.addColorStop(1, 'rgba(90, 12, 4, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface TextureLibrary {
  cliffRock: PBRTextureSet;
  groundDetail: PBRTextureSet;
  stoneBrick: PBRTextureSet;
  darkWood: PBRTextureSet;
  redLacquer: PBRTextureSet;
  slateRoof: PBRTextureSet;
  plasterWall: PBRTextureSet;
  silkBrocade: PBRTextureSet;
  waterNormal: THREE.CanvasTexture;
  pineBough: THREE.CanvasTexture;
  bambooLeaf: THREE.CanvasTexture;
  willowFrond: THREE.CanvasTexture;
  grassBlade: THREE.CanvasTexture;
  fireSprite: THREE.CanvasTexture;
  godRay: THREE.CanvasTexture;
}

let cachedLibrary: TextureLibrary | null = null;

export function getTextureLibrary(): TextureLibrary {
  if (cachedLibrary) return cachedLibrary;

  // 1. Smooth stratified basalt/granite cliff rock (zero harsh step contours!)
  const cliffRock = buildTextureSet(
    256,
    1,
    (u, v) => {
      const n1 = fbmTileable(u, v, 6, 4, 23);
      const n2 = fbmTileable(u, v, 16, 3, 59);
      const strata = Math.sin((v * 10 + n1 * 2.2) * Math.PI * 2) * 0.5 + 0.5;
      const moss = Math.max(0, fbmTileable(u, v, 4, 3, 71) - 0.58) * 2.0;
      const h = n1 * 0.55 + n2 * 0.25 + strata * 0.2;
      const base = 66 + n1 * 42 + strata * 16;
      return {
        r: base * (1 - moss * 0.45) + moss * 36,
        g: base * 0.98 * (1 - moss * 0.25) + moss * 68,
        b: base * 0.94 * (1 - moss * 0.55) + moss * 28,
        h,
        rough: 0.78 + (1 - n1) * 0.18,
      };
    },
    2.4
  );

  // 2. Neutral organic micro-detail terrain texture (multiplied with vertex biome colors!)
  const groundDetail = buildTextureSet(
    256,
    1,
    (u, v) => {
      const macro = fbmTileable(u, v, 4, 4, 13);
      const micro = fbmTileable(u, v, 16, 3, 89);
      const pebble = fbmTileable(u, v, 32, 2, 149);
      // Keep albedo centered around ~190-245 so it adds crisp organic grain to vertex colors without darkening too far
      const lum = 165 + macro * 52 + micro * 30 + (pebble - 0.5) * 26;
      return {
        r: lum * 1.02,
        g: lum * 1.01,
        b: lum * 0.96,
        h: macro * 0.45 + micro * 0.35 + pebble * 0.2,
        rough: 0.82 + (1 - micro) * 0.15,
      };
    },
    2.2
  );

  // 3. Carved temple flagstone / masonry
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
      const moss = mortar ? fbmTileable(u, v, 8, 2, 93) * 0.65 : 0;
      const base = mortar ? 46 : 104 + blockTint + grain * 24;
      return {
        r: base * (1 - moss * 0.4) + moss * 38,
        g: base * 0.98 * (1 - moss * 0.15) + moss * 64,
        b: base * 0.93 * (1 - moss * 0.45) + moss * 28,
        h: mortar ? 0.18 : 0.72 + grain * 0.22,
        rough: mortar ? 0.96 : 0.74 + grain * 0.18,
      };
    },
    3.6
  );

  // 4. Weathered dark cedar timber
  const darkWood = buildTextureSet(
    256,
    2,
    (u, v) => {
      const grain = fbmTileable(u * 0.25, v * 2.0, 8, 4, 211);
      const plankEdge = (u * 4) % 1.0 < 0.03 ? 0.25 : 1.0;
      const ring = Math.sin((u * 18 + grain * 3.5) * Math.PI) * 0.5 + 0.5;
      const bVal = (50 + grain * 32 + ring * 14) * plankEdge;
      return {
        r: bVal * 1.15,
        g: bVal * 0.76,
        b: bVal * 0.48,
        h: plankEdge * (0.4 + grain * 0.4 + ring * 0.2),
        rough: 0.7 + grain * 0.22,
      };
    },
    2.8
  );

  // 5. Aged vermilion temple lacquer
  const redLacquer = buildTextureSet(
    128,
    1,
    (u, v) => {
      const wear = fbmTileable(u, v, 8, 3, 307);
      const grain = fbmTileable(u * 0.4, v * 2.0, 8, 2, 313);
      return {
        r: 128 + wear * 34,
        g: 28 + wear * 14,
        b: 22 + wear * 10,
        h: 0.5 + grain * 0.2,
        rough: 0.34 + wear * 0.28,
      };
    },
    1.5
  );

  // 6. Curved Chinese slate roof tiles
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
      const shade = (40 + arch * 34 + noise * 16) * (rowPhase < 0.14 ? 0.65 : 1.0);
      return {
        r: shade * 0.9,
        g: shade * 0.97,
        b: shade * 1.12,
        h: arch * 0.75 * lip + noise * 0.12,
        rough: 0.54 + noise * 0.22,
      };
    },
    4.6
  );

  // 7. Ancient dark weathered lime-plaster wall with rain grime & deep damp moss along lower base
  const plasterWall = buildTextureSet(
    256,
    2,
    (u, v) => {
      const n = fbmTileable(u, v, 6, 4, 521);
      const streak = fbmTileable(u * 3.0, v * 0.35, 8, 3, 557);
      const topGrime = Math.max(0, (v - 0.62) / 0.38) * streak * 42;
      const mossBottom = Math.max(0, 1 - v * 2.4) * (0.45 + 0.55 * fbmTileable(u, v, 10, 3, 541));
      const crack = Math.abs(fbmTileable(u, v, 14, 2, 577) - 0.5) < 0.03 ? 32 : 0;
      const base = 98 + n * 24 - topGrime - crack;
      return {
        r: Math.max(24, base - mossBottom * 54),
        g: Math.max(28, base * 0.94 - mossBottom * 26),
        b: Math.max(22, base * 0.82 - mossBottom * 52),
        h: 0.5 + n * 0.32 - crack * 0.02,
        rough: 0.92 + n * 0.06,
      };
    },
    2.8
  );

  // 7b. Woven Eastern silk brocade & lamellar fabric texture for martial arts robes
  const silkBrocade = buildTextureSet(
    256,
    3,
    (u, v) => {
      const weave =
        Math.sin(u * Math.PI * 2 * 32) * 0.5 + Math.cos(v * Math.PI * 2 * 32) * 0.5;
      const scroll =
        Math.sin((u * 6 + Math.sin(v * Math.PI * 2 * 3) * 0.25) * Math.PI * 2) *
        Math.cos((v * 6 + Math.cos(u * Math.PI * 2 * 3) * 0.25) * Math.PI * 2);
      const n = fbmTileable(u, v, 8, 2, 601);
      const val = 205 + weave * 10 + scroll * 20 + (n - 0.5) * 18;
      return {
        r: val,
        g: val,
        b: val,
        h: 0.5 + weave * 0.16 + scroll * 0.22,
        rough: 0.66 - scroll * 0.14,
      };
    },
    2.2
  );

  // 7c. Soft volumetric god-ray light shaft sprite
  const gc = document.createElement('canvas');
  gc.width = 128;
  gc.height = 256;
  const gctx = gc.getContext('2d')!;
  const vGrad = gctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0.0, 'rgba(255, 232, 184, 0.0)');
  vGrad.addColorStop(0.22, 'rgba(255, 232, 184, 0.32)');
  vGrad.addColorStop(0.75, 'rgba(255, 224, 168, 0.14)');
  vGrad.addColorStop(1.0, 'rgba(255, 218, 156, 0.0)');
  gctx.fillStyle = vGrad;
  gctx.fillRect(0, 0, 128, 256);
  gctx.globalCompositeOperation = 'destination-in';
  const hGrad = gctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.65, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  gctx.fillStyle = hGrad;
  gctx.fillRect(0, 0, 128, 256);
  const godRay = new THREE.CanvasTexture(gc);

  // 8. Tileable water ripple normal map
  const waterSize = 256;
  const wHeights = new Float32Array(waterSize * waterSize);
  for (let y = 0; y < waterSize; y++) {
    const v = y / waterSize;
    for (let x = 0; x < waterSize; x++) {
      const u = x / waterSize;
      const w1 = Math.sin((u * 4 + v * 2) * Math.PI * 2) * 0.22;
      const w2 = Math.cos((u * 3 - v * 5) * Math.PI * 2) * 0.18;
      const w3 = fbmTileable(u, v, 10, 4, 617) * 0.6;
      wHeights[y * waterSize + x] = w1 + w2 + w3;
    }
  }
  const waterNormal = makeNormalFromHeight(wHeights, waterSize, 2.6);
  waterNormal.repeat.set(14, 14);

  cachedLibrary = {
    cliffRock,
    groundDetail,
    stoneBrick,
    darkWood,
    redLacquer,
    slateRoof,
    plasterWall,
    silkBrocade,
    waterNormal,
    pineBough: createPineBoughTexture(),
    bambooLeaf: createBambooLeafTexture(),
    willowFrond: createWillowFrondTexture(),
    grassBlade: createGrassBladeTexture(),
    fireSprite: createFireSpriteTexture(),
    godRay,
  };
  return cachedLibrary;
}
