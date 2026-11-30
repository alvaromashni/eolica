import type { CombatState } from '../../engine/combat';
import { isEquippable } from '../../engine/equip';
import { applyRunResult, applyShopResult, createProfile } from '../../engine/profile';
import type { ProfileState, RunResultSummary } from '../../engine/profile';
import {
  canChooseEventOption,
  chooseEventOption,
  chooseReward,
  confirmLoot,
  enterNode,
  finishCombat,
  openChest,
  resolveBackpackFull,
  restAtCampfire,
  startRun,
} from '../../engine/run';
import type { LootDecision, RunState } from '../../engine/run';
import type { Item } from '../../engine/types';
import type { GameDataWithShop } from '../../engine/types';
import { isGameDataWithShop, startShop } from '../../engine/shop';
import type { ShopResult, ShopState } from '../../engine/shop';
import { createCardFace } from '../combat/render';
import { createCombatScreen } from '../combat/screen';
import type { CombatScreenHandle } from '../combat/screen';
import { formatCardType } from '../format';
import { renderDungeonMap } from '../map/render';
import { createShopScreen } from '../shop/screen';
import type { ShopScreenHandle } from '../shop/screen';

export interface RunScreenHandle {
  destroy(): void;
}

function createItemChip(item: Item): HTMLElement {
  const el = document.createElement('div');
  el.className = 'item-face';
  el.dataset.itemId = item.id;
  el.dataset.rarity = item.rarity;

  const name = document.createElement('strong');
  name.textContent = item.name;
  el.append(name);
  return el;
}

