export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';

export type CardType = 'attack' | 'defense' | 'skill';

export type CardTarget = 'enemy' | 'all_enemies' | 'self';

export type CardSource = 'starter' | 'shop' | 'item';

export type StatusKind = 'poison' | 'burn' | 'weak' | 'strength';

export type EffectKind = 'damage' | 'block' | 'draw' | 'cleanse' | StatusKind;

export interface Effect {
  kind: EffectKind;
  value: number;
}

export interface CardUpgrade {
  cost?: number;
  effects?: Effect[];
  description: string;
}

export interface Card {
  id: string;
  name: string;
  type: CardType;
  cost: number;
  rarity: Rarity;
  target: CardTarget;
  effects: Effect[];
  source: CardSource;
  description: string;
  upgrade?: CardUpgrade;
  upgraded?: boolean;
  baseId?: string;
}

export type EnemyPattern = 'cycle' | 'random';

export type EnemyTier = 'normal' | 'elite' | 'boss';

export type Intent =
  | { kind: 'attack'; value: number }
  | { kind: 'block'; value: number }
  | { kind: 'buff'; status: StatusKind; value: number }
  | { kind: 'debuff'; status: StatusKind; value: number };

export interface Enemy {
  id: string;
  name: string;
  hp: number;
  dungeon: string;
  tier: EnemyTier;
  pattern: EnemyPattern;
  intents: Intent[];
  gold: {
    min: number;
    max: number;
  };
}

export interface Item {
  id: string;
  name: string;
  dungeon: string;
  rarity: Rarity;
  baseValue: number;
  tags: string[];
  set: string | null;
  cardId: string | null;
  description: string;
}

export interface Config {
  player: {
    maxHp: number;
    energyPerTurn: number;
    handSize: number;
    maxHandSize: number;
  };
  startingDeck: string[];
  backpack: {
    startSlots: number;
  };
  rarities: Rarity[];
  status: {
    weak: { damageMultiplier: number; decayPerTurn: number };
    poison: { decayPerTurn: number };
    burn: { decayPerTurn: number };
  };
  finalDungeonId?: string;
  world3d?: {
    enabled: boolean;
  };
}

export interface GameData {
  config: Config;
  cardsById: ReadonlyMap<string, Card>;
  enemiesById: ReadonlyMap<string, Enemy>;
}

export type MapNodeType = 'combat' | 'elite' | 'chest' | 'event' | 'campfire' | 'boss';

export type RegularMapNodeType = Exclude<MapNodeType, 'boss'>;

export interface DungeonDropPool {
  chance: number;
  rarities: Rarity[];
}

export interface DungeonDrops {
  combat: DungeonDropPool;
  elite: DungeonDropPool;
  chest: DungeonDropPool;
  boss: { itemId: string };
}

export type DungeonUnlockCondition = {
  kind: 'bossDefeated';
  dungeonId: string;
};

export interface Dungeon {
  id: string;
  name: string;
  floors: { min: number; max: number };
  nodesPerFloor: { min: number; max: number };
  nodeWeights: Record<RegularMapNodeType, number>;
  encounters: {
    combat: string[][];
    elite: string[][];
    boss: string[];
  };
  drops: DungeonDrops;
  chestGold: { min: number; max: number };
  campfireHealPercent: number;
  cardRewardCount: number;
  unlock: DungeonUnlockCondition | null;
}

export type EventEffect =
  | { kind: 'gold'; value: number }
  | { kind: 'hp'; value: number }
  | { kind: 'maxHp'; value: number }
  | { kind: 'addCard'; cardId: string }
  | { kind: 'removeRandomCard' };

export interface EventOption {
  label: string;
  effects: EventEffect[];
}

export interface DungeonEvent {
  id: string;
  dungeon: string;
  title: string;
  description: string;
  options: EventOption[];
}

export interface RunData extends GameData {
  itemsById: ReadonlyMap<string, Item>;
  dungeonsById: ReadonlyMap<string, Dungeon>;
  events: readonly DungeonEvent[];
}

export type CustomerTagMode = 'any' | 'all';

export interface CustomerAccepts {
  minRarity?: Rarity;
  tags?: string[];
  tagMode?: CustomerTagMode;
  requiresSet?: boolean;
}

