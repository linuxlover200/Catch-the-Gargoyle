import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  GARGOYLE_META,
  type Dir,
  type GargoyleArchetype,
  type GateChannel,
  type TurnstileDef,
} from './types';
import type { StoneTextureSet } from './textures';

export interface StoneMaterialLibrary {
  limestone: THREE.MeshStandardMaterial;
  limestoneTrim: THREE.MeshStandardMaterial;
  basalt: THREE.MeshStandardMaterial;
  sandstone: THREE.MeshStandardMaterial;
  sandstoneSmooth: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  moss: THREE.MeshStandardMaterial;
  stickyMoss: THREE.MeshStandardMaterial;
  cracked: THREE.MeshStandardMaterial;
  ember: THREE.MeshStandardMaterial;
  emberCore: THREE.MeshStandardMaterial;
  decoyRune: THREE.MeshStandardMaterial;
  deflectorMirror: THREE.MeshStandardMaterial;
  channelMat: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
  windRune: THREE.MeshStandardMaterial;
  portalRune: THREE.MeshStandardMaterial;
  portalPairMat: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
  hedge: THREE.MeshStandardMaterial;
  hedgeDark: THREE.MeshStandardMaterial;
  hedgeSoil: THREE.MeshStandardMaterial;
  hedgeTwig: THREE.MeshStandardMaterial;
  hedgeBud: THREE.MeshStandardMaterial;
  shadowDisc: THREE.MeshBasicMaterial;
  dispose: () => void;
}

/**
 * Subtle watertight hand-hewn vertex carving using deterministic 3D trig noise
 * keyed strictly by local position so coincident edge vertices never split apart.
 */
export function carveStoneGeo<T extends THREE.BufferGeometry>(
  geo: T,
  amount = 0.01,
  freq = 7.2,
  seed = 1.7
): T {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute | undefined;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const w1 = Math.sin(v.x * freq + seed * 1.9 + v.y * (freq * 0.63));
    const w2 = Math.cos(v.y * (freq * 1.11) - v.z * (freq * 0.87) + seed * 3.1);
    const w3 = Math.sin(v.z * (freq * 0.94) + v.x * (freq * 0.52) - seed * 2.3);
    const disp = (w1 * w2 + w2 * w3 * 0.65) * 0.5 * amount;
    if (norm) {
      n.fromBufferAttribute(norm, i);
      v.addScaledVector(n, disp);
    } else {
      const len = v.length() || 1;
      v.multiplyScalar(1 + disp / len);
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function createStoneMaterials(tex: StoneTextureSet): StoneMaterialLibrary {
  const limestone = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.limestoneMap,
    bumpMap: tex.limestoneBump,
    bumpScale: 0.028,
    roughnessMap: tex.limestoneRough,
    roughness: 0.94,
    metalness: 0.02,
  });

  const limestoneTrim = new THREE.MeshStandardMaterial({
    color: 0xa4a6a8,
    map: tex.carvedStoneMap,
    bumpMap: tex.carvedStoneBump,
    bumpScale: 0.028,
    roughness: 0.93,
    metalness: 0.02,
  });

  const basalt = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.basaltMap,
    bumpMap: tex.carvedStoneBump,
    bumpScale: 0.03,
    roughness: 0.98,
    metalness: 0.01,
  });

  const sandstone = new THREE.MeshStandardMaterial({
    color: 0xd8d8d4,
    map: tex.sandstoneMap,
    bumpMap: tex.carvedStoneBump,
    bumpScale: 0.032,
    roughness: 0.95,
    metalness: 0.02,
  });

  const sandstoneSmooth = new THREE.MeshStandardMaterial({
    color: 0xb0b2ae,
    map: tex.carvedStoneMap,
    bumpMap: tex.carvedStoneBump,
    bumpScale: 0.024,
    roughness: 0.92,
    metalness: 0.02,
  });

  const iron = new THREE.MeshStandardMaterial({
    color: 0x363b44,
    bumpMap: tex.ironBump,
    bumpScale: 0.026,
    roughness: 0.38,
    metalness: 0.88,
  });

  const bronze = new THREE.MeshStandardMaterial({
    color: 0x7d7362,
    roughness: 0.44,
    metalness: 0.78,
  });

  const moss = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.mossMap,
    bumpMap: tex.mossBump,
    bumpScale: 0.028,
    roughnessMap: tex.mossRough,
    roughness: 0.4,
    metalness: 0.08,
  });

  const cracked = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.crackedMap,
    bumpMap: tex.crackedBump,
    bumpScale: 0.05,
    roughness: 0.92,
    metalness: 0.02,
  });

  const ember = new THREE.MeshStandardMaterial({
    color: 0xff8c1a,
    emissive: 0xe65c00,
    emissiveIntensity: 1.35,
    roughness: 0.3,
    metalness: 0.05,
  });

  const emberCore = new THREE.MeshStandardMaterial({
    color: 0xffd06e,
    emissive: 0xff8b1f,
    emissiveIntensity: 1.6,
    roughness: 0.22,
    metalness: 0.04,
  });

  const stickyMoss = new THREE.MeshStandardMaterial({
    color: 0x6b6a2c,
    emissive: 0x242207,
    emissiveIntensity: 0.25,
    roughness: 0.62,
    metalness: 0.08,
  });

  const deflectorMirror = new THREE.MeshStandardMaterial({
    color: 0xcfe8f2,
    emissive: 0x4b8eab,
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.85,
  });

  const decoyRune = new THREE.MeshStandardMaterial({
    color: 0x3c918e,
    emissive: 0x266a69,
    emissiveIntensity: 0.85,
    roughness: 0.38,
    metalness: 0.28,
  });

  const ch0 = new THREE.MeshStandardMaterial({
    color: 0xe6a84c,
    emissive: 0xc27720,
    emissiveIntensity: 0.92,
    roughness: 0.3,
    metalness: 0.42,
  });

  const ch1 = new THREE.MeshStandardMaterial({
    color: 0x56b9a0,
    emissive: 0x278771,
    emissiveIntensity: 0.88,
    roughness: 0.3,
    metalness: 0.42,
  });

  const windRune = new THREE.MeshStandardMaterial({
    color: 0x8dc2d9,
    emissive: 0x4b8eab,
    emissiveIntensity: 0.95,
    roughness: 0.28,
    metalness: 0.35,
  });

  const portalRune = new THREE.MeshStandardMaterial({
    color: 0x7aa6f0,
    emissive: 0x3a6cc7,
    emissiveIntensity: 1.25,
    roughness: 0.2,
    metalness: 0.5,
  });

  const portalPairMat: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] = [
    portalRune,
    new THREE.MeshStandardMaterial({
      color: 0xb395ef,
      emissive: 0x6949b8,
      emissiveIntensity: 1.15,
      roughness: 0.2,
      metalness: 0.5,
    }),
  ];

  const hedge = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.hedgeMap,
    bumpMap: tex.hedgeBump,
    bumpScale: 0.06,
    roughnessMap: tex.hedgeRough,
    roughness: 0.9,
    metalness: 0.01,
  });

  const hedgeDark = new THREE.MeshStandardMaterial({
    color: 0xc2dab8,
    map: tex.hedgeMap,
    bumpMap: tex.hedgeBump,
    bumpScale: 0.065,
    roughnessMap: tex.hedgeRough,
    roughness: 0.94,
    metalness: 0.01,
  });

  const hedgeSoil = new THREE.MeshStandardMaterial({
    color: 0x262420,
    bumpMap: tex.carvedStoneBump,
    bumpScale: 0.02,
    roughness: 0.98,
    metalness: 0.0,
  });

  const hedgeTwig = new THREE.MeshStandardMaterial({
    color: 0x3b332b,
    roughness: 0.92,
    metalness: 0.02,
  });

  const hedgeBud = new THREE.MeshStandardMaterial({
    color: 0xd2d9c2,
    roughness: 0.72,
    metalness: 0.02,
  });

  const shadowDisc = new THREE.MeshBasicMaterial({
    map: tex.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });

  return {
    limestone,
    limestoneTrim,
    basalt,
    sandstone,
    sandstoneSmooth,
    iron,
    bronze,
    moss,
    stickyMoss,
    cracked,
    ember,
    emberCore,
    decoyRune,
    deflectorMirror,
    channelMat: [ch0, ch1],
    windRune,
    portalRune,
    portalPairMat,
    hedge,
    hedgeDark,
    hedgeSoil,
    hedgeTwig,
    hedgeBud,
    shadowDisc,
    dispose() {
      limestone.dispose();
      limestoneTrim.dispose();
      basalt.dispose();
      sandstone.dispose();
      sandstoneSmooth.dispose();
      iron.dispose();
      bronze.dispose();
      moss.dispose();
      stickyMoss.dispose();
      cracked.dispose();
      ember.dispose();
      emberCore.dispose();
      decoyRune.dispose();
      deflectorMirror.dispose();
      ch0.dispose();
      ch1.dispose();
      windRune.dispose();
      portalRune.dispose();
      portalPairMat[1].dispose();
      hedge.dispose();
      hedgeDark.dispose();
      hedgeSoil.dispose();
      hedgeTwig.dispose();
      hedgeBud.dispose();
      shadowDisc.dispose();
    },
  };
}

export function dirToYaw(dir: Dir): number {
  switch (dir) {
    case 0:
      return Math.PI;
    case 1:
      return Math.PI / 2;
    case 2:
      return 0;
    case 3:
      return -Math.PI / 2;
  }
}

export interface GargoyleRig {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  eyes: THREE.Mesh[];
  tail: THREE.Group;
  chevron: THREE.Group;
  dispose: () => void;
}

