import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlayerAction,
  calculateLevelScore,
  calculateStars,
  createInitialState,
  findPortalExit,
  getWallCells,
  isActionLegal,
  isGateClosed,
  isPortalEndActive,
  listLegalActions,
  predictGargoyleNextDir,
  reflectWindDir,
} from './rules';
import {
  DEFAULT_CUSTOM_OPTIONS,
  generateCustomLevelAsync,
  generateCustomLevel,
  generateLevel,
  getArchetypeForLevel,
  getBoardSizeForLevel,
  pruneImpossibleMechanisms,
} from './generator';
import { solveLevel } from './solver';
import type { LevelDef, TileKind } from './types';

function makeEmptyLevel(size = 5): LevelDef {
  const tiles: TileKind[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => 'floor' as TileKind)
  );
  tiles[1][1] = 'trap';
  return {
    levelNumber: 1,
    seed: 1,
    size,
    name: 'Test Yard',
    archetype: 'stalker',
    tiles,
    trap: { x: 1, z: 1 },
    gargoyleStart: { x: 3, z: 1 },
    walls: [],
    turnstiles: [],
    gates: [],
    levers: [],
    plates: [],
    vents: [],
    chimes: [],
    portals: [],
    par: 1,
    maxMoves: 10,
    solution: [],
    mechanicsSummary: [],
  };
}

test('wind vent pushes gargoyle into trap and wins immediately', () => {
  const level = makeEmptyLevel(5);
  level.vents.push({ id: 'v0', pos: { x: 4, z: 1 }, dir: 3, power: 2, range: 4 });
  const s0 = createInitialState(level);
  const s1 = applyPlayerAction(level, s0, { type: 'fireVent', index: 0 });
  assert.ok(s1);
  assert.equal(s1.status, 'won');
  assert.deepEqual(s1.gargoyle, { x: 1, z: 1 });
});

test('sliding wall onto pressure plate toggles linked gate', () => {
  const level = makeEmptyLevel(5);
  level.gates.push({ id: 'g0', pos: { x: 2, z: 2 }, channel: 0, initiallyClosed: true });
  level.plates.push({ id: 'pl0', pos: { x: 0, z: 3 }, channel: 0 });
  level.walls.push({
    id: 'w0',
    axis: 'z',
    slots: [
      { x: 0, z: 2 },
      { x: 0, z: 3 },
    ],
    initialSlot: 0,
  });
  const s0 = createInitialState(level);
  assert.equal(isGateClosed(level, s0, 0), true);
  const s1 = applyPlayerAction(level, s0, { type: 'slideWall', wallIndex: 0, delta: 1 });
  assert.ok(s1);
  assert.equal(isGateClosed(level, s1, 0), false);
});

test('wet moss slides gargoyle continuously along direction of travel', () => {
  const level = makeEmptyLevel(6);
  level.trap = { x: 1, z: 1 };
  level.gargoyleStart = { x: 4, z: 1 };
  level.tiles[1][3] = 'moss';
  level.tiles[1][2] = 'moss';
  level.vents.push({ id: 'v0', pos: { x: 5, z: 1 }, dir: 3, power: 1, range: 4 });
  const s0 = createInitialState(level);
  const s1 = applyPlayerAction(level, s0, { type: 'fireVent', index: 0 });
  assert.ok(s1);
  assert.equal(s1.status, 'won');
  assert.deepEqual(s1.gargoyle, { x: 1, z: 1 });
});

test('portal teleports gargoyle directly into trap when aligned', () => {
  const level = makeEmptyLevel(5);
  level.trap = { x: 1, z: 1 };
  level.gargoyleStart = { x: 3, z: 3 };
  level.portals.push({ id: 'p0', a: { x: 2, z: 3 }, b: { x: 1, z: 1 } });
  level.vents.push({ id: 'v0', pos: { x: 4, z: 3 }, dir: 3, power: 1, range: 4 });
  const s0 = createInitialState(level);
  const s1 = applyPlayerAction(level, s0, { type: 'fireVent', index: 0 });
  assert.ok(s1);
  assert.equal(s1.status, 'won');
});

