import { createRng, hashLevelSeed, pick, randInt, shuffle, type Rng } from './rng';
import { getTurnstileArmPositions, inBounds, manhattan, reflectWindDir, samePos } from './rules';
import { solutionUsesMechanism, solveLevel } from './solver';
import {
  DIR_DELTAS,
  type ChimeDef,
  type DeflectorDef,
  type Dir,
  type GargoyleArchetype,
  type GateChannel,
  type GateDef,
  type GridPos,
  type LevelDef,
  type LeverDef,
  type MechanismLink,
  type PlateDef,
  type PortalPairDef,
  type PlayerAction,
  type SecondaryGargoyleDef,
  type SlidingWallDef,
  type SpringDef,
  type TileKind,
  type TrapDoorDef,
  type TurnstileDef,
  type WindVentDef,
} from './types';

export interface CustomLevelOptions {
  boardSize: 5 | 6 | 7 | 8;
  archetype: GargoyleArchetype;
  twinGargoyles: boolean;
  hedges: 'none' | 'few' | 'normal' | 'many';
  walls: 'few' | 'normal' | 'many';
  includeWideWalls: boolean;
  includeEjectable: boolean;
  includeTrapDoors: boolean;
  includePortals: boolean;
  includeGates: boolean;
  includeTurnstiles: boolean;
  includeVents: boolean;
  includeChimes: boolean;
  includeSprings: boolean;
  includeDeflectors: boolean;
  includeMoss: boolean;
  includeStickyMoss: boolean;
  includeCracked: boolean;
  includeDecoy: boolean;
}

export const DEFAULT_CUSTOM_OPTIONS: CustomLevelOptions = {
  boardSize: 6,
  archetype: 'sentinel',
  twinGargoyles: false,
  hedges: 'normal',
  walls: 'normal',
  includeWideWalls: true,
  includeEjectable: true,
  includeTrapDoors: true,
  includePortals: false,
  includeGates: true,
  includeTurnstiles: true,
  includeVents: true,
  includeChimes: true,
  includeSprings: true,
  includeDeflectors: true,
  includeMoss: false,
  includeStickyMoss: true,
  includeCracked: true,
  includeDecoy: false,
};

const COURTYARD_NAMES = [
  'Belfry Courtyard',
  'Sunken Cloister',
  'Ashen Belfry',
  'Iron Grate Sanctum',
  'Obsidian Well',
  'Mossy Nave',
  'Chime Terrace',
  'West Parapet',
  'Quarry Gatehouse',
  'Bellfounder Vault',
  'Watchtower Cistern',
  'Slate Gallery',
  'ChiseledKeep',
  'Gargoyle Roost',
  'Ruin Rampart',
  'Gilded Crypt',
  'Basalt Crossing',
  'Whispering Arcade',
  'Dread Bastion',
  'Echoing Nave',
];

function formatCourtyardName(levelNumber: number, rng: Rng): string {
  const base = COURTYARD_NAMES[(levelNumber - 1 + Math.floor(rng() * 3)) % COURTYARD_NAMES.length];
  return base.replace('ChiseledKeep', 'Chiseled Keep');
}

export function getBoardSizeForLevel(levelNumber: number): number {
  if (levelNumber <= 2) return 5;
  if (levelNumber <= 5) return 6;
  if (levelNumber <= 9) return 7;
  return 8;
}

export function getArchetypeForLevel(levelNumber: number): GargoyleArchetype {
  if (levelNumber === 1) return 'stalker';
  if (levelNumber === 2) return 'sentinel';
  if (levelNumber === 3) return 'skitter';
  if (levelNumber === 4) return 'stalker';
  if (levelNumber === 5) return 'sentinel';
  if (levelNumber === 6) return 'echowing';
  if (levelNumber === 7) return 'skitter';
  const cycle: GargoyleArchetype[] = ['stalker', 'sentinel', 'skitter', 'echowing'];
  return cycle[(levelNumber - 1) % cycle.length];
}

function summarizeMechanics(level: LevelDef): string[] {
  const out: string[] = [];
  if (level.archetype === 'sentinel') out.push('Patrol Gargoyle');
  if (level.secondGargoyle) out.push('Twin Gargoyles');
  if (level.trapDoors && level.trapDoors.length > 0) out.push('Timed Trap Doors');
  if (level.walls.length > 0) out.push('Sliding Walls');
  if (level.walls.some((w) => (w.span ?? 1) > 1)) out.push('Wide Barriers');
  if (level.walls.some((w) => w.ejectable)) out.push('Ejectable Walls');
  if (level.turnstiles.length > 0) out.push('Gear Turnstile');
  if (level.gates.length > 0) out.push('Rune Gates');
  if (level.levers.length > 0) out.push('Levers');
  if (level.plates.length > 0) out.push('Pressure Plates');
  if (level.vents.length > 0) out.push('Wind Vent');
  if (level.chimes.length > 0) out.push('Echo Chime');
  if (level.portals.length > 0) out.push('Portal Arches');
  if (level.springs && level.springs.length > 0) out.push('Spring Launchers');
  if (level.deflectors && level.deflectors.length > 0) out.push('Wind Deflectors');
  let hasMoss = false;
  let hasStickyMoss = false;
  let hasCracked = false;
  let hasDecoy = false;
  for (let z = 0; z < level.size; z++) {
    for (let x = 0; x < level.size; x++) {
      const t = level.tiles[z][x];
      if (t === 'moss') hasMoss = true;
      if (t === 'stickyMoss') hasStickyMoss = true;
      if (t === 'cracked') hasCracked = true;
      if (t === 'decoy') hasDecoy = true;
    }
  }
  if (hasMoss) out.push('Wet Moss');
  if (hasStickyMoss) out.push('Sticky Briar Moss');
  if (hasCracked) out.push('Cracked Slabs');
  if (hasDecoy) out.push('Decoy Pit');
  return out;
}

function isStaticWindBlocker(
  level: LevelDef,
  x: number,
  z: number,
  vents: WindVentDef[] = level.vents
): boolean {
  if (!inBounds(level.size, x, z)) return true;
  if (level.tiles[z][x] === 'pillar') return true;
  if (level.levers.some((l) => l.pos.x === x && l.pos.z === z)) return true;
  if (level.chimes.some((c) => c.pos.x === x && c.pos.z === z)) return true;
  if (vents.some((v) => v.pos.x === x && v.pos.z === z)) return true;
  return false;
}

function hasOpenStaticNeighbor(level: LevelDef, pos: GridPos): boolean {
  if (!inBounds(level.size, pos.x, pos.z) || level.tiles[pos.z][pos.x] === 'pillar') return false;
  for (const d of DIR_DELTAS) {
    const nx = pos.x + d.x;
    const nz = pos.z + d.z;
    if (!isStaticWindBlocker(level, nx, nz)) return true;
  }
  return false;
}

/**
 * Iteratively removes mechanisms that are permanently impossible to trigger or useless
 * due to bushes/pillars/bounds (e.g., wind vents shooting straight into a bush on tile 1,
 * wind deflectors hidden behind a bush where no gust can ever reach them, blocked springs,
 * unreachable portals, or unlinked levers/plates/gates). Re-indexes mechanism links cleanly.
 */