function buildSculptedHorn(
  length: number,
  side: 1 | -1,
  mat: THREE.Material
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(side * 0.045, length * 0.35, -0.055),
    new THREE.Vector3(side * 0.085, length * 0.72, -0.14),
    new THREE.Vector3(side * 0.055, length * 0.98, -0.2),
  ]);
  const segs = 24;
  const radSegs = 12;
  const geo = new THREE.TubeGeometry(curve, segs, 0.036, radSegs, false);
  // Smoothly taper tube vertices from thick root to sharp curved tip
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const taper = Math.max(0.14, 1.0 - t * 0.88);
    curve.getPointAt(t, c);
    for (let j = 0; j <= radSegs; j++) {
      const idx = i * (radSegs + 1) + j;
      v.fromBufferAttribute(pos, idx);
      v.sub(c).multiplyScalar(taper).add(c);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

function buildSculptedWing(
  side: 1 | -1,
  wingMat: THREE.Material,
  boneMat: THREE.Material
): THREE.Group {
  const wing = new THREE.Group();

  // Organic scalloped Gothic bat membrane with smooth Bezier curves
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.04);
  shape.quadraticCurveTo(0.2, 0.24, 0.36, 0.38);
  shape.quadraticCurveTo(0.5, 0.32, 0.62, 0.2);
  shape.quadraticCurveTo(0.52, 0.14, 0.48, 0.02);
  shape.quadraticCurveTo(0.38, 0.06, 0.32, -0.1);
  shape.quadraticCurveTo(0.22, -0.02, 0.14, -0.14);
  shape.quadraticCurveTo(0.06, -0.08, 0, -0.12);
  shape.closePath();

  const memGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.026,
    curveSegments: 24,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 4,
  });
  memGeo.translate(0, 0, -0.013);
  const mem = new THREE.Mesh(memGeo, wingMat);
  mem.castShadow = true;
  mem.receiveShadow = true;
  wing.add(mem);

  // Leading-edge arched stone wing bone arm
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.03, 0.01),
    new THREE.Vector3(0.2, 0.21, 0.018),
    new THREE.Vector3(0.36, 0.38, 0.012),
    new THREE.Vector3(0.61, 0.2, 0.0),
  ]);
  const armBone = new THREE.Mesh(
    new THREE.TubeGeometry(armCurve, 16, 0.026, 8, false),
    boneMat
  );
  armBone.castShadow = true;
  wing.add(armBone);

  // Wing wrist thumb claw
  const spur = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.1, 8), boneMat);
  spur.position.set(0.36, 0.42, 0.015);
  spur.rotation.z = -0.35;
  wing.add(spur);

  // Radiating curved wing finger ribs
  const ribTargets = [
    new THREE.Vector3(0.48, 0.02, 0.01),
    new THREE.Vector3(0.32, -0.1, 0.01),
    new THREE.Vector3(0.14, -0.14, 0.01),
  ];
  for (const target of ribTargets) {
    const rCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.36, 0.36, 0.014),
      new THREE.Vector3((0.36 + target.x) * 0.52, (0.36 + target.y) * 0.52 + 0.04, 0.02),
      target,
    ]);
    const rib = new THREE.Mesh(
      new THREE.TubeGeometry(rCurve, 10, 0.013, 6, false),
      boneMat
    );
    wing.add(rib);
  }

  wing.position.set(side * 0.15, 0.52, -0.07);
  wing.scale.x = side;
  wing.rotation.y = side * -0.44;
  wing.rotation.z = side * 0.22;
  return wing;
}

