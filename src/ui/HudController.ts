import * as THREE from 'three';
import {
  CHARACTER_PRESETS,
  CharacterId,
  CharacterPreset,
  POINTS_OF_INTEREST,
  REGIONS,
  WEAPON_ORDER,
  WEAPON_SPECS,
  WeaponId,
} from '../types';
import { EnemyUnit } from '../entities/EnemyManager';
import { getRiverCenterX } from '../world/TerrainHeight';

export class HudController {
  private titleScreen = document.getElementById('title-screen')!;
  private hud = document.getElementById('hud')!;
  private charCardsContainer = document.getElementById('character-cards')!;
  private titleWeaponPills = document.getElementById('title-weapon-pills')!;
  private btnEnterWorld = document.getElementById('btn-enter-world')!;

  private compassTrack = document.getElementById('compass-track')!;
  private regionNameEl = document.getElementById('region-name')!;
  private regionSubEl = document.getElementById('region-sub')!;
  private regionToast = document.getElementById('region-toast')!;
  private toastTitle = document.getElementById('toast-title')!;
  private toastSub = document.getElementById('toast-subtitle')!;

  private bossHud = document.getElementById('boss-hud')!;
  private bossTitle = document.getElementById('boss-title')!;
  private bossSub = document.getElementById('boss-subtitle')!;
  private bossHpFill = document.getElementById('boss-hp-fill')!;
  private bossHpDelay = document.getElementById('boss-hp-delay')!;
  private bossPostureFill = document.getElementById('boss-posture-fill')!;

  private lockReticle = document.getElementById('lock-reticle')!;
  private combatCallout = document.getElementById('combat-callout')!;
  private fpsCounter = document.getElementById('fps-counter')!;

  private hudCharName = document.getElementById('hud-char-name')!;
  private hudCharSect = document.getElementById('hud-char-sect')!;
  private hpFill = document.getElementById('hp-fill')!;
  private stmFill = document.getElementById('stm-fill')!;
  private qiFill = document.getElementById('qi-fill')!;
  private qiPips = Array.from(document.querySelectorAll('#qi-pips .qi-pip')) as HTMLElement[];

  private activeWeaponName = document.getElementById('active-weapon-name')!;
  private activeWeaponStyle = document.getElementById('active-weapon-style')!;
  private weaponSlotsContainer = document.getElementById('weapon-slots')!;
  private weaponSlotEls: Record<string, HTMLElement> = {};

  private interactPrompt = document.getElementById('interact-prompt')!;
  private interactText = document.getElementById('interact-text')!;
  private dialogueBox = document.getElementById('dialogue-box')!;
  private dialogueSpeaker = document.getElementById('dialogue-speaker')!;
  private dialogueText = document.getElementById('dialogue-text')!;
  private pointerHint = document.getElementById('pointer-hint')!;
  private helpModal = document.getElementById('help-modal')!;
  private btnCloseHelp = document.getElementById('btn-close-help')!;
  private btnBackTitle = document.getElementById('btn-back-title')!;
  private defeatOverlay = document.getElementById('defeat-overlay')!;
  private btnRespawn = document.getElementById('btn-respawn')!;

  private minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  private minimapCtx = this.minimapCanvas.getContext('2d')!;

  private currentRegionId = '';
  private calloutTimeout: number | null = null;
  private toastTimeout: number | null = null;

  public selectedCharacter: CharacterId = 'lin_xuan';
  public selectedWeapon: WeaponId = 'sword';

  constructor(callbacks: {
    onSelectCharacterPreview: (id: CharacterId) => void;
    onSelectWeaponPreview: (id: WeaponId) => void;
    onStartGame: (charId: CharacterId, weaponId: WeaponId) => void;
    onSwitchWeaponInGame: (id: WeaponId) => void;
    onRespawn: () => void;
    onReturnToTitle: () => void;
  }) {
    this.buildCharacterCards(callbacks.onSelectCharacterPreview);
    this.buildTitleWeaponPills(callbacks.onSelectWeaponPreview);
    this.buildInGameWeaponDock(callbacks.onSwitchWeaponInGame);

    this.btnEnterWorld.addEventListener('click', () => {
      callbacks.onStartGame(this.selectedCharacter, this.selectedWeapon);
    });
    this.btnCloseHelp.addEventListener('click', () => this.setHelpVisible(false));
    this.btnBackTitle.addEventListener('click', () => {
      this.setHelpVisible(false);
      callbacks.onReturnToTitle();
    });
    this.btnRespawn.addEventListener('click', () => {
      this.setDefeatVisible(false);
      callbacks.onRespawn();
    });
  }

