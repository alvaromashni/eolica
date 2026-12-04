import type {
  ControlsConfig,
  WorldConfig,
  WorldInteractable,
  WorldInteractableKind,
  WorldRect,
} from './types';

export interface FpState {
  position: { x: number; z: number };
  velocity: { x: number; z: number };
  yaw: number;
  pitch: number;
  interactPressed: boolean;
}

export interface FpInput {
  move: { x: number; y: number };
  look: { dx: number; dy: number };
  run: boolean;
  interact: boolean;
}

export interface FpInteractTarget {
  id: string;
  kind: WorldInteractableKind;
}

export interface FpCameraPose {
  position: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
}

export interface FpCircleBlocker {
  x: number;
  z: number;
  radius: number;
}

export interface FpDynamicBlockers {
  rects?: readonly WorldRect[];
  circles?: readonly FpCircleBlocker[];
}

export interface FpInteractOptions {
  excludeKinds?: readonly WorldInteractableKind[];
  excludeIds?: readonly string[];
}

export interface FpStepResult {
  state: FpState;
  target: FpInteractTarget | null;
  interacted: FpInteractTarget | null;
}

const PERIMETER_DIRECTIONS: ReadonlyArray<readonly [number, number]> = Array.from(
  { length: 8 },
  (_, index) => {
    const angle = (index * Math.PI) / 4;
    return [Math.cos(angle), Math.sin(angle)] as const;
  },
);

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function pointInRect(x: number, z: number, rect: WorldRect): boolean {
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

function pointInAnyRect(x: number, z: number, rects: readonly WorldRect[]): boolean {
  for (const rect of rects) {
    if (pointInRect(x, z, rect)) return true;
  }
  return false;
}

function circleIntersectsRect(x: number, z: number, radius: number, rect: WorldRect): boolean {
  const closestX = clamp(x, rect.minX, rect.maxX);
  const closestZ = clamp(z, rect.minZ, rect.maxZ);
  const dx = x - closestX;
  const dz = z - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

function circleIntersectsCircle(
  ax: number,
  az: number,
  aRadius: number,
  bx: number,
  bz: number,
  bRadius: number,
): boolean {
  const dx = ax - bx;
  const dz = az - bz;
  const minDist = aRadius + bRadius;
  return dx * dx + dz * dz < minDist * minDist;
}

export function withNpcWalkable(world: WorldConfig): WorldConfig {
  if (!world.npcWalkable || world.npcWalkable.length === 0) return world;
  return {
    ...world,
    walkable: [...world.walkable, ...world.npcWalkable],
  };
}

export function isPositionValid(
  x: number,
  z: number,
  world: WorldConfig,
  radius: number,
  dynamicBlockers?: FpDynamicBlockers,
): boolean {
  if (!pointInAnyRect(x, z, world.walkable)) return false;
  for (const [dx, dz] of PERIMETER_DIRECTIONS) {
    if (!pointInAnyRect(x + dx * radius, z + dz * radius, world.walkable)) {
      return false;
    }
  }
  for (const blocker of world.blockers) {
    if (circleIntersectsRect(x, z, radius, blocker)) {
      return false;
    }
  }
  if (dynamicBlockers?.rects) {
    for (const blocker of dynamicBlockers.rects) {
      if (circleIntersectsRect(x, z, radius, blocker)) {
        return false;
      }
    }
  }
  if (dynamicBlockers?.circles) {
    for (const circle of dynamicBlockers.circles) {
      if (circleIntersectsCircle(x, z, radius, circle.x, circle.z, circle.radius)) {
        return false;
      }
    }
  }
  return true;
}

function canMoveTo(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  world: WorldConfig,
  radius: number,
  dynamicBlockers?: FpDynamicBlockers,
): boolean {
  if (!isPositionValid(toX, toZ, world, radius, { rects: dynamicBlockers?.rects })) {
    return false;
  }
  if (dynamicBlockers?.circles) {
    for (const circle of dynamicBlockers.circles) {
      if (!circleIntersectsCircle(toX, toZ, radius, circle.x, circle.z, circle.radius)) {
        continue;
      }
      // Se já havia sobreposição leve com o círculo, permite se afastar para nunca travar o jogador.
      const prevDistSq = (fromX - circle.x) ** 2 + (fromZ - circle.z) ** 2;
      const nextDistSq = (toX - circle.x) ** 2 + (toZ - circle.z) ** 2;
      const wasOverlapping = prevDistSq < (radius + circle.radius) ** 2;
      if (!wasOverlapping || nextDistSq <= prevDistSq) {
        return false;
      }
    }
  }
  return true;
}

export function getLookDirection(yaw: number, pitch: number): { x: number; y: number; z: number } {
  const cosPitch = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cosPitch,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cosPitch,
  };
}

export function getCameraPose(state: FpState, config: ControlsConfig): FpCameraPose {
  return {
    position: {
      x: state.position.x,
      y: config.eyeHeight,
      z: state.position.z,
    },
    yaw: state.yaw,
    pitch: state.pitch,
  };
}

export function createFpState(world: WorldConfig, config: ControlsConfig): FpState {
  const pitch = clamp(world.spawn.pitch ?? 0, -config.maxPitch, config.maxPitch);
  return {
    position: {
      x: world.spawn.position.x,
      z: world.spawn.position.z,
    },
    velocity: { x: 0, z: 0 },
    yaw: normalizeAngle(world.spawn.yaw),
    pitch,
    interactPressed: false,
  };
}

export function findInteractable(
  state: FpState,
  world: WorldConfig,
  config: ControlsConfig,
  extra?: readonly WorldInteractable[],
  options?: FpInteractOptions,
): FpInteractTarget | null {
  const eyeX = state.position.x;
  const eyeY = config.eyeHeight;
  const eyeZ = state.position.z;
  const look = getLookDirection(state.yaw, state.pitch);

  const candidates: WorldInteractable[] = [...world.interactables];
  if (world.buildings && world.buildings.length > 0) {
    candidates.push(...world.buildings);
  }
  if (extra && extra.length > 0) {
    candidates.push(...extra);
  }

  const excludedKinds = options?.excludeKinds ? new Set(options.excludeKinds) : null;
  const excludedIds = options?.excludeIds ? new Set(options.excludeIds) : null;

  let bestOther: { target: FpInteractTarget; dist: number; angle: number } | null = null;
  let bestShelfSlot: { target: FpInteractTarget; dist: number; angle: number } | null = null;

  for (const item of candidates) {
    if (excludedKinds?.has(item.kind)) continue;
    if (excludedIds?.has(item.id)) continue;

    const vx = item.position.x - eyeX;
    const vy = item.position.y - eyeY;
    const vz = item.position.z - eyeZ;
    const dist = Math.hypot(vx, vy, vz);
    const surfaceDist = Math.max(0, dist - item.radius);
    if (surfaceDist > config.interactDistance) continue;

    let angle = 0;
    if (dist > 1e-6) {
      const dot = (vx * look.x + vy * look.y + vz * look.z) / dist;
      if (dot <= 0) continue;
      angle = Math.acos(clamp(dot, -1, 1));
    }
    if (angle > config.interactMaxAngle) continue;

    if (item.kind === 'shelfSlot') {
      if (
        bestShelfSlot === null ||
        angle < bestShelfSlot.angle - 1e-9 ||
        (Math.abs(angle - bestShelfSlot.angle) <= 1e-9 && dist < bestShelfSlot.dist - 1e-9) ||
        (Math.abs(angle - bestShelfSlot.angle) <= 1e-9 &&
          Math.abs(dist - bestShelfSlot.dist) <= 1e-9 &&
          item.id < bestShelfSlot.target.id)
      ) {
        bestShelfSlot = { target: { id: item.id, kind: item.kind }, dist, angle };
      }
    } else if (
      bestOther === null ||
      dist < bestOther.dist - 1e-9 ||
      (Math.abs(dist - bestOther.dist) <= 1e-9 && item.id < bestOther.target.id)
    ) {
      bestOther = { target: { id: item.id, kind: item.kind }, dist, angle };
    }
  }

  if (bestShelfSlot && bestOther) {
    return bestShelfSlot.dist <= bestOther.dist ? bestShelfSlot.target : bestOther.target;
  }
  return bestShelfSlot?.target ?? bestOther?.target ?? null;
}

export function stepFp(
  state: FpState,
  input: FpInput,
  dt: number,
  world: WorldConfig,
  config: ControlsConfig,
  extra?: readonly WorldInteractable[],
  dynamicBlockers?: FpDynamicBlockers,
  interactOptions?: FpInteractOptions,
): FpStepResult {
  const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, config.maxStepDt) : 0;

  const yaw = normalizeAngle(state.yaw - input.look.dx);
  const pitch = clamp(state.pitch - input.look.dy, -config.maxPitch, config.maxPitch);

  let moveX = clamp(input.move.x, -1, 1);
  let moveY = clamp(input.move.y, -1, 1);
  const moveLen = Math.hypot(moveX, moveY);
  if (moveLen > 1) {
    moveX /= moveLen;
    moveY /= moveLen;
  }

  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);

  const speed = input.run ? config.runSpeed : config.walkSpeed;
  const targetVx = (forwardX * moveY + rightX * moveX) * speed;
  const targetVz = (forwardZ * moveY + rightZ * moveX) * speed;

  let vx = state.velocity.x;
  let vz = state.velocity.z;
  const rate = moveLen > 0 ? config.acceleration : config.deceleration;
  const dvx = targetVx - vx;
  const dvz = targetVz - vz;
  const deltaSpeed = Math.hypot(dvx, dvz);
  const maxDelta = rate * safeDt;
  if (deltaSpeed <= maxDelta) {
    vx = targetVx;
    vz = targetVz;
  } else if (deltaSpeed > 0) {
    vx += (dvx / deltaSpeed) * maxDelta;
    vz += (dvz / deltaSpeed) * maxDelta;
  }

  let x = state.position.x;
  let z = state.position.z;
  const totalDist = Math.hypot(vx * safeDt, vz * safeDt);
  const subSteps = totalDist > 0
    ? Math.max(1, Math.ceil(totalDist / config.subStepDistance))
    : 1;
  const stepDt = safeDt / subSteps;

  const stepVx = vx;
  const stepVz = vz;
  let lastBlockedX = false;
  let lastBlockedZ = false;

  for (let i = 0; i < subSteps; i += 1) {
    const dx = stepVx * stepDt;
    const dz = stepVz * stepDt;

    if (
      dx !== 0 &&
      dz !== 0 &&
      canMoveTo(x, z, x + dx, z + dz, world, config.playerRadius, dynamicBlockers)
    ) {
      x += dx;
      z += dz;
      lastBlockedX = false;
      lastBlockedZ = false;
      continue;
    }

    let movedX = false;
    let movedZ = false;

    if (dx !== 0 && canMoveTo(x, z, x + dx, z, world, config.playerRadius, dynamicBlockers)) {
      x += dx;
      movedX = true;
    }
    if (dz !== 0 && canMoveTo(x, z, x, z + dz, world, config.playerRadius, dynamicBlockers)) {
      z += dz;
      movedZ = true;
    }

    // Se um eixo deslizou e liberou uma quina, tenta completar o outro eixo no mesmo subpasso.
    if (!movedX && movedZ && dx !== 0) {
      if (canMoveTo(x, z, x + dx, z, world, config.playerRadius, dynamicBlockers)) {
        x += dx;
        movedX = true;
      }
    } else if (!movedZ && movedX && dz !== 0) {
      if (canMoveTo(x, z, x, z + dz, world, config.playerRadius, dynamicBlockers)) {
        z += dz;
        movedZ = true;
      }
    }

    // Assistência leve em quinas/vão de porta: ao encostar reto numa borda onde só um lado está livre, escorrega para o vão.
    if (!movedZ && dz !== 0 && dx === 0) {
      const nudge = Math.min(config.playerRadius * 0.5, Math.abs(dz));
      const canPos =
        canMoveTo(x, z, x + nudge, z, world, config.playerRadius, dynamicBlockers) &&
        canMoveTo(x + nudge, z, x + nudge, z + dz, world, config.playerRadius, dynamicBlockers);
      const canNeg =
        canMoveTo(x, z, x - nudge, z, world, config.playerRadius, dynamicBlockers) &&
        canMoveTo(x - nudge, z, x - nudge, z + dz, world, config.playerRadius, dynamicBlockers);
      if (canPos !== canNeg) {
        x += canPos ? nudge : -nudge;
        z += dz;
        movedZ = true;
      }
    } else if (!movedX && dx !== 0 && dz === 0) {
      const nudge = Math.min(config.playerRadius * 0.5, Math.abs(dx));
      const canPos =
        canMoveTo(x, z, x, z + nudge, world, config.playerRadius, dynamicBlockers) &&
        canMoveTo(x, z + nudge, x + dx, z + nudge, world, config.playerRadius, dynamicBlockers);
      const canNeg =
        canMoveTo(x, z, x, z - nudge, world, config.playerRadius, dynamicBlockers) &&
        canMoveTo(x, z - nudge, x + dx, z - nudge, world, config.playerRadius, dynamicBlockers);
      if (canPos !== canNeg) {
        z += canPos ? nudge : -nudge;
        x += dx;
        movedX = true;
      }
    }

    lastBlockedX = dx !== 0 && !movedX;
    lastBlockedZ = dz !== 0 && !movedZ;
  }

  if (lastBlockedX) vx = 0;
  if (lastBlockedZ) vz = 0;

  const nextState: FpState = {
    position: { x: x === 0 ? 0 : x, z: z === 0 ? 0 : z },
    velocity: { x: vx === 0 ? 0 : vx, z: vz === 0 ? 0 : vz },
    yaw,
    pitch,
    interactPressed: input.interact,
  };

  const target = findInteractable(nextState, world, config, extra, interactOptions);
  const interacted = input.interact && !state.interactPressed ? target : null;

  return { state: nextState, target, interacted };
}

