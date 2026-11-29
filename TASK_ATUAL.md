# Task atual: T03 — UI de combate mínima

**Status:** Aguardando merge do PR da T02.
**Branch:** `task/03-ui-combate`
**Referência:** `GEMINI.md` (fluxo e regras), `docs/GDD.md` seções 4 e 5.1.

## Objetivo
Construir a tela DOM/CSS mínima de combate em `src/ui/` conectada ao motor da T02 (`startCombat`, `playCard`, `endTurn`), permitindo jogar um combate completo de ponta a ponta no navegador. Visual simples é ok; o foco é clareza e zero regra de jogo na UI.

## Fazer
1. Iniciar um combate de teste ao carregar a página usando os dados reais de `src/data/` (`config.startingDeck`, inimigos de `enemies.json`, seed fixa ou configurável na tela).
2. Renderizar estado do jogador: HP (`hp/maxHp`), bloqueio, energia (`energy/energyPerTurn`), status ativos (Veneno, Queimadura, Fraqueza, Força) e contadores das pilhas de compra e descarte.
3. Renderizar inimigos: nome, HP (`hp/maxHp`), bloqueio, status ativos e **intenção do próximo turno** legível (ex.: "Atacar 6", "Bloquear 5", "Debuff: Veneno 2"), destacando o inimigo selecionado como alvo (e desabilitando inimigos mortos).
4. Renderizar mão de cartas: nome, custo de energia, tipo/raridade e descrição. Clicar em uma carta chama `playCard` no motor (respeitando o alvo selecionado quando `target === 'enemy'`), mostrando feedback claro em caso de erro (`not_enough_energy`, `invalid_target`, etc.).
5. Botão **"Fim do turno"** chamando `endTurn` e log simples dos últimos `CombatEvent[]` retornados pelo motor.
6. Tela/banner de fim de combate (`Vitória` com ouro ganho ou `Derrota`) com botão **"Jogar novamente"** para reiniciar o combate.

## Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam localmente e no CI.
- É possível jogar um combate inteiro no navegador via `npm run dev` até vitória ou derrota sem erros no console.
- Toda regra de jogo permanece em `src/engine/`; `src/ui/` apenas lê `CombatState` e chama o motor.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` (agora com a T04 detalhada) atualizados no mesmo PR.

## Fora do escopo
Animações/juice (T14), áudio (T15), mapa da dungeon (T05), mochila/loja (T06/T07), Three.js (T10).