  private buildCharacterCards(onSelect: (id: CharacterId) => void): void {
    this.charCardsContainer.innerHTML = '';
    for (const p of CHARACTER_PRESETS) {
      const card = document.createElement('div');
      card.className = `char-card ${p.id === this.selectedCharacter ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="char-card-top">
          <span class="char-card-name">${p.name}</span>
          <span class="char-card-tag">${p.title}</span>
        </div>
        <div class="char-card-desc">${p.description}</div>
        <div class="char-card-stats">
          <span>HP <b>${p.maxHp}</b></span>
          <span>STM <b>${p.maxStamina}</b></span>
          <span>SPD <b>${Math.round(p.moveSpeed * 10)}</b></span>
        </div>
      `;
      card.addEventListener('click', () => {
        this.selectedCharacter = p.id;
        this.charCardsContainer.querySelectorAll('.char-card').forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
        onSelect(p.id);
      });
      this.charCardsContainer.appendChild(card);
    }
  }

  private buildTitleWeaponPills(onSelect: (id: WeaponId) => void): void {
    this.titleWeaponPills.innerHTML = '';
    for (const wid of WEAPON_ORDER) {
      const spec = WEAPON_SPECS[wid];
      const btn = document.createElement('button');
      btn.className = `weapon-pill ${wid === this.selectedWeapon ? 'selected' : ''}`;
      btn.textContent = `${spec.keyHint} · ${spec.shortName}`;
      btn.addEventListener('click', () => {
        this.selectedWeapon = wid;
        this.titleWeaponPills.querySelectorAll('.weapon-pill').forEach((el) => el.classList.remove('selected'));
        btn.classList.add('selected');
        onSelect(wid);
      });
      this.titleWeaponPills.appendChild(btn);
    }
  }

  private buildInGameWeaponDock(onSwitch: (id: WeaponId) => void): void {
    this.weaponSlotsContainer.innerHTML = '';
    for (const wid of WEAPON_ORDER) {
      const spec = WEAPON_SPECS[wid];
      const slot = document.createElement('div');
      slot.className = 'weapon-slot';
      slot.innerHTML = `
        <div class="weapon-slot-key">${spec.keyHint}</div>
        <div class="weapon-slot-label">${spec.shortName}</div>
      `;
      slot.addEventListener('click', () => onSwitch(wid));
      this.weaponSlotsContainer.appendChild(slot);
      this.weaponSlotEls[wid] = slot;
    }
  }

  public showTitle(): void {
    this.titleScreen.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.defeatOverlay.classList.add('hidden');
  }

  public showHud(preset: CharacterPreset, weapon: WeaponId): void {
    this.titleScreen.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.hudCharName.textContent = preset.name;
    this.hudCharSect.textContent = preset.title;
    this.setActiveWeapon(weapon);
  }

  public setActiveWeapon(weapon: WeaponId): void {
    const spec = WEAPON_SPECS[weapon];
    this.activeWeaponName.textContent = spec.name;
    this.activeWeaponStyle.textContent = spec.styleTag;
    for (const wid of WEAPON_ORDER) {
      this.weaponSlotEls[wid].classList.toggle('active', wid === weapon);
    }
  }

  public updateVitals(hp: number, maxHp: number, stm: number, maxStm: number, qi: number): void {
    this.hpFill.style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
    this.stmFill.style.width = `${Math.max(0, Math.min(100, (stm / maxStm) * 100))}%`;

    const pips = Math.floor(qi / 100);
    const rem = qi % 100;
    this.qiFill.style.width = `${pips >= 3 ? 100 : rem}%`;
    for (let i = 0; i < this.qiPips.length; i++) {
      this.qiPips[i].classList.toggle('filled', i < pips);
    }
  }

