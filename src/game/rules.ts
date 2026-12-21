import {
  DIR_DELTAS,
  type Dir,
  type DynamicState,
  type GargoyleArchetype,
  type GargoyleRuntime,
  type GateChannel,
  type GridPos,
  type LevelDef,
  type MechanismLink,
  type PlayerAction,
  type SlidingWallDef,
  type TrapDoorDef,
  type TurnEvent,
  type TurnstileDef,
} from './types';

export function getWallCells(w: SlidingWallDef, slotIndex: number): GridPos[] {
  if (slotIndex < 0 || slotIndex >= w.slots.length) return [];
  const anchor = w.slots[slotIndex];
  const span = w.span ?? 1;
  if (span <= 1) return [anchor];
  const cells: GridPos[] = [anchor];
  for (let k = 1; k < span; k++) {
    cells.push(
      w.axis === 'x'
        ? { x: anchor.x, z: anchor.z + k }
        : { x: anchor.x + k, z: anchor.z }
    );
  }
  return cells;
}

export function getWallEjectDir(w: SlidingWallDef): Dir {
  const end = w.ejectEnd ?? 'end';
  const a = end === 'end' ? w.slots[w.slots.length - 2] ?? w.slots[0] : w.slots[1] ?? w.slots[0];
  const b = end === 'end' ? w.slots[w.slots.length - 1] : w.slots[0];
  const dx = Math.sign(b.x - a.x);
  const dz = Math.sign(b.z - a.z);
  if (dx > 0) return 1;
  if (dx < 0) return 3;
  if (dz > 0) return 2;
  if (dz < 0) return 0;
  return w.axis === 'x' ? 1 : 2;
}

export function canWallEjectOnDelta(w: SlidingWallDef, curSlot: number, delta: number): boolean {
  if (!w.ejectable || curSlot < 0) return false;
  const end = w.ejectEnd ?? 'end';
  if (end === 'end' && delta === 1 && curSlot === w.slots.length - 1) return true;
  if (end === 'start' && delta === -1 && curSlot === 0) return true;
  return false;
}

export function isTrapDoorOpen(door: TrapDoorDef, moves: number): boolean {
  const period = Math.max(2, door.period);
  return (moves + door.offset) % period === 0;
}

export function getOpenTrapDoorAt(
  level: LevelDef,
  moves: number,
  x: number,
  z: number
): TrapDoorDef | null {
  if (!level.trapDoors) return null;
  for (const d of level.trapDoors) {
    if (d.pos.x === x && d.pos.z === z && isTrapDoorOpen(d, moves)) {
      return d;
    }
  }
  return null;
}

function getTrapDoorCycleLength(level: LevelDef): number {
  if (!level.trapDoors || level.trapDoors.length === 0) return 1;
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  let lcm = 1;
  for (const d of level.trapDoors) {
    const p = Math.max(2, d.period);
    lcm = Math.min(12, (lcm * p) / gcd(lcm, p));
  }
  return lcm;
}

export function samePos(a: GridPos, b: GridPos): boolean {
  return a.x === b.x && a.z === b.z;
}

export function inBounds(size: number, x: number, z: number): boolean {
  return x >= 0 && z >= 0 && x < size && z < size;
}

export function manhattan(a: GridPos, b: GridPos): number {
  return Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
}

export function tileIndex(size: number, x: number, z: number): number {
  return z * size + x;
}

export function getTurnstileArmPositions(t: TurnstileDef, dir: Dir): GridPos[] {
  const arms: GridPos[] = [];
  const d0 = DIR_DELTAS[dir];
  arms.push({ x: t.pos.x + d0.x, z: t.pos.z + d0.z });
  if (t.shape === 'L') {
    const d1 = DIR_DELTAS[(dir + 1) % 4];
    arms.push({ x: t.pos.x + d1.x, z: t.pos.z + d1.z });
  } else {
    const d2 = DIR_DELTAS[(dir + 2) % 4];
    arms.push({ x: t.pos.x + d2.x, z: t.pos.z + d2.z });
  }
  return arms;
}

function pickInitialPatrolDir(trap: GridPos, start: GridPos): Dir {
  if (trap.x < start.x && start.x > 0) return 3;
  if (trap.x > start.x) return 1;
  if (trap.z < start.z) return 0;
  return 2;
}

function isGargoyleActive(state: DynamicState, idx: number): boolean {
  if (idx === 0) return !state.primaryCaught;
  const ex = state.extraGargoyles?.[idx - 1];
  return Boolean(ex && !ex.caught);
}

function getGargoyleCount(state: DynamicState): number {
  return 1 + (state.extraGargoyles?.length ?? 0);
}

function getGargoylePos(state: DynamicState, idx: number): GridPos {
  return idx === 0 ? state.gargoyle : state.extraGargoyles![idx - 1].pos;
}

function setGargoylePos(state: DynamicState, idx: number, pos: GridPos): void {
  if (idx === 0) state.gargoyle = pos;
  else state.extraGargoyles![idx - 1].pos = pos;
}

function setGargoyleFacing(state: DynamicState, idx: number, dir: Dir): void {
  if (idx === 0) state.gargoyleFacing = dir;
  else state.extraGargoyles![idx - 1].facing = dir;
}

function getGargoylePatrolDir(state: DynamicState, idx: number): Dir {
  return idx === 0 ? state.patrolDir : state.extraGargoyles![idx - 1].patrolDir;
}

function setGargoylePatrolDir(state: DynamicState, idx: number, dir: Dir): void {
  if (idx === 0) state.patrolDir = dir;
  else state.extraGargoyles![idx - 1].patrolDir = dir;
}

function getGargoyleArchetype(level: LevelDef, state: DynamicState, idx: number): GargoyleArchetype {
  return idx === 0 ? level.archetype : state.extraGargoyles![idx - 1].archetype;
}

function getGargoyleStun(state: DynamicState, idx: number): number {
  return idx === 0 ? state.stunnedTurns : state.extraGargoyles![idx - 1].stunnedTurns;
}

function setGargoyleStun(state: DynamicState, idx: number, v: number): void {
  if (idx === 0) state.stunnedTurns = v;
  else state.extraGargoyles![idx - 1].stunnedTurns = v;
}

function markGargoyleCaught(state: DynamicState, idx: number): void {
  if (idx === 0) state.primaryCaught = true;
  else state.extraGargoyles![idx - 1].caught = true;
}

function areAllGargoylesCaught(state: DynamicState): boolean {
  if (!state.primaryCaught) return false;
  if (state.extraGargoyles) {
    for (const ex of state.extraGargoyles) {
      if (!ex.caught) return false;
    }
  }
  return true;
}

function isAnyOtherGargoyleAt(state: DynamicState, skipIdx: number, x: number, z: number): boolean {
  const count = getGargoyleCount(state);
  for (let i = 0; i < count; i++) {
    if (i === skipIdx || !isGargoyleActive(state, i)) continue;
    const p = getGargoylePos(state, i);
    if (p.x === x && p.z === z) return true;
  }
  return false;
}

