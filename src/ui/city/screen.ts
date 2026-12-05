import { getUpgradedCardId, isCardUpgradable, isCardUpgraded } from '../../engine/cards';
import {
  buyBlacksmithCard,
  buyCityUpgrade,
  buyMageCard,
  closeCityMenu,
  getBlacksmithUpgradeCost,
  getCardOffers,
  getDungeonLockReason,
  getNextCityUpgrade,
  isDungeonUnlocked,
  openCityMenu,
  removeMageCard,
  upgradeBlacksmithCard,
} from '../../engine/city';
import type { Card, CardType, CityData } from '../../engine/types';
import type { CityState, CityMenu } from '../../engine/city';
import { isGameCompleted } from '../../engine/profile';
import type { ProfileState, RunResultSummary } from '../../engine/profile';
import { getNextStaffLevel, getStaffLevel, hireOrUpgradeStaff } from '../../engine/staff';
import { renderMenuCard } from '../art/cardPreview';
import type { AudioController } from '../audio/audio';
import './city.css';

export interface CityScreenHandle {
  destroy(): void;
}

export interface CityScreenOptions {
  onStateChange: (state: { profile: ProfileState; city: CityState }) => void;
  onStartDungeon: (dungeonId: string) => void;
  onError?: (message: string) => void;
  errorMessage?: string | null;
  audio?: AudioController;
  /** Em 2D, Esc fecha o prédio aberto. No 3D quem trata Esc é o hub. */
  closeOnEscape?: boolean;
}

type DeckFilter = 'all' | CardType;

interface GroupedDeckCard {
  card: Card;
  count: number;
  firstDeckIndex: number;
}

interface CityUiSession {
  feedback: string | null;
  feedbackMenu: CityMenu | null;
  dismissedSummaryKey: string | null;
  mageDeckFilter: DeckFilter;
}

const uiSession: CityUiSession = {
  feedback: null,
  feedbackMenu: null,
  dismissedSummaryKey: null,
  mageDeckFilter: 'all',
};