test('portal pairs require both independently controlled ends to be active', () => {
  const level = makeEmptyLevel(6);
  level.levers.push({
    id: 'l0',
    pos: { x: 0, z: 5 },
    channel: 0,
    triggers: [
      { type: 'togglePortal', index: 0, end: 'a' },
      { type: 'togglePortal', index: 1, end: 'a' },
    ],
  });
  level.levers.push({
    id: 'l1',
    pos: { x: 5, z: 5 },
    channel: 1,
    triggers: [
      { type: 'togglePortal', index: 0, end: 'b' },
      { type: 'togglePortal', index: 1, end: 'b' },
    ],
  });
  level.portals.push(
    { id: 'p0', a: { x: 1, z: 4 }, b: { x: 4, z: 4 }, color: 0 },
    { id: 'p1', a: { x: 1, z: 3 }, b: { x: 4, z: 3 }, color: 1 }
  );
  const s0 = createInitialState(level);
  assert.equal(findPortalExit(level, s0, level.portals[0].a), null);
  const s1 = applyPlayerAction(level, s0, { type: 'toggleLever', index: 0 });
  assert.ok(s1);
  assert.equal(findPortalExit(level, s1, level.portals[0].a), null);
  const s2 = applyPlayerAction(level, s1, { type: 'toggleLever', index: 1 });
  assert.ok(s2);
  assert.deepEqual(findPortalExit(level, s2, level.portals[0].a), level.portals[0].b);
  assert.deepEqual(findPortalExit(level, s2, level.portals[1].a), level.portals[1].b);
  assert.ok(s1.lastEvent.some((ev) => ev.kind === 'linkTrigger'));
});

test('a same-channel pressure plate toggles a lever-linked portal through the shared channel', () => {
  const level = makeEmptyLevel(6);
  level.initialLeverToggles = [true, false];
  level.levers.push({
    id: 'l0',
    pos: { x: 0, z: 5 },
    channel: 0,
    triggers: [{ type: 'togglePortal', index: 0, end: 'a' }],
  });
  level.plates.push({ id: 'pl0', pos: { x: 0, z: 3 }, channel: 0 });
  level.walls.push({
    id: 'w0',
    axis: 'x',
    slots: [{ x: 0, z: 3 }],
    initialSlot: 0,
  });
  level.portals.push({ id: 'p0', a: { x: 2, z: 3 }, b: { x: 4, z: 2 } });

  const s0 = createInitialState(level);
  assert.equal(s0.leverToggles[0], true);
  assert.equal(s0.channelClosedOverride[0], false);
  assert.equal(isPortalEndActive(level, s0, 0, 'a'), false);

  const s1 = applyPlayerAction(level, s0, { type: 'toggleLever', index: 0 });
  assert.ok(s1);
  assert.equal(s1.channelClosedOverride[0], true);
  assert.equal(isPortalEndActive(level, s1, 0, 'a'), true);
});

test('gargoyle direction prediction follows the actual turn after activating a linked portal end', () => {
  const level = makeEmptyLevel(5);
  level.trap = { x: 4, z: 2 };
  level.gargoyleStart = { x: 2, z: 2 };
  level.levers.push({
    id: 'l0',
    pos: { x: 0, z: 4 },
    channel: 0,
    triggers: [{ type: 'togglePortal', index: 0, end: 'a' }],
  });
  level.portals.push({ id: 'p0', a: { x: 3, z: 2 }, b: { x: 0, z: 0 } });

  const s0 = createInitialState(level);
  assert.equal(findPortalExit(level, s0, level.portals[0].a), null);
  const s1 = applyPlayerAction(level, s0, { type: 'toggleLever', index: 0 });
  assert.ok(s1);
  assert.deepEqual(findPortalExit(level, s1, level.portals[0].a), level.portals[0].b);
  const predicted = predictGargoyleNextDir(level, s1);
  const s2 = applyPlayerAction(level, s1, { type: 'wait' });
  assert.ok(s2);
  const actualMove = s2.lastEvent.find((ev) => ev.kind === 'gargoyleMove');
  assert.ok(actualMove && actualMove.kind === 'gargoyleMove');
  assert.equal(actualMove.facing, predicted);
});