export function createInitialState(level: LevelDef): DynamicState {
  const initialPatrol = pickInitialPatrolDir(level.trap, level.gargoyleStart);
  const extraGargoyles: GargoyleRuntime[] | undefined = level.secondGargoyle
    ? [
        {
          pos: { ...level.secondGargoyle.start },
          facing: pickInitialPatrolDir(level.trap, level.secondGargoyle.start),
          patrolDir: pickInitialPatrolDir(level.trap, level.secondGargoyle.start),
          archetype: level.secondGargoyle.archetype,
          caught: false,
          stunnedTurns: 0,
        },
      ]
    : undefined;

  const state: DynamicState = {
    gargoyle: { ...level.gargoyleStart },
    gargoyleFacing: initialPatrol,
    patrolDir: initialPatrol,
    primaryCaught: false,
    extraGargoyles,
    wallSlots: level.walls.map((w) => w.initialSlot),
    turnstileDirs: level.turnstiles.map((t) => t.initialDir),
    leverToggles: [
      level.initialLeverToggles?.[0] ?? false,
      level.initialLeverToggles?.[1] ?? false,
    ],
    channelClosedOverride: [false, false],
    crackedBroken: new Array(level.size * level.size).fill(false),
    moves: 0,
    status: 'playing',
    lastEvent: [],
    bellLureTarget: null,
    stunnedTurns: 0,
    windCooldowns: level.vents.map(() => 0),
    chimeCooldowns: level.chimes.map(() => 0),
    deflectorOrients: level.deflectors?.map((d) => d.orientation),
  };
  state.channelClosedOverride = computeChannelFlips(level, state);
  const next = predictGargoyleNextDir(level, state, 0);
  if (next !== null) {
    state.gargoyleFacing = next;
    state.patrolDir = next;
  }
  if (state.extraGargoyles) {
    for (let i = 0; i < state.extraGargoyles.length; i++) {
      const n2 = predictGargoyleNextDir(level, state, i + 1);
      if (n2 !== null) {
        state.extraGargoyles[i].facing = n2;
        state.extraGargoyles[i].patrolDir = n2;
      }
    }
  }
  return state;
}

export function cloneState(s: DynamicState): DynamicState {
  return {
    gargoyle: { ...s.gargoyle },
    gargoyleFacing: s.gargoyleFacing,
    patrolDir: s.patrolDir,
    primaryCaught: s.primaryCaught,
    extraGargoyles: s.extraGargoyles?.map((ex) => ({
      ...ex,
      pos: { ...ex.pos },
    })),
    wallSlots: s.wallSlots.slice(),
    turnstileDirs: s.turnstileDirs.slice(),
    leverToggles: [s.leverToggles[0], s.leverToggles[1]],
    channelClosedOverride: [s.channelClosedOverride[0], s.channelClosedOverride[1]],
    crackedBroken: s.crackedBroken.slice(),
    moves: s.moves,
    status: s.status,
    lastEvent: [],
    bellLureTarget: s.bellLureTarget ? { ...s.bellLureTarget } : null,
    stunnedTurns: s.stunnedTurns,
    windCooldowns: s.windCooldowns.slice(),
    chimeCooldowns: s.chimeCooldowns.slice(),
    deflectorOrients: s.deflectorOrients?.slice(),
  };
}

function isPlatePressed(
  level: LevelDef,
  state: DynamicState,
  plate: LevelDef['plates'][number]
): boolean {
  const count = getGargoyleCount(state);
  for (let gi = 0; gi < count; gi++) {
    if (isGargoyleActive(state, gi) && samePos(getGargoylePos(state, gi), plate.pos)) {
      return true;
    }
  }
  for (let i = 0; i < level.walls.length; i++) {
    const cells = getWallCells(level.walls[i], state.wallSlots[i]);
    if (cells.some((cell) => samePos(cell, plate.pos))) {
      return true;
    }
  }
  return false;
}

export function computeChannelFlips(level: LevelDef, state: DynamicState): [boolean, boolean] {
  const flips: [boolean, boolean] = [state.leverToggles[0], state.leverToggles[1]];
  for (const plate of level.plates) {
    if (isPlatePressed(level, state, plate)) {
      flips[plate.channel] = !flips[plate.channel];
    }
  }
  return flips;
}

export function isGateClosed(level: LevelDef, state: DynamicState, gateIndex: number): boolean {
  const gate = level.gates[gateIndex];
  const flip = state.channelClosedOverride[gate.channel];
  const desired = flip ? !gate.initiallyClosed : gate.initiallyClosed;
  // Never slam a gate directly onto an active gargoyle
  if (desired) {
    const count = getGargoyleCount(state);
    for (let gi = 0; gi < count; gi++) {
      if (isGargoyleActive(state, gi) && samePos(getGargoylePos(state, gi), gate.pos)) {
        return false;
      }
    }
  }
  return desired;
}

export function isCellSolidForGargoyle(
  level: LevelDef,
  state: DynamicState,
  x: number,
  z: number,
  ignoreBrokenCracked = false
): boolean {
  if (!inBounds(level.size, x, z)) return true;
  const tile = level.tiles[z][x];
  if (tile === 'pillar') return true;
  if (!ignoreBrokenCracked && tile === 'cracked' && state.crackedBroken[tileIndex(level.size, x, z)]) {
    return true;
  }

  for (let i = 0; i < level.walls.length; i++) {
    const cells = getWallCells(level.walls[i], state.wallSlots[i]);
    for (const c of cells) {
      if (c.x === x && c.z === z) return true;
    }
  }

  for (let i = 0; i < level.turnstiles.length; i++) {
    const t = level.turnstiles[i];
    if (t.pos.x === x && t.pos.z === z) return true;
    const arms = getTurnstileArmPositions(t, state.turnstileDirs[i]);
    for (const a of arms) {
      if (a.x === x && a.z === z) return true;
    }
  }

  for (let i = 0; i < level.gates.length; i++) {
    if (level.gates[i].pos.x === x && level.gates[i].pos.z === z && isGateClosed(level, state, i)) {
      return true;
    }
  }

  for (const l of level.levers) {
    if (l.pos.x === x && l.pos.z === z) return true;
  }
  for (const v of level.vents) {
    if (v.pos.x === x && v.pos.z === z) return true;
  }
  for (const c of level.chimes) {
    if (c.pos.x === x && c.pos.z === z) return true;
  }
  if (level.deflectors) {
    for (const df of level.deflectors) {
      if (df.pos.x === x && df.pos.z === z) return true;
    }
  }

  return false;
}