export function pruneImpossibleMechanisms(level: LevelDef): void {
  const originalVentCount = level.vents.length;
  const ventSurvives = new Array<boolean>(originalVentCount).fill(true);

  let vents = level.vents.map((v, origIdx) => ({ v, origIdx }));
  let deflectors = (level.deflectors ?? []).slice();

  // Fixed-point loop: prune dead vents & unreachable/dead-end deflectors
  let changed = true;
  while (changed) {
    changed = false;
    const activeVents = vents.map((e) => e.v);
    const deflectorAt = new Map<string, number>();
    deflectors.forEach((df, i) => deflectorAt.set(`${df.pos.x},${df.pos.z}`, i));

    // 1. Check each vent: can its gust clear step 1 and reach at least 1 non-blocked cell?
    const nextVents: typeof vents = [];
    for (const entry of vents) {
      const { v } = entry;
      const d = DIR_DELTAS[v.dir];
      const nx = v.pos.x + d.x;
      const nz = v.pos.z + d.z;
      if (isStaticWindBlocker(level, nx, nz, activeVents)) {
        ventSurvives[entry.origIdx] = false;
        changed = true;
        continue;
      }
      // If step 1 is a deflector, verify at least one orientation exits to a non-blocked cell
      const dfIdx = deflectorAt.get(`${nx},${nz}`);
      if (dfIdx !== undefined) {
        const out0 = DIR_DELTAS[reflectWindDir(v.dir, 0)];
        const out1 = DIR_DELTAS[reflectWindDir(v.dir, 1)];
        const ok0 = !isStaticWindBlocker(level, nx + out0.x, nz + out0.z, activeVents);
        const ok1 = !isStaticWindBlocker(level, nx + out1.x, nz + out1.z, activeVents);
        if (!ok0 && !ok1) {
          ventSurvives[entry.origIdx] = false;
          changed = true;
          continue;
        }
      }
      nextVents.push(entry);
    }
    vents = nextVents;

    // 2. Trace all rays from surviving vents (branching both deflector orientations)
    const survivingVentsOnly = vents.map((e) => e.v);
    const reachedDeflectorDirs = new Map<number, Set<Dir>>();
    const visitedStates = new Set<string>();
    const queue: Array<{ x: number; z: number; dir: Dir; remaining: number }> = [];

    for (const v of survivingVentsOnly) {
      const maxSteps = Math.max(v.range, deflectors.length > 0 ? v.range + 4 : v.range);
      queue.push({ x: v.pos.x, z: v.pos.z, dir: v.dir, remaining: maxSteps });
    }

    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur.remaining <= 0) continue;
      const d = DIR_DELTAS[cur.dir];
      const nx = cur.x + d.x;
      const nz = cur.z + d.z;
      if (isStaticWindBlocker(level, nx, nz, survivingVentsOnly)) continue;

      const stateKey = `${nx},${nz},${cur.dir}`;
      if (visitedStates.has(stateKey)) continue;
      visitedStates.add(stateKey);

      const dfIdx = deflectorAt.get(`${nx},${nz}`);
      if (dfIdx !== undefined) {
        let dirSet = reachedDeflectorDirs.get(dfIdx);
        if (!dirSet) {
          dirSet = new Set<Dir>();
          reachedDeflectorDirs.set(dfIdx, dirSet);
        }
        dirSet.add(cur.dir);
        for (const orient of [0, 1] as const) {
          const nextDir = reflectWindDir(cur.dir, orient);
          queue.push({ x: nx, z: nz, dir: nextDir, remaining: cur.remaining - 1 });
        }
      } else {
        queue.push({ x: nx, z: nz, dir: cur.dir, remaining: cur.remaining - 1 });
      }
    }

    // Keep only deflectors reachable by a surviving vent ray AND able to deflect into open space
    const nextDeflectors = deflectors.filter((df, idx) => {
      const inDirs = reachedDeflectorDirs.get(idx);
      if (!inDirs || inDirs.size === 0) return false;
      for (const inDir of inDirs) {
        for (const orient of [0, 1] as const) {
          const od = DIR_DELTAS[reflectWindDir(inDir, orient)];
          if (!isStaticWindBlocker(level, df.pos.x + od.x, df.pos.z + od.z, survivingVentsOnly)) {
            return true;
          }
        }
      }
      return false;
    });

    if (nextDeflectors.length !== deflectors.length) {
      deflectors = nextDeflectors;
      changed = true;
    }
  }

  // Remap vent indices in linked mechanisms
  const ventIndexMap = new Map<number, number>();
  vents.forEach((entry, newIdx) => ventIndexMap.set(entry.origIdx, newIdx));

  level.vents = vents.map((e) => e.v);
  level.deflectors = deflectors.length > 0 ? deflectors : undefined;

  const remapLinks = (links: MechanismLink[] | undefined) => {
    if (!links) return undefined;
    const mapped = links.flatMap((link) => {
      if (link.type === 'fireVent') {
        const nextIdx = ventIndexMap.get(link.index);
        if (nextIdx === undefined) return [];
        return [{ ...link, index: nextIdx }];
      }
      if (link.type === 'ringChime' && !level.chimes[link.index]) return [];
      if (link.type === 'rotateTurnstile' && !level.turnstiles[link.index]) return [];
      if (link.type === 'togglePortal' && !level.portals[link.index]) return [];
      return [link];
    });
    return mapped.length > 0 ? mapped : undefined;
  };

  for (const l of level.levers) l.triggers = remapLinks(l.triggers);
  for (const p of level.plates) p.triggers = remapLinks(p.triggers);

  // 3. Prune springs with no reachable entry or no valid landing tile in 1..distance
  if (level.springs) {
    const nextSprings = level.springs.filter((sp) => {
      if (!hasOpenStaticNeighbor(level, sp.pos)) return false;
      const d = DIR_DELTAS[sp.dir];
      for (let dist = Math.max(1, sp.distance); dist >= 1; dist--) {
        const lx = sp.pos.x + d.x * dist;
        const lz = sp.pos.z + d.z * dist;
        const blockedByDeflector =
          level.deflectors?.some((df) => df.pos.x === lx && df.pos.z === lz) ?? false;
        if (!isStaticWindBlocker(level, lx, lz) && !blockedByDeflector) {
          return true;
        }
      }
      return false;
    });
    level.springs = nextSprings.length > 0 ? nextSprings : undefined;
  }

  // 4. Prune portals that are blocked on either end
  if (level.portals.length > 0) {
    const portalIndexMap = new Map<number, number>();
    level.portals = level.portals.flatMap((p, index) => {
      if (!hasOpenStaticNeighbor(level, p.a) || !hasOpenStaticNeighbor(level, p.b)) return [];
      portalIndexMap.set(index, portalIndexMap.size);
      return [p];
    });
    const remapPortalLinks = (links: MechanismLink[] | undefined) =>
      links?.flatMap<MechanismLink>((link) => {
        if (link.type !== 'togglePortal') return [link];
        const index = portalIndexMap.get(link.index);
        return index === undefined ? [] : [{ ...link, index }];
      });
    for (const l of level.levers) l.triggers = remapPortalLinks(l.triggers);
    for (const p of level.plates) p.triggers = remapPortalLinks(p.triggers);
  }

  // 5. Prune unreachable plates and dead levers/plates/gates
  const hasDecoy = level.tiles.some((row) => row.includes('decoy'));
  for (let pass = 0; pass < 2; pass++) {
    level.plates = level.plates.filter((p) => {
      if (!hasOpenStaticNeighbor(level, p.pos)) return false;
      const hasGate = level.gates.some((g) => g.channel === p.channel);
      const hasTrig = Boolean(p.triggers && p.triggers.length > 0);
      return hasGate || hasTrig;
    });
    level.levers = level.levers.filter((l) => {
      const hasGate = level.gates.some((g) => g.channel === l.channel);
      const hasTrig = Boolean(l.triggers && l.triggers.length > 0);
      return hasGate || hasTrig;
    });
    level.gates = level.gates.filter((g) => {
      const hasLever = level.levers.some((l) => l.channel === g.channel);
      const hasPlate = level.plates.some((p) => p.channel === g.channel);
      return hasLever || hasPlate || (g.channel === 0 && hasDecoy);
    });
  }

  level.mechanicsSummary = summarizeMechanics(level);
}

function createEmptyGrid(size: number): TileKind[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 'floor' as TileKind));
}

function markOccupied(set: Set<string>, x: number, z: number): void {
  set.add(`${x},${z}`);
}

function isOccupied(set: Set<string>, x: number, z: number): boolean {
  return set.has(`${x},${z}`);
}

