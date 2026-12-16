import * as THREE from 'three';
import { WeaponId } from '../types';
import { getLoadedAssets } from '../assets/AssetLibrary';

export interface WeaponVisualSet {
  rightHand: THREE.Group;
  leftHand: THREE.Group;
  tipOffset: THREE.Vector3; // in rightHand local space for weapon trail
  baseOffset: THREE.Vector3;
}

const steelMat = new THREE.MeshStandardMaterial({
  color: 0xd8dfe6,
  metalness: 0.92,
  roughness: 0.18,
});

const darkSteelMat = new THREE.MeshStandardMaterial({
  color: 0x585f68,
  metalness: 0.88,
  roughness: 0.28,
});

const bronzeMat = new THREE.MeshStandardMaterial({
  color: 0xc99c4c,
  metalness: 0.82,
  roughness: 0.28,
});

const gripMat = new THREE.MeshStandardMaterial({
  color: 0x2a1d17,
  roughness: 0.85,
  metalness: 0.05,
});

const crimsonMat = new THREE.MeshStandardMaterial({
  color: 0xa8201a,
  roughness: 0.7,
});

const ironwoodMat = new THREE.MeshStandardMaterial({
  color: 0x4b2f1d,
  roughness: 0.65,
  metalness: 0.1,
});

const qiGlowMat = new THREE.MeshStandardMaterial({
  color: 0xffe08a,
  emissive: new THREE.Color(0xe6a12e),
  emissiveIntensity: 0.95,
  roughness: 0.22,
  metalness: 0.55,
});