export function isCellSolidForWall(
  level: LevelDef,
  state: DynamicState,
  movingWallIndex: number,
  x: number,
  z: number
): boolean {
  if (!inBounds(level.size, x, z)) return true;
  // Note: walls can shove a gargoyle if the tile behind it is open, but never crush it.
  const tile = level.tiles[z][x];
  if (tile === 'pillar' || tile === 'trap' || tile === 'decoy') return true;
  if (tile === 'cracked' && state.crackedBroken[tileIndex(level.size, x, z)]) return true;
  if (level.trapDoors?.some((d) => d.pos.x === x && d.pos.z === z)) return true;

  for (let i = 0; i < level.walls.length; i++) {
    if (i === movingWallIndex) continue;
    const cells = getWallCells(level.walls[i], state.wallSlots[i]);
    for (const c of cells) {
      if (c.x === x && c.z === z) return true;
    }
  }
  for (let i = 0; i < level.turnstiles.length; i++) {
    const t = level.turnstiles[i];
    if (t.pos.x === x && t.pos.z === z) return true;
    const arms = getTurnstileArmPositions(t, state.turnstileDirs[i]);
    if (arms.some((a) => a.x === x && a.z === z)) return true;
  }
  for (let i = 0; i < level.gates.length; i++) {
    if (level.gates[i].pos.x === x && level.gates[i].pos.z === z && isGateClosed(level, state, i)) {
      return true;
    }
  }
  for (const l of level.levers) {
    if (l.pos.x === x && l.pos.z === z) return true;
  }
  for (const v of level.vents) {
    if (v.pos.x === x && v.pos.z === z) return true;
  }
  for (const c of level.chimes) {
    if (c.pos.x === x && c.pos.z === z) return true;
  }
  for (const p of level.portals) {
    if ((p.a.x === x && p.a.z === z) || (p.b.x === x && p.b.z === z)) return true;
  }
  if (level.springs) {
    for (const sp of level.springs) {
      if (sp.pos.x === x && sp.pos.z === z) return true;
    }
  }
  if (level.deflectors) {
    for (const df of level.deflectors) {
      if (df.pos.x === x && df.pos.z === z) return true;
    }
  }
  return false;
}

export function findPortalExit(level: LevelDef, state: DynamicState, pos: GridPos): GridPos | null {
  for (let i = 0; i < level.portals.length; i++) {
    const p = level.portals[i];
    if (samePos(pos, p.a)) {
      if (
        isPortalEndActive(level, state, i, 'a') &&
        isPortalEndActive(level, state, i, 'b') &&
        !isCellSolidForGargoyle(level, state, p.b.x, p.b.z)
      ) {
        return { ...p.b };
      }
      return null;
    }
    if (samePos(pos, p.b)) {
      if (
        isPortalEndActive(level, state, i, 'b') &&
        isPortalEndActive(level, state, i, 'a') &&
        !isCellSolidForGargoyle(level, state, p.a.x, p.a.z)
      ) {
        return { ...p.a };
      }
      return null;
    }

  }
  return null;
}

export function isPortalEndActive(
  level: LevelDef,
  state: DynamicState,
  portalIndex: number,
  end: 'a' | 'b'
): boolean {
  const isLinked = (source: { triggers?: MechanismLink[] }) =>
    source.triggers?.some(
      (link) => link.type === 'togglePortal' && link.index === portalIndex && link.end === end
    ) ?? false;
  const leverControllers = level.levers.filter(isLinked);
  const plateControllers = level.plates.filter(isLinked);

  return (
    (leverControllers.length === 0 && plateControllers.length === 0) ||
    (leverControllers.every((lever) => state.leverToggles[lever.channel]) &&
      plateControllers.every((plate) => isPlatePressed(level, state, plate)))
  );
}

function advanceAlongDirection(
  level: LevelDef,
  state: DynamicState,
  gargoyleIdx: number,
  start: GridPos,
  dir: Dir,
  maxSteps: number,
  allowHopBroken: boolean,
  events: TurnEvent[],
  usedPortal: { value: boolean }
): {
  end: GridPos;
  path: GridPos[];
  hopped: boolean;
  caught: boolean;
  caughtReason?: 'trap' | 'trapdoor';
  teleported?: { from: GridPos; to: GridPos };
} {
  let cur = { ...start };
  const path: GridPos[] = [{ ...cur }];
  const d = DIR_DELTAS[dir];
  let steps = 0;
  let hopped = false;
  let caught = false;
  let caughtReason: 'trap' | 'trapdoor' | undefined;
  let teleported: { from: GridPos; to: GridPos } | undefined;

  while (steps < maxSteps) {
    let nx = cur.x + d.x;
    let nz = cur.z + d.z;
    if (!inBounds(level.size, nx, nz)) break;

    if (
      allowHopBroken &&
      level.tiles[nz][nx] === 'cracked' &&
      state.crackedBroken[tileIndex(level.size, nx, nz)]
    ) {
      const bx = nx + d.x;
      const bz = nz + d.z;
      if (
        inBounds(level.size, bx, bz) &&
        !isCellSolidForGargoyle(level, state, bx, bz) &&
        !isAnyOtherGargoyleAt(state, gargoyleIdx, bx, bz)
      ) {
        nx = bx;
        nz = bz;
        hopped = true;
      } else {
        break;
      }
    } else if (
      isCellSolidForGargoyle(level, state, nx, nz) ||
      isAnyOtherGargoyleAt(state, gargoyleIdx, nx, nz)
    ) {
      break;
    }

    // Leaving cracked slab breaks it!
    if (level.tiles[cur.z][cur.x] === 'cracked') {
      const idx = tileIndex(level.size, cur.x, cur.z);
      if (!state.crackedBroken[idx]) {
        state.crackedBroken[idx] = true;
        events.push({ kind: 'slabCrack', pos: { ...cur } });
      }
    }

    cur = { x: nx, z: nz };
    path.push({ ...cur });
    steps++;

    if (level.tiles[cur.z][cur.x] === 'trap') {
      caught = true;
      caughtReason = 'trap';
      break;
    }
    if (getOpenTrapDoorAt(level, state.moves, cur.x, cur.z)) {
      caught = true;
      caughtReason = 'trapdoor';
      break;
    }

    if (level.tiles[cur.z][cur.x] === 'decoy') {
      state.leverToggles[0] = !state.leverToggles[0];
      events.push({ kind: 'decoyBounce', pos: { ...cur } });
      const rx = cur.x - d.x;
      const rz = cur.z - d.z;
      if (
        inBounds(level.size, rx, rz) &&
        !isCellSolidForGargoyle(level, state, rx, rz) &&
        !isAnyOtherGargoyleAt(state, gargoyleIdx, rx, rz)
      ) {
        cur = { x: rx, z: rz };
        path.push({ ...cur });
      }
      break;
    }

    if (!usedPortal.value) {
      const exit = findPortalExit(level, state, cur);
      if (exit && !isAnyOtherGargoyleAt(state, gargoyleIdx, exit.x, exit.z)) {
        usedPortal.value = true;
        teleported = { from: { ...cur }, to: { ...exit } };
        cur = { ...exit };
        path.push({ ...cur });
        if (level.tiles[cur.z][cur.x] === 'trap') {
          caught = true;
          caughtReason = 'trap';
          break;
        }
        if (getOpenTrapDoorAt(level, state.moves, cur.x, cur.z)) {
          caught = true;
          caughtReason = 'trapdoor';
          break;
        }
      }
    }

    if (level.tiles[cur.z][cur.x] === 'moss') {
      maxSteps = Math.max(maxSteps, steps + 1);
      events.push({ kind: 'mossSlide', pos: { ...cur }, dir, gargoyleIdx });
      continue;
    }

    if (level.tiles[cur.z][cur.x] === 'stickyMoss') {
      setGargoyleStun(state, gargoyleIdx, 1);
      events.push({ kind: 'stickyHold', pos: { ...cur }, gargoyleIdx });
      break;
    }

    // Spring launcher vaults gargoyle straight over bushes, hedges, walls, and hazards!
    if (level.springs) {
      const springIdx = level.springs.findIndex((s) => samePos(s.pos, cur));
      if (springIdx >= 0) {
        const sp = level.springs[springIdx];
        const sd = DIR_DELTAS[sp.dir];
        let land: GridPos | null = null;
        for (let dist = Math.max(1, sp.distance); dist >= 1; dist--) {
          const lx = cur.x + sd.x * dist;
          const lz = cur.z + sd.z * dist;
          if (
            inBounds(level.size, lx, lz) &&
            !isCellSolidForGargoyle(level, state, lx, lz) &&
            !isAnyOtherGargoyleAt(state, gargoyleIdx, lx, lz)
          ) {
            land = { x: lx, z: lz };
            break;
          }
        }
        if (land) {
          const fromPos = { ...cur };
          cur = land;
          path.push({ ...cur });
          hopped = true;
          events.push({
            kind: 'springLaunch',
            index: springIdx,
            pos: { ...sp.pos },
            from: fromPos,
            to: { ...cur },
            dir: sp.dir,
            gargoyleIdx,
          });
          if (level.tiles[cur.z][cur.x] === 'trap') {
            caught = true;
            caughtReason = 'trap';
            break;
          }
          if (getOpenTrapDoorAt(level, state.moves, cur.x, cur.z)) {
            caught = true;
            caughtReason = 'trapdoor';
            break;
          }
          break;
        }
      }
    }
  }

  // Emit subtle hedge rustle when brushing right next to a bush or hedge
  for (const adj of DIR_DELTAS) {
    const ax = cur.x + adj.x;
    const az = cur.z + adj.z;
    if (inBounds(level.size, ax, az) && level.tiles[az][ax] === 'pillar') {
      events.push({ kind: 'hedgeRustle', pos: { x: ax, z: az } });
      break;
    }
  }

  return { end: cur, path, hopped, caught, caughtReason, teleported };
}

