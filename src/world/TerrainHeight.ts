export const WORLD_SIZE = 1200;
export const WORLD_HALF = WORLD_SIZE * 0.5;
export const WATER_Y = 0.0;

function hash2i(x: number, z: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function noise2D(x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);

  const a = hash2i(xi, zi);
  const b = hash2i(xi + 1, zi);
  const c = hash2i(xi, zi + 1);
  const d = hash2i(xi + 1, zi + 1);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm2D(x: number, z: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let max = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * (noise2D(x * freq, z * freq) * 2 - 1);
    max += amp;
    amp *= 0.48;
    freq *= 2.04;
  }
  return sum / max;
}

function ridgedNoise2D(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let max = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1.0 - Math.abs(noise2D(x * freq, z * freq) * 2 - 1);
    sum += amp * n * n;
    max += amp;
    amp *= 0.5;
    freq *= 2.05;
  }
  return sum / max;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Centerline X of the winding Jade River as a function of Z.
 * Flows from the northern mountain gorge (x≈-45, z=-250) cleanly EAST of Jade-Mist Temple (-220,-225),
 * curves gracefully through Qinghe River Town (x≈12, z=45), and exits SE.
 */
export function getRiverCenterX(z: number): number {
  const baseSlope = z * 0.34 + 6;
  const meander =
    Math.sin(z * 0.009 + 0.35) * 44 +
    Math.sin(z * 0.021 - 0.6) * 14;
  return baseSlope + meander;
}

export function getRiverWidth(z: number): number {
  const townBoost = Math.exp(-Math.pow((z - 45) / 145, 2)) * 11;
  return 16 + townBoost;
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

export function getRoadFactor(x: number, z: number): number {
  const segs: [number, number, number, number][] = [
    [-12, 35, -75, -25],
    [-75, -25, -145, -120],
    [-145, -120, -220, -225],
    [-12, 35, 95, -35],
    [95, -35, 175, -130],
    [175, -130, 245, -205],
    [-12, 35, -105, 125],
    [-105, 125, -245, 255],
  ];
  let minD = 9999;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const d = distToSegment(x, z, s[0], s[1], s[2], s[3]);
    if (d < minD) minD = d;
  }
  return 1.0 - smoothstep(3.5, 9.5, minD);
}

export function getTerrainHeight(x: number, z: number): number {
  // Base rolling Murim valleys & foothills
  let h = 10.5 + fbm2D(x * 0.0028, z * 0.0028, 5) * 24.0;
  h += ridgedNoise2D(x * 0.0052 + 17.3, z * 0.0052 - 9.1, 3) * 14.0;

  // 1. Qinghe River Town valley — gentle terraced riverbanks around (0, 45)
  const dTown = Math.hypot(x - 0, z - 45);
  const townMask = 1.0 - smoothstep(55, 155, dTown);
  const townTarget = 3.8 + fbm2D(x * 0.015, z * 0.015, 2) * 0.45;
  h = h * (1 - townMask) + townTarget * townMask;

  // 2. Jade-Mist Mountain Temple (NW High Peak) around (-220, -225)
  const dTemple = Math.hypot(x + 220, z + 225);
  const templeMountain = Math.exp(-Math.pow(dTemple / 175, 2)) * 54.0;
  h += templeMountain;
  // Wide flat terraced temple courtyard summit at y = 56
  const templePlateau = 1.0 - smoothstep(42, 84, dTemple);
  h = h * (1 - templePlateau) + 56.0 * templePlateau;

  // 3. Iron-Blood Fortress (NE Crimson Crags) around (245, -205)
  const dFort = Math.hypot(x - 245, z + 205);
  const fortCrag = Math.exp(-Math.pow(dFort / 175, 2)) * 38.0;
  h += fortCrag + ridgedNoise2D(x * 0.014, z * 0.014, 3) * 10.0 * Math.exp(-Math.pow(dFort / 220, 2));
  const fortPlateau = 1.0 - smoothstep(46, 86, dFort);
  h = h * (1 - fortPlateau) + 42.0 * fortPlateau;

  // 4. Whispering Bamboo Sea (SW rolling hills + ancient shrine clearing)
  const dShrine = Math.hypot(x + 245, z - 255);
  const shrineClearing = 1.0 - smoothstep(20, 48, dShrine);
  h = h * (1 - shrineClearing) + 15.0 * shrineClearing;

  // 5. Carve the winding Jade River channel (protected from ever cutting Temple or Fortress plateaus!)
  if (z > -255) {
    const riverX = getRiverCenterX(z);
    const riverW = getRiverWidth(z);
    const distR = Math.abs(x - riverX);
    const carve = 1.0 - smoothstep(riverW * 0.45, riverW * 1.65, distR);
    const fadeStart = smoothstep(-255, -205, z);
    const templeProtect = smoothstep(95, 130, dTemple);
    const fortProtect = smoothstep(95, 130, dFort);
    const effectiveCarve = carve * fadeStart * templeProtect * fortProtect;
    const riverBed = -4.5 + Math.sin(z * 0.05) * 0.35;
    h = h * (1 - effectiveCarve) + riverBed * effectiveCarve;
  }

  // 6. Towering Cloud-Split Karst/Granite Peaks around outer ring (r > 380m)
  const rEdge = Math.hypot(x, z);
  if (rEdge > 380) {
    const ring = smoothstep(380, 560, rEdge);
    const spires = ridgedNoise2D(x * 0.0085 + 3.1, z * 0.0085 - 5.4, 4);
    h += ring * (54.0 + spires * 145.0);
  }

  return h;
}

export function getTerrainNormal(x: number, z: number): { nx: number; ny: number; nz: number } {
  const eps = 1.0;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  const nx = hL - hR;
  const ny = 2.0 * eps;
  const nz = hD - hU;
  const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
  return { nx: nx * inv, ny: ny * inv, nz: nz * inv };
}

export interface BridgeDef {
  x: number;
  z: number;
  length: number;
  width: number;
  yaw: number;
  deckY: number;
  archHeight: number;
}

export const WORLD_BRIDGES: BridgeDef[] = [
  // Main Qinghe Town arched stone bridge (center)
  {
    x: getRiverCenterX(36),
    z: 36,
    length: 50,
    width: 8.5,
    yaw: 0.22,
    deckY: 3.6,
    archHeight: 3.2,
  },
  // South Qinghe dock bridge
  {
    x: getRiverCenterX(96),
    z: 96,
    length: 46,
    width: 6.5,
    yaw: 0.34,
    deckY: 3.3,
    archHeight: 2.3,
  },
  // Northern Gorge bridge toward Iron-Blood Fortress
  {
    x: getRiverCenterX(-85),
    z: -85,
    length: 46,
    width: 7.5,
    yaw: 0.26,
    deckY: 8.8,
    archHeight: 2.8,
  },
];

export function getWalkableHeight(x: number, z: number): number {
  let h = getTerrainHeight(x, z);
  for (let i = 0; i < WORLD_BRIDGES.length; i++) {
    const b = WORLD_BRIDGES[i];
    const dx = x - b.x;
    const dz = z - b.z;
    const cos = Math.cos(-b.yaw);
    const sin = Math.sin(-b.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) <= b.length * 0.5 && Math.abs(lz) <= b.width * 0.55) {
      const t = lx / (b.length * 0.5);
      const arch = Math.cos(t * Math.PI * 0.5) * b.archHeight;
      const bridgeY = b.deckY + arch;
      if (bridgeY > h) h = bridgeY;
    }
  }
  return h;
}
