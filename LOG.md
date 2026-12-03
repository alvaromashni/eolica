# Log de desenvolvimento

Entradas mais recentes no topo. Modelo de entrada no `GEMINI.md`.

## T08 — Cidade (menus em wireframe) e save · 2026-11-30 · PR #?
**Feito:** A entrada do jogo agora é uma cidade persistente com comandos puros para Ferreiro, Torre do mago, melhorias, Portão e desbloqueio de dungeons. Ofertas, custos, níveis, limites e a chave/versão do save ficam em `src/data/city.json` e `src/data/save.json`; a nova tela é wireframe sem CSS próprio e expõe os marcadores `data-*` da tarefa.
Foi adicionado save versionado com validação de referências, migração da versão anterior e adaptador de `localStorage` na UI. O perfil, cidade, loja, mapa, loot e combate em andamento são restaurados; cada ação de combate atualiza `RunState.pending.combat` antes da persistência.
**Decisões:** `showcaseSlots`, `unlockedDungeons` e `upgradeLevels` são campos opcionais do perfil para manter saves anteriores compatíveis; o primeiro dungeon com `unlock: null` é acessível e os demais usam a chave de desbloqueio e o custo definidos nos JSONs. Um save inválido é copiado para uma chave de backup e nunca substituído durante a leitura. Os valores de ofertas e melhorias de `city.json` são provisórios de implementação e fáceis de reverter.
O HP do `Rei Ossudo` (120), o HP do `Cavaleiro Ossudo` (60), a cura da fogueira da Cripta (25%) e o parâmetro de contraproposta do Aventureiro (10% de desconto na faixa satisfeita) são **provisórios até o Alvinho confirmar**.
**Robô de balanceamento:** 300 runs com o robô simples (primeiro caminho, primeira carta jogável, primeira recompensa): 229 vitórias (76%, antes 95%), HP médio no fim 18 (antes 27); mortes: 68 no chefe, 2 no elite, 1 em combate.
**Revisão (Claude):** o "Confirmar" da tela de loot não fazia nada quando o jogador não tocava em nenhum item (mandava as decisões vazias); agora usa o padrão "vender" que a tela mostra. A contraproposta do Aventureiro na faixa satisfeita aparece como pechincha (mesmo balão e texto).
**Testes:** 98 testes passando; novos fixtures cobrem cidade, compras/remoção/melhorias/desbloqueio, round-trip/migração/versão/referências do save, retomada determinística de combate, backup do adaptador e a pechincha satisfeita do Aventureiro.
**Pendências:** o registro de eventos do combate não é salvo (depois de recarregar, o combate volta igual, mas o log recomeça). **Para a arte:** implementar a apresentação da cidade sobre o wireframe de `src/ui/city/screen.ts`; localizar `[data-phase="city"]`, `[data-menu]`, `[data-building]`, `[data-card-id]`, `[data-dungeon-id]`, `[data-upgrade-id]`, `[data-cost]`, `[data-action]` e `[data-disabled-reason]`. O fluxo deixa a cidade pronta para ser substituída por uma cena 3D sem alterar os comandos do engine.