function nearestTrapDistance(level: LevelDef, moves: number, pos: GridPos): number {
  let best = manhattan(pos, level.trap);
  if (level.trapDoors) {
    for (const d of level.trapDoors) {
      if (isTrapDoorOpen(d, moves)) {
        best = Math.min(best, manhattan(pos, d.pos));
      }
    }
  }
  return best;
}

function scoreFleeDestination(
  level: LevelDef,
  state: DynamicState,
  gargoyleIdx: number,
  pos: GridPos,
  depth: number
): number {
  if (level.tiles[pos.z][pos.x] === 'trap' || getOpenTrapDoorAt(level, state.moves, pos.x, pos.z)) {
    return -1000;
  }
  let base = nearestTrapDistance(level, state.moves, pos) * 10;
  if (level.tiles[pos.z][pos.x] === 'decoy') base -= 4;
  if (level.tiles[pos.z][pos.x] === 'cracked') base -= 2;

  if (depth <= 0) return base;

  let bestNext = -500;
  for (let d = 0 as Dir; d < 4; d = (d + 1) as Dir) {
    const delta = DIR_DELTAS[d];
    const nx = pos.x + delta.x;
    const nz = pos.z + delta.z;
    if (!inBounds(level.size, nx, nz)) continue;
    if (isCellSolidForGargoyle(level, state, nx, nz)) continue;
    if (isAnyOtherGargoyleAt(state, gargoyleIdx, nx, nz)) continue;
    const isHazard =
      level.tiles[nz][nx] === 'trap' || Boolean(getOpenTrapDoorAt(level, state.moves, nx, nz));
    const sc = isHazard ? -1000 : nearestTrapDistance(level, state.moves, { x: nx, z: nz }) * 10;
    if (sc > bestNext) bestNext = sc;
  }
  return base + (bestNext < -200 ? -25 : bestNext * 0.6);
}

