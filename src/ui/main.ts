import './theme.css';
import { gameData, saveConfig } from '../data';
import { loadGameSnapshot, saveGameSnapshot } from './save-storage';
import { createLoader, preload } from './loading';
import { createRunScreen } from './run/screen';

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

  const loader = createLoader(root);
  const ok = await preload(
    [
      {
        label: 'Carregando dados',
        run: async () => {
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
      },
      {
        label: 'Carregando fontes',
        run: async () => {
          if ('fonts' in document && document.fonts?.ready) {
            await document.fonts.ready;
          }
        },
      },
    ],
    loader,
  );

  if (ok) {
    let storage: Storage | undefined;
    try {
      storage = window.localStorage;
    } catch {
      storage = undefined;
    }
    const loaded = loadGameSnapshot(storage, gameData, saveConfig);
    createRunScreen(root, gameData, parseSeedFromUrl(), {
      initialSnapshot: loaded.snapshot ?? undefined,
      onSave: (snapshot) => {
        saveGameSnapshot(storage, snapshot, gameData, saveConfig);
      },
    });
  }
}

void bootstrap();
