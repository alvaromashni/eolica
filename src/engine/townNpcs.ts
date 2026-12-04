import { getClosedDoorBlockers, isDoorPassable } from './doors';
import type { DoorOccupant, DoorRequest, DoorState } from './doors';
import { isPositionValid, withNpcWalkable } from './firstPerson';
import type { FpCircleBlocker } from './firstPerson';
import { createRng, restoreRng } from './rng';
import type { Rng } from './rng';
import type {
  NpcRoute,
  NpcsConfig,
  WorldConfig,
  WorldInteractable,
  WorldRect,
} from './types';

export type TownNpcPhase = 'walking' | 'waitingDoor' | 'browsing' | 'atCounter' | 'leaving';

export interface TownNpc {
  uid: string;
  customerId: string;
  routeId: string;
  waypointIndex: number;
  position: { x: number; z: number };
  heading: number;
  speed?: number;
  walking: boolean;
  phase: TownNpcPhase;
  pauseTimer: number;
  inShop: boolean;
  pressTimer: number;
  yielding: boolean;
}

export interface TownNpcsState {
  rngState: number;
  nextUid: number;
  spawnTimer: number;
  npcs: TownNpc[];
}

export type TownNpcEvent =
  | { type: 'npcSpawned'; uid: string; customerId: string; routeId: string }
  | { type: 'npcEnteredShop'; uid: string; customerId: string }
  | { type: 'npcAtShelf'; uid: string; customerId: string }
  | { type: 'npcAtCounter'; uid: string; customerId: string }
  | { type: 'npcLeftShop'; uid: string; customerId: string }
  | { type: 'npcRemoved'; uid: string; customerId: string };

export interface TownNpcPlayer {
  x: number;
  z: number;
  radius: number;
}

export interface TownNpcsStepResult {
  state: TownNpcsState;
  events: TownNpcEvent[];
  doorRequests: DoorRequest[];
}

const SHOP_ENTER_Z = -0.25;
const SHOP_EXIT_Z = 0.35;
const MAX_STEP_DT = 0.1;
const DEFAULT_NPC_ACCELERATION = 3.2;
const DEFAULT_NPC_TURN_SPEED = 5.5;
const DEFAULT_NPC_CORNER_RADIUS = 0.75;
// The route pace matches the character's gait instead of accelerating short
// wizard/collector steps into a rapid shuffle to keep up with the adventurer.
const WALK_PACE: Record<string, number> = { mago: .55, colecionador: .65, nobre: .90 };