function buildCuratedCandidate(levelNumber: number, seed: number): LevelDef {
  // Hand-structured parametric stone courtyard archetypes rotated/mirrored deterministically
  const rng = createRng(seed);
  const size = getBoardSizeForLevel(levelNumber);
  const archetype = getArchetypeForLevel(levelNumber);
  const tiles = createEmptyGrid(size);

  const variant = levelNumber === 1 ? 0 : (levelNumber - 1) % 6;

  // Trap sits near an edge or alcove for readable funneling
  const trap: GridPos =
    variant % 2 === 0 ? { x: 1, z: 1 } : { x: size - 2, z: 1 };
  tiles[trap.z][trap.x] = 'trap';

  const gargoyleStart: GridPos =
    variant % 2 === 0
      ? { x: Math.min(size - 2, 3), z: Math.min(size - 2, 2) }
      : { x: Math.max(1, size - 4), z: Math.min(size - 2, 2) };

  const walls: SlidingWallDef[] = [];
  const turnstiles: TurnstileDef[] = [];
  const gates: GateDef[] = [];
  const levers: LeverDef[] = [];
  const plates: PlateDef[] = [];
  const vents: WindVentDef[] = [];
  const chimes: ChimeDef[] = [];
  const portals: PortalPairDef[] = [];
  const trapDoors: TrapDoorDef[] = [];
  let secondGargoyle: SecondaryGargoyleDef | undefined;

  const isRight = trap.x > size / 2;
  const dirToTrap: Dir = isRight ? 1 : 3;

  // Add framing stone pillars creating a natural funnel
  if (size === 5) {
    tiles[0][0] = 'pillar';
    tiles[0][4] = 'pillar';
    if (!samePos(trap, { x: 2, z: 0 })) tiles[0][2] = 'pillar';
  }

  // Primary Wind Vent lined up toward the trap row (always gratifying!)
  if (levelNumber === 1) {
    // Clean, iconic first puzzle: slide blocking wall out of the vent lane, lure with chime, blast into trap!
    const ventPos: GridPos = isRight ? { x: 0, z: 1 } : { x: size - 1, z: 1 };
    vents.push({ id: 'v0', pos: ventPos, dir: dirToTrap, power: 3, range: size - 1 });
    walls.push({
      id: 'w0',
      axis: 'z',
      slots: [
        { x: 2, z: 0 },
        { x: 2, z: 1 },
      ],
      initialSlot: 1, // blocks the vent lane initially!
    });
    walls.push({
      id: 'w1',
      axis: 'z',
      slots: [
        { x: 3, z: 2 },
        { x: 3, z: 3 },
      ],
      initialSlot: 1,
    });
    tiles[1][2] = 'floor';
    tiles[0][2] = 'floor';
    gargoyleStart.x = isRight ? 1 : 3;
    gargoyleStart.z = 1;
    // Start gargoyle right on the lane OR 1 step south with pillar sealing southward escape!
    gargoyleStart.z = 2;
    tiles[3][3] = 'pillar';
    walls[1].slots = [
      { x: 2, z: 2 },
      { x: 2, z: 3 },
    ];
    walls[1].initialSlot = 0;
    chimes.push({ id: 'c0', pos: { x: 3, z: 0 } });
  } else if (levelNumber === 2) {
    // Signature Patrol Showcase: Active straight-line Slate Sentinel + wide 2-tile barrier + ejectable wall chute!
    trap.x = 1;
    trap.z = 1;
    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        tiles[z][x] = 'floor';
      }
    }
    tiles[1][1] = 'trap';
    tiles[0][0] = 'pillar';
    tiles[2][0] = 'pillar';
    tiles[3][0] = 'pillar';
    // Ejectable stone wall blocking the patrol corridor right beside the trap (shove it North off the edge!)
    walls.push({
      id: 'w0',
      axis: 'z',
      slots: [
        { x: 2, z: 0 },
        { x: 2, z: 1 },
      ],
      initialSlot: 1,
      ejectable: true,
      ejectEnd: 'start',
    });
    // Bigger wide 2-tile sliding wall that blocks the southern corridor so the Sentinel sweeps straight into the trap!
    walls.push({
      id: 'w1',
      axis: 'z',
      span: 2,
      slots: [
        { x: 3, z: 2 },
        { x: 3, z: 3 },
        { x: 3, z: 4 },
      ],
      initialSlot: 1,
    });
    vents.push({ id: 'v0', pos: { x: 4, z: 1 }, dir: 3, power: 3, range: 4 });
    gargoyleStart.x = 3;
    gargoyleStart.z = 1;
  } else if (levelNumber === 3) {
    // Signature Skitter + Wall Shove & Spring Launcher Showcase (herd the fast sprinter right into the trap!)
    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) tiles[z][x] = 'floor';
    }
    trap.x = 1;
    trap.z = 1;
    tiles[1][1] = 'trap';
    tiles[0][3] = 'pillar';
    tiles[3][3] = 'pillar';
    tiles[2][4] = 'pillar';
    tiles[2][0] = 'pillar';
    gargoyleStart.x = 3;
    gargoyleStart.z = 2;
    // Shoving wall on row 2 pushes Skitter toward the trap row/lane (never crushes!)
    walls.push({
      id: 'w0',
      axis: 'x',
      slots: [
        { x: 1, z: 2 },
        { x: 2, z: 2 },
        { x: 3, z: 2 },
      ],
      initialSlot: 0,
    });
    walls.push({
      id: 'w1',
      axis: 'z',
      span: 2,
      slots: [
        { x: 1, z: 3 },
        { x: 1, z: 4 },
      ],
      initialSlot: 1,
    });
    vents.push({ id: 'v0', pos: { x: 5, z: 1 }, dir: 3, power: 4, range: 5 });
    chimes.push({ id: 'c0', pos: { x: 4, z: 0 } });
  } else if (levelNumber === 4) {
    // Linked mechanisms and timed trap door showcase.
    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) tiles[z][x] = 'floor';
    }
    trap.x = 1;
    trap.z = 1;
    tiles[1][1] = 'trap';
    tiles[0][0] = 'pillar';
    tiles[0][2] = 'pillar';
    tiles[2][0] = 'pillar';
    // Timed trap door directly on the patrol lane — opens every 2 turns!
    trapDoors.push({ id: 'td0', pos: { x: 2, z: 3 }, period: 2, offset: 1 });
    // Wind vent aimed West across row 1 toward trap
    vents.push({ id: 'v0', pos: { x: 5, z: 1 }, dir: 3, power: 4, range: 5 });
    // Pressure plate linked directly to fire Wind Vent v0.
    plates.push({
      id: 'pl0',
      pos: { x: 3, z: 4 },
      channel: 0,
      triggers: [{ type: 'fireVent', index: 0 }],
    });
    gates.push({ id: 'g0', pos: { x: 2, z: 1 }, channel: 0, initiallyClosed: true });
    // Slide this wall south onto the pressure plate -> opens gate AND fires wind vent automatically!
    walls.push({
      id: 'w0',
      axis: 'z',
      slots: [
        { x: 3, z: 3 },
        { x: 3, z: 4 },
      ],
      initialSlot: 0,
    });
    // Lever on channel 0 linked to the chime bell.
    chimes.push({ id: 'c0', pos: { x: 4, z: 0 } });
    levers.push({
      id: 'l0',
      pos: { x: 0, z: 4 },
      channel: 0,
      triggers: [{ type: 'ringChime', index: 0 }],
    });
    gargoyleStart.x = 3;
    gargoyleStart.z = 1;
  } else if (levelNumber === 5) {
    // Signature Twin Gargoyles Showcase (Stalker + Slate Sentinel in a rainy 6x6 courtyard!)
    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) tiles[z][x] = 'floor';
    }
    trap.x = 1;
    trap.z = 1;
    tiles[1][1] = 'trap';
    tiles[0][1] = 'pillar';
    tiles[1][0] = 'pillar';
    tiles[3][4] = 'pillar';
    // Second hazard: cycling timed trap door along southern flank
    trapDoors.push({ id: 'td0', pos: { x: 1, z: 4 }, period: 2, offset: 0 });
    gargoyleStart.x = 3;
    gargoyleStart.z = 1;
    secondGargoyle = {
      start: { x: 3, z: 3 },
      archetype: 'stalker',
    };
    // Wind vent sweeping row 1 West into the trap (for primary Sentinel)
    vents.push({ id: 'v0', pos: { x: 5, z: 1 }, dir: 3, power: 4, range: 5 });
    // Sliding wall on row 3 to shove/herd the second gargoyle toward the trap or timed trap door
    walls.push({
      id: 'w0',
      axis: 'x',
      slots: [
        { x: 1, z: 3 },
        { x: 2, z: 3 },
        { x: 3, z: 3 },
      ],
      initialSlot: 0,
    });
    // Wide ejectable barrier guarding the southeast flank
    walls.push({
      id: 'w1',
      axis: 'z',
      span: 2,
      slots: [
        { x: 4, z: 4 },
        { x: 4, z: 5 },
      ],
      initialSlot: 0,
      ejectable: true,
      ejectEnd: 'end',
    });
  } else {
    // General parametric rich stone courtyard (scales smoothly for Lv 3..∞)
    const tx = trap.x;
    const tz = trap.z;
    const oppX = tx < size / 2 ? size - 1 : 0;
    const towardTrapDir: Dir = tx < size / 2 ? 3 : 1;

    // Place pillars subtly flanking trap
    if (inBounds(size, tx + (tx < size / 2 ? -1 : 1), tz)) {
      tiles[tz][tx + (tx < size / 2 ? -1 : 1)] = 'pillar';
    }
    if (inBounds(size, tx, tz - 1)) {
      tiles[tz - 1][tx] = 'pillar';
    }

    // Wind vent aligned with trap row
    const ventPos: GridPos = { x: oppX, z: tz };
    if (!samePos(ventPos, gargoyleStart) && tiles[ventPos.z][ventPos.x] === 'floor') {
      vents.push({ id: 'v0', pos: ventPos, dir: towardTrapDir, power: Math.min(4, Math.ceil(size / 2)), range: size - 1 });
    }

    // Add a slippery moss patch in front of trap on levels 4+
    if (levelNumber >= 4) {
      const mx = tx + (tx < size / 2 ? 1 : -1);
      if (inBounds(size, mx, tz) && tiles[tz][mx] === 'floor' && !samePos({ x: mx, z: tz }, gargoyleStart)) {
        tiles[tz][mx] = 'moss';
      }
    }

    // Gate blocking the lane + lever to open it
    const gateX = tx + (tx < size / 2 ? 2 : -2);
    if (inBounds(size, gateX, tz) && tiles[tz][gateX] === 'floor' && !samePos({ x: gateX, z: tz }, gargoyleStart)) {
      gates.push({ id: 'g0', pos: { x: gateX, z: tz }, channel: 0, initiallyClosed: true });
      const leverPos: GridPos = { x: Math.min(size - 2, Math.max(1, gateX)), z: Math.min(size - 2, tz + 3) };
      if (!samePos(leverPos, gargoyleStart) && tiles[leverPos.z][leverPos.x] === 'floor') {
        levers.push({ id: 'l0', pos: leverPos, channel: 0 });
      }
    }

    // Chime aligned to pull gargoyle onto the trap row
    const chimeX = Math.min(size - 2, Math.max(1, tx + (tx < size / 2 ? 2 : -2)));
    const chimePos: GridPos = { x: chimeX, z: Math.max(0, tz - 1) };
    if (tiles[chimePos.z][chimePos.x] === 'floor' && !samePos(chimePos, gargoyleStart) && !samePos(chimePos, trap)) {
      chimes.push({ id: 'c0', pos: chimePos });
    }

    // Place a sliding wall on the far side
    const wx = Math.min(size - 2, Math.max(1, tx + (tx < size / 2 ? 1 : -1)));
    const wz = Math.min(size - 2, tz + 2);
    if (tiles[wz][wx] === 'floor' && tiles[wz + 1]?.[wx] === 'floor' && !samePos({ x: wx, z: wz }, gargoyleStart)) {
      walls.push({
        id: 'w0',
        axis: 'z',
        slots: [
          { x: wx, z: wz },
          { x: wx, z: Math.min(size - 1, wz + 1) },
        ],
        initialSlot: 1,
      });
    }

    // Optionally add a portal pair on Lv 7+
    if (levelNumber >= 7 && size >= 7) {
      const pa: GridPos = { x: tx + (tx < size / 2 ? 1 : -1), z: tz };
      const pb: GridPos = { x: Math.max(1, Math.min(size - 2, size - 2 - pa.x)), z: size - 2 };
      if (tiles[pb.z][pb.x] === 'floor' && !samePos(pa, pb) && !samePos(gargoyleStart, pb)) {
        portals.push({ id: 'p0', a: { x: tx + (tx < size / 2 ? 1 : -1), z: tz + 1 }, b: pb });
      }
    }

    // Add cracked slabs on Lv 5+
    if (levelNumber >= 5) {
      const cx = Math.min(size - 1, Math.max(0, Math.floor(size / 2)));
      const cz = Math.min(size - 1, Math.max(0, tz + 2));
      if (tiles[cz][cx] === 'floor' && !samePos({ x: cx, z: cz }, gargoyleStart)) {
        tiles[cz][cx] = 'cracked';
      }
    }

    // Position gargoyle in a lively reachable spot
    const gCandidate: GridPos = {
      x: Math.min(size - 2, Math.max(1, tx + (tx < size / 2 ? 2 : -2))),
      z: Math.min(size - 2, Math.max(1, tz + 1)),
    };
    if (tiles[gCandidate.z][gCandidate.x] === 'floor') {
      gargoyleStart.x = gCandidate.x;
      gargoyleStart.z = gCandidate.z;
    }
  }

  const def: LevelDef = {
    levelNumber,
    seed,
    size,
    name: formatCourtyardName(levelNumber, rng),
    archetype,
    tiles,
    trap,
    gargoyleStart,
    secondGargoyle,
    trapDoors: trapDoors.length > 0 ? trapDoors : undefined,
    walls,
    turnstiles,
    gates,
    levers,
    plates,
    vents,
    chimes,
    portals,
    par: 0,
    maxMoves: 14,
    solution: [],
    mechanicsSummary: [],
  };
  def.initialLeverToggles = [
    levers.some((lever) => lever.channel === 0) && rng() < 0.5,
    levers.some((lever) => lever.channel === 1) && rng() < 0.5,
  ];
  def.mechanicsSummary = summarizeMechanics(def);
  return def;
}

