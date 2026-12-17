/// <reference types="vite/client" />
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

export interface ScannedPBRSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export interface GameAssetLibrary {
  hdriEnvMap: THREE.Texture | null;
  hdriBgMap: THREE.Texture | null;
  pbr: {
    cliff: ScannedPBRSet;
    roof: ScannedPBRSet;
    stone: ScannedPBRSet;
    ground: ScannedPBRSet;
    plaster: ScannedPBRSet;
    wood: ScannedPBRSet;
    bark: ScannedPBRSet;
    metal: ScannedPBRSet;
    shanwenjia: ScannedPBRSet;
    brocadeDiff: THREE.Texture;
    brocadeNor: THREE.Texture;
    warriorFace: THREE.Texture;
    warriorFaceLinxuan: THREE.Texture;
    warriorFaceSuling: THREE.Texture;
    warriorFaceNor: THREE.Texture;
    bannerAzure: THREE.Texture;
    bannerCrimson: THREE.Texture;
    bannerGold: THREE.Texture;
    windowLattice: THREE.Texture;
    plaqueCalligraphy: THREE.Texture;
  };
  models: {
    heroHead: THREE.BufferGeometry | null;
    heroTorso: THREE.BufferGeometry | null;
    heroSkirt: THREE.BufferGeometry | null;
    heroCape: THREE.BufferGeometry | null;
    heroPauldron: THREE.BufferGeometry | null;
    heroGauntlet: THREE.BufferGeometry | null;
    heroBootGreave: THREE.BufferGeometry | null;
    heroBeltBuckle: THREE.BufferGeometry | null;
    heroMantleFur: THREE.BufferGeometry | null;
    heroHair: THREE.BufferGeometry | null;
    heroSleeveUpper: THREE.BufferGeometry | null;
    heroHand: THREE.BufferGeometry | null;
    heroTassetPlates: THREE.BufferGeometry | null;
    douliWoven: THREE.BufferGeometry | null;
    pagodaRoofOrnate: THREE.BufferGeometry | null;
    xiangluCenser: THREE.BufferGeometry | null;
    weaponJian: THREE.BufferGeometry | null;
    weaponDao: THREE.BufferGeometry | null;
    weaponSpear: THREE.BufferGeometry | null;
    weaponStaff: THREE.BufferGeometry | null;
    bossDemonHelm: THREE.BufferGeometry | null;
    shishiGuardian: THREE.BufferGeometry | null;
    gnarledPineTrunk: THREE.BufferGeometry | null;
    boulderGeo: THREE.BufferGeometry | null;
    boulderMat: THREE.Material | null;
  };
}

let cachedAssets: GameAssetLibrary | null = null;

export function getLoadedAssets(): GameAssetLibrary | null {
  return cachedAssets;
}

function loadTex(
  loader: THREE.TextureLoader,
  url: string,
  srgb: boolean,
  aniso: number,
  repeat = 1
): Promise<THREE.Texture> {
  return new Promise((resolve) => {
    loader.load(
      url,
      (t) => {
        t.wrapS = THREE.MirroredRepeatWrapping;
        t.wrapT = THREE.MirroredRepeatWrapping;
        t.repeat.set(repeat, repeat);
        t.anisotropy = aniso;
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        resolve(t);
      },
      undefined,
      () => {
        // Fallback 1x1 texture if offline
        const c = document.createElement('canvas');
        c.width = c.height = 4;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = srgb ? '#666666' : '#8080ff';
        ctx.fillRect(0, 0, 4, 4);
        const fb = new THREE.CanvasTexture(c);
        fb.wrapS = fb.wrapT = THREE.RepeatWrapping;
        resolve(fb);
      }
    );
  });
}

const ASSET_BASE = import.meta.env.BASE_URL;
function assetUrl(relPath: string): string {
  return `${ASSET_BASE}${relPath.replace(/^\/+/, '')}`;
}

