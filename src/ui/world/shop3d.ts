import { createDoorsState, getClosedDoorBlockers, stepDoors } from '../../engine/doors';
import type { DoorRequest, DoorState } from '../../engine/doors';
import { createFpState, getCameraPose, stepFp } from '../../engine/firstPerson';
import type { FpInteractTarget, FpState } from '../../engine/firstPerson';
import { getActiveEvent, getCurrentCustomer } from '../../engine/shop';
import type { ShopResult, ShopState } from '../../engine/shop';
import {
  answerHaggle,
  finishShop3d,
  getShopCustomerCollisionCircles,
  getShopCustomerOccupants,
  isSlotUnlocked,
  placeInSlot,
  removeFromSlot,
  serveAtCounter,
  setSlotPrice,
  shopCustomerInteractables,
  shopSlotInteractables,
  startShop3d,
  stepShop3d,
} from '../../engine/shop3d';
import type { Shop3dEvent, Shop3dState } from '../../engine/shop3d';
import {
  createTownNpcs,
  getNpcCollisionCircles,
  getNpcOccupants,
  stepTownNpcs,
} from '../../engine/townNpcs';
import type { TownNpcsState } from '../../engine/townNpcs';
import type {
  ControlsConfig,
  NpcsConfig,
  ShopData,
  WorldConfig,
} from '../../engine/types';
import { createFootstepTracker, diffDoorEvents } from '../audio/audio';
import type { AudioController } from '../audio/audio';
import { createCombinedInput } from '../controls/input';
import type { InputSource } from '../controls/input';
import { createKeyboardMouseInput } from '../controls/keyboard-mouse';
import { createTouchInput } from '../controls/touch';
import type { ShopScreenHandle } from '../shop/screen';
import { createCameraFeel } from './cameraFeel';
import type { NpcHandle, WorldScene } from './scene';
import { clampLookSensitivity, scaleControlsSensitivity } from '../settings';
import { computeWaypointView, createWaypointMarker } from '../tutorial/waypoint';
import type { WaypointTarget } from '../tutorial/waypoint';

export interface Shop3dScreenData extends ShopData {
  controlsConfig: ControlsConfig;
  worldConfig: WorldConfig;
  npcsConfig: NpcsConfig;
}

export interface Shop3dScreenOptions {
  initialSlots?: ReadonlyArray<string | null> | null;
  onChange?: (state: { shop: ShopState; slots: Array<string | null> }) => void;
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
  /** Onboarding ativo? Liga o marcador de destino na loja. */
  tutorialActive?: () => boolean;
}

export interface Shop3dScreenHandle extends ShopScreenHandle {
  ready: Promise<void>;
  stepFrame(dt: number): void;
  setLookSensitivity?(multiplier: number): void;
  /** Prende o mouse de novo (chamar dentro de um gesto do usuário). */
  requestPointerLock(): void;
  getState(): {
    fp: FpState;
    shop3d: Shop3dState;
    doors: readonly DoorState[];
    target: FpInteractTarget | null;
    activePanel: ShopPanelState | null;
  };
}

export type ShopPanelState =
  | { kind: 'place'; slot: number }
  | { kind: 'tag'; slot: number }
  | { kind: 'haggle' }
  | { kind: 'confirmFinish' };

import { createJuice } from '../juice';