test('chime bell lures gargoyle toward the bell instead of fleeing trap', () => {
  const level = makeEmptyLevel(5);
  level.trap = { x: 1, z: 1 };
  level.gargoyleStart = { x: 3, z: 1 };
  level.chimes.push({ id: 'c0', pos: { x: 0, z: 1 } });
  const s0 = createInitialState(level);
  const s1 = applyPlayerAction(level, s0, { type: 'ringChime', index: 0 });
  assert.ok(s1);
  assert.deepEqual(s1.gargoyle, { x: 2, z: 1 });
});

test('loss condition triggers cleanly when move limit is reached', () => {
  const level = makeEmptyLevel(5);
  level.maxMoves = 2;
  const s0 = createInitialState(level);
  const s1 = applyPlayerAction(level, s0, { type: 'wait' });
  assert.ok(s1);
  assert.equal(s1.status, 'playing');
  const s2 = applyPlayerAction(level, s1, { type: 'wait' });
  assert.ok(s2);
  assert.equal(s2.status, 'lost');
});

test('procedural generator creates solvable levels across levels 1 to 16 with ramping size and archetypes', () => {
  assert.equal(getBoardSizeForLevel(1), 5);
  assert.equal(getBoardSizeForLevel(3), 6);
  assert.equal(getBoardSizeForLevel(6), 7);
  assert.equal(getBoardSizeForLevel(10), 8);
  assert.equal(getArchetypeForLevel(1), 'stalker');
  assert.equal(getArchetypeForLevel(2), 'sentinel');
  assert.equal(getArchetypeForLevel(3), 'skitter');
  assert.equal(getArchetypeForLevel(5), 'sentinel');
  assert.equal(getArchetypeForLevel(6), 'echowing');
  assert.equal(getArchetypeForLevel(8), 'echowing');

  for (let lv = 1; lv <= 16; lv++) {
    const level = generateLevel(lv);
    assert.ok(level.par >= 1, `level ${lv} should have par >= 1`);
    assert.ok(level.maxMoves > level.par, `level ${lv} should have maxMoves > par`);
    assert.ok(level.solution.length > 0, `level ${lv} should include verified solution`);
    // Replay stored solution to verify 100% win accuracy!
    let s = createInitialState(level);
    for (const act of level.solution) {
      const next = applyPlayerAction(level, s, act);
      assert.ok(next, `level ${lv} action ${JSON.stringify(act)} must be legal`);
      s = next;
    }
    assert.equal(s.status, 'won', `level ${lv} solution must end in won state`);
  }
});

test('solver returns exact par moves on simple wind-shot puzzle', () => {
  const level = makeEmptyLevel(5);
  level.vents.push({ id: 'v0', pos: { x: 4, z: 1 }, dir: 3, power: 2, range: 4 });
  const res = solveLevel(level, { maxDepth: 4, maxNodes: 500 });
  assert.equal(res.solvable, true);
  assert.equal(res.par, 1);
});

test('score calculation rewards par completion and streaks', () => {
  const underPar = calculateLevelScore(3, 2, 4, 2);
  const overPar = calculateLevelScore(3, 6, 4, 0);
  assert.ok(underPar > overPar);
});

test('sentinel patrols straight lines and reverses 180 degrees when hitting an obstacle', () => {
  const level = makeEmptyLevel(5);
  level.archetype = 'sentinel';
  level.trap = { x: 4, z: 4 };
  level.gargoyleStart = { x: 2, z: 1 };
  level.tiles[1][4] = 'pillar'; // East wall blocks after 1 step
  const s0 = createInitialState(level);
  assert.equal(s0.patrolDir, 1); // Starts facing East toward trap's X side
  // Step East to (3,1)
  const s1 = applyPlayerAction(level, s0, { type: 'wait' });
  assert.ok(s1);
  assert.deepEqual(s1.gargoyle, { x: 3, z: 1 });
  assert.equal(s1.patrolDir, 1);
  // Next wait hits pillar at (4,1), reverses straight back West (3) to (2,1)
  const s2 = applyPlayerAction(level, s1, { type: 'wait' });
  assert.ok(s2);
  assert.deepEqual(s2.gargoyle, { x: 2, z: 1 });
  assert.equal(s2.patrolDir, 3);
});

