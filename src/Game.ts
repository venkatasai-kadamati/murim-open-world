import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import {
  CHARACTER_PRESETS,
  CharacterId,
  CharacterPreset,
  Interactable,
  WEAPON_SPECS,
  WeaponId,
} from './types';
import { getWalkableHeight, WATER_Y, WORLD_HALF } from './world/TerrainHeight';
import { createWorldEnvironment, TimePreset, WorldEnvironmentHandle } from './world/WorldEnvironment';
import { createWorldFoliage, WorldFoliageHandle } from './world/WorldFoliage';
import { createWorldLandmarks, WorldLandmarksHandle } from './world/WorldLandmarks';
import { createWorldWildlife, WorldWildlifeHandle } from './world/WorldWildlife';
import { DestructiblePropsManager } from './world/DestructibleProps';
import { CharacterRig } from './entities/CharacterRig';
import { EnemyManager, EnemyUnit } from './entities/EnemyManager';
import { CombatVFX } from './combat/CombatVFX';
import { cycleWeapon, InputManager } from './engine/InputManager';
import { SoundEngine } from './engine/SoundEngine';
import { HudController } from './ui/HudController';

export class MurimGame {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;

  private env: WorldEnvironmentHandle;
  private foliage: WorldFoliageHandle;
  private landmarks: WorldLandmarksHandle;
  private wildlife: WorldWildlifeHandle;
  private destructibles: DestructiblePropsManager;
  private enemyManager: EnemyManager;
  private vfx: CombatVFX;
  private input: InputManager;
  private sound: SoundEngine;
  private hud: HudController;

  private mode: 'title' | 'playing' | 'dead' = 'title';
  private preset: CharacterPreset = CHARACTER_PRESETS[0];
  private playerRig: CharacterRig;
  private friendlyNpcs: { rig: CharacterRig; weapon: WeaponId; phase: number }[] = [];
  private activeWeapon: WeaponId = 'sword';

  // Player Physics & Combat State
  private playerPos = new THREE.Vector3(-12, 4, 24);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0.45;
  private grounded = true;
  private jumpCount = 0;

  private hp = 120;
  private maxHp = 120;
  private stamina = 110;
  private maxStamina = 110;
  private qi = 100; // 0..300 (3 pips)

  private dodgeTimer = 0;
  private dodgeDir = new THREE.Vector3();
  private dodgeCooldown = 0;

  private attackType: 'none' | 'light' | 'heavy' = 'none';
  private attackTimer = 0;
  private attackDuration = 0.35;
  private attackHitTime = 0.14;
  private attackHitDone = false;
  private comboStep = 0;
  private comboResetTimer = 0;
  private deflectWindowTimer = 0;
  private hitRecoil = 0;

  // Camera & Juice
  private camYaw = 2.65;
  private camPitch = 0.24;
  private camDist = 6.2;
  private camShake = 0;
  private hitstopTimer = 0;
  private timeScale = 1.0;
  private timeScaleTimer = 0;
  private lockTarget: EnemyUnit | null = null;

  // Dialogue state
  private activeDialogue: { speaker: string; lines: string[]; idx: number } | null = null;

  // Frame loop timing
  private lastTime = performance.now();
  private elapsed = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private timePresets: TimePreset[] = ['golden', 'mist', 'dusk', 'rain'];
  private timePresetIdx = 0;
  private shrineIdx = 0;
  private readonly shrines = [
    { name: 'QINGHE RIVER TOWN', x: -12, z: 24, yaw: 0.45 },
    { name: 'JADE-MIST MOUNTAIN TEMPLE', x: -220, z: -206, yaw: 3.14 },
    { name: 'IRON-BLOOD FORTRESS', x: 252, z: -210, yaw: 2.85 },
    { name: 'WHISPERING BAMBOO SEA', x: -168, z: 214, yaw: 0.9 },
  ];

  private tmpTip = new THREE.Vector3();
  private tmpBase = new THREE.Vector3();

  constructor(existingRenderer?: THREE.WebGLRenderer) {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;

    this.renderer =
      existingRenderer ??
      new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.45, 1150);

