import type { AudioController, AudioSettings } from './audio';

export interface AudioControlsHandle {
  element: HTMLElement;
  destroy(): void;
}

export interface AudioControlsOptions {
  bindShortcut?: boolean;
  includeMaster?: boolean;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return target.isContentEditable;
}

export function createAudioControls(
  audio: AudioController,
  options: AudioControlsOptions = {},
): AudioControlsHandle {
  const bindShortcut = options.bindShortcut !== false;
  const includeMaster = options.includeMaster === true;

  const container = document.createElement('div');
  container.dataset.role = 'audio-controls';
  container.setAttribute('role', 'group');
  container.setAttribute('aria-label', 'Controles de áudio');

  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.dataset.action = 'toggle-mute';
  muteBtn.addEventListener('click', () => {
    audio.unlock();
    audio.toggleMuted();
  });

  let masterSlider: HTMLInputElement | null = null;
  let masterLabel: HTMLLabelElement | null = null;
  if (includeMaster) {
    masterLabel = document.createElement('label');
    masterLabel.textContent = 'Geral ';
    masterSlider = document.createElement('input');
    masterSlider.type = 'range';
    masterSlider.min = '0';
    masterSlider.max = '1';
    masterSlider.step = '0.05';
    masterSlider.dataset.role = 'volume-master';
    masterSlider.setAttribute('aria-label', 'Volume geral');
    masterSlider.addEventListener('input', () => {
      audio.unlock();
      audio.setMasterVolume(Number(masterSlider!.value));
    });
    masterLabel.append(masterSlider);
  }

  const sfxLabel = document.createElement('label');
  sfxLabel.textContent = 'Efeitos ';
  const sfxSlider = document.createElement('input');
  sfxSlider.type = 'range';
  sfxSlider.min = '0';
  sfxSlider.max = '1';
  sfxSlider.step = '0.05';
  sfxSlider.dataset.role = 'volume-sfx';
  sfxSlider.setAttribute('aria-label', 'Volume dos efeitos');
  sfxSlider.addEventListener('input', () => {
    audio.unlock();
    audio.setSfxVolume(Number(sfxSlider.value));
  });
  sfxLabel.append(sfxSlider);

  const musicLabel = document.createElement('label');
  musicLabel.textContent = 'Música ';
  const musicSlider = document.createElement('input');
  musicSlider.type = 'range';
  musicSlider.min = '0';
  musicSlider.max = '1';
  musicSlider.step = '0.05';
  musicSlider.dataset.role = 'volume-music';
  musicSlider.setAttribute('aria-label', 'Volume da música');
  musicSlider.addEventListener('input', () => {
    audio.unlock();
    audio.setMusicVolume(Number(musicSlider.value));
  });
  musicLabel.append(musicSlider);

  if (masterLabel) {
    container.append(muteBtn, masterLabel, sfxLabel, musicLabel);
  } else {
    container.append(muteBtn, sfxLabel, musicLabel);
  }

  function sync(settings: AudioSettings): void {
    container.dataset.muted = String(settings.muted);
    muteBtn.setAttribute('aria-pressed', String(settings.muted));
    muteBtn.textContent = settings.muted ? 'Mudo (M)' : 'Som (M)';
    if (masterSlider) {
      masterSlider.value = String(settings.masterVolume);
    }
    sfxSlider.value = String(settings.sfxVolume);
    musicSlider.value = String(settings.musicVolume);
  }

  sync(audio.getSettings());
  const unsubscribe = audio.subscribe(sync);

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isEditableTarget(event.target)) return;
    if (event.key === 'm' || event.key === 'M') {
      event.preventDefault();
      audio.unlock();
      audio.toggleMuted();
    }
  };

  if (bindShortcut && typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
  }

  return {
    element: container,
    destroy(): void {
      unsubscribe();
      if (bindShortcut && typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKeyDown);
      }
    },
  };
}
