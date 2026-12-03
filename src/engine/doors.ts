import type { WorldConfig, WorldDoor, WorldRect } from './types';

export interface DoorState {
  id: string;
  open: boolean;
  progress: number;
  idleTimer: number;
}

export interface DoorRequest {
  doorId: string;
  action: 'open' | 'close' | 'toggle';
}

export interface DoorOccupant {
  x: number;
  z: number;
  radius: number;
}

export const DOOR_PASSABLE_PROGRESS = 0.85;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function circleIntersectsRect(x: number, z: number, radius: number, rect: WorldRect): boolean {
  const closestX = clamp(x, rect.minX, rect.maxX);
  const closestZ = clamp(z, rect.minZ, rect.maxZ);
  const dx = x - closestX;
  const dz = z - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

export function createDoorsState(world: WorldConfig): DoorState[] {
  return (world.doors ?? []).map((door) => ({
    id: door.id,
    open: door.initialOpen,
    progress: door.initialOpen ? 1 : 0,
    idleTimer: 0,
  }));
}

export function isDoorOccupied(door: WorldDoor, occupants: readonly DoorOccupant[]): boolean {
  for (const occupant of occupants) {
    if (circleIntersectsRect(occupant.x, occupant.z, occupant.radius, door.blockerWhenClosed)) {
      return true;
    }
  }
  return false;
}

export function stepDoors(
  doors: readonly DoorState[],
  dt: number,
  requests: readonly DoorRequest[],
  occupants: readonly DoorOccupant[],
  world: WorldConfig,
): DoorState[] {
  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const defsById = new Map<string, WorldDoor>();
  for (const def of world.doors ?? []) {
    defsById.set(def.id, def);
  }

  return doors.map((door) => {
    const def = defsById.get(door.id);
    if (!def) {
      return { ...door };
    }

    const occupied = isDoorOccupied(def, occupants);
    let open = door.open;
    let idleTimer = door.idleTimer;

    for (const req of requests) {
      if (req.doorId !== door.id) continue;
      if (req.action === 'open') {
        open = true;
        idleTimer = 0;
      } else if (req.action === 'close') {
        if (!occupied) {
          open = false;
          idleTimer = 0;
        }
      } else if (req.action === 'toggle') {
        if (open) {
          if (!occupied) {
            open = false;
            idleTimer = 0;
          }
        } else {
          open = true;
          idleTimer = 0;
        }
      }
    }

    if (open) {
      if (occupied) {
        idleTimer = 0;
      } else if (def.autoCloseDelay > 0) {
        idleTimer += safeDt;
        if (idleTimer >= def.autoCloseDelay) {
          open = false;
          idleTimer = 0;
        }
      }
    } else {
      idleTimer = 0;
    }

    const target = open ? 1 : 0;
    let progress = door.progress;
    if (def.transitionTime <= 0) {
      progress = target;
    } else if (safeDt > 0) {
      const step = safeDt / def.transitionTime;
      if (progress < target) {
        progress = Math.min(target, progress + step);
      } else if (progress > target) {
        progress = Math.max(target, progress - step);
      }
    }

    return {
      id: door.id,
      open,
      progress,
      idleTimer,
    };
  });
}

export function getClosedDoorBlockers(
  doors: readonly DoorState[],
  world: WorldConfig,
): WorldRect[] {
  const defsById = new Map<string, WorldDoor>();
  for (const def of world.doors ?? []) {
    defsById.set(def.id, def);
  }

  const blockers: WorldRect[] = [];
  for (const door of doors) {
    if (!door.open || door.progress < DOOR_PASSABLE_PROGRESS) {
      const def = defsById.get(door.id);
      if (def) {
        blockers.push(def.blockerWhenClosed);
      }
    }
  }
  return blockers;
}

export function isDoorPassable(doors: readonly DoorState[], doorId: string): boolean {
  const door = doors.find((d) => d.id === doorId);
  if (!door) return true;
  return door.open && door.progress >= DOOR_PASSABLE_PROGRESS;
}

export function validateDoorsConfig(world: WorldConfig): void {
  const seenIds = new Set<string>();
  for (const door of world.doors ?? []) {
    if (!door.id || seenIds.has(door.id)) {
      throw new Error(`world.json inválido: porta com id duplicado ou vazio "${door.id}".`);
    }
    seenIds.add(door.id);
    const rect = door.blockerWhenClosed;
    const nums = [rect.minX, rect.maxX, rect.minZ, rect.maxZ];
    if (!nums.every((n) => Number.isFinite(n)) || rect.minX >= rect.maxX || rect.minZ >= rect.maxZ) {
      throw new Error(`world.json inválido: blockerWhenClosed da porta "${door.id}" inválido.`);
    }
    if (!Number.isFinite(door.transitionTime) || door.transitionTime < 0) {
      throw new Error(`world.json inválido: transitionTime da porta "${door.id}" inválido.`);
    }
    if (!Number.isFinite(door.autoCloseDelay) || door.autoCloseDelay < 0) {
      throw new Error(`world.json inválido: autoCloseDelay da porta "${door.id}" inválido.`);
    }
  }
}
