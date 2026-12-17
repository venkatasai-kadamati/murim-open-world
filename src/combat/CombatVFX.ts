import * as THREE from 'three';
import { getTextureLibrary } from '../textures/ProceduralTextures';

interface SparkBurst {
  points: THREE.Points;
  velocities: Float32Array;
  age: number;
  maxAge: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface GhostImage {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

export class CombatVFX {
  private scene: THREE.Scene;
  private sparks: SparkBurst[] = [];
  private rings: ShockwaveRing[] = [];
  private ghosts: GhostImage[] = [];

  // Dynamic ribbon mesh for weapon swing trails
  private readonly trailSegments = 14;
  private trailHistoryTip: THREE.Vector3[] = [];
  private trailHistoryBase: THREE.Vector3[] = [];
  private trailGeo: THREE.BufferGeometry;
  private trailMat: THREE.MeshBasicMaterial;
  private trailMesh: THREE.Mesh;
  private trailActive = false;

  private shockwaveTex: THREE.CanvasTexture;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // Soft glowing radial Qi energy wave texture
    const sc = document.createElement('canvas');
    sc.width = sc.height = 256;
    const sctx = sc.getContext('2d')!;
    const grad = sctx.createRadialGradient(128, 128, 42, 128, 128, 124);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    grad.addColorStop(0.76, 'rgba(255,255,255,0.92)');
    grad.addColorStop(0.88, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 256, 256);
    this.shockwaveTex = new THREE.CanvasTexture(sc);

    // Build ribbon buffer geometry (2 verts per segment)
    const vertCount = this.trailSegments * 2;
    const positions = new Float32Array(vertCount * 3);
    const indices: number[] = [];
    for (let i = 0; i < this.trailSegments - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.trailGeo.setIndex(indices);

    // Calligraphy ink-and-gold Qi slash ribbon texture (razor core + smoky ink/gold feathering)
    const tc = document.createElement('canvas');
    tc.width = 256;
    tc.height = 64;
    const tctx = tc.getContext('2d')!;
    const tGrad = tctx.createLinearGradient(0, 0, 256, 0);
    tGrad.addColorStop(0.0, 'rgba(255,255,255,0.96)');
    tGrad.addColorStop(0.35, 'rgba(255,235,175,0.68)');
    tGrad.addColorStop(0.75, 'rgba(255,190,105,0.22)');
    tGrad.addColorStop(1.0, 'rgba(255,160,80,0.0)');
    tctx.fillStyle = tGrad;
    tctx.fillRect(0, 0, 256, 64);
    tctx.globalCompositeOperation = 'destination-in';
    const vGrad = tctx.createLinearGradient(0, 0, 0, 64);
    vGrad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    vGrad.addColorStop(0.18, 'rgba(255,255,255,1.0)');
    vGrad.addColorStop(0.65, 'rgba(255,255,255,0.55)');
    vGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    tctx.fillStyle = vGrad;
    tctx.fillRect(0, 0, 256, 64);
    const trailTex = new THREE.CanvasTexture(tc);

    const uvs = new Float32Array(vertCount * 2);
    for (let i = 0; i < this.trailSegments; i++) {
      const u = i / (this.trailSegments - 1);
      uvs[i * 4 + 0] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;
    }
    this.trailGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

    this.trailMat = new THREE.MeshBasicMaterial({
      map: trailTex,
      color: 0x8be2ff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.trailMesh = new THREE.Mesh(this.trailGeo, this.trailMat);
    this.trailMesh.frustumCulled = false;
    scene.add(this.trailMesh);
  }

  public clearTrail(): void {
    this.trailHistoryTip.length = 0;
    this.trailHistoryBase.length = 0;
    this.trailMat.opacity = 0;
    this.trailMesh.visible = false;
  }

  public pushWeaponTrail(tip: THREE.Vector3, base: THREE.Vector3, colorHex: number, active: boolean): void {
    this.trailActive = active;
    if (active) {
      this.trailMat.color.setHex(colorHex);
      this.trailMat.opacity = 0.28;
      // Keep trail narrow toward the blade edge so it reads as a delicate Qi arc, never a flat slab
      const innerEdge = base.clone().lerp(tip, 0.58);
      this.trailHistoryTip.unshift(tip.clone());
      this.trailHistoryBase.unshift(innerEdge);
      if (this.trailHistoryTip.length > this.trailSegments) {
        this.trailHistoryTip.pop();
        this.trailHistoryBase.pop();
      }
    } else {
      this.trailMat.opacity = Math.max(0, this.trailMat.opacity - 0.14);
      if (this.trailMat.opacity <= 0.01) {
        this.trailHistoryTip.length = 0;
        this.trailHistoryBase.length = 0;
      }
    }

    if (this.trailHistoryTip.length < 2) {
      this.trailMesh.visible = false;
      return;
    }

    this.trailMesh.visible = true;
    const pos = this.trailGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.trailSegments; i++) {
      const idx = Math.min(i, this.trailHistoryTip.length - 1);
      const t = this.trailHistoryTip[idx];
      const b = this.trailHistoryBase[idx];
      pos.setXYZ(i * 2, t.x, t.y, t.z);
      pos.setXYZ(i * 2 + 1, b.x, b.y, b.z);
    }
    pos.needsUpdate = true;
  }

  public spawnSparks(origin: THREE.Vector3, colorHex: number, count = 24, speed = 7.5): void {
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = origin.x;
      positions[i * 3 + 1] = origin.y;
      positions[i * 3 + 2] = origin.z;

      const theta = Math.random() * Math.PI * 2;
      const up = 0.25 + Math.random() * 0.9;
      const spd = speed * (0.45 + Math.random() * 0.85);
      velocities[i * 3] = Math.cos(theta) * spd;
      velocities[i * 3 + 1] = up * spd;
      velocities[i * 3 + 2] = Math.sin(theta) * spd;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: colorHex === 0xff5842 ? 0xffd28a : colorHex,
      map: getTextureLibrary().fireSprite,
      size: 0.14,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.sparks.push({ points, velocities, age: 0, maxAge: 0.42 });
  }

  public spawnShockwave(origin: THREE.Vector3, colorHex: number, maxScale = 6.5): void {
    const geo = new THREE.PlaneGeometry(2.4, 2.4);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: this.shockwaveTex,
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(origin.x, origin.y + 0.22, origin.z);
    this.scene.add(mesh);
    this.rings.push({ mesh, age: 0, maxAge: 0.45, maxScale });
  }

  public spawnDodgeGhost(pos: THREE.Vector3, yaw: number): void {
    const geo = new THREE.CapsuleGeometry(0.32, 1.05, 4, 8);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe396,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, pos.y + 0.95, pos.z);
    mesh.rotation.y = yaw;
    this.scene.add(mesh);
    this.ghosts.push({ mesh, age: 0, maxAge: 0.42 });
  }

  public update(dt: number): void {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.scene.remove(s.points);
        s.points.geometry.dispose();
        (s.points.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
        continue;
      }
      const pos = s.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let j = 0; j < pos.count; j++) {
        s.velocities[j * 3 + 1] -= 16 * dt;
        pos.setXYZ(
          j,
          pos.getX(j) + s.velocities[j * 3] * dt,
          pos.getY(j) + s.velocities[j * 3 + 1] * dt,
          pos.getZ(j) + s.velocities[j * 3 + 2] * dt
        );
      }
      pos.needsUpdate = true;
      (s.points.material as THREE.PointsMaterial).opacity = 1 - s.age / s.maxAge;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.maxAge;
      const s = 0.6 + t * r.maxScale;
      r.mesh.scale.set(s, 1, s);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
    }

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.age += dt;
      if (g.age >= g.maxAge) {
        this.scene.remove(g.mesh);
        g.mesh.geometry.dispose();
        (g.mesh.material as THREE.Material).dispose();
        this.ghosts.splice(i, 1);
        continue;
      }
      (g.mesh.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - g.age / g.maxAge);
    }
  }
}
