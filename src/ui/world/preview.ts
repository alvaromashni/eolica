import './preview.css';
import {
  BoxGeometry,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { controlsConfig, worldConfig } from '../../data';
import { createFpState, getCameraPose, isPositionValid, stepFp } from '../../engine/firstPerson';
import type { FpState } from '../../engine/firstPerson';
import type { WorldConfig, WorldRect } from '../../engine/types';
import { createCombinedInput } from '../controls/input';
import { createKeyboardMouseInput } from '../controls/keyboard-mouse';
import { createTouchInput } from '../controls/touch';
import { createWorldScene, WorldScene } from './scene';

type ShotName = 'fachada' | 'interior' | 'balcao' | 'avenida' | 'planta';

interface Shot {
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  doorOpen: boolean;
  counterCustomer: boolean;
  npcs: boolean;
}

const SHOTS: Record<ShotName, Shot> = {
  fachada: {
    label: 'fachada · avenida',
    position: [3, 1.72, 8.9],
    target: [3, 1.52, -0.1],
    doorOpen: false,
    counterCustomer: false,
    npcs: true,
  },
  interior: {
    label: 'interior · porta',
    position: [3, 1.56, -0.22],
    target: [3.75, 1.42, -2.75],
    doorOpen: true,
    counterCustomer: false,
    npcs: true,
  },
  balcao: {
    label: 'balcão · cliente',
    position: [2.35, 1.56, -0.78],
    target: [4.55, 1.26, -2.25],
    doorOpen: true,
    counterCustomer: true,
    npcs: true,
  },
  avenida: {
    label: 'avenida · vizinhança',
    position: [14.5, 2.35, 7.3],
    target: [-5.5, 1.55, 8.4],
    doorOpen: false,
    counterCustomer: false,
    npcs: true,
  },
  planta: {
    label: 'planta · conferência de volumes',
    position: [6, 12.5, 5],
    target: [2, 0, -1],
    doorOpen: false,
    counterCustomer: false,
    npcs: false,
  },
};

function getExplicitShot(): ShotName | null {
  const raw = new URLSearchParams(window.location.search).get('shot');
  return raw && raw in SHOTS ? (raw as ShotName) : null;
}

function isCollisionDebugEnabled(): boolean {
  return new URLSearchParams(window.location.search).get('debug') === 'colisao';
}

function anglesForLook(position: Vector3, target: Vector3): { yaw: number; pitch: number } {
  const direction = target.clone().sub(position);
  const horizontal = Math.hypot(direction.x, direction.z);
  return {
    yaw: Math.atan2(-direction.x, -direction.z),
    pitch: Math.atan2(direction.y, horizontal),
  };
}

function formatMetric(value: number): string {
  return Number.isFinite(value) ? String(Math.max(0, Math.round(value))) : '0';
}

interface CollisionDebugOverlay {
  render(pos: { x: number; y: number; z: number }, yaw: number, pitch: number): void;
  resize(w: number, h: number): void;
  dispose(): void;
}

function createCollisionDebugOverlay(
  container: HTMLElement,
  world: WorldConfig,
): CollisionDebugOverlay {
  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.dataset.debug = 'colisao';
  overlayCanvas.style.position = 'fixed';
  overlayCanvas.style.inset = '0';
  overlayCanvas.style.width = '100%';
  overlayCanvas.style.height = '100%';
  overlayCanvas.style.pointerEvents = 'none';
  overlayCanvas.style.zIndex = '5';
  container.append(overlayCanvas);

  const debugScene = new Scene();
  const debugCamera = new PerspectiveCamera(70, window.innerWidth / Math.max(1, window.innerHeight), 0.05, 70);
  debugCamera.rotation.order = 'YXZ';

  const debugRenderer = new WebGLRenderer({ canvas: overlayCanvas, alpha: true, antialias: false });
  debugRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  debugRenderer.setClearColor(0x000000, 0);

  const walkableMat = new LineBasicMaterial({ color: 0x44cc66 });
  const blockerMat = new LineBasicMaterial({ color: 0xff4444 });
  const interactMat = new LineBasicMaterial({ color: 0xffbb33 });
  const geometries: EdgesGeometry[] = [];

  const addRectWireframe = (rect: WorldRect, height: number, yCenter: number, material: LineBasicMaterial): void => {
    const w = rect.maxX - rect.minX;
    const d = rect.maxZ - rect.minZ;
    const box = new BoxGeometry(w, height, d);
    const edges = new EdgesGeometry(box);
    box.dispose();
    geometries.push(edges);
    const lines = new LineSegments(edges, material);
    lines.position.set((rect.minX + rect.maxX) / 2, yCenter, (rect.minZ + rect.maxZ) / 2);
    debugScene.add(lines);
  };

  for (const rect of world.walkable) {
    addRectWireframe(rect, 0.06, 0.05, walkableMat);
  }
  for (const rect of world.blockers) {
    addRectWireframe(rect, 1.2, 0.6, blockerMat);
  }
  for (const item of world.interactables) {
    const size = item.radius * 0.5;
    const box = new BoxGeometry(size, size, size);
    const edges = new EdgesGeometry(box);
    box.dispose();
    geometries.push(edges);
    const lines = new LineSegments(edges, interactMat);
    lines.position.set(item.position.x, item.position.y, item.position.z);
    debugScene.add(lines);
  }

  const resize = (w: number, h: number): void => {
    const safeW = Math.max(1, w);
    const safeH = Math.max(1, h);
    debugCamera.aspect = safeW / safeH;
    debugCamera.updateProjectionMatrix();
    debugRenderer.setSize(safeW, safeH, false);
  };
  resize(window.innerWidth, window.innerHeight);

  return {
    render(pos, yaw, pitch): void {
      debugCamera.position.set(pos.x, pos.y, pos.z);
      debugCamera.rotation.set(pitch, yaw, 0);
      debugRenderer.render(debugScene, debugCamera);
    },
    resize,
    dispose(): void {
      geometries.forEach((g) => g.dispose());
      walkableMat.dispose();
      blockerMat.dispose();
      interactMat.dispose();
      debugRenderer.dispose();
      overlayCanvas.remove();
    },
  };
}

function createNpcLoop(scene: WorldScene, shot: Shot): () => void {
  if (!shot.npcs) return () => {};

  const walkingA = scene.spawnNpc('aventureiro');
  const walkingB = scene.spawnNpc('nobre');
  const entering = scene.spawnNpc('mago');
  let time = 0;

  return () => {
    time += 1 / 60;
    const phase = time % 14;
    const aX = -12 + (phase / 14) * 26;
    const bX = 14 - (((phase + 5) % 14) / 14) * 26;
    if (shot.label.startsWith('fachada')) {
      scene.moveNpc(walkingA, { x: 3.1, z: 2.9 }, Math.PI, true);
    } else {
      scene.moveNpc(walkingA, { x: aX, z: 3.0 }, Math.PI / 2, true);
    }
    scene.moveNpc(walkingB, { x: bX, z: 6.8 }, -Math.PI / 2, true);

    if (shot.counterCustomer) {
      scene.moveNpc(entering, { x: 4.0, z: -1.55 }, 0, false);
    } else if (shot.label.startsWith('interior')) {
      scene.moveNpc(entering, { x: 4.8, z: 1.1 }, Math.PI, true);
    } else {
      const entryPhase = (phase + 3) % 10;
      const entryZ = entryPhase < 5 ? 1.0 - entryPhase * 0.62 : -2.1 + (entryPhase - 5) * 0.62;
      scene.moveNpc(entering, { x: 3.25, z: entryZ }, Math.PI, true);
    }
  };
}

export async function createWorldPreview(root: HTMLElement): Promise<void> {
  document.body.classList.add('world-preview-body');
  root.innerHTML = `
    <section class="world-preview" aria-label="Prévia da cena 3D da loja">
      <canvas aria-label="Cena 3D da loja"></canvas>
      <div class="world-preview__hud">
        <h1 class="world-preview__title">Loja · cena 3D</h1>
        <p class="world-preview__shot" data-role="world-shot"></p>
        <div class="world-preview__stats" data-role="world-stats" aria-live="polite">
          <span data-stat="fps">FPS —</span>
          <span data-stat="calls">draw —</span>
          <span data-stat="triangles">tris —</span>
          <span data-stat="target">mira: —</span>
          <span data-stat="pick">cena: —</span>
        </div>
      </div>
      <p class="world-preview__help">WASD/Setas + mouse (Shift corre · E/clique interage) · shot=<span data-role="world-shot-param"></span></p>
      <div class="world-preview__crosshair" aria-hidden="true"></div>
    </section>
  `;

  const container = root.querySelector<HTMLElement>('.world-preview');
  const canvas = root.querySelector('canvas');
  const explicitShot = getExplicitShot();
  const shotName: ShotName = explicitShot ?? 'fachada';
  const shot = SHOTS[shotName];
  if (!container || !canvas || !shot) throw new Error('Canvas da prévia 3D não encontrado.');

  const scene = await createWorldScene(canvas);
  const shotLabel = root.querySelector<HTMLElement>('[data-role="world-shot"]');
  const shotParam = root.querySelector<HTMLElement>('[data-role="world-shot-param"]');
  if (shotLabel) shotLabel.textContent = explicitShot ? shot.label : 'primeira pessoa · calçada';
  if (shotParam) shotParam.textContent = explicitShot ?? 'spawn';

  let fpState: FpState = createFpState(worldConfig, controlsConfig);
  const isPlantaShot = explicitShot === 'planta';
  if (explicitShot && !isPlantaShot) {
    const pos = new Vector3(...shot.position);
    const target = new Vector3(...shot.target);
    const angles = anglesForLook(pos, target);
    if (isPositionValid(pos.x, pos.z, worldConfig, controlsConfig.playerRadius)) {
      fpState = {
        ...fpState,
        position: { x: pos.x, z: pos.z },
        yaw: angles.yaw,
        pitch: Math.max(-controlsConfig.maxPitch, Math.min(controlsConfig.maxPitch, angles.pitch)),
      };
    }
  }

  let doorOpen = explicitShot ? shot.doorOpen : true;
  const loopNpcs = createNpcLoop(scene, shot);
  const itemIds = [
    'pocao_menor',
    'amuleto_de_osso',
    'espada_flamejante_item',
    'calice_da_cripta',
    'coroa_do_rei_ossudo',
  ];
  itemIds.forEach((itemId, index) => scene.setShelfItem(index, itemId));
  scene.setDoorOpen(doorOpen);

  const input = createCombinedInput([
    createKeyboardMouseInput(canvas, controlsConfig),
    createTouchInput(container, controlsConfig),
  ]);

  const debugOverlay = isCollisionDebugEnabled()
    ? createCollisionDebugOverlay(container, worldConfig)
    : null;

  const plantaPos = new Vector3(...SHOTS.planta.position);
  const plantaAngles = anglesForLook(plantaPos, new Vector3(...SHOTS.planta.target));

  if (isPlantaShot) {
    scene.setCamera(plantaPos, plantaAngles.yaw, plantaAngles.pitch);
  } else {
    const initialPose = getCameraPose(fpState, controlsConfig);
    scene.setCamera(initialPose.position, initialPose.yaw, initialPose.pitch);
  }
  scene.resize(window.innerWidth, window.innerHeight);

  const resize = (): void => {
    scene.resize(window.innerWidth, window.innerHeight);
    debugOverlay?.resize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', resize);

  let lastTime = performance.now();
  let animationFrame = 0;
  const statsElements = {
    fps: root.querySelector<HTMLElement>('[data-stat="fps"]'),
    calls: root.querySelector<HTMLElement>('[data-stat="calls"]'),
    triangles: root.querySelector<HTMLElement>('[data-stat="triangles"]'),
    target: root.querySelector<HTMLElement>('[data-stat="target"]'),
    pick: root.querySelector<HTMLElement>('[data-stat="pick"]'),
  };

  const updatePreview = (time: number): void => {
    const delta = Math.max(0.001, (time - lastTime) / 1000);
    lastTime = time;

    if (isPlantaShot) {
      scene.setCamera(plantaPos, plantaAngles.yaw, plantaAngles.pitch);
      debugOverlay?.render(plantaPos, plantaAngles.yaw, plantaAngles.pitch);
    } else {
      const frameInput = input.read();
      const step = stepFp(fpState, frameInput, delta, worldConfig, controlsConfig);
      fpState = step.state;

      if (step.interacted?.kind === 'door') {
        doorOpen = !doorOpen;
        scene.setDoorOpen(doorOpen);
      }

      const pose = getCameraPose(fpState, controlsConfig);
      scene.setCamera(pose.position, pose.yaw, pose.pitch);
      debugOverlay?.render(pose.position, pose.yaw, pose.pitch);

      const picked = scene.pick();
      if (statsElements.target) {
        statsElements.target.textContent = `mira: ${step.target ? step.target.id : '—'}`;
      }
      if (statsElements.pick) {
        statsElements.pick.textContent = `cena: ${picked ? picked.id : '—'}`;
      }
    }

    loopNpcs();
    const stats = scene.getStats();
    if (statsElements.fps) statsElements.fps.textContent = `FPS ${formatMetric(stats.fps)}`;
    if (statsElements.calls) statsElements.calls.textContent = `draw ${formatMetric(stats.calls)}`;
    if (statsElements.triangles) statsElements.triangles.textContent = `tris ${formatMetric(stats.triangles)}`;
    animationFrame = requestAnimationFrame(updatePreview);
  };
  animationFrame = requestAnimationFrame(updatePreview);

  const teardown = (): void => {
    cancelAnimationFrame(animationFrame);
    window.removeEventListener('resize', resize);
    input.destroy();
    debugOverlay?.dispose();
    scene.dispose();
  };
  window.addEventListener('pagehide', teardown, { once: true });
}