## T07 — Loja: economia + UI wireframe · 2026-11-29 · PR #10
**Feito:** Economia determinística da loja em `src/engine/shop.ts`, com estoque/vitrine imutáveis, preços configuráveis, fila de 4 a 6 clientes, quatro perfis, eventos de demanda, reações, pechincha e resultado serializável. A vitória agora passa por loot → loja → resumo; `Encerrar loja` aplica ouro e remove itens vendidos do perfil em `applyShopResult`, enquanto a derrota continua indo direto ao resumo.
**Decisões:** A variação do teto é sorteada quando o cliente é atendido e fica reproduzível pelo `rngState`; o bônus do Colecionador vale quando o conjunto completo está entre estoque e vitrine; todo cliente pechincha entre 100% e 120% do teto (GDD 5.5), e preço exatamente no teto conta como compra satisfeita; o teto é arredondado para baixo (ouro inteiro); a UI não mostra o teto antes da venda (adivinhar o preço é o jogo), só depois, como aprendizado; cópias repetidas do mesmo item são movidas uma a uma e o estoque que sobra na loja vira o estoque do perfil; o passo e os limites de preço ficam no `shop.json`. A nova tela é wireframe sem CSS próprio.
**Testes:** 81 testes passando; novos fixtures cobrem os quatro perfis, filtros, IDs e números dos dados, fila no intervalo do JSON, determinismo, round-trip de `ShopState`, cópias/limite/preços, fórmula com variação e evento, limites exatos 0.7/1.0/1.2, mensagens, pechincha aceitar/recusar, venda única e atualização do perfil.
**Pendências:** o campo `haggles` do Aventureiro ("sempre pechincha" no GDD) ainda não muda nada, porque todos pechincham na faixa de 100% a 120%; falta o Alvinho decidir o que ele faz a mais. A raridade aparece em inglês na tela da loja (texto da arte). T08 implementa cidade em menus DOM, save versionado e a troca do loop direto de "Nova run" pela cidade. **Para a arte:** nova tela `[data-phase="shop"]`, cliente `[data-customer-id]`, evento `[data-event-id]`, itens `[data-item-id][data-rarity]`, reação `[data-reaction]`, preço/teto/contraproposta `[data-role]` e ações `[data-action="place-item"]`, `remove-item`, `increase-price`, `decrease-price`, `serve-customer`, `accept-counteroffer`, `refuse-counteroffer` e `finish-shop`.

## T06 — Mochila e vender/equipar · 2026-11-29 · PR #9
**Feito:** Mochila serializável com limite, troca e descarte; drops seeded de combate, elite, baú e chefe; itens da Cripta e carta `decreto_real` nos JSON. A run agora leva o perfil, perde mochila/cartas temporárias ao morrer, e encerra vitória com tela de vender ou equipar.
**Decisões:** A conversão item → carta continua centralizada em `equip.ts`; a UI começa cada item como `sell` até o jogador escolher outra opção; pools de drop são ordenados por ID antes do sorteio para manter o seed estável mesmo se a ordem do JSON mudar. O perfil continua em memória, como previsto para a T08.
**Testes:** 64 testes passando, cobrindo mochila, perfil, cópia do deck, drops por tipo, chefe garantido, troca/largar item, derrota, vitória, integridade dos dados, serialização e `playerMaxHp` no combate.
**Pendências:** T07 implementa a loja e os clientes. **Para a arte:** finalizar as telas `backpack-full-screen` e `loot-screen`, a mochila aberta pelo `[data-hud="backpack"]` e os estados `[data-phase="backpack_full"]`, `[data-phase="loot"]`, `[data-phase="victory"]` e `[data-phase="defeat"]`; usar os marcadores `[data-item-id][data-rarity]`, `[data-card-id]`, `[data-loot-index]`, `[data-decision]`, `[data-action]` e `[data-summary]`.

## Ideias e pendências
- Balanceamento (teste com robô simples em 300 runs da T05: 95% de vitórias, mortes quase só no chefe): Rei Ossudo 120 HP, Cavaleiro Ossudo 60 HP e fogueira 25% são **provisórios até o Alvinho confirmar**. Já estão em JSON e cobertos por teste.
- T08 (save): resolvido; combate em andamento fica em `RunState.pending.combat` e o save restaura a ação seguinte de forma determinística.
- ⏳ Item equipado vira carta ou relíquia? Usando **carta** até decisão do Alvinho.
- ⏳ Datas e tema da temporada da VibeJam: conferir em vibejam.dev.
- ⏳ Nome do jogo.
- A recompensa "escolher 1 entre 3 cartas" do GDD (5.1) não está em nenhuma task. Entra na T05.
- `npm audit` aponta vulnerabilidades no vitest 3 (só dev, não vai para o jogo). Atualizar o vitest numa task futura.

---