function rotatePos(p: GridPos, size: number, rot: number): GridPos {
  let x = p.x;
  let z = p.z;
  for (let i = 0; i < rot; i++) {
    const nx = size - 1 - z;
    const nz = x;
    x = nx;
    z = nz;
  }
  return { x, z };
}

function rotateLevel(level: LevelDef, rot: number): LevelDef {
  const r = ((rot % 4) + 4) % 4;
  if (r === 0) return level;
  const s = level.size;
  const tiles = createEmptyGrid(s);
  for (let z = 0; z < s; z++) {
    for (let x = 0; x < s; x++) {
      const np = rotatePos({ x, z }, s, r);
      tiles[np.z][np.x] = level.tiles[z][x];
    }
  }
  const walls: SlidingWallDef[] = level.walls.map((w) => {
    const newAxis: 'x' | 'z' = r % 2 === 1 ? (w.axis === 'x' ? 'z' : 'x') : w.axis;
    const span = w.span ?? 1;
    const newSlots = w.slots.map((anchor) => {
      if (span <= 1) return rotatePos(anchor, s, r);
      const cells: GridPos[] = [];
      for (let k = 0; k < span; k++) {
        cells.push(
          rotatePos(
            w.axis === 'x'
              ? { x: anchor.x, z: anchor.z + k }
              : { x: anchor.x + k, z: anchor.z },
            s,
            r
          )
        );
      }
      // Keep canonical anchor at minimum coordinate along the perpendicular span axis
      return {
        x: Math.min(...cells.map((c) => c.x)),
        z: Math.min(...cells.map((c) => c.z)),
      };
    });
    return {
      ...w,
      axis: newAxis,
      slots: newSlots,
    };
  });
  const turnstiles: TurnstileDef[] = level.turnstiles.map((t) => ({
    ...t,
    pos: rotatePos(t.pos, s, r),
    initialDir: ((t.initialDir + r) % 4) as Dir,
  }));
  const gates: GateDef[] = level.gates.map((g) => ({ ...g, pos: rotatePos(g.pos, s, r) }));
  const levers: LeverDef[] = level.levers.map((l) => ({ ...l, pos: rotatePos(l.pos, s, r) }));
  const plates: PlateDef[] = level.plates.map((p) => ({ ...p, pos: rotatePos(p.pos, s, r) }));
  const vents: WindVentDef[] = level.vents.map((v) => ({
    ...v,
    pos: rotatePos(v.pos, s, r),
    dir: ((v.dir + r) % 4) as Dir,
  }));
  const chimes: ChimeDef[] = level.chimes.map((c) => ({ ...c, pos: rotatePos(c.pos, s, r) }));
  const portals: PortalPairDef[] = level.portals.map((p) => ({
    ...p,
    a: rotatePos(p.a, s, r),
    b: rotatePos(p.b, s, r),
  }));
  const trapDoors = level.trapDoors?.map((d) => ({ ...d, pos: rotatePos(d.pos, s, r) }));
  const springs: SpringDef[] | undefined = level.springs?.map((sp) => ({
    ...sp,
    pos: rotatePos(sp.pos, s, r),
    dir: ((sp.dir + r) % 4) as Dir,
  }));
  const deflectors: DeflectorDef[] | undefined = level.deflectors?.map((df) => ({
    ...df,
    pos: rotatePos(df.pos, s, r),
    // Each 90° clockwise rotation flips '/' (0) <-> '\' (1)
    orientation: (r % 2 === 1 ? (df.orientation === 0 ? 1 : 0) : df.orientation) as 0 | 1,
  }));
  const secondGargoyle = level.secondGargoyle
    ? { ...level.secondGargoyle, start: rotatePos(level.secondGargoyle.start, s, r) }
    : undefined;
  return {
    ...level,
    tiles,
    trap: rotatePos(level.trap, s, r),
    gargoyleStart: rotatePos(level.gargoyleStart, s, r),
    secondGargoyle,
    trapDoors,
    walls,
    turnstiles,
    gates,
    levers,
    plates,
    vents,
    chimes,
    portals,
    springs,
    deflectors,
  };
}

