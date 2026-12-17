import * as THREE from 'three';
import { getTerrainHeight } from './TerrainHeight';
import { getLoadedAssets } from '../assets/AssetLibrary';

export interface DestructibleProp {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  broken: boolean;
  kind: 'jar' | 'crate';
}

interface ShardParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

export class DestructiblePropsManager {
  private props: DestructibleProp[] = [];
  private shards: ShardParticle[] = [];
  private scene: THREE.Scene;
  private shardGeo = new THREE.TetrahedronGeometry(0.14, 0);
  private jarShardMat = new THREE.MeshStandardMaterial({ color: 0x7c4a32, roughness: 0.78 });
  private crateShardMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.82 });

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    const assets = getLoadedAssets();
    // Sculpted glazed stoneware wine jar (Jiuweng) via LatheGeometry with PBR ceramic texture
    const jarGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.24, 0.02),
        new THREE.Vector2(0.36, 0.28),
        new THREE.Vector2(0.34, 0.56),
        new THREE.Vector2(0.18, 0.72),
        new THREE.Vector2(0.22, 0.78),
      ],
      18
    );
    const jarMat = new THREE.MeshStandardMaterial({
      color: 0x6a3c28,
      map: assets?.pbr.plaster.map ?? null,
      normalMap: assets?.pbr.plaster.normalMap ?? null,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.36,
      metalness: 0.14,
    });
    const crateGeo = new THREE.BoxGeometry(0.76, 0.72, 0.76);
    const crateMat = new THREE.MeshStandardMaterial({
      color: 0x8a6b4e,
      map: assets?.pbr.wood.map ?? null,
      normalMap: assets?.pbr.wood.normalMap ?? null,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: assets?.pbr.wood.roughnessMap ?? null,
      roughness: 0.84,
      metalness: 0.08,
    });

    const placements: { x: number; z: number; kind: 'jar' | 'crate'; yOverride?: number }[] = [
      // Qinghe River Town teahouse & market square
      { x: -20.5, z: 20.5, kind: 'jar' },
      { x: -21.4, z: 21.6, kind: 'jar' },
      { x: -20.2, z: 22.4, kind: 'crate' },
      { x: -8.5, z: 28.5, kind: 'jar' },
      { x: -7.6, z: 29.3, kind: 'crate' },
      { x: -12.5, z: 16.5, kind: 'jar' },
      // Jade-Mist Mountain Temple courtyard
      { x: -229, z: -215, kind: 'jar', yOverride: 56.1 },
      { x: -230, z: -213.8, kind: 'jar', yOverride: 56.1 },
      { x: -211, z: -216, kind: 'crate', yOverride: 56.1 },
      // Iron-Blood Fortress war courtyard
      { x: 247, z: -216, kind: 'crate', yOverride: 42.1 },
      { x: 248.2, z: -214.8, kind: 'jar', yOverride: 42.1 },
      { x: 264, z: -218, kind: 'jar', yOverride: 42.1 },
      { x: 265, z: -216.8, kind: 'crate', yOverride: 42.1 },
      // Whispering Bamboo Sea ruined shrine
      { x: -165, z: 217, kind: 'jar' },
      { x: -164, z: 218.2, kind: 'jar' },
    ];

    for (const p of placements) {
      const y = p.yOverride ?? getTerrainHeight(p.x, p.z);
      const mesh = new THREE.Mesh(p.kind === 'jar' ? jarGeo : crateGeo, p.kind === 'jar' ? jarMat : crateMat);
      mesh.position.set(p.x, y + (p.kind === 'crate' ? 0.36 : 0), p.z);
      mesh.rotation.y = (p.x * 0.7 + p.z * 0.3) % (Math.PI * 2);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.props.push({
        mesh,
        pos: new THREE.Vector3(p.x, y + 0.4, p.z),
        broken: false,
        kind: p.kind,
      });
    }
  }

  /** Checks if an attack hits any unbroken prop; returns positions of shattered props. */
  public checkHit(origin: THREE.Vector3, radius: number): THREE.Vector3[] {
    const shattered: THREE.Vector3[] = [];
    for (const p of this.props) {
      if (p.broken) continue;
      if (p.pos.distanceTo(origin) <= radius + 0.65) {
        p.broken = true;
        p.mesh.visible = false;
        this.spawnShards(p.pos, p.kind);
        shattered.push(p.pos.clone());
      }
    }
    return shattered;
  }

  private spawnShards(origin: THREE.Vector3, kind: 'jar' | 'crate'): void {
    const mat = kind === 'jar' ? this.jarShardMat : this.crateShardMat;
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(this.shardGeo, mat);
      m.position.copy(origin);
      this.scene.add(m);
      const ang = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 2.4 + Math.random() * 2.8;
      this.shards.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 2.8 + Math.random() * 2.6, Math.sin(ang) * spd),
        rotVel: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
        life: 0.75 + Math.random() * 0.25,
      });
    }
  }

  public reset(): void {
    for (const p of this.props) {
      p.broken = false;
      p.mesh.visible = true;
    }
    for (const s of this.shards) {
      this.scene.remove(s.mesh);
    }
    this.shards.length = 0;
  }

  public update(dt: number): void {
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.shards.splice(i, 1);
        continue;
      }
      s.vel.y -= 13.5 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += s.rotVel.x * dt;
      s.mesh.rotation.y += s.rotVel.y * dt;
      s.mesh.scale.setScalar(Math.min(1, s.life * 2.0));
    }
  }
}
