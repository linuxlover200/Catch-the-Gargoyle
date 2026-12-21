import type { LevelDef } from './types';

export type MechanismId =
  | 'slidingWall'
  | 'windVent'
  | 'echoChime'
  | 'sentinel'
  | 'skitter'
  | 'echowing'
  | 'wideWall'
  | 'ejectableWall'
  | 'turnstile'
  | 'gateLever'
  | 'pressurePlate'
  | 'trapDoor'
  | 'dominoChain'
  | 'springLauncher'
  | 'deflector'
  | 'twinTrap'
  | 'portal'
  | 'wetMoss'
  | 'stickyMoss'
  | 'crackedSlab'
  | 'decoyPit';

export interface MechanismGuide {
  id: MechanismId;
  title: string;
  category: 'core' | 'gargoyle' | 'mechanism' | 'tile';
  accent: string;
  summary: string;
  tip: string;
}

export interface IntroStep {
  title: string;
  body: string;
  tip: string;
}

export const INTRO_STEPS: IntroStep[] = [
  {
    title: 'Goal: Herd Into the Trap',
    body: 'Every stone courtyard has a glowing iron trap. Use walls, wind vents, and chimes to guide the gargoyle right onto it.',
    tip: 'Drag the board to orbit · Pinch or scroll to zoom.',
  },
  {
    title: 'One Action Per Turn',
    body: 'Each time you slide a wall, fire a vent, ring a bell, or Wait, the gargoyle responds immediately with its own move.',
    tip: 'Walls can shove gargoyles into open tiles, never crush them.',
  },
  {
    title: 'Read the Golden Arrow',
    body: 'The floating arrow beside each gargoyle always previews which way it will step next. Use Preview or Hint anytime!',
    tip: 'Try moving the sliding wall or firing the wind vent to start.',
  },
];

