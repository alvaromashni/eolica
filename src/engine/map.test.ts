import { describe, expect, it } from 'vitest';
import { availableNodes, generateDungeonMap, moveTo } from './map';
import type { Dungeon } from './types';

const TEST_DUNGEON: Dungeon = {
  id: 'cripta_teste',
  name: 'Cripta Teste',
  floors: { min: 6, max: 8 },
  nodesPerFloor: { min: 2, max: 3 },
  nodeWeights: { combat: 5, elite: 2, chest: 2, event: 2, campfire: 1 },
  encounters: {
    combat: [['esqueleto']],
    elite: [['cavaleiro_ossudo']],
    boss: ['rei_ossudo'],
  },
  drops: {
    combat: { chance: 0.4, rarities: ['common', 'uncommon'] },
    elite: { chance: 1.0, rarities: ['uncommon', 'rare'] },
    chest: { chance: 1.0, rarities: ['common', 'uncommon', 'rare'] },
    boss: { itemId: 'coroa_do_rei_ossudo' },
  },
  chestGold: { min: 30, max: 50 },
  campfireHealPercent: 0.3,
  cardRewardCount: 3,
  unlock: null,
};

describe('geração e navegação do mapa da dungeon', () => {
  it('é determinístico: a mesma seed gera exatamente o mesmo mapa', () => {
    const a = generateDungeonMap(12345, TEST_DUNGEON);
    const b = generateDungeonMap(12345, TEST_DUNGEON);
    expect(a).toEqual(b);
  });

  it('respeita limites de andares, nós por andar, conexões sem cruzamento e todo nó leva ao chefe', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const map = generateDungeonMap(seed, TEST_DUNGEON);
      expect(map.floorCount).toBeGreaterThanOrEqual(TEST_DUNGEON.floors.min);
      expect(map.floorCount).toBeLessThanOrEqual(TEST_DUNGEON.floors.max);

      const byId = new Map(map.nodes.map((n) => [n.id, n]));
      const bossNodes = map.nodes.filter((n) => n.floor === map.floorCount);
      expect(bossNodes).toHaveLength(1);
      const boss = bossNodes[0]!;
      expect(boss.type).toBe('boss');
      expect(boss.nextIds).toHaveLength(0);

      // Verifica nós por andar e incoming/outgoing.
      const incoming = new Map<string, number>();
      for (let floor = 0; floor < map.floorCount; floor += 1) {
        const row = map.nodes
          .filter((n) => n.floor === floor)
          .sort((x, y) => x.column - y.column);
        expect(row.length).toBeGreaterThanOrEqual(TEST_DUNGEON.nodesPerFloor.min);
        expect(row.length).toBeLessThanOrEqual(TEST_DUNGEON.nodesPerFloor.max);

        let maxPrevCol = -1;
        for (const node of row) {
          expect(node.nextIds.length).toBeGreaterThanOrEqual(1);
          expect(node.nextIds.length).toBeLessThanOrEqual(2);

          const targetCols = node.nextIds.map((id) => {
            const target = byId.get(id)!;
            expect(target.floor).toBe(floor + 1);
            incoming.set(id, (incoming.get(id) ?? 0) + 1);
            return target.column;
          });

          // Sem cruzamento: o menor destino desta coluna >= maior destino da coluna anterior.
          const minCol = Math.min(...targetCols);
          expect(minCol).toBeGreaterThanOrEqual(maxPrevCol);
          maxPrevCol = Math.max(...targetCols);
        }
      }

      // Todo nó (exceto andar 0) tem pelo menos uma entrada.
      for (const node of map.nodes) {
        if (node.floor > 0) {
          expect(incoming.get(node.id) ?? 0).toBeGreaterThanOrEqual(1);
        }
      }

      // Todo nó alcançável leva ao chefe.
      const canReachBoss = (id: string): boolean => {
        if (id === boss.id) return true;
        const node = byId.get(id)!;
        return node.nextIds.some((nextId) => canReachBoss(nextId));
      };
      for (const node of map.nodes) {
        expect(canReachBoss(node.id)).toBe(true);
      }
    }
  });

  it('respeita regras de tipo: andar 0 combate, fogueira antes do chefe, sem elite cedo e no máximo um baú por andar', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const map = generateDungeonMap(seed, TEST_DUNGEON);

      const floor0 = map.nodes.filter((n) => n.floor === 0);
      expect(floor0.every((n) => n.type === 'combat')).toBe(true);

      const preBoss = map.nodes.filter((n) => n.floor === map.floorCount - 1);
      expect(preBoss.every((n) => n.type === 'campfire')).toBe(true);

      const earlyFloors = map.nodes.filter((n) => n.floor <= 1);
      expect(earlyFloors.some((n) => n.type === 'elite')).toBe(false);

      for (let floor = 0; floor < map.floorCount; floor += 1) {
        const chests = map.nodes.filter((n) => n.floor === floor && n.type === 'chest');
        expect(chests.length).toBeLessThanOrEqual(1);
      }
    }
  });

  it('availableNodes e moveTo permitem avançar só para nós conectados e falham para nó inválido', () => {
    const map = generateDungeonMap(7, TEST_DUNGEON);
    const startChoices = availableNodes(map, null);
    expect(startChoices.length).toBeGreaterThanOrEqual(2);
    expect(startChoices.every((n) => n.floor === 0)).toBe(true);

    // Tentar pular direto para o chefe falha.
    const boss = map.nodes.find((n) => n.type === 'boss')!;
    const invalid = moveTo(map, boss.id);
    expect(invalid).toEqual({ ok: false, map, reason: 'node_not_available' });

    // Avançar para o primeiro nó do andar 0 funciona sem mutar o mapa original.
    const first = startChoices[0]!;
    const moved = moveTo(map, first.id);
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;

    expect(map.currentNodeId).toBeNull();
    expect(moved.map.currentNodeId).toBe(first.id);
    expect(moved.node.visited).toBe(true);

    // Próximos disponíveis são apenas os nextIds do nó atual.
    const nextChoices = availableNodes(moved.map, moved.map.currentNodeId);
    expect(nextChoices.map((n) => n.id).sort()).toEqual([...first.nextIds].sort());
  });
});