export function chooseGargoyleDir(
  level: LevelDef,
  state: DynamicState,
  gargoyleIdx = 0
): { dir: Dir | null; willEnterTrap: boolean } {
  if (
    state.status !== 'playing' ||
    !isGargoyleActive(state, gargoyleIdx) ||
    getGargoyleStun(state, gargoyleIdx) > 0
  ) {
    return { dir: null, willEnterTrap: false };
  }

  const start = getGargoylePos(state, gargoyleIdx);
  const archetype = getGargoyleArchetype(level, state, gargoyleIdx);
  const patrolDir = getGargoylePatrolDir(state, gargoyleIdx);
  const allowHop = archetype === 'echowing';
  const lure = state.bellLureTarget;

  // Active straight-line patrol gargoyle ('sentinel'): walks straight & reverses at obstacles!
  if (archetype === 'sentinel' && !lure) {
    const order: Dir[] = [
      patrolDir,
      ((patrolDir + 2) % 4) as Dir,
      ((patrolDir + 1) % 4) as Dir,
      ((patrolDir + 3) % 4) as Dir,
    ];
    for (const d of order) {
      const delta = DIR_DELTAS[d];
      const nx = start.x + delta.x;
      const nz = start.z + delta.z;
      if (!inBounds(level.size, nx, nz)) continue;
      if (isCellSolidForGargoyle(level, state, nx, nz)) continue;
      if (isAnyOtherGargoyleAt(state, gargoyleIdx, nx, nz)) continue;
      let evalPos: GridPos = { x: nx, z: nz };
      const portalOut = findPortalExit(level, state, evalPos);
      if (portalOut && !isAnyOtherGargoyleAt(state, gargoyleIdx, portalOut.x, portalOut.z)) {
        evalPos = portalOut;
      }
      const isTrap =
        level.tiles[evalPos.z][evalPos.x] === 'trap' ||
        Boolean(getOpenTrapDoorAt(level, state.moves, evalPos.x, evalPos.z));
      return { dir: d, willEnterTrap: isTrap };
    }
    return { dir: null, willEnterTrap: false };
  }

  const candidates: Array<{ dir: Dir; score: number; isTrap: boolean }> = [];

  for (let d = 0 as Dir; d < 4; d = (d + 1) as Dir) {
    const delta = DIR_DELTAS[d];
    let nx = start.x + delta.x;
    let nz = start.z + delta.z;
    if (!inBounds(level.size, nx, nz)) continue;

    if (
      allowHop &&
      level.tiles[nz][nx] === 'cracked' &&
      state.crackedBroken[tileIndex(level.size, nx, nz)]
    ) {
      const bx = nx + delta.x;
      const bz = nz + delta.z;
      if (
        inBounds(level.size, bx, bz) &&
        !isCellSolidForGargoyle(level, state, bx, bz) &&
        !isAnyOtherGargoyleAt(state, gargoyleIdx, bx, bz)
      ) {
        nx = bx;
        nz = bz;
      } else {
        continue;
      }
    } else if (
      isCellSolidForGargoyle(level, state, nx, nz) ||
      isAnyOtherGargoyleAt(state, gargoyleIdx, nx, nz)
    ) {
      continue;
    }

    let evalPos: GridPos = { x: nx, z: nz };
    const portalOut = findPortalExit(level, state, evalPos);
    if (portalOut && !isAnyOtherGargoyleAt(state, gargoyleIdx, portalOut.x, portalOut.z)) {
      evalPos = portalOut;
    }

    const isTrap =
      level.tiles[evalPos.z][evalPos.x] === 'trap' ||
      Boolean(getOpenTrapDoorAt(level, state.moves, evalPos.x, evalPos.z));

    if (lure) {
      const score = -manhattan(evalPos, lure) * 10 + (isTrap ? -1 : 0);
      candidates.push({ dir: d, score, isTrap });
      continue;
    }

    if (archetype === 'skitter') {
      let ex = evalPos.x;
      let ez = evalPos.z;
      if (!isTrap) {
        const nx2 = ex + delta.x;
        const nz2 = ez + delta.z;
        if (
          inBounds(level.size, nx2, nz2) &&
          !isCellSolidForGargoyle(level, state, nx2, nz2) &&
          !isAnyOtherGargoyleAt(state, gargoyleIdx, nx2, nz2)
        ) {
          ex = nx2;
          ez = nz2;
        }
      }
      const sc = scoreFleeDestination(level, state, gargoyleIdx, { x: ex, z: ez }, 0);
      const landTrap =
        level.tiles[ez][ex] === 'trap' || Boolean(getOpenTrapDoorAt(level, state.moves, ex, ez));
      candidates.push({ dir: d, score: sc, isTrap: landTrap });
    } else if (archetype === 'echowing') {
      const dist = nearestTrapDistance(level, state.moves, evalPos);
      const curDist = nearestTrapDistance(level, state.moves, start);
      let sc = dist * 8;
      // Gently orbits sideways around the trap instead of hiding rigidly in corners
      if (curDist <= 3 && dist === curDist) sc += 6;
      if (isTrap) sc = -1000;
      candidates.push({ dir: d, score: sc, isTrap });
    } else {
      const sc = scoreFleeDestination(level, state, gargoyleIdx, evalPos, 0);
      candidates.push({ dir: d, score: sc, isTrap });
    }
  }

  if (candidates.length === 0) {
    return { dir: null, willEnterTrap: false };
  }

  const nonTrap = lure ? candidates : candidates.filter((c) => !c.isTrap);
  const pool = nonTrap.length > 0 ? nonTrap : candidates;
  pool.sort((a, b) => b.score - a.score || a.dir - b.dir);
  const best = pool[0];
  return { dir: best.dir, willEnterTrap: best.isTrap };
}

export function predictGargoyleNextDir(
  level: LevelDef,
  state: DynamicState,
  gargoyleIdx = 0
): Dir | null {
  return chooseGargoyleDir(level, state, gargoyleIdx).dir;
}

export function isActionLegal(
  level: LevelDef,
  state: DynamicState,
  action: PlayerAction
): boolean {
  if (state.status !== 'playing') return false;
  switch (action.type) {
    case 'wait':
      return true;
    case 'slideWall': {
      const w = level.walls[action.wallIndex];
      if (!w) return false;
      const curSlot = state.wallSlots[action.wallIndex];
      if (curSlot < 0 || !Number.isInteger(action.delta) || action.delta === 0) return false;

      const direction = Math.sign(action.delta) as 1 | -1;
      const steps = Math.abs(action.delta);
      if (steps === 1 && canWallEjectOnDelta(w, curSlot, direction)) return true;

      const simulated = cloneState(state);
      for (let step = 0; step < steps; step++) {
        const slot = simulated.wallSlots[action.wallIndex];
        const nextSlot = slot + direction;
        if (nextSlot < 0 || nextSlot >= w.slots.length) return false;
        const nextCells = getWallCells(w, nextSlot);
        if (
          !nextCells.every(
            (c) => !isCellSolidForWall(level, simulated, action.wallIndex, c.x, c.z)
          )
        ) {
          return false;
        }

        const from = w.slots[slot];
        const to = w.slots[nextSlot];
        const pushDx = Math.sign(to.x - from.x);
        const pushDz = Math.sign(to.z - from.z);
        const count = getGargoyleCount(simulated);
        for (let gi = 0; gi < count; gi++) {
          if (!isGargoyleActive(simulated, gi)) continue;
          const gp = getGargoylePos(simulated, gi);
          if (!nextCells.some((c) => samePos(c, gp))) continue;
          const bx = gp.x + pushDx;
          const bz = gp.z + pushDz;
          if (
            nextCells.some((c) => c.x === bx && c.z === bz) ||
            !inBounds(level.size, bx, bz) ||
            isCellSolidForGargoyle(level, simulated, bx, bz) ||
            isAnyOtherGargoyleAt(simulated, gi, bx, bz)
          ) {
            return false;
          }
          setGargoylePos(simulated, gi, { x: bx, z: bz });
          if (
            level.tiles[bz][bx] === 'trap' ||
            getOpenTrapDoorAt(level, simulated.moves, bx, bz)
          ) {
            markGargoyleCaught(simulated, gi);
          }
        }
        simulated.wallSlots[action.wallIndex] = nextSlot;
      }
      return true;
    }
    case 'rotateTurnstile': {
      const t = level.turnstiles[action.index];
      if (!t) return false;
      const nextDir = ((state.turnstileDirs[action.index] + 1) % 4) as Dir;
      const nextArms = getTurnstileArmPositions(t, nextDir);
      const count = getGargoyleCount(state);
      for (const a of nextArms) {
        if (!inBounds(level.size, a.x, a.z)) return false;
        if (level.tiles[a.z][a.x] === 'pillar') return false;
        for (let wi = 0; wi < level.walls.length; wi++) {
          const wCells = getWallCells(level.walls[wi], state.wallSlots[wi]);
          if (wCells.some((c) => samePos(c, a))) return false;
        }
        for (let gi = 0; gi < count; gi++) {
          if (isGargoyleActive(state, gi) && samePos(getGargoylePos(state, gi), a)) {
            const td = DIR_DELTAS[nextDir];
            const px = a.x + td.x;
            const pz = a.z + td.z;
            if (
              !inBounds(level.size, px, pz) ||
              isCellSolidForGargoyle(level, state, px, pz) ||
              isAnyOtherGargoyleAt(state, gi, px, pz)
            ) {
              return false;
            }
          }
        }
      }
      return true;
    }
    case 'toggleLever': {
      return Boolean(level.levers[action.index]);
    }
    case 'fireVent': {
      return Boolean(level.vents[action.index]);
    }
    case 'ringChime': {
      return Boolean(level.chimes[action.index]);
    }
    case 'rotateDeflector': {
      return Boolean(level.deflectors && level.deflectors[action.index]);
    }
  }
}

