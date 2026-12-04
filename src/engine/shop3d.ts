import { getClosedDoorBlockers, isDoorPassable } from './doors';
import type { DoorOccupant, DoorRequest, DoorState } from './doors';
import { isPositionValid, withNpcWalkable } from './firstPerson';
import type { FpCircleBlocker } from './firstPerson';
import { isCornerCutClear, stepAngle } from './townNpcs';
import {
  finishShop,
  getCurrentCustomer,
  getShowcaseSize,
  isItemAccepted,
  placeItem,
  removeItem,
  resolveHaggle,
  serveCustomer,
  setPrice,
} from './shop';
import type { ShopFailureReason, ShopResult, ShopState } from './shop';
import type {
  ControlsConfig,
  NpcsConfig,
  ShopData,
  ShopReactionKind,
  WorldConfig,
  WorldInteractable,
  WorldRect,
} from './types';

export const SHOP_SLOT_COUNT = 9;
export const DEFAULT_SHOP_SLOT_ORDER: readonly number[] = [4, 1, 7, 3, 0, 6, 5, 2, 8];

export type Shop3dCustomerPhase =
  | 'entering'
  | 'browsing'
  | 'toCounter'
  | 'atCounter'
  | 'leaving';

export interface Shop3dWaypoint {
  x: number;
  z: number;
  isDoor?: boolean;
}

export interface Shop3dCustomer {
  uid: string;
  customerId: string;
  phase: Shop3dCustomerPhase;
  targetSlot: number | null;
  targetItemId: string | null;
  position: { x: number; z: number };
  heading: number;
  speed?: number;
  walking: boolean;
  waypoints: Shop3dWaypoint[];
  waypointIndex: number;
  timer: number;
  rejected: boolean;
  pressTimer: number;
  yielding: boolean;
}

export interface Shop3dState {
  shop: ShopState;
  slots: Array<string | null>;
  customer: Shop3dCustomer | null;
  nextCustomerUid: number;
  rngState: number;
}

export type Shop3dFailureReason =
  | ShopFailureReason
  | 'invalid_slot'
  | 'slot_locked'
  | 'slot_occupied'
  | 'slot_empty'
  | 'customer_not_at_counter';

export type Shop3dEvent =
  | { type: 'shelfItemPlaced'; slot: number; itemId: string }
  | { type: 'shelfItemRemoved'; slot: number; itemId: string }
  | { type: 'priceChanged'; slot: number; itemId: string; price: number }
  | { type: 'customerEntered'; uid: string; customerId: string }
  | { type: 'customerBrowsing'; uid: string; customerId: string; slot: number | null; itemId: string | null }
  | { type: 'customerRejected'; uid: string; customerId: string; text: string }
  | { type: 'customerWaitingAtCounter'; uid: string; customerId: string; slot: number; itemId: string }
  | {
      type: 'customerReacted';
      uid: string;
      customerId: string;
      reaction: ShopReactionKind;
      text: string;
      price: number | null;
      counterOffer: number | null;
    }
  | { type: 'saleCompleted'; uid: string; customerId: string; itemId: string; slot: number; paid: number }
  | { type: 'customerLeft'; uid: string; customerId: string }
  | { type: 'queueEmpty' };

export type Shop3dActionResult =
  | { ok: true; state: Shop3dState; events: Shop3dEvent[] }
  | { ok: false; state: Shop3dState; reason: Shop3dFailureReason };

export interface Shop3dStepResult {
  state: Shop3dState;
  events: Shop3dEvent[];
  doorRequests: DoorRequest[];
}

export interface Shop3dPlayer {
  x: number;
  z: number;
  radius: number;
}

const MAX_STEP_DT = 0.1;
const DEFAULT_NPC_ACCELERATION = 3.2;
const DEFAULT_NPC_TURN_SPEED = 5.5;
const DEFAULT_NPC_CORNER_RADIUS = 0.75;

function rectCenter(rect: WorldRect): { x: number; z: number } {
  return {
    x: (rect.minX + rect.maxX) / 2,
    z: (rect.minZ + rect.maxZ) / 2,
  };
}

function headingFromDelta(dx: number, dz: number, fallback: number): number {
  if (Math.hypot(dx, dz) < 1e-6) return fallback;
  return Math.atan2(dx, dz);
}

function normalizeZero(n: number): number {
  return n === 0 ? 0 : n;
}

function getSlotOrder(world: WorldConfig): readonly number[] {
  return world.shopSlotOrder && world.shopSlotOrder.length === SHOP_SLOT_COUNT
    ? world.shopSlotOrder
    : DEFAULT_SHOP_SLOT_ORDER;
}

export function getUnlockedSlots(
  shop: ShopState,
  world: WorldConfig,
  data: ShopData,
): number[] {
  const limit = Math.max(0, Math.min(SHOP_SLOT_COUNT, getShowcaseSize(shop, data)));
  return getSlotOrder(world).slice(0, limit);
}

