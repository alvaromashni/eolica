import { closeCityMenu, openCityMenu } from '../../engine/city';
import type { CityMenu, CityState } from '../../engine/city';
import { createDoorsState, getClosedDoorBlockers, stepDoors } from '../../engine/doors';
import type { DoorRequest, DoorState } from '../../engine/doors';
import { createFpState, getCameraPose, stepFp } from '../../engine/firstPerson';
import type { FpInteractTarget, FpState } from '../../engine/firstPerson';
import type { ProfileState } from '../../engine/profile';
import {
  createTownNpcs,
  getNpcCollisionCircles,
  getNpcOccupants,
  npcInteractables,
  stepTownNpcs,
} from '../../engine/townNpcs';
import type { TownNpcsState } from '../../engine/townNpcs';
import type {
  CityData,
  ControlsConfig,
  Customer,
  NpcsConfig,
  WorldBuilding,
  WorldConfig,
} from '../../engine/types';
import { createCityScreen } from '../city/screen';
import type { CityScreenHandle } from '../city/screen';
import { createFootstepTracker, diffDoorEvents } from '../audio/audio';
import type { AudioController } from '../audio/audio';
import { createCombinedInput } from '../controls/input';
import type { InputSource } from '../controls/input';
import { createKeyboardMouseInput } from '../controls/keyboard-mouse';
import { createTouchInput } from '../controls/touch';
import type { NpcHandle, WorldScene } from './scene';
import { createCameraFeel } from './cameraFeel';
import { createJuice, prefersReducedMotion } from '../juice';
import { computeWaypointView, createWaypointMarker } from '../tutorial/waypoint';
import type { WaypointTarget } from '../tutorial/waypoint';
import { clampLookSensitivity, resolveWorld3dEnabled, scaleControlsSensitivity } from '../settings';
import type { UserSettings } from '../settings';

export interface City3dHubData extends CityData {
  customers: readonly Customer[];
  controlsConfig: ControlsConfig;
  worldConfig: WorldConfig;
  npcsConfig: NpcsConfig;
}

export interface City3dHubOptions {
  seed?: number;
  onStateChange: (state: { profile: ProfileState; city: CityState }) => void;
  onStartDungeon: (dungeonId: string) => void;
  errorMessage?: string | null;
  sceneFactory?: (canvas: HTMLCanvasElement) => Promise<WorldScene>;
  inputFactory?: (
    canvas: HTMLCanvasElement,
    container: HTMLElement,
    config: ControlsConfig,
  ) => InputSource;
  autoStartLoop?: boolean;
  audio?: AudioController;
  lookSensitivity?: number;
  isPaused?: () => boolean;
  /** Metros andados, acumulados e entregues a cada ~0,25 s (onboarding). */
  onMoved?: (meters: number) => void;
  /** Destino do onboarding; null esconde o marcador. Lido a cada quadro. */
  getWaypoint?: () => WaypointTarget | null;
}

export interface City3dHubHandle extends CityScreenHandle {
  ready: Promise<void>;
  stepFrame(dt: number): void;
  setLookSensitivity?(multiplier: number): void;
  /** Prende o mouse de novo (chamar dentro de um gesto do usuário). */
  requestPointerLock(): void;
  getState(): {
    fp: FpState;
    doors: readonly DoorState[];
    npcs: TownNpcsState;
    openMenu: CityMenu | null;
    target: FpInteractTarget | null;
  };
}

export function isWorld3dEnabled(
  config: { world3d?: { enabled: boolean } },
  search = typeof window !== 'undefined' ? window.location.search : '',
  settings?: Pick<UserSettings, 'worldMode'>,
): boolean {
  return resolveWorld3dEnabled(config, search, settings);
}

