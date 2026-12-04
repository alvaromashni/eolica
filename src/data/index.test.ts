import { describe, expect, it } from 'vitest';
import {
  audioConfig,
  cards,
  cardsById,
  city,
  config,
  controlsConfig,
  customers,
  dungeons,
  dungeonsById,
  enemies,
  enemiesById,
  events,
  gameData,
  items,
  itemsById,
  modelsManifest,
  npcsConfig,
  shop,
  saveConfig,
  staffConfig,
  validateAudioConfig,
  validateDungeonUnlocks,
  validateModelsManifest,
  validateStaffConfig,
  worldConfig,
} from './index';
import { isCardUpgraded } from '../engine/cards';
import { validateDoorsConfig } from '../engine/doors';
import { isPositionValid, validateControlsConfig, validateWorldConfig } from '../engine/firstPerson';
import { generateDungeonMap } from '../engine/map';
import { enterNode, startRun } from '../engine/run';
import { validateShopData } from '../engine/shop';
import { validateShop3dWorldConfig } from '../engine/shop3d';
import { validateCityData } from '../engine/city';
import { validateNpcsConfig, validateWorldNpcRoutes } from '../engine/townNpcs';

describe('integridade dos dados JSON', () => {
  it('carrega os lotes iniciais de dados', () => {
    expect(cards.length).toBeGreaterThan(0);
    expect(enemies.length).toBeGreaterThan(0);
    expect(items.length).toBeGreaterThan(0);
    expect(dungeons.length).toBeGreaterThan(0);
    expect(events.length).toBeGreaterThan(0);
    expect(customers.length).toBe(4);
    expect(shop.events.length).toBeGreaterThan(0);
    expect(city.blacksmith.offers.length).toBeGreaterThan(0);
    expect(city.mageTower.offers.length).toBeGreaterThan(0);
    expect(saveConfig.key.length).toBeGreaterThan(0);
    expect(Number.isInteger(saveConfig.version)).toBe(true);
    expect(config.startingDeck.length).toBeGreaterThan(0);
  });

  it('todo cardId de item existe em cards.json', () => {
    for (const item of items) {
      if (item.cardId !== null) {
        expect(
          cardsById.has(item.cardId),
          `Item "${item.id}" referencia cardId inexistente "${item.cardId}"`,
        ).toBe(true);
      }
    }
  });

  it('todo id do startingDeck existe em cards.json', () => {
    for (const cardId of config.startingDeck) {
      expect(
        cardsById.has(cardId),
        `startingDeck referencia carta inexistente "${cardId}"`,
      ).toBe(true);
    }
  });

  it('todo id de inimigo citado em dungeons.json existe em enemies.json', () => {
    for (const dungeon of dungeons) {
      for (const group of [...dungeon.encounters.combat, ...dungeon.encounters.elite]) {
        for (const enemyId of group) {
          expect(
            enemiesById.has(enemyId),
            `Dungeon "${dungeon.id}" referencia inimigo inexistente "${enemyId}"`,
          ).toBe(true);
        }
      }
      for (const bossId of dungeon.encounters.boss) {
        expect(
          enemiesById.has(bossId),
          `Dungeon "${dungeon.id}" referencia chefe inexistente "${bossId}"`,
        ).toBe(true);
      }
    }
  });

  it('todo id de carta citado em events.json existe em cards.json', () => {
    for (const ev of events) {
      for (const option of ev.options) {
        for (const effect of option.effects) {
          if (effect.kind === 'addCard') {
            expect(
              cardsById.has(effect.cardId),
              `Evento "${ev.id}" referencia carta inexistente "${effect.cardId}"`,
            ).toBe(true);
          }
        }
      }
    }
  });

  it('valida referências e regras dos dados da cidade', () => {
    validateCityData({
      config,
      cardsById,
      enemiesById,
      itemsById,
      dungeonsById,
      events,
      city,
    });
    validateShopData({ itemsById, customers, shop });
  });

  it('aplica os quatro ajustes provisórios de balanceamento no JSON', () => {
    expect(enemiesById.get('rei_ossudo')?.hp).toBe(120);
    expect(enemiesById.get('cavaleiro_ossudo')?.hp).toBe(60);
    expect(dungeonsById.get('cripta')?.campfireHealPercent).toBe(0.25);
    expect(customers.find((customer) => customer.id === 'aventureiro')?.haggleInSatisfiedBand).toEqual({ discount: 0.1 });
  });

  it('todo itemId de drop existe e toda raridade de drop tem pelo menos um item na dungeon', () => {
    for (const dungeon of dungeons) {
      expect(
        itemsById.has(dungeon.drops.boss.itemId),
        `Dungeon "${dungeon.id}" referencia boss itemId inexistente "${dungeon.drops.boss.itemId}"`,
      ).toBe(true);

      const pools = [dungeon.drops.combat, dungeon.drops.elite, dungeon.drops.chest];
      for (const pool of pools) {
        for (const rarity of pool.rarities) {
          const matching = items.filter(
            (item) => item.dungeon === dungeon.id && item.rarity === rarity,
          );
          expect(
            matching.length,
            `Dungeon "${dungeon.id}" não tem item de raridade "${rarity}" para drop`,
          ).toBeGreaterThan(0);
        }
      }
    }
  });

  it('todo item do lote da T06 pertence a uma dungeon', () => {
    for (const item of items) {
      expect(item.dungeon.length, `Item "${item.id}" sem dungeon`).toBeGreaterThan(0);
      expect(
        dungeonsById.has(item.dungeon),
        `Item "${item.id}" referencia dungeon inexistente "${item.dungeon}"`,
      ).toBe(true);
    }
  });

  it('não existem IDs duplicados em cards, enemies, items, dungeons ou events', () => {
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
    expect(new Set(enemies.map((e) => e.id)).size).toBe(enemies.length);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    expect(new Set(dungeons.map((d) => d.id)).size).toBe(dungeons.length);
    expect(new Set(events.map((e) => e.id)).size).toBe(events.length);
    expect(new Set(customers.map((c) => c.id)).size).toBe(customers.length);
    expect(new Set(shop.events.map((e) => e.id)).size).toBe(shop.events.length);
  });

  it('valida clientes, filtros, tags, conjuntos e números da economia da loja', () => {
    expect(() => validateShopData({ itemsById, customers, shop })).not.toThrow();
  });

  it('gera cartas + para cartas melhoráveis, nunca coloca + no startingDeck nem nas ofertas e valida unlock.dungeonId', () => {
    expect(cardsById.get('golpe+')?.upgraded).toBe(true);
    expect(cardsById.get('golpe+')?.baseId).toBe('golpe');
    expect(cardsById.has('decreto_real+')).toBe(false);
    expect(cardsById.has('bencao_da_raiz+')).toBe(false);

    for (const id of config.startingDeck) {
      expect(isCardUpgraded(cardsById.get(id)!)).toBe(false);
    }
    for (const offer of [...city.blacksmith.offers, ...city.mageTower.offers]) {
      expect(isCardUpgraded(cardsById.get(offer.cardId)!)).toBe(false);
    }

    for (const ev of events) {
      expect(dungeonsById.has(ev.dungeon), `Evento "${ev.id}" referencia dungeon inexistente`).toBe(true);
    }

    expect(() => validateDungeonUnlocks(dungeons, dungeonsById)).not.toThrow();
    const invalid = [
      { ...dungeons[0]!, id: 'quebrada', unlock: { kind: 'bossDefeated' as const, dungeonId: 'fantasma' } },
    ];
    expect(() => validateDungeonUnlocks(invalid, dungeonsById)).toThrow(/dungeon inexistente/);
  });

  it('Floresta Viva é determinística por seed e filtra drops e eventos só dela', () => {
    const floresta = dungeonsById.get('floresta_viva')!;
    expect(floresta).toBeDefined();
    expect(generateDungeonMap(123, floresta)).toEqual(generateDungeonMap(123, floresta));

    const runA = startRun(55, 'floresta_viva', gameData);
    const runB = startRun(55, 'floresta_viva', gameData);
    expect(runA).toEqual(runB);

    // Verifica que baús e eventos sorteados na Floresta Viva pertencem somente à Floresta Viva.
    const chestNode = runA.map.nodes.find((n) => n.type === 'chest');
    if (chestNode) {
      const prepared = {
        ...runA,
        map: { ...runA.map, currentNodeId: null, nodes: runA.map.nodes.map((n) => n.id === chestNode.id ? { ...n, floor: 0 } : n) },
      };
      const entered = enterNode(prepared, chestNode.id, gameData);
      if (entered.ok && entered.state.pending?.kind === 'chest' && entered.state.pending.itemId) {
        expect(itemsById.get(entered.state.pending.itemId)?.dungeon).toBe('floresta_viva');
      }
    }

    const eventNode = runA.map.nodes.find((n) => n.type === 'event');
    if (eventNode) {
      const prepared = {
        ...runA,
        map: { ...runA.map, currentNodeId: null, nodes: runA.map.nodes.map((n) => n.id === eventNode.id ? { ...n, floor: 0 } : n) },
      };
      const entered = enterNode(prepared, eventNode.id, gameData);
      if (entered.ok && entered.state.pending?.kind === 'event') {
        const ev = events.find((e) => e.id === entered.state.pending?.kind && false)
          ?? events.find((e) => e.id === (entered.state.pending as { eventId: string }).eventId);
        expect(ev?.dungeon).toBe('floresta_viva');
      }
    }
  });

  it('valida controls.json, world.json e npcs.json (prédios, portas, rotas e spawn)', () => {
    expect(() => validateControlsConfig(controlsConfig)).not.toThrow();
    expect(() => validateWorldConfig(worldConfig, controlsConfig)).not.toThrow();
    expect(() => validateDoorsConfig(worldConfig)).not.toThrow();
    expect(() => validateNpcsConfig(npcsConfig)).not.toThrow();
    expect(() => validateWorldNpcRoutes(worldConfig, npcsConfig)).not.toThrow();
    expect(() => validateShop3dWorldConfig(worldConfig, controlsConfig, npcsConfig)).not.toThrow();
    expect(worldConfig.shelfSlots).toHaveLength(9);
    expect(worldConfig.shopSlotOrder).toHaveLength(9);
    expect(worldConfig.shopSpawn).toBeDefined();
    expect(worldConfig.shopPoints).toBeDefined();
    const ids = worldConfig.interactables.map((item) => item.id);
    expect(ids).toEqual(expect.arrayContaining(['balcao', '1', '2', '3', 'estoque', 'loja_porta']));
    const buildingMenus = (worldConfig.buildings ?? []).map((b) => b.menu);
    expect(buildingMenus).toEqual(
      expect.arrayContaining(['blacksmith', 'mage_tower', 'upgrades', 'gate']),
    );
    expect((worldConfig.doors ?? []).map((d) => d.id)).toContain('loja_porta');
    expect((worldConfig.npcRoutes ?? []).length).toBeGreaterThanOrEqual(3);
    expect(config.world3d?.enabled).toBe(false);

    // Parâmetros de fluidez da U02 em controls.json e npcs.json.
    expect(controlsConfig.cameraSmoothing).toBeGreaterThan(0);
    expect(controlsConfig.headBobAmplitude).toBeGreaterThanOrEqual(0);
    expect(controlsConfig.headBobFrequency).toBeGreaterThan(0);
    expect(npcsConfig.acceleration).toBeGreaterThan(0);
    expect(npcsConfig.turnSpeed).toBeGreaterThan(0);
    expect(npcsConfig.cornerRadius).toBeGreaterThanOrEqual(0);

    expect(() => validateControlsConfig({ ...controlsConfig, cameraSmoothing: 0 })).toThrow(/cameraSmoothing/);
    expect(() => validateControlsConfig({ ...controlsConfig, headBobAmplitude: -0.1 })).toThrow(/headBobAmplitude/);
    expect(() => validateControlsConfig({ ...controlsConfig, headBobFrequency: 0 })).toThrow(/headBobFrequency/);
    expect(() => validateNpcsConfig({ ...npcsConfig, acceleration: 0 })).toThrow(/acceleration/);
    expect(() => validateNpcsConfig({ ...npcsConfig, turnSpeed: 0 })).toThrow(/turnSpeed/);
    expect(() => validateNpcsConfig({ ...npcsConfig, cornerRadius: -1 })).toThrow(/cornerRadius/);
  });

  it('garante que todo spawn e despawn de NPCs e clientes da loja ocorre fora de calcada_e_avenida (túneis ocultos)', () => {
    const avenue = worldConfig.walkable.find((rect) => rect.id === 'calcada_e_avenida');
    expect(avenue).toBeDefined();
    const isInsideAvenue = (pt: { x: number; z: number }): boolean =>
      pt.x >= avenue!.minX && pt.x <= avenue!.maxX && pt.z >= avenue!.minZ && pt.z <= avenue!.maxZ;

    for (const route of worldConfig.npcRoutes ?? []) {
      const first = route.waypoints[0]!;
      const last = route.waypoints[route.waypoints.length - 1]!;
      expect(
        isInsideAvenue(first),
        `Rota "${route.id}" spawna dentro de calcada_e_avenida: (${first.x}, ${first.z})`,
      ).toBe(false);
      expect(
        isInsideAvenue(last),
        `Rota "${route.id}" desaparece dentro de calcada_e_avenida: (${last.x}, ${last.z})`,
      ).toBe(false);
      expect(
        isPositionValid(first.x, first.z, worldConfig, controlsConfig.playerRadius),
        `Jogador não deve alcançar ponto de spawn da rota "${route.id}"`,
      ).toBe(false);
      expect(
        isPositionValid(last.x, last.z, worldConfig, controlsConfig.playerRadius),
        `Jogador não deve alcançar ponto final da rota "${route.id}"`,
      ).toBe(false);
    }

    const shopPoints = worldConfig.shopPoints!;
    expect(
      isInsideAvenue(shopPoints.spawn),
      `shopPoints.spawn está dentro de calcada_e_avenida: (${shopPoints.spawn.x}, ${shopPoints.spawn.z})`,
    ).toBe(false);
    expect(
      isInsideAvenue(shopPoints.exit),
      `shopPoints.exit está dentro de calcada_e_avenida: (${shopPoints.exit.x}, ${shopPoints.exit.z})`,
    ).toBe(false);
    expect(
      isPositionValid(shopPoints.spawn.x, shopPoints.spawn.z, worldConfig, controlsConfig.playerRadius),
    ).toBe(false);
    expect(
      isPositionValid(shopPoints.exit.x, shopPoints.exit.z, worldConfig, controlsConfig.playerRadius),
    ).toBe(false);
  });

  it('valida models.json e confirma que todo arquivo do manifesto existe em public/models/', async () => {
    expect(() => validateModelsManifest(modelsManifest, customers)).not.toThrow();
    expect(modelsManifest.models).toHaveLength(4);
    const fsName = 'node:fs';
    const fs = (await import(/* @vite-ignore */ fsName)) as { existsSync(path: URL): boolean };
    for (const entry of modelsManifest.models) {
      const fileUrl = new URL(`../../public${entry.path}`, import.meta.url);
      expect(fs.existsSync(fileUrl), `Arquivo ausente no disco: ${fileUrl.pathname}`).toBe(true);
    }
    expect(() =>
      validateModelsManifest(
        { ...modelsManifest, models: [{ ...modelsManifest.models[0]!, path: '/wrong/a.obj' }] },
        customers,
      ),
    ).toThrow(/models\.json inválido/);
  });

  it('cumpre contagens mínimas do MVP (T13), conjuntos com >= 2 itens, eventos por dungeon e cadeia Cripta -> Floresta -> Covil sem ciclo', () => {
    expect(cards.length).toBeGreaterThanOrEqual(24);
    const bosses = enemies.filter((e) => e.tier === 'boss');
    const nonBosses = enemies.filter((e) => e.tier !== 'boss');
    expect(bosses.length).toBe(3);
    expect(nonBosses.length).toBeGreaterThanOrEqual(8);

    expect(items.length).toBeGreaterThanOrEqual(20);
    const convertibles = items.filter((i) => i.cardId !== null);
    expect(convertibles.length).toBeGreaterThanOrEqual(10);

    expect(dungeons.length).toBe(3);
    for (const dungeon of dungeons) {
      const dungeonEvents = events.filter((e) => e.dungeon === dungeon.id);
      expect(dungeonEvents.length, `Dungeon "${dungeon.id}" precisa de >= 1 evento`).toBeGreaterThanOrEqual(1);
    }

    // Todo conjunto (set) tem pelo menos 2 itens.
    const setCounts = new Map<string, number>();
    for (const item of items) {
      if (item.set !== null) {
        setCounts.set(item.set, (setCounts.get(item.set) ?? 0) + 1);
      }
    }
    for (const [setName, count] of setCounts.entries()) {
      expect(count, `Conjunto "${setName}" precisa de >= 2 itens`).toBeGreaterThanOrEqual(2);
    }

    // Cadeia de desbloqueio: cripta (null) -> floresta_viva -> covil_do_dragao, sem ciclo.
    expect(dungeonsById.get('cripta')?.unlock).toBeNull();
    expect(dungeonsById.get('floresta_viva')?.unlock).toEqual({
      kind: 'bossDefeated',
      dungeonId: 'cripta',
    });
    expect(dungeonsById.get('covil_do_dragao')?.unlock).toEqual({
      kind: 'bossDefeated',
      dungeonId: 'floresta_viva',
    });
    expect(config.finalDungeonId).toBe('covil_do_dragao');

    // Sem ciclo na cadeia de unlock.
    for (const dungeon of dungeons) {
      const visited = new Set<string>();
      let cursor: typeof dungeon | undefined = dungeon;
      while (cursor && cursor.unlock !== null) {
        expect(visited.has(cursor.id), `Ciclo de desbloqueio detectado em "${cursor.id}"`).toBe(false);
        visited.add(cursor.id);
        cursor = dungeonsById.get(cursor.unlock.dungeonId);
      }
    }

    // Covil do Dragão é determinístico por seed.
    const covil = dungeonsById.get('covil_do_dragao')!;
    expect(generateDungeonMap(42, covil)).toEqual(generateDungeonMap(42, covil));
    expect(startRun(42, 'covil_do_dragao', gameData)).toEqual(
      startRun(42, 'covil_do_dragao', gameData),
    );
  });

  it('valida audio.json e garante cobertura de todas as ações do GDD 10 e trilhas', () => {
    expect(() => validateAudioConfig(audioConfig)).not.toThrow();

    const requiredEvents = [
      'combat.card_played',
      'combat.damage',
      'combat.block_gained',
      'combat.status_applied.burn',
      'combat.status_applied.poison',
      'combat.status_applied.weak',
      'combat.status_applied.strength',
      'combat.status_cleansed',
      'combat.enemy_died',
      'combat.victory',
      'combat.defeat',
      'shop.item_placed',
      'shop.item_removed',
      'shop.price_changed',
      'shop.sale',
      'shop.reaction.instant_buy',
      'shop.reaction.satisfied',
      'shop.reaction.haggling',
      'shop.reaction.too_expensive',
      'shop.reaction.rejected',
      'shop3d.customerEntered',
      'door.open',
      'door.close',
      'city.purchase',
      'card.upgraded',
      'ui.click',
      'player.step',
    ];
    const sfxIds = new Set(audioConfig.sfx.map((s) => s.id));
    for (const key of requiredEvents) {
      const target = audioConfig.events[key];
      expect(target, `Evento "${key}" ausente em audio.json`).toBeTruthy();
      expect(sfxIds.has(target!), `Evento "${key}" aponta para sfx inexistente "${target}"`).toBe(true);
    }

    expect(audioConfig.music.city.voices.length).toBeGreaterThanOrEqual(2);
    expect(audioConfig.music.dungeon.voices.length).toBeGreaterThanOrEqual(2);

    // Rejeita evento apontando para efeito inexistente
    expect(() =>
      validateAudioConfig({
        ...audioConfig,
        events: { ...audioConfig.events, 'ui.click': 'inexistente' },
      }),
    ).toThrow(/audio\.json inválido/);

    // Rejeita volume fora de [0, 1]
    expect(() =>
      validateAudioConfig({
        ...audioConfig,
        settings: { ...audioConfig.settings, masterVolume: 1.5 },
      }),
    ).toThrow(/audio\.json inválido/);

    // Rejeita frequência inaudível
    expect(() =>
      validateAudioConfig({
        ...audioConfig,
        sfx: [
          {
            ...audioConfig.sfx[0]!,
            layers: [{ ...audioConfig.sfx[0]!.layers[0]!, freqStart: 5 }],
          },
          ...audioConfig.sfx.slice(1),
        ],
      }),
    ).toThrow(/audio\.json inválido/);

    // Rejeita ID duplicado
    expect(() =>
      validateAudioConfig({
        ...audioConfig,
        sfx: [...audioConfig.sfx, audioConfig.sfx[0]!],
      }),
    ).toThrow(/audio\.json inválido/);
  });

  it('valida staff.json (IDs únicos, custos positivos, multiplicadores em (0, 1], raridades válidas e níveis crescentes)', () => {
    expect(() => validateStaffConfig(staffConfig, config.rarities)).not.toThrow();
    expect(staffConfig.staff.map((member) => member.id)).toEqual(['balconista', 'aprendiz']);
    expect(gameData.staff).toBe(staffConfig);

    // Rejeita ID duplicado
    expect(() =>
      validateStaffConfig(
        { staff: [...staffConfig.staff, staffConfig.staff[0]!] },
        config.rarities,
      ),
    ).toThrow(/staff\.json inválido/);

    // Rejeita multiplicador fora de (0, 1]
    expect(() =>
      validateStaffConfig(
        {
          staff: [
            {
              ...staffConfig.staff[0]!,
              levels: [{ ...staffConfig.staff[0]!.levels[0]!, priceMultiplier: 1.5 }],
            },
          ],
        },
        config.rarities,
      ),
    ).toThrow(/staff\.json inválido/);

    // Rejeita custo não positivo
    expect(() =>
      validateStaffConfig(
        {
          staff: [
            {
              ...staffConfig.staff[0]!,
              levels: [{ ...staffConfig.staff[0]!.levels[0]!, cost: 0 }],
            },
          ],
        },
        config.rarities,
      ),
    ).toThrow(/staff\.json inválido/);

    // Rejeita raridade inválida
    expect(() =>
      validateStaffConfig(
        {
          staff: [
            {
              ...staffConfig.staff[0]!,
              levels: [
                {
                  ...staffConfig.staff[0]!.levels[0]!,
                  allowedRarities: ['mitico' as never],
                },
              ],
            },
          ],
        },
        config.rarities,
      ),
    ).toThrow(/staff\.json inválido/);

    // Rejeita níveis fora de ordem crescente
    expect(() =>
      validateStaffConfig(
        {
          staff: [
            {
              ...staffConfig.staff[0]!,
              levels: [
                staffConfig.staff[0]!.levels[1]!,
                staffConfig.staff[0]!.levels[0]!,
              ],
            },
          ],
        },
        config.rarities,
      ),
    ).toThrow(/staff\.json inválido/);
  });
});