  public updateRegion(playerX: number, playerZ: number): void {
    let found = REGIONS[0];
    let bestD = Infinity;
    for (const r of REGIONS) {
      const d = Math.hypot(playerX - r.centerX, playerZ - r.centerZ);
      if (d < r.radius && d < bestD) {
        bestD = d;
        found = r;
      }
    }
    if (bestD === Infinity) {
      this.regionNameEl.textContent = 'CLOUD-SPLIT WILDS';
      this.regionSubEl.textContent = 'Unclaimed Mountain Roads';
      return;
    }

    this.regionNameEl.textContent = found.name;
    this.regionSubEl.textContent = found.subtitle;

    if (found.id !== this.currentRegionId) {
      this.currentRegionId = found.id;
      this.toastTitle.textContent = found.name;
      this.toastSub.textContent = found.subtitle;
      this.regionToast.classList.remove('hidden');
      // Retrigger animation
      this.regionToast.style.animation = 'none';
      void this.regionToast.offsetWidth;
      this.regionToast.style.animation = '';
      if (this.toastTimeout) window.clearTimeout(this.toastTimeout);
      this.toastTimeout = window.setTimeout(() => {
        this.regionToast.classList.add('hidden');
      }, 3600);
    }
  }

  public updateCompass(cameraYaw: number, playerX: number, playerZ: number): void {
    // Render cardinal markers & POIs on 320px wide compass
    const width = 320;
    const fovRad = Math.PI * 0.9;
    let html = '';

    const cardinals: [string, number][] = [
      ['N', Math.PI],
      ['NE', Math.PI * 0.75],
      ['E', Math.PI * 0.5],
      ['SE', Math.PI * 0.25],
      ['S', 0],
      ['SW', -Math.PI * 0.25],
      ['W', -Math.PI * 0.5],
      ['NW', -Math.PI * 0.75],
    ];

    const wrapAngle = (a: number) => {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    };

    const placedCardinals: number[] = [];
    for (const [label, angle] of cardinals) {
      const diff = wrapAngle(angle - cameraYaw);
      if (Math.abs(diff) < fovRad * 0.6) {
        const px = width * 0.5 - (diff / fovRad) * width;
        if (placedCardinals.some((ox) => Math.abs(ox - px) < 34)) continue;
        placedCardinals.push(px);
        html += `<span class="compass-mark cardinal" style="left:${px.toFixed(1)}px">${label}</span>`;
      }
    }

    const placedX: number[] = [];
    for (const poi of POINTS_OF_INTEREST) {
      const ang = Math.atan2(poi.x - playerX, poi.z - playerZ);
      const diff = wrapAngle(ang - cameraYaw);
      if (Math.abs(diff) < fovRad * 0.5) {
        const px = width * 0.5 - (diff / fovRad) * width;
        if (px < 46 || px > width - 46) continue;
        if (placedX.some((ox) => Math.abs(ox - px) < 76)) continue;
        placedX.push(px);
        html += `<span class="compass-mark poi" style="left:${px.toFixed(1)}px">◆ ${poi.shortLabel}</span>`;
      }
    }

    this.compassTrack.innerHTML = html;
  }