export function shortestAngleDiff(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function stepAngle(current: number, target: number, maxDelta: number): number {
  const diff = shortestAngleDiff(current, target);
  if (Math.abs(diff) <= maxDelta) {
    return Math.atan2(Math.sin(target), Math.cos(target));
  }
  const next = current + Math.sign(diff) * maxDelta;
  return Math.atan2(Math.sin(next), Math.cos(next));
}

export function isCornerCutClear(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  world: WorldConfig,
  radius: number,
  closedDoorBlockers: readonly WorldRect[],
): boolean {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const dist = Math.hypot(dx, dz);
  if (dist <= 1e-5) return true;
  const ux = dx / dist;
  const uz = dz / dist;
  const checkDist = Math.min(dist, 1.6);
  const step = Math.max(0.25, radius);
  for (let d = step; d <= checkDist + 1e-6; d += step) {
    const px = fromX + ux * Math.min(d, checkDist);
    const pz = fromZ + uz * Math.min(d, checkDist);
    if (!isPositionValid(px, pz, world, radius, { rects: closedDoorBlockers })) {
      return false;
    }
  }
  return true;
}

function rectCenter(rect: WorldRect): { x: number; z: number } {
  return {
    x: (rect.minX + rect.maxX) / 2,
    z: (rect.minZ + rect.maxZ) / 2,
  };
}

function pickWeightedRoute(routes: readonly NpcRoute[], rng: Rng): NpcRoute {
  let total = 0;
  for (const route of routes) {
    total += route.weight;
  }
  let roll = rng.next() * total;
  for (const route of routes) {
    roll -= route.weight;
    if (roll <= 0) return route;
  }
  return routes[routes.length - 1]!;
}

function isClearOfCircles(
  x: number,
  z: number,
  radius: number,
  circles: ReadonlyArray<{ x: number; z: number; radius: number }>,
): boolean {
  for (const c of circles) {
    const dx = x - c.x;
    const dz = z - c.z;
    const minDist = radius + c.radius;
    if (dx * dx + dz * dz < minDist * minDist) {
      return false;
    }
  }
  return true;
}

function headingFromDelta(dx: number, dz: number, fallback: number): number {
  if (Math.hypot(dx, dz) < 1e-6) return fallback;
  return Math.atan2(dx, dz);
}

function normalizeZero(n: number): number {
  return n === 0 ? 0 : n;
}

export function createTownNpcs(
  seed: number,
  world: WorldConfig,
  npcsConfig: NpcsConfig,
  customerIds: readonly string[],
): TownNpcsState {
  const rng = createRng(seed);
  const routes = world.npcRoutes ?? [];
  const npcs: TownNpc[] = [];
  let nextUid = 1;

  if (routes.length === 0 || customerIds.length === 0) {
    return {
      rngState: rng.getState(),
      nextUid,
      spawnTimer: 0,
      npcs,
    };
  }

  const npcWorld = withNpcWalkable(world);
  const targetInitial = Math.min(npcsConfig.initialCount, npcsConfig.maxConcurrent);
  for (let i = 0; i < targetInitial; i += 1) {
    const route = pickWeightedRoute(routes, rng);
    const customerId = rng.pick(customerIds);
    const wp0 = route.waypoints[0]!;
    // Se a rota nasce dentro de um túnel oculto (fora de world.walkable), distribui os NPCs iniciais
    // no primeiro trecho visível da avenida (wp1 -> wp2) para não ficarem empilhados no túnel no quadro 0.
    const startsInTunnel =
      route.waypoints.length > 2 && !isPositionValid(wp0.x, wp0.z, world, npcsConfig.npcRadius);
    const segStartIdx = startsInTunnel ? 1 : 0;
    const segEndIdx = Math.min(route.waypoints.length - 1, segStartIdx + 1);
    const wpStart = route.waypoints[segStartIdx]!;
    const wpEnd = route.waypoints[segEndIdx]!;

    // Distribui NPCs iniciais ao longo do trecho escolhido (sempre fora da loja) para que já apareçam na calçada.
    const t = Math.min(0.75, 0.15 + i * 0.22);
    let spawnX = wpStart.x + (wpEnd.x - wpStart.x) * t;
    let spawnZ = wpStart.z + (wpEnd.z - wpStart.z) * t;
    let nextIdx = segEndIdx;
    if (
      spawnZ < SHOP_EXIT_Z ||
      !isPositionValid(spawnX, spawnZ, npcWorld, npcsConfig.npcRadius) ||
      !isClearOfCircles(
        spawnX,
        spawnZ,
        npcsConfig.npcRadius,
        npcs.map((n) => ({ x: n.position.x, z: n.position.z, radius: npcsConfig.npcRadius })),
      )
    ) {
      spawnX = wp0.x;
      spawnZ = wp0.z;
      nextIdx = route.waypoints.length > 1 ? 1 : 0;
    }

    if (
      !isClearOfCircles(
        spawnX,
        spawnZ,
        npcsConfig.npcRadius,
        npcs.map((n) => ({ x: n.position.x, z: n.position.z, radius: npcsConfig.npcRadius })),
      )
    ) {
      continue;
    }

    const target = route.waypoints[nextIdx]!;
    const pace = WALK_PACE[customerId] ?? 1;
    npcs.push({
      uid: `npc_${nextUid}`,
      customerId,
      routeId: route.id,
      waypointIndex: nextIdx,
      position: { x: normalizeZero(spawnX), z: normalizeZero(spawnZ) },
      heading: headingFromDelta(target.x - spawnX, target.z - spawnZ, 0),
      speed: normalizeZero(npcsConfig.walkSpeed * pace),
      walking: true,
      phase: 'walking',
      pauseTimer: 0,
      inShop: false,
      pressTimer: 0,
      yielding: false,
    });
    nextUid += 1;
  }

  return {
    rngState: rng.getState(),
    nextUid,
    spawnTimer: 0,
    npcs,
  };
}

export function stepTownNpcs(
  state: TownNpcsState,
  dt: number,
  player: TownNpcPlayer | null,
  doors: readonly DoorState[],
  world: WorldConfig,
  npcsConfig: NpcsConfig,
  customerIds: readonly string[],
): TownNpcsStepResult {
  const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, MAX_STEP_DT) : 0;
  const rng = restoreRng(state.rngState);
  const npcWorld = withNpcWalkable(world);
  const routes = world.npcRoutes ?? [];
  const routesById = new Map<string, NpcRoute>(routes.map((r) => [r.id, r]));
  const closedDoorBlockers = getClosedDoorBlockers(doors, world);
  const worldDoors = world.doors ?? [];
  const acceleration = npcsConfig.acceleration ?? DEFAULT_NPC_ACCELERATION;
  const turnSpeed = npcsConfig.turnSpeed ?? DEFAULT_NPC_TURN_SPEED;
  const cornerRadius = npcsConfig.cornerRadius ?? DEFAULT_NPC_CORNER_RADIUS;
  const maxTurn = turnSpeed * safeDt;

  const events: TownNpcEvent[] = [];
  const requestedDoors = new Set<string>();
  const doorRequests: DoorRequest[] = [];
  const requestDoorOpen = (doorId: string): void => {
    if (requestedDoors.has(doorId)) return;
    requestedDoors.add(doorId);
    doorRequests.push({ doorId, action: 'open' });
  };

  // Trabalhamos em cópias imutáveis para manter a pureza do estado anterior.
  const working: Array<TownNpc | null> = state.npcs.map((npc) => ({
    ...npc,
    position: { ...npc.position },
  }));

  for (let i = 0; i < working.length; i += 1) {
    const npc = working[i];
    if (!npc) continue;

    const route = routesById.get(npc.routeId);
    if (!route || route.waypoints.length === 0) {
      events.push({ type: 'npcRemoved', uid: npc.uid, customerId: npc.customerId });
      working[i] = null;
      continue;
    }

    // Atualiza lógica de ceder passagem quando o jogador encosta no NPC.
    if (player) {
      const dPlayer = Math.hypot(npc.position.x - player.x, npc.position.z - player.z);
      const touchDist = npcsConfig.npcRadius + player.radius + 0.18;
      const clearDist = npcsConfig.npcRadius + player.radius + 0.45;
      if (dPlayer <= touchDist) {
        npc.pressTimer += safeDt;
        if (npc.pressTimer >= npcsConfig.yieldAfterSeconds) {
          npc.yielding = true;
        }
      } else {
        npc.pressTimer = Math.max(0, npc.pressTimer - safeDt * 2);
        if (npc.yielding && dPlayer > clearDist) {
          npc.yielding = false;
          npc.pressTimer = 0;
        }
      }
    } else {
      npc.pressTimer = 0;
      npc.yielding = false;
    }

    const pace = WALK_PACE[npc.customerId] ?? 1;
    const maxSpeed = npcsConfig.walkSpeed * pace;
    const effectiveAccel = acceleration * pace;
    let currentSpeed = npc.speed ?? 0;

    // Se está pausado em prateleira ou balcão.
    if (npc.pauseTimer > 0) {
      npc.pauseTimer = Math.max(0, npc.pauseTimer - safeDt);
      npc.walking = false;
      npc.speed = normalizeZero(Math.max(0, currentSpeed - effectiveAccel * 2 * safeDt));
      if (npc.phase === 'browsing') {
        npc.heading = stepAngle(npc.heading, Math.PI, maxTurn);
      } else if (npc.phase === 'atCounter') {
        npc.heading = stepAngle(npc.heading, Math.PI / 2, maxTurn);
      }
      if (npc.pauseTimer <= 0) {
        npc.waypointIndex += 1;
        if (npc.waypointIndex >= route.waypoints.length) {
          events.push({ type: 'npcRemoved', uid: npc.uid, customerId: npc.customerId });
          working[i] = null;
          continue;
        }
        npc.phase = npc.phase === 'atCounter' ? 'leaving' : 'walking';
        npc.speed = 0;
      }
      continue;
    }

    let wp = route.waypoints[npc.waypointIndex];
    if (!wp) {
      events.push({ type: 'npcRemoved', uid: npc.uid, customerId: npc.customerId });
      working[i] = null;
      continue;
    }

    let dx = wp.x - npc.position.x;
    let dz = wp.z - npc.position.z;
    let distToWp = Math.hypot(dx, dz);

    // Arredonda curvas em waypoints intermediários sem ação de parada.
    if (
      !wp.action &&
      npc.waypointIndex < route.waypoints.length - 1 &&
      cornerRadius > npcsConfig.waypointThreshold &&
      distToWp <= cornerRadius
    ) {
      const nextWp = route.waypoints[npc.waypointIndex + 1]!;
      if (
        isCornerCutClear(
          npc.position.x,
          npc.position.z,
          nextWp.x,
          nextWp.z,
          npcWorld,
          npcsConfig.npcRadius,
          closedDoorBlockers,
        )
      ) {
        npc.waypointIndex += 1;
        wp = nextWp;
        dx = wp.x - npc.position.x;
        dz = wp.z - npc.position.z;
        distToWp = Math.hypot(dx, dz);
      }
    }

    // Verifica chegada no waypoint atual.
    if (distToWp <= npcsConfig.waypointThreshold) {
      if (wp.action === 'shelf') {
        npc.phase = 'browsing';
        npc.walking = false;
        npc.speed = 0;
        npc.heading = stepAngle(npc.heading, Math.PI, maxTurn);
        npc.pauseTimer =
          npcsConfig.shelfPause.min +
          rng.next() * Math.max(0, npcsConfig.shelfPause.max - npcsConfig.shelfPause.min);
        events.push({ type: 'npcAtShelf', uid: npc.uid, customerId: npc.customerId });
        continue;
      }
      if (wp.action === 'counter') {
        npc.phase = 'atCounter';
        npc.walking = false;
        npc.speed = 0;
        npc.heading = stepAngle(npc.heading, Math.PI / 2, maxTurn);
        npc.pauseTimer =
          npcsConfig.counterPause.min +
          rng.next() * Math.max(0, npcsConfig.counterPause.max - npcsConfig.counterPause.min);
        events.push({ type: 'npcAtCounter', uid: npc.uid, customerId: npc.customerId });
        continue;
      }

      // Waypoint de porta: pede abertura e só avança para o próximo ponto quando a porta estiver passável.
      if (wp.action === 'door') {
        let blockedByClosedDoor = false;
        for (const door of worldDoors) {
          const center = rectCenter(door.blockerWhenClosed);
          if (Math.hypot(npc.position.x - center.x, npc.position.z - center.z) <= npcsConfig.doorTriggerDistance + 0.5) {
            if (!isDoorPassable(doors, door.id)) {
              requestDoorOpen(door.id);
              blockedByClosedDoor = true;
              npc.phase = 'waitingDoor';
              npc.walking = false;
              npc.speed = normalizeZero(Math.max(0, currentSpeed - effectiveAccel * 2 * safeDt));
              npc.heading = stepAngle(
                npc.heading,
                headingFromDelta(center.x - npc.position.x, center.z - npc.position.z, npc.heading),
                maxTurn,
              );
            }
          }
        }
        if (blockedByClosedDoor) {
          continue;
        }
      }

      npc.waypointIndex += 1;
      if (npc.waypointIndex >= route.waypoints.length) {
        events.push({ type: 'npcRemoved', uid: npc.uid, customerId: npc.customerId });
        working[i] = null;
      }
      continue;
    }

    // Antes de andar, verifica se há porta fechada no caminho imediato.
    const dirX = dx / distToWp;
    const dirZ = dz / distToWp;
    let waitingDoor = false;
    for (const door of worldDoors) {
      const center = rectCenter(door.blockerWhenClosed);
      const toDoorX = center.x - npc.position.x;
      const toDoorZ = center.z - npc.position.z;
      const distDoor = Math.hypot(toDoorX, toDoorZ);
      if (distDoor <= npcsConfig.doorTriggerDistance) {
        const approaching = (toDoorX * dirX + toDoorZ * dirZ) > 0.15;
        if (approaching && !isDoorPassable(doors, door.id)) {
          requestDoorOpen(door.id);
          waitingDoor = true;
          npc.phase = 'waitingDoor';
          npc.walking = false;
          npc.speed = normalizeZero(Math.max(0, currentSpeed - effectiveAccel * 2 * safeDt));
          npc.heading = stepAngle(
            npc.heading,
            headingFromDelta(toDoorX, toDoorZ, npc.heading),
            maxTurn,
          );
          break;
        }
      }
    }
    if (waitingDoor) {
      continue;
    }

    // Calcula desvio tangencial suave (preferência pela direita) para jogador e outros NPCs.
    let steerX = dirX;
    let steerZ = dirZ;
    const rightX = -dirZ;
    const rightZ = dirX;
    let speedFactor = 1;

    const otherCircles: Array<{ x: number; z: number; radius: number }> = [];
    for (let j = 0; j < working.length; j += 1) {
      if (j === i) continue;
      const other = working[j];
      if (!other) continue;
      otherCircles.push({
        x: other.position.x,
        z: other.position.z,
        radius: npcsConfig.npcRadius,
      });
    }
    if (player && !npc.yielding) {
      otherCircles.push({
        x: player.x,
        z: player.z,
        radius: player.radius,
      });
    }

    for (const obstacle of otherCircles) {
      const toObsX = obstacle.x - npc.position.x;
      const toObsZ = obstacle.z - npc.position.z;
      const distObs = Math.hypot(toObsX, toObsZ);
      if (distObs > 1e-5 && distObs < npcsConfig.avoidDistance) {
        const obsDirX = toObsX / distObs;
        const obsDirZ = toObsZ / distObs;
        const aheadDot = obsDirX * dirX + obsDirZ * dirZ;
        if (aheadDot > -0.25) {
          const prox = (npcsConfig.avoidDistance - distObs) / npcsConfig.avoidDistance;
          const latDot = obsDirX * rightX + obsDirZ * rightZ;
          // Regra de mão direita: encontros frontais desviam para a direita de cada agente.
          const sideSign = latDot > 0.35 ? -1 : 1;
          const tangentWeight = prox * npcsConfig.avoidStrength;
          steerX += rightX * sideSign * tangentWeight;
          steerZ += rightZ * sideSign * tangentWeight;

          const closeDist = npcsConfig.npcRadius + obstacle.radius + 0.16;
          if (distObs < closeDist) {
            const sepWeight = ((closeDist - distObs) / closeDist) * 0.6;
            steerX -= obsDirX * sepWeight;
            steerZ -= obsDirZ * sepWeight;
          }
          if (aheadDot > 0.2) {
            speedFactor = Math.min(speedFactor, 1 - 0.35 * prox * aheadDot);
          }
        }
      }
    }

    const steerLen = Math.hypot(steerX, steerZ);
    const baseDirX = steerLen > 1e-5 ? steerX / steerLen : dirX;
    const baseDirZ = steerLen > 1e-5 ? steerZ / steerLen : dirZ;

    // Acelera e desacelera suavemente (frenagem progressiva ao se aproximar de pontos de parada).
    const willStopAtWp = wp.action === 'shelf' || wp.action === 'counter' || wp.action === 'door';
    let targetSpeed = maxSpeed * speedFactor;
    if (willStopAtWp) {
      const brakeSpeed = Math.sqrt(2 * effectiveAccel * Math.max(0, distToWp));
      targetSpeed = Math.min(targetSpeed, Math.max(maxSpeed * 0.25, brakeSpeed));
    }
    if (currentSpeed < targetSpeed) {
      currentSpeed = Math.min(targetSpeed, currentSpeed + effectiveAccel * safeDt);
    } else {
      currentSpeed = Math.max(targetSpeed, currentSpeed - effectiveAccel * safeDt);
    }
    const stepDist = Math.min(distToWp, currentSpeed * safeDt);

    // Tenta a direção desviada; se bloqueada, tenta ângulos laterais (preferindo direita).
    const candidateAngles = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35];
    let moved = false;
    for (const offset of candidateAngles) {
      const cos = Math.cos(offset);
      const sin = Math.sin(offset);
      const vx = baseDirX * cos - baseDirZ * sin;
      const vz = baseDirX * sin + baseDirZ * cos;
      const nx = npc.position.x + vx * stepDist;
      const nz = npc.position.z + vz * stepDist;

      if (!isPositionValid(nx, nz, npcWorld, npcsConfig.npcRadius, { rects: closedDoorBlockers })) {
        continue;
      }
      if (!isClearOfCircles(nx, nz, npcsConfig.npcRadius, otherCircles)) {
        // Permite se afastar caso já estivesse sobreposto.
        const wasOverlapping = !isClearOfCircles(npc.position.x, npc.position.z, npcsConfig.npcRadius, otherCircles);
        if (!wasOverlapping) continue;
        let gettingCloser = false;
        for (const obs of otherCircles) {
          const prevD = (npc.position.x - obs.x) ** 2 + (npc.position.z - obs.z) ** 2;
          const nextD = (nx - obs.x) ** 2 + (nz - obs.z) ** 2;
          if (prevD < (npcsConfig.npcRadius + obs.radius) ** 2 && nextD < prevD) {
            gettingCloser = true;
            break;
          }
        }
        if (gettingCloser) continue;
      }

      const desiredHeading = headingFromDelta(nx - npc.position.x, nz - npc.position.z, npc.heading);
      npc.heading = stepAngle(npc.heading, desiredHeading, maxTurn);
      npc.position.x = normalizeZero(nx);
      npc.position.z = normalizeZero(nz);
      npc.speed = normalizeZero(currentSpeed);
      npc.walking = currentSpeed > 0.02;
      if (npc.phase === 'waitingDoor') {
        npc.phase = 'walking';
      }
      moved = true;
      break;
    }

    if (!moved) {
      npc.speed = normalizeZero(Math.max(0, currentSpeed - effectiveAccel * 2 * safeDt));
      npc.walking = false;
    }

    // Eventos de entrada e saída da loja.
    if (!npc.inShop && npc.position.z < SHOP_ENTER_Z) {
      npc.inShop = true;
      events.push({ type: 'npcEnteredShop', uid: npc.uid, customerId: npc.customerId });
    } else if (npc.inShop && npc.position.z > SHOP_EXIT_Z) {
      npc.inShop = false;
      events.push({ type: 'npcLeftShop', uid: npc.uid, customerId: npc.customerId });
    }
  }

  const nextNpcs = working.filter((n): n is TownNpc => n !== null);
  let nextUid = state.nextUid;
  let spawnTimer = state.spawnTimer;

  // Spawna novos NPCs respeitando maxConcurrent e spawnInterval.
  if (routes.length > 0 && customerIds.length > 0 && nextNpcs.length < npcsConfig.maxConcurrent) {
    spawnTimer += safeDt;
    if (spawnTimer >= npcsConfig.spawnInterval) {
      spawnTimer -= npcsConfig.spawnInterval;
      const route = pickWeightedRoute(routes, rng);
      const customerId = rng.pick(customerIds);
      const wp0 = route.waypoints[0]!;
      const wp1 = route.waypoints[1] ?? wp0;
      const occupied = nextNpcs.map((n) => ({
        x: n.position.x,
        z: n.position.z,
        radius: npcsConfig.npcRadius,
      }));
      if (player) {
        occupied.push({ x: player.x, z: player.z, radius: player.radius });
      }
      if (
        isPositionValid(wp0.x, wp0.z, npcWorld, npcsConfig.npcRadius) &&
        isClearOfCircles(wp0.x, wp0.z, npcsConfig.npcRadius, occupied)
      ) {
        const spawned: TownNpc = {
          uid: `npc_${nextUid}`,
          customerId,
          routeId: route.id,
          waypointIndex: route.waypoints.length > 1 ? 1 : 0,
          position: { x: normalizeZero(wp0.x), z: normalizeZero(wp0.z) },
          heading: headingFromDelta(wp1.x - wp0.x, wp1.z - wp0.z, 0),
          speed: 0,
          walking: false,
          phase: 'walking',
          pauseTimer: 0,
          inShop: false,
          pressTimer: 0,
          yielding: false,
        };
        nextUid += 1;
        nextNpcs.push(spawned);
        events.push({
          type: 'npcSpawned',
          uid: spawned.uid,
          customerId: spawned.customerId,
          routeId: spawned.routeId,
        });
      }
    }
  } else {
    spawnTimer = 0;
  }

  return {
    state: {
      rngState: rng.getState(),
      nextUid,
      spawnTimer,
      npcs: nextNpcs,
    },
    events,
    doorRequests,
  };
}