export function listLegalActions(level: LevelDef, state: DynamicState): PlayerAction[] {
  const actions: PlayerAction[] = [];
  for (let i = 0; i < level.walls.length; i++) {
    const slot = state.wallSlots[i];
    if (slot < 0) continue;
    for (let targetSlot = 0; targetSlot < level.walls[i].slots.length; targetSlot++) {
      const delta = targetSlot - slot;
      if (delta === 0) continue;
      const action: PlayerAction = { type: 'slideWall', wallIndex: i, delta };
      if (isActionLegal(level, state, action)) actions.push(action);
    }
    for (const delta of [-1, 1]) {
      const action: PlayerAction = { type: 'slideWall', wallIndex: i, delta };
      if (isActionLegal(level, state, action) && canWallEjectOnDelta(level.walls[i], slot, delta)) {
        actions.push(action);
      }
    }
  }
  for (let i = 0; i < level.turnstiles.length; i++) {
    const a: PlayerAction = { type: 'rotateTurnstile', index: i };
    if (isActionLegal(level, state, a)) actions.push(a);
  }
  for (let i = 0; i < level.levers.length; i++) {
    actions.push({ type: 'toggleLever', index: i });
  }
  for (let i = 0; i < level.vents.length; i++) {
    const a: PlayerAction = { type: 'fireVent', index: i };
    if (isActionLegal(level, state, a)) actions.push(a);
  }
  for (let i = 0; i < level.chimes.length; i++) {
    const a: PlayerAction = { type: 'ringChime', index: i };
    if (isActionLegal(level, state, a)) actions.push(a);
  }
  if (level.deflectors) {
    for (let i = 0; i < level.deflectors.length; i++) {
      actions.push({ type: 'rotateDeflector', index: i });
    }
  }
  actions.push({ type: 'wait' });
  return actions;
}

export function reflectWindDir(dir: Dir, orientation: 0 | 1): Dir {
  // orientation 0 ('/'): N(0)<->E(1), S(2)<->W(3)
  // orientation 1 ('\\'): N(0)<->W(3), S(2)<->E(1)
  if (orientation === 0) {
    return (dir === 0 ? 1 : dir === 1 ? 0 : dir === 2 ? 3 : 2) as Dir;
  }
  return (dir === 0 ? 3 : dir === 3 ? 0 : dir === 2 ? 1 : 2) as Dir;
}

function fireWindVentInternal(
  level: LevelDef,
  state: DynamicState,
  ventIndex: number,
  events: TurnEvent[],
  setCooldown: boolean
): void {
  const v = level.vents[ventIndex];
  if (!v) return;
  if (setCooldown) state.windCooldowns[ventIndex] = 0;
  let curDir: Dir = v.dir;
  let cx = v.pos.x;
  let cz = v.pos.z;
  const lanePath: GridPos[] = [];
  let hitIdx = -1;
  const count = getGargoyleCount(state);
  const visitedDeflectors = new Set<string>();
  const maxSteps = Math.max(v.range, level.deflectors?.length ? v.range + 4 : v.range);

  for (let step = 1; step <= maxSteps; step++) {
    const d = DIR_DELTAS[curDir];
    cx += d.x;
    cz += d.z;
    if (!inBounds(level.size, cx, cz)) break;

    let found = -1;
    for (let gi = 0; gi < count; gi++) {
      if (isGargoyleActive(state, gi) && samePos(getGargoylePos(state, gi), { x: cx, z: cz })) {
        found = gi;
        break;
      }
    }
    if (found >= 0) {
      hitIdx = found;
      lanePath.push({ x: cx, z: cz });
      break;
    }

    // Bend 90 degrees when striking a rotating Wind Deflector mirror vane!
    if (level.deflectors) {
      const dfIdx = level.deflectors.findIndex((df) => df.pos.x === cx && df.pos.z === cz);
      if (dfIdx >= 0) {
        const key = `${cx},${cz},${curDir}`;
        if (visitedDeflectors.has(key)) break;
        visitedDeflectors.add(key);
        lanePath.push({ x: cx, z: cz });
        const orient: 0 | 1 = state.deflectorOrients?.[dfIdx] ?? level.deflectors[dfIdx].orientation;
        curDir = reflectWindDir(curDir, orient);
        continue;
      }
    }

    if (isCellSolidForGargoyle(level, state, cx, cz)) break;
    lanePath.push({ x: cx, z: cz });
  }

  if (hitIdx >= 0) {
    const usedPortal = { value: false };
    const startPos = getGargoylePos(state, hitIdx);
    const res = advanceAlongDirection(
      level,
      state,
      hitIdx,
      startPos,
      curDir,
      v.power,
      false,
      events,
      usedPortal
    );
    setGargoylePos(state, hitIdx, res.end);
    setGargoyleFacing(state, hitIdx, curDir);
    setGargoyleStun(state, hitIdx, 1);
    events.push({
      kind: 'gargoyleMove',
      gargoyleIdx: hitIdx,
      path: res.path,
      facing: curDir,
      hopped: false,
      teleported: res.teleported,
    });
    if (res.caught) {
      markGargoyleCaught(state, hitIdx);
      events.push({
        kind: 'caught',
        pos: { ...res.end },
        gargoyleIdx: hitIdx,
        reason: res.caughtReason ?? 'trap',
      });
    }
  }

  events.push({
    kind: 'windGust',
    index: ventIndex,
    pos: v.pos,
    dir: curDir,
    hit: hitIdx >= 0,
    path: lanePath,
  });
}

function executeLinkedMechanisms(
  level: LevelDef,
  state: DynamicState,
  from: GridPos,
  links: MechanismLink[] | undefined,
  events: TurnEvent[]
): void {
  if (!links || links.length === 0) return;
  for (const link of links) {
    events.push({ kind: 'linkTrigger', from: { ...from }, link });
    if (link.type === 'fireVent' && level.vents[link.index]) {
      fireWindVentInternal(level, state, link.index, events, false);
    } else if (link.type === 'ringChime' && level.chimes[link.index]) {
      const c = level.chimes[link.index];
      state.bellLureTarget = { ...c.pos };
      events.push({ kind: 'chimeRing', index: link.index, pos: c.pos });
    } else if (link.type === 'rotateTurnstile' && level.turnstiles[link.index]) {
      const act: PlayerAction = { type: 'rotateTurnstile', index: link.index };
      if (isActionLegal(level, state, act)) {
        const t = level.turnstiles[link.index];
        const prevDir = state.turnstileDirs[link.index];
        const to = ((prevDir + 1) % 4) as Dir;
        state.turnstileDirs[link.index] = to;
        events.push({ kind: 'turnstileRotate', index: link.index, from: prevDir, to });
        void t;
      }
    }
  }
}

