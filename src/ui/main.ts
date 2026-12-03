import './theme.css';
import { audioConfig, gameData, modelsManifest, saveConfig } from '../data';
import { createAudio } from './audio/audio';
import { buildFallbackUrlWithout3d, buildPreloadTasks } from './bootstrap';
import { loadGameSnapshot, saveGameSnapshot } from './save-storage';
import { createLoader, preload } from './loading';
import { createRunScreen } from './run/screen';
import { isWorld3dEnabled } from './world/hub';

function parseSeedFromUrl(): number {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('seed');
  if (raw !== null && raw.trim() !== '') {
    const parsed = Number(raw);
    if (Number.isInteger(parsed)) {
      return parsed;
    }
  }
  return Date.now();
}

async function bootstrap(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) {
    return;
  }

  const previewParams = new URLSearchParams(window.location.search);
  if (previewParams.get('sons') === '1') {
    let storage: Storage | undefined;
    try {
      storage = window.localStorage;
    } catch {
      storage = undefined;
    }
    const audio = createAudio({ config: audioConfig, storage });
    const { createAudioPreview } = await import('./audio/preview');
    createAudioPreview(root, audioConfig, audio);
    return;
  }

  if (previewParams.get('cena') === 'modelos' || (previewParams.get('cena') === 'personagens' && previewParams.get('versao') !== '3')) {
    const { createStaticCharacterPreview } = await import('./world/staticCharacterPreview');
    await createStaticCharacterPreview(root);
    return;
  }
  if (previewParams.get('cena') === 'personagens') {
    const { createCharacterPreview } = await import('./world/characterPreview');
    await createCharacterPreview(root);
    return;
  }

  if (new URLSearchParams(window.location.search).get('cena') === 'loja') {
    const { createWorldPreview } = await import('./world/preview');
    await createWorldPreview(root);
    return;
  }

  const world3dActive = isWorld3dEnabled(gameData.config, window.location.search);
  const loader = createLoader(
    root,
    world3dActive
      ? {
          onPlayWithout3d: () => {
            window.location.href = buildFallbackUrlWithout3d(window.location.href);
          },
        }
      : undefined,
  );

  const tasks = buildPreloadTasks({
    config: gameData.config,
    search: window.location.search,
    checkData: async () => {
      if (
        gameData.cardsById.size === 0 ||
        gameData.enemiesById.size === 0 ||
        gameData.dungeonsById.size === 0 ||
        gameData.customers.length === 0 ||
        gameData.shop.events.length === 0
      ) {
        throw new Error('Dados iniciais não carregados.');
      }
    },
    waitForFonts: async () => {
      if ('fonts' in document && document.fonts?.ready) {
        await document.fonts.ready;
      }
    },
    loadWorld3d: async (onProgress) => {
      const { preloadWorld3d } = await import('./world/assetPreload');
      await preloadWorld3d({
        manifest: modelsManifest,
        onProgress,
      });
    },
  });

  const ok = await preload(tasks, loader);

  if (ok) {
    let storage: Storage | undefined;
    try {
      storage = window.localStorage;
    } catch {
      storage = undefined;
    }
    const audio = createAudio({ config: audioConfig, storage });
    const loaded = loadGameSnapshot(storage, gameData, saveConfig);
    createRunScreen(root, gameData, parseSeedFromUrl(), {
      initialSnapshot: loaded.snapshot ?? undefined,
      onSave: (snapshot) => {
        saveGameSnapshot(storage, snapshot, gameData, saveConfig);
      },
      audio,
    });
  }
}

void bootstrap();
