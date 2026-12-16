export type WeaponId = 'sword' | 'spear' | 'staff' | 'dual_sabers' | 'fists';

export type CharacterId = 'lin_xuan' | 'tie_cang' | 'su_ling';

export interface CharacterPreset {
  id: CharacterId;
  name: string;
  title: string;
  sect: string;
  description: string;
  primaryColor: number;
  secondaryColor: number;
  trimColor: number;
  skinColor: number;
  hairColor: number;
  maxHp: number;
  maxStamina: number;
  moveSpeed: number;
  qiGainMult: number;
  damageMult: number;
  shoulderScale: number;
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  styleTag: string;
  keyHint: string;
  range: number;
  arcWidth: number; // radians
  lightDamage: number[];
  lightDuration: number[];
  lightHitTime: number[];
  heavyDamage: number;
  heavyDuration: number;
  heavyHitTime: number;
  heavyRange: number;
  staminaCostLight: number;
  staminaCostHeavy: number;
  postureDamageLight: number;
  postureDamageHeavy: number;
  trailColor: number;
  heavyTrailColor: number;
  parryWindow: number;
}

export interface RegionInfo {
  id: string;
  name: string;
  subtitle: string;
  centerX: number;
  centerZ: number;
  radius: number;
  fogColor: number;
  fogDensity: number;
  ambientBoost: number;
}

export interface PointOfInterest {
  id: string;
  name: string;
  shortLabel: string;
  x: number;
  z: number;
  kind: 'town' | 'temple' | 'fortress' | 'shrine' | 'boss';
}

export interface Interactable {
  id: string;
  label: string;
  speaker?: string;
  lines?: string[];
  x: number;
  y: number;
  z: number;
  radius: number;
  kind: 'npc' | 'shrine' | 'weapon_rack';
  onInteract?: () => void;
}

export const CHARACTER_PRESETS: CharacterPreset[] = [
  {
    id: 'lin_xuan',
    name: 'LIN XUAN',
    title: 'Wandering Sword-Scholar',
    sect: 'Azure Cloud Exile',
    description: 'Balanced footwork and rapid Qi circulation. Excels at flowing combos and crisp deflections.',
    primaryColor: 0x1e3a56,
    secondaryColor: 0xe6dfd1,
    trimColor: 0xc9a14a,
    skinColor: 0xe0b998,
    hairColor: 0x141519,
    maxHp: 120,
    maxStamina: 110,
    moveSpeed: 7.4,
    qiGainMult: 1.2,
    damageMult: 1.0,
    shoulderScale: 1.0,
  },
  {
    id: 'tie_cang',
    name: 'TIE CANG',
    title: 'Iron-Mountain Vagabond',
    sect: 'Unaligned Heavy Guard',
    description: 'Tempered physique with bronze pauldrons. Delivers shattering posture damage and endures heavy blows.',
    primaryColor: 0x2c2926,
    secondaryColor: 0x5c4632,
    trimColor: 0xb87b3c,
    skinColor: 0xcfa380,
    hairColor: 0x1b1a1c,
    maxHp: 155,
    maxStamina: 105,
    moveSpeed: 6.9,
    qiGainMult: 0.95,
    damageMult: 1.18,
    shoulderScale: 1.16,
  },
  {
    id: 'su_ling',
    name: 'SU LING',
    title: 'River-Mist Shadow',
    sect: 'Crimson Lotus Drifter',
    description: 'Weightless Qinggong agility and razor-fast strikes. Extended dodge reach and swift stamina recovery.',
    primaryColor: 0x6b1d24,
    secondaryColor: 0x1b1c22,
    trimColor: 0xdcb464,
    skinColor: 0xe5bfa0,
    hairColor: 0x101116,
    maxHp: 105,
    maxStamina: 135,
    moveSpeed: 8.1,
    qiGainMult: 1.12,
    damageMult: 0.96,
    shoulderScale: 0.9,
  },
];

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  sword: {
    id: 'sword',
    name: 'CLOUD-EDGE JIAN',
    shortName: 'Sword',
    styleTag: 'Swift Thrust & Qi Crescent',
    keyHint: '1',
    range: 3.1,
    arcWidth: 1.55,
    lightDamage: [18, 20, 24, 34],
    lightDuration: [0.34, 0.34, 0.38, 0.48],
    lightHitTime: [0.14, 0.14, 0.16, 0.22],
    heavyDamage: 56,
    heavyDuration: 0.68,
    heavyHitTime: 0.32,
    heavyRange: 5.5,
    staminaCostLight: 11,
    staminaCostHeavy: 24,
    postureDamageLight: 16,
    postureDamageHeavy: 42,
    trailColor: 0x8be2ff,
    heavyTrailColor: 0xffe08a,
    parryWindow: 0.28,
  },
  spear: {
    id: 'spear',
    name: 'DRAGON-PIERCE QIANG',
    shortName: 'Spear',
    styleTag: 'Long Reach & Whirlwind Sweep',
    keyHint: '2',
    range: 4.3,
    arcWidth: 1.25,
    lightDamage: [21, 22, 26, 38],
    lightDuration: [0.38, 0.36, 0.42, 0.54],
    lightHitTime: [0.16, 0.15, 0.19, 0.24],
    heavyDamage: 64,
    heavyDuration: 0.74,
    heavyHitTime: 0.34,
    heavyRange: 5.6,
    staminaCostLight: 13,
    staminaCostHeavy: 26,
    postureDamageLight: 18,
    postureDamageHeavy: 48,
    trailColor: 0x76e8c8,
    heavyTrailColor: 0xffd26a,
    parryWindow: 0.25,
  },
  staff: {
    id: 'staff',
    name: 'IRON-RINGED GUN',
    shortName: 'Staff',
    styleTag: 'Crushing Slam & Posture Break',
    keyHint: '3',
    range: 3.7,
    arcWidth: 2.1,
    lightDamage: [22, 25, 29, 42],
    lightDuration: [0.40, 0.40, 0.44, 0.58],
    lightHitTime: [0.18, 0.18, 0.20, 0.28],
    heavyDamage: 72,
    heavyDuration: 0.82,
    heavyHitTime: 0.40,
    heavyRange: 4.8,
    staminaCostLight: 14,
    staminaCostHeavy: 30,
    postureDamageLight: 26,
    postureDamageHeavy: 68,
    trailColor: 0xf4c76b,
    heavyTrailColor: 0xff8c3b,
    parryWindow: 0.26,
  },
  dual_sabers: {
    id: 'dual_sabers',
    name: 'TWIN CRIMSON DAO',
    shortName: 'Sabers',
    styleTag: 'Blistering Flurry & Cross Slash',
    keyHint: '4',
    range: 2.75,
    arcWidth: 1.85,
    lightDamage: [15, 17, 22, 32],
    lightDuration: [0.26, 0.26, 0.30, 0.42],
    lightHitTime: [0.10, 0.10, 0.13, 0.18],
    heavyDamage: 58,
    heavyDuration: 0.60,
    heavyHitTime: 0.26,
    heavyRange: 3.8,
    staminaCostLight: 9,
    staminaCostHeavy: 22,
    postureDamageLight: 14,
    postureDamageHeavy: 38,
    trailColor: 0xff6b57,
    heavyTrailColor: 0xffb347,
    parryWindow: 0.24,
  },
  fists: {
    id: 'fists',
    name: 'EIGHT-TRIGRAM PALMS',
    shortName: 'Fists',
    styleTag: 'Close-Quarters Qi Shockwaves',
    keyHint: '5',
    range: 2.35,
    arcWidth: 1.5,
    lightDamage: [16, 18, 23, 36],
    lightDuration: [0.25, 0.25, 0.29, 0.40],
    lightHitTime: [0.09, 0.09, 0.12, 0.18],
    heavyDamage: 62,
    heavyDuration: 0.58,
    heavyHitTime: 0.24,
    heavyRange: 4.5,
    staminaCostLight: 8,
    staminaCostHeavy: 22,
    postureDamageLight: 22,
    postureDamageHeavy: 56,
    trailColor: 0xffe69b,
    heavyTrailColor: 0x7ef7e4,
    parryWindow: 0.30,
  },
};

