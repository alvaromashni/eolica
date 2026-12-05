// Menu de pausa: o mesmo sistema do menu principal (placas à esquerda, painel de papel
// à direita), com o jogo escurecido atrás.
import './menu.css';
import '../panel/panel.css';
import type { AudioController } from '../audio/audio';
import type { UserSettings } from '../settings';
import { createHowToPlay } from './howToPlay';
import { createSettingsPanel } from './settingsPanel';
import type { SettingsPanelHandle } from './settingsPanel';

export type PausePanel = 'howto' | 'settings';

export interface PauseMenuOptions {
  audio?: AudioController;
  settings: UserSettings;
  urlMundoOverride?: string | null;
  initialPanel?: PausePanel | null;
  onSettingsChange: (partial: Partial<UserSettings>) => UserSettings;
  onResume: () => void;
  onReturnToMenu?: () => void;
  onRestartTutorial?: () => void;
  /** Rever o tutorial só faz sentido na cidade. */
  canRestartTutorial?: boolean;
}

export interface PauseMenuHandle {
  element: HTMLElement;
  destroy(): void;
}

const PANEL_TITLES: Record<PausePanel, string> = {
  howto: 'Como jogar',
  settings: 'Configurações',
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createPauseMenu(host: HTMLElement, options: PauseMenuOptions): PauseMenuHandle {
  let openPanel: PausePanel | null = options.initialPanel ?? null;
  let panelJustOpened = openPanel !== null;
  let firstRender = true;
  let settingsHandle: SettingsPanelHandle | null = null;
  let current: UserSettings = { ...options.settings };
  let destroyed = false;

  const layer = el('div', 'pause-layer');
  layer.dataset.role = 'pause-modal';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', 'Menu da partida');
  const ui = el('div', 'menu-ui');
  layer.append(ui);
  host.append(layer);

  function entry(
    index: number,
    label: string,
    attrs: Record<string, string>,
    handler: () => void,
    expanded?: boolean,
  ): HTMLButtonElement {
    const btn = el('button', 'menu-entry');
    btn.type = 'button';
    btn.style.setProperty('--i', String(index));
    for (const [k, v] of Object.entries(attrs)) btn.dataset[k] = v;
    if (expanded !== undefined) btn.setAttribute('aria-expanded', String(expanded));
    btn.append(el('span', 'menu-entry-label', label));
    btn.addEventListener('click', handler);
    return btn;
  }

  function showPanel(panel: PausePanel | null): void {
    if (openPanel !== panel) panelJustOpened = panel !== null;
    openPanel = panel;
    render();
  }

  function renderPanel(panel: PausePanel): HTMLElement {
    const board = el('aside', 'menu-panel pause-panel');
    board.dataset.panel = panel;
    board.dataset.fresh = String(panelJustOpened);
    board.setAttribute('role', 'dialog');
    board.setAttribute('aria-label', PANEL_TITLES[panel]);
    const sheet = el('div', 'menu-sheet');
    const head = el('header', 'menu-sheet-head');
    head.append(el('h2', 'menu-sheet-title', PANEL_TITLES[panel]));
    const close = el('button', 'menu-panel-close', '×');
    close.type = 'button';
    close.dataset.action = 'close-panel';
    close.setAttribute('aria-label', 'Fechar painel');
    close.addEventListener('click', () => showPanel(null));
    head.append(close);
    const body = el('div', 'menu-sheet-body');
    if (panel === 'settings') {
      settingsHandle = createSettingsPanel({
        audio: options.audio,
        settings: current,
        urlMundoOverride: options.urlMundoOverride,
        context: 'game',
        onChange: (partial) => {
          current = options.onSettingsChange(partial);
          return current;
        },
      });
      body.append(settingsHandle.element);
    } else {
      body.append(
        createHowToPlay({
          onRestartTutorial: options.onRestartTutorial,
          restartDisabledReason:
            options.canRestartTutorial === false ? 'Disponível quando você estiver na cidade.' : undefined,
        }),
      );
    }
    sheet.append(head, body);
    board.append(sheet);
    return board;
  }

  function render(): void {
    if (destroyed) return;
    settingsHandle?.destroy();
    settingsHandle = null;
    const hadFocus = ui.contains(document.activeElement);
    const focusedKey = hadFocus
      ? (document.activeElement as HTMLElement).dataset.panel ??
        (document.activeElement as HTMLElement).dataset.action ??
        null
      : null;

    ui.dataset.intro = String(firstRender);
    ui.dataset.panelOpen = String(openPanel !== null);

    const column = el('div', 'menu-column');
    const hero = el('header', 'menu-hero');
    hero.append(el('h1', 'menu-title pause-title', 'Pausa'), el('p', 'menu-subtitle', 'A aventura espera por você.'));

    const list = el('nav', 'menu-list');
    list.setAttribute('aria-label', 'Menu da partida');
    let index = 0;
    list.append(
      entry(index++, 'Retomar', { action: 'resume-game' }, () => options.onResume()),
      entry(index++, 'Como jogar', { action: 'open-panel', panel: 'howto' }, () => showPanel(openPanel === 'howto' ? null : 'howto'), openPanel === 'howto'),
      entry(index++, 'Configurações', { action: 'open-panel', panel: 'settings' }, () => showPanel(openPanel === 'settings' ? null : 'settings'), openPanel === 'settings'),
    );
    if (options.onReturnToMenu) {
      list.append(
        entry(index++, 'Voltar ao menu principal', { action: 'return-main-menu' }, () => options.onReturnToMenu?.()),
      );
    }
    column.append(hero, list);
    const children: HTMLElement[] = [column];
    if (openPanel) children.push(renderPanel(openPanel));
    ui.replaceChildren(...children);
    panelJustOpened = false;
    firstRender = false;

    if (focusedKey) {
      const target = Array.from(ui.querySelectorAll<HTMLElement>('button')).find(
        (node) => (node.dataset.panel ?? node.dataset.action) === focusedKey,
      );
      target?.focus();
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (destroyed) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (openPanel !== null) {
        const key = openPanel;
        showPanel(null);
        ui.querySelector<HTMLElement>(`[data-action='open-panel'][data-panel='${key}']`)?.focus();
      } else {
        options.onResume();
      }
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const entries = Array.from(ui.querySelectorAll<HTMLButtonElement>('.menu-entry'));
    if (entries.length === 0) return;
    const at = entries.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0 && document.activeElement !== document.body && document.activeElement !== null) return;
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const next = at >= 0 ? (at + step + entries.length) % entries.length : step === 1 ? 0 : entries.length - 1;
    entries[next]?.focus();
  }
  window.addEventListener('keydown', onKeyDown);

  render();
  ui.querySelector<HTMLElement>(openPanel ? `[data-panel='${openPanel}']` : '.menu-entry')?.focus({
    preventScroll: true,
  });

  return {
    element: layer,
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      window.removeEventListener('keydown', onKeyDown);
      settingsHandle?.destroy();
      settingsHandle = null;
      layer.remove();
    },
  };
}
