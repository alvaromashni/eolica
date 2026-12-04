import type { CombatState } from '../../engine/combat';
import { getUpgradedCardId, isCardUpgradable, isCardUpgraded } from '../../engine/cards';
import {
  createCityState,
  recordRunSummary,
  startDungeonRun,
} from '../../engine/city';
import type { CityState } from '../../engine/city';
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
  setLootDecision,
  updateRunCombat,
  upgradeAtCampfire,
} from '../../engine/run';
import type { LootDecision, RunState } from '../../engine/run';
import type { Card, Item } from '../../engine/types';
import type { CityData, GameDataWithShop } from '../../engine/types';
import { isGameDataWithShop, startShop } from '../../engine/shop';
import type { ShopResult, ShopState } from '../../engine/shop';
import { autoFillShowcase } from '../../engine/staff';
import type { SaveSnapshot } from '../../engine/save';
import { createCityScreen } from '../city/screen';
import type { CityScreenHandle } from '../city/screen';
import { createCardFace } from '../combat/render';
import { createCombatScreen } from '../combat/screen';
import type { CombatScreenHandle } from '../combat/screen';
import { renderMenuCard } from '../art/cardPreview';
import { createItemFace } from '../art/itemFace';
import { formatCardType } from '../format';
import { renderDungeonMap } from '../map/render';
import { createShopScreen } from '../shop/screen';
import type { ShopScreenHandle } from '../shop/screen';
import { controlsConfig, npcsConfig, worldConfig } from '../../data';
import type { AudioController } from '../audio/audio';
import { createAudioControls } from '../audio/controls';
import type { AudioControlsHandle } from '../audio/controls';
import { createCity3dHub, isWorld3dEnabled } from '../world/hub';
import type { City3dHubHandle } from '../world/hub';
import { createShop3dScreen } from '../world/shop3d';
import type { Shop3dScreenHandle } from '../world/shop3d';
import { createJuice } from '../juice';
import {
  DEFAULT_USER_SETTINGS,
  LOOK_SENSITIVITY_MAX,
  LOOK_SENSITIVITY_MIN,
  applyReducedMotionPreference,
  clampLookSensitivity,
} from '../settings';
import type { ReducedMotionPreference, UserSettings } from '../settings';

export interface RunScreenHandle {
  destroy(): void;
}

export interface RunScreenOptions {
  initialSnapshot?: SaveSnapshot;
  onSave?: (snapshot: SaveSnapshot) => void;
  audio?: AudioController;
  settings?: UserSettings;
  onSettingsChange?: (next: UserSettings) => void;
  onReturnToMenu?: () => void;
}

function createItemChip(item: Item): HTMLElement {
  return createItemFace(item, { compact: true, extraClass: 'item-chip' });
}

