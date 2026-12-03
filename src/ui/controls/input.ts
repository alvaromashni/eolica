import type { FpInput } from '../../engine/firstPerson';
import type { ControlsConfig } from '../../engine/types';

export interface InputSource {
  read(): FpInput;
  reset(): void;
  destroy(): void;
}

export function keysToMove(pressed: ReadonlySet<string>): { x: number; y: number } {
  let x = 0;
  let y = 0;
  if (pressed.has('KeyW') || pressed.has('ArrowUp')) y += 1;
  if (pressed.has('KeyS') || pressed.has('ArrowDown')) y -= 1;
  if (pressed.has('KeyD') || pressed.has('ArrowRight')) x += 1;
  if (pressed.has('KeyA') || pressed.has('ArrowLeft')) x -= 1;

  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x, y };
}

export function joystickDeltaToMove(
  dx: number,
  dy: number,
  config: Pick<ControlsConfig, 'joystickDeadzone' | 'joystickMaxRadius'>,
): { x: number; y: number } {
  const maxR = config.joystickMaxRadius;
  if (!Number.isFinite(maxR) || maxR <= 0) return { x: 0, y: 0 };

  // Na tela, arrastar para cima tem dy negativo -> move.y positivo (frente).
  const nx = dx / maxR;
  const ny = -dy / maxR;
  const mag = Math.hypot(nx, ny);
  if (mag <= config.joystickDeadzone) {
    return { x: 0, y: 0 };
  }

  const clampedMag = Math.min(1, mag);
  const scaled = (clampedMag - config.joystickDeadzone) / (1 - config.joystickDeadzone);
  return {
    x: (nx / mag) * scaled,
    y: (ny / mag) * scaled,
  };
}

export function combineInputs(sources: readonly FpInput[]): FpInput {
  let moveX = 0;
  let moveY = 0;
  let lookDx = 0;
  let lookDy = 0;
  let run = false;
  let interact = false;

  for (const source of sources) {
    moveX += source.move.x;
    moveY += source.move.y;
    lookDx += source.look.dx;
    lookDy += source.look.dy;
    if (source.run) run = true;
    if (source.interact) interact = true;
  }

  const len = Math.hypot(moveX, moveY);
  if (len > 1) {
    moveX /= len;
    moveY /= len;
  }

  return {
    move: { x: moveX, y: moveY },
    look: { dx: lookDx, dy: lookDy },
    run,
    interact,
  };
}

export function createCombinedInput(sources: readonly InputSource[]): InputSource {
  return {
    read(): FpInput {
      return combineInputs(sources.map((source) => source.read()));
    },
    reset(): void {
      for (const source of sources) source.reset();
    },
    destroy(): void {
      for (const source of sources) source.destroy();
    },
  };
}
