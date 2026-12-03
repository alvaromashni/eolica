import { describe, expect, it } from 'vitest';
import {
  createDoorsState,
  getClosedDoorBlockers,
  isDoorPassable,
  stepDoors,
  validateDoorsConfig,
} from './doors';
import type { DoorState } from './doors';
import type { WorldConfig } from './types';

const TEST_WORLD: WorldConfig = {
  spawn: { position: { x: 3.0, z: 2.6 }, yaw: 0, pitch: 0 },
  walkable: [
    { id: 'interior', minX: 0.15, maxX: 5.85, minZ: -3.8, maxZ: 0.0 },
    { id: 'porta', minX: 2.45, maxX: 3.55, minZ: -0.5, maxZ: 0.5 },
    { id: 'rua', minX: -14.0, maxX: 16.0, minZ: 0.2, maxZ: 9.0 },
  ],
  blockers: [],
  interactables: [
    { id: 'loja_porta', kind: 'door', position: { x: 3.0, y: 1.15, z: 0.06 }, radius: 0.75 },
  ],
  doors: [
    {
      id: 'loja_porta',
      blockerWhenClosed: {
        id: 'loja_porta_fechada',
        minX: 2.45,
        maxX: 3.55,
        minZ: -0.15,
        maxZ: 0.25,
      },
      transitionTime: 0.35,
      autoCloseDelay: 3.0,
      initialOpen: false,
    },
  ],
};

describe('motor de portas bloqueantes (doors)', () => {
  it('porta fechada retorna blocker e não é passável; aberta libera passagem após transição', () => {
    let doors = createDoorsState(TEST_WORLD);
    expect(doors[0]).toEqual({ id: 'loja_porta', open: false, progress: 0, idleTimer: 0 });
    expect(isDoorPassable(doors, 'loja_porta')).toBe(false);
    expect(getClosedDoorBlockers(doors, TEST_WORLD)).toHaveLength(1);

    // Abre a porta e avança transição (0.35s).
    doors = stepDoors(doors, 0.2, [{ doorId: 'loja_porta', action: 'open' }], [], TEST_WORLD);
    expect(doors[0]?.open).toBe(true);
    expect(doors[0]?.progress).toBeGreaterThan(0.5);
    expect(isDoorPassable(doors, 'loja_porta')).toBe(false); // ainda < 0.85

    doors = stepDoors(doors, 0.2, [], [], TEST_WORLD);
    expect(doors[0]?.progress).toBe(1);
    expect(isDoorPassable(doors, 'loja_porta')).toBe(true);
    expect(getClosedDoorBlockers(doors, TEST_WORLD)).toHaveLength(0);
  });

  it('recusa fechar enquanto jogador ou NPC ocupa o vão, e fecha sozinha quando desocupa', () => {
    let doors = createDoorsState(TEST_WORLD);
    doors = stepDoors(doors, 0.4, [{ doorId: 'loja_porta', action: 'open' }], [], TEST_WORLD);
    expect(doors[0]?.open).toBe(true);

    const occupantInDoorway = [{ x: 3.0, z: 0.05, radius: 0.3 }];

    // Pedido explícito de fechar/toggle com ocupante no vão é recusado.
    doors = stepDoors(doors, 0.1, [{ doorId: 'loja_porta', action: 'close' }], occupantInDoorway, TEST_WORLD);
    expect(doors[0]?.open).toBe(true);
    doors = stepDoors(doors, 0.1, [{ doorId: 'loja_porta', action: 'toggle' }], occupantInDoorway, TEST_WORLD);
    expect(doors[0]?.open).toBe(true);

    // Mesmo esperando muito tempo com ocupante no vão, não fecha sozinha.
    doors = stepDoors(doors, 5.0, [], occupantInDoorway, TEST_WORLD);
    expect(doors[0]?.open).toBe(true);
    expect(doors[0]?.idleTimer).toBe(0);

    // Quando o vão desocupa, após autoCloseDelay (3.0s) fecha sozinha.
    doors = stepDoors(doors, 2.0, [], [], TEST_WORLD);
    expect(doors[0]?.open).toBe(true);
    doors = stepDoors(doors, 1.1, [], [], TEST_WORLD);
    expect(doors[0]?.open).toBe(false);
  });

  it('toggle alterna estado quando o vão está livre e estado é serializável em JSON', () => {
    let doors = createDoorsState(TEST_WORLD);
    doors = stepDoors(doors, 0.4, [{ doorId: 'loja_porta', action: 'toggle' }], [], TEST_WORLD);
    expect(doors[0]?.open).toBe(true);

    doors = stepDoors(doors, 0.4, [{ doorId: 'loja_porta', action: 'toggle' }], [], TEST_WORLD);
    expect(doors[0]?.open).toBe(false);
    expect(doors[0]?.progress).toBe(0);

    const restored = JSON.parse(JSON.stringify(doors)) as DoorState[];
    expect(restored).toEqual(doors);
  });

  it('valida portas em world.json rejeitando ids duplicados ou retângulos inválidos', () => {
    expect(() => validateDoorsConfig(TEST_WORLD)).not.toThrow();
    expect(() =>
      validateDoorsConfig({
        ...TEST_WORLD,
        doors: [
          {
            id: 'ruim',
            blockerWhenClosed: { id: 'b', minX: 5, maxX: 2, minZ: 0, maxZ: 1 },
            transitionTime: 0.3,
            autoCloseDelay: 2,
            initialOpen: false,
          },
        ],
      }),
    ).toThrow(/blockerWhenClosed/);
  });
});
