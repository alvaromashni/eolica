import type { CombatState } from '../../engine/combat';
import {
  canChooseEventOption,
  chooseEventOption,
  chooseReward,
  enterNode,
  finishCombat,
  openChest,
  restAtCampfire,
  startRun,
} from '../../engine/run';
import type { RunState } from '../../engine/run';
import type { RunData } from '../../engine/types';
import { createCombatScreen } from '../combat/screen';
import type { CombatScreenHandle } from '../combat/screen';
import { formatCardType } from '../format';
import { renderDungeonMap } from '../map/render';

export interface RunScreenHandle {
  destroy(): void;
}

export function createRunScreen(
  root: HTMLElement,
  gameData: RunData,
  dungeonId: string,
  initialSeed: number,
): RunScreenHandle {
  let state: RunState = startRun(initialSeed, dungeonId, gameData);
  let showDeckModal = false;
  let activeCombatHandle: CombatScreenHandle | null = null;

  function cleanupCombat(): void {
    if (activeCombatHandle) {
      activeCombatHandle.destroy();
      activeCombatHandle = null;
    }
  }

  function getDungeonName(): string {
    return gameData.dungeonsById.get(state.dungeonId)?.name ?? state.dungeonId;
  }

  function handleSelectNode(nodeId: string): void {
    const res = enterNode(state, nodeId, gameData);
    if (!res.ok) {
      return;
    }
    state = res.state;
    redraw();
  }

  function handleCombatFinish(finalCombat: CombatState): void {
    cleanupCombat();
    const res = finishCombat(state, finalCombat, gameData);
    if (!res.ok) {
      return;
    }
    state = res.state;
    redraw();
  }

  function handleChooseReward(cardId: string | null): void {
    const res = chooseReward(state, cardId);
    if (!res.ok) {
      return;
    }
    state = res.state;
    redraw();
  }

  function handleRest(): void {
    const res = restAtCampfire(state);
    if (!res.ok) {
      return;
    }
    state = res.state;
    redraw();
  }

  function handleOpenChest(): void {
    const res = openChest(state);
    if (!res.ok) {
      return;
    }
    state = res.state;
    redraw();
  }

  function handleChooseEvent(optionIndex: number): void {
    const res = chooseEventOption(state, optionIndex, gameData);
    if (!res.ok) {
      return;
    }
    state = res.state;
    redraw();
  }

  function handleNewRun(): void {
    cleanupCombat();
    const now = Date.now();
    const nextSeed = now === state.seed ? now + 1 : now;
    showDeckModal = false;
    state = startRun(nextSeed, dungeonId, gameData);
    redraw();
  }

  function createRunTopBar(): HTMLElement {
    const bar = document.createElement('header');
    bar.className = 'run-topbar';

    const left = document.createElement('div');
    left.className = 'run-topbar-stats';

    const hpStat = document.createElement('span');
    hpStat.className = 'run-stat run-stat-hp';
    hpStat.textContent = `❤ ${state.hp}/${state.maxHp}`;

    const goldStat = document.createElement('span');
    goldStat.className = 'run-stat run-stat-gold';
    goldStat.textContent = `● ${state.gold} ouro`;

    left.append(hpStat, goldStat);

    const right = document.createElement('div');
    right.className = 'run-topbar-actions';

    const deckBtn = document.createElement('button');
    deckBtn.type = 'button';
    deckBtn.className = 'run-deck-btn';
    deckBtn.textContent = `Baralho (${state.deck.length})`;
    deckBtn.addEventListener('click', () => {
      showDeckModal = !showDeckModal;
      redraw();
    });

    const seedLabel = document.createElement('span');
    seedLabel.className = 'seed-badge';
    seedLabel.textContent = `seed: ${state.seed}`;

    right.append(deckBtn, seedLabel);
    bar.append(left, right);
    return bar;
  }

  function createDeckModal(): HTMLElement {
    const overlay = document.createElement('div');
    overlay.className = 'outcome-overlay';
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) {
        showDeckModal = false;
        redraw();
      }
    });

    const dialog = document.createElement('div');
    dialog.className = 'deck-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-label', 'Baralho atual');

    const header = document.createElement('div');
    header.className = 'deck-dialog-header';

    const title = document.createElement('h2');
    title.className = 'deck-dialog-title';
    title.textContent = `Baralho (${state.deck.length} cartas)`;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'run-deck-btn';
    closeBtn.textContent = 'Fechar';
    closeBtn.addEventListener('click', () => {
      showDeckModal = false;
      redraw();
    });

    header.append(title, closeBtn);

    // Agrupa cartas iguais mostrando contagem.
    const counts = new Map<string, number>();
    for (const cardId of state.deck) {
      counts.set(cardId, (counts.get(cardId) ?? 0) + 1);
    }

    const list = document.createElement('ul');
    list.className = 'deck-list';

    for (const [cardId, qty] of counts.entries()) {
      const card = gameData.cardsById.get(cardId);
      if (!card) continue;

      const li = document.createElement('li');
      li.className = 'deck-list-item';

      const head = document.createElement('div');
      head.className = 'deck-list-head';

      const name = document.createElement('strong');
      name.textContent = `${qty}× ${card.name}`;

      const meta = document.createElement('span');
      meta.className = 'card-type';
      meta.textContent = `⚡ ${card.cost} · ${formatCardType(card.type)}`;

      head.append(name, meta);

      const desc = document.createElement('p');
      desc.className = 'deck-list-desc';
      desc.textContent = card.description;

      li.append(head, desc);
      list.append(li);
    }

    dialog.append(header, list);
    overlay.append(dialog);
    return overlay;
  }

  function renderRewardView(): HTMLElement {
    const panel = document.createElement('section');
    panel.className = 'encounter-panel';

    const title = document.createElement('h1');
    title.className = 'encounter-title';
    title.textContent = 'Escolha uma carta';

    const subtitle = document.createElement('p');
    subtitle.className = 'encounter-text';
    subtitle.textContent = 'Adicione uma nova carta ao seu baralho ou pule a recompensa.';

    const grid = document.createElement('div');
    grid.className = 'reward-cards';

    if (state.pending?.kind === 'reward') {
      for (const cardId of state.pending.cardIds) {
        const card = gameData.cardsById.get(cardId);
        if (!card) continue;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'reward-card';
        btn.dataset.cardId = card.id;

        const top = document.createElement('div');
        top.className = 'card-top';

        const cost = document.createElement('span');
        cost.className = 'card-cost';
        cost.textContent = String(card.cost);

        const type = document.createElement('span');
        type.className = 'card-type';
        type.textContent = formatCardType(card.type);

        top.append(cost, type);

        const name = document.createElement('div');
        name.className = 'card-name';
        name.textContent = card.name;

        const desc = document.createElement('p');
        desc.className = 'card-desc';
        desc.textContent = card.description;

        btn.append(top, name, desc);
        btn.addEventListener('click', () => handleChooseReward(card.id));
        grid.append(btn);
      }
    }

    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'secondary-btn';
    skipBtn.textContent = 'Pular';
    skipBtn.addEventListener('click', () => handleChooseReward(null));

    panel.append(title, subtitle, grid, skipBtn);
    return panel;
  }

  function renderCampfireView(): HTMLElement {
    const healAmount = state.pending?.kind === 'campfire' ? state.pending.healAmount : 0;
    const actualHeal = Math.min(state.maxHp - state.hp, healAmount);

    const panel = document.createElement('section');
    panel.className = 'encounter-panel';

    const title = document.createElement('h1');
    title.className = 'encounter-title';
    title.textContent = '🔥 Fogueira';

    const text = document.createElement('p');
    text.className = 'encounter-text';
    text.textContent =
      actualHeal > 0
        ? `Descanse junto às brasas para recuperar ${actualHeal} de HP (até ${healAmount}).`
        : 'Seu HP já está cheio, mas você pode descansar antes de seguir.';

    const restBtn = document.createElement('button');
    restBtn.type = 'button';
    restBtn.className = 'restart-btn';
    restBtn.textContent = `Descansar (+${actualHeal} HP)`;
    restBtn.addEventListener('click', handleRest);

    panel.append(title, text, restBtn);
    return panel;
  }

  function renderChestView(): HTMLElement {
    const gold = state.pending?.kind === 'chest' ? state.pending.gold : 0;

    const panel = document.createElement('section');
    panel.className = 'encounter-panel';

    const title = document.createElement('h1');
    title.className = 'encounter-title';
    title.textContent = '◆ Baú do Tesouro';

    const text = document.createElement('p');
    text.className = 'encounter-text';
    text.textContent = `Um baú antigo repousa no canto da sala. Dentro dele há ${gold} de ouro!`;

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'restart-btn';
    openBtn.textContent = `Coletar +${gold} de ouro`;
    openBtn.addEventListener('click', handleOpenChest);

    panel.append(title, text, openBtn);
    return panel;
  }

  function renderEventView(): HTMLElement {
    const panel = document.createElement('section');
    panel.className = 'encounter-panel';

    const eventId = state.pending?.kind === 'event' ? state.pending.eventId : null;
    const eventDef = gameData.events.find((e) => e.id === eventId);

    const title = document.createElement('h1');
    title.className = 'encounter-title';
    title.textContent = `? ${eventDef?.title ?? 'Evento'}`;

    const text = document.createElement('p');
    text.className = 'encounter-text';
    text.textContent = eventDef?.description ?? '';

    const optionsWrap = document.createElement('div');
    optionsWrap.className = 'event-options';

    if (eventDef) {
      eventDef.options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'event-option-btn';
        const allowed = canChooseEventOption(state, opt);
        btn.disabled = !allowed;
        btn.textContent = allowed ? opt.label : `${opt.label} (ouro insuficiente)`;
        if (allowed) {
          btn.addEventListener('click', () => handleChooseEvent(idx));
        }
        optionsWrap.append(btn);
      });
    }

    panel.append(title, text, optionsWrap);
    return panel;
  }

  function renderSummaryView(): HTMLElement {
    const isVictory = state.phase === 'victory';
    const dungeonName = getDungeonName();

    const panel = document.createElement('section');
    panel.className = 'encounter-panel';

    const title = document.createElement('h1');
    title.className = `encounter-title ${isVictory ? 'is-victory' : 'is-defeat'}`;
    title.textContent = isVictory
      ? `A ${dungeonName} foi purificada!`
      : `Você caiu na ${dungeonName}`;

    const stats = document.createElement('p');
    stats.className = 'encounter-text';
    stats.textContent = `Andares vencidos: ${state.completedNodeIds.length} · Ouro: ${state.gold} · Cartas no baralho: ${state.deck.length}`;

    const seedInfo = document.createElement('p');
    seedInfo.className = 'outcome-seed';
    seedInfo.textContent = `seed: ${state.seed}`;

    const restartBtn = document.createElement('button');
    restartBtn.type = 'button';
    restartBtn.className = 'restart-btn';
    restartBtn.textContent = 'Nova run';
    restartBtn.addEventListener('click', handleNewRun);

    panel.append(title, stats, seedInfo, restartBtn);
    return panel;
  }

  function redraw(): void {
    cleanupCombat();

    const shell = document.createElement('div');
    shell.className = 'run-shell';
    shell.append(createRunTopBar());

    const content = document.createElement('div');
    content.className = 'run-content';

    if (state.phase === 'map') {
      content.append(
        renderDungeonMap({
          map: state.map,
          completedNodeIds: state.completedNodeIds,
          dungeonName: getDungeonName(),
          onSelectNode: handleSelectNode,
        }),
      );
    } else if (state.phase === 'combat' && state.pending?.kind === 'combat') {
      activeCombatHandle = createCombatScreen(content, gameData, state.seed, {
        initialCombat: {
          state: state.pending.combat,
          events: state.pending.initialEvents,
        },
        onFinish: handleCombatFinish,
      });
    } else if (state.phase === 'reward') {
      content.append(renderRewardView());
    } else if (state.phase === 'campfire') {
      content.append(renderCampfireView());
    } else if (state.phase === 'chest') {
      content.append(renderChestView());
    } else if (state.phase === 'event') {
      content.append(renderEventView());
    } else {
      content.append(renderSummaryView());
    }

    shell.append(content);

    if (showDeckModal) {
      shell.append(createDeckModal());
    }

    root.replaceChildren(shell);
  }

  redraw();

  return {
    destroy(): void {
      cleanupCombat();
    },
  };
}
