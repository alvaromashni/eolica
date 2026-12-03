import { createServer } from 'vite';

async function main() {
  const server = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'error',
  });

  try {
    const dataMod = await server.ssrLoadModule('/src/data/index.ts');
    const combatMod = await server.ssrLoadModule('/src/engine/combat.ts');
    const mapMod = await server.ssrLoadModule('/src/engine/map.ts');
    const profileMod = await server.ssrLoadModule('/src/engine/profile.ts');
    const runMod = await server.ssrLoadModule('/src/engine/run.ts');

    const { gameData } = dataMod;
    const { playCard, endTurn } = combatMod;
    const { availableNodes } = mapMod;
    const { createProfile, applyRunResult } = profileMod;
    const {
      startRun,
      enterNode,
      finishCombat,
      chooseReward,
      restAtCampfire,
      openChest,
      resolveBackpackFull,
      confirmLoot,
      chooseEventOption,
      canChooseEventOption,
    } = runMod;

    function playRun(seed, dungeonId, profile) {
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
          const res = restAtCampfire(run);
          if (!res.ok) break;
          run = res.state;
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
            return item && item.cardId !== null ? 'equip' : 'sell';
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

    function simulate(dungeonId, count, profileFactory) {
      let wins = 0;
      let totalWinHp = 0;
      const deaths = { combat: 0, elite: 0, boss: 0, event: 0 };
      let sampleWinningProfile = null;

      for (let i = 1; i <= count; i += 1) {
        const profile = profileFactory(i);
        const { run, deathSource } = playRun(i, dungeonId, profile);
        if (run.phase === 'victory') {
          wins += 1;
          totalWinHp += run.hp;
          if (!sampleWinningProfile) {
            sampleWinningProfile = applyRunResult(profile, run, run.lootDecisions, gameData).profile;
          }
        } else {
          const key = deathSource ?? 'combat';
          deaths[key] = (deaths[key] ?? 0) + 1;
        }
      }

      const winRate = ((wins / count) * 100).toFixed(1);
      const avgHp = wins > 0 ? (totalWinHp / wins).toFixed(1) : '0.0';
      return { dungeonId, count, wins, winRate, avgHp, deaths, sampleWinningProfile };
    }

    const baseProfile = createProfile(gameData);
    const cripta = simulate('cripta', 300, () => baseProfile);
    const forestProfile = cripta.sampleWinningProfile ?? baseProfile;
    const floresta = simulate('floresta_viva', 300, () => forestProfile);

    console.log('=== Robô simples de balanceamento (300 runs) ===');
    console.log(
      `Cripta: ${cripta.wins}/${cripta.count} vitórias (${cripta.winRate}%), HP médio no fim: ${cripta.avgHp}, mortes:`,
      cripta.deaths,
    );
    console.log(
      `Floresta Viva (baralho pós-Cripta, ${forestProfile.deck.length} cartas): ${floresta.wins}/${floresta.count} vitórias (${floresta.winRate}%), HP médio no fim: ${floresta.avgHp}, mortes:`,
      floresta.deaths,
    );
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