export function buildWeaponVisual(id: WeaponId): WeaponVisualSet {
  const assets = getLoadedAssets();
  const rightHand = new THREE.Group();
  const leftHand = new THREE.Group();
  let tipOffset = new THREE.Vector3(0, 1.4, 0);
  let baseOffset = new THREE.Vector3(0, 0.2, 0);

  if (id === 'sword') {
    if (assets?.models.weaponJian) {
      const bladeMat = new THREE.MeshStandardMaterial({
        color: 0xc2ccd6,
        map: assets.pbr.metal.map,
        normalMap: assets.pbr.metal.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        metalness: 0.94,
        roughness: 0.16,
      });
      const mesh = new THREE.Mesh(assets.models.weaponJian, bladeMat);
      mesh.scale.setScalar(1.22);
      mesh.castShadow = true;
      rightHand.add(mesh);

      // Gilded bronze winged-lotus crossguard, dark silk wrapped hilt & glowing Qi fuller inlay
      const hiltWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.27, 10), gripMat);
      hiltWrap.position.y = -0.02;
      rightHand.add(hiltWrap);

      const guardCore = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.062, 0.088), bronzeMat);
      guardCore.position.y = 0.14;
      rightHand.add(guardCore);

      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), bronzeMat);
      pommel.position.y = -0.18;
      rightHand.add(pommel);

      const qiFuller = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.88, 0.022), qiGlowMat);
      qiFuller.position.y = 0.66;
      rightHand.add(qiFuller);

      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.26, 6), crimsonMat);
      tassel.position.y = -0.34;
      tassel.rotation.x = Math.PI;
      rightHand.add(tassel);
      tipOffset.set(0, 1.48, 0);
      baseOffset.set(0, 0.22, 0);
      return { rightHand, leftHand, tipOffset, baseOffset };
    }
    // Cloud-Edge Jian (double-edged straight sword)
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.28, 8), gripMat);
    rightHand.add(hilt);

    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), bronzeMat);
    pommel.position.y = -0.16;
    rightHand.add(pommel);

    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.22, 6), crimsonMat);
    tassel.position.y = -0.28;
    tassel.rotation.x = Math.PI;
    rightHand.add(tassel);

    // Sculpted winged lotus bronze crossguard
    const guardCore = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.075), bronzeMat);
    guardCore.position.y = 0.15;
    rightHand.add(guardCore);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 4), bronzeMat);
      wing.position.set(side * 0.11, 0.175, 0);
      wing.rotation.z = -side * 1.15;
      rightHand.add(wing);
    }

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.068, 1.18, 0.018), steelMat);
    blade.position.y = 0.76;
    blade.castShadow = true;
    rightHand.add(blade);

    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.016, 1.04, 0.024), bronzeMat);
    fuller.position.y = 0.72;
    rightHand.add(fuller);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.22, 4), steelMat);
    tip.position.y = 1.46;
    tip.scale.set(1.0, 1.0, 0.35);
    rightHand.add(tip);

    tipOffset.set(0, 1.56, 0);
    baseOffset.set(0, 0.22, 0);
  } else if (id === 'spear') {
    if (assets?.models.weaponSpear) {
      const spearMat = new THREE.MeshStandardMaterial({
        color: 0xc8d2dc,
        map: assets.pbr.metal.map,
        normalMap: assets.pbr.metal.normalMap,
        metalness: 0.92,
        roughness: 0.18,
      });
      const mesh = new THREE.Mesh(assets.models.weaponSpear, spearMat);
      mesh.scale.setScalar(1.18);
      mesh.castShadow = true;
      rightHand.add(mesh);
      // Dark ironwood shaft wrap + gilded bronze dragon-throat collar + crimson plume
      const shaftWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 1.78, 8), ironwoodMat);
      shaftWrap.position.y = 0.42;
      rightHand.add(shaftWrap);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.14, 10), bronzeMat);
      collar.position.y = 1.56;
      rightHand.add(collar);
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.28, 8), crimsonMat);
      tassel.position.y = 1.44;
      rightHand.add(tassel);
      tipOffset.set(0, 2.22, 0);
      baseOffset.set(0, 1.32, 0);
      return { rightHand, leftHand, tipOffset, baseOffset };
    }
    // Dragon-Pierce Qiang (long polearm spear)
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 2.35, 8), ironwoodMat);
    shaft.position.y = 0.55;
    shaft.castShadow = true;
    rightHand.add(shaft);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.12, 8), bronzeMat);
    collar.position.y = 1.72;
    rightHand.add(collar);

    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 8), crimsonMat);
    tassel.position.y = 1.6;
    rightHand.add(tassel);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.52, 4), steelMat);
    head.position.y = 2.02;
    head.scale.set(1.0, 1.0, 0.38);
    head.castShadow = true;
    rightHand.add(head);

    const buttCap = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 6), bronzeMat);
    buttCap.position.y = -0.68;
    buttCap.rotation.x = Math.PI;
    rightHand.add(buttCap);

    tipOffset.set(0, 2.28, 0);
    baseOffset.set(0, 1.35, 0);
  } else if (id === 'staff') {
    if (assets?.models.weaponStaff) {
      const staffMat = new THREE.MeshStandardMaterial({
        color: 0x6b4528,
        map: assets.pbr.wood.map,
        normalMap: assets.pbr.wood.normalMap,
        roughness: 0.58,
        metalness: 0.18,
      });
      const mesh = new THREE.Mesh(assets.models.weaponStaff, staffMat);
      mesh.scale.setScalar(1.12);
      mesh.castShadow = true;
      rightHand.add(mesh);
      // Gilded bronze dragon end-caps + hanging golden martial rings
      for (const ry of [-0.68, 0.22, 1.24]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.12, 10), bronzeMat);
        band.position.y = ry;
        rightHand.add(band);
      }
      for (let r = 0; r < 3; r++) {
        const ang = (r / 3) * Math.PI * 2;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.013, 6, 14), bronzeMat);
        ring.position.set(Math.cos(ang) * 0.056, 1.28, Math.sin(ang) * 0.056);
        ring.rotation.y = ang;
        rightHand.add(ring);
      }
      tipOffset.set(0, 1.48, 0);
      baseOffset.set(0, -0.78, 0);
      return { rightHand, leftHand, tipOffset, baseOffset };
    }
    // Iron-Ringed Gun (heavy banded martial staff)
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 2.3, 10), ironwoodMat);
    shaft.position.y = 0.35;
    shaft.castShadow = true;
    rightHand.add(shaft);

    for (const ry of [-0.72, -0.35, 0.35, 1.05, 1.42]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.1, 10), bronzeMat);
      band.position.y = ry;
      rightHand.add(band);
    }
    // Dangling golden martial rings on the upper ferrule
    for (let r = 0; r < 3; r++) {
      const ang = (r / 3) * Math.PI * 2;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.012, 6, 14), bronzeMat);
      ring.position.set(Math.cos(ang) * 0.055, 1.38, Math.sin(ang) * 0.055);
      ring.rotation.y = ang;
      rightHand.add(ring);
    }

    const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), bronzeMat);
    capTop.position.y = 1.51;
    rightHand.add(capTop);
    const capBot = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), bronzeMat);
    capBot.position.y = -0.81;
    rightHand.add(capBot);

    tipOffset.set(0, 1.52, 0);
    baseOffset.set(0, -0.78, 0);
  } else if (id === 'dual_sabers') {
    if (assets?.models.weaponDao) {
      const daoMat = new THREE.MeshStandardMaterial({
        color: 0xc5cfd9,
        map: assets.pbr.metal.map,
        normalMap: assets.pbr.metal.normalMap,
        metalness: 0.94,
        roughness: 0.16,
      });
      for (const target of [rightHand, leftHand]) {
        const mesh = new THREE.Mesh(assets.models.weaponDao, daoMat);
        mesh.scale.setScalar(1.16);
        mesh.castShadow = true;
        target.add(mesh);
        const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.033, 0.24, 8), gripMat);
        hilt.position.y = -0.02;
        target.add(hilt);
        const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.028, 12), bronzeMat);
        guard.position.y = 0.11;
        target.add(guard);
        const cord = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.2, 6), crimsonMat);
        cord.position.y = -0.24;
        cord.rotation.x = Math.PI;
        target.add(cord);
      }
      tipOffset.set(0.1, 1.24, 0);
      baseOffset.set(0, 0.2, 0);
      return { rightHand, leftHand, tipOffset, baseOffset };
    }
    // Twin Crimson Dao — mounted in BOTH hands!
    const makeDao = (target: THREE.Group) => {
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.24, 8), crimsonMat);
      target.add(hilt);
      const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 10), bronzeMat);
      guard.position.y = 0.13;
      target.add(guard);

      // Sculpted curved broad-bellied Chinese Dao blade via ExtrudeGeometry
      const daoShape = new THREE.Shape();
      daoShape.moveTo(-0.028, 0.14);
      daoShape.quadraticCurveTo(-0.02, 0.62, 0.04, 1.04);
      daoShape.lineTo(0.14, 1.24);
      daoShape.quadraticCurveTo(0.15, 0.92, 0.085, 0.54);
      daoShape.lineTo(0.045, 0.14);
      daoShape.closePath();
      const daoGeo = new THREE.ExtrudeGeometry(daoShape, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.005,
        bevelSize: 0.004,
        bevelSegments: 2,
      });
      daoGeo.translate(0, 0, -0.008);
      const blade = new THREE.Mesh(daoGeo, steelMat);
      blade.castShadow = true;
      target.add(blade);

      // Crimson silk pommel cord
      const cord = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.18, 6), crimsonMat);
      cord.position.y = -0.2;
      cord.rotation.x = Math.PI;
      target.add(cord);
    };
    makeDao(rightHand);
    makeDao(leftHand);
    tipOffset.set(0.1, 1.24, 0);
    baseOffset.set(0, 0.2, 0);
  } else {
    // Eight-Trigram Palms (Bare Fists with bronze bracers & Qi aura rings)
    const makeBracer = (target: THREE.Group) => {
      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.22, 8), bronzeMat);
      bracer.position.y = -0.06;
      target.add(bracer);
      const qiRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 6, 16), qiGlowMat);
      qiRing.rotation.x = Math.PI / 2;
      qiRing.position.y = 0.02;
      target.add(qiRing);
    };
    makeBracer(rightHand);
    makeBracer(leftHand);
    tipOffset.set(0, 0.25, 0);
    baseOffset.set(0, -0.08, 0);
  }

  return { rightHand, leftHand, tipOffset, baseOffset };
}