export function isSlotUnlocked(
  shop: ShopState,
  slot: number,
  world: WorldConfig,
  data: ShopData,
): boolean {
  return getUnlockedSlots(shop, world, data).includes(slot);
}

function getShelfIndexForSlot(slot: number, world: WorldConfig): number {
  const def = world.shelfSlots?.find((s) => s.slot === slot);
  if (def) return def.shelf;
  return Math.floor(slot / 3);
}

function getShopPoints(world: WorldConfig) {
  return (
    world.shopPoints ?? {
      spawn: { x: -16.8, z: 4.4 },
      doorOutside: { x: 3.0, z: 1.4 },
      doorThreshold: { x: 3.0, z: 0.0 },
      doorInside: { x: 3.0, z: -0.7 },
      counter: { x: 3.65, z: -1.8 },
      shelves: [
        { x: 0.95, z: -2.4 },
        { x: 3.0, z: -2.4 },
        { x: 3.7, z: -2.55 },
      ],
      exit: { x: 18.2, z: 5.4 },
    }
  );
}

function makeEnterWaypoints(
  world: WorldConfig,
  shelfPoint: { x: number; z: number },
): Shop3dWaypoint[] {
  const pts = getShopPoints(world);
  const waypoints: Shop3dWaypoint[] = [];
  if (pts.spawn.x < -14.0) {
    waypoints.push({ x: -13.2, z: pts.spawn.z });
  } else if (pts.spawn.x > 16.0) {
    waypoints.push({ x: 14.8, z: pts.spawn.z });
  }
  waypoints.push(
    { x: pts.doorOutside.x, z: pts.doorOutside.z, isDoor: true },
    { x: pts.doorThreshold.x, z: pts.doorThreshold.z },
    { x: shelfPoint.x, z: shelfPoint.z },
  );
  return waypoints;
}

function makeLeaveWaypoints(world: WorldConfig): Shop3dWaypoint[] {
  const pts = getShopPoints(world);
  const waypoints: Shop3dWaypoint[] = [
    { x: pts.doorInside.x, z: pts.doorInside.z, isDoor: true },
    { x: pts.doorThreshold.x, z: pts.doorThreshold.z },
    { x: pts.doorOutside.x, z: pts.doorOutside.z },
  ];
  if (pts.exit.x > 16.0) {
    waypoints.push({ x: 14.8, z: pts.exit.z });
  } else if (pts.exit.x < -14.0) {
    waypoints.push({ x: -13.2, z: pts.exit.z });
  }
  waypoints.push({ x: pts.exit.x, z: pts.exit.z });
  return waypoints;
}

export function startShop3d(
  shop: ShopState,
  world: WorldConfig,
  data: ShopData,
  initialSlots?: ReadonlyArray<string | null>,
): Shop3dState {
  const slots: Array<string | null> = Array.from({ length: SHOP_SLOT_COUNT }, () => null);
  const order = getSlotOrder(world);
  const unlocked = new Set(getUnlockedSlots(shop, world, data));

  // Conta quantas cópias de cada item existem em shop.showcase para manter coerência 1:1.
  const remaining = new Map<string, number>();
  for (const itemId of shop.showcase) {
    remaining.set(itemId, (remaining.get(itemId) ?? 0) + 1);
  }

  // Restaura slots salvos quando válidos.
  if (initialSlots && initialSlots.length === SHOP_SLOT_COUNT) {
    for (let slot = 0; slot < SHOP_SLOT_COUNT; slot += 1) {
      const itemId = initialSlots[slot];
      if (!itemId || !unlocked.has(slot)) continue;
      const count = remaining.get(itemId) ?? 0;
      if (count > 0) {
        slots[slot] = itemId;
        remaining.set(itemId, count - 1);
      }
    }
  }

  // Distribui quaisquer itens restantes da vitrine na ordem de shopSlotOrder.
  for (const itemId of shop.showcase) {
    const count = remaining.get(itemId) ?? 0;
    if (count <= 0) continue;
    const emptySlot = order.find((s) => unlocked.has(s) && slots[s] === null);
    if (emptySlot !== undefined) {
      slots[emptySlot] = itemId;
      remaining.set(itemId, count - 1);
    }
  }

  return {
    shop,
    slots,
    customer: null,
    nextCustomerUid: 1,
    rngState: shop.seed,
  };
}

export function placeInSlot(
  state: Shop3dState,
  slot: number,
  itemId: string,
  world: WorldConfig,
  data: ShopData,
): Shop3dActionResult {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SHOP_SLOT_COUNT) {
    return { ok: false, state, reason: 'invalid_slot' };
  }
  if (!isSlotUnlocked(state.shop, slot, world, data)) {
    return { ok: false, state, reason: 'slot_locked' };
  }
  if (state.slots[slot] !== null) {
    return { ok: false, state, reason: 'slot_occupied' };
  }

  const res = placeItem(state.shop, itemId, data);
  if (!res.ok) {
    return { ok: false, state, reason: res.reason };
  }

  const nextSlots = [...state.slots];
  nextSlots[slot] = itemId;
  return {
    ok: true,
    state: {
      ...state,
      shop: res.state,
      slots: nextSlots,
    },
    events: [{ type: 'shelfItemPlaced', slot, itemId }],
  };
}