export function buildGargoyleRig(
  archetype: GargoyleArchetype,
  mats: StoneMaterialLibrary,
  tex: StoneTextureSet
): GargoyleRig {
  const meta = GARGOYLE_META[archetype];
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const stoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(meta.stoneHex).multiplyScalar(1.12),
    map: tex.carvedStoneMap,
    bumpMap: tex.carvedStoneBump,
    bumpScale: 0.03,
    roughness: archetype === 'echowing' ? 0.78 : 0.9,
    metalness: archetype === 'echowing' ? 0.08 : 0.03,
  });

  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(meta.stoneHex).multiplyScalar(0.84),
    map: tex.carvedStoneMap,
    bumpMap: tex.carvedStoneBump,
    bumpScale: 0.024,
    roughness: 0.86,
    metalness: 0.06,
  });

  const clawMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(meta.stoneHex).multiplyScalar(0.62),
    map: tex.carvedStoneMap,
    bumpMap: tex.carvedStoneBump,
    bumpScale: 0.02,
    roughness: 0.78,
    metalness: 0.1,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: meta.eyeHex,
    emissive: meta.eyeHex,
    emissiveIntensity: 2.35,
    roughness: 0.14,
    metalness: 0.1,
  });

  // Soft pedestal contact shadow disc
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.48, 28), mats.shadowDisc);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  group.add(shadow);

  // Carved low stone perch pad under feet? No—keep feet directly grounded on floor!
  // Smooth crouched feet + 3 individual curved talons per foot
  for (const side of [-1, 1] as const) {
    const foot = new THREE.Group();
    foot.position.set(side * 0.17, 0.0, 0.06);

    const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), trimStoneMat);
    ankle.scale.set(0.95, 0.65, 1.3);
    ankle.position.set(0, 0.055, 0.02);
    ankle.castShadow = true;
    foot.add(ankle);

    for (const ti of [-1, 0, 1]) {
      const talon = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.12, 8), clawMat);
      talon.rotation.x = Math.PI / 2 + 0.15;
      talon.rotation.z = ti * 0.26;
      talon.position.set(ti * 0.048, 0.028, 0.145);
      talon.castShadow = true;
      foot.add(talon);
    }

    // Muscular rounded crouched thigh & calf
    const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), stoneMat);
    thigh.scale.set(0.86, 1.25, 1.05);
    thigh.position.set(side * 0.02, 0.2, -0.05);
    thigh.rotation.x = 0.45;
    thigh.rotation.z = side * -0.14;
    thigh.castShadow = true;
    foot.add(thigh);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.12, 8, 12), stoneMat);
    shin.position.set(0, 0.13, 0.01);
    shin.rotation.x = -0.35;
    shin.castShadow = true;
    foot.add(shin);

    body.add(foot);
  }

  // Sculpted hunched muscular torso + rib/chest plate
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.19, 26, 20), trimStoneMat);
  pelvis.scale.set(1.08, 0.78, 0.96);
  pelvis.position.set(0, 0.25, -0.08);
  pelvis.castShadow = true;
  body.add(pelvis);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.23, 32, 24), stoneMat);
  torso.scale.set(0.96, 1.18, 0.88);
  torso.position.set(0, 0.4, -0.02);
  torso.rotation.x = 0.36;
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Carved sternum chest plate
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), trimStoneMat);
  chest.scale.set(0.92, 0.85, 0.58);
  chest.position.set(0, 0.45, 0.11);
  chest.rotation.x = 0.28;
  body.add(chest);

  // Rounded muscular shoulder deltoids + crouched forelimbs
  for (const side of [-1, 1] as const) {
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), stoneMat);
    delt.position.set(side * 0.21, 0.5, 0.04);
    delt.castShadow = true;
    body.add(delt);

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.19, 8, 12), stoneMat);
    arm.position.set(side * 0.24, 0.35, 0.11);
    arm.rotation.z = side * 0.16;
    arm.rotation.x = -0.35;
    arm.castShadow = true;
    body.add(arm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), clawMat);
    hand.position.set(side * 0.25, 0.22, 0.17);
    body.add(hand);
  }

  // Smooth dorsal spine crest bumps running down the back
  for (let i = 0; i < 4; i++) {
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.036 - i * 0.005, 0.09, 8), clawMat);
    crest.position.set(0, 0.54 - i * 0.085, -0.14 - i * 0.032);
    crest.rotation.x = -0.95;
    body.add(crest);
  }

  // Thick sculpted arched neck
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.1, 8, 14), stoneMat);
  neck.position.set(0, 0.56, 0.09);
  neck.rotation.x = 0.48;
  body.add(neck);

  // Expressive sculpted Gothic head group
  const head = new THREE.Group();
  head.position.set(0, 0.64, 0.18);
  body.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 32, 24), stoneMat);
  cranium.scale.set(0.95, 0.92, 1.12);
  cranium.castShadow = true;
  head.add(cranium);

  // Sculpted fierce brow ridge
  const brow = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.055, 0.1, 4, 0.022), trimStoneMat);
  brow.position.set(0, 0.052, 0.105);
  brow.rotation.x = 0.18;
  head.add(brow);

  // Tapered muzzle / snout & lower jaw
  const snout = new THREE.Mesh(new RoundedBoxGeometry(0.135, 0.08, 0.16, 4, 0.032), trimStoneMat);
  snout.position.set(0, -0.028, 0.145);
  snout.castShadow = true;
  head.add(snout);

  const jaw = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.045, 0.12, 4, 0.018), clawMat);
  jaw.position.set(0, -0.082, 0.125);
  jaw.rotation.x = 0.14;
  head.add(jaw);

  // Pointed sculpted stone ears
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 12), trimStoneMat);
    ear.position.set(side * 0.135, 0.05, -0.02);
    ear.rotation.z = side * -1.05;
    ear.rotation.x = -0.3;
    head.add(ear);
  }

  // Swept curved tapered horns (distinct crest scale per archetype)
  const hornLen = archetype === 'echowing' ? 0.3 : 0.24;
  for (const side of [-1, 1] as const) {
    const horn = buildSculptedHorn(hornLen, side, clawMat);
    horn.position.set(side * 0.082, 0.095, -0.02);
    head.add(horn);
  }

  // Recessed glowing quartz-ember eyes
  const eyeGeo = new THREE.SphereGeometry(0.028, 16, 12);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.scale.set(1.25, 0.72, 0.7);
  eyeL.position.set(-0.062, 0.018, 0.136);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.scale.set(1.25, 0.72, 0.7);
  eyeR.position.set(0.062, 0.018, 0.136);
  head.add(eyeL, eyeR);

  // Organic scalloped beveled stone wings
  const wingL = buildSculptedWing(-1, trimStoneMat, clawMat);
  const wingR = buildSculptedWing(1, trimStoneMat, clawMat);
  body.add(wingL, wingR);

  // Smooth curled tapered stone tail with spade finial
  const tail = new THREE.Group();
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.24, -0.18),
    new THREE.Vector3(0, 0.16, -0.33),
    new THREE.Vector3(0.09, 0.22, -0.43),
    new THREE.Vector3(0.05, 0.35, -0.37),
  ]);
  const tailSegs = 32;
  const tailRad = 14;
  const tailGeo = new THREE.TubeGeometry(tailCurve, tailSegs, 0.036, tailRad, false);
  const tPos = tailGeo.attributes.position as THREE.BufferAttribute;
  const tv = new THREE.Vector3();
  const tc = new THREE.Vector3();
  for (let i = 0; i <= tailSegs; i++) {
    const t = i / tailSegs;
    const taper = Math.max(0.32, 1.0 - t * 0.65);
    tailCurve.getPointAt(t, tc);
    for (let j = 0; j <= tailRad; j++) {
      const idx = i * (tailRad + 1) + j;
      tv.fromBufferAttribute(tPos, idx);
      tv.sub(tc).multiplyScalar(taper).add(tc);
      tPos.setXYZ(idx, tv.x, tv.y, tv.z);
    }
  }
  tailGeo.computeVertexNormals();
  const tailTube = new THREE.Mesh(tailGeo, trimStoneMat);
  tailTube.castShadow = true;
  tail.add(tailTube);

  const spadeShape = new THREE.Shape();
  spadeShape.moveTo(0, 0.06);
  spadeShape.quadraticCurveTo(0.055, 0, 0, -0.045);
  spadeShape.quadraticCurveTo(-0.055, 0, 0, 0.06);
  const spadeGeo = new THREE.ExtrudeGeometry(spadeShape, {
    depth: 0.02,
    curveSegments: 10,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  spadeGeo.center();
  const spade = new THREE.Mesh(spadeGeo, clawMat);
  spade.position.set(0.05, 0.36, -0.37);
  spade.rotation.set(0.4, 0.3, 0.25);
  tail.add(spade);
  body.add(tail);

  // Smooth beveled ground direction chevron predicting next step
  const chevron = new THREE.Group();
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.21);
  arrowShape.lineTo(0.14, 0.01);
  arrowShape.lineTo(0.055, 0.01);
  arrowShape.lineTo(0.055, -0.1);
  arrowShape.lineTo(-0.055, -0.1);
  arrowShape.lineTo(-0.055, 0.01);
  arrowShape.lineTo(-0.14, 0.01);
  arrowShape.closePath();
  const chevGeo = new THREE.ExtrudeGeometry(arrowShape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  chevGeo.rotateX(Math.PI / 2);
  const chevMat = new THREE.MeshStandardMaterial({
    color: meta.eyeHex,
    emissive: meta.eyeHex,
    emissiveIntensity: 0.95,
    roughness: 0.32,
    metalness: 0.2,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const chevMesh = new THREE.Mesh(chevGeo, chevMat);
  chevMesh.position.set(0, 0.04, 0.57);
  chevron.add(chevMesh);
  group.add(chevron);

  return {
    group,
    body,
    head,
    wingL,
    wingR,
    eyes: [eyeL, eyeR],
    tail,
    chevron,
    dispose() {
      stoneMat.dispose();
      trimStoneMat.dispose();
      clawMat.dispose();
      eyeMat.dispose();
      chevMat.dispose();
    },
  };
}

export interface TrapRig {
  group: THREE.Group;
  jaws: THREE.Group[];
  runeRing: THREE.Mesh;
  upperTier?: THREE.Group;
  upperSeatY: number;
}

export function buildTrapRig(mats: StoneMaterialLibrary, stacked = false): TrapRig {
  const group = new THREE.Group();

  // Smooth chamfered outer stone pit curbs + corner iron bolt bosses
  const curbH = 0.095;
  const curbGeoX = new RoundedBoxGeometry(0.96, curbH, 0.13, 3, 0.025);
  const curbGeoZ = new RoundedBoxGeometry(0.13, curbH, 0.76, 3, 0.025);
  const cN = new THREE.Mesh(curbGeoX, mats.basalt);
  cN.position.set(0, curbH / 2, -0.415);
  const cS = new THREE.Mesh(curbGeoX, mats.basalt);
  cS.position.set(0, curbH / 2, 0.415);
  const cW = new THREE.Mesh(curbGeoZ, mats.basalt);
  cW.position.set(-0.415, curbH / 2, 0);
  const cE = new THREE.Mesh(curbGeoZ, mats.basalt);
  cE.position.set(0.415, curbH / 2, 0);
  for (const m of [cN, cS, cW, cE]) {
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  // Corner iron rivet bosses
  const rivetGeo = new THREE.SphereGeometry(0.036, 12, 10);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const r = new THREE.Mesh(rivetGeo, mats.bronze);
      r.position.set(sx * 0.41, curbH + 0.005, sz * 0.41);
      group.add(r);
    }
  }

  // Deep recessed glowing ember chamber with bright inner core
  const pit = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.02, 0.74), mats.ember);
  pit.position.y = 0.015;
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.24, 24), mats.emberCore);
  core.rotation.x = -Math.PI / 2;
  core.position.y = 0.028;
  group.add(pit, core);

  // Smooth rounded forged iron grate bars + outer collar ring
  const barGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.74, 10);
  barGeo.rotateZ(Math.PI / 2);
  for (const off of [-0.22, 0, 0.22]) {
    const bx = new THREE.Mesh(barGeo, mats.iron);
    bx.position.set(0, 0.055, off);
    const bz = new THREE.Mesh(barGeo, mats.iron);
    bz.rotation.y = Math.PI / 2;
    bz.position.set(off, 0.055, 0);
    group.add(bx, bz);
  }

  // Smooth glowing runic torus collar sitting in the grate frame
  const runeRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.022, 10, 32),
    mats.emberCore
  );
  runeRing.rotation.x = Math.PI / 2;
  runeRing.position.y = 0.075;
  group.add(runeRing);

  // 4 ornate arched cage-jaw portcullis panels that snap shut on capture
  const jaws: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const jaw = new THREE.Group();
    const angle = (i * Math.PI) / 2;
    jaw.position.set(Math.sin(angle) * 0.42, 0.08, Math.cos(angle) * 0.42);
    jaw.rotation.y = angle;

    const barJ = new THREE.CylinderGeometry(0.036, 0.044, 0.84, 10);
    const tipJ = new THREE.ConeGeometry(0.055, 0.14, 8);
    for (const px of [-0.22, 0, 0.22]) {
      const h = px === 0 ? 0.9 : 0.8;
      const p = new THREE.Mesh(barJ, mats.iron);
      p.scale.y = h / 0.84;
      p.position.set(px, h / 2, 0);
      const t = new THREE.Mesh(tipJ, mats.bronze);
      t.position.set(px, h + 0.06, 0);
      jaw.add(p, t);
    }
    const cap = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.1, 0.12, 3, 0.028), mats.basalt);
    cap.position.set(0, 0.82, 0);
    jaw.add(cap);
    jaw.rotation.x = 1.48;
    jaw.scale.setScalar(0.38);
    jaws.push(jaw);
    group.add(jaw);
  }

  let upperTier: THREE.Group | undefined;
  const upperSeatY = 1.32;

  if (stacked) {
    // 2-Layer Twin Gargoyle Trap: 4 tall corner support struts holding a second iron cage tier above the lower pit
    const postGeo = new THREE.CylinderGeometry(0.032, 0.04, 1.24, 10);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, mats.iron);
        post.position.set(sx * 0.42, 0.66, sz * 0.42);
        post.castShadow = true;
        group.add(post);
      }
    }

    upperTier = new THREE.Group();
    upperTier.position.y = 1.26;

    // Carved stone base platform for top-layer cage
    const uBase = new THREE.Mesh(
      new RoundedBoxGeometry(0.96, 0.1, 0.96, 3, 0.028),
      mats.basalt
    );
    uBase.castShadow = true;
    uBase.receiveShadow = true;
    upperTier.add(uBase);

    // Subtle warm runic holding ring inside top floor
    const uFloor = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.018, 10, 28),
      mats.channelMat[0]
    );
    uFloor.rotation.x = Math.PI / 2;
    uFloor.position.y = 0.06;
    upperTier.add(uFloor);

    // Open wrought-iron bars around all 4 sides of the top-layer cage (leaves gargoyle clearly visible!)
    const uBarGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.84, 8);
    const barOffsets = [-0.36, -0.18, 0.18, 0.36];
    for (const sx of [-1, 1]) {
      const cornerBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.86, 10),
        mats.iron
      );
      cornerBar.position.set(sx * 0.42, 0.46, 0.42);
      upperTier.add(cornerBar);
      const cornerBar2 = cornerBar.clone();
      cornerBar2.position.z = -0.42;
      upperTier.add(cornerBar2);
    }
    for (const off of barOffsets) {
      for (const side of [-1, 1]) {
        const bX = new THREE.Mesh(uBarGeo, mats.iron);
        bX.position.set(off, 0.46, side * 0.42);
        const bZ = new THREE.Mesh(uBarGeo, mats.iron);
        bZ.position.set(side * 0.42, 0.46, off);
        upperTier.add(bX, bZ);
      }
    }

    // Carved chamfered stone cap crown + bronze spire finial
    const roof = new THREE.Mesh(
      new RoundedBoxGeometry(1.02, 0.11, 1.02, 3, 0.032),
      mats.limestoneTrim
    );
    roof.position.y = 0.91;
    roof.castShadow = true;
    roof.receiveShadow = true;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 6), mats.bronze);
    spire.position.y = 1.08;
    upperTier.add(roof, spire);

    group.add(upperTier);
  }

  return { group, jaws, runeRing, upperTier, upperSeatY };
}

export interface HedgeNeighbors {
  north: boolean; // z - 1 (-Z)
  east: boolean; // x + 1 (+X)
  south: boolean; // z + 1 (+Z)
  west: boolean; // x - 1 (-X)
}