  public updateMinimap(playerPos: THREE.Vector3, playerYaw: number, enemies: EnemyUnit[]): void {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const scale = 0.21; // world meters -> minimap px (covers ~750m window)

    ctx.fillStyle = '#111519';
    ctx.fillRect(0, 0, w, h);

    const toX = (wx: number) => w * 0.5 + (wx - playerPos.x) * scale;
    const toY = (wz: number) => h * 0.5 + (wz - playerPos.z) * scale;

    // Draw winding Jade River
    ctx.strokeStyle = '#2b787a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let z = -260; z <= 420; z += 20) {
      const rx = getRiverCenterX(z);
      const mx = toX(rx);
      const my = toY(z);
      if (z === -260) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.stroke();

    // Draw POIs
    for (const poi of POINTS_OF_INTEREST) {
      const mx = toX(poi.x);
      const my = toY(poi.z);
      ctx.fillStyle = poi.kind === 'boss' ? '#e54d42' : '#e6c67c';
      ctx.beginPath();
      ctx.arc(mx, my, poi.kind === 'boss' ? 4.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw nearby living enemies
    for (const e of enemies) {
      if (e.state === 'dead') continue;
      const mx = toX(e.pos.x);
      const my = toY(e.pos.z);
      if (mx < 2 || mx > w - 2 || my < 2 || my > h - 2) continue;
      ctx.fillStyle = e.isBoss ? '#ff3b30' : '#d8664e';
      ctx.fillRect(mx - 2, my - 2, 4, 4);
    }

    // Draw Player chevron in center
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(-playerYaw + Math.PI);
    ctx.fillStyle = '#fff5d6';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  public updateBossHud(boss: EnemyUnit | null): void {
    if (!boss || boss.state === 'dead') {
      this.bossHud.classList.add('hidden');
      return;
    }
    this.bossHud.classList.remove('hidden');
    this.bossTitle.textContent = boss.name;
    this.bossSub.textContent = boss.subtitle;
    const hpPct = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    this.bossHpFill.style.width = hpPct;
    this.bossHpDelay.style.width = hpPct;
    this.bossPostureFill.style.width = `${Math.min(100, (boss.posture / boss.maxPosture) * 100)}%`;
  }

  public spawnFloatingText(
    worldPos: THREE.Vector3,
    camera: THREE.Camera,
    text: string,
    kind: 'normal' | 'heavy' | 'deflect' = 'normal'
  ): void {
    const p = worldPos.clone().project(camera);
    if (p.z > 1) return;
    const x = (p.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-p.y * 0.5 + 0.5) * window.innerHeight;
    const el = document.createElement('div');
    el.className = `combat-float-num${kind !== 'normal' ? ` ${kind}` : ''}`;
    el.textContent = text;
    el.style.left = `${x + (Math.random() - 0.5) * 26}px`;
    el.style.top = `${y - 12}px`;
    document.body.appendChild(el);
    window.setTimeout(() => el.remove(), 860);
  }

  public updateLockReticle(target: EnemyUnit | null, camera: THREE.Camera): void {
    if (!target || target.state === 'dead') {
      this.lockReticle.classList.add('hidden');
      return;
    }
    const p = new THREE.Vector3(target.pos.x, target.pos.y + (target.isBoss ? 1.8 : 1.3), target.pos.z);
    p.project(camera);
    if (p.z > 1) {
      this.lockReticle.classList.add('hidden');
      return;
    }
    const sx = (p.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-p.y * 0.5 + 0.5) * window.innerHeight;
    this.lockReticle.style.left = `${sx}px`;
    this.lockReticle.style.top = `${sy}px`;
    this.lockReticle.classList.remove('hidden');
  }

  public showCallout(text: string): void {
    this.combatCallout.textContent = text;
    this.combatCallout.classList.remove('hidden');
    if (this.calloutTimeout) window.clearTimeout(this.calloutTimeout);
    this.calloutTimeout = window.setTimeout(() => {
      this.combatCallout.classList.add('hidden');
    }, 1150);
  }

  public setInteractPrompt(label: string | null): void {
    if (!label) {
      this.interactPrompt.classList.add('hidden');
    } else {
      this.interactText.textContent = label;
      this.interactPrompt.classList.remove('hidden');
    }
  }

  public showDialogue(speaker: string, text: string): void {
    this.dialogueSpeaker.textContent = speaker;
    this.dialogueText.textContent = text;
    this.dialogueBox.classList.remove('hidden');
  }

  public hideDialogue(): void {
    this.dialogueBox.classList.add('hidden');
  }

  public isDialogueVisible(): boolean {
    return !this.dialogueBox.classList.contains('hidden');
  }

  public setPointerHintVisible(visible: boolean): void {
    this.pointerHint.classList.toggle('hidden', !visible);
  }

  public setHelpVisible(visible: boolean): void {
    this.helpModal.classList.toggle('hidden', !visible);
  }

  public isHelpVisible(): boolean {
    return !this.helpModal.classList.contains('hidden');
  }

  public setDefeatVisible(visible: boolean): void {
    this.defeatOverlay.classList.toggle('hidden', !visible);
  }

  public setFps(fps: number): void {
    this.fpsCounter.textContent = `${Math.round(fps)} FPS`;
  }
}
