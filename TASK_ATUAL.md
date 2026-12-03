# Task atual: T09 — Progressão entre dungeons, Floresta Viva e melhoria de cartas

**Status:** em andamento.
**Branch:** `task/09-progressao`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `docs/GDD.md` seções 3, 5.1, 5.2, 5.6, 6 e 9.

## Objetivo

Hoje o loop Cidade → Portão → run → loot → loja → cidade já funciona (T08), mas só existe uma dungeon, o desbloqueio de dungeon é comprado com ouro e a fogueira só cura. Esta task faz três coisas:

1. **Progressão:** derrotar o chefe de uma dungeon libera a próxima (GDD 9: "Derrota o chefe da Cripta, libera a Floresta").
2. **Floresta Viva mínima e jogável**, para que o desbloqueio leve a algum lugar. O conteúdo completo dela fica na T13.
3. **Melhoria de cartas** (GDD 5.2 e 5.6): a fogueira oferece "curar ou melhorar uma carta" e o Ferreiro vende melhorias.

## 1. Progressão por chefe derrotado

**Arquivos:** `src/engine/types.ts`, `src/engine/profile.ts`, `src/engine/city.ts`, `src/engine/run.ts`, `src/data/dungeons.json`, `src/data/city.json`, `src/engine/save.ts`, `src/data/save.json`, `src/ui/city/screen.ts`, `src/ui/run/screen.ts`.

- Troque o desbloqueio pago (`Dungeon.unlock: string | null` + `city.json > dungeonUnlocks`) por uma condição declarada no JSON da dungeon:
  ```jsonc
  "unlock": null                                   // aberta desde o início
  "unlock": { "kind": "bossDefeated", "dungeonId": "cripta" }
  ```
  Deixe o tipo como união discriminada (`kind`) para caber outras condições no futuro. Remova `dungeonUnlocks` do `city.json` e o comando/botão de "Desbloquear com ouro". O carregador deve falhar se `unlock.dungeonId` não existir.
- Acrescente ao `ProfileState` (campos opcionais, como os da T08):
  - `defeatedBosses: string[]`: ids das dungeons cujo chefe já foi derrotado, sem repetição;
  - `runsCompleted: number` e `runsLost: number`.
- Quando a run termina em vitória contra o chefe, o resultado aplicado ao perfil (`applyRunResult` ou equivalente, **num único ponto**) registra a dungeon em `defeatedBosses` e soma `runsCompleted`. Derrota soma `runsLost`. Aplicar o mesmo resultado duas vezes (por exemplo, depois de restaurar um save) não pode registrar nada duas vezes.
- `isDungeonUnlocked(profile, dungeon, data)` passa a avaliar a condição. Desbloquear é automático: não existe ação de compra.
- O resumo da run (`RunResultSummary`) ganha `unlockedDungeonIds: string[]` com as dungeons que **acabaram** de ser liberadas por essa run, para a cidade avisar ("A Floresta Viva foi liberada!").
- No Portão (wireframe), dungeon bloqueada aparece desabilitada com `data-locked="true"` e `data-disabled-reason` em português vindo de uma função do motor (ex.: "Derrote o chefe da Cripta"). Dungeon liberada nesta run ganha `data-new="true"` até a próxima entrada no Portão (guarde isso no `CityState`, que é salvo).
- **Save:** suba a versão em `save.json` (1 → 2) e escreva a migração v1 → v2 em `save.ts`: `unlockedDungeons` antigo vira desbloqueio válido (mantenha o que o jogador já tinha liberado), `defeatedBosses` começa vazio, contadores em 0. Saves v1 de teste continuam carregando.

## 2. Floresta Viva mínima

**Arquivos:** `src/data/dungeons.json`, `enemies.json`, `items.json`, `cards.json`, `events.json`, `customers.json` se precisar, `src/data/index.test.ts`.

Tema (GDD 6): baralho de **veneno e defesa**. Conteúdo mínimo, todo em JSON, usando só os efeitos e intenções que o motor já suporta:

