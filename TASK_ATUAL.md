# Task atual: T02 — Motor de combate

**Status:** Aguardando merge do PR da T01.
**Branch:** `task/02-motor-combate`
**Referência:** `GEMINI.md` (fluxo e regras), `docs/GDD.md` seções 5.1 e 7.

## Objetivo
Implementar a lógica pura de combate por turnos em `src/engine/`, totalmente testada e reproduzível via RNG com seed, lendo todos os números de balanceamento dos JSON em `src/data/`.

## Fazer
1. Estado imutável/serializável do combate em `src/engine/combat.ts` (HP, bloqueio, energia, pilhas de compra/mão/descarte, status do jogador e inimigos, turno atual, resultado `ongoing` | `victory` | `defeat` e recompensa de ouro).
2. Início de combate e fluxo de turno: embaralhar baralho inicial com `Rng`, comprar `config.player.handSize` cartas, reciclar descarte quando a pilha de compra acabar, resetar energia para `config.player.energyPerTurn` e zerar bloqueio do jogador no início do turno.
3. Jogar carta: validar energia e alvo, descontar energia, aplicar efeitos (`damage`, `block`, `draw`, `poison`, `burn`, `weak`, `strength`) respeitando `Força` (+dano), `Fraqueza` (`config.status.weak.damageMultiplier`) e bloqueio antes do HP; mover carta para o descarte.
4. Fim de turno e turno dos inimigos: descartar mão restante, resolver status de dano por turno (`poison` e `burn` com decaimento de `config.status`), executar intenções dos inimigos (`attack`, `block`, `buff`, `debuff`) e avançar próxima intenção conforme `pattern` (`cycle` ou `random` via `Rng`).
5. Condições de vitória (todos os inimigos com HP ≤ 0, calculando ouro no intervalo `[min, max]` via `Rng`) e derrota (jogador com HP ≤ 0).
6. Testes unitários em `src/engine/combat.test.ts` cobrindo cada regra do GDD 5.1, inclusive determinismo com a mesma seed.

## Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam localmente e no CI.
- Toda lógica de combate está em `src/engine/` sem importar DOM nem Three.js e sem números mágicos fora dos JSON.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` (agora com a T03 detalhada) atualizados no mesmo PR.

## Fora do escopo
UI de combate (T03), mapa da dungeon, mochila, loja, Three.js.
