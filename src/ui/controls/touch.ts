import type { FpInput } from '../../engine/firstPerson';
import type { ControlsConfig } from '../../engine/types';
import { joystickDeltaToMove } from './input';
import type { InputSource } from './input';

export function createTouchInput(
  container: HTMLElement,
  config: ControlsConfig,
): InputSource {
  let activated = false;
  let joyPointerId: number | null = null;
  let joyOriginX = 0;
  let joyOriginY = 0;
  let moveX = 0;
  let moveY = 0;

  let lookPointerId: number | null = null;
  let lookLastX = 0;
  let lookLastY = 0;
  let lookDx = 0;
  let lookDy = 0;

  let interactHeld = false;
  let interactQueued = false;

  const overlay = document.createElement('div');
  overlay.dataset.controls = 'touch';
  overlay.hidden = true;
  overlay.style.position = 'fixed';
  overlay.style.inset = '0';
  overlay.style.pointerEvents = 'none';
  overlay.style.zIndex = '15';
  overlay.style.touchAction = 'none';

  const joyZone = document.createElement('div');
  joyZone.dataset.control = 'joystick';
  joyZone.style.position = 'absolute';
  joyZone.style.left = '0';
  joyZone.style.top = '0';
  joyZone.style.width = '50%';
  joyZone.style.height = '100%';
  joyZone.style.pointerEvents = 'auto';
  joyZone.style.touchAction = 'none';

  const lookZone = document.createElement('div');
  lookZone.dataset.control = 'look-pad';
  lookZone.style.position = 'absolute';
  lookZone.style.right = '0';
  lookZone.style.top = '0';
  lookZone.style.width = '50%';
  lookZone.style.height = '100%';
  lookZone.style.pointerEvents = 'auto';
  lookZone.style.touchAction = 'none';

  const interactBtn = document.createElement('button');
  interactBtn.type = 'button';
  interactBtn.dataset.action = 'interact';
  interactBtn.textContent = 'Interagir';
  interactBtn.style.position = 'absolute';
  interactBtn.style.right = '16px';
  interactBtn.style.bottom = '112px';
  interactBtn.style.pointerEvents = 'auto';
  interactBtn.style.touchAction = 'none';
  interactBtn.style.padding = '12px 16px';

  overlay.append(joyZone, lookZone, interactBtn);
  container.append(overlay);

  const activateIfTouch = (event: PointerEvent): boolean => {
    if (event.pointerType !== 'touch') return false;
    if (!activated) {
      activated = true;
      overlay.hidden = false;
    }
    return true;
  };

  const reset = (): void => {
    joyPointerId = null;
    moveX = 0;
    moveY = 0;
    lookPointerId = null;
    lookDx = 0;
    lookDy = 0;
    interactHeld = false;
    interactQueued = false;
  };

  const onWindowPointerDown = (event: PointerEvent): void => {
    activateIfTouch(event);
  };

  const onJoyDown = (event: PointerEvent): void => {
    if (!activateIfTouch(event)) return;
    if (joyPointerId !== null) return;
    event.preventDefault();
    joyPointerId = event.pointerId;
    joyOriginX = event.clientX;
    joyOriginY = event.clientY;
    joyZone.setPointerCapture?.(event.pointerId);
  };

  const onJoyMove = (event: PointerEvent): void => {
    if (event.pointerId !== joyPointerId) return;
    event.preventDefault();
    const moved = joystickDeltaToMove(
      event.clientX - joyOriginX,
      event.clientY - joyOriginY,
      config,
    );
    moveX = moved.x;
    moveY = moved.y;
  };

  const onJoyUp = (event: PointerEvent): void => {
    if (event.pointerId !== joyPointerId) return;
    joyPointerId = null;
    moveX = 0;
    moveY = 0;
  };

  const onLookDown = (event: PointerEvent): void => {
    if (!activateIfTouch(event)) return;
    if (lookPointerId !== null) return;
    event.preventDefault();
    lookPointerId = event.pointerId;
    lookLastX = event.clientX;
    lookLastY = event.clientY;
    lookZone.setPointerCapture?.(event.pointerId);
  };

  const onLookMove = (event: PointerEvent): void => {
    if (event.pointerId !== lookPointerId) return;
    event.preventDefault();
    lookDx += (event.clientX - lookLastX) * config.touchSensitivityYaw;
    lookDy += (event.clientY - lookLastY) * config.touchSensitivityPitch;
    lookLastX = event.clientX;
    lookLastY = event.clientY;
  };

  const onLookUp = (event: PointerEvent): void => {
    if (event.pointerId !== lookPointerId) return;
    lookPointerId = null;
  };

  const onInteractDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') return;
    event.preventDefault();
    event.stopPropagation();
    interactHeld = true;
    interactQueued = true;
  };

  const onInteractUp = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') return;
    interactHeld = false;
  };

  const onVisibilityChange = (): void => {
    if (document.hidden) reset();
  };

  window.addEventListener('pointerdown', onWindowPointerDown);
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', onVisibilityChange);
  joyZone.addEventListener('pointerdown', onJoyDown);
  joyZone.addEventListener('pointermove', onJoyMove);
  joyZone.addEventListener('pointerup', onJoyUp);
  joyZone.addEventListener('pointercancel', onJoyUp);
  lookZone.addEventListener('pointerdown', onLookDown);
  lookZone.addEventListener('pointermove', onLookMove);
  lookZone.addEventListener('pointerup', onLookUp);
  lookZone.addEventListener('pointercancel', onLookUp);
  interactBtn.addEventListener('pointerdown', onInteractDown);
  interactBtn.addEventListener('pointerup', onInteractUp);
  interactBtn.addEventListener('pointercancel', onInteractUp);

  return {
    read(): FpInput {
      const dx = lookDx;
      const dy = lookDy;
      const interact = interactHeld || interactQueued;
      lookDx = 0;
      lookDy = 0;
      interactQueued = false;

      return {
        move: { x: moveX, y: moveY },
        look: { dx, dy },
        run: false,
        interact,
      };
    },
    reset,
    destroy(): void {
      reset();
      window.removeEventListener('pointerdown', onWindowPointerDown);
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      overlay.remove();
    },
  };
}
