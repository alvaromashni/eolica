import { previewEnemyAttack } from '../../engine/combat';
import type { CombatState, StatusMap } from '../../engine/combat';
import type { GameData, StatusKind } from '../../engine/types';
import { formatCardType, formatIntent, formatStatus } from '../format';

export interface CombatViewModel {
  state: CombatState;
  data: GameData;
  selectedEnemyIndex: number | null;
  seed: number;
  logLines: readonly string[];
  errorMessage: string | null;
  finishButtonLabel?: string;
}

export interface CombatRenderHandlers {
  onSelectEnemy: (enemyIndex: number) => void;
  onPlayCard: (cardUid: string) => void;
  onEndTurn: () => void;
  onRestart: () => void;
}

const STATUS_ORDER: readonly StatusKind[] = ['strength', 'weak', 'poison', 'burn'];

function createHpBar(hp: number, maxHp: number, block: number): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'hp-bar-wrap';

  const track = document.createElement('div');
  track.className = 'hp-bar-track';

  const fill = document.createElement('div');
  fill.className = 'hp-bar-fill';
  const pct = maxHp > 0 ? Math.max(0, Math.min(100, (hp / maxHp) * 100)) : 0;
  fill.style.width = `${pct}%`;
  track.append(fill);

  const text = document.createElement('div');
  text.className = 'hp-text';

  const hpLabel = document.createElement('span');
  hpLabel.textContent = `HP ${hp}/${maxHp}`;
  text.append(hpLabel);

  if (block > 0) {
    const blockBadge = document.createElement('span');
    blockBadge.className = 'badge badge-block';
    blockBadge.textContent = `🛡 ${block}`;
    text.append(blockBadge);
  }

  wrap.append(track, text);
  return wrap;
}

function createStatusBadges(statuses: StatusMap): HTMLElement {
  const row = document.createElement('div');
  row.className = 'badges-row';

  for (const status of STATUS_ORDER) {
    const value = statuses[status];
    if (value > 0) {
      const badge = document.createElement('span');
      badge.className = `badge badge-${status}`;
      badge.textContent = formatStatus(status, value);
      row.append(badge);
    }
  }

  return row;
}

