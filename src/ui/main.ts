import './theme.css';
import { audioConfig, gameData, modelsManifest, saveConfig } from '../data';
import { createAudio } from './audio/audio';
import { buildFallbackUrlWithout3d, buildPreloadTasks } from './bootstrap';
import { createLoader, preload } from './loading';
import { createMainMenuScreen } from './menu/screen';
import { createRunScreen } from './run/screen';
import {
  loadSlotSnapshot,
  loadTutorialState,
  saveSlotSnapshot,
  saveTutorialState,
  setActiveSaveSlot,
} from './save-storage';
import type { SaveSlotId } from './save-storage';
import {
  applyReducedMotionPreference,
  loadUserSettings,
  resolveWorld3dEnabled,
  saveUserSettings,
} from './settings';
import type { UserSettings } from './settings';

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

function getSafeLocalStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

async function bootstrap(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) {
    return;
  }

  const storage = getSafeLocalStorage();
  const previewParams = new URLSearchParams(window.location.search);
  if (previewParams.get('sons') === '1') {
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

  if (previewParams.get('cena') === 'loja') {
    const { createWorldPreview } = await import('./world/preview');
    await createWorldPreview(root);
    return;
  }

  let userSettings: UserSettings = loadUserSettings(storage);
  applyReducedMotionPreference(userSettings.reducedMotion);

  const initialWorld3dActive = resolveWorld3dEnabled(
    gameData.config,
    window.location.search,
    userSettings,
  );
  const loader = createLoader(
    root,
    initialWorld3dActive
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
    settings: userSettings,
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
  if (!ok) {
    return;
  }

  let world3dPreloaded = initialWorld3dActive;
  const audio = createAudio({ config: audioConfig, storage });
  let activeScreen: { destroy(): void } | null = null;

  function unmountActiveScreen(): void {
    if (activeScreen) {
      activeScreen.destroy();
      activeScreen = null;
    }
  }

  function handleSettingsChange(next: UserSettings): void {
    userSettings = next;
    saveUserSettings(storage, next);
    applyReducedMotionPreference(next.reducedMotion);
  }

  async function ensureWorld3dIfNeeded(): Promise<boolean> {
    const needs3d = resolveWorld3dEnabled(
      gameData.config,
      window.location.search,
      userSettings,
    );
    if (!needs3d || world3dPreloaded) {
      return true;
    }
    const onDemandLoader = createLoader(root!, {
      onPlayWithout3d: () => {
        window.location.href = buildFallbackUrlWithout3d(window.location.href);
      },
    });
    const loadedOk = await preload(
      [
        {
          label: 'Carregando o mundo',
          run: async (reportProgress) => {
            const { preloadWorld3d } = await import('./world/assetPreload');
            await preloadWorld3d({
              manifest: modelsManifest,
              onProgress: reportProgress ?? (() => {}),
            });
          },
        },
      ],
      onDemandLoader,
    );
    if (loadedOk) {
      world3dPreloaded = true;
    }
    return loadedOk;
  }

  async function startSlotGame(slot: SaveSlotId): Promise<void> {
    unmountActiveScreen();
    const ready3d = await ensureWorld3dIfNeeded();
    if (!ready3d) {
      return;
    }
    const loaded = loadSlotSnapshot(storage, slot, gameData, saveConfig);
    setActiveSaveSlot(storage, slot, saveConfig);
    const profileSnapshot = loaded.snapshot?.profile;
    const hasProgress =
      (profileSnapshot?.runsCompleted ?? 0) + (profileSnapshot?.runsLost ?? 0) > 0;
    activeScreen = createRunScreen(root!, gameData, parseSeedFromUrl(), {
      initialSnapshot: loaded.snapshot ?? undefined,
      onSave: (snapshot) => {
        saveSlotSnapshot(storage, slot, snapshot, gameData, saveConfig);
      },
      audio,
      settings: userSettings,
      onSettingsChange: handleSettingsChange,
      tutorial: {
        initial: loadTutorialState(storage, slot, saveConfig, hasProgress),
        save: (next) => {
          saveTutorialState(storage, slot, next, saveConfig);
        },
      },
      onReturnToMenu: () => {
        mountMainMenu();
      },
    });
  }

  function mountMainMenu(): void {
    unmountActiveScreen();
    audio.setMusic('city');
    activeScreen = createMainMenuScreen(root!, {
      storage,
      data: gameData,
      saveConfig,
      audio,
      settings: userSettings,
      search: window.location.search,
      onStartSlot: startSlotGame,
      onSettingsChange: handleSettingsChange,
    });
  }

  mountMainMenu();
}

void bootstrap();