export function applyPlayerAction(
  level: LevelDef,
  prev: DynamicState,
  action: PlayerAction
): DynamicState | null {
  if (!isActionLegal(level, prev, action)) return null;

  const state = cloneState(prev);
  const events: TurnEvent[] = [];
  const oldFlips = computeChannelFlips(level, prev);
  const prevOpenDoors = level.trapDoors?.map((d) => isTrapDoorOpen(d, prev.moves)) ?? [];

  for (let i = 0; i < state.windCooldowns.length; i++) {
    if (state.windCooldowns[i] > 0) state.windCooldowns[i]--;
  }
  for (let i = 0; i < state.chimeCooldowns.length; i++) {
    if (state.chimeCooldowns[i] > 0) state.chimeCooldowns[i]--;
  }

  let steppedPlateIndices: number[] = [];

  switch (action.type) {
    case 'slideWall': {
      const w = level.walls[action.wallIndex];
      const curSlot = state.wallSlots[action.wallIndex];
      const direction = Math.sign(action.delta) as 1 | -1;
      const stepCount = Math.abs(action.delta);
      const originalCells = getWallCells(w, curSlot);

      for (let step = 0; step < stepCount; step++) {
        const slot = state.wallSlots[action.wallIndex];
        const from = w.slots[slot];
        if (canWallEjectOnDelta(w, slot, direction)) {
          state.wallSlots[action.wallIndex] = -1;
          events.push({
            kind: 'wallEject',
            wallIndex: action.wallIndex,
            from,
            dir: getWallEjectDir(w),
          });
          break;
        }

        const nextSlot = slot + direction;
        const to = w.slots[nextSlot];
        const pushDx = Math.sign(to.x - from.x);
        const pushDz = Math.sign(to.z - from.z);
        const nextCells = getWallCells(w, nextSlot);
        state.wallSlots[action.wallIndex] = nextSlot;
        let pushedInfo: { gargoyleIdx: number; from: GridPos; to: GridPos } | undefined;

        const count = getGargoyleCount(state);
        for (let gi = 0; gi < count; gi++) {
          if (!isGargoyleActive(state, gi)) continue;
          const gp = getGargoylePos(state, gi);
          if (!nextCells.some((c) => samePos(c, gp))) continue;

          const gTo = { x: gp.x + pushDx, z: gp.z + pushDz };
          setGargoylePos(state, gi, gTo);
          setGargoyleStun(state, gi, 1);
          pushedInfo = { gargoyleIdx: gi, from: { ...gp }, to: gTo };
          events.push({
            kind: 'gargoyleMove',
            gargoyleIdx: gi,
            path: [{ ...gp }, gTo],
            facing: getGargoylePatrolDir(state, gi),
            hopped: false,
          });
          if (level.tiles[gTo.z][gTo.x] === 'trap') {
            markGargoyleCaught(state, gi);
            events.push({ kind: 'caught', pos: { ...gTo }, gargoyleIdx: gi, reason: 'trap' });
          } else if (getOpenTrapDoorAt(level, state.moves, gTo.x, gTo.z)) {
            markGargoyleCaught(state, gi);
            events.push({ kind: 'caught', pos: { ...gTo }, gargoyleIdx: gi, reason: 'trapdoor' });
          }
        }

        events.push({
          kind: 'wallSlide',
          wallIndex: action.wallIndex,
          from,
          to,
          pushedGargoyle: pushedInfo,
        });
      }

      const finalCells = getWallCells(w, state.wallSlots[action.wallIndex]);
      level.plates.forEach((p, pi) => {
        const wasOn = originalCells.some((c) => samePos(c, p.pos));
        const nowOn = finalCells.some((c) => samePos(c, p.pos));
        if (!wasOn && nowOn) steppedPlateIndices.push(pi);
      });
      break;
    }
    case 'rotateTurnstile': {
      const t = level.turnstiles[action.index];
      const from = state.turnstileDirs[action.index];
      const to = ((from + 1) % 4) as Dir;
      const nextArms = getTurnstileArmPositions(t, to);
      let pushedGargoyle: { from: GridPos; to: GridPos; gargoyleIdx?: number } | undefined;
      const count = getGargoyleCount(state);
      for (const a of nextArms) {
        for (let gi = 0; gi < count; gi++) {
          if (!isGargoyleActive(state, gi) || !samePos(getGargoylePos(state, gi), a)) continue;
          const td = DIR_DELTAS[to];
          const gFrom = { ...getGargoylePos(state, gi) };
          const gTo = { x: a.x + td.x, z: a.z + td.z };
          setGargoylePos(state, gi, gTo);
          pushedGargoyle = { from: gFrom, to: gTo, gargoyleIdx: gi };
          if (level.tiles[gTo.z][gTo.x] === 'trap') {
            markGargoyleCaught(state, gi);
            events.push({ kind: 'caught', pos: { ...gTo }, gargoyleIdx: gi, reason: 'trap' });
          } else if (getOpenTrapDoorAt(level, state.moves, gTo.x, gTo.z)) {
            markGargoyleCaught(state, gi);
            events.push({ kind: 'caught', pos: { ...gTo }, gargoyleIdx: gi, reason: 'trapdoor' });
          }
          break;
        }
      }
      state.turnstileDirs[action.index] = to;
      events.push({ kind: 'turnstileRotate', index: action.index, from, to, pushedGargoyle });
      break;
    }
    case 'toggleLever': {
      const l = level.levers[action.index];
      state.leverToggles[l.channel] = !state.leverToggles[l.channel];
      events.push({ kind: 'leverToggle', index: action.index, channel: l.channel });
      // Linked mechanisms fire immediately when their source is toggled.
      executeLinkedMechanisms(level, state, l.pos, l.triggers, events);
      break;
    }
    case 'fireVent': {
      fireWindVentInternal(level, state, action.index, events, true);
      break;
    }
    case 'ringChime': {
      const c = level.chimes[action.index];
      state.chimeCooldowns[action.index] = 0;
      state.bellLureTarget = { ...c.pos };
      events.push({ kind: 'chimeRing', index: action.index, pos: c.pos });
      break;
    }
    case 'rotateDeflector': {
      const df = level.deflectors?.[action.index];
      if (df) {
        if (!state.deflectorOrients) {
          state.deflectorOrients = level.deflectors!.map((x) => x.orientation);
        }
        const nextOrient: 0 | 1 = state.deflectorOrients[action.index] === 0 ? 1 : 0;
        state.deflectorOrients[action.index] = nextOrient;
        events.push({
          kind: 'deflectorRotate',
          index: action.index,
          pos: { ...df.pos },
          orientation: nextOrient,
        });
      }
      break;
    }
    case 'wait':
      break;
  }

  // Trigger linked mechanisms on newly pressed pressure plates.
  for (const pi of steppedPlateIndices) {
    const plate = level.plates[pi];
    if (plate?.triggers) {
      executeLinkedMechanisms(level, state, plate.pos, plate.triggers, events);
    }
  }

  // Recompute plate-driven gate flips
  const midFlips = computeChannelFlips(level, state);
  state.channelClosedOverride = midFlips;
  for (let ch = 0 as GateChannel; ch <= 1; ch = (ch + 1) as GateChannel) {
    if (midFlips[ch] !== oldFlips[ch]) {
      events.push({ kind: 'gateChange', channel: ch, closed: midFlips[ch] });
    }
  }

  state.moves += 1;

  // Check if any gargoyle is already sitting on a main trap
  const count = getGargoyleCount(state);
  for (let gi = 0; gi < count; gi++) {
    if (isGargoyleActive(state, gi)) {
      const gp = getGargoylePos(state, gi);
      if (level.tiles[gp.z][gp.x] === 'trap') {
        markGargoyleCaught(state, gi);
        events.push({ kind: 'caught', pos: { ...gp }, gargoyleIdx: gi, reason: 'trap' });
      }
    }
  }

  if (areAllGargoylesCaught(state)) {
    state.status = 'won';
    state.bellLureTarget = null;
    state.lastEvent = events;
    return state;
  }

  // Each surviving active gargoyle takes its turn (unless stunned!)
  for (let gi = 0; gi < count; gi++) {
    if (!isGargoyleActive(state, gi)) continue;
    if (getGargoyleStun(state, gi) > 0) {
      setGargoyleStun(state, gi, getGargoyleStun(state, gi) - 1);
      continue;
    }
    const archetype = getGargoyleArchetype(level, state, gi);
    const choice = chooseGargoyleDir(level, state, gi);
    if (choice.dir !== null) {
      const steps =
        archetype === 'skitter' || (archetype === 'echowing' && Boolean(state.bellLureTarget))
          ? 2
          : 1;
      const usedPortal = { value: false };
      const preEventsLen = events.length;
      const res = advanceAlongDirection(
        level,
        state,
        gi,
        getGargoylePos(state, gi),
        choice.dir,
        steps,
        archetype === 'echowing',
        events,
        usedPortal
      );
      setGargoylePos(state, gi, res.end);
      setGargoyleFacing(state, gi, choice.dir);
      const didBounce = events.slice(preEventsLen).some((ev) => ev.kind === 'decoyBounce');
      setGargoylePatrolDir(
        state,
        gi,
        didBounce ? (((choice.dir + 2) % 4) as Dir) : choice.dir
      );
      events.push({
        kind: 'gargoyleMove',
        gargoyleIdx: gi,
        path: res.path,
        facing: choice.dir,
        hopped: res.hopped,
        teleported: res.teleported,
      });
      if (res.caught) {
        markGargoyleCaught(state, gi);
        events.push({
          kind: 'caught',
          pos: { ...res.end },
          gargoyleIdx: gi,
          reason: res.caughtReason ?? 'trap',
        });
      }
    }
  }

  // Clear lure after gargoyles react
  state.bellLureTarget = null;

  // Toggle timed trap doors on the new turn counter & snap any gargoyle standing directly on one!
  if (level.trapDoors) {
    level.trapDoors.forEach((door, di) => {
      const nowOpen = isTrapDoorOpen(door, state.moves);
      if (nowOpen !== prevOpenDoors[di]) {
        events.push({ kind: 'trapDoorToggle', index: di, open: nowOpen });
      }
      if (nowOpen) {
        for (let gi = 0; gi < count; gi++) {
          if (isGargoyleActive(state, gi) && samePos(getGargoylePos(state, gi), door.pos)) {
            markGargoyleCaught(state, gi);
            events.push({
              kind: 'caught',
              pos: { ...door.pos },
              gargoyleIdx: gi,
              reason: 'trapdoor',
            });
          }
        }
      }
    });
  }

  // Recompute plates again after gargoyles move
  const endFlips = computeChannelFlips(level, state);
  for (let ch = 0 as GateChannel; ch <= 1; ch = (ch + 1) as GateChannel) {
    if (endFlips[ch] !== state.channelClosedOverride[ch]) {
      events.push({ kind: 'gateChange', channel: ch, closed: endFlips[ch] });
    }
  }
  state.channelClosedOverride = endFlips;

  if (areAllGargoylesCaught(state)) {
    state.status = 'won';
    state.lastEvent = events;
    return state;
  }

  if (state.status === 'playing') {
    if (isGargoyleActive(state, 0)) {
      state.gargoyleFacing = predictGargoyleNextDir(level, state, 0) ?? state.gargoyleFacing;
    }
    if (state.extraGargoyles) {
      for (let i = 0; i < state.extraGargoyles.length; i++) {
        if (!state.extraGargoyles[i].caught) {
          state.extraGargoyles[i].facing =
            predictGargoyleNextDir(level, state, i + 1) ?? state.extraGargoyles[i].facing;
        }
      }
    }
    if (state.moves >= level.maxMoves) {
      state.status = 'lost';
      events.push({ kind: 'escaped' });
    }
  }

  state.lastEvent = events;
  return state;
}

