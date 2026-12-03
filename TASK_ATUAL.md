# Task atual: T12 — Carregamento dos `.glb` no preload

**Status:** começa depois do merge do PR da T11 (#19).
**Branch:** `task/12-carregamento-glb`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md`, `docs/GDD.md`, `src/ui/loading.ts`, `src/ui/main.ts`, `LOG.md` (T04 e T11).

## Contexto
A T04 criou a tela de carregamento (`createLoader` + `preload` em `src/ui/loading.ts`) e os cabeçalhos de cache em `public/_headers` para `/models/*`. Hoje o `preload` carrega dados e fontes, mas ainda não pré-carrega a lista de modelos `.glb` de `public/models/` antes de abrir a cena 3D.

**Divisão do trabalho:** esta task cuida apenas da **infraestrutura lógica de manifesto, pré-carregamento, progresso e fallback** dos `.glb` (ligando ao `preload`). A troca visual de placeholders por modelos na cena 3D continua com a direção de arte.

## 1. Manifesto de modelos (`src/data/models.json`)
- Criar `src/data/models.json` listando os arquivos `.glb` de `public/models/` (com `id`, `path`, `required` ou `group: 'world' | 'npc' | 'prop'`).
- Validar no carregador (`src/data/index.ts` e `src/data/index.test.ts`): sem IDs ou caminhos duplicados, caminhos começando com `/models/` e terminando com `.glb`.

## 2. Pré-carregador de modelos (`src/ui/world/modelPreload.ts`)
- Função pura/injetável `preloadModels(manifest, fetcher, onProgress)` que baixa os `.glb` em paralelo controlado, atualiza progresso de `0..1` e armazena os `ArrayBuffer` (ou cache de URLs) para reuso sem baixar duas vezes.
- Respeitar a flag `world3d.enabled` / `?mundo=3d`: só pré-carregar os `.glb` no boot quando o modo 3D estiver ativo (para não atrasar o boot 2D).
- Em caso de falha num modelo opcional, registrar aviso e seguir; em modelo obrigatório, propagar erro para o `loader.showError` da T04.

## 3. Integração com `preload` (`src/ui/main.ts`)
- Adicionar a tarefa de modelos na lista passada a `preload(...)` quando o modo 3D estiver ativo, mantendo o mínimo de 400 ms e o fade da tela de carregamento.

## 4. Testes
- `src/ui/world/modelPreload.test.ts`: progresso incremental `0..1`, reuso de cache (não baixa duas vezes), erro em modelo obrigatório falha o `preload`, erro em modelo opcional não bloqueia, lista vazia resolve imediatamente.
- `src/data/index.test.ts`: validação do manifesto `models.json` e verificação de que todos os caminhos listados existem em `public/models/`.

## 5. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- Em `?mundo=3d`, a barra de carregamento avança durante o pré-carregamento dos `.glb` sem erros no console; sem a flag 3D, nenhum `.glb` é baixado no boot.
- `LOG.md`, `ROADMAP.md` (T12 `[x]`) e `TASK_ATUAL.md` (T13 detalhada, "Começa depois do merge do PR da T12").

## 6. Fora do escopo
Modelagem no Blender, materiais/shaders, troca de placeholders na cena 3D (arte) e áudio (T15).