function buildRandomCandidate(
  levelNumber: number,
  seed: number,
  custom?: CustomLevelOptions
): LevelDef | null {
  const rng = createRng(seed);
  const size = custom ? custom.boardSize : getBoardSizeForLevel(levelNumber);
  const archetype = custom
    ? custom.archetype
    : levelNumber <= 5
      ? getArchetypeForLevel(levelNumber)
      : pick<GargoyleArchetype>(rng, ['stalker', 'sentinel', 'skitter', 'echowing']);
  const tiles = createEmptyGrid(size);
  const occupied = new Set<string>();

  // 1. Place the Iron-and-Stone Trap (preferring edge/near-corner or central pocket)
  const trapCorners: GridPos[] = [
    { x: 1, z: 1 },
    { x: size - 2, z: 1 },
    { x: 1, z: size - 2 },
    { x: size - 2, z: size - 2 },
    { x: Math.floor(size / 2), z: 1 },
    { x: 1, z: Math.floor(size / 2) },
  ];
  const trap = pick(rng, trapCorners);
  tiles[trap.z][trap.x] = 'trap';
  markOccupied(occupied, trap.x, trap.z);

  // 2. Place Gargoyle at an interesting mid-distance from the trap
  const minDist = levelNumber <= 2 ? 2 : 3;
  const maxDist = Math.min(size + 1, size + 2);
  let gargoyleStart: GridPos = { x: Math.floor(size / 2), z: Math.floor(size / 2) };
  for (let tries = 0; tries < 25; tries++) {
    const cx = randInt(rng, 1, size - 2);
    const cz = randInt(rng, 1, size - 2);
    const d = manhattan({ x: cx, z: cz }, trap);
    if (!isOccupied(occupied, cx, cz) && d >= minDist && d <= maxDist) {
      gargoyleStart = { x: cx, z: cz };
      break;
    }
  }
  if (isOccupied(occupied, gargoyleStart.x, gargoyleStart.z)) return null;
  markOccupied(occupied, gargoyleStart.x, gargoyleStart.z);

  const walls: SlidingWallDef[] = [];
  const turnstiles: TurnstileDef[] = [];
  const gates: GateDef[] = [];
  const levers: LeverDef[] = [];
  const plates: PlateDef[] = [];
  const vents: WindVentDef[] = [];
  const chimes: ChimeDef[] = [];
  const portals: PortalPairDef[] = [];

  // 3. Bushes & connected Hedges (always leave >= 2 open neighbors around trap)
  const pillarCount = custom
    ? custom.hedges === 'none'
      ? 0
      : custom.hedges === 'few'
        ? Math.max(2, Math.floor(size * 0.45))
        : custom.hedges === 'many'
          ? Math.min(Math.floor(size * size * 0.22), size + 4)
          : Math.min(4 + Math.floor(size / 2), Math.floor(size * size * 0.14))
    : Math.max(
        2,
        Math.min(
          Math.floor(size * size * 0.14),
          4 + Math.floor(levelNumber / 3) + randInt(rng, -1, 1)
        )
      );
  const candidates = shuffle(
    rng,
    Array.from({ length: size * size }, (_, i) => ({ x: i % size, z: Math.floor(i / size) }))
  );
  let placedPillars = 0;
  // Seed a nice connected hedge row first when placing several bushes
  if (pillarCount >= 3 && (!custom || custom.hedges === 'normal' || custom.hedges === 'many')) {
    const rowLen = custom?.hedges === 'many' ? Math.min(3, pillarCount) : 2;
    for (const c of candidates) {
      if (placedPillars >= pillarCount) break;
      const horiz = rng() < 0.5;
      const run: GridPos[] = [];
      let ok = true;
      for (let k = 0; k < rowLen; k++) {
        const px = c.x + (horiz ? k : 0);
        const pz = c.z + (horiz ? 0 : k);
        if (!inBounds(size, px, pz) || isOccupied(occupied, px, pz) || manhattan({ x: px, z: pz }, trap) <= 1) {
          ok = false;
          break;
        }
        run.push({ x: px, z: pz });
      }
      if (!ok) continue;
      for (const rp of run) {
        tiles[rp.z][rp.x] = 'pillar';
        markOccupied(occupied, rp.x, rp.z);
        placedPillars++;
      }
      break;
    }
  }
  for (const c of candidates) {
    if (placedPillars >= pillarCount) break;
    if (isOccupied(occupied, c.x, c.z)) continue;
    // Don't choke trap completely
    if (manhattan(c, trap) === 1 && placedPillars >= 1) continue;
    tiles[c.z][c.x] = 'pillar';
    markOccupied(occupied, c.x, c.z);
    placedPillars++;
  }

  // Helper to get free cell
  const takeFree = (filter?: (p: GridPos) => boolean): GridPos | null => {
    for (const c of shuffle(rng, candidates)) {
      if (isOccupied(occupied, c.x, c.z)) continue;
      if (filter && !filter(c)) continue;
      markOccupied(occupied, c.x, c.z);
      return c;
    }
    return null;
  };

  // 4. Sliding stone walls (supports wide 2-tile barriers & ejectable walls!)
  const wantWalls = custom
    ? custom.walls === 'few'
      ? 1
      : custom.walls === 'many'
        ? randInt(rng, 3, size >= 7 ? 4 : 3)
        : randInt(rng, 1, 2)
    : levelNumber === 1
      ? 2
      : Math.max(1, Math.min(3, 1 + Math.floor((levelNumber + 1) / 3) + randInt(rng, -1, 1)));
  for (let wi = 0; wi < wantWalls; wi++) {
    const axis: 'x' | 'z' = rng() < 0.5 ? 'x' : 'z';
    const wantWide = custom
      ? custom.includeWideWalls && wi === 0 && (size >= 6 || rng() < 0.65)
      : levelNumber >= 2 && wi === 0 && rng() < (size >= 6 ? 0.55 : 0.35);
    const span = wantWide ? 2 : 1;
    const maxLen = size >= 7 ? 4 : size >= 6 ? 3 : 2;
    const len = randInt(rng, 2, maxLen);
    for (let tries = 0; tries < 24; tries++) {
      const sx = randInt(rng, 0, size - (axis === 'x' ? len : span));
      const sz = randInt(rng, 0, size - (axis === 'z' ? len : span));
      const slots: GridPos[] = [];
      const claimed: GridPos[] = [];
      let ok = true;
      for (let k = 0; k < len; k++) {
        const ax = sx + (axis === 'x' ? k : 0);
        const az = sz + (axis === 'z' ? k : 0);
        for (let sp = 0; sp < span; sp++) {
          const px = ax + (axis === 'z' ? sp : 0);
          const pz = az + (axis === 'x' ? sp : 0);
          if (!inBounds(size, px, pz) || isOccupied(occupied, px, pz)) {
            ok = false;
            break;
          }
          claimed.push({ x: px, z: pz });
        }
        if (!ok) break;
        slots.push({ x: ax, z: az });
      }
      if (!ok) continue;
      claimed.forEach((p) => markOccupied(occupied, p.x, p.z));

      const touchesStart =
        (axis === 'x' && slots[0].x === 0) || (axis === 'z' && slots[0].z === 0);
      const touchesEnd =
        (axis === 'x' && slots[slots.length - 1].x === size - 1) ||
        (axis === 'z' && slots[slots.length - 1].z === size - 1);
      const allowEject = custom ? custom.includeEjectable : levelNumber >= 2;
      const ejectable = allowEject && (touchesStart || touchesEnd) && rng() < (custom ? 0.85 : 0.65);
      const ejectEnd: 'start' | 'end' = touchesEnd && (!touchesStart || rng() < 0.5) ? 'end' : 'start';

      walls.push({
        id: `w${walls.length}`,
        axis,
        span: span > 1 ? span : undefined,
        ejectable: ejectable || undefined,
        ejectEnd: ejectable ? ejectEnd : undefined,
        slots,
        initialSlot: randInt(rng, 0, slots.length - 1),
      });
      break;
    }
  }

  // 5. Rotating Turnstiles
  const wantTurnstile = custom
    ? custom.includeTurnstiles
    : levelNumber >= 2 && (levelNumber === 2 || rng() < 0.65);
  if (wantTurnstile) {
    const tPos = takeFree(
      (p) =>
        p.x >= 1 &&
        p.x <= size - 2 &&
        p.z >= 1 &&
        p.z <= size - 2 &&
        manhattan(p, trap) >= 2 &&
        manhattan(p, gargoyleStart) >= 2
    );
    if (tPos) {
      const shape: 'I' | 'L' = (custom ? rng() < 0.45 : levelNumber >= 5 && rng() < 0.4) ? 'L' : 'I';
      const initialDir = randInt(rng, 0, 3) as Dir;
      const tDef: TurnstileDef = { id: `t${turnstiles.length}`, pos: tPos, shape, initialDir };
      const arms = getTurnstileArmPositions(tDef, initialDir);
      if (arms.every((a) => inBounds(size, a.x, a.z) && !samePos(a, gargoyleStart) && tiles[a.z][a.x] === 'floor')) {
        turnstiles.push(tDef);
      }
    }
  }

  // 6. Wind Vent (aim toward trap row/col!)
  const wantVent = custom ? custom.includeVents : levelNumber >= 1 && (levelNumber >= 3 || rng() < 0.85);
  if (wantVent) {
    const alignRow = rng() < 0.5;
    let vPos: GridPos | null = null;
    let vDir: Dir = 0;
    if (alignRow) {
      const leftSide = trap.x >= size / 2;
      const vx = leftSide ? randInt(rng, 0, 1) : randInt(rng, size - 2, size - 1);
      vDir = leftSide ? 1 : 3;
      if (!isOccupied(occupied, vx, trap.z)) {
        vPos = { x: vx, z: trap.z };
        markOccupied(occupied, vx, trap.z);
      }
    } else {
      const topSide = trap.z >= size / 2;
      const vz = topSide ? randInt(rng, 0, 1) : randInt(rng, size - 2, size - 1);
      vDir = topSide ? 2 : 0;
      if (!isOccupied(occupied, trap.x, vz)) {
        vPos = { x: trap.x, z: vz };
        markOccupied(occupied, trap.x, vz);
      }
    }
    if (vPos) {
      const d = DIR_DELTAS[vDir];
      const fx = vPos.x + d.x;
      const fz = vPos.z + d.z;
      if (inBounds(size, fx, fz) && tiles[fz][fx] !== 'pillar') {
        vents.push({
          id: `v${vents.length}`,
          pos: vPos,
          dir: vDir,
          power: Math.min(3, 2 + (size >= 7 ? 1 : 0)),
          range: size - 1,
        });
      }
    }
  }

  // Add a second perpendicular wind vent on harder/custom levels!
  if ((custom ? custom.includeVents && size >= 6 : levelNumber >= 6) && rng() < 0.65) {
    const vPos2 = takeFree((p) => {
      if (!(p.x === 0 || p.x === size - 1 || p.z === 0 || p.z === size - 1)) return false;
      const dir: Dir = p.x === 0 ? 1 : p.x === size - 1 ? 3 : p.z === 0 ? 2 : 0;
      const nx = p.x + DIR_DELTAS[dir].x;
      const nz = p.z + DIR_DELTAS[dir].z;
      return inBounds(size, nx, nz) && tiles[nz][nx] !== 'pillar';
    });
    if (vPos2) {
      const dir: Dir =
        vPos2.x === 0 ? 1 : vPos2.x === size - 1 ? 3 : vPos2.z === 0 ? 2 : 0;
      vents.push({
        id: `v${vents.length}`,
        pos: vPos2,
        dir,
        power: 2,
        range: size - 1,
      });
    }
  }

  // 7. Resonance Chime
  const wantChime = custom
    ? custom.includeChimes
    : levelNumber >= 2 && (levelNumber >= 4 || rng() < 0.7);
  if (wantChime) {
    const cPos = takeFree((p) => manhattan(p, trap) >= 1 && manhattan(p, trap) <= 3);
    if (cPos) {
      chimes.push({ id: `c${chimes.length}`, pos: cPos });
    }
    if (size >= 6 && rng() < 0.3) {
      const extraPos = takeFree((p) => manhattan(p, trap) >= 2 && manhattan(p, trap) <= 4);
      if (extraPos) chimes.push({ id: `c${chimes.length}`, pos: extraPos });
    }
  }

  // 8. Retractable Gates + Levers + Pressure Plates
  const wantGates = custom ? custom.includeGates : levelNumber >= 3 && rng() < 0.75;
  if (wantGates) {
    const channel = randInt(rng, 0, 1) as GateChannel;
    const gPos = takeFree((p) => manhattan(p, trap) <= 2 && !samePos(p, gargoyleStart));
    const lPos = takeFree((p) => manhattan(p, gargoyleStart) >= 2);
    if (gPos && lPos) {
      gates.push({ id: `g${gates.length}`, pos: gPos, channel, initiallyClosed: rng() < 0.5 });
      levers.push({ id: `l${levers.length}`, pos: lPos, channel });

      const wantPlate = custom ? rng() < 0.8 : levelNumber >= 5 && rng() < 0.7;
      if (wantPlate) {
        const pChannel: GateChannel =
          (custom ? size >= 7 : levelNumber >= 7) && rng() < 0.5
            ? channel === 0
              ? 1
              : 0
            : channel;
        const pPos = takeFree((p) => manhattan(p, gargoyleStart) <= 3);
        if (pPos) {
          plates.push({ id: `pl${plates.length}`, pos: pPos, channel: pChannel });
          if (pChannel !== channel) {
            const g2 = takeFree((p) => manhattan(p, trap) <= 3);
            const l2 = takeFree();
            if (g2) gates.push({ id: `g${gates.length}`, pos: g2, channel: pChannel, initiallyClosed: rng() < 0.5 });
            if (l2) levers.push({ id: `l${levers.length}`, pos: l2, channel: pChannel });
          }
        }
      }
    }
  }

  // 9. Wet Moss slide tiles
  const wantMoss = custom ? custom.includeMoss : levelNumber >= 4;
  if (wantMoss) {
    const baseMossCount = Math.min(4, 1 + Math.floor((levelNumber - 2) / 2));
    const mossCount = custom
      ? Math.min(4, Math.max(2, Math.floor(size / 2)))
      : randInt(rng, Math.max(1, baseMossCount - 1), Math.min(4, baseMossCount + 1));
    for (let i = 0; i < mossCount; i++) {
      const m = takeFree((p) => manhattan(p, trap) <= 3);
      if (m) tiles[m.z][m.x] = 'moss';
    }
  }

  // 9b. Sticky Briar Moss tiles (holds gargoyle stuck for 1 turn)
  const wantStickyMoss = custom ? custom.includeStickyMoss : levelNumber >= 3 && rng() < 0.78;
  if (wantStickyMoss) {
    const baseStickyCount = Math.min(3, 1 + Math.floor((levelNumber - 2) / 3));
    const stickyCount = custom
      ? Math.min(3, Math.max(1, Math.floor(size / 3)))
      : randInt(rng, 1, Math.min(3, baseStickyCount + 1));
    for (let i = 0; i < stickyCount; i++) {
      const sm = takeFree((p) => manhattan(p, trap) >= 1 && manhattan(p, trap) <= 4);
      if (sm) tiles[sm.z][sm.x] = 'stickyMoss';
    }
  }

  // 10. Cracked crumbling slabs
  const wantCracked = custom ? custom.includeCracked : levelNumber >= 3;
  if (wantCracked) {
    const baseCrackedCount = Math.min(3, 1 + Math.floor((levelNumber - 2) / 3));
    const crackedCount = custom
      ? 2
      : randInt(rng, Math.max(1, baseCrackedCount - 1), Math.min(3, baseCrackedCount + 1));
    for (let i = 0; i < crackedCount; i++) {
      const c = takeFree();
      if (c) tiles[c.z][c.x] = 'cracked';
    }
  }

  // 11. Decoy false trap pit
  const wantDecoy = custom ? custom.includeDecoy : levelNumber >= 6 && rng() < 0.65;
  if (wantDecoy) {
    const d = takeFree((p) => manhattan(p, trap) >= 2 && manhattan(p, gargoyleStart) >= 1);
    if (d) tiles[d.z][d.x] = 'decoy';
  }

  // 12. Paired Portal Arches
  const wantPortals = custom ? custom.includePortals : levelNumber >= 7 && rng() < 0.7;
  if (wantPortals) {
    const pairCount = size >= 6 && rng() < 0.4 ? 2 : 1;
    const colorOffset = randInt(rng, 0, 1);
    for (let i = 0; i < pairCount; i++) {
      const pa = takeFree((p) => (i === 0 ? manhattan(p, trap) <= 2 : manhattan(p, trap) >= 2));
      const pb = takeFree((p) => manhattan(p, pa ?? trap) >= 3);
      if (!pa || !pb) break;
      portals.push({ id: `p${i}`, a: pa, b: pb, color: ((i + colorOffset) % 2) as GateChannel });
    }
  }

  // 13. Timed Trap Doors
  const trapDoors: TrapDoorDef[] = [];
  const wantTrapDoors = custom ? custom.includeTrapDoors : levelNumber >= 6 && rng() < 0.72;
  if (wantTrapDoors) {
    const tdPos = takeFree((p) => manhattan(p, trap) >= 2 && manhattan(p, gargoyleStart) >= 1);
    if (tdPos) {
      trapDoors.push({
        id: 'td0',
        pos: tdPos,
        period: rng() < 0.55 ? 2 : 3,
        offset: randInt(rng, 0, 1),
      });
      if (size >= 7 && rng() < 0.25) {
        const secondPos = takeFree(
          (p) => manhattan(p, trap) >= 2 && manhattan(p, gargoyleStart) >= 1 && manhattan(p, tdPos) >= 2
        );
        if (secondPos) {
          trapDoors.push({
            id: `td${trapDoors.length}`,
            pos: secondPos,
            period: rng() < 0.55 ? 2 : 3,
            offset: randInt(rng, 0, 1),
          });
        }
      }
    }
  }

  // Randomly assign one or more linked mechanisms to levers and pressure plates.
  {
    const sources = [...levers, ...plates];
    const targets: MechanismLink[] = [
      ...vents.map((_, index) => ({ type: 'fireVent' as const, index })),
      ...chimes.map((_, index) => ({ type: 'ringChime' as const, index })),
      ...turnstiles.map((_, index) => ({ type: 'rotateTurnstile' as const, index })),
      ...portals.flatMap((_, index) => [
        { type: 'togglePortal' as const, index, end: 'a' as const },
        { type: 'togglePortal' as const, index, end: 'b' as const },
      ]),
    ];
    if (sources.length > 0 && targets.length > 0) {
      const maxLinksPerSource = Math.min(3, targets.length);
      const unassignedTargets = shuffle(rng, targets);
      let anyLinked = false;
      for (const source of shuffle(rng, sources)) {
        if (rng() >= 0.62) continue;
        if (unassignedTargets.length === 0) break;
        const linkCount = randInt(rng, 1, Math.min(maxLinksPerSource, unassignedTargets.length));
        source.triggers = unassignedTargets.splice(0, linkCount);
        anyLinked = true;
      }
      if (!anyLinked) {
        pick(rng, sources).triggers = [unassignedTargets.shift() ?? pick(rng, targets)];
      }
    }
  }

  // 14b. Spring Launchers (vault gargoyles right over bushes/hedges, walls, or broken slabs)
  const springs: SpringDef[] = [];
  const wantSprings = custom ? custom.includeSprings : levelNumber >= 6 && rng() < 0.72;
  if (wantSprings) {
    const desiredDist = size >= 7 ? 3 : 2;
    let placedSpring: SpringDef | null = null;
    // Prefer placing a spring so it vaults cleanly over a bush/hedge toward the interior or trap
    const shuffledCells = shuffle(rng, candidates);
    for (const c of shuffledCells) {
      if (isOccupied(occupied, c.x, c.z)) continue;
      const dirs = shuffle(rng, [0, 1, 2, 3] as Dir[]);
      for (const dir of dirs) {
        const d = DIR_DELTAS[dir];
        const mid = { x: c.x + d.x, z: c.z + d.z };
        const land = { x: c.x + d.x * desiredDist, z: c.z + d.z * desiredDist };
        if (!inBounds(size, mid.x, mid.z) || !inBounds(size, land.x, land.z)) continue;
        if (tiles[mid.z][mid.x] !== 'pillar') continue;
        if (tiles[land.z][land.x] === 'pillar') continue;
        const hitsTrap = samePos(land, trap);
        if (hitsTrap || !isOccupied(occupied, land.x, land.z) || samePos(land, gargoyleStart)) {
          placedSpring = { id: `sp${springs.length}`, pos: c, dir, distance: desiredDist };
          markOccupied(occupied, c.x, c.z);
          break;
        }
      }
      if (placedSpring) break;
    }
    // Fallback: aim a spring generally toward the trap from a free cell
    if (!placedSpring) {
      for (const c of shuffledCells) {
        if (isOccupied(occupied, c.x, c.z)) continue;
        const dirs = ([0, 1, 2, 3] as Dir[]).sort((a, b) => {
          const da = manhattan({ x: c.x + DIR_DELTAS[a].x * 2, z: c.z + DIR_DELTAS[a].z * 2 }, trap);
          const db = manhattan({ x: c.x + DIR_DELTAS[b].x * 2, z: c.z + DIR_DELTAS[b].z * 2 }, trap);
          return da - db;
        });
        for (const dir of dirs) {
          const d = DIR_DELTAS[dir];
          const land = { x: c.x + d.x * 2, z: c.z + d.z * 2 };
          if (!inBounds(size, land.x, land.z)) continue;
          if (tiles[land.z][land.x] === 'pillar') continue;
          placedSpring = { id: `sp${springs.length}`, pos: c, dir, distance: 2 };
          markOccupied(occupied, c.x, c.z);
          break;
        }
        if (placedSpring) break;
      }
    }
    if (placedSpring) springs.push(placedSpring);
  }

  // 14c. Rotating Wind Deflectors (mirror vanes placed cleanly along an unblocked vent ray!)
  const deflectors: DeflectorDef[] = [];
  const wantDeflectors = custom ? custom.includeDeflectors : levelNumber >= 4 && rng() < 0.75;
  if (wantDeflectors && vents.length > 0) {
    const v = vents[0];
    const d = DIR_DELTAS[v.dir];
    for (let step = 1; step <= Math.min(v.range, size - 2); step++) {
      const tx = v.pos.x + d.x * step;
      const tz = v.pos.z + d.z * step;
      if (!inBounds(size, tx, tz)) break;
      // Stop immediately at any bush/pillar or static vent/chime/lever so deflectors are never hidden behind cover!
      if (
        tiles[tz][tx] === 'pillar' ||
        vents.some((ov) => ov.pos.x === tx && ov.pos.z === tz) ||
        chimes.some((oc) => oc.pos.x === tx && oc.pos.z === tz) ||
        levers.some((ol) => ol.pos.x === tx && ol.pos.z === tz)
      ) {
        break;
      }
      if (step < 2 || isOccupied(occupied, tx, tz) || tiles[tz][tx] !== 'floor') continue;
      if (samePos({ x: tx, z: tz }, trap) || samePos({ x: tx, z: tz }, gargoyleStart)) continue;
      // Ensure at least one reflected direction opens into a non-pillar tile
      const altA: Dir = reflectWindDir(v.dir, 0);
      const altB: Dir = reflectWindDir(v.dir, 1);
      const aOpen =
        inBounds(size, tx + DIR_DELTAS[altA].x, tz + DIR_DELTAS[altA].z) &&
        tiles[tz + DIR_DELTAS[altA].z][tx + DIR_DELTAS[altA].x] !== 'pillar';
      const bOpen =
        inBounds(size, tx + DIR_DELTAS[altB].x, tz + DIR_DELTAS[altB].z) &&
        tiles[tz + DIR_DELTAS[altB].z][tx + DIR_DELTAS[altB].x] !== 'pillar';
      if (!aOpen && !bOpen) continue;
      const initOrient = randInt(rng, 0, 1) as 0 | 1;
      deflectors.push({
        id: `df${deflectors.length}`,
        pos: { x: tx, z: tz },
        orientation: initOrient,
      });
      markOccupied(occupied, tx, tz);
      break;
    }
  }

  // 15. Secondary Gargoyle
  let secondGargoyle: SecondaryGargoyleDef | undefined;
  const wantTwin = custom ? custom.twinGargoyles : levelNumber >= 8 && size >= 7 && rng() < 0.5;
  if (wantTwin) {
    const sPos = takeFree((p) => manhattan(p, trap) >= 2 && manhattan(p, gargoyleStart) >= 2);
    if (sPos) {
      secondGargoyle = {
        start: sPos,
        archetype: pick(rng, ['stalker', 'sentinel', 'skitter']),
      };
    }
  }

  // Prevent walls from spawning on top of mechanisms if a turnstile overlaps
  const def: LevelDef = {
    levelNumber,
    seed,
    size,
    name: formatCourtyardName(levelNumber, rng),
    archetype,
    tiles,
    trap,
    gargoyleStart,
    secondGargoyle,
    trapDoors: trapDoors.length > 0 ? trapDoors : undefined,
    walls,
    turnstiles,
    gates,
    levers,
    plates,
    vents,
    chimes,
    portals,
    springs: springs.length > 0 ? springs : undefined,
    deflectors: deflectors.length > 0 ? deflectors : undefined,
    par: 0,
    maxMoves: 12,
    solution: [],
    mechanicsSummary: [],
  };
  pruneImpossibleMechanisms(def);
  def.initialLeverToggles = [
    def.levers.some((lever) => lever.channel === 0) && rng() < 0.5,
    def.levers.some((lever) => lever.channel === 1) && rng() < 0.5,
  ];
  return def;
}

