import type { Card, EffectKind } from '../../engine/types';
import { formatCardType } from '../format';
import { cardArt } from './cardArt';

export interface RenderMenuCardOptions {
  count?: number;
  upgradedCard?: Card | null;
  footerHtml?: string;
  extraAttrs?: string;
}

const EFFECT_DIFF_LABELS: Record<EffectKind, string> = {
  damage: 'Dano',
  block: 'Bloqueio',
  draw: 'Compra',
  cleanse: 'Purificar',
  poison: 'Veneno',
  burn: 'Queimadura',
  weak: 'Fraqueza',
  strength: 'Força',
};

const TYPE_CLASS: Record<Card['type'], string> = {
  attack: 't-atk',
  defense: 't-def',
  skill: 't-skl',
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function highlightNumbers(text: string): string {
  return escapeHtml(text).replace(/\d+/g, '<b>$&</b>');
}

/** Retorna a descrição legível dos efeitos da carta (usa description ou sintetiza a partir de effects). */
export function describeCardEffects(card: Card): string {
  const explicit = card.description.trim();
  if (explicit.length > 0) {
    return explicit;
  }

  const allEnemiesSuffix = card.target === 'all_enemies' ? ' a todos os inimigos' : '';
  const parts: string[] = [];

  for (const effect of card.effects) {
    switch (effect.kind) {
      case 'damage':
        parts.push(`Causa ${effect.value} de dano${allEnemiesSuffix}`);
        break;
      case 'block':
        parts.push(`Ganha ${effect.value} de bloqueio`);
        break;
      case 'draw':
        parts.push(`Compra ${effect.value} ${effect.value === 1 ? 'carta' : 'cartas'}`);
        break;
      case 'cleanse':
        parts.push('Remove Queimadura e Veneno');
        break;
      case 'strength':
        parts.push(`Ganha ${effect.value} de Força`);
        break;
      case 'poison':
        parts.push(`Aplica ${effect.value} de Veneno${allEnemiesSuffix}`);
        break;
      case 'burn':
        parts.push(`Aplica ${effect.value} de Queimadura${allEnemiesSuffix}`);
        break;
      case 'weak':
        parts.push(`Aplica ${effect.value} de Fraqueza${allEnemiesSuffix}`);
        break;
    }
  }

  return parts.length > 0 ? `${parts.join(', ')}.` : '';
}

function sumEffectsByKind(card: Card): Map<EffectKind, number> {
  const totals = new Map<EffectKind, number>();
  for (const effect of card.effects) {
    totals.set(effect.kind, (totals.get(effect.kind) ?? 0) + effect.value);
  }
  return totals;
}

/** Compara uma carta base com sua versão melhorada (+) e retorna deltas curtos e claros. */
export function describeCardUpgradeDiff(baseCard: Card, upgradedCard: Card): string[] {
  const diffs: string[] = [];

  if (upgradedCard.cost !== baseCard.cost) {
    diffs.push(`Custo ${baseCard.cost} → ${upgradedCard.cost}`);
  }

  const baseTotals = sumEffectsByKind(baseCard);
  const upgradedTotals = sumEffectsByKind(upgradedCard);

  for (const [kind, upgradedValue] of upgradedTotals.entries()) {
    const label = EFFECT_DIFF_LABELS[kind];
    const baseValue = baseTotals.get(kind);
    if (baseValue === undefined) {
      diffs.push(kind === 'cleanse' ? `+${label}` : `+${label} ${upgradedValue}`);
    } else if (upgradedValue !== baseValue) {
      diffs.push(`${label} ${baseValue} → ${upgradedValue}`);
    }
  }

  if (diffs.length === 0) {
    const upgradedDesc = describeCardEffects(upgradedCard);
    if (upgradedDesc && upgradedDesc !== describeCardEffects(baseCard)) {
      diffs.push(upgradedDesc);
    }
  }

  return diffs;
}

/** Renderiza a carta visual v2 para menus (Cidade e Fogueira). */
export function renderMenuCard(card: Card, options: RenderMenuCardOptions = {}): string {
  const upgraded = card.upgraded === true || card.id.endsWith('+');
  const count = options.count ?? 1;
  const typeLabel = formatCardType(card.type);
  const effectText = describeCardEffects(card);
  const extraAttrs = options.extraAttrs?.trim() ? ` ${options.extraAttrs.trim()}` : '';

  const countBadge =
    count > 1
      ? `<span class="menu-card-count" data-role="card-count" aria-label="${count} cópias">×${count}</span>`
      : '';

  let upgradePreviewHtml = '';
  if (options.upgradedCard) {
    const diffs = describeCardUpgradeDiff(card, options.upgradedCard);
    if (diffs.length > 0) {
      const items = diffs.map((diff) => `<li>${escapeHtml(diff)}</li>`).join('');
      upgradePreviewHtml =
        `<div class="menu-card-upgrade" data-role="upgrade-preview">` +
        `<span class="menu-card-upgrade-label">Antes → Depois</span>` +
        `<ul class="menu-card-upgrade-diffs">${items}</ul>` +
        `</div>`;
    }
  }

  const footerHtml = options.footerHtml
    ? `<div class="menu-card-footer">${options.footerHtml}</div>`
    : '';

  return (
    `<article class="menu-card ${TYPE_CLASS[card.type]} r-${card.rarity}" ` +
    `data-card-id="${escapeHtml(card.id)}" ` +
    `data-card-type="${card.type}" ` +
    `data-rarity="${card.rarity}" ` +
    `data-upgraded="${String(upgraded)}"${extraAttrs}>` +
    `<header class="menu-card-head">` +
    `<span class="menu-card-cost" aria-label="Custo ${card.cost} de energia" title="Custo ${card.cost} de energia">${card.cost}</span>` +
    `<h4 class="menu-card-title">${escapeHtml(card.name)}</h4>` +
    countBadge +
    `</header>` +
    `<div class="menu-card-art">` +
    `<svg viewBox="0 0 100 70" class="ink" aria-hidden="true">${cardArt(card.id, card.type)}</svg>` +
    `<span class="menu-card-type">${escapeHtml(typeLabel)}</span>` +
    `</div>` +
    `<p class="menu-card-desc">${highlightNumbers(effectText)}</p>` +
    upgradePreviewHtml +
    footerHtml +
    `</article>`
  );
}
