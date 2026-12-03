# Task atual: T13 — Conteúdo completo (cartas, inimigos, itens, Floresta Viva completa e Covil do Dragão)

**Status:** começa depois do merge do PR da T12 (#22).
**Branch:** `task/13-conteudo-completo`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md`, `docs/GDD.md` seções 5 e 6, `scripts/balance-bot.mjs`, `LOG.md` (T09 e T12).

## Contexto
A T09 entregou a progressão por chefe derrotado, a melhoria de cartas `+` e uma Floresta Viva mínima (5 inimigos até `mae_raiz`, 5 itens, 5 cartas, 1 evento). Falta fechar o conteúdo completo previsto para a jam: ~25 cartas base, 8+ inimigos comuns/elites + 3 chefes, ~20 itens, Floresta Viva mais rica e a 3ª dungeon (**Covil do Dragão**, desbloqueada ao derrotar a `mae_raiz`), mantendo tudo em JSON e validado por testes + robô de balanceamento.

## 1. Dados (`src/data/`)
- `cards.json`: completar o catálogo até ~25 cartas base (ataque, defesa, habilidade, poder/buff, compra/energia e cartas exclusivas de equipamento/chefe), garantindo que cartas melhoráveis gerem versão `+` válida e equilibrada em `buildCardsMap`.
- `enemies.json`: expandir os encontros da Floresta Viva e adicionar os inimigos comuns, elites e o chefe do **Covil do Dragão** (ex.: `dragao_anciao` ou equivalente, com intenções variadas: ataque pesado, queimadura/vulnerável, escudo e telegráficos claros).
- `items.json`: completar até ~20 itens distribuídos entre `cripta`, `floresta_viva` e `covil_do_dragao`, incluindo novo conjunto (`set`) do Covil do Dragão para o Colecionador, itens equipáveis convertíveis em carta (`cardId`) e o troféu lendário do chefe final.
- `dungeons.json`: adicionar `covil_do_dragao` com `unlock: { kind: "bossDefeated", dungeonId: "floresta_viva" }`, encontros, drops por raridade e drop garantido do chefe.
- `events.json`: adicionar eventos temáticos para `floresta_viva` e `covil_do_dragao`, todos filtrados por `dungeon`.
- `city.json` / `shop.json`: revisar ofertas do Ferreiro e Torre do mago e eventos de demanda para contemplar as novas tags/conjuntos (sem quebrar saves v2).

## 2. Motor e validações (`src/engine/` e `src/data/`)
- Garantir que todas as novas cartas, status/efeitos e intenções usem os mecanismos já existentes em `combat.ts` (ou estender `combat.ts` de forma pura e testada se algum efeito novo for realmente necessário).
- Manter 100% de compatibilidade com saves v2 existentes (`save.ts`).
- Validar todos os novos IDs, referências cruzadas (`cardId`, `enemyId`, `itemId`, `dungeon`, `unlock.dungeonId`, `set`, `tags`) em `src/data/index.test.ts`.

## 3. Balanceamento (`scripts/balance-bot.mjs`)
- Estender `scripts/balance-bot.mjs` para simular 300 runs em cada uma das 3 dungeons (`cripta`, `floresta_viva`, `covil_do_dragao`) usando progressão realista de baralho entre dungeons.
- Registrar as taxas de vitória, HP médio e causas de morte no `LOG.md` e no PR para o Alvinho revisar e balancear.

## 4. Testes
- `src/data/index.test.ts`: integridade completa de todas as ~25 cartas, inimigos, 3 chefes, ~20 itens, 3 dungeons (`cripta` → `floresta_viva` → `covil_do_dragao`), eventos filtrados por dungeon e conjuntos completos.
- `src/engine/combat.test.ts` / `src/engine/run.test.ts`: testes para novos efeitos (se houver), desbloqueio encadeado até o Covil do Dragão e determinismo por seed nas 3 dungeons.

## 5. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- `node scripts/balance-bot.mjs` roda sem erros e reporta métricas das 3 dungeons.
- Progressão Cripta → Floresta Viva → Covil do Dragão verificada sem erros de console.
- `LOG.md`, `ROADMAP.md` (T13 `[x]`) e `TASK_ATUAL.md` (T15 Áudio detalhada, pulando T14 🎨 da arte, "Começa depois do merge do PR da T13").

## 6. Fora do escopo
Sprites/ícones dos novos inimigos, cartas e itens (anotar lista completa em "Para a arte:"), juice/animações (T14 — arte) e áudio (T15).