test('wide 2-tile sliding wall occupies both perpendicular cells and blocks movement', () => {
  const level = makeEmptyLevel(5);
  level.trap = { x: 0, z: 4 };
  level.gargoyleStart = { x: 3, z: 0 };
  level.walls.push({
    id: 'w0',
    axis: 'z',
    span: 2,
    slots: [
      { x: 1, z: 1 },
      { x: 1, z: 2 },
    ],
    initialSlot: 0,
  });
  const s0 = createInitialState(level);
  assert.deepEqual(getWallCells(level.walls[0], 0), [
    { x: 1, z: 1 },
    { x: 2, z: 1 },
  ]);
  const s1 = applyPlayerAction(level, s0, { type: 'slideWall', wallIndex: 0, delta: 1 });
  assert.ok(s1);
  assert.equal(s1.wallSlots[0], 1);
  assert.deepEqual(getWallCells(level.walls[0], 1), [
    { x: 1, z: 2 },
    { x: 2, z: 2 },
  ]);
});

test('sliding wall can move multiple slots along its track in one turn', () => {
  const level = makeEmptyLevel(5);
  level.walls.push({
    id: 'w0',
    axis: 'x',
    slots: [
      { x: 0, z: 3 },
      { x: 1, z: 3 },
      { x: 2, z: 3 },
      { x: 3, z: 3 },
    ],
    initialSlot: 0,
  });
  const s0 = createInitialState(level);
  const action = { type: 'slideWall', wallIndex: 0, delta: 3 } as const;
  assert.ok(listLegalActions(level, s0).some((candidate) =>
    candidate.type === 'slideWall' && candidate.wallIndex === 0 && candidate.delta === 3
  ));
  const s1 = applyPlayerAction(level, s0, action);
  assert.ok(s1);
  assert.equal(s1.wallSlots[0], 3);
  assert.equal(s1.moves, 1);

  level.tiles[3][2] = 'pillar';
  assert.equal(isActionLegal(level, s0, action), false);
});

test('ejectable wall can be pushed off the board rim, emitting wallEject and clearing tiles', () => {
  const level = makeEmptyLevel(5);
  level.trap = { x: 0, z: 4 };
  level.gargoyleStart = { x: 4, z: 4 };
  level.walls.push({
    id: 'w0',
    axis: 'z',
    slots: [
      { x: 2, z: 0 },
      { x: 2, z: 1 },
    ],
    initialSlot: 0,
    ejectable: true,
    ejectEnd: 'start',
  });
  const s0 = createInitialState(level);
  const s1 = applyPlayerAction(level, s0, { type: 'slideWall', wallIndex: 0, delta: -1 });
  assert.ok(s1);
  assert.equal(s1.wallSlots[0], -1);
  assert.deepEqual(getWallCells(level.walls[0], s1.wallSlots[0]), []);
  assert.ok(s1.lastEvent.some((ev) => ev.kind === 'wallEject' && ev.wallIndex === 0));
  // Cannot slide an already ejected wall
  assert.equal(applyPlayerAction(level, s1, { type: 'slideWall', wallIndex: 0, delta: 1 }), null);
});

test('sliding wall is blocked and cannot crush a gargoyle pinned against a bush/pillar', () => {
  const level = makeEmptyLevel(5);
  level.trap = { x: 0, z: 4 };
  level.gargoyleStart = { x: 2, z: 2 };
  level.tiles[2][3] = 'pillar';
  level.walls.push({
    id: 'w0',
    axis: 'x',
    slots: [
      { x: 1, z: 2 },
      { x: 2, z: 2 },
    ],
    initialSlot: 0,
  });
  const s0 = createInitialState(level);
  const s1 = applyPlayerAction(level, s0, { type: 'slideWall', wallIndex: 0, delta: 1 });
  assert.equal(s1, null, 'wall must be blocked instead of crushing gargoyle');
});

