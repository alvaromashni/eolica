# Task atual: T06 — Mochila e vender/equipar

**Status:** Começa depois do merge do PR da T05 (#7).
**Branch:** `task/06-mochila-vender-equipar`
**Referência:** `GEMINI.md` (fluxo e regras), `docs/GDD.md` seções 3, 5.3, 5.4 e 7.

## Objetivo
Implementar o pilar central do jogo no motor e na UI 2D: itens dropam de combates, elites, baús e chefes para a **mochila** (com limite de espaços e escolha de descarte quando cheia); morrer na dungeon perde a mochila mantendo o baralho base; e, ao concluir a run com vitória, o jogador decide para cada item convertível entre **Vender** (vai para o estoque da loja) ou **Equipar** (converte em carta permanente no baralho, isolado em um único ponto do motor).

## Fazer
1. **Dados (`src/data/items.json`):** expandir o lote inicial de itens (incluindo itens comuns, incomuns, raros e o lendário do `rei_ossudo`, alguns com `cardId` convertível e outros `null`) e garantir no `src/data/index.test.ts` que todo `cardId` existe em `cards.json`.
2. **Motor da mochila (`src/engine/backpack.ts`):**
   - Estado serializável `{ capacity, items: string[] }` (começa com `config.backpack.startSlots`).
   - `addItem(backpack, itemId)`: adiciona se houver espaço; se cheia, devolve estado pendente de descarte (`full`).
   - `replaceItem(backpack, replaceIndex, newItemId)` e `discardItem(backpack, index)`.
   - `clearBackpack(backpack)`: usado na morte (perde a mochila, mantém o baralho base).
3. **Conversão centralizada (`src/engine/equip.ts` ou ponto único em `run.ts`):**
   - `convertItemToDeck(item, deck)`: ponto único que transforma item convertível (`item.cardId !== null`) em carta permanente no baralho (fácil de trocar caso o Alvinho decida por relíquias depois).
   - Fase pós-vitória de **Vender ou Equipar** na run: separa cada item da mochila em `toSell` (estoque para a loja da T07) ou `equipped` (vai para o baralho permanente).
4. **Testes (`src/engine/backpack.test.ts` e `src/engine/run.test.ts`):** limite de slots, troca/descarte quando cheia, perda da mochila na derrota mantendo baralho base, conversão de item convertível em carta, item não convertível indo só para venda, serialização JSON.
5. **UI (`src/ui/`):**
   - Indicador da mochila no topo da run (`Mochila X/6`) abrindo grade dos itens coletados.
   - Modal/painel de descarte quando tentar coletar um item com a mochila cheia.
   - Tela de **Vender ou Equipar** ao vencer o chefe: lista os itens trazidos com botões **"Vender"** (mostrando valor base) e **"Equipar"** (para convertíveis, mostrando a carta resultante), antes do resumo final.

## Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- Dá para coletar itens na dungeon, descartar quando a mochila enche, perder a mochila ao morrer e decidir entre vender/equipar ao derrotar o chefe em 1280 px e 390 px.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` (com a T07 detalhada) atualizados no mesmo PR.

## Fora do escopo
Fase de vendas na loja e clientes (T07), cidade e save em `localStorage` (T08), Three.js (T10).