export const MECHANISM_GUIDES: Record<MechanismId, MechanismGuide> = {
  slidingWall: {
    id: 'slidingWall',
    title: 'Sliding Stone Wall',
    category: 'core',
    accent: '#d8b46d',
    summary: 'Slides along recessed floor tracks to block escape routes or shove a gargoyle one tile back.',
    tip: 'Drag directly along its rail, or tap either side to shift it.',
  },
  windVent: {
    id: 'windVent',
    title: 'Wind Vent',
    category: 'core',
    accent: '#76b9d8',
    summary: 'Blasts a straight gust from its nozzle, shoving any gargoyle in its path toward the trap and stunning it for 1 turn.',
    tip: 'Line the gargoyle up directly in front of the brass nozzle first.',
  },
  echoChime: {
    id: 'echoChime',
    title: 'Echo Chime',
    category: 'core',
    accent: '#e8c068',
    summary: 'Rings out across the courtyard and lures every gargoyle one step closer to the bell instead of fleeing the trap.',
    tip: 'Use a chime to pull gargoyles onto wind lanes or trap edges.',
  },
  sentinel: {
    id: 'sentinel',
    title: 'Slate Sentinel',
    category: 'gargoyle',
    accent: '#bfa3f2',
    summary: 'Patrols strictly in straight lines and turns around 180° whenever it bumps into a hedge, wall, or rim.',
    tip: 'Slide walls and barriers to bounce it directly into the trap.',
  },
  skitter: {
    id: 'skitter',
    title: 'Basalt Skitter',
    category: 'gargoyle',
    accent: '#4ec4a2',
    summary: 'Bolts 2 full tiles in a straight line whenever it flees away from the trap.',
    tip: 'Funnel it with wide barriers so its double-dash overshoots into danger.',
  },
  echowing: {
    id: 'echowing',
    title: 'Sandstone Echo-Wing',
    category: 'gargoyle',
    accent: '#6ba7e8',
    summary: 'Orbits sideways around traps, glides across cracked holes, and darts 2 full steps toward any Echo Chime you ring.',
    tip: 'Chimes pull it twice as far—set up huge bell-to-trap combos!',
  },
  wideWall: {
    id: 'wideWall',
    title: 'Wide 2-Tile Barrier',
    category: 'mechanism',
    accent: '#d8b46d',
    summary: 'A heavy double-wide stone wall that spans two neighboring tiles at once as it glides along its track.',
    tip: 'Great for sealing broad corridors and forcing clean straight paths.',
  },
  ejectableWall: {
    id: 'ejectableWall',
    title: 'Ejectable Rim Chute',
    category: 'mechanism',
    accent: '#cf8c5c',
    summary: 'Walls lined up with an open edge drop chute can be shoved straight off the courtyard forever to clear the lane.',
    tip: 'Look for the sloped notch along the courtyard rim.',
  },
  turnstile: {
    id: 'turnstile',
    title: 'Gear Turnstile',
    category: 'mechanism',
    accent: '#d9a452',
    summary: 'Tap to rotate its stone arms 90° clockwise, opening one corridor while sealing off another.',
    tip: 'If an arm swings into a gargoyle, it bumps it sideways.',
  },
  gateLever: {
    id: 'gateLever',
    title: 'Rune Gates & Levers',
    category: 'mechanism',
    accent: '#e6a84c',
    summary: 'Levers and plates match the color of the things they activate—yellow triggers yellow, teal triggers teal.',
    tip: 'Look for matching yellow or teal caps on gates, bells, vents, and turnstiles.',
  },
  pressurePlate: {
    id: 'pressurePlate',
    title: 'Pressure Plate',
    category: 'mechanism',
    accent: '#56b9a0',
    summary: 'Stays toggled while a sliding wall or gargoyle rests on top of it, holding linked gates open or closed.',
    tip: 'Park a sliding wall on the plate to hold a lane open hands-free.',
  },
  trapDoor: {
    id: 'trapDoor',
    title: 'Timed Trap Door',
    category: 'mechanism',
    accent: '#ee9b4b',
    summary: 'Hinged floor hatch that swings open on a repeating turn cycle. Glowing pips on its curb show the rhythm.',
    tip: 'Catch any gargoyle standing over it the turn it springs open!',
  },
  dominoChain: {
    id: 'dominoChain',
    title: 'Domino Chain',
    category: 'mechanism',
    accent: '#ffd06e',
    summary: 'Levers and pressure plates activate linked gates, bells, wind vents, turnstiles, and portal pairs. Portal rings glow only while active.',
    tip: 'One device can toggle several pairs; portal lantern colors show the linked lever or plate channel.',
  },
  springLauncher: {
    id: 'springLauncher',
    title: 'Spring Launcher',
    category: 'mechanism',
    accent: '#e6be72',
    summary: 'Bronze coil pad that vaults any gargoyle straight over bushes, hedges, and walls to the marked landing ring.',
    tip: 'Knock or lure a gargoyle onto the arrow pad to launch it across barriers!',
  },
  deflector: {
    id: 'deflector',
    title: 'Wind Deflector',
    category: 'mechanism',
    accent: '#8dc2d9',
    summary: 'An angled stone mirror vane. Tap it to rotate 90°—any wind gust that hits the mirror bends sharply around the corner!',
    tip: 'Aim deflectors to bank wind gusts around hedges straight into the trap.',
  },
  twinTrap: {
    id: 'twinTrap',
    title: '2-Layer Twin Trap',
    category: 'mechanism',
    accent: '#f0c06c',
    summary: 'When 2 gargoyles share 1 trap, the first one caught is transported up into the top cage tier while the bottom stays open.',
    tip: 'Catch both gargoyles—the lower jaws slam shut once the pair is complete!',
  },
  portal: {
    id: 'portal',
    title: 'Portal Arches',
    category: 'mechanism',
    accent: '#6ba7e8',
    summary: 'When active, stepping through one glowing stone arch teleports the gargoyle instantly out of its paired twin arch. Matching ring colors identify each pair, and rings go dark when switched off.',
    tip: 'Portal lantern colors show the linked lever or plate channel; a single device can switch several pairs.',
  },
  wetMoss: {
    id: 'wetMoss',
    title: 'Wet Moss',
    category: 'tile',
    accent: '#69a870',
    summary: 'Slippery mossy flagstones make gargoyles slide extra tiles forward until they hit dry stone or an obstacle.',
    tip: 'Combine wind gusts with moss strips for long cross-board slides.',
  },
  stickyMoss: {
    id: 'stickyMoss',
    title: 'Sticky Briar Moss',
    category: 'tile',
    accent: '#c29b4a',
    summary: 'Thick tacky amber-olive moss that stops any gargoyle in its tracks and holds it stuck for 1 full turn.',
    tip: 'Wind blasts and wall shoves can still push a gargoyle right off sticky moss!',
  },
  crackedSlab: {
    id: 'crackedSlab',
    title: 'Cracked Slab',
    category: 'tile',
    accent: '#a89a84',
    summary: 'Fractured stone crumbles into an impassable pit the moment a gargoyle leaves it.',
    tip: 'Use crumbling tiles to seal off escape routes behind the gargoyle.',
  },
  decoyPit: {
    id: 'decoyPit',
    title: 'Decoy Pit',
    category: 'tile',
    accent: '#56b9a0',
    summary: 'A false trap that bounces the gargoyle back one tile and flips Amber Channel gates instead of catching it.',
    tip: 'Don’t confuse the teal false pit with the glowing amber iron trap.',
  },
};