export function createRunScreen(
  root: HTMLElement,
  gameData: GameDataWithShop & CityData,
  initialSeed: number,
  options: RunScreenOptions = {},
): RunScreenHandle {
  let usedInitialSeed = false;
  let showCampfireUpgradeList = false;
  let profile: ProfileState = options.initialSnapshot
    ? options.initialSnapshot.profile
    : createProfile(gameData);
  let city: CityState = options.initialSnapshot?.city ?? createCityState();
  let state: RunState | null = options.initialSnapshot?.run ?? null;
  let showDeckModal = false;
  let showBackpackModal = false;
  let showPauseModal = false;
  let currentSettings: UserSettings = options.settings
    ? { ...options.settings }
    : { ...DEFAULT_USER_SETTINGS };
  let draftLootDecisions: LootDecision[] = [];
  let lastSummary: RunResultSummary | null = null;
  let shopState: ShopState | null = null;
  let shopSlots: Array<string | null> | null = options.initialSnapshot?.shopSlots ?? null;
  let lastShopResult: ShopResult | null = null;
  let activeCombatHandle: CombatScreenHandle | null = null;
  let activeShopHandle: ShopScreenHandle | null = null;
  let activeShop3dHandle: Shop3dScreenHandle | null = null;
  let activeCityHandle: CityScreenHandle | null = null;
  let activeCity3dHandle: City3dHubHandle | null = null;
  let activeAudioControls: AudioControlsHandle | null = null;
  let pauseAudioControls: AudioControlsHandle | null = null;
  let pauseOverlayHost: HTMLElement | null = null;
  let cityIs3d = false;
  let cityErrorMessage: string | null = null;
  const juice = createJuice();
  let startingDungeon = false;
  let previousPhase = '';

  if (options.initialSnapshot?.shop) {
    shopState = options.initialSnapshot.shop;
  }
  if (state?.phase === 'loot') {
    draftLootDecisions = state.lootDecisions.length === state.backpack.items.length
      ? [...state.lootDecisions]
      : state.backpack.items.map(() => 'sell');
  }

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
    activeShop3dHandle = null;
  }

  function cleanupCity(): void {
    if (activeCityHandle) {
      activeCityHandle.destroy();
      activeCityHandle = null;
    }
    activeCity3dHandle = null;
    cityIs3d = false;
  }

  function cleanupAudioControls(): void {
    if (activeAudioControls) {
      activeAudioControls.destroy();
      activeAudioControls = null;
    }
  }

  function cleanupPauseAudioControls(): void {
    if (pauseAudioControls) {
      pauseAudioControls.destroy();
      pauseAudioControls = null;
    }
  }

  function updateUserSettings(partial: Partial<UserSettings>): void {
    currentSettings = {
      ...currentSettings,
      ...partial,
      lookSensitivity:
        partial.lookSensitivity !== undefined
          ? clampLookSensitivity(partial.lookSensitivity)
          : currentSettings.lookSensitivity,
    };
    if (partial.lookSensitivity !== undefined) {
      activeCity3dHandle?.setLookSensitivity?.(currentSettings.lookSensitivity);
      activeShop3dHandle?.setLookSensitivity?.(currentSettings.lookSensitivity);
    }
    if (partial.reducedMotion !== undefined) {
      applyReducedMotionPreference(currentSettings.reducedMotion);
    }
    options.onSettingsChange?.(currentSettings);
  }

  function closePauseModal(): void {
    if (!showPauseModal) return;
    showPauseModal = false;
    cleanupPauseAudioControls();
    if (pauseOverlayHost) {
      pauseOverlayHost.replaceChildren();
      pauseOverlayHost.hidden = true;
    }
  }

  function renderPauseModal(): void {
    cleanupPauseAudioControls();
    if (!pauseOverlayHost) return;
    pauseOverlayHost.replaceChildren();
    if (!showPauseModal) {
      pauseOverlayHost.hidden = true;
      return;
    }

    if (typeof document !== 'undefined') {
      document.exitPointerLock?.();
    }
    pauseOverlayHost.hidden = false;

    const overlay = document.createElement('div');
    overlay.className = 'outcome-overlay pause-overlay';
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) {
        closePauseModal();
      }
    });

    const dialog = document.createElement('section');
    dialog.className = 'deck-dialog pause-dialog';
    dialog.dataset.role = 'pause-modal';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', 'Menu da partida');

    const header = document.createElement('div');
    header.className = 'deck-dialog-header';

    const title = document.createElement('h2');
    title.className = 'deck-dialog-title';
    title.textContent = 'Menu';

    const resumeBtn = document.createElement('button');
    resumeBtn.type = 'button';
    resumeBtn.className = 'restart-btn';
    resumeBtn.dataset.action = 'resume-game';
    resumeBtn.textContent = 'Retomar';
    resumeBtn.addEventListener('click', () => closePauseModal());

    header.append(title, resumeBtn);

    const quickSettings = document.createElement('div');
    quickSettings.className = 'pause-settings';

    if (options.audio) {
      const audioGroup = document.createElement('div');
      audioGroup.className = 'settings-group';
      const audioLabel = document.createElement('h3');
      audioLabel.textContent = 'Áudio';
      pauseAudioControls = createAudioControls(options.audio, { bindShortcut: false });
      audioGroup.append(audioLabel, pauseAudioControls.element);
      quickSettings.append(audioGroup);
    }

    const sensGroup = document.createElement('div');
    sensGroup.className = 'settings-group';
    const sensLabel = document.createElement('h3');
    sensLabel.textContent = 'Sensibilidade da Câmera';
    const sensRow = document.createElement('div');
    sensRow.className = 'settings-slider-row';

    const sensSlider = document.createElement('input');
    sensSlider.type = 'range';
    sensSlider.min = String(LOOK_SENSITIVITY_MIN);
    sensSlider.max = String(LOOK_SENSITIVITY_MAX);
    sensSlider.step = '0.1';
    sensSlider.value = String(currentSettings.lookSensitivity);
    sensSlider.dataset.setting = 'look-sensitivity';
    sensSlider.setAttribute('aria-label', 'Sensibilidade da câmera');

    const sensVal = document.createElement('span');
    sensVal.className = 'settings-slider-value';
    sensVal.textContent = `${currentSettings.lookSensitivity.toFixed(1)}×`;

    sensSlider.addEventListener('input', () => {
      const next = clampLookSensitivity(Number(sensSlider.value));
      sensVal.textContent = `${next.toFixed(1)}×`;
      updateUserSettings({ lookSensitivity: next });
    });

    sensRow.append(sensSlider, sensVal);
    sensGroup.append(sensLabel, sensRow);
    quickSettings.append(sensGroup);

    const motionGroup = document.createElement('div');
    motionGroup.className = 'settings-group';
    const motionLabel = document.createElement('h3');
    motionLabel.textContent = 'Movimento Reduzido';
    const motionBtns = document.createElement('div');
    motionBtns.className = 'settings-segmented';
    motionBtns.setAttribute('role', 'group');
    motionBtns.setAttribute('aria-label', 'Movimento reduzido');

    const motionOptions: Array<{ value: ReducedMotionPreference; label: string }> = [
      { value: 'system', label: 'Sistema' },
      { value: 'on', label: 'Ativado' },
      { value: 'off', label: 'Desativado' },
    ];
    for (const opt of motionOptions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'settings-pill-btn';
      btn.dataset.setting = 'reduced-motion';
      btn.dataset.value = opt.value;
      btn.setAttribute('aria-pressed', String(currentSettings.reducedMotion === opt.value));
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        updateUserSettings({ reducedMotion: opt.value });
        renderPauseModal();
      });
      motionBtns.append(btn);
    }
    motionGroup.append(motionLabel, motionBtns);
    quickSettings.append(motionGroup);

    const footer = document.createElement('div');
    footer.className = 'pause-actions';

    if (options.onReturnToMenu) {
      const returnBtn = document.createElement('button');
      returnBtn.type = 'button';
      returnBtn.className = 'secondary-btn';
      returnBtn.dataset.action = 'return-main-menu';
      returnBtn.textContent = 'Voltar ao Menu Principal';
      returnBtn.addEventListener('click', () => {
        persist();
        closePauseModal();
        options.onReturnToMenu?.();
      });
      footer.append(returnBtn);
    }

    dialog.append(header, quickSettings, footer);
    overlay.append(dialog);
    pauseOverlayHost.append(overlay);
  }

  function openPauseModal(): void {
    showPauseModal = true;
    renderPauseModal();
  }

  const onWindowKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && showPauseModal) {
      event.preventDefault();
      closePauseModal();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onWindowKeyDown);
  }

  function snapshot(): SaveSnapshot {
    return { profile, city, shop: shopState, shopSlots, run: state };
  }

  function persist(): void {
    options.onSave?.(snapshot());
  }

  function getDungeonName(): string {
    return state ? gameData.dungeonsById.get(state.dungeonId)?.name ?? state.dungeonId : 'Cidade';
  }

  function syncDraftLootDecisions(): void {
    if (state?.phase === 'loot') {
      draftLootDecisions = state.lootDecisions.length === state.backpack.items.length
        ? [...state.lootDecisions]
        : state.backpack.items.map(() => 'sell');
    } else {
      draftLootDecisions = [];
    }
  }

  function finalizeRunIntoProfile(): void {
    if (!state) return;
    const applied = applyRunResult(profile, state, state.lootDecisions, gameData);
    profile = applied.profile;
    city = recordRunSummary(city, applied.summary);
    lastSummary = applied.summary;
  }

  function openShopAfterVictory(): void {
    if (!state) return;
    const applied = applyRunResult(profile, state, state.lootDecisions, gameData);
    profile = applied.profile;
    city = recordRunSummary(city, applied.summary);
    lastSummary = applied.summary;
    lastShopResult = null;
    const shopData = isGameDataWithShop(gameData);
    const baseShop = startShop(state.rngState, profile, shopData);
    shopState = autoFillShowcase(baseShop, profile, {
      ...shopData,
      staff: gameData.staff,
    });
    shopSlots = null;
    state = null;
  }

  function handleSelectNode(nodeId: string): void {
    if (!state) return;
    const res = enterNode(state, nodeId, gameData);
    if (!res.ok) {
      return;
    }
    options.audio?.handleEvents('ui', [{ kind: 'click' }]);
    state = res.state;
    persist();
    redraw();
  }

  function handleCombatFinish(finalCombat: CombatState): void {
    if (!state) return;
    cleanupCombat();
    const res = finishCombat(state, finalCombat, gameData);
    if (!res.ok) {
      return;
    }
    state = res.state;
    if (state.phase === 'defeat') {
      finalizeRunIntoProfile();
      state = null;
    } else if (state.phase === 'loot') {
      syncDraftLootDecisions();
    }
    persist();
    redraw();
  }

  function handleCombatStateChange(combat: CombatState): void {
    if (!state) return;
    state = updateRunCombat(state, combat);
    persist();
  }

  function handleChooseReward(cardId: string | null): void {
    if (!state) return;
    const res = chooseReward(state, cardId);
    if (!res.ok) {
      return;
    }
    options.audio?.handleEvents('ui', [{ kind: 'click' }]);
    state = res.state;
    persist();
    redraw();
  }

  function handleRest(): void {
    if (!state) return;
    const res = restAtCampfire(state);
    if (!res.ok) {
      return;
    }
    options.audio?.handleEvents('ui', [{ kind: 'click' }]);
    showCampfireUpgradeList = false;
    state = res.state;
    persist();
    redraw();
  }

  function handleCampfireUpgrade(deckIndex: number): void {
    if (!state) return;
    const res = upgradeAtCampfire(state, deckIndex, gameData);
    if (!res.ok) {
      return;
    }
    options.audio?.handleEvents('city', [{ kind: 'card_upgraded' }]);
    showCampfireUpgradeList = false;
    state = res.state;
    persist();
    redraw();
  }

  function handleOpenChest(): void {
    if (!state) return;
    const res = openChest(state);
    if (!res.ok) {
      return;
    }
    options.audio?.handleEvents('shop', [{ kind: 'sale' }]);
    state = res.state;
    persist();
    redraw();
  }

  function handleResolveBackpackFull(replaceIndex: number | null): void {
    if (!state) return;
    const res = resolveBackpackFull(state, replaceIndex);
    if (!res.ok) {
      return;
    }
    state = res.state;
    if (state.phase === 'loot') {
      syncDraftLootDecisions();
    }
    persist();
    redraw();
  }

  function handleSetLootDecision(index: number, decision: LootDecision): void {
    if (!state) return;
    const res = setLootDecision(state, index, decision, gameData);
    if (!res.ok) return;
    state = res.state;
    draftLootDecisions = [...state.lootDecisions];
    persist();
    redraw();
  }

  function handleConfirmLoot(): void {
    if (!state) return;
    // A tela mostra "vender" como padrão para quem o jogador não tocou.
    const decisions = state.backpack.items.map(
      (_, index): LootDecision => draftLootDecisions[index] ?? state!.lootDecisions[index] ?? 'sell',
    );
    const res = confirmLoot(state, decisions, gameData);
    if (!res.ok) {
      return;
    }
    state = res.state;
    openShopAfterVictory();
    persist();
    redraw();
  }

  function handleChooseEvent(optionIndex: number): void {
    if (!state) return;
    const res = chooseEventOption(state, optionIndex, gameData);
    if (!res.ok) {
      return;
    }
    state = res.state;
    if (state.phase === 'defeat') {
      finalizeRunIntoProfile();
      state = null;
    }
    persist();
    redraw();
  }

  function handleFinishShop(result: ShopResult): void {
    profile = applyShopResult(profile, result);
    lastShopResult = result;
    shopState = null;
    shopSlots = null;
    city = recordRunSummary(city, city.lastRunSummary ?? {
      outcome: 'victory',
      goldEarned: 0,
      equippedCardIds: [],
      soldItemIds: [],
      unlockedDungeonIds: [],
    }, result);
    persist();
    redraw();
  }

  function handleCityStateChange(next: { profile: ProfileState; city: CityState }): void {
    profile = next.profile;
    city = next.city;
    cityErrorMessage = null;
    persist();
    if (!cityIs3d) {
      redraw();
    }
  }

  function handleStartDungeon(dungeonId: string): void {
    if (startingDungeon) return;
    const now = Date.now();
    const nextSeed = !usedInitialSeed
      ? initialSeed
      : state && now === state.seed
        ? now + 1
        : now;
    usedInitialSeed = true;
    showCampfireUpgradeList = false;
    const result = startDungeonRun(profile, city, dungeonId, nextSeed, gameData);
    if (!result.ok) {
      cityErrorMessage = 'Não foi possível atravessar o portão.';
      redraw();
      return;
    }
    startingDungeon = true;
    const enter = (): void => {
      startingDungeon = false;
      // UI can still be used during the fade: do not overwrite newer purchases/menu changes.
      const latest = startDungeonRun(profile, city, dungeonId, nextSeed, gameData);
      if (!latest.ok) {
        cityErrorMessage = 'Não foi possível atravessar o portão.';
        redraw();
        return;
      }
      profile = latest.profile;
      city = latest.city;
      state = latest.run;
      cityErrorMessage = null;
      persist();
      redraw();
    };
    // The 3D hub already fades while advancing the camera through the gate.
    if (cityIs3d) enter();
    else juice.transition(enter);
  }

  function createRunTopBar(): HTMLElement {
    const bar = document.createElement('header');
    bar.className = 'run-topbar';

    const left = document.createElement('div');
    left.className = 'run-topbar-stats';

    const hpStat = document.createElement('span');
    hpStat.className = 'run-stat run-stat-hp';
    hpStat.textContent = state
      ? `❤ ${state.hp}/${state.maxHp}`
      : 'Cidade';

    const goldStat = document.createElement('span');
    goldStat.className = 'run-stat run-stat-gold';
    goldStat.textContent = state ? `● ${state.gold} ouro` : `● ${profile.gold} ouro`;

    left.append(hpStat, goldStat);

    const right = document.createElement('div');
    right.className = 'run-topbar-actions';

    const backpackBtn = document.createElement('button');
    backpackBtn.type = 'button';
    backpackBtn.className = 'run-deck-btn';
    backpackBtn.dataset.hud = 'backpack';
    backpackBtn.textContent = state
      ? `Mochila ${state.backpack.items.length}/${state.backpack.capacity}`
      : `Estoque ${profile.stock.length}`;
    backpackBtn.addEventListener('click', () => {
      if (!state) return;
      showBackpackModal = !showBackpackModal;
      if (showBackpackModal) {
        showDeckModal = false;
      }
      redraw();
    });

    const deckBtn = document.createElement('button');
    deckBtn.type = 'button';
    deckBtn.className = 'run-deck-btn';
    deckBtn.textContent = `Baralho (${state?.deck.length ?? profile.deck.length})`;
    deckBtn.addEventListener('click', () => {
      if (!state) return;
      showDeckModal = !showDeckModal;
      if (showDeckModal) {
        showBackpackModal = false;
      }
      redraw();
    });

    right.append(backpackBtn, deckBtn);
    if (state) {
      const seedLabel = document.createElement('span');
      seedLabel.className = 'seed-badge';
      seedLabel.textContent = `seed: ${state.seed}`;
      right.append(seedLabel);
    }
    const is3dActive =
      (shopState !== null || state === null) &&
      isWorld3dEnabled(gameData.config, undefined, currentSettings);
    if (options.audio && !is3dActive) {
      activeAudioControls = createAudioControls(options.audio);
      right.append(activeAudioControls.element);
    }

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'run-deck-btn run-menu-btn';
    menuBtn.dataset.action = 'open-menu';
    menuBtn.textContent = 'Menu';
    menuBtn.addEventListener('click', () => openPauseModal());
    right.append(menuBtn);

    bar.append(left, right);
    return bar;
  }

  function createDeckModal(): HTMLElement {
    if (!state) return document.createElement('div');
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
      if (isCardUpgraded(card)) {
        li.dataset.upgraded = 'true';
        cardFace.dataset.upgraded = 'true';
      }

      li.append(head, cardFace, desc);
      list.append(li);
    }

    dialog.append(header, list);
    overlay.append(dialog);
    return overlay;
  }

  function createBackpackModal(): HTMLElement {
    if (!state) return document.createElement('div');
    const overlay = document.createElement('div');
    overlay.className = 'outcome-overlay';
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) {
        showBackpackModal = false;
        redraw();
      }
    });

    const dialog = document.createElement('div');
    dialog.className = 'deck-dialog backpack-dialog';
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

        const li = createItemFace(item, { compact: true, extraClass: 'backpack-item' });
        li.classList.add('deck-list-item');
        li.dataset.slotIndex = String(idx);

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
    if (!state) return document.createElement('div');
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
    if (!state) return document.createElement('div');
    const healAmount = state.pending?.kind === 'campfire' ? state.pending.healAmount : 0;
    const actualHeal = Math.min(state.maxHp - state.hp, healAmount);
    const hasUpgradable = state.deck.some((cardId) => {
      const card = gameData.cardsById.get(cardId);
      return card ? isCardUpgradable(card) : false;
    });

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
        ? `Descanse junto às brasas para recuperar ${actualHeal} de HP (até ${healAmount}) ou melhore uma carta do baralho.`
        : 'Seu HP já está cheio. Você pode descansar ou melhorar uma carta do baralho.';

    const restBtn = document.createElement('button');
    restBtn.type = 'button';
    restBtn.className = 'restart-btn';
    restBtn.dataset.action = 'rest';
    restBtn.textContent = `Descansar (+${actualHeal} HP)`;
    restBtn.addEventListener('click', handleRest);

    const upgradeToggleBtn = document.createElement('button');
    upgradeToggleBtn.type = 'button';
    upgradeToggleBtn.className = 'secondary-btn';
    upgradeToggleBtn.dataset.action = 'upgrade-card';
    upgradeToggleBtn.textContent = showCampfireUpgradeList
      ? 'Ocultar cartas'
      : 'Melhorar uma carta';
    upgradeToggleBtn.disabled = !hasUpgradable;
    if (!hasUpgradable) {
      upgradeToggleBtn.dataset.disabledReason = 'Nenhuma carta melhorável no baralho';
    }
    upgradeToggleBtn.addEventListener('click', () => {
      showCampfireUpgradeList = !showCampfireUpgradeList;
      redraw();
    });

    panel.append(title, text, restBtn, upgradeToggleBtn);

    if (showCampfireUpgradeList) {
      const list = document.createElement('ul');
      list.className = 'deck-list menu-card-grid';
      list.dataset.role = 'campfire-upgrade-list';

      const grouped = new Map<string, { card: Card; count: number; firstDeckIndex: number }>();
      state.deck.forEach((cardId, deckIndex) => {
        const card = gameData.cardsById.get(cardId);
        if (!card) return;
        const existing = grouped.get(cardId);
        if (existing) {
          existing.count += 1;
        } else {
          grouped.set(cardId, { card, count: 1, firstDeckIndex: deckIndex });
        }
      });

      const entries = [...grouped.values()].sort((a, b) => {
        const aUpgradable = isCardUpgradable(a.card) ? 0 : 1;
        const bUpgradable = isCardUpgradable(b.card) ? 0 : 1;
        return aUpgradable - bUpgradable;
      });

      for (const { card, count, firstDeckIndex } of entries) {
        const li = document.createElement('li');
        li.className = 'deck-list-item menu-card-slot';
        li.dataset.cardId = card.id;
        li.dataset.deckIndex = String(firstDeckIndex);
        if (isCardUpgraded(card)) {
          li.dataset.upgraded = 'true';
        }

        const upgradable = isCardUpgradable(card);
        const upgradedCard = upgradable
          ? gameData.cardsById.get(getUpgradedCardId(card.id)) ?? null
          : null;

        const body = document.createElement('div');
        body.className = 'menu-card-body';
        body.innerHTML = renderMenuCard(card, { count, upgradedCard });

        const footer = document.createElement('div');
        footer.className = 'menu-card-footer';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'secondary-btn';
        btn.dataset.action = 'upgrade-card';
        btn.dataset.cardId = card.id;
        btn.dataset.deckIndex = String(firstDeckIndex);
        if (isCardUpgraded(card)) {
          btn.dataset.upgraded = 'true';
        }
        btn.disabled = !upgradable;
        if (!upgradable) {
          btn.dataset.disabledReason = isCardUpgraded(card)
            ? 'Já melhorada'
            : 'Não pode ser melhorada';
        }
        btn.textContent = upgradedCard
          ? `Melhorar para ${upgradedCard.name}`
          : isCardUpgraded(card)
            ? 'Já melhorada'
            : 'Sem melhoria';
        if (upgradable) {
          btn.addEventListener('click', () => handleCampfireUpgrade(firstDeckIndex));
        }

        footer.append(btn);
        li.append(body, footer);
        list.append(li);
      }

      panel.append(list);
    }

    return panel;
  }

  function renderChestView(): HTMLElement {
    if (!state) return document.createElement('div');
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
    if (!state) return document.createElement('div');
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
      newBox.append(label, createItemFace(newItem, { compact: true, extraClass: 'new-item-face' }));
      panel.append(newBox);
    }

    const list = document.createElement('ul');
    list.className = 'deck-list';
    list.dataset.role = 'current-items';

    state.backpack.items.forEach((itemId, index) => {
      const item = gameData.itemsById.get(itemId);
      if (!item) return;

      const li = createItemFace(item, { compact: true, extraClass: 'replace-item' });
      li.classList.add('deck-list-item');
      li.dataset.slotIndex = String(index);

      const swapBtn = document.createElement('button');
      swapBtn.type = 'button';
      swapBtn.className = 'secondary-btn';
      swapBtn.dataset.action = 'replace';
      swapBtn.dataset.replaceIndex = String(index);
      swapBtn.textContent = 'Trocar';
      swapBtn.addEventListener('click', () => handleResolveBackpackFull(index));

      li.append(swapBtn);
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
    if (!state) return document.createElement('div');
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

        const row = createItemFace(item, { compact: true, extraClass: 'loot-item-face' });
        row.classList.add('deck-list-item');
        row.dataset.lootIndex = String(index);
        row.dataset.decision = currentDecision;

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
    if (!state) return document.createElement('div');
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
      const run = state;
      if (!run) return panel;
      eventDef.options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'event-option-btn';
        const allowed = canChooseEventOption(run, opt);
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
    if (!state) return document.createElement('div');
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
    restartBtn.textContent = 'Ir para a cidade';
    restartBtn.addEventListener('click', () => {
      state = null;
      persist();
      redraw();
    });

    panel.append(seedInfo, restartBtn);
    return panel;
  }

  function redraw(): void {
    cleanupCombat();
    cleanupShop();
    cleanupCity();
    cleanupAudioControls();

    const musicTrack = shopState !== null || state === null ? 'city' : 'dungeon';
    options.audio?.setMusic(musicTrack);

    const shell = document.createElement('div');
    shell.className = 'run-shell';
    shell.append(createRunTopBar());

    const content = document.createElement('div');
    content.className = 'run-content';

    if (shopState !== null) {
      if (isWorld3dEnabled(gameData.config, undefined, currentSettings)) {
        activeShop3dHandle = createShop3dScreen(
          content,
          {
            ...isGameDataWithShop(gameData),
            controlsConfig,
            worldConfig,
            npcsConfig,
          },
          shopState,
          handleFinishShop,
          {
            initialSlots: shopSlots,
            onChange: (next) => {
              shopState = next.shop;
              shopSlots = next.slots;
              persist();
            },
            audio: options.audio,
            lookSensitivity: currentSettings.lookSensitivity,
            isPaused: () => showPauseModal,
          },
        );
        activeShopHandle = activeShop3dHandle;
      } else {
        activeShopHandle = createShopScreen(
          content,
          isGameDataWithShop(gameData),
          shopState,
          handleFinishShop,
          {
            onChange: (next) => {
              shopState = next;
              persist();
            },
            audio: options.audio,
          },
        );
      }
    } else if (state === null) {
      if (isWorld3dEnabled(gameData.config, undefined, currentSettings)) {
        cityIs3d = true;
        activeCity3dHandle = createCity3dHub(
          content,
          profile,
          city,
          {
            ...gameData,
            controlsConfig,
            worldConfig,
            npcsConfig,
          },
          {
            seed: initialSeed,
            onStateChange: handleCityStateChange,
            onStartDungeon: handleStartDungeon,
            errorMessage: cityErrorMessage,
            audio: options.audio,
            lookSensitivity: currentSettings.lookSensitivity,
            isPaused: () => showPauseModal,
          },
        );
        activeCityHandle = activeCity3dHandle;
      } else {
        cityIs3d = false;
        activeCityHandle = createCityScreen(content, profile, city, gameData, {
          onStateChange: handleCityStateChange,
          onStartDungeon: handleStartDungeon,
          errorMessage: cityErrorMessage,
          audio: options.audio,
        });
      }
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
        dungeonName: getDungeonName(),
        dungeonId: state.dungeonId,
        initialCombat: {
          state: state.pending.combat,
          events: state.pending.initialEvents,
        },
        onFinish: handleCombatFinish,
        onStateChange: handleCombatStateChange,
        audio: options.audio,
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

    pauseOverlayHost = document.createElement('div');
    pauseOverlayHost.className = 'pause-overlay-host';
    pauseOverlayHost.hidden = !showPauseModal;
    shell.append(pauseOverlayHost);
    if (showPauseModal) {
      renderPauseModal();
    }

    root.replaceChildren(shell);
    const phase = shopState ? 'shop' : state?.phase ?? 'city';
    if (phase !== previousPhase) juice.fadeIn(content);
    previousPhase = phase;
  }

  redraw();

  return {
    destroy(): void {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onWindowKeyDown);
      }
      juice.destroy();
      cleanupCombat();
      cleanupShop();
      cleanupCity();
      cleanupAudioControls();
      cleanupPauseAudioControls();
    },
  };
}