export function npcInteractables(
  state: TownNpcsState,
  npcsConfig: NpcsConfig,
): WorldInteractable[] {
  return state.npcs.map((npc) => ({
    id: npc.uid,
    kind: 'npc',
    position: {
      x: npc.position.x,
      y: npcsConfig.eyeHeight,
      z: npc.position.z,
    },
    radius: npcsConfig.npcRadius + 0.15,
  }));
}

export function getNpcCollisionCircles(
  state: TownNpcsState,
  npcsConfig: NpcsConfig,
): FpCircleBlocker[] {
  const circles: FpCircleBlocker[] = [];
  for (const npc of state.npcs) {
    if (npc.yielding) continue;
    circles.push({
      x: npc.position.x,
      z: npc.position.z,
      radius: npcsConfig.npcRadius,
    });
  }
  return circles;
}

export function getNpcOccupants(
  state: TownNpcsState,
  npcsConfig: NpcsConfig,
): DoorOccupant[] {
  return state.npcs.map((npc) => ({
    x: npc.position.x,
    z: npc.position.z,
    radius: npcsConfig.npcRadius,
  }));
}

export function validateNpcsConfig(config: NpcsConfig): void {
  const positiveFields: Array<[string, number]> = [
    ['maxConcurrent', config.maxConcurrent],
    ['spawnInterval', config.spawnInterval],
    ['walkSpeed', config.walkSpeed],
    ['npcRadius', config.npcRadius],
    ['waypointThreshold', config.waypointThreshold],
    ['avoidDistance', config.avoidDistance],
    ['avoidStrength', config.avoidStrength],
    ['yieldAfterSeconds', config.yieldAfterSeconds],
    ['doorTriggerDistance', config.doorTriggerDistance],
    ['eyeHeight', config.eyeHeight],
  ];
  for (const [name, value] of positiveFields) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(`npcs.json inválido: "${name}" deve ser finito e > 0.`);
    }
  }
  if (!Number.isInteger(config.initialCount) || config.initialCount < 0 || config.initialCount > config.maxConcurrent) {
    throw new Error('npcs.json inválido: "initialCount" deve ser inteiro entre 0 e maxConcurrent.');
  }
  if (
    !Number.isFinite(config.shelfPause.min) ||
    !Number.isFinite(config.shelfPause.max) ||
    config.shelfPause.min < 0 ||
    config.shelfPause.max < config.shelfPause.min
  ) {
    throw new Error('npcs.json inválido: "shelfPause" inválido.');
  }
  if (
    !Number.isFinite(config.counterPause.min) ||
    !Number.isFinite(config.counterPause.max) ||
    config.counterPause.min < 0 ||
    config.counterPause.max < config.counterPause.min
  ) {
    throw new Error('npcs.json inválido: "counterPause" inválido.');
  }
  if (
    config.acceleration !== undefined &&
    (!Number.isFinite(config.acceleration) || config.acceleration <= 0)
  ) {
    throw new Error('npcs.json inválido: "acceleration" deve ser finito e > 0.');
  }
  if (
    config.turnSpeed !== undefined &&
    (!Number.isFinite(config.turnSpeed) || config.turnSpeed <= 0)
  ) {
    throw new Error('npcs.json inválido: "turnSpeed" deve ser finito e > 0.');
  }
  if (
    config.cornerRadius !== undefined &&
    (!Number.isFinite(config.cornerRadius) || config.cornerRadius < 0)
  ) {
    throw new Error('npcs.json inválido: "cornerRadius" deve ser finito e >= 0.');
  }
}

