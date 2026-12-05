// Tela de combate no estilo "Cripta em nanquim" (docs/ARTE.md).
// Só desenha: recebe o estado e chama os handlers. Nenhuma regra de jogo aqui.
// data-uid em inimigos e cartas fica estável para a T14 animar.

import { previewEnemyAttack } from '../../engine/combat';
import type { CombatState, StatusMap } from '../../engine/combat';
import type { Card, GameData, StatusKind } from '../../engine/types';
import { cardArt } from '../art/cardArt';
import { ensureArtDefs, intentIcon, STATUS_ICON } from '../art/icons';
import { getDungeonScene, LANTERN } from '../art/scene';
import { enemySprite, PLAYER_SPRITE } from '../art/sprites';
import type { Sprite } from '../art/sprites';
import { svgEl, useEl } from '../art/svg';
import { describeIntent, describeStatus, formatCardType, formatIntent } from '../format';
import './combat.css';

export interface CombatViewModel {
  state: CombatState;
  data: GameData;
  selectedEnemyIndex: number | null;
  seed: number;
  logLines: readonly string[];
  errorMessage: string | null;
  finishButtonLabel?: string;
  dungeonName?: string;
  dungeonId?: string;
  /** Registro de combate aberto? Fechado por padrão. */
  logOpen?: boolean;
}

export interface CombatRenderHandlers {
  onToggleLog?: (open: boolean) => void;
  onSelectEnemy: (enemyIndex: number) => void;
  onPlayCard: (cardUid: string) => void;
  onEndTurn: () => void;
  onRestart: () => void;
}

const STATUS_ORDER: readonly StatusKind[] = ['strength', 'weak', 'poison', 'burn'];
const TYPE_CLASS: Record<Card['type'], string> = { attack: 't-atk', defense: 't-def', skill: 't-skl' };

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function spriteEl(sprite: Sprite): SVGSVGElement {
  const svg = svgEl(sprite.viewBox, sprite.body, 'sprite ink');
  svg.style.width = `${sprite.width}em`;
  return svg;
}

function createHpBar(hp: number, maxHp: number, block: number): HTMLElement {
  const wrap = el('div', 'hp-bar-wrap');
  if (block > 0) {
    const shield = el('div', 'block-shield');
    shield.title = `Bloqueio ${block}`;
    shield.append(useEl('i-shield', ''), el('em', '', String(block)));
    wrap.append(shield);
    wrap.classList.add('has-block');
  }
  const track = el('div', 'hp-bar-track');
  const fill = el('div', 'hp-bar-fill');
  const pct = maxHp > 0 ? Math.max(0, Math.min(100, (hp / maxHp) * 100)) : 0;
  fill.style.width = `${pct}%`;
  track.append(fill, el('span', 'hp-text', `${hp}/${maxHp}`));
  wrap.append(track);
  return wrap;
}

function createStatusChips(statuses: StatusMap): HTMLElement {
  const row = el('div', 'badges-row');
  for (const status of STATUS_ORDER) {
    const value = statuses[status];
    if (value > 0) {
      const chip = el('span', `badge badge-${status}`);
      const help = describeStatus(status, value);
      chip.dataset.tip = help;
      chip.tabIndex = 0;
      chip.setAttribute('aria-label', help);
      chip.append(useEl(STATUS_ICON[status], ''), document.createTextNode(String(value)));
      row.append(chip);
    }
  }
  return row;
}

/** Texto da carta com os números destacados. */
function cardText(description: string): HTMLElement {
  const span = el('span');
  for (const part of description.split(/(\d+)/)) {
    if (part === '') continue;
    span.append(/^\d+$/.test(part) ? el('b', '', part) : document.createTextNode(part));
  }
  return span;
}

/** Face de carta no estilo nanquim. Reaproveitada na mão, na recompensa e em outras telas. */
export function createCardFace(def: Card, extraClass = ''): HTMLButtonElement {
  ensureArtDefs();
  const btn = el('button', `card-face ${TYPE_CLASS[def.type]} r-${def.rarity} ${extraClass}`.trim());
  btn.type = 'button';
  btn.dataset.cardId = def.id;
  btn.dataset.rarity = def.rarity;
  btn.dataset.upgraded = String(def.upgraded === true);

  const cost = el('div', 'card-cost');
  cost.append(svgEl('0 0 40 46', '<use href="#i-flamecost"/>'), el('b', '', String(def.cost)));

  const name = el('div', 'card-name', def.name);
  const art = el('div', 'card-art');
  art.append(svgEl('0 0 100 70', cardArt(def.id, def.type), 'ink'));
  const type = el('div', 'card-type', formatCardType(def.type));
  const desc = el('div', 'card-desc');
  desc.append(cardText(def.description));

  btn.append(cost, name, art, type, desc, el('i', 'card-gem'));
  if (def.source === 'item') {
    const coin = el('span', 'card-coin', '$');
    coin.title = 'Veio de um item: podia ter sido vendido';
    btn.append(coin);
  }
  btn.setAttribute('aria-label', `${def.name}, custo ${def.cost}. ${def.description}`);
  return btn;
}

