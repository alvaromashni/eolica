# Task atual: T10 — Controle em primeira pessoa: lógica

**Status:** começa depois do merge do PR da T09 (#16).
**Branch:** `task/10-controle-primeira-pessoa`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md` (decisão de câmera de 30/11), `docs/ARTE.md` seção da câmera (olho a 1,6 m, FOV 70°, mira no centro), `docs/tasks/A02-cena-3d-da-loja.md` seção 4 (API da cena), `LOG.md`.

## Contexto
A cena 3D da loja e da avenida já existe (A02, arte): `src/ui/world/scene.ts` cria a cena e expõe `WorldScene` (`setCamera`, `pick`, `colliders`, `setDoorOpen`, `spawnNpc`, `moveNpc`...). A rota de prévia `?cena=loja` (`src/ui/world/preview.ts`) usa uma câmera de depuração **sem colisão** (WASD solto, velocidade fixa no código). Esta task troca essa câmera de depuração pela câmera de verdade: movimento, colisão e alcance de interação no motor, testáveis sem Three.js, e uma camada de input que teclado, mouse e toque alimentam do mesmo jeito.

**Planta atual (metros, ver `src/ui/world/layout.ts`):** a loja ocupa `x = 0..6`, `z = -4..0`; a fachada abre para `+Z`; a porta fica na parede da frente, com dobradiça em `x = 2,5`; calçada em `z ≈ 0..2`; avenida em `x = -14..16`, `z = 3..9`. O balcão, as 3 prateleiras, o baú e a porta têm caixas e `userData { kind, id }` em `scene.ts` (`balcao`, `1`..`3`, `estoque`, `loja_porta`). Use esses números como ponto de partida do JSON.

**Aviso:** a arte da loja ainda vai mudar (fases de look-dev). Por isso a planta de colisão fica num JSON simples, fácil de reeditar, e não espalhada no código.

## 1. Dados (`src/data/`)
- `controls.json`: velocidade de caminhada e de corrida (Shift), aceleração, desaceleração, sensibilidade do mouse e do arrasto no toque (yaw e pitch), limite de pitch, altura do olho (1,6), raio do jogador, alcance de interação em metros e ângulo máximo da mira para interação.
- `world.json`: a planta lógica da loja e da avenida:
  - `walkable`: retângulos em XZ onde o jogador pode estar (interior da loja, vão da porta, calçada, avenida). O jogador está numa posição válida quando o círculo dele cabe na união desses retângulos.
  - `blockers`: caixas em XZ dos móveis (balcão, prateleiras, baú, barris) e das paredes internas, se houver.
  - `interactables`: `{ id, kind, position: {x,y,z}, radius }` para `counter`, `shelf`, `chest` e `door`, com os **mesmos ids** do `userData` da cena.
  - `spawn`: posição e yaw iniciais (na calçada, olhando para a loja).
- Validação no carregador (`src/data/index.ts`) e teste: números finitos, retângulos com `min < max`, ids de interativos únicos, `spawn` dentro de `walkable` e fora de `blockers`.

## 2. Motor (`src/engine/firstPerson.ts`)
Sem DOM, sem Three.js, sem `Date.now()`; todo número vem do JSON.
- Tipos: `FpState = { position: {x, z}, velocity: {x, z}, yaw, pitch }` (serializável) e `FpInput = { move: {x, y}, look: {dx, dy}, run: boolean, interact: boolean }`, com `move` em `-1..1` (diagonal normalizada para não andar mais rápido).
- `createFpState(world, config)`: estado inicial no `spawn`.
- `stepFp(state, input, dt, world, config)`: aplica o olhar (pitch limitado; yaw normalizado em `-π..π`), acelera em direção à velocidade alvo relativa ao yaw, freia sem entrada e resolve a colisão com **deslizamento**: mover em X e em Z separados (ou projetar na parede), sem atravessar caixa nem sair de `walkable`, sem travar em quinas e sem "teleportar" com `dt` grande (limite o `dt` ou faça sub-passos, com o limite no JSON). Retorna um estado novo.
- `findInteractable(state, world, config, extra?)`: o interativo mais próximo que está a até `alcance` metros **e** dentro do ângulo da mira (yaw e pitch, partindo da altura do olho), ou `null`. `extra` recebe alvos dinâmicos `{ id, kind: 'npc', position, radius }`, que a T10b/T11 vão passar.
- `getCameraPose(state, config)`: `{ position: {x, y, z}, yaw, pitch }` pronta para `scene.setCamera`. Confira o sinal: a cena usa `camera.rotation.order = 'YXZ'` e `rotation.set(pitch, yaw, 0)` (no Three.js, yaw 0 olha para `-Z`). Escreva um teste que fixa essa convenção.
- Interação é um **evento**: `stepFp` (ou uma função ao lado) devolve `interacted: { id, kind } | null` só no quadro em que `interact` passou de falso para verdadeiro e havia alvo. Nenhuma regra de loja aqui: abrir menu, pôr item e atender cliente são da T11.

## 3. Input (`src/ui/controls/`)
Wireframe, sem CSS novo (se precisar de posição para o joystick, use atributos `data-*` e liste em "Para a arte:").
- `keyboard-mouse.ts`: WASD e setas, Shift para correr, `E` ou clique para interagir, pointer lock no clique no canvas, `Esc` solta. Converte em `FpInput`.
- `touch.ts`: joystick virtual na metade esquerda (`[data-control="joystick"]`), arrasto na metade direita para olhar, botão `[data-action="interact"]`. Ativa só em toque (`pointerType === 'touch'`).
- `input.ts`: junta as duas fontes num único `FpInput` por quadro e zera o `look` depois de ler. Funções de conversão puras e testadas (ex.: deslocamento do joystick → `move`, com zona morta no JSON).
- Ao perder o foco da janela ou trocar de aba, solte todas as teclas (sem jogador andando sozinho).

## 4. Ligar na prévia (`src/ui/world/preview.ts`)
- Troque a câmera de depuração por: input → `stepFp` → `getCameraPose` → `scene.setCamera`, dentro do loop que já existe.
- Mostre na HUD de texto que já existe: `mira: <id do motor>` e `cena: <id do scene.pick()>`. Os dois devem bater ao olhar para o balcão, cada prateleira, o baú e a porta. Ao interagir com a porta, chame `scene.setDoorOpen` alternando aberta/fechada (só isso, como prova de evento).
- `?debug=colisao` desenha as caixas de `world.json` no lugar com linhas simples (`LineSegments`, cor fixa) para conferir com o cenário. É uma ferramenta de depuração, não arte.
- Não mexa em `scene.ts`, `layout.ts`, CSS, materiais, luz nem modelos. Se a cena precisar expor algo novo, anote em "Para a arte:".

## 5. Testes
- `firstPerson.test.ts`: andar para a frente, trás e lados segundo o yaw; diagonal não é mais rápida; aceleração e frenagem; corrida; limite de pitch; `dt` grande não atravessa parede; bloquear e deslizar numa parede reta; não travar numa quina; não entrar no balcão; sair da loja pela porta e chegar na avenida; não sair pela parede lateral; `findInteractable` acha o balcão na frente, devolve `null` de costas, fora do alcance e fora do ângulo; escolhe o mais próximo entre dois; evento de interação só na borda de subida; convenção de yaw com `getCameraPose`; determinismo (mesma sequência de entradas → mesmo estado) e round-trip JSON do `FpState`.
- `src/ui/controls/*.test.ts`: conversões puras de teclado, joystick (zona morta, normalização) e soma das fontes.
- `src/data/index.test.ts`: validação do `controls.json` e do `world.json`.

## 6. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- Em `?cena=loja`: dá para andar da calçada para dentro da loja pela porta, sem atravessar paredes, balcão, prateleiras nem baú, deslizando nas paredes. A HUD mostra `mira` e `cena` iguais para os 4 tipos de interativo. Abrir e fechar a porta com `E` funciona.
- Testado em 1280×800 com mouse e em 390×844 com toque emulado (Playwright ou DevTools): joystick anda, arrasto olha, botão interage, sem rolagem da página.
- Prints em `?debug=colisao` de dentro da loja e da calçada no PR, para o Alvinho e a arte conferirem as caixas.
- `LOG.md`, `ROADMAP.md` (T10 `[x]`) e `TASK_ATUAL.md` (T10b detalhada no mesmo formato, "Começa depois do merge do PR da T10") atualizados no mesmo PR.

## 7. Fora do escopo
Levar o jogador da cidade em menus para a cena 3D no fluxo do jogo (entra com a T10b/T11), NPCs andando por lógica (T10b), regras da loja na cena (T11), cidade com ferreiro, torre e portão em 3D, mãos, hotbar, balões, CSS, materiais, luz, modelos, som e juice.