- `dungeons.json`: entrada `floresta_viva`, com `unlock: { "kind": "bossDefeated", "dungeonId": "cripta" }`, mesmo formato da Cripta (andares, pesos, encontros, drops, ouro de baú, cura da fogueira, `cardRewardCount`).
- **Inimigos** (`dungeon: "floresta_viva"`): 3 normais, 1 elite e 1 chefe. Sugestão de identidade, ajuste os números: um que envenena, um que bloqueia muito, um que se fortalece (`buff strength`), um elite tanque e o chefe **Mãe-Raiz** (`mae_raiz`), que alterna bloqueio alto, ataque e veneno. Eles devem ser mais fortes que os da Cripta.
- **Itens** (`dungeon: "floresta_viva"`): 5 itens, com pelo menos 1 por raridade de `common` a `rare`, tags e `set` coerentes com a loja (pelo menos um item com tag `magico` e um conjunto de 2 itens para o Colecionador), e o lendário do chefe `coracao_da_mae_raiz`, convertível numa carta nova.
- **Cartas:** só as cartas que os itens convertíveis novos precisam (`source: "item"`), mais 1 ou 2 cartas de loja de veneno/defesa adicionadas às ofertas do Ferreiro ou da Torre no `city.json`.
- **Eventos:** 1 evento novo da Floresta. Hoje `run.ts` sorteia entre todos os eventos (`rng.pick(data.events)`): adicione um campo `dungeon` em cada evento e filtre o sorteio pela dungeon da run.
- Os drops já filtram itens por `item.dungeon` em `run.ts`; mantenha assim e cubra com teste.
- Todos os números são **provisórios**: liste-os no PR em "Precisa do Alvinho" para ele balancear.
- Sem sprites, ícones ou arte: inimigos sem sprite usam o `FALLBACK` que já existe em `src/ui/art/sprites.ts`. Liste os ids novos em **"Para a arte:"** no PR.

## 3. Melhoria de cartas

**Arquivos:** `src/engine/types.ts`, `src/data/cards.json`, `src/data/index.ts`, novo `src/engine/cards.ts`, `src/engine/run.ts`, `src/engine/city.ts`, `src/data/city.json`, `src/ui/run/screen.ts`, `src/ui/city/screen.ts`.

- Em `cards.json`, cada carta pode ter um campo opcional `upgrade` com o que muda: `{ "cost"?: number, "effects"?: Effect[], "description": string }`. Dê `upgrade` às cartas iniciais e de loja (valores provisórios, ganho visível como +3 de dano, +3 de bloqueio, −1 de custo). Cartas lendárias podem não ter.
- **Representação:** a versão melhorada é a carta de id `"<id>+"` (ex.: `"golpe+"`), nome `"<nome>+"`. Gere essas definições **num único ponto** (`src/engine/cards.ts`, usado por `src/data/index.ts` ao montar `cardsById`), juntando a base com o `upgrade`. Assim baralho, combate, save e telas continuam lidando com strings e `cardsById.get(id)` sem mudança. Acrescente `upgraded?: boolean` e `baseId?: string` ao tipo `Card`. Uma carta `+` não pode ser melhorada de novo. Cartas `+` **não** entram no sorteio da recompensa "1 entre 3" (`run.ts` hoje percorre todo o `cardsById`), nem nas ofertas de compra, nem no `startingDeck`; teste isso.
- Função pura `upgradeCardInDeck(deck, index, data)` que troca a carta na posição pelo id `+` e falha com motivo (`not_upgradable`, `already_upgraded`, `invalid_index`).
- **Fogueira:** o nó passa a oferecer duas opções, como no GDD 5.2: curar (comportamento atual) **ou** melhorar uma carta do baralho da run. Novo comando em `run.ts` (ex.: `upgradeAtCampfire(run, deckIndex, data)`); só uma das duas ações por fogueira. A melhoria feita na run vale para o baralho permanente se a run terminar em vitória e se perde na derrota, seguindo a mesma regra das cartas temporárias que já existe (confira em `profile.ts` e mantenha um único ponto).
- **Ferreiro:** novo serviço "Melhorar carta" no `city.json` (preço por raridade, provisório), comando puro em `city.ts` que cobra o ouro e melhora a carta no `ProfileState.deck`, com falhas por ouro, índice ou carta não melhorável.
- **Wireframe:** na fogueira, botões `[data-action="rest"]` e `[data-action="upgrade-card"]` e a lista do baralho com `[data-card-id][data-deck-index]`; no Ferreiro, a seção `[data-menu="blacksmith-upgrade"]` com `[data-cost]` e `[data-disabled-reason]`. Cartas `+` ganham `data-upgraded="true"`. Não edite `render.ts`, CSS ou arte: se a carta precisar mostrar o `+` de outro jeito, anote em "Para a arte:".