function seededRand(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Non-moveable courtyard bush nestled in a low carved stone planter curb.
 * When 2 or more sit orthogonally adjacent, planter curbs and sculpted foliage
 * extend flush across tile borders to fuse into one continuous Gothic hedge.
 */
export function buildBushOrHedge(
  mats: StoneMaterialLibrary,
  variant: number,
  neighbors: HedgeNeighbors = { north: false, east: false, south: false, west: false }
): THREE.Group {
  const g = new THREE.Group();
  const { north, east, south, west } = neighbors;
  const count = (north ? 1 : 0) + (east ? 1 : 0) + (south ? 1 : 0) + (west ? 1 : 0);

  // Subtle carved stone planter bounds extending seamlessly to shared edges
  const xMin = west ? -0.505 : -0.42;
  const xMax = east ? 0.505 : 0.42;
  const zMin = north ? -0.505 : -0.42;
  const zMax = south ? 0.505 : 0.42;
  const curbW = xMax - xMin;
  const curbD = zMax - zMin;
  const curbCX = (xMin + xMax) / 2;
  const curbCZ = (zMin + zMax) / 2;

  // Low beveled limestone/sandstone planter base
  const curbGeo = carveStoneGeo(
    new RoundedBoxGeometry(curbW, 0.14, curbD, 3, 0.024),
    0.006,
    8.5,
    variant + 0.9
  );
  const curb = new THREE.Mesh(curbGeo, mats.sandstone);
  curb.position.set(curbCX, 0.07, curbCZ);
  curb.castShadow = true;
  curb.receiveShadow = true;
  g.add(curb);

  // Dark damp soil bed slightly recessed inside the planter curb
  const soilW = Math.max(0.2, curbW - (west ? 0 : 0.12) - (east ? 0 : 0.12));
  const soilD = Math.max(0.2, curbD - (north ? 0 : 0.12) - (south ? 0 : 0.12));
  const soilCX = curbCX + (west ? -0.06 : 0) + (east ? 0.06 : 0);
  const soilCZ = curbCZ + (north ? -0.06 : 0) + (south ? 0.06 : 0);
  const soil = new THREE.Mesh(
    new THREE.BoxGeometry(soilW, 0.03, soilD),
    mats.hedgeSoil
  );
  soil.position.set(soilCX, 0.135, soilCZ);
  soil.receiveShadow = true;
  g.add(soil);

  // Thin gnarled dark stems tucked underneath the canopy
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + seededRand(variant + i * 7) * 0.8;
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.036, 0.18, 6),
      mats.hedgeTwig
    );
    stem.position.set(Math.cos(a) * 0.12, 0.19, Math.sin(a) * 0.12);
    stem.rotation.z = (seededRand(variant + i * 13) - 0.5) * 0.35;
    stem.rotation.x = (seededRand(variant + i * 19) - 0.5) * 0.35;
    g.add(stem);
  }

  // Helper to stamp an organic sculpted leaf cluster
  const addPuff = (
    px: number,
    py: number,
    pz: number,
    rx: number,
    ry: number,
    rz: number,
    seed: number,
    dark = false
  ) => {
    const puffGeo = carveStoneGeo(
      new THREE.IcosahedronGeometry(1, 2),
      0.16,
      3.8,
      seed
    );
    const puff = new THREE.Mesh(puffGeo, dark ? mats.hedgeDark : mats.hedge);
    puff.position.set(px, py, pz);
    puff.scale.set(rx, ry, rz);
    puff.rotation.set(
      seededRand(seed + 1) * 0.5,
      seededRand(seed + 2) * Math.PI * 2,
      seededRand(seed + 3) * 0.5
    );
    puff.castShadow = true;
    puff.receiveShadow = true;
    g.add(puff);
  };

  if (count === 0) {
    // Standalone sculpted courtyard bush (lush multi-lobed dome silhouette)
    const bushH = 0.62 + (variant % 3) * 0.06;
    // Lower shaded canopy ring
    const lobes = 7;
    for (let i = 0; i < lobes; i++) {
      const ang = (i / lobes) * Math.PI * 2 + seededRand(variant + i * 3) * 0.35;
      const dist = 0.21 + seededRand(variant + i * 5) * 0.07;
      const r = 0.19 + seededRand(variant + i * 9) * 0.055;
      addPuff(
        Math.cos(ang) * dist,
        0.28 + seededRand(variant + i * 11) * 0.08,
        Math.sin(ang) * dist,
        r * 1.06,
        r * 0.88,
        r * 1.02,
        variant * 3.1 + i * 5.7,
        i % 3 === 0
      );
    }
    // Central main crown
    addPuff(0, 0.42, 0, 0.34, bushH * 0.48, 0.33, variant + 17.3, false);

    // Upper sculpted topiary tufts
    const topLobes = 4;
    for (let i = 0; i < topLobes; i++) {
      const ang = (i / topLobes) * Math.PI * 2 + variant * 0.4;
      addPuff(
        Math.cos(ang) * 0.13,
        bushH - 0.1 + seededRand(variant + i * 21) * 0.05,
        Math.sin(ang) * 0.13,
        0.16,
        0.14,
        0.16,
        variant + 41 + i * 3.3,
        false
      );
    }
    // Top bud crest on alternating variants
    if (variant % 2 === 0) {
      addPuff(0, bushH + 0.06, 0, 0.13, 0.15, 0.13, variant + 63.2, false);
    }

    // Subtle pale moon-buds / tiny lichen berries for living organic relief
    for (let i = 0; i < 4; i++) {
      const ang = seededRand(variant + i * 29) * Math.PI * 2;
      const dist = 0.24 + seededRand(variant + i * 31) * 0.09;
      const bud = new THREE.Mesh(
        new THREE.SphereGeometry(0.024, 7, 6),
        mats.hedgeBud
      );
      bud.position.set(
        Math.cos(ang) * dist,
        0.38 + seededRand(variant + i * 37) * 0.2,
        Math.sin(ang) * dist
      );
      g.add(bud);
    }
  } else {
    // Connected sculpted hedge segment spanning flush to every linked tile edge
    const hBody = 0.56;
    const hTopY = 0.13 + hBody;
    const wHalf = 0.33;

    // Central trimmed hedge core
    const hxMin = west ? -0.515 : -wHalf;
    const hxMax = east ? 0.515 : wHalf;
    const hzMin = north ? -0.515 : -wHalf;
    const hzMax = south ? 0.515 : wHalf;

    // Solid trimmed core bar (extends edge-to-edge on straight runs & corners!)
    const coreXLen = hxMax - hxMin;
    const coreZLen = hzMax - hzMin;
    const coreCX = (hxMin + hxMax) / 2;
    const coreCZ = (hzMin + hzMax) / 2;

    const addArm = (w: number, d: number, cx: number, cz: number, seed: number) => {
      const armGeo = carveStoneGeo(
        new RoundedBoxGeometry(w, hBody, d, 4, 0.14),
        0.032,
        4.1,
        seed
      );
      const arm = new THREE.Mesh(armGeo, mats.hedge);
      arm.position.set(cx, 0.13 + hBody * 0.5, cz);
      arm.castShadow = true;
      arm.receiveShadow = true;
      g.add(arm);

      // Softly rounded continuous trimmed canopy blanket covering the top
      const ridgeGeo = carveStoneGeo(
        new RoundedBoxGeometry(w * 0.88, 0.15, d * 0.88, 4, 0.072),
        0.028,
        4.5,
        seed + 9.2
      );
      const ridge = new THREE.Mesh(ridgeGeo, mats.hedge);
      ridge.position.set(cx, hTopY - 0.035, cz);
      ridge.castShadow = true;
      ridge.receiveShadow = true;
      g.add(ridge);
    };

    // For L-corners / T-junctions / crosses, draw crisp orthogonal arms so empty quadrant stays open!
    if ((north || south) && (east || west)) {
      const zW = 0.68;
      const xD = 0.68;
      const nsMin = north ? -0.52 : -wHalf;
      const nsMax = south ? 0.52 : wHalf;
      addArm(zW, nsMax - nsMin, 0, (nsMin + nsMax) / 2, variant + 2.3);
      const ewMin = west ? -0.52 : -wHalf;
      const ewMax = east ? 0.52 : wHalf;
      addArm(ewMax - ewMin, xD, (ewMin + ewMax) / 2, 0, variant + 6.7);
      // Softly rounded corner crown blending the two arms smoothly
      addPuff(0, hTopY - 0.02, 0, 0.3, 0.15, 0.3, variant + 19.4, false);
    } else {
      addArm(coreXLen, coreZLen, coreCX, coreCZ, variant + 4.1);
    }

    // Lush bridging foliage cushions right across shared borders so zero vertical seam shows
    const bridgeOffsets: Array<[boolean, number, number, boolean]> = [
      [north, 0, -0.49, false],
      [south, 0, 0.49, false],
      [east, 0.49, 0, true],
      [west, -0.49, 0, true],
    ];
    bridgeOffsets.forEach(([connected, bx, bz, isX], idx) => {
      if (!connected) return;
      addPuff(
        bx,
        0.38,
        bz,
        isX ? 0.16 : 0.29,
        0.22,
        isX ? 0.29 : 0.16,
        variant * 2 + idx * 11.3,
        true
      );
      addPuff(
        bx,
        0.61,
        bz,
        isX ? 0.2 : 0.26,
        0.13,
        isX ? 0.26 : 0.2,
        variant * 2 + idx * 17.7,
        false
      );
    });

    // Organic outer leaf puffs along exposed non-connected sides so silhouettes stay lush
    const openSides: Array<[boolean, number, number]> = [
      [!north, 0, -0.31],
      [!south, 0, 0.31],
      [!east, 0.31, 0],
      [!west, -0.31, 0],
    ];
    openSides.forEach(([isOpen, sx, sz], idx) => {
      if (!isOpen) return;
      for (let k = -1; k <= 1; k += 2) {
        const px = sx !== 0 ? sx : k * 0.18;
        const pz = sz !== 0 ? sz : k * 0.18;
        addPuff(
          px + (seededRand(variant + idx * 7 + k) - 0.5) * 0.04,
          0.3 + seededRand(variant + idx * 11 + k) * 0.2,
          pz + (seededRand(variant + idx * 13 + k) - 0.5) * 0.04,
          0.16,
          0.15,
          0.16,
          variant + idx * 23 + k * 7.1,
          k < 0
        );
      }
    });

    // Gentle rounded crown cushion along the middle/ends of hedge segments (no spiky ears)
    if (count === 1) {
      const capX = east ? -0.14 : west ? 0.14 : 0;
      const capZ = south ? -0.14 : north ? 0.14 : 0;
      addPuff(capX, hTopY - 0.02, capZ, 0.28, 0.14, 0.28, variant + 51.3, false);
    }

    // Occasional tiny pale buds scattered along the upper hedge ridge
    for (let i = 0; i < 3; i++) {
      const bx = (seededRand(variant + i * 19) - 0.5) * (east || west ? 0.72 : 0.42);
      const bz = (seededRand(variant + i * 23) - 0.5) * (north || south ? 0.72 : 0.42);
      const bud = new THREE.Mesh(
        new THREE.SphereGeometry(0.021, 6, 5),
        mats.hedgeBud
      );
      bud.position.set(bx, hTopY + 0.02 + seededRand(variant + i * 29) * 0.08, bz);
      g.add(bud);
    }
  }

  return g;
}

