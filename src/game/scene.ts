import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { StoneAudioEngine } from './audio';
import {
  buildBushOrHedge,
  buildChime,
  buildCourtyardFoundation,
  buildDecoyPit,
  buildEjectChute,
  buildGargoyleRig,
  buildGate,
  buildLever,
  buildPlate,
  buildPortalArch,
  buildSlidingWall,
  buildSpringLauncher,
  buildStickyMossTufts,
  buildTrapDoor,
  buildTrapRig,
  buildTurnstile,
  buildWindDeflector,
  buildWindVent,
  carveStoneGeo,
  createStoneMaterials,
  dirToYaw,
  type ChuteOpening,
  type DeflectorRig,
  type GargoyleRig,
  type SpringRig,
  type StoneMaterialLibrary,
  type TrapDoorRig,
  type TrapRig,
} from './models';
import {
  canWallEjectOnDelta,
  getWallCells,
  getWallEjectDir,
  isActionLegal,
  isGateClosed,
  isPortalEndActive,
  isTrapDoorOpen,
  predictGargoyleNextDir,
  samePos,
  tileIndex,
} from './rules';
import { createStoneTextures, type StoneTextureSet } from './textures';
import {
  DIR_DELTAS,
  type Dir,
  type DynamicState,
  type GargoyleArchetype,
  type GateChannel,
  type GridPos,
  type LevelDef,
  type PlayerAction,
  type SlidingWallDef,
  type TurnEvent,
} from './types';

interface SceneCallbacks {
  onAction: (action: PlayerAction) => void;
  onHoverChange: (hint: string | null) => void;
  onWebglError?: () => void;
}

interface InteractTarget {
  mesh: THREE.Object3D;
  label: string;
  dragWallIndex?: number;
  getAction: (hitPoint: THREE.Vector3) => PlayerAction | null;
  worldCenter: () => THREE.Vector3;
}

interface Particle {
  active: boolean;
  life: number;
  maxLife: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  rotSpeed: number;
  color: THREE.Color;
}