export const ALL_MECHANISM_ORDER: MechanismId[] = [
  'slidingWall',
  'windVent',
  'echoChime',
  'sentinel',
  'skitter',
  'echowing',
  'wideWall',
  'ejectableWall',
  'trapDoor',
  'dominoChain',
  'twinTrap',
  'springLauncher',
  'deflector',
  'turnstile',
  'gateLever',
  'pressurePlate',
  'portal',
  'wetMoss',
  'stickyMoss',
  'crackedSlab',
  'decoyPit',
];

export function getMechanismsInLevel(level: LevelDef): MechanismId[] {
  const found: MechanismId[] = [];
  const add = (id: MechanismId) => {
    if (!found.includes(id)) found.push(id);
  };

  if (level.walls.length > 0) add('slidingWall');
  if (level.vents.length > 0) add('windVent');
  if (level.chimes.length > 0) add('echoChime');

  const archetypes = [level.archetype];
  if (level.secondGargoyle) archetypes.push(level.secondGargoyle.archetype);
  for (const a of archetypes) {
    if (a === 'sentinel') add('sentinel');
    if (a === 'skitter') add('skitter');
    if (a === 'echowing') add('echowing');
  }

  if (level.secondGargoyle) add('twinTrap');
  if (level.walls.some((w) => (w.span ?? 1) > 1)) add('wideWall');
  if (level.walls.some((w) => w.ejectable)) add('ejectableWall');
  if (level.turnstiles.length > 0) add('turnstile');
  if (level.gates.length > 0 || level.levers.length > 0) add('gateLever');
  if (level.plates.length > 0) add('pressurePlate');
  if (level.trapDoors && level.trapDoors.length > 0) add('trapDoor');
  if (
    level.plates.some((p) => p.triggers && p.triggers.length > 0) ||
    level.levers.some((l) => l.triggers && l.triggers.length > 0)
  ) {
    add('dominoChain');
  }
  if (level.springs && level.springs.length > 0) add('springLauncher');
  if (level.deflectors && level.deflectors.length > 0) add('deflector');
  if (level.portals.length > 0) add('portal');

  for (let z = 0; z < level.size; z++) {
    for (let x = 0; x < level.size; x++) {
      const t = level.tiles[z][x];
      if (t === 'moss') add('wetMoss');
      if (t === 'stickyMoss') add('stickyMoss');
      if (t === 'cracked') add('crackedSlab');
      if (t === 'decoy') add('decoyPit');
    }
  }
  return found;
}