export function removeFromSlot(
  state: Shop3dState,
  slot: number,
): Shop3dActionResult {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SHOP_SLOT_COUNT) {
    return { ok: false, state, reason: 'invalid_slot' };
  }
  const itemId = state.slots[slot];
  if (!itemId) {
    return { ok: false, state, reason: 'slot_empty' };
  }

  const res = removeItem(state.shop, itemId);
  if (!res.ok) {
    return { ok: false, state, reason: res.reason };
  }

  const nextSlots = [...state.slots];
  nextSlots[slot] = null;
  return {
    ok: true,
    state: {
      ...state,
      shop: res.state,
      slots: nextSlots,
    },
    events: [{ type: 'shelfItemRemoved', slot, itemId }],
  };
}

export function setSlotPrice(
  state: Shop3dState,
  slot: number,
  price: number,
  data: ShopData,
): Shop3dActionResult {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SHOP_SLOT_COUNT) {
    return { ok: false, state, reason: 'invalid_slot' };
  }
  const itemId = state.slots[slot];
  if (!itemId) {
    return { ok: false, state, reason: 'slot_empty' };
  }

  const res = setPrice(state.shop, itemId, price, data);
  if (!res.ok) {
    return { ok: false, state, reason: res.reason };
  }

  return {
    ok: true,
    state: {
      ...state,
      shop: res.state,
    },
    events: [{ type: 'priceChanged', slot, itemId, price }],
  };
}

export function pickAcceptedSlotForCurrentCustomer(
  state: Shop3dState,
  world: WorldConfig,
  data: ShopData,
): { slot: number; itemId: string } | null {
  const customer = getCurrentCustomer(state.shop, data);
  if (!customer) return null;
  const order = getSlotOrder(world);
  for (const slot of order) {
    const itemId = state.slots[slot];
    if (!itemId) continue;
    const item = data.itemsById.get(itemId);
    if (item && isItemAccepted(item, customer, data)) {
      return { slot, itemId };
    }
  }
  return null;
}

function findFirstOccupiedSlot(state: Shop3dState, world: WorldConfig): { slot: number; itemId: string } | null {
  for (const slot of getSlotOrder(world)) {
    const itemId = state.slots[slot];
    if (itemId) return { slot, itemId };
  }
  return null;
}

