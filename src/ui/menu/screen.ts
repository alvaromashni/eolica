import './menu.css';
import type { SaveConfig, SaveReferenceData } from '../../engine/save';
import type { AudioController } from '../audio/audio';
import {
  deleteSaveSlot,
  exportSlotSaveJson,
  getActiveSaveSlot,
  importSlotSaveJson,
  listSaveSlots,
} from '../save-storage';
import type { SaveSlotEntry, SaveSlotId } from '../save-storage';
import {
  applyReducedMotionPreference,
  clampLookSensitivity,
  resolveWorld3dEnabled,
} from '../settings';
import type { UserSettings } from '../settings';
import { createSettingsPanel } from './settingsPanel';
import type { SettingsPanelHandle } from './settingsPanel';
import { createMenuBackdrop } from './backdrop';
import type { MenuBackdropHandle } from './backdrop';

export type MainMenuTab = 'saves' | 'settings' | 'credits';

export interface MainMenuScreenHandle {
  destroy(): void;
}

export interface MainMenuScreenOptions {
  storage: Storage | undefined;
  data: SaveReferenceData;
  saveConfig: SaveConfig;
  audio: AudioController;
  settings: UserSettings;
  search?: string;
  onStartSlot: (slot: SaveSlotId) => void | Promise<void>;
  onSettingsChange: (next: UserSettings) => void;
}

const BODY_CLASS = 'has-main-menu';

const PANEL_TITLES: Record<MainMenuTab, string> = {
  saves: 'Saves',
  settings: 'Configurações',
  credits: 'Créditos',
};