async function loadPBRSet(
  loader: THREE.TextureLoader,
  slot: string,
  aniso: number,
  repeat = 1
): Promise<ScannedPBRSet> {
  const [map, normalMap, roughnessMap] = await Promise.all([
    loadTex(loader, assetUrl(`assets/textures/${slot}_diff.jpg`), true, aniso, repeat),
    loadTex(loader, assetUrl(`assets/textures/${slot}_nor_gl.jpg`), false, aniso, repeat),
    loadTex(loader, assetUrl(`assets/textures/${slot}_rough.jpg`), false, aniso, repeat),
  ]);
  return { map, normalMap, roughnessMap };
}

function loadFirstGeo(gltfLoader: GLTFLoader, url: string): Promise<THREE.BufferGeometry | null> {
  return new Promise((resolve) => {
    gltfLoader.load(
      url,
      (gltf) => {
        let found: THREE.BufferGeometry | null = null;
        gltf.scene.traverse((obj) => {
          if (!found && (obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            found = mesh.geometry.clone();
            found.computeVertexNormals();
          }
        });
        resolve(found);
      },
      undefined,
      () => resolve(null)
    );
  });
}

function loadBoulderMesh(
  gltfLoader: GLTFLoader,
  url: string
): Promise<{ geo: THREE.BufferGeometry | null; mat: THREE.Material | null }> {
  return new Promise((resolve) => {
    gltfLoader.load(
      url,
      (gltf) => {
        let geo: THREE.BufferGeometry | null = null;
        let mat: THREE.Material | null = null;
        gltf.scene.traverse((obj) => {
          if (!geo && (obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            geo = mesh.geometry.clone();
            mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          }
        });
        resolve({ geo, mat });
      },
      undefined,
      () => resolve({ geo: null, mat: null })
    );
  });
}

function loadHDRI(renderer: THREE.WebGLRenderer, url: string): Promise<{ env: THREE.Texture | null; bg: THREE.Texture | null }> {
  return new Promise((resolve) => {
    const rgbe = new RGBELoader();
    rgbe.load(
      url,
      (hdrTex) => {
        hdrTex.mapping = THREE.EquirectangularReflectionMapping;
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const envRT = pmrem.fromEquirectangular(hdrTex);
        pmrem.dispose();
        resolve({ env: envRT.texture, bg: hdrTex });
      },
      undefined,
      () => resolve({ env: null, bg: null })
    );
  });
}

export async function preloadGameAssets(renderer: THREE.WebGLRenderer): Promise<GameAssetLibrary> {
  if (cachedAssets) return cachedAssets;

  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();

  const [
    hdri,
    cliff,
    roof,
    stone,
    ground,
    plaster,
    wood,
    bark,
    metal,
    shanwenjia,
    brocadeDiff,
    brocadeNor,
    warriorFace,
    warriorFaceLinxuan,
    warriorFaceSuling,
    warriorFaceNor,
    bannerAzure,
    bannerCrimson,
    bannerGold,
    windowLattice,
    plaqueCalligraphy,
    heroHead,
    heroTorso,
    heroSkirt,
    heroCape,
    heroPauldron,
    heroGauntlet,
    heroBootGreave,
    heroBeltBuckle,
    heroMantleFur,
    heroHair,
    heroSleeveUpper,
    heroHand,
    heroTassetPlates,
    douliWoven,
    pagodaRoofOrnate,
    xiangluCenser,
    weaponJian,
    weaponDao,
    weaponSpear,
    weaponStaff,
    bossDemonHelm,
    shishiGuardian,
    gnarledPineTrunk,
    boulder,
  ] = await Promise.all([
    loadHDRI(renderer, assetUrl('assets/hdri/qwantani_dusk_2_puresky_1k.hdr')),
    loadPBRSet(texLoader, 'cliff', aniso, 2),
    loadPBRSet(texLoader, 'roof', aniso, 4),
    loadPBRSet(texLoader, 'stone', aniso, 3),
    loadPBRSet(texLoader, 'ground', aniso, 80),
    loadPBRSet(texLoader, 'plaster', aniso, 2),
    loadPBRSet(texLoader, 'wood', aniso, 2),
    loadPBRSet(texLoader, 'bark', aniso, 2),
    loadPBRSet(texLoader, 'metal', aniso, 2),
    loadPBRSet(texLoader, 'shanwenjia', aniso, 2),
    loadTex(texLoader, assetUrl('assets/textures/brocade_diff.jpg'), true, aniso, 2),
    loadTex(texLoader, assetUrl('assets/textures/brocade_nor_gl.jpg'), false, aniso, 2),
    loadTex(texLoader, assetUrl('assets/textures/warrior_face_diff.jpg'), true, aniso, 1),
    loadTex(texLoader, assetUrl('assets/textures/warrior_face_linxuan_diff.jpg'), true, aniso, 1),
    loadTex(texLoader, assetUrl('assets/textures/warrior_face_suling_diff.jpg'), true, aniso, 1),
    loadTex(texLoader, assetUrl('assets/textures/warrior_face_nor_gl.jpg'), false, aniso, 1),
    loadTex(texLoader, assetUrl('assets/textures/banner_azure.jpg'), true, aniso, 1),
    loadTex(texLoader, assetUrl('assets/textures/banner_crimson.jpg'), true, aniso, 1),
    loadTex(texLoader, assetUrl('assets/textures/banner_gold.jpg'), true, aniso, 1),
    loadTex(texLoader, assetUrl('assets/textures/window_lattice_diff.jpg'), true, aniso, 1),
    loadTex(texLoader, assetUrl('assets/textures/plaque_calligraphy_diff.jpg'), true, aniso, 1),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/hero_head_sculpt.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/hero_torso_cuirass.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/hero_skirt_pleated.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/hero_cape_flowing.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/hero_pauldron_sculpt.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/hero_gauntlet_arm.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/hero_boot_greave.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/hero_belt_buckle.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/hero_mantle_fur.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/hero_hair_sculpt.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/hero_sleeve_upper.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/hero_hand_sculpt.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/hero_tasset_plates.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/douli_woven_sculpt.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/pagoda_roof_ornate.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/xianglu_censer.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/weapon_jian_sculpt.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/weapon_dao_sculpt.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/weapon_spear_sculpt.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/weapon_staff_sculpt.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/boss_demon_helm.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/shishi_guardian.glb')),
    loadFirstGeo(gltfLoader, assetUrl('assets/models/gnarled_pine_trunk.glb')),
    loadBoulderMesh(gltfLoader, assetUrl('assets/models/boulder_01/boulder_01.gltf')),
  ]);

  cachedAssets = {
    hdriEnvMap: hdri.env,
    hdriBgMap: hdri.bg,
    pbr: {
      cliff,
      roof,
      stone,
      ground,
      plaster,
      wood,
      bark,
      metal,
      shanwenjia,
      brocadeDiff,
      brocadeNor,
      warriorFace,
      warriorFaceLinxuan,
      warriorFaceSuling,
      warriorFaceNor,
      bannerAzure,
      bannerCrimson,
      bannerGold,
      windowLattice,
      plaqueCalligraphy,
    },
    models: {
      heroHead,
      heroTorso,
      heroSkirt,
      heroCape,
      heroPauldron,
      heroGauntlet,
      heroBootGreave,
      heroBeltBuckle,
      heroMantleFur,
      heroHair,
      heroSleeveUpper,
      heroHand,
      heroTassetPlates,
      douliWoven,
      pagodaRoofOrnate,
      xiangluCenser,
      weaponJian,
      weaponDao,
      weaponSpear,
      weaponStaff,
      bossDemonHelm,
      shishiGuardian,
      gnarledPineTrunk,
      boulderGeo: boulder.geo,
      boulderMat: boulder.mat,
    },
  };
  return cachedAssets;
}