test('sliding wall shoves gargoyle back one tile when space behind is open', () => {
  const level = makeEmptyLevel(5);
  level.trap = { x: 0, z: 4 };
  level.gargoyleStart = { x: 2, z: 2 };
  level.walls.push({
    id: 'w0',
    axis: 'x',
    slots: [
      { x: 1, z: 2 },
      { x: 2, z: 2 },
    ],
    initialSlot: 0,
  });
  const s0 = createInitialState(level);
  const s1 = applyPlayerAction(level, s0, { type: 'slideWall', wallIndex: 0, delta: 1 });
  assert.ok(s1);
  assert.equal(s1.status, 'playing');
  assert.ok(
    s1.lastEvent.some(
      (ev) =>
        ev.kind === 'wallSlide' &&
        ev.pushedGargoyle &&
        ev.pushedGargoyle.from.x === 2 &&
        ev.pushedGargoyle.to.x === 3
    ),
    'expected wallSlide event with pushedGargoyle from (2,2) to (3,2)'
  );
  // Shoved to (3,2) before its own end-of-turn move
  assert.notDeepEqual(s1.gargoyle, { x: 2, z: 2 });
});

test('timed trap door opens on its cycle period and catches a gargoyle with trapdoor reason', () => {
  const level = makeEmptyLevel(5);
  level.trap = { x: 0, z: 0 };
  level.gargoyleStart = { x: 3, z: 2 };
  level.trapDoors = [{ id: 'td0', pos: { x: 2, z: 2 }, period: 2, offset: 0 }];
  level.vents.push({ id: 'v0', pos: { x: 4, z: 2 }, dir: 3, power: 1, range: 3 });
  const s0 = createInitialState(level);
  // Trapdoor at offset=0 is open on turn 0; firing vent shoves gargoyle onto open door
  const s1 = applyPlayerAction(level, s0, { type: 'fireVent', index: 0 });
  assert.ok(s1);
  assert.equal(s1.status, 'won');
  assert.equal(s1.primaryCaught, true);
  assert.ok(
    s1.lastEvent.some((ev) => ev.kind === 'caught' && ev.reason === 'trapdoor'),
    'expected trapdoor catch event'
  );
});

test('pressure plate activates its linked wind vent when covered by a sliding wall', () => {
  const level = makeEmptyLevel(5);
  level.trap = { x: 1, z: 1 };
  level.gargoyleStart = { x: 3, z: 1 };
  level.vents.push({ id: 'v0', pos: { x: 4, z: 1 }, dir: 3, power: 2, range: 4 });
  level.plates.push({
    id: 'pl0',
    pos: { x: 0, z: 3 },
    channel: 0,
    triggers: [{ type: 'fireVent', index: 0 }],
  });
  level.walls.push({
    id: 'w0',
    axis: 'z',
    slots: [
      { x: 0, z: 2 },
      { x: 0, z: 3 },
    ],
    initialSlot: 0,
  });
  const s0 = createInitialState(level);
  const s1 = applyPlayerAction(level, s0, { type: 'slideWall', wallIndex: 0, delta: 1 });
  assert.ok(s1);
  assert.equal(s1.status, 'won');
  assert.ok(s1.lastEvent.some((ev) => ev.kind === 'linkTrigger'));
});

test('twin gargoyles require both to be caught before winning the level', () => {
  const level = makeEmptyLevel(6);
  level.trap = { x: 1, z: 1 };
  level.gargoyleStart = { x: 3, z: 1 };
  level.secondGargoyle = { archetype: 'stalker', start: { x: 4, z: 4 } };
  level.vents.push({ id: 'v0', pos: { x: 4, z: 1 }, dir: 3, power: 2, range: 4 });
  level.tiles[4][5] = 'pillar';
  level.walls.push({
    id: 'w0',
    axis: 'x',
    slots: [
      { x: 3, z: 4 },
      { x: 4, z: 4 },
    ],
    initialSlot: 0,
  });
  const s0 = createInitialState(level);
  assert.equal(s0.primaryCaught, false);
  assert.equal(s0.extraGargoyles?.length, 1);
  assert.equal(s0.extraGargoyles?.[0].caught, false);

  // Catch primary gargoyle first -> still playing
  const s1 = applyPlayerAction(level, s0, { type: 'fireVent', index: 0 });
  assert.ok(s1);
  assert.equal(s1.primaryCaught, true);
  assert.equal(s1.extraGargoyles?.[0].caught, false);
  assert.equal(s1.status, 'playing');

  // Catch second gargoyle via wind vent into the same trap -> wins level!
  const level2 = makeEmptyLevel(6);
  level2.trap = { x: 1, z: 1 };
  level2.gargoyleStart = { x: 2, z: 1 };
  level2.secondGargoyle = { archetype: 'sentinel', start: { x: 3, z: 1 } };
  level2.vents.push({ id: 'v0', pos: { x: 4, z: 1 }, dir: 3, power: 3, range: 4 });
  const t0 = createInitialState(level2);
  t0.primaryCaught = true;
  const t1 = applyPlayerAction(level2, t0, { type: 'fireVent', index: 0 });
  assert.ok(t1);
  assert.equal(t1.extraGargoyles?.[0].caught, true);
  assert.equal(t1.status, 'won');
});

