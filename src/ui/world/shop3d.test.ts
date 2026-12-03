import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  controlsConfig,
  customers,
  gameData,
  itemsById,
  npcsConfig,
  shop as shopConfig,
  worldConfig,
} from '../../data';
import type { FpInput } from '../../engine/firstPerson';
import { createProfile } from '../../engine/profile';
import { startShop } from '../../engine/shop';
import type { ShopResult, ShopState } from '../../engine/shop';
import type { InputSource } from '../controls/input';
import { isWorld3dEnabled } from './hub';
import type { NpcHandle, WorldScene } from './scene';
import { createShop3dScreen } from './shop3d';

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
  const fakeDocument = {
    createElement: (tag: string) => new FakeElement(tag),
    createTextNode: (text: string) => {
      const n = new FakeNode();
      n.textContent = text;
      return n;
    },
    exitPointerLock: vi.fn(),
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
  };
  return { fakeDocument, fakeWindow };
}

function createFakeScene() {
  let nextHandle = 1;
  const shelfCalls: Array<{ slot: number; itemId: string | null }> = [];
  const scene: WorldScene = {
    setCamera: vi.fn(),
    spawnNpc: () => ({ id: `npc_${nextHandle++}` }) as NpcHandle,
    moveNpc: vi.fn(),
    removeNpc: vi.fn(),
    setShelfItem: vi.fn((slot: number, itemId: string | null) => {
      shelfCalls.push({ slot, itemId });
    }),
    setDoorOpen: vi.fn(),
    pick: () => null,
    colliders: [],
    resize: vi.fn(),
    getStats: () => ({ fps: 60, calls: 1, triangles: 10 }),
    dispose: vi.fn(),
  };
  return { scene, shelfCalls };
}

const IDLE: FpInput = { move: { x: 0, y: 0 }, look: { dx: 0, dy: 0 }, run: false, interact: false };

describe('controlador da loja 3D (shop3d.ts)', () => {
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;
  const originalCancelRaf = globalThis.cancelAnimationFrame;

  beforeEach(() => {
    const env = createFakeEnv();
    Object.defineProperty(globalThis, 'document', { value: env.fakeDocument, configurable: true });
    Object.defineProperty(globalThis, 'window', { value: env.fakeWindow, configurable: true });
    Object.defineProperty(globalThis, 'cancelAnimationFrame', { value: vi.fn(), configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'document', { value: originalDocument, configurable: true });
    Object.defineProperty(globalThis, 'window', { value: originalWindow, configurable: true });
    Object.defineProperty(globalThis, 'cancelAnimationFrame', { value: originalCancelRaf, configurable: true });
  });

  it('colocar item chama setShelfItem, atender cliente atualiza ouro e limpa espaço, encerrar devolve ShopResult', async () => {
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

    const profile = { ...createProfile(gameData), stock: ['calice_da_cripta'] };
    const initialShop: ShopState = {
      ...startShop(33, profile, { itemsById, customers, shop: shopConfig }),
      customerQueue: ['mago'],
      currentCustomerId: 'mago',
    };

    // Spawna mirando direto no espaço 4 (prateleira central, nível do meio).
    const testWorld = {
      ...worldConfig,
      shopSpawn: { position: { x: 3.0, z: -1.7 }, yaw: 0, pitch: 0.1 },
    };
    const fastNpcs = { ...npcsConfig, walkSpeed: 3.5, shopBrowseTime: 0.1, shopAvenuePassersby: 0 };

    const onChange = vi.fn();
    let finishedResult: ShopResult | null = null;
    const screen = createShop3dScreen(
      root as unknown as HTMLElement,
      {
        itemsById,
        customers,
        shop: shopConfig,
        controlsConfig,
        worldConfig: testWorld,
        npcsConfig: fastNpcs,
      },
      initialShop,
      (res) => {
        finishedResult = res;
      },
      {
        onChange,
        sceneFactory: async () => fake.scene,
        inputFactory: () => fakeInput,
        autoStartLoop: false,
      },
    );
    await screen.ready;

    // 1. Interage com espaço vazio 4 -> abre painel e coloca amuleto_de_osso.
    queuedInput = { ...IDLE, interact: true };
    screen.stepFrame(0.05);
    expect(screen.getState().target).toEqual({ id: '4', kind: 'shelfSlot' });
    expect(screen.getState().activePanel).toEqual({ kind: 'place', slot: 4 });

    const placeBtn = root.find(
      (el) => el.dataset.action === 'place-item' && el.dataset.itemId === 'calice_da_cripta',
    );
    expect(placeBtn).not.toBeNull();
    placeBtn?.click();

    expect(screen.getState().shop3d.slots[4]).toBe('calice_da_cripta');
    expect(fake.shelfCalls.some((c) => c.slot === 4 && c.itemId === 'calice_da_cripta')).toBe(true);
    expect(onChange).toHaveBeenCalled();

    // 2. Avança quadros até o mago entrar, olhar e chegar no balcão.
    for (let i = 0; i < 300; i += 1) {
      screen.stepFrame(0.05);
      if (screen.getState().shop3d.customer?.phase === 'atCounter') break;
    }
    expect(screen.getState().shop3d.customer?.phase).toBe('atCounter');

    // 3. Vira para o balcão (yaw = -π/2 olha para +X) e atende o cliente.
    const yawDelta = Math.PI / 2; // yaw = state.yaw - dx -> 0 - (+π/2) = -π/2
    queuedInput = { ...IDLE, look: { dx: yawDelta, dy: 0.35 } };
    screen.stepFrame(0.05);
    queuedInput = { ...IDLE, interact: true };
    screen.stepFrame(0.05);

    // Se entrou em pechincha, aceita a contraproposta.
    if (screen.getState().shop3d.shop.pendingHaggle !== null) {
      const acceptBtn = root.find((el) => el.dataset.action === 'accept-counteroffer');
      expect(acceptBtn).not.toBeNull();
      acceptBtn?.click();
    }

    expect(screen.getState().shop3d.shop.goldEarned).toBeGreaterThan(0);
    expect(screen.getState().shop3d.slots[4]).toBeNull();
    expect(fake.shelfCalls[fake.shelfCalls.length - 1]).toEqual({ slot: 8, itemId: null });
    expect(fake.shelfCalls.some((c) => c.slot === 4 && c.itemId === null)).toBe(true);

    // 4. Encerra loja pela HUD -> devolve ShopResult com o ouro ganho.
    const finishBtn = root.find((el) => el.dataset.action === 'finish-shop');
    expect(finishBtn).not.toBeNull();
    finishBtn?.click();
    expect(finishedResult).not.toBeNull();
    expect(finishedResult!.goldEarned).toBeGreaterThan(0);

    // 5. Flag desligada mantém a loja DOM.
    expect(isWorld3dEnabled({ world3d: { enabled: false } }, '')).toBe(false);

    screen.destroy();
  });
});