export function stepShop3d(
  state: Shop3dState,
  dt: number,
  player: Shop3dPlayer | null,
  doors: readonly DoorState[],
  world: WorldConfig,
  npcsConfig: NpcsConfig,
  data: ShopData,
): Shop3dStepResult {
  const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, MAX_STEP_DT) : 0;
  const events: Shop3dEvent[] = [];
  const doorRequests: DoorRequest[] = [];
  const requestedDoors = new Set<string>();
  const requestDoorOpen = (doorId: string): void => {
    if (requestedDoors.has(doorId)) return;
    requestedDoors.add(doorId);
    doorRequests.push({ doorId, action: 'open' });
  };

  let nextShop = state.shop;
  let nextUid = state.nextCustomerUid;
  let customer: Shop3dCustomer | null = state.customer
    ? {
        ...state.customer,
        position: { ...state.customer.position },
        waypoints: [...state.customer.waypoints],
      }
    : null;

  const pts = getShopPoints(world);
  const npcWorld = withNpcWalkable(world);
  const worldDoors = world.doors ?? [];
  const closedDoorBlockers = getClosedDoorBlockers(doors, world);
  const acceleration = npcsConfig.acceleration ?? DEFAULT_NPC_ACCELERATION;
  const turnSpeed = npcsConfig.turnSpeed ?? DEFAULT_NPC_TURN_SPEED;
  const cornerRadius = npcsConfig.cornerRadius ?? DEFAULT_NPC_CORNER_RADIUS;
  const maxTurn = turnSpeed * safeDt;

  // 1. Sem cliente ativo: spawna o próximo da fila assim que houver ao menos 1 item exposto.
  if (
    customer === null &&
    nextShop.phase === 'selling' &&
    nextShop.currentCustomerId !== null &&
    nextShop.showcase.length > 0
  ) {
    const picked = pickAcceptedSlotForCurrentCustomer(state, world, data);
    const fallbackSlot = findFirstOccupiedSlot(state, world);
    const browseSlot = picked?.slot ?? fallbackSlot?.slot ?? 4;
    const shelfIdx = Math.max(0, Math.min(pts.shelves.length - 1, getShelfIndexForSlot(browseSlot, world)));
    const shelfPoint = pts.shelves[shelfIdx] ?? pts.shelves[0]!;

    const waypoints = makeEnterWaypoints(world, shelfPoint);
    const firstWp = waypoints[0] ?? pts.doorOutside;
    const uid = `shop_npc_${nextUid}`;
    nextUid += 1;

    customer = {
      uid,
      customerId: nextShop.currentCustomerId,
      phase: 'entering',
      targetSlot: picked?.slot ?? null,
      targetItemId: picked?.itemId ?? null,
      position: { x: normalizeZero(pts.spawn.x), z: normalizeZero(pts.spawn.z) },
      heading: headingFromDelta(firstWp.x - pts.spawn.x, firstWp.z - pts.spawn.z, 0),
      speed: 0,
      walking: false,
      waypoints,
      waypointIndex: 0,
      timer: 0,
      rejected: false,
      pressTimer: 0,
      yielding: false,
    };
    events.push({ type: 'customerEntered', uid, customerId: customer.customerId });
  }

  if (customer === null) {
    return {
      state: { ...state, shop: nextShop, customer: null, nextCustomerUid: nextUid },
      events,
      doorRequests,
    };
  }

  // Atualiza cessão de passagem ao jogador encostado.
  if (player) {
    const dPlayer = Math.hypot(customer.position.x - player.x, customer.position.z - player.z);
    const touchDist = npcsConfig.npcRadius + player.radius + 0.18;
    const clearDist = npcsConfig.npcRadius + player.radius + 0.45;
    if (dPlayer <= touchDist) {
      customer.pressTimer += safeDt;
      if (customer.pressTimer >= npcsConfig.yieldAfterSeconds) {
        customer.yielding = true;
      }
    } else {
      customer.pressTimer = Math.max(0, customer.pressTimer - safeDt * 2);
      if (customer.yielding && dPlayer > clearDist) {
        customer.yielding = false;
        customer.pressTimer = 0;
      }
    }
  } else {
    customer.pressTimer = 0;
    customer.yielding = false;
  }

  let currentSpeed = customer.speed ?? 0;

  // 2. Fase browsing: olha a prateleira por shopBrowseTime, depois decide ir ao balcão ou rejeitar.
  if (customer.phase === 'browsing') {
    customer.walking = false;
    customer.speed = normalizeZero(Math.max(0, currentSpeed - acceleration * 2 * safeDt));
    customer.heading = stepAngle(customer.heading, Math.PI, maxTurn);
    customer.timer = Math.max(0, customer.timer - safeDt);
    if (customer.timer <= 0) {
      const picked = pickAcceptedSlotForCurrentCustomer(
        { ...state, shop: nextShop },
        world,
        data,
      );
      if (picked) {
        customer.targetSlot = picked.slot;
        customer.targetItemId = picked.itemId;
        customer.phase = 'toCounter';
        customer.waypoints = [{ x: pts.counter.x, z: pts.counter.z }];
        customer.waypointIndex = 0;
        customer.speed = 0;
        customer.walking = false;
      } else {
        // Nenhum item exposto serve: usa serveCustomer do shop.ts com um item rejeitado para a fila andar igual à loja DOM.
        const rejectedItem = nextShop.showcase[0];
        if (rejectedItem && nextShop.phase === 'selling' && nextShop.pendingHaggle === null) {
          const res = serveCustomer(nextShop, rejectedItem, data);
          if (res.ok) {
            nextShop = res.state;
          }
        }
        customer.rejected = true;
        customer.phase = 'leaving';
        customer.waypoints = makeLeaveWaypoints(world);
        customer.waypointIndex = 0;
        customer.speed = 0;
        customer.walking = false;
        events.push({
          type: 'customerRejected',
          uid: customer.uid,
          customerId: customer.customerId,
          text: data.shop.rejectionText,
        });
      }
    }

    return {
      state: { ...state, shop: nextShop, customer, nextCustomerUid: nextUid },
      events,
      doorRequests,
    };
  }

  // 3. Fase atCounter: aguarda atendimento do jogador (ou timeout opcional).
  if (customer.phase === 'atCounter') {
    customer.walking = false;
    customer.speed = normalizeZero(Math.max(0, currentSpeed - acceleration * 2 * safeDt));
    customer.heading = stepAngle(customer.heading, Math.PI / 2, maxTurn);
    const maxWait = npcsConfig.shopCounterWaitMax;
    if (typeof maxWait === 'number' && maxWait > 0 && nextShop.pendingHaggle === null) {
      customer.timer += safeDt;
      if (customer.timer >= maxWait) {
        customer.phase = 'leaving';
        customer.waypoints = makeLeaveWaypoints(world);
        customer.waypointIndex = 0;
        customer.speed = 0;
        customer.walking = false;
      }
    }
    return {
      state: { ...state, shop: nextShop, customer, nextCustomerUid: nextUid },
      events,
      doorRequests,
    };
  }

  // 4. Fases de movimento: entering, toCounter, leaving.
  let wp = customer.waypoints[customer.waypointIndex];
  if (!wp) {
    if (customer.phase === 'leaving') {
      const leftUid = customer.uid;
      const leftId = customer.customerId;
      events.push({ type: 'customerLeft', uid: leftUid, customerId: leftId });
      if (nextShop.currentCustomerId === null) {
        events.push({ type: 'queueEmpty' });
      }
      return {
        state: { ...state, shop: nextShop, customer: null, nextCustomerUid: nextUid },
        events,
        doorRequests,
      };
    }
    return {
      state: { ...state, shop: nextShop, customer, nextCustomerUid: nextUid },
      events,
      doorRequests,
    };
  }

  let dx = wp.x - customer.position.x;
  let dz = wp.z - customer.position.z;
  let distToWp = Math.hypot(dx, dz);

  // Arredonda curvas em waypoints intermediários sem ação de porta.
  if (
    !wp.isDoor &&
    customer.waypointIndex < customer.waypoints.length - 1 &&
    cornerRadius > npcsConfig.waypointThreshold &&
    distToWp <= cornerRadius
  ) {
    const nextWp = customer.waypoints[customer.waypointIndex + 1]!;
    if (
      isCornerCutClear(
        customer.position.x,
        customer.position.z,
        nextWp.x,
        nextWp.z,
        npcWorld,
        npcsConfig.npcRadius,
        closedDoorBlockers,
      )
    ) {
      customer.waypointIndex += 1;
      wp = nextWp;
      dx = wp.x - customer.position.x;
      dz = wp.z - customer.position.z;
      distToWp = Math.hypot(dx, dz);
    }
  }

  if (distToWp <= npcsConfig.waypointThreshold) {
    if (wp.isDoor) {
      let blocked = false;
      for (const door of worldDoors) {
        const center = rectCenter(door.blockerWhenClosed);
        if (
          Math.hypot(customer.position.x - center.x, customer.position.z - center.z) <=
            npcsConfig.doorTriggerDistance + 0.5 &&
          !isDoorPassable(doors, door.id)
        ) {
          requestDoorOpen(door.id);
          blocked = true;
          customer.walking = false;
          customer.speed = normalizeZero(Math.max(0, currentSpeed - acceleration * 2 * safeDt));
          customer.heading = stepAngle(
            customer.heading,
            headingFromDelta(
              center.x - customer.position.x,
              center.z - customer.position.z,
              customer.heading,
            ),
            maxTurn,
          );
        }
      }
      if (blocked) {
        return {
          state: { ...state, shop: nextShop, customer, nextCustomerUid: nextUid },
          events,
          doorRequests,
        };
      }
    }

    customer.waypointIndex += 1;
    if (customer.waypointIndex >= customer.waypoints.length) {
      if (customer.phase === 'entering') {
        customer.phase = 'browsing';
        customer.walking = false;
        customer.speed = 0;
        customer.heading = stepAngle(customer.heading, Math.PI, maxTurn);
        customer.timer = npcsConfig.shopBrowseTime ?? 2.0;
        events.push({
          type: 'customerBrowsing',
          uid: customer.uid,
          customerId: customer.customerId,
          slot: customer.targetSlot,
          itemId: customer.targetItemId,
        });
      } else if (customer.phase === 'toCounter') {
        customer.phase = 'atCounter';
        customer.walking = false;
        customer.speed = 0;
        customer.heading = stepAngle(customer.heading, Math.PI / 2, maxTurn);
        customer.timer = 0;
        if (customer.targetSlot !== null && customer.targetItemId !== null) {
          events.push({
            type: 'customerWaitingAtCounter',
            uid: customer.uid,
            customerId: customer.customerId,
            slot: customer.targetSlot,
            itemId: customer.targetItemId,
          });
        }
      } else if (customer.phase === 'leaving') {
        const leftUid = customer.uid;
        const leftId = customer.customerId;
        customer = null;
        events.push({ type: 'customerLeft', uid: leftUid, customerId: leftId });
        if (nextShop.currentCustomerId === null) {
          events.push({ type: 'queueEmpty' });
        }
      }
    }
    return {
      state: { ...state, shop: nextShop, customer, nextCustomerUid: nextUid },
      events,
      doorRequests,
    };
  }

  // Checa porta fechada no caminho imediato.
  const dirX = dx / distToWp;
  const dirZ = dz / distToWp;
  for (const door of worldDoors) {
    const center = rectCenter(door.blockerWhenClosed);
    const toDoorX = center.x - customer.position.x;
    const toDoorZ = center.z - customer.position.z;
    const distDoor = Math.hypot(toDoorX, toDoorZ);
    if (distDoor <= npcsConfig.doorTriggerDistance) {
      const approaching = toDoorX * dirX + toDoorZ * dirZ > 0.15;
      if (approaching && !isDoorPassable(doors, door.id)) {
        requestDoorOpen(door.id);
        customer.walking = false;
        customer.speed = normalizeZero(Math.max(0, currentSpeed - acceleration * 2 * safeDt));
        customer.heading = stepAngle(
          customer.heading,
          headingFromDelta(toDoorX, toDoorZ, customer.heading),
          maxTurn,
        );
        return {
          state: { ...state, shop: nextShop, customer, nextCustomerUid: nextUid },
          events,
          doorRequests,
        };
      }
    }
  }

  // Desvio tangencial suave do jogador (preferência pela direita).
  let steerX = dirX;
  let steerZ = dirZ;
  let speedFactor = 1;
  if (player && !customer.yielding) {
    const toPlayerX = player.x - customer.position.x;
    const toPlayerZ = player.z - customer.position.z;
    const distPlayer = Math.hypot(toPlayerX, toPlayerZ);
    if (distPlayer > 1e-5 && distPlayer < npcsConfig.avoidDistance) {
      const pDirX = toPlayerX / distPlayer;
      const pDirZ = toPlayerZ / distPlayer;
      const aheadDot = pDirX * dirX + pDirZ * dirZ;
      if (aheadDot > -0.25) {
        const rightX = -dirZ;
        const rightZ = dirX;
        const prox = (npcsConfig.avoidDistance - distPlayer) / npcsConfig.avoidDistance;
        const latDot = pDirX * rightX + pDirZ * rightZ;
        const sideSign = latDot > 0.35 ? -1 : 1;
        const tangentWeight = prox * npcsConfig.avoidStrength;
        steerX += rightX * sideSign * tangentWeight;
        steerZ += rightZ * sideSign * tangentWeight;
        if (aheadDot > 0.2) {
          speedFactor = Math.min(speedFactor, 1 - 0.35 * prox * aheadDot);
        }
      }
    }
  }

  const steerLen = Math.hypot(steerX, steerZ);
  const baseDirX = steerLen > 1e-5 ? steerX / steerLen : dirX;
  const baseDirZ = steerLen > 1e-5 ? steerZ / steerLen : dirZ;

  // Aceleração e desaceleração suaves (frenagem ao se aproximar do destino).
  const isFinalStop =
    customer.waypointIndex === customer.waypoints.length - 1 &&
    (customer.phase === 'entering' || customer.phase === 'toCounter');
  const willStopAtWp = isFinalStop || Boolean(wp.isDoor);
  let targetSpeed = npcsConfig.walkSpeed * speedFactor;
  if (willStopAtWp) {
    const brakeSpeed = Math.sqrt(2 * acceleration * Math.max(0, distToWp));
    targetSpeed = Math.min(targetSpeed, Math.max(npcsConfig.walkSpeed * 0.25, brakeSpeed));
  }
  if (currentSpeed < targetSpeed) {
    currentSpeed = Math.min(targetSpeed, currentSpeed + acceleration * safeDt);
  } else {
    currentSpeed = Math.max(targetSpeed, currentSpeed - acceleration * safeDt);
  }

  // Move em direção ao waypoint desviando do jogador quando necessário.
  const stepDist = Math.min(distToWp, currentSpeed * safeDt);
  const candidateAngles = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35];
  let moved = false;

  for (const offset of candidateAngles) {
    const cos = Math.cos(offset);
    const sin = Math.sin(offset);
    const vx = baseDirX * cos - baseDirZ * sin;
    const vz = baseDirX * sin + baseDirZ * cos;
    const nx = customer.position.x + vx * stepDist;
    const nz = customer.position.z + vz * stepDist;

    if (!isPositionValid(nx, nz, npcWorld, npcsConfig.npcRadius, { rects: closedDoorBlockers })) {
      continue;
    }
    if (player && !customer.yielding) {
      const minD = npcsConfig.npcRadius + player.radius;
      const nextD = Math.hypot(nx - player.x, nz - player.z);
      const prevD = Math.hypot(customer.position.x - player.x, customer.position.z - player.z);
      if (nextD < minD && (prevD >= minD || nextD < prevD)) {
        continue;
      }
    }

    const desiredHeading = headingFromDelta(
      nx - customer.position.x,
      nz - customer.position.z,
      customer.heading,
    );
    customer.heading = stepAngle(customer.heading, desiredHeading, maxTurn);
    customer.position.x = normalizeZero(nx);
    customer.position.z = normalizeZero(nz);
    customer.speed = normalizeZero(currentSpeed);
    customer.walking = currentSpeed > 0.02;
    moved = true;
    break;
  }

  if (!moved) {
    customer.speed = normalizeZero(Math.max(0, currentSpeed - acceleration * 2 * safeDt));
    customer.walking = false;
  }

  return {
    state: { ...state, shop: nextShop, customer, nextCustomerUid: nextUid },
    events,
    doorRequests,
  };
}