test('echo-wing gargoyle darts 2 tiles straight toward a rung echo chime', () => {
  const level = makeEmptyLevel(6);
  level.archetype = 'echowing';
  level.trap = { x: 0, z: 0 };
  level.gargoyleStart = { x: 1, z: 3 };
  level.chimes.push({ id: 'c0', pos: { x: 5, z: 3 } });
  const s0 = createInitialState(level);
  const s1 = applyPlayerAction(level, s0, { type: 'ringChime', index: 0 });
  assert.ok(s1);
  assert.deepEqual(s1.gargoyle, { x: 3, z: 3 });
});

test('generateCustomLevel honors user parameters and returns a verified solvable level', () => {
  const custom = generateCustomLevel(
    {
      ...DEFAULT_CUSTOM_OPTIONS,
      boardSize: 7,
      archetype: 'skitter',
      twinGargoyles: true,
      hedges: 'many',
      includeTrapDoors: true,
      includePortals: false,
      includeDecoy: false,
    },
    3,
    1
  );
  assert.equal(custom.size, 7);
  assert.equal(custom.archetype, 'skitter');
  assert.ok(custom.par >= 1);
  assert.ok(custom.solution.length > 0);
  // Replay solution end-to-end
  let s = createInitialState(custom);
  for (const act of custom.solution) {
    const next = applyPlayerAction(custom, s, act);
    assert.ok(next, `custom action ${JSON.stringify(act)} must be legal`);
    s = next;
  }
  assert.equal(s.status, 'won');
});

test('async custom level generation reports tested layouts and can be cancelled', async () => {
  const controller = new AbortController();
  const progress: number[] = [];
  const result = await generateCustomLevelAsync(
    { ...DEFAULT_CUSTOM_OPTIONS, includePortals: true },
    3,
    2,
    (update) => {
      progress.push(update.tried);
      controller.abort();
    },
    controller.signal
  );
  assert.equal(result, null);
  assert.deepEqual(progress, [1]);
});

test('spring launcher vaults gargoyle directly over a bush/hedge into the trap', () => {
  const level = makeEmptyLevel(5);
  level.trap = { x: 1, z: 2 };
  level.tiles[2][1] = 'trap';
  level.tiles[2][2] = 'pillar'; // bush/hedge directly blocking straight path!
  level.springs = [{ id: 'sp0', pos: { x: 3, z: 2 }, dir: 3, distance: 2 }];
  level.gargoyleStart = { x: 3, z: 1 };
  level.vents = [{ id: 'v0', pos: { x: 3, z: 0 }, dir: 2, power: 1, range: 3 }];
  const s0 = createInitialState(level);
  const s1 = applyPlayerAction(level, s0, { type: 'fireVent', index: 0 });
  assert.ok(s1);
  assert.equal(s1.status, 'won');
  assert.equal(s1.primaryCaught, true);
  assert.ok(
    s1.lastEvent.some(
      (ev) =>
        ev.kind === 'springLaunch' &&
        ev.from.x === 3 &&
        ev.from.z === 2 &&
        ev.to.x === 1 &&
        ev.to.z === 2
    ),
    'expected springLaunch event vaulting from (3,2) over hedge (2,2) into trap (1,2)'
  );
});

test('calculateStars awards 3 stars at/under par, 2 within +2, and 1 beyond', () => {
  assert.equal(calculateStars(3, 5), 3);
  assert.equal(calculateStars(5, 5), 3);
  assert.equal(calculateStars(6, 5), 2);
  assert.equal(calculateStars(7, 5), 2);
  assert.equal(calculateStars(8, 5), 1);
});

