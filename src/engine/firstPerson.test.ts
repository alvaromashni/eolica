import { describe, expect, it } from 'vitest';
import {
  createFpState,
  findInteractable,
  getCameraPose,
  getLookDirection,
  isPositionValid,
  stepFp,
  validateControlsConfig,
  validateWorldConfig,
} from './firstPerson';
import type { FpInput, FpState } from './firstPerson';
import type { ControlsConfig, WorldConfig } from './types';

const TEST_CONTROLS: ControlsConfig = {
  walkSpeed: 2.5,
  runSpeed: 4.5,
  acceleration: 20,
  deceleration: 20,
  mouseSensitivityYaw: 0.002,
  mouseSensitivityPitch: 0.002,
  touchSensitivityYaw: 0.005,
  touchSensitivityPitch: 0.004,
  maxPitch: 1.35,
  eyeHeight: 1.6,
  playerRadius: 0.3,
  interactDistance: 2.8,
  interactMaxAngle: 0.42,
  maxStepDt: 0.05,
  subStepDistance: 0.1,
  joystickDeadzone: 0.15,
  joystickMaxRadius: 56,
};

const TEST_WORLD: WorldConfig = {
  spawn: { position: { x: 3.0, z: 2.6 }, yaw: 0, pitch: 0 },
  walkable: [
    { id: 'interior', minX: 0.15, maxX: 5.85, minZ: -3.8, maxZ: 0.0 },
    { id: 'porta', minX: 2.45, maxX: 3.55, minZ: -0.5, maxZ: 0.5 },
    { id: 'rua', minX: -14.0, maxX: 16.0, minZ: 0.2, maxZ: 9.0 },
  ],
  blockers: [
    { id: 'balcao', minX: 4.25, maxX: 5.2, minZ: -3.5, maxZ: -1.2 },
  ],
  interactables: [
    { id: 'balcao', kind: 'counter', position: { x: 4.72, y: 0.9, z: -2.35 }, radius: 1.1 },
    { id: 'loja_porta', kind: 'door', position: { x: 3.0, y: 1.15, z: 0.06 }, radius: 0.75 },
    { id: '2', kind: 'shelf', position: { x: 3.0, y: 1.4, z: -3.35 }, radius: 0.9 },
  ],
};

const IDLE: FpInput = { move: { x: 0, y: 0 }, look: { dx: 0, dy: 0 }, run: false, interact: false };

function stepMany(
  initial: FpState,
  input: FpInput,
  steps: number,
  dt = 0.05,
  world = TEST_WORLD,
  controls = TEST_CONTROLS,
): FpState {
  let state = initial;
  for (let i = 0; i < steps; i += 1) {
    state = stepFp(state, input, dt, world, controls).state;
  }
  return state;
}