## T05 — Mapa da dungeon e run · 2026-11-29 · PR #7
**Feito:** Novos dados em `src/data/` (+6 cartas `shop`, +2 inimigos `cavaleiro_ossudo` e `rei_ossudo`, `dungeons.json` e `events.json`), gerador determinístico de mapa em `src/engine/map.ts` (andares, conexões sem cruzamento, regras de tipo e navegação), motor da run em `src/engine/run.ts` (`startRun`, `enterNode`, `finishCombat`, `chooseReward`, `restAtCampfire`, `openChest`, `chooseEventOption`) e UI completa em `src/ui/map/render.ts` e `src/ui/run/screen.ts` (mapa SVG de baixo para cima, topo fixo com HP/ouro/modal de baralho, recompensa 1-de-3, fogueira, baú, eventos e resumo de vitória/derrota).
**Decisões:** `RunData extends GameData` preserva compatibilidade total com `combat.ts` e seus testes de fixture; `createCombatScreen` aceita `initialCombat` e `onFinish` opcionais para reaproveitar a tela da T03 dentro da run; o mapa usa coordenadas percentuais em SVG (`preserveAspectRatio="none"` + `vector-effect="non-scaling-stroke"`) para alinhar linhas em desktop e 390 px sem recalcular layout.
**Testes:** 50 testes passando (+4 em `src/engine/map.test.ts`, +7 em `src/engine/run.test.ts`, +2 em `src/data/index.test.ts`). Validado no navegador (`vite preview`) sem erros de console: run completa em `?seed=42` até derrotar o chefe `Rei Ossudo` (9 andares, 139 ouro, 13 cartas) e layout em 390×844 sem rolagem lateral.
**Pendências:** URL de preview do Cloudflare será comentada automaticamente no PR após o push (conferir na aba do PR).

## T04 — Deploy + SDK + carregamento · 2026-11-29 · PR #6
**Feito:** SDK da VibeJam parametrizado via `%VITE_VIBEJAM_GAME_ID%` em `index.html` com `.env` (`vj_15a635860957`) e `.env.example`, tela de carregamento (`createLoader` + `preload`) em `src/ui/loading.ts` integrada ao `src/ui/main.ts` (mínimo 400 ms, fade de 250 ms e fallback com botão "Recarregar"), meta tags, `public/favicon.svg`, `public/_headers` (cache imutável para `/assets/*` e `/models/*`) e seção de Deploy no `README.md`.
**Decisões:** `.env` é versionado com o ID público do jogo na VibeJam para que CI e Cloudflare Pages façam o build direto sem configuração extra; `preload` recebe um `Loader` injetável para ser testável em Vitest sem DOM.
**Testes:** 37 testes passando (+2 novos em `src/ui/loading.test.ts` cobrindo ordem de execução, progresso `0..1`, `done()` e erro em `preload`). Validado `npm run build` (`dist/index.html` com `data-game="vj_15a635860957"` e `dist/_headers`) e `npx vite preview` no navegador em 1280×800 e 390×844 sem erros de console.
**Pendências:** **Precisa do Alvinho:** conectar o repositório no Cloudflare Pages (Workers & Pages → Create → Pages → Connect to Git, build `npm run build`, output `dist`, `NODE_VERSION = 22`) para ativar a URL de produção e previews de PR.

## T03 — UI de combate mínima · 2026-11-29 · PR #4
**Feito:** Tela DOM/CSS mínima de combate conectada ao motor da T02 (`src/ui/combat/screen.ts`, `src/ui/combat/render.ts`, `src/ui/format.ts`, `src/ui/theme.css`, `src/ui/main.ts`), `gameData` exportado em `src/data/index.ts`, `previewEnemyAttack` adicionado ao motor e `startCombat` retornando `{ state, events }`. Inclui mira por clique com troca automática ao matar alvo, atalhos `1-9` e `E`, log dos últimos 8 eventos, erros não bloqueantes por 1,5 s, layout responsivo em 390 px sem rolagem lateral e painel de fim de combate com reinício por nova seed.
**Decisões:** `index.html` agora mantém apenas o SDK da VibeJam e `<main id="app">`, com toda a estilização em `src/ui/theme.css` usando variáveis CSS. Cada carta e inimigo expõe `data-uid` e `screen.ts` centraliza eventos em `onEvents(events)` para facilitar animações na T14.
**Testes:** 35 testes passando (5 novos em `src/ui/format.test.ts` cobrindo `formatCardType`, `formatStatus`, `formatIntent`, `formatEvent` e `formatFailure`; +2 em `src/engine/combat.test.ts` cobrindo eventos iniciais do `startCombat` e `previewEnemyAttack`). Validado manualmente no navegador sem erros de console: desktop 1280px até vitória (`seed=42`, Vitória! +15 de ouro em 3 turnos) e mobile 390px sem overflow lateral até derrota (`seed=99`, Derrota em 7 turnos).
**Pendências:** Próxima tarefa (T04) precisa do Alvinho: conta/projeto no Cloudflare Pages e ID definitivo do jogo na VibeJam.

