export const WORLD_SIZE = 1200;
export const WORLD_HALF = WORLD_SIZE * 0.5;
export const WATER_Y = 0.0;

// Deterministic 2D value noise for seamless terrain queries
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
 * Flows from NW mountain waterfall (-250, -255) through Qinghe River Town (0, 45) out SE (350, 500).
 */
export function getRiverCenterX(z: number): number {
  const baseSlope = z * 0.56 - 22;
  const meander =
    Math.sin(z * 0.0095 + 0.4) * 58 +
    Math.sin(z * 0.022 - 0.8) * 18;
  return baseSlope + meander;
}

export function getRiverWidth(z: number): number {
  // Wider in Qinghe River Town valley, narrower in upper gorge
  const townBoost = Math.exp(-Math.pow((z - 45) / 140, 2)) * 12;
  return 18 + townBoost;
}

/**
 * Distance from the winding pilgrimage road connecting:
 * Town (0, 45) -> NW Foothills (-105, -80) -> Temple (-220, -225)
 * Town (0, 45) -> NE Gorge Bridge (155, -110) -> Fortress (245, -205)
 * Town (0, 45) -> SW Bamboo Road (-130, 145) -> Shrine (-245, 255)
 */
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
    [0, 45, -60, -20],
    [-60, -20, -135, -115],
    [-135, -115, -220, -225],
    [0, 45, 95, -35],
    [95, -35, 175, -130],
    [175, -130, 245, -205],
    [0, 45, -105, 125],
    [-105, 125, -245, 255],
  ];
  let minD = 9999;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const d = distToSegment(x, z, s[0], s[1], s[2], s[3]);
    if (d < minD) minD = d;
  }
  return 1.0 - smoothstep(3.5, 9.0, minD);
}

/**
 * Main continuous world height function (meters).
 * Deterministic and fast so terrain mesh, foliage placement, architecture, and player/enemy physics all agree.
 */
export function getTerrainHeight(x: number, z: number): number {
  // Base rolling Murim valleys & foothills
  let h = 11.0 + fbm2D(x * 0.0028, z * 0.0028, 5) * 26.0;
  h += ridgedNoise2D(x * 0.0052 + 17.3, z * 0.0052 - 9.1, 3) * 14.0;

  // 1. Qinghe River Town valley — gentle flat riverfront terraces around (0, 45)
  const dTown = Math.hypot(x - 0, z - 45);
  const townMask = 1.0 - smoothstep(55, 155, dTown);
  const townTarget = 3.6 + fbm2D(x * 0.015, z * 0.015, 2) * 0.55;
  h = h * (1 - townMask) + townTarget * townMask;

  // 2. Jade-Mist Mountain Temple (NW High Peak) around (-220, -225)
  const dTemple = Math.hypot(x + 220, z + 225);
  const templeMountain = Math.exp(-Math.pow(dTemple / 185, 2)) * 56.0;
  h += templeMountain;
  // Flatten the temple courtyard summit plateau at y = 56
  const templePlateau = 1.0 - smoothstep(36, 72, dTemple);
  h = h * (1 - templePlateau) + 56.0 * templePlateau;

  // 3. Iron-Blood Fortress (NE Crimson Crags) around (245, -205)
  const dFort = Math.hypot(x - 245, z + 205);
  const fortCrag = Math.exp(-Math.pow(dFort / 175, 2)) * 38.0;
  h += fortCrag + ridgedNoise2D(x * 0.014, z * 0.014, 3) * 12.0 * Math.exp(-Math.pow(dFort / 220, 2));
  // Flatten fortress courtyard + boss arena at y = 42
  const fortPlateau = 1.0 - smoothstep(42, 82, dFort);
  h = h * (1 - fortPlateau) + 42.0 * fortPlateau;

  // 4. Whispering Bamboo Sea (SW rolling hills + ancient shrine clearing)
  const dShrine = Math.hypot(x + 245, z - 255);
  const shrineClearing = 1.0 - smoothstep(18, 46, dShrine);
  h = h * (1 - shrineClearing) + 15.0 * shrineClearing;

  // 5. Carve the winding Jade River channel (stops near NW mountain waterfall pool)
  if (z > -265) {
    const riverX = getRiverCenterX(z);
    const riverW = getRiverWidth(z);
    const distR = Math.abs(x - riverX);
    const carve = 1.0 - smoothstep(riverW * 0.45, riverW * 1.65, distR);
    // Keep river bed at -4.5m below WATER_Y (0.0)
    const fadeStart = smoothstep(-265, -220, z);
    const effectiveCarve = carve * fadeStart;
    // Don't carve the elevated temple summit
    const riverBed = -4.6 + Math.sin(z * 0.05) * 0.4;
    h = h * (1 - effectiveCarve) + riverBed * effectiveCarve;
  }

  // 6. Towering Cloud-Split Karst/Granite Peaks around outer ring (r > 390m)
  const rEdge = Math.hypot(x, z);
  if (rEdge > 370) {
    const ring = smoothstep(370, 560, rEdge);
    const spires = ridgedNoise2D(x * 0.0085 + 3.1, z * 0.0085 - 5.4, 4);
    h += ring * (48.0 + spires * 135.0);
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

/**
 * Walkable height including stone bridges over the Jade River so player & NPCs cross smoothly!
 */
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
    length: 52,
    width: 8.5,
    yaw: 0.25,
    deckY: 3.4,
    archHeight: 3.2,
  },
  // South Qinghe wooden-and-stone dock bridge
  {
    x: getRiverCenterX(96),
    z: 96,
    length: 48,
    width: 6.5,
    yaw: 0.42,
    deckY: 3.1,
    archHeight: 2.3,
  },
  // Northern Gorge bridge toward Iron-Blood Fortress
  {
    x: getRiverCenterX(-85),
    z: -85,
    length: 46,
    width: 7.5,
    yaw: 0.35,
    deckY: 8.5,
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
      const t = lx / (b.length * 0.5); // -1..1
      const arch = Math.cos(t * Math.PI * 0.5) * b.archHeight;
      const bridgeY = b.deckY + arch;
      if (bridgeY > h) h = bridgeY;
    }
  }
  return h;
}
