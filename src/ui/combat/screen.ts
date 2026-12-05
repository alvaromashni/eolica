import { endTurn, playCard, startCombat } from '../../engine/combat';
import type { CombatEvent, CombatState } from '../../engine/combat';
import type { GameData } from '../../engine/types';
import type { AudioController } from '../audio/audio';
import { formatEvent, formatFailure } from '../format';
import { renderCombatScreen } from './render';
import { centerOf, createJuice } from '../juice';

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
  dungeonName?: string;
  dungeonId?: string;
  initialCombat?: {
    state: CombatState;
    events: CombatEvent[];
  };
  onFinish?: (finalState: CombatState) => void;
  onStateChange?: (state: CombatState) => void;
  audio?: AudioController;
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
  let logOpen = false;
  const juice = createJuice();

  function actor(target: { kind: 'player' } | { kind: 'enemy'; enemyIndex: number }): HTMLElement | null {
    return root.querySelector(target.kind === 'player'
      ? '.player-panel' : `[data-enemy-index="${target.enemyIndex}"]`);
  }

  function animateEvents(events: readonly CombatEvent[]): void {
    const offsets = new Map<Element, number>();
    const number = (node: Element, text: string, color: Parameters<typeof juice.spawnFloatingNumber>[2]) => {
      const offset = offsets.get(node) ?? 0;
      juice.spawnFloatingNumber(node, text, color, offset);
      offsets.set(node, offset + 1);
    };
    for (const event of events) {
      if ('target' in event) {
        const node = actor(event.target);
        if (!node) continue;
        if (event.kind === 'damage') {
          if (event.hpDamage > 0) {
            number(node, `−${event.hpDamage}`, 'hp');
            juice.flash(node.querySelector('.sprite') ?? node);
            if (event.target.kind === 'player') {
              juice.shakeElement(root.querySelector('.combat-screen') ?? node, 8, 250);
              juice.flashVignette();
            } else juice.shakeElement(node);
          }
          if (event.blocked > 0) number(node, `Bloqueio ${event.blocked}`, 'block');
        } else if (event.kind === 'block_gained') {
          number(node, `+${event.value} bloqueio`, 'block');
        } else if (event.kind === 'status_applied' || event.kind === 'status_tick') {
          const label = { poison: 'Veneno', burn: 'Queimadura', weak: 'Fraqueza', strength: 'Força' }[event.status];
          number(node, `${label} ${event.value}`, event.status);
        } else if (event.kind === 'status_cleansed') {
          if (event.removedBurn + event.removedPoison > 0) {
            number(node, 'Purificado', 'steel');
            juice.flash(node.querySelector('.sprite') ?? node);
          }
        }
      } else if (event.kind === 'enemy_died') {
        const node = actor({ kind: 'enemy', enemyIndex: event.enemyIndex });
        if (node) juice.defeated(node);
      } else if (event.kind === 'victory') {
        const from = root.querySelector('.enemies-section');
        const to = root.closest('.run-shell')?.querySelector('.run-stat-gold') ?? root.querySelector('.outcome-gold');
        if (from && to && event.goldReward > 0) juice.spawnCoinBurst(from, to);
      }
    }
  }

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

    const source = Array.from(root.querySelectorAll<HTMLElement>('.hand-card'))
      .find((node) => node.dataset.uid === cardUid);
    const flight = source ? { node: source.cloneNode(true) as HTMLElement, point: centerOf(source) } : null;
    state = result.state;
    options?.onStateChange?.(state);
    syncSelectedEnemy();
    onEvents(result.events);
    options?.audio?.handleEvents('combat', [{ kind: 'card_played' }, ...result.events]);
    redraw();
    animateEvents(result.events);
    const destination = cardDef?.target === 'all_enemies'
      ? root.querySelector('.enemies-section')
      : actor(cardDef?.target === 'enemy' && targetIndex !== null
        ? { kind: 'enemy', enemyIndex: targetIndex } : { kind: 'player' });
    if (flight && destination && cardDef) {
      const color = { attack: 'atk', defense: 'def', skill: 'skl' } as const;
      juice.flyCard(flight.node, flight.point, destination, color[cardDef.type]);
    }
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
    options?.audio?.handleEvents('combat', result.events);
    redraw();
    animateEvents(result.events);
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
        dungeonName: options?.dungeonName,
        dungeonId: options?.dungeonId,
        logOpen,
      },
      {
        onToggleLog: (open) => {
          logOpen = open;
        },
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
      juice.destroy();
      window.removeEventListener('keydown', handleKeyDown);
      if (errorTimer !== null) {
        window.clearTimeout(errorTimer);
      }
    },
  };
}