function createCard(def: Card, uid: string, idx: number): HTMLButtonElement {
  const btn = createCardFace(def, 'hand-card');
  btn.dataset.uid = uid;
  if (idx < 9) btn.append(el('span', 'card-hotkey', String(idx + 1)));
  return btn;
}

export function renderCombatScreen(
  root: HTMLElement,
  vm: CombatViewModel,
  handlers: CombatRenderHandlers,
): void {
  ensureArtDefs();
  const { state, data, selectedEnemyIndex, seed, logLines, errorMessage } = vm;
  const isOngoing = state.outcome === 'ongoing';

  const container = el('div', 'combat-screen');
  container.dataset.dungeonId = vm.dungeonId ?? 'cripta';
  container.append(svgEl('0 0 1600 900', getDungeonScene(vm.dungeonId ?? 'cripta'), 'scene'));
  container.querySelector('svg.scene')?.setAttribute('preserveAspectRatio', 'xMidYMid slice');

  // Topo: etiquetas de papel
  const topbar = el('header', 'combat-topbar');
  const turnTag = el('div', 'tag tag-floor');
  turnTag.append(el('span', 'tag-pin'), document.createTextNode(`${vm.dungeonName ?? 'Cripta'} · turno ${state.turn}`));
  const hpTag = el('div', 'tag tag-hp');
  hpTag.append(useEl('i-heart'), document.createTextNode(`${state.player.hp}/${state.player.maxHp}`));
  const seedTag = el('span', 'seed-badge', `seed ${seed}`);
  topbar.append(turnTag, hpTag, seedTag);
  container.append(topbar);

  // Inimigos
  const enemiesSection = el('section', 'enemies-section');
  enemiesSection.setAttribute('aria-label', 'Inimigos');
  enemiesSection.style.setProperty('--n', String(state.enemies.length));

  state.enemies.forEach((enemy, index) => {
    const slot = el('div', 'enemy-slot');
    slot.style.setProperty('--i', String(index));
    const isDead = enemy.hp <= 0;

    const intent = el('div', 'enemy-intent');
    if (!isDead) {
      const preview = previewEnemyAttack(state, index, data);
      const label = describeIntent(enemy.nextIntent, preview);
      intent.dataset.tip = label;
      intent.dataset.intentKind = enemy.nextIntent.kind;
      intent.tabIndex = 0;
      intent.setAttribute('aria-label', `${formatIntent(enemy.nextIntent, preview)}. ${label}`);
      intent.classList.add(`intent-${enemy.nextIntent.kind}`);
      intent.append(useEl(intentIcon(enemy.nextIntent), ''));
      const value = enemy.nextIntent.kind === 'attack' ? (preview ?? enemy.nextIntent.value) : enemy.nextIntent.value;
      if (enemy.nextIntent.kind === 'attack' || enemy.nextIntent.kind === 'block' || enemy.nextIntent.kind === 'debuff') {
        intent.append(document.createTextNode(String(value)));
      }
    }

    const btn = el('button', 'enemy-card');
    btn.type = 'button';
    btn.dataset.uid = enemy.uid;
    btn.dataset.enemyIndex = String(index);
    btn.setAttribute('aria-label', `${enemy.name}, ${enemy.hp} de ${enemy.maxHp} de vida`);
    const def = data.enemiesById.get(enemy.enemyId);
    if (def) btn.classList.add(`tier-${def.tier}`);
    if (isDead) {
      btn.classList.add('is-dead');
      btn.disabled = true;
    } else if (selectedEnemyIndex === index) {
      btn.classList.add('is-selected');
      slot.classList.add('is-selected');
    }
    btn.append(el('span', 'target-ring'), spriteEl(enemySprite(enemy.enemyId)));
    if (!isDead) btn.addEventListener('click', () => handlers.onSelectEnemy(index));

    slot.append(
      intent,
      btn,
      createHpBar(enemy.hp, enemy.maxHp, enemy.block),
      el('div', 'enemy-name', enemy.name),
      createStatusChips(enemy.statuses),
    );
    if (isDead) slot.classList.add('is-dead');
    enemiesSection.append(slot);
  });
  container.append(enemiesSection);

  // Jogador
  const playerPanel = el('section', 'player-panel');
  playerPanel.setAttribute('aria-label', 'Jogador');
  playerPanel.append(
    spriteEl(PLAYER_SPRITE),
    createHpBar(state.player.hp, state.player.maxHp, state.player.block),
    createStatusChips(state.player.statuses),
  );
  container.append(playerPanel);

  // Lanterna de energia
  const energy = el('div', 'energy-badge');
  const energyMax = data.config.player.energyPerTurn;
  energy.setAttribute('aria-label', `Energia ${state.player.energy} de ${energyMax}`);
  energy.title = 'Energia';
  if (state.player.energy === 0) energy.classList.add('is-empty');
  energy.append(svgEl('0 0 100 116', LANTERN), el('b', '', `${state.player.energy}/${energyMax}`));
  container.append(energy);

  // Pilhas
  const drawPile = el('div', 'pile pile-draw');
  drawPile.title = `Compra: ${state.drawPile.length}`;
  drawPile.append(el('i'), el('i'), el('i'), el('b', '', String(state.drawPile.length)));
  const discardPile = el('div', 'pile pile-discard');
  discardPile.title = `Descarte: ${state.discardPile.length}`;
  discardPile.append(el('i'), el('i'), el('i'), el('b', '', String(state.discardPile.length)));
  container.append(drawPile, discardPile);

  // Mensagem de erro curta
  const errorBanner = el('div', 'error-banner', errorMessage ?? '');
  errorBanner.setAttribute('role', 'status');
  errorBanner.hidden = !errorMessage;
  container.append(errorBanner);

  // Fim do turno
  const endTurnBtn = el('button', 'end-turn-btn', 'Fim do turno');
  endTurnBtn.type = 'button';
  endTurnBtn.title = 'Fim do turno (E)';
  endTurnBtn.disabled = !isOngoing;
  endTurnBtn.addEventListener('click', handlers.onEndTurn);
  container.append(endTurnBtn);

  // Mão em leque
  const handSection = el('section', 'hand-section');
  handSection.setAttribute('aria-label', `Mão, ${state.hand.length} cartas`);
  const handCards = el('div', 'hand-cards');
  const n = state.hand.length;
  const spacing = Math.min(7, 42 / Math.max(n, 1));
  state.hand.forEach((cardInstance, idx) => {
    const def = data.cardsById.get(cardInstance.cardId);
    if (!def) return;
    const card = createCard(def, cardInstance.uid, idx);
    const o = idx - (n - 1) / 2;
    card.style.setProperty('--x', `${o * spacing}em`);
    card.style.setProperty('--rot', `${o * (n > 6 ? 3 : 5)}deg`);
    card.style.setProperty('--y', `${Math.abs(o) * Math.abs(o) * 0.25}em`);
    card.style.zIndex = String(idx + 1);
    if (state.player.energy < def.cost || !isOngoing) card.classList.add('is-unplayable');
    if (!isOngoing) card.disabled = true;
    card.addEventListener('click', () => handlers.onPlayCard(cardInstance.uid));
    handCards.append(card);
  });
  handSection.append(handCards);
  container.append(handSection);

  // Registro (últimas linhas)
  const logPanel = el('details', 'log-panel');
  logPanel.dataset.role = 'combat-log';
  logPanel.open = vm.logOpen === true;
  logPanel.addEventListener('toggle', () => handlers.onToggleLog?.(logPanel.open));
  const logSummary = el('summary', 'log-title', 'Registro');
  logSummary.setAttribute('aria-label', 'Registro de combate');
  logPanel.append(logSummary);
  const logList = el('ul', 'log-list');
  for (const line of logLines.slice(-6)) logList.append(el('li', '', line));
  if (logLines.length === 0) logList.append(el('li', '', 'Nada aconteceu ainda.'));
  logPanel.append(logList);
  container.append(logPanel);

  // Fim de combate
  if (!isOngoing) {
    const overlay = el('div', 'outcome-overlay');
    const dialog = el('div', 'outcome-dialog');
    dialog.setAttribute('role', 'dialog');
    const won = state.outcome === 'victory';
    const title = el('h2', `outcome-title ${won ? 'is-victory' : 'is-defeat'}`, won ? 'Vitória!' : 'Derrota');
    dialog.append(title);
    if (won) {
      const gold = el('p', 'outcome-gold');
      gold.append(useEl('i-coin'), document.createTextNode(`+${state.goldReward} de ouro`));
      dialog.append(gold);
    } else {
      dialog.append(useEl('i-skull', 'outcome-skull'));
    }
    const restartBtn = el('button', 'restart-btn', vm.finishButtonLabel ?? 'Jogar novamente');
    restartBtn.type = 'button';
    restartBtn.addEventListener('click', handlers.onRestart);
    dialog.append(restartBtn, el('p', 'outcome-seed', `seed ${seed}`));
    overlay.append(dialog);
    container.append(overlay);
  }

  root.replaceChildren(container);
}