export function buildSlidingWall(
  axis: 'x' | 'z',
  mats: StoneMaterialLibrary,
  opts?: { span?: number; ejectable?: boolean }
): THREE.Group {
  const g = new THREE.Group();
  const span = Math.max(1, opts?.span ?? 1);
  const ejectable = Boolean(opts?.ejectable);

  // Footprint dimensions centered on local origin; scene.ts shifts anchor by +(span-1)/2 perpendicular to slide axis
  const sx = axis === 'z' ? 0.88 + (span - 1) : 0.88;
  const sz = axis === 'x' ? 0.88 + (span - 1) : 0.88;
  const cx = axis === 'z' ? 0.79 + (span - 1) : 0.79;
  const cz = axis === 'x' ? 0.79 + (span - 1) : 0.79;
  const capX = axis === 'z' ? 0.84 + (span - 1) : 0.84;
  const capZ = axis === 'x' ? 0.84 + (span - 1) : 0.84;
  // Wide barriers sit taller & heavier so players read them immediately!
  const coreH = span > 1 ? 0.56 : 0.34;
  const capY = span > 1 ? 0.74 : 0.52;

  // Smooth chamfered iron runner sled base
  const base = new THREE.Mesh(
    new RoundedBoxGeometry(sx, 0.13, sz, 3, 0.032),
    mats.iron
  );
  base.position.y = 0.065;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Corner brass-bronze bolt caps on skid frame
  const boltGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.045, 12);
  const bxOff = sx / 2 - 0.08;
  const bzOff = sz / 2 - 0.08;
  for (const fx of [-1, 1]) {
    for (const fz of [-1, 1]) {
      const bolt = new THREE.Mesh(boltGeo, ejectable ? mats.channelMat[0] : mats.bronze);
      bolt.position.set(fx * bxOff, 0.14, fz * bzOff);
      g.add(bolt);
    }
  }

  // Smooth rounded hand-hewn volcanic basalt monolith core
  const core = new THREE.Mesh(
    carveStoneGeo(new RoundedBoxGeometry(cx, coreH, cz, 4, 0.045), 0.008, 7.6, 2.3 + span),
    mats.basalt
  );
  core.position.y = 0.13 + coreH / 2;
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  // Recessed carved limestone relief panels & buttress straps along sides
  const panelCount = span;
  for (let i = 0; i < panelCount; i++) {
    const off = (i - (panelCount - 1) / 2) * 1.0;
    const panelH = span > 1 ? 0.3 : 0.18;
    const panelY = 0.13 + coreH / 2;
    const panelX = new RoundedBoxGeometry(0.46, panelH, 0.045, 2, 0.015);
    const panelZ = new RoundedBoxGeometry(0.045, panelH, 0.46, 2, 0.015);
    for (const s of [-1, 1]) {
      const px = new THREE.Mesh(panelX, mats.limestoneTrim);
      px.position.set(axis === 'z' ? off : 0, panelY, s * (cz / 2 - 0.004));
      const pz = new THREE.Mesh(panelZ, mats.limestoneTrim);
      pz.position.set(s * (cx / 2 - 0.004), panelY, axis === 'x' ? off : 0);
      g.add(px, pz);
    }
  }

  // Central iron tie-band on wide 2-tile barriers so it reads as one colossal lashed monolith
  if (span > 1) {
    const band = new THREE.Mesh(
      new RoundedBoxGeometry(axis === 'z' ? 0.16 : cx + 0.04, coreH + 0.04, axis === 'x' ? 0.16 : cz + 0.04, 2, 0.02),
      mats.iron
    );
    band.position.y = 0.13 + coreH / 2;
    g.add(band);
  }

  // Smooth chamfered hand-carved crown cap
  const cap = new THREE.Mesh(
    carveStoneGeo(new RoundedBoxGeometry(capX, 0.1, capZ, 4, 0.032), 0.007, 8.2, 4.1 + span),
    ejectable ? mats.limestoneTrim : mats.sandstone
  );
  cap.position.y = capY;
  cap.castShadow = true;
  cap.receiveShadow = true;
  g.add(cap);

  // Subtle amber edge trim strip when ejectable off the board
  if (ejectable) {
    const trim = new THREE.Mesh(
      new RoundedBoxGeometry(capX + 0.03, 0.028, capZ + 0.03, 2, 0.012),
      mats.channelMat[0]
    );
    trim.position.y = capY - 0.045;
    g.add(trim);
  }

  // Forged iron directional guide rail & central hub collar
  const barY = capY + 0.07;
  const bar = new THREE.Mesh(
    new RoundedBoxGeometry(axis === 'x' ? 0.62 : 0.12, 0.055, axis === 'z' ? 0.62 : 0.12, 2, 0.02),
    mats.iron
  );
  bar.position.y = barY;
  g.add(bar);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.075, 18), mats.bronze);
  hub.position.y = barY + 0.01;
  g.add(hub);

  // Smooth sculpted twin directional arrowheads
  const tipGeo = new THREE.ConeGeometry(0.095, 0.16, 14);
  for (const s of [-1, 1]) {
    const tip = new THREE.Mesh(tipGeo, mats.channelMat[0]);
    if (axis === 'x') {
      tip.position.set(s * 0.28, barY + 0.01, 0);
      tip.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    } else {
      tip.position.set(0, barY + 0.01, s * 0.28);
      tip.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    g.add(tip);
  }

  return g;
}

/**
 * Sloping carved stone & iron drop chute placed on the courtyard rim where an ejectable wall drops off.
 */
export function buildEjectChute(dir: Dir, mats: StoneMaterialLibrary, span = 1): THREE.Group {
  const g = new THREE.Group();
  const holder = new THREE.Group();
  holder.rotation.y = dirToYaw(dir);
  g.add(holder);

  const w = 0.72 + (span - 1);
  // Sloping stone ramp leading over the cornice edge (+Z), raised clear of the rim trim
  const ramp = new THREE.Mesh(new RoundedBoxGeometry(w, 0.07, 0.56, 2, 0.02), mats.iron);
  ramp.position.set(0, 0.02, 0.24);
  ramp.rotation.x = 0.36;
  holder.add(ramp);

  // Raised side cheek rails
  const railGeo = new RoundedBoxGeometry(0.08, 0.14, 0.56, 2, 0.02);
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(railGeo, mats.bronze);
    r.position.set(s * (w / 2 - 0.04), 0.08, 0.24);
    r.rotation.x = 0.36;
    holder.add(r);
  }

  // Glowing outward amber chevron marker laid flush along the ramp slope
  const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.24, 4), mats.channelMat[0]);
  chevron.rotation.x = Math.PI / 2 + 0.36;
  chevron.rotation.y = Math.PI / 4;
  chevron.position.set(0, 0.055, 0.28);
  holder.add(chevron);

  return g;
}

/**
 * Ornate hand-carved stone plinth & forged iron Gothic cage for the Caught! celebration modal.
 */
export function buildGothicCage(mats: StoneMaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  // Round carved stone pedestal base
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 0.18, 24), mats.basalt);
  plinth.position.y = -0.09;
  plinth.receiveShadow = true;
  g.add(plinth);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.04, 12, 32), mats.bronze);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.02;
  g.add(rim);

  // Vertical curved iron cage bars forming a domed cathedral birdcage
  const barCount = 10;
  const radius = 0.62;
  const height = 1.05;
  for (let i = 0; i < barCount; i++) {
    const a = (i / barCount) * Math.PI * 2;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * radius, 0.0, Math.sin(a) * radius),
      new THREE.Vector3(Math.cos(a) * radius, height * 0.62, Math.sin(a) * radius),
      new THREE.Vector3(Math.cos(a) * (radius * 0.64), height * 0.96, Math.sin(a) * (radius * 0.64)),
      new THREE.Vector3(Math.cos(a) * 0.12, height * 1.12, Math.sin(a) * 0.12),
    ]);
    const bar = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.02, 8, false), mats.iron);
    bar.castShadow = true;
    g.add(bar);
  }

  // Horizontal forged iron bands
  const midBand = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.024, 10, 32), mats.iron);
  midBand.rotation.x = Math.PI / 2;
  midBand.position.y = height * 0.44;
  const topBand = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.96, 0.028, 10, 32), mats.bronze);
  topBand.rotation.x = Math.PI / 2;
  topBand.position.y = height * 0.68;
  g.add(midBand, topBand);

  // Crown finial ring
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), mats.bronze);
  cap.position.y = height * 1.14;
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 20), mats.iron);
  loop.position.y = height * 1.28;
  g.add(cap, loop);

  return g;
}

export function buildTurnstile(
  def: TurnstileDef,
  mats: StoneMaterialLibrary,
  accentMat?: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();

  // Smooth beveled 12-tooth forged iron gear wheel base
  const gearShape = new THREE.Shape();
  const teeth = 12;
  const rOut = 0.46;
  const rIn = 0.38;
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? rOut : rIn;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) gearShape.moveTo(px, py);
    else gearShape.lineTo(px, py);
  }
  gearShape.closePath();

  const gearGeo = new THREE.ExtrudeGeometry(gearShape, {
    depth: 0.07,
    curveSegments: 16,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  gearGeo.rotateX(Math.PI / 2);
  const gear = new THREE.Mesh(gearGeo, mats.iron);
  gear.position.y = 0.09;
  gear.castShadow = true;
  gear.receiveShadow = true;
  g.add(gear);

  // Turned LatheGeometry central stone hub turret
  const hubProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.3, 0.12),
    new THREE.Vector2(0.25, 0.24),
    new THREE.Vector2(0.28, 0.46),
    new THREE.Vector2(0.24, 0.56),
    new THREE.Vector2(0.18, 0.62),
    new THREE.Vector2(0.0, 0.64),
  ];
  const hub = new THREE.Mesh(new THREE.LatheGeometry(hubProfile, 24), mats.basalt);
  hub.position.y = 0.06;
  hub.castShadow = true;
  hub.receiveShadow = true;
  g.add(hub);

  // Bronze collar ring & glowing amber dome cap
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 10, 24), mats.bronze);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.58;
  g.add(collar);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.6),
    accentMat ?? mats.bronze
  );
  cap.position.y = 0.65;
  g.add(cap);

  // Smooth rounded stone arms with coping caps & bronze rivets
  const makeArm = (yaw: number) => {
    const arm = new THREE.Group();
    arm.rotation.y = yaw;
    const wall = new THREE.Mesh(
      carveStoneGeo(new RoundedBoxGeometry(0.46, 0.48, 0.96, 3, 0.042), 0.008, 7.6, yaw + 1.4),
      mats.basalt
    );
    wall.position.set(0, 0.25, -0.76);
    wall.castShadow = true;
    wall.receiveShadow = true;

    const top = new THREE.Mesh(
      carveStoneGeo(new RoundedBoxGeometry(0.52, 0.095, 1.0, 3, 0.032), 0.007, 8.1, yaw + 3.2),
      mats.sandstone
    );
    top.position.set(0, 0.53, -0.76);
    top.castShadow = true;

    const strap = new THREE.Mesh(
      new RoundedBoxGeometry(0.54, 0.04, 0.14, 2, 0.014),
      mats.iron
    );
    strap.position.set(0, 0.53, -1.04);

    arm.add(wall, top, strap);
    return arm;
  };

  g.add(makeArm(0));
  if (def.shape === 'L') {
    g.add(makeArm(-Math.PI / 2));
  } else {
    g.add(makeArm(Math.PI));
  }

  return g;
}