export function createRunScreen(
  root: HTMLElement,
  gameData: GameDataWithShop,
  dungeonId: string,
  initialSeed: number,
): RunScreenHandle {
  let profile: ProfileState = createProfile(gameData);
  let state: RunState = startRun(initialSeed, dungeonId, gameData, profile);
  let showDeckModal = false;
  let showBackpackModal = false;
  let draftLootDecisions: LootDecision[] = [];
  let lastSummary: RunResultSummary | null = null;
  let shopState: ShopState | null = null;
  let lastShopResult: ShopResult | null = null;
  let activeCombatHandle: CombatScreenHandle | null = null;
  let activeShopHandle: ShopScreenHandle | null = null;

  function cleanupCombat(): void {
    if (activeCombatHandle) {
      activeCombatHandle.destroy();
      activeCombatHandle = null;
    }
  }

  function cleanupShop(): void {
    if (activeShopHandle) {
      activeShopHandle.destroy();
      activeShopHandle = null;
    }
  }

  function getDungeonName(): string {
    return gameData.dungeonsById.get(state.dungeonId)?.name ?? state.dungeonId;
  }

  function syncDraftLootDecisions(): void {
    if (state.phase === 'loot') {
      draftLootDecisions = state.backpack.items.map(() => 'sell');
    } else {
      draftLootDecisions = [];
    }
  }

  function finalizeRunIntoProfile(): void {
    const applied = applyRunResult(profile, state, state.lootDecisions, gameData);
    profile = applied.profile;
    lastSummary = applied.summary;
  }

  function openShopAfterVictory(): void {
    const applied = applyRunResult(profile, state, state.lootDecisions, gameData);
    profile = applied.profile;
    lastSummary = applied.summary;
    lastShopResult = null;
    shopState = startShop(state.rngState, profile, isGameDataWithShop(gameData));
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
    if (state.phase === 'defeat') {
      finalizeRunIntoProfile();
    } else if (state.phase === 'loot') {
      syncDraftLootDecisions();
    }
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

  function handleResolveBackpackFull(replaceIndex: number | null): void {
    const res = resolveBackpackFull(state, replaceIndex);
    if (!res.ok) {
      return;
    }
    state = res.state;
    if (state.phase === 'loot') {
      syncDraftLootDecisions();
    }
    redraw();
  }

  function handleSetLootDecision(index: number, decision: LootDecision): void {
    draftLootDecisions[index] = decision;
    redraw();
  }

  function handleConfirmLoot(): void {
    const res = confirmLoot(state, draftLootDecisions, gameData);
    if (!res.ok) {
      return;
    }
    state = res.state;
    openShopAfterVictory();
    redraw();
  }

  function handleChooseEvent(optionIndex: number): void {
    const res = chooseEventOption(state, optionIndex, gameData);
    if (!res.ok) {
      return;
    }
    state = res.state;
    if (state.phase === 'defeat') {
      finalizeRunIntoProfile();
    }
    redraw();
  }

  function handleNewRun(): void {
    cleanupCombat();
    cleanupShop();
    const now = Date.now();
    const nextSeed = now === state.seed ? now + 1 : now;
    showDeckModal = false;
    showBackpackModal = false;
    draftLootDecisions = [];
    lastSummary = null;
    lastShopResult = null;
    shopState = null;
    state = startRun(nextSeed, dungeonId, gameData, profile);
    redraw();
  }

  function handleFinishShop(result: ShopResult): void {
    profile = applyShopResult(profile, result);
    lastShopResult = result;
    shopState = null;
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

    const backpackBtn = document.createElement('button');
    backpackBtn.type = 'button';
    backpackBtn.className = 'run-deck-btn';
    backpackBtn.dataset.hud = 'backpack';
    backpackBtn.textContent = `Mochila ${state.backpack.items.length}/${state.backpack.capacity}`;
    backpackBtn.addEventListener('click', () => {
      showBackpackModal = !showBackpackModal;
      if (showBackpackModal) {
        showDeckModal = false;
      }
      redraw();
    });

    const deckBtn = document.createElement('button');
    deckBtn.type = 'button';
    deckBtn.className = 'run-deck-btn';
    deckBtn.textContent = `Baralho (${state.deck.length})`;
    deckBtn.addEventListener('click', () => {
      showDeckModal = !showDeckModal;
      if (showDeckModal) {
        showBackpackModal = false;
      }
      redraw();
    });

    const seedLabel = document.createElement('span');
    seedLabel.className = 'seed-badge';
    seedLabel.textContent = `seed: ${state.seed}`;

    right.append(backpackBtn, deckBtn, seedLabel);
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
      li.dataset.cardId = card.id;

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

      const cardFace = createCardFace(card, 'deck-card-preview');
      cardFace.disabled = true;

      li.append(head, cardFace, desc);
      list.append(li);
    }

    dialog.append(header, list);
    overlay.append(dialog);
    return overlay;
  }

  function createBackpackModal(): HTMLElement {
    const overlay = document.createElement('div');
    overlay.className = 'outcome-overlay';
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) {
        showBackpackModal = false;
        redraw();
      }
    });

    const dialog = document.createElement('div');
    dialog.className = 'deck-dialog';
    dialog.dataset.modal = 'backpack';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-label', 'Mochila');

    const header = document.createElement('div');
    header.className = 'deck-dialog-header';

    const title = document.createElement('h2');
    title.className = 'deck-dialog-title';
    title.textContent = `Mochila (${state.backpack.items.length}/${state.backpack.capacity})`;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'run-deck-btn';
    closeBtn.textContent = 'Fechar';
    closeBtn.addEventListener('click', () => {
      showBackpackModal = false;
      redraw();
    });

    header.append(title, closeBtn);

    const list = document.createElement('ul');
    list.className = 'deck-list';

    if (state.backpack.items.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'deck-list-item';
      empty.textContent = 'Sua mochila está vazia.';
      list.append(empty);
    } else {
      state.backpack.items.forEach((itemId, idx) => {
        const item = gameData.itemsById.get(itemId);
        if (!item) return;

        const li = document.createElement('li');
        li.className = 'deck-list-item item-face';
        li.dataset.itemId = item.id;
        li.dataset.rarity = item.rarity;
        li.dataset.slotIndex = String(idx);

        const itemName = document.createElement('strong');
        itemName.textContent = item.name;
        li.append(itemName);

        if (item.cardId !== null) {
          const card = gameData.cardsById.get(item.cardId);
          if (card) {
            const note = document.createElement('p');
            note.className = 'deck-list-desc';
            note.textContent = `Convertível em carta: ${card.name}`;
            li.append(note);
          }
        }

        list.append(li);
      });
    }

    dialog.append(header, list);
    overlay.append(dialog);
    return overlay;
  }

  function renderRewardView(): HTMLElement {
    const panel = document.createElement('section');
    panel.className = 'encounter-panel';
    panel.dataset.phase = 'reward';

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

        const btn = createCardFace(card, 'reward-card');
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
    panel.dataset.phase = 'campfire';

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
    const itemId = state.pending?.kind === 'chest' ? state.pending.itemId : null;
    const item = itemId ? gameData.itemsById.get(itemId) : undefined;

    const panel = document.createElement('section');
    panel.className = 'encounter-panel';
    panel.dataset.phase = 'chest';

    const title = document.createElement('h1');
    title.className = 'encounter-title';
    title.textContent = '◆ Baú do Tesouro';

    const text = document.createElement('p');
    text.className = 'encounter-text';
    text.textContent = item
      ? `Um baú antigo repousa no canto da sala. Dentro dele há ${gold} de ouro e um item!`
      : `Um baú antigo repousa no canto da sala. Dentro dele há ${gold} de ouro!`;

    panel.append(title, text);

    if (item) {
      panel.append(createItemChip(item));
    }

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'restart-btn';
    openBtn.textContent = item
      ? `Coletar +${gold} de ouro e ${item.name}`
      : `Coletar +${gold} de ouro`;
    openBtn.addEventListener('click', handleOpenChest);

    panel.append(openBtn);
    return panel;
  }

  function renderBackpackFullView(): HTMLElement {
    const panel = document.createElement('section');
    panel.className = 'encounter-panel backpack-full-screen';
    panel.dataset.phase = 'backpack_full';

    const newItemId = state.pending?.kind === 'backpack_full' ? state.pending.itemId : null;
    const newItem = newItemId ? gameData.itemsById.get(newItemId) : undefined;

    const title = document.createElement('h1');
    title.className = 'encounter-title';
    title.textContent = 'Mochila cheia';

    const text = document.createElement('p');
    text.className = 'encounter-text';
    text.textContent = 'Escolha um item da mochila para trocar pelo novo, ou largue o item novo.';

    panel.append(title, text);

    if (newItem) {
      const newBox = document.createElement('div');
      newBox.dataset.role = 'new-item';
      const label = document.createElement('h2');
      label.textContent = 'Item encontrado';
      newBox.append(label, createItemChip(newItem));
      panel.append(newBox);
    }

    const list = document.createElement('ul');
    list.className = 'deck-list';
    list.dataset.role = 'current-items';

    state.backpack.items.forEach((itemId, index) => {
      const item = gameData.itemsById.get(itemId);
      if (!item) return;

      const li = document.createElement('li');
      li.className = 'deck-list-item item-face';
      li.dataset.itemId = item.id;
      li.dataset.rarity = item.rarity;
      li.dataset.slotIndex = String(index);

      const swapBtn = document.createElement('button');
      swapBtn.type = 'button';
      swapBtn.className = 'secondary-btn';
      swapBtn.dataset.action = 'replace';
      swapBtn.dataset.replaceIndex = String(index);
      swapBtn.textContent = 'Trocar';
      swapBtn.addEventListener('click', () => handleResolveBackpackFull(index));

      const itemName = document.createElement('strong');
      itemName.textContent = item.name;
      li.append(itemName, swapBtn);
      list.append(li);
    });

    const dropNewBtn = document.createElement('button');
    dropNewBtn.type = 'button';
    dropNewBtn.className = 'restart-btn';
    dropNewBtn.dataset.action = 'drop-new';
    dropNewBtn.textContent = 'Largar o novo';
    dropNewBtn.addEventListener('click', () => handleResolveBackpackFull(null));

    panel.append(list, dropNewBtn);
    return panel;
  }

  function renderLootView(): HTMLElement {
    const panel = document.createElement('section');
    panel.className = 'encounter-panel loot-screen';
    panel.dataset.phase = 'loot';

    const title = document.createElement('h1');
    title.className = 'encounter-title';
    title.textContent = 'Vender ou Equipar';

    const text = document.createElement('p');
    text.className = 'encounter-text';
    text.textContent =
      'Você voltou vivo! Decida o destino de cada tesouro: vender na loja ou equipar no seu baralho permanente.';

    panel.append(title, text);

    const list = document.createElement('div');
    list.dataset.role = 'loot-list';

    if (state.backpack.items.length === 0) {
      const empty = document.createElement('p');
      empty.textContent = 'Você não trouxe nenhum item na mochila.';
      list.append(empty);
    } else {
      state.backpack.items.forEach((itemId, index) => {
        const item = gameData.itemsById.get(itemId);
        if (!item) return;

        const currentDecision = draftLootDecisions[index] ?? 'sell';
        const equippable = isEquippable(item);

        const row = document.createElement('article');
        row.className = 'deck-list-item item-face';
        row.dataset.lootIndex = String(index);
        row.dataset.decision = currentDecision;

        row.dataset.itemId = item.id;
        row.dataset.rarity = item.rarity;
        const itemName = document.createElement('strong');
        itemName.textContent = item.name;
        const itemValue = document.createElement('span');
        itemValue.dataset.role = 'item-value';
        itemValue.textContent = `Valor: ${item.baseValue} ouro`;
        row.append(itemName, itemValue);

        if (equippable && item.cardId) {
          const cardDef = gameData.cardsById.get(item.cardId);
          if (cardDef) {
            const cardPreview = createCardFace(cardDef, 'loot-card-preview');
            cardPreview.disabled = true;
            row.append(cardPreview);
          }
        }

        const actions = document.createElement('div');
        actions.dataset.role = 'loot-actions';

        const sellBtn = document.createElement('button');
        sellBtn.type = 'button';
        sellBtn.className = currentDecision === 'sell' ? 'restart-btn' : 'secondary-btn';
        sellBtn.dataset.decision = 'sell';
        sellBtn.setAttribute('aria-pressed', String(currentDecision === 'sell'));
        sellBtn.textContent = `Vender (${item.baseValue} ouro)`;
        sellBtn.addEventListener('click', () => handleSetLootDecision(index, 'sell'));
        actions.append(sellBtn);

        if (equippable) {
          const equipBtn = document.createElement('button');
          equipBtn.type = 'button';
          equipBtn.className = currentDecision === 'equip' ? 'restart-btn' : 'secondary-btn';
          equipBtn.dataset.decision = 'equip';
          equipBtn.setAttribute('aria-pressed', String(currentDecision === 'equip'));
          equipBtn.textContent = 'Equipar';
          equipBtn.addEventListener('click', () => handleSetLootDecision(index, 'equip'));
          actions.append(equipBtn);
        }

        row.append(actions);
        list.append(row);
      });
    }

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'restart-btn';
    confirmBtn.dataset.action = 'confirm-loot';
    confirmBtn.textContent = 'Confirmar';
    confirmBtn.addEventListener('click', handleConfirmLoot);

    panel.append(list, confirmBtn);
    return panel;
  }

  function renderEventView(): HTMLElement {
    const panel = document.createElement('section');
    panel.className = 'encounter-panel';
    panel.dataset.phase = 'event';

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
    panel.dataset.phase = state.phase;

    const title = document.createElement('h1');
    title.className = `encounter-title ${isVictory ? 'is-victory' : 'is-defeat'}`;
    title.textContent = isVictory
      ? `A ${dungeonName} foi purificada!`
      : `Você caiu na ${dungeonName}`;

    const stats = document.createElement('p');
    stats.className = 'encounter-text';
    stats.textContent = `Andares vencidos: ${state.completedNodeIds.length} · Ouro da run: ${state.gold} · Ouro no perfil: ${profile.gold} · Baralho permanente: ${profile.deck.length}`;

    panel.append(title, stats);

    if (lastSummary) {
      if (isVictory) {
        const equippedNames = lastSummary.equippedCardIds
          .map((id) => gameData.cardsById.get(id)?.name ?? id);
        const soldNames = lastSummary.soldItemIds
          .map((id) => gameData.itemsById.get(id)?.name ?? id);

        const equippedInfo = document.createElement('p');
        equippedInfo.className = 'encounter-text';
        equippedInfo.dataset.summary = 'equipped';
        equippedInfo.textContent =
          equippedNames.length > 0
            ? `Cartas equipadas: ${equippedNames.join(', ')}`
            : 'Cartas equipadas: nenhuma';

        const stockInfo = document.createElement('p');
        stockInfo.className = 'encounter-text';
        stockInfo.dataset.summary = 'stock';
        const shopInfo = lastShopResult
          ? ` · Ouro da loja: ${lastShopResult.goldEarned} · Itens vendidos: ${lastShopResult.soldItemIds.length}`
          : '';
        stockInfo.textContent =
          soldNames.length > 0
            ? `Itens enviados para a loja: ${soldNames.join(', ')} (estoque atual: ${profile.stock.length})${shopInfo}`
            : `Itens enviados para a loja: nenhum (estoque atual: ${profile.stock.length})${shopInfo}`;

        panel.append(equippedInfo, stockInfo);
      } else {
        const defeatInfo = document.createElement('p');
        defeatInfo.className = 'encounter-text';
        defeatInfo.textContent =
          'Sua mochila e as cartas coletadas nesta run foram perdidas, mas o ouro foi guardado.';
        panel.append(defeatInfo);
      }
    }

    const seedInfo = document.createElement('p');
    seedInfo.className = 'outcome-seed';
    seedInfo.textContent = `seed: ${state.seed}`;

    const restartBtn = document.createElement('button');
    restartBtn.type = 'button';
    restartBtn.className = 'restart-btn';
    restartBtn.textContent = 'Nova run';
    restartBtn.addEventListener('click', handleNewRun);

    panel.append(seedInfo, restartBtn);
    return panel;
  }

  function redraw(): void {
    cleanupCombat();
    cleanupShop();

    const shell = document.createElement('div');
    shell.className = 'run-shell';
    shell.append(createRunTopBar());

    const content = document.createElement('div');
    content.className = 'run-content';

    if (shopState !== null) {
      activeShopHandle = createShopScreen(
        content,
        isGameDataWithShop(gameData),
        shopState,
        handleFinishShop,
      );
    } else if (state.phase === 'map') {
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
    } else if (state.phase === 'backpack_full') {
      content.append(renderBackpackFullView());
    } else if (state.phase === 'loot') {
      content.append(renderLootView());
    } else if (state.phase === 'event') {
      content.append(renderEventView());
    } else {
      content.append(renderSummaryView());
    }

    shell.append(content);

    if (showDeckModal) {
      shell.append(createDeckModal());
    }
    if (showBackpackModal) {
      shell.append(createBackpackModal());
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
