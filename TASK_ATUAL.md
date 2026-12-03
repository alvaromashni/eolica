# Task atual: T11 — Loja 3D: lógica (vitrine nas prateleiras, preços e atendimento)

**Status:** começa depois do merge do PR da T10b (#18).
**Branch:** `task/11-loja-3d-logica`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md`, `docs/GDD.md` seção 5.5, `docs/tasks/A02-cena-3d-da-loja.md` seção 4 (API `WorldScene`), `LOG.md` (T07 e T10b).

## Contexto
A T07 entregou a economia pura da loja (`src/engine/shop.ts`) e a T10b entregou o hub 3D da cidade (`src/ui/world/hub.ts`), portas bloqueantes (`src/engine/doors.ts`) e simulação de NPCs (`src/engine/townNpcs.ts`) que já emite `npcEnteredShop`, `npcAtShelf`, `npcAtCounter` e `npcLeftShop`. Hoje, ao voltar de uma vitória na dungeon, o jogo abre a loja em DOM (`src/ui/shop/screen.ts`).

**Atenção importante sobre os espaços das prateleiras:** na cena 3D (`src/ui/world/scene.ts`), existem **9 espaços de prateleira** (`setShelfItem(slot, itemId)` com `slot` de `0` a `8`, 3 por prateleira), enquanto `world.json` hoje só conhece as **3 prateleiras** (`id: "1"`, `"2"`, `"3"`). A T11 precisa modelar os 9 espaços individuais para o jogador conseguir mirar e escolher o espaço exato onde colocar/retirar o item e ajustar o preço.

## 1. Dados
- `world.json`: adicionar/expandir os 9 espaços de prateleira (`shelfSlots`, índices `0..8`, com `position` e `radius` alinhados à cena 3D) ou interativos individuais de espaço, mantendo compatibilidade com os testes existentes e validando tudo no carregador.
- `shop.json` / `config.json`: reutilizar os parâmetros econômicos de `shop.json` (sem duplicar números) e usar a mesma flag `world3d.enabled` / `?mundo=3d` para decidir entre loja 3D e loja DOM.

## 2. Ponte pura Loja 3D ↔ Economia (`src/engine/shop3d.ts`)
- Reaproveitar 100% das regras de `src/engine/shop.ts` (não reescrever fórmula de teto, reação, pechincha ou bônus de conjunto).
- Mapear os `showcaseSlots` do perfil para os 9 espaços (`0..8`) da loja 3D: colocar item do estoque num espaço mirando nele, retirar item de volta ao estoque, ajustar preço na etiqueta do espaço.
- Integrar a fila de clientes da `ShopState` com os NPCs de `townNpcs.ts`: quando a loja abre (pós-vitória), os clientes entram pela porta, vão até um item exposto, emitem evento de reação ao preço (para o balão da arte) e, quando decidem comprar ou pechinchar, vão até o balcão (`npcAtCounter`) aguardando interação do jogador.
- Emitir eventos puros para a UI/arte: `shelfItemPlaced`, `shelfItemRemoved`, `priceChanged`, `customerReacted` (com `reaction` e `uid`), `customerWaitingAtCounter`, `saleCompleted`, `counterofferStarted`, `shopFinished`.
- Estado serializável e determinístico por seed.

## 3. Controlador wireframe da Loja 3D (`src/ui/world/shop3d.ts` e integração em `src/ui/run/screen.ts`)
- Quando `world3d.enabled` ou `?mundo=3d` estiver ativo e `shopState !== null`, abrir a loja em primeira pessoa na cena 3D (`createWorldScene`) em vez da tela DOM:
  - Mirar num espaço vazio da prateleira + `E`/clique abre seletor wireframe de itens do estoque para colocar ali (`scene.setShelfItem(slot, itemId)`).
  - Mirar num espaço ocupado + `E`/clique abre controle wireframe da etiqueta de preço (`+`/`-`/retirar item), expondo `data-slot`, `data-item-id`, `data-price`.
  - Mirar no cliente no balcão (ou no balcão com cliente esperando) + `E`/clique conclui venda ou abre balão wireframe de pechincha (aceitar/recusar contraproposta).
  - Botão/ação de "Encerrar loja" (ou interagir com o balcão/porta quando a fila acabar) chama `finishShop` e volta à cidade 3D com `applyShopResult`.
- Sem `world3d.enabled` e sem `?mundo=3d`, a loja continua 100% em DOM como hoje.
- Não mexer em `scene.ts`, `layout.ts`, CSS, materiais, luz nem modelos. Anotar o que faltar de visual (etiquetas 3D, balões flutuantes) em "Para a arte:".

## 4. Testes
- `src/engine/shop3d.test.ts`: colocação/remoção nos 9 espaços respeitando `showcaseSlots`, ajuste de preço, sincronização com `shop.ts`, fluxo completo de cliente (entra → olha prateleira → reage → balcão → venda/pechincha → sai), encerramento da loja e round-trip JSON.
- Teste de controlador sem WebGL (com `WorldScene` falsa): colocar item chama `scene.setShelfItem(slot, itemId)`, atender cliente no balcão atualiza ouro e remove o item da prateleira, encerrar loja devolve `ShopResult` e volta à cidade.
- `src/data/index.test.ts`: validação dos 9 espaços de prateleira em `world.json`.

## 5. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- Em `?mundo=3d`: vencer uma run (ou abrir loja com estoque), colocar itens nas prateleiras mirando nos espaços, ajustar preços, ver clientes entrando, reagindo e comprando/pechinchando no balcão, encerrar a loja e voltar à cidade 3D com ouro atualizado. Sem erro no console em 1280×800 e 390×844.
- Sem a flag, a loja DOM continua idêntica.
- `LOG.md`, `ROADMAP.md` (T11 `[x]`) e `TASK_ATUAL.md` (T12 detalhada, "Começa depois do merge do PR da T11").

## 6. Fora do escopo
Etiquetas 3D estilizadas, balões de reação sobre a cabeça dos clientes, partículas de moeda e CSS da loja 3D (T11a — arte), carregamento de `.glb` (T12), áudio (T15).
