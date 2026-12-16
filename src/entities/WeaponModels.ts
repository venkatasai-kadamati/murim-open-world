import * as THREE from 'three';
import { WeaponId } from '../types';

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
  color: 0xffe49a,
  emissive: new THREE.Color(0xf4b63f),
  emissiveIntensity: 1.9,
  roughness: 0.25,
});

export function buildWeaponVisual(id: WeaponId): WeaponVisualSet {
  const rightHand = new THREE.Group();
  const leftHand = new THREE.Group();
  let tipOffset = new THREE.Vector3(0, 1.4, 0);
  let baseOffset = new THREE.Vector3(0, 0.2, 0);

  if (id === 'sword') {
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

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.075), bronzeMat);
    guard.position.y = 0.15;
    rightHand.add(guard);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.068, 1.18, 0.018), steelMat);
    blade.position.y = 0.76;
    blade.castShadow = true;
    rightHand.add(blade);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.22, 4), steelMat);
    tip.position.y = 1.46;
    tip.scale.set(1.0, 1.0, 0.35);
    rightHand.add(tip);

    tipOffset.set(0, 1.56, 0);
    baseOffset.set(0, 0.22, 0);
  } else if (id === 'spear') {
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

    const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), bronzeMat);
    capTop.position.y = 1.51;
    rightHand.add(capTop);
    const capBot = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), bronzeMat);
    capBot.position.y = -0.81;
    rightHand.add(capBot);

    tipOffset.set(0, 1.52, 0);
    baseOffset.set(0, -0.78, 0);
  } else if (id === 'dual_sabers') {
    // Twin Crimson Dao — mounted in BOTH hands!
    const makeDao = (target: THREE.Group) => {
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.24, 8), crimsonMat);
      target.add(hilt);
      const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 10), bronzeMat);
      guard.position.y = 0.13;
      target.add(guard);

      // Curved saber profile via 2 angled segments
      const lower = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.02), darkSteelMat);
      lower.position.set(0.01, 0.42, 0);
      lower.castShadow = true;
      target.add(lower);

      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.48, 0.018), steelMat);
      upper.position.set(0.055, 0.88, 0);
      upper.rotation.z = -0.18;
      upper.castShadow = true;
      target.add(upper);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.2, 4), steelMat);
      tip.position.set(0.11, 1.18, 0);
      tip.rotation.z = -0.28;
      tip.scale.set(1, 1, 0.3);
      target.add(tip);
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
