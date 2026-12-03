import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  controlsConfig,
  gameData,
  npcsConfig,
  worldConfig,
} from '../../data';
import { createCityState } from '../../engine/city';
import type { CityMenu } from '../../engine/city';
import type { FpInput } from '../../engine/firstPerson';
import { createProfile } from '../../engine/profile';
import type { InputSource } from '../controls/input';
import { createCity3dHub, isWorld3dEnabled } from './hub';
import type { NpcHandle, WorldScene } from './scene';

class FakeNode {
  textContent = '';
}

class FakeElement extends FakeNode {
  readonly tagName: string;
  readonly dataset: Record<string, string | undefined> = {};
  readonly style: Record<string, string> = {};
  readonly attributes: Record<string, string> = {};
  readonly children: FakeNode[] = [];
  hidden = false;
  disabled = false;
  type = '';
  private listeners = new Map<string, Array<(event: unknown) => void>>();

  constructor(tagName: string) {
    super();
    this.tagName = tagName.toUpperCase();
  }

  setAttribute(name: string, value: string): void {
    this.attributes[name] = value;
  }

  append(...nodes: Array<FakeNode | string>): void {
    for (const node of nodes) {
      if (typeof node === 'string') {
        const text = new FakeNode();
        text.textContent = node;
        this.children.push(text);
      } else {
        this.children.push(node);
      }
    }
  }

  replaceChildren(...nodes: Array<FakeNode | string>): void {
    this.children.length = 0;
    this.append(...nodes);
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  click(): void {
    if (this.disabled) return;
    for (const listener of this.listeners.get('click') ?? []) {
      listener({});
    }
  }

  find(predicate: (el: FakeElement) => boolean): FakeElement | null {
    if (predicate(this)) return this;
    for (const child of this.children) {
      if (child instanceof FakeElement) {
        const found = child.find(predicate);
        if (found) return found;
      }
    }
    return null;
  }
}

function createFakeEnv() {
  const windowListeners = new Map<string, Array<(event: unknown) => void>>();
  let exitPointerLockCalls = 0;

  const fakeDocument = {
    createElement: (tag: string) => new FakeElement(tag),
    createTextNode: (text: string) => {
      const n = new FakeNode();
      n.textContent = text;
      return n;
    },
    exitPointerLock: () => {
      exitPointerLockCalls += 1;
    },
  };

  const fakeWindow = {
    innerWidth: 1280,
    innerHeight: 800,
    location: { search: '' },
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      const list = windowListeners.get(type) ?? [];
      list.push(fn);
      windowListeners.set(type, list);
    },
    removeEventListener: (type: string, fn: (event: unknown) => void) => {
      const list = windowListeners.get(type) ?? [];
      windowListeners.set(
        type,
        list.filter((item) => item !== fn),
      );
    },
    dispatchKeyDown: (key: string) => {
      const event = { key, preventDefault: vi.fn() };
      for (const fn of windowListeners.get('keydown') ?? []) {
        fn(event);
      }
    },
  };

  return {
    fakeDocument,
    fakeWindow,
    getExitPointerLockCalls: () => exitPointerLockCalls,
  };
}

function createFakeScene(): {
  scene: WorldScene;
  doorStates: boolean[];
  spawned: string[];
  removed: number;
  disposed: boolean;
} {
  let nextHandle = 1;
  const tracker = {
    doorStates: [] as boolean[],
    spawned: [] as string[],
    removed: 0,
    disposed: false,
    scene: null as unknown as WorldScene,
  };
  tracker.scene = {
    setCamera: vi.fn(),
    spawnNpc(customerId: string): NpcHandle {
      tracker.spawned.push(customerId);
      return { id: `npc_${nextHandle++}` };
    },
    moveNpc: vi.fn(),
    removeNpc(): void {
      tracker.removed += 1;
    },
    setShelfItem: vi.fn(),
    setDoorOpen(open: boolean): void {
      tracker.doorStates.push(open);
    },
    pick: () => null,
    colliders: [],
    resize: vi.fn(),
    getStats: () => ({ fps: 60, calls: 1, triangles: 10 }),
    dispose(): void {
      tracker.disposed = true;
    },
  };
  return tracker;
}

