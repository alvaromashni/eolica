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
import type { CityData } from '../../engine/types';
import type { CityState, CityMenu } from '../../engine/city';
import { isGameCompleted } from '../../engine/profile';
import type { ProfileState } from '../../engine/profile';
import { getNextStaffLevel, getStaffLevel, hireOrUpgradeStaff } from '../../engine/staff';
import type { AudioController } from '../audio/audio';

export interface CityScreenHandle {
  destroy(): void;
}

export interface CityScreenOptions {
  onStateChange: (state: { profile: ProfileState; city: CityState }) => void;
  onStartDungeon: (dungeonId: string) => void;
  onError?: (message: string) => void;
  errorMessage?: string | null;
  audio?: AudioController;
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

  function commit(next: { profile: ProfileState; city: CityState }): void {
    profile = next.profile;
    city = next.city;
    error = null;
    options.onStateChange(next);
  }

  function fail(reason: string): void {
    error = reasonText(reason);
    options.onError?.(error);
    render();
  }

  function runAction(
    result:
      | { ok: true; state: { profile: ProfileState; city: CityState } }
      | { ok: false; reason: string },
    soundKind: 'purchase' | 'card_upgraded' = 'purchase',
  ): void {
    if (!result.ok) {
      fail(result.reason);
      return;
    }
    options.audio?.handleEvents('city', [{ kind: soundKind }]);
    commit(result.state);
  }

  function open(menu: CityMenu): void {
    city = openCityMenu(city, menu);
    error = null;
    options.audio?.handleEvents('ui', [{ kind: 'click' }]);
    options.onStateChange({ profile, city });
  }

  function close(): void {
    city = closeCityMenu(city);
    error = null;
    options.audio?.handleEvents('ui', [{ kind: 'click' }]);
    options.onStateChange({ profile, city });
  }