export function renderCombatScreen(
  root: HTMLElement,
  vm: CombatViewModel,
  handlers: CombatRenderHandlers,
): void {
  const { state, data, selectedEnemyIndex, seed, logLines, errorMessage } = vm;
  const isOngoing = state.outcome === 'ongoing';

  const container = document.createElement('div');
  container.className = 'combat-screen';

  // Barra superior: turno + seed
  const topbar = document.createElement('header');
  topbar.className = 'combat-topbar';

  const turnLabel = document.createElement('strong');
  turnLabel.textContent = `Turno ${state.turn}`;

  const seedBadge = document.createElement('span');
  seedBadge.className = 'seed-badge';
  seedBadge.textContent = `seed: ${seed}`;

  topbar.append(turnLabel, seedBadge);
  container.append(topbar);

  // Inimigos
  const enemiesSection = document.createElement('section');
  enemiesSection.className = 'enemies-section';
  enemiesSection.setAttribute('aria-label', 'Inimigos');

  state.enemies.forEach((enemy, index) => {
    const slot = document.createElement('div');
    slot.className = 'enemy-slot';

    const intentBadge = document.createElement('div');
    intentBadge.className = 'enemy-intent';
    if (enemy.hp > 0) {
      const preview = previewEnemyAttack(state, index, data);
      intentBadge.textContent = formatIntent(enemy.nextIntent, preview);
    } else {
      intentBadge.textContent = 'Derrotado';
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'enemy-card';
    btn.dataset.uid = enemy.uid;
    btn.dataset.enemyIndex = String(index);

    const isDead = enemy.hp <= 0;
    if (isDead) {
      btn.classList.add('is-dead');
      btn.disabled = true;
    } else if (selectedEnemyIndex === index) {
      btn.classList.add('is-selected');
    }

    const name = document.createElement('div');
    name.className = 'enemy-name';
    name.textContent = enemy.name;

    btn.append(
      name,
      createHpBar(enemy.hp, enemy.maxHp, enemy.block),
      createStatusBadges(enemy.statuses),
    );

    if (!isDead) {
      btn.addEventListener('click', () => handlers.onSelectEnemy(index));
    }

    slot.append(intentBadge, btn);
    enemiesSection.append(slot);
  });

  container.append(enemiesSection);

  // Painel do jogador
  const playerPanel = document.createElement('section');
  playerPanel.className = 'player-panel';
  playerPanel.setAttribute('aria-label', 'Jogador');

  const playerStats = document.createElement('div');
  playerStats.className = 'player-stats';

  const playerHpWrap = document.createElement('div');
  playerHpWrap.className = 'player-hp';
  playerHpWrap.append(createHpBar(state.player.hp, state.player.maxHp, state.player.block));

  const energyBadge = document.createElement('div');
  energyBadge.className = 'energy-badge';
  energyBadge.textContent = `⚡ ${state.player.energy}/${data.config.player.energyPerTurn}`;

  const pilesInfo = document.createElement('div');
  pilesInfo.className = 'piles-info';
  pilesInfo.textContent = `Compra: ${state.drawPile.length} · Descarte: ${state.discardPile.length}`;

  playerStats.append(playerHpWrap, energyBadge, pilesInfo);
  playerPanel.append(playerStats, createStatusBadges(state.player.statuses));
  container.append(playerPanel);

  // Mensagem de erro curta
  const errorBanner = document.createElement('div');
  errorBanner.className = 'error-banner';
  errorBanner.setAttribute('role', 'status');
  errorBanner.textContent = errorMessage ?? '';
  container.append(errorBanner);

  // Mão de cartas + botão Fim do turno
  const handSection = document.createElement('section');
  handSection.className = 'hand-section';
  handSection.setAttribute('aria-label', 'Mão');

  const handHeader = document.createElement('div');
  handHeader.className = 'hand-header';

  const handTitle = document.createElement('span');
  handTitle.className = 'hand-title';
  handTitle.textContent = `Mão (${state.hand.length}/${data.config.player.maxHandSize}) · Teclas 1-9 / E`;

  const endTurnBtn = document.createElement('button');
  endTurnBtn.type = 'button';
  endTurnBtn.className = 'end-turn-btn';
  endTurnBtn.textContent = 'Fim do turno';
  endTurnBtn.disabled = !isOngoing;
  endTurnBtn.addEventListener('click', handlers.onEndTurn);

  handHeader.append(handTitle, endTurnBtn);

  const handCards = document.createElement('div');
  handCards.className = 'hand-cards';

  state.hand.forEach((cardInstance, idx) => {
    const cardDef = data.cardsById.get(cardInstance.cardId);
    if (!cardDef) {
      return;
    }

    const cardBtn = document.createElement('button');
    cardBtn.type = 'button';
    cardBtn.className = 'hand-card';
    cardBtn.dataset.uid = cardInstance.uid;
    cardBtn.dataset.cardId = cardInstance.cardId;

    const canAfford = state.player.energy >= cardDef.cost;
    if (!canAfford || !isOngoing) {
      cardBtn.classList.add('is-unplayable');
    }
    if (!isOngoing) {
      cardBtn.disabled = true;
    }

    const top = document.createElement('div');
    top.className = 'card-top';

    const cost = document.createElement('span');
    cost.className = 'card-cost';
    cost.textContent = String(cardDef.cost);

    const hotkey = document.createElement('span');
    hotkey.className = 'card-hotkey';
    hotkey.textContent = idx < 9 ? `[${idx + 1}]` : '';

    top.append(cost, hotkey);

    const name = document.createElement('div');
    name.className = 'card-name';
    name.textContent = cardDef.name;

    const type = document.createElement('div');
    type.className = 'card-type';
    type.textContent = formatCardType(cardDef.type);

    const desc = document.createElement('p');
    desc.className = 'card-desc';
    desc.textContent = cardDef.description;

    cardBtn.append(top, name, type, desc);
    cardBtn.addEventListener('click', () => handlers.onPlayCard(cardInstance.uid));

    handCards.append(cardBtn);
  });

  handSection.append(handHeader, handCards);
  container.append(handSection);

  // Log de eventos (últimas 8 linhas)
  const logPanel = document.createElement('section');
  logPanel.className = 'log-panel';
  logPanel.setAttribute('aria-label', 'Registro de combate');

  const logTitle = document.createElement('h2');
  logTitle.className = 'log-title';
  logTitle.textContent = 'Registro';

  const logList = document.createElement('ul');
  logList.className = 'log-list';
  for (const line of logLines) {
    const li = document.createElement('li');
    li.textContent = line;
    logList.append(li);
  }

  logPanel.append(logTitle, logList);
  container.append(logPanel);

  // Painel de fim de combate
  if (!isOngoing) {
    const overlay = document.createElement('div');
    overlay.className = 'outcome-overlay';

    const dialog = document.createElement('div');
    dialog.className = 'outcome-dialog';
    dialog.setAttribute('role', 'dialog');

    const title = document.createElement('h2');
    title.className = `outcome-title ${state.outcome === 'victory' ? 'is-victory' : 'is-defeat'}`;
    title.textContent =
      state.outcome === 'victory' ? `Vitória! +${state.goldReward} de ouro` : 'Derrota';

    const seedInfo = document.createElement('p');
    seedInfo.className = 'outcome-seed';
    seedInfo.textContent = `seed: ${seed}`;

    const restartBtn = document.createElement('button');
    restartBtn.type = 'button';
    restartBtn.className = 'restart-btn';
    restartBtn.textContent = vm.finishButtonLabel ?? 'Jogar novamente';
    restartBtn.addEventListener('click', handlers.onRestart);

    dialog.append(title, seedInfo, restartBtn);
    overlay.append(dialog);
    container.append(overlay);
  }

  root.replaceChildren(container);
}
