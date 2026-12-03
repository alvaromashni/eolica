import { endTurn, playCard, startCombat } from '../../engine/combat';
import type { CombatEvent, CombatState } from '../../engine/combat';
import type { GameData } from '../../engine/types';
import { formatEvent, formatFailure } from '../format';
import { renderCombatScreen } from './render';

const DEFAULT_ENEMY_IDS = ['esqueleto', 'rato_gigante'];
const MAX_LOG_LINES = 8;
const ERROR_DURATION_MS = 1500;

function firstAliveEnemyIndex(state: CombatState): number | null {
  const idx = state.enemies.findIndex((enemy) => enemy.hp > 0);
  return idx === -1 ? null : idx;
}

export interface CombatScreenHandle {
  destroy(): void;
}

export interface CombatScreenOptions {
  initialCombat?: {
    state: CombatState;
    events: CombatEvent[];
  };
  onFinish?: (finalState: CombatState) => void;
  onStateChange?: (state: CombatState) => void;
}

export function createCombatScreen(
  root: HTMLElement,
  gameData: GameData,
  initialSeed: number,
  options?: CombatScreenOptions,
): CombatScreenHandle {
  let seed = initialSeed;
  let state: CombatState;
  let selectedEnemyIndex: number | null = null;
  let logLines: string[] = [];
  let errorMessage: string | null = null;
  let errorTimer: number | null = null;

  function onEvents(events: CombatEvent[]): void {
    const context = {
      enemies: state.enemies,
      cardsById: gameData.cardsById,
    };
    const formatted = events.map((event) => formatEvent(event, context));
    logLines = [...logLines, ...formatted].slice(-MAX_LOG_LINES);
  }

  function syncSelectedEnemy(): void {
    if (
      selectedEnemyIndex === null ||
      !state.enemies[selectedEnemyIndex] ||
      state.enemies[selectedEnemyIndex]!.hp <= 0
    ) {
      selectedEnemyIndex = firstAliveEnemyIndex(state);
    }
  }

  function showError(message: string): void {
    errorMessage = message;
    if (errorTimer !== null) {
      window.clearTimeout(errorTimer);
    }
    redraw();
    errorTimer = window.setTimeout(() => {
      errorMessage = null;
      errorTimer = null;
      redraw();
    }, ERROR_DURATION_MS);
  }

  function initBattle(nextSeed: number): void {
    seed = nextSeed;
    logLines = [];
    errorMessage = null;
    if (errorTimer !== null) {
      window.clearTimeout(errorTimer);
      errorTimer = null;
    }

    const started = startCombat({
      seed,
      deck: [...gameData.config.startingDeck],
      enemyIds: DEFAULT_ENEMY_IDS,
      playerHp: gameData.config.player.maxHp,
      data: gameData,
    });

    state = started.state;
    selectedEnemyIndex = firstAliveEnemyIndex(state);
    onEvents(started.events);
    redraw();
  }

  function handleSelectEnemy(enemyIndex: number): void {
    const enemy = state.enemies[enemyIndex];
    if (!enemy || enemy.hp <= 0) {
      return;
    }
    selectedEnemyIndex = enemyIndex;
    redraw();
  }

  function handlePlayCard(cardUid: string): void {
    const instance = state.hand.find((c) => c.uid === cardUid);
    const cardDef = instance ? gameData.cardsById.get(instance.cardId) : undefined;
    const targetIndex = cardDef?.target === 'enemy' ? selectedEnemyIndex : null;

    const result = playCard(state, cardUid, targetIndex, gameData);
    if (!result.ok) {
      showError(formatFailure(result.reason));
      return;
    }

    state = result.state;
    options?.onStateChange?.(state);
    syncSelectedEnemy();
    onEvents(result.events);
    redraw();
  }

  function handleEndTurn(): void {
    const result = endTurn(state, gameData);
    if (!result.ok) {
      showError(formatFailure(result.reason));
      return;
    }

    state = result.state;
    options?.onStateChange?.(state);
    syncSelectedEnemy();
    onEvents(result.events);
    redraw();
  }

  function handleRestart(): void {
    if (options?.onFinish) {
      options.onFinish(state);
      return;
    }
    const now = Date.now();
    const nextSeed = now === seed ? now + 1 : now;
    initBattle(nextSeed);
  }

  function redraw(): void {
    renderCombatScreen(
      root,
      {
        state,
        data: gameData,
        selectedEnemyIndex,
        seed,
        logLines,
        errorMessage,
        finishButtonLabel: options?.onFinish ? 'Continuar' : 'Jogar novamente',
      },
      {
        onSelectEnemy: handleSelectEnemy,
        onPlayCard: handlePlayCard,
        onEndTurn: handleEndTurn,
        onRestart: handleRestart,
      },
    );
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    if (state.outcome !== 'ongoing') {
      return;
    }

    if (event.key >= '1' && event.key <= '9') {
      const idx = Number(event.key) - 1;
      const card = state.hand[idx];
      if (card) {
        event.preventDefault();
        handlePlayCard(card.uid);
      }
      return;
    }

    if (event.key === 'e' || event.key === 'E') {
      event.preventDefault();
      handleEndTurn();
    }
  }

  window.addEventListener('keydown', handleKeyDown);
  if (options?.initialCombat) {
    state = options.initialCombat.state;
    selectedEnemyIndex = firstAliveEnemyIndex(state);
    onEvents(options.initialCombat.events);
    redraw();
  } else {
    initBattle(initialSeed);
  }

  return {
    destroy(): void {
      window.removeEventListener('keydown', handleKeyDown);
      if (errorTimer !== null) {
        window.clearTimeout(errorTimer);
      }
    },
  };
}
