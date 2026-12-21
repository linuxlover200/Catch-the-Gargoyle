export type Dir = 0 | 1 | 2 | 3; // 0: North (-z), 1: East (+x), 2: South (+z), 3: West (-x)

export interface GridPos {
  x: number;
  z: number;
}

export type TileKind = 'floor' | 'pillar' | 'trap' | 'moss' | 'stickyMoss' | 'cracked' | 'decoy';

export type GargoyleArchetype = 'stalker' | 'skitter' | 'echowing' | 'sentinel';

export type GateChannel = 0 | 1; // 0: Amber Diamond, 1: Verdigris Circle

export interface SlidingWallDef {
  id: string;
  slots: GridPos[];
  initialSlot: number;
  axis: 'x' | 'z';
  /** Footprint length perpendicular to slide axis (1 = single block, 2 = wide barrier). Defaults to 1. */
  span?: number;
  /** If true, sliding past the ejectEnd slot drops the wall off the board permanently (-1). */
  ejectable?: boolean;
  /** Which end of the rail opens into a stone drop chute ('start' = slot 0, 'end' = last slot). */
  ejectEnd?: 'start' | 'end';
}

export interface TurnstileDef {
  id: string;
  pos: GridPos;
  shape: 'I' | 'L';
  initialDir: Dir;
}

export interface GateDef {
  id: string;
  pos: GridPos;
  channel: GateChannel;
  initiallyClosed: boolean;
}

export type MechanismLink =
  | { type: 'fireVent' | 'ringChime' | 'rotateTurnstile'; index: number }
  | { type: 'togglePortal'; index: number; end: 'a' | 'b' };

export interface TrapDoorDef {
  id: string;
  pos: GridPos;
  /** Number of turns per open/close cycle (>= 2). Open when (moves + offset) % period === 0. */
  period: number;
  offset: number;
}

export interface LeverDef {
  id: string;
  pos: GridPos;
  channel: GateChannel;
  triggers?: MechanismLink[];
}

export interface PlateDef {
  id: string;
  pos: GridPos;
  channel: GateChannel;
  triggers?: MechanismLink[];
}

export interface WindVentDef {
  id: string;
  pos: GridPos;
  dir: Dir;
  power: number;
  range: number;
}

export interface ChimeDef {
  id: string;
  pos: GridPos;
}

export interface PortalPairDef {
  id: string;
  a: GridPos;
  b: GridPos;
  color?: GateChannel;
}

export interface SpringDef {
  id: string;
  pos: GridPos;
  dir: Dir;
  /** Number of tiles the launcher vaults a gargoyle (over bushes, walls, or gaps). */
  distance: number;
}

export interface DeflectorDef {
  id: string;
  pos: GridPos;
  /** 0 = '/' mirror (N<->E, S<->W), 1 = '\\' mirror (N<->W, S<->E) */
  orientation: 0 | 1;
}

export interface SecondaryGargoyleDef {
  start: GridPos;
  archetype: GargoyleArchetype;
}

export interface LevelDef {
  levelNumber: number;
  seed: number;
  size: number;
  name: string;
  archetype: GargoyleArchetype;
  tiles: TileKind[][];
  trap: GridPos;
  gargoyleStart: GridPos;
  secondGargoyle?: SecondaryGargoyleDef;
  trapDoors?: TrapDoorDef[];
  initialLeverToggles?: [boolean, boolean];
  walls: SlidingWallDef[];
  turnstiles: TurnstileDef[];
  gates: GateDef[];
  levers: LeverDef[];
  plates: PlateDef[];
  vents: WindVentDef[];
  chimes: ChimeDef[];
  portals: PortalPairDef[];
  springs?: SpringDef[];
  deflectors?: DeflectorDef[];
  par: number;
  maxMoves: number;
  solution: PlayerAction[];
  mechanicsSummary: string[];
}

export interface GargoyleRuntime {
  pos: GridPos;
  facing: Dir;
  patrolDir: Dir;
  archetype: GargoyleArchetype;
  caught: boolean;
  stunnedTurns: number;
}