export function buildGate(channel: GateChannel, mats: StoneMaterialLibrary): {
  group: THREE.Group;
  blades: THREE.Group;
} {
  const group = new THREE.Group();

  // Smooth chamfered floor recess socket
  const frame = new THREE.Mesh(
    new RoundedBoxGeometry(0.92, 0.055, 0.92, 3, 0.02),
    mats.basalt
  );
  frame.position.y = 0.027;
  frame.receiveShadow = true;
  group.add(frame);

  // Recessed channel emblem (diamond vs ring)
  const runeGeo =
    channel === 0
      ? new RoundedBoxGeometry(0.24, 0.028, 0.24, 2, 0.01)
      : new THREE.TorusGeometry(0.14, 0.026, 10, 24);
  const rune = new THREE.Mesh(runeGeo, mats.channelMat[channel]);
  rune.position.y = 0.058;
  if (channel === 0) rune.rotation.y = Math.PI / 4;
  else rune.rotation.x = Math.PI / 2;
  group.add(rune);

  // Rising ornate forged iron-stone portcullis blades
  const blades = new THREE.Group();
  const block = new THREE.Mesh(
    new RoundedBoxGeometry(0.8, 0.64, 0.34, 3, 0.04),
    mats.iron
  );
  block.position.y = 0.32;
  block.castShadow = true;
  block.receiveShadow = true;

  const trim = new THREE.Mesh(
    new RoundedBoxGeometry(0.84, 0.09, 0.38, 3, 0.025),
    mats.channelMat[channel]
  );
  trim.position.y = 0.67;

  const spearProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.088, 0.09),
    new THREE.Vector2(0.04, 0.19),
    new THREE.Vector2(0.0, 0.27),
  ];
  const spearGeo = new THREE.LatheGeometry(spearProfile, 12);
  for (const sx of [-0.26, 0, 0.26]) {
    const sp = new THREE.Mesh(spearGeo, mats.bronze);
    sp.position.set(sx, 0.71, 0);
    sp.castShadow = true;
    blades.add(sp);
  }
  blades.add(block, trim);
  group.add(blades);

  return { group, blades };
}

export function buildLever(channel: GateChannel, mats: StoneMaterialLibrary): {
  group: THREE.Group;
  handle: THREE.Group;
} {
  const group = new THREE.Group();

  const base = new THREE.Mesh(
    new RoundedBoxGeometry(0.76, 0.17, 0.76, 3, 0.035),
    mats.basalt
  );
  base.position.y = 0.085;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Smooth arched pivot housing
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.042, 10, 20, Math.PI),
    mats.iron
  );
  arch.rotation.y = Math.PI / 2;
  arch.position.y = 0.17;
  group.add(arch);

  const handle = new THREE.Group();
  handle.position.y = 0.19;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.56, 12), mats.iron);
  rod.position.y = 0.28;
  rod.castShadow = true;

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 16), mats.bronze);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.52;

  const knobGeo =
    channel === 0
      ? new THREE.OctahedronGeometry(0.14, 3)
      : new THREE.SphereGeometry(0.125, 20, 16);
  const knob = new THREE.Mesh(knobGeo, mats.channelMat[channel]);
  knob.position.y = 0.62;
  knob.castShadow = true;
  handle.add(rod, collar, knob);
  group.add(handle);

  return { group, handle };
}

export function buildPlate(channel: GateChannel, mats: StoneMaterialLibrary): {
  group: THREE.Group;
  pad: THREE.Mesh;
} {
  const group = new THREE.Group();

  const rim = new THREE.Mesh(
    new RoundedBoxGeometry(0.86, 0.05, 0.86, 3, 0.022),
    mats.iron
  );
  rim.position.y = 0.025;
  rim.receiveShadow = true;
  group.add(rim);

  const pad = new THREE.Mesh(
    new RoundedBoxGeometry(0.66, 0.068, 0.66, 3, 0.026),
    mats.channelMat[channel]
  );
  pad.position.y = 0.055;
  pad.receiveShadow = true;
  group.add(pad);

  return { group, pad };
}

export function buildWindVent(
  dir: Dir,
  mats: StoneMaterialLibrary,
  accentMat?: THREE.MeshStandardMaterial
): THREE.Group {
  const ventAccent = accentMat ?? mats.windRune;
  const group = new THREE.Group();
  const head = new THREE.Group();
  head.rotation.y = dirToYaw(dir);
  group.add(head);

  // Rounded carved stone pedestal base
  const base = new THREE.Mesh(
    new RoundedBoxGeometry(0.84, 0.18, 0.84, 3, 0.036),
    mats.basalt
  );
  base.position.y = 0.09;
  base.castShadow = true;
  base.receiveShadow = true;
  head.add(base);

  // Sculpted hand-carved bellows stone body
  const body = new THREE.Mesh(
    carveStoneGeo(new RoundedBoxGeometry(0.68, 0.48, 0.72, 4, 0.08), 0.01, 7.8, 6.2),
    mats.sandstone
  );
  body.position.set(0, 0.4, -0.04);
  body.castShadow = true;
  body.receiveShadow = true;
  head.add(body);

  // Flared circular carved stone trumpet nozzle facing +Z
  const nozzleProfile = [
    new THREE.Vector2(0.14, 0.0),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.21, 0.09),
    new THREE.Vector2(0.27, 0.18),
    new THREE.Vector2(0.22, 0.2),
    new THREE.Vector2(0.15, 0.14),
    new THREE.Vector2(0.13, 0.02),
  ];
  const nozzle = new THREE.Mesh(new THREE.LatheGeometry(nozzleProfile, 24), mats.iron);
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(0, 0.4, 0.26);
  nozzle.castShadow = true;
  head.add(nozzle);

  // Luminous glowing wind aperture disc inside trumpet nozzle
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.145, 22), ventAccent);
  glow.position.set(0, 0.4, 0.37);
  head.add(glow);

  // Bronze side cheek scrolls
  const scrollGeo = new THREE.TorusGeometry(0.095, 0.024, 8, 18);
  for (const sx of [-1, 1]) {
    const sc = new THREE.Mesh(scrollGeo, mats.bronze);
    sc.rotation.y = Math.PI / 2;
    sc.position.set(sx * 0.34, 0.42, 0.06);
    head.add(sc);
  }

  // Smooth forward-pointing wind fin crest
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 14), ventAccent);
  crest.rotation.x = Math.PI / 2;
  crest.position.set(0, 0.69, 0.1);
  head.add(crest);

  return group;
}

export function buildChime(
  mats: StoneMaterialLibrary,
  accentMat?: THREE.MeshStandardMaterial
): {
  group: THREE.Group;
  bell: THREE.Group;
} {
  const bellMat = accentMat ?? mats.bronze;
  const group = new THREE.Group();

  // Chamfered twin pier plinths
  const plinthGeo = new RoundedBoxGeometry(0.26, 0.12, 0.3, 3, 0.025);
  for (const sx of [-1, 1]) {
    const pl = new THREE.Mesh(plinthGeo, mats.basalt);
    pl.position.set(sx * 0.3, 0.06, 0);
    pl.castShadow = true;
    pl.receiveShadow = true;
    group.add(pl);
  }

  // Smooth pointed Gothic stone arch frame via ExtrudeGeometry
  const archShape = new THREE.Shape();
  archShape.moveTo(-0.4, 0.1);
  archShape.lineTo(-0.4, 0.66);
  archShape.quadraticCurveTo(-0.36, 0.96, 0, 1.08);
  archShape.quadraticCurveTo(0.36, 0.96, 0.4, 0.66);
  archShape.lineTo(0.4, 0.1);
  archShape.lineTo(0.22, 0.1);
  archShape.lineTo(0.22, 0.64);
  archShape.quadraticCurveTo(0.2, 0.82, 0, 0.9);
  archShape.quadraticCurveTo(-0.2, 0.82, -0.22, 0.64);
  archShape.lineTo(-0.22, 0.1);
  archShape.closePath();

  const archGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 0.2,
    curveSegments: 28,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.02,
    bevelSegments: 4,
  });
  archGeo.translate(0, 0, -0.1);
  carveStoneGeo(archGeo, 0.009, 8.8, 9.1);
  const archMesh = new THREE.Mesh(archGeo, mats.limestoneTrim);
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  group.add(archMesh);

  // Turned stone-bronze apex finial (matches linked lever/plate color!)
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 2), bellMat);
  finial.scale.set(0.8, 1.35, 0.8);
  finial.position.set(0, 1.18, 0);
  group.add(finial);

  // Forged iron crossbar yoke inside the arch
  const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.52, 14), mats.iron);
  yoke.rotation.z = Math.PI / 2;
  yoke.position.set(0, 0.74, 0);
  group.add(yoke);

  // True classic bronze bell silhouette via LatheGeometry
  const bell = new THREE.Group();
  bell.position.set(0, 0.74, 0);

  const bellProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.06, -0.02),
    new THREE.Vector2(0.095, -0.08),
    new THREE.Vector2(0.115, -0.2),
    new THREE.Vector2(0.16, -0.34),
    new THREE.Vector2(0.23, -0.42),
    new THREE.Vector2(0.215, -0.44),
    new THREE.Vector2(0.175, -0.42),
    new THREE.Vector2(0.12, -0.32),
  ];
  const bellBody = new THREE.Mesh(new THREE.LatheGeometry(bellProfile, 40), bellMat);
  bellBody.castShadow = true;

  const bellInteriorCap = new THREE.Mesh(new THREE.CircleGeometry(0.12, 40), bellMat);
  bellInteriorCap.rotation.x = Math.PI / 2;
  bellInteriorCap.position.y = -0.32;

  const lipRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.018, 14, 40), accentMat ?? mats.bronze);
  lipRing.rotation.x = Math.PI / 2;
  lipRing.position.y = -0.41;

  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), mats.iron);
  clapper.position.y = -0.46;

  bell.add(bellBody, bellInteriorCap, lipRing, clapper);
  group.add(bell);

  return { group, bell };
}

