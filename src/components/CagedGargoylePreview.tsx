import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildGargoyleRig, buildGothicCage, createStoneMaterials } from '../game/models';
import { createStoneTextures } from '../game/textures';
import { GARGOYLE_META, type GargoyleArchetype } from '../game/types';

interface CagedGargoylePreviewProps {
  archetype: GargoyleArchetype;
  secondArchetype?: GargoyleArchetype;
}

export function CagedGargoylePreview({ archetype, secondArchetype }: CagedGargoylePreviewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const isTwin = Boolean(secondArchetype);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software|mesa offscreen/i.test(rendererStr);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const width = Math.max(container.clientWidth, 240);
    const height = Math.max(container.clientHeight, 180);
    renderer.setSize(width, height, false);

    const scene = new THREE.Scene();

    // Subtle procedural environment reflection for forged iron cage bars & bronze trim
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.28;

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 24);
    if (secondArchetype) {
      camera.position.set(0.35, 1.18, 4.15);
      camera.lookAt(0, 0.5, 0);
    } else {
      camera.position.set(0.65, 1.08, 3.15);
      camera.lookAt(0, 0.56, 0);
    }

    // Dramatic warm lantern key + cool slate rim + archetype-tinted underglow
    const meta = GARGOYLE_META[archetype];
    const hemi = new THREE.HemisphereLight(0xaab8d2, 0x262930, 0.68);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffdca8, 2.25);
    key.position.set(2.4, 3.8, 2.6);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x88a8dc, 1.45);
    rim.position.set(-2.6, 2.2, -2.0);
    scene.add(rim);

    const ember = new THREE.PointLight(meta.eyeHex, 0.7, 4.5, 1.9);
    ember.position.set(secondArchetype ? -0.78 : 0, 0.25, 0.75);
    scene.add(ember);

    const secondEmber = secondArchetype
      ? new THREE.PointLight(GARGOYLE_META[secondArchetype].eyeHex, 0.68, 4.5, 1.9)
      : null;
    if (secondEmber) {
      secondEmber.position.set(0.78, 0.25, 0.75);
      scene.add(secondEmber);
    }

    const tex = createStoneTextures(renderer, isSoftwareGl ? 256 : 512);
    const mats = createStoneMaterials(tex);

    type CageEntry = {
      pivot: THREE.Group;
      gargoyle: ReturnType<typeof buildGargoyleRig>;
      ember: THREE.PointLight;
      phaseOffset: number;
      baseYaw: number;
    };

    const entries: CageEntry[] = [];

    const spawnCage = (arch: GargoyleArchetype, x: number, scale: number, phaseOffset: number, baseYaw: number, light: THREE.PointLight) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0, 0);
      pivot.scale.setScalar(scale);
      scene.add(pivot);

      const cage = buildGothicCage(mats);
      pivot.add(cage);

      const gargoyle = buildGargoyleRig(arch, mats, tex);
      gargoyle.chevron.visible = false;
      gargoyle.group.scale.setScalar(0.88);
      gargoyle.group.position.set(0, 0.01, 0);
      pivot.add(gargoyle.group);

      entries.push({ pivot, gargoyle, ember: light, phaseOffset, baseYaw });
    };

    if (secondArchetype && secondEmber) {
      spawnCage(archetype, -0.78, 0.88, 0, 0.14, ember);
      spawnCage(secondArchetype, 0.78, 0.88, 1.35, -0.14, secondEmber);
    } else {
      spawnCage(archetype, 0, 1.0, 0, 0, ember);
    }

    let rafId = 0;
    let alive = true;
    let elapsed = 0;
    let last = performance.now();
    let softwareTimer = 0;

    const resizeObserver = new ResizeObserver(() => {
      if (!alive) return;
      const w = Math.max(container.clientWidth, 120);
      const h = Math.max(container.clientHeight, 120);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    const renderFrame = (dt: number) => {
      elapsed += dt;

      for (const entry of entries) {
        const t = elapsed + entry.phaseOffset;
        const { pivot, gargoyle } = entry;

        // Gentle turntable sway so player sees the 3D stone relief & cage depth
        pivot.rotation.y = entry.baseYaw + Math.sin(t * 0.42) * 0.34;

        // Periodic agitated lunge/rattle against the bars every ~2.8s
        const cycle = t % 2.8;
        let rattle = 0;
        let lunge = 0;
        if (cycle > 1.75 && cycle < 2.25) {
          const u = (cycle - 1.75) / 0.5;
          const env = Math.sin(u * Math.PI);
          rattle = Math.sin(u * Math.PI * 10) * env;
          lunge = env;
        }

        // Cage shudders subtly when the gargoyle bumps the bars
        pivot.rotation.z = rattle * 0.045;
        pivot.rotation.x = Math.abs(rattle) * 0.02;

        // Gargoyle nervously paces, breathes, turns its head, twitches wings, and lashes tail
        const paceX = Math.sin(t * 1.15) * 0.08;
        const paceZ = Math.cos(t * 1.15) * 0.04 + lunge * 0.09;
        gargoyle.group.position.x = paceX + rattle * 0.025;
        gargoyle.group.position.z = paceZ;
        gargoyle.group.position.y = 0.01 + Math.abs(Math.sin(t * 2.3)) * 0.025 + lunge * 0.06;
        gargoyle.group.rotation.y = Math.sin(t * 0.95) * 0.48 + rattle * 0.12;

        gargoyle.body.position.y = Math.sin(t * 3.1) * 0.018;
        gargoyle.body.rotation.x = 0.05 + lunge * 0.22;

        gargoyle.head.rotation.y = Math.sin(t * 1.85) * 0.38;
        gargoyle.head.rotation.x = Math.sin(t * 1.3) * 0.1 - lunge * 0.12;

        const flap = Math.sin(t * 4.4) * 0.12 + lunge * 0.36;
        gargoyle.wingL.rotation.z = -0.22 - flap;
        gargoyle.wingR.rotation.z = 0.22 + flap;

        gargoyle.tail.rotation.y = Math.sin(t * 3.6) * 0.32;

        // Glowing eyes flare bright during lunge
        const eyeGlow = 1.9 + Math.sin(t * 4.0) * 0.45 + lunge * 1.1;
        for (const eye of gargoyle.eyes) {
          const mat = eye.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = eyeGlow;
        }

        entry.ember.intensity = 0.62 + lunge * 0.65 + Math.sin(t * 3.5) * 0.12;
      }

      renderer.render(scene, camera);
    };

    const scheduleNext = () => {
      if (!alive) return;
      if (isSoftwareGl) {
        softwareTimer = window.setTimeout(() => {
          rafId = requestAnimationFrame(loop);
        }, 48);
      } else {
        rafId = requestAnimationFrame(loop);
      }
    };

    const loop = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      renderFrame(dt);
      scheduleNext();
    };

    // Draw first frame immediately so modal opens with crisp content
    renderFrame(0.016);
    scheduleNext();

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      if (softwareTimer) window.clearTimeout(softwareTimer);
      resizeObserver.disconnect();
      for (const entry of entries) {
        entry.gargoyle.dispose();
      }
      mats.dispose();
      tex.dispose();
      envTex.dispose();
      pmrem.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
      renderer.dispose();
    };
  }, [archetype, secondArchetype]);

  const caption = secondArchetype
    ? `${GARGOYLE_META[archetype].label} & ${GARGOYLE_META[secondArchetype].label} · Trapped`
    : `${GARGOYLE_META[archetype].label} · Trapped`;

  return (
    <div
      className="relative mx-auto mt-3 h-44 w-full overflow-hidden rounded-md border border-[#c4baa8]/20 bg-[#12161d] sm:h-48"
      aria-label={
        isTwin
          ? `Captured ${GARGOYLE_META[archetype].label} and ${GARGOYLE_META[secondArchetype!].label} moving inside iron cages`
          : `Captured ${GARGOYLE_META[archetype].label} moving inside an iron cage`
      }
    >
      <div ref={hostRef} className="h-full w-full" />
      <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#0e1116]/80 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#e6be72]">
        {caption}
      </span>
    </div>
  );
}