export function validateControlsConfig(config: ControlsConfig): void {
  const positiveFields: Array<[string, number]> = [
    ['walkSpeed', config.walkSpeed],
    ['runSpeed', config.runSpeed],
    ['acceleration', config.acceleration],
    ['deceleration', config.deceleration],
    ['mouseSensitivityYaw', config.mouseSensitivityYaw],
    ['mouseSensitivityPitch', config.mouseSensitivityPitch],
    ['touchSensitivityYaw', config.touchSensitivityYaw],
    ['touchSensitivityPitch', config.touchSensitivityPitch],
    ['maxPitch', config.maxPitch],
    ['eyeHeight', config.eyeHeight],
    ['playerRadius', config.playerRadius],
    ['interactDistance', config.interactDistance],
    ['interactMaxAngle', config.interactMaxAngle],
    ['maxStepDt', config.maxStepDt],
    ['subStepDistance', config.subStepDistance],
    ['joystickMaxRadius', config.joystickMaxRadius],
  ];

  for (const [name, value] of positiveFields) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(`controls.json inválido: "${name}" deve ser finito e > 0.`);
    }
  }
  if (config.runSpeed < config.walkSpeed) {
    throw new Error('controls.json inválido: "runSpeed" deve ser >= "walkSpeed".');
  }
  if (config.maxPitch >= Math.PI / 2) {
    throw new Error('controls.json inválido: "maxPitch" deve ser < π/2.');
  }
  if (!Number.isFinite(config.joystickDeadzone) || config.joystickDeadzone < 0 || config.joystickDeadzone >= 1) {
    throw new Error('controls.json inválido: "joystickDeadzone" deve estar em [0, 1).');
  }
  if (
    config.cameraSmoothing !== undefined &&
    (!Number.isFinite(config.cameraSmoothing) || config.cameraSmoothing <= 0)
  ) {
    throw new Error('controls.json inválido: "cameraSmoothing" deve ser finito e > 0.');
  }
  if (
    config.headBobAmplitude !== undefined &&
    (!Number.isFinite(config.headBobAmplitude) || config.headBobAmplitude < 0)
  ) {
    throw new Error('controls.json inválido: "headBobAmplitude" deve ser finito e >= 0.');
  }
  if (
    config.headBobFrequency !== undefined &&
    (!Number.isFinite(config.headBobFrequency) || config.headBobFrequency <= 0)
  ) {
    throw new Error('controls.json inválido: "headBobFrequency" deve ser finito e > 0.');
  }
}