export function serveAtCounter(
  state: Shop3dState,
  world: WorldConfig,
  data: ShopData,
): Shop3dActionResult {
  const customer = state.customer;
  if (!customer || customer.phase !== 'atCounter') {
    return { ok: false, state, reason: 'customer_not_at_counter' };
  }
  if (state.shop.pendingHaggle !== null) {
    return { ok: false, state, reason: 'invalid_customer_action' };
  }

  let slot = customer.targetSlot;
  let itemId = customer.targetItemId;
  if (slot === null || itemId === null || state.slots[slot] !== itemId) {
    const repicked = pickAcceptedSlotForCurrentCustomer(state, world, data);
    if (!repicked) {
      return { ok: false, state, reason: 'item_not_in_showcase' };
    }
    slot = repicked.slot;
    itemId = repicked.itemId;
  }

  const res = serveCustomer(state.shop, itemId, data);
  if (!res.ok) {
    return { ok: false, state, reason: res.reason };
  }

  const events: Shop3dEvent[] = [];
  const interaction = res.interaction;
  if (interaction) {
    events.push({
      type: 'customerReacted',
      uid: customer.uid,
      customerId: interaction.customerId,
      reaction: interaction.reaction,
      text: interaction.message,
      price: interaction.price,
      counterOffer: interaction.counterOffer,
    });
  }

  // Se entrou em pechincha, o cliente fica no balcão aguardando answerHaggle.
  if (res.state.pendingHaggle !== null) {
    return {
      ok: true,
      state: {
        ...state,
        shop: res.state,
        customer: {
          ...customer,
          targetSlot: slot,
          targetItemId: itemId,
        },
      },
      events,
    };
  }

  const nextSlots = [...state.slots];
  if (interaction?.accepted) {
    nextSlots[slot] = null;
    events.push({
      type: 'saleCompleted',
      uid: customer.uid,
      customerId: interaction.customerId,
      itemId,
      slot,
      paid: interaction.paid,
    });
  }

  return {
    ok: true,
    state: {
      ...state,
      shop: res.state,
      slots: nextSlots,
      customer: {
        ...customer,
        targetSlot: slot,
        targetItemId: itemId,
        phase: 'leaving',
        waypoints: makeLeaveWaypoints(world),
        waypointIndex: 0,
        speed: 0,
        walking: false,
      },
    },
    events,
  };
}

