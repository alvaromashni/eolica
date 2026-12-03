# Task atual: T10b — Cidade 3D: lógica (NPCs, porta e prédios)

**Status:** começa depois do merge do PR da T10 (#17).
**Branch:** `task/10b-cidade-3d-logica`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md`, `docs/GDD.md` seções 3, 4 e 5.6, `docs/tasks/A02-cena-3d-da-loja.md` seção 4 (API `WorldScene`), `LOG.md` (T10).

## Contexto
A T10 entregou o motor de primeira pessoa (`src/engine/firstPerson.ts`), a planta lógica (`src/data/world.json`), o input (`src/ui/controls/`) e ligou tudo na prévia `?cena=loja`. Os NPCs da prévia ainda andam num loop fixo no código (`createNpcLoop` em `src/ui/world/preview.ts`), a porta fechada não bloqueia ninguém e a cidade do jogo continua só em menus DOM (`src/ui/city/screen.ts`).

**O que existe na cena hoje:** a loja (`x 0..6`, `z -4..0`), uma casa vizinha à esquerda com porta em `x ≈ -3,5` e outra à direita com porta em `x ≈ 8,5` (as duas na fachada `z = 0`), casas do outro lado da avenida e a avenida em `x -14..16`, `z 3..9`. **Não existem** modelos de ferreiro, torre do mago nem portão da dungeon: eles serão feitos pela arte depois. Esta task trabalha só com posições lógicas para eles.

## 1. Dados
- `world.json`:
  - `buildings`: interativos dos prédios, com `id`, `kind: "building"`, `menu` (`"blacksmith" | "mageTower" | "upgrades" | "gate"`, os mesmos menus de `city.ts`), `position` e `radius`. Posições provisórias: Ferreiro na porta da casa da esquerda, Torre do mago na porta da casa da direita, Portão da dungeon no fim da avenida (`x ≈ 15`, `z ≈ 6`) e Melhorias no balcão da loja.
  - `doors`: a porta da loja com a caixa que bloqueia a passagem quando fechada (`blockerWhenClosed`) e o tempo de abrir/fechar.
  - `npcRoutes`: rotas por waypoints em XZ. No mínimo: passear pela avenida (ida e volta nas duas calçadas) e visitar a loja (calçada → porta → um ponto diante da prateleira → balcão → porta → calçada).
- `npcs.json`: quantos NPCs ao mesmo tempo, intervalo de entrada, velocidade, peso de cada rota, quanto tempo param diante da prateleira e do balcão, distância e força do desvio do jogador e de outro NPC, raio do NPC. Os `customerId` vêm de `customers.json`.
- `config.json` (ou um `world` dentro dele): `world3d.enabled` (padrão `false`), que liga a cidade 3D dentro do jogo. A URL `?mundo=3d` liga mesmo com `false`, para testar.
- Validação no carregador + testes: waypoints dentro de `walkable` e fora de `blockers`, rotas da loja passando pelo vão da porta, `menu` válido, `customerId` existente.

## 2. Porta que bloqueia (`src/engine/firstPerson.ts` e novo `src/engine/doors.ts`)
- Estado serializável das portas: `{ id, open: boolean, progress: 0..1 }`, função pura `stepDoors(doors, dt, requests)`.
- `stepFp` recebe blockers dinâmicos (porta fechada ou abrindo/fechando) e não deixa o jogador atravessar a porta enquanto ela não estiver aberta. Interagir com a porta alterna aberta/fechada (como na prévia da T10, agora pelo motor).
- NPC que chega na porta fechada pede para abrir e espera; a porta fecha sozinha depois de um tempo sem ninguém no vão (tempo no JSON). O jogador nunca fica preso dentro da porta: se ela fechar em cima dele, ela não fecha.

## 3. Simulação dos NPCs (`src/engine/townNpcs.ts`)
- Estado serializável: `{ npcs: [{ uid, customerId, routeId, waypointIndex, position, heading, mode: 'walking' | 'waiting' | 'browsing' | 'atCounter', timer }], spawnTimer, rngState }`.
- `createTownNpcs(seed, world, config)` e `stepTownNpcs(state, dt, player: {x, z}, doors, world, config)` → `{ state, events, doorRequests }`. Todo sorteio (rota, cliente, tempo) pelo `Rng` com seed.
- Movimento pelos waypoints com a velocidade do JSON; `heading` virado para onde anda; para e espera quando o jogador ou outro NPC está à frente dentro da distância de desvio; desvia de lado quando dá, sem sair de `walkable` nem entrar em blockers; volta à rota depois.
- NPC que termina a rota sai pela ponta da avenida e é removido; outro entra conforme o intervalo, sem passar do máximo.
- `events`: `npcSpawned`, `npcRemoved`, `npcEnteredShop`, `npcLeftShop`, `npcAtShelf`, `npcAtCounter`. Eles vão servir à T11 (loja 3D) e ao áudio; nenhuma regra de venda aqui.
- Função `npcInteractables(state, config)` que devolve os NPCs como `extra` para `findInteractable` (`kind: 'npc'`, id = `uid`).
- Colisão jogador × NPC: o jogador não atravessa NPCs (passe os NPCs como blockers circulares ou trate no `stepFp`), mas NPC parado nunca prende o jogador num corredor (se o jogador ficar encostado por mais de N segundos, o NPC dá passagem).

## 4. Cidade 3D no jogo (`src/ui/world/hub.ts` e controladores)
- Com `world3d.enabled` ou `?mundo=3d`, a fase da cidade no jogo abre a cena 3D (`createWorldScene`) em vez da lista de prédios: input → `stepFp` → `getCameraPose` → `scene.setCamera`; NPCs → `scene.spawnNpc` / `moveNpc` / `removeNpc`; portas → `scene.setDoorOpen`.
- Mirar num prédio mostra o nome dele num texto simples perto da mira (`[data-role="interact-hint"]`, wireframe). Interagir abre o **mesmo** menu DOM da cidade de hoje (comandos de `city.ts`, telas de `src/ui/city/screen.ts`) por cima do canvas, solta o pointer lock e pausa o movimento. Fechar o menu (botão ou `Esc`) volta ao 3D no mesmo lugar.
- O Portão abre a seleção de dungeon de sempre; a run, a loja em DOM e o resumo continuam iguais e, ao voltar à cidade, o jogador reaparece no `spawn`.
- Save: o estado do 3D (posição do jogador, portas, NPCs) **não** precisa ir para o save; ao recarregar, a cidade 3D começa no `spawn`. O resto do save não muda.
- Sem `world3d.enabled` e sem `?mundo=3d`, o jogo fica exatamente como hoje (plano B do roadmap). A prévia `?cena=loja` passa a usar `townNpcs` em vez do loop fixo.
- Não mexa em `scene.ts`, `layout.ts`, CSS, materiais, luz nem modelos. Se faltar algo na cena (ex.: marcar onde fica o Portão), anote em "Para a arte:".

## 5. Testes
- `townNpcs.test.ts`: determinismo por seed; avanço de waypoints; rota da loja entra, para na prateleira e no balcão e sai; espera na porta fechada e pede para abrir; desvio do jogador e de outro NPC sem sobrepor; NPC dá passagem ao jogador encostado; máximo de NPCs e intervalo de entrada; remoção no fim da rota; eventos na ordem certa; round-trip JSON do estado.
- `doors.test.ts` e casos novos em `firstPerson.test.ts`: porta fechada bloqueia, aberta deixa passar, não fecha com alguém no vão, alterna com interação.
- Teste de controlador sem WebGL (com uma `WorldScene` falsa): interagir com cada prédio abre o menu certo de `city.ts`; fechar volta ao 3D; Portão inicia a run; flag desligada mantém a cidade em menus.
- `src/data/index.test.ts`: validação de `buildings`, `doors`, `npcRoutes` e `npcs.json`.

## 6. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- Em `?mundo=3d`: começar na calçada, ver 3 ou mais NPCs andando e entrando na loja pela porta, entrar na loja (porta abre e fecha), abrir Ferreiro, Torre, Melhorias e Portão olhando e apertando `E`, comprar uma carta, atravessar o Portão, jogar uma run e voltar à cidade 3D. Sem erro no console.
- Testado em 1280×800 com mouse e em 390×844 com toque emulado.
- Sem a flag, o jogo é o mesmo de antes.
- `LOG.md`, `ROADMAP.md` (T10b `[x]`) e `TASK_ATUAL.md` (T11 detalhada no mesmo formato, "Começa depois do merge do PR da T10b"). Na T11, lembrar: as prateleiras têm 9 espaços na cena (3 por prateleira, `setShelfItem(slot)`), e o motor hoje só conhece as 3 prateleiras; a T11 precisa mirar e escolher o espaço.

## 7. Fora do escopo
Modelos e cena do ferreiro, torre e portão (arte), loja 3D com venda, etiquetas e balões (T11/T11a), mãos, hotbar, CSS, luz, céu, vegetação, áudio e juice. Ligar a flag `world3d.enabled` por padrão é decisão do Alvinho, depois que a arte da cidade estiver pronta.
