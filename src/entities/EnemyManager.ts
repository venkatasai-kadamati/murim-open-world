import * as THREE from 'three';
import { CharacterPreset, WeaponId } from '../types';
import { CharacterRig } from './CharacterRig';
import { getWalkableHeight } from '../world/TerrainHeight';
import { CombatVFX } from '../combat/CombatVFX';

export interface EnemyUnit {
  id: string;
  name: string;
  subtitle: string;
  isBoss: boolean;
  sect: 'blood_iron' | 'azure_cloud' | 'bandit';
  rig: CharacterRig;
  weapon: WeaponId;
  pos: THREE.Vector3;
  homePos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  posture: number;
  maxPosture: number;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'stagger' | 'dead';
  stateTimer: number;
  attackCooldown: number;
  hitThisSwing: boolean;
  hitRecoil: number;
  attackRange: number;
  aggroRange: number;
  moveSpeed: number;
  damage: number;
  hpBarBg?: THREE.Mesh;
  hpBarFill?: THREE.Mesh;
  windupRing?: THREE.Mesh;
}

const SECT_PRESETS: Record<'blood_iron' | 'azure_cloud' | 'bandit' | 'boss' | 'elder', CharacterPreset> = {
  blood_iron: {
    id: 'tie_cang',
    name: 'Blood-Iron Enforcer',
    title: 'Rival Sect',
    sect: 'Blood-Iron Pavilion',
    description: '',
    primaryColor: 0x3b1817,
    secondaryColor: 0x1d1c1e,
    trimColor: 0xc24933,
    skinColor: 0xd4a988,
    hairColor: 0x121215,
    maxHp: 95,
    maxStamina: 100,
    moveSpeed: 4.9,
    qiGainMult: 1,
    damageMult: 1,
    shoulderScale: 1.05,
  },
  azure_cloud: {
    id: 'lin_xuan',
    name: 'Azure-Cloud Disciple',
    title: 'Temple Guardian',
    sect: 'Azure Cloud Orthodoxy',
    description: '',
    primaryColor: 0x20476e,
    secondaryColor: 0xded9cd,
    trimColor: 0xd6b05c,
    skinColor: 0xddb694,
    hairColor: 0x16171b,
    maxHp: 110,
    maxStamina: 100,
    moveSpeed: 5.2,
    qiGainMult: 1,
    damageMult: 1,
    shoulderScale: 1.0,
  },
  bandit: {
    id: 'su_ling',
    name: 'Bamboo Rogue',
    title: 'Jianghu Outlaw',
    sect: 'Unaligned',
    description: '',
    primaryColor: 0x363b2d,
    secondaryColor: 0x514635,
    trimColor: 0x9b8252,
    skinColor: 0xcfa482,
    hairColor: 0x1b1918,
    maxHp: 85,
    maxStamina: 100,
    moveSpeed: 5.4,
    qiGainMult: 1,
    damageMult: 1,
    shoulderScale: 0.98,
  },
  boss: {
    id: 'tie_cang',
    name: 'IRON-FANG PATRIARCH',
    title: 'Blood-Iron Pavilion Master',
    sect: 'Blood-Iron Pavilion',
    description: '',
    primaryColor: 0x211414,
    secondaryColor: 0x7c1b18,
    trimColor: 0xe6a84c,
    skinColor: 0xc99c7b,
    hairColor: 0xd9d9dc,
    maxHp: 540,
    maxStamina: 150,
    moveSpeed: 5.6,
    qiGainMult: 1,
    damageMult: 1.5,
    shoulderScale: 1.24,
  },
  elder: {
    id: 'lin_xuan',
    name: 'Elder Shen',
    title: 'Qinghe Chronicler',
    sect: 'Qinghe Town',
    description: '',
    primaryColor: 0x454e49,
    secondaryColor: 0xdfd8c7,
    trimColor: 0xb99a52,
    skinColor: 0xdab492,
    hairColor: 0xe3e3e6,
    maxHp: 999,
    maxStamina: 100,
    moveSpeed: 0,
    qiGainMult: 1,
    damageMult: 0,
    shoulderScale: 0.95,
  },
};

export interface EnemyHitEvent {
  enemy: EnemyUnit;
  damage: number;
  heavy: boolean;
}