export function answerHaggle(
  state: Shop3dState,
  accept: boolean,
  world: WorldConfig,
  data: ShopData,
): Shop3dActionResult {
  const pending = state.shop.pendingHaggle;
  if (pending === null) {
    return { ok: false, state, reason: 'invalid_customer_action' };
  }

  const res = resolveHaggle(state.shop, accept, data);
  if (!res.ok) {
    return { ok: false, state, reason: res.reason };
  }

  const events: Shop3dEvent[] = [];
  const uid = state.customer?.uid ?? 'shop_npc';
  const interaction = res.interaction;
  if (interaction) {
    events.push({
      type: 'customerReacted',
      uid,
      customerId: interaction.customerId,
      reaction: interaction.reaction,
      text: interaction.message,
      price: interaction.price,
      counterOffer: interaction.counterOffer,
    });
  }

  const nextSlots = [...state.slots];
  if (accept && interaction?.accepted) {
    let soldSlot = state.customer?.targetSlot ?? -1;
    if (soldSlot < 0 || nextSlots[soldSlot] !== pending.itemId) {
      soldSlot = nextSlots.findIndex((id) => id === pending.itemId);
    }
    if (soldSlot >= 0) {
      nextSlots[soldSlot] = null;
    }
    events.push({
      type: 'saleCompleted',
      uid,
      customerId: pending.customerId,
      itemId: pending.itemId,
      slot: soldSlot,
      paid: interaction.paid,
    });
  }

  const nextCustomer: Shop3dCustomer | null = state.customer
    ? {
        ...state.customer,
        phase: 'leaving',
        waypoints: makeLeaveWaypoints(world),
        waypointIndex: 0,
        speed: 0,
        walking: false,
      }
    : null;

  return {
    ok: true,
    state: {
      ...state,
      shop: res.state,
      slots: nextSlots,
      customer: nextCustomer,
    },
    events,
  };
}

