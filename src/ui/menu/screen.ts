import type { SaveConfig, SaveReferenceData } from '../../engine/save';
import type { AudioController } from '../audio/audio';
import { createAudioControls } from '../audio/controls';
import type { AudioControlsHandle } from '../audio/controls';
import {
  deleteSaveSlot,
  exportSlotSaveJson,
  getActiveSaveSlot,
  importSlotSaveJson,
  listSaveSlots,
} from '../save-storage';
import type { SaveSlotEntry, SaveSlotId } from '../save-storage';
import {
  LOOK_SENSITIVITY_MAX,
  LOOK_SENSITIVITY_MIN,
  applyReducedMotionPreference,
  clampLookSensitivity,
} from '../settings';
import type {
  ReducedMotionPreference,
  UserSettings,
  WorldModePreference,
} from '../settings';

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

export function createMainMenuScreen(
  root: HTMLElement,
  options: MainMenuScreenOptions,
): MainMenuScreenHandle {
  let activeTab: MainMenuTab = 'saves';
  let currentSettings: UserSettings = { ...options.settings };
  let confirmDeleteSlot: SaveSlotId | null = null;
  let feedbackMessage = '';
  let feedbackKind: 'info' | 'error' = 'info';
  let busy = false;
  let destroyed = false;
  let activeAudioControls: AudioControlsHandle | null = null;

  const search = options.search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const urlMundoOverride = new URLSearchParams(search).get('mundo');

  function cleanupAudioControls(): void {
    if (activeAudioControls) {
      activeAudioControls.destroy();
      activeAudioControls = null;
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
      const card = document.createElement('article');
      card.className = 'save-slot-card';
      card.dataset.slot = String(entry.slot);
      card.dataset.empty = String(entry.empty);
      card.dataset.active = String(isActive);

      const header = document.createElement('header');
      header.className = 'save-slot-head';

      const heading = document.createElement('h2');
      heading.className = 'save-slot-title';
      heading.textContent = `Slot ${entry.slot}`;
      header.append(heading);

      const badges = document.createElement('div');
      badges.className = 'save-slot-badges';
      if (isActive) {
        const activeBadge = document.createElement('span');
        activeBadge.className = 'save-slot-badge save-slot-badge-active';
        activeBadge.textContent = 'Último jogado';
        badges.append(activeBadge);
      }
      if (entry.summary?.gameCompleted) {
        const winBadge = document.createElement('span');
        winBadge.className = 'save-slot-badge save-slot-badge-victory';
        winBadge.dataset.victory = 'true';
        winBadge.textContent = '★ Vitória';
        badges.append(winBadge);
      }
      if (badges.childElementCount > 0) {
        header.append(badges);
      }

      const body = document.createElement('div');
      body.className = 'save-slot-body';

      if (entry.empty) {
        const emptyText = document.createElement('p');
        emptyText.className = 'save-slot-empty';
        emptyText.textContent = 'Espaço vazio — comece uma nova jornada.';
        body.append(emptyText);
      } else if (entry.error || !entry.summary) {
        const errText = document.createElement('p');
        errText.className = 'save-slot-error';
        errText.textContent = entry.error ?? 'Save corrompido ou incompatível.';
        body.append(errText);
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
          const row = document.createElement('div');
          row.className = 'save-slot-stat';
          const dt = document.createElement('dt');
          dt.textContent = label;
          const dd = document.createElement('dd');
          dd.textContent = value;
          row.append(dt, dd);
          stats.append(row);
        }
        body.append(stats);

        const dateStr = formatSavedDate(entry.summary.savedAt);
        if (dateStr) {
          const savedLabel = document.createElement('p');
          savedLabel.className = 'save-slot-date';
          savedLabel.textContent = `Salvo em ${dateStr}`;
          body.append(savedLabel);
        }
      }

      const actions = document.createElement('div');
      actions.className = 'save-slot-actions';

      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.className = !entry.empty && !entry.error ? 'restart-btn' : 'secondary-btn';
      playBtn.dataset.action = 'play-slot';
      playBtn.dataset.slot = String(entry.slot);
      playBtn.textContent = !entry.empty && !entry.error ? 'Continuar' : 'Novo jogo';
      playBtn.addEventListener('click', () => startSlot(entry.slot));
      actions.append(playBtn);

      const tools = document.createElement('div');
      tools.className = 'save-slot-tools';

      const exportBtn = document.createElement('button');
      exportBtn.type = 'button';
      exportBtn.className = 'secondary-btn save-slot-tool-btn';
      exportBtn.dataset.action = 'export-slot';
      exportBtn.dataset.slot = String(entry.slot);
      exportBtn.textContent = 'Exportar';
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

      const importBtn = document.createElement('button');
      importBtn.type = 'button';
      importBtn.className = 'secondary-btn save-slot-tool-btn';
      importBtn.dataset.action = 'import-slot';
      importBtn.dataset.slot = String(entry.slot);
      importBtn.textContent = 'Importar';
      importBtn.addEventListener('click', () => fileInput.click());

      tools.append(exportBtn, importBtn, fileInput);

      if (!entry.empty) {
        if (confirmDeleteSlot === entry.slot) {
          const confirmBtn = document.createElement('button');
          confirmBtn.type = 'button';
          confirmBtn.className = 'save-slot-tool-btn save-slot-danger-btn';
          confirmBtn.dataset.action = 'confirm-delete-slot';
          confirmBtn.dataset.slot = String(entry.slot);
          confirmBtn.textContent = 'Confirmar apagar?';
          confirmBtn.addEventListener('click', () => {
            deleteSaveSlot(options.storage, entry.slot, options.saveConfig);
            confirmDeleteSlot = null;
            setFeedback(`Slot ${entry.slot} apagado.`, 'info');
            redraw();
          });

          const cancelBtn = document.createElement('button');
          cancelBtn.type = 'button';
          cancelBtn.className = 'secondary-btn save-slot-tool-btn';
          cancelBtn.dataset.action = 'cancel-delete-slot';
          cancelBtn.textContent = 'Cancelar';
          cancelBtn.addEventListener('click', () => {
            confirmDeleteSlot = null;
            redraw();
          });

          tools.append(confirmBtn, cancelBtn);
        } else {
          const deleteBtn = document.createElement('button');
          deleteBtn.type = 'button';
          deleteBtn.className = 'secondary-btn save-slot-tool-btn save-slot-delete-btn';
          deleteBtn.dataset.action = 'delete-slot';
          deleteBtn.dataset.slot = String(entry.slot);
          deleteBtn.textContent = 'Apagar';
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
    const panel = document.createElement('section');
    panel.dataset.role = 'settings-panel';
    panel.setAttribute('aria-label', 'Configurações');

    // 1. Áudio
    const audioGroup = document.createElement('div');
    audioGroup.className = 'settings-group';
    const audioHeading = document.createElement('h2');
    audioHeading.textContent = 'Áudio';
    activeAudioControls = createAudioControls(options.audio);
    audioGroup.append(audioHeading, activeAudioControls.element);

    // 2. Modo da Cidade e Loja
    const worldGroup = document.createElement('div');
    worldGroup.className = 'settings-group';
    const worldHeading = document.createElement('h2');
    worldHeading.textContent = 'Visão da Cidade e da Loja';
    const worldDesc = document.createElement('p');
    worldDesc.className = 'settings-desc';
    worldDesc.textContent = urlMundoOverride
      ? `A URL atual (?mundo=${urlMundoOverride}) está sobrescrevendo esta preferência.`
      : 'Escolha entre caminhar em primeira pessoa (3D) ou usar menus diretos (2D).';

    const worldBtns = document.createElement('div');
    worldBtns.className = 'settings-segmented';
    worldBtns.setAttribute('role', 'group');
    worldBtns.setAttribute('aria-label', 'Modo da cidade e loja');

    const worldOptions: Array<{ value: WorldModePreference; label: string }> = [
      { value: 'auto', label: 'Automático' },
      { value: '3d', label: '3D' },
      { value: '2d', label: '2D' },
    ];
    for (const opt of worldOptions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-pill-btn';
      btn.dataset.setting = 'world-mode';
      btn.dataset.value = opt.value;
      btn.setAttribute('aria-pressed', String(currentSettings.worldMode === opt.value));
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        updateSettings({ worldMode: opt.value });
        redraw();
      });
      worldBtns.append(btn);
    }
    worldGroup.append(worldHeading, worldDesc, worldBtns);

    // 3. Sensibilidade da câmera
    const sensGroup = document.createElement('div');
    sensGroup.className = 'settings-group';
    const sensHeading = document.createElement('h2');
    sensHeading.textContent = 'Sensibilidade da Câmera';
    const sensRow = document.createElement('div');
    sensRow.className = 'settings-slider-row';

    const sensSlider = document.createElement('input');
    sensSlider.type = 'range';
    sensSlider.min = String(LOOK_SENSITIVITY_MIN);
    sensSlider.max = String(LOOK_SENSITIVITY_MAX);
    sensSlider.step = '0.1';
    sensSlider.value = String(currentSettings.lookSensitivity);
    sensSlider.dataset.setting = 'look-sensitivity';
    sensSlider.setAttribute('aria-label', 'Sensibilidade da câmera');

    const sensValue = document.createElement('span');
    sensValue.className = 'settings-slider-value';
    sensValue.dataset.role = 'look-sensitivity-value';
    sensValue.textContent = `${currentSettings.lookSensitivity.toFixed(1)}×`;

    sensSlider.addEventListener('input', () => {
      const nextVal = clampLookSensitivity(Number(sensSlider.value));
      sensValue.textContent = `${nextVal.toFixed(1)}×`;
      updateSettings({ lookSensitivity: nextVal });
    });

    sensRow.append(sensSlider, sensValue);
    sensGroup.append(sensHeading, sensRow);

    // 4. Movimento reduzido
    const motionGroup = document.createElement('div');
    motionGroup.className = 'settings-group';
    const motionHeading = document.createElement('h2');
    motionHeading.textContent = 'Movimento Reduzido';
    const motionDesc = document.createElement('p');
    motionDesc.className = 'settings-desc';
    motionDesc.textContent = 'Desliga tremidas, flashes e balanço de caminhada (head-bob).';

    const motionBtns = document.createElement('div');
    motionBtns.className = 'settings-segmented';
    motionBtns.setAttribute('role', 'group');
    motionBtns.setAttribute('aria-label', 'Preferência de movimento reduzido');

    const motionOptions: Array<{ value: ReducedMotionPreference; label: string }> = [
      { value: 'system', label: 'Sistema' },
      { value: 'on', label: 'Ativado' },
      { value: 'off', label: 'Desativado' },
    ];
    for (const opt of motionOptions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-pill-btn';
      btn.dataset.setting = 'reduced-motion';
      btn.dataset.value = opt.value;
      btn.setAttribute('aria-pressed', String(currentSettings.reducedMotion === opt.value));
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        updateSettings({ reducedMotion: opt.value });
        redraw();
      });
      motionBtns.append(btn);
    }
    motionGroup.append(motionHeading, motionDesc, motionBtns);

    panel.append(audioGroup, worldGroup, sensGroup, motionGroup);
    return panel;
  }

  function renderCreditsPanel(): HTMLElement {
    const panel = document.createElement('section');
    panel.dataset.role = 'credits-panel';
    panel.setAttribute('aria-label', 'Créditos');

    const title = document.createElement('h2');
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

  function redraw(): void {
    if (destroyed) return;
    cleanupAudioControls();

    const entries = listSaveSlots(options.storage, options.data, options.saveConfig);
    const activeSlot = getActiveSaveSlot(options.storage, options.saveConfig);
    const primarySlot = pickPrimarySlot(entries, activeSlot);

    const shell = document.createElement('section');
    shell.dataset.phase = 'main-menu';
    shell.setAttribute('aria-label', 'Menu principal');

    // Cabeçalho hero
    const hero = document.createElement('header');
    hero.className = 'menu-hero';

    const title = document.createElement('h1');
    title.className = 'menu-title';
    title.textContent = 'Eólica';

    const subtitle = document.createElement('p');
    subtitle.className = 'menu-subtitle';
    subtitle.textContent = 'Explore masmorras, lute com cartas e administre sua loja.';

    const ctaWrap = document.createElement('div');
    ctaWrap.className = 'menu-cta-wrap';

    const ctaBtn = document.createElement('button');
    ctaBtn.type = 'button';
    ctaBtn.className = 'restart-btn menu-primary-cta';
    if (primarySlot && primarySlot.summary) {
      ctaBtn.dataset.action = 'continue-game';
      ctaBtn.dataset.slot = String(primarySlot.slot);
      ctaBtn.textContent = `Continuar — Slot ${primarySlot.slot}`;
      ctaBtn.addEventListener('click', () => startSlot(primarySlot.slot));

      const ctaMeta = document.createElement('p');
      ctaMeta.className = 'menu-cta-meta';
      ctaMeta.textContent = `${primarySlot.summary.gold} ouro · ${primarySlot.summary.highestDungeonName} · ${primarySlot.summary.deckSize} cartas`;
      ctaWrap.append(ctaBtn, ctaMeta);
    } else {
      ctaBtn.dataset.action = 'quick-play';
      ctaBtn.dataset.slot = '1';
      ctaBtn.textContent = 'Jogar';
      ctaBtn.addEventListener('click', () => startSlot(1));
      ctaWrap.append(ctaBtn);
    }

    hero.append(title, subtitle, ctaWrap);

    // Abas
    const nav = document.createElement('nav');
    nav.className = 'menu-tabs';
    nav.setAttribute('aria-label', 'Seções do menu');

    const tabs: Array<{ id: MainMenuTab; label: string }> = [
      { id: 'saves', label: 'Jogar / Saves' },
      { id: 'settings', label: 'Configurações' },
      { id: 'credits', label: 'Créditos' },
    ];
    for (const tab of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'menu-tab-btn';
      btn.dataset.tab = tab.id;
      btn.setAttribute('aria-pressed', String(activeTab === tab.id));
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        if (activeTab === tab.id) return;
        activeTab = tab.id;
        confirmDeleteSlot = null;
        redraw();
      });
      nav.append(btn);
    }

    const feedback = document.createElement('p');
    feedback.dataset.role = 'menu-feedback';
    feedback.dataset.kind = feedbackKind;
    feedback.setAttribute('aria-live', 'polite');
    feedback.hidden = feedbackMessage === '';
    feedback.textContent = feedbackMessage;

    const body = document.createElement('div');
    body.className = 'menu-body';
    if (activeTab === 'saves') {
      body.append(renderSavesPanel(entries, activeSlot));
    } else if (activeTab === 'settings') {
      body.append(renderSettingsPanel());
    } else {
      body.append(renderCreditsPanel());
    }

    shell.append(hero, nav, feedback, body);
    root.replaceChildren(shell);
  }

  redraw();

  return {
    destroy(): void {
      destroyed = true;
      cleanupAudioControls();
    },
  };
}
