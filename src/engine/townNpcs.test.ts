import { describe, expect, it } from 'vitest';
import { createDoorsState, stepDoors } from './doors';
import {
  createTownNpcs,
  getNpcCollisionCircles,
  getNpcOccupants,
  npcInteractables,
  shortestAngleDiff,
  stepTownNpcs,
  validateNpcsConfig,
  validateWorldNpcRoutes,
} from './townNpcs';
import type { TownNpcEvent, TownNpcsState } from './townNpcs';
import type { NpcsConfig, WorldConfig } from './types';

const TEST_NPCS_CONFIG: NpcsConfig = {
  maxConcurrent: 4,
  initialCount: 2,
  spawnInterval: 2.0,
  walkSpeed: 2.0,
  npcRadius: 0.32,
  waypointThreshold: 0.25,
  shelfPause: { min: 0.3, max: 0.4 },
  counterPause: { min: 0.3, max: 0.4 },
  avoidDistance: 1.2,
  avoidStrength: 1.4,
  yieldAfterSeconds: 0.6,
  doorTriggerDistance: 1.35,
  eyeHeight: 1.3,
};

const TEST_WORLD: WorldConfig = {
  spawn: { position: { x: 3.0, z: 2.6 }, yaw: 0, pitch: 0 },
  walkable: [
    { id: 'loja_interior', minX: 0.15, maxX: 5.85, minZ: -3.8, maxZ: 0.0 },
    { id: 'loja_vao_porta', minX: 2.45, maxX: 3.55, minZ: -0.5, maxZ: 0.5 },
    { id: 'calcada_e_avenida', minX: -14.0, maxX: 16.0, minZ: 0.2, maxZ: 9.0 },
  ],
  blockers: [
    { id: 'balcao', minX: 4.25, maxX: 5.2, minZ: -3.5, maxZ: -1.2 },
  ],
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
      transitionTime: 0.3,
      autoCloseDelay: 3.0,
      initialOpen: false,
    },
  ],
  npcRoutes: [
    {
      id: 'avenida',
      kind: 'avenue',
      weight: 1,
      waypoints: [
        { x: -4.0, z: 4.0 },
        { x: 4.0, z: 4.0 },
      ],
    },
    {
      id: 'visita_loja',
      kind: 'shop',
      weight: 1,
      waypoints: [
        { x: 3.0, z: 2.0 },
        { x: 3.0, z: 1.1, action: 'door' },
        { x: 3.0, z: 0.0 },
        { x: 3.0, z: -2.0, action: 'shelf' },
        { x: 3.6, z: -2.0, action: 'counter' },
        { x: 3.0, z: -0.7, action: 'door' },
        { x: 3.0, z: 1.4 },
        { x: 6.0, z: 2.0 },
      ],
    },
  ],
};

const CUSTOMERS = ['aventureiro', 'mago', 'nobre'];