describe('motor de primeira pessoa (firstPerson)', () => {
  it('fixa convenção de yaw e getCameraPose (yaw 0 olha para -Z, olho em eyeHeight)', () => {
    const state = createFpState(TEST_WORLD, TEST_CONTROLS);
    const pose = getCameraPose(state, TEST_CONTROLS);
    expect(pose).toEqual({
      position: { x: 3.0, y: 1.6, z: 2.6 },
      yaw: 0,
      pitch: 0,
    });
    const dir = getLookDirection(pose.yaw, pose.pitch);
    expect(dir.x).toBeCloseTo(0);
    expect(dir.y).toBeCloseTo(0);
    expect(dir.z).toBeCloseTo(-1);

    // yaw = +π/2 olha para -X; yaw = -π/2 olha para +X.
    expect(getLookDirection(Math.PI / 2, 0).x).toBeCloseTo(-1);
    expect(getLookDirection(-Math.PI / 2, 0).x).toBeCloseTo(1);
  });

  it('anda para frente, trás e lados segundo o yaw, sem diagonal mais rápida', () => {
    const start: FpState = {
      position: { x: 3, z: 4 },
      velocity: { x: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      interactPressed: false,
    };

    const fwd = stepMany(start, { ...IDLE, move: { x: 0, y: 1 } }, 10);
    expect(fwd.position.z).toBeLessThan(start.position.z);
    expect(fwd.position.x).toBeCloseTo(start.position.x);

    const back = stepMany(start, { ...IDLE, move: { x: 0, y: -1 } }, 10);
    expect(back.position.z).toBeGreaterThan(start.position.z);

    const right = stepMany(start, { ...IDLE, move: { x: 1, y: 0 } }, 10);
    expect(right.position.x).toBeGreaterThan(start.position.x);
    expect(right.position.z).toBeCloseTo(start.position.z);

    // Diagonal normalizada percorre a mesma distância que andar reto.
    const diag = stepMany(start, { ...IDLE, move: { x: 1, y: 1 } }, 10);
    const straightDist = Math.hypot(fwd.position.x - start.position.x, fwd.position.z - start.position.z);
    const diagDist = Math.hypot(diag.position.x - start.position.x, diag.position.z - start.position.z);
    expect(diagDist).toBeCloseTo(straightDist, 5);

    // Com yaw = -π/2 (olhando para +X), andar para frente aumenta X.
    const facingEast: FpState = { ...start, yaw: -Math.PI / 2 };
    const eastFwd = stepMany(facingEast, { ...IDLE, move: { x: 0, y: 1 } }, 10);
    expect(eastFwd.position.x).toBeGreaterThan(facingEast.position.x);
    expect(eastFwd.position.z).toBeCloseTo(facingEast.position.z);
  });

  it('acelera, corre com Shift, freia sem entrada e limita pitch', () => {
    const start: FpState = {
      position: { x: 3, z: 4 },
      velocity: { x: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      interactPressed: false,
    };

    const s1 = stepFp(start, { ...IDLE, move: { x: 0, y: 1 } }, 0.05, TEST_WORLD, TEST_CONTROLS).state;
    expect(Math.hypot(s1.velocity.x, s1.velocity.z)).toBeCloseTo(1.0); // accel 20 * 0.05 = 1.0

    const walking = stepMany(start, { ...IDLE, move: { x: 0, y: 1 } }, 10);
    expect(Math.hypot(walking.velocity.x, walking.velocity.z)).toBeCloseTo(TEST_CONTROLS.walkSpeed);

    const running = stepMany(start, { ...IDLE, move: { x: 0, y: 1 }, run: true }, 10);
    expect(Math.hypot(running.velocity.x, running.velocity.z)).toBeCloseTo(TEST_CONTROLS.runSpeed);

    const stopped = stepMany(running, IDLE, 20);
    expect(stopped.velocity).toEqual({ x: 0, z: 0 });

    const lookUp = stepFp(start, { ...IDLE, look: { dx: 0, dy: -10 } }, 0.05, TEST_WORLD, TEST_CONTROLS).state;
    expect(lookUp.pitch).toBeCloseTo(TEST_CONTROLS.maxPitch);
    const lookDown = stepFp(start, { ...IDLE, look: { dx: 0, dy: 10 } }, 0.05, TEST_WORLD, TEST_CONTROLS).state;
    expect(lookDown.pitch).toBeCloseTo(-TEST_CONTROLS.maxPitch);
  });

  it('dt grande não atravessa parede, bloqueia e desliza na parede reta e não trava em quina', () => {
    const inside: FpState = {
      position: { x: 0.8, z: -2.0 },
      velocity: { x: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      interactPressed: false,
    };

    // dt absurdo (5s) andando contra a parede esquerda (minX=0.15) não atravessa.
    const hugeDt = stepFp(inside, { ...IDLE, move: { x: -1, y: 0 }, run: true }, 5.0, TEST_WORLD, TEST_CONTROLS).state;
    expect(hugeDt.position.x).toBeGreaterThanOrEqual(0.15 + TEST_CONTROLS.playerRadius - 1e-6);
    expect(isPositionValid(hugeDt.position.x, hugeDt.position.z, TEST_WORLD, TEST_CONTROLS.playerRadius)).toBe(true);

    // Andar na diagonal contra a parede esquerda desliza livremente em Z.
    const slid = stepMany(inside, { ...IDLE, move: { x: -1, y: 1 } }, 20);
    expect(slid.position.x).toBeGreaterThanOrEqual(0.15 + TEST_CONTROLS.playerRadius - 1e-6);
    expect(slid.position.z).toBeLessThan(inside.position.z - 0.5);

    // Na quina interna (parede esquerda + parede do fundo), sair na direção livre não trava.
    const corner = stepMany(inside, { ...IDLE, move: { x: -1, y: 1 } }, 60);
    const escaped = stepMany(corner, { ...IDLE, move: { x: 1, y: -1 } }, 15);
    expect(escaped.position.x).toBeGreaterThan(corner.position.x + 0.5);
    expect(escaped.position.z).toBeGreaterThan(corner.position.z + 0.5);
  });

  it('não entra no balcão, sai/entra pela porta até a avenida e não atravessa parede lateral', () => {
    // Tentar entrar no balcão (x=4.25..5.2, z=-3.5..-1.2) a partir de x=3.6, z=-2.3.
    const nearCounter: FpState = {
      position: { x: 3.6, z: -2.3 },
      velocity: { x: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      interactPressed: false,
    };
    const againstCounter = stepMany(nearCounter, { ...IDLE, move: { x: 1, y: 0 } }, 30);
    expect(againstCounter.position.x).toBeLessThanOrEqual(4.25 - TEST_CONTROLS.playerRadius + 1e-6);

    // Entrar da calçada (z=2.6) para dentro da loja pela porta (x=3.0) e depois voltar até a avenida.
    const spawn = createFpState(TEST_WORLD, TEST_CONTROLS);
    const enteredStore = stepMany(spawn, { ...IDLE, move: { x: 0, y: 1 } }, 50);
    expect(enteredStore.position.z).toBeLessThan(-1.0);

    const exitedToAvenue = stepMany(enteredStore, { ...IDLE, move: { x: 0, y: -1 } }, 80);
    expect(exitedToAvenue.position.z).toBeGreaterThan(3.0);

    // Tentar sair pela parede lateral da frente (x=1.0) fica barrado dentro da loja.
    const frontLeft: FpState = {
      position: { x: 1.0, z: -0.6 },
      velocity: { x: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      interactPressed: false,
    };
    const blockedWall = stepMany(frontLeft, { ...IDLE, move: { x: 0, y: -1 } }, 30);
    expect(blockedWall.position.z).toBeLessThanOrEqual(0.0 - TEST_CONTROLS.playerRadius + 1e-6);
  });

  it('findInteractable acha o balcão na frente, ignora de costas/longe/fora do ângulo e escolhe o mais próximo', () => {
    // Em frente ao balcão (x=3.2, z=-2.35), olhando para +X (yaw = -π/2) e levemente para baixo.
    const facingCounter: FpState = {
      position: { x: 3.2, z: -2.35 },
      velocity: { x: 0, z: 0 },
      yaw: -Math.PI / 2,
      pitch: -0.35,
      interactPressed: false,
    };
    expect(findInteractable(facingCounter, TEST_WORLD, TEST_CONTROLS)).toEqual({
      id: 'balcao',
      kind: 'counter',
    });

    // De costas (yaw = +π/2) -> null.
    expect(findInteractable({ ...facingCounter, yaw: Math.PI / 2 }, TEST_WORLD, TEST_CONTROLS)).toBeNull();

    // Fora do alcance (x=0.5, dist ~4.2m > 2.8 + 1.1? use x=-5 no meio da rua) -> null.
    const farAway: FpState = { ...facingCounter, position: { x: -5, z: 5 } };
    expect(findInteractable(farAway, TEST_WORLD, TEST_CONTROLS)).toBeNull();

    // Fora do ângulo (olhando para cima +1.2 rad) -> null.
    expect(findInteractable({ ...facingCounter, pitch: 1.2 }, TEST_WORLD, TEST_CONTROLS)).toBeNull();

    // Entre dois alvos na mesma direção, escolhe o mais próximo (incluindo alvo dinâmico extra).
    const withNpc = findInteractable(facingCounter, TEST_WORLD, TEST_CONTROLS, [
      { id: 'nobre', kind: 'npc', position: { x: 4.0, y: 1.3, z: -2.35 }, radius: 0.4 },
    ]);
    expect(withNpc).toEqual({ id: 'nobre', kind: 'npc' });
  });

  it('dispara evento de interação apenas na borda de subida de interact', () => {
    const facingDoor: FpState = {
      position: { x: 3.0, z: 1.5 },
      velocity: { x: 0, z: 0 },
      yaw: 0,
      pitch: -0.25,
      interactPressed: false,
    };

    const r1 = stepFp(facingDoor, { ...IDLE, interact: true }, 0.05, TEST_WORLD, TEST_CONTROLS);
    expect(r1.target).toEqual({ id: 'loja_porta', kind: 'door' });
    expect(r1.interacted).toEqual({ id: 'loja_porta', kind: 'door' });

    // Segurando o botão no quadro seguinte -> interacted é null.
    const r2 = stepFp(r1.state, { ...IDLE, interact: true }, 0.05, TEST_WORLD, TEST_CONTROLS);
    expect(r2.target).toEqual({ id: 'loja_porta', kind: 'door' });
    expect(r2.interacted).toBeNull();

    // Soltando e apertando de novo -> dispara novamente.
    const r3 = stepFp(r2.state, { ...IDLE, interact: false }, 0.05, TEST_WORLD, TEST_CONTROLS);
    const r4 = stepFp(r3.state, { ...IDLE, interact: true }, 0.05, TEST_WORLD, TEST_CONTROLS);
    expect(r4.interacted).toEqual({ id: 'loja_porta', kind: 'door' });
  });

  it('é determinístico e serializável via JSON.parse(JSON.stringify(state))', () => {
    const runSeq = () => {
      let s = createFpState(TEST_WORLD, TEST_CONTROLS);
      const inputs: FpInput[] = [
        { move: { x: 0, y: 1 }, look: { dx: 0.1, dy: -0.05 }, run: false, interact: false },
        { move: { x: 0.5, y: 1 }, look: { dx: -0.05, dy: 0 }, run: true, interact: true },
        { move: { x: 0, y: 0 }, look: { dx: 0, dy: 0 }, run: false, interact: false },
      ];
      for (const inp of inputs) {
        s = stepFp(s, inp, 0.03, TEST_WORLD, TEST_CONTROLS).state;
      }
      return s;
    };

    const a = runSeq();
    const b = runSeq();
    expect(a).toEqual(b);

    const restored = JSON.parse(JSON.stringify(a)) as FpState;
    expect(restored).toEqual(a);
  });

  it('valida controls.json e world.json rejeitando valores inválidos', () => {
    expect(() => validateControlsConfig(TEST_CONTROLS)).not.toThrow();
    expect(() => validateWorldConfig(TEST_WORLD, TEST_CONTROLS)).not.toThrow();
    expect(() => validateControlsConfig({ ...TEST_CONTROLS, walkSpeed: 0 })).toThrow();
    expect(() =>
      validateWorldConfig(
        { ...TEST_WORLD, spawn: { position: { x: 100, z: 100 }, yaw: 0 } },
        TEST_CONTROLS,
      ),
    ).toThrow(/spawn/);
  });

  it('respeita blockers dinâmicos (porta fechada e círculo de NPC) e detecta prédios', () => {
    const doorBlocker = {
      id: 'loja_porta_fechada',
      minX: 2.45,
      maxX: 3.55,
      minZ: -0.15,
      maxZ: 0.25,
    };
    const spawn = createFpState(TEST_WORLD, TEST_CONTROLS);

    // Com a porta fechada, caminhar para frente (-Z) para antes do vão.
    let state = spawn;
    for (let i = 0; i < 40; i += 1) {
      state = stepFp(
        state,
        { ...IDLE, move: { x: 0, y: 1 } },
        0.05,
        TEST_WORLD,
        TEST_CONTROLS,
        undefined,
        { rects: [doorBlocker] },
      ).state;
    }
    expect(state.position.z).toBeGreaterThanOrEqual(0.25 + TEST_CONTROLS.playerRadius - 1e-5);

    // Sem o blocker da porta (porta aberta), entra na loja normalmente.
    for (let i = 0; i < 40; i += 1) {
      state = stepFp(state, { ...IDLE, move: { x: 0, y: 1 } }, 0.05, TEST_WORLD, TEST_CONTROLS).state;
    }
    expect(state.position.z).toBeLessThan(-1.0);

    // Blocker circular de NPC impede atravessar o NPC.
    const streetStart: FpState = {
      position: { x: 0, z: 4 },
      velocity: { x: 0, z: 0 },
      yaw: -Math.PI / 2, // olha para +X
      pitch: 0,
      interactPressed: false,
    };
    const npcCircle = { x: 1.5, z: 4, radius: 0.32 };
    let vsNpc = streetStart;
    for (let i = 0; i < 40; i += 1) {
      vsNpc = stepFp(
        vsNpc,
        { ...IDLE, move: { x: 0, y: 1 } },
        0.05,
        TEST_WORLD,
        TEST_CONTROLS,
        undefined,
        { circles: [npcCircle] },
      ).state;
    }
    expect(vsNpc.position.x).toBeLessThanOrEqual(
      npcCircle.x - (TEST_CONTROLS.playerRadius + npcCircle.radius) + 0.05,
    );

    // Prédios em world.buildings aparecem em findInteractable.
    const worldWithBuilding: WorldConfig = {
      ...TEST_WORLD,
      buildings: [
        {
          id: 'ferreiro',
          name: 'Ferreiro',
          kind: 'building',
          menu: 'blacksmith',
          position: { x: -3.5, y: 1.2, z: 0.1 },
          radius: 1.0,
        },
      ],
    };
    const facingBlacksmith: FpState = {
      position: { x: -3.5, z: 2.0 },
      velocity: { x: 0, z: 0 },
      yaw: 0,
      pitch: -0.15,
      interactPressed: false,
    };
    expect(findInteractable(facingBlacksmith, worldWithBuilding, TEST_CONTROLS)).toEqual({
      id: 'ferreiro',
      kind: 'building',
    });
  });

  it('escolhe espaço de prateleira (shelfSlot) pelo menor ângulo entre níveis empilhados', () => {
    const stackedSlots = [
      { id: '3', kind: 'shelfSlot' as const, position: { x: 3.0, y: 1.1, z: -3.13 }, radius: 0.28 },
      { id: '4', kind: 'shelfSlot' as const, position: { x: 3.0, y: 1.8, z: -3.13 }, radius: 0.28 },
      { id: '5', kind: 'shelfSlot' as const, position: { x: 3.0, y: 2.5, z: -3.13 }, radius: 0.28 },
    ];
    // Jogador diante da prateleira central (z=-1.6, olho em y=1.6): nível do meio (y=1.8) é o mais próximo em distância,
    // mas mirando para baixo/cima o menor ângulo deve escolher o nível certo (3 ou 5).
    const baseState: FpState = {
      position: { x: 3.0, z: -1.6 },
      velocity: { x: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      interactPressed: false,
    };

    const opts = { excludeKinds: ['shelf' as const] };
    // Olhando para baixo (pitch = -0.35) -> espaço 3 (y=1.1).
    expect(
      findInteractable({ ...baseState, pitch: -0.35 }, TEST_WORLD, TEST_CONTROLS, stackedSlots, opts),
    ).toEqual({ id: '3', kind: 'shelfSlot' });

    // Olhando reto / levemente acima (pitch = 0.12) -> espaço 4 (y=1.8).
    expect(
      findInteractable({ ...baseState, pitch: 0.12 }, TEST_WORLD, TEST_CONTROLS, stackedSlots, opts),
    ).toEqual({ id: '4', kind: 'shelfSlot' });

    // Olhando para cima (pitch = 0.55) -> espaço 5 (y=2.5).
    expect(
      findInteractable({ ...baseState, pitch: 0.55 }, TEST_WORLD, TEST_CONTROLS, stackedSlots, opts),
    ).toEqual({ id: '5', kind: 'shelfSlot' });
  });

  it('desliza suavemente em quinas preservando velocidade no eixo livre e não gruda no vão da porta', () => {
    // Colisão diagonal contra a quina do balcão (x=4.25..5.2, z=-3.5..-1.2):
    // encostado no lado esquerdo do balcão andando para +X e +Z (diagonal), o eixo Z livre preserva sua velocidade.
    let state: FpState = {
      position: { x: 3.94, z: -1.6 },
      velocity: { x: 1.5, z: 1.5 },
      yaw: 0,
      pitch: 0,
      interactPressed: false,
    };
    const res = stepFp(
      state,
      { ...IDLE, move: { x: 1, y: -1 } }, // +X e +Z
      0.05,
      TEST_WORLD,
      TEST_CONTROLS,
    );
    expect(res.state.position.z).toBeGreaterThan(state.position.z);
    expect(res.state.velocity.z).toBeGreaterThan(1.0);
    expect(res.state.velocity.x).toBe(0);

    // Ao contornar a quina inferior do balcão em vários passos diagonais, contorna sem travar.
    state = res.state;
    for (let i = 0; i < 20; i += 1) {
      state = stepFp(state, { ...IDLE, move: { x: 1, y: -1 } }, 0.05, TEST_WORLD, TEST_CONTROLS).state;
    }
    expect(state.position.x).toBeGreaterThan(4.1);
    expect(state.position.z).toBeGreaterThan(-1.0);

    // Aproximação levemente desalinhada do vão da porta (x=2.62, fora do centro 3.0) escorrega para dentro sem travar na quina.
    let doorState: FpState = {
      position: { x: 2.68, z: 0.65 },
      velocity: { x: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      interactPressed: false,
    };
    for (let i = 0; i < 25; i += 1) {
      doorState = stepFp(doorState, { ...IDLE, move: { x: 0, y: 1 } }, 0.05, TEST_WORLD, TEST_CONTROLS).state;
    }
    expect(doorState.position.z).toBeLessThan(-0.3);
  });
});