export function finishShop3d(state: Shop3dState): ShopResult {
  return finishShop(state.shop);
}

export function shopSlotInteractables(world: WorldConfig): WorldInteractable[] {
  return (world.shelfSlots ?? []).map((s) => ({
    id: String(s.slot),
    kind: 'shelfSlot',
    position: s.position,
    radius: s.radius,
  }));
}

export function shopCustomerInteractables(
  state: Shop3dState,
  npcsConfig: NpcsConfig,
): WorldInteractable[] {
  if (!state.customer) return [];
  return [
    {
      id: state.customer.uid,
      kind: 'npc',
      position: {
        x: state.customer.position.x,
        y: npcsConfig.eyeHeight,
        z: state.customer.position.z,
      },
      radius: npcsConfig.npcRadius + 0.15,
    },
  ];
}

export function getShopCustomerCollisionCircles(
  state: Shop3dState,
  npcsConfig: NpcsConfig,
): FpCircleBlocker[] {
  if (!state.customer || state.customer.yielding) return [];
  return [
    {
      x: state.customer.position.x,
      z: state.customer.position.z,
      radius: npcsConfig.npcRadius,
    },
  ];
}

export function getShopCustomerOccupants(
  state: Shop3dState,
  npcsConfig: NpcsConfig,
): DoorOccupant[] {
  if (!state.customer) return [];
  return [
    {
      x: state.customer.position.x,
      z: state.customer.position.z,
      radius: npcsConfig.npcRadius,
    },
  ];
}

