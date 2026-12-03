import type { AudioConfig } from '../../engine/types';
import type { AudioController } from './audio';
import { createAudioControls } from './controls';

export interface AudioPreviewHandle {
  destroy(): void;
}

export function createAudioPreview(
  root: HTMLElement,
  config: AudioConfig,
  audio: AudioController,
): AudioPreviewHandle {
  const main = document.createElement('main');
  main.dataset.phase = 'audio-preview';

  const header = document.createElement('header');
  const title = document.createElement('h1');
  title.textContent = 'Audição de Áudio';

  const subtitle = document.createElement('p');
  subtitle.textContent =
    'Teste cada efeito sonoro e as duas trilhas procedurais direto do src/data/audio.json.';

  const controls = createAudioControls(audio, { includeMaster: true });
  header.append(title, subtitle, controls.element);

  // Trilhas
  const musicSection = document.createElement('section');
  musicSection.dataset.role = 'preview-music';
  const musicHeading = document.createElement('h2');
  musicHeading.textContent = 'Trilhas';

  const musicButtons = document.createElement('div');
  const cityBtn = document.createElement('button');
  cityBtn.type = 'button';
  cityBtn.dataset.action = 'play-music';
  cityBtn.dataset.track = 'city';
  cityBtn.textContent = `Tocar ${config.music.city.label}`;
  cityBtn.addEventListener('click', () => {
    audio.unlock();
    audio.setMusic('city');
  });

  const dungeonBtn = document.createElement('button');
  dungeonBtn.type = 'button';
  dungeonBtn.dataset.action = 'play-music';
  dungeonBtn.dataset.track = 'dungeon';
  dungeonBtn.textContent = `Tocar ${config.music.dungeon.label}`;
  dungeonBtn.addEventListener('click', () => {
    audio.unlock();
    audio.setMusic('dungeon');
  });

  const stopBtn = document.createElement('button');
  stopBtn.type = 'button';
  stopBtn.dataset.action = 'stop-music';
  stopBtn.textContent = 'Parar música';
  stopBtn.addEventListener('click', () => {
    audio.setMusic('none');
  });

  musicButtons.append(cityBtn, dungeonBtn, stopBtn);
  musicSection.append(musicHeading, musicButtons);

  // Mapa reverso: sfxId -> eventos que o disparam
  const eventsBySfxId = new Map<string, string[]>();
  for (const [eventKey, sfxId] of Object.entries(config.events)) {
    const list = eventsBySfxId.get(sfxId) ?? [];
    list.push(eventKey);
    eventsBySfxId.set(sfxId, list);
  }

  // Efeitos sonoros
  const sfxSection = document.createElement('section');
  sfxSection.dataset.role = 'preview-sfx';
  const sfxHeading = document.createElement('h2');
  sfxHeading.textContent = `Efeitos sonoros (${config.sfx.length})`;

  const sfxList = document.createElement('ul');
  for (const recipe of config.sfx) {
    const li = document.createElement('li');
    li.dataset.sfxId = recipe.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.action = 'play-sfx';
    btn.dataset.sfxId = recipe.id;
    btn.textContent = 'Tocar';
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playSfx(recipe.id);
    });

    const label = document.createElement('strong');
    label.textContent = ` ${recipe.label} `;

    const code = document.createElement('code');
    code.textContent = recipe.id;

    const mapped = eventsBySfxId.get(recipe.id) ?? [];
    const meta = document.createElement('span');
    meta.textContent = mapped.length > 0 ? ` — eventos: ${mapped.join(', ')}` : '';

    li.append(btn, label, code, meta);
    sfxList.append(li);
  }

  sfxSection.append(sfxHeading, sfxList);
  main.append(header, musicSection, sfxSection);
  root.replaceChildren(main);

  return {
    destroy(): void {
      controls.destroy();
      audio.setMusic('none');
    },
  };
}