export interface CustomerSetBonus {
  kind: 'complete_set';
  multiplier: number;
}

export interface Customer {
  id: string;
  name: string;
  priceMultiplier: number;
  accepts: CustomerAccepts;
  haggles: boolean;
  haggleInSatisfiedBand?: {
    discount: number;
  };
  setBonus?: CustomerSetBonus;
  model?: string;
}

export interface DemandFilter {
  tags?: string[];
  rarities?: Rarity[];
  sets?: string[];
}

export interface DemandEvent {
  id: string;
  name: string;
  text: string;
  modifier: number;
  filter: DemandFilter;
}

export type ShopReactionKind =
  | 'too_expensive'
  | 'haggling'
  | 'satisfied'
  | 'instant_buy'
  | 'rejected';

export interface ShopConfig {
  showcaseSize: number;
  priceRange: {
    minMultiplier: number;
    maxMultiplier: number;
    step: number;
  };
  ceilingVariation: {
    min: number;
    max: number;
  };
  reactionThresholds: {
    instantBuyMax: number;
    satisfiedMax: number;
    hagglingMax: number;
  };
  reactionText: Record<ShopReactionKind, string>;
  rejectionText: string;
  counterRefusalText: string;
  customerCount: {
    min: number;
    max: number;
  };
  customerSelection: {
    mode: 'uniform' | 'weighted';
    weights?: Record<string, number>;
  };
  rarityOrder: Rarity[];
  neutralMultiplier: number;
  defaultEventModifier: number;
  events: DemandEvent[];
}

export interface ShopData {
  itemsById: ReadonlyMap<string, Item>;
  customers: readonly Customer[];
  shop: ShopConfig;
}

export type GameDataWithShop = RunData & ShopData;

export interface CityCardOffer {
  cardId: string;
  price: number;
}

export type CityUpgradeTarget = 'backpackSlots' | 'showcaseSlots';

export interface CityUpgradeLevel {
  level: number;
  value: number;
  cost: number;
}

export interface CityUpgrade {
  id: string;
  name: string;
  target: CityUpgradeTarget;
  levels: CityUpgradeLevel[];
}

export interface CityConfig {
  blacksmith: {
    offers: CityCardOffer[];
    upgradeCostByRarity: Record<Rarity, number>;
  };
  mageTower: {
    offers: CityCardOffer[];
    removeCardCost: number;
    minDeckSize: number;
  };
  upgrades: CityUpgrade[];
}

export interface StaffLevelConfig {
  level: number;
  cost: number;
  maxItemsPerRun?: number;
  allowedRarities?: Rarity[];
  priceMultiplier?: number;
  passiveGoldPerRun?: number;
  autoStockShowcase?: boolean;
}

export interface StaffMemberConfig {
  id: string;
  name: string;
  description: string;
  levels: StaffLevelConfig[];
}

export interface StaffConfig {
  staff: StaffMemberConfig[];
}

export interface StaffBetweenRunsReport {
  soldItemIds: string[];
  goldFromSales: number;
  passiveGold: number;
  totalGold: number;
}

export interface CityData extends RunData {
  city: CityConfig;
  staff?: StaffConfig;
}

export interface ControlsConfig {
  walkSpeed: number;
  runSpeed: number;
  acceleration: number;
  deceleration: number;
  cameraSmoothing?: number;
  headBobAmplitude?: number;
  headBobFrequency?: number;
  mouseSensitivityYaw: number;
  mouseSensitivityPitch: number;
  touchSensitivityYaw: number;
  touchSensitivityPitch: number;
  maxPitch: number;
  eyeHeight: number;
  playerRadius: number;
  interactDistance: number;
  interactMaxAngle: number;
  maxStepDt: number;
  subStepDistance: number;
  joystickDeadzone: number;
  joystickMaxRadius: number;
}

