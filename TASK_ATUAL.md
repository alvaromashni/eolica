# Task atual: T01 — Scaffold

**Status:** pronta para começar.
**Branch:** `task/01-scaffold`
**Referência:** `GEMINI.md` (fluxo e regras), `docs/GDD.md` seções 7 e 12.

## Objetivo
Deixar o projeto rodando com a estrutura de três camadas, os dados iniciais tipados e o CI verde, para as próximas tarefas só adicionarem código.

## Fazer
1. Projeto Vite + TypeScript (`strict: true`) + Vitest. Scripts: `dev`, `build`, `preview`, `test`, `typecheck`.
2. Estrutura:
   ```
   src/
     engine/   (lógica pura; por enquanto só rng.ts e types.ts)
     data/     (JSONs já existem: config, cards, enemies, items)
     ui/       (main.ts que mostra "Carregando..." e depois a lista de cartas carregadas)
   public/models/  (vazio, com .gitkeep)
   ```
3. `src/engine/types.ts`: tipos de `Card`, `Effect`, `Enemy`, `Intent`, `Item`, `Config`, seguindo os JSON de `src/data/` e o GDD seção 7.
4. `src/engine/rng.ts`: RNG com seed (por exemplo mulberry32), com `next()`, `int(min, max)`, `pick(array)`, `shuffle(array)`. Testes provando que a mesma seed gera a mesma sequência.
5. `src/data/index.ts`: importa os JSON e exporta tipado. Um teste que valida que todo `cardId` de item existe em `cards.json` e todo id do `startingDeck` existe.
6. `index.html` com o SDK da VibeJam no `<head>`, com o ID provisório:
   `<script src="https://vibejam.dev/sdk/v1/vibejam.js" data-game="SEU_ID" defer></script>`
7. GitHub Actions (`.github/workflows/ci.yml`) rodando `npm ci`, `npm run typecheck`, `npm run test` e `npm run build` em push e PR.
8. `.gitignore` (node_modules, dist) e `CREDITS.md` listando Vite, TypeScript e Vitest.

## Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam localmente e no CI.
- `npm run dev` mostra a lista das 5 cartas lidas do JSON.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` (agora com a T02 detalhada) atualizados no mesmo PR.

## Fora do escopo
Combate, telas do jogo, Three.js, deploy.
