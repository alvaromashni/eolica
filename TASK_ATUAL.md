# Task atual: T08 — Cidade (menus em wireframe) e save

**Status:** começa depois do merge do PR da T07.
**Branch:** `task/08-cidade-save`
**Referência:** `GEMINI.md` (fluxo, regras e **divisão do trabalho**: telas em wireframe, sem CSS), `ROADMAP.md`, `docs/GDD.md` seções 3, 5.6 e 5.7, `LOG.md`.

## Objetivo
Substituir o loop direto de “Nova run” por uma cidade persistente com menus DOM para ferreiro, torre do mago, melhorias da loja e entrada da dungeon. Adicionar save/load versionado em `localStorage`, mantendo o perfil, a run em andamento e um combate em andamento serializáveis e restauráveis.

## 1. Fluxo da cidade (`src/engine/city.ts` e `src/ui/city/screen.ts`)
- Criar um estado puro e serializável para a cidade, com a tela atual e os menus abertos. Nenhuma regra de preço, custo, limite ou desbloqueio fica no código: criar ou ampliar JSONs em `src/data/` para cartas vendidas, remoção de cartas, melhorias da mochila/vitrine e dungeons desbloqueáveis.
- Depois de `Encerrar loja`, aplicar o resultado ao `ProfileState` e abrir a cidade. O resumo da run fica acessível dentro do fluxo da cidade; não deve haver um botão que reinicie diretamente a dungeon a partir do resumo.
- O botão “Portão da dungeon” abre a seleção de dungeon e inicia uma nova run com o `ProfileState` atualizado. A cidade passa a ser o ponto de entrada da primeira run e de todas as seguintes.
- Criar menus DOM wireframe para:
  - **Ferreiro:** listar cartas de ataque/defesa disponíveis, mostrar preço em ouro e comprar se o perfil tiver ouro.
  - **Torre do mago:** listar cartas de habilidade, permitir remover uma carta do baralho e mostrar o custo em ouro.
  - **Melhorias:** aumentar mochila e vitrine usando definições de melhoria em JSON, com níveis, limites e custos vindos dos dados.
  - **Portão:** listar dungeons desbloqueadas e iniciar uma run.
- Toda ação deve ser um comando puro do motor, retornar cópia do estado e um motivo de falha explícito quando a fase, carta, melhoria, dungeon ou ouro forem inválidos.
- A tela nova deve usar HTML semântico, textos em português, botões funcionais e `data-*` para a arte: `[data-phase="city"]`, `[data-menu]`, `[data-building]`, `[data-card-id]`, `[data-dungeon-id]`, `[data-upgrade-id]`, `[data-cost]`, `[data-action]` e `[data-disabled-reason]`. Não editar CSS, `src/ui/palette.ts`, `src/ui/art/**` ou markup visual existente.

## 2. Save versionado (`src/engine/save.ts` e controlador da UI)
- Definir um envelope serializável com um campo `version` inteiro obrigatório. A versão deve acompanhar `ProfileState`, a cidade, a loja se estiver aberta e a `RunState` se houver uma run em andamento.
- O save precisa guardar e restaurar:
  - `ProfileState`, incluindo `deck`, `gold`, `stock` e `backpackSlots`;
  - a cidade e o menu/tela atual;
  - a run em progresso, incluindo mapa, RNG, mochila, recompensas pendentes, escolhas de loot e todos os campos da fase atual;
  - um combate em progresso dentro de `RunState.pending.combat`, com mão, compra, descarte, inimigos, HP, energia, bloqueio, status, intenção e `rngState` restauráveis.
- Hoje o combate em andamento vive só no controlador da UI (`src/ui/run/screen.ts`) e o `RunState.pending.combat` guarda o estado inicial. Depois de cada `playCard`/`endTurn`, grave o `CombatState` atual em `RunState.pending.combat` (função pura no motor, por exemplo `updateRunCombat(run, combat)`), para o save pegar o combate de verdade.
- Criar funções puras para serializar, validar a versão, restaurar e migrar versões conhecidas. JSON inválido, versão desconhecida ou referências de dados inexistentes devem produzir erro controlado e manter o perfil novo intacto.
- O adaptador de `localStorage` fica em `src/ui/` e não deve ser importado pelo motor. Usar uma chave única definida em dados/configuração, sem login, analytics ou coleta de dados.
- Salvar ao fim de cada etapa do loop e depois de cada ação que altere o perfil, a cidade, a loja ou a run; carregar antes de abrir a cidade. Um refresh durante combate deve continuar no mesmo combate, não reiniciá-lo.

## 3. Testes
- `city.test.ts`: estado inicial, navegação entre cidade e menus, compra com/s em ouro, remoção de carta, melhorias com limite, dungeon bloqueada/desbloqueada, cópias e falhas por fase.
- `save.test.ts`: round-trip completo de `ProfileState`, cidade, loja e `RunState`; versão obrigatória; JSON inválido; versão desconhecida; migração de uma versão anterior; referências inválidas.
- Fixture de combate em andamento: serializar e restaurar `RunState` com `pending.kind === 'combat'`, continuar uma ação e obter o mesmo estado que sem interromper o save.
- Testar o fluxo UI/controlador sem acesso direto ao motor de `localStorage`: cidade após loja, Portão → nova run, refresh simulado no combate e retorno ao mesmo menu.
- Validar que nenhum número de balanceamento de ferreiro, mago, melhoria, save ou desbloqueio foi duplicado no TypeScript quando deveria estar em JSON.

## 4. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- No preview: iniciar pela cidade, abrir os quatro menus, comprar/remover/melhorar quando permitido, atravessar o Portão, jogar uma run, vencer, vender na loja, voltar à cidade e iniciar outra run com o perfil atualizado.
- Recarregar a página na cidade, na loja, no mapa e durante um combate; em todos os casos o estado salvo deve voltar à mesma etapa, com o mesmo RNG e sem duplicar ou perder itens/cartas.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` atualizados no mesmo PR.

## 5. Fora do escopo
Cidade 3D, NPCs, cena da loja, CSS, animação, modelos 3D, funcionários/idle, sincronização em nuvem, login, analytics e qualquer save fora do `localStorage` do navegador.
