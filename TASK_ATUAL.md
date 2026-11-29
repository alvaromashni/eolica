# Task atual: T02 — Motor de combate

**Status:** pronta para começar (PR da T01 mergeado).
**Branch:** `task/02-motor-combate`
**Referência:** `GEMINI.md` (fluxo e regras), `docs/GDD.md` seções 5.1 e 7.

## Objetivo
Lógica pura de combate por turnos em `src/engine/`, testada, reproduzível com seed e serializável (o save da T08 e a UI da T03 dependem disso). Todos os números vêm dos JSON.

## API esperada (funções puras, sem classes com estado escondido)

```ts
startCombat(input: { seed: number; deck: string[]; enemyIds: string[]; playerHp: number; data: GameData }): CombatState
playCard(state: CombatState, cardUid: string, targetIndex: number | null, data: GameData): ActionResult
endTurn(state: CombatState, data: GameData): ActionResult

type ActionResult =
  | { ok: true; state: CombatState; events: CombatEvent[] }
  | { ok: false; state: CombatState; reason: 'not_enough_energy' | 'invalid_target' | 'card_not_in_hand' | 'combat_over' }
```

- `GameData` = `{ config, cardsById, enemiesById }`, **recebido por parâmetro**. Os testes usam dados de fixture próprios (cartas e inimigos fake com números redondos), não os JSON reais. Assim, balancear o JSON nunca quebra teste.
- `playerHp` entra como parâmetro porque o HP continua de um combate para o outro na dungeon. O máximo vem de `config.player.maxHp`.
- Nunca mutar o estado recebido: sempre devolver um novo.

## Regras de modelagem

1. **Cartas com instância:** o baralho tem várias cópias da mesma carta, então cada uma vira `{ uid: string; cardId: string }`. Pilhas: `drawPile`, `hand`, `discardPile`.
2. **RNG serializável:** o `Rng` atual guarda o estado numa closure, e isso não dá pra salvar. Adicione `createRng(seed)` + `rng.getState(): number` e `restoreRng(state: number)` em `rng.ts` (com teste: restaurar continua a mesma sequência). O `CombatState` guarda `rngState: number`, e cada ação recria o RNG a partir dele.
3. **Intenção visível:** cada inimigo vivo guarda `nextIntent` já definida (no início do combate e ao fim de cada turno dele). Em `cycle`, avança o índice; em `random`, sorteia com o RNG. A UI só lê `nextIntent`.
4. **Eventos:** toda ação devolve `events` (`damage`, `block_gained`, `status_applied`, `status_tick`, `card_drawn`, `enemy_died`, `reshuffle`, `victory`, `defeat`), com alvo e valor. A T03 e a T14 (números de dano, tela tremendo) usam isso.

## Regras de jogo (fixe exatamente assim, com um teste para cada)

- **Início do combate:** embaralha o baralho, define a intenção de cada inimigo e começa o turno do jogador.
- **Início do turno do jogador:** zera o bloqueio do jogador, aplica veneno/queimadura do jogador, energia = `config.player.energyPerTurn`, compra `config.player.handSize` cartas.
- **Compra:** se a pilha de compra acabar, embaralha o descarte nela (evento `reshuffle`). Se as duas estiverem vazias, para de comprar. A mão tem no máximo `config.player.maxHandSize` cartas; o excedente vai direto para o descarte.
- **Dano de ataque:** `floor((valor + força) × multiplicadorFraqueza)`, onde o multiplicador só vale se o **atacante** tiver Fraqueza. O bloqueio absorve primeiro e o resto vai para o HP. Vale para jogador e inimigos.
- **Alvos:** `enemy` exige `targetIndex` de um inimigo vivo; `all_enemies` acerta todos os vivos; `self` ignora o alvo.
- **Veneno e queimadura:** causam dano igual ao acúmulo no início do turno de quem tem o status e depois caem `decayPerTurn` (do `config.status`). Somam se aplicados de novo. A diferença entre os dois: **veneno ignora o bloqueio, queimadura é absorvida pelo bloqueio.**
- **Fraqueza:** dura N turnos e cai `config.status.weak.decayPerTurn` no fim do turno de quem a tem.
- **Força:** permanente até o fim do combate.
- **Fim do turno do jogador:** descarta a mão. Depois, para cada inimigo vivo, em ordem: zera o bloqueio dele, aplica os status de dano, executa `nextIntent` (`attack`, `block`, `buff` nele mesmo, `debuff` no jogador) e sorteia/avança a próxima intenção. Depois começa o novo turno do jogador.
- **Morte no meio:** inimigo com HP ≤ 0 morre na hora (evento `enemy_died`) e não age. Se o jogador chegar a HP ≤ 0 em qualquer momento, o resultado vira `defeat` e nada mais acontece.
- **Vitória:** todos os inimigos mortos → `victory`, e `goldReward` = soma de `rng.int(gold.min, gold.max)` de cada inimigo derrotado.
- Qualquer ação com o combate encerrado devolve `ok: false, reason: 'combat_over'`.

## Dados
- Adicione `"maxHandSize": 10` em `config.player` e `"decayPerTurn": 1` em `config.status.weak` (JSON e tipo `Config`).

## Testes mínimos (`src/engine/combat.test.ts`)
Determinismo (mesma seed e mesmas ações = mesmo estado); compra e reshuffle; limite de mão; energia insuficiente; alvo inválido; bloqueio absorvendo dano; força e fraqueza na fórmula; veneno ignorando bloqueio e decaindo; queimadura absorvida pelo bloqueio; ciclo de intenções `cycle`; `random` reproduzível; inimigo morto não age; vitória com ouro no intervalo; derrota; ação após o fim; estado original não mutado; `JSON.parse(JSON.stringify(state))` dá um estado igual e jogável.

## Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- Nada em `src/engine/` importa DOM, Three.js ou os JSON diretamente (os dados chegam por parâmetro).
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` (com a T03 detalhada) atualizados no mesmo PR.

## Fora do escopo
UI (T03), recompensa de cartas e itens pós-combate (T05/T06), mapa, mochila, loja.
