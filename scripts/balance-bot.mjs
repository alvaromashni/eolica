import { createServer } from 'vite';

async function main() {
  const server = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'error',
  });

  try {
    const dataMod = await server.ssrLoadModule('/src/data/index.ts');
    const cardsMod = await server.ssrLoadModule('/src/engine/cards.ts');
    const cityMod = await server.ssrLoadModule('/src/engine/city.ts');
    const combatMod = await server.ssrLoadModule('/src/engine/combat.ts');
    const mapMod = await server.ssrLoadModule('/src/engine/map.ts');
    const profileMod = await server.ssrLoadModule('/src/engine/profile.ts');
    const runMod = await server.ssrLoadModule('/src/engine/run.ts');

    const { gameData } = dataMod;
    const { isCardUpgradable } = cardsMod;
    const {
      createCityState,
      openCityMenu,
      buyBlacksmithCard,
      upgradeBlacksmithCard,
      getBlacksmithUpgradeCost,
    } = cityMod;
    const { playCard, endTurn } = combatMod;
    const { availableNodes } = mapMod;
    const { createProfile, applyRunResult, applyShopResult } = profileMod;
    const {
      startRun,
      enterNode,
      finishCombat,
      chooseReward,
      restAtCampfire,
      upgradeAtCampfire,
      openChest,
      resolveBackpackFull,
      confirmLoot,
      chooseEventOption,
      canChooseEventOption,
    } = runMod;

    function playRun(seed, dungeonId, profile, options = {}) {
      const smartCampfire = options.smartCampfire ?? false;
      const equipRarePlusOnly = options.equipRarePlusOnly ?? false;
      let run = startRun(seed, dungeonId, gameData, profile);
      let deathSource = null;

      for (let guard = 0; guard < 500; guard += 1) {
        if (run.phase === 'victory' || run.phase === 'defeat') break;

        if (run.phase === 'map') {
          const next = availableNodes(run.map, run.currentNodeId)[0];
          if (!next) break;
          const entered = enterNode(run, next.id, gameData);
          if (!entered.ok) break;
          run = entered.state;
        } else if (run.phase === 'combat' && run.pending?.kind === 'combat') {
          const nodeType = run.pending.nodeType;
          let combat = run.pending.combat;
          for (let turnGuard = 0; turnGuard < 100 && combat.outcome === 'ongoing'; turnGuard += 1) {
            let playedAny = true;
            while (playedAny && combat.outcome === 'ongoing') {
              playedAny = false;
              const targetIdx = combat.enemies.findIndex((e) => e.hp > 0);
              for (const card of combat.hand) {
                const def = gameData.cardsById.get(card.cardId);
                if (!def || combat.player.energy < def.cost) continue;
                const target = def.target === 'enemy' ? targetIdx : null;
                const res = playCard(combat, card.uid, target, gameData);
                if (res.ok) {
                  combat = res.state;
                  playedAny = true;
                  break;
                }
              }
            }
            if (combat.outcome === 'ongoing') {
              const ended = endTurn(combat, gameData);
              if (!ended.ok) break;
              combat = ended.state;
            }
          }
          const fin = finishCombat(run, combat, gameData);
          if (!fin.ok) break;
          run = fin.state;
          if (run.phase === 'defeat') {
            deathSource = nodeType;
          }
        } else if (run.phase === 'reward' && run.pending?.kind === 'reward') {
          const firstCard = run.pending.cardIds[0] ?? null;
          const res = chooseReward(run, firstCard);
          if (!res.ok) break;
          run = res.state;
        } else if (run.phase === 'campfire') {
          let didUpgrade = false;
          if (smartCampfire && run.hp / run.maxHp > 0.7) {
            const idx = run.deck.findIndex((id) => {
              const c = gameData.cardsById.get(id);
              return c ? isCardUpgradable(c) : false;
            });
            if (idx >= 0) {
              const up = upgradeAtCampfire(run, idx, gameData);
              if (up.ok) {
                run = up.state;
                didUpgrade = true;
              }
            }
          }
          if (!didUpgrade) {
            const res = restAtCampfire(run);
            if (!res.ok) break;
            run = res.state;
          }
        } else if (run.phase === 'chest') {
          const res = openChest(run);
          if (!res.ok) break;
          run = res.state;
        } else if (run.phase === 'backpack_full') {
          const res = resolveBackpackFull(run, null);
          if (!res.ok) break;
          run = res.state;
        } else if (run.phase === 'event' && run.pending?.kind === 'event') {
          const ev = gameData.events.find((e) => e.id === run.pending.eventId);
          let chosenIdx = 0;
          if (ev) {
            const validIdx = ev.options.findIndex((opt) => canChooseEventOption(run, opt));
            chosenIdx = validIdx >= 0 ? validIdx : 0;
          }
          const res = chooseEventOption(run, chosenIdx, gameData);
          if (!res.ok) break;
          run = res.state;
          if (run.phase === 'defeat') {
            deathSource = 'event';
          }
        } else if (run.phase === 'loot') {
          const decisions = run.backpack.items.map((itemId) => {
            const item = gameData.itemsById.get(itemId);
            if (!item || item.cardId === null) return 'sell';
            if (equipRarePlusOnly) {
              return item.rarity === 'rare' || item.rarity === 'legendary' ? 'equip' : 'sell';
            }
            return 'equip';
          });
          const res = confirmLoot(run, decisions, gameData);
          if (!res.ok) break;
          run = res.state;
        } else {
          break;
        }
      }

      return { run, deathSource };
    }

    function simulateDungeon(dungeonId, count, profileFactory, options = {}) {
      let wins = 0;
      let totalWinHp = 0;
      let totalRunGold = 0;
      let totalWinRunGold = 0;
      let totalWinShopGold = 0;
      let totalWinAllItemsValue = 0;
      const deaths = { combat: 0, elite: 0, boss: 0, event: 0 };
      let sampleWinningProfile = null;

      for (let i = 1; i <= count; i += 1) {
        const profile = profileFactory(i);
        const { run, deathSource } = playRun(i, dungeonId, profile, options);
        const applied = applyRunResult(profile, run, run.lootDecisions, gameData);
        totalRunGold += applied.summary.goldEarned;
        if (run.phase === 'victory') {
          wins += 1;
          totalWinHp += run.hp;
          totalWinRunGold += applied.summary.goldEarned;
          const shopVal = applied.summary.soldItemIds.reduce((sum, itemId) => {
            const item = gameData.itemsById.get(itemId);
            return sum + (item ? item.baseValue : 0);
          }, 0);
          const allItemsVal = run.backpack.items.reduce((sum, itemId) => {
            const item = gameData.itemsById.get(itemId);
            return sum + (item ? item.baseValue : 0);
          }, 0);
          totalWinShopGold += shopVal;
          totalWinAllItemsValue += allItemsVal;
          if (!sampleWinningProfile) {
            sampleWinningProfile = applied.profile;
          }
        } else {
          const key = deathSource ?? 'combat';
          deaths[key] = (deaths[key] ?? 0) + 1;
        }
      }

      const winRate = ((wins / count) * 100).toFixed(1);
      const avgHp = wins > 0 ? (totalWinHp / wins).toFixed(1) : '0.0';
      const avgRunGold = (totalRunGold / count).toFixed(1);
      const avgWinRunGold = wins > 0 ? (totalWinRunGold / wins).toFixed(1) : '0.0';
      const avgWinShopGold = wins > 0 ? (totalWinShopGold / wins).toFixed(1) : '0.0';
      const avgWinAllItemsValue = wins > 0 ? (totalWinAllItemsValue / wins).toFixed(1) : '0.0';
      return {
        dungeonId,
        count,
        wins,
        winRate,
        avgHp,
        avgRunGold,
        avgWinRunGold,
        avgWinShopGold,
        avgWinAllItemsValue,
        deaths,
        sampleWinningProfile,
      };
    }

    function visitCityBetweenRuns(profile) {
      // Simula venda do estoque na loja pelo valor base (estimativa conservadora).
      let p = profile;
      let shopGold = 0;
      if (p.stock.length > 0) {
        shopGold = p.stock.reduce((sum, itemId) => {
          const item = gameData.itemsById.get(itemId);
          return sum + (item ? item.baseValue : 0);
        }, 0);
        p = applyShopResult(p, {
          stock: [],
          goldEarned: shopGold,
          soldItemIds: [...p.stock],
        });
      }

      const goldBeforeCity = p.gold;
      let city = openCityMenu(createCityState(), 'blacksmith');

      // Compra 1 carta defensiva/útil se tiver ouro.
      const preferredOrder = [
        'manto_de_cinzas',
        'bastiao_de_ferro',
        'muralha_viva',
        'chuva_de_brasas',
        'escudo_de_tabuas',
      ];
      for (const cardId of preferredOrder) {
        const offer = gameData.city.blacksmith.offers.find((o) => o.cardId === cardId);
        if (offer && p.gold >= offer.price && !p.deck.includes(cardId)) {
          const bought = buyBlacksmithCard(p, city, cardId, gameData);
          if (bought.ok) {
            p = bought.state.profile;
            city = bought.state.city;
            break;
          }
        }
      }

      // Compra 1 melhoria de carta no Ferreiro se tiver ouro.
      for (let i = 0; i < p.deck.length; i += 1) {
        const card = gameData.cardsById.get(p.deck[i]);
        if (!card || !isCardUpgradable(card)) continue;
        const cost = getBlacksmithUpgradeCost(card, gameData);
        if (cost !== null && p.gold >= cost) {
          const up = upgradeBlacksmithCard(p, city, i, gameData);
          if (up.ok) {
            p = up.state.profile;
            city = up.state.city;
            break;
          }
        }
      }

      const spentGold = goldBeforeCity - p.gold;
      return { profile: p, shopGold, spentGold, goldBeforeCity };
    }

    function simulateCampaigns(campaignCount) {
      const stages = ['cripta', 'floresta_viva', 'covil_do_dragao'];
      const runsPerStage = { cripta: 0, floresta_viva: 0, covil_do_dragao: 0 };
      let completed = 0;
      let totalRunsAll = 0;
      let totalRunGoldAll = 0;
      let totalShopGoldAll = 0;
      let totalSpentGoldAll = 0;
      let totalFinalGoldAll = 0;
      let totalGoldAfterCryptWin = 0;
      let cryptWinsCount = 0;

      for (let c = 1; c <= campaignCount; c += 1) {
        let profile = createProfile(gameData);
        let seedCursor = c * 1000;
        let campaignRuns = 0;
        let campaignRunGold = 0;
        let campaignShopGold = 0;
        let campaignSpentGold = 0;
        let finishedAll = true;

        for (const stage of stages) {
          let beatStage = false;
          for (let attempt = 0; attempt < 25; attempt += 1) {
            seedCursor += 1;
            campaignRuns += 1;
            runsPerStage[stage] += 1;
            const { run } = playRun(seedCursor, stage, profile, {
              smartCampfire: true,
              equipRarePlusOnly: true,
            });
            const applied = applyRunResult(profile, run, run.lootDecisions, gameData);
            campaignRunGold += applied.summary.goldEarned;
            const cityVisit = visitCityBetweenRuns(applied.profile);
            profile = cityVisit.profile;
            campaignShopGold += cityVisit.shopGold;
            campaignSpentGold += cityVisit.spentGold;
            if (run.phase === 'victory') {
              if (stage === 'cripta') {
                totalGoldAfterCryptWin += cityVisit.goldBeforeCity;
                cryptWinsCount += 1;
              }
              beatStage = true;
              break;
            }
          }
          if (!beatStage) {
            finishedAll = false;
            break;
          }
        }

        if (finishedAll) {
          completed += 1;
          totalRunsAll += campaignRuns;
          totalRunGoldAll += campaignRunGold;
          totalShopGoldAll += campaignShopGold;
          totalSpentGoldAll += campaignSpentGold;
          totalFinalGoldAll += profile.gold;
        }
      }

      const avgTotalRuns = completed > 0 ? totalRunsAll / completed : 0;
      const avgRunGoldPerRun = totalRunsAll > 0 ? totalRunGoldAll / totalRunsAll : 0;
      const avgShopGoldPerRun = totalRunsAll > 0 ? totalShopGoldAll / totalRunsAll : 0;
      const avgSpentPerRun = totalRunsAll > 0 ? totalSpentGoldAll / totalRunsAll : 0;
      const avgTotalEarnedCampaign = completed > 0 ? (totalRunGoldAll + totalShopGoldAll) / completed : 0;
      const avgTotalSpentCampaign = completed > 0 ? totalSpentGoldAll / completed : 0;
      const avgFinalGold = completed > 0 ? totalFinalGoldAll / completed : 0;
      const avgGoldAfterCryptWin = cryptWinsCount > 0 ? totalGoldAfterCryptWin / cryptWinsCount : 0;

      return {
        campaignCount,
        completed,
        avgPerStage: {
          cripta: (runsPerStage.cripta / campaignCount).toFixed(2),
          floresta_viva: (runsPerStage.floresta_viva / campaignCount).toFixed(2),
          covil_do_dragao: (runsPerStage.covil_do_dragao / campaignCount).toFixed(2),
        },
        avgTotalRuns: avgTotalRuns.toFixed(2),
        estimatedMinutes: (avgTotalRuns * 3).toFixed(1),
        economy: {
          avgRunGoldPerRun: avgRunGoldPerRun.toFixed(1),
          avgShopGoldPerRun: avgShopGoldPerRun.toFixed(1),
          avgSpentPerRun: avgSpentPerRun.toFixed(1),
          avgTotalEarnedCampaign: avgTotalEarnedCampaign.toFixed(1),
          avgTotalSpentCampaign: avgTotalSpentCampaign.toFixed(1),
          avgFinalGold: avgFinalGold.toFixed(1),
          avgGoldAfterCryptWin: avgGoldAfterCryptWin.toFixed(1),
        },
      };
    }

    const baseProfile = createProfile(gameData);
    const cripta = simulateDungeon('cripta', 300, () => baseProfile);
    const forestProfile = visitCityBetweenRuns(cripta.sampleWinningProfile ?? baseProfile).profile;
    const floresta = simulateDungeon('floresta_viva', 300, () => forestProfile);
    const lairProfile = visitCityBetweenRuns(floresta.sampleWinningProfile ?? forestProfile).profile;
    const covil = simulateDungeon('covil_do_dragao', 300, () => lairProfile);

    // Também mede Floresta e Covil com baralho inicial (300 runs) para referência direta de dificuldade pura.
    const florestaStarter = simulateDungeon('floresta_viva', 300, () => baseProfile);
    const covilStarter = simulateDungeon('covil_do_dragao', 300, () => baseProfile);

    console.log('=== Modo 1: Por dungeon (300 runs, progressão natural) ===');
    console.log(
      `Cripta (baralho inicial, ${baseProfile.deck.length} cartas): ${cripta.wins}/${cripta.count} (${cripta.winRate}%), HP médio: ${cripta.avgHp}, ouro/run(vit): ${cripta.avgWinRunGold} + loja: ${cripta.avgWinShopGold} (todos itens: ${cripta.avgWinAllItemsValue}), mortes:`,
      cripta.deaths,
    );
    console.log(
      `Floresta Viva (pós-Cripta, ${forestProfile.deck.length} cartas): ${floresta.wins}/${floresta.count} (${floresta.winRate}%), HP médio: ${floresta.avgHp}, ouro/run(vit): ${floresta.avgWinRunGold} + loja: ${floresta.avgWinShopGold} (todos itens: ${floresta.avgWinAllItemsValue}), mortes:`,
      floresta.deaths,
    );
    console.log(
      `Covil do Dragão (pós-Floresta, ${lairProfile.deck.length} cartas): ${covil.wins}/${covil.count} (${covil.winRate}%), HP médio: ${covil.avgHp}, ouro/run(vit): ${covil.avgWinRunGold} + loja: ${covil.avgWinShopGold} (todos itens: ${covil.avgWinAllItemsValue}), mortes:`,
      covil.deaths,
    );

    console.log('\n=== Modo 1b: Por dungeon com baralho inicial puro (300 runs) ===');
    console.log(
      `Floresta Viva (baralho inicial): ${florestaStarter.wins}/${florestaStarter.count} (${florestaStarter.winRate}%), HP médio: ${florestaStarter.avgHp}, mortes:`,
      florestaStarter.deaths,
    );
    console.log(
      `Covil do Dragão (baralho inicial): ${covilStarter.wins}/${covilStarter.count} (${covilStarter.winRate}%), HP médio: ${covilStarter.avgHp}, mortes:`,
      covilStarter.deaths,
    );

    const campaign = simulateCampaigns(100);
    console.log('\n=== Modo 2: Campanha (100 campanhas) ===');
    console.log(
      `Campanhas completas: ${campaign.completed}/${campaign.campaignCount} | Média de runs até vencer cada chefe:`,
      campaign.avgPerStage,
      `| Total médio: ${campaign.avgTotalRuns} runs (~${campaign.estimatedMinutes} min a 3 min/run)`,
    );
    console.log(
      `Economia (campanha): ouro/run dungeon: ${campaign.economy.avgRunGoldPerRun} | ouro/run loja (1x base): ${campaign.economy.avgShopGoldPerRun} | gasto/run cidade: ${campaign.economy.avgSpentPerRun}`,
    );
    console.log(
      `Economia (acumulado): pós 1ª Cripta+loja: ${campaign.economy.avgGoldAfterCryptWin} | total ganho campanha: ${campaign.economy.avgTotalEarnedCampaign} | total gasto cidade: ${campaign.economy.avgTotalSpentCampaign} | saldo final médio: ${campaign.economy.avgFinalGold}`,
    );
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