describe('motor de NPCs da cidade (townNpcs)', () => {
  it('preserva passos mais curtos do mago sem acelerar sua marcha para alcançar a aventureira', () => {
    const world = { ...TEST_WORLD, npcRoutes: [TEST_WORLD.npcRoutes![0]!] };
    const config = { ...TEST_NPCS_CONFIG, maxConcurrent: 1, initialCount: 1 };
    const travel = (customerId: string): number => {
      const state = createTownNpcs(7, world, config, [customerId]);
      const npc = state.npcs[0]!;
      npc.position = { x: -2, z: 4 }; npc.waypointIndex = 1;
      const next = stepTownNpcs(state, .1, null, createDoorsState(world), world, config, [customerId]);
      return Math.hypot(next.state.npcs[0]!.position.x + 2, next.state.npcs[0]!.position.z - 4);
    };
    expect(travel('mago')).toBeLessThan(travel('aventureiro'));
    expect(travel('mago')).toBeGreaterThan(0);
    expect(travel('cliente-futuro')).toBeCloseTo(travel('aventureiro'));
  });
  it('é determinístico por seed e serializável via JSON.parse(JSON.stringify(state))', () => {
    const runSim = (seed: number) => {
      let state = createTownNpcs(seed, TEST_WORLD, TEST_NPCS_CONFIG, CUSTOMERS);
      let doors = createDoorsState(TEST_WORLD);
      for (let i = 0; i < 40; i += 1) {
        const res = stepTownNpcs(state, 0.05, null, doors, TEST_WORLD, TEST_NPCS_CONFIG, CUSTOMERS);
        state = res.state;
        doors = stepDoors(doors, 0.05, res.doorRequests, getNpcOccupants(state, TEST_NPCS_CONFIG), TEST_WORLD);
      }
      return state;
    };

    const a = runSim(12345);
    const b = runSim(12345);
    expect(a).toEqual(b);

    const restored = JSON.parse(JSON.stringify(a)) as TownNpcsState;
    expect(restored).toEqual(a);
  });

  it('percorre rota de loja completa: pede abrir porta fechada, entra, olha prateleira, vai ao balcão, sai e some', () => {
    const shopOnlyWorld: WorldConfig = {
      ...TEST_WORLD,
      npcRoutes: [TEST_WORLD.npcRoutes![1]!],
    };
    const cfg: NpcsConfig = { ...TEST_NPCS_CONFIG, maxConcurrent: 1, initialCount: 1 };
    let state = createTownNpcs(7, shopOnlyWorld, cfg, CUSTOMERS);
    let doors = createDoorsState(shopOnlyWorld);

    const seenEvents: TownNpcEvent[] = [];
    let sawDoorRequest = false;
    let sawWaitingDoor = false;

    for (let i = 0; i < 300; i += 1) {
      const res = stepTownNpcs(state, 0.05, null, doors, shopOnlyWorld, cfg, CUSTOMERS);
      state = res.state;
      seenEvents.push(...res.events);
      if (res.doorRequests.some((r) => r.doorId === 'loja_porta' && r.action === 'open')) {
        sawDoorRequest = true;
      }
      if (state.npcs.some((n) => n.phase === 'waitingDoor')) {
        sawWaitingDoor = true;
      }
      doors = stepDoors(
        doors,
        0.05,
        res.doorRequests,
        getNpcOccupants(state, cfg),
        shopOnlyWorld,
      );
      if (seenEvents.some((e) => e.type === 'npcRemoved')) {
        break;
      }
    }

    expect(sawDoorRequest).toBe(true);
    expect(sawWaitingDoor).toBe(true);

    const types = seenEvents.map((e) => e.type);
    const enteredIdx = types.indexOf('npcEnteredShop');
    const shelfIdx = types.indexOf('npcAtShelf');
    const counterIdx = types.indexOf('npcAtCounter');
    const leftIdx = types.indexOf('npcLeftShop');
    const removedIdx = types.indexOf('npcRemoved');

    expect(enteredIdx).toBeGreaterThanOrEqual(0);
    expect(shelfIdx).toBeGreaterThan(enteredIdx);
    expect(counterIdx).toBeGreaterThan(shelfIdx);
    expect(leftIdx).toBeGreaterThan(counterIdx);
    expect(removedIdx).toBeGreaterThan(leftIdx);
  });

  it('desvia do jogador parado no caminho sem sobrepor e cede passagem quando pressionado', () => {
    const avenueWorld: WorldConfig = {
      ...TEST_WORLD,
      npcRoutes: [TEST_WORLD.npcRoutes![0]!],
    };
    const cfg: NpcsConfig = { ...TEST_NPCS_CONFIG, maxConcurrent: 1, initialCount: 1 };
    let state: TownNpcsState = {
      rngState: 99,
      nextUid: 2,
      spawnTimer: 0,
      npcs: [
        {
          uid: 'npc_1',
          customerId: 'aventureiro',
          routeId: 'avenida',
          waypointIndex: 1,
          position: { x: -2.0, z: 4.0 },
          heading: Math.PI / 2,
          walking: true,
          phase: 'walking',
          pauseTimer: 0,
          inShop: false,
          pressTimer: 0,
          yielding: false,
        },
      ],
    };
    const doors = createDoorsState(avenueWorld);
    const player = { x: 0.0, z: 4.0, radius: 0.3 };

    let minDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 80; i += 1) {
      const res = stepTownNpcs(state, 0.05, player, doors, avenueWorld, cfg, CUSTOMERS);
      state = res.state;
      const npc = state.npcs[0];
      if (!npc) break;
      const d = Math.hypot(npc.position.x - player.x, npc.position.z - player.z);
      minDist = Math.min(minDist, d);
    }

    // Não sobrepõe o raio do jogador e consegue ultrapassá-lo em X.
    expect(minDist).toBeGreaterThanOrEqual(cfg.npcRadius + player.radius - 0.02);
    expect(state.npcs[0]?.position.x ?? 5).toBeGreaterThan(player.x);

    // Jogador encostado no NPC parado: após yieldAfterSeconds, o NPC cede passagem (yielding = true) e sai dos blockers.
    let pausedState: TownNpcsState = {
      rngState: 99,
      nextUid: 2,
      spawnTimer: 0,
      npcs: [
        {
          uid: 'npc_1',
          customerId: 'mago',
          routeId: 'avenida',
          waypointIndex: 1,
          position: { x: 0.0, z: 4.0 },
          heading: 0,
          walking: false,
          phase: 'browsing',
          pauseTimer: 10,
          inShop: false,
          pressTimer: 0,
          yielding: false,
        },
      ],
    };
    const pressingPlayer = { x: 0.0, z: 4.65, radius: 0.3 };
    expect(getNpcCollisionCircles(pausedState, cfg)).toHaveLength(1);
    for (let i = 0; i < 20; i += 1) {
      pausedState = stepTownNpcs(pausedState, 0.05, pressingPlayer, doors, avenueWorld, cfg, CUSTOMERS).state;
    }
    expect(pausedState.npcs[0]?.yielding).toBe(true);
    expect(getNpcCollisionCircles(pausedState, cfg)).toHaveLength(0);
  });

  it('respeita limite maxConcurrent, spawna no intervalo configurado e expõe npcInteractables', () => {
    const avenueWorld: WorldConfig = {
      ...TEST_WORLD,
      npcRoutes: [TEST_WORLD.npcRoutes![0]!],
    };
    const cfg: NpcsConfig = {
      ...TEST_NPCS_CONFIG,
      maxConcurrent: 3,
      initialCount: 1,
      spawnInterval: 1.0,
    };
    let state = createTownNpcs(42, avenueWorld, cfg, CUSTOMERS);
    const doors = createDoorsState(avenueWorld);
    expect(state.npcs).toHaveLength(1);

    for (let i = 0; i < 80; i += 1) {
      state = stepTownNpcs(state, 0.05, null, doors, avenueWorld, cfg, CUSTOMERS).state;
      expect(state.npcs.length).toBeLessThanOrEqual(cfg.maxConcurrent);
    }

    expect(state.npcs.length).toBeGreaterThanOrEqual(2);
    const interactables = npcInteractables(state, cfg);
    expect(interactables).toHaveLength(state.npcs.length);
    expect(interactables[0]?.kind).toBe('npc');
    expect(interactables[0]?.position.y).toBe(cfg.eyeHeight);
  });

  it('valida npcs.json e rotas em world.json', () => {
    expect(() => validateNpcsConfig(TEST_NPCS_CONFIG)).not.toThrow();
    expect(() => validateWorldNpcRoutes(TEST_WORLD, TEST_NPCS_CONFIG)).not.toThrow();
    expect(() => validateNpcsConfig({ ...TEST_NPCS_CONFIG, walkSpeed: 0 })).toThrow();
    expect(() =>
      validateWorldNpcRoutes(
        {
          ...TEST_WORLD,
          npcRoutes: [
            {
              id: 'fora',
              kind: 'avenue',
              weight: 1,
              waypoints: [
                { x: 99, z: 99 },
                { x: 100, z: 99 },
              ],
            },
          ],
        },
        TEST_NPCS_CONFIG,
      ),
    ).toThrow(/walkable/);
  });

  it('acelera gradualmente a partir do repouso e gira o heading pelo menor arco sem saltos de 90° em 1 frame', () => {
    const cornerWorld: WorldConfig = {
      ...TEST_WORLD,
      npcRoutes: [
        {
          id: 'curva_90',
          kind: 'avenue',
          weight: 1,
          waypoints: [
            { x: -4.0, z: 3.0 },
            { x: 0.0, z: 3.0 },
            { x: 0.0, z: 7.0 },
          ],
        },
      ],
    };
    const cfg: NpcsConfig = {
      ...TEST_NPCS_CONFIG,
      walkSpeed: 1.4,
      acceleration: 3.2,
      turnSpeed: 5.5,
      cornerRadius: 0.75,
      maxConcurrent: 1,
      initialCount: 1,
    };
    let state: TownNpcsState = {
      rngState: 11,
      nextUid: 2,
      spawnTimer: 0,
      npcs: [
        {
          uid: 'npc_1',
          customerId: 'aventureiro',
          routeId: 'curva_90',
          waypointIndex: 1,
          position: { x: -3.0, z: 3.0 },
          heading: Math.PI / 2, // andando para +X
          speed: 0,
          walking: false,
          phase: 'walking',
          pauseTimer: 0,
          inShop: false,
          pressTimer: 0,
          yielding: false,
        },
      ],
    };
    const doors = createDoorsState(cornerWorld);
    const dt = 0.05;

    // 1. Aceleração gradual a partir do repouso (speed=0 -> não salta direto para walkSpeed).
    const first = stepTownNpcs(state, dt, null, doors, cornerWorld, cfg, CUSTOMERS).state;
    const s1 = first.npcs[0]!.speed ?? 0;
    expect(s1).toBeGreaterThan(0);
    expect(s1).toBeCloseTo(cfg.acceleration! * dt, 5);
    expect(s1).toBeLessThan(cfg.walkSpeed);

    // 2. Percorre a curva de 90° verificando que |Δheading| nunca excede turnSpeed * dt.
    state = first;
    let maxHeadingStep = 0;
    for (let i = 0; i < 120; i += 1) {
      const prevHeading = state.npcs[0]!.heading;
      state = stepTownNpcs(state, dt, null, doors, cornerWorld, cfg, CUSTOMERS).state;
      if (!state.npcs[0]) break;
      const diff = Math.abs(shortestAngleDiff(prevHeading, state.npcs[0]!.heading));
      maxHeadingStep = Math.max(maxHeadingStep, diff);
    }
    expect(maxHeadingStep).toBeLessThanOrEqual(cfg.turnSpeed! * dt + 1e-6);
    expect(maxHeadingStep).toBeGreaterThan(0.05);
  });

  it('dois NPCs se cruzando frente a frente desviam lateralmente sem travar', () => {
    const headOnWorld: WorldConfig = {
      ...TEST_WORLD,
      npcRoutes: [
        {
          id: 'leste',
          kind: 'avenue',
          weight: 1,
          waypoints: [
            { x: -4.0, z: 4.0 },
            { x: 4.0, z: 4.0 },
          ],
        },
        {
          id: 'oeste',
          kind: 'avenue',
          weight: 1,
          waypoints: [
            { x: 4.0, z: 4.0 },
            { x: -4.0, z: 4.0 },
          ],
        },
      ],
    };
    const cfg: NpcsConfig = {
      ...TEST_NPCS_CONFIG,
      walkSpeed: 1.38,
      acceleration: 3.2,
      turnSpeed: 5.5,
      cornerRadius: 0.75,
      maxConcurrent: 2,
      initialCount: 2,
      spawnInterval: 999,
    };
    let state: TownNpcsState = {
      rngState: 77,
      nextUid: 3,
      spawnTimer: 0,
      npcs: [
        {
          uid: 'npc_1',
          customerId: 'aventureiro',
          routeId: 'leste',
          waypointIndex: 1,
          position: { x: -2.0, z: 4.0 },
          heading: Math.PI / 2,
          speed: 1.38,
          walking: true,
          phase: 'walking',
          pauseTimer: 0,
          inShop: false,
          pressTimer: 0,
          yielding: false,
        },
        {
          uid: 'npc_2',
          customerId: 'aventureiro',
          routeId: 'oeste',
          waypointIndex: 1,
          position: { x: 2.0, z: 4.0 },
          heading: -Math.PI / 2,
          speed: 1.38,
          walking: true,
          phase: 'walking',
          pauseTimer: 0,
          inShop: false,
          pressTimer: 0,
          yielding: false,
        },
      ],
    };
    const doors = createDoorsState(headOnWorld);

    let minDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 120; i += 1) {
      state = stepTownNpcs(state, 0.05, null, doors, headOnWorld, cfg, CUSTOMERS).state;
      const a = state.npcs.find((n) => n.uid === 'npc_1');
      const b = state.npcs.find((n) => n.uid === 'npc_2');
      if (a && b) {
        minDist = Math.min(minDist, Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z));
      }
    }

    // Não sobrepõem e ambos conseguem cruzar um pelo outro (npc_1 passou de x=0, npc_2 passou de x=0).
    expect(minDist).toBeGreaterThanOrEqual(cfg.npcRadius * 2 - 0.02);
    const aFinal = state.npcs.find((n) => n.uid === 'npc_1');
    const bFinal = state.npcs.find((n) => n.uid === 'npc_2');
    expect(aFinal ? aFinal.position.x : 4.0).toBeGreaterThan(1.5);
    expect(bFinal ? bFinal.position.x : -4.0).toBeLessThan(-1.5);
  });

  it('distribui NPCs iniciais na avenida visível e spawna novos NPCs apenas dentro dos túneis ocultos', () => {
    const tunnelWorld: WorldConfig = {
      ...TEST_WORLD,
      npcWalkable: [
        { id: 'tunel_oeste', minX: -19.5, maxX: -13.0, minZ: 3.4, maxZ: 6.6 },
        { id: 'corredor_leste', minX: 15.0, maxX: 19.8, minZ: 3.85, maxZ: 7.15 },
      ],
      npcRoutes: [
        {
          id: 'avenida_leste',
          kind: 'avenue',
          weight: 1,
          waypoints: [
            { x: -17.5, z: 4.4 },
            { x: -13.2, z: 4.2 },
            { x: 3.0, z: 3.4 },
            { x: 15.2, z: 5.0 },
            { x: 18.5, z: 5.0 },
          ],
        },
      ],
    };
    const cfg: NpcsConfig = {
      ...TEST_NPCS_CONFIG,
      maxConcurrent: 3,
      initialCount: 2,
      spawnInterval: 0.5,
    };

    const initial = createTownNpcs(42, tunnelWorld, cfg, CUSTOMERS);
    expect(initial.npcs).toHaveLength(2);
    // NPCs iniciais já aparecem distribuídos na avenida visível (X em [-14, 16]), não empilhados no túnel.
    for (const npc of initial.npcs) {
      expect(npc.position.x).toBeGreaterThan(-14.0);
      expect(npc.position.x).toBeLessThan(16.0);
    }

    // Novo spawn após spawnInterval nasce exatamente no waypoint 0 dentro do túnel oeste (X = -17.5).
    const doors = createDoorsState(tunnelWorld);
    let state = initial;
    let spawnedUid: string | null = null;
    for (let i = 0; i < 20; i += 1) {
      const res = stepTownNpcs(state, 0.05, null, doors, tunnelWorld, cfg, CUSTOMERS);
      state = res.state;
      const ev = res.events.find((e) => e.type === 'npcSpawned');
      if (ev && ev.type === 'npcSpawned') {
        spawnedUid = ev.uid;
        break;
      }
    }
    expect(spawnedUid).not.toBeNull();
    const spawnedNpc = state.npcs.find((n) => n.uid === spawnedUid);
    expect(spawnedNpc?.position).toEqual({ x: -17.5, z: 4.4 });
  });
});