## T02 — Motor de combate · 2026-11-29 · PR #3
**Feito:** Motor puro de combate em `src/engine/combat.ts` (`startCombat`, `playCard`, `endTurn`), RNG serializável em `src/engine/rng.ts` (`getState` e `restoreRng`), `GameData` e novos campos de configuração (`maxHandSize` e `status.weak.decayPerTurn`) em `src/engine/types.ts` e `src/data/config.json`. Todo estado é imutável, serializável em JSON e emite `CombatEvent[]` para a futura UI.
**Decisões:** Veneno e Queimadura são resolvidos no início do turno do portador antes de zerar o bloqueio do turno anterior, para que o bloqueio absorva Queimadura e seja ignorado por Veneno conforme a regra. A carta jogada entra no descarte após resolver seus efeitos, evitando que cartas de compra (`draw`) recomprem a si mesmas quando a pilha de compra está vazia.
**Testes:** 28 testes passando no total (16 novos em `src/engine/combat.test.ts` usando fixtures próprias cobrindo determinismo, compra/reshuffle, limite de mão, energia, alvos, bloqueio, Força/Fraqueza, Veneno, Queimadura, padrões `cycle`/`random`, morte no meio, vitória/ouro, derrota, imutabilidade e serialização JSON; +1 teste de `getState`/`restoreRng` em `src/engine/rng.test.ts`).
**Pendências:** nenhuma para o motor; UI mínima entra na T03.

## T01 — Scaffold · 2026-11-29 · PR #1
**Feito:** Projeto configurado com Vite, TypeScript estrito e Vitest, estrutura de três camadas (`src/engine`, `src/data`, `src/ui`), tipos dos JSON em `src/engine/types.ts`, RNG com seed (mulberry32) em `src/engine/rng.ts`, carregamento tipado dos dados em `src/data/index.ts`, tela mínima listando as cartas carregadas em `src/ui/main.ts`, `index.html` com SDK da VibeJam, workflow de CI no GitHub Actions, `.gitignore`, `CREDITS.md` e `public/models/.gitkeep`.
**Decisões:** `noUncheckedIndexedAccess: true` no `tsconfig.json` para maior segurança; `src/data/index.ts` também exporta mapas por ID (`cardsById`, `enemiesById`, `itemsById`) para facilitar consultas no motor; `npm run test` executa `vitest run` para encerrar limpo no CI.
**Testes:** 11 testes passando (7 cobrindo determinismo e validações do RNG em `src/engine/rng.test.ts`; 4 cobrindo integridade de `cardId`, `startingDeck` e unicidade de IDs em `src/data/index.test.ts`).
**Pendências:** ID definitivo do jogo no SDK da VibeJam (ainda `SEU_ID`, previsto para a T04).

## T00 — Setup do repositório · 2026-11-29 · commit inicial
**Feito:** GDD em `docs/GDD.md`, fluxo de trabalho em `GEMINI.md`, `ROADMAP.md`, `TASK_ATUAL.md` com a T01, e o primeiro lote de dados em `src/data/` (config, 5 cartas, 2 inimigos, 3 itens).
**Decisões:** 4º cliente = Colecionador. Tema visual = aconchegante na cidade/loja, sombrio na dungeon. Item equipado vira carta (provisório).
**Testes:** nenhum ainda.
**Pendências:** as listadas acima.