export function buildPortalArch(
  mats: StoneMaterialLibrary,
  ringMat: THREE.Material = mats.portalRune,
  lanternMats: readonly THREE.Material[] = []
): {
  group: THREE.Group;
  ring: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Chamfered floor sill
  const sill = new THREE.Mesh(
    new RoundedBoxGeometry(0.9, 0.06, 0.9, 3, 0.025),
    mats.basalt
  );
  sill.position.y = 0.03;
  sill.receiveShadow = true;
  group.add(sill);

  // Twin smooth tapered octagonal obelisks with collars & floating crystal tips
  const obGeo = new THREE.CylinderGeometry(0.065, 0.1, 0.72, 8);
  const colGeo = new THREE.TorusGeometry(0.095, 0.02, 8, 16);
  const capGeo = new THREE.OctahedronGeometry(0.085, 0);
  for (const [i, [ox, oz]] of [[-0.36, -0.36], [0.36, 0.36]].entries()) {
    const ob = new THREE.Mesh(obGeo, mats.basalt);
    ob.position.set(ox, 0.4, oz);
    ob.castShadow = true;
    const col = new THREE.Mesh(colGeo, mats.bronze);
    col.rotation.x = Math.PI / 2;
    col.position.set(ox, 0.68, oz);
    const cap = new THREE.Mesh(
      capGeo,
      lanternMats[i] ?? lanternMats[0] ?? mats.portalRune
    );
    cap.scale.set(0.85, 1.4, 0.85);
    cap.position.set(ox, 0.88, oz);
    group.add(ob, col, cap);
  }

  // Smooth spinning glowing portal torus ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.036, 14, 36), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.1;
  group.add(ring);

  // Secondary subtle outer brass-iron socket ring
  const outer = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.02, 10, 32), mats.iron);
  outer.rotation.x = Math.PI / 2;
  outer.position.y = 0.07;
  group.add(outer);

  return { group, ring };
}

export function buildDecoyPit(mats: StoneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const rim = new THREE.Mesh(
    new RoundedBoxGeometry(0.88, 0.065, 0.88, 3, 0.025),
    mats.basalt
  );
  rim.position.y = 0.032;
  rim.receiveShadow = true;
  group.add(rim);

  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, 0.68), mats.decoyRune);
  glow.position.y = 0.064;
  group.add(glow);

  // Smooth cylindrical diagonal warning crossbars with central rivet
  const barGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.72, 10);
  barGeo.rotateZ(Math.PI / 2);
  const b1 = new THREE.Mesh(barGeo, mats.iron);
  b1.rotation.y = Math.PI / 4;
  b1.position.y = 0.088;
  const b2 = new THREE.Mesh(barGeo, mats.iron);
  b2.rotation.y = -Math.PI / 4;
  b2.position.y = 0.088;
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), mats.bronze);
  hub.position.y = 0.1;
  group.add(b1, b2, hub);

  return group;
}

export interface ChuteOpening {
  dir: Dir;
  /** Coordinate along the rim edge (world X for north/south, world Z for east/west). */
  coord: number;
  /** Half-width of the chute cutout along the rim edge including clearance. */
  halfSpan: number;
}

export function buildCourtyardFoundation(
  size: number,
  mats: StoneMaterialLibrary,
  chuteOpenings: ChuteOpening[] = []
): { group: THREE.Group; flames: THREE.Mesh[] } {
  const group = new THREE.Group();
  const boardSpan = size + 0.86;

  // Smooth rounded hand-dressed outer carved cornice frame
  const cornice = new THREE.Mesh(
    carveStoneGeo(new RoundedBoxGeometry(boardSpan, 0.4, boardSpan, 3, 0.055), 0.009, 3.6, 1.5),
    mats.basalt
  );
  cornice.position.y = -0.22;
  cornice.receiveShadow = true;
  cornice.castShadow = true;
  group.add(cornice);

  // Architectural carved corbel/dentil brackets around all 4 edges
  const corbelGeo = carveStoneGeo(new RoundedBoxGeometry(0.28, 0.24, 0.24, 2, 0.03), 0.007, 9.2, 2.8);
  const count = size + 1;
  for (let i = 0; i < count; i++) {
    const t = -boardSpan / 2 + 0.8 + (i / (count - 1)) * (boardSpan - 1.6);
    for (const side of [-1, 1]) {
      const cx = new THREE.Mesh(corbelGeo, mats.sandstone);
      cx.position.set(t, -0.42, side * (boardSpan / 2 - 0.2));
      const cz = new THREE.Mesh(corbelGeo, mats.sandstone);
      cz.rotation.y = Math.PI / 2;
      cz.position.set(side * (boardSpan / 2 - 0.2), -0.42, t);
      group.add(cx, cz);
    }
  }

  // Low carved Gothic outer parapet battlements (merlons) outside playable rim
  const merlonGeo = carveStoneGeo(new RoundedBoxGeometry(0.42, 0.24, 0.14, 2, 0.025), 0.006, 8.8, 3.1);
  const parapetCapGeo = new RoundedBoxGeometry(0.48, 0.055, 0.18, 2, 0.015);
  const rimOff = boardSpan / 2 - 0.11;
  const merlonCount = Math.max(2, size - 1);
  const isBlockedByChute = (dir: Dir, coord: number) =>
    chuteOpenings.some((o) => o.dir === dir && Math.abs(coord - o.coord) < o.halfSpan);

  for (let i = 0; i < merlonCount; i++) {
    const u = merlonCount === 1 ? 0 : (i / (merlonCount - 1)) * 2 - 1;
    const pos = u * (boardSpan / 2 - 0.98);
    // Leave subtle low battlements all around without blocking drop chutes or corner braziers
    for (const side of [-1, 1]) {
      const zDir: Dir = side < 0 ? 0 : 2;
      if (!isBlockedByChute(zDir, pos)) {
        const mx = new THREE.Mesh(merlonGeo, mats.limestoneTrim);
        mx.position.set(pos, 0.11, side * rimOff);
        mx.castShadow = true;
        mx.receiveShadow = true;
        const mxc = new THREE.Mesh(parapetCapGeo, mats.sandstone);
        mxc.position.set(pos, 0.245, side * rimOff);
        mxc.receiveShadow = true;
        group.add(mx, mxc);
      }

      const xDir: Dir = side < 0 ? 3 : 1;
      if (!isBlockedByChute(xDir, pos)) {
        const mz = new THREE.Mesh(merlonGeo, mats.limestoneTrim);
        mz.rotation.y = Math.PI / 2;
        mz.position.set(side * rimOff, 0.11, pos);
        mz.castShadow = true;
        mz.receiveShadow = true;
        const mzc = new THREE.Mesh(parapetCapGeo, mats.sandstone);
        mzc.rotation.y = Math.PI / 2;
        mzc.position.set(side * rimOff, 0.245, pos);
        mzc.receiveShadow = true;
        group.add(mz, mzc);
      }
    }
  }

  // Smooth stepped mid plinth
  const mid = new THREE.Mesh(
    carveStoneGeo(new RoundedBoxGeometry(boardSpan - 0.4, 0.62, boardSpan - 0.4, 3, 0.06), 0.012, 3.2, 4.9),
    mats.sandstone
  );
  mid.position.y = -0.74;
  mid.receiveShadow = true;
  group.add(mid);

  // Tapered quarry bastion rock underside
  const under = new THREE.Mesh(
    new THREE.CylinderGeometry(boardSpan * 0.56, boardSpan * 0.24, 3.2, 8),
    mats.basalt
  );
  under.rotation.y = Math.PI / 8;
  under.position.y = -2.6;
  group.add(under);

  // 4 Sculpted Gothic Corner Braziers
  const flames: THREE.Mesh[] = [];
  const half = boardSpan / 2 - 0.25;
  const bowlProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.0),
    new THREE.Vector2(0.13, 0.07),
    new THREE.Vector2(0.24, 0.16),
    new THREE.Vector2(0.26, 0.23),
    new THREE.Vector2(0.22, 0.24),
    new THREE.Vector2(0.18, 0.17),
    new THREE.Vector2(0.0, 0.13),
  ];
  const bowlGeo = new THREE.LatheGeometry(bowlProfile, 32);
  const flameProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.04),
    new THREE.Vector2(0.13, 0.12),
    new THREE.Vector2(0.065, 0.24),
    new THREE.Vector2(0.0, 0.34),
  ];
  const flameGeo = new THREE.LatheGeometry(flameProfile, 24);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const brazier = new THREE.Group();
      brazier.position.set(sx * half, -0.02, sz * half);

      const pl = new THREE.Mesh(
        new RoundedBoxGeometry(0.46, 0.12, 0.46, 3, 0.03),
        mats.basalt
      );
      pl.position.y = 0.06;
      const post = new THREE.Mesh(
        carveStoneGeo(new RoundedBoxGeometry(0.36, 0.42, 0.36, 3, 0.04), 0.008, 9.4, sx * 3.1 + sz * 5.7),
        mats.limestoneTrim
      );
      post.position.y = 0.3;
      post.castShadow = true;

      const cap = new THREE.Mesh(
        new RoundedBoxGeometry(0.44, 0.08, 0.44, 3, 0.025),
        mats.sandstone
      );
      cap.position.y = 0.53;

      const bowl = new THREE.Mesh(bowlGeo, mats.iron);
      bowl.position.y = 0.56;
      const flame = new THREE.Mesh(flameGeo, mats.ember);
      flame.position.y = 0.68;
      const flameCore = new THREE.Mesh(flameGeo, mats.emberCore);
      flameCore.scale.set(0.55, 0.62, 0.55);
      flameCore.position.y = 0.02;
      flame.add(flameCore);
      flames.push(flame);

      brazier.add(pl, post, cap, bowl, flame);
      group.add(brazier);

      // Subtle living moss tufts tucked at the outer brazier bases
      const tuftGeo = new THREE.DodecahedronGeometry(0.11, 1);
      for (let t = 0; t < 2; t++) {
        const tuft = new THREE.Mesh(tuftGeo, t === 0 ? mats.hedge : mats.hedgeDark);
        tuft.scale.set(1.3, 0.42, 0.95);
        tuft.position.set(
          sx * (half - 0.16 - t * 0.14),
          0.015,
          sz * (half - 0.04 - (1 - t) * 0.2)
        );
        tuft.rotation.y = sx * 0.7 + sz * 1.1 + t;
        tuft.receiveShadow = true;
        group.add(tuft);
      }
    }
  }

  return { group, flames };
}

