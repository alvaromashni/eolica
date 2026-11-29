# Task atual: T05 — Mapa da dungeon

**Status:** Começa depois do merge do PR da T04 (#6).
**Branch:** `task/05-mapa-dungeon`
**Referência:** `GEMINI.md` (fluxo e regras), `docs/GDD.md` seções 5.1, 5.2 e 7.

## Objetivo
Implementar a geração determinística do mapa de nós da dungeon em `src/engine/` (com testes), a tela 2D do mapa em `src/ui/` e a recompensa pós-combate de escolher 1 entre 3 cartas (ou pular), ligando nós de combate, elite, baú, evento, fogueira e chefe.

## Fazer
1. **Dados (`src/data/`):** criar `dungeons.json` (com a dungeon `cripta`, seguindo GDD seção 7: 6 a 8 nós, pesos por tipo, pool de inimigos, chefe) e adicionar os tipos correspondentes (`Dungeon`, `MapNode`, `MapNodeType`, `DungeonMapState`) em `src/engine/types.ts` e `src/data/index.ts`.
2. **Motor do mapa (`src/engine/map.ts`):**
   - `generateDungeonMap(seed, dungeon, data)` gerando de 6 a 8 camadas/nós com 2 a 3 caminhos ramificados convergindo no **Chefe** no final, usando `Rng` serializável.
   - Tipos de nó: `combat`, `elite`, `chest`, `event`, `campfire`, `boss`.
   - Navegação pura: listar nós acessíveis a partir da posição atual, avançar para um nó conectado, marcar nó como concluído.
   - Recompensa pós-combate no motor: sortear 3 cartas distintas (via `Rng`) para escolha de 1 entre 3 (ou pular), adicionando a carta escolhida ao baralho da run.
   - Fogueira: curar 30% do HP máximo ou melhorar uma carta (ou estrutura mínima de melhoria).
   - Evento: texto simples com 2 escolhas com efeito mecânico puro.
3. **Testes (`src/engine/map.test.ts`):** determinismo por seed, conectividade (todo nó alcançável leva ao chefe), limites de nós/caminhos, navegação válida/inválida, escolha de 1 entre 3 cartas e fogueira.
4. **UI do mapa (`src/ui/map/`):** tela DOM/CSS 2D mostrando o grafo/camadas de nós com caminhos conectados, destacando nós disponíveis, concluídos e atual; clicar em um nó abre o encontro correspondente (combate, fogueira, baú, evento ou chefe) e retorna ao mapa após concluir.

## Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- É possível percorrer uma dungeon inteira do primeiro nó até o chefe no navegador, mantendo o HP e o baralho entre combates e escolhendo 1 entre 3 cartas após vencer.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` (com a T06 detalhada) atualizados no mesmo PR.

## Fora do escopo
Mochila e vender/equipar (T06), loja (T07), cidade e save em `localStorage` (T08), Three.js (T10).