export const WEAPON_ORDER: WeaponId[] = ['sword', 'spear', 'staff', 'dual_sabers', 'fists'];

export const REGIONS: RegionInfo[] = [
  {
    id: 'qinghe_town',
    name: 'QINGHE RIVER TOWN',
    subtitle: 'Neutral Valley · Crossroads of the Jianghu',
    centerX: 0,
    centerZ: 45,
    radius: 135,
    fogColor: 0xb9c7c4,
    fogDensity: 0.0018,
    ambientBoost: 1.0,
  },
  {
    id: 'cuiwu_temple',
    name: 'JADE-MIST MOUNTAIN TEMPLE',
    subtitle: 'Cuiwu Peak · Seat of the Azure Cloud Orthodoxy',
    centerX: -220,
    centerZ: -225,
    radius: 170,
    fogColor: 0xc2d0d4,
    fogDensity: 0.0021,
    ambientBoost: 1.05,
  },
  {
    id: 'crimson_fortress',
    name: 'IRON-BLOOD FORTRESS',
    subtitle: 'Chisha Gorge · Domain of the Blood-Iron Pavilion',
    centerX: 245,
    centerZ: -205,
    radius: 175,
    fogColor: 0x8f7970,
    fogDensity: 0.0022,
    ambientBoost: 0.88,
  },
  {
    id: 'bamboo_sea',
    name: 'WHISPERING BAMBOO SEA',
    subtitle: 'Southern Mist Woods · Ruined Martial Shrine',
    centerX: -215,
    centerZ: 215,
    radius: 175,
    fogColor: 0x9fb8a8,
    fogDensity: 0.0023,
    ambientBoost: 0.96,
  },
];

export const POINTS_OF_INTEREST: PointOfInterest[] = [
  { id: 'town', name: 'Qinghe River Town', shortLabel: 'TOWN', x: 0, z: 45, kind: 'town' },
  { id: 'temple', name: 'Jade-Mist Temple', shortLabel: 'TEMPLE', x: -220, z: -225, kind: 'temple' },
  { id: 'fortress', name: 'Iron-Blood Fortress', shortLabel: 'FORTRESS', x: 245, z: -205, kind: 'fortress' },
  { id: 'boss', name: 'Iron-Fang Patriarch', shortLabel: 'BOSS', x: 265, z: -232, kind: 'boss' },
  { id: 'shrine', name: 'Ancient Bamboo Shrine', shortLabel: 'SHRINE', x: -245, z: 255, kind: 'shrine' },
];