const svg = (body: string): string =>
  `<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const BUILDING_INFO: ReadonlyArray<{
  menu: CityMenu;
  label: string;
  purpose: string;
  icon: string;
  primary?: boolean;
}> = [
  {
    menu: 'blacksmith',
    label: 'Ferreiro',
    purpose: 'Compre e melhore cartas de combate.',
    icon: svg('<path d="M3 8h13l3-3h2v5l-4 3h-3v3h2v3H7v-3h2v-3H8L3 11z"/>'),
  },
  {
    menu: 'mage_tower',
    label: 'Torre do mago',
    purpose: 'Compre habilidades ou descarte cartas fracas.',
    icon: svg('<path d="M8 21V9l4-6 4 6v12M5 21h14M12 12v3"/>'),
  },
  {
    menu: 'upgrades',
    label: 'Melhorias',
    purpose: 'Gaste ouro em mochila, vitrine e ajudantes.',
    icon: svg('<circle cx="12" cy="12" r="8"/><path d="M12 16V8M8.5 11.5 12 8l3.5 3.5"/>'),
  },
  {
    menu: 'gate',
    label: 'Portão da dungeon',
    purpose: 'Comece uma expedição. É aqui que se joga.',
    icon: svg('<path d="M5 21V11a7 7 0 0 1 14 0v10M5 21h14M12 21v-8M9 21v-6M15 21v-6"/>'),
    primary: true,
  },
];

const MASCULINE_DUNGEON_IDS = new Set(['covil_do_dragao']);

const DECK_FILTER_OPTIONS: ReadonlyArray<{ value: DeckFilter; label: string }> = [
  { value: 'all', label: 'Todas' },
  { value: 'attack', label: 'Ataque' },
  { value: 'defense', label: 'Defesa' },
  { value: 'skill', label: 'Habilidade' },
];

function getSummaryKey(summary: RunResultSummary | null): string | null {
  if (!summary) return null;
  return JSON.stringify(summary);
}

function formatDungeonUnlockedNotice(dungeonId: string, dungeonName: string): string {
  const isMasculine =
    MASCULINE_DUNGEON_IDS.has(dungeonId) ||
    /^(covil|templo|abismo|castelo|pântano|labirinto)\b/i.test(dungeonName);
  return isMasculine
    ? `O ${dungeonName} foi liberado!`
    : `A ${dungeonName} foi liberada!`;
}

function groupDeckCards(
  deck: readonly string[],
  cardsById: ReadonlyMap<string, Card>,
): GroupedDeckCard[] {
  const groups = new Map<string, GroupedDeckCard>();
  deck.forEach((cardId, deckIndex) => {
    const card = cardsById.get(cardId);
    if (!card) return;
    const existing = groups.get(cardId);
    if (existing) {
      existing.count += 1;
    } else {
      groups.set(cardId, { card, count: 1, firstDeckIndex: deckIndex });
    }
  });
  return [...groups.values()];
}

function reasonText(reason: string): string {
  const messages: Record<string, string> = {
    wrong_phase: 'Abra o prédio certo antes de fazer essa ação.',
    unknown_card: 'Essa carta não existe.',
    card_not_available: 'Essa carta não está à venda aqui.',
    not_enough_gold: 'Ouro insuficiente.',
    card_not_in_deck: 'Essa carta não está no seu baralho.',
    minimum_deck_size: 'Seu baralho já está no limite mínimo.',
    invalid_index: 'Carta inválida no baralho.',
    already_upgraded: 'Essa carta já está melhorada.',
    not_upgradable: 'Essa carta não pode ser melhorada.',
    unknown_upgrade: 'Essa melhoria não existe.',
    upgrade_maxed: 'Essa melhoria já está no nível máximo.',
    unknown_staff: 'Esse funcionário não existe.',
    staff_maxed: 'Esse funcionário já está no nível máximo.',
    unknown_dungeon: 'Essa dungeon não existe.',
    dungeon_locked: 'Essa dungeon ainda está bloqueada.',
    invalid_city_data: 'Os dados da cidade estão incompletos.',
  };
  return messages[reason] ?? 'A ação não pôde ser concluída.';
}

function button(
  label: string,
  action: string,
  onClick: () => void,
  disabled = false,
): HTMLButtonElement {
  const result = document.createElement('button');
  result.type = 'button';
  result.dataset.action = action;
  result.textContent = label;
  result.disabled = disabled;
  result.addEventListener('click', onClick);
  return result;
}

interface CardSlotOptions {
  card: Card;
  count?: number;
  upgradedCard?: Card | null;
  cost?: number | null;
  deckIndex?: number;
  actionButton: HTMLButtonElement;
  disabledReason?: string | null;
}

function createCardSlot(opts: CardSlotOptions): HTMLLIElement {
  const row = document.createElement('li');
  row.className = 'menu-card-slot';
  row.dataset.cardId = opts.card.id;
  if (opts.cost !== undefined && opts.cost !== null) {
    row.dataset.cost = String(opts.cost);
  }
  if (opts.deckIndex !== undefined) {
    row.dataset.deckIndex = String(opts.deckIndex);
  }
  if (isCardUpgraded(opts.card)) {
    row.dataset.upgraded = 'true';
  }

  const body = document.createElement('div');
  body.className = 'menu-card-body';
  body.innerHTML = renderMenuCard(opts.card, {
    count: opts.count,
    upgradedCard: opts.upgradedCard,
  });

  const footer = document.createElement('div');
  footer.className = 'menu-card-footer';
  footer.append(opts.actionButton);
  if (opts.disabledReason) {
    const reason = document.createElement('span');
    reason.className = 'menu-card-reason';
    reason.textContent = opts.disabledReason;
    footer.append(reason);
  }

  row.append(body, footer);
  return row;
}

export function createCityScreen(
  root: HTMLElement,
  initialProfile: ProfileState,
  initialCity: CityState,
  data: CityData,
  options: CityScreenOptions,
): CityScreenHandle {
  let profile = initialProfile;
  let city = initialCity;
  let error: string | null = null;

  function commit(
    next: { profile: ProfileState; city: CityState },
    feedbackMessage?: string,
  ): void {
    profile = next.profile;
    city = next.city;
    error = null;
    if (feedbackMessage) {
      uiSession.feedback = feedbackMessage;
      uiSession.feedbackMenu = next.city.openMenu;
    }
    options.onStateChange(next);
  }

  function fail(reason: string): void {
    error = reasonText(reason);
    uiSession.feedback = null;
    uiSession.feedbackMenu = null;
    options.onError?.(error);
    render();
  }

  function runAction(
    result:
      | { ok: true; state: { profile: ProfileState; city: CityState } }
      | { ok: false; reason: string },
    soundKind: 'purchase' | 'card_upgraded' = 'purchase',
    feedbackMessage?: string,
  ): void {
    if (!result.ok) {
      fail(result.reason);
      return;
    }
    options.audio?.handleEvents('city', [{ kind: soundKind }]);
    commit(result.state, feedbackMessage);
  }

  function open(menu: CityMenu): void {
    const summaryKey = getSummaryKey(city.lastRunSummary);
    if (summaryKey !== null) {
      uiSession.dismissedSummaryKey = summaryKey;
    }
    uiSession.feedback = null;
    uiSession.feedbackMenu = null;
    city = openCityMenu(city, menu);
    error = null;
    options.audio?.handleEvents('ui', [{ kind: 'click' }]);
    options.onStateChange({ profile, city });
  }

  function close(): void {
    uiSession.feedback = null;
    uiSession.feedbackMenu = null;
    city = closeCityMenu(city);
    error = null;
    options.audio?.handleEvents('ui', [{ kind: 'click' }]);
    options.onStateChange({ profile, city });
  }

  function dismissSummary(): void {
    uiSession.dismissedSummaryKey = getSummaryKey(city.lastRunSummary);
    options.audio?.handleEvents('ui', [{ kind: 'click' }]);
    render();
  }

  function renderGameCompletedSummary(): HTMLElement | null {
    if (!isGameCompleted(profile, data.config)) return null;
    const section = document.createElement('section');
    section.dataset.summary = 'game-completed';
    const title = document.createElement('h2');
    title.textContent = 'Vitória final — Covil do Dragão purificado!';
    const text = document.createElement('p');
    text.textContent = `Runs vencidas: ${profile.runsCompleted ?? 0} · Runs perdidas: ${profile.runsLost ?? 0} · Ouro atual: ${profile.gold}. Todas as dungeons seguem abertas para continuar jogando.`;
    section.append(title, text);
    return section;
  }

  function renderSummary(): HTMLElement | null {
    if (!city.lastRunSummary) return null;
    const summaryKey = getSummaryKey(city.lastRunSummary);
    if (summaryKey !== null && uiSession.dismissedSummaryKey === summaryKey) {
      return null;
    }

    const section = document.createElement('section');
    section.dataset.role = 'run-summary';

    const header = document.createElement('div');
    header.className = 'run-summary-header';
    const title = document.createElement('h2');
    title.textContent = city.lastRunSummary.outcome === 'victory' ? 'Resumo da vitória' : 'Resumo da derrota';
    const dismissBtn = button('× Fechar', 'dismiss-summary', dismissSummary);
    dismissBtn.className = 'run-summary-dismiss';
    dismissBtn.setAttribute('aria-label', 'Fechar resumo da run');
    header.append(title, dismissBtn);
    section.append(header);

    const text = document.createElement('p');
    text.textContent = `Ouro da run: ${city.lastRunSummary.goldEarned} · Cartas equipadas: ${city.lastRunSummary.equippedCardIds.length} · Itens enviados à loja: ${city.lastRunSummary.soldItemIds.length}`;
    section.append(text);

    for (const dungeonId of city.lastRunSummary.unlockedDungeonIds) {
      const dungeonName = data.dungeonsById.get(dungeonId)?.name ?? dungeonId;
      const notice = document.createElement('p');
      notice.dataset.role = 'unlocked-notice';
      notice.dataset.dungeonId = dungeonId;
      notice.textContent = formatDungeonUnlockedNotice(dungeonId, dungeonName);
      section.append(notice);
    }
    if (city.lastShopResult) {
      const shopText = document.createElement('p');
      shopText.textContent = `Última loja: ${city.lastShopResult.goldEarned} ouro ganho.`;
      section.append(shopText);
    }
    const staffReport = city.lastRunSummary.staffReport;
    if (staffReport && (staffReport.totalGold > 0 || staffReport.soldItemIds.length > 0)) {
      const staffText = document.createElement('p');
      staffText.dataset.role = 'staff-summary';
      const parts: string[] = [];
      if (staffReport.soldItemIds.length > 0) {
        const itemLabel = staffReport.soldItemIds.length === 1 ? 'item' : 'itens';
        parts.push(
          `Balconista vendeu ${staffReport.soldItemIds.length} ${itemLabel} (+${staffReport.goldFromSales} ouro)`,
        );
      }
      if (staffReport.passiveGold > 0) {
        parts.push(`Aprendiz coletou +${staffReport.passiveGold} ouro`);
      }
      staffText.textContent = `Funcionários: ${parts.join(' · ')} (total: +${staffReport.totalGold} ouro).`;
      section.append(staffText);
    }
    return section;
  }

  function renderBlacksmith(): HTMLElement {
    const section = document.createElement('section');
    section.dataset.building = 'blacksmith';
    const title = document.createElement('h2');
    title.textContent = 'Ferreiro';
    const subtitle = document.createElement('p');
    subtitle.className = 'city-section-lead';
    subtitle.textContent = 'Cartas de ataque e defesa disponíveis:';
    section.append(title, subtitle);

    const list = document.createElement('ul');
    list.className = 'menu-card-grid';
    list.dataset.role = 'card-grid';
    for (const offer of getCardOffers(data, 'blacksmith')) {
      const card = data.cardsById.get(offer.cardId);
      if (!card) continue;
      const disabledReason = profile.gold < offer.price ? 'Ouro insuficiente' : null;
      const buy = button(
        `Comprar · ${offer.price} ouro`,
        'buy-card',
        () =>
          runAction(
            buyBlacksmithCard(profile, city, card.id, data),
            'purchase',
            `${card.name} adicionado ao baralho`,
          ),
        disabledReason !== null,
      );
      buy.dataset.cardId = card.id;
      buy.dataset.cost = String(offer.price);
      if (disabledReason) buy.dataset.disabledReason = disabledReason;

      list.append(
        createCardSlot({
          card,
          cost: offer.price,
          actionButton: buy,
          disabledReason,
        }),
      );
    }
    section.append(list);

    const upgradeSection = document.createElement('section');
    upgradeSection.dataset.menu = 'blacksmith-upgrade';
    const upgradeTitle = document.createElement('h3');
    upgradeTitle.textContent = 'Melhorar carta';
    upgradeSection.append(upgradeTitle);

    const grouped = groupDeckCards(profile.deck, data.cardsById);
    const upgradableGroups: GroupedDeckCard[] = [];
    const otherGroups: GroupedDeckCard[] = [];

    for (const group of grouped) {
      const cost = getBlacksmithUpgradeCost(group.card, data);
      if (isCardUpgradable(group.card) && cost !== null) {
        upgradableGroups.push(group);
      } else {
        otherGroups.push(group);
      }
    }

    if (upgradableGroups.length > 0) {
      const upgradeList = document.createElement('ul');
      upgradeList.className = 'menu-card-grid';
      upgradeList.dataset.role = 'card-grid';

      for (const group of upgradableGroups) {
        const { card, count, firstDeckIndex } = group;
        const cost = getBlacksmithUpgradeCost(card, data)!;
        const upgraded = data.cardsById.get(getUpgradedCardId(card.id)) ?? null;
        const disabledReason = profile.gold < cost ? 'Ouro insuficiente' : null;

        const btn = button(
          `Melhorar · ${cost} ouro`,
          'upgrade-card',
          () =>
            runAction(
              upgradeBlacksmithCard(profile, city, firstDeckIndex, data),
              'card_upgraded',
              `${card.name} melhorado para ${upgraded?.name ?? `${card.name}+`}`,
            ),
          disabledReason !== null,
        );
        btn.dataset.cardId = card.id;
        btn.dataset.deckIndex = String(firstDeckIndex);
        btn.dataset.cost = String(cost);
        if (disabledReason) btn.dataset.disabledReason = disabledReason;

        upgradeList.append(
          createCardSlot({
            card,
            count,
            upgradedCard: upgraded,
            cost,
            deckIndex: firstDeckIndex,
            actionButton: btn,
            disabledReason,
          }),
        );
      }
      upgradeSection.append(upgradeList);
    } else {
      const empty = document.createElement('p');
      empty.className = 'menu-card-empty';
      empty.textContent = 'Nenhuma carta disponível para melhoria no seu baralho.';
      upgradeSection.append(empty);
    }

    if (otherGroups.length > 0) {
      const details = document.createElement('details');
      details.className = 'menu-card-upgraded-section';
      const summary = document.createElement('summary');
      summary.textContent = `Já melhoradas ou sem melhoria (${otherGroups.length})`;
      details.append(summary);

      const otherList = document.createElement('ul');
      otherList.className = 'menu-card-grid';
      for (const group of otherGroups) {
        const { card, count, firstDeckIndex } = group;
        const alreadyUpgraded = isCardUpgraded(card);
        const disabledReason = alreadyUpgraded ? 'Já melhorada' : 'Não pode ser melhorada';

        const btn = button(
          alreadyUpgraded ? 'Já melhorada' : 'Sem melhoria',
          'upgrade-card',
          () => {},
          true,
        );
        btn.dataset.cardId = card.id;
        btn.dataset.deckIndex = String(firstDeckIndex);
        if (alreadyUpgraded) {
          btn.dataset.upgraded = 'true';
        }
        btn.dataset.disabledReason = disabledReason;

        otherList.append(
          createCardSlot({
            card,
            count,
            deckIndex: firstDeckIndex,
            actionButton: btn,
          }),
        );
      }
      details.append(otherList);
      upgradeSection.append(details);
    }

    section.append(upgradeSection);
    return section;
  }

  function renderMageTower(): HTMLElement {
    const section = document.createElement('section');
    section.dataset.building = 'mage_tower';
    const title = document.createElement('h2');
    title.textContent = 'Torre do mago';
    const subtitle = document.createElement('p');
    subtitle.className = 'city-section-lead';
    subtitle.textContent = 'Habilidades arcanas disponíveis:';
    section.append(title, subtitle);

    const offers = document.createElement('ul');
    offers.className = 'menu-card-grid';
    offers.dataset.role = 'card-grid';
    for (const offer of getCardOffers(data, 'mage_tower')) {
      const card = data.cardsById.get(offer.cardId);
      if (!card) continue;
      const disabledReason = profile.gold < offer.price ? 'Ouro insuficiente' : null;
      const buy = button(
        `Comprar · ${offer.price} ouro`,
        'buy-card',
        () =>
          runAction(
            buyMageCard(profile, city, card.id, data),
            'purchase',
            `${card.name} adicionado ao baralho`,
          ),
        disabledReason !== null,
      );
      buy.dataset.cardId = card.id;
      buy.dataset.cost = String(offer.price);
      if (disabledReason) buy.dataset.disabledReason = disabledReason;

      offers.append(
        createCardSlot({
          card,
          cost: offer.price,
          actionButton: buy,
          disabledReason,
        }),
      );
    }
    section.append(offers);

    const removeSection = document.createElement('section');
    removeSection.className = 'mage-remove-section';
    const removeCost = data.city.mageTower.removeCardCost;
    const removalTitle = document.createElement('h3');
    removalTitle.textContent = `Remover carta — ${removeCost} ouro`;
    removalTitle.dataset.cost = String(removeCost);
    removeSection.append(removalTitle);

    const filterBar = document.createElement('div');
    filterBar.className = 'deck-filter-bar';
    filterBar.dataset.role = 'deck-filter';
    filterBar.setAttribute('role', 'group');
    filterBar.setAttribute('aria-label', 'Filtrar baralho por tipo');

    const groupedDeck = groupDeckCards(profile.deck, data.cardsById);
    for (const opt of DECK_FILTER_OPTIONS) {
      const countForType =
        opt.value === 'all'
          ? profile.deck.length
          : groupedDeck
              .filter((g) => g.card.type === opt.value)
              .reduce((sum, g) => sum + g.count, 0);
      const isActive = uiSession.mageDeckFilter === opt.value;
      const filterBtn = button(`${opt.label} (${countForType})`, 'filter-deck', () => {
        uiSession.mageDeckFilter = opt.value;
        options.audio?.handleEvents('ui', [{ kind: 'click' }]);
        render();
      });
      filterBtn.className = 'deck-filter-btn';
      filterBtn.dataset.filterType = opt.value;
      filterBtn.setAttribute('aria-pressed', String(isActive));
      filterBar.append(filterBtn);
    }
    removeSection.append(filterBar);

    const filteredDeck =
      uiSession.mageDeckFilter === 'all'
        ? groupedDeck
        : groupedDeck.filter((g) => g.card.type === uiSession.mageDeckFilter);

    if (filteredDeck.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'menu-card-empty';
      empty.textContent = 'Nenhuma carta desse tipo no baralho.';
      removeSection.append(empty);
    } else {
      const deck = document.createElement('ul');
      deck.className = 'menu-card-grid';
      deck.dataset.role = 'card-grid';

      for (const group of filteredDeck) {
        const { card, count } = group;
        let disabledReason: string | null = null;
        if (profile.gold < removeCost) {
          disabledReason = 'Ouro insuficiente';
        }
        if (profile.deck.length <= data.city.mageTower.minDeckSize) {
          disabledReason = 'Baralho no limite mínimo';
        }

        const remove = button(
          `Remover · ${removeCost} ouro`,
          'remove-card',
          () =>
            runAction(
              removeMageCard(profile, city, card.id, data),
              'purchase',
              `1× ${card.name} removido`,
            ),
          disabledReason !== null,
        );
        remove.dataset.cardId = card.id;
        remove.dataset.cost = String(removeCost);
        if (isCardUpgraded(card)) {
          remove.dataset.upgraded = 'true';
        }
        if (disabledReason) {
          remove.dataset.disabledReason = disabledReason;
        }

        deck.append(
          createCardSlot({
            card,
            count,
            cost: removeCost,
            actionButton: remove,
            disabledReason,
          }),
        );
      }
      removeSection.append(deck);
    }

    section.append(removeSection);
    return section;
  }

  function renderUpgrades(): HTMLElement {
    const section = document.createElement('section');
    section.dataset.building = 'upgrades';
    const title = document.createElement('h2');
    title.textContent = 'Melhorias';
    section.append(title);
    const list = document.createElement('ul');
    for (const upgrade of data.city.upgrades) {
      const next = getNextCityUpgrade(profile, upgrade);
      const row = document.createElement('li');
      row.dataset.upgradeId = upgrade.id;
      const label = document.createElement('span');
      label.textContent = next
        ? `${upgrade.name} — nível ${next.level}, ${next.value} espaços, ${next.cost} ouro`
        : `${upgrade.name} — nível máximo`;
      row.append(label);
      if (next) {
        const buy = button(
          'Melhorar',
          'buy-upgrade',
          () =>
            runAction(
              buyCityUpgrade(profile, city, upgrade.id, data),
              'purchase',
              `${upgrade.name} melhorado para o nível ${next.level}`,
            ),
          profile.gold < next.cost,
        );
        buy.dataset.upgradeId = upgrade.id;
        buy.dataset.cost = String(next.cost);
        if (profile.gold < next.cost) buy.dataset.disabledReason = 'Ouro insuficiente';
        row.append(buy);
      } else {
        row.dataset.disabledReason = 'Nível máximo';
      }
      list.append(row);
    }
    section.append(list);

    if (data.staff && data.staff.staff.length > 0) {
      const staffSection = document.createElement('section');
      staffSection.dataset.role = 'staff-list';
      const staffTitle = document.createElement('h3');
      staffTitle.textContent = 'Funcionários';
      staffSection.append(staffTitle);

      const staffList = document.createElement('ul');
      for (const member of data.staff.staff) {
        const currentLevel = getStaffLevel(profile, member.id);
        const next = getNextStaffLevel(profile, member);
        const row = document.createElement('li');
        row.dataset.staffId = member.id;
        row.dataset.level = String(currentLevel);
        if (next) {
          row.dataset.cost = String(next.cost);
        }

        const label = document.createElement('span');
        label.textContent = next
          ? `${member.name} (nível ${currentLevel}) — ${member.description} Próximo nível (${next.level}): ${next.cost} ouro `
          : `${member.name} (nível ${currentLevel} · máximo) — ${member.description} `;

        let disabledReason: string | null = null;
        if (!next) {
          disabledReason = 'Nível máximo';
        } else if (profile.gold < next.cost) {
          disabledReason = 'Ouro insuficiente';
        }

        const actionLabel = !next
          ? 'Nível máximo'
          : currentLevel === 0
            ? 'Contratar'
            : 'Melhorar';
        const feedbackText =
          currentLevel === 0
            ? `${member.name} contratado!`
            : `${member.name} melhorado para o nível ${next?.level ?? currentLevel + 1}`;
        const btn = button(
          actionLabel,
          'hire-staff',
          () => runAction(hireOrUpgradeStaff(profile, city, member.id, data), 'purchase', feedbackText),
          disabledReason !== null,
        );
        btn.dataset.staffId = member.id;
        btn.dataset.level = String(currentLevel);
        if (next) {
          btn.dataset.cost = String(next.cost);
        }
        if (disabledReason !== null) {
          row.dataset.disabledReason = disabledReason;
          btn.dataset.disabledReason = disabledReason;
        }

        row.append(label, btn);
        staffList.append(row);
      }

      staffSection.append(staffList);
      section.append(staffSection);
    }

    return section;
  }

  function renderGate(): HTMLElement {
    const section = document.createElement('section');
    section.dataset.building = 'gate';
    const title = document.createElement('h2');
    title.textContent = 'Portão da dungeon';
    section.append(title);
    const list = document.createElement('ul');
    for (const dungeon of data.dungeonsById.values()) {
      const row = document.createElement('li');
      row.dataset.dungeonId = dungeon.id;
      const unlocked = isDungeonUnlocked(profile, dungeon);
      const isNew = city.newlyUnlockedDungeons.includes(dungeon.id);
      if (isNew) {
        row.dataset.new = 'true';
      }

      if (unlocked) {
        const label = document.createElement('span');
        label.textContent = isNew ? `${dungeon.name} (Nova!) ` : `${dungeon.name} `;
        const start = button('Iniciar run', 'start-dungeon', () => options.onStartDungeon(dungeon.id));
        start.dataset.dungeonId = dungeon.id;
        if (isNew) {
          start.dataset.new = 'true';
        }
        row.append(label, start);
      } else {
        const lockReason = getDungeonLockReason(profile, dungeon, data) ?? 'Bloqueada';
        row.dataset.locked = 'true';
        row.dataset.disabledReason = lockReason;
        const label = document.createElement('span');
        label.textContent = `${dungeon.name} — ${lockReason} `;
        const lockedBtn = button('Bloqueada', 'start-dungeon', () => {}, true);
        lockedBtn.dataset.dungeonId = dungeon.id;
        lockedBtn.dataset.locked = 'true';
        lockedBtn.dataset.disabledReason = lockReason;
        row.append(label, lockedBtn);
      }
      list.append(row);
    }
    section.append(list);
    return section;
  }

  function renderProfile(): HTMLElement {
    const header = document.createElement('header');
    header.dataset.role = 'city-profile';
    const title = document.createElement('h1');
    title.textContent = 'Cidade';
    const stats = document.createElement('p');
    stats.textContent = `Ouro: ${profile.gold} · Baralho: ${profile.deck.length} cartas · Mochila: ${profile.backpackSlots} espaços`;
    const lead = document.createElement('p');
    lead.className = 'city-lead';
    lead.textContent = 'Escolha um lugar da cidade. Quando estiver pronto, entre pelo Portão.';
    header.append(title, stats, lead);
    return header;
  }

  function renderPlates(): HTMLElement {
    const nav = document.createElement('nav');
    nav.className = 'city-plates';
    nav.setAttribute('aria-label', 'Prédios da cidade');
    for (const info of BUILDING_INFO) {
      const plate = document.createElement('button');
      plate.type = 'button';
      plate.className = 'city-plate';
      plate.dataset.action = 'open-menu';
      plate.dataset.menu = info.menu;
      if (info.primary) plate.dataset.primary = 'true';
      plate.disabled = city.openMenu === info.menu;
      const icon = document.createElement('span');
      icon.className = 'city-plate-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = info.icon;
      const name = document.createElement('span');
      name.className = 'city-plate-name';
      name.textContent = info.label;
      const purpose = document.createElement('span');
      purpose.className = 'city-plate-purpose';
      purpose.textContent = info.purpose;
      plate.append(icon, name, purpose);
      plate.addEventListener('click', () => open(info.menu));
      nav.append(plate);
    }
    return nav;
  }

  function renderSheet(content: HTMLElement): HTMLElement {
    const info = BUILDING_INFO.find((entry) => entry.menu === city.openMenu);
    const sheet = document.createElement('section');
    sheet.className = 'city-sheet';
    sheet.dataset.role = 'city-sheet';
    sheet.setAttribute('aria-label', info?.label ?? 'Prédio');
    const head = document.createElement('header');
    head.className = 'city-sheet-head';
    const title = document.createElement('p');
    title.className = 'city-sheet-title';
    title.textContent = info?.label ?? '';
    const closeX = document.createElement('button');
    closeX.type = 'button';
    closeX.className = 'city-sheet-close';
    closeX.dataset.action = 'close-menu-x';
    closeX.setAttribute('aria-label', 'Fechar');
    closeX.textContent = '×';
    closeX.addEventListener('click', close);
    head.append(title, closeX);
    const body = document.createElement('div');
    body.className = 'city-sheet-body';
    body.append(content);
    sheet.append(head, body);
    return sheet;
  }

  function render(): void {
    const panel = document.createElement('main');
    panel.dataset.phase = 'city';
    panel.dataset.menu = city.openMenu ?? 'none';
    if (city.openMenu === null) {
      panel.append(renderProfile());
      panel.append(renderPlates());
    }

    const completedSummary = renderGameCompletedSummary();
    if (completedSummary && city.openMenu === null) panel.append(completedSummary);
    const summary = renderSummary();
    if (summary && city.openMenu === null) panel.append(summary);

    const feedbackNode = document.createElement('p');
    feedbackNode.dataset.role = 'city-feedback';
    feedbackNode.setAttribute('role', 'status');
    feedbackNode.setAttribute('aria-live', 'polite');
    const activeFeedback =
      uiSession.feedback && uiSession.feedbackMenu === city.openMenu ? uiSession.feedback : '';
    feedbackNode.textContent = activeFeedback;
    feedbackNode.hidden = activeFeedback.length === 0;

    if (city.openMenu !== null) {
      const content = document.createElement('div');
      content.className = 'city-sheet-content';
      content.append(feedbackNode);
      if (city.openMenu === 'blacksmith') content.append(renderBlacksmith());
      if (city.openMenu === 'mage_tower') content.append(renderMageTower());
      if (city.openMenu === 'upgrades') content.append(renderUpgrades());
      if (city.openMenu === 'gate') content.append(renderGate());
      if (error ?? options.errorMessage) {
        const errorNode = document.createElement('p');
        errorNode.dataset.role = 'city-error';
        errorNode.textContent = (error ?? options.errorMessage) ?? '';
        content.append(errorNode);
      }
      content.append(button('Voltar à cidade', 'close-menu', close));
      const scrim = document.createElement('div');
      scrim.className = 'city-scrim';
      scrim.addEventListener('click', close);
      panel.append(scrim, renderSheet(content));
    } else {
      panel.append(feedbackNode);
      if (error ?? options.errorMessage) {
        const errorNode = document.createElement('p');
        errorNode.dataset.role = 'city-error';
        errorNode.textContent = (error ?? options.errorMessage) ?? '';
        panel.append(errorNode);
      }
    }
    root.replaceChildren(panel);
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    if (!options.closeOnEscape) return;
    if (event.key === 'Escape' && city.openMenu !== null && !event.defaultPrevented) {
      event.preventDefault();
      close();
    }
  };
  if (options.closeOnEscape && typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
  }

  render();
  return {
    destroy(): void {
      if (typeof window !== 'undefined') window.removeEventListener('keydown', onKeyDown);
    },
  };
}
