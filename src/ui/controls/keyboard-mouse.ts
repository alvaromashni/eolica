import type { FpInput } from '../../engine/firstPerson';
import type { ControlsConfig } from '../../engine/types';
import { keysToMove } from './input';
import type { InputSource } from './input';

const MOVEMENT_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
  'KeyE',
]);

export function createKeyboardMouseInput(
  canvas: HTMLCanvasElement,
  config: ControlsConfig,
): InputSource {
  const pressed = new Set<string>();
  let lookDx = 0;
  let lookDy = 0;
  let clickInteract = false;

  const reset = (): void => {
    pressed.clear();
    lookDx = 0;
    lookDy = 0;
    clickInteract = false;
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (MOVEMENT_CODES.has(event.code)) {
      event.preventDefault();
      pressed.add(event.code);
      if (event.code === 'KeyE' && !event.repeat) {
        clickInteract = true;
      }
    }
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    pressed.delete(event.code);
  };

  const onMouseMove = (event: MouseEvent): void => {
    if (document.pointerLockElement !== canvas) return;
    lookDx += event.movementX * config.mouseSensitivityYaw;
    lookDy += event.movementY * config.mouseSensitivityPitch;
  };

  const onCanvasMouseDown = (event: MouseEvent): void => {
    if (event.button !== 0) return;
    if (document.pointerLockElement === canvas) {
      clickInteract = true;
    } else {
      try {
        Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
      } catch {
        // Alguns navegadores/iframes bloqueiam pointer lock.
      }
    }
  };

  const onVisibilityChange = (): void => {
    if (document.hidden) reset();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', onVisibilityChange);
  canvas.addEventListener('mousedown', onCanvasMouseDown);

  return {
    read(): FpInput {
      const dx = lookDx;
      const dy = lookDy;
      const interact = pressed.has('KeyE') || clickInteract;
      lookDx = 0;
      lookDy = 0;
      clickInteract = false;

      return {
        move: keysToMove(pressed),
        look: { dx, dy },
        run: pressed.has('ShiftLeft') || pressed.has('ShiftRight'),
        interact,
      };
    },
    reset,
    destroy(): void {
      reset();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('mousedown', onCanvasMouseDown);
    },
  };
}