export function encodeStateKey(state: DynamicState, level?: LevelDef): string {
  let broken = '';
  for (let i = 0; i < state.crackedBroken.length; i++) {
    broken += state.crackedBroken[i] ? '1' : '0';
  }
  const extraKey = state.extraGargoyles
    ? state.extraGargoyles
        .map((ex) => `${ex.pos.x},${ex.pos.z},${ex.patrolDir},${ex.caught ? 1 : 0}`)
        .join(';')
    : '';
  const doorPhase = level ? state.moves % getTrapDoorCycleLength(level) : 0;
  return [
    state.gargoyle.x,
    state.gargoyle.z,
    state.patrolDir,
    state.primaryCaught ? 1 : 0,
    extraKey,
    doorPhase,
    state.wallSlots.join(','),
    state.turnstileDirs.join(','),
    state.leverToggles[0] ? 1 : 0,
    state.leverToggles[1] ? 1 : 0,
    state.windCooldowns.join(','),
    state.chimeCooldowns.join(','),
    state.deflectorOrients?.join(',') ?? '',
    broken,
  ].join('|');
}

export function calculateStars(moves: number, par: number): 1 | 2 | 3 {
  if (moves <= par) return 3;
  if (moves <= par + 2) return 2;
  return 1;
}

export function calculateLevelScore(
  levelNumber: number,
  moves: number,
  par: number,
  streak: number
): number {
  const base = 100 + levelNumber * 25;
  const diff = par - moves;
  const parBonus = diff >= 0 ? 75 + diff * 25 : Math.max(0, 50 + diff * 12);
  const streakBonus = Math.min(streak, 10) * 15;
  return base + parBonus + streakBonus;
}