export function createShop3dScreen(
  root: HTMLElement,
  data: Shop3dScreenData,
  initialShop: ShopState,
  onFinish: (result: ShopResult) => void,
  options: Shop3dScreenOptions = {},
): Shop3dScreenHandle {
  const { worldConfig, controlsConfig, npcsConfig } = data;
  let destroyed = false;
  const juice = createJuice();
  let scene: WorldScene | null = null;
  let animationFrame = 0;
  let lastTime = 0;

  // Spawn atrás/ao lado do balcão olhando para a porta.
  const shopWorldForSpawn: WorldConfig = worldConfig.shopSpawn
    ? { ...worldConfig, spawn: worldConfig.shopSpawn }
    : worldConfig;

  let fpState: FpState = createFpState(shopWorldForSpawn, controlsConfig);
  const cameraFeel = createCameraFeel(controlsConfig);
  cameraFeel.reset(getCameraPose(fpState, controlsConfig));
  let doorsState: DoorState[] = createDoorsState(worldConfig);
  let shop3dState: Shop3dState = startShop3d(
    initialShop,
    worldConfig,
    data,
    options.initialSlots ?? undefined,
  );
  let currentTarget: FpInteractTarget | null = null;
  let activePanel: ShopPanelState | null = null;
  let lastReaction: { reaction: string; text: string } | null = null;
  let worldBubble: {
    reaction: string;
    label: string;
    timer: number;
    fallbackPosition: { x: number; z: number };
  } | null = null;
  let panelError: string | null = null;

  const WORLD_BUBBLE_DURATION = 1.8;
  const PRICE_TAG_MAX_DIST = 7.5;
  const SLOT_BADGE_MAX_DIST = 5.5;
  const CUSTOMER_HEAD_Y = 2.05;

  function formatBubbleLabel(reaction: string, fallbackText: string): string {
    switch (reaction) {
      case 'instant_buy':
        return '★ Compra imediata!';
      case 'satisfied':
        return '✓ Satisfeito!';
      case 'haggling':
        return '⇄ Pechinchando';
      case 'too_expensive':
        return '✕ Caro demais';
      case 'rejected':
        return '✕ Nada interessou';
      default:
        return fallbackText;
    }
  }

  // Passantes da avenida continuam andando fora da loja (somente rotas 'avenue').
  const avenueWorld: WorldConfig = {
    ...worldConfig,
    npcRoutes: (worldConfig.npcRoutes ?? []).filter((r) => r.kind === 'avenue'),
  };
  const passersbyCount = npcsConfig.shopAvenuePassersby ?? 3;
  const avenueNpcsConfig: NpcsConfig = {
    ...npcsConfig,
    maxConcurrent: Math.max(1, passersbyCount),
    initialCount: Math.min(passersbyCount, Math.max(0, passersbyCount)),
  };
  const customerIds = data.customers.map((c) => c.id);
  let passersbyState: TownNpcsState =
    passersbyCount > 0 && (avenueWorld.npcRoutes?.length ?? 0) > 0
      ? createTownNpcs(initialShop.seed + 7, avenueWorld, avenueNpcsConfig, customerIds)
      : { rngState: 1, nextUid: 1, spawnTimer: 0, npcs: [] };

  const npcHandles = new Map<string, NpcHandle>();
  const slotInteractables = shopSlotInteractables(worldConfig);

  // Estrutura wireframe semântica com data-* para a arte estilizar em T11a.
  const shell = document.createElement('section');
  shell.dataset.phase = 'shop-3d';
  shell.setAttribute('aria-label', 'Loja em primeira pessoa');
  shell.style.position = 'fixed';
  shell.style.inset = '0';
  shell.style.overflow = 'hidden';
  shell.style.touchAction = 'none';
  shell.style.zIndex = '10';

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', 'Cena 3D da loja');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';

  const worldLabels = document.createElement('div');
  worldLabels.dataset.role = 'shop-3d-world-labels';
  worldLabels.setAttribute('aria-hidden', 'true');
  worldLabels.style.position = 'absolute';
  worldLabels.style.inset = '0';
  worldLabels.style.overflow = 'hidden';
  worldLabels.style.pointerEvents = 'none';
  worldLabels.style.zIndex = '11';

  const shelfPriceTags = new Map<number, HTMLElement>();
  const shelfSlotBadges = new Map<number, HTMLElement>();
  for (const slotDef of worldConfig.shelfSlots ?? []) {
    const priceTag = document.createElement('div');
    priceTag.dataset.role = 'shelf-price-tag';
    priceTag.dataset.slotId = String(slotDef.slot);
    priceTag.hidden = true;
    priceTag.style.position = 'absolute';
    worldLabels.append(priceTag);
    shelfPriceTags.set(slotDef.slot, priceTag);

    const slotBadge = document.createElement('div');
    slotBadge.dataset.role = 'shelf-slot-badge';
    slotBadge.dataset.slotId = String(slotDef.slot);
    slotBadge.dataset.locked = 'false';
    slotBadge.hidden = true;
    slotBadge.style.position = 'absolute';
    worldLabels.append(slotBadge);
    shelfSlotBadges.set(slotDef.slot, slotBadge);
  }

  const customerWorldBubble = document.createElement('div');
  customerWorldBubble.dataset.role = 'customer-world-bubble';
  customerWorldBubble.hidden = true;
  customerWorldBubble.style.position = 'absolute';
  worldLabels.append(customerWorldBubble);

  const counterWaitingBadge = document.createElement('div');
  counterWaitingBadge.dataset.role = 'counter-waiting-badge';
  counterWaitingBadge.hidden = true;
  counterWaitingBadge.textContent = 'Atender [E]';
  counterWaitingBadge.style.position = 'absolute';
  worldLabels.append(counterWaitingBadge);

  const hud = document.createElement('header');
  hud.dataset.role = 'shop-3d-hud';
  hud.style.position = 'absolute';
  hud.style.top = '12px';
  hud.style.left = '12px';
  hud.style.zIndex = '12';

  const hudStats = document.createElement('p');
  hudStats.dataset.role = 'shop-3d-stats';

  const hudEvent = document.createElement('p');
  hudEvent.dataset.role = 'shop-3d-event';

  const finishBtn = document.createElement('button');
  finishBtn.type = 'button';
  finishBtn.dataset.action = 'finish-shop';
  finishBtn.textContent = 'Encerrar loja';
  finishBtn.addEventListener('click', () => requestFinishShop());

  hud.append(hudStats, hudEvent, finishBtn);

  const footsteps = options.audio
    ? createFootstepTracker(
        options.audio.getConfig().settings.stepDistance,
        options.audio.getConfig().settings.runStepMultiplier,
      )
    : null;

  const reactionBanner = document.createElement('p');
  reactionBanner.dataset.role = 'customer-reaction';
  reactionBanner.setAttribute('aria-live', 'polite');
  reactionBanner.hidden = true;
  reactionBanner.style.position = 'absolute';
  reactionBanner.style.top = '18%';
  reactionBanner.style.left = '50%';
  reactionBanner.style.transform = 'translateX(-50%)';
  reactionBanner.style.pointerEvents = 'none';
  reactionBanner.style.zIndex = '14';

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

  const panelOverlay = document.createElement('div');
  panelOverlay.dataset.role = 'shop-panel-overlay';
  panelOverlay.hidden = true;
  panelOverlay.style.position = 'fixed';
  panelOverlay.style.inset = '0';
  panelOverlay.style.overflowY = 'auto';
  panelOverlay.style.zIndex = '30';

  const waypoint = createWaypointMarker(shell);

  shell.append(
    canvas,
    worldLabels,
    hud,
    reactionBanner,
    crosshair,
    interactHint,
    worldLoading,
    panelOverlay,
  );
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

  function notifyChange(): void {
    options.onChange?.({ shop: shop3dState.shop, slots: [...shop3dState.slots] });
  }

  function syncShelvesToScene(): void {
    if (!scene) return;
    for (let slot = 0; slot < shop3dState.slots.length; slot += 1) {
      scene.setShelfItem(slot, shop3dState.slots[slot] ?? null);
    }
  }

  function updateWorldLabels(): void {
    const project = scene?.projectWorldPoint?.bind(scene) ?? null;
    const hideAll = activePanel !== null;

    for (const slotDef of worldConfig.shelfSlots ?? []) {
      const priceTag = shelfPriceTags.get(slotDef.slot);
      const slotBadge = shelfSlotBadges.get(slotDef.slot);
      if (!priceTag || !slotBadge) continue;

      if (hideAll || !project) {
        priceTag.hidden = true;
        slotBadge.hidden = true;
        continue;
      }

      const dist = Math.hypot(
        fpState.position.x - slotDef.position.x,
        fpState.position.z - slotDef.position.z,
      );
      const proj = project(
        slotDef.position.x,
        slotDef.position.y - 0.16,
        slotDef.position.z + 0.14,
      );
      const isTargeted =
        currentTarget?.kind === 'shelfSlot' && currentTarget.id === String(slotDef.slot);
      const itemId = shop3dState.slots[slotDef.slot] ?? null;
      const unlocked = isSlotUnlocked(shop3dState.shop, slotDef.slot, worldConfig, data);

      if (itemId) {
        slotBadge.hidden = true;
        if (proj && proj.visible && dist <= PRICE_TAG_MAX_DIST) {
          const item = data.itemsById.get(itemId);
          const price = shop3dState.shop.prices[itemId] ?? item?.baseValue ?? 0;
          priceTag.hidden = false;
          priceTag.dataset.itemId = itemId;
          priceTag.dataset.price = String(price);
          priceTag.dataset.targeted = isTargeted ? 'true' : 'false';
          priceTag.textContent = `${price} o`;
          priceTag.style.left = `${Math.round(proj.x)}px`;
          priceTag.style.top = `${Math.round(proj.y)}px`;
        } else {
          priceTag.hidden = true;
        }
      } else {
        priceTag.hidden = true;
        delete priceTag.dataset.itemId;
        delete priceTag.dataset.price;
        if (proj && proj.visible && (dist <= SLOT_BADGE_MAX_DIST || isTargeted)) {
          slotBadge.hidden = false;
          slotBadge.dataset.locked = unlocked ? 'false' : 'true';
          slotBadge.dataset.targeted = isTargeted ? 'true' : 'false';
          slotBadge.textContent = unlocked ? (isTargeted ? '+ Expor' : 'Vazio') : 'Bloqueado';
          slotBadge.style.left = `${Math.round(proj.x)}px`;
          slotBadge.style.top = `${Math.round(proj.y)}px`;
        } else {
          slotBadge.hidden = true;
        }
      }
    }

    if (hideAll || !worldBubble) {
      customerWorldBubble.hidden = true;
      delete customerWorldBubble.dataset.reaction;
      delete customerWorldBubble.dataset.positioned;
    } else {
      const pos = shop3dState.customer?.position ?? worldBubble.fallbackPosition;
      customerWorldBubble.dataset.reaction = worldBubble.reaction;
      customerWorldBubble.textContent = worldBubble.label;
      if (project) {
        const proj = project(pos.x, CUSTOMER_HEAD_Y, pos.z);
        if (proj && proj.visible) {
          customerWorldBubble.hidden = false;
          customerWorldBubble.dataset.positioned = 'world';
          customerWorldBubble.style.left = `${Math.round(proj.x)}px`;
          customerWorldBubble.style.top = `${Math.round(proj.y)}px`;
        } else {
          customerWorldBubble.hidden = true;
        }
      } else {
        customerWorldBubble.hidden = false;
        customerWorldBubble.dataset.positioned = 'fallback';
        customerWorldBubble.style.left = '50%';
        customerWorldBubble.style.top = '22%';
      }
    }

    const showCounterWaiting =
      !hideAll &&
      shop3dState.customer?.phase === 'atCounter' &&
      shop3dState.shop.pendingHaggle === null &&
      worldBubble === null;

    if (!showCounterWaiting) {
      counterWaitingBadge.hidden = true;
      delete counterWaitingBadge.dataset.positioned;
    } else {
      const pos = shop3dState.customer!.position;
      if (project) {
        const proj = project(pos.x, CUSTOMER_HEAD_Y, pos.z);
        if (proj && proj.visible) {
          counterWaitingBadge.hidden = false;
          counterWaitingBadge.dataset.positioned = 'world';
          counterWaitingBadge.style.left = `${Math.round(proj.x)}px`;
          counterWaitingBadge.style.top = `${Math.round(proj.y)}px`;
        } else {
          counterWaitingBadge.hidden = true;
        }
      } else {
        counterWaitingBadge.hidden = false;
        counterWaitingBadge.dataset.positioned = 'fallback';
        counterWaitingBadge.style.left = '50%';
        counterWaitingBadge.style.top = '22%';
      }
    }
  }

  function updateHud(): void {
    const currentCustomer = getCurrentCustomer(shop3dState.shop, data);
    const remaining = shop3dState.shop.customerQueue.length;
    const customerLabel = currentCustomer
      ? `${currentCustomer.name} (${remaining} na fila)`
      : 'Fila vazia';
    hudStats.textContent = `Ouro ganho: ${shop3dState.shop.goldEarned} · Cliente: ${customerLabel} · Estoque: ${shop3dState.shop.stock.length}`;

    const activeEvent = getActiveEvent(shop3dState.shop, data);
    hudEvent.textContent = activeEvent
      ? `Evento: ${activeEvent.name}`
      : 'Sem evento de demanda';

    if (lastReaction) {
      reactionBanner.hidden = false;
      reactionBanner.dataset.reaction = lastReaction.reaction;
      reactionBanner.textContent = lastReaction.text;
    } else {
      reactionBanner.hidden = true;
      delete reactionBanner.dataset.reaction;
      reactionBanner.textContent = '';
    }
  }

  function formatHint(target: FpInteractTarget | null): { text: string; locked?: boolean } {
    if (!target) return { text: '' };
    if (target.kind === 'shelfSlot') {
      const slot = Number(target.id);
      if (!isSlotUnlocked(shop3dState.shop, slot, worldConfig, data)) {
        return { text: `Espaço ${slot + 1} (bloqueado)`, locked: true };
      }
      const itemId = shop3dState.slots[slot];
      if (!itemId) {
        return { text: `[E] Colocar item (espaço ${slot + 1})` };
      }
      const item = data.itemsById.get(itemId);
      const price = shop3dState.shop.prices[itemId] ?? item?.baseValue ?? 0;
      return { text: `[E] ${item?.name ?? itemId} · ${price} ouro` };
    }
    if (target.kind === 'counter' || target.kind === 'npc') {
      if (shop3dState.shop.pendingHaggle !== null) {
        return { text: '[E] Responder pechincha' };
      }
      if (shop3dState.customer?.phase === 'atCounter') {
        const cust = getCurrentCustomer(shop3dState.shop, data);
        return { text: `[E] Atender ${cust?.name ?? 'cliente'}` };
      }
      return { text: 'Balcão (aguardando cliente)' };
    }
    if (target.kind === 'door') {
      if (fpState.position.z < 0) {
        return { text: '[E] Encerrar loja' };
      }
      const door = doorsState.find((d) => d.id === target.id);
      return { text: door?.open ? '[E] Fechar porta' : '[E] Abrir porta' };
    }
    return { text: `[E] ${target.id}` };
  }

  function updateInteractHint(target: FpInteractTarget | null): void {
    if (!target || activePanel !== null) {
      interactHint.hidden = true;
      interactHint.textContent = '';
      delete interactHint.dataset.targetId;
      delete interactHint.dataset.targetKind;
      delete interactHint.dataset.locked;
      return;
    }
    const hint = formatHint(target);
    interactHint.hidden = false;
    interactHint.dataset.targetId = target.id;
    interactHint.dataset.targetKind = target.kind;
    if (hint.locked) {
      interactHint.dataset.locked = 'true';
    } else {
      delete interactHint.dataset.locked;
    }
    interactHint.textContent = hint.text;
  }

  function closePanel(): void {
    activePanel = null;
    panelError = null;
    panelOverlay.replaceChildren();
    panelOverlay.hidden = true;
    cameraFeel.reset(getCameraPose(fpState, controlsConfig));
    updateInteractHint(currentTarget);
    updateWorldLabels();
  }

  function openPanel(panel: ShopPanelState): void {
    activePanel = panel;
    panelError = null;
    if (typeof document !== 'undefined') {
      document.exitPointerLock?.();
    }
    input.reset();
    updateInteractHint(null);
    updateWorldLabels();
    renderPanel();
  }

  function completeFinish(): void {
    closePanel();
    onFinish(finishShop3d(shop3dState));
  }

  function requestFinishShop(): void {
    if (shop3dState.shop.customerQueue.length > 0 && shop3dState.shop.phase === 'selling') {
      openPanel({ kind: 'confirmFinish' });
      return;
    }
    completeFinish();
  }

  function handleEvents(events: readonly Shop3dEvent[]): void {
    options.audio?.handleEvents('shop3d', events);
    const defaultPos = shop3dState.customer
      ? { ...shop3dState.customer.position }
      : worldConfig.shopPoints?.counter
        ? { ...worldConfig.shopPoints.counter }
        : { x: 3.65, z: -1.8 };

    for (const ev of events) {
      if (ev.type === 'customerReacted') {
        lastReaction = { reaction: ev.reaction, text: ev.text };
        worldBubble = {
          reaction: ev.reaction,
          label: formatBubbleLabel(ev.reaction, ev.text),
          timer: WORLD_BUBBLE_DURATION,
          fallbackPosition: defaultPos,
        };
        juice.pop(reactionBanner);
        juice.pop(customerWorldBubble);
      } else if (ev.type === 'customerRejected') {
        lastReaction = { reaction: 'rejected', text: ev.text };
        worldBubble = {
          reaction: 'rejected',
          label: formatBubbleLabel('rejected', ev.text),
          timer: WORLD_BUBBLE_DURATION,
          fallbackPosition: defaultPos,
        };
        juice.pop(reactionBanner);
        juice.pop(customerWorldBubble);
      } else if (ev.type === 'shelfItemPlaced' || ev.type === 'shelfItemRemoved' || ev.type === 'saleCompleted') {
        syncShelvesToScene();
        if (ev.type === 'saleCompleted') {
          juice.spawnCoinBurst(reactionBanner.hidden ? canvas : reactionBanner, hudStats);
          juice.spawnFloatingNumber(canvas, `+${ev.paid} ouro`, 'gold');
        }
      }
    }
    updateHud();
    updateWorldLabels();
  }

  function renderPanel(): void {
    panelOverlay.replaceChildren();
    if (!activePanel) {
      panelOverlay.hidden = true;
      return;
    }
    panelOverlay.hidden = false;

    const dialog = document.createElement('section');
    dialog.dataset.role = 'shop-panel';
    dialog.dataset.panelKind = activePanel.kind;

    if (activePanel.kind === 'place') {
      const slot = activePanel.slot;
      dialog.dataset.slot = String(slot);
      const title = document.createElement('h2');
      title.textContent = `Espaço ${slot + 1} — Escolher item do estoque`;
      dialog.append(title);

      if (shop3dState.shop.stock.length === 0) {
        const empty = document.createElement('p');
        empty.textContent = 'Seu estoque está vazio.';
        dialog.append(empty);
      } else {
        const list = document.createElement('ul');
        const uniqueStock = [...new Set(shop3dState.shop.stock)];
        for (const itemId of uniqueStock) {
          const item = data.itemsById.get(itemId);
          if (!item) continue;
          const count = shop3dState.shop.stock.filter((id) => id === itemId).length;
          const li = document.createElement('li');
          li.dataset.itemId = item.id;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.action = 'place-item';
          btn.dataset.itemId = item.id;
          btn.textContent = `${item.name} (${item.baseValue} ouro)${count > 1 ? ` ×${count}` : ''}`;
          btn.addEventListener('click', () => {
            const res = placeInSlot(shop3dState, slot, item.id, worldConfig, data);
            if (!res.ok) {
              panelError = `Não foi possível colocar o item (${res.reason}).`;
              renderPanel();
              return;
            }
            shop3dState = res.state;
            handleEvents(res.events);
            notifyChange();
            closePanel();
          });
          li.append(btn);
          list.append(li);
        }
        dialog.append(list);
      }
    } else if (activePanel.kind === 'tag') {
      const slot = activePanel.slot;
      const itemId = shop3dState.slots[slot];
      const item = itemId ? data.itemsById.get(itemId) : undefined;
      if (!itemId || !item) {
        closePanel();
        return;
      }
      const price = shop3dState.shop.prices[itemId] ?? item.baseValue;
      const step = data.shop.priceRange.step;
      const minPrice = item.baseValue * data.shop.priceRange.minMultiplier;
      const maxPrice = item.baseValue * data.shop.priceRange.maxMultiplier;

      dialog.dataset.slot = String(slot);
      dialog.dataset.itemId = item.id;
      dialog.dataset.price = String(price);

      const title = document.createElement('h2');
      title.textContent = `${item.name} (espaço ${slot + 1})`;

      const info = document.createElement('p');
      info.dataset.role = 'tag-price';
      info.textContent = `Preço: ${price} ouro (base: ${item.baseValue} ouro)`;

      const decBtn = document.createElement('button');
      decBtn.type = 'button';
      decBtn.dataset.action = 'decrease-price';
      decBtn.dataset.slot = String(slot);
      decBtn.dataset.itemId = item.id;
      decBtn.textContent = `−${step}`;
      decBtn.disabled = price - step < minPrice;
      decBtn.addEventListener('click', () => {
        const res = setSlotPrice(shop3dState, slot, price - step, data);
        if (!res.ok) {
          panelError = 'Preço fora do limite permitido.';
          renderPanel();
          return;
        }
        shop3dState = res.state;
        handleEvents(res.events);
        notifyChange();
        renderPanel();
      });

      const incBtn = document.createElement('button');
      incBtn.type = 'button';
      incBtn.dataset.action = 'increase-price';
      incBtn.dataset.slot = String(slot);
      incBtn.dataset.itemId = item.id;
      incBtn.textContent = `+${step}`;
      incBtn.disabled = price + step > maxPrice;
      incBtn.addEventListener('click', () => {
        const res = setSlotPrice(shop3dState, slot, price + step, data);
        if (!res.ok) {
          panelError = 'Preço fora do limite permitido.';
          renderPanel();
          return;
        }
        shop3dState = res.state;
        handleEvents(res.events);
        notifyChange();
        renderPanel();
      });

      const remBtn = document.createElement('button');
      remBtn.type = 'button';
      remBtn.dataset.action = 'remove-item';
      remBtn.dataset.slot = String(slot);
      remBtn.dataset.itemId = item.id;
      remBtn.textContent = 'Retirar da prateleira';
      remBtn.addEventListener('click', () => {
        const res = removeFromSlot(shop3dState, slot);
        if (!res.ok) {
          panelError = 'Não foi possível retirar o item.';
          renderPanel();
          return;
        }
        shop3dState = res.state;
        handleEvents(res.events);
        notifyChange();
        closePanel();
      });

      dialog.append(title, info, decBtn, incBtn, remBtn);
    } else if (activePanel.kind === 'haggle') {
      const pending = shop3dState.shop.pendingHaggle;
      if (!pending) {
        closePanel();
        return;
      }
      const customer = data.customers.find((c) => c.id === pending.customerId);
      const item = data.itemsById.get(pending.itemId);
      const title = document.createElement('h2');
      title.textContent = `${customer?.name ?? pending.customerId} está pechinchando`;
      const text = document.createElement('p');
      text.textContent = `${item?.name ?? pending.itemId}: pediu ${pending.price} ouro, contraproposta de ${pending.counterOffer} ouro.`;

      const acceptBtn = document.createElement('button');
      acceptBtn.type = 'button';
      acceptBtn.dataset.action = 'accept-counteroffer';
      acceptBtn.textContent = `Aceitar (${pending.counterOffer} ouro)`;
      acceptBtn.addEventListener('click', () => {
        const res = answerHaggle(shop3dState, true, worldConfig, data);
        if (res.ok) {
          shop3dState = res.state;
          handleEvents(res.events);
          notifyChange();
        }
        closePanel();
      });

      const refuseBtn = document.createElement('button');
      refuseBtn.type = 'button';
      refuseBtn.dataset.action = 'refuse-counteroffer';
      refuseBtn.textContent = 'Recusar';
      refuseBtn.addEventListener('click', () => {
        const res = answerHaggle(shop3dState, false, worldConfig, data);
        if (res.ok) {
          shop3dState = res.state;
          handleEvents(res.events);
          notifyChange();
        }
        closePanel();
      });

      dialog.append(title, text, acceptBtn, refuseBtn);
    } else if (activePanel.kind === 'confirmFinish') {
      const title = document.createElement('h2');
      title.textContent = 'Encerrar expediente da loja?';
      const text = document.createElement('p');
      text.textContent = `Ainda há ${shop3dState.shop.customerQueue.length} cliente(s) na fila. Itens não vendidos voltam ao estoque.`;

      const confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.dataset.action = 'confirm-finish-shop';
      confirmBtn.textContent = 'Confirmar encerramento';
      confirmBtn.addEventListener('click', () => completeFinish());

      dialog.append(title, text, confirmBtn);
    }

    if (panelError) {
      const err = document.createElement('p');
      err.dataset.role = 'shop-panel-error';
      err.textContent = panelError;
      dialog.append(err);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.dataset.action = 'close-panel';
    closeBtn.textContent = 'Fechar';
    closeBtn.addEventListener('click', () => closePanel());
    dialog.append(closeBtn);

    panelOverlay.append(dialog);
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && activePanel !== null) {
      event.preventDefault();
      closePanel();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  function syncScene(dt = 0): void {
    if (!scene) return;
    const pose = cameraFeel.update(getCameraPose(fpState, controlsConfig), fpState.velocity, dt);
    scene.setCamera(pose.position, pose.yaw, pose.pitch);

    const shopDoor = doorsState.find((d) => d.id === 'loja_porta');
    if (shopDoor) {
      scene.setDoorOpen(shopDoor.open);
    }

    const activeUids = new Set<string>();
    const syncNpc = (
      uid: string,
      customerId: string,
      position: { x: number; z: number },
      heading: number,
      walking: boolean,
      speed?: number,
    ): void => {
      activeUids.add(uid);
      let handle = npcHandles.get(uid);
      if (!handle) {
        handle = scene!.spawnNpc(customerId);
        npcHandles.set(uid, handle);
      }
      scene!.moveNpc(handle, position, heading, walking, speed);
    };

    if (shop3dState.customer) {
      const c = shop3dState.customer;
      syncNpc(c.uid, c.customerId, c.position, c.heading, c.walking, c.speed);
    }
    for (const npc of passersbyState.npcs) {
      syncNpc(npc.uid, npc.customerId, npc.position, npc.heading, npc.walking, npc.speed);
    }

    for (const [uid, handle] of npcHandles.entries()) {
      if (!activeUids.has(uid)) {
        scene.removeNpc(handle);
        npcHandles.delete(uid);
      }
    }

    updateWorldLabels();
  }

  function handleCounterInteraction(): void {
    if (shop3dState.shop.pendingHaggle !== null) {
      openPanel({ kind: 'haggle' });
      return;
    }
    if (shop3dState.customer?.phase !== 'atCounter') return;
    const res = serveAtCounter(shop3dState, worldConfig, data);
    if (!res.ok) return;
    shop3dState = res.state;
    handleEvents(res.events);
    notifyChange();
    if (shop3dState.shop.pendingHaggle !== null) {
      openPanel({ kind: 'haggle' });
    }
  }

  function tutorialTarget(): WaypointTarget | null {
    if (!options.tutorialActive?.()) return null;
    const customerAtCounter =
      shop3dState.customer?.phase === 'atCounter' || shop3dState.shop.pendingHaggle !== null;
    const counter = (worldConfig.interactables ?? []).find((i) => i.kind === 'counter');
    if (customerAtCounter && counter) {
      return {
        x: counter.position.x,
        y: counter.position.y + 0.9,
        z: counter.position.z,
        label: 'Atender cliente',
      };
    }
    if (shop3dState.shop.stock.length > 0) {
      const slotDef = (worldConfig.shelfSlots ?? []).find(
        (def) =>
          shop3dState.slots[def.slot] === null &&
          isSlotUnlocked(shop3dState.shop, def.slot, worldConfig, data),
      );
      if (slotDef) {
        return {
          x: slotDef.position.x,
          y: slotDef.position.y + 0.55,
          z: slotDef.position.z + 0.3,
          label: 'Expor item',
        };
      }
    }
    if (counter) {
      return { x: counter.position.x, y: counter.position.y + 0.9, z: counter.position.z, label: 'Balcão' };
    }
    return null;
  }

  function updateWaypoint(): void {
    const target = activePanel === null ? tutorialTarget() : null;
    const project = scene?.projectWorldPoint;
    if (!target || !scene || !project) {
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
    if (activePanel !== null || options.isPaused?.()) {
      input.read();
      waypoint.update(null, '');
      return;
    }

    if (worldBubble) {
      worldBubble.timer -= dt;
      if (worldBubble.timer <= 0) {
        worldBubble = null;
      }
    }

    const frameInput = input.read();
    const playerCircle = {
      x: fpState.position.x,
      z: fpState.position.z,
      radius: controlsConfig.playerRadius,
    };

    const shopStep = stepShop3d(
      shop3dState,
      dt,
      playerCircle,
      doorsState,
      worldConfig,
      npcsConfig,
      data,
    );
    const shopChanged = shopStep.state.shop !== shop3dState.shop;
    shop3dState = shopStep.state;
    if (shopStep.events.length > 0) {
      handleEvents(shopStep.events);
    }
    if (shopChanged) {
      notifyChange();
    }

    if (passersbyCount > 0 && (avenueWorld.npcRoutes?.length ?? 0) > 0) {
      const pStep = stepTownNpcs(
        passersbyState,
        dt,
        playerCircle,
        doorsState,
        avenueWorld,
        avenueNpcsConfig,
        customerIds,
      );
      passersbyState = pStep.state;
    }

    const doorRequests: DoorRequest[] = [...shopStep.doorRequests];
    const closedDoorBlockers = getClosedDoorBlockers(doorsState, worldConfig);
    const circles = [
      ...getShopCustomerCollisionCircles(shop3dState, npcsConfig),
      ...getNpcCollisionCircles(passersbyState, avenueNpcsConfig),
    ];
    const extraInteractables = [
      ...slotInteractables,
      ...shopCustomerInteractables(shop3dState, npcsConfig),
    ];

    const prevX = fpState.position.x;
    const prevZ = fpState.position.z;
    const prevDoors = doorsState;

    // Durante a loja, buildings (Melhorias no balcão) e shelf (as 3 prateleiras inteiras) não brigam pela mira.
    const fpStep = stepFp(
      fpState,
      frameInput,
      dt,
      worldConfig,
      controlsConfig,
      extraInteractables,
      { rects: closedDoorBlockers, circles },
      { excludeKinds: ['building', 'shelf'] },
    );
    fpState = fpStep.state;
    currentTarget = fpStep.target;

    if (
      footsteps &&
      footsteps.update(fpState.position.x - prevX, fpState.position.z - prevZ, frameInput.run)
    ) {
      options.audio?.handleEvents('world', [{ kind: 'step' }]);
    }

    if (fpStep.interacted) {
      if (fpStep.interacted.kind === 'shelfSlot') {
        const slot = Number(fpStep.interacted.id);
        if (isSlotUnlocked(shop3dState.shop, slot, worldConfig, data)) {
          if (shop3dState.slots[slot] === null) {
            openPanel({ kind: 'place', slot });
          } else {
            openPanel({ kind: 'tag', slot });
          }
        }
      } else if (fpStep.interacted.kind === 'counter' || fpStep.interacted.kind === 'npc') {
        handleCounterInteraction();
      } else if (fpStep.interacted.kind === 'door') {
        if (fpState.position.z < 0) {
          requestFinishShop();
        } else {
          doorRequests.push({ doorId: fpStep.interacted.id, action: 'toggle' });
        }
      }
    }

    const occupants = [
      { x: fpState.position.x, z: fpState.position.z, radius: controlsConfig.playerRadius },
      ...getShopCustomerOccupants(shop3dState, npcsConfig),
      ...getNpcOccupants(passersbyState, avenueNpcsConfig),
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
    syncShelvesToScene();
    syncScene();
    const isDev = (import.meta as { env?: { DEV?: boolean } }).env?.DEV === true;
    if (isDev && !options.sceneFactory && typeof performance !== 'undefined') {
      console.info(`[shop-3d] primeiro quadro em ${Math.round(performance.now() - startedAt)}ms`);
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
        shop3d: shop3dState,
        doors: doorsState,
        target: currentTarget,
        activePanel,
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
