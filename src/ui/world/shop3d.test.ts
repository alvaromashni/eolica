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
import { placeItem, startShop } from '../../engine/shop';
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

function createFakeScene(options?: {
  projectWorldPoint?: (
    x: number,
    y: number,
    z: number,
  ) => { x: number; y: number; visible: boolean } | null;
}) {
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
    projectWorldPoint: options?.projectWorldPoint,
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

  it('projeta etiquetas de preço, selos de espaço, balão de reação e indicador de atendimento no balcão', async () => {
    const root = new FakeElement('div');
    const projectWorldPoint = vi.fn((x: number, y: number, z: number) => ({
      x: Math.round(400 + x * 40),
      y: Math.round(500 - y * 80 + z * 10),
      visible: true,
    }));
    const fake = createFakeScene({ projectWorldPoint });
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

    const testWorld = {
      ...worldConfig,
      shopSpawn: { position: { x: 3.0, z: -1.7 }, yaw: 0, pitch: 0.1 },
    };
    const fastNpcs = { ...npcsConfig, walkSpeed: 3.5, shopBrowseTime: 0.1, shopAvenuePassersby: 0 };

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
      () => {},
      {
        sceneFactory: async () => fake.scene,
        inputFactory: () => fakeInput,
        autoStartLoop: false,
      },
    );
    await screen.ready;

    // 1. Antes de colocar item, etiqueta de preço do espaço 4 está oculta e o selo vazio aparece.
    const priceTag4 = root.find(
      (el) => el.dataset.role === 'shelf-price-tag' && el.dataset.slotId === '4',
    );
    const slotBadge4 = root.find(
      (el) => el.dataset.role === 'shelf-slot-badge' && el.dataset.slotId === '4',
    );
    expect(priceTag4).not.toBeNull();
    expect(slotBadge4).not.toBeNull();
    expect(priceTag4?.hidden).toBe(true);
    expect(slotBadge4?.hidden).toBe(false);
    expect(slotBadge4?.dataset.locked).toBe('false');

    // 2. Coloca item no espaço 4 -> etiqueta de preço aparece posicionada e com preço em ouro.
    queuedInput = { ...IDLE, interact: true };
    screen.stepFrame(0.05);
    const placeBtn = root.find(
      (el) => el.dataset.action === 'place-item' && el.dataset.itemId === 'calice_da_cripta',
    );
    placeBtn?.click();

    const basePrice = itemsById.get('calice_da_cripta')!.baseValue;
    expect(priceTag4?.hidden).toBe(false);
    expect(priceTag4?.textContent).toBe(`${basePrice} o`);
    expect(priceTag4?.style.left).toMatch(/^\d+px$/);
    expect(priceTag4?.style.top).toMatch(/^\d+px$/);
    expect(slotBadge4?.hidden).toBe(true);

    // 3. Abre etiqueta e aumenta o preço -> texto da etiqueta projetada atualiza.
    screen.stepFrame(0.05); // solta tecla de interação antes de interagir novamente
    queuedInput = { ...IDLE, interact: true };
    screen.stepFrame(0.05);
    expect(priceTag4?.hidden).toBe(true); // oculta enquanto painel modal está aberto
    const incBtn = root.find((el) => el.dataset.action === 'increase-price');
    expect(incBtn).not.toBeNull();
    incBtn?.click();
    const closeBtn = root.find((el) => el.dataset.action === 'close-panel');
    closeBtn?.click();

    const expectedRaisedPrice = basePrice + shopConfig.priceRange.step;
    expect(priceTag4?.hidden).toBe(false);
    expect(priceTag4?.textContent).toBe(`${expectedRaisedPrice} o`);

    // 4. Avança até o cliente chegar ao balcão -> indicador "Atender [E]" fica visível.
    const waitingBadge = root.find((el) => el.dataset.role === 'counter-waiting-badge');
    const worldBubble = root.find((el) => el.dataset.role === 'customer-world-bubble');
    expect(waitingBadge).not.toBeNull();
    expect(worldBubble).not.toBeNull();

    for (let i = 0; i < 300; i += 1) {
      screen.stepFrame(0.05);
      if (screen.getState().shop3d.customer?.phase === 'atCounter') break;
    }
    expect(screen.getState().shop3d.customer?.phase).toBe('atCounter');
    expect(waitingBadge?.hidden).toBe(false);
    expect(waitingBadge?.textContent).toContain('Atender');
    expect(waitingBadge?.dataset.positioned).toBe('world');

    // 5. Vira para o balcão e atende o cliente -> balão de reação aparece sobre o cliente.
    const yawDelta = Math.PI / 2;
    queuedInput = { ...IDLE, look: { dx: yawDelta, dy: 0.35 } };
    screen.stepFrame(0.05);
    queuedInput = { ...IDLE, interact: true };
    screen.stepFrame(0.05);

    if (screen.getState().shop3d.shop.pendingHaggle !== null) {
      const acceptBtn = root.find((el) => el.dataset.action === 'accept-counteroffer');
      acceptBtn?.click();
    }

    expect(worldBubble?.hidden).toBe(false);
    expect(worldBubble?.dataset.reaction).toBeTruthy();
    expect(worldBubble?.dataset.positioned).toBe('world');
    expect(priceTag4?.hidden).toBe(true); // item foi vendido -> etiqueta de preço some

    // 6. Após 2s, o balão de reação desaparece automaticamente.
    for (let i = 0; i < 40; i += 1) {
      screen.stepFrame(0.05);
    }
    expect(worldBubble?.hidden).toBe(true);

    screen.destroy();
  });

  it('exibe balão de rejeição quando nenhum item interessa ao cliente', async () => {
    const root = new FakeElement('div');
    const fake = createFakeScene({
      projectWorldPoint: () => ({ x: 640, y: 260, visible: true }),
    });
    const fakeInput: InputSource = {
      read: () => IDLE,
      reset: vi.fn(),
      destroy: vi.fn(),
    };

    const commonItem = [...itemsById.values()].find((item) => item.rarity === 'common')!;
    const profile = { ...createProfile(gameData), stock: [commonItem.id] };
    const shopData = { itemsById, customers, shop: shopConfig };
    const started = startShop(7, profile, shopData);
    const withItem = placeItem(started, commonItem.id, shopData).state;
    const initialShop: ShopState = {
      ...withItem,
      customerQueue: ['nobre'],
      currentCustomerId: 'nobre',
    };
    const fastNpcs = { ...npcsConfig, walkSpeed: 3.5, shopBrowseTime: 0.1, shopAvenuePassersby: 0 };

    const screen = createShop3dScreen(
      root as unknown as HTMLElement,
      {
        itemsById,
        customers,
        shop: shopConfig,
        controlsConfig,
        worldConfig,
        npcsConfig: fastNpcs,
      },
      initialShop,
      () => {},
      {
        sceneFactory: async () => fake.scene,
        inputFactory: () => fakeInput,
        autoStartLoop: false,
      },
    );
    await screen.ready;

    const worldBubble = root.find((el) => el.dataset.role === 'customer-world-bubble');
    let sawRejection = false;
    for (let i = 0; i < 200; i += 1) {
      screen.stepFrame(0.05);
      if (worldBubble && !worldBubble.hidden && worldBubble.dataset.reaction === 'rejected') {
        sawRejection = true;
        break;
      }
    }
    expect(sawRejection).toBe(true);
    expect(worldBubble?.textContent).toContain('Nada interessou');

    screen.destroy();
  });
});
