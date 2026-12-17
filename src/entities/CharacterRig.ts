import * as THREE from 'three';
import { CharacterPreset, WeaponId } from '../types';
import { buildWeaponVisual, WeaponVisualSet } from './WeaponModels';
import { getTextureLibrary } from '../textures/ProceduralTextures';
import { getLoadedAssets } from '../assets/AssetLibrary';

export interface AnimState {
  speed: number; // 0..1 normalized run speed
  sprinting: boolean;
  airborne: boolean;
  dodging: boolean;
  deflecting: boolean;
  attackType: 'none' | 'light' | 'heavy';
  comboStep: number; // 0..3
  attackProgress: number; // 0..1
  hitRecoil: number; // 0..1
  weapon: WeaponId;
}

export class CharacterRig {
  public readonly root = new THREE.Group();
  public readonly hips = new THREE.Group();
  public readonly torso = new THREE.Group();
  public readonly head = new THREE.Group();

  public readonly leftShoulder = new THREE.Group();
  public readonly leftElbow = new THREE.Group();
  public readonly leftHandMount = new THREE.Group();

  public readonly rightShoulder = new THREE.Group();
  public readonly rightElbow = new THREE.Group();
  public readonly rightHandMount = new THREE.Group();

  public readonly leftHip = new THREE.Group();
  public readonly leftKnee = new THREE.Group();
  public readonly rightHip = new THREE.Group();
  public readonly rightKnee = new THREE.Group();

  private cloakPanel!: THREE.Mesh;
  private sashLeft!: THREE.Mesh;
  private sashRight!: THREE.Mesh;
  private hairRibbon!: THREE.Mesh;
  private activeWeaponVisual: WeaponVisualSet | null = null;
  private currentWeapon: WeaponId = 'sword';
  private scaleFactor: number;

  constructor(preset: CharacterPreset, scaleFactor = 1.0) {
    this.scaleFactor = scaleFactor;
    this.root.scale.setScalar(scaleFactor);
    this.buildBody(preset);
    this.equipWeapon('sword');
  }

