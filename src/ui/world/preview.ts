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
import { controlsConfig, customers, npcsConfig, worldConfig } from '../../data';
import { createDoorsState, getClosedDoorBlockers, stepDoors } from '../../engine/doors';
import type { DoorRequest, DoorState } from '../../engine/doors';
import { createFpState, getCameraPose, isPositionValid, stepFp } from '../../engine/firstPerson';
import type { FpState } from '../../engine/firstPerson';
import {
  createTownNpcs,
  getNpcCollisionCircles,
  getNpcOccupants,
  npcInteractables,
  stepTownNpcs,
} from '../../engine/townNpcs';
import type { TownNpcsState } from '../../engine/townNpcs';
import type { WorldConfig, WorldRect } from '../../engine/types';
import { createCombinedInput } from '../controls/input';
import { createKeyboardMouseInput } from '../controls/keyboard-mouse';
import { createTouchInput } from '../controls/touch';
import { createWorldScene } from './scene';
import type { NpcHandle } from './scene';

type ShotName = 'fachada' | 'interior' | 'balcao' | 'avenida' | 'planta' | 'portao' | 'ferreiro' | 'torre' | 'vitrine' | 'personagens';

interface Shot {
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  doorOpen: boolean;
  counterCustomer: boolean;
  npcs: boolean;
}

const SHOTS: Record<ShotName, Shot> = {
  personagens: { label: 'personagens · luz da vila', position: [3, 1.6, 7], target: [3, 1.05, 2.5], doorOpen: false, counterCustomer: false, npcs: false },
  portao: { label: 'muralha e dungeon', position: [10, 1.6, 5.5], target: [16.1, 2.2, 5.5], doorOpen: false, counterCustomer: false, npcs: false },
  ferreiro: { label: 'oficina do ferreiro', position: [3.5, 1.6, 5.3], target: [5.5, 1.8, 9.4], doorOpen: false, counterCustomer: false, npcs: false },
  torre: { label: 'torre do mago', position: [5.6, 2.2, 5.5], target: [8.5, 3.8, -1.4], doorOpen: false, counterCustomer: false, npcs: false },
  vitrine: { label: 'vitrine e materiais', position: [1.28, 1.5, 2.25], target: [1.28, 1.45, -0.05], doorOpen: false, counterCustomer: false, npcs: false },
  fachada: {
    label: 'fachada · avenida',
    position: [-1.35, 2.6, 7.3],
    target: [2.5, 2.9, -0.5],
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
    position: [2.2, 1.6, 4.6],
    target: [16, 2.0, 5.5],
    doorOpen: false,
    counterCustomer: false,
    npcs: true,
  },
  planta: {
    label: 'planta · conferência de volumes',
    position: [4, 20, 21],
    target: [1.5, 0, 2.8],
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

  const scene = await createWorldScene(canvas, { fieldOfView: explicitShot === 'fachada' ? 60 : explicitShot === 'vitrine' ? 48 : 70 });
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

  const customerIds = customers.map((c) => c.id);
  let doorsState: DoorState[] = createDoorsState(worldConfig);
  if (explicitShot && shot.doorOpen) {
    doorsState = doorsState.map((d) => ({ ...d, open: true, progress: 1 }));
  }
  let npcsState: TownNpcsState = shot.npcs
    ? createTownNpcs(101, worldConfig, npcsConfig, customerIds)
    : { rngState: 1, nextUid: 1, spawnTimer: 0, npcs: [] };
  const npcHandles = new Map<string, NpcHandle>();
  const syncNpcsToScene = (): void => {
    const active = new Set<string>();
    for (const npc of npcsState.npcs) {
      active.add(npc.uid);
      let handle = npcHandles.get(npc.uid);
      if (!handle) {
        handle = scene.spawnNpc(npc.customerId);
        npcHandles.set(npc.uid, handle);
      }
      scene.moveNpc(handle, npc.position, npc.heading, npc.walking);
    }
    for (const [uid, handle] of npcHandles.entries()) {
      if (!active.has(uid)) {
        scene.removeNpc(handle);
        npcHandles.delete(uid);
      }
    }
  };
  syncNpcsToScene();
  if (explicitShot === 'personagens') {
    ['mago', 'nobre', 'aventureiro', 'colecionador'].forEach((id, index) => {
      const handle = scene.spawnNpc(id);
      scene.moveNpc(handle, { x: 1.2 + index * 1.2, z: 2.5 }, 0, false);
    });
  }

  const itemIds = [
    'pocao_menor',
    'amuleto_de_osso',
    'espada_flamejante_item',
    'calice_da_cripta',
    'coroa_do_rei_ossudo',
  ];
  itemIds.forEach((itemId, index) => scene.setShelfItem(index, itemId));
  scene.setDoorOpen(doorsState[0]?.open ?? false);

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
      const playerCircle = {
        x: fpState.position.x,
        z: fpState.position.z,
        radius: controlsConfig.playerRadius,
      };
      const npcStep = shot.npcs
        ? stepTownNpcs(npcsState, delta, playerCircle, doorsState, worldConfig, npcsConfig, customerIds)
        : { state: npcsState, events: [], doorRequests: [] };
      npcsState = npcStep.state;

      const doorRequests: DoorRequest[] = [...npcStep.doorRequests];
      const frameInput = input.read();
      const step = stepFp(
        fpState,
        frameInput,
        delta,
        worldConfig,
        controlsConfig,
        npcInteractables(npcsState, npcsConfig),
        {
          rects: getClosedDoorBlockers(doorsState, worldConfig),
          circles: getNpcCollisionCircles(npcsState, npcsConfig),
        },
      );
      fpState = step.state;

      if (step.interacted?.kind === 'door') {
        doorRequests.push({ doorId: step.interacted.id, action: 'toggle' });
      }

      const occupants = [
        { x: fpState.position.x, z: fpState.position.z, radius: controlsConfig.playerRadius },
        ...getNpcOccupants(npcsState, npcsConfig),
      ];
      doorsState = stepDoors(doorsState, delta, doorRequests, occupants, worldConfig);
      scene.setDoorOpen(doorsState[0]?.open ?? false);
      syncNpcsToScene();

      const pose = getCameraPose(fpState, controlsConfig);
      scene.setCamera(explicitShot ? { ...pose.position, y: shot.position[1] } : pose.position, pose.yaw, pose.pitch);
      debugOverlay?.render(pose.position, pose.yaw, pose.pitch);

      const picked = scene.pick();
      if (statsElements.target) {
        statsElements.target.textContent = `mira: ${step.target ? step.target.id : '—'}`;
      }
      if (statsElements.pick) {
        statsElements.pick.textContent = `cena: ${picked ? picked.id : '—'}`;
      }
    }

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
