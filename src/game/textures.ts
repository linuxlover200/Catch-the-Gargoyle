import * as THREE from 'three';

export interface StoneTextureSet {
  limestoneMap: THREE.CanvasTexture;
  limestoneBump: THREE.CanvasTexture;
  limestoneRough: THREE.CanvasTexture;
  basaltMap: THREE.CanvasTexture;
  basaltBump: THREE.CanvasTexture;
  sandstoneMap: THREE.CanvasTexture;
  sandstoneBump: THREE.CanvasTexture;
  carvedStoneMap: THREE.CanvasTexture;
  carvedStoneBump: THREE.CanvasTexture;
  ironBump: THREE.CanvasTexture;
  mossMap: THREE.CanvasTexture;
  mossBump: THREE.CanvasTexture;
  mossRough: THREE.CanvasTexture;
  crackedMap: THREE.CanvasTexture;
  crackedBump: THREE.CanvasTexture;
  hedgeMap: THREE.CanvasTexture;
  hedgeBump: THREE.CanvasTexture;
  hedgeRough: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2D(x: number, y: number, seed: number): number {
  let h = Math.imul(x * 374761393 + y * 668265263 + seed * 1442695041, 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeat = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tileable mineral stone grain with multi-angle hand-chiseled marks,
 * crystalline quartz/mica flecks, pitted pores, and mottled weathering.
 * Intentionally avoids horizontal striations that can read like wood grain.
 */
function paintStoneNoise(
  ctx: CanvasRenderingContext2D,
  size: number,
  baseR: number,
  baseG: number,
  baseB: number,
  variance: number,
  seed: number,
  speckleCount: number,
  chiselCount = 0
): void {
  ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
  ctx.fillRect(0, 0, size, size);

  // Broad mottled mineral & quarry weathering patches (wrapped for seamless tiling)
  for (let i = 0; i < 90; i++) {
    const x = hash2D(i, 1, seed) * size;
    const y = hash2D(i, 2, seed) * size;
    const r = (size / 256) * (14 + hash2D(i, 3, seed) * 44);
    const delta = (hash2D(i, 4, seed) - 0.5) * variance * 1.45;
    // Slight cool/warm mineral variation so surface feels natural granite/limestone
    const coolShift = (hash2D(i, 5, seed) - 0.5) * 6;
    const cr = Math.max(0, Math.min(255, Math.round(baseR + delta - coolShift * 0.4)));
    const cg = Math.max(0, Math.min(255, Math.round(baseG + delta)));
    const cb = Math.max(0, Math.min(255, Math.round(baseB + delta + coolShift * 0.6)));
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) continue;
        const g = ctx.createRadialGradient(x + ox, y + oy, 1, x + ox, y + oy, r);
        g.addColorStop(0, `rgba(${cr},${cg},${cb},0.26)`);
        g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  }

  // Fine mineral pitting & crystalline quartz/feldspar speckles
  const scale = size / 256;
  const maxSpeck = Math.min(speckleCount, 6500);
  for (let i = 0; i < maxSpeck; i++) {
    const x = hash2D(i, 11, seed) * size;
    const y = hash2D(i, 12, seed) * size;
    const rad = Math.max(0.9, scale * (0.45 + hash2D(i, 13, seed) * 1.4));
    const kind = hash2D(i, 15, seed);
    if (kind < 0.52) {
      // Dark stone pore / mica fleck
      ctx.fillStyle = `rgba(18,21,26,${0.09 + hash2D(i, 16, seed) * 0.19})`;
    } else if (kind < 0.86) {
      // Pale quartz crystal fleck
      ctx.fillStyle = `rgba(226,229,232,${0.06 + hash2D(i, 16, seed) * 0.12})`;
    } else {
      // Deeper quarry pit shadow
      ctx.fillStyle = `rgba(12,14,18,${0.18 + hash2D(i, 16, seed) * 0.16})`;
    }
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp bush-hammered & oblique stonemason chisel scallops / gouges
  if (chiselCount > 0) {
    ctx.lineCap = 'round';
    for (let i = 0; i < chiselCount; i++) {
      const x = hash2D(i, 21, seed) * size;
      const y = hash2D(i, 22, seed) * size;
      const angle = (hash2D(i, 23, seed) - 0.5) * Math.PI;
      const len = scale * (4 + hash2D(i, 24, seed) * 9);
      const dx = Math.cos(angle) * len;
      const dy = Math.sin(angle) * len;
      // Dark carved groove
      ctx.strokeStyle = `rgba(16,19,24,${0.11 + hash2D(i, 25, seed) * 0.12})`;
      ctx.lineWidth = scale * (1.2 + hash2D(i, 26, seed) * 1.4);
      ctx.beginPath();
      ctx.moveTo(x - dx * 0.5, y - dy * 0.5);
      ctx.lineTo(x + dx * 0.5, y + dy * 0.5);
      ctx.stroke();
      // Subtle chipped highlight edge beside the chisel strike
      ctx.strokeStyle = `rgba(232,234,236,${0.07 + hash2D(i, 27, seed) * 0.08})`;
      ctx.lineWidth = scale * 0.9;
      ctx.beginPath();
      ctx.moveTo(x - dx * 0.45 + 1.2 * scale, y - dy * 0.45 - 1.0 * scale);
      ctx.lineTo(x + dx * 0.45 + 1.2 * scale, y + dy * 0.45 - 1.0 * scale);
      ctx.stroke();
    }
  }
}

/**
 * Adds subtle hand-chiseled hairline rock fractures so masonry feels quarried
 * and ancient rather than machined or molded.
 */
function paintHairlineVeins(
  ctx: CanvasRenderingContext2D,
  size: number,
  seed: number,
  count: number,
  color: string,
  widthScale = 1
): void {
  const s = size / 256;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < count; i++) {
    let x = hash2D(i, 31, seed) * size;
    let y = hash2D(i, 32, seed) * size;
    const steps = 4 + Math.floor(hash2D(i, 33, seed) * 5);
    let ang = hash2D(i, 34, seed) * Math.PI * 2;
    ctx.lineWidth = s * widthScale * (0.7 + hash2D(i, 35, seed) * 0.9);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < steps; k++) {
      ang += (hash2D(i * 13 + k, 36, seed) - 0.5) * 1.1;
      const dist = s * (8 + hash2D(i * 13 + k, 37, seed) * 16);
      x += Math.cos(ang) * dist;
      y += Math.sin(ang) * dist;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

export function createStoneTextures(
  renderer: THREE.WebGLRenderer,
  resolution = 1024
): StoneTextureSet {
  const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const S = resolution;
  const SM = Math.max(128, Math.round(resolution / 2));

  // 1. Hand-Dressed Limestone Flagstone Floor Tile (1K cool weathered quarry grey)
  const [limC, limCtx] = makeCanvas(S);
  paintStoneNoise(limCtx, S, 110, 112, 114, 30, 11, 6500, 320);
  paintHairlineVeins(limCtx, S, 17, 5, 'rgba(34, 38, 44, 0.22)', 1.0);
  paintHairlineVeins(limCtx, S, 23, 3, 'rgba(205, 208, 210, 0.14)', 0.7);
  // Hand-dressed mortar seam & irregular chipped bevel edge (1K scaled)
  limCtx.strokeStyle = 'rgba(22, 24, 28, 0.82)';
  limCtx.lineWidth = 36;
  limCtx.strokeRect(18, 18, S - 36, S - 36);
  limCtx.strokeStyle = 'rgba(184, 186, 184, 0.26)';
  limCtx.lineWidth = 10;
  limCtx.strokeRect(48, 48, S - 96, S - 96);
  // Subtle recessed mason border groove
  limCtx.strokeStyle = 'rgba(36, 40, 46, 0.32)';
  limCtx.lineWidth = 8;
  limCtx.strokeRect(104, 104, S - 208, S - 208);
  // Subtle corner moss / dampness patina
  for (let i = 0; i < 24; i++) {
    const cx = i % 2 === 0 ? 60 : S - 60;
    const cy = i % 4 < 2 ? 60 : S - 60;
    limCtx.fillStyle = 'rgba(52, 68, 56, 0.18)';
    limCtx.beginPath();
    limCtx.arc(
      cx + (hash2D(i, 1, 77) - 0.5) * 120,
      cy + (hash2D(i, 2, 77) - 0.5) * 120,
      20 + hash2D(i, 3, 77) * 40,
      0,
      Math.PI * 2
    );
    limCtx.fill();
  }

  const [limBC, limBCtx] = makeCanvas(S);
  paintStoneNoise(limBCtx, S, 138, 138, 138, 52, 11, 6000, 420);
  paintHairlineVeins(limBCtx, S, 17, 5, 'rgb(70, 70, 70)', 0.9);
  limBCtx.strokeStyle = 'rgb(20, 20, 20)';
  limBCtx.lineWidth = 36;
  limBCtx.strokeRect(18, 18, S - 36, S - 36);
  limBCtx.strokeStyle = 'rgb(96, 96, 96)';
  limBCtx.lineWidth = 8;
  limBCtx.strokeRect(104, 104, S - 208, S - 208);

  const [limRC, limRCtx] = makeCanvas(SM);
  paintStoneNoise(limRCtx, SM, 224, 224, 224, 28, 19, 2400, 120);
  limRCtx.strokeStyle = 'rgb(248, 248, 248)';
  limRCtx.lineWidth = 24;
  limRCtx.strokeRect(10, 10, SM - 20, SM - 20);

  // 2. Dark Chiseled Basalt (1K deep volcanic slate-granite for sliding blocks & plinths)
  const [basC, basCtx] = makeCanvas(S);
  paintStoneNoise(basCtx, S, 50, 56, 65, 24, 31, 6500, 340);
  paintHairlineVeins(basCtx, S, 37, 5, 'rgba(130, 140, 152, 0.14)', 0.55);
  paintHairlineVeins(basCtx, S, 41, 5, 'rgba(14, 16, 20, 0.35)', 0.8);
  basCtx.strokeStyle = 'rgba(14, 17, 22, 0.82)';
  basCtx.lineWidth = 28;
  basCtx.strokeRect(14, 14, S - 28, S - 28);
  basCtx.strokeStyle = 'rgba(142, 150, 160, 0.16)';
  basCtx.lineWidth = 8;
  basCtx.strokeRect(72, 72, S - 144, S - 144);

  const [basBC, basBCtx] = makeCanvas(S);
  paintStoneNoise(basBCtx, S, 134, 134, 134, 54, 31, 6000, 380);
  paintHairlineVeins(basBCtx, S, 41, 5, 'rgb(40, 40, 40)', 0.9);
  basBCtx.strokeStyle = 'rgb(18, 18, 18)';
  basBCtx.lineWidth = 28;
  basBCtx.strokeRect(14, 14, S - 28, S - 28);

  // 3. Hand-Carved Ashlar Quarry Stone (1K cool pale limestone-granite; zero wood stripes!)
  const [sanC, sanCtx] = makeCanvas(S);
  paintStoneNoise(sanCtx, S, 128, 128, 124, 28, 53, 6500, 360);
  paintHairlineVeins(sanCtx, S, 61, 6, 'rgba(46, 48, 52, 0.2)', 0.7);
  paintHairlineVeins(sanCtx, S, 67, 5, 'rgba(216, 218, 214, 0.14)', 0.5);
  sanCtx.strokeStyle = 'rgba(34, 36, 40, 0.34)';
  sanCtx.lineWidth = 12;
  sanCtx.strokeRect(6, 6, S - 12, S - 12);
  sanCtx.strokeStyle = 'rgba(205, 206, 202, 0.18)';
  sanCtx.lineWidth = 6;
  sanCtx.strokeRect(28, 28, S - 56, S - 56);

  const [sanBC, sanBCtx] = makeCanvas(S);
  paintStoneNoise(sanBCtx, S, 136, 136, 136, 54, 53, 6000, 420);
  paintHairlineVeins(sanBCtx, S, 61, 6, 'rgb(64, 64, 64)', 0.85);

  // 4. Seamless Borderless Hand-Carved Stone (1K neutral bright base so material tints stay true)
  const [crvC, crvCtx] = makeCanvas(S);
  paintStoneNoise(crvCtx, S, 218, 218, 214, 30, 71, 6500, 420);
  paintHairlineVeins(crvCtx, S, 73, 6, 'rgba(64, 68, 74, 0.2)', 0.65);
  paintHairlineVeins(crvCtx, S, 79, 5, 'rgba(246, 248, 248, 0.16)', 0.45);

  const [crvBC, crvBCtx] = makeCanvas(S);
  paintStoneNoise(crvBCtx, S, 136, 136, 136, 60, 71, 6500, 480);
  paintHairlineVeins(crvBCtx, S, 73, 6, 'rgb(52, 52, 52)', 0.9);

  // 5. Forged Iron Bump
  const [irBC, irBCtx] = makeCanvas(SM);
  paintStoneNoise(irBCtx, SM, 128, 128, 128, 68, 81, 1600, 90);

  // 6. Wet Mossy Slate (Slippery slide tiles)
  const [mosC, mosCtx] = makeCanvas(SM);
  paintStoneNoise(mosCtx, SM, 60, 88, 80, 32, 97, 2800, 120);
  for (let i = 0; i < 42; i++) {
    const x = hash2D(i, 1, 99) * SM;
    const y = hash2D(i, 2, 99) * SM;
    const r = (SM / 256) * (10 + hash2D(i, 3, 99) * 28);
    mosCtx.fillStyle = i % 3 === 0 ? 'rgba(40, 70, 60, 0.32)' : 'rgba(88, 128, 104, 0.24)';
    mosCtx.beginPath();
    mosCtx.arc(x, y, r, 0, Math.PI * 2);
    mosCtx.fill();
  }
  mosCtx.strokeStyle = 'rgba(190, 224, 212, 0.2)';
  mosCtx.lineWidth = 6;
  for (let i = 0; i < 12; i++) {
    const x = hash2D(i, 5, 101) * SM;
    const y = hash2D(i, 6, 101) * SM;
    mosCtx.beginPath();
    mosCtx.moveTo(x, y);
    mosCtx.lineTo(x + 56, y + 20);
    mosCtx.stroke();
  }
  mosCtx.strokeStyle = 'rgba(24, 38, 34, 0.72)';
  mosCtx.lineWidth = 16;
  mosCtx.strokeRect(8, 8, SM - 16, SM - 16);

  const [mosBC, mosBCtx] = makeCanvas(SM);
  paintStoneNoise(mosBCtx, SM, 130, 130, 130, 48, 97, 2600, 120);
  const [mosRC, mosRCtx] = makeCanvas(SM);
  paintStoneNoise(mosRCtx, SM, 82, 82, 82, 38, 97, 1400);

  // 7. Cracked Quarry Floor Slab (512px cool grey-stone)
  const [crkC, crkCtx] = makeCanvas(SM);
  paintStoneNoise(crkCtx, SM, 124, 124, 120, 34, 121, 3000, 180);
  crkCtx.strokeStyle = 'rgba(34, 36, 40, 0.62)';
  crkCtx.lineWidth = 16;
  crkCtx.strokeRect(8, 8, SM - 16, SM - 16);

  const [crkBC, crkBCtx] = makeCanvas(SM);
  paintStoneNoise(crkBCtx, SM, 155, 155, 155, 58, 121, 2800, 180);

  const cScale = SM / 256;
  const drawCracks = (ctx: CanvasRenderingContext2D, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const branches: number[][][] = [
      [[20, 40], [88, 96], [134, 122], [190, 116], [238, 178]],
      [[134, 122], [116, 176], [84, 224], [62, 248]],
      [[88, 96], [70, 142], [28, 170]],
      [[190, 116], [202, 62], [228, 22]],
      [[128, 120], [156, 168], [188, 220]],
    ];
    for (const pts of branches) {
      ctx.lineWidth = width * cScale;
      ctx.beginPath();
      ctx.moveTo(pts[0][0] * cScale, pts[0][1] * cScale);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * cScale, pts[i][1] * cScale);
      ctx.stroke();
    }
  };
  drawCracks(crkCtx, 'rgba(18, 20, 24, 0.88)', 5);
  drawCracks(crkCtx, 'rgba(84, 86, 88, 0.32)', 9);
  drawCracks(crkCtx, 'rgba(14, 16, 20, 0.94)', 3);
  drawCracks(crkBCtx, 'rgb(10, 10, 10)', 6);

  // 8. Rain-Damp Gothic Boxwood / Ivy Hedge Foliage (512px)
  const [hdgC, hdgCtx] = makeCanvas(SM);
  const [hdgBC, hdgBCtx] = makeCanvas(SM);
  const [hdgRC, hdgRCtx] = makeCanvas(SM);

  // Deep shadowed leaf interior base (rich lush green shadow)
  hdgCtx.fillStyle = 'rgb(36, 62, 34)';
  hdgCtx.fillRect(0, 0, SM, SM);
  hdgBCtx.fillStyle = 'rgb(44, 44, 44)';
  hdgBCtx.fillRect(0, 0, SM, SM);
  hdgRCtx.fillStyle = 'rgb(218, 218, 218)';
  hdgRCtx.fillRect(0, 0, SM, SM);

  const leafScale = SM / 256;
  const leafCount = Math.round(700 * leafScale);
  const drawLeafShape = (
    ctx: CanvasRenderingContext2D,
    len: number,
    wid: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(-len * 0.55, 0);
    ctx.quadraticCurveTo(-len * 0.1, -wid, len * 0.55, 0);
    ctx.quadraticCurveTo(-len * 0.1, wid, -len * 0.55, 0);
    ctx.closePath();
  };

  for (let i = 0; i < leafCount; i++) {
    const lx = hash2D(i, 1, 211) * SM;
    const ly = hash2D(i, 2, 211) * SM;
    const angle = hash2D(i, 3, 211) * Math.PI * 2;
    const len = leafScale * (9.5 + hash2D(i, 4, 211) * 12.5);
    const wid = len * (0.48 + hash2D(i, 5, 211) * 0.24);
    const layer = i / leafCount; // 0 = deep dark leaves, 1 = outer sunlit/lantern-lit canopy tips

    const shade = hash2D(i, 6, 211);
    const r = Math.round(44 + layer * 40 + shade * 24);
    const g = Math.round(86 + layer * 62 + shade * 30);
    const b = Math.round(42 + layer * 28 + shade * 16);
    const bumpVal = Math.round(72 + layer * 155 + shade * 25);
    const roughVal = Math.round(214 - layer * 34 - shade * 18);

    // Tile-wrap leaves across borders for seamless repeating on long hedges
    for (const ox of [-SM, 0, SM]) {
      for (const oy of [-SM, 0, SM]) {
        if (lx + ox < -len || lx + ox > SM + len || ly + oy < -len || ly + oy > SM + len) continue;

        hdgCtx.save();
        hdgCtx.translate(lx + ox, ly + oy);
        hdgCtx.rotate(angle);
        drawLeafShape(hdgCtx, len, wid);
        hdgCtx.fillStyle = `rgb(${r},${g},${b})`;
        hdgCtx.fill();
        // Subtle midrib & wet rim catch on top-layer leaves
        if (layer > 0.55) {
          hdgCtx.strokeStyle = `rgba(116, 152, 114, ${0.14 + (layer - 0.55) * 0.35})`;
          hdgCtx.lineWidth = Math.max(0.8, 0.85 * leafScale);
          hdgCtx.beginPath();
          hdgCtx.moveTo(-len * 0.38, 0);
          hdgCtx.lineTo(len * 0.38, 0);
          hdgCtx.stroke();
        }
        hdgCtx.strokeStyle = 'rgba(10, 18, 12, 0.38)';
        hdgCtx.lineWidth = Math.max(0.7, 0.65 * leafScale);
        drawLeafShape(hdgCtx, len, wid);
        hdgCtx.stroke();
        hdgCtx.restore();

        hdgBCtx.save();
        hdgBCtx.translate(lx + ox, ly + oy);
        hdgBCtx.rotate(angle);
        drawLeafShape(hdgBCtx, len, wid);
        hdgBCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
        hdgBCtx.fill();
        hdgBCtx.restore();

        hdgRCtx.save();
        hdgRCtx.translate(lx + ox, ly + oy);
        hdgRCtx.rotate(angle);
        drawLeafShape(hdgRCtx, len, wid);
        hdgRCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
        hdgRCtx.fill();
        hdgRCtx.restore();
      }
    }
  }

  // Subtle dark soil/moss stipple flecks inside deep pockets
  for (let i = 0; i < Math.round(140 * leafScale); i++) {
    const sx = hash2D(i, 9, 223) * SM;
    const sy = hash2D(i, 10, 223) * SM;
    const sr = leafScale * (1.2 + hash2D(i, 11, 223) * 2.2);
    hdgCtx.fillStyle = i % 5 === 0 ? 'rgba(92, 118, 86, 0.28)' : 'rgba(10, 16, 12, 0.32)';
    hdgCtx.beginPath();
    hdgCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    hdgCtx.fill();
  }

  // 9. Soft Radial Contact Shadow Disc (256px)
  const [shC, shCtx] = makeCanvas(256);
  const sg = shCtx.createRadialGradient(128, 128, 12, 128, 128, 120);
  sg.addColorStop(0, 'rgba(8, 10, 14, 0.68)');
  sg.addColorStop(0.55, 'rgba(8, 10, 14, 0.3)');
  sg.addColorStop(1, 'rgba(8, 10, 14, 0)');
  shCtx.fillStyle = sg;
  shCtx.fillRect(0, 0, 256, 256);

  const set: StoneTextureSet = {
    limestoneMap: configureTex(limC, true, aniso),
    limestoneBump: configureTex(limBC, false, aniso),
    limestoneRough: configureTex(limRC, false, aniso),
    basaltMap: configureTex(basC, true, aniso),
    basaltBump: configureTex(basBC, false, aniso),
    sandstoneMap: configureTex(sanC, true, aniso),
    sandstoneBump: configureTex(sanBC, false, aniso),
    carvedStoneMap: configureTex(crvC, true, aniso),
    carvedStoneBump: configureTex(crvBC, false, aniso),
    ironBump: configureTex(irBC, false, aniso),
    mossMap: configureTex(mosC, true, aniso),
    mossBump: configureTex(mosBC, false, aniso),
    mossRough: configureTex(mosRC, false, aniso),
    crackedMap: configureTex(crkC, true, aniso),
    crackedBump: configureTex(crkBC, false, aniso),
    hedgeMap: configureTex(hdgC, true, aniso, 1.35),
    hedgeBump: configureTex(hdgBC, false, aniso, 1.35),
    hedgeRough: configureTex(hdgRC, false, aniso, 1.35),
    contactShadow: configureTex(shC, true, aniso),
    dispose() {
      this.limestoneMap.dispose();
      this.limestoneBump.dispose();
      this.limestoneRough.dispose();
      this.basaltMap.dispose();
      this.basaltBump.dispose();
      this.sandstoneMap.dispose();
      this.sandstoneBump.dispose();
      this.carvedStoneMap.dispose();
      this.carvedStoneBump.dispose();
      this.ironBump.dispose();
      this.mossMap.dispose();
      this.mossBump.dispose();
      this.mossRough.dispose();
      this.crackedMap.dispose();
      this.crackedBump.dispose();
      this.hedgeMap.dispose();
      this.hedgeBump.dispose();
      this.hedgeRough.dispose();
      this.contactShadow.dispose();
    },
  };

  return set;
}
