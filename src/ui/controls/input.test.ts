import { describe, expect, it } from 'vitest';
import { combineInputs, joystickDeltaToMove, keysToMove } from './input';

const JOY_CONFIG = { joystickDeadzone: 0.2, joystickMaxRadius: 50 };

describe('conversões puras de input (controls/input)', () => {
  it('keysToMove converte WASD e setas e normaliza diagonal', () => {
    expect(keysToMove(new Set())).toEqual({ x: 0, y: 0 });
    expect(keysToMove(new Set(['KeyW']))).toEqual({ x: 0, y: 1 });
    expect(keysToMove(new Set(['ArrowDown']))).toEqual({ x: 0, y: -1 });
    expect(keysToMove(new Set(['KeyA']))).toEqual({ x: -1, y: 0 });
    expect(keysToMove(new Set(['ArrowRight']))).toEqual({ x: 1, y: 0 });
    expect(keysToMove(new Set(['KeyW', 'KeyS']))).toEqual({ x: 0, y: 0 });

    const diag = keysToMove(new Set(['KeyW', 'KeyD']));
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1);
    expect(diag.x).toBeCloseTo(Math.SQRT1_2);
    expect(diag.y).toBeCloseTo(Math.SQRT1_2);
  });

  it('joystickDeltaToMove aplica zona morta, inverte eixo Y da tela e limita norma a 1', () => {
    // Dentro da zona morta (0.2 * 50 = 10px) -> 0.
    expect(joystickDeltaToMove(5, -5, JOY_CONFIG)).toEqual({ x: 0, y: 0 });

    // Arrastar para cima (dy = -50) -> frente (y = 1).
    const up = joystickDeltaToMove(0, -50, JOY_CONFIG);
    expect(up.x).toBeCloseTo(0);
    expect(up.y).toBeCloseTo(1);

    // Arrastar além do raio máximo (dx = 100, dy = -100) -> norma limitada a 1.
    const far = joystickDeltaToMove(100, -100, JOY_CONFIG);
    expect(Math.hypot(far.x, far.y)).toBeCloseTo(1);
    expect(far.x).toBeCloseTo(Math.SQRT1_2);
    expect(far.y).toBeCloseTo(Math.SQRT1_2);
  });

  it('combineInputs soma fontes, limita norma de move a 1 e combina run/interact', () => {
    const combined = combineInputs([
      { move: { x: 0.8, y: 0 }, look: { dx: 0.1, dy: -0.05 }, run: true, interact: false },
      { move: { x: 0.6, y: 0.8 }, look: { dx: 0.2, dy: 0.15 }, run: false, interact: true },
    ]);

    expect(Math.hypot(combined.move.x, combined.move.y)).toBeCloseTo(1);
    expect(combined.look.dx).toBeCloseTo(0.3);
    expect(combined.look.dy).toBeCloseTo(0.1);
    expect(combined.run).toBe(true);
    expect(combined.interact).toBe(true);
  });
});