const IDLE: FpInput = { move: { x: 0, y: 0 }, look: { dx: 0, dy: 0 }, run: false, interact: false };

describe('hub 3D da cidade (hub.ts)', () => {
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;
  const originalCancelRaf = globalThis.cancelAnimationFrame;
  let env: ReturnType<typeof createFakeEnv>;

  beforeEach(() => {
    env = createFakeEnv();
    Object.defineProperty(globalThis, 'document', { value: env.fakeDocument, configurable: true });
    Object.defineProperty(globalThis, 'window', { value: env.fakeWindow, configurable: true });
    Object.defineProperty(globalThis, 'cancelAnimationFrame', { value: vi.fn(), configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'document', { value: originalDocument, configurable: true });
    Object.defineProperty(globalThis, 'window', { value: originalWindow, configurable: true });
    Object.defineProperty(globalThis, 'cancelAnimationFrame', { value: originalCancelRaf, configurable: true });
  });

  it('flag world3d.enabled=false mantém menus DOM por padrão e ?mundo=3d ativa o hub 3D', () => {
    expect(isWorld3dEnabled({ world3d: { enabled: false } }, '')).toBe(false);
    expect(isWorld3dEnabled({ world3d: { enabled: false } }, '?mundo=3d')).toBe(true);
    expect(isWorld3dEnabled({ world3d: { enabled: true } }, '')).toBe(true);
    expect(isWorld3dEnabled({ world3d: { enabled: true } }, '?mundo=dom')).toBe(false);
  });

  it('abre o menu certo ao interagir com cada prédio, fecha voltando à mesma posição e inicia run no Portão', async () => {
    const root = new FakeElement('div');
    const fake = createFakeScene();
    let queuedInput: FpInput = IDLE;
    const fakeInput: InputSource = {
      read: () => {
        const next = queuedInput;
        queuedInput = IDLE;
        return next;
      },
      reset: vi.fn(),
      destroy: vi.fn(),
    };

    const onStateChange = vi.fn();
    const onStartDungeon = vi.fn();

    const buildingChecks: Array<{
      id: string;
      menu: CityMenu;
      spawnPos: { x: number; z: number };
      yaw: number;
      pitch: number;
    }> = [
      { id: 'ferreiro', menu: 'blacksmith', spawnPos: { x: 5.5, z: 7.9 }, yaw: Math.PI, pitch: -0.2 },
      { id: 'torre_mago', menu: 'mage_tower', spawnPos: { x: 8.5, z: 1.8 }, yaw: 0, pitch: -0.2 },
      { id: 'melhorias_loja', menu: 'upgrades', spawnPos: { x: 3.3, z: -2.35 }, yaw: -Math.PI / 2, pitch: -0.35 },
      { id: 'portao_dungeon', menu: 'gate', spawnPos: { x: 13.0, z: 5.5 }, yaw: -Math.PI / 2, pitch: -0.1 },
    ];

    for (const check of buildingChecks) {
      const customWorld = {
        ...worldConfig,
        spawn: { position: check.spawnPos, yaw: check.yaw, pitch: check.pitch },
      };

      const hub = createCity3dHub(
        root as unknown as HTMLElement,
        createProfile(gameData),
        createCityState(),
        {
          ...gameData,
          controlsConfig,
          worldConfig: customWorld,
          npcsConfig,
        },
        {
          seed: 7,
          onStateChange,
          onStartDungeon,
          sceneFactory: async () => fake.scene,
          inputFactory: () => fakeInput,
          autoStartLoop: false,
        },
      );
      await hub.ready;

      hub.stepFrame(0.05);
      expect(hub.getState().target).toEqual({ id: check.id, kind: 'building' });
      const hint = root.find((el) => el.dataset.role === 'interact-hint');
      expect(hint?.hidden).toBe(false);
      expect(hint?.dataset.targetId).toBe(check.id);

      const posBeforeMenu = { ...hub.getState().fp.position };

      queuedInput = { ...IDLE, interact: true };
      hub.stepFrame(0.05);
      expect(hub.getState().openMenu).toBe(check.menu);
      expect(env.getExitPointerLockCalls()).toBeGreaterThan(0);

      const overlay = root.find((el) => el.dataset.role === 'city-menu-overlay');
      expect(overlay?.hidden).toBe(false);
      expect(overlay?.find((el) => el.dataset.building === check.menu)).not.toBeNull();

      // Enquanto o menu está aberto, movimento 3D fica pausado.
      queuedInput = { ...IDLE, move: { x: 0, y: 1 } };
      hub.stepFrame(0.05);
      expect(hub.getState().fp.position).toEqual(posBeforeMenu);

      if (check.menu === 'gate') {
        const startBtn = overlay?.find(
          (el) => el.dataset.action === 'start-dungeon' && !el.disabled,
        );
        expect(startBtn).not.toBeNull();
        startBtn?.click();
        expect(onStartDungeon).toHaveBeenCalledWith('cripta');
      }

      // Fecha com "Voltar à cidade" -> volta para o 3D na mesma posição.
      const closeBtn = overlay?.find((el) => el.dataset.action === 'close-menu');
      expect(closeBtn).not.toBeNull();
      closeBtn?.click();
      expect(hub.getState().openMenu).toBeNull();
      expect(overlay?.hidden).toBe(true);
      expect(hub.getState().fp.position).toEqual(posBeforeMenu);

      hub.destroy();
    }

    expect(fake.spawned.length).toBeGreaterThanOrEqual(3);
  });

  it('fecha menu aberto ao pressionar Esc e alterna porta ao interagir com loja_porta', async () => {
    const root = new FakeElement('div');
    const fake = createFakeScene();
    let queuedInput: FpInput = IDLE;
    const fakeInput: InputSource = {
      read: () => {
        const next = queuedInput;
        queuedInput = IDLE;
        return next;
      },
      reset: vi.fn(),
      destroy: vi.fn(),
    };

    const customWorld = {
      ...worldConfig,
      spawn: { position: { x: 3.0, z: 1.5 }, yaw: 0, pitch: -0.25 },
    };

    const hub = createCity3dHub(
      root as unknown as HTMLElement,
      createProfile(gameData),
      createCityState(),
      {
        ...gameData,
        controlsConfig,
        worldConfig: customWorld,
        npcsConfig,
      },
      {
        seed: 11,
        onStateChange: vi.fn(),
        onStartDungeon: vi.fn(),
        sceneFactory: async () => fake.scene,
        inputFactory: () => fakeInput,
        autoStartLoop: false,
      },
    );
    await hub.ready;

    expect(hub.getState().doors[0]?.open).toBe(false);
    queuedInput = { ...IDLE, interact: true };
    hub.stepFrame(0.05);
    expect(hub.getState().doors[0]?.open).toBe(true);
    expect(fake.doorStates[fake.doorStates.length - 1]).toBe(true);

    // Também testa fechamento por Esc quando abre um menu.
    const blacksmithWorld = {
      ...worldConfig,
      spawn: { position: { x: 5.5, z: 7.9 }, yaw: Math.PI, pitch: -0.2 },
    };
    hub.destroy();

    const hub2 = createCity3dHub(
      root as unknown as HTMLElement,
      createProfile(gameData),
      createCityState(),
      {
        ...gameData,
        controlsConfig,
        worldConfig: blacksmithWorld,
        npcsConfig,
      },
      {
        seed: 12,
        onStateChange: vi.fn(),
        onStartDungeon: vi.fn(),
        sceneFactory: async () => fake.scene,
        inputFactory: () => fakeInput,
        autoStartLoop: false,
      },
    );
    await hub2.ready;
    queuedInput = { ...IDLE, interact: true };
    hub2.stepFrame(0.05);
    expect(hub2.getState().openMenu).toBe('blacksmith');
    env.fakeWindow.dispatchKeyDown('Escape');
    expect(hub2.getState().openMenu).toBeNull();
    hub2.destroy();
  });
});