export interface WorldRect {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type WorldInteractableKind =
  | 'counter'
  | 'shelf'
  | 'shelfSlot'
  | 'chest'
  | 'door'
  | 'npc'
  | 'building';

export interface WorldInteractable {
  id: string;
  kind: WorldInteractableKind;
  position: { x: number; y: number; z: number };
  radius: number;
}

export interface WorldShelfSlot {
  slot: number;
  shelf: number;
  position: { x: number; y: number; z: number };
  radius: number;
}

export interface WorldShopPoints {
  spawn: { x: number; z: number };
  doorOutside: { x: number; z: number };
  doorThreshold: { x: number; z: number };
  doorInside: { x: number; z: number };
  counter: { x: number; z: number };
  shelves: Array<{ x: number; z: number }>;
  exit: { x: number; z: number };
}

export type BuildingMenuId = 'blacksmith' | 'mage_tower' | 'upgrades' | 'gate';

export interface WorldBuilding {
  id: string;
  name: string;
  kind: 'building';
  menu: BuildingMenuId;
  position: { x: number; y: number; z: number };
  radius: number;
}

export interface WorldDoor {
  id: string;
  blockerWhenClosed: WorldRect;
  transitionTime: number;
  autoCloseDelay: number;
  initialOpen: boolean;
}

export interface NpcWaypoint {
  x: number;
  z: number;
  action?: 'door' | 'shelf' | 'counter';
}

export interface NpcRoute {
  id: string;
  kind: 'avenue' | 'shop';
  weight: number;
  waypoints: NpcWaypoint[];
}

export interface WorldConfig {
  spawn: {
    position: { x: number; z: number };
    yaw: number;
    pitch?: number;
  };
  shopSpawn?: {
    position: { x: number; z: number };
    yaw: number;
    pitch?: number;
  };
  walkable: WorldRect[];
  npcWalkable?: WorldRect[];
  blockers: WorldRect[];
  interactables: WorldInteractable[];
  buildings?: WorldBuilding[];
  doors?: WorldDoor[];
  npcRoutes?: NpcRoute[];
  shelfSlots?: WorldShelfSlot[];
  shopSlotOrder?: number[];
  shopPoints?: WorldShopPoints;
}

export type ModelAssetGroup = 'npc' | 'world' | 'prop';

export interface ModelManifestEntry {
  id: string;
  path: string;
  group: ModelAssetGroup;
  required: boolean;
}

export interface ModelsManifest {
  maxConcurrency: number;
  models: ModelManifestEntry[];
}

export interface NpcsConfig {
  maxConcurrent: number;
  initialCount: number;
  spawnInterval: number;
  walkSpeed: number;
  acceleration?: number;
  turnSpeed?: number;
  cornerRadius?: number;
  npcRadius: number;
  waypointThreshold: number;
  shelfPause: { min: number; max: number };
  counterPause: { min: number; max: number };
  avoidDistance: number;
  avoidStrength: number;
  yieldAfterSeconds: number;
  doorTriggerDistance: number;
  eyeHeight: number;
  shopBrowseTime?: number;
  shopCounterWaitMax?: number | null;
  shopAvenuePassersby?: number;
}

export type AudioWaveKind = 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise';

export type AudioFilterKind = 'lowpass' | 'highpass' | 'bandpass';

export interface AudioFilterConfig {
  type: AudioFilterKind;
  freq: number;
}

export interface AudioSfxLayer {
  wave: AudioWaveKind;
  freqStart: number;
  freqEnd: number;
  attack: number;
  sustain: number;
  release: number;
  gain: number;
  delay?: number;
  filter?: AudioFilterConfig;
}

export interface AudioSfxRecipe {
  id: string;
  label: string;
  pitchJitter: number;
  layers: AudioSfxLayer[];
}

export interface AudioMusicVoice {
  name: string;
  wave: Exclude<AudioWaveKind, 'noise'>;
  gain: number;
  filterFreq: number;
  attack?: number;
  release?: number;
  notes: Array<number | null>;
}

export type AudioMusicTrackId = 'city' | 'dungeon';

export interface AudioMusicTrack {
  id: AudioMusicTrackId;
  label: string;
  bpm: number;
  stepsPerBeat: number;
  voices: AudioMusicVoice[];
}

export interface AudioSettingsConfig {
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  storageKey: string;
  maxVoices: number;
  crossfadeSeconds: number;
  stepDistance: number;
  runStepMultiplier: number;
}

export interface AudioConfig {
  settings: AudioSettingsConfig;
  sfx: AudioSfxRecipe[];
  events: Record<string, string>;
  music: Record<AudioMusicTrackId, AudioMusicTrack>;
}