  function renderProfile(): HTMLElement {
    const header = document.createElement('header');
    header.dataset.role = 'city-profile';
    const title = document.createElement('h1');
    title.textContent = 'Cidade';
    const stats = document.createElement('p');
    stats.textContent = `Ouro: ${profile.gold} · Baralho: ${profile.deck.length} cartas · Mochila: ${profile.backpackSlots} espaços`;
    header.append(title, stats);
    return header;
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
    const section = document.createElement('section');
    section.dataset.role = 'run-summary';
    const title = document.createElement('h2');
    title.textContent = city.lastRunSummary.outcome === 'victory' ? 'Resumo da vitória' : 'Resumo da derrota';
    const text = document.createElement('p');
    text.textContent = `Ouro da run: ${city.lastRunSummary.goldEarned} · Cartas equipadas: ${city.lastRunSummary.equippedCardIds.length} · Itens enviados à loja: ${city.lastRunSummary.soldItemIds.length}`;
    section.append(title, text);
    for (const dungeonId of city.lastRunSummary.unlockedDungeonIds) {
      const dungeonName = data.dungeonsById.get(dungeonId)?.name ?? dungeonId;
      const notice = document.createElement('p');
      notice.dataset.role = 'unlocked-notice';
      notice.dataset.dungeonId = dungeonId;
      notice.textContent = `A ${dungeonName} foi liberada!`;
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
    section.append(title, document.createTextNode('Cartas de ataque e defesa disponíveis:'));
    const list = document.createElement('ul');
    for (const offer of getCardOffers(data, 'blacksmith')) {
      const card = data.cardsById.get(offer.cardId);
      if (!card) continue;
      const row = document.createElement('li');
      row.dataset.cardId = card.id;
      row.dataset.cost = String(offer.price);
      const label = document.createElement('span');
      label.textContent = `${card.name} — ${offer.price} ouro`;
      const buy = button(
        'Comprar',
        'buy-card',
        () => runAction(buyBlacksmithCard(profile, city, card.id, data)),
        profile.gold < offer.price,
      );
      buy.dataset.cardId = card.id;
      buy.dataset.cost = String(offer.price);
      if (profile.gold < offer.price) buy.dataset.disabledReason = 'Ouro insuficiente';
      row.append(label, buy);
      list.append(row);
    }
    section.append(list);

    const upgradeSection = document.createElement('section');
    upgradeSection.dataset.menu = 'blacksmith-upgrade';
    const upgradeTitle = document.createElement('h3');
    upgradeTitle.textContent = 'Melhorar carta';
    upgradeSection.append(upgradeTitle);

    const upgradeList = document.createElement('ul');
    profile.deck.forEach((cardId, deckIndex) => {
      const card = data.cardsById.get(cardId);
      if (!card) return;
      const row = document.createElement('li');
      row.dataset.cardId = card.id;
      row.dataset.deckIndex = String(deckIndex);
      if (isCardUpgraded(card)) {
        row.dataset.upgraded = 'true';
      }

      const cost = getBlacksmithUpgradeCost(card, data);
      const upgraded = cost !== null ? data.cardsById.get(getUpgradedCardId(card.id)) : undefined;
      const label = document.createElement('span');
      label.textContent = upgraded && cost !== null
        ? `${card.name} → ${upgraded.name} (${upgraded.description}) — ${cost} ouro `
        : `${card.name} `;

      let disabledReason: string | null = null;
      if (isCardUpgraded(card)) {
        disabledReason = 'Já melhorada';
      } else if (!isCardUpgradable(card) || cost === null) {
        disabledReason = 'Não pode ser melhorada';
      } else if (profile.gold < cost) {
        disabledReason = 'Ouro insuficiente';
      }

      const btn = button(
        cost !== null ? `Melhorar (${cost} ouro)` : 'Indisponível',
        'upgrade-card',
        () => runAction(upgradeBlacksmithCard(profile, city, deckIndex, data), 'card_upgraded'),
        disabledReason !== null,
      );
      btn.dataset.cardId = card.id;
      btn.dataset.deckIndex = String(deckIndex);
      if (isCardUpgraded(card)) {
        btn.dataset.upgraded = 'true';
      }
      if (cost !== null) {
        row.dataset.cost = String(cost);
        btn.dataset.cost = String(cost);
      }
      if (disabledReason !== null) {
        btn.dataset.disabledReason = disabledReason;
      }

      row.append(label, btn);
      upgradeList.append(row);
    });
    upgradeSection.append(upgradeList);
    section.append(upgradeSection);
    return section;
  }

  function renderMageTower(): HTMLElement {
    const section = document.createElement('section');
    section.dataset.building = 'mage_tower';
    const title = document.createElement('h2');
    title.textContent = 'Torre do mago';
    section.append(title);

    const offers = document.createElement('ul');
    for (const offer of getCardOffers(data, 'mage_tower')) {
      const card = data.cardsById.get(offer.cardId);
      if (!card) continue;
      const row = document.createElement('li');
      row.dataset.cardId = card.id;
      row.dataset.cost = String(offer.price);
      row.textContent = `${card.name} — ${offer.price} ouro `;
      const buy = button('Comprar', 'buy-card', () => runAction(buyMageCard(profile, city, card.id, data)), profile.gold < offer.price);
      buy.dataset.cardId = card.id;
      buy.dataset.cost = String(offer.price);
      if (profile.gold < offer.price) buy.dataset.disabledReason = 'Ouro insuficiente';
      row.append(buy);
      offers.append(row);
    }
    section.append(offers);

    const removalTitle = document.createElement('h3');
    removalTitle.textContent = `Remover carta — ${data.city.mageTower.removeCardCost} ouro`;
    removalTitle.dataset.cost = String(data.city.mageTower.removeCardCost);
    const deck = document.createElement('ul');
    for (const cardId of [...new Set(profile.deck)]) {
      const card = data.cardsById.get(cardId);
      if (!card) continue;
      const row = document.createElement('li');
      row.dataset.cardId = card.id;
      if (isCardUpgraded(card)) {
        row.dataset.upgraded = 'true';
      }
      row.textContent = card.name;
      const remove = button(
        'Remover',
        'remove-card',
        () => runAction(removeMageCard(profile, city, card.id, data)),
        profile.gold < data.city.mageTower.removeCardCost || profile.deck.length <= data.city.mageTower.minDeckSize,
      );
      remove.dataset.cardId = card.id;
      remove.dataset.cost = String(data.city.mageTower.removeCardCost);
      if (isCardUpgraded(card)) {
        remove.dataset.upgraded = 'true';
      }
      if (profile.gold < data.city.mageTower.removeCardCost) remove.dataset.disabledReason = 'Ouro insuficiente';
      if (profile.deck.length <= data.city.mageTower.minDeckSize) remove.dataset.disabledReason = 'Baralho no limite mínimo';
      row.append(remove);
      deck.append(row);
    }
    section.append(removalTitle, deck);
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
      row.textContent = next
        ? `${upgrade.name} — nível ${next.level}, ${next.value} espaços, ${next.cost} ouro`
        : `${upgrade.name} — nível máximo`;
      if (next) {
        const buy = button('Melhorar', 'buy-upgrade', () => runAction(buyCityUpgrade(profile, city, upgrade.id, data)), profile.gold < next.cost);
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
        const btn = button(
          actionLabel,
          'hire-staff',
          () => runAction(hireOrUpgradeStaff(profile, city, member.id, data)),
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

  function render(): void {
    const panel = document.createElement('main');
    panel.dataset.phase = 'city';
    panel.dataset.menu = city.openMenu ?? 'none';
    panel.append(renderProfile());

    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Prédios da cidade');
    const menus: Array<[CityMenu, string]> = [
      ['blacksmith', 'Ferreiro'],
      ['mage_tower', 'Torre do mago'],
      ['upgrades', 'Melhorias'],
      ['gate', 'Portão da dungeon'],
    ];
    for (const [menu, label] of menus) {
      const openButton = button(label, 'open-menu', () => open(menu), city.openMenu === menu);
      openButton.dataset.menu = menu;
      nav.append(openButton);
    }
    panel.append(nav);

    const completedSummary = renderGameCompletedSummary();
    if (completedSummary) panel.append(completedSummary);
    const summary = renderSummary();
    if (summary) panel.append(summary);
    if (city.openMenu === 'blacksmith') panel.append(renderBlacksmith());
    if (city.openMenu === 'mage_tower') panel.append(renderMageTower());
    if (city.openMenu === 'upgrades') panel.append(renderUpgrades());
    if (city.openMenu === 'gate') panel.append(renderGate());
    if (city.openMenu !== null) panel.append(button('Voltar à cidade', 'close-menu', close));
    if (error ?? options.errorMessage) {
      const errorNode = document.createElement('p');
      errorNode.dataset.role = 'city-error';
      errorNode.textContent = (error ?? options.errorMessage) ?? '';
      panel.append(errorNode);
    }
    root.replaceChildren(panel);
  }

  render();
  return { destroy(): void {} };
}