export function validateWorldConfig(world: WorldConfig, controls: ControlsConfig): void {
  const validateRect = (rect: WorldRect, group: string): void => {
    const nums = [rect.minX, rect.maxX, rect.minZ, rect.maxZ];
    if (!nums.every((n) => Number.isFinite(n))) {
      throw new Error(`world.json inválido: retângulo "${rect.id}" em ${group} contém número inválido.`);
    }
    if (rect.minX >= rect.maxX || rect.minZ >= rect.maxZ) {
      throw new Error(`world.json inválido: retângulo "${rect.id}" em ${group} precisa ter min < max.`);
    }
  };

  if (world.walkable.length === 0) {
    throw new Error('world.json inválido: "walkable" não pode ser vazio.');
  }
  for (const rect of world.walkable) validateRect(rect, 'walkable');
  for (const rect of world.npcWalkable ?? []) validateRect(rect, 'npcWalkable');
  for (const rect of world.blockers) validateRect(rect, 'blockers');

  const seenIds = new Set<string>();
  for (const item of world.interactables) {
    if (!item.id || seenIds.has(item.id)) {
      throw new Error(`world.json inválido: interativo com id duplicado ou vazio "${item.id}".`);
    }
    seenIds.add(item.id);
    const coords = [item.position.x, item.position.y, item.position.z, item.radius];
    if (!coords.every((n) => Number.isFinite(n)) || item.radius <= 0) {
      throw new Error(`world.json inválido: interativo "${item.id}" com posição/raio inválido.`);
    }
  }

  const validBuildingMenus = new Set(['blacksmith', 'mage_tower', 'upgrades', 'gate']);
  for (const building of world.buildings ?? []) {
    if (!building.id || seenIds.has(building.id)) {
      throw new Error(`world.json inválido: prédio com id duplicado ou vazio "${building.id}".`);
    }
    seenIds.add(building.id);
    if (!validBuildingMenus.has(building.menu)) {
      throw new Error(`world.json inválido: prédio "${building.id}" com menu inválido "${building.menu}".`);
    }
    const coords = [building.position.x, building.position.y, building.position.z, building.radius];
    if (!coords.every((n) => Number.isFinite(n)) || building.radius <= 0) {
      throw new Error(`world.json inválido: prédio "${building.id}" com posição/raio inválido.`);
    }
  }

  const { x, z } = world.spawn.position;
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(world.spawn.yaw)) {
    throw new Error('world.json inválido: spawn com coordenadas inválidas.');
  }
  if (!isPositionValid(x, z, world, controls.playerRadius)) {
    throw new Error('world.json inválido: spawn fora de walkable ou colidindo com blocker.');
  }
}