export class EnemyManager {
  public enemies: EnemyUnit[] = [];
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.spawnWorldEnemies();
  }

  public reset(): void {
    for (const e of this.enemies) {
      const preset = e.isBoss ? SECT_PRESETS.boss : SECT_PRESETS[e.sect];
      e.pos.copy(e.homePos);
      e.hp = e.maxHp;
      e.posture = 0;
      e.state = 'idle';
      e.stateTimer = 0;
      e.attackCooldown = 0.6 + Math.random() * 0.6;
      e.hitThisSwing = false;
      e.hitRecoil = 0;
      e.attackRange = e.isBoss ? 4.4 : 2.9;
      e.moveSpeed = preset.moveSpeed;
      e.damage = e.isBoss ? 26 : 14;
      e.rig.root.visible = true;
      e.rig.root.position.copy(e.homePos);
      e.rig.root.rotation.set(0, e.yaw, 0);
      if (e.hpBarBg) e.hpBarBg.visible = false;
      if (e.hpBarFill) {
        e.hpBarFill.visible = false;
        e.hpBarFill.scale.x = 1;
      }
      if (e.windupRing) e.windupRing.visible = false;
    }
  }

  private spawnWorldEnemies(): void {
    const spawns: {
      name: string;
      subtitle: string;
      sect: 'blood_iron' | 'azure_cloud' | 'bandit';
      weapon: WeaponId;
      x: number;
      z: number;
      isBoss?: boolean;
    }[] = [
      // Qinghe outskirts / Leitai sparring challengers
      { name: 'Wandering Duelist', subtitle: 'Leitai Challenger', sect: 'bandit', weapon: 'sword', x: -18, z: 58 },
      { name: 'Riverbank Scout', subtitle: 'Blood-Iron Vanguard', sect: 'blood_iron', weapon: 'dual_sabers', x: 54, z: 18 },

      // Road to Jade-Mist Temple & Temple Guardians
      { name: 'Mountain Patrol', subtitle: 'Azure-Cloud Disciple', sect: 'azure_cloud', weapon: 'spear', x: -135, z: -115 },
      { name: 'Temple Sword-Guard', subtitle: 'Azure-Cloud Orthodoxy', sect: 'azure_cloud', weapon: 'sword', x: -195, z: -196 },
      { name: 'Hall Senior Disciple', subtitle: 'Azure-Cloud Orthodoxy', sect: 'azure_cloud', weapon: 'staff', x: -226, z: -214 },

      // Whispering Bamboo Sea Rogues
      { name: 'Bamboo Shadow', subtitle: 'Jianghu Outlaw', sect: 'bandit', weapon: 'dual_sabers', x: -140, z: 155 },
      { name: 'Mist Palm Rogue', subtitle: 'Jianghu Outlaw', sect: 'bandit', weapon: 'fists', x: -212, z: 222 },
      { name: 'Shrine Trespasser', subtitle: 'Blood-Iron Scout', sect: 'blood_iron', weapon: 'spear', x: -240, z: 248 },

      // Crimson Gorge & Iron-Blood Fortress Garrison
      { name: 'Gorge Sentinel', subtitle: 'Blood-Iron Pavilion', sect: 'blood_iron', weapon: 'spear', x: 145, z: -98 },
      { name: 'Gatehouse Enforcer', subtitle: 'Blood-Iron Pavilion', sect: 'blood_iron', weapon: 'dual_sabers', x: 215, z: -178 },
      { name: 'Iron-Fist Warden', subtitle: 'Blood-Iron Pavilion', sect: 'blood_iron', weapon: 'fists', x: 236, z: -202 },

      // THE BOSS: Iron-Fang Patriarch inside Iron-Blood Fortress Courtyard
      {
        name: 'IRON-FANG PATRIARCH',
        subtitle: 'Blood-Iron Pavilion Master',
        sect: 'blood_iron',
        weapon: 'spear',
        x: 262,
        z: -228,
        isBoss: true,
      },
    ];

    const bgMat = new THREE.MeshBasicMaterial({ color: 0x111114, side: THREE.DoubleSide });
    const ringGeo = new THREE.RingGeometry(0.6, 0.95, 24);
    ringGeo.rotateX(-Math.PI / 2);

    spawns.forEach((s, idx) => {
      const preset = s.isBoss ? SECT_PRESETS.boss : SECT_PRESETS[s.sect];
      const rig = new CharacterRig(preset, s.isBoss ? 1.32 : 1.0);
      rig.equipWeapon(s.weapon);
      const y = getWalkableHeight(s.x, s.z);
      const pos = new THREE.Vector3(s.x, y, s.z);
      rig.root.position.copy(pos);
      this.scene.add(rig.root);

      // Overhead health bar for non-boss enemies
      let hpBarBg: THREE.Mesh | undefined;
      let hpBarFill: THREE.Mesh | undefined;
      if (!s.isBoss) {
        hpBarBg = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.12), bgMat);
        hpBarBg.position.set(0, 2.35, 0);
        rig.root.add(hpBarBg);

        const fillMat = new THREE.MeshBasicMaterial({
          color: s.sect === 'azure_cloud' ? 0x4b9de0 : 0xd64336,
          side: THREE.DoubleSide,
        });
        hpBarFill = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.08), fillMat);
        hpBarFill.position.set(0, 2.35, 0.01);
        rig.root.add(hpBarFill);
      }

      // Telegraph windup ring at enemy feet
      const windupRing = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xff492e,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      windupRing.position.y = 0.12;
      rig.root.add(windupRing);

      this.enemies.push({
        id: `enemy_${idx}`,
        name: s.name,
        subtitle: s.subtitle,
        isBoss: Boolean(s.isBoss),
        sect: s.sect,
        rig,
        weapon: s.weapon,
        pos,
        homePos: pos.clone(),
        yaw: Math.random() * Math.PI * 2,
        hp: preset.maxHp,
        maxHp: preset.maxHp,
        posture: 0,
        maxPosture: s.isBoss ? 180 : 75,
        state: 'idle',
        stateTimer: 0,
        attackCooldown: 0.6 + Math.random() * 0.6,
        hitThisSwing: false,
        hitRecoil: 0,
        attackRange: s.isBoss ? 4.4 : 2.9,
        aggroRange: s.isBoss ? 34 : 20,
        moveSpeed: preset.moveSpeed,
        damage: s.isBoss ? 26 : 14,
        hpBarBg,
        hpBarFill,
        windupRing,
      });
    });
  }

  public damageEnemy(
    e: EnemyUnit,
    damage: number,
    postureDamage: number,
    knockDir: THREE.Vector3,
    vfx: CombatVFX
  ): { killed: boolean; postureBroken: boolean } {
    if (e.state === 'dead') return { killed: false, postureBroken: false };

    const mult = e.state === 'stagger' ? 1.45 : 1.0;
    const prevRatio = e.hp / e.maxHp;
    e.hp = Math.max(0, e.hp - damage * mult);
    e.posture = Math.min(e.maxPosture, e.posture + postureDamage);
    e.hitRecoil = 1.0;

    // Iron-Fang Patriarch Phase 2 Ignition (below 50% HP): Crimson Blood-Qi eruption!
    if (e.isBoss && prevRatio >= 0.5 && e.hp > 0 && e.hp / e.maxHp < 0.5) {
      e.damage = Math.round(e.damage * 1.3);
      e.moveSpeed = e.moveSpeed * 1.18;
      e.attackRange = 5.4;
      vfx.spawnShockwave(e.pos, 0xff2b1f, 9.5);
      vfx.spawnSparks(new THREE.Vector3(e.pos.x, e.pos.y + 1.5, e.pos.z), 0xff3b2f, 44, 11);
    }

    // Slight knockback
    const kb = e.isBoss ? 0.35 : 0.85;
    e.pos.x += knockDir.x * kb;
    e.pos.z += knockDir.z * kb;
    e.pos.y = getWalkableHeight(e.pos.x, e.pos.z);

    let postureBroken = false;
    if (e.posture >= e.maxPosture && e.state !== 'stagger') {
      e.state = 'stagger';
      e.stateTimer = e.isBoss ? 2.6 : 2.0;
      e.posture = 0;
      postureBroken = true;
      vfx.spawnShockwave(e.pos, 0xffe48f, e.isBoss ? 5.5 : 3.5);
    }

    if (e.hp <= 0) {
      e.state = 'dead';
      e.stateTimer = 0;
      if (e.hpBarBg) e.hpBarBg.visible = false;
      if (e.hpBarFill) e.hpBarFill.visible = false;
      vfx.spawnSparks(new THREE.Vector3(e.pos.x, e.pos.y + 1.2, e.pos.z), 0xffc86b, 34, 9);
      return { killed: true, postureBroken };
    }

    return { killed: false, postureBroken };
  }

  public getActiveBoss(playerPos: THREE.Vector3): EnemyUnit | null {
    for (const e of this.enemies) {
      if (e.isBoss && e.state !== 'dead' && e.pos.distanceTo(playerPos) < 48) {
        return e;
      }
    }
    return null;
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    vfx: CombatVFX,
    onHitPlayer: (ev: EnemyHitEvent) => void
  ): void {
    for (const e of this.enemies) {
      e.hitRecoil = Math.max(0, e.hitRecoil - dt * 3.8);
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      if (e.state === 'dead') {
        e.stateTimer += dt;
        e.rig.root.rotation.x = Math.min(Math.PI * 0.48, e.stateTimer * 2.8);
        e.rig.root.position.y = e.pos.y + 0.15;
        if (e.windupRing) (e.windupRing.material as THREE.MeshBasicMaterial).opacity = 0;
        continue;
      }

      const distToPlayer = e.pos.distanceTo(playerPos);
      const distToHome = e.pos.distanceTo(e.homePos);
      let moveNorm = 0;

      if (e.state === 'stagger') {
        e.stateTimer -= dt;
        if (e.windupRing) (e.windupRing.material as THREE.MeshBasicMaterial).opacity = 0;
        if (e.stateTimer <= 0) {
          e.state = 'chase';
        }
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        const targetYaw = Math.atan2(playerPos.x - e.pos.x, playerPos.z - e.pos.z);
        e.yaw = targetYaw;
        if (e.windupRing) {
          const mat = e.windupRing.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.72;
          const pulse = 1.1 + Math.sin(elapsed * 24) * 0.18;
          e.windupRing.scale.set(pulse, 1, pulse);
        }
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = e.isBoss ? 0.56 : 0.46;
          e.hitThisSwing = false;
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.windupRing) (e.windupRing.material as THREE.MeshBasicMaterial).opacity = 0;

        // Forward lunge during swing
        if (e.stateTimer > 0.22) {
          e.pos.x += Math.sin(e.yaw) * e.moveSpeed * 1.15 * dt;
          e.pos.z += Math.cos(e.yaw) * e.moveSpeed * 1.15 * dt;
          e.pos.y = getWalkableHeight(e.pos.x, e.pos.z);
        }

        // Hit frame check
        if (!e.hitThisSwing && e.stateTimer <= 0.26) {
          e.hitThisSwing = true;
          if (distToPlayer <= e.attackRange + 0.9) {
            onHitPlayer({ enemy: e, damage: e.damage, heavy: e.isBoss });
          }
          if (e.isBoss) {
            vfx.spawnShockwave(e.pos, 0xff5a36, 4.8);
          }
        }

        if (e.stateTimer <= 0) {
          e.state = 'chase';
          e.attackCooldown = e.isBoss ? 1.15 : 1.55;
        }
      } else {
        if (e.windupRing) (e.windupRing.material as THREE.MeshBasicMaterial).opacity = 0;
        // Posture slowly recovers when not staggered
        e.posture = Math.max(0, e.posture - dt * 5);

        if (distToPlayer < e.aggroRange && distToHome < 65) {
          e.state = 'chase';
          const dx = playerPos.x - e.pos.x;
          const dz = playerPos.z - e.pos.z;
          e.yaw = Math.atan2(dx, dz);

          if (distToPlayer > e.attackRange * 0.86) {
            const step = e.moveSpeed * dt;
            e.pos.x += (dx / distToPlayer) * step;
            e.pos.z += (dz / distToPlayer) * step;
            e.pos.y = getWalkableHeight(e.pos.x, e.pos.z);
            moveNorm = 0.85;
          } else if (e.attackCooldown <= 0) {
            e.state = 'windup';
            e.stateTimer = e.isBoss ? 0.58 : 0.52;
          }
        } else {
          e.state = 'idle';
          if (distToHome > 2.5) {
            const dx = e.homePos.x - e.pos.x;
            const dz = e.homePos.z - e.pos.z;
            const d = Math.hypot(dx, dz);
            e.yaw = Math.atan2(dx, dz);
            e.pos.x += (dx / d) * e.moveSpeed * 0.5 * dt;
            e.pos.z += (dz / d) * e.moveSpeed * 0.5 * dt;
            e.pos.y = getWalkableHeight(e.pos.x, e.pos.z);
            moveNorm = 0.4;
          }
        }
      }

      e.rig.root.position.copy(e.pos);
      e.rig.root.rotation.y = e.yaw;

      const isAttacking = e.state === 'attack';
      const atkProg = isAttacking ? 1 - e.stateTimer / (e.isBoss ? 0.56 : 0.46) : 0;
      e.rig.updateAnimation(elapsed + e.homePos.x * 0.1, {
        speed: moveNorm,
        sprinting: false,
        airborne: false,
        dodging: false,
        deflecting: e.state === 'windup',
        attackType: isAttacking ? (e.isBoss ? 'heavy' : 'light') : 'none',
        comboStep: Math.floor(elapsed) % 4,
        attackProgress: atkProg,
        hitRecoil: e.state === 'stagger' ? 0.85 : e.hitRecoil,
        weapon: e.weapon,
      });

      // Billboard overhead HP bar toward camera
      if (e.hpBarBg && e.hpBarFill) {
        const show = distToPlayer < 26 && e.hp < e.maxHp;
        e.hpBarBg.visible = show;
        e.hpBarFill.visible = show;
        if (show) {
          e.hpBarBg.lookAt(cameraPos);
          e.hpBarFill.lookAt(cameraPos);
          const ratio = Math.max(0.01, e.hp / e.maxHp);
          e.hpBarFill.scale.x = ratio;
          e.hpBarFill.position.x = -(1 - ratio) * 0.57;
        }
      }
    }
  }
}