  private buildBody(p: CharacterPreset): void {
    const tex = getTextureLibrary();
    const isBoss = p.shoulderScale > 1.2;

    const assets = getLoadedAssets();
    const primaryMat = new THREE.MeshStandardMaterial({
      color: p.primaryColor,
      map: assets?.pbr.brocadeDiff ?? tex.silkBrocade.map,
      normalMap: assets?.pbr.brocadeNor ?? tex.silkBrocade.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: tex.silkBrocade.roughnessMap,
      roughness: 0.72,
      metalness: isBoss ? 0.28 : 0.14,
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: isBoss ? 0x6e4a44 : 0xd8cbb8,
      map: assets?.pbr.shanwenjia.map ?? assets?.pbr.metal.map ?? null,
      normalMap: assets?.pbr.shanwenjia.normalMap ?? assets?.pbr.metal.normalMap ?? null,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: assets?.pbr.shanwenjia.roughnessMap ?? assets?.pbr.metal.roughnessMap ?? null,
      roughness: 0.42,
      metalness: 0.78,
      side: THREE.DoubleSide,
    });
    const secondaryMat = new THREE.MeshStandardMaterial({
      color: p.secondaryColor,
      map: assets?.pbr.brocadeDiff ?? tex.silkBrocade.map,
      normalMap: assets?.pbr.brocadeNor ?? tex.silkBrocade.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.78,
      metalness: 0.08,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: p.trimColor,
      map: assets?.pbr.metal.map ?? null,
      normalMap: assets?.pbr.metal.normalMap ?? null,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: assets?.pbr.metal.roughnessMap ?? null,
      roughness: 0.48,
      metalness: 0.58,
    });
    const faceMap =
      p.id === 'lin_xuan'
        ? assets?.pbr.warriorFaceLinxuan
        : p.id === 'su_ling'
          ? assets?.pbr.warriorFaceSuling
          : assets?.pbr.warriorFace;
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceMap ?? null,
      normalMap: assets?.pbr.warriorFaceNor ?? null,
      normalScale: new THREE.Vector2(1.45, 1.45),
      color: faceMap ? 0xcab4a5 : p.skinColor,
      roughness: 0.78,
      metalness: 0.02,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: p.skinColor,
      roughness: 0.62,
      metalness: 0.03,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x101014,
      roughness: 0.82,
      metalness: 0.04,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x1a1816,
      roughness: 0.78,
    });

    // Soft radial feathered contact AO shadow under feet (no hard circular edge)
    const aoCanvas = document.createElement('canvas');
    aoCanvas.width = aoCanvas.height = 64;
    const aoCtx = aoCanvas.getContext('2d')!;
    const grad = aoCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(6, 7, 10, 0.46)');
    grad.addColorStop(0.55, 'rgba(6, 7, 10, 0.22)');
    grad.addColorStop(1, 'rgba(6, 7, 10, 0.0)');
    aoCtx.fillStyle = grad;
    aoCtx.fillRect(0, 0, 64, 64);
    const aoTex = new THREE.CanvasTexture(aoCanvas);
    const shadowGeo = new THREE.PlaneGeometry(1.3, 1.3);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: aoTex,
      transparent: true,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.position.y = 0.03;
    this.root.add(contactShadow);

    // Hips root at y = 0.96
    this.hips.position.y = 0.96;
    this.root.add(this.hips);

    // Belt & ornate jade/gold buckle
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.22, 10), primaryMat);
    pelvis.castShadow = true;
    this.hips.add(pelvis);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.09, 10), trimMat);
    belt.position.y = 0.05;
    this.hips.add(belt);

    if (assets?.models.heroBeltBuckle) {
      const buckle = new THREE.Mesh(assets.models.heroBeltBuckle, trimMat);
      buckle.castShadow = true;
      this.hips.add(buckle);
    }

    // Milestone 11: 1,728-tri 4-panel overlapping gilded mountain-scale hip tassets (kua jia)
    if (assets?.models.heroTassetPlates) {
      const tassets = new THREE.Mesh(assets.models.heroTassetPlates, armorMat);
      tassets.position.set(0, -0.02, 0);
      tassets.scale.set(p.shoulderScale * 1.02, 1.0, 1.02);
      tassets.castShadow = true;
      tassets.receiveShadow = true;
      this.hips.add(tassets);
    }

    // High-poly billowing multi-fold martial war cape (1,932 tris GLB — rich dark-dyed brocade, never blown-out white)
    const capeColor = isBoss
      ? 0x6e1414
      : p.id === 'lin_xuan' || p.secondaryColor >= 0xb8c4d0
        ? 0x243347
        : p.id === 'su_ling'
          ? 0x4b1a22
          : 0x3b3129;
    const capeMat = new THREE.MeshStandardMaterial({
      color: capeColor,
      map: assets?.pbr.brocadeDiff ?? null,
      normalMap: assets?.pbr.brocadeNor ?? null,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.88,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    this.cloakPanel = new THREE.Mesh(
      assets?.models.heroCape ?? new THREE.BoxGeometry(isBoss ? 0.56 : 0.44, isBoss ? 0.82 : 0.7, 0.04),
      capeMat
    );
    this.cloakPanel.position.set(0, assets?.models.heroCape ? 0.54 : isBoss ? -0.4 : -0.34, assets?.models.heroCape ? -0.02 : -0.19);
    if (isBoss && assets?.models.heroCape) this.cloakPanel.scale.set(1.22, 1.15, 1.15);
    this.cloakPanel.castShadow = true;
    this.cloakPanel.receiveShadow = true;
    this.hips.add(this.cloakPanel);

    const sashGeo = new THREE.PlaneGeometry(0.068, 0.52);
    sashGeo.translate(0, -0.26, 0);
    this.sashLeft = new THREE.Mesh(sashGeo, capeMat);
    this.sashLeft.position.set(-0.11, -0.02, 0.175);
    this.sashLeft.rotation.z = -0.08;
    this.hips.add(this.sashLeft);

    this.sashRight = new THREE.Mesh(sashGeo, capeMat);
    this.sashRight.position.set(0.11, -0.02, 0.175);
    this.sashRight.rotation.z = 0.08;
    this.hips.add(this.sashRight);

    // Torso
    this.torso.position.y = 0.12;
    this.hips.add(this.torso);

    // Sculpted high-poly anatomical martial torso GLB (pleated jiaoling cloth + bronze heart-mirror)
    const chestGeo =
      assets?.models.heroTorso ??
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.24, 0.0),
          new THREE.Vector2(0.195, 0.1),
          new THREE.Vector2(0.215 * p.shoulderScale, 0.28),
          new THREE.Vector2(0.265 * p.shoulderScale, 0.48),
          new THREE.Vector2(0.19 * p.shoulderScale, 0.56),
          new THREE.Vector2(0.09, 0.58),
        ],
        16
      );
    const chest = new THREE.Mesh(chestGeo, primaryMat);
    chest.scale.set(p.shoulderScale, 1.0, isBoss ? 1.08 : 0.96);
    chest.castShadow = true;
    chest.receiveShadow = true;
    this.torso.add(chest);

    // Sculpted high-poly pleated flowing hanfu robe skirt GLB
    const skirtGeo =
      assets?.models.heroSkirt ??
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.32, -0.68),
          new THREE.Vector2(0.28, -0.42),
          new THREE.Vector2(0.24, -0.16),
          new THREE.Vector2(0.21, 0.02),
        ],
        14,
        -Math.PI * 0.65,
        Math.PI * 1.3
      );
    const skirt = new THREE.Mesh(skirtGeo, primaryMat);
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    this.hips.add(skirt);

    // Crossed martial robe lapel fallback only when sculpted heroTorso GLB is absent (prevents box poke-through!)
    if (!assets?.models.heroTorso) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 0.24), secondaryMat);
      lapel.position.set(0, 0.29, 0.04);
      lapel.scale.set(1, 1, 0.75);
      this.torso.add(lapel);

      const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.04), trimMat);
      collarL.position.set(-0.07, 0.36, 0.155);
      collarL.rotation.z = -0.38;
      this.torso.add(collarL);

      const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.04), trimMat);
      collarR.position.set(0.07, 0.36, 0.155);
      collarR.rotation.z = 0.38;
      this.torso.add(collarR);
    }

    // Sculpted 4-tier Chinese Shanwenjia mountain-pattern scale shoulder pauldrons (1,632 tris GLB)
    for (const side of [-1, 1]) {
      const pauldronGroup = new THREE.Group();
      pauldronGroup.position.set(side * 0.27 * p.shoulderScale, 0.54, 0);
      pauldronGroup.rotation.z = -side * 0.16;
      if (assets?.models.heroPauldron) {
        const pMesh = new THREE.Mesh(assets.models.heroPauldron, armorMat);
        pMesh.scale.set(side * p.shoulderScale * 1.04, 1.04, 1.04);
        pMesh.castShadow = true;
        pMesh.receiveShadow = true;
        pauldronGroup.add(pMesh);
      } else {
        const plate = new THREE.Mesh(new THREE.SphereGeometry(0.14 * p.shoulderScale, 10, 8), armorMat);
        pauldronGroup.add(plate);
      }
      if (isBoss) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.38, 8), trimMat);
        spike.position.set(side * 0.16 * p.shoulderScale, 0.16, 0);
        spike.rotation.z = -side * 0.42;
        pauldronGroup.add(spike);
      }
      this.torso.add(pauldronGroup);
    }

    // Milestone 9: Sculpted 3,968-tri layered dark-fantasy fur & silk warrior shoulder mantle bridging neck to pauldrons
    if (assets?.models.heroMantleFur) {
      const furMat = new THREE.MeshStandardMaterial({
        color: isBoss ? 0x1c1415 : p.id === 'lin_xuan' ? 0x2a313a : p.id === 'su_ling' ? 0x3b1e24 : 0x26211d,
        map: assets.pbr.bark.map,
        normalMap: assets.pbr.bark.normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughness: 0.92,
        metalness: 0.04,
      });
      const mantle = new THREE.Mesh(assets.models.heroMantleFur, furMat);
      mantle.position.set(0, 0.56, -0.01);
      mantle.scale.set(p.shoulderScale * 1.02, 1.0, 1.02);
      mantle.castShadow = true;
      mantle.receiveShadow = true;
      this.torso.add(mantle);
    }

    // Neck & Head
    this.head.position.y = 0.6;
    this.torso.add(this.head);

    // Shaded skin neck matching under-chin AO (never a glowing pale ring!)
    const neckMat = new THREE.MeshStandardMaterial({
      color: isBoss ? 0x1d1618 : 0x7c5a4a,
      roughness: 0.88,
      metalness: 0.02,
    });
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.078, 0.1, 10), neckMat);
    neck.position.y = 0.03;
    this.head.add(neck);

    const skullGeo = assets?.models.heroHead ?? new THREE.SphereGeometry(0.145, 14, 12);
    const skull = new THREE.Mesh(skullGeo, isBoss ? skinMat : faceMat);
    skull.position.y = 0.18;
    skull.castShadow = true;
    this.head.add(skull);

    // Milestone 9: Sculpted organic swept martial hair & high topknot bun (jifa) + carved jade hairpin (yu zan)
    if (!isBoss && assets?.models.heroHair) {
      const hairSculpt = new THREE.Mesh(assets.models.heroHair, hairMat);
      hairSculpt.position.set(0, 0.18, 0);
      hairSculpt.castShadow = true;
      this.head.add(hairSculpt);

      if (p.id !== 'tie_cang') {
        const jadePinMat = new THREE.MeshStandardMaterial({
          color: p.id === 'su_ling' ? 0xc92c2c : 0x52c4a6,
          roughness: 0.24,
          metalness: 0.35,
        });
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.006, 0.24, 6), jadePinMat);
        pin.position.set(0, 0.355, -0.02);
        pin.rotation.z = Math.PI / 2 - 0.12;
        this.head.add(pin);
      }
    }

    // Glowing crimson eyes for Iron-Fang Patriarch (non-boss characters use painted warrior_face_diff.jpg!)
    if (isBoss) {
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2614 });
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), eyeMat);
        eye.scale.set(1.3, 0.65, 0.8);
        eye.position.set(side * 0.052, 0.2, 0.148);
        this.head.add(eye);
      }
    }

    // Iron-Fang Patriarch high-poly sculpted Fangxiangshi demon war helm GLB with spirally-ridged sweeping horns & iron tusks
    if (isBoss) {
      const helmMat = new THREE.MeshStandardMaterial({
        color: 0x261c1e,
        map: assets?.pbr.metal.map ?? null,
        normalMap: assets?.pbr.metal.normalMap ?? null,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughnessMap: assets?.pbr.metal.roughnessMap ?? null,
        roughness: 0.34,
        metalness: 0.86,
      });
      if (assets?.models.bossDemonHelm) {
        const demonHelm = new THREE.Mesh(assets.models.bossDemonHelm, helmMat);
        demonHelm.position.set(0, 0.22, 0);
        demonHelm.castShadow = true;
        this.head.add(demonHelm);
      } else {
        const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.175, 0.18, 12), helmMat);
        helm.position.set(0, 0.28, 0);
        this.head.add(helm);
      }
      // Subtle crimson Qi glow around boss head
      const bossGlow = new THREE.PointLight(0xff2b1c, 14, 12, 1.8);
      bossGlow.position.set(0, 0.25, 0.28);
      this.head.add(bossGlow);
    }

    // Hair cap fallback only if procedural sphere skull is used (hero_head_sculpt.glb already includes sculpted hair & sideburns!)
    if (!assets?.models.heroHead) {
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.156, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairMat
      );
      hairCap.position.set(0, 0.215, -0.008);
      this.head.add(hairCap);
    }

    // Low-profile tucked dark-silk collar meeting the sculpted fur mantle (blends naturally, no bright neck ring)
    const neckCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.084, 0.104, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0x1b191c, roughness: 0.9, metalness: 0.04 })
    );
    neckCollar.position.set(0, -0.01, -0.01);
    this.head.add(neckCollar);

    const wearsDouli = p.id === 'tie_cang' && p.shoulderScale < 1.2;

    const topknot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.11, 8), hairMat);
    topknot.position.set(0, 0.36, -0.02);
    if (!wearsDouli) this.head.add(topknot);

    const crownPin = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 6, 12), trimMat);
    crownPin.rotation.x = Math.PI / 2;
    crownPin.position.set(0, 0.34, -0.02);
    if (!wearsDouli) this.head.add(crownPin);

    this.hairRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.015), trimMat);
    this.hairRibbon.position.set(0, 0.14, -0.17);
    if (!wearsDouli) this.head.add(this.hairRibbon);

    // Iconic 28-rib woven bamboo Jianghu hat (1,632-tri douli_woven_sculpt.glb)
    if (wearsDouli) {
      const hatMat = new THREE.MeshStandardMaterial({
        color: 0x5d472c,
        map: assets?.pbr.wood.map ?? tex.silkBrocade.map,
        normalMap: assets?.pbr.wood.normalMap ?? tex.silkBrocade.normalMap,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughness: 0.92,
        metalness: 0.02,
        side: THREE.DoubleSide,
      });
      const douliGeo = assets?.models.douliWoven ?? new THREE.ConeGeometry(0.49, 0.22, 18);
      const douli = new THREE.Mesh(douliGeo, hatMat);
      douli.position.set(0, 0.27, 0);
      douli.castShadow = true;
      this.head.add(douli);
    }

    // Arms (Left & Right) with flared martial-arts hanfu sleeves & bronze wrist bracers (huwan)
    const buildArm = (
      side: number,
      shoulder: THREE.Group,
      elbow: THREE.Group,
      handMount: THREE.Group
    ) => {
      shoulder.position.set(side * 0.3 * p.shoulderScale, 0.48, 0);
      this.torso.add(shoulder);

      // Milestone 10: Sculpted draped hanfu upper-arm sleeve (1,064-tri GLB) replacing stiff cylinder
      if (assets?.models.heroSleeveUpper) {
        const upper = new THREE.Mesh(assets.models.heroSleeveUpper, primaryMat);
        upper.castShadow = true;
        upper.receiveShadow = true;
        shoulder.add(upper);
      } else {
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.32, 10), primaryMat);
        upper.position.y = -0.16;
        upper.castShadow = true;
        shoulder.add(upper);
      }

      elbow.position.y = -0.32;
      shoulder.add(elbow);

      // Sculpted hanfu forearm + Shanwenjia armored vambrace bracer (540-tri GLB)
      if (assets?.models.heroGauntlet) {
        const gauntlet = new THREE.Mesh(assets.models.heroGauntlet, armorMat);
        gauntlet.castShadow = true;
        elbow.add(gauntlet);
      } else {
        const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.28, 10), armorMat);
        bracer.position.y = -0.14;
        elbow.add(bracer);
      }

      // Milestone 10: Sculpted anatomical gripping martial hand with palm, thumb & 4 curled fingers (912-tri GLB)
      if (assets?.models.heroHand) {
        const hand = new THREE.Mesh(assets.models.heroHand, skinMat);
        hand.position.set(0, -0.27, 0.01);
        hand.scale.set(side > 0 ? 1 : -1, 1, 1);
        hand.castShadow = true;
        elbow.add(hand);
      } else {
        const fist = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
        fist.position.y = -0.31;
        elbow.add(fist);
      }

      handMount.position.set(0, -0.32, 0.032);
      handMount.rotation.x = Math.PI * 0.5;
      elbow.add(handMount);
    };

    buildArm(-1, this.leftShoulder, this.leftElbow, this.leftHandMount);
    buildArm(1, this.rightShoulder, this.rightElbow, this.rightHandMount);

    // Legs (Left & Right)
    const buildLeg = (side: number, hip: THREE.Group, knee: THREE.Group) => {
      hip.position.set(side * 0.13, -0.05, 0);
      this.hips.add(hip);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.072, 0.44, 8), secondaryMat);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      hip.add(thigh);

      knee.position.y = -0.44;
      hip.add(knee);

      if (assets?.models.heroBootGreave) {
        const greave = new THREE.Mesh(assets.models.heroBootGreave, armorMat);
        greave.castShadow = true;
        knee.add(greave);
      } else {
        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.42, 8), bootMat);
        shin.position.y = -0.21;
        shin.castShadow = true;
        knee.add(shin);
      }

      // Tapered curved martial leather boot + stitched sole (replaces boxy foot cube)
      const bootBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.11, 6, 10), bootMat);
      bootBody.rotation.x = Math.PI / 2;
      bootBody.scale.set(1.05, 1.0, 0.78);
      bootBody.position.set(0, -0.435, 0.055);
      bootBody.castShadow = true;
      knee.add(bootBody);

      const sole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.062, 0.022, 10),
        new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.95 })
      );
      sole.scale.set(0.95, 1, 1.85);
      sole.position.set(0, -0.47, 0.052);
      knee.add(sole);
    };

    buildLeg(-1, this.leftHip, this.leftKnee);
    buildLeg(1, this.rightHip, this.rightKnee);
  }

  public equipWeapon(weaponId: WeaponId): void {
    this.currentWeapon = weaponId;
    if (this.activeWeaponVisual) {
      this.rightHandMount.remove(this.activeWeaponVisual.rightHand);
      this.leftHandMount.remove(this.activeWeaponVisual.leftHand);
    }
    this.activeWeaponVisual = buildWeaponVisual(weaponId);
    this.rightHandMount.add(this.activeWeaponVisual.rightHand);
    this.leftHandMount.add(this.activeWeaponVisual.leftHand);
  }

  public getWeaponTrailWorldPoints(outTip: THREE.Vector3, outBase: THREE.Vector3): void {
    if (!this.activeWeaponVisual) {
      outTip.copy(this.root.position);
      outBase.copy(this.root.position);
      return;
    }
    this.root.updateMatrixWorld(true);
    outTip.copy(this.activeWeaponVisual.tipOffset).applyMatrix4(this.rightHandMount.matrixWorld);
    outBase.copy(this.activeWeaponVisual.baseOffset).applyMatrix4(this.rightHandMount.matrixWorld);
  }

  public updateAnimation(elapsed: number, state: AnimState): void {
    const strideFreq = state.sprinting ? 13.0 : 9.2;
    const stride = state.speed > 0.05 ? Math.sin(elapsed * strideFreq) * state.speed : 0;
    const breathe = Math.sin(elapsed * 2.4) * 0.03;

    // Reset base transforms
    this.hips.position.y = 0.96 + Math.abs(stride) * 0.045 + breathe * 0.5;
    this.hips.rotation.z = 0;
    this.torso.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);

    // Legs locomotion
    if (state.airborne) {
      this.leftHip.rotation.x = -0.55;
      this.leftKnee.rotation.x = 0.95;
      this.rightHip.rotation.x = 0.25;
      this.rightKnee.rotation.x = 0.5;
    } else if (state.dodging) {
      this.hips.position.y = 0.78;
      this.torso.rotation.x = 0.45;
      this.leftHip.rotation.x = -0.7;
      this.rightHip.rotation.x = 0.5;
      this.leftKnee.rotation.x = 0.8;
      this.rightKnee.rotation.x = 0.6;
    } else {
      const legAmp = state.sprinting ? 0.95 : 0.68;
      this.leftHip.rotation.x = stride * legAmp;
      this.rightHip.rotation.x = -stride * legAmp;
      this.leftKnee.rotation.x = Math.max(0, -stride * 0.85);
      this.rightKnee.rotation.x = Math.max(0, stride * 0.85);
      this.torso.rotation.x = state.speed * (state.sprinting ? 0.26 : 0.12);
      this.torso.rotation.y = -stride * 0.14;
      this.hips.rotation.z = stride * 0.04;
    }

    // Dynamic heavy-silk cloth drape & martial breathing secondary motion (never tilts out like a stiff plank)
    const windGust = Math.sin(elapsed * 2.1) * 0.03 + Math.sin(elapsed * 5.4) * 0.025;
    const attackBillow = state.attackType !== 'none' ? Math.sin(state.attackProgress * Math.PI) * 0.14 : 0;
    const clothSway = 0.04 + state.speed * 0.16 + windGust + attackBillow;
    this.cloakPanel.rotation.x = clothSway;
    this.cloakPanel.rotation.z = Math.sin(elapsed * 3.1) * (0.025 + state.speed * 0.04);
    this.sashLeft.rotation.x = -clothSway * 0.42 + Math.sin(elapsed * 4.5) * 0.14;
    this.sashRight.rotation.x = -clothSway * 0.42 + Math.cos(elapsed * 4.5) * 0.14;
    this.hairRibbon.rotation.x = 0.22 + state.speed * 0.78 + Math.sin(elapsed * 6.5) * 0.16;
    if (state.speed < 0.05 && state.attackType === 'none') {
      // Natural contrapposto martial-arts idle posture & rhythmic chest breathing (breaks stiff mannequin symmetry)
      const breath = Math.sin(elapsed * 2.2);
      this.torso.position.y = 0.12 + breath * 0.012;
      this.torso.rotation.y = 0.14 + Math.sin(elapsed * 0.9) * 0.03;
      this.torso.rotation.x = 0.04 + breath * 0.015;
      this.head.rotation.y = -0.11 - Math.sin(elapsed * 0.9) * 0.025;
      this.head.rotation.x = -0.02 + breath * 0.012;
      this.leftHip.rotation.x = -0.10;
      this.rightHip.rotation.x = 0.12;
      this.leftKnee.rotation.x = 0.12;
      this.rightKnee.rotation.x = 0.08;
    } else {
      this.torso.rotation.y = 0;
      this.head.rotation.y = 0;
      this.head.rotation.x = 0;
    }

    // Default martial arts arms by weapon stance
    this.rightShoulder.rotation.set(-0.35 - stride * 0.4, 0, -0.18);
    this.rightElbow.rotation.set(-0.55, 0, 0);
    this.leftShoulder.rotation.set(-0.2 + stride * 0.4, 0, 0.2);
    this.leftElbow.rotation.set(-0.45, 0, 0);

    if (state.weapon === 'spear' || state.weapon === 'staff') {
      this.rightShoulder.rotation.set(-0.55, 0.2, -0.25);
      this.rightElbow.rotation.set(-0.7, 0, 0);
      this.leftShoulder.rotation.set(-0.65, -0.35, 0.35);
      this.leftElbow.rotation.set(-0.8, 0, 0);
    } else if (state.weapon === 'dual_sabers') {
      // Wide balanced twin-saber guard keeping BOTH arms & hands clearly outside the cape
      this.rightShoulder.rotation.set(-0.68, 0.24, -0.46);
      this.rightElbow.rotation.set(-0.62, 0, 0);
      this.leftShoulder.rotation.set(-0.62, -0.28, 0.48);
      this.leftElbow.rotation.set(-0.68, 0, 0);
    } else if (state.weapon === 'fists') {
      this.rightShoulder.rotation.set(-0.85, -0.25, -0.2);
      this.rightElbow.rotation.set(-1.15, 0, 0);
      this.leftShoulder.rotation.set(-0.75, 0.25, 0.2);
      this.leftElbow.rotation.set(-1.1, 0, 0);
    }

    // Deflect / Parry guard pose
    if (state.deflecting) {
      this.torso.rotation.y = -0.35;
      this.rightShoulder.rotation.set(-1.35, 0.45, -0.4);
      this.rightElbow.rotation.set(-1.05, 0, 0);
      this.leftShoulder.rotation.set(-1.1, -0.4, 0.35);
      this.leftElbow.rotation.set(-0.9, 0, 0);
    }

    // Martial Arts Attack Kinematics (4-Stage Light Combos + Heavy Qi Techniques)
    if (state.attackType !== 'none') {
      const p = state.attackProgress;
      const swing = Math.sin(Math.min(1, p * 1.15) * Math.PI);
      const ease = p < 0.45 ? p / 0.45 : 1 - (p - 0.45) / 0.55;

      if (state.attackType === 'heavy') {
        if (state.weapon === 'dual_sabers') {
          // Outward Twin-Dao Cross-Slash: both arms & gripping hands extend cleanly outside the cape
          this.torso.rotation.y = -0.85 + p * 2.1;
          this.torso.rotation.x = 0.24 * swing;
          this.rightShoulder.rotation.set(-1.35 + p * 1.65, 0.35, -0.78 - 0.28 * swing);
          this.rightElbow.rotation.set(-0.35, 0, 0);
          this.leftShoulder.rotation.set(-1.25 + p * 1.45, -0.35, 0.82 + 0.26 * swing);
          this.leftElbow.rotation.set(-0.38, 0, 0);
        } else {
          // Dramatic Qi-infused heavy slam / spin-slash
          this.torso.rotation.y = -1.2 + p * 3.0;
          this.torso.rotation.x = 0.32 * swing;
          this.rightShoulder.rotation.set(-2.3 + p * 2.9, 0.4, -0.5 * swing);
          this.rightElbow.rotation.set(-0.25, 0, 0);
          this.leftShoulder.rotation.set(-1.6 + p * 1.9, -0.5, 0.55);
          this.leftElbow.rotation.set(-0.5, 0, 0);
        }
      } else {
        const step = state.comboStep % 4;
        if (state.weapon === 'fists') {
          // Rapid alternating palm strikes + spinning kick on step 3
          if (step === 0 || step === 2) {
            this.torso.rotation.y = -0.7 + ease * 1.4;
            this.rightShoulder.rotation.set(-1.55 * ease - 0.3, 0, -0.1);
            this.rightElbow.rotation.set(-0.15, 0, 0);
          } else if (step === 1) {
            this.torso.rotation.y = 0.7 - ease * 1.4;
            this.leftShoulder.rotation.set(-1.55 * ease - 0.3, 0, 0.1);
            this.leftElbow.rotation.set(-0.15, 0, 0);
          } else {
            this.torso.rotation.y = p * Math.PI * 2;
            this.rightHip.rotation.x = -1.4 * swing;
            this.rightKnee.rotation.x = 0.15;
          }
        } else if (state.weapon === 'dual_sabers') {
          if (step === 0) {
            this.torso.rotation.y = -0.9 + p * 2.1;
            this.rightShoulder.rotation.set(-1.4, -0.8 + p * 2.0, -0.4);
          } else if (step === 1) {
            this.torso.rotation.y = 0.9 - p * 2.1;
            this.leftShoulder.rotation.set(-1.4, 0.8 - p * 2.0, 0.4);
          } else if (step === 2) {
            // Twin scissor cross slash
            this.torso.rotation.x = 0.25 * swing;
            this.rightShoulder.rotation.set(-1.6, 1.0 - p * 2.2, -0.5);
            this.leftShoulder.rotation.set(-1.6, -1.0 + p * 2.2, 0.5);
          } else {
            this.torso.rotation.y = p * Math.PI * 2;
            this.rightShoulder.rotation.set(-1.45, 0, -1.2);
            this.leftShoulder.rotation.set(-1.45, 0, 1.2);
          }
        } else if (state.weapon === 'spear') {
          if (step === 0 || step === 2) {
            // Forward piercing lunge
            this.torso.rotation.y = -0.45 + ease * 0.65;
            this.torso.rotation.x = 0.24 * swing;
            this.rightShoulder.rotation.set(-1.55, 0.1, -0.15);
            this.rightElbow.rotation.set(-0.15, 0, 0);
          } else if (step === 1) {
            // Wide horizontal sweep
            this.torso.rotation.y = -1.2 + p * 2.6;
            this.rightShoulder.rotation.set(-1.35, -0.6 + p * 1.8, -0.6);
          } else {
            // 360 dragon-whirlwind spin
            this.torso.rotation.y = p * Math.PI * 2;
            this.rightShoulder.rotation.set(-1.4, 0, -0.95);
          }
        } else {
          // Sword & Staff flowing 4-stage arc combos
          if (step === 0) {
            this.torso.rotation.y = -0.95 + p * 2.2;
            this.rightShoulder.rotation.set(-1.5, -0.9 + p * 2.2, -0.4);
            this.rightElbow.rotation.set(-0.2, 0, 0);
          } else if (step === 1) {
            this.torso.rotation.y = 0.95 - p * 2.2;
            this.rightShoulder.rotation.set(-1.3, 1.1 - p * 2.3, -0.2);
            this.rightElbow.rotation.set(-0.2, 0, 0);
          } else if (step === 2) {
            this.torso.rotation.x = 0.22 * swing;
            this.rightShoulder.rotation.set(-2.2 + p * 2.5, 0.1, -0.2);
            this.rightElbow.rotation.set(-0.15, 0, 0);
          } else {
            this.torso.rotation.y = p * Math.PI * 2;
            this.rightShoulder.rotation.set(-1.55, 0.2, -0.85);
            this.rightElbow.rotation.set(-0.1, 0, 0);
          }
        }
      }
    }

    // Hit recoil stagger
    if (state.hitRecoil > 0) {
      this.torso.rotation.x -= state.hitRecoil * 0.45;
      this.head.rotation.x -= state.hitRecoil * 0.35;
    }
  }
}
