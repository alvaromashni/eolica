# Task atual: T16 — Funcionários (idle: Balconista e Aprendiz) [Cortável]

**Status:** começa depois do merge do PR da T14 (#29) e **só se o Alvinho confirmar que não vai cortar**.
**Branch:** `task/16-funcionarios`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md`, `docs/GDD.md`, `LOG.md` (T14 e T15).

## Contexto
No `ROADMAP.md`, a T16 é a última tarefa da Fase 4 (marcada como **cortável** se o tempo da jam apertar). Com o loop completo (3 dungeons, 25 cartas, 20 itens, loja 2D/3D, áudio e juice) pronto, os dois funcionários adicionam progressão idle leve entre runs **sem substituir** a diversão principal do combate e da negociação manual na loja:
- **Balconista (`balconista`):** ao terminar uma run (vitória ou derrota), vende automaticamente até `maxItemsPerRun` itens de raridades permitidas (`common` / `uncommon`) que estavam parados no estoque, por `Math.floor(item.baseValue * priceMultiplier)` (ex.: `0.75`, abaixo do teto manual da loja, para que vender na mão continue rendendo mais).
- **Aprendiz (`aprendiz`):** ao terminar uma run, coleta uma pequena renda/achado passivo de ouro (`passiveGoldPerRun`, escalando por nível) **e** ao abrir a loja (`startShop` / `startShop3d`) pré-preenche automaticamente a vitrine com os itens de maior valor do estoque até `showcaseSize` (sem impedir o jogador de trocar ou ajustar preços).

## 1. Dados (`src/data/staff.json`)
- Criar `src/data/staff.json` com todos os números de balanceamento (nenhum número no TypeScript):
  - `staff`: lista de funcionários (`id: 'balconista' | 'aprendiz'`, `name`, `description`, `hireCost`, `maxLevel`, `levels`: por nível `{ level, cost, ... }`):
    - `balconista`: `maxItemsPerRun` (ex.: nível 1 → 2 itens, nível 2 → 4 itens), `allowedRarities: ["common", "uncommon"]`, `priceMultiplier` (ex.: `0.75` → `0.85`).
    - `aprendiz`: `passiveGoldPerRun` (ex.: nível 1 → 20 ouro, nível 2 → 40 ouro), `autoStockShowcase: true`.
- Adicionar tipos estritos em `src/engine/types.ts` e validar `staff.json` em `src/data/index.ts` e `src/data/index.test.ts` (IDs únicos, custos positivos inteiros, `priceMultiplier` em `(0, 1]`, raridades válidas, níveis crescentes).

## 2. Motor puro (`src/engine/staff.ts` + integração em `profile.ts` / `city.ts` / `save.ts`)
- Adicionar campo opcional `staffLevels?: Record<string, number>` em `ProfileState` (100% compatível com saves v2 existentes sem migração; validar em `src/engine/save.ts` quando presente).
- Comandos puros e determinísticos (sem `Date.now()`):
  - `getStaffLevel(profile, staffId)` e `getNextStaffLevel(profile, staffConfig)`.
  - `hireOrUpgradeStaff(profile, city, staffId, data)` → valida menu `'upgrades'`, ouro suficiente e nível máximo; desconta ouro e incrementa `staffLevels[staffId]`.
  - `applyStaffBetweenRuns(profile, data)` → executa o Balconista (vende até `maxItemsPerRun` itens elegíveis do estoque pelo multiplicador) e o Aprendiz (soma `passiveGoldPerRun`), devolvendo `{ profile, report: { soldItemIds, goldFromSales, passiveGold, totalGold } }`. Integrado no ponto único de `applyRunResult` (ou logo após, idempotente via `lastAppliedRunKey`).
  - `autoFillShowcase(shop, data)` → usado quando o Aprendiz está contratado ao iniciar a loja, chamando `placeItem` do `shop.ts` (sem duplicar regras) até preencher `showcaseSize` com os itens mais valiosos do estoque.

## 3. UI wireframe (`src/ui/city/screen.ts`, `src/ui/run/screen.ts`)
- Em **Melhorias** (`renderUpgrades` de `src/ui/city/screen.ts`): adicionar seção `[data-role="staff-list"]` com cada funcionário (`[data-staff-id]`, `[data-level]`, `[data-cost]`, botão `[data-action="hire-staff"]` / `"Contratar"` ou `"Melhorar"`, e `[data-disabled-reason]` quando sem ouro ou nível máximo).
- No resumo pós-run na cidade (`renderSummary`): mostrar uma linha `[data-role="staff-summary"]` quando os funcionários renderam ouro/vendas.
- Disparar `audio.handleEvents('city', [{ kind: 'purchase' }])` ao contratar/melhorar funcionário.
- Sem CSS próprio: anotar marcadores novos em "Para a arte:".

## 4. Testes
- `src/engine/staff.test.ts`:
  - Contratação e evolução até nível máximo, rejeição por ouro insuficiente, menu errado ou nível máximo.
  - Balconista vende apenas raridades permitidas até `maxItemsPerRun` pelo multiplicador exato do JSON, nunca vendendo itens `rare`/`legendary`.
  - Aprendiz gera ouro passivo e pré-abastece a vitrine respeitando `showcaseSize` sem quebrar se o estoque estiver vazio.
  - Idempotência (aplicar o mesmo resultado de run duas vezes não duplica ouro dos funcionários) e determinismo.
- `src/engine/save.test.ts`: saves v2 sem `staffLevels` continuam carregando normalmente; save com `staffLevels` faz round-trip completo e rejeita IDs desconhecidos.
- `src/data/index.test.ts`: validação de `staff.json`.

## 5. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- No navegador (`npm run preview`): contratar Balconista e Aprendiz em Melhorias, completar uma run, ver o resumo dos funcionários na cidade e a vitrine pré-abastecida na loja (2D e `?mundo=3d`), sem erros no console.
- `LOG.md`, `ROADMAP.md` (T16 `[x]`) e `TASK_ATUAL.md` (checklist final da jam) atualizados.

## 6. Fora do escopo
Modelos 3D do Balconista e do Aprendiz na loja, animações, CSS (arte) e timers em tempo real fora do loop de runs (`Date.now()` / ganhos offline).