test('rotating wind deflector bends gusts 90 degrees into the trap', () => {
  assert.equal(reflectWindDir(0, 0), 1); // N -> E on '/'
  assert.equal(reflectWindDir(0, 1), 3); // N -> W on '\\'
  assert.equal(reflectWindDir(1, 0), 0); // E -> N on '/'
  assert.equal(reflectWindDir(2, 1), 1); // S -> E on '\\'

  const level = makeEmptyLevel(5);
  level.trap = { x: 4, z: 1 };
  level.tiles[1][1] = 'floor';
  level.tiles[1][4] = 'trap';
  // Vent at (1,4) blowing North(0); deflector at (1,1) initially '\\' (1, sends wind West off board)
  level.vents = [{ id: 'v0', pos: { x: 1, z: 4 }, dir: 0, power: 3, range: 5 }];
  level.deflectors = [{ id: 'df0', pos: { x: 1, z: 1 }, orientation: 1 }];
  level.gargoyleStart = { x: 2, z: 1 };
  level.archetype = 'sentinel';

  const s0 = createInitialState(level);
  // Rotate deflector to '/' (0) so wind bends North -> East and blows gargoyle at (2,1) into trap (4,1)!
  const s1 = applyPlayerAction(level, s0, { type: 'rotateDeflector', index: 0 });
  assert.ok(s1);
  assert.equal(s1.deflectorOrients?.[0], 0);
  // Place gargoyle back on (2,1) so we isolate the bent wind test
  s1.gargoyle = { x: 2, z: 1 };
  s1.primaryCaught = false;
  s1.status = 'playing';
  const s2 = applyPlayerAction(level, s1, { type: 'fireVent', index: 0 });
  assert.ok(s2);
  assert.equal(s2.status, 'won');
  assert.equal(s2.primaryCaught, true);
  assert.ok(s2.lastEvent.some((ev) => ev.kind === 'windGust' && ev.dir === 1 && ev.hit));
});

test('sticky moss halts a skitter dash and holds the gargoyle for one turn', () => {
  const level = makeEmptyLevel(5);
  level.trap = { x: 0, z: 2 };
  level.tiles[1][1] = 'pillar';
  level.tiles[3][1] = 'pillar';
  level.tiles[2][0] = 'trap';
  level.tiles[2][2] = 'stickyMoss';
  level.archetype = 'skitter';
  level.gargoyleStart = { x: 1, z: 2 };

  const s0 = createInitialState(level);
  // Turn 1: skitter flees East from trap (0,2), steps onto stickyMoss at (2,2), must halt instead of dashing to (3,2)!
  const s1 = applyPlayerAction(level, s0, { type: 'wait' });
  assert.ok(s1);
  assert.deepEqual(s1.gargoyle, { x: 2, z: 2 });
  assert.equal(s1.stunnedTurns, 1);
  assert.ok(s1.lastEvent.some((ev) => ev.kind === 'stickyHold'));

  // Turn 2: gargoyle is stuck and skips moving off stickyMoss
  const s2 = applyPlayerAction(level, s1, { type: 'wait' });
  assert.ok(s2);
  assert.deepEqual(s2.gargoyle, { x: 2, z: 2 });
  assert.equal(s2.stunnedTurns, 0);
});

