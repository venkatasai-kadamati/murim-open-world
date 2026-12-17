import * as THREE from 'three';
import {
  getTerrainHeight,
  WORLD_BRIDGES,
  WATER_Y,
  getRiverCenterX,
} from './TerrainHeight';
import { getTextureLibrary } from '../textures/ProceduralTextures';
import { getLoadedAssets } from '../assets/AssetLibrary';
import { Interactable } from '../types';

export interface WorldLandmarksHandle {
  interactables: Interactable[];
  update: (elapsed: number) => void;
}

export function createWorldLandmarks(scene: THREE.Scene): WorldLandmarksHandle {
  const tex = getTextureLibrary();
  const assets = getLoadedAssets();
  const interactables: Interactable[] = [];
  const animatedBanners: THREE.Mesh[] = [];
  const animatedFlames: { mesh: THREE.Mesh; light?: THREE.PointLight; baseY: number; phase: number }[] = [];
  const bobbingBoats: { group: THREE.Group; baseY: number; phase: number }[] = [];

  // Real CC0 Photogrammetry 1K PBR Architectural Materials!
  const stoneMat = new THREE.MeshStandardMaterial({
    map: assets?.pbr.stone.map ?? tex.stoneBrick.map,
    normalMap: assets?.pbr.stone.normalMap ?? tex.stoneBrick.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: assets?.pbr.stone.roughnessMap ?? tex.stoneBrick.roughnessMap,
    roughness: 0.88,
    metalness: 0.05,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: assets?.pbr.cliff.map ?? tex.cliffRock.map,
    normalMap: assets?.pbr.cliff.normalMap ?? tex.cliffRock.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: assets?.pbr.cliff.roughnessMap ?? tex.cliffRock.roughnessMap,
    color: 0x625a56,
    roughness: 0.88,
    metalness: 0.08,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    map: assets?.pbr.wood.map ?? tex.darkWood.map,
    normalMap: assets?.pbr.wood.normalMap ?? tex.darkWood.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: assets?.pbr.wood.roughnessMap ?? tex.darkWood.roughnessMap,
    roughness: 0.76,
    metalness: 0.04,
  });

  const lacquerMat = new THREE.MeshStandardMaterial({
    map: tex.redLacquer.map,
    normalMap: assets?.pbr.wood.normalMap ?? tex.redLacquer.normalMap,
    roughnessMap: tex.redLacquer.roughnessMap,
    roughness: 0.42,
    metalness: 0.1,
  });

  const plasterDiff = (assets?.pbr.plaster.map ?? tex.plasterWall.map).clone();
  plasterDiff.needsUpdate = true;
  plasterDiff.repeat.set(4, 3);
  const plasterNorm = (assets?.pbr.plaster.normalMap ?? tex.plasterWall.normalMap).clone();
  plasterNorm.needsUpdate = true;
  plasterNorm.repeat.set(4, 3);
  const plasterMat = new THREE.MeshStandardMaterial({
    map: plasterDiff,
    normalMap: plasterNorm,
    normalScale: new THREE.Vector2(1.55, 1.55),
    roughnessMap: assets?.pbr.plaster.roughnessMap ?? tex.plasterWall.roughnessMap,
    color: 0x867a69,
    roughness: 0.92,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    map: assets?.pbr.roof.map ?? tex.slateRoof.map,
    normalMap: assets?.pbr.roof.normalMap ?? tex.slateRoof.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: assets?.pbr.roof.roughnessMap ?? tex.slateRoof.roughnessMap,
    color: 0x6d6a68,
    roughness: 0.64,
    metalness: 0.14,
  });

  const goldRoofMat = new THREE.MeshStandardMaterial({
    map: assets?.pbr.roof.map ?? tex.slateRoof.map,
    normalMap: assets?.pbr.roof.normalMap ?? tex.slateRoof.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    color: 0xd4a44a,
    roughness: 0.36,
    metalness: 0.58,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    map: assets?.pbr.metal.map ?? null,
    normalMap: assets?.pbr.metal.normalMap ?? null,
    roughnessMap: assets?.pbr.metal.roughnessMap ?? null,
    color: 0x9b7a48,
    roughness: 0.38,
    metalness: 0.82,
  });

  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffd28a,
    emissive: new THREE.Color(0xff7b28),
    emissiveIntensity: 2.2,
    roughness: 0.4,
  });

  const flameMat = new THREE.MeshBasicMaterial({
    map: tex.fireSprite,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // ===== Helper: Sculpted Concave Swept Chinese Pagoda Roof Tier (1,988-tri GLB!) =====
  function buildCurvedRoof(width: number, depth: number, height: number, mat: THREE.Material): THREE.Group {
    const g = new THREE.Group();

    if (assets?.models.pagodaRoofOrnate) {
      const roof = new THREE.Mesh(assets.models.pagodaRoofOrnate, mat);
      roof.scale.set(width * 1.24, height * 1.18, depth * 1.24);
      roof.castShadow = true;
      roof.receiveShadow = true;
      g.add(roof);
    } else {
      const maxDim = Math.max(width, depth);
      const sx = width / maxDim;
      const sz = depth / maxDim;
      const upperGeo = new THREE.ConeGeometry(maxDim * 0.72, height, 4);
      upperGeo.rotateY(Math.PI / 4);
      upperGeo.scale(sx, 1, sz);
      const upper = new THREE.Mesh(upperGeo, mat);
      upper.position.y = height * 0.5;
      upper.castShadow = true;
      g.add(upper);
    }

    // Ornate carved timber bracket eaves beam (dougong tier)
    const rim = new THREE.Mesh(new THREE.BoxGeometry(width * 1.08, 0.34, depth * 1.08), woodMat);
    rim.position.y = 0.04;
    rim.castShadow = true;
    g.add(rim);

    // Warm glowing red silk palace lanterns hanging from all 4 upturned eaves!
    const corners: [number, number][] = [
      [-width * 0.56, -depth * 0.56],
      [width * 0.56, -depth * 0.56],
      [-width * 0.56, depth * 0.56],
      [width * 0.56, depth * 0.56],
    ];
    for (const [cx, cz] of corners) {
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), lanternMat);
      lantern.scale.set(0.85, 1.25, 0.85);
      lantern.position.set(cx, -0.35, cz);
      g.add(lantern);
    }

    return g;
  }

  // ===== Helper: Murim Building / Pavilion / Inn =====
  function buildMurimHall(opts: {
    x: number;
    z: number;
    yaw?: number;
    width: number;
    depth: number;
    stories: number;
    pillarMat?: THREE.Material;
    roofMaterial?: THREE.Material;
    walled?: boolean;
    lanterns?: boolean;
    yOverride?: number;
  }): THREE.Group {
    const g = new THREE.Group();
    const y = opts.yOverride ?? getTerrainHeight(opts.x, opts.z);
    g.position.set(opts.x, y, opts.z);
    g.rotation.y = opts.yaw ?? 0;

    // Stone foundation plinth extending down into slope so buildings never float
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(opts.width + 1.8, 3.6, opts.depth + 1.8),
      stoneMat
    );
    plinth.position.y = -1.1;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    g.add(plinth);

    const pMat = opts.pillarMat ?? lacquerMat;
    const rMat = opts.roofMaterial ?? roofMat;
    const floorH = 4.2;

    for (let s = 0; s < opts.stories; s++) {
      const shrink = Math.pow(0.84, s);
      const w = opts.width * shrink;
      const d = opts.depth * shrink;
      const baseY = 0.7 + s * floorH;

      if (opts.walled !== false) {
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(w - 0.5, floorH - 0.2, d - 0.5),
          s === 0 ? plasterMat : woodMat
        );
        wall.position.y = baseY + floorH * 0.5;
        wall.castShadow = true;
        wall.receiveShadow = true;
        g.add(wall);

        // Authentic Chinese dark-timber structural framing (mujia) wainscot rail + vertical studs on ground floor
        if (s === 0) {
          const wainscot = new THREE.Mesh(
            new THREE.BoxGeometry(w - 0.36, 0.22, d - 0.36),
            woodMat
          );
          wainscot.position.y = baseY + 1.35;
          g.add(wainscot);
          const lintel = new THREE.Mesh(
            new THREE.BoxGeometry(w - 0.34, 0.28, d - 0.34),
            woodMat
          );
          lintel.position.y = baseY + floorH - 0.22;
          g.add(lintel);
        }

        // Dark timber door frame, gilded calligraphy plaque (bian'e), & carved Chinese chuangling latticework windows
        if (s === 0) {
          const windowLatticeMat = new THREE.MeshStandardMaterial({
            map: assets?.pbr.windowLattice ?? null,
            emissive: new THREE.Color(0xd98a36),
            emissiveMap: assets?.pbr.windowLattice ?? null,
            emissiveIntensity: 0.72,
            roughness: 0.65,
            metalness: 0.05,
          });
          const plaqueMat = new THREE.MeshStandardMaterial({
            map: assets?.pbr.plaqueCalligraphy ?? null,
            roughness: 0.45,
            metalness: 0.35,
          });

          const door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.1, 0.35), woodMat);
          door.position.set(0, baseY + 1.55, d * 0.5 - 0.16);
          g.add(door);

          // Gilded obsidian calligraphy signboard plaque (bian'e) over entrance
          const plaque = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.05, 0.16), plaqueMat);
          plaque.position.set(0, baseY + floorH - 0.62, d * 0.5 + 0.14);
          plaque.rotation.x = 0.12;
          g.add(plaque);

          // Carved stone entry steps (shijie) leading up to the hall threshold
          for (let st = 0; st < 3; st++) {
            const step = new THREE.Mesh(
              new THREE.BoxGeometry(3.8 + st * 0.45, 0.24, 0.55),
              stoneMat
            );
            step.position.set(0, 0.62 - st * 0.22, d * 0.5 + 0.5 + st * 0.48);
            step.receiveShadow = true;
            g.add(step);
          }

          // Front warm candlelit paper-lattice windows + carved dark-timber frame
          const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 1.35, 0.12), windowLatticeMat);
          win.position.set(0, baseY + 2.35, d * 0.5 - 0.2);
          g.add(win);
          const winFrame = new THREE.Mesh(new THREE.BoxGeometry(w * 0.64, 1.48, 0.08), woodMat);
          winFrame.position.set(0, baseY + 2.35, d * 0.5 - 0.24);
          g.add(winFrame);

          // Side-wall warm carved chuangling latticework windows + Ming/Tang timber wall pilasters (zhuzi)
          for (const side of [-1, 1]) {
            const swin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, d * 0.52), windowLatticeMat);
            swin.position.set(side * (w * 0.5 - 0.2), baseY + 2.35, 0);
            g.add(swin);
            const swinFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.38, d * 0.55), woodMat);
            swinFrame.position.set(side * (w * 0.5 - 0.23), baseY + 2.35, 0);
            g.add(swinFrame);
            for (const pz of [-d * 0.34, 0, d * 0.34]) {
              const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.18, floorH - 0.1, 0.18), woodMat);
              pilaster.position.set(side * (w * 0.5 - 0.2), baseY + floorH * 0.5, pz);
              g.add(pilaster);
            }
          }
        } else {
          // Upper-story wrap-around carved vermilion temple balcony balustrade (langgan)
          const railY = baseY + 0.72;
          for (const rz of [-d * 0.5 - 0.18, d * 0.5 + 0.18]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.1, 0.1), pMat);
            rail.position.set(0, railY, rz);
            g.add(rail);
            const postCount = Math.max(4, Math.floor(w / 1.8));
            for (let pi = 0; pi <= postCount; pi++) {
              const px = -w * 0.5 + (pi / postCount) * w;
              const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), pMat);
              post.position.set(px, baseY + 0.36, rz);
              g.add(post);
            }
          }
          for (const rx of [-w * 0.5 - 0.18, w * 0.5 + 0.18]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, d + 0.4), pMat);
            rail.position.set(rx, railY, 0);
            g.add(rail);
          }
        }
      }

      // Perimeter pillars + carved dark-timber dougong eave brackets
      const pxCount = Math.max(2, Math.round(w / 4));
      for (let ix = 0; ix < pxCount; ix++) {
        const px = -w * 0.5 + (ix / (pxCount - 1)) * w;
        for (const pz of [-d * 0.5, d * 0.5]) {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, floorH, 8), pMat);
          pillar.position.set(px, baseY + floorH * 0.5, pz);
          pillar.castShadow = true;
          g.add(pillar);

          // Dougong bracket corbel under eave
          const dougong = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.26, 0.62), woodMat);
          dougong.position.set(px, baseY + floorH - 0.16, pz);
          g.add(dougong);
        }
      }

      // Curved roof tier
      const roof = buildCurvedRoof(w + 1.6, d + 1.6, s === opts.stories - 1 ? 3.4 : 2.1, rMat);
      roof.position.y = baseY + floorH;
      g.add(roof);

      // Hanging glowing paper lanterns on first story front corners
      if (opts.lanterns && s === 0) {
        for (const sx of [-1, 1]) {
          const lx = sx * (w * 0.5 + 0.5);
          const lz = d * 0.5 + 0.55;
          const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lanternMat);
          lantern.scale.set(0.85, 1.25, 0.85);
          lantern.position.set(lx, baseY + floorH - 0.65, lz);
          g.add(lantern);
        }
        const pt = new THREE.PointLight(0xff9b42, 14, 22, 1.8);
        pt.position.set(0, baseY + floorH - 0.5, d * 0.5 + 2.2);
        g.add(pt);
      }
    }

    // Golden lotus spire finial on top
    const topY = 0.7 + opts.stories * floorH + 3.4;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 2.2, 8), bronzeMat);
    spire.position.y = topY + 1.0;
    g.add(spire);

    scene.add(g);
    return g;
  }

  // ===== Helper: Paifang (Traditional Murim Archway Gate) =====
  function buildPaifang(x: number, z: number, yaw: number, width = 10, pillarMat: THREE.Material = lacquerMat): void {
    const g = new THREE.Group();
    const y = getTerrainHeight(x, z);
    g.position.set(x, y, z);
    g.rotation.y = yaw;

    const h = 7.4;
    for (const sx of [-width * 0.5, -width * 0.22, width * 0.22, width * 0.5]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, h + 1.6, 8), pillarMat);
      p.position.set(sx, h * 0.5 - 0.8, 0);
      p.castShadow = true;
      g.add(p);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.2, 0.95), stoneMat);
      base.position.set(sx, 0.3, 0);
      g.add(base);
    }

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(width + 1.8, 0.85, 0.7), pillarMat);
    lintel.position.y = h - 0.9;
    lintel.castShadow = true;
    g.add(lintel);

    const plaque = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.2, 0.3), bronzeMat);
    plaque.position.y = h - 0.1;
    g.add(plaque);

    const roof = buildCurvedRoof(width + 2.4, 2.8, 2.1, roofMat);
    roof.position.y = h + 0.15;
    g.add(roof);

    scene.add(g);
  }

  // ===== Helper: Ancient Three-Legged Bronze Tripod Cauldron (Ding) Brazier =====
  const agedBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x3f3628,
    map: tex.cliffRock.map,
    normalMap: tex.cliffRock.normalMap,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.52,
    metalness: 0.72,
  });

  function buildBrazier(x: number, z: number, withLight = false, yOverride?: number): void {
    const g = new THREE.Group();
    const y = yOverride ?? getTerrainHeight(x, z);
    g.position.set(x, y, z);

    // Carved stone octagonal pedestal base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.98, 0.28, 8), stoneMat);
    base.position.y = 0.14;
    base.receiveShadow = true;
    g.add(base);

    // Three curved bronze tripod legs
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.95, 8), agedBronzeMat);
      leg.position.set(Math.cos(a) * 0.52, 0.72, Math.sin(a) * 0.52);
      leg.rotation.z = -Math.cos(a) * 0.18;
      leg.rotation.x = Math.sin(a) * 0.18;
      leg.castShadow = true;
      g.add(leg);
    }

    // Sculpted belly cauldron bowl (LatheGeometry)
    const dingPts = [
      new THREE.Vector2(0.32, 0.95),
      new THREE.Vector2(0.68, 1.12),
      new THREE.Vector2(0.82, 1.42),
      new THREE.Vector2(0.74, 1.66),
      new THREE.Vector2(0.92, 1.76),
    ];
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(dingPts, 16), agedBronzeMat);
    bowl.castShadow = true;
    g.add(bowl);

    // Ornate engraved bronze rim ring & twin ceremonial side ear-handles
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.06, 8, 18), bronzeMat);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 1.76;
    g.add(rimRing);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 6, 12, Math.PI), bronzeMat);
      ear.position.set(side * 0.86, 1.84, 0);
      g.add(ear);
    }

    // Layered crossed additive fire billboards
    const flameGroup = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.9), flameMat);
    flameGroup.position.y = 2.42;
    const flameCross = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.9), flameMat);
    flameCross.rotation.y = Math.PI * 0.5;
    flameGroup.add(flameCross);
    g.add(flameGroup);

    // Glowing coal bed inside bowl
    const coals = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.72, 0.12, 10),
      new THREE.MeshBasicMaterial({ color: 0xff5a14 })
    );
    coals.position.y = 1.74;
    g.add(coals);

    let light: THREE.PointLight | undefined;
    if (withLight) {
      light = new THREE.PointLight(0xff7d2b, 20, 26, 1.7);
      light.position.y = 2.65;
      g.add(light);
    }

    animatedFlames.push({ mesh: flameGroup, light, baseY: 2.42, phase: x * 0.3 + z * 0.2 });
    scene.add(g);
  }

  // ===== Helper: High-Poly Sculpted Stone Guardian Lion Statue (Shishi GLB, 8,576 tris) =====
  function buildGuardianStatue(x: number, z: number, yaw = 0, yOverride?: number): void {
    const g = new THREE.Group();
    const y = yOverride ?? getTerrainHeight(x, z);
    g.position.set(x, y, z);
    g.rotation.y = yaw;

    if (assets?.models.shishiGuardian) {
      const statue = new THREE.Mesh(assets.models.shishiGuardian, stoneMat);
      statue.castShadow = true;
      statue.receiveShadow = true;
      g.add(statue);
    } else {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 1.8), stoneMat);
      plinth.position.y = 0.57;
      g.add(plinth);
    }
    scene.add(g);
  }

  // ===== Helper: Carved Stone Temple Lantern Pillar (Shidenglong) =====
  function buildStoneLantern(x: number, z: number, yOverride?: number): void {
    const g = new THREE.Group();
    const y = yOverride ?? getTerrainHeight(x, z);
    g.position.set(x, y, z);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 0.3, 6), stoneMat);
    base.position.y = 0.15;
    g.add(base);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 1.55, 6), stoneMat);
    post.position.y = 1.05;
    post.castShadow = true;
    g.add(post);
    const firebox = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.44, 6), lanternMat);
    firebox.position.y = 2.02;
    g.add(firebox);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.42, 6), darkStoneMat);
    roof.position.y = 2.42;
    roof.castShadow = true;
    g.add(roof);
    scene.add(g);
  }

  // ===== Helper: Sect Banner Pole =====
  function buildBanner(x: number, z: number, colorHex: number, yaw = 0, yOverride?: number): void {
    const g = new THREE.Group();
    const y = yOverride ?? getTerrainHeight(x, z);
    g.position.set(x, y, z);
    g.rotation.y = yaw;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 7.2, 6), woodMat);
    pole.position.y = 3.6;
    pole.castShadow = true;
    g.add(pole);

    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.1), bronzeMat);
    cross.position.set(0.65, 6.7, 0);
    g.add(cross);

    const bannerTex =
      assets
        ? colorHex === 0x204b7a
          ? assets.pbr.bannerAzure
          : colorHex === 0x8f2219 || colorHex === 0x9e2318
            ? assets.pbr.bannerCrimson
            : assets.pbr.bannerGold
        : null;
    const clothMat = new THREE.MeshStandardMaterial({
      color: bannerTex ? 0xffffff : colorHex,
      map: bannerTex,
      normalMap: assets?.pbr.brocadeNor ?? null,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 3.6, 2, 6), clothMat);
    cloth.position.set(0.75, 4.85, 0);
    cloth.castShadow = true;
    cloth.userData.phase = x * 0.17 + z * 0.13;
    g.add(cloth);
    animatedBanners.push(cloth);

    scene.add(g);
  }

  // ===== 1. Arched Stone Bridges over the Jade River =====
  for (const b of WORLD_BRIDGES) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    g.rotation.y = b.yaw;

    const segs = 14;
    const segLen = b.length / segs;
    for (let i = 0; i < segs; i++) {
      const lx = -b.length * 0.5 + (i + 0.5) * segLen;
      const t = lx / (b.length * 0.5);
      const archY = b.deckY + Math.cos(t * Math.PI * 0.5) * b.archHeight;
      const nextT = (lx + segLen * 0.5) / (b.length * 0.5);
      const prevT = (lx - segLen * 0.5) / (b.length * 0.5);
      const slope =
        (Math.cos(nextT * Math.PI * 0.5) - Math.cos(prevT * Math.PI * 0.5)) *
        b.archHeight /
        segLen;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.3, 0.9, b.width), stoneMat);
      deck.position.set(lx, archY - 0.45, 0);
      deck.rotation.z = Math.atan(slope);
      deck.receiveShadow = true;
      deck.castShadow = true;
      g.add(deck);

      // Carved stone balustrades on both sides
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.2, 0.85, 0.38), stoneMat);
        rail.position.set(lx, archY + 0.42, side * (b.width * 0.5 - 0.2));
        rail.rotation.z = Math.atan(slope);
        rail.castShadow = true;
        g.add(rail);

        if (i % 3 === 0) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.35, 0.45), stoneMat);
          post.position.set(lx, archY + 0.65, side * (b.width * 0.5 - 0.2));
          g.add(post);
        }
      }
    }

    // Bridge support piers into river bed
    for (const px of [-b.length * 0.28, b.length * 0.28]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 12, b.width - 0.4), stoneMat);
      pier.position.set(px, b.deckY - 4.5, 0);
      pier.castShadow = true;
      g.add(pier);
    }

    scene.add(g);
  }

  // ===== 2. QINGHE RIVER TOWN (Center-South Valley, x≈0, z≈45) =====
  // Drunken Crane Inn (2-story riverside tavern)
  buildMurimHall({ x: -34, z: 32, yaw: 0.42, width: 15, depth: 11, stories: 2, lanterns: true });
  // Merchant Tea House
  buildMurimHall({ x: -38, z: 62, yaw: 0.65, width: 11, depth: 9, stories: 1, lanterns: true });
  // East Bank Silk Hall
  buildMurimHall({ x: 46, z: 36, yaw: -0.55, width: 13, depth: 10, stories: 2, lanterns: true });
  // East Bank Smithy & Armory
  buildMurimHall({ x: 48, z: 68, yaw: -0.7, width: 10, depth: 8, stories: 1, pillarMat: woodMat, lanterns: true });
  // Town Welcome Paifang Gate
  buildPaifang(-16, 12, 0.35, 11);

  // Milestone 11: Qinghe River Town weathered mossy cobblestone plaza (qingshiban) + festive overhead lantern ropes
  const townPlazaMat = stoneMat.clone();
  const townStoneDiff = (assets?.pbr.stone.map ?? tex.stoneBrick.map).clone();
  townStoneDiff.repeat.set(9, 9);
  townStoneDiff.needsUpdate = true;
  const townStoneNorm = (assets?.pbr.stone.normalMap ?? tex.stoneBrick.normalMap).clone();
  townStoneNorm.repeat.set(9, 9);
  townStoneNorm.needsUpdate = true;
  townPlazaMat.map = townStoneDiff;
  townPlazaMat.normalMap = townStoneNorm;
  townPlazaMat.normalScale = new THREE.Vector2(1.05, 1.05);
  townPlazaMat.color.setHex(0x636058);
  townPlazaMat.roughness = 0.88;
  const townPlazaY = getTerrainHeight(-20, 28);
  const townPlaza = new THREE.Mesh(new THREE.CylinderGeometry(24, 25.5, 0.4, 24), townPlazaMat);
  townPlaza.position.set(-20, townPlazaY - 0.16, 28);
  townPlaza.receiveShadow = true;
  scene.add(townPlaza);

  const lanternRopeMat = new THREE.MeshStandardMaterial({ color: 0x2a1f16, roughness: 0.9 });
  const redSilkLanternMat = new THREE.MeshStandardMaterial({
    color: 0xe63b22,
    emissive: new THREE.Color(0xff521b),
    emissiveIntensity: 1.9,
    roughness: 0.4,
  });
  const lanternSpans: [THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(-28, townPlazaY + 6.4, 26), new THREE.Vector3(-12, townPlazaY + 6.8, 16)],
    [new THREE.Vector3(-28, townPlazaY + 6.2, 34), new THREE.Vector3(-14, townPlazaY + 6.2, 46)],
  ];
  for (const [pA, pB] of lanternSpans) {
    const segs = 7;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const v0 = pA.clone().lerp(pB, t0);
      const v1 = pA.clone().lerp(pB, t1);
      v0.y -= Math.sin(t0 * Math.PI) * 1.1;
      v1.y -= Math.sin(t1 * Math.PI) * 1.1;
      const mid = v0.clone().add(v1).multiplyScalar(0.5);
      const segLen = v0.distanceTo(v1);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, segLen, 4), lanternRopeMat);
      rope.position.copy(mid);
      rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v1.clone().sub(v0).normalize());
      scene.add(rope);
      if (i > 0 && i < segs) {
        const lan = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), redSilkLanternMat);
        lan.scale.set(1.0, 1.32, 1.0);
        lan.position.set(v0.x, v0.y - 0.36, v0.z);
        scene.add(lan);
      }
    }
  }

  // Leitai (Raised Stone Martial Arts Arena in Qinghe Courtyard)
  const arenaX = -18;
  const arenaZ = 56;
  const arenaY = getTerrainHeight(arenaX, arenaZ);
  const arenaStage = new THREE.Mesh(new THREE.BoxGeometry(16, 1.8, 16), stoneMat);
  arenaStage.position.set(arenaX, arenaY + 0.3, arenaZ);
  arenaStage.receiveShadow = true;
  arenaStage.castShadow = true;
  scene.add(arenaStage);
  for (const [bx, bz] of [
    [arenaX - 7.5, arenaZ - 7.5],
    [arenaX + 7.5, arenaZ - 7.5],
    [arenaX - 7.5, arenaZ + 7.5],
    [arenaX + 7.5, arenaZ + 7.5],
  ]) {
    buildBanner(bx, bz, 0x9b2d24, 0, arenaY + 1.2);
  }
  buildBrazier(arenaX - 9.2, arenaZ, true);
  buildBrazier(arenaX + 9.2, arenaZ, false);

  // River Docks & Moored Sampan Boats
  for (const boatZ of [18, 62, 118]) {
    const rc = getRiverCenterX(boatZ);
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 6.8), woodMat);
    hull.castShadow = true;
    boat.add(hull);
    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 2.8, 8, 1, true, 0, Math.PI),
      plasterMat
    );
    canopy.rotation.z = Math.PI / 2;
    canopy.rotation.y = Math.PI / 2;
    canopy.position.set(0, 0.5, -0.4);
    boat.add(canopy);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), lanternMat);
    lamp.position.set(0, 1.05, 2.7);
    boat.add(lamp);

    boat.position.set(rc - 6, WATER_Y + 0.15, boatZ);
    boat.rotation.y = 0.35 + boatZ * 0.01;
    scene.add(boat);
    bobbingBoats.push({ group: boat, baseY: WATER_Y + 0.15, phase: boatZ * 0.2 });
  }

  // Qinghe Shrine (Rest & Full Heal point near spawn)
  const townShrineX = -10;
  const townShrineZ = 28;
  buildBrazier(townShrineX, townShrineZ, true);
  interactables.push({
    id: 'qinghe_shrine',
    label: 'Meditate at Qinghe Incense Shrine (Restore HP & Qi)',
    x: townShrineX,
    y: getTerrainHeight(townShrineX, townShrineZ),
    z: townShrineZ,
    radius: 4.5,
    kind: 'shrine',
  });

  // Elder Shen NPC at Qinghe Courtyard
  interactables.push({
    id: 'elder_shen',
    label: 'Speak with Elder Shen (Jianghu Chronicler)',
    speaker: 'ELDER SHEN — QINGHE CHRONICLES',
    lines: [
      'Three forces divide these Cloud-Split Peaks: the Azure Cloud Orthodoxy atop Jade-Mist Temple to the northwest, and the ruthless Blood-Iron Pavilion entrenched in Chisha Gorge to the northeast.',
      'A true wanderer is never bound to one blade. Switch freely between Sword, Spear, Staff, Dual Sabers, and Bare Fists at any instant (keys 1–5) to break any sect posture.',
      'If you seek the hardest trial, cross the northern gorge bridge and challenge the Iron-Fang Patriarch inside Iron-Blood Fortress.',
    ],
    x: -18,
    y: getTerrainHeight(-18, 34),
    z: 34,
    radius: 4.2,
    kind: 'npc',
  });

  // ===== 3. JADE-MIST MOUNTAIN TEMPLE (NW High Peak, x≈-220, z≈-225) =====
  // Weathered photogrammetry mossy stone courtyard terrace paving
  const templeFloorMat = stoneMat.clone();
  const templeStoneDiff = (assets?.pbr.stone.map ?? tex.stoneBrick.map).clone();
  templeStoneDiff.repeat.set(12, 12);
  templeStoneDiff.needsUpdate = true;
  const templeStoneNorm = (assets?.pbr.stone.normalMap ?? tex.stoneBrick.normalMap).clone();
  templeStoneNorm.repeat.set(12, 12);
  templeStoneNorm.needsUpdate = true;
  templeFloorMat.map = templeStoneDiff;
  templeFloorMat.normalMap = templeStoneNorm;
  templeFloorMat.color.setHex(0x706c64);
  const templeTerrace = new THREE.Mesh(new THREE.CylinderGeometry(38, 41, 1.4, 24), templeFloorMat);
  templeTerrace.position.set(-220, 55.4, -225);
  templeTerrace.receiveShadow = true;
  scene.add(templeTerrace);

  // Sculpted 1,592-tri Ancient Patinated Bronze Dragon-Ear Temple Incense Censers (Xianglu) + glowing ember bed
  if (assets?.models.xiangluCenser) {
    const censerBronzeMat = new THREE.MeshStandardMaterial({
      color: 0x9c763e,
      map: assets.pbr.metal.map,
      normalMap: assets.pbr.metal.normalMap,
      roughness: 0.42,
      metalness: 0.72,
    });
    const emberBedMat = new THREE.MeshStandardMaterial({
      color: 0xff6e24,
      emissive: new THREE.Color(0xff4a14),
      emissiveIntensity: 2.8,
      roughness: 0.6,
    });
    const censerSpots: [number, number, number][] = [
      [-220, 56.1, -214],
      [-18.5, getTerrainHeight(-18.5, 25.5), 25.5],
      [258, 42.1, -214],
    ];
    for (const [cx, cy, cz] of censerSpots) {
      const censer = new THREE.Mesh(assets.models.xiangluCenser, censerBronzeMat);
      censer.position.set(cx, cy, cz);
      censer.scale.setScalar(0.66);
      censer.castShadow = true;
      censer.receiveShadow = true;
      scene.add(censer);

      const ember = new THREE.Mesh(new THREE.CircleGeometry(0.32, 12), emberBedMat);
      ember.rotation.x = -Math.PI / 2;
      ember.position.set(cx, cy + 0.94, cz);
      scene.add(ember);
    }
  }

  // Three ceremonial pilgrimage Paifang gates ascending the mountain road
  buildPaifang(-115, -92, 0.78, 10, lacquerMat);
  buildPaifang(-158, -146, 0.78, 10, lacquerMat);
  buildPaifang(-192, -190, 0.78, 12, lacquerMat);

  // Grand 3-Tiered Azure-Cloud Pagoda Main Hall
  buildMurimHall({
    x: -222,
    z: -232,
    yaw: 0.78,
    width: 19,
    depth: 15,
    stories: 3,
    pillarMat: lacquerMat,
    roofMaterial: goldRoofMat,
    lanterns: true,
    yOverride: 56.0,
  });

  // Flanking Side Pavilions
  buildMurimHall({
    x: -248,
    z: -212,
    yaw: 1.35,
    width: 10,
    depth: 10,
    stories: 2,
    pillarMat: lacquerMat,
    roofMaterial: goldRoofMat,
    walled: false,
    yOverride: 56.0,
  });
  buildMurimHall({
    x: -202,
    z: -252,
    yaw: 0.2,
    width: 10,
    depth: 10,
    stories: 2,
    pillarMat: lacquerMat,
    roofMaterial: goldRoofMat,
    walled: false,
    yOverride: 56.0,
  });

  // Temple Courtyard Braziers, Guardian Lion Statues, Stone Lanterns & Azure Sect Banners
  buildBrazier(-212, -218, true, 56.0);
  buildBrazier(-228, -206, false, 56.0);
  buildGuardianStatue(-215, -214, 0.25, 56.0);
  buildGuardianStatue(-226, -214, -0.25, 56.0);
  buildStoneLantern(-210, -202, 56.0);
  buildStoneLantern(-230, -202, 56.0);
  buildBanner(-206, -210, 0x204b7a, 0.78, 56.0);
  buildBanner(-234, -214, 0x204b7a, 0.78, 56.0);

  // Qinghe River Town Guardian Lions & Stone Lanterns
  buildGuardianStatue(-8, 30, -0.6);
  buildGuardianStatue(-26, 36, 0.4);
  buildStoneLantern(-4, 20);
  buildStoneLantern(-22, 42);

  // Milestone 12: Murim Wooden Martial Training Dummies (Murenzhuang) & Bronze Weapon Rack in Qinghe Courtyard
  const buildWoodenDummy = (x: number, z: number, yaw: number) => {
    const dy = getTerrainHeight(x, z);
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.9), woodMat);
    base.position.y = 0.07;
    g.add(base);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 1.65, 10), woodMat);
    trunk.position.y = 0.92;
    trunk.castShadow = true;
    g.add(trunk);
    for (const [ay, az, side] of [
      [1.22, 0.28, -0.09],
      [1.22, 0.28, 0.09],
      [0.98, 0.26, 0.0],
    ]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.52, 8), woodMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(side, ay, az);
      arm.castShadow = true;
      g.add(arm);
    }
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.48, 8), woodMat);
    leg.rotation.x = Math.PI / 3;
    leg.position.set(0, 0.42, 0.22);
    g.add(leg);
    g.position.set(x, dy, z);
    g.rotation.y = yaw;
    scene.add(g);
  };
  buildWoodenDummy(-22.2, 22.8, 0.45);
  buildWoodenDummy(-23.8, 24.4, 0.65);

  // Iron-Blood Fortress Boss Courtyard Guardian Lions & Stone Lanterns
  buildGuardianStatue(268, -226, -0.85);
  buildGuardianStatue(256, -236, -0.65);
  buildStoneLantern(250, -216);
  buildStoneLantern(266, -216);

  interactables.push({
    id: 'temple_shrine',
    label: 'Meditate at Azure-Cloud Censer (Restore HP & Qi)',
    x: -212,
    y: 56.0,
    z: -218,
    radius: 5.0,
    kind: 'shrine',
  });

  // ===== 4. IRON-BLOOD FORTRESS (NE Crimson Crags, x≈245, z≈-205) =====
  // Carved obsidian-basalt boss courtyard flagstones using 1K scanned photogrammetry stone PBR
  const fortFloorMat = darkStoneMat.clone();
  const fortStoneDiff = (assets?.pbr.stone.map ?? tex.stoneBrick.map).clone();
  fortStoneDiff.repeat.set(14, 14);
  fortStoneDiff.needsUpdate = true;
  const fortStoneNorm = (assets?.pbr.stone.normalMap ?? tex.stoneBrick.normalMap).clone();
  fortStoneNorm.repeat.set(14, 14);
  fortStoneNorm.needsUpdate = true;
  fortFloorMat.map = fortStoneDiff;
  fortFloorMat.normalMap = fortStoneNorm;
  fortFloorMat.normalScale = new THREE.Vector2(1.15, 1.15);
  fortFloorMat.color.setHex(0x4b4648);
  fortFloorMat.roughness = 0.86;
  const fortGroundY = getTerrainHeight(245, -205);
  const fortCourtyard = new THREE.Mesh(new THREE.CylinderGeometry(40, 43, 0.4, 24), fortFloorMat);
  fortCourtyard.position.set(245, fortGroundY - 0.16, -205);
  fortCourtyard.receiveShadow = true;
  scene.add(fortCourtyard);

  // Milestone 12: Authentic Chinese Bagua / Taiji Yin-Yang & Eight Trigrams martial array on obsidian boss flagstones
  const sealCanvas = document.createElement('canvas');
  sealCanvas.width = sealCanvas.height = 512;
  const sCtx = sealCanvas.getContext('2d')!;
  sCtx.clearRect(0, 0, 512, 512);
  const cx = 256;
  const cy = 256;
  // Outer octagonal Bagua border + double concentric cinnabar rings
  sCtx.strokeStyle = 'rgba(218, 56, 32, 0.82)';
  sCtx.lineWidth = 5;
  sCtx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = cx + Math.cos(a) * 238;
    const y = cy + Math.sin(a) * 238;
    if (i === 0) sCtx.moveTo(x, y);
    else sCtx.lineTo(x, y);
  }
  sCtx.stroke();

  sCtx.lineWidth = 3;
  sCtx.beginPath();
  sCtx.arc(cx, cy, 206, 0, Math.PI * 2);
  sCtx.stroke();
  sCtx.beginPath();
  sCtx.arc(cx, cy, 134, 0, Math.PI * 2);
  sCtx.stroke();

  // Eight Trigrams (Bagua: 3-bar yang/yin symbols around the ring)
  const trigrams = [
    [1, 1, 1],
    [0, 1, 1],
    [1, 0, 1],
    [0, 0, 1],
    [1, 1, 0],
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    sCtx.save();
    sCtx.translate(cx + Math.cos(a) * 170, cy + Math.sin(a) * 170);
    sCtx.rotate(a + Math.PI / 2);
    sCtx.strokeStyle = 'rgba(232, 168, 72, 0.86)';
    sCtx.lineWidth = 6;
    for (let b = 0; b < 3; b++) {
      const by = (b - 1) * 13;
      if (trigrams[i][b] === 1) {
        sCtx.beginPath();
        sCtx.moveTo(-26, by);
        sCtx.lineTo(26, by);
        sCtx.stroke();
      } else {
        sCtx.beginPath();
        sCtx.moveTo(-26, by);
        sCtx.lineTo(-5, by);
        sCtx.moveTo(5, by);
        sCtx.lineTo(26, by);
        sCtx.stroke();
      }
    }
    sCtx.restore();
  }

  // Central Taiji Yin-Yang S-curve & subtle etched opposing rings (no bright pale ground dot)
  sCtx.strokeStyle = 'rgba(218, 62, 36, 0.72)';
  sCtx.lineWidth = 4;
  sCtx.beginPath();
  sCtx.arc(cx, cy - 67, 67, -Math.PI / 2, Math.PI / 2);
  sCtx.arc(cx, cy + 67, 67, -Math.PI / 2, Math.PI / 2, true);
  sCtx.stroke();
  sCtx.strokeStyle = 'rgba(218, 96, 48, 0.52)';
  sCtx.lineWidth = 3;
  sCtx.beginPath();
  sCtx.arc(cx, cy - 67, 9, 0, Math.PI * 2);
  sCtx.stroke();
  sCtx.beginPath();
  sCtx.arc(cx, cy + 67, 9, 0, Math.PI * 2);
  sCtx.stroke();

  const sealTex = new THREE.CanvasTexture(sealCanvas);
  const sealMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({
      map: sealTex,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sealMesh.rotation.x = -Math.PI / 2;
  sealMesh.position.set(259, fortGroundY + 0.08, -220);
  scene.add(sealMesh);

  // Fortress Entrance Gatehouse
  buildPaifang(208, -168, -0.78, 13, darkStoneMat);

  // Imposing Dark Keep overlooking the Boss Courtyard
  buildMurimHall({
    x: 274,
    z: -244,
    yaw: -0.78,
    width: 22,
    depth: 14,
    stories: 3,
    pillarMat: woodMat,
    roofMaterial: roofMat,
    lanterns: true,
    yOverride: 42.0,
  });

  // Watchtowers flanking the fortress walls
  for (const [tx, tz] of [
    [222, -218],
    [262, -172],
    [292, -215],
  ]) {
    buildMurimHall({
      x: tx,
      z: tz,
      yaw: -0.78,
      width: 7.5,
      depth: 7.5,
      stories: 2,
      pillarMat: woodMat,
      roofMaterial: roofMat,
      walled: true,
      yOverride: 42.0,
    });
  }

  // Fortress Curtain Wall segments
  const wallSegs: [number, number, number, number][] = [
    [214, -195, 22, -0.2],
    [238, -170, 22, -1.3],
  ];
  for (const [wx, wz, len, yaw] of wallSegs) {
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(len, 6.2, 2.2), darkStoneMat);
    wMesh.position.set(wx, 42.0 + 2.6, wz);
    wMesh.rotation.y = yaw;
    wMesh.castShadow = true;
    wMesh.receiveShadow = true;
    scene.add(wMesh);
  }

  // Roaring Crimson Braziers & Blood-Iron Banners around Boss Courtyard
  for (const [fx, fz, light] of [
    [232, -194, true],
    [252, -212, false],
    [268, -222, true],
    [244, -228, false],
  ] as [number, number, boolean][]) {
    buildBrazier(fx, fz, light, 42.0);
    buildBanner(fx + 2.8, fz - 2.2, 0x8f1c18, -0.78, 42.0);
  }

  // ===== 5. WHISPERING BAMBOO SEA — ANCIENT RUINED SHRINE (x≈-245, z≈255) =====
  buildPaifang(-234, 244, -0.75, 9, darkStoneMat);
  const steleY = getTerrainHeight(-248, 258);
  // Mossy stone shrine dais + visible mossy photogrammetry boulder clusters & stone lantern around the clearing
  const bambooDais = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.4, 0.55, 16), templeFloorMat);
  bambooDais.position.set(-244, steleY + 0.06, 254);
  bambooDais.receiveShadow = true;
  scene.add(bambooDais);
  buildStoneLantern(-234.5, 246.5);
  buildStoneLantern(-246, 246);
  // Sculpted tall craggy mossy karst boulders around the Whispering Bamboo Sea clearing (never flat rock chips)
  const mossRockMat = new THREE.MeshStandardMaterial({
    color: 0x42523d,
    map: assets?.pbr.cliff.map ?? tex.stoneBrick.map,
    normalMap: assets?.pbr.cliff.normalMap ?? tex.stoneBrick.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughness: 0.9,
    metalness: 0.04,
  });
  const karstGeo = new THREE.DodecahedronGeometry(1.05, 2);
  const kPos = karstGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < kPos.count; i++) {
    const vx = kPos.getX(i);
    const vy = kPos.getY(i);
    const vz = kPos.getZ(i);
    const n = 0.82 + 0.28 * Math.sin(vx * 3.1 + vy * 2.4) * Math.cos(vz * 2.7 - vy * 1.9);
    kPos.setXYZ(i, vx * n, vy * n * (vy > 0 ? 1.18 : 0.72), vz * n);
  }
  karstGeo.computeVertexNormals();
  const boulderSpots: [number, number, number, number][] = [
    [-233, 253, 1.25, 1.45],
    [-236, 259, 1.05, 1.25],
    [-242, 243, 1.35, 1.55],
    [-248, 247, 1.15, 1.35],
    [-230, 248, 1.1, 1.2],
    [-251, 255, 1.45, 1.65],
  ];
  for (const [bx, bz, sx, sy] of boulderSpots) {
    const by = getTerrainHeight(bx, bz);
    const rock = new THREE.Mesh(karstGeo, mossRockMat);
    rock.position.set(bx, by + sy * 0.42, bz);
    rock.scale.set(sx, sy, sx * 0.9);
    rock.rotation.set(0.08, bx * 0.6, 0.06);
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
  }
  const stele = new THREE.Mesh(new THREE.BoxGeometry(1.8, 6.2, 0.7), darkStoneMat);
  stele.position.set(-248, steleY + 2.9, 258);
  stele.rotation.y = 0.75;
  stele.castShadow = true;
  scene.add(stele);

  // Weathered carved dark-jade inscription tablet (subtle ancient moss relief, never a neon vertical strip)
  const jadeCarvedMat = new THREE.MeshStandardMaterial({
    color: 0x384d42,
    map: assets?.pbr.stone.map ?? tex.stoneBrick.map,
    normalMap: assets?.pbr.stone.normalMap ?? tex.stoneBrick.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.88,
    metalness: 0.06,
    emissive: new THREE.Color(0x162b22),
    emissiveIntensity: 0.14,
  });
  const carvedTablet = new THREE.Mesh(new THREE.BoxGeometry(1.12, 4.2, 0.74), jadeCarvedMat);
  carvedTablet.position.set(-248, steleY + 3.05, 258);
  carvedTablet.rotation.y = 0.75;
  carvedTablet.castShadow = true;
  carvedTablet.receiveShadow = true;
  scene.add(carvedTablet);

  const shrineLight = new THREE.PointLight(0x8fb8a2, 6, 16, 1.8);
  shrineLight.position.set(-248, steleY + 4.0, 258);
  scene.add(shrineLight);

  interactables.push({
    id: 'bamboo_shrine',
    label: 'Commune with Ancient Sword Stele (Restore HP & Full Qi)',
    x: -248,
    y: steleY,
    z: 258,
    radius: 5.0,
    kind: 'shrine',
  });

  function update(elapsed: number): void {
    // Gentle banner wind sway
    for (let i = 0; i < animatedBanners.length; i++) {
      const b = animatedBanners[i];
      const phase = b.userData.phase as number;
      b.rotation.y = Math.sin(elapsed * 2.4 + phase) * 0.22;
      b.rotation.z = Math.sin(elapsed * 1.8 + phase) * 0.08;
    }

    // Flickering brazier flames
    for (let i = 0; i < animatedFlames.length; i++) {
      const f = animatedFlames[i];
      const flicker = Math.sin(elapsed * 11 + f.phase) * 0.14 + Math.cos(elapsed * 17 + f.phase) * 0.08;
      f.mesh.scale.set(1 + flicker * 0.5, 1 + flicker, 1 + flicker * 0.5);
      f.mesh.position.y = f.baseY + flicker * 0.12;
      if (f.light) {
        f.light.intensity = 16 + flicker * 14;
      }
    }

    // Moored sampan boats bobbing on river
    for (let i = 0; i < bobbingBoats.length; i++) {
      const b = bobbingBoats[i];
      b.group.position.y = b.baseY + Math.sin(elapsed * 1.6 + b.phase) * 0.12;
      b.group.rotation.z = Math.sin(elapsed * 1.2 + b.phase) * 0.04;
    }
  }

  return { interactables, update };
}