export interface TrapDoorRig {
  group: THREE.Group;
  leafL: THREE.Group;
  leafR: THREE.Group;
  glow: THREE.Mesh;
  pips: THREE.Mesh[];
}

export function buildTrapDoor(mats: StoneMaterialLibrary, period = 2): TrapDoorRig {
  const group = new THREE.Group();

  // Outer carved basalt curb collar frame
  const curbH = 0.065;
  const cx = new RoundedBoxGeometry(0.92, curbH, 0.1, 2, 0.02);
  const cz = new RoundedBoxGeometry(0.1, curbH, 0.74, 2, 0.02);
  const n = new THREE.Mesh(cx, mats.basalt);
  n.position.set(0, curbH / 2, -0.41);
  const s = new THREE.Mesh(cx, mats.basalt);
  s.position.set(0, curbH / 2, 0.41);
  const w = new THREE.Mesh(cz, mats.basalt);
  w.position.set(-0.41, curbH / 2, 0);
  const e = new THREE.Mesh(cz, mats.basalt);
  e.position.set(0.41, curbH / 2, 0);
  for (const m of [n, s, w, e]) {
    m.receiveShadow = true;
    group.add(m);
  }

  // Recessed glowing amber hazard pit floor
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.018, 0.74), mats.ember);
  glow.position.y = 0.01;
  group.add(glow);

  // Twin hinged forged iron double-leaf doors that swing open on open turns
  const makeLeaf = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.36, 0.062, 0);
    const panel = new THREE.Mesh(
      new RoundedBoxGeometry(0.36, 0.042, 0.72, 2, 0.012),
      mats.iron
    );
    panel.position.set(-side * 0.18, 0, 0);
    panel.castShadow = true;
    panel.receiveShadow = true;
    const band = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.02, 0.075, 1, 0.008), mats.bronze);
    band.position.set(-side * 0.18, 0.026, -0.2);
    const band2 = band.clone();
    band2.position.z = 0.2;
    pivot.add(panel, band, band2);
    group.add(pivot);
    return pivot;
  };
  const leafL = makeLeaf(-1);
  const leafR = makeLeaf(1);

  // Small bronze/ember cycle pips embedded along the front curb showing turns until open
  const pips: THREE.Mesh[] = [];
  const count = Math.min(3, Math.max(2, period));
  const pipGeo = new THREE.SphereGeometry(0.036, 10, 8);
  for (let i = 0; i < count; i++) {
    const pip = new THREE.Mesh(pipGeo, mats.channelMat[0].clone());
    pip.position.set((i - (count - 1) / 2) * 0.18, curbH + 0.012, 0.41);
    pips.push(pip);
    group.add(pip);
  }

  return { group, leafL, leafR, glow, pips };
}

export interface SpringRig {
  group: THREE.Group;
  plate: THREE.Mesh;
  coil: THREE.Mesh;
}

export function buildSpringLauncher(dir: Dir, mats: StoneMaterialLibrary): SpringRig {
  const group = new THREE.Group();

  // Carved recessed stone socket base
  const base = new THREE.Mesh(
    carveStoneGeo(new RoundedBoxGeometry(0.84, 0.08, 0.84, 3, 0.025), 0.006, 9.0, 2.2),
    mats.basalt
  );
  base.position.y = 0.04;
  base.receiveShadow = true;
  base.castShadow = true;
  group.add(base);

  // Corner brass bolts securing the mechanism
  const boltGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.04, 8);
  for (const bx of [-0.31, 0.31]) {
    for (const bz of [-0.31, 0.31]) {
      const bolt = new THREE.Mesh(boltGeo, mats.bronze);
      bolt.position.set(bx, 0.088, bz);
      group.add(bolt);
    }
  }

  // Coiled bronze compression spring helix
  const coilPts: THREE.Vector3[] = [];
  const turns = 3.2;
  const segs = 36;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = t * Math.PI * 2 * turns;
    coilPts.push(new THREE.Vector3(Math.cos(ang) * 0.19, 0.105 + t * 0.045, Math.sin(ang) * 0.19));
  }
  const coilCurve = new THREE.CatmullRomCurve3(coilPts);
  const coil = new THREE.Mesh(new THREE.TubeGeometry(coilCurve, 44, 0.018, 8, false), mats.bronze);
  coil.castShadow = true;
  group.add(coil);

  // Forged iron launch pad plate angled subtly toward launch direction
  const plate = new THREE.Mesh(
    new RoundedBoxGeometry(0.58, 0.055, 0.58, 3, 0.018),
    mats.iron
  );
  plate.position.y = 0.24;
  plate.castShadow = true;
  plate.receiveShadow = true;

  // Embedded amber/gold arrow chevron inlay showing launch direction (-Z local)
  const stem = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, 0.02, 0.22),
    mats.channelMat[0]
  );
  stem.position.set(0, 0.03, 0.05);
  const headGeo = new THREE.ConeGeometry(0.13, 0.18, 3);
  headGeo.rotateX(-Math.PI / 2);
  headGeo.scale(1.0, 0.2, 1.0);
  const head = new THREE.Mesh(headGeo, mats.channelMat[0]);
  head.position.set(0, 0.034, -0.13);
  plate.add(stem, head);

  const dirPivot = new THREE.Group();
  dirPivot.rotation.y = dirToYaw(dir);
  plate.rotation.x = -0.12;
  dirPivot.add(plate);
  group.add(dirPivot);

  return { group, plate, coil };
}

export interface DeflectorRig {
  group: THREE.Group;
  vane: THREE.Group;
}

/**
 * Hand-carved rotating Wind Deflector pedestal with an angled steel-blue mirror vane.
 * orientation 0 ('/'): +PI/4 yaw (N<->E, S<->W)
 * orientation 1 ('\\'): -PI/4 yaw (N<->W, S<->E)
 */
export function buildWindDeflector(
  orientation: 0 | 1,
  mats: StoneMaterialLibrary
): DeflectorRig {
  const group = new THREE.Group();

  // Carved octagonal stone pedestal base
  const plinth = new THREE.Mesh(
    carveStoneGeo(new THREE.CylinderGeometry(0.38, 0.43, 0.14, 8), 0.006, 9.2, 2.4),
    mats.basalt
  );
  plinth.position.y = 0.07;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Bronze turntable ring marking that this piece rotates on tap
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.022, 8, 24),
    mats.bronze
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.145;
  group.add(ring);

  // Rotating mirror vane assembly
  const vane = new THREE.Group();
  vane.position.y = 0.15;

  const spindle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 0.16, 10),
    mats.bronze
  );
  spindle.position.y = 0.08;
  spindle.castShadow = true;
  vane.add(spindle);

  // Forged iron mirror frame
  const frame = new THREE.Mesh(
    new RoundedBoxGeometry(0.84, 0.56, 0.11, 2, 0.022),
    mats.iron
  );
  frame.position.y = 0.32;
  frame.castShadow = true;
  frame.receiveShadow = true;
  vane.add(frame);

  // Double-sided burnished reflective wind-mirror plates
  const plateGeo = new THREE.BoxGeometry(0.72, 0.42, 0.145);
  const plate = new THREE.Mesh(plateGeo, mats.deflectorMirror);
  plate.position.y = 0.32;
  vane.add(plate);

  // Glowing wind-rune edge rails along top & bottom of mirror so angle reads instantly
  const edgeGeo = new THREE.BoxGeometry(0.76, 0.035, 0.15);
  const topEdge = new THREE.Mesh(edgeGeo, mats.windRune);
  topEdge.position.y = 0.54;
  const botEdge = new THREE.Mesh(edgeGeo, mats.windRune);
  botEdge.position.y = 0.1;
  vane.add(topEdge, botEdge);

  // Decorative carved finial knob
  const knob = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), mats.bronze);
  knob.position.y = 0.66;
  vane.add(knob);

  vane.rotation.y = orientation === 0 ? Math.PI / 4 : -Math.PI / 4;
  group.add(vane);

  return { group, vane };
}

/**
 * Raised amber-olive briar moss cushions & tacky beads that distinguish Sticky Moss
 * from flat slippery Wet Moss at a single glance.
 */
export function buildStickyMossTufts(
  mats: StoneMaterialLibrary,
  seed: number
): THREE.Group {
  const g = new THREE.Group();
  const puffGeo = new THREE.DodecahedronGeometry(1, 1);
  const beadGeo = new THREE.SphereGeometry(0.04, 8, 6);

  const tuftCount = 6;
  for (let i = 0; i < tuftCount; i++) {
    const a = seededRand(seed * 13 + i * 7.1) * Math.PI * 2;
    const r = 0.12 + seededRand(seed * 5 + i * 3.7) * 0.25;
    const puff = new THREE.Mesh(puffGeo, mats.stickyMoss);
    const sx = 0.11 + seededRand(seed + i * 11.3) * 0.09;
    const sy = 0.045 + seededRand(seed + i * 17.9) * 0.04;
    const sz = 0.1 + seededRand(seed + i * 19.1) * 0.09;
    puff.scale.set(sx, sy, sz);
    puff.position.set(Math.cos(a) * r, sy * 0.6, Math.sin(a) * r);
    puff.receiveShadow = true;
    puff.castShadow = true;
    g.add(puff);

    if (i % 2 === 0) {
      const bead = new THREE.Mesh(beadGeo, mats.channelMat[0]);
      bead.position.set(Math.cos(a) * r, sy * 1.15, Math.sin(a) * r);
      g.add(bead);
    }
  }
  return g;
}
