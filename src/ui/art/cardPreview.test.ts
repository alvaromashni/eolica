import { describe, expect, it } from 'vitest';
import { gameData } from '../../data';
import { getUpgradedCardId } from '../../engine/cards';
import type { Card } from '../../engine/types';
import {
  describeCardEffects,
  describeCardUpgradeDiff,
  renderMenuCard,
} from './cardPreview';

function requireCard(id: string): Card {
  const card = gameData.cardsById.get(id);
  if (!card) {
    throw new Error(`Carta não encontrada nos dados: ${id}`);
  }
  return card;
}

describe('cardPreview (U01 — carta visual em menus)', () => {
  it('describeCardEffects retorna descrição explícita ou sintetiza a partir de effects', () => {
    const golpe = requireCard('golpe');
    expect(describeCardEffects(golpe)).toBe('Causa 6 de dano.');

    const synthetic: Card = {
      id: 'teste_sintetico',
      name: 'Teste',
      type: 'attack',
      cost: 1,
      rarity: 'common',
      target: 'all_enemies',
      effects: [
        { kind: 'damage', value: 5 },
        { kind: 'burn', value: 2 },
      ],
      source: 'shop',
      description: '',
    };
    expect(describeCardEffects(synthetic)).toBe(
      'Causa 5 de dano a todos os inimigos, Aplica 2 de Queimadura a todos os inimigos.',
    );
  });

  it('describeCardUpgradeDiff calcula deltas exatos para golpe, defesa, foco e redução de custo', () => {
    const golpe = requireCard('golpe');
    const golpePlus = requireCard(getUpgradedCardId('golpe'));
    expect(describeCardUpgradeDiff(golpe, golpePlus)).toEqual(['Dano 6 → 9']);

    const defesa = requireCard('defesa');
    const defesaPlus = requireCard(getUpgradedCardId('defesa'));
    expect(describeCardUpgradeDiff(defesa, defesaPlus)).toEqual(['Bloqueio 5 → 8']);

    const foco = requireCard('foco');
    const focoPlus = requireCard(getUpgradedCardId('foco'));
    expect(describeCardUpgradeDiff(foco, focoPlus)).toEqual(['Compra 2 → 3']);

    const grito = requireCard('grito_de_guerra');
    const gritoPlus = requireCard(getUpgradedCardId('grito_de_guerra'));
    expect(describeCardUpgradeDiff(grito, gritoPlus)).toEqual(['Custo 1 → 0']);

    const espada = requireCard('espada_flamejante');
    const espadaPlus = requireCard(getUpgradedCardId('espada_flamejante'));
    expect(describeCardUpgradeDiff(espada, espadaPlus)).toEqual([
      'Dano 12 → 15',
      'Queimadura 3 → 4',
    ]);
  });

  it('renderMenuCard inclui SVG v2, custo, tipo traduzido, badge ×N e preview de melhoria', () => {
    const golpe = requireCard('golpe');
    const golpePlus = requireCard(getUpgradedCardId('golpe'));

    const html = renderMenuCard(golpe, {
      count: 4,
      upgradedCard: golpePlus,
      footerHtml: '<button type="button">Melhorar · 60 ouro</button>',
    });

    expect(html).toContain('<svg viewBox="0 0 100 70"');
    expect(html).toContain('class="menu-card-cost"');
    expect(html).toContain('>1<');
    expect(html).toContain('Golpe');
    expect(html).toContain('Ataque');
    expect(html).toContain('×4');
    expect(html).toContain('data-role="upgrade-preview"');
    expect(html).toContain('Antes → Depois');
    expect(html).toContain('Dano 6 → 9');
    expect(html).toContain('Melhorar · 60 ouro');
  });

  it('renderMenuCard omite badge ×N quando count <= 1 e marca carta melhorada com data-upgraded="true"', () => {
    const defesaPlus = requireCard(getUpgradedCardId('defesa'));
    const html = renderMenuCard(defesaPlus, { count: 1 });

    expect(html).toContain('data-upgraded="true"');
    expect(html).toContain('Defesa+');
    expect(html).toContain('Defesa');
    expect(html).not.toContain('data-role="card-count"');
    expect(html).not.toContain('data-role="upgrade-preview"');
  });
});