## 4. Testes (Vitest)

- `city.test.ts` / `profile.test.ts`: vencer o chefe da Cripta registra `defeatedBosses`, soma `runsCompleted`, libera a Floresta e preenche `unlockedDungeonIds`; vencer de novo não duplica nada; derrota soma `runsLost` e não libera; Portão recusa dungeon bloqueada com o motivo certo.
- `save.test.ts`: migração v1 → v2 (incluindo um perfil v1 com `unlockedDungeons`); round-trip v2 com `defeatedBosses`, contadores, `data-new` da cidade e cartas `+` no baralho, na mão e no descarte de um combate em andamento; save com carta `+` de base inexistente é rejeitado.
- `cards.test.ts` (novo): geração das cartas `+` (custo, efeitos, nome, descrição, `upgraded`, `baseId`), carta sem `upgrade` não gera `+`, `upgradeCardInDeck` com todos os motivos de falha, imutabilidade.
- `run.test.ts`: fogueira cura **ou** melhora (não as duas), melhoria some na derrota e fica na vitória, combate usa os valores da carta `+`.
- `index.test.ts`: todas as referências novas (inimigos e chefe nos encontros da Floresta, itens e `cardId`, eventos, ofertas do `city.json`, `unlock.dungeonId`) existem; drops de uma dungeon só trazem itens dela.
- Determinismo: mesma seed gera o mesmo mapa e os mesmos drops da Floresta.
- Teste de fluxo: cidade → Cripta → vitória no chefe → loja → cidade com aviso da Floresta → Portão → run na Floresta com o perfil atualizado.
- Nenhum número de balanceamento novo no TypeScript: tudo no JSON.

## 5. Pronto quando

- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- No navegador (`npm run dev`): começar uma save nova, ver a Floresta bloqueada no Portão com o motivo, vencer a Cripta (use `?seed=` para acelerar), ver o aviso na cidade, entrar na Floresta e jogar até o chefe. Usar a fogueira para melhorar uma carta e ver o `+` no combate. Melhorar uma carta no Ferreiro. Recarregar a página na cidade, no mapa da Floresta e no meio de um combate com carta `+`: tudo volta igual.
- Rodar 300 runs com o robô simples de balanceamento da T08 (primeiro caminho, primeira carta jogável, primeira recompensa) na Cripta e, com um baralho que já venceu a Cripta, na Floresta. Coloque as taxas de vitória e onde o robô morre no PR. Se o robô não estiver no repo, crie-o em `scripts/` (rodando via Vitest ou `node`, sem dependência nova) e comite.
- No mesmo PR: entrada no topo do `LOG.md`, T09 marcada `[x]` no `ROADMAP.md` e `TASK_ATUAL.md` trocado pela próxima tarefa de lógica do roadmap (T10, controle em primeira pessoa: lógica), detalhada no mesmo formato, com o status "Começa depois do merge do PR da T09".
- PR para o `main` com título `T09: Progressão, Floresta Viva e melhoria de cartas`, descrição com "Precisa do Alvinho:" (números provisórios e robô), "O que foi feito", "Como testar" e "Para a arte:" (ids novos de inimigos, itens e cartas, e os `data-*` novos).

## 6. Fora do escopo

Covil do Dragão, conteúdo completo da Floresta (T13), relíquias, funcionários/idle (T16), cidade e loja 3D, CSS, `render.ts`, `palette.*`, `art/**`, sprites, ícones, animação, áudio, login, analytics e qualquer save fora do `localStorage`. Achou algo fora do escopo? Anote em "Ideias e pendências" no `LOG.md`.