function formatSavedDate(timestamp: number | null): string {
  if (timestamp === null) return '';
  try {
    return new Date(timestamp).toLocaleString('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return '';
  }
}

function triggerJsonDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function pickPrimarySlot(
  entries: readonly SaveSlotEntry[],
  activeSlot: SaveSlotId,
): SaveSlotEntry | null {
  const preferred = entries.find((e) => e.slot === activeSlot && !e.empty && !e.error);
  if (preferred) return preferred;
  return entries.find((e) => !e.empty && !e.error) ?? null;
}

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

function focusKey(node: Element | null): string | null {
  if (!(node instanceof HTMLElement)) return null;
  const d = node.dataset;
  if (!d.action && !d.setting) return null;
  return [d.action ?? '', d.slot ?? '', d.panel ?? '', d.setting ?? '', d.value ?? ''].join('|');
}

export function createMainMenuScreen(
  root: HTMLElement,
  options: MainMenuScreenOptions,
): MainMenuScreenHandle {
  let openPanel: MainMenuTab | null = null;
  let panelJustOpened = false;
  let firstRender = true;
  let currentSettings: UserSettings = { ...options.settings };
  let confirmDeleteSlot: SaveSlotId | null = null;
  let feedbackMessage = '';
  let feedbackKind: 'info' | 'error' = 'info';
  let busy = false;
  let destroyed = false;
  let settingsHandle: SettingsPanelHandle | null = null;

  const search = options.search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const urlMundoOverride = new URLSearchParams(search).get('mundo');

  const shell = el('section');
  shell.dataset.phase = 'main-menu';
  shell.setAttribute('aria-label', 'Menu principal');
  const ui = el('div', 'menu-ui');
  shell.append(ui);
  document.body.classList.add(BODY_CLASS);
  root.replaceChildren(shell);

  function world3dWanted(): boolean {
    return resolveWorld3dEnabled({ world3d: { enabled: true } }, search, currentSettings);
  }
  let backdropWorld3d = world3dWanted();
  let backdrop: MenuBackdropHandle = createMenuBackdrop(shell, { world3d: backdropWorld3d });

  function cleanupAudioControls(): void {
    if (settingsHandle) {
      settingsHandle.destroy();
      settingsHandle = null;
    }
  }

  function setFeedback(message: string, kind: 'info' | 'error' = 'info'): void {
    feedbackMessage = message;
    feedbackKind = kind;
  }

  function updateSettings(partial: Partial<UserSettings>): void {
    currentSettings = {
      ...currentSettings,
      ...partial,
      lookSensitivity:
        partial.lookSensitivity !== undefined
          ? clampLookSensitivity(partial.lookSensitivity)
          : currentSettings.lookSensitivity,
    };
    if (partial.reducedMotion !== undefined) {
      applyReducedMotionPreference(currentSettings.reducedMotion);
    }
    if (partial.worldMode !== undefined) {
      const wanted = world3dWanted();
      if (wanted !== backdropWorld3d) {
        backdropWorld3d = wanted;
        backdrop.destroy();
        backdrop = createMenuBackdrop(shell, { world3d: wanted });
      }
    }
    options.onSettingsChange(currentSettings);
  }

  function startSlot(slot: SaveSlotId): void {
    if (busy || destroyed) return;
    busy = true;
    options.audio.unlock();
    options.audio.handleEvents('ui', [{ kind: 'click' }]);
    const result = options.onStartSlot(slot);
    if (result && typeof (result as Promise<void>).then === 'function') {
      (result as Promise<void>).finally(() => {
        busy = false;
      });
    } else {
      busy = false;
    }
  }

  function showPanel(panel: MainMenuTab | null): void {
    if (openPanel !== panel) {
      panelJustOpened = panel !== null;
      confirmDeleteSlot = null;
      setFeedback('');
    }
    openPanel = panel;
    redraw();
  }

  function startNewGame(): void {
    const entries = listSaveSlots(options.storage, options.data, options.saveConfig);
    const free = entries.find((e) => e.empty);
    if (free) {
      startSlot(free.slot);
      return;
    }
    openPanel = 'saves';
    panelJustOpened = true;
    confirmDeleteSlot = null;
    setFeedback(
      'Todos os slots estão ocupados. Escolha um slot para jogar ou apague um para começar um novo jogo.',
      'info',
    );
    redraw();
  }

  function renderSavesPanel(
    entries: readonly SaveSlotEntry[],
    activeSlot: SaveSlotId,
  ): HTMLElement {
    const panel = document.createElement('section');
    panel.dataset.role = 'save-slots';
    panel.setAttribute('aria-label', 'Slots de progresso');

    const grid = document.createElement('div');
    grid.className = 'save-slots-grid';

    for (const entry of entries) {
      const isActive = !entry.empty && !entry.error && entry.slot === activeSlot;
      const playable = !entry.empty && !entry.error;
      const card = document.createElement('article');
      card.className = 'save-slot-card';
      card.dataset.slot = String(entry.slot);
      card.dataset.empty = String(entry.empty);
      card.dataset.active = String(isActive);

      const header = document.createElement('header');
      header.className = 'save-slot-head';

      const heading = el('h3', 'save-slot-title');
      heading.append(el('span', 'save-slot-num', String(entry.slot)), `Slot ${entry.slot}`);
      header.append(heading);

      const badges = document.createElement('div');
      badges.className = 'save-slot-badges';
      if (isActive) {
        badges.append(el('span', 'save-slot-badge save-slot-badge-active', 'Último jogado'));
      }
      if (entry.summary?.gameCompleted) {
        const winBadge = el('span', 'save-slot-badge save-slot-badge-victory', '★ Vitória');
        winBadge.dataset.victory = 'true';
        badges.append(winBadge);
      }
      if (badges.childElementCount > 0) header.append(badges);

      const body = document.createElement('div');
      body.className = 'save-slot-body';

      if (entry.empty) {
        body.append(el('p', 'save-slot-empty', 'Espaço vazio — comece uma nova jornada.'));
      } else if (entry.error || !entry.summary) {
        body.append(
          el('p', 'save-slot-error', entry.error ?? 'Save corrompido ou incompatível.'),
        );
      } else {
        const stats = document.createElement('dl');
        stats.className = 'save-slot-stats';
        const pairs: Array<[string, string]> = [
          ['Ouro', `${entry.summary.gold}`],
          ['Runs', `${entry.summary.runsCompleted}`],
          ['Baralho', `${entry.summary.deckSize} cartas`],
          ['Dungeon', entry.summary.highestDungeonName],
        ];
        for (const [label, value] of pairs) {
          const row = el('div', 'save-slot-stat');
          row.append(el('dt', undefined, label), el('dd', undefined, value));
          stats.append(row);
        }
        body.append(stats);

        const dateStr = formatSavedDate(entry.summary.savedAt);
        if (dateStr) body.append(el('p', 'save-slot-date', `Salvo em ${dateStr}`));
      }

      const actions = document.createElement('div');
      actions.className = 'save-slot-actions';

      const playBtn = el('button', playable ? 'restart-btn save-slot-play' : 'secondary-btn save-slot-play');
      playBtn.type = 'button';
      playBtn.dataset.action = 'play-slot';
      playBtn.dataset.slot = String(entry.slot);
      playBtn.textContent = playable ? 'Continuar' : 'Novo jogo';
      playBtn.addEventListener('click', () => startSlot(entry.slot));
      actions.append(playBtn);

      const tools = document.createElement('div');
      tools.className = 'save-slot-tools';

      const exportBtn = el('button', 'secondary-btn save-slot-tool-btn', 'Exportar');
      exportBtn.type = 'button';
      exportBtn.dataset.action = 'export-slot';
      exportBtn.dataset.slot = String(entry.slot);
      exportBtn.title = `Baixar o Slot ${entry.slot} em JSON`;
      exportBtn.disabled = entry.empty || Boolean(entry.error);
      exportBtn.addEventListener('click', () => {
        const json = exportSlotSaveJson(
          options.storage,
          entry.slot,
          options.data,
          options.saveConfig,
        );
        if (!json) {
          setFeedback(`Não foi possível exportar o Slot ${entry.slot}.`, 'error');
          redraw();
          return;
        }
        triggerJsonDownload(`eolica-slot-${entry.slot}.json`, json);
        setFeedback(`Slot ${entry.slot} exportado em JSON.`, 'info');
        redraw();
      });

      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'application/json,.json';
      fileInput.hidden = true;
      fileInput.setAttribute('aria-label', `Importar arquivo JSON para o Slot ${entry.slot}`);
      fileInput.addEventListener('change', () => {
        const file = fileInput.files?.[0];
        fileInput.value = '';
        if (!file) return;
        void file
          .text()
          .then((raw) => {
            if (destroyed) return;
            const res = importSlotSaveJson(
              options.storage,
              entry.slot,
              raw,
              options.data,
              options.saveConfig,
            );
            if (!res.ok) {
              setFeedback(`Falha ao importar no Slot ${entry.slot}: ${res.error}`, 'error');
            } else {
              confirmDeleteSlot = null;
              setFeedback(`Save importado com sucesso no Slot ${entry.slot}.`, 'info');
            }
            redraw();
          })
          .catch(() => {
            if (destroyed) return;
            setFeedback('Não foi possível ler o arquivo selecionado.', 'error');
            redraw();
          });
      });

      const importBtn = el('button', 'secondary-btn save-slot-tool-btn', 'Importar');
      importBtn.type = 'button';
      importBtn.dataset.action = 'import-slot';
      importBtn.dataset.slot = String(entry.slot);
      importBtn.title = `Carregar um JSON no Slot ${entry.slot}`;
      importBtn.addEventListener('click', () => fileInput.click());

      tools.append(exportBtn, importBtn, fileInput);

      if (!entry.empty) {
        if (confirmDeleteSlot === entry.slot) {
          const confirmBtn = el('button', 'save-slot-tool-btn save-slot-danger-btn', 'Confirmar apagar?');
          confirmBtn.type = 'button';
          confirmBtn.dataset.action = 'confirm-delete-slot';
          confirmBtn.dataset.slot = String(entry.slot);
          confirmBtn.addEventListener('click', () => {
            deleteSaveSlot(options.storage, entry.slot, options.saveConfig);
            confirmDeleteSlot = null;
            setFeedback(`Slot ${entry.slot} apagado.`, 'info');
            redraw();
          });

          const cancelBtn = el('button', 'secondary-btn save-slot-tool-btn', 'Cancelar');
          cancelBtn.type = 'button';
          cancelBtn.dataset.action = 'cancel-delete-slot';
          cancelBtn.addEventListener('click', () => {
            confirmDeleteSlot = null;
            redraw();
          });

          tools.append(confirmBtn, cancelBtn);
        } else {
          const deleteBtn = el('button', 'secondary-btn save-slot-tool-btn save-slot-delete-btn', 'Apagar');
          deleteBtn.type = 'button';
          deleteBtn.dataset.action = 'delete-slot';
          deleteBtn.dataset.slot = String(entry.slot);
          deleteBtn.title = `Apagar o Slot ${entry.slot}`;
          deleteBtn.addEventListener('click', () => {
            confirmDeleteSlot = entry.slot;
            redraw();
          });
          tools.append(deleteBtn);
        }
      }

      actions.append(tools);
      card.append(header, body, actions);
      grid.append(card);
    }

    panel.append(grid);
    return panel;
  }

  function renderSettingsPanel(): HTMLElement {
    settingsHandle = createSettingsPanel({
      audio: options.audio,
      settings: currentSettings,
      urlMundoOverride: urlMundoOverride,
      context: 'menu',
      onChange: (partial) => {
        updateSettings(partial);
        return currentSettings;
      },
    });
    return settingsHandle.element;
  }

  function renderCreditsPanel(): HTMLElement {
    const panel = document.createElement('section');
    panel.dataset.role = 'credits-panel';
    panel.setAttribute('aria-label', 'Créditos');

    const title = document.createElement('h3');
    title.textContent = 'Sobre Eólica';

    const list = document.createElement('dl');
    list.className = 'credits-list';

    const items: Array<[string, string]> = [
      ['Projeto', 'Eólica — jogo original criado para a VibeJam.'],
      [
        'Áudio',
        'Trilha sonora e efeitos sonoros 100% procedurais sintetizados em tempo real via Web Audio API.',
      ],
      [
        'Arte e Mundo 3D',
        'Ilustrações SVG em nanquim, paleta Âmbar e Musgo, e vila/loja low-poly em Three.js.',
      ],
      [
        'Tipografia',
        'Grenze Gotisch, Alegreya Sans e Alegreya Sans SC (Google Fonts, licença OFL).',
      ],
      [
        'Offline e Privacidade',
        'Sem servidor, sem contas e sem rastreamento. Todo progresso fica salvo apenas no seu navegador.',
      ],
    ];

    for (const [term, desc] of items) {
      const row = document.createElement('div');
      row.className = 'credits-row';
      const dt = document.createElement('dt');
      dt.textContent = term;
      const dd = document.createElement('dd');
      dd.textContent = desc;
      row.append(dt, dd);
      list.append(row);
    }

    panel.append(title, list);
    return panel;
  }


  function renderEntry(
    index: number,
    label: string,
    attrs: Record<string, string>,
    handler: () => void,
    meta?: string,
    pressed?: boolean,
  ): HTMLButtonElement {
    const btn = el('button', 'menu-entry');
    btn.type = 'button';
    btn.style.setProperty('--i', String(index));
    for (const [k, v] of Object.entries(attrs)) btn.dataset[k] = v;
    if (pressed !== undefined) btn.setAttribute('aria-expanded', String(pressed));
    btn.append(el('span', 'menu-entry-label', label));
    if (meta) btn.append(el('span', 'menu-entry-meta', meta));
    btn.addEventListener('click', handler);
    return btn;
  }

  function renderFeedback(): HTMLElement {
    const feedback = document.createElement('p');
    feedback.dataset.role = 'menu-feedback';
    feedback.dataset.kind = feedbackKind;
    feedback.setAttribute('aria-live', 'polite');
    feedback.hidden = feedbackMessage === '';
    feedback.textContent = feedbackMessage;
    return feedback;
  }

  function renderPanel(
    tab: MainMenuTab,
    entries: readonly SaveSlotEntry[],
    activeSlot: SaveSlotId,
  ): HTMLElement {
    const board = el('aside', 'menu-panel');
    board.dataset.panel = tab;
    board.dataset.fresh = String(panelJustOpened);
    board.setAttribute('role', 'dialog');
    board.setAttribute('aria-label', PANEL_TITLES[tab]);

    const sheet = el('div', 'menu-sheet');
    const head = el('header', 'menu-sheet-head');
    head.append(el('h2', 'menu-sheet-title', PANEL_TITLES[tab]));
    const close = el('button', 'menu-panel-close', '×');
    close.type = 'button';
    close.dataset.action = 'close-panel';
    close.setAttribute('aria-label', 'Fechar painel');
    close.addEventListener('click', () => closePanel());
    head.append(close);

    const body = el('div', 'menu-sheet-body');
    body.append(renderFeedback());
    if (tab === 'saves') body.append(renderSavesPanel(entries, activeSlot));
    else if (tab === 'settings') body.append(renderSettingsPanel());
    else body.append(renderCreditsPanel());

    sheet.append(head, body);
    board.append(sheet);
    return board;
  }

  function closePanel(): void {
    if (openPanel === null) return;
    const key = openPanel;
    showPanel(null);
    const trigger = ui.querySelector<HTMLElement>(`[data-action='open-panel'][data-panel='${key}']`);
    trigger?.focus();
  }

  function redraw(): void {
    if (destroyed) return;
    cleanupAudioControls();
    const previousFocus = focusKey(document.activeElement);

    const entries = listSaveSlots(options.storage, options.data, options.saveConfig);
    const activeSlot = getActiveSaveSlot(options.storage, options.saveConfig);
    const primarySlot = pickPrimarySlot(entries, activeSlot);

    ui.dataset.intro = String(firstRender);
    ui.dataset.panelOpen = String(openPanel !== null);

    const column = el('div', 'menu-column');
    const hero = el('header', 'menu-hero');
    hero.append(
      el('h1', 'menu-title', 'Eólica'),
      el('p', 'menu-subtitle', 'Explore masmorras, lute com cartas e administre sua loja.'),
    );

    const list = el('nav', 'menu-list');
    list.setAttribute('aria-label', 'Menu principal');
    let index = 0;
    if (primarySlot && primarySlot.summary) {
      const s = primarySlot.summary;
      list.append(
        renderEntry(
          index++,
          'Continuar',
          { action: 'continue-game', slot: String(primarySlot.slot) },
          () => startSlot(primarySlot.slot),
          `Slot ${primarySlot.slot} · ${s.gold} ouro · ${s.highestDungeonName} · ${s.deckSize} cartas`,
        ),
      );
    }
    list.append(
      renderEntry(index++, 'Novo jogo', { action: 'new-game' }, () => startNewGame()),
    );
    const panelEntries: Array<[MainMenuTab, string]> = [
      ['saves', 'Carregar / Saves'],
      ['settings', 'Configurações'],
      ['credits', 'Créditos'],
    ];
    for (const [tab, label] of panelEntries) {
      list.append(
        renderEntry(
          index++,
          label,
          { action: 'open-panel', panel: tab },
          () => showPanel(openPanel === tab ? null : tab),
          undefined,
          openPanel === tab,
        ),
      );
    }
    column.append(hero, list);
    if (openPanel === null) column.append(renderFeedback());

    const footer = el('footer', 'menu-footer');
    footer.textContent = 'Feito para a VibeJam · Seu progresso fica salvo neste navegador';

    const children: HTMLElement[] = [column];
    if (openPanel !== null) children.push(renderPanel(openPanel, entries, activeSlot));
    children.push(footer);
    ui.replaceChildren(...children);

    panelJustOpened = false;
    firstRender = false;

    if (previousFocus) {
      const target = Array.from(ui.querySelectorAll<HTMLElement>('button, input')).find(
        (node) => focusKey(node) === previousFocus && !(node as HTMLButtonElement).disabled,
      );
      target?.focus();
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (destroyed) return;
    if (event.key === 'Escape' && openPanel !== null) {
      event.preventDefault();
      closePanel();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const entries = Array.from(ui.querySelectorAll<HTMLButtonElement>('.menu-entry'));
    if (entries.length === 0) return;
    const current = entries.indexOf(document.activeElement as HTMLButtonElement);
    const inList = current >= 0;
    if (!inList && document.activeElement !== document.body && document.activeElement !== null) {
      return;
    }
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const next = inList ? (current + step + entries.length) % entries.length : step === 1 ? 0 : entries.length - 1;
    entries[next]?.focus();
  }
  document.addEventListener('keydown', onKeyDown);

  redraw();

  return {
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      document.removeEventListener('keydown', onKeyDown);
      cleanupAudioControls();
      backdrop.destroy();
      document.body.classList.remove(BODY_CLASS);
      shell.remove();
    },
  };
}