export function validateShop3dWorldConfig(
  world: WorldConfig,
  controls: ControlsConfig,
  npcsConfig: NpcsConfig,
): void {
  if (world.shelfSlots !== undefined) {
    if (world.shelfSlots.length !== SHOP_SLOT_COUNT) {
      throw new Error(`world.json inválido: "shelfSlots" deve ter exatamente ${SHOP_SLOT_COUNT} espaços.`);
    }
    const seen = new Set<number>();
    for (const s of world.shelfSlots) {
      if (!Number.isInteger(s.slot) || s.slot < 0 || s.slot >= SHOP_SLOT_COUNT || seen.has(s.slot)) {
        throw new Error(`world.json inválido: shelfSlot inválido ou duplicado "${s.slot}".`);
      }
      seen.add(s.slot);
      const nums = [s.position.x, s.position.y, s.position.z, s.radius];
      if (!nums.every((n) => Number.isFinite(n)) || s.radius <= 0) {
        throw new Error(`world.json inválido: shelfSlot "${s.slot}" com posição/raio inválido.`);
      }
      // Espaços ficam dentro da loja (x 0..6, z -4..0).
      if (s.position.x < 0 || s.position.x > 6 || s.position.z < -4 || s.position.z > 0) {
        throw new Error(`world.json inválido: shelfSlot "${s.slot}" fora da área da loja.`);
      }
    }
  }

  if (world.shopSlotOrder !== undefined) {
    if (
      world.shopSlotOrder.length !== SHOP_SLOT_COUNT ||
      new Set(world.shopSlotOrder).size !== SHOP_SLOT_COUNT ||
      !world.shopSlotOrder.every((n) => Number.isInteger(n) && n >= 0 && n < SHOP_SLOT_COUNT)
    ) {
      throw new Error('world.json inválido: "shopSlotOrder" deve conter os 9 índices 0..8 sem repetição.');
    }
  }

  if (world.shopSpawn !== undefined) {
    const { x, z } = world.shopSpawn.position;
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(world.shopSpawn.yaw)) {
      throw new Error('world.json inválido: "shopSpawn" com coordenadas inválidas.');
    }
    if (!isPositionValid(x, z, world, controls.playerRadius)) {
      throw new Error('world.json inválido: "shopSpawn" fora de walkable ou colidindo com blocker.');
    }
  }

  if (world.shopPoints !== undefined) {
    const npcWorld = withNpcWalkable(world);
    const pts = world.shopPoints;
    const namedPoints: Array<[string, { x: number; z: number }]> = [
      ['spawn', pts.spawn],
      ['doorOutside', pts.doorOutside],
      ['doorThreshold', pts.doorThreshold],
      ['doorInside', pts.doorInside],
      ['counter', pts.counter],
      ['exit', pts.exit],
      ...pts.shelves.map((p, idx): [string, { x: number; z: number }] => [`shelves[${idx}]`, p]),
    ];
    for (const [label, pt] of namedPoints) {
      if (!isPositionValid(pt.x, pt.z, npcWorld, npcsConfig.npcRadius)) {
        throw new Error(
          `world.json inválido: shopPoints.${label} (${pt.x}, ${pt.z}) fora de walkable ou colidindo com blocker.`,
        );
      }
    }
  }

  if (npcsConfig.shopBrowseTime !== undefined && (!Number.isFinite(npcsConfig.shopBrowseTime) || npcsConfig.shopBrowseTime < 0)) {
    throw new Error('npcs.json inválido: "shopBrowseTime" deve ser finito e >= 0.');
  }
  if (
    npcsConfig.shopCounterWaitMax !== undefined &&
    npcsConfig.shopCounterWaitMax !== null &&
    (!Number.isFinite(npcsConfig.shopCounterWaitMax) || npcsConfig.shopCounterWaitMax <= 0)
  ) {
    throw new Error('npcs.json inválido: "shopCounterWaitMax" deve ser null ou > 0.');
  }
  if (
    npcsConfig.shopAvenuePassersby !== undefined &&
    (!Number.isInteger(npcsConfig.shopAvenuePassersby) || npcsConfig.shopAvenuePassersby < 0)
  ) {
    throw new Error('npcs.json inválido: "shopAvenuePassersby" deve ser inteiro >= 0.');
  }
}
