import './theme.css';
import { gameData } from '../data';
import { createLoader, preload } from './loading';
import { createRunScreen } from './run/screen';

const DEFAULT_DUNGEON_ID = 'cripta';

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
    createRunScreen(root, gameData, DEFAULT_DUNGEON_ID, parseSeedFromUrl());
  }
}

void bootstrap();