export function validateWorldNpcRoutes(world: WorldConfig, npcsConfig: NpcsConfig): void {
  const npcWorld = withNpcWalkable(world);
  const seenIds = new Set<string>();
  for (const route of world.npcRoutes ?? []) {
    if (!route.id || seenIds.has(route.id)) {
      throw new Error(`world.json inválido: rota de NPC com id duplicado ou vazio "${route.id}".`);
    }
    seenIds.add(route.id);
    if (!Number.isFinite(route.weight) || route.weight <= 0) {
      throw new Error(`world.json inválido: rota "${route.id}" precisa de weight > 0.`);
    }
    if (route.waypoints.length < 2) {
      throw new Error(`world.json inválido: rota "${route.id}" precisa de ao menos 2 waypoints.`);
    }
    let hasDoorAction = false;
    let hasInsidePoint = false;
    for (let idx = 0; idx < route.waypoints.length; idx += 1) {
      const wp = route.waypoints[idx]!;
      if (!Number.isFinite(wp.x) || !Number.isFinite(wp.z)) {
        throw new Error(`world.json inválido: waypoint ${idx} da rota "${route.id}" tem coordenada inválida.`);
      }
      if (!isPositionValid(wp.x, wp.z, npcWorld, npcsConfig.npcRadius)) {
        throw new Error(
          `world.json inválido: waypoint ${idx} (${wp.x}, ${wp.z}) da rota "${route.id}" está fora de walkable ou colide com blocker.`,
        );
      }
      if (wp.action === 'door') hasDoorAction = true;
      if (wp.z < SHOP_ENTER_Z) hasInsidePoint = true;
    }
    if (route.kind === 'shop' && (!hasDoorAction || !hasInsidePoint)) {
      throw new Error(
        `world.json inválido: rota de loja "${route.id}" precisa passar pela porta e entrar na loja.`,
      );
    }
  }
}