export function createCity3dHub(
  root: HTMLElement,
  initialProfile: ProfileState,
  initialCity: CityState,
  data: City3dHubData,
  options: City3dHubOptions,
): City3dHubHandle {
  let profile = initialProfile;
  let city = initialCity;
  let destroyed = false;
  const juice = createJuice();
  let departureElapsed: number | null = null;

  const { worldConfig, controlsConfig, npcsConfig } = data;
  const customerIds = data.customers.map((c) => c.id);
  const customerNames = new Map<string, string>(data.customers.map((c) => [c.id, c.name]));
  const buildingsById = new Map<string, WorldBuilding>(
    (worldConfig.buildings ?? []).map((b) => [b.id, b]),
  );

  let fpState: FpState = createFpState(worldConfig, controlsConfig);
  const cameraFeel = createCameraFeel(controlsConfig);
  cameraFeel.reset(getCameraPose(fpState, controlsConfig));
  let doorsState: DoorState[] = createDoorsState(worldConfig);
  let npcsState: TownNpcsState = createTownNpcs(
    options.seed ?? 101,
    worldConfig,
    npcsConfig,
    customerIds,
  );
  let currentTarget: FpInteractTarget | null = null;
  let scene: WorldScene | null = null;
  let activeMenuHandle: CityScreenHandle | null = null;
  let animationFrame = 0;
  let lastTime = 0;

  const npcHandles = new Map<string, NpcHandle>();

  // Estrutura wireframe semântica com atributos data-* para a arte estilizar depois.
  const shell = document.createElement('section');
  shell.dataset.phase = 'city-3d';
  shell.dataset.menu = city.openMenu ?? 'none';
  shell.setAttribute('aria-label', 'Cidade em primeira pessoa');
  shell.style.position = 'fixed';
  shell.style.inset = '0';
  shell.style.overflow = 'hidden';
  shell.style.touchAction = 'none';
  shell.style.zIndex = '10';

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', 'Cena 3D da cidade');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';

  const footsteps = options.audio
    ? createFootstepTracker(
        options.audio.getConfig().settings.stepDistance,
        options.audio.getConfig().settings.runStepMultiplier,
      )
    : null;

  const crosshair = document.createElement('div');
  crosshair.dataset.role = 'crosshair';
  crosshair.setAttribute('aria-hidden', 'true');
  crosshair.style.position = 'absolute';
  crosshair.style.top = '50%';
  crosshair.style.left = '50%';
  crosshair.style.width = '10px';
  crosshair.style.height = '10px';
  crosshair.style.transform = 'translate(-50%, -50%)';
  crosshair.style.border = '2px solid currentColor';
  crosshair.style.borderRadius = '50%';
  crosshair.style.pointerEvents = 'none';
  crosshair.style.zIndex = '12';

  const interactHint = document.createElement('p');
  interactHint.dataset.role = 'interact-hint';
  interactHint.setAttribute('aria-live', 'polite');
  interactHint.hidden = true;
  interactHint.style.position = 'absolute';
  interactHint.style.top = 'calc(50% + 18px)';
  interactHint.style.left = '50%';
  interactHint.style.transform = 'translateX(-50%)';
  interactHint.style.pointerEvents = 'none';
  interactHint.style.zIndex = '12';

  const worldLoading = document.createElement('p');
  worldLoading.dataset.role = 'world-loading';
  worldLoading.setAttribute('aria-live', 'polite');
  worldLoading.textContent = 'Carregando…';
  worldLoading.style.position = 'absolute';
  worldLoading.style.top = '50%';
  worldLoading.style.left = '50%';
  worldLoading.style.transform = 'translate(-50%, -50%)';
  worldLoading.style.pointerEvents = 'none';
  worldLoading.style.zIndex = '20';

  const menuOverlay = document.createElement('div');
  menuOverlay.dataset.role = 'city-menu-overlay';
  menuOverlay.hidden = city.openMenu === null;
  menuOverlay.style.position = 'fixed';
  menuOverlay.style.inset = '0';
  menuOverlay.style.overflowY = 'auto';
  menuOverlay.style.zIndex = '30';

  const waypoint = createWaypointMarker(shell);

  shell.append(canvas, crosshair, interactHint, worldLoading, menuOverlay);
  shell.append(waypoint.element);
  root.replaceChildren(shell);

  const effectiveControls: ControlsConfig = scaleControlsSensitivity(
    controlsConfig,
    options.lookSensitivity ?? 1,
  );

  const input: InputSource = options.inputFactory
    ? options.inputFactory(canvas, shell, effectiveControls)
    : createCombinedInput([
        createKeyboardMouseInput(canvas, effectiveControls),
        createTouchInput(shell, effectiveControls),
      ]);

  function updateHud(): void {
    shell.dataset.menu = city.openMenu ?? 'none';
  }

  function formatHint(target: FpInteractTarget | null): string {
    if (!target) return '';
    if (target.kind === 'building') {
      const building = buildingsById.get(target.id);
      return `[E] ${building?.name ?? target.id}`;
    }
    if (target.kind === 'door') {
      const door = doorsState.find((d) => d.id === target.id);
      return door?.open ? '[E] Fechar porta' : '[E] Abrir porta';
    }
    if (target.kind === 'npc') {
      const npc = npcsState.npcs.find((n) => n.uid === target.id);
      const name = npc ? customerNames.get(npc.customerId) ?? npc.customerId : 'Visitante';
      return `[E] ${name}`;
    }
    if (target.kind === 'counter') return '[E] Balcão';
    if (target.kind === 'shelf') return `[E] Prateleira ${target.id}`;
    if (target.kind === 'chest') return '[E] Estoque';
    return `[E] ${target.id}`;
  }

  function updateInteractHint(target: FpInteractTarget | null): void {
    if (!target || city.openMenu !== null) {
      interactHint.hidden = true;
      interactHint.textContent = '';
      delete interactHint.dataset.targetId;
      delete interactHint.dataset.targetKind;
      return;
    }
    interactHint.hidden = false;
    interactHint.dataset.targetId = target.id;
    interactHint.dataset.targetKind = target.kind;
    interactHint.textContent = formatHint(target);
  }

  function destroyMenuOverlay(): void {
    if (activeMenuHandle) {
      activeMenuHandle.destroy();
      activeMenuHandle = null;
    }
    menuOverlay.replaceChildren();
    menuOverlay.hidden = true;
  }

  function renderMenuOverlay(): void {
    destroyMenuOverlay();
    updateHud();
    if (city.openMenu === null) {
      updateInteractHint(currentTarget);
      return;
    }

    if (typeof document !== 'undefined') {
      document.exitPointerLock?.();
    }
    input.reset();
    updateInteractHint(null);
    menuOverlay.hidden = false;
    activeMenuHandle = createCityScreen(menuOverlay, profile, city, data, {
      onStateChange: (next) => {
        profile = next.profile;
        city = next.city;
        options.onStateChange(next);
        renderMenuOverlay();
      },
      onStartDungeon: (dungeonId) => {
        if (departureElapsed !== null) return;
        departureElapsed = 0;
        input.reset();
        // Keep the 3D scene running beneath the fade; no simulation state is moved.
        menuOverlay.hidden = true;
        juice.transition(() => {
          if (!destroyed) options.onStartDungeon(dungeonId);
        }, 900);
      },
      errorMessage: options.errorMessage,
      audio: options.audio,
    });
  }

  function openBuildingMenu(menu: CityMenu): void {
    city = openCityMenu(city, menu);
    options.onStateChange({ profile, city });
    renderMenuOverlay();
  }

  function closeBuildingMenu(): void {
    if (city.openMenu === null) return;
    city = closeCityMenu(city);
    cameraFeel.reset(getCameraPose(fpState, controlsConfig));
    options.onStateChange({ profile, city });
    renderMenuOverlay();
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && city.openMenu !== null) {
      event.preventDefault();
      closeBuildingMenu();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  function syncScene(dt = 0): void {
    if (!scene) return;
    const rawPose = getCameraPose(fpState, controlsConfig);
    const pose =
      departureElapsed !== null
        ? rawPose
        : cameraFeel.update(rawPose, fpState.velocity, dt);
    if (departureElapsed !== null && !prefersReducedMotion()) {
      const gate = worldConfig.buildings?.find((building) => building.menu === 'gate');
      if (gate) {
        const dx = gate.position.x - pose.position.x;
        const dz = gate.position.z - pose.position.z;
        const distance = Math.hypot(dx, dz);
        const progress = Math.min(1, departureElapsed / .9);
        const travel = Math.min(.9, distance * .3) * progress;
        if (distance > .01) {
          pose.position.x += dx / distance * travel;
          pose.position.z += dz / distance * travel;
          const yaw = Math.atan2(-dx, -dz);
          const delta = Math.atan2(Math.sin(yaw - pose.yaw), Math.cos(yaw - pose.yaw));
          pose.yaw += delta * progress;
        }
      }
    }
    scene.setCamera(pose.position, pose.yaw, pose.pitch);

    const shopDoor = doorsState.find((d) => d.id === 'loja_porta');
    if (shopDoor) {
      scene.setDoorOpen(shopDoor.open);
    }

    const activeUids = new Set<string>();
    for (const npc of npcsState.npcs) {
      activeUids.add(npc.uid);
      let handle = npcHandles.get(npc.uid);
      if (!handle) {
        handle = scene.spawnNpc(npc.customerId);
        npcHandles.set(npc.uid, handle);
      }
      scene.moveNpc(handle, npc.position, npc.heading, npc.walking, npc.speed);
    }
    for (const [uid, handle] of npcHandles.entries()) {
      if (!activeUids.has(uid)) {
        scene.removeNpc(handle);
        npcHandles.delete(uid);
      }
    }
  }

  let movedAccum = 0;
  let movedTimer = 0;

  function updateWaypoint(): void {
    const target = options.getWaypoint?.() ?? null;
    const project = scene?.projectWorldPoint;
    if (!target || !scene || !project || city.openMenu !== null || departureElapsed !== null) {
      waypoint.update(null, '');
      return;
    }
    const width = window.innerWidth;
    const height = window.innerHeight;
    const compact = width < 760;
    const projected = project.call(scene, target.x, target.y, target.z);
    const view = computeWaypointView({
      player: { x: fpState.position.x, z: fpState.position.z, yaw: fpState.yaw },
      target,
      projected,
      viewport: { width, height },
      inset: compact
        ? { top: 150, right: 40, bottom: 130, left: 40 }
        : { top: 150, right: 90, bottom: 130, left: 90 },
    });
    waypoint.update(view, target.label);
  }

  function stepFrame(dt: number): void {
    if (destroyed) return;
    if (departureElapsed !== null) {
      departureElapsed += Math.max(0, dt);
      input.read();
      syncScene();
      waypoint.update(null, '');
      return;
    }
    if (city.openMenu !== null || options.isPaused?.()) {
      // Consome deltas acumulados enquanto o menu está aberto para não dar salto ao voltar.
      input.read();
      waypoint.update(null, '');
      return;
    }

    const frameInput = input.read();
    const playerCircle = {
      x: fpState.position.x,
      z: fpState.position.z,
      radius: controlsConfig.playerRadius,
    };

    const npcStep = stepTownNpcs(
      npcsState,
      dt,
      playerCircle,
      doorsState,
      worldConfig,
      npcsConfig,
      customerIds,
    );
    npcsState = npcStep.state;

    const doorRequests: DoorRequest[] = [...npcStep.doorRequests];
    const closedDoorBlockers = getClosedDoorBlockers(doorsState, worldConfig);
    const npcCircles = getNpcCollisionCircles(npcsState, npcsConfig);
    const extraInteractables = npcInteractables(npcsState, npcsConfig);

    const prevX = fpState.position.x;
    const prevZ = fpState.position.z;
    const prevDoors = doorsState;

    const fpStep = stepFp(
      fpState,
      frameInput,
      dt,
      worldConfig,
      controlsConfig,
      extraInteractables,
      {
        rects: closedDoorBlockers,
        circles: npcCircles,
      },
    );
    fpState = fpStep.state;
    currentTarget = fpStep.target;

    if (options.onMoved) {
      movedAccum += Math.hypot(fpState.position.x - prevX, fpState.position.z - prevZ);
      movedTimer += dt;
      if (movedTimer >= 0.25) {
        const meters = movedAccum;
        movedAccum = 0;
        movedTimer = 0;
        if (meters > 0) options.onMoved(meters);
      }
    }

    if (
      footsteps &&
      footsteps.update(fpState.position.x - prevX, fpState.position.z - prevZ, frameInput.run)
    ) {
      options.audio?.handleEvents('world', [{ kind: 'step' }]);
    }

    if (fpStep.interacted) {
      if (fpStep.interacted.kind === 'door') {
        doorRequests.push({ doorId: fpStep.interacted.id, action: 'toggle' });
      } else if (fpStep.interacted.kind === 'building') {
        const building = buildingsById.get(fpStep.interacted.id);
        if (building) {
          openBuildingMenu(building.menu);
        }
      }
    }

    const occupants = [
      {
        x: fpState.position.x,
        z: fpState.position.z,
        radius: controlsConfig.playerRadius,
      },
      ...getNpcOccupants(npcsState, npcsConfig),
    ];
    doorsState = stepDoors(doorsState, dt, doorRequests, occupants, worldConfig);
    const doorEvents = diffDoorEvents(prevDoors, doorsState);
    if (doorEvents.length > 0) {
      options.audio?.handleEvents('world', doorEvents);
    }

    updateInteractHint(currentTarget);
    syncScene(dt);
    updateWaypoint();
  }

  const onResize = (): void => {
    scene?.resize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  updateHud();
  if (city.openMenu !== null) {
    renderMenuOverlay();
  }

  const factory =
    options.sceneFactory ??
    (async (targetCanvas: HTMLCanvasElement): Promise<WorldScene> => {
      const mod = await import('./scene');
      return mod.createWorldScene(targetCanvas);
    });
  const startedAt = typeof performance !== 'undefined' ? performance.now() : 0;
  const ready = factory(canvas).then((createdScene) => {
    if (destroyed) {
      createdScene.dispose();
      return;
    }
    scene = createdScene;
    worldLoading.hidden = true;
    scene.resize(window.innerWidth, window.innerHeight);
    syncScene();
    const isDev = (import.meta as { env?: { DEV?: boolean } }).env?.DEV === true;
    if (isDev && !options.sceneFactory && typeof performance !== 'undefined') {
      console.info(`[city-3d] primeiro quadro em ${Math.round(performance.now() - startedAt)}ms`);
    }

    if (options.autoStartLoop !== false) {
      lastTime = performance.now();
      const tick = (time: number): void => {
        if (destroyed) return;
        const delta = Math.max(0.001, (time - lastTime) / 1000);
        lastTime = time;
        stepFrame(delta);
        animationFrame = requestAnimationFrame(tick);
      };
      animationFrame = requestAnimationFrame(tick);
    }
  });

  return {
    ready,
    stepFrame,
    setLookSensitivity(multiplier: number): void {
      const mult = clampLookSensitivity(multiplier);
      effectiveControls.mouseSensitivityYaw = controlsConfig.mouseSensitivityYaw * mult;
      effectiveControls.mouseSensitivityPitch = controlsConfig.mouseSensitivityPitch * mult;
      effectiveControls.touchSensitivityYaw = controlsConfig.touchSensitivityYaw * mult;
      effectiveControls.touchSensitivityPitch = controlsConfig.touchSensitivityPitch * mult;
    },
    requestPointerLock(): void {
      try {
        Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
      } catch {
        // Alguns navegadores/iframes bloqueiam pointer lock.
      }
    },
    getState() {
      return {
        fp: fpState,
        doors: doorsState,
        npcs: npcsState,
        openMenu: city.openMenu,
        target: currentTarget,
      };
    },
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      if (typeof document !== 'undefined') {
        document.exitPointerLock?.();
      }
      juice.destroy();
      cancelAnimationFrame(animationFrame);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      waypoint.destroy();
      destroyMenuOverlay();
      input.destroy();
      if (scene) {
        for (const handle of npcHandles.values()) {
          scene.removeNpc(handle);
        }
        npcHandles.clear();
        scene.dispose();
        scene = null;
      }
    },
  };
}
