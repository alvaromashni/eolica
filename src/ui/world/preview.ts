import './preview.css';
import { Vector3 } from 'three';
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

function getShot(): ShotName {
  const raw = new URLSearchParams(window.location.search).get('shot');
  return raw && raw in SHOTS ? raw as ShotName : 'fachada';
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
      // Mantém o aventureiro no primeiro plano do shot de fachada para a
      // conferência explícita de escala (1,58 m contra a porta de 2,2 m).
      scene.moveNpc(walkingA, { x: 3.1, z: 2.9 }, Math.PI, true);
    } else {
      scene.moveNpc(walkingA, { x: aX, z: 3.0 }, Math.PI / 2, true);
    }
    scene.moveNpc(walkingB, { x: bX, z: 6.8 }, -Math.PI / 2, true);

    if (shot.counterCustomer) {
      scene.moveNpc(entering, { x: 4.0, z: -1.55 }, 0, false);
    } else if (shot.label.startsWith('interior')) {
      // Mantém a vista a partir da porta limpa; o cliente ainda está na
      // calçada, pronto para atravessar quando a câmera se move.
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
        </div>
      </div>
      <p class="world-preview__help">WASD + mouse · clique para capturar · shot=<span data-role="world-shot-param"></span></p>
      <div class="world-preview__crosshair" aria-hidden="true"></div>
    </section>
  `;

  const canvas = root.querySelector('canvas');
  const shotName = getShot();
  const shot = SHOTS[shotName];
  if (!canvas || !shot) throw new Error('Canvas da prévia 3D não encontrado.');
  const scene = await createWorldScene(canvas);
  const shotLabel = root.querySelector<HTMLElement>('[data-role="world-shot"]');
  const shotParam = root.querySelector<HTMLElement>('[data-role="world-shot-param"]');
  if (shotLabel) shotLabel.textContent = shot.label;
  if (shotParam) shotParam.textContent = shotName;

  const initialPosition = new Vector3(...shot.position);
  const initialTarget = new Vector3(...shot.target);
  const initialAngles = anglesForLook(initialPosition, initialTarget);
  let cameraPosition = initialPosition.clone();
  let yaw = initialAngles.yaw;
  let pitch = initialAngles.pitch;
  const keys = new Set<string>();
  const loopNpcs = createNpcLoop(scene, shot);
  const itemIds = [
    'pocao_menor',
    'amuleto_de_osso',
    'espada_flamejante_item',
    'calice_da_cripta',
    'coroa_do_rei_ossudo',
  ];
  itemIds.forEach((itemId, index) => scene.setShelfItem(index, itemId));
  scene.setDoorOpen(shot.doorOpen);
  scene.setCamera(cameraPosition, yaw, pitch);
  scene.resize(window.innerWidth, window.innerHeight);

  const keyDown = (event: KeyboardEvent): void => {
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight'].includes(event.code)) {
      event.preventDefault();
      keys.add(event.code);
    }
  };
  const keyUp = (event: KeyboardEvent): void => {
    keys.delete(event.code);
  };
  const pointerMove = (event: MouseEvent): void => {
    if (document.pointerLockElement !== canvas) return;
    yaw -= event.movementX * 0.0022;
    pitch -= event.movementY * 0.0022;
    pitch = Math.max(-1.45, Math.min(1.45, pitch));
  };
  const resize = (): void => scene.resize(window.innerWidth, window.innerHeight);
  const capturePointer = (): void => {
    void canvas.requestPointerLock?.();
  };
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', pointerMove);
  canvas.addEventListener('click', capturePointer);

  let lastTime = performance.now();
  let animationFrame = 0;
  const statsElements = {
    fps: root.querySelector<HTMLElement>('[data-stat="fps"]'),
    calls: root.querySelector<HTMLElement>('[data-stat="calls"]'),
    triangles: root.querySelector<HTMLElement>('[data-stat="triangles"]'),
  };
  const updatePreview = (time: number): void => {
    const delta = Math.min(0.05, Math.max(0.001, (time - lastTime) / 1000));
    lastTime = time;
    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 4.2 : 2.2;
    const forward = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    if (keys.has('KeyW')) cameraPosition.addScaledVector(forward, speed * delta);
    if (keys.has('KeyS')) cameraPosition.addScaledVector(forward, -speed * delta);
    if (keys.has('KeyA')) cameraPosition.addScaledVector(right, -speed * delta);
    if (keys.has('KeyD')) cameraPosition.addScaledVector(right, speed * delta);
    if (shotName !== 'planta') cameraPosition.y = 1.6;
    scene.setCamera(cameraPosition, yaw, pitch);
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
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
    window.removeEventListener('resize', resize);
    window.removeEventListener('mousemove', pointerMove);
    canvas.removeEventListener('click', capturePointer);
    scene.dispose();
  };
  window.addEventListener('pagehide', teardown, { once: true });
}
