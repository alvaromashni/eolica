// Painel de Configurações compartilhado pelo menu principal e pelo menu de pausa.
import type { AudioController } from '../audio/audio';
import { createAudioControls } from '../audio/controls';
import type { AudioControlsHandle } from '../audio/controls';
import {
  LOOK_SENSITIVITY_MAX,
  LOOK_SENSITIVITY_MIN,
  clampLookSensitivity,
} from '../settings';
import type { ReducedMotionPreference, UserSettings, WorldModePreference } from '../settings';

export interface SettingsPanelOptions {
  audio?: AudioController;
  settings: UserSettings;
  /** Valor de `?mundo=` na URL, se houver (sobrescreve a preferência). */
  urlMundoOverride?: string | null;
  /** `game`: dentro da partida; avisa que o modo 3D/2D vale ao voltar para a cidade. */
  context: 'menu' | 'game';
  /** Aplica a mudança e devolve as configurações resultantes. */
  onChange: (partial: Partial<UserSettings>) => UserSettings | void;
}

export interface SettingsPanelHandle {
  element: HTMLElement;
  destroy(): void;
}

function group(title: string, desc?: string): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'settings-group';
  const heading = document.createElement('h3');
  heading.textContent = title;
  wrap.append(heading);
  if (desc) {
    const p = document.createElement('p');
    p.className = 'settings-desc';
    p.textContent = desc;
    wrap.append(p);
  }
  return wrap;
}

export function createSettingsPanel(options: SettingsPanelOptions): SettingsPanelHandle {
  let current: UserSettings = { ...options.settings };
  let audioControls: AudioControlsHandle | null = null;

  const panel = document.createElement('section');
  panel.dataset.role = 'settings-panel';
  panel.setAttribute('aria-label', 'Configurações');

  function apply(partial: Partial<UserSettings>): void {
    const result = options.onChange(partial);
    current = result ? { ...result } : { ...current, ...partial };
  }

  function segmented<T extends string>(
    label: string,
    setting: string,
    values: ReadonlyArray<{ value: T; label: string }>,
    selected: T,
    onPick: (value: T) => void,
  ): HTMLElement {
    const row = document.createElement('div');
    row.className = 'settings-segmented';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', label);
    for (const opt of values) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-pill-btn';
      btn.dataset.setting = setting;
      btn.dataset.value = opt.value;
      btn.setAttribute('aria-pressed', String(selected === opt.value));
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        onPick(opt.value);
        render();
        row.querySelector<HTMLElement>(`[data-value='${opt.value}']`)?.focus();
      });
      row.append(btn);
    }
    return row;
  }

  function render(): void {
    audioControls?.destroy();
    audioControls = null;

    const groups: HTMLElement[] = [];

    if (options.audio) {
      const audioGroup = group('Áudio');
      audioControls = createAudioControls(options.audio, { bindShortcut: options.context === 'menu' });
      audioGroup.append(audioControls.element);
      groups.push(audioGroup);
    }

    const worldDesc = options.urlMundoOverride
      ? `A URL atual (?mundo=${options.urlMundoOverride}) está sobrescrevendo esta preferência.`
      : 'Escolha entre caminhar em primeira pessoa (3D) ou usar menus diretos (2D).';
    const worldGroup = group('Visão da Cidade e da Loja', worldDesc);
    worldGroup.append(
      segmented<WorldModePreference>(
        'Modo da cidade e loja',
        'world-mode',
        [
          { value: 'auto', label: 'Automático' },
          { value: '3d', label: '3D' },
          { value: '2d', label: '2D' },
        ],
        current.worldMode,
        (value) => apply({ worldMode: value }),
      ),
    );
    if (options.context === 'game') {
      const note = document.createElement('p');
      note.className = 'settings-desc settings-note';
      note.dataset.role = 'world-mode-note';
      note.textContent = 'A mudança vale quando você voltar para a cidade.';
      worldGroup.append(note);
    }
    groups.push(worldGroup);

    const sensGroup = group('Sensibilidade da Câmera');
    const sensRow = document.createElement('div');
    sensRow.className = 'settings-slider-row';
    const sensSlider = document.createElement('input');
    sensSlider.type = 'range';
    sensSlider.min = String(LOOK_SENSITIVITY_MIN);
    sensSlider.max = String(LOOK_SENSITIVITY_MAX);
    sensSlider.step = '0.1';
    sensSlider.value = String(current.lookSensitivity);
    sensSlider.dataset.setting = 'look-sensitivity';
    sensSlider.setAttribute('aria-label', 'Sensibilidade da câmera');
    const sensValue = document.createElement('span');
    sensValue.className = 'settings-slider-value';
    sensValue.dataset.role = 'look-sensitivity-value';
    sensValue.textContent = `${current.lookSensitivity.toFixed(1)}×`;
    sensSlider.addEventListener('input', () => {
      const next = clampLookSensitivity(Number(sensSlider.value));
      sensValue.textContent = `${next.toFixed(1)}×`;
      apply({ lookSensitivity: next });
    });
    sensRow.append(sensSlider, sensValue);
    sensGroup.append(sensRow);
    groups.push(sensGroup);

    const motionGroup = group(
      'Movimento Reduzido',
      'Desliga tremidas, flashes e balanço de caminhada (head-bob).',
    );
    motionGroup.append(
      segmented<ReducedMotionPreference>(
        'Preferência de movimento reduzido',
        'reduced-motion',
        [
          { value: 'system', label: 'Sistema' },
          { value: 'on', label: 'Ativado' },
          { value: 'off', label: 'Desativado' },
        ],
        current.reducedMotion,
        (value) => apply({ reducedMotion: value }),
      ),
    );
    groups.push(motionGroup);

    panel.replaceChildren(...groups);
  }

  render();

  return {
    element: panel,
    destroy(): void {
      audioControls?.destroy();
      audioControls = null;
    },
  };
}