const PARTICLE_COUNT = 110;
const _vec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class CatchTheGargoyleScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private textures: StoneTextureSet;
  private mats: StoneMaterialLibrary;
  public audio: StoneAudioEngine;

  private boardRoot = new THREE.Group();
  private ambientMonoliths = new THREE.Group();
  private level: LevelDef | null = null;
  private state: DynamicState | null = null;

  // Dynamic rig references
  private gargoyleRig: GargoyleRig | null = null;
  private secondGargoyleRig: GargoyleRig | null = null;
  private trapRig: TrapRig | null = null;
  private trapDoorRigs: TrapDoorRig[] = [];
  private springRigs: SpringRig[] = [];
  private springLaunchAnim: number[] = [];
  private deflectorRigs: DeflectorRig[] = [];
  private deflectorAngles: number[] = [];
  private floorMeshes: THREE.Mesh[] = [];
  private wallMeshes: THREE.Group[] = [];
  private turnstileMeshes: THREE.Group[] = [];
  private turnstileAngles: number[] = [];
  private gateBlades: THREE.Group[] = [];
  private leverHandles: THREE.Group[] = [];
  private platePads: THREE.Mesh[] = [];
  private chimeBells: THREE.Group[] = [];
  private chimeSwing: number[] = [];
  private portalRings: THREE.Mesh[] = [];
  private brazierFlames: THREE.Mesh[] = [];
  private interactables: InteractTarget[] = [];
  private interactMeshes: THREE.Object3D[] = [];

  // Selection / hint ring
  private hoverRing: THREE.Mesh;
  private hintRing: THREE.Mesh;
  private hintPos: GridPos | null = null;
  private chimeRipple: THREE.Mesh;
  private chimeRippleAge = 10;

  // Tile effect rings, hedge rustle meshes, and move preview group
  private effectRings: Array<{
    mesh: THREE.Mesh;
    age: number;
    maxAge: number;
    maxScale: number;
    rise: number;
    startY: number;
  }> = [];
  private effectRingCursor = 0;
  private hedgeMeshes: Map<string, THREE.Group> = new Map();
  private hedgeRustle: Map<string, number> = new Map();
  private previewGroup = new THREE.Group();
  private previewBefore: DynamicState | null = null;
  private previewAfter: DynamicState | null = null;
  private previewTurnstileDeltas: number[] = [];
  private previewBeacons: THREE.Mesh[] = [];
  private previewGhosts: THREE.Group[] = [];
  private snareRings: [THREE.Mesh, THREE.Mesh] | null = null;
  private gargoyleFx: [
    { kind: 'none' | 'moss' | 'sticky' | 'wind' | 'decoy' | 'spring' | 'portal' | 'crack' | 'lure'; timer: number; duration: number; dir: Dir },
    { kind: 'none' | 'moss' | 'sticky' | 'wind' | 'decoy' | 'spring' | 'portal' | 'crack' | 'lure'; timer: number; duration: number; dir: Dir }
  ] = [
    { kind: 'none', timer: 0, duration: 0.6, dir: 2 },
    { kind: 'none', timer: 0, duration: 0.6, dir: 2 },
  ];

  // Pooled burst particles
  private particles: Particle[] = [];
  private particleMesh: THREE.InstancedMesh;
  private particleCursor = 0;

  // Atmosphere weather systems (rain, drifting dust motes, rising brazier embers, courtyard mist, thunder)
  private hemiLight: THREE.HemisphereLight;
  private nextThunderAt = 12;
  private thunderFlash = 0;
  private ambientDotTex: THREE.CanvasTexture | null = null;
  private rainLines: THREE.LineSegments | null = null;
  private rainSeeds: Float32Array | null = null;
  private rainActive = false;
  private dustPoints: THREE.Points | null = null;
  private dustPhases: Float32Array | null = null;
  private mistPoints: THREE.Points | null = null;
  private mistPhases: Float32Array | null = null;
  private emberPoints: THREE.Points | null = null;
  private emberLife: Float32Array | null = null;
  private emberCornerIdx: Uint8Array | null = null;
  private emberCorners: THREE.Vector3[] = [];

  // Animation & state
  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private isDisposed = false;
  private isTitleMode = true;
  private hitstopTimer = 0;
  private trauma = 0;
  private baseTarget = new THREE.Vector3(0, 0.25, 0);
  private targetAzimuth: number | null = null;
  private gargoyleVisualPos = new THREE.Vector3();
  private gargoyleHopProgress = 1;
  private gargoyleHopPath: THREE.Vector3[] = [];
  private gargoyleHopIsSpring = false;
  private gargoyleSquash = 1;
  private secondGargoyleVisualPos = new THREE.Vector3();
  private secondGargoyleHopProgress = 1;
  private secondGargoyleHopPath: THREE.Vector3[] = [];
  private secondGargoyleHopIsSpring = false;
  private secondGargoyleSquash = 1;
  private trapClosedTarget = 0;
  private trapClosedCurrent = 0;
  private pendingTrapSnap = false;
  private pendingTrapPos: GridPos | null = null;
  private upperCageOccupant: 0 | 1 | -1 = -1;
  private victoryFocusActive = false;
  private victoryStars = 1;
  private celebrationTimer = 0;
  private celebrationWavesDone = 0;
  private celebrationPos: GridPos | null = null;
  private ejectingWalls: Map<number, { dir: Dir; age: number; startPos: THREE.Vector3 }> = new Map();
  private resizeObserver: ResizeObserver;
  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverCheck = 0;

  // Direct drag-to-slide wall state
  private dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45);
  private dragHitPt = new THREE.Vector3();
  private activeWallDrag: {
    wallIndex: number;
    startSlot: number;
    startWorld: THREE.Vector3;
    startHit: THREE.Vector3;
    previewOffset: number;
    moved: boolean;
  } | null = null;

  // Camera transition on start
  private titleAzimuth = 0.68;
  private playingDistance = 10;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();
    this.audio = new StoneAudioEngine();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1e232c);
    this.scene.fog = new THREE.FogExp2(0x1e232c, 0.032);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 120);
    this.camera.position.set(7.5, 8.2, 8.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 3));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // Zero-dependency studio reflection environment (kept subtle so matte stone stays chalky & natural)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.18;
    pmrem.dispose();

    // Lighting rig: warm overcast twilight amber key + cool quarry fill + crisp rim
    this.hemiLight = new THREE.HemisphereLight(0x88a2c4, 0x302921, 0.68);
    this.scene.add(this.hemiLight);

    const key = new THREE.DirectionalLight(0xffd7a3, 1.75);
    key.position.set(6.5, 11.5, 5.5);
    if (!this.isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.left = -9;
      key.shadow.camera.right = 9;
      key.shadow.camera.top = 9;
      key.shadow.camera.bottom = -9;
      key.shadow.camera.near = 2;
      key.shadow.camera.far = 32;
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
    }
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x7ca6d6, 0.68);
    rim.position.set(-8, 6.5, -7.5);
    this.scene.add(rim);

    // Procedural textures & stone materials
    this.textures = createStoneTextures(this.renderer);
    this.mats = createStoneMaterials(this.textures);

    // Distant gothic quarry monoliths surrounding the void
    this.buildDistantMonoliths();
    this.scene.add(this.ambientMonoliths);
    this.scene.add(this.boardRoot);

    // Hover & Hint rings
    const ringGeo = new THREE.RingGeometry(0.42, 0.52, 4);
    ringGeo.rotateX(-Math.PI / 2);
    ringGeo.rotateY(Math.PI / 4);
    this.hoverRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf4b956,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.hoverRing.position.y = 0.04;
    this.hoverRing.visible = false;
    this.boardRoot.add(this.hoverRing);

    const hintGeo = new THREE.RingGeometry(0.44, 0.58, 24);
    hintGeo.rotateX(-Math.PI / 2);
    this.hintRing = new THREE.Mesh(
      hintGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffd069,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.hintRing.position.y = 0.055;
    this.hintRing.visible = false;
    this.boardRoot.add(this.hintRing);

    // Expanding stone chime ripple ring
    this.chimeRipple = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.44, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xe6b868,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.chimeRipple.visible = false;
    this.boardRoot.add(this.chimeRipple);

    // Pooled 3D tile-effect rings (moss slide, sticky snare, decoy bounce, spring launch, portal warp, wind hit)
    const fxRingGeo = new THREE.RingGeometry(0.28, 0.42, 28);
    fxRingGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(
        fxRingGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      m.visible = false;
      this.boardRoot.add(m);
      this.effectRings.push({ mesh: m, age: 10, maxAge: 0.6, maxScale: 1.8, rise: 0, startY: 0.06 });
    }

    // Persistent sticky-moss snare rings under primary & secondary gargoyles when held
    const makeSnareRing = () => {
      const geo = new THREE.TorusGeometry(0.36, 0.055, 8, 24);
      geo.rotateX(Math.PI / 2);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color: 0xd9b343,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        })
      );
      mesh.visible = false;
      this.boardRoot.add(mesh);
      return mesh;
    };
    this.snareRings = [makeSnareRing(), makeSnareRing()];

    // Move preview ghost & path group (preserved across loadLevel resets)
    this.previewGroup.visible = false;
    this.boardRoot.add(this.previewGroup);

    // Pooled InstancedMesh particles (dust, stone chips, wind streaks, embers)
    const pGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.8,
      metalness: 0.05,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_COUNT);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 0,
        rotSpeed: 0,
        color: new THREE.Color(0xd2c8b8),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, new THREE.Color(0xd2c8b8));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // OrbitControls for effortless rotating of the 3D stone board
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.minPolarAngle = 0.34;
    this.controls.maxPolarAngle = 1.24;
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = 28;
    this.controls.target.copy(this.baseTarget);
    this.controls.addEventListener('start', () => {
      this.targetAzimuth = null;
    });

    // Build ambient rain, drifting dust motes, and rising brazier embers
    this.buildAtmosphereSystems();

    // Event bindings
    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', this.handlePointerDown, true);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerCancel);
    dom.addEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
  }

  private buildAtmosphereSystems(): void {
    // Soft radial alpha sprite texture for dust motes & crackling ember sparks
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    this.ambientDotTex = new THREE.CanvasTexture(c);

    // 1. Falling angled rain streaks (toggled dynamically per level mood)
    const rainCount = this.isSoftwareGl ? 65 : 220;
    const rainPositions = new Float32Array(rainCount * 6);
    this.rainSeeds = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 14;
      const ry = Math.random() * 12;
      const rz = (Math.random() - 0.5) * 14;
      this.rainSeeds[i * 3] = rx;
      this.rainSeeds[i * 3 + 1] = ry;
      this.rainSeeds[i * 3 + 2] = rz;
      rainPositions[i * 6] = rx;
      rainPositions[i * 6 + 1] = ry;
      rainPositions[i * 6 + 2] = rz;
      rainPositions[i * 6 + 3] = rx - 0.08;
      rainPositions[i * 6 + 4] = ry - 0.58;
      rainPositions[i * 6 + 5] = rz + 0.05;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rMat = new THREE.LineBasicMaterial({
      color: 0x9ab4d2,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rGeo, rMat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // 2. Drifting lantern-lit stone dust motes
    const dustCount = this.isSoftwareGl ? 32 : 85;
    const dPos = new Float32Array(dustCount * 3);
    this.dustPhases = new Float32Array(dustCount * 2);
    for (let i = 0; i < dustCount; i++) {
      dPos[i * 3] = (Math.random() - 0.5) * 10;
      dPos[i * 3 + 1] = 0.25 + Math.random() * 4.2;
      dPos[i * 3 + 2] = (Math.random() - 0.5) * 10;
      this.dustPhases[i * 2] = Math.random() * Math.PI * 2;
      this.dustPhases[i * 2 + 1] = 0.35 + Math.random() * 0.5;
    }
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    const dMat = new THREE.PointsMaterial({
      map: this.ambientDotTex,
      color: 0xd6cfc2,
      size: 0.14,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(dGeo, dMat);
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);

    // 3. Rising crackling embers drifting from the 4 corner braziers
    const emberCount = this.isSoftwareGl ? 24 : 56;
    const ePos = new Float32Array(emberCount * 3);
    this.emberLife = new Float32Array(emberCount);
    this.emberCornerIdx = new Uint8Array(emberCount);
    for (let i = 0; i < emberCount; i++) {
      this.emberLife[i] = Math.random();
      this.emberCornerIdx[i] = i % 4;
      ePos[i * 3 + 1] = -20; // hidden until corners set in loadLevel
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    const eMat = new THREE.PointsMaterial({
      map: this.ambientDotTex,
      color: 0xffa43b,
      size: 0.18,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.emberPoints = new THREE.Points(eGeo, eMat);
    this.emberPoints.frustumCulled = false;
    this.scene.add(this.emberPoints);

    // 4. Soft low-lying drifting courtyard mist wisps around the parapet drop-off
    const mistCount = this.isSoftwareGl ? 18 : 38;
    const mPos = new Float32Array(mistCount * 3);
    this.mistPhases = new Float32Array(mistCount * 2);
    for (let i = 0; i < mistCount; i++) {
      const ang = (i / mistCount) * Math.PI * 2 + Math.random() * 0.3;
      const rad = 4.4 + Math.random() * 4.8;
      mPos[i * 3] = Math.cos(ang) * rad;
      mPos[i * 3 + 1] = -1.6 + Math.random() * 1.95;
      mPos[i * 3 + 2] = Math.sin(ang) * rad;
      this.mistPhases[i * 2] = ang;
      this.mistPhases[i * 2 + 1] = rad;
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    const mMat = new THREE.PointsMaterial({
      map: this.ambientDotTex,
      color: 0x7b92ad,
      size: this.isSoftwareGl ? 9.5 : 13.0,
      transparent: true,
      opacity: 0.068,
      depthWrite: false,
    });
    this.mistPoints = new THREE.Points(mGeo, mMat);
    this.mistPoints.frustumCulled = false;
    this.scene.add(this.mistPoints);
  }

  public start(): void {
    if (this.isDisposed) return;
    this.lastTime = performance.now();
    this.tick();
  }

  private buildDistantMonoliths(): void {
    const distantMat = new THREE.MeshStandardMaterial({
      color: 0x2a303a,
      roughness: 0.96,
      metalness: 0.02,
    });
    const spireData = [
      [-18, -9, -18, 3.0, 15, 3.0],
      [19, -10, -21, 3.6, 17, 3.2],
      [-23, -10, 10, 3.2, 13, 3.2],
      [22, -10, 12, 3.0, 15, 2.8],
      [0, -12, -26, 5.4, 14, 3.6],
    ];
    for (const [x, y, z, w, h, d] of spireData) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), distantMat);
      m.position.set(x, y, z);
      m.rotation.y = x * 0.08 + z * 0.05;
      this.ambientMonoliths.add(m);
    }
  }

  private gridToWorld(size: number, p: GridPos, y = 0): THREE.Vector3 {
    const off = (size - 1) / 2;
    return new THREE.Vector3(p.x - off, y, p.z - off);
  }

  private wallSlotToWorld(size: number, w: SlidingWallDef, slotIdx: number, y = 0): THREE.Vector3 {
    const anchor = w.slots[slotIdx];
    const span = w.span ?? 1;
    const base = this.gridToWorld(size, anchor, y);
    if (span > 1) {
      const shift = (span - 1) * 0.5;
      if (w.axis === 'x') base.z += shift;
      else base.x += shift;
    }
    return base;
  }

  public setTitleMode(titleMode: boolean): void {
    this.isTitleMode = titleMode;
    this.controls.enabled = !titleMode;
    this.audio.setRainAmbience(this.rainActive && !titleMode);
    if (!titleMode && this.level) {
      this.frameBoardForViewport(this.level.size);
    }
  }

  public frameBoardForViewport(size: number): void {
    const aspect = Math.max(0.45, this.camera.aspect);
    const baseDist = size * 1.65 + 2.8;
    // Pull back gracefully on narrow portrait mobile screens so all 4 corners fit with balanced margin
    const mobileScale = aspect < 0.85 ? (1.0 / aspect) * 1.19 : aspect < 1.1 ? 1.12 : 1.0;
    this.playingDistance = Math.min(28, Math.max(7.2, baseDist * mobileScale));
    const elev = aspect < 0.85 ? 0.8 : 0.74;
    const distH = this.playingDistance * Math.cos(elev);
    const distY = this.playingDistance * Math.sin(elev);
    const az = this.controls.getAzimuthalAngle() || -0.72;
    this.camera.position.set(Math.sin(az) * distH, distY, Math.cos(az) * distH);
    this.controls.target.copy(this.baseTarget);
    this.controls.update();
  }

  public rotateBoardBy(quarterTurns: 1 | -1): void {
    const base = this.targetAzimuth ?? this.controls.getAzimuthalAngle();
    const raw = base + quarterTurns * (Math.PI / 2);
    this.targetAzimuth = Math.atan2(Math.sin(raw), Math.cos(raw));
  }

  public setHintAction(action: PlayerAction | null): void {
    if (!this.level || !this.state || !action || action.type === 'wait') {
      this.hintPos = null;
      this.hintRing.visible = false;
      return;
    }
    let pos: GridPos | null = null;
    if (action.type === 'slideWall') {
      const slot = this.state.wallSlots[action.wallIndex];
      const w = this.level.walls[action.wallIndex];
      const targetSlot = slot + action.delta;
      pos =
        slot < 0
          ? null
          : targetSlot >= 0 && targetSlot < w.slots.length
            ? w.slots[targetSlot]
            : w.slots[slot];
    } else if (action.type === 'rotateTurnstile') {
      pos = this.level.turnstiles[action.index].pos;
    } else if (action.type === 'toggleLever') {
      pos = this.level.levers[action.index].pos;
    } else if (action.type === 'fireVent') {
      pos = this.level.vents[action.index].pos;
    } else if (action.type === 'ringChime') {
      pos = this.level.chimes[action.index].pos;
    }
    this.hintPos = pos;
    if (pos) {
      const wp = this.gridToWorld(this.level.size, pos, 0.06);
      this.hintRing.position.set(wp.x, 0.06, wp.z);
      this.hintRing.visible = true;
    } else {
      this.hintRing.visible = false;
    }
  }

  public loadLevel(level: LevelDef, state: DynamicState): void {
    // Clear previous dynamic children (preserve hover/hint/ripple/fx/preview objects)
    const preserve = new Set<THREE.Object3D>([
      this.hoverRing,
      this.hintRing,
      this.chimeRipple,
      this.previewGroup,
      ...this.effectRings.map((r) => r.mesh),
      ...(this.snareRings ?? []),
    ]);
    for (let i = this.boardRoot.children.length - 1; i >= 0; i--) {
      const child = this.boardRoot.children[i];
      if (!preserve.has(child)) {
        this.boardRoot.remove(child);
      }
    }
    this.clearPreviewObjects();
    this.previewBefore = null;
    this.previewAfter = null;
    this.hedgeMeshes.clear();
    this.hedgeRustle.clear();
    for (const r of this.effectRings) {
      r.age = r.maxAge + 1;
      r.mesh.visible = false;
    }
    if (this.snareRings) {
      this.snareRings[0].visible = false;
      this.snareRings[1].visible = false;
    }
    this.gargoyleFx[0].timer = 0;
    this.gargoyleFx[0].kind = 'none';
    this.gargoyleFx[1].timer = 0;
    this.gargoyleFx[1].kind = 'none';
    if (this.gargoyleRig) {
      this.gargoyleRig.dispose();
      this.gargoyleRig = null;
    }
    if (this.secondGargoyleRig) {
      this.secondGargoyleRig.dispose();
      this.secondGargoyleRig = null;
    }

    this.level = level;
    this.state = state;
    this.hintPos = null;
    this.hintRing.visible = false;
    this.hoverRing.visible = false;
    this.floorMeshes = [];
    this.wallMeshes = [];
    this.trapDoorRigs = [];
    this.springRigs = [];
    this.springLaunchAnim = [];
    this.deflectorRigs = [];
    this.deflectorAngles = [];
    this.turnstileMeshes = [];
    this.turnstileAngles = [];
    this.gateBlades = [];
    this.leverHandles = [];
    this.platePads = [];
    this.chimeBells = [];
    this.chimeSwing = [];
    this.portalRings = [];
    this.interactables = [];
    this.interactMeshes = [];
    this.trapClosedTarget = state.status === 'won' ? 1 : 0;
    this.trapClosedCurrent = this.trapClosedTarget;
    this.pendingTrapSnap = false;
    this.pendingTrapPos = null;
    this.upperCageOccupant = -1;
    if (level.secondGargoyle) {
      if (state.primaryCaught && !state.extraGargoyles?.[0]?.caught) {
        this.upperCageOccupant = 0;
      } else if (!state.primaryCaught && state.extraGargoyles?.[0]?.caught) {
        this.upperCageOccupant = 1;
      }
    }
    this.victoryFocusActive = false;
    this.victoryStars = 1;
    this.celebrationTimer = 0;
    this.celebrationWavesDone = 0;
    this.celebrationPos = null;
    this.previewTurnstileDeltas = [];
    this.activeWallDrag = null;
    this.gargoyleHopIsSpring = false;
    this.secondGargoyleHopProgress = 1;
    this.secondGargoyleHopPath = [];
    this.secondGargoyleHopIsSpring = false;
    this.ejectingWalls.clear();
    this.baseTarget.set(0, 0.25, 0);

    const S = level.size;
    // Stormy rain arrives dynamically on dramatic levels (Lv 2, 4, 5, 7, 8, ...)
    this.rainActive = level.levelNumber % 2 === 0 || level.levelNumber === 5 || level.levelNumber >= 8;
    if (this.rainLines) this.rainLines.visible = this.rainActive;
    this.audio.setRainAmbience(this.rainActive && !this.isTitleMode);
    this.nextThunderAt = this.elapsed + 12 + Math.random() * 8;
    this.thunderFlash = 0;
    const halfB = S / 2 + 0.16;
    this.emberCorners = [
      new THREE.Vector3(-halfB, 0.85, -halfB),
      new THREE.Vector3(halfB, 0.85, -halfB),
      new THREE.Vector3(-halfB, 0.85, halfB),
      new THREE.Vector3(halfB, 0.85, halfB),
    ];

    // 1. Stepped Courtyard Foundation & 4 Corner Braziers (leave parapet openings for drop chutes)
    const chuteOpenings: ChuteOpening[] = [];
    for (const w of level.walls) {
      if (!w.ejectable) continue;
      const eDir = getWallEjectDir(w);
      const endIdx = (w.ejectEnd ?? 'end') === 'end' ? w.slots.length - 1 : 0;
      const edgeWorld = this.wallSlotToWorld(S, w, endIdx, 0);
      const span = w.span ?? 1;
      const chuteHalfWidth = (0.72 + (span - 1)) / 2;
      const merlonCapHalfWidth = 0.24;
      chuteOpenings.push({
        dir: eDir,
        coord: eDir === 0 || eDir === 2 ? edgeWorld.x : edgeWorld.z,
        halfSpan: chuteHalfWidth + merlonCapHalfWidth + 0.08,
      });
    }
    const found = buildCourtyardFoundation(S, this.mats, chuteOpenings);
    this.brazierFlames = found.flames;
    this.boardRoot.add(found.group);

    // 2. Hand-dressed chamfered stone floor flagstones (high-res bevel segments)
    const slabGeo = carveStoneGeo(new RoundedBoxGeometry(0.955, 0.24, 0.955, 4, 0.032), 0.006, 7.6, 4.2);
    for (let z = 0; z < S; z++) {
      for (let x = 0; x < S; x++) {
        const kind = level.tiles[z][x];
        const mat =
          kind === 'moss'
            ? this.mats.moss
            : kind === 'stickyMoss'
              ? this.mats.stickyMoss
              : kind === 'cracked'
                ? this.mats.cracked
                : this.mats.limestone;
        const slab = new THREE.Mesh(slabGeo, mat);
        const wp = this.gridToWorld(S, { x, z }, -0.12);
        slab.position.copy(wp);
        slab.receiveShadow = true;
        this.boardRoot.add(slab);
        this.floorMeshes.push(slab);

        if (kind === 'stickyMoss') {
          const tufts = buildStickyMossTufts(this.mats, x * 13 + z * 29 + 1);
          tufts.position.set(wp.x, 0, wp.z);
          this.boardRoot.add(tufts);
        }

        if (kind === 'pillar') {
          const isObstacle = (tx: number, tz: number) =>
            tx >= 0 && tx < S && tz >= 0 && tz < S && level.tiles[tz][tx] === 'pillar';
          const hedge = buildBushOrHedge(this.mats, x * 3 + z * 7, {
            north: isObstacle(x, z - 1),
            east: isObstacle(x + 1, z),
            south: isObstacle(x, z + 1),
            west: isObstacle(x - 1, z),
          });
          hedge.position.set(wp.x, 0, wp.z);
          this.boardRoot.add(hedge);
          this.hedgeMeshes.set(`${x},${z}`, hedge);
        } else if (kind === 'trap') {
          this.trapRig = buildTrapRig(this.mats, Boolean(level.secondGargoyle));
          this.trapRig.group.position.set(wp.x, 0, wp.z);
          this.boardRoot.add(this.trapRig.group);
        } else if (kind === 'decoy') {
          const decoy = buildDecoyPit(this.mats);
          decoy.position.set(wp.x, 0, wp.z);
          this.boardRoot.add(decoy);
        }
      }
    }

    // 3. Sliding Wall rail grooves, drop chutes & movable blocks (supports wide 2-tile barriers & ejectable walls!)
    level.walls.forEach((w, wallIdx) => {
      const span = w.span ?? 1;
      // Recessed stone rail track(s) along all slots (dual parallel rails for wide 2-tile barriers)
      for (let sp = 0; sp < span; sp++) {
        const offsetVec = new THREE.Vector3(
          w.axis === 'z' ? sp : 0,
          0,
          w.axis === 'x' ? sp : 0
        );
        const first = this.gridToWorld(S, w.slots[0], 0.015).add(offsetVec);
        const last = this.gridToWorld(S, w.slots[w.slots.length - 1], 0.015).add(offsetVec);
        const mid = first.clone().add(last).multiplyScalar(0.5);
        const len = first.distanceTo(last) + 0.56;
        const groove = new THREE.Mesh(
          new RoundedBoxGeometry(
            w.axis === 'x' ? len : 0.24,
            0.034,
            w.axis === 'z' ? len : 0.24,
            2,
            0.012
          ),
          this.mats.iron
        );
        groove.position.copy(mid);
        groove.receiveShadow = true;
        this.boardRoot.add(groove);
      }

      // Edge drop chute marking where an ejectable wall slides off the courtyard!
      if (w.ejectable) {
        const eDir = getWallEjectDir(w);
        const endIdx = (w.ejectEnd ?? 'end') === 'end' ? w.slots.length - 1 : 0;
        const ejectDelta: 1 | -1 = (w.ejectEnd ?? 'end') === 'end' ? 1 : -1;
        const edgeWorld = this.wallSlotToWorld(S, w, endIdx, 0);
        const ed = DIR_DELTAS[eDir];
        const chute = buildEjectChute(eDir, this.mats, span);
        chute.position.set(edgeWorld.x + ed.x * 0.52, 0.0, edgeWorld.z + ed.z * 0.52);
        this.boardRoot.add(chute);

        // Make the drop chute itself clickable/hoverable so ejecting a wall at the rim feels effortless!
        const cW = w.axis === 'z' ? 0.96 + (span - 1) : 0.72;
        const cD = w.axis === 'x' ? 0.96 + (span - 1) : 0.72;
        const chuteProxy = new THREE.Mesh(
          new THREE.BoxGeometry(cW, 0.5, cD),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        chuteProxy.position.set(ed.x * 0.24, 0.14, ed.z * 0.24);
        chute.add(chuteProxy);
        this.interactMeshes.push(chuteProxy);
        this.interactables.push({
          mesh: chuteProxy,
          label: 'Drop Chute · Tap to eject wall off the board',
          worldCenter: () => new THREE.Vector3(edgeWorld.x, 0.06, edgeWorld.z),
          getAction: () => {
            const activeState = this.previewAfter ?? this.state;
            if (!this.level || !activeState) return null;
            if (activeState.wallSlots[wallIdx] !== endIdx) return null;
            const act: PlayerAction = { type: 'slideWall', wallIndex: wallIdx, delta: ejectDelta };
            return isActionLegal(this.level, activeState, act) ? act : null;
          },
        });
      }

      const wg = buildSlidingWall(w.axis, this.mats, {
        span,
        ejectable: w.ejectable,
      });
      const initialSlot = state.wallSlots[wallIdx];
      if (initialSlot >= 0) {
        const curPos = this.wallSlotToWorld(S, w, initialSlot, 0);
        wg.position.set(curPos.x, 0, curPos.z);
        wg.visible = true;
      } else {
        wg.visible = false;
      }
      this.boardRoot.add(wg);
      this.wallMeshes.push(wg);

      // Raycast proxy covering the entire wall footprint (supports smart directional slide & eject!)
      const pW = w.axis === 'z' ? 0.95 + (span - 1) : 0.95;
      const pD = w.axis === 'x' ? 0.95 + (span - 1) : 0.95;
      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(pW, span > 1 ? 1.05 : 0.95, pD),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.set(0, span > 1 ? 0.52 : 0.45, 0);
      wg.add(proxy);
      this.interactMeshes.push(proxy);
      const label = w.ejectable
        ? span > 1
          ? 'Wide Ejectable Barrier · Drag along rail or drop off edge'
          : 'Ejectable Wall · Drag or tap toward chute to drop off'
        : span > 1
          ? 'Wide Barrier · Drag along twin rails or tap either end'
          : 'Sliding Wall · Drag along rail or tap either end';
      this.interactables.push({
        mesh: proxy,
        label,
        dragWallIndex: wallIdx,
        worldCenter: () => wg.position.clone().setY(0.05),
        getAction: (hitPoint) => {
          const activeState = this.previewAfter ?? this.state;
          if (!this.level || !activeState) return null;
          const slot = activeState.wallSlots[wallIdx];
          if (slot < 0) return null;
          // Determine preferred slide direction from the active (committed or chained-preview) wall slot
          const realPos = this.wallSlotToWorld(this.level.size, w, slot, 0);
          const localDelta = w.axis === 'x' ? hitPoint.x - realPos.x : hitPoint.z - realPos.z;
          const preferred: 1 | -1 = localDelta >= 0 ? 1 : -1;
          const fallback: 1 | -1 = preferred === 1 ? -1 : 1;
          // Prioritize ejecting when wall is already sitting right beside its drop chute
          const prefAct: PlayerAction = { type: 'slideWall', wallIndex: wallIdx, delta: preferred };
          const fallAct: PlayerAction = { type: 'slideWall', wallIndex: wallIdx, delta: fallback };
          if (
            this.level &&
            canWallEjectOnDelta(w, slot, preferred) &&
            isActionLegal(this.level, activeState, prefAct)
          ) {
            return prefAct;
          }
          if (this.level && isActionLegal(this.level, activeState, prefAct)) return prefAct;
          if (this.level && isActionLegal(this.level, activeState, fallAct)) return fallAct;
          return null;
        },
      });
    });

    // Compute direct color channels for any mechanism triggered by a lever or pressure plate
    const turnstileChannels = new Map<number, GateChannel>();
    const ventChannels = new Map<number, GateChannel>();
    const chimeChannels = new Map<number, GateChannel>();
    const portalChannels = new Map<string, Set<GateChannel>>();
    for (const src of [...level.levers, ...level.plates]) {
      if (!src.triggers) continue;
      for (const link of src.triggers) {
        if (link.type === 'rotateTurnstile') turnstileChannels.set(link.index, src.channel);
        else if (link.type === 'fireVent') ventChannels.set(link.index, src.channel);
        else if (link.type === 'ringChime') chimeChannels.set(link.index, src.channel);
        else if (link.type === 'togglePortal') {
          const key = `${link.index}:${link.end}`;
          const channels = portalChannels.get(key) ?? new Set<GateChannel>();
          channels.add(src.channel);
          portalChannels.set(key, channels);
        }
      }
    }

    // 4. Turnstiles
    level.turnstiles.forEach((t, idx) => {
      const ch = turnstileChannels.get(idx);
      const tg = buildTurnstile(t, this.mats, ch !== undefined ? this.mats.channelMat[ch] : undefined);
      const wp = this.gridToWorld(S, t.pos, 0);
      tg.position.set(wp.x, 0, wp.z);
      const angle = -state.turnstileDirs[idx] * (Math.PI / 2);
      tg.rotation.y = angle;
      this.turnstileAngles.push(angle);
      this.boardRoot.add(tg);
      this.turnstileMeshes.push(tg);

      const proxy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 0.95, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.y = 0.45;
      tg.add(proxy);
      this.interactMeshes.push(proxy);
      this.interactables.push({
        mesh: proxy,
        label: 'Gear Turnstile · Rotate 90° clockwise',
        worldCenter: () => tg.position.clone().setY(0.05),
        getAction: () => ({ type: 'rotateTurnstile', index: idx }),
      });
    });

    // 5. Retractable Rune Gates
    level.gates.forEach((g) => {
      const built = buildGate(g.channel, this.mats);
      const wp = this.gridToWorld(S, g.pos, 0);
      built.group.position.set(wp.x, 0, wp.z);
      this.boardRoot.add(built.group);
      this.gateBlades.push(built.blades);
    });

    // 6. Levers
    level.levers.forEach((l, idx) => {
      const built = buildLever(l.channel, this.mats);
      const wp = this.gridToWorld(S, l.pos, 0);
      built.group.position.set(wp.x, 0, wp.z);
      this.boardRoot.add(built.group);
      this.leverHandles.push(built.handle);

      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.95, 0.92),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.y = 0.45;
      built.group.add(proxy);
      this.interactMeshes.push(proxy);
      this.interactables.push({
        mesh: proxy,
        label:
          l.channel === 0
            ? 'Yellow Lever · Activates matching yellow pieces'
            : 'Teal Lever · Activates matching teal pieces',
        worldCenter: () => built.group.position.clone().setY(0.05),
        getAction: () => ({ type: 'toggleLever', index: idx }),
      });
    });

    // 7. Pressure Plates
    level.plates.forEach((p) => {
      const built = buildPlate(p.channel, this.mats);
      const wp = this.gridToWorld(S, p.pos, 0);
      built.group.position.set(wp.x, 0, wp.z);
      this.boardRoot.add(built.group);
      this.platePads.push(built.pad);
    });

    // 8. Wind Vents (+ subtle floor gust direction strips!)
    level.vents.forEach((v, idx) => {
      const vCh = ventChannels.get(idx);
      const vg = buildWindVent(v.dir, this.mats, vCh !== undefined ? this.mats.channelMat[vCh] : undefined);
      const wp = this.gridToWorld(S, v.pos, 0);
      vg.position.set(wp.x, 0, wp.z);
      this.boardRoot.add(vg);

      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.98, 0.95),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.y = 0.45;
      vg.add(proxy);
      this.interactMeshes.push(proxy);
      this.interactables.push({
        mesh: proxy,
        label: `Wind Vent · Blasts gargoyle ${v.power} tiles`,
        worldCenter: () => vg.position.clone().setY(0.05),
        getAction: () => ({ type: 'fireVent', index: idx }),
      });
    });

    // 8b. Rotating Wind Deflectors (mirror vanes bending wind gusts 90°)
    if (level.deflectors) {
      level.deflectors.forEach((df, idx) => {
        const curOrient: 0 | 1 = state.deflectorOrients?.[idx] ?? df.orientation;
        const rig = buildWindDeflector(curOrient, this.mats);
        const wp = this.gridToWorld(S, df.pos, 0);
        rig.group.position.set(wp.x, 0, wp.z);
        this.boardRoot.add(rig.group);
        this.deflectorRigs.push(rig);
        this.deflectorAngles.push(curOrient === 0 ? Math.PI / 4 : -Math.PI / 4);

        const proxy = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.96, 0.95),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        proxy.position.y = 0.44;
        rig.group.add(proxy);
        this.interactMeshes.push(proxy);
        this.interactables.push({
          mesh: proxy,
          label: 'Wind Deflector · Tap to rotate 90°',
          worldCenter: () => rig.group.position.clone().setY(0.05),
          getAction: () => ({ type: 'rotateDeflector', index: idx }),
        });
      });
    }

    // 9. Echo Chime Bells
    level.chimes.forEach((c, idx) => {
      const cCh = chimeChannels.get(idx);
      const built = buildChime(this.mats, cCh !== undefined ? this.mats.channelMat[cCh] : undefined);
      const wp = this.gridToWorld(S, c.pos, 0);
      built.group.position.set(wp.x, 0, wp.z);
      this.boardRoot.add(built.group);
      this.chimeBells.push(built.bell);
      this.chimeSwing.push(0);

      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.15, 0.95),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.y = 0.55;
      built.group.add(proxy);
      this.interactMeshes.push(proxy);
      this.interactables.push({
        mesh: proxy,
        label: 'Echo Chime · Lures gargoyle 1 step closer',
        worldCenter: () => built.group.position.clone().setY(0.05),
        getAction: () => ({ type: 'ringChime', index: idx }),
      });
    });

    // 10. Portal Arch Pairs
    level.portals.forEach((p, pairIndex) => {
      const color = p.color ?? (pairIndex % 2 as GateChannel);
      const ringMat = this.mats.portalPairMat[color];
      for (const [endIndex, end] of [p.a, p.b].entries()) {
        const endpoint = endIndex === 0 ? 'a' : 'b';
        const lanternMats = [
          ...(portalChannels.get(`${pairIndex}:${endpoint}`) ?? []),
        ].map((channel) => this.mats.channelMat[channel]);
        const built = buildPortalArch(this.mats, ringMat, lanternMats);
        const wp = this.gridToWorld(S, end, 0);
        built.group.position.set(wp.x, 0, wp.z);
        built.ring.visible = isPortalEndActive(level, state, pairIndex, endpoint);
        this.boardRoot.add(built.group);
        this.portalRings.push(built.ring);
      }
    });

    // 10b. Timed Trap Doors (cycling hinged iron hatch doors)
    if (level.trapDoors) {
      level.trapDoors.forEach((td) => {
        const rig = buildTrapDoor(this.mats, td.period);
        const wp = this.gridToWorld(S, td.pos, 0);
        rig.group.position.set(wp.x, 0, wp.z);
        const openNow = isTrapDoorOpen(td, state.moves);
        rig.leafL.rotation.z = openNow ? 1.32 : 0;
        rig.leafR.rotation.z = openNow ? -1.32 : 0;
        this.boardRoot.add(rig.group);
        this.trapDoorRigs.push(rig);
      });
    }

    // 10c. Spring Launchers (bronze coil pads that vault gargoyles over hedges & walls)
    if (level.springs) {
      const landGeo = new THREE.RingGeometry(0.18, 0.26, 20);
      landGeo.rotateX(-Math.PI / 2);
      level.springs.forEach((sp) => {
        const rig = buildSpringLauncher(sp.dir, this.mats);
        const wp = this.gridToWorld(S, sp.pos, 0);
        rig.group.position.set(wp.x, 0, wp.z);
        this.boardRoot.add(rig.group);
        this.springRigs.push(rig);
        this.springLaunchAnim.push(0);

        // Subtle landing target marker & parabolic arc showing where the spring vaults
        const d = DIR_DELTAS[sp.dir];
        const land = { x: sp.pos.x + d.x * sp.distance, z: sp.pos.z + d.z * sp.distance };
        if (land.x >= 0 && land.z >= 0 && land.x < S && land.z < S) {
          const lp = this.gridToWorld(S, land, 0.022);
          const ring = new THREE.Mesh(landGeo, this.mats.channelMat[0]);
          ring.position.copy(lp);
          this.boardRoot.add(ring);
        }
      });
    }

    // 11. Sculpted Stone Gargoyle Hero (plus optional second gargoyle!)
    this.gargoyleRig = buildGargoyleRig(level.archetype, this.mats, this.textures);
    const gPos = this.gridToWorld(S, state.gargoyle, 0);
    this.gargoyleVisualPos.copy(gPos);
    this.gargoyleRig.group.position.copy(gPos);
    this.gargoyleRig.group.rotation.y = dirToYaw(state.gargoyleFacing);
    this.gargoyleRig.group.remove(this.gargoyleRig.chevron);
    this.boardRoot.add(this.gargoyleRig.chevron);
    this.boardRoot.add(this.gargoyleRig.group);

    if (level.secondGargoyle && state.extraGargoyles && state.extraGargoyles[0]) {
      const ex = state.extraGargoyles[0];
      this.secondGargoyleRig = buildGargoyleRig(ex.archetype, this.mats, this.textures);
      const sPos = this.gridToWorld(S, ex.pos, 0);
      this.secondGargoyleVisualPos.copy(sPos);
      this.secondGargoyleRig.group.position.copy(sPos);
      this.secondGargoyleRig.group.rotation.y = dirToYaw(ex.facing);
      this.secondGargoyleRig.group.remove(this.secondGargoyleRig.chevron);
      this.boardRoot.add(this.secondGargoyleRig.chevron);
      this.boardRoot.add(this.secondGargoyleRig.group);
    }

    this.syncStaticVisuals(state, true);
    if (!this.isTitleMode) {
      this.frameBoardForViewport(S);
    }
  }

  public syncState(
    state: DynamicState,
    opts?: { events?: TurnEvent[]; stars?: number }
  ): void {
    this.clearPreviewObjects();
    this.previewBefore = null;
    this.previewAfter = null;
    this.previewTurnstileDeltas = [];
    this.state = state;
    this.victoryStars = opts?.stars ?? 1;
    this.hintPos = null;
    this.hintRing.visible = false;
    this.gargoyleHopPath = [];
    this.gargoyleHopProgress = 1;
    this.gargoyleHopIsSpring = false;
    this.secondGargoyleHopPath = [];
    this.secondGargoyleHopProgress = 1;
    this.secondGargoyleHopIsSpring = false;
    this.processTurnEvents(opts?.events ?? state.lastEvent);
    this.syncStaticVisuals(state, false);
  }

  private clearPreviewObjects(): void {
    this.previewBeacons = [];
    this.previewGhosts = [];
    const disposedMats = new Set<THREE.Material>();
    const disposedGeos = new Set<THREE.BufferGeometry>();
    while (this.previewGroup.children.length > 0) {
      const child = this.previewGroup.children[0];
      this.previewGroup.remove(child);
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
          disposedGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        const mat = mesh.material;
        const mats = Array.isArray(mat) ? mat : mat ? [mat] : [];
        for (const m of mats) {
          if (m !== this.mats.shadowDisc && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      });
    }
    this.previewGroup.visible = false;
  }

  private buildGhostGargoyle(archetype: GargoyleArchetype, colorHex: number): THREE.Group {
    const rig = buildGargoyleRig(archetype, this.mats, this.textures);
    rig.chevron.visible = false;

    const ghostBodyMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.3,
      roughness: 0.5,
      metalness: 0.08,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const ghostTrimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(0.82),
      emissive: colorHex,
      emissiveIntensity: 0.22,
      roughness: 0.55,
      metalness: 0.1,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const ghostEyeMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d1,
      emissive: colorHex,
      emissiveIntensity: 1.5,
      roughness: 0.15,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });

    const eyeSet = new Set<THREE.Object3D>(rig.eyes);
    const toRemove: THREE.Object3D[] = [];
    rig.group.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      if (mesh.material === this.mats.shadowDisc) {
        toRemove.push(mesh);
        return;
      }
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if (eyeSet.has(mesh)) {
        mesh.material = ghostEyeMat;
      } else if (mesh.parent === rig.wingL || mesh.parent === rig.wingR || mesh.parent === rig.tail) {
        mesh.material = ghostTrimMat;
      } else {
        mesh.material = ghostBodyMat;
      }
      mesh.renderOrder = 2;
    });
    for (const rem of toRemove) {
      rem.parent?.remove(rem);
      (rem as THREE.Mesh).geometry.dispose();
    }

    rig.dispose();
    return rig.group;
  }

  public setMovePreview(
    steps: Array<{ before: DynamicState; after: DynamicState }> | null
  ): void {
    this.clearPreviewObjects();
    if (!steps || steps.length === 0 || !this.level) {
      this.previewBefore = null;
      this.previewAfter = null;
      this.previewTurnstileDeltas = [];
      return;
    }
    this.previewBefore = steps[0].before;
    this.previewAfter = steps[steps.length - 1].after;
    const level = this.level;
    const S = level.size;

    // Count cumulative clockwise turnstile rotations across the whole chained preview
    this.previewTurnstileDeltas = level.turnstiles.map(() => 0);
    for (const st of steps) {
      for (const ev of st.after.lastEvent) {
        if (ev.kind === 'turnstileRotate' && this.previewTurnstileDeltas[ev.index] !== undefined) {
          this.previewTurnstileDeltas[ev.index] += 1;
        }
      }
    }

    const addBeadLine = (
      from: GridPos,
      to: GridPos,
      colorHex: number,
      arcHeight = 0.2,
      beadCount = 5,
      opacity = 0.86,
      radius = 0.062
    ) => {
      const p0 = this.gridToWorld(S, from, 0.18);
      const p1 = this.gridToWorld(S, to, 0.18);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      for (let i = 1; i <= beadCount; i++) {
        const t = i / (beadCount + 1);
        const bead = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 8), mat.clone());
        bead.position.lerpVectors(p0, p1, t);
        bead.position.y += Math.sin(t * Math.PI) * arcHeight;
        this.previewGroup.add(bead);
      }
      mat.dispose();
    };

    const stepPalette = [0xf4dfab, 0xffc966, 0xffa438];

    steps.forEach((step, si) => {
      const { before, after } = step;
      const isLast = si === steps.length - 1;
      const stepColor = stepPalette[Math.min(si, stepPalette.length - 1)];
      const beadOpacity = isLast ? 0.9 : 0.62 + si * 0.08;
      const beadRadius = isLast ? 0.064 : 0.05;

      // Draw wind gust preview beads for any vent fired on this step
      for (const ev of after.lastEvent) {
        if (ev.kind === 'windGust' && ev.path.length > 0) {
          let prevP = ev.pos;
          for (const p of ev.path) {
            addBeadLine(prevP, p, 0x7fd4f5, 0.06, 2, beadOpacity * 0.95, beadRadius * 0.92);
            prevP = p;
          }
        }
      }

      const totalGargoyles = 1 + (before.extraGargoyles?.length ?? 0);
      for (let gi = 0; gi < totalGargoyles; gi++) {
        const wasCaught =
          gi === 0 ? Boolean(before.primaryCaught) : Boolean(before.extraGargoyles?.[gi - 1]?.caught);
        if (wasCaught) continue;

        const beforePos = gi === 0 ? before.gargoyle : before.extraGargoyles![gi - 1].pos;
        const afterPos = gi === 0 ? after.gargoyle : after.extraGargoyles![gi - 1].pos;
        const afterFacing = gi === 0 ? after.gargoyleFacing : after.extraGargoyles![gi - 1].facing;
        const nowCaught =
          gi === 0 ? Boolean(after.primaryCaught) : Boolean(after.extraGargoyles?.[gi - 1]?.caught);
        const nowStuck =
          !nowCaught &&
          (gi === 0 ? after.stunnedTurns : after.extraGargoyles![gi - 1].stunnedTurns) > 0 &&
          level.tiles[afterPos.z][afterPos.x] === 'stickyMoss';

        // Collect segment path across turnstile shoves and all gargoyleMove events for this gargoyle
        const movePaths: Array<{ path: GridPos[]; teleported?: { from: GridPos; to: GridPos } }> = [];
        for (const ev of after.lastEvent) {
          if (
            ev.kind === 'turnstileRotate' &&
            ev.pushedGargoyle &&
            (ev.pushedGargoyle.gargoyleIdx ?? 0) === gi
          ) {
            movePaths.push({ path: [ev.pushedGargoyle.from, ev.pushedGargoyle.to] });
          } else if (ev.kind === 'gargoyleMove' && (ev.gargoyleIdx ?? 0) === gi && ev.path.length >= 2) {
            movePaths.push({ path: ev.path, teleported: ev.teleported });
          }
        }

        const springSet = new Set(
          after.lastEvent
            .filter((ev) => ev.kind === 'springLaunch' && (ev.gargoyleIdx ?? 0) === gi)
            .map((ev) => `${(ev as { from: GridPos }).from.x},${(ev as { from: GridPos }).from.z}`)
        );

        const lineColor = nowCaught ? 0xffcb5c : nowStuck ? 0xd9b343 : stepColor;
        if (movePaths.length > 0) {
          for (const mp of movePaths) {
            for (let k = 0; k < mp.path.length - 1; k++) {
              const a = mp.path[k];
              const b = mp.path[k + 1];
              const isSpring = springSet.has(`${a.x},${a.z}`);
              const isPortal =
                mp.teleported && samePos(a, mp.teleported.from) && samePos(b, mp.teleported.to);
              const segColor = isPortal
                ? 0x6ba7e8
                : isSpring
                  ? 0xf2c258
                  : level.tiles[b.z][b.x] === 'moss'
                    ? 0x60d182
                    : lineColor;
              addBeadLine(
                a,
                b,
                segColor,
                isSpring ? 1.35 : isPortal ? 0.85 : 0.24 + si * 0.04,
                isSpring ? 7 : 4,
                beadOpacity,
                beadRadius
              );
            }
          }
        } else if (!samePos(beforePos, afterPos)) {
          addBeadLine(beforePos, afterPos, lineColor, 0.28 + si * 0.04, 4, beadOpacity, beadRadius);
        }

        // Draw waypoint ring on intermediate steps; full ghost gargoyle + arrow on the final step
        const moved = !samePos(beforePos, afterPos);
        const destY =
          nowCaught && level.secondGargoyle && after.status !== 'won'
            ? this.trapRig?.upperSeatY ?? 1.32
            : 0;
        const wp = this.gridToWorld(S, afterPos, destY);

        if (!isLast && (moved || nowCaught || nowStuck)) {
          const wpRingGeo = new THREE.RingGeometry(0.18, 0.28, 20);
          wpRingGeo.rotateX(-Math.PI / 2);
          const wpRing = new THREE.Mesh(
            wpRingGeo,
            new THREE.MeshBasicMaterial({
              color: nowCaught ? 0xffbe4d : stepColor,
              transparent: true,
              opacity: 0.78,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          wpRing.position.set(wp.x, destY + 0.06, wp.z);
          this.previewGroup.add(wpRing);

          const wpDot = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.095, 0),
            new THREE.MeshBasicMaterial({
              color: nowCaught ? 0xffbe4d : stepColor,
              transparent: true,
              opacity: 0.82,
              depthWrite: false,
            })
          );
          wpDot.position.set(wp.x, destY + 0.34, wp.z);
          this.previewGroup.add(wpDot);
        } else if (isLast && (moved || nowCaught || nowStuck || !samePos(steps[0].before.gargoyle, afterPos))) {
          const ghostColor = nowCaught ? 0xffbe4d : nowStuck ? 0xd4b242 : 0xffe6a6;
          const ghostArch: GargoyleArchetype =
            gi === 0 ? level.archetype : (level.secondGargoyle?.archetype ?? level.archetype);
          const ghost = this.buildGhostGargoyle(ghostArch, ghostColor);
          ghost.position.copy(wp);
          ghost.userData.baseY = destY;
          ghost.rotation.y = dirToYaw(afterFacing);
          this.previewGroup.add(ghost);
          this.previewGhosts.push(ghost);

          const beaconGeo = new THREE.RingGeometry(0.32, 0.48, 28);
          beaconGeo.rotateX(-Math.PI / 2);
          const beacon = new THREE.Mesh(
            beaconGeo,
            new THREE.MeshBasicMaterial({
              color: ghostColor,
              transparent: true,
              opacity: 0.9,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          beacon.position.set(wp.x, destY + 0.055, wp.z);
          this.previewGroup.add(beacon);
          this.previewBeacons.push(beacon);

          // Show the ghost's predicted next-turn direction arrow on the floor
          if (!nowCaught && after.status === 'playing') {
            const nextDirAfter = predictGargoyleNextDir(level, after, gi);
            if (nextDirAfter !== null) {
              const arrowShape = new THREE.Shape();
              arrowShape.moveTo(0, 0.2);
              arrowShape.lineTo(0.14, -0.06);
              arrowShape.lineTo(0.05, -0.06);
              arrowShape.lineTo(0.05, -0.18);
              arrowShape.lineTo(-0.05, -0.18);
              arrowShape.lineTo(-0.05, -0.06);
              arrowShape.lineTo(-0.14, -0.06);
              arrowShape.closePath();
              const arrowGeo = new THREE.ShapeGeometry(arrowShape);
              arrowGeo.rotateX(-Math.PI / 2);
              arrowGeo.rotateY(Math.PI);
              const arrowMesh = new THREE.Mesh(
                arrowGeo,
                new THREE.MeshBasicMaterial({
                  color: 0xffd166,
                  transparent: true,
                  opacity: 0.92,
                  side: THREE.DoubleSide,
                  depthWrite: false,
                })
              );
              const nd = DIR_DELTAS[nextDirAfter];
              arrowMesh.position.set(wp.x + nd.x * 0.56, destY + 0.075, wp.z + nd.z * 0.56);
              arrowMesh.rotation.y = dirToYaw(nextDirAfter);
              this.previewGroup.add(arrowMesh);
            }
          }
        }
      }
    });

    this.previewGroup.visible = true;
  }

  private spawnEffectRing(
    pos: GridPos,
    hex: number,
    maxScale = 1.9,
    maxAge = 0.58,
    startY = 0.06,
    rise = 0
  ): void {
    if (!this.level || this.effectRings.length === 0) return;
    const entry = this.effectRings[this.effectRingCursor];
    this.effectRingCursor = (this.effectRingCursor + 1) % this.effectRings.length;
    const wp = this.gridToWorld(this.level.size, pos, startY);
    entry.mesh.position.set(wp.x, startY, wp.z);
    entry.mesh.scale.set(0.4, 0.4, 1);
    const mat = entry.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(hex);
    mat.opacity = 0.92;
    entry.mesh.visible = true;
    entry.age = 0;
    entry.maxAge = maxAge;
    entry.maxScale = maxScale;
    entry.startY = startY;
    entry.rise = rise;
  }

  private setGargoyleFx(
    gargoyleIdx: number | undefined,
    kind: 'none' | 'moss' | 'sticky' | 'wind' | 'decoy' | 'spring' | 'portal' | 'crack' | 'lure',
    duration = 0.65,
    dir: Dir = 2
  ): void {
    const slot = gargoyleIdx === 1 ? 1 : 0;
    this.gargoyleFx[slot] = { kind, timer: duration, duration, dir };
  }

  private processTurnEvents(events: TurnEvent[]): void {
    if (!this.level) return;
    const S = this.level.size;
    let lastMovedGargoyleIdx: number | undefined;
    const appendHopPath = (gargoyleIdx: number | undefined, pts: THREE.Vector3[]) => {
      if (pts.length < 2) return;
      if (gargoyleIdx === 1) {
        if (this.secondGargoyleHopPath.length >= 2) {
          this.secondGargoyleHopPath.push(...pts.slice(1));
        } else {
          this.secondGargoyleHopPath = pts;
        }
        this.secondGargoyleHopProgress = 0;
        this.secondGargoyleSquash = 1.18;
      } else {
        if (this.gargoyleHopPath.length >= 2) {
          this.gargoyleHopPath.push(...pts.slice(1));
        } else {
          this.gargoyleHopPath = pts;
        }
        this.gargoyleHopProgress = 0;
        this.gargoyleSquash = 1.18;
      }
    };

    for (const ev of events) {
      switch (ev.kind) {
        case 'wallSlide': {
          this.audio.playStoneSlide();
          const wp = this.gridToWorld(S, ev.to, 0.08);
          this.spawnBurst(wp, 0xc8bfb0, 8, 1.4);
          break;
        }
        case 'turnstileRotate': {
          this.audio.playGearTurn();
          const targetIdx = ev.index;
          if (this.turnstileAngles[targetIdx] !== undefined) {
            this.turnstileAngles[targetIdx] -= Math.PI / 2;
          }
          if (ev.pushedGargoyle) {
            appendHopPath(ev.pushedGargoyle.gargoyleIdx, [
              this.gridToWorld(S, ev.pushedGargoyle.from, 0),
              this.gridToWorld(S, ev.pushedGargoyle.to, 0),
            ]);
          }
          break;
        }
        case 'leverToggle': {
          this.audio.playLeverClick();
          break;
        }
        case 'windGust': {
          this.audio.playWindGust();
          const d = DIR_DELTAS[ev.dir];
          let prevP = ev.pos;
          for (const p of ev.path) {
            const wp = this.gridToWorld(S, p, 0.42);
            const sx = Math.sign(p.x - prevP.x);
            const sz = Math.sign(p.z - prevP.z);
            const vx = sx !== 0 || sz !== 0 ? sx : d.x;
            const vz = sx !== 0 || sz !== 0 ? sz : d.z;
            this.spawnDirectional(wp, new THREE.Vector3(vx * 4.5, 0.4, vz * 4.5), 0xb7dbe8, 5);
            prevP = p;
          }
          if (ev.hit) {
            this.trauma = Math.min(1, this.trauma + 0.35);
            const endPt = ev.path[ev.path.length - 1];
            if (endPt) {
              this.spawnEffectRing(endPt, 0x8cd9f5, 2.1, 0.55, 0.32, 0.15);
              this.setGargoyleFx(lastMovedGargoyleIdx, 'wind', 0.68, ev.dir);
            }
          }
          break;
        }
        case 'chimeRing': {
          this.audio.playBellChime();
          if (this.chimeSwing[ev.index] !== undefined) {
            this.chimeSwing[ev.index] = 0.72;
          }
          const wp = this.gridToWorld(S, ev.pos, 0.14);
          this.chimeRipple.position.set(wp.x, 0.14, wp.z);
          this.chimeRipple.visible = true;
          this.chimeRippleAge = 0;
          if (this.state && !this.state.primaryCaught) {
            this.spawnEffectRing(this.state.gargoyle, 0xffd069, 1.55, 0.55, 0.68, 0.25);
            this.setGargoyleFx(0, 'lure', 0.55);
          }
          if (this.state?.extraGargoyles?.[0] && !this.state.extraGargoyles[0].caught) {
            this.spawnEffectRing(this.state.extraGargoyles[0].pos, 0xffd069, 1.55, 0.55, 0.68, 0.25);
            this.setGargoyleFx(1, 'lure', 0.55);
          }
          break;
        }
        case 'gargoyleMove': {
          this.audio.playGargoyleHop();
          lastMovedGargoyleIdx = ev.gargoyleIdx;
          const pts = ev.path.map((p) => this.gridToWorld(S, p, 0));
          appendHopPath(ev.gargoyleIdx, pts);
          if (ev.teleported) {
            const fp = this.gridToWorld(S, ev.teleported.from, 0.35);
            const tp = this.gridToWorld(S, ev.teleported.to, 0.35);
            this.spawnBurst(fp, 0x6ea0ee, 14, 2.0);
            this.spawnBurst(tp, 0x6ea0ee, 14, 2.0);
            this.spawnEffectRing(ev.teleported.from, 0x6ea0ee, 2.2, 0.58, 0.35, 0.35);
            this.spawnEffectRing(ev.teleported.to, 0x8bc3ff, 2.35, 0.62, 0.35, 0.35);
            this.setGargoyleFx(ev.gargoyleIdx, 'portal', 0.62);
          }
          break;
        }
        case 'linkTrigger': {
          this.audio.playLinkTick();
          const wp = this.gridToWorld(S, ev.from, 0.25);
          this.spawnBurst(wp, 0xf2bc5a, 10, 2.2);
          this.spawnEffectRing(ev.from, 0xf2bc5a, 1.85, 0.5, 0.14, 0.2);
          break;
        }
        case 'springLaunch': {
          this.audio.playSpringLaunch();
          if (this.springLaunchAnim[ev.index] !== undefined) {
            this.springLaunchAnim[ev.index] = 1.0;
          }
          if (ev.gargoyleIdx === 1) {
            this.secondGargoyleHopIsSpring = true;
          } else {
            this.gargoyleHopIsSpring = true;
          }
          const wp = this.gridToWorld(S, ev.pos, 0.22);
          this.spawnBurst(wp, 0xf2c258, 16, 2.7);
          this.spawnEffectRing(ev.from, 0xf2c258, 2.25, 0.55, 0.16, 0.4);
          this.spawnEffectRing(ev.to, 0xd9c28a, 1.75, 0.58, 0.08, 0);
          this.setGargoyleFx(ev.gargoyleIdx, 'spring', 0.72, ev.dir);
          this.trauma = Math.min(1, this.trauma + 0.28);
          break;
        }
        case 'deflectorRotate': {
          this.audio.playLeverClick();
          const wp = this.gridToWorld(S, ev.pos, 0.45);
          this.spawnBurst(wp, 0x8dc2d9, 8, 1.8);
          this.spawnEffectRing(ev.pos, 0x8dc2d9, 1.6, 0.42, 0.28, 0.08);
          break;
        }
        case 'mossSlide': {
          const wp = this.gridToWorld(S, ev.pos, 0.14);
          const md = DIR_DELTAS[ev.dir];
          this.spawnDirectional(wp, new THREE.Vector3(-md.x * 2.2, 1.0, -md.z * 2.2), 0x5ec97e, 7);
          this.spawnEffectRing(ev.pos, 0x5ec97e, 1.85, 0.52, 0.06, 0.02);
          this.setGargoyleFx(ev.gargoyleIdx, 'moss', 0.62, ev.dir);
          break;
        }
        case 'stickyHold': {
          this.audio.playHedgeRustle();
          const wp = this.gridToWorld(S, ev.pos, 0.18);
          this.spawnBurst(wp, 0xd4b242, 16, 1.9);
          this.spawnEffectRing(ev.pos, 0xd4b242, 2.15, 0.72, 0.09, 0.14);
          this.setGargoyleFx(ev.gargoyleIdx, 'sticky', 0.92);
          this.trauma = Math.min(1, this.trauma + 0.16);
          break;
        }
        case 'hedgeRustle': {
          this.audio.playHedgeRustle();
          const wp = this.gridToWorld(S, ev.pos, 0.48);
          this.spawnBurst(wp, 0x5ca055, 6, 1.25);
          this.hedgeRustle.set(`${ev.pos.x},${ev.pos.z}`, 1.0);
          break;
        }
        case 'trapDoorToggle': {
          this.audio.playTrapDoorSnap();
          break;
        }
        case 'slabCrack': {
          this.audio.playSlabCrack();
          const wp = this.gridToWorld(S, ev.pos, 0.08);
          this.spawnBurst(wp, 0xa89a84, 16, 2.4);
          this.spawnEffectRing(ev.pos, 0xc2b299, 2.05, 0.58, 0.06, 0.04);
          this.setGargoyleFx(0, 'crack', 0.46);
          this.trauma = Math.min(1, this.trauma + 0.18);
          break;
        }
        case 'decoyBounce': {
          this.audio.playLeverClick();
          const wp = this.gridToWorld(S, ev.pos, 0.16);
          this.spawnBurst(wp, 0x42c2ba, 16, 2.4);
          this.spawnEffectRing(ev.pos, 0x42c2ba, 2.45, 0.65, 0.12, 0.35);
          this.setGargoyleFx(0, 'decoy', 0.72);
          this.trauma = Math.min(1, this.trauma + 0.32);
          break;
        }
        case 'wallEject': {
          this.audio.playWallEject();
          const w = this.level.walls[ev.wallIndex];
          const wp = this.wallSlotToWorld(
            S,
            w,
            (w.ejectEnd ?? 'end') === 'end' ? w.slots.length - 1 : 0,
            0.25
          );
          this.ejectingWalls.set(ev.wallIndex, {
            dir: ev.dir,
            age: 0,
            startPos: new THREE.Vector3(wp.x, 0, wp.z),
          });
          this.spawnBurst(wp, 0x9da0a4, 14, 2.2);
          this.trauma = Math.min(1, this.trauma + 0.32);
          break;
        }
        case 'caught': {
          const wp = this.gridToWorld(S, ev.pos, 0.25);
          this.spawnBurst(wp, 0xf2a944, 18, 2.8);
          if (this.state?.status === 'won') {
            // Both (or sole) gargoyles are caught -> slam lower trap jaws shut!
            const hadHop = this.gargoyleHopProgress < 0.95 && this.gargoyleHopPath.length >= 2;
            this.pendingTrapPos = ev.pos;
            this.victoryFocusActive = true;
            if (hadHop && ev.reason === 'trap') {
              this.pendingTrapSnap = true;
            } else {
              this.triggerTrapSnap(ev.pos);
            }
          } else if (this.level.secondGargoyle && this.upperCageOccupant === -1) {
            // First of two gargoyles caught -> transport it smoothly into the top cage tier!
            this.upperCageOccupant = ev.gargoyleIdx === 1 ? 1 : 0;
            this.audio.playBellChime();
            this.audio.playLeverClick();
            const trapWp = this.gridToWorld(S, this.level.trap, this.trapRig?.upperSeatY ?? 1.32);
            this.spawnBurst(wp, 0xf7d57e, 16, 3.0);
            this.spawnBurst(trapWp, 0xffdf85, 22, 2.6);
            this.trauma = Math.min(1, this.trauma + 0.42);
          }
          break;
        }
        case 'escaped': {
          this.audio.playDefeat();
          this.trauma = 0.45;
          break;
        }
      }
    }
  }

  private triggerTrapSnap(pos: GridPos): void {
    if (!this.level) return;
    this.pendingTrapSnap = false;
    this.trapClosedTarget = 1;
    this.hitstopTimer = 0.065;
    const isThreeStar = this.victoryStars >= 3;
    this.trauma = isThreeStar ? 1.0 : 0.9;
    this.audio.playTrapCatch(this.victoryStars);
    const wp = this.gridToWorld(this.level.size, pos, 0.25);
    this.spawnBurst(wp, 0xf2a944, isThreeStar ? 38 : 26, isThreeStar ? 4.4 : 3.4);
    this.spawnBurst(wp, 0xbab1a2, 18, 2.6);
    if (isThreeStar) {
      this.spawnBurst(wp.clone().setY(0.6), 0xfff0b5, 28, 4.8);
      this.spawnEffectRing(pos, 0xffd166, 3.1, 0.85, 0.14, 0.45);
      this.spawnEffectRing(pos, 0xfff0c2, 2.3, 0.72, 0.48, 0.75);
      this.celebrationPos = { ...pos };
      this.celebrationTimer = 0;
      this.celebrationWavesDone = 1;
    }
  }

  private syncStaticVisuals(state: DynamicState, snap: boolean): void {
    if (!this.level) return;
    const S = this.level.size;

    // Update cracked collapsed floor slabs
    for (let z = 0; z < S; z++) {
      for (let x = 0; x < S; x++) {
        const idx = tileIndex(S, x, z);
        if (this.level.tiles[z][x] === 'cracked') {
          this.floorMeshes[idx].visible = !state.crackedBroken[idx];
        }
      }
    }

    // Update sliding walls snap (normal moves animate smoothly in tick)
    if (snap) {
      this.level.walls.forEach((w, i) => {
        const mesh = this.wallMeshes[i];
        if (!mesh) return;
        const slot = state.wallSlots[i];
        if (slot < 0) {
          mesh.visible = false;
        } else {
          mesh.visible = true;
          mesh.rotation.set(0, 0, 0);
          const wp = this.wallSlotToWorld(S, w, slot, 0);
          mesh.position.set(wp.x, 0, wp.z);
        }
      });
      this.level.gates.forEach((_, i) => {
        const closed = isGateClosed(this.level!, state, i);
        if (this.gateBlades[i]) this.gateBlades[i].position.y = closed ? 0 : -0.92;
      });
    }

    // Update predicted gargoyle ground chevron
    if (this.gargoyleRig) {
      const nextDir = predictGargoyleNextDir(this.level, state);
      this.gargoyleRig.chevron.visible = state.status === 'playing' && nextDir !== null;
      if (nextDir !== null) {
        this.gargoyleRig.chevron.position.set(
          this.gargoyleRig.group.position.x,
          0,
          this.gargoyleRig.group.position.z
        );
        this.gargoyleRig.chevron.rotation.y = dirToYaw(nextDir);
      }
    }
  }

  private spawnBurst(origin: THREE.Vector3, hex: number, count: number, speed: number): void {
    const col = new THREE.Color(hex);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_COUNT;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.42 + Math.random() * 0.42;
      p.pos.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const r = 0.4 + Math.random() * speed;
      p.vel.set(Math.cos(a) * r, 1.3 + Math.random() * 2.2, Math.sin(a) * r);
      p.scale = 0.7 + Math.random() * 0.9;
      p.rotSpeed = (Math.random() - 0.5) * 9;
      p.color.copy(col);
      this.particleMesh.setColorAt(
        (this.particleCursor + PARTICLE_COUNT - 1) % PARTICLE_COUNT,
        p.color
      );
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private spawnDirectional(origin: THREE.Vector3, vel: THREE.Vector3, hex: number, count: number): void {
    const col = new THREE.Color(hex);
    for (let i = 0; i < count; i++) {
      const idx = this.particleCursor;
      const p = this.particles[idx];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_COUNT;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.25;
      p.pos.copy(origin).addScaledVector(
        new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.4),
        1
      );
      p.vel.copy(vel).multiplyScalar(0.8 + Math.random() * 0.45);
      p.scale = 0.6 + Math.random() * 0.55;
      p.rotSpeed = 5;
      p.color.copy(col);
      this.particleMesh.setColorAt(idx, p.color);
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private updatePointerNDC(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private findHitTarget(): { target: InteractTarget; point: THREE.Vector3 } | null {
    if (this.interactMeshes.length === 0) return null;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactMeshes, false);
    if (hits.length === 0) return null;
    const obj = hits[0].object;
    const target = this.interactables.find((it) => it.mesh === obj);
    if (!target) return null;
    return { target, point: hits[0].point };
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
    const activeState = this.previewAfter ?? this.state;
    if (this.isTitleMode || !this.level || !activeState || activeState.status !== 'playing') return;
    this.updatePointerNDC(e);
    const hit = this.findHitTarget();
    if (hit && hit.target.dragWallIndex !== undefined) {
      const wi = hit.target.dragWallIndex;
      const slot = activeState.wallSlots[wi];
      if (slot >= 0) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const startWorld = this.wallSlotToWorld(this.level.size, this.level.walls[wi], slot, 0);
        this.dragPlane.constant = -hit.point.y;
        this.raycaster.setFromCamera(this.pointerNDC, this.camera);
        const startHit = this.raycaster.ray.intersectPlane(this.dragPlane, this.dragHitPt)
          ? this.dragHitPt.clone()
          : hit.point.clone();
        this.activeWallDrag = {
          wallIndex: wi,
          startSlot: slot,
          startWorld,
          startHit,
          previewOffset: 0,
          moved: false,
        };
        this.controls.enabled = false;
        this.renderer.domElement.style.cursor = 'grabbing';
        try {
          this.renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer events.
        }
      }
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.isTitleMode) return;
    const activeState = this.previewAfter ?? this.state;
    if (this.activeWallDrag && this.level && activeState) {
      this.updatePointerNDC(e);
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      if (this.raycaster.ray.intersectPlane(this.dragPlane, this.dragHitPt)) {
        const wi = this.activeWallDrag.wallIndex;
        const w = this.level.walls[wi];
        const startSlot = this.activeWallDrag.startSlot;
        const rawDelta =
          w.axis === 'x'
            ? this.dragHitPt.x - this.activeWallDrag.startHit.x
            : this.dragHitPt.z - this.activeWallDrag.startHit.z;
        const findTravelLimit = (direction: 1 | -1): number => {
          const trackLimit =
            direction > 0 ? w.slots.length - 1 - startSlot : startSlot;
          let legalDistance = 0;
          for (let distance = 1; distance <= trackLimit; distance++) {
            if (
              !isActionLegal(this.level!, activeState, {
                type: 'slideWall',
                wallIndex: wi,
                delta: direction * distance,
              })
            ) {
              break;
            }
            legalDistance = distance;
          }
          if (legalDistance === 0 && canWallEjectOnDelta(w, startSlot, direction)) {
            return 0.95;
          }
          return legalDistance;
        };
        const positiveLimit = findTravelLimit(1);
        const negativeLimit = findTravelLimit(-1);
        this.activeWallDrag.previewOffset = Math.max(
          -negativeLimit,
          Math.min(positiveLimit, rawDelta)
        );
        if (Math.abs(rawDelta) > 0.08) {
          this.activeWallDrag.moved = true;
        }
      }
      return;
    }

    const now = performance.now();
    if (now - this.lastHoverCheck < 50) return;
    this.lastHoverCheck = now;
    this.updatePointerNDC(e);
    const hit = this.findHitTarget();
    if (hit) {
      const wc = hit.target.worldCenter();
      this.hoverRing.position.set(wc.x, 0.045, wc.z);
      this.hoverRing.visible = true;
      this.renderer.domElement.style.cursor = 'pointer';
      this.callbacks.onHoverChange(hit.target.label);
    } else {
      this.hoverRing.visible = false;
      this.renderer.domElement.style.cursor = 'grab';
      this.callbacks.onHoverChange(null);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.isTitleMode) return;
    const drag = this.activeWallDrag;
    this.activeWallDrag = null;
    if (drag) {
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'grab';
      try {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if not captured
      }
      if (drag.moved && Math.abs(drag.previewOffset) >= 0.26) {
        const direction = drag.previewOffset > 0 ? 1 : -1;
        let delta = direction * Math.max(1, Math.round(Math.abs(drag.previewOffset)));
        const w = this.level?.walls[drag.wallIndex];
        if (w && canWallEjectOnDelta(w, drag.startSlot, direction)) delta = direction;
        this.callbacks.onAction({ type: 'slideWall', wallIndex: drag.wallIndex, delta });
        return;
      }
    }
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 12) return; // Drag rotated the camera!
    this.updatePointerNDC(e);
    const hit = this.findHitTarget();
    if (!hit) return;
    const action = hit.target.getAction(hit.point);
    if (action) {
      this.callbacks.onAction(action);
    }
  };

  private handlePointerCancel = (): void => {
    if (this.activeWallDrag) {
      this.activeWallDrag = null;
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebglError?.();
  };

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.level && !this.isTitleMode) {
      this.frameBoardForViewport(this.level.size);
    }
    this.renderer.render(this.scene, this.camera);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 85);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.isDisposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.isDisposed) return;
    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += rawDt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
    } else {
      this.updateSimulation(rawDt);
    }

    // Subtle decaying camera shake on trap catch / wind hit
    if (this.trauma > 0.001) {
      const shake = this.trauma * this.trauma * 0.16;
      this.controls.target.set(
        this.baseTarget.x + (Math.random() - 0.5) * shake,
        this.baseTarget.y + (Math.random() - 0.5) * shake,
        this.baseTarget.z + (Math.random() - 0.5) * shake
      );
      this.trauma = Math.max(0, this.trauma - rawDt * 1.9);
    } else {
      this.controls.target.copy(this.baseTarget);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateSimulation(dt: number): void {
    // 1. Camera orbit on title screen OR damped quarter-turn rotation snap
    if (this.isTitleMode) {
      this.titleAzimuth += dt * 0.16;
      const dist = this.level ? this.level.size * 1.95 + 3.2 : 11.2;
      this.camera.position.set(
        Math.sin(this.titleAzimuth) * dist * 0.82,
        dist * 0.62,
        Math.cos(this.titleAzimuth) * dist * 0.82
      );
      this.camera.lookAt(0, 0.25, 0);
    } else if (this.targetAzimuth !== null) {
      const curAz = this.controls.getAzimuthalAngle();
      const delta = Math.atan2(
        Math.sin(this.targetAzimuth - curAz),
        Math.cos(this.targetAzimuth - curAz)
      );
      const step = delta * (1 - Math.exp(-10 * dt));
      const remaining = Math.abs(delta - step);
      const finalAz = remaining < 0.008 ? this.targetAzimuth : curAz + step;
      const dist = this.camera.position.distanceTo(this.baseTarget);
      const polar = this.controls.getPolarAngle();
      const sinP = Math.sin(polar);
      this.camera.position.set(
        this.baseTarget.x + Math.sin(finalAz) * dist * sinP,
        this.baseTarget.y + Math.cos(polar) * dist,
        this.baseTarget.z + Math.cos(finalAz) * dist * sinP
      );
      if (remaining < 0.008) {
        this.targetAzimuth = null;
      }
      this.controls.update();
    } else {
      this.controls.update();
    }

    // 2. Animate brazier flames & portal rings & ambient spires
    for (let i = 0; i < this.brazierFlames.length; i++) {
      const f = this.brazierFlames[i];
      const s = 0.9 + Math.sin(this.elapsed * 6.5 + i * 1.7) * 0.14;
      f.scale.set(s, s * 1.15, s);
      f.rotation.y += dt * 1.1;
    }
    for (const r of this.portalRings) {
      r.rotation.z += dt * 1.8;
    }

    // 3. Smoothly animate board mechanisms
    if (this.level && this.state) {
      const S = this.level.size;
      const mechState = this.previewAfter ?? this.state;
      this.portalRings.forEach((ring, index) => {
        ring.visible = isPortalEndActive(
          this.level!,
          mechState,
          Math.floor(index / 2),
          index % 2 === 0 ? 'a' : 'b'
        );
      });

      // Keep cracked slab visibility synced with previewed move
      for (let z = 0; z < S; z++) {
        for (let x = 0; x < S; x++) {
          const idx = tileIndex(S, x, z);
          if (this.level.tiles[z][x] === 'cracked' && this.floorMeshes[idx]) {
            this.floorMeshes[idx].visible = !mechState.crackedBroken[idx];
          }
        }
      }

      // Sliding stone walls (including ejecting tumble off the board edge!)
      this.level.walls.forEach((w, i) => {
        const mesh = this.wallMeshes[i];
        if (!mesh) return;
        const eject = this.ejectingWalls.get(i);
        if (eject) {
          eject.age += dt;
          const ed = DIR_DELTAS[eject.dir];
          const t = eject.age;
          mesh.position.x = eject.startPos.x + ed.x * (t * 2.8);
          mesh.position.z = eject.startPos.z + ed.z * (t * 2.8);
          mesh.position.y = Math.min(0, -Math.pow(Math.max(0, t - 0.08), 2) * 16.5);
          // Tip smoothly over the courtyard rim as it tumbles off
          const tip = Math.min(1.5, Math.max(0, t - 0.04) * 3.2);
          mesh.rotation.x = ed.z * tip;
          mesh.rotation.z = -ed.x * tip;
          if (t > 1.1) {
            mesh.visible = false;
            this.ejectingWalls.delete(i);
          }
          return;
        }
        const slot = mechState.wallSlots[i];
        if (slot < 0) {
          mesh.visible = false;
          return;
        }
        mesh.visible = true;
        mesh.rotation.set(0, 0, 0);
        if (this.activeWallDrag && this.activeWallDrag.wallIndex === i) {
          const base = this.activeWallDrag.startWorld;
          const off = this.activeWallDrag.previewOffset;
          mesh.position.x = base.x + (w.axis === 'x' ? off : 0);
          mesh.position.z = base.z + (w.axis === 'z' ? off : 0);
          mesh.position.y = 0.025;
        } else {
          const target = this.wallSlotToWorld(S, w, slot, 0);
          mesh.position.x = THREE.MathUtils.damp(mesh.position.x, target.x, 12, dt);
          mesh.position.z = THREE.MathUtils.damp(mesh.position.z, target.z, 12, dt);
          mesh.position.y = THREE.MathUtils.damp(mesh.position.y, 0, 14, dt);
        }
      });

      // Gently pull camera focus toward the trap during the victory admiration beat
      if (this.victoryFocusActive && this.pendingTrapPos) {
        const tp = this.gridToWorld(S, this.pendingTrapPos, 0.35);
        this.baseTarget.x = THREE.MathUtils.damp(this.baseTarget.x, tp.x * 0.45, 3.2, dt);
        this.baseTarget.z = THREE.MathUtils.damp(this.baseTarget.z, tp.z * 0.45, 3.2, dt);
        this.baseTarget.y = THREE.MathUtils.damp(this.baseTarget.y, 0.35, 3.2, dt);
      }

      // Turnstiles (use cumulative chained delta during preview so wrapped angles never spin backwards)
      this.level.turnstiles.forEach((_, i) => {
        const mesh = this.turnstileMeshes[i];
        const baseAngle = this.turnstileAngles[i] ?? 0;
        let target = baseAngle;
        if (this.previewAfter) {
          const deltaSteps = this.previewTurnstileDeltas[i] ?? 0;
          target = baseAngle - deltaSteps * (Math.PI / 2);
        }
        if (mesh) {
          mesh.rotation.y = THREE.MathUtils.damp(mesh.rotation.y, target, 10, dt);
        }
      });

      // Retractable Gates
      this.level.gates.forEach((_, i) => {
        const blades = this.gateBlades[i];
        if (!blades) return;
        const closed = isGateClosed(this.level!, mechState, i);
        blades.position.y = THREE.MathUtils.damp(blades.position.y, closed ? 0 : -0.94, 11, dt);
      });

      // Levers
      this.level.levers.forEach((l, i) => {
        const handle = this.leverHandles[i];
        if (!handle) return;
        const angle = mechState.leverToggles[l.channel] ? 0.55 : -0.55;
        handle.rotation.x = THREE.MathUtils.damp(handle.rotation.x, angle, 12, dt);
      });

      // Pressure Plates (supports multi-tile walls, twin gargoyles, and ignores ejected walls)
      this.level.plates.forEach((p, i) => {
        const pad = this.platePads[i];
        if (!pad) return;
        let pressed = !mechState.primaryCaught && samePos(mechState.gargoyle, p.pos);
        if (!pressed && mechState.extraGargoyles) {
          for (const ex of mechState.extraGargoyles) {
            if (!ex.caught && samePos(ex.pos, p.pos)) {
              pressed = true;
              break;
            }
          }
        }
        if (!pressed) {
          outer: for (let wi = 0; wi < this.level!.walls.length; wi++) {
            const cells = getWallCells(this.level!.walls[wi], mechState.wallSlots[wi]);
            for (const c of cells) {
              if (samePos(c, p.pos)) {
                pressed = true;
                break outer;
              }
            }
          }
        }
        pad.position.y = THREE.MathUtils.damp(pad.position.y, pressed ? 0.015 : 0.055, 16, dt);
      });

      // Timed Trap Doors (swing open/closed + update glowing cycle pips)
      if (this.level.trapDoors) {
        this.level.trapDoors.forEach((td, i) => {
          const rig = this.trapDoorRigs[i];
          if (!rig) return;
          const openNow = isTrapDoorOpen(td, mechState.moves);
          rig.leafL.rotation.z = THREE.MathUtils.damp(rig.leafL.rotation.z, openNow ? 1.32 : 0, 12, dt);
          rig.leafR.rotation.z = THREE.MathUtils.damp(rig.leafR.rotation.z, openNow ? -1.32 : 0, 12, dt);
          const phase = (mechState.moves + td.offset) % Math.max(2, td.period);
          rig.pips.forEach((pip, pi) => {
            const m = pip.material as THREE.MeshStandardMaterial;
            const lit = openNow || pi === phase;
            m.emissiveIntensity = lit ? (openNow ? 2.1 : 1.0) : 0.1;
          });
        });
      }

      // Spring Launcher coil snap recoil
      this.springRigs.forEach((rig, i) => {
        const a = this.springLaunchAnim[i] ?? 0;
        if (a > 0.005) {
          this.springLaunchAnim[i] = Math.max(0, a - dt * 2.8);
          const bounce = Math.sin((1 - a) * Math.PI * 3.5) * a;
          rig.plate.position.y = 0.24 + bounce * 0.24;
          rig.coil.scale.y = Math.max(0.45, 1 + bounce * 0.95);
        } else {
          rig.plate.position.y = THREE.MathUtils.damp(rig.plate.position.y, 0.24, 14, dt);
          rig.coil.scale.y = THREE.MathUtils.damp(rig.coil.scale.y, 1, 14, dt);
        }
      });

      // Wind Deflector smooth 90° mirror vane swivel
      if (this.level.deflectors) {
        this.level.deflectors.forEach((df, i) => {
          const rig = this.deflectorRigs[i];
          if (!rig) return;
          const curOrient: 0 | 1 = mechState.deflectorOrients?.[i] ?? df.orientation;
          const target = curOrient === 0 ? Math.PI / 4 : -Math.PI / 4;
          this.deflectorAngles[i] = THREE.MathUtils.damp(
            this.deflectorAngles[i] ?? target,
            target,
            13,
            dt
          );
          rig.vane.rotation.y = this.deflectorAngles[i];
        });
      }

      // Animate pooled tile-effect expanding rings
      for (const r of this.effectRings) {
        if (!r.mesh.visible) continue;
        r.age += dt;
        const t = r.age / r.maxAge;
        if (t >= 1) {
          r.mesh.visible = false;
        } else {
          const eased = 1 - Math.pow(1 - t, 3);
          const s = 0.45 + eased * r.maxScale;
          r.mesh.scale.set(s, s, 1);
          r.mesh.position.y = r.startY + eased * r.rise;
          (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.88;
        }
      }

      // Physical bush/hedge rustle wobble
      for (const [key, amt] of Array.from(this.hedgeRustle.entries())) {
        const mesh = this.hedgeMeshes.get(key);
        const nextAmt = Math.max(0, amt - dt * 2.4);
        if (!mesh || nextAmt <= 0.005) {
          if (mesh) {
            mesh.rotation.set(0, 0, 0);
            mesh.scale.set(1, 1, 1);
          }
          this.hedgeRustle.delete(key);
        } else {
          const wob = Math.sin(this.elapsed * 32) * nextAmt;
          mesh.rotation.z = wob * 0.09;
          mesh.rotation.x = wob * 0.05;
          mesh.scale.set(1 + nextAmt * 0.06, 1 - nextAmt * 0.05, 1 + nextAmt * 0.06);
          this.hedgeRustle.set(key, nextAmt);
        }
      }

      // 3-star celebratory multi-wave golden & stone spark fountain
      if (this.celebrationPos && this.celebrationWavesDone > 0 && this.celebrationWavesDone < 3) {
        this.celebrationTimer += dt;
        const nextThreshold = this.celebrationWavesDone * 0.34;
        if (this.celebrationTimer >= nextThreshold) {
          this.celebrationWavesDone += 1;
          const cp = this.gridToWorld(S, this.celebrationPos, 0.5 + this.celebrationWavesDone * 0.16);
          this.spawnBurst(cp, this.celebrationWavesDone === 2 ? 0xffd166 : 0xfff3cb, 22, 3.8);
          this.spawnBurst(cp, 0xcac0ae, 10, 2.4);
          this.spawnEffectRing(this.celebrationPos, 0xffd166, 2.8 + this.celebrationWavesDone * 0.45, 0.72, 0.25, 0.45);
        }
      }

      // Pulse move-preview ghost statues & destination beacon rings
      if (this.previewGroup.visible) {
        const pulse = 1 + Math.sin(this.elapsed * 5.2) * 0.09;
        for (const b of this.previewBeacons) {
          b.scale.set(pulse, pulse, 1);
        }
        const bob = Math.sin(this.elapsed * 4.0) * 0.06;
        for (const gh of this.previewGhosts) {
          gh.scale.setScalar(0.96 + Math.sin(this.elapsed * 3.8) * 0.035);
          gh.position.y = (gh.userData.baseY ?? 0) + bob;
        }
      }

      // Tick per-gargoyle tile-effect timers
      for (const fx of this.gargoyleFx) {
        if (fx.timer > 0) {
          fx.timer = Math.max(0, fx.timer - dt);
          if (fx.timer === 0) fx.kind = 'none';
        }
      }

      // Chime bell swing
      this.chimeBells.forEach((bell, i) => {
        const amp = this.chimeSwing[i] ?? 0;
        if (amp > 0.005) {
          this.chimeSwing[i] = Math.max(0, amp - dt * 1.15);
          bell.rotation.x = Math.sin(this.elapsed * 18) * amp;
        } else {
          bell.rotation.x = THREE.MathUtils.damp(bell.rotation.x, 0, 10, dt);
        }
      });

      // Chime ripple expansion
      if (this.chimeRipple.visible) {
        this.chimeRippleAge += dt;
        const t = this.chimeRippleAge / 0.7;
        if (t >= 1) {
          this.chimeRipple.visible = false;
        } else {
          const s = 0.6 + t * 4.5;
          this.chimeRipple.scale.set(s, s, 1);
          (this.chimeRipple.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.75;
        }
      }

      // Hint ring pulse (smooth scale only — no distracting dot!)
      if (this.hintRing.visible && this.hintPos) {
        const hs = 1 + Math.sin(this.elapsed * 4.2) * 0.08;
        this.hintRing.scale.set(hs, hs, 1);
      }

      // Trap jaws snap shut when caught!
      if (this.trapRig) {
        this.trapClosedCurrent = THREE.MathUtils.damp(
          this.trapClosedCurrent,
          this.trapClosedTarget,
          12,
          dt
        );
        const closed = this.trapClosedCurrent;
        for (const jaw of this.trapRig.jaws) {
          jaw.rotation.x = THREE.MathUtils.lerp(1.48, 0.06, closed);
          jaw.scale.setScalar(THREE.MathUtils.lerp(0.38, 1.0, closed));
        }
        this.trapRig.runeRing.rotation.z += dt * 0.4;
      }

      // Gargoyle hopping animation & lively idle breathing
      if (this.gargoyleRig) {
        const primaryInTopCage = this.upperCageOccupant === 0;
        if (primaryInTopCage) {
          const upperPos = this.gridToWorld(S, this.level.trap, this.trapRig?.upperSeatY ?? 1.32);
          this.gargoyleHopProgress = 1;
          this.gargoyleRig.group.position.x = THREE.MathUtils.damp(
            this.gargoyleRig.group.position.x,
            upperPos.x,
            7,
            dt
          );
          this.gargoyleRig.group.position.y = THREE.MathUtils.damp(
            this.gargoyleRig.group.position.y,
            upperPos.y,
            6.5,
            dt
          );
          this.gargoyleRig.group.position.z = THREE.MathUtils.damp(
            this.gargoyleRig.group.position.z,
            upperPos.z,
            7,
            dt
          );
          this.gargoyleRig.chevron.visible = false;
        } else if (this.gargoyleHopProgress < 1 && this.gargoyleHopPath.length >= 2) {
          this.gargoyleHopProgress = Math.min(1, this.gargoyleHopProgress + dt * 3.8);
          const segCount = this.gargoyleHopPath.length - 1;
          const scaled = this.gargoyleHopProgress * segCount;
          const idx = Math.min(segCount - 1, Math.floor(scaled));
          const localT = scaled - idx;
          const from = this.gargoyleHopPath[idx];
          const to = this.gargoyleHopPath[idx + 1];
          this.gargoyleVisualPos.lerpVectors(from, to, localT);
          const arcH = this.gargoyleHopIsSpring ? 1.48 : 0.55;
          const hopY = Math.sin(localT * Math.PI) * arcH;
          this.gargoyleRig.group.position.set(
            this.gargoyleVisualPos.x,
            hopY,
            this.gargoyleVisualPos.z
          );
          if (this.gargoyleHopProgress >= 1) {
            this.gargoyleSquash = this.gargoyleHopIsSpring ? 0.7 : 0.82;
            this.gargoyleHopIsSpring = false;
            if (this.pendingTrapSnap && this.pendingTrapPos) {
              this.triggerTrapSnap(this.pendingTrapPos);
            }
          }
        } else {
          const target = this.gridToWorld(S, this.state.gargoyle, 0);
          this.gargoyleRig.group.position.x = THREE.MathUtils.damp(
            this.gargoyleRig.group.position.x,
            target.x,
            14,
            dt
          );
          this.gargoyleRig.group.position.z = THREE.MathUtils.damp(
            this.gargoyleRig.group.position.z,
            target.z,
            14,
            dt
          );
          this.gargoyleRig.group.position.y = THREE.MathUtils.damp(
            this.gargoyleRig.group.position.y,
            0,
            14,
            dt
          );
        }

        // Smooth facing + chevron alignment
        const desiredYaw = dirToYaw(this.state.gargoyleFacing);
        this.gargoyleRig.group.rotation.y = THREE.MathUtils.damp(
          this.gargoyleRig.group.rotation.y,
          desiredYaw,
          10,
          dt
        );
        const nextDir = predictGargoyleNextDir(this.level, this.state);
        this.gargoyleRig.chevron.visible =
          !this.previewAfter &&
          !primaryInTopCage &&
          !this.isTitleMode &&
          this.state.status === 'playing' &&
          nextDir !== null;
        if (nextDir !== null) {
          this.gargoyleRig.chevron.position.set(
            this.gargoyleRig.group.position.x,
            0,
            this.gargoyleRig.group.position.z
          );
          this.gargoyleRig.chevron.rotation.y = dirToYaw(nextDir);
        }

        // Idle breathing, squash-and-stretch, wing flex, subtle head scan
        this.gargoyleSquash = THREE.MathUtils.damp(this.gargoyleSquash, 1, 11, dt);
        const breath = 1 + Math.sin(this.elapsed * 2.4) * 0.028;
        this.gargoyleRig.body.scale.set(
          1 / Math.sqrt(this.gargoyleSquash),
          this.gargoyleSquash * breath,
          1 / Math.sqrt(this.gargoyleSquash)
        );
        const isTrapped =
          primaryInTopCage ||
          (this.state.status === 'won' && !this.pendingTrapSnap) ||
          Boolean(this.state.primaryCaught);
        const flap =
          this.gargoyleHopProgress < 1
            ? Math.sin(this.elapsed * 24) * 0.5
            : isTrapped
              ? Math.sin(this.elapsed * 16) * 0.24
              : Math.sin(this.elapsed * 1.9) * 0.07;
        this.gargoyleRig.wingL.rotation.z = -0.25 - flap;
        this.gargoyleRig.wingR.rotation.z = 0.25 + flap;
        this.gargoyleRig.head.rotation.y = isTrapped
          ? Math.sin(this.elapsed * 8.5) * 0.38
          : Math.sin(this.elapsed * 1.4) * 0.14;
        if (isTrapped) {
          this.gargoyleRig.body.rotation.y = Math.sin(this.elapsed * 12) * 0.08;
        } else {
          this.gargoyleRig.body.rotation.y = 0;
        }

        // Expressive tile-effect animations on primary gargoyle
        const fx0 = this.gargoyleFx[0];
        let bodyPitch = 0;
        let bodyRoll = 0;
        let scaleMul = 1;
        if (fx0.timer > 0) {
          const k = fx0.timer / fx0.duration;
          const env = Math.sin(k * Math.PI);
          if (fx0.kind === 'moss') {
            bodyPitch = 0.28 * env;
            bodyRoll = Math.sin(this.elapsed * 22) * 0.14 * env;
          } else if (fx0.kind === 'sticky') {
            bodyPitch = 0.18 * env;
            bodyRoll = Math.sin(this.elapsed * 34) * 0.14 * k;
            scaleMul = 1 - 0.1 * env;
          } else if (fx0.kind === 'wind') {
            bodyPitch = -0.32 * env;
            bodyRoll = Math.sin(this.elapsed * 28) * 0.12 * env;
          } else if (fx0.kind === 'decoy') {
            bodyPitch = -0.38 * env;
            bodyRoll = Math.sin(this.elapsed * 24) * 0.24 * k;
            this.gargoyleRig.group.position.y += Math.sin(k * Math.PI) * 0.22;
          } else if (fx0.kind === 'spring') {
            bodyPitch = Math.sin(k * Math.PI * 2) * 0.34;
          } else if (fx0.kind === 'portal') {
            scaleMul = 0.55 + Math.abs(k - 0.5) * 0.9;
          } else if (fx0.kind === 'crack') {
            bodyRoll = Math.sin(this.elapsed * 28) * 0.2 * env;
          } else if (fx0.kind === 'lure') {
            this.gargoyleRig.head.rotation.x = -0.22 * env;
          }
        } else {
          this.gargoyleRig.head.rotation.x = THREE.MathUtils.damp(this.gargoyleRig.head.rotation.x, 0, 10, dt);
        }
        this.gargoyleRig.body.rotation.x = THREE.MathUtils.damp(this.gargoyleRig.body.rotation.x, bodyPitch, 14, dt);
        this.gargoyleRig.body.rotation.z = THREE.MathUtils.damp(this.gargoyleRig.body.rotation.z, bodyRoll, 14, dt);

        // Keep sticky-moss snare ring visible under primary gargoyle while held
        if (this.snareRings) {
          const sr = this.snareRings[0];
          const stuckNow =
            !primaryInTopCage &&
            !this.state.primaryCaught &&
            this.state.stunnedTurns > 0 &&
            this.level.tiles[this.state.gargoyle.z][this.state.gargoyle.x] === 'stickyMoss';
          sr.visible = stuckNow;
          if (stuckNow) {
            sr.position.set(this.gargoyleRig.group.position.x, 0.085, this.gargoyleRig.group.position.z);
            const sp = 1 + Math.sin(this.elapsed * 6.5) * 0.09;
            sr.scale.set(sp, sp, 1);
          }
        }

        // Keep top-cage gargoyle visible inside the upper iron bars; scale down slightly to fit snugly
        const targetSc = (primaryInTopCage ? 0.72 : 1.0) * scaleMul;
        this.gargoyleRig.group.scale.setScalar(
          THREE.MathUtils.damp(this.gargoyleRig.group.scale.x, targetSc, 10, dt)
        );
      }

      // Secondary Gargoyle animation (on multi-gargoyle levels!)
      if (this.secondGargoyleRig && this.state.extraGargoyles && this.state.extraGargoyles[0]) {
        const ex = this.state.extraGargoyles[0];
        const secondaryInTopCage = this.upperCageOccupant === 1;
        if (secondaryInTopCage) {
          const upperPos = this.gridToWorld(S, this.level.trap, this.trapRig?.upperSeatY ?? 1.32);
          this.secondGargoyleHopProgress = 1;
          this.secondGargoyleRig.group.position.x = THREE.MathUtils.damp(
            this.secondGargoyleRig.group.position.x,
            upperPos.x,
            7,
            dt
          );
          this.secondGargoyleRig.group.position.y = THREE.MathUtils.damp(
            this.secondGargoyleRig.group.position.y,
            upperPos.y,
            6.5,
            dt
          );
          this.secondGargoyleRig.group.position.z = THREE.MathUtils.damp(
            this.secondGargoyleRig.group.position.z,
            upperPos.z,
            7,
            dt
          );
          this.secondGargoyleRig.chevron.visible = false;
        } else if (this.secondGargoyleHopProgress < 1 && this.secondGargoyleHopPath.length >= 2) {
          this.secondGargoyleHopProgress = Math.min(1, this.secondGargoyleHopProgress + dt * 3.8);
          const segCount = this.secondGargoyleHopPath.length - 1;
          const scaled = this.secondGargoyleHopProgress * segCount;
          const idx = Math.min(segCount - 1, Math.floor(scaled));
          const localT = scaled - idx;
          this.secondGargoyleVisualPos.lerpVectors(
            this.secondGargoyleHopPath[idx],
            this.secondGargoyleHopPath[idx + 1],
            localT
          );
          this.secondGargoyleRig.group.position.set(
            this.secondGargoyleVisualPos.x,
            Math.sin(localT * Math.PI) * (this.secondGargoyleHopIsSpring ? 1.48 : 0.55),
            this.secondGargoyleVisualPos.z
          );
          if (this.secondGargoyleHopProgress >= 1) {
            this.secondGargoyleSquash = this.secondGargoyleHopIsSpring ? 0.7 : 0.82;
            this.secondGargoyleHopIsSpring = false;
          }
        } else {
          const t2 = this.gridToWorld(S, ex.pos, 0);
          this.secondGargoyleRig.group.position.x = THREE.MathUtils.damp(
            this.secondGargoyleRig.group.position.x,
            t2.x,
            14,
            dt
          );
          this.secondGargoyleRig.group.position.z = THREE.MathUtils.damp(
            this.secondGargoyleRig.group.position.z,
            t2.z,
            14,
            dt
          );
          this.secondGargoyleRig.group.position.y = THREE.MathUtils.damp(
            this.secondGargoyleRig.group.position.y,
            0,
            14,
            dt
          );
        }
        this.secondGargoyleRig.group.rotation.y = THREE.MathUtils.damp(
          this.secondGargoyleRig.group.rotation.y,
          dirToYaw(ex.facing),
          10,
          dt
        );
        const nd2 = predictGargoyleNextDir(this.level, this.state, 1);
        this.secondGargoyleRig.chevron.visible =
          !this.previewAfter &&
          !secondaryInTopCage &&
          !this.isTitleMode &&
          this.state.status === 'playing' &&
          !ex.caught &&
          nd2 !== null;
        if (nd2 !== null) {
          this.secondGargoyleRig.chevron.position.set(
            this.secondGargoyleRig.group.position.x,
            0,
            this.secondGargoyleRig.group.position.z
          );
          this.secondGargoyleRig.chevron.rotation.y = dirToYaw(nd2);
        }
        this.secondGargoyleSquash = THREE.MathUtils.damp(this.secondGargoyleSquash, 1, 11, dt);
        const b2 = 1 + Math.sin(this.elapsed * 2.7 + 1.2) * 0.028;
        this.secondGargoyleRig.body.scale.set(
          1 / Math.sqrt(this.secondGargoyleSquash),
          this.secondGargoyleSquash * b2,
          1 / Math.sqrt(this.secondGargoyleSquash)
        );
        const sTrapped = secondaryInTopCage || (this.state.status === 'won' && ex.caught);
        const sFlap =
          this.secondGargoyleHopProgress < 1
            ? Math.sin(this.elapsed * 24) * 0.5
            : sTrapped
              ? Math.sin(this.elapsed * 15 + 0.8) * 0.24
              : Math.sin(this.elapsed * 2.1) * 0.07;
        this.secondGargoyleRig.wingL.rotation.z = -0.25 - sFlap;
        this.secondGargoyleRig.wingR.rotation.z = 0.25 + sFlap;
        this.secondGargoyleRig.head.rotation.y = sTrapped
          ? Math.sin(this.elapsed * 8.2 + 1) * 0.36
          : Math.sin(this.elapsed * 1.6 + 0.5) * 0.14;
        // Expressive tile-effect animations on secondary gargoyle
        const fx1 = this.gargoyleFx[1];
        let sPitch = 0;
        let sRoll = 0;
        let sScaleMul = 1;
        if (fx1.timer > 0) {
          const k = fx1.timer / fx1.duration;
          const env = Math.sin(k * Math.PI);
          if (fx1.kind === 'moss') {
            sPitch = 0.28 * env;
            sRoll = Math.sin(this.elapsed * 22) * 0.14 * env;
          } else if (fx1.kind === 'sticky') {
            sPitch = 0.18 * env;
            sRoll = Math.sin(this.elapsed * 34) * 0.14 * k;
            sScaleMul = 1 - 0.1 * env;
          } else if (fx1.kind === 'wind') {
            sPitch = -0.32 * env;
            sRoll = Math.sin(this.elapsed * 28) * 0.12 * env;
          } else if (fx1.kind === 'decoy') {
            sPitch = -0.38 * env;
            sRoll = Math.sin(this.elapsed * 24) * 0.24 * k;
            this.secondGargoyleRig.group.position.y += Math.sin(k * Math.PI) * 0.22;
          } else if (fx1.kind === 'spring') {
            sPitch = Math.sin(k * Math.PI * 2) * 0.34;
          } else if (fx1.kind === 'portal') {
            sScaleMul = 0.55 + Math.abs(k - 0.5) * 0.9;
          } else if (fx1.kind === 'crack') {
            sRoll = Math.sin(this.elapsed * 28) * 0.2 * env;
          } else if (fx1.kind === 'lure') {
            this.secondGargoyleRig.head.rotation.x = -0.22 * env;
          }
        } else {
          this.secondGargoyleRig.head.rotation.x = THREE.MathUtils.damp(this.secondGargoyleRig.head.rotation.x, 0, 10, dt);
        }
        this.secondGargoyleRig.body.rotation.x = THREE.MathUtils.damp(this.secondGargoyleRig.body.rotation.x, sPitch, 14, dt);
        this.secondGargoyleRig.body.rotation.z = THREE.MathUtils.damp(this.secondGargoyleRig.body.rotation.z, sRoll, 14, dt);

        if (this.snareRings) {
          const sr = this.snareRings[1];
          const stuckNow =
            !secondaryInTopCage &&
            !ex.caught &&
            ex.stunnedTurns > 0 &&
            this.level.tiles[ex.pos.z][ex.pos.x] === 'stickyMoss';
          sr.visible = stuckNow;
          if (stuckNow) {
            sr.position.set(this.secondGargoyleRig.group.position.x, 0.085, this.secondGargoyleRig.group.position.z);
            const sp = 1 + Math.sin(this.elapsed * 6.5 + 1.1) * 0.09;
            sr.scale.set(sp, sp, 1);
          }
        }

        const sSc = (secondaryInTopCage ? 0.72 : 1.0) * sScaleMul;
        this.secondGargoyleRig.group.scale.setScalar(
          THREE.MathUtils.damp(this.secondGargoyleRig.group.scale.x, sSc, 10, dt)
        );
      }
    }

    // 3b. Animate atmosphere: falling rain, drifting dust motes, and rising crackling embers
    if (this.rainLines && this.rainActive && this.rainSeeds) {
      const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const count = arr.length / 6;
      for (let i = 0; i < count; i++) {
        this.rainSeeds[i * 3 + 1] -= dt * 13.5;
        if (this.rainSeeds[i * 3 + 1] < -1.0) {
          this.rainSeeds[i * 3 + 1] = 10.5 + Math.random() * 2.5;
        }
        const rx = this.rainSeeds[i * 3];
        const ry = this.rainSeeds[i * 3 + 1];
        const rz = this.rainSeeds[i * 3 + 2];
        arr[i * 6] = rx;
        arr[i * 6 + 1] = ry;
        arr[i * 6 + 2] = rz;
        arr[i * 6 + 3] = rx - 0.12;
        arr[i * 6 + 4] = ry - 0.62;
        arr[i * 6 + 5] = rz + 0.08;
      }
      posAttr.needsUpdate = true;
    }

    if (this.dustPoints && this.dustPhases) {
      const dAttr = this.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = dAttr.array as Float32Array;
      const count = arr.length / 3;
      for (let i = 0; i < count; i++) {
        const ph = this.dustPhases[i * 2];
        const spd = this.dustPhases[i * 2 + 1];
        arr[i * 3] += Math.sin(this.elapsed * 0.45 * spd + ph) * dt * 0.16;
        arr[i * 3 + 1] += Math.cos(this.elapsed * 0.35 * spd + ph) * dt * 0.08;
        arr[i * 3 + 2] += Math.cos(this.elapsed * 0.4 * spd + ph * 1.3) * dt * 0.14;
      }
      dAttr.needsUpdate = true;
    }

    if (this.emberPoints && this.emberLife && this.emberCornerIdx && this.emberCorners.length === 4) {
      const eAttr = this.emberPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = eAttr.array as Float32Array;
      const count = arr.length / 3;
      for (let i = 0; i < count; i++) {
        this.emberLife[i] += dt * (0.42 + (i % 5) * 0.09);
        if (this.emberLife[i] >= 1) this.emberLife[i] -= 1;
        const t = this.emberLife[i];
        const c = this.emberCorners[this.emberCornerIdx[i]];
        arr[i * 3] = c.x + Math.sin(this.elapsed * 3.1 + i * 2.1) * (0.14 + t * 0.36);
        arr[i * 3 + 1] = c.y + t * 2.8;
        arr[i * 3 + 2] = c.z + Math.cos(this.elapsed * 2.7 + i * 1.7) * (0.14 + t * 0.32);
      }
      eAttr.needsUpdate = true;
    }

    if (this.mistPoints && this.mistPhases) {
      const mAttr = this.mistPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = mAttr.array as Float32Array;
      const count = arr.length / 3;
      for (let i = 0; i < count; i++) {
        this.mistPhases[i * 2] += dt * (0.045 + (i % 3) * 0.015);
        const ang = this.mistPhases[i * 2];
        const rad = this.mistPhases[i * 2 + 1];
        arr[i * 3] = Math.cos(ang) * rad;
        arr[i * 3 + 2] = Math.sin(ang) * rad;
      }
      mAttr.needsUpdate = true;
    }

    // Subtle distant thunder flashes on rainy active levels
    if (this.rainActive && !this.isTitleMode) {
      if (this.elapsed >= this.nextThunderAt) {
        this.thunderFlash = 0.85;
        this.nextThunderAt = this.elapsed + 14 + Math.random() * 9;
        this.audio.playThunder();
      }
    }
    if (this.thunderFlash > 0.005) {
      this.thunderFlash = Math.max(0, this.thunderFlash - dt * 1.9);
      const pulse = this.thunderFlash > 0.62 ? 1.0 : this.thunderFlash * 0.72;
      this.hemiLight.intensity = 0.68 + pulse * 0.78;
    } else {
      this.hemiLight.intensity = 0.68;
    }

    // 4. Pooled particle ring buffer update
    let anyActive = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        anyActive = true;
        continue;
      }
      anyActive = true;
      p.vel.y -= 5.8 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const t = 1 - p.life / p.maxLife;
      const sc = p.scale * t;
      _euler.set(p.life * p.rotSpeed, p.life * p.rotSpeed * 0.8, 0);
      _quat.setFromEuler(_euler);
      _scale.set(sc, sc, sc);
      _mat4.compose(p.pos, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    if (anyActive) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown, true);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerCancel);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    this.controls.dispose();
    this.gargoyleRig?.dispose();
    this.secondGargoyleRig?.dispose();
    this.ambientDotTex?.dispose();
    this.rainLines?.geometry.dispose();
    (this.rainLines?.material as THREE.Material | undefined)?.dispose();
    this.dustPoints?.geometry.dispose();
    (this.dustPoints?.material as THREE.Material | undefined)?.dispose();
    this.emberPoints?.geometry.dispose();
    (this.emberPoints?.material as THREE.Material | undefined)?.dispose();
    this.mistPoints?.geometry.dispose();
    (this.mistPoints?.material as THREE.Material | undefined)?.dispose();
    this.clearPreviewObjects();
    for (const r of this.effectRings) {
      r.mesh.geometry.dispose();
      (r.mesh.material as THREE.Material).dispose();
    }
    this.effectRings = [];
    if (this.snareRings) {
      for (const sr of this.snareRings) {
        sr.geometry.dispose();
        (sr.material as THREE.Material).dispose();
      }
      this.snareRings = null;
    }
    this.mats.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
