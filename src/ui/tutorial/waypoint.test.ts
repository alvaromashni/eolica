import { describe, expect, it } from 'vitest';
import { computeWaypointView, formatDistance, relativeBearing } from './waypoint';

const viewport = { width: 1000, height: 600 };

describe('waypoint', () => {
  it('yaw 0 olha para -z; o destino à frente tem bearing 0', () => {
    expect(relativeBearing({ x: 0, z: 0, yaw: 0 }, { x: 0, z: -5 })).toBeCloseTo(0);
    expect(Math.abs(relativeBearing({ x: 0, z: 0, yaw: 0 }, { x: 0, z: 5 }))).toBeCloseTo(Math.PI);
    // yaw positivo gira a câmera para a esquerda (-sin yaw em x): destino em +x fica à direita
    expect(relativeBearing({ x: 0, z: 0, yaw: 0 }, { x: 5, z: 0 })).toBeCloseTo(Math.PI / 2);
  });

  it('destino visível e à frente vira marcador na posição projetada', () => {
    const view = computeWaypointView({
      player: { x: 0, z: 0, yaw: 0 },
      target: { x: 0, z: -12 },
      projected: { x: 500, y: 250, visible: true },
      viewport,
    });
    expect(view.mode).toBe('marker');
    expect(view.x).toBe(500);
    expect(view.y).toBe(250);
    expect(view.distance).toBeCloseTo(12);
  });

  it('destino atrás vira seta apontando para baixo, na borda de baixo', () => {
    const view = computeWaypointView({
      player: { x: 0, z: 0, yaw: 0 },
      target: { x: 0, z: 8 },
      projected: { x: 500, y: 100, visible: true },
      viewport,
      inset: { top: 100, right: 50, bottom: 50, left: 50 },
    });
    expect(view.mode).toBe('arrow');
    expect(Math.abs(view.angle)).toBeCloseTo(180);
    expect(view.y).toBeCloseTo(550);
    expect(view.x).toBeCloseTo(500);
  });

  it('destino à direita fora da tela vira seta na borda direita', () => {
    const view = computeWaypointView({
      player: { x: 0, z: 0, yaw: 0 },
      target: { x: 10, z: 0 },
      projected: { x: 1400, y: 300, visible: false },
      viewport,
      inset: { top: 100, right: 50, bottom: 50, left: 50 },
    });
    expect(view.mode).toBe('arrow');
    expect(view.angle).toBeCloseTo(90);
    expect(view.x).toBeCloseTo(950);
  });

  it('o marcador nunca sai da área útil', () => {
    const view = computeWaypointView({
      player: { x: 0, z: 0, yaw: 0 },
      target: { x: 0, z: -3 },
      projected: { x: 2000, y: -400, visible: true },
      viewport,
      inset: { top: 100, right: 50, bottom: 50, left: 50 },
    });
    expect(view.x).toBe(950);
    expect(view.y).toBe(100);
  });

  it('formata a distância em metros inteiros', () => {
    expect(formatDistance(12.4)).toBe('12 m');
    expect(formatDistance(0.2)).toBe('0 m');
  });
});
