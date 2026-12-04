import { afterEach, describe, expect, it } from 'vitest';
import { controlsConfig } from '../../data';
import { createCameraFeel } from './cameraFeel';

describe('sensação de câmera e head-bob (cameraFeel)', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    Object.defineProperty(globalThis, 'window', { value: originalWindow, configurable: true });
  });

  function mockReducedMotion(matches: boolean): void {
    Object.defineProperty(globalThis, 'window', {
      value: {
        matchMedia: (query: string) => ({
          matches: query === '(prefers-reduced-motion: reduce)' ? matches : false,
        }),
      },
      configurable: true,
    });
  }

  it('suaviza posição e yaw pelo menor arco e aplica head-bob sutil ao andar', () => {
    mockReducedMotion(false);
    const feel = createCameraFeel(controlsConfig);
    feel.reset({ position: { x: 0, y: 1.6, z: 0 }, yaw: Math.PI - 0.1, pitch: 0 });

    // Alvo atravessa a descontinuidade ±π -> suaviza pelo menor arco (yaw positivo próximo de π).
    const step1 = feel.update(
      { position: { x: 1, y: 1.6, z: 0 }, yaw: -Math.PI + 0.1, pitch: 0.1 },
      { x: controlsConfig.walkSpeed, z: 0 },
      0.016,
    );
    expect(step1.position.x).toBeGreaterThan(0);
    expect(step1.position.x).toBeLessThan(1);
    expect(Math.abs(step1.yaw)).toBeGreaterThan(Math.PI - 0.25);

    // Após alguns frames andando, head-bob varia Y discretamente em torno de eyeHeight.
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < 40; i += 1) {
      const pose = feel.update(
        { position: { x: 1, y: 1.6, z: 0 }, yaw: 0, pitch: 0 },
        { x: 0, z: -controlsConfig.walkSpeed },
        0.025,
      );
      minY = Math.min(minY, pose.position.y);
      maxY = Math.max(maxY, pose.position.y);
    }
    expect(maxY - minY).toBeGreaterThan(0.01);
    expect(maxY - minY).toBeLessThanOrEqual((controlsConfig.headBobAmplitude ?? 0.032) * 2.1);
  });

  it('desliga head-bob automaticamente quando prefers-reduced-motion: reduce está ativo', () => {
    mockReducedMotion(true);
    const feel = createCameraFeel(controlsConfig);
    feel.reset({ position: { x: 0, y: 1.6, z: 0 }, yaw: 0, pitch: 0 });

    for (let i = 0; i < 30; i += 1) {
      const pose = feel.update(
        { position: { x: 0, y: 1.6, z: 0 }, yaw: 0, pitch: 0 },
        { x: 0, z: -controlsConfig.walkSpeed },
        0.025,
      );
      expect(pose.position.y).toBeCloseTo(1.6, 6);
      expect(pose.position.x).toBeCloseTo(0, 6);
    }
  });
});
