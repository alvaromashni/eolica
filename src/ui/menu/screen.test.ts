// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameData, saveConfig } from '../../data';
import { createCityState } from '../../engine/city';
import { createProfile } from '../../engine/profile';
import { serializeSave } from '../../engine/save';
import type { AudioController } from '../audio/audio';
import { DEFAULT_USER_SETTINGS } from '../settings';
import type { SaveSlotId } from '../save-storage';

const backdropDestroy = vi.fn();
const createMenuBackdrop = vi.fn((_host: HTMLElement, _opts: { world3d: boolean }) => ({
  destroy: backdropDestroy,
}));
vi.mock('./backdrop', () => ({
  createMenuBackdrop: (host: HTMLElement, opts: { world3d: boolean }) =>
    createMenuBackdrop(host, opts),
}));

import { createMainMenuScreen } from './screen';
import type { MainMenuScreenHandle } from './screen';

function makeAudio(): AudioController {
  return {
    unlock: vi.fn(),
    handleEvents: vi.fn(),
    getSettings: vi.fn(() => ({ muted: false, masterVolume: 1, sfxVolume: 0.5, musicVolume: 0.5 })),
    toggleMuted: vi.fn(),
    setMuted: vi.fn(),
    setSfxVolume: vi.fn(),
    setMusicVolume: vi.fn(),
    setMusic: vi.fn(),
    subscribe: vi.fn(() => () => undefined),
  } as unknown as AudioController;
}

function seedSlot(slot: SaveSlotId): void {
  const profile = createProfile(gameData as never);
  const city = createCityState();
  const raw = serializeSave({ profile, city, shop: null, run: null } as never, gameData as never, saveConfig);
  localStorage.setItem(`${saveConfig.key}.slot.${slot}`, raw);
}

describe('menu principal (screen.ts)', () => {
  let root: HTMLElement;
  let handle: MainMenuScreenHandle | null = null;
  let onStartSlot: ReturnType<typeof vi.fn>;

  function mount(): void {
    handle = createMainMenuScreen(root, {
      storage: localStorage,
      data: gameData as never,
      saveConfig,
      audio: makeAudio(),
      settings: { ...DEFAULT_USER_SETTINGS },
      search: '',
      onStartSlot: (slot) => {
        onStartSlot(slot);
      },
      onSettingsChange: vi.fn(),
    });
  }

  const q = <T extends HTMLElement>(selector: string): T | null => root.querySelector<T>(selector);
  const click = (selector: string): void => {
    const node = q(selector);
    expect(node, `elemento ${selector}`).not.toBeNull();
    node!.click();
  };

  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app')!;
    onStartSlot = vi.fn();
    backdropDestroy.mockClear();
    createMenuBackdrop.mockClear();
  });

  afterEach(() => {
    handle?.destroy();
    handle = null;
  });

  it('mostra Continuar somente quando existe um save', () => {
    mount();
    expect(q("[data-phase='main-menu']")).not.toBeNull();
    expect(q("[data-action='continue-game']")).toBeNull();
    expect(q("[data-action='new-game']")).not.toBeNull();
    handle!.destroy();

    seedSlot(2);
    mount();
    const cont = q("[data-action='continue-game']");
    expect(cont).not.toBeNull();
    expect(cont!.dataset.slot).toBe('2');
    expect(cont!.textContent).toContain('Slot 2');
    cont!.click();
    expect(onStartSlot).toHaveBeenCalledWith(2);
  });

  it('Novo jogo usa o primeiro slot vazio', () => {
    seedSlot(1);
    mount();
    click("[data-action='new-game']");
    expect(onStartSlot).toHaveBeenCalledWith(2);
  });

  it('Novo jogo com os 3 slots cheios abre Saves com aviso', () => {
    seedSlot(1);
    seedSlot(2);
    seedSlot(3);
    mount();
    click("[data-action='new-game']");
    expect(onStartSlot).not.toHaveBeenCalled();
    expect(q("[data-role='save-slots']")).not.toBeNull();
    const feedback = q("[data-role='menu-feedback']");
    expect(feedback!.hidden).toBe(false);
    expect(feedback!.textContent).toMatch(/slots/i);
  });

  it('abre e fecha painéis pelo botão e pelo Escape, devolvendo o foco à entrada', () => {
    mount();
    expect(q("[data-role='settings-panel']")).toBeNull();
    click("[data-action='open-panel'][data-panel='settings']");
    expect(q("[data-role='settings-panel']")).not.toBeNull();
    click("[data-action='close-panel']");
    expect(q("[data-role='settings-panel']")).toBeNull();

    click("[data-action='open-panel'][data-panel='credits']");
    expect(q("[data-role='credits-panel']")).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(q("[data-role='credits-panel']")).toBeNull();
    expect(document.activeElement).toBe(q("[data-action='open-panel'][data-panel='credits']"));
  });

  it('ArrowDown e ArrowUp movem o foco entre as entradas', () => {
    mount();
    const entries = Array.from(root.querySelectorAll<HTMLElement>('.menu-entry'));
    expect(entries.length).toBe(4);
    entries[0]!.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    expect(document.activeElement).toBe(entries[1]);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    expect(document.activeElement).toBe(entries[entries.length - 1]);
  });

  it('apagar exige confirmação em dois passos e permite cancelar', () => {
    seedSlot(1);
    mount();
    click("[data-action='open-panel'][data-panel='saves']");
    click("[data-action='delete-slot'][data-slot='1']");
    expect(q("[data-action='confirm-delete-slot']")).not.toBeNull();
    click("[data-action='cancel-delete-slot']");
    expect(q("[data-action='confirm-delete-slot']")).toBeNull();
    expect(localStorage.getItem(`${saveConfig.key}.slot.1`)).not.toBeNull();

    click("[data-action='delete-slot'][data-slot='1']");
    click("[data-action='confirm-delete-slot']");
    expect(localStorage.getItem(`${saveConfig.key}.slot.1`)).toBeNull();
    expect(q("[data-role='menu-feedback']")!.textContent).toContain('Slot 1 apagado');
    expect(q("[data-action='continue-game']")).toBeNull();
  });

  it('o fundo persiste entre redesenhos e destroy limpa tudo', () => {
    mount();
    expect(createMenuBackdrop).toHaveBeenCalledTimes(1);
    click("[data-action='open-panel'][data-panel='saves']");
    click("[data-action='close-panel']");
    expect(createMenuBackdrop).toHaveBeenCalledTimes(1);
    expect(document.body.classList.contains('has-main-menu')).toBe(true);

    handle!.destroy();
    expect(backdropDestroy).toHaveBeenCalledTimes(1);
    expect(document.body.classList.contains('has-main-menu')).toBe(false);
    expect(q("[data-phase='main-menu']")).toBeNull();

    // Depois de destruído, teclas não fazem nada nem lançam erro.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  });
});
