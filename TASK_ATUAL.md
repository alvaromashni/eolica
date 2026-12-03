# Task atual: T10 — Controle em primeira pessoa: lógica

**Status:** Começa depois do merge do PR da T09 (#16).
**Branch:** `task/10-controle-primeira-pessoa`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho: sem CSS nem Three.js no motor), `ROADMAP.md` (decisão de câmera 30/11), `docs/GDD.md` seções 4 e 8.

## Objetivo
Implementar a lógica pura de movimento em primeira pessoa, colisão e detecção de interação em `src/engine/` (testável em Vitest sem Three.js nem DOM), alimentada por uma entrada abstrata `{ move: { x, y }, look: { dx, dy }, interact }`, além da camada de input em wireframe na UI (teclado WASD/setas, pointer lock do mouse e joystick virtual + arrasto no celular).

## Fazer
1. **Dados (`src/data/`):**
   - `controls.json`: velocidade de caminhada, aceleração/desaceleração, sensibilidade de rotação (yaw/pitch), limite de pitch vertical, alcance máximo de interação (em metros) e raio do jogador.
   - `colliders.json`: áreas caminháveis permitidas (interior da loja, vão da porta, avenida) e caixas de colisão (AABB) dos móveis/balcão/prateleiras, além dos pontos interativos (`id`, `kind`, posição/bounds) prontos para serem exportados/sincronizados com a cena 3D.
2. **Motor de primeira pessoa (`src/engine/fpController.ts`):**
   - Estado serializável `{ position: { x, z }, yaw, pitch, velocity: { x, z } }` e entrada abstrata `FpInput = { move: { x, y }, look: { dx, dy }, interact: boolean }`.
   - `stepFpController(state, input, dt, colliders, config)`: aplica rotação com clamp de pitch, aceleração/velocidade relativa ao `yaw`, e resolve colisão com áreas permitidas e AABBs (com deslizamento suave nas paredes, sem travar em quinas).
   - `findInteractable(state, interactables, maxDistance)`: retorna o alvo interativo mais próximo na mira dentro do alcance máximo (ray/cone simples em XZ/3D), ou `null`.
3. **Testes (`src/engine/fpController.test.ts` e `src/data/index.test.ts`):**
   - Movimento frente/trás/lateral coerente com `yaw`, clamp de `pitch`, velocidade máxima e frenagem.
   - Colisão bloqueia sair da área permitida e bloqueia atravessar móveis, permitindo deslizar ao longo de paredes.
   - `findInteractable` encontra alvo dentro do alcance/mira e retorna `null` fora do alcance ou olhando para o lado oposto.
   - Validação dos JSON (`controls.json` e `colliders.json`).
4. **Input na UI em wireframe (`src/ui/controls/`):**
   - Leitor de teclado (WASD / setas + `E`) e mouse com pointer lock no desktop, traduzindo para `FpInput`.
   - Joystick virtual à esquerda, arrasto à direita para olhar e botão de interagir (`[data-action="interact"]`, `[data-control="joystick"]`) em wireframe para celular.

## Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- Toda a física/colisão/interação roda em `src/engine/` sem importar Three.js nem DOM, com todos os números no JSON.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` (com a T10b detalhada) atualizados no mesmo PR.

## Fora do escopo
Cena 3D em Three.js, iluminação, céu, mãos do jogador, hotbar (T10a — arte), simulação de NPCs (T10b), CSS ou ícones.