export interface DynamicState {
  gargoyle: GridPos;
  gargoyleFacing: Dir;
  /** Heading for straight-line patrol gargoyles ('sentinel'). Reverses when blocked. */
  patrolDir: Dir;
  primaryCaught?: boolean;
  extraGargoyles?: GargoyleRuntime[];
  wallSlots: number[]; // -1 means ejected off the board!
  turnstileDirs: Dir[];
  leverToggles: [boolean, boolean];
  channelClosedOverride: [boolean, boolean];
  crackedBroken: boolean[]; // flattened size*size
  moves: number;
  status: 'playing' | 'won' | 'lost';
  lastEvent: TurnEvent[];
  bellLureTarget: GridPos | null;
  stunnedTurns: number;
  windCooldowns: number[];
  chimeCooldowns: number[];
  deflectorOrients?: Array<0 | 1>;
}

export type PlayerAction =
  | { type: 'slideWall'; wallIndex: number; delta: number }
  | { type: 'rotateTurnstile'; index: number }
  | { type: 'toggleLever'; index: number }
  | { type: 'fireVent'; index: number }
  | { type: 'ringChime'; index: number }
  | { type: 'rotateDeflector'; index: number }
  | { type: 'wait' };

export type TurnEvent =
  | { kind: 'wallSlide'; wallIndex: number; from: GridPos; to: GridPos; pushedGargoyle?: { gargoyleIdx: number; from: GridPos; to: GridPos } }
  | { kind: 'wallEject'; wallIndex: number; from: GridPos; dir: Dir }
  | { kind: 'turnstileRotate'; index: number; from: Dir; to: Dir; pushedGargoyle?: { from: GridPos; to: GridPos; gargoyleIdx?: number } }
  | { kind: 'leverToggle'; index: number; channel: GateChannel }
  | { kind: 'gateChange'; channel: GateChannel; closed: boolean }
  | { kind: 'linkTrigger'; from: GridPos; link: MechanismLink }
  | { kind: 'windGust'; index: number; pos: GridPos; dir: Dir; hit: boolean; path: GridPos[] }
  | { kind: 'chimeRing'; index: number; pos: GridPos }
  | { kind: 'gargoyleMove'; gargoyleIdx?: number; path: GridPos[]; facing: Dir; hopped: boolean; teleported?: { from: GridPos; to: GridPos } }
  | { kind: 'slabCrack'; pos: GridPos }
  | { kind: 'decoyBounce'; pos: GridPos }
  | { kind: 'springLaunch'; index: number; pos: GridPos; from: GridPos; to: GridPos; dir: Dir; gargoyleIdx?: number }
  | { kind: 'deflectorRotate'; index: number; pos: GridPos; orientation: 0 | 1 }
  | { kind: 'mossSlide'; pos: GridPos; dir: Dir; gargoyleIdx?: number }
  | { kind: 'stickyHold'; pos: GridPos; gargoyleIdx?: number }
  | { kind: 'hedgeRustle'; pos: GridPos }
  | { kind: 'trapDoorToggle'; index: number; open: boolean }
  | { kind: 'caught'; pos: GridPos; gargoyleIdx?: number; reason?: 'trap' | 'trapdoor' }
  | { kind: 'escaped' };

export interface GargoyleMeta {
  archetype: GargoyleArchetype;
  label: string;
  trait: string;
  eyeHex: number;
  stoneHex: number;
  accentCss: string;
}

export const GARGOYLE_META: Record<GargoyleArchetype, GargoyleMeta> = {
  stalker: {
    archetype: 'stalker',
    label: 'Granite Stalker',
    trait: 'Flees away from the trap',
    eyeHex: 0xf4a63a,
    stoneHex: 0x7b7f84,
    accentCss: '#f4a63a',
  },
  skitter: {
    archetype: 'skitter',
    label: 'Basalt Skitter',
    trait: 'Dashes 2 tiles straight when fleeing',
    eyeHex: 0x4ec4a2,
    stoneHex: 0x5c6469,
    accentCss: '#4ec4a2',
  },
  echowing: {
    archetype: 'echowing',
    label: 'Sandstone Echo-Wing',
    trait: 'Darts 2 steps to chimes & glides over gaps',
    eyeHex: 0x6ba7e8,
    stoneHex: 0x8f8574,
    accentCss: '#6ba7e8',
  },
  sentinel: {
    archetype: 'sentinel',
    label: 'Slate Sentinel',
    trait: 'Patrols straight lines; reverses at obstacles',
    eyeHex: 0xbfa3f2,
    stoneHex: 0x6c7380,
    accentCss: '#bfa3f2',
  },
};

export const DIR_DELTAS: ReadonlyArray<GridPos> = [
  { x: 0, z: -1 }, // N
  { x: 1, z: 0 },  // E
  { x: 0, z: 1 },  // S
  { x: -1, z: 0 }, // W
];
