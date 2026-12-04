# Task U02 — Movimentação fluida do jogador e dos NPCs no 3D

**Tipo:** 🎮 Game Feel / Motor + Cena 3D
**Branch sugerida:** `task/u02-movimentacao-fluida-3d` (a partir do `main`)
**Referências obrigatórias:** `src/data/controls.json`, `src/data/npcs.json`, `src/engine/firstPerson.ts`, `src/engine/townNpcs.ts`, `src/engine/shop3d.ts`, `src/ui/world/scene.ts`, `src/ui/world/hub.ts`, `src/ui/world/shop3d.ts`, `src/ui/world/characters.ts`.

## Regra de ouro
- **Sem números mágicos de movimentação hardcoded no TS:** parâmetros de velocidade, aceleração, rotação angular e suavização vêm de `src/data/controls.json` e `src/data/npcs.json` (validados em `src/data/index.ts`).
- **Motor puro e determinístico:** `firstPerson.ts`, `townNpcs.ts` e `shop3d.ts` continuam sem importar DOM/Three.js e 100% testáveis com Vitest.
- Respeitar `@media (prefers-reduced-motion: reduce)` no head-bob da câmera.

## Diagnóstico atual (por que está travado)
1. **Player:** `walkSpeed: 2.4` é lento para uma avenida de 30 m; `acceleration: 18` / `deceleration: 16` dá sensação de arranque/parada robótica; não há suavização de câmera (head-bob leve ao caminhar + damping de olhar) e o jogador trava seco em quinas de blockers ou na porta fechada.
2. **NPCs:** `walkSpeed: 0.72 m/s` é lento demais (metade de uma caminhada humana normal ~1,35 m/s); ao trocar de waypoint o `yaw` muda abruptamente em 1 frame; não há aceleração/desaceleração ao parar/sair; o steering frontal (`avoidStrength: 1.4`) faz NPCs tremerem ou travarem frente a frente; e a velocidade da animação `walk` não acompanha a velocidade real do NPC (causando foot sliding).

## 1. Movimentação fluida do jogador (`controls.json`, `firstPerson.ts`, `hub.ts`, `shop3d.ts`)
- **Calibração em `src/data/controls.json`:**
  - `walkSpeed`: `3.4` (de `2.4`), `runSpeed`: `5.4` (de `4.2`), `acceleration`: `12`, `deceleration`: `10`.
  - Adicionar parâmetros opcionais/validados para sensação de câmera: `cameraSmoothing` (ex.: `22` — suavização exponencial `1 - Math.exp(-k * dt)` da pose visual sem input lag), `headBobAmplitude` (ex.: `0.032` m) e `headBobFrequency` (ex.: `9.5` rad/s).
- **Deslizamento suave em quinas (`firstPerson.ts`):** ao colidir diagonalmente com uma quina/blocker, garantir que o componente livre (X ou Z) preserve velocidade sem zerar ambos os eixos, e evitar "grudar" no vão da porta.
- **Head-bob sutil na câmera (`scene.ts` / `hub.ts` / `shop3d.ts`):** oscilação vertical/lateral muito discreta proporcional à velocidade real no plano XZ, desativada automaticamente quando `prefers-reduced-motion: reduce` estiver ativo.

## 2. Movimentação fluida dos NPCs (`npcs.json`, `townNpcs.ts`, `shop3d.ts`, `scene.ts`)
- **Ritmo humano em `src/data/npcs.json`:**
  - `walkSpeed`: `1.38` (de `0.72`), adicionar `acceleration`: `3.2`, `turnSpeed`: `5.5` (rad/s), `cornerRadius`: `0.75` (m, para arredondar curvas entre waypoints sem parar em ângulo reto).
- **Velocidade e rotação interpoladas (`townNpcs.ts` e `shop3d.ts`):**
  - Cada NPC guarda velocidade escalar atual (`speed`) acelerando/desacelerando suavemente ao sair ou chegar em pausas (`shelf`, `counter`, `door`).
  - `yaw` interpola pelo menor arco angular (`shortestAngleDiff`) limitado por `turnSpeed * dt` — nunca gira 90° ou 180° instantaneamente!
  - **Curvas suaves nos waypoints:** avançar para o próximo waypoint quando entrar em `cornerRadius` (exceto waypoints com `action` de parada, que desaceleram suavemente até `waypointThreshold`).
  - **Desvio lateral (tangencial) sem travamento:** quando dois NPCs ou NPC + jogador ficam próximos, aplicar desvio lateral (mão direita) + redução suave de velocidade em vez de empurrão frontal que gera vibração.
- **Sincronização animação × velocidade real (`scene.ts` / `characters.ts`):**
  - Passar a velocidade real normalizada (`speed / walkSpeed`) ao controlador de animação dos `characters-v5` para ajustar `timeScale` da marcha e fazer crossfade suave (`~0.2 s`) entre `idle` e `walk`, eliminando foot sliding.

## 3. Verificação e pronto quando
- `npm run typecheck`, `npm run test` (incluindo novos testes em `firstPerson.test.ts`, `townNpcs.test.ts` e `shop3d.test.ts` validando aceleração suave, rotação angular gradual sem saltos de 90° em 1 frame e ausência de travamento frente a frente) e `npm run build` passam com 0 erros.
- Testar no navegador em `/?mundo=3d&seed=42` andando pela avenida, entrando na loja e observando os NPCs caminhando, fazendo curvas e entrando na loja sem travar nem deslizar.
- Atualizar `LOG.md` e abrir PR `U02: Movimentação fluida do jogador e dos NPCs no 3D`.