export function generateLevel(levelNumber: number, salt = 0): LevelDef {
  const safeLevel = Math.max(1, Math.floor(levelNumber));
  const minPar = safeLevel === 1 ? 2 : safeLevel <= 3 ? 2 : safeLevel <= 6 ? 3 : 3;
  const maxSearchDepth = safeLevel <= 3 ? 6 : safeLevel <= 7 ? 7 : 8;
  const buffer = safeLevel <= 2 ? 7 : safeLevel <= 5 ? 6 : safeLevel <= 9 ? 5 : 4;

  // Keep Lv 1..5 curated so players experience every twist cleanly (classic, patrol/wide/eject, skitter/shove, linked mechanisms/trapdoor, twin 2-layer trap!)
  const attempts = safeLevel <= 5 ? 0 : 28;
  let bestFallback: LevelDef | null = null;
  let bestFallbackPar = -1;

  for (let i = 0; i < attempts; i++) {
    const seed = hashLevelSeed(safeLevel, salt * 101 + i + 1);
    const cand = buildRandomCandidate(safeLevel, seed);
    if (!cand) continue;
    const result = solveLevel(cand, { maxDepth: maxSearchDepth, maxNodes: 4500 });
    if (!result.solvable) continue;
    if (!solutionUsesMechanism(result.solution)) continue;

    // Score candidate richness: prefer deeper optimal solutions and variety of mechanics used
    const distinctUsed = new Set(result.solution.map((a) => a.type)).size;
    if (result.par >= minPar && (safeLevel <= 2 || distinctUsed >= 2 || result.par >= 4)) {
      cand.par = result.par;
      cand.maxMoves = result.par + buffer;
      cand.solution = result.solution;
      return cand;
    }

    if (result.par > bestFallbackPar && result.par >= 2) {
      cand.par = result.par;
      cand.maxMoves = result.par + buffer;
      cand.solution = result.solution;
      bestFallback = cand;
      bestFallbackPar = result.par;
    }
  }

  if (bestFallback) return bestFallback;

  // Guaranteed parametric fallback blueprint (rotated deterministically by levelNumber + salt)
  const seed = hashLevelSeed(safeLevel, salt * 37);
  const baseBlueprint = buildCuratedCandidate(safeLevel, seed);
  const rotated = rotateLevel(baseBlueprint, (safeLevel - 1 + salt) % 4);
  const res = solveLevel(rotated, { maxDepth: 9, maxNodes: 6500 });
  if (res.solvable && res.par >= 1) {
    rotated.par = res.par;
    rotated.maxMoves = Math.max(res.par + buffer, res.par + 4);
    rotated.solution = res.solution;
    return rotated;
  }

  // Absolute failsafe: guaranteed 2-move clean wind+wall+chime courtyard scaled to level size
  const size = getBoardSizeForLevel(safeLevel);
  const tiles = createEmptyGrid(size);
  tiles[1][1] = 'trap';
  tiles[0][0] = 'pillar';
  tiles[0][1] = 'pillar';
  tiles[1][0] = 'pillar';
  tiles[2][3] = 'pillar';
  tiles[3][2] = 'pillar';
  const failsafe: LevelDef = {
    levelNumber: safeLevel,
    seed,
    size,
    name: formatCourtyardName(safeLevel, createRng(seed)),
    archetype: getArchetypeForLevel(safeLevel),
    tiles,
    trap: { x: 1, z: 1 },
    gargoyleStart: { x: 2, z: 1 },
    walls: [
      {
        id: 'w0',
        axis: 'z',
        slots: [
          { x: 2, z: 2 },
          { x: 2, z: 3 },
        ],
        initialSlot: 0,
      },
      {
        id: 'w1',
        axis: 'z',
        slots: [
          { x: 3, z: 0 },
          { x: 3, z: 1 },
        ],
        initialSlot: 1,
      },
    ],
    turnstiles: [],
    gates: [],
    levers: [],
    plates: [],
    vents: [{ id: 'v0', pos: { x: size - 1, z: 1 }, dir: 3, power: size - 1, range: size - 1 }],
    chimes: [{ id: 'c0', pos: { x: 1, z: 0 } }],
    portals: [],
    par: 2,
    maxMoves: 2 + buffer,
    solution: [],
    mechanicsSummary: ['Sliding Walls', 'Wind Vent', 'Echo Chime'],
  };
  // Place chime at free tile (2, 0) if no overlap
  tiles[0][2] = 'floor';
  tiles[3][2] = 'floor';
  failsafe.chimes[0].pos = { x: 2, z: 0 };
  const fsRes = solveLevel(failsafe, { maxDepth: 6, maxNodes: 3000 });
  if (fsRes.solvable) {
    failsafe.par = fsRes.par;
    failsafe.solution = fsRes.solution;
    failsafe.maxMoves = Math.max(fsRes.par + buffer, 5);
  }
  return rotateLevel(failsafe, (safeLevel + salt) % 4);
}