test('pruneImpossibleMechanisms removes vents shooting directly into bushes and unreachable deflectors', () => {
  const level = makeEmptyLevel(6);
  // Dead vent v0 shoots East from (0,2) directly into bush at (1,2)
  level.tiles[2][1] = 'pillar';
  level.tiles[2][3] = 'pillar';
  level.vents.push({ id: 'v0', pos: { x: 0, z: 2 }, dir: 1, power: 3, range: 5 });
  // Deflector df0 trapped between bushes at (1,2) and (3,2) can never be reached by any wind
  level.deflectors = [{ id: 'df0', pos: { x: 2, z: 2 }, orientation: 0 }];
  // Surviving vent v1 shoots North from (4,5) through open lane to deflector df1 at (4,2)
  level.vents.push({ id: 'v1', pos: { x: 4, z: 5 }, dir: 0, power: 3, range: 5 });
  level.deflectors.push({ id: 'df1', pos: { x: 4, z: 2 }, orientation: 0 });
  // Plate triggers surviving vent v1 (index 1 -> should remap to 0!) and dead vent v0 (should be dropped)
  level.plates.push({
    id: 'pl0',
    pos: { x: 2, z: 4 },
    channel: 0,
    triggers: [
      { type: 'fireVent', index: 0 },
      { type: 'fireVent', index: 1 },
    ],
  });
  // Dead spring aiming out of bounds with no valid landing tile in 1..2
  level.tiles[0][5] = 'floor';
  level.tiles[0][4] = 'pillar';
  level.springs = [{ id: 'sp0', pos: { x: 5, z: 0 }, dir: 1, distance: 2 }];

  pruneImpossibleMechanisms(level);

  assert.equal(level.vents.length, 1);
  assert.equal(level.vents[0].id, 'v1');
  assert.equal(level.deflectors?.length, 1);
  assert.equal(level.deflectors?.[0].id, 'df1');
  assert.deepEqual(level.plates[0].triggers, [{ type: 'fireVent', index: 0 }]);
  assert.equal(level.springs, undefined);
});

test('mossSlide event is emitted when a gargoyle slides across wet moss', () => {
  const level = makeEmptyLevel(6);
  level.trap = { x: 1, z: 1 };
  level.gargoyleStart = { x: 4, z: 1 };
  level.tiles[1][3] = 'moss';
  level.vents.push({ id: 'v0', pos: { x: 5, z: 1 }, dir: 3, power: 1, range: 4 });
  const s0 = createInitialState(level);
  const s1 = applyPlayerAction(level, s0, { type: 'fireVent', index: 0 });
  assert.ok(s1);
  assert.ok(s1.lastEvent.some((ev) => ev.kind === 'mossSlide' && ev.pos.x === 3 && ev.pos.z === 1));
});

test('generated levels 1..18 never spawn a vent shooting straight into a bush on tile 1', () => {
  const deltas = [
    { x: 0, z: -1 },
    { x: 1, z: 0 },
    { x: 0, z: 1 },
    { x: -1, z: 0 },
  ];
  for (let lv = 1; lv <= 18; lv++) {
    const level = generateLevel(lv, 0);
    for (const v of level.vents) {
      const d = deltas[v.dir];
      const nx = v.pos.x + d.x;
      const nz = v.pos.z + d.z;
      assert.ok(
        nx >= 0 && nz >= 0 && nx < level.size && nz < level.size,
        `level ${lv} vent ${v.id} aims out of bounds`
      );
      assert.notEqual(
        level.tiles[nz][nx],
        'pillar',
        `level ${lv} vent ${v.id} shoots straight into a bush at (${nx},${nz})`
      );
    }
  }
});

test('applyPlayerAction is pure and deterministic for preview-to-accept parity', () => {
  for (let lv = 1; lv <= 15; lv++) {
    const level = generateLevel(lv, lv % 2);
    let state = createInitialState(level);
    for (let step = 0; step < 3 && state.status === 'playing'; step++) {
      const beforeJson = JSON.stringify(state);
      const preview = applyPlayerAction(level, state, { type: 'wait' });
      assert.equal(JSON.stringify(state), beforeJson, `lv ${lv} wait mutated state`);
      const direct = applyPlayerAction(level, state, { type: 'wait' });
      assert.deepEqual(preview, direct, `lv ${lv} preview vs direct differed`);
      if (!direct) break;
      state = direct;
    }
  }
});

test('chaining 3 preview moves produces identical final state and move count as direct play', () => {
  const level = generateLevel(1, 0);
  const s0 = createInitialState(level);
  let direct = s0;
  const chain: NonNullable<ReturnType<typeof applyPlayerAction>>[] = [];
  let tip = s0;
  for (let i = 0; i < 3 && tip.status === 'playing'; i++) {
    const p = applyPlayerAction(level, tip, { type: 'wait' });
    assert.ok(p);
    chain.push(p);
    tip = p;
    const d = applyPlayerAction(level, direct, { type: 'wait' });
    assert.ok(d);
    direct = d;
  }
  assert.equal(chain.length, 3);
  assert.deepEqual(chain[chain.length - 1], direct);
  assert.equal(direct.moves, s0.moves + 3);
});


