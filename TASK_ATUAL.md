# Task atual: T13 — Conteúdo completo (Covil do Dragão, Floresta completa e balanceamento)

**Status:** começa depois do merge do PR da T12 (#22).
**Branch:** `task/13-conteudo-completo`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md`, `docs/GDD.md` seções 5, 6, 9 e 11, `scripts/balance-bot.mjs`, `LOG.md` (T08 e T09).

## Contexto
Hoje o jogo tem 2 dungeons (`cripta` → `floresta_viva`, liberada pelo chefe), 17 cartas (3 iniciais, 9 de loja, 5 de item), 9 inimigos (6 comuns/elites e 2 chefes), 15 itens (10 da Cripta, 5 da Floresta) e 3 eventos. O escopo do MVP no GDD (seção 11) é: ~25 cartas (12 iniciais ou de loja, 13 vindas de itens), 8 inimigos + 3 chefes, 20 itens (metade convertível), 3 dungeons.

O robô da T09 mostrou a Floresta difícil demais: 25% de vitórias, com 129 das 224 mortes em **combates comuns**. Esta task fecha o conteúdo e acerta essa curva.

**Regras de sempre:** tudo em JSON, nenhum número no TypeScript, todos os números novos são provisórios e vão listados em "Precisa do Alvinho:" no PR.

## 1. Covil do Dragão (3ª dungeon)
- `dungeons.json`: `covil_do_dragao`, com `unlock: { "kind": "bossDefeated", "dungeonId": "floresta_viva" }`, mesmo formato das outras.
- Tema (GDD 6): **resistência a fogo**. O dragão e seus lacaios aplicam muita Queimadura; o baralho que vence tem bloqueio alto e formas de lidar com Queimadura.
- **Inimigos:** 2 comuns, 1 elite e o chefe `dragao_anciao` (o objetivo final). Intenções variadas e legíveis: ataque pesado telegrafado, Queimadura, bloqueio e buff de Força.
- **Itens:** 5 itens do Covil (pelo menos 3 convertíveis), um conjunto de 2 para o Colecionador e o troféu lendário do chefe (`coracao_do_dragao` ou similar), convertível numa carta forte.
- **Eventos:** 1 evento do Covil e 1 evento novo da Floresta (a Floresta fica com 2).

## 2. Cartas até ~25
- Some 8 cartas para chegar a ~25 e fechar a proporção do GDD: as cartas dos itens novos (`source: "item"`) e 2 ou 3 de loja que abram estratégias (ex.: uma de defesa que escala, uma de Queimadura em área, uma de compra/energia).
- **Efeito novo só se precisar:** se lidar com Queimadura pedir algo que o motor não faz (ex.: `cleanse` que remove Queimadura e Veneno do jogador), acrescente **um** efeito em `combat.ts`, puro, com teste, descrição em português e suporte no formatador de eventos. Não crie status novos.
- Toda carta de loja e inicial nova tem `upgrade`. Adicione as de loja às ofertas do Ferreiro (ataque/defesa) ou da Torre (habilidade) no `city.json`.
- Revise os eventos de demanda do `shop.json` para cobrir as tags e conjuntos novos (ex.: um evento para o conjunto do Covil). Não mude a fórmula da loja.

## 3. Fim de jogo
- Vencer o `dragao_anciao` marca o jogo como zerado: `ProfileState.gameCompleted` (opcional, derivado de `defeatedBosses` ou gravado no mesmo ponto único do `applyRunResult`) e um resumo de vitória final na cidade (`[data-summary="game-completed"]`, wireframe) com runs feitas, perdidas e ouro total.
- O jogador continua podendo jogar depois (todas as dungeons abertas). Save v2 continua carregando sem migração; se precisar de campo novo, siga o padrão de campo opcional.

## 4. Balanceamento com o robô
- Estenda `scripts/balance-bot.mjs`:
  - Simula a **campanha**: Cripta até vencer, depois Floresta, depois Covil, levando o baralho, o ouro e as compras entre as runs (o robô compra 1 carta e 1 melhoria na cidade quando tem ouro, usa a fogueira para melhorar quando o HP está acima de 70%, equipa itens convertíveis de raridade rara ou maior e vende o resto).
  - Mantém também o modo atual (300 runs por dungeon com um baralho fixo) para comparar com a T09.
  - Reporta por dungeon: taxa de vitória, HP médio no fim, onde morre (comum/elite/chefe/evento) e, na campanha, quantas runs até vencer cada chefe.
- **Metas provisórias** (o Alvinho decide no fim): Cripta 70 a 85%; Floresta 45 a 60% com baralho de quem venceu a Cripta; Covil 30 a 45% com baralho de quem venceu a Floresta; em nenhuma dungeon os combates comuns causam mais da metade das mortes. Ajuste HP, dano e pesos de nó **só no JSON** até chegar perto, e explique cada mudança no PR.
- Na campanha, a média de runs até vencer o dragão deve caber no arco do GDD 9 (mais de 10 minutos de jogo). Calcule com ~3 minutos por run e escreva o resultado no PR.

## 5. Testes
- `src/data/index.test.ts`: contagens mínimas do MVP (≥ 24 cartas, ≥ 8 inimigos comuns/elites, 3 chefes, ≥ 20 itens com ≥ 10 convertíveis, 3 dungeons, ≥ 1 evento por dungeon); toda referência cruzada (`cardId`, encontros, `drops.boss.itemId`, `set` com pelo menos 2 itens, ofertas da cidade, eventos por dungeon, `unlock.dungeonId`) existe; a cadeia de desbloqueio é Cripta → Floresta → Covil, sem ciclo.
- `combat.test.ts`: o efeito novo, se houver.
- `run.test.ts` / `profile.test.ts`: desbloqueio encadeado até o Covil; vencer o dragão marca o jogo como zerado uma vez só; determinismo por seed no Covil.
- `save.test.ts`: um save v2 de antes desta task carrega igual.

## 6. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- `node scripts/balance-bot.mjs` roda sem erro e o PR traz a tabela dos dois modos (por dungeon e campanha), antes e depois dos ajustes.
- No navegador: com um save que já venceu a Floresta, entrar no Covil, jogar até o dragão, vencer (use `?seed=`) e ver o resumo final na cidade. Sem erro no console.
- "Para a arte:" lista todos os ids novos (inimigos, cartas, itens) e os `data-*` novos.
- `LOG.md`, `ROADMAP.md` (T13 `[x]`) e `TASK_ATUAL.md` com a T15 (Áudio) detalhada no mesmo formato, "Começa depois do merge do PR da T13". A T14 é da arte: pule-a.

## 7. Fora do escopo
Sprites, ícones, ilustrações e CSS (arte), juice (T14), áudio (T15), funcionários (T16), status novos, relíquias e qualquer mudança na fórmula da loja.
