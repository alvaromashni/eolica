# Task atual: T10b — Cidade 3D: lógica

**Status:** Começa depois do merge do PR da T10 (#17).
**Branch:** `task/10b-cidade-3d-logica`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md`, `docs/GDD.md` seções 4 e 5.6, `src/ui/world/scene.ts`.

## Objetivo
Implementar a simulação pura dos NPCs na avenida (rotas de ida e volta, entrada e saída da loja, desvio do jogador) em `src/engine/`, totalmente testável sem Three.js e determinística via `Rng`, e ligar as interações da cidade 3D (portas da loja, do ferreiro, da torre do mago e portão da dungeon) ao fluxo de menus/telas que já existe.

## Fazer
1. **Dados (`src/data/world.json` e/ou `city-npcs.json`):**
   - Rotas/waypoints da avenida e da entrada da loja, velocidade de caminhada dos NPCs, distância de desvio do jogador e intervalo de spawn.
   - Interativos dos prédios da avenida (`blacksmith`, `mage_tower`, `gate`, além de `loja_porta`) com coordenadas no `world.json`.
2. **Motor de NPCs (`src/engine/townNpcs.ts`):**
   - Estado serializável dos NPCs (`id`, `customerId`, `position: { x, z }`, `heading`, `walking`, `route`, `waypointIndex`, `rngState`).
   - `createTownNpcsState(seed, world, config)` e `stepTownNpcs(state, dt, playerPos, world, config)`: move NPCs pelos waypoints, alterna entre passear na avenida e entrar/sair da loja, desvia suavemente quando o jogador está na frente e expõe posições prontas para `scene.moveNpc` e como alvos `extra` para `findInteractable`.
3. **Ligação com os fluxos da cidade (`src/ui/world/` / `src/ui/city/`):**
   - Ao interagir com a porta do Ferreiro, Torre do Mago, Portão da dungeon ou balcão/porta da loja, abrir o menu/fluxo correspondente (reaproveitando os comandos puros de `src/engine/city.ts` e `src/ui/city/screen.ts`).
   - Pausar captura de pointer lock enquanto um menu DOM está aberto e retomar ao fechar.
4. **Testes (`src/engine/townNpcs.test.ts` e `src/data/index.test.ts`):**
   - Determinismo por seed, avanço de waypoints, desvio do jogador sem sobreposição, entrada/saída da loja, serialização JSON e validação dos novos dados.

## Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- NPCs na prévia 3D usam `stepTownNpcs` em vez do loop hardcoded em `preview.ts`, desviam do jogador e interagir com os prédios abre os menus correspondentes.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` (com a T11 detalhada) atualizados no mesmo PR.

## Fora do escopo
Cena 3D definitiva do ferreiro/torre/portão, iluminação, céu, vegetação, mãos e hotbar (T10a — arte), economia da loja 3D com prateleiras e balões (T11/T11a), CSS e áudio.