    // Post-processing: RenderPass + Bloom + Filmic Wukong Split-Tone & Crevice Contrast + Output (60 FPS on T4!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    const bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.28, // subtle cinematic glow on sunlight, lanterns & Qi
      0.52,
      0.86
    );
    this.composer.addPass(bloom);

    // Custom Black Myth: Wukong cinematic filmic split-tone + micro-contrast + optical vignette
    const filmicGradeShader = {
      uniforms: {
        tDiffuse: { value: null },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        varying vec2 vUv;
        void main() {
          vec4 texel = texture2D(tDiffuse, vUv);
          vec3 col = texel.rgb;
          // Filmic S-curve contrast boost
          col = mix(col, col * col * (3.0 - 2.0 * clamp(col, 0.0, 1.0)), 0.16);
          // Split-tone chiaroscuro: cool obsidian-jade shadows, warm amber-gold highlights
          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          vec3 shadowTint = vec3(0.91, 0.96, 1.05);
          vec3 highlightTint = vec3(1.06, 1.01, 0.93);
          col *= mix(shadowTint, highlightTint, smoothstep(0.15, 0.82, luma));
          // Subtle optical vignette
          vec2 d = (vUv - 0.5) * vec2(1.15, 1.0);
          float vig = 1.0 - smoothstep(0.46, 1.08, length(d)) * 0.28;
          col *= vig;
          gl_FragColor = vec4(col, texel.a);
        }
      `,
    };
    this.composer.addPass(new ShaderPass(filmicGradeShader));
    this.composer.addPass(new OutputPass());

    // Build Open World
    this.env = createWorldEnvironment(this.scene, this.renderer);
    this.foliage = createWorldFoliage(this.scene);
    this.landmarks = createWorldLandmarks(this.scene);
    this.wildlife = createWorldWildlife(this.scene);
    this.destructibles = new DestructiblePropsManager(this.scene);
    this.vfx = new CombatVFX(this.scene);
    this.enemyManager = new EnemyManager(this.scene);
    this.input = new InputManager(this.canvas);
    this.sound = new SoundEngine();

    // Spawn initial player character rig
    this.playerPos.y = getWalkableHeight(this.playerPos.x, this.playerPos.z);
    this.playerRig = new CharacterRig(this.preset, 1.0);
    this.playerRig.equipWeapon(this.activeWeapon);
    this.playerRig.root.position.copy(this.playerPos);
    this.scene.add(this.playerRig.root);

    // Milestone 12: Visible animated Jianghu NPCs (Elder Shen, Qinghe Watchman, Jade-Mist Temple Disciple)
    const npcConfigs: {
      presetIdx: number;
      weapon: WeaponId;
      x: number;
      z: number;
      yOverride?: number;
      yaw: number;
      scale: number;
    }[] = [
      { presetIdx: 0, weapon: 'staff', x: -18, z: 34, yaw: 2.5, scale: 1.02 },
      { presetIdx: 2, weapon: 'sword', x: -24.5, z: 24.5, yaw: 0.75, scale: 0.98 },
      { presetIdx: 0, weapon: 'sword', x: -214.5, z: -216.5, yOverride: 56.0, yaw: 0.4, scale: 1.0 },
    ];
    npcConfigs.forEach((cfg, idx) => {
      const rig = new CharacterRig(CHARACTER_PRESETS[cfg.presetIdx], cfg.scale);
      rig.equipWeapon(cfg.weapon);
      const y = cfg.yOverride ?? getWalkableHeight(cfg.x, cfg.z);
      rig.root.position.set(cfg.x, y, cfg.z);
      rig.root.rotation.y = cfg.yaw;
      this.scene.add(rig.root);
      this.friendlyNpcs.push({ rig, weapon: cfg.weapon, phase: idx * 1.9 });
    });

    this.hud = new HudController({
      onSelectCharacterPreview: (id) => this.applyCharacterPreset(id),
      onSelectWeaponPreview: (id) => this.equipWeapon(id, false),
      onStartGame: (charId, weaponId) => this.startGame(charId, weaponId),
      onSwitchWeaponInGame: (id) => this.equipWeapon(id, true),
      onRespawn: () => this.respawnPlayer(),
      onReturnToTitle: () => this.returnToTitle(),
    });
    this.hud.showTitle();

    window.addEventListener('resize', () => this.onResize());
    this.installDebugBridge();
    requestAnimationFrame((t) => this.loop(t));
  }

  private applyCharacterPreset(id: CharacterId): void {
    const found = CHARACTER_PRESETS.find((p) => p.id === id) ?? CHARACTER_PRESETS[0];
    this.preset = found;
    this.scene.remove(this.playerRig.root);
    this.playerRig = new CharacterRig(this.preset, 1.0);
    this.playerRig.equipWeapon(this.activeWeapon);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);
  }

  private equipWeapon(id: WeaponId, withFeedback: boolean): void {
    if (this.activeWeapon === id && withFeedback) return;
    this.activeWeapon = id;
    this.playerRig.equipWeapon(id);
    this.hud.setActiveWeapon(id);
    if (withFeedback) {
      this.sound.playWeaponSwitch();
      this.vfx.spawnSparks(
        new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z),
        WEAPON_SPECS[id].trailColor,
        12,
        4.5
      );
    }
  }

  private resetPlayerCombatState(): void {
    this.attackType = 'none';
    this.attackTimer = 0;
    this.attackHitDone = false;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.deflectWindowTimer = 0;
    this.hitRecoil = 0;
    this.lockTarget = null;
    this.activeDialogue = null;
    this.vfx.clearTrail();
    this.hud.hideDialogue();
  }

  private startGame(charId: CharacterId, weaponId: WeaponId): void {
    this.sound.unlock();
    this.resetPlayerCombatState();
    this.enemyManager.reset();
    this.destructibles.reset();
    this.playerPos.set(-12, getWalkableHeight(-12, 24), 24);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = 0.45;
    this.applyCharacterPreset(charId);
    this.equipWeapon(weaponId, false);
    this.maxHp = this.preset.maxHp;
    this.hp = this.maxHp;
    this.maxStamina = this.preset.maxStamina;
    this.stamina = this.maxStamina;
    this.qi = 120;
    this.mode = 'playing';
    this.input.active = true;
    this.hud.showHud(this.preset, this.activeWeapon);
    this.hud.updateRegion(this.playerPos.x, this.playerPos.z);
  }

  private returnToTitle(): void {
    this.resetPlayerCombatState();
    this.mode = 'title';
    this.input.active = false;
    document.exitPointerLock?.();
    this.hud.showTitle();
  }

  private respawnPlayer(): void {
    this.resetPlayerCombatState();
    this.playerPos.set(-12, getWalkableHeight(-12, 24), 24);
    this.playerVel.set(0, 0, 0);
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.qi = 100;
    this.mode = 'playing';
    this.input.active = true;
    this.hud.showHud(this.preset, this.activeWeapon);
    this.hud.showCallout('QI RESTORED AT QINGHE SHRINE');
  }

  private onResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  private loop(now: number): void {
    requestAnimationFrame((t) => this.loop(t));
    const rawDt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    // FPS counter
    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.4) {
      this.hud.setFps(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    // Hitstop freeze frames for martial impact weight
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.composer.render();
      return;
    }

    // Perfect-dodge brief time dilation
    if (this.timeScaleTimer > 0) {
      this.timeScaleTimer -= rawDt;
      if (this.timeScaleTimer <= 0) this.timeScale = 1.0;
    }

    const dt = rawDt * this.timeScale;
    this.elapsed += dt;

    if (this.mode === 'title') {
      this.updateTitleCamera(dt);
    } else if (this.mode === 'playing') {
      this.updateGameplay(dt);
    }

    this.env.update(dt, this.elapsed, this.playerPos);
    this.foliage.update(this.elapsed, this.playerPos);
    this.landmarks.update(this.elapsed);
    this.wildlife.update(this.elapsed, dt);
    this.destructibles.update(dt);
    this.vfx.update(dt);
    for (const npc of this.friendlyNpcs) {
      npc.rig.updateAnimation(this.elapsed + npc.phase, {
        speed: 0,
        sprinting: false,
        airborne: false,
        dodging: false,
        deflecting: false,
        attackType: 'none',
        comboStep: 0,
        attackProgress: 0,
        hitRecoil: 0,
        weapon: npc.weapon,
      });
    }

    this.composer.render();
  }

  private updateTitleCamera(_dt: number): void {
    // Milestone 11: Dramatic asymmetric 3/4 heroic portrait — unobstructed face, hair topknot, fur mantle, pauldrons & angled Jian over the golden river valley
    this.playerYaw = -0.34 + Math.sin(this.elapsed * 0.32) * 0.12;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.updateAnimation(this.elapsed, {
      speed: 0,
      sprinting: false,
      airborne: false,
      dodging: false,
      deflecting: false,
      attackType: 'none',
      comboStep: 0,
      attackProgress: 0,
      hitRecoil: 0,
      weapon: this.activeWeapon,
    });

    const camAngle = -0.66 + Math.sin(this.elapsed * 0.14) * 0.08;
    this.camera.position.set(
      this.playerPos.x + Math.sin(camAngle) * 2.68,
      this.playerPos.y + 1.54,
      this.playerPos.z + Math.cos(camAngle) * 2.68
    );
    // Asymmetric right-third rule-of-thirds portrait framing so hero face & topknot sit cleanly beside the title text
    this.camera.lookAt(this.playerPos.x - 0.58, this.playerPos.y + 0.94, this.playerPos.z);
  }

  private updateGameplay(dt: number): void {
    const inp = this.input.poll(dt);

    // Help modal & Time-of-Day cycle
    if (inp.toggleHelpPressed) {
      this.hud.setHelpVisible(!this.hud.isHelpVisible());
    }
    if (inp.cycleTimePressed) {
      this.timePresetIdx = (this.timePresetIdx + 1) % this.timePresets.length;
      const preset = this.timePresets[this.timePresetIdx];
      this.env.setTimePreset(preset);
      const label =
        preset === 'golden'
          ? 'GOLDEN HOUR'
          : preset === 'mist'
            ? 'JADE MIST MORNING'
            : preset === 'dusk'
              ? 'CRIMSON DUSK'
              : 'MONSOON RAIN & MIST';
      this.hud.showCallout(label);
    }

    // Dialogue progression
    if (this.activeDialogue && (inp.interactPressed || inp.lightAttackPressed)) {
      this.activeDialogue.idx++;
      if (this.activeDialogue.idx >= this.activeDialogue.lines.length) {
        this.activeDialogue = null;
        this.hud.hideDialogue();
      } else {
        this.hud.showDialogue(this.activeDialogue.speaker, this.activeDialogue.lines[this.activeDialogue.idx]);
      }
      return;
    }

    // Free weapon switching at ANY instant
    if (inp.weaponSwitch) {
      this.equipWeapon(inp.weaponSwitch, true);
    } else if (inp.cycleWeaponDelta !== 0) {
      this.equipWeapon(cycleWeapon(this.activeWeapon, inp.cycleWeaponDelta), true);
    }

    // Camera orbit & Lock-On
    if (inp.lockOnPressed) {
      this.toggleLockOn();
    }

    if (this.lockTarget && (this.lockTarget.state === 'dead' || this.lockTarget.pos.distanceTo(this.playerPos) > 36)) {
      this.lockTarget = null;
    }

    if (this.lockTarget) {
      const toTargetYaw = Math.atan2(
        this.playerPos.x - this.lockTarget.pos.x,
        this.playerPos.z - this.lockTarget.pos.z
      );
      let diff = toTargetYaw - this.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camYaw += diff * Math.min(1, dt * 8.5);
    } else {
      this.camYaw -= inp.lookDeltaX;
      this.camPitch = Math.max(-0.28, Math.min(0.95, this.camPitch + inp.lookDeltaY));
    }

    // Combat timers
    if (this.dodgeCooldown > 0) this.dodgeCooldown -= dt;
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }
    if (this.deflectWindowTimer > 0) this.deflectWindowTimer -= dt;
    this.hitRecoil = Math.max(0, this.hitRecoil - dt * 4.5);

    const spec = WEAPON_SPECS[this.activeWeapon];

    // Deflect / Parry initiation
    if (inp.deflectPressed && this.attackType === 'none') {
      this.deflectWindowTimer = spec.parryWindow;
    }

    // Shadow-Step Dodge (cancels recovery cleanly)
    if (inp.dodgePressed && this.dodgeCooldown <= 0 && this.stamina >= 18) {
      this.stamina -= 18;
      this.dodgeTimer = 0.28;
      this.dodgeCooldown = 0.45;
      this.attackType = 'none';

      // Dodge along input direction or forward
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);
      let dx = rightX * inp.moveX - fwdX * inp.moveZ;
      let dz = rightZ * inp.moveX - fwdZ * inp.moveZ;
      const dLen = Math.hypot(dx, dz);
      if (dLen > 0.1) {
        dx /= dLen;
        dz /= dLen;
        this.playerYaw = Math.atan2(dx, dz);
      } else {
        dx = Math.sin(this.playerYaw);
        dz = Math.cos(this.playerYaw);
      }
      this.dodgeDir.set(dx, 0, dz);

      // Check for Perfect Dodge against an enemy mid-windup or mid-attack!
      const perfect = this.enemyManager.enemies.some(
        (e) =>
          (e.state === 'windup' || e.state === 'attack') &&
          e.pos.distanceTo(this.playerPos) < e.attackRange + 2.8
      );
      if (perfect) {
        this.qi = Math.min(300, this.qi + 65 * this.preset.qiGainMult);
        this.timeScale = 0.35;
        this.timeScaleTimer = 0.32;
        this.vfx.spawnDodgeGhost(this.playerPos, this.playerYaw);
        this.vfx.spawnShockwave(this.playerPos, 0xffe48f, 3.2);
        this.sound.playPerfectDodge();
        this.hud.showCallout('SHADOW-STEP · PERFECT DODGE');
      }
    }

    // Light & Heavy Martial Attacks
    if (this.dodgeTimer <= 0 && this.attackType === 'none') {
      if (inp.lightAttackPressed && this.stamina >= spec.staminaCostLight) {
        this.stamina -= spec.staminaCostLight;
        this.attackType = 'light';
        const step = this.comboStep % 4;
        this.attackDuration = spec.lightDuration[step];
        this.attackHitTime = spec.lightHitTime[step];
        this.attackTimer = 0;
        this.attackHitDone = false;
        this.comboResetTimer = 1.25;
        this.faceCombatTarget();
        this.sound.playSwing(this.activeWeapon, false);
      } else if (inp.heavyAttackPressed && this.stamina >= spec.staminaCostHeavy) {
        this.stamina -= spec.staminaCostHeavy;
        this.attackType = 'heavy';
        this.attackDuration = spec.heavyDuration;
        this.attackHitTime = spec.heavyHitTime;
        this.attackTimer = 0;
        this.attackHitDone = false;
        this.faceCombatTarget();
        this.sound.playSwing(this.activeWeapon, true);
      }
    }

    // Resolve Active Attack Swing & Hitbox
    let weaponTrailActive = false;
    if (this.attackType !== 'none') {
      this.attackTimer += dt;
      weaponTrailActive = this.attackTimer >= this.attackHitTime * 0.45 && this.attackTimer <= this.attackDuration * 0.85;

      // Forward combat lunge
      if (this.attackTimer < this.attackHitTime + 0.08) {
        const lunge = this.attackType === 'heavy' ? 6.5 : 4.2;
        this.playerPos.x += Math.sin(this.playerYaw) * lunge * dt;
        this.playerPos.z += Math.cos(this.playerYaw) * lunge * dt;
      }

      if (!this.attackHitDone && this.attackTimer >= this.attackHitTime) {
        this.attackHitDone = true;
        this.performPlayerHitCheck(this.attackType === 'heavy');
        const hitOrigin = new THREE.Vector3(
          this.playerPos.x + Math.sin(this.playerYaw) * 1.8,
          this.playerPos.y + 0.9,
          this.playerPos.z + Math.cos(this.playerYaw) * 1.8
        );
        const broken = this.destructibles.checkHit(hitOrigin, this.attackType === 'heavy' ? 2.6 : 1.9);
        for (const bp of broken) {
          this.hp = Math.min(this.maxHp, this.hp + 15);
          this.qi = Math.min(300, this.qi + 30);
          this.vfx.spawnSparks(bp, 0xffd28a, 14);
          this.hud.spawnFloatingText(bp, this.camera, '+30 QI', 'deflect');
        }
      }

      if (this.attackTimer >= this.attackDuration) {
        if (this.attackType === 'light') this.comboStep = (this.comboStep + 1) % 4;
        this.attackType = 'none';
      }
    }

    // Movement & Qinggong Jump
    let speedNorm = 0;
    const isSprinting = inp.sprint && this.stamina > 6 && this.attackType === 'none' && Math.hypot(inp.moveX, inp.moveZ) > 0.1;

    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      const dodgeSpeed = this.preset.moveSpeed * 2.4;
      this.playerPos.x += this.dodgeDir.x * dodgeSpeed * dt;
      this.playerPos.z += this.dodgeDir.z * dodgeSpeed * dt;
    } else if (this.attackType === 'none') {
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);
      const mx = rightX * inp.moveX - fwdX * inp.moveZ;
      const mz = rightZ * inp.moveX - fwdZ * inp.moveZ;
      const mag = Math.hypot(mx, mz);

      if (mag > 0.05) {
        const speed = this.preset.moveSpeed * (isSprinting ? 1.55 : 1.0);
        this.playerPos.x += (mx / mag) * speed * dt;
        this.playerPos.z += (mz / mag) * speed * dt;
        if (isSprinting) this.stamina = Math.max(0, this.stamina - 16 * dt);

        const targetYaw = Math.atan2(mx, mz);
        let dy = targetYaw - this.playerYaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        this.playerYaw += dy * Math.min(1, dt * 13);
        speedNorm = isSprinting ? 1.0 : Math.min(0.85, mag);
      }
    }

    // Qinggong Double-Jump
    if (inp.jumpPressed && this.jumpCount < 2) {
      this.playerVel.y = this.jumpCount === 0 ? 11.2 : 12.6;
      this.grounded = false;
      this.jumpCount++;
      if (this.jumpCount === 2) {
        this.vfx.spawnShockwave(this.playerPos, 0x9be8df, 2.4);
      }
    }

    // Gravity & Terrain / Water Clamp
    this.playerPos.x = Math.max(-WORLD_HALF + 35, Math.min(WORLD_HALF - 35, this.playerPos.x));
    this.playerPos.z = Math.max(-WORLD_HALF + 35, Math.min(WORLD_HALF - 35, this.playerPos.z));

    this.playerVel.y -= 26.5 * dt;
    this.playerPos.y += this.playerVel.y * dt;

    const groundY = Math.max(WATER_Y - 0.65, getWalkableHeight(this.playerPos.x, this.playerPos.z));
    if (this.playerPos.y <= groundY) {
      this.playerPos.y = groundY;
      this.playerVel.y = 0;
      this.grounded = true;
      this.jumpCount = 0;
    } else {
      this.grounded = false;
    }

    // Stamina regeneration
    if (!isSprinting && this.attackType === 'none' && this.dodgeTimer <= 0) {
      this.stamina = Math.min(this.maxStamina, this.stamina + 28 * dt);
    }

    // Update Player Rig & Weapon Ribbon Trail
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.updateAnimation(this.elapsed, {
      speed: speedNorm,
      sprinting: isSprinting,
      airborne: !this.grounded,
      dodging: this.dodgeTimer > 0,
      deflecting: inp.deflectHeld || this.deflectWindowTimer > 0,
      attackType: this.attackType,
      comboStep: this.comboStep,
      attackProgress: this.attackType === 'none' ? 0 : Math.min(1, this.attackTimer / this.attackDuration),
      hitRecoil: this.hitRecoil,
      weapon: this.activeWeapon,
    });

    this.playerRig.getWeaponTrailWorldPoints(this.tmpTip, this.tmpBase);
    const trailCol = this.attackType === 'heavy' ? spec.heavyTrailColor : spec.trailColor;
    this.vfx.pushWeaponTrail(this.tmpTip, this.tmpBase, trailCol, weaponTrailActive);

    // Update Enemies & Resolve Incoming Hits
    this.enemyManager.update(dt, this.elapsed, this.playerPos, this.camera.position, this.vfx, (ev) => {
      this.onPlayerAttacked(ev.enemy, ev.damage, ev.heavy, inp.deflectHeld);
    });

    // Interactions (NPCs & Shrines)
    this.updateInteractables(inp.interactPressed);

    // Update Third-Person Camera
    this.updatePlayCamera(dt);

    // Update HUD
    this.hud.updateVitals(this.hp, this.maxHp, this.stamina, this.maxStamina, this.qi);
    this.hud.updateRegion(this.playerPos.x, this.playerPos.z);
    this.hud.updateCompass(this.camYaw, this.playerPos.x, this.playerPos.z);
    this.hud.updateMinimap(this.playerPos, this.playerYaw, this.enemyManager.enemies);
    this.hud.updateBossHud(this.enemyManager.getActiveBoss(this.playerPos));
    this.hud.updateLockReticle(this.lockTarget, this.camera);
    this.hud.setPointerHintVisible(!this.input.isPointerLocked() && !this.hud.isHelpVisible());
  }

  private faceCombatTarget(): void {
    let target = this.lockTarget;
    if (!target) {
      let bestD = 7.5;
      for (const e of this.enemyManager.enemies) {
        if (e.state === 'dead') continue;
        const d = e.pos.distanceTo(this.playerPos);
        if (d < bestD) {
          bestD = d;
          target = e;
        }
      }
    }
    if (target) {
      this.playerYaw = Math.atan2(target.pos.x - this.playerPos.x, target.pos.z - this.playerPos.z);
    }
  }

  private performPlayerHitCheck(isHeavy: boolean): void {
    const spec = WEAPON_SPECS[this.activeWeapon];
    const qiConsumed = isHeavy && this.qi >= 100;
    if (qiConsumed) {
      this.qi -= 100;
      this.vfx.spawnShockwave(this.playerPos, spec.heavyTrailColor, spec.heavyRange);
    } else if (isHeavy) {
      this.vfx.spawnShockwave(this.playerPos, spec.trailColor, spec.heavyRange * 0.72);
    }

    const range = isHeavy ? spec.heavyRange : spec.range;
    const baseDmg = isHeavy
      ? spec.heavyDamage * (qiConsumed ? 1.55 : 1.0)
      : spec.lightDamage[this.comboStep % 4];
    const dmg = baseDmg * this.preset.damageMult;
    const postureDmg = isHeavy ? spec.postureDamageHeavy * (qiConsumed ? 1.4 : 1.0) : spec.postureDamageLight;

    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);
    let landedHit = false;

    for (const e of this.enemyManager.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.pos.x - this.playerPos.x;
      const dz = e.pos.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range + (e.isBoss ? 0.9 : 0.45)) continue;

      // Cone angle check (heavy attacks hit wider 360° Qi shockwave)
      const dot = dist > 0.01 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      const minCos = isHeavy ? -0.45 : Math.cos(spec.arcWidth * 0.55);
      if (dot < minCos) continue;

      const knockDir = new THREE.Vector3(dx / (dist || 1), 0, dz / (dist || 1));
      const res = this.enemyManager.damageEnemy(e, dmg, postureDmg, knockDir, this.vfx);
      const hitPos = new THREE.Vector3(e.pos.x, e.pos.y + (e.isBoss ? 2.1 : 1.45), e.pos.z);
      this.vfx.spawnSparks(
        new THREE.Vector3(e.pos.x, e.pos.y + 1.2, e.pos.z),
        isHeavy ? spec.heavyTrailColor : spec.trailColor,
        isHeavy ? 28 : 16,
        isHeavy ? 8.5 : 6.0
      );
      this.hud.spawnFloatingText(
        hitPos,
        this.camera,
        isHeavy ? `${Math.round(dmg)}!` : `${Math.round(dmg)}`,
        isHeavy ? 'heavy' : 'normal'
      );
      landedHit = true;

      if (res.postureBroken) {
        this.hud.showCallout('POSTURE BROKEN!');
        this.hud.spawnFloatingText(hitPos, this.camera, 'POSTURE BREAK!', 'heavy');
      } else if (res.killed && e.isBoss) {
        this.hud.showCallout('IRON-FANG PATRIARCH VANQUISHED');
      }
    }

    if (landedHit) {
      this.qi = Math.min(300, this.qi + (isHeavy ? 12 : 24) * this.preset.qiGainMult);
      this.sound.playHit(isHeavy, this.activeWeapon);
      this.hitstopTimer = isHeavy ? 0.055 : 0.028;
      this.camShake = isHeavy ? 0.45 : 0.18;
    }
  }

  private onPlayerAttacked(enemy: EnemyUnit, damage: number, heavy: boolean, deflectHeld: boolean): void {
    // Invulnerable during Shadow-Step dodge
    if (this.dodgeTimer > 0) return;

    // Timed Deflect / Parry!
    if (this.deflectWindowTimer > 0) {
      this.sound.playDeflect();
      this.qi = Math.min(300, this.qi + 55 * this.preset.qiGainMult);
      this.hitstopTimer = 0.06;
      this.camShake = 0.32;
      this.vfx.spawnSparks(
        new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.3, this.playerPos.z),
        0xffe799,
        30,
        9.0
      );
      const res = this.enemyManager.damageEnemy(enemy, 8, 48, new THREE.Vector3(0, 0, 0), this.vfx);
      this.hud.showCallout(res.postureBroken ? 'PERFECT DEFLECT · POSTURE BROKEN!' : 'PERFECT DEFLECT!');
      return;
    }

    // Standard block reduces damage
    const finalDmg = deflectHeld ? damage * 0.35 : damage;
    this.hp = Math.max(0, this.hp - finalDmg);
    this.hitRecoil = deflectHeld ? 0.35 : 0.9;
    this.camShake = heavy ? 0.42 : 0.22;
    this.sound.playHit(heavy, enemy.weapon);
    this.vfx.spawnSparks(
      new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z),
      0xff5842,
      16,
      5.5
    );

    if (this.hp <= 0) {
      this.mode = 'dead';
      this.input.active = false;
      document.exitPointerLock?.();
      this.hud.setDefeatVisible(true);
    }
  }

  private toggleLockOn(): void {
    if (this.lockTarget) {
      this.lockTarget = null;
      return;
    }
    let best: EnemyUnit | null = null;
    let bestDist = 30;
    for (const e of this.enemyManager.enemies) {
      if (e.state === 'dead') continue;
      const d = e.pos.distanceTo(this.playerPos);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    this.lockTarget = best;
  }

  private updateInteractables(interactPressed: boolean): void {
    let nearest: Interactable | null = null;
    let bestD = Infinity;
    for (const it of this.landmarks.interactables) {
      const d = Math.hypot(this.playerPos.x - it.x, this.playerPos.z - it.z);
      if (d < it.radius && d < bestD) {
        bestD = d;
        nearest = it;
      }
    }

    if (!nearest || this.activeDialogue) {
      this.hud.setInteractPrompt(null);
      return;
    }

    this.hud.setInteractPrompt(nearest.label);
    if (interactPressed) {
      if (nearest.kind === 'shrine') {
        this.hp = this.maxHp;
        this.stamina = this.maxStamina;
        this.qi = 300;
        this.vfx.spawnShockwave(this.playerPos, 0x6ef0cc, 5.0);
        this.sound.playPerfectDodge();
        this.hud.showCallout('QI & VITALS RESTORED');
      } else if (nearest.kind === 'npc' && nearest.lines && nearest.speaker) {
        this.activeDialogue = { speaker: nearest.speaker, lines: nearest.lines, idx: 0 };
        this.hud.showDialogue(nearest.speaker, nearest.lines[0]);
      }
    }
  }

  private updatePlayCamera(dt: number): void {
    this.camShake = Math.max(0, this.camShake - dt * 2.8);
    const sx = (Math.random() - 0.5) * this.camShake * 0.45;
    const sy = (Math.random() - 0.5) * this.camShake * 0.45;

    const targetX = this.playerPos.x;
    const targetY = this.playerPos.y + 1.55;
    const targetZ = this.playerPos.z;

    const horiz = Math.cos(this.camPitch) * this.camDist;
    const camX = targetX + Math.sin(this.camYaw) * horiz + sx;
    const camZ = targetZ + Math.cos(this.camYaw) * horiz;
    let camY = targetY + Math.sin(this.camPitch) * this.camDist + sy;

    // Prevent camera from clipping below terrain
    const floorY = getWalkableHeight(camX, camZ) + 0.8;
    if (camY < floorY) camY = floorY;

    this.camera.position.lerp(new THREE.Vector3(camX, camY, camZ), Math.min(1, dt * 16));
    this.camera.lookAt(targetX, targetY, targetZ);
  }

  private installDebugBridge(): void {
    // Shrine fast-travel shortcut (T key)
    window.addEventListener('keydown', (ev) => {
      if (this.mode !== 'playing' || ev.repeat) return;
      if (ev.code === 'KeyT') {
        this.shrineIdx = (this.shrineIdx + 1) % this.shrines.length;
        const s = this.shrines[this.shrineIdx];
        const y = getWalkableHeight(s.x, s.z);
        this.playerPos.set(s.x, y, s.z);
        this.playerVel.set(0, 0, 0);
        this.playerYaw = s.yaw;
        this.hud.showCallout(`FAST TRAVEL: ${s.name}`);
      }
    });

    // Exposes clean camera/teleport helpers for automated GPU milestone verification
    (window as unknown as Record<string, unknown>).__MURIM_DEBUG__ = {
      startGame: (charId: CharacterId = 'lin_xuan', weaponId: WeaponId = 'sword') => {
        this.startGame(charId, weaponId);
      },
      teleport: (x: number, z: number, yaw = 0, camYaw = 2.6, camPitch = 0.22, dist = 6.2) => {
        this.playerPos.set(x, getWalkableHeight(x, z), z);
        this.playerYaw = yaw;
        this.camYaw = camYaw;
        this.camPitch = camPitch;
        this.camDist = dist;
        this.playerRig.root.position.copy(this.playerPos);
        this.playerRig.root.rotation.y = yaw;
        const horiz = Math.cos(this.camPitch) * this.camDist;
        this.camera.position.set(
          this.playerPos.x + Math.sin(this.camYaw) * horiz,
          this.playerPos.y + 1.55 + Math.sin(this.camPitch) * this.camDist,
          this.playerPos.z + Math.cos(this.camYaw) * horiz
        );
        this.camera.lookAt(this.playerPos.x, this.playerPos.y + 1.55, this.playerPos.z);
      },
      equipWeapon: (w: WeaponId) => this.equipWeapon(w, true),
      setTime: (p: TimePreset) => this.env.setTimePreset(p),
      triggerHeavyAttack: () => {
        const spec = WEAPON_SPECS[this.activeWeapon];
        this.attackType = 'heavy';
        this.attackDuration = spec.heavyDuration;
        this.attackHitTime = spec.heavyHitTime;
        this.attackTimer = spec.heavyHitTime * 0.7;
        this.attackHitDone = false;
        this.vfx.spawnShockwave(this.playerPos, spec.heavyTrailColor, spec.heavyRange);
      },
      getRendererInfo: () => {
        const gl = this.renderer.getContext();
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        return {
          renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
          vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
          drawCalls: this.renderer.info.render.calls,
          triangles: this.renderer.info.render.triangles,
        };
      },
    };
  }
}