/**
 * Generates a verified solvable custom courtyard respecting player-selected
 * board size, gargoyle(s), hedge density, walls, and mechanism toggles.
 */
export interface CustomLevelGenerationProgress {
  tried: number;
  total: number;
  phase: 'searching' | 'simplifying' | 'fallback';
}

const CUSTOM_LEVEL_PRIMARY_ATTEMPTS = 42;
const CUSTOM_LEVEL_SIMPLIFIED_ATTEMPTS = 24;
const CUSTOM_LEVEL_TOTAL_ATTEMPTS =
  CUSTOM_LEVEL_PRIMARY_ATTEMPTS + CUSTOM_LEVEL_SIMPLIFIED_ATTEMPTS;

function createCustomLevelSearch(
  options: CustomLevelOptions,
  levelNumber: number,
  salt: number
): {
  progress: () => CustomLevelGenerationProgress;
  step: () => LevelDef | null;
} {
  const safeLevel = Math.max(1, Math.floor(levelNumber));
  const maxSearchDepth = options.boardSize >= 8 ? 8 : 7;
  const buffer = options.twinGargoyles ? 7 : 6;
  let bestFallback: LevelDef | null = null;
  let bestPar = -1;
  let tried = 0;
  let isDone = false;

  const finalize = (level: LevelDef, par: number, solution: PlayerAction[]) => {
    level.par = par;
    level.maxMoves = par + buffer;
    level.solution = solution;
    level.name = `Custom ${level.name}`;
    return level;
  };

  const simplified: CustomLevelOptions = {
    ...options,
    includeDecoy: false,
    includeCracked: false,
    hedges: options.hedges === 'many' ? 'normal' : options.hedges,
    walls: options.walls === 'many' ? 'normal' : options.walls,
  };

  return {
    progress: () => ({
      tried,
      total: CUSTOM_LEVEL_TOTAL_ATTEMPTS,
      phase:
        tried < CUSTOM_LEVEL_PRIMARY_ATTEMPTS
          ? 'searching'
          : tried < CUSTOM_LEVEL_TOTAL_ATTEMPTS
            ? 'simplifying'
            : 'fallback',
    }),
    step: () => {
      if (isDone) return null;

      if (tried < CUSTOM_LEVEL_PRIMARY_ATTEMPTS) {
        const i = tried++;
        const seed = hashLevelSeed(safeLevel + 77, salt * 131 + i + 1);
        const candidate = buildRandomCandidate(safeLevel, seed, options);
        if (candidate) {
          const result = solveLevel(candidate, { maxDepth: maxSearchDepth, maxNodes: 5500 });
          if (result.solvable && result.par >= 2) {
            isDone = true;
            return finalize(candidate, result.par, result.solution);
          }
          if (result.solvable && result.par > bestPar && result.par >= 1) {
            bestFallback = finalize(candidate, result.par, result.solution);
            bestPar = result.par;
          }
        }
        if (tried === CUSTOM_LEVEL_PRIMARY_ATTEMPTS && bestFallback) {
          isDone = true;
          return bestFallback;
        }
        return null;
      }

      if (tried < CUSTOM_LEVEL_TOTAL_ATTEMPTS) {
        const i = tried++ - CUSTOM_LEVEL_PRIMARY_ATTEMPTS;
        const seed = hashLevelSeed(safeLevel + 193, salt * 97 + i + 1);
        const candidate = buildRandomCandidate(safeLevel, seed, simplified);
        if (candidate) {
          const result = solveLevel(candidate, { maxDepth: 8, maxNodes: 6000 });
          if (result.solvable && result.par >= 1) {
            isDone = true;
            return finalize(candidate, result.par, result.solution);
          }
        }
        return null;
      }

      const fallback = generateLevel(safeLevel, salt + 1);
      fallback.name = `Custom ${fallback.name}`;
      isDone = true;
      return fallback;
    },
  };
}

/**
 * Generates a verified solvable custom level with live progress between layout attempts.
 * Returns null if the caller aborts the search.
 */
export async function generateCustomLevelAsync(
  options: CustomLevelOptions,
  levelNumber = 1,
  salt = 0,
  onProgress?: (progress: CustomLevelGenerationProgress) => void,
  signal?: AbortSignal
): Promise<LevelDef | null> {
  const search = createCustomLevelSearch(options, levelNumber, salt);
  while (true) {
    if (signal?.aborted) return null;
    const progress = search.progress();
    onProgress?.({
      ...progress,
      tried: Math.min(progress.tried + 1, progress.total),
    });
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    if (signal?.aborted) return null;
    const level = search.step();
    if (level) return level;
  }
}

export function generateCustomLevel(
  options: CustomLevelOptions,
  levelNumber = 1,
  salt = 0
): LevelDef {
  const search = createCustomLevelSearch(options, levelNumber, salt);
  while (true) {
    const level = search.step();
    if (level) return level;
  }
}
