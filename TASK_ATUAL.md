# Task atual: T12 — Carregamento do mundo 3D (.glb e código da cena)

**Status:** pode começar (o PR da T11, #20, já foi mergeado).
**Branch:** `task/12-carregamento-3d`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md`, `src/ui/loading.ts` e `src/ui/main.ts` (T04), `src/ui/world/hub.ts` e `src/ui/world/shop3d.ts` (T10b/T11), `LOG.md`.

## Contexto
- A tela de carregamento da T04 (`createLoader` + `preload` em `src/ui/loading.ts`) roda no boot, com mínimo de 400 ms, fade e botão "Recarregar" em caso de erro. `public/_headers` já põe cache imutável em `/models/*`.
- A cena 3D (`src/ui/world/scene.ts`, arquivo da arte) carrega os `.glb` sozinha com `GLTFLoader.loadAsync('/models/<arquivo>')` quando é criada. Hoje ela só carrega os modelos dos clientes (`customers.json > model`); o resto da avenida e da loja é procedural (`village.ts`, `worldArt.ts`). Das 13 peças em `public/models/`, só as 4 `npc_*.glb` são usadas.
- O hub (`hub.ts`) e a loja 3D (`shop3d.ts`) fazem `import()` dinâmico da cena, então o Three.js fica fora do bundle 2D. Resultado: com `?mundo=3d`, a primeira entrada na cidade fica com tela parada enquanto baixa o código do Three.js e os `.glb`, **sem barra de progresso**.

**Objetivo:** com o 3D ligado, baixar o código da cena e os `.glb` usados durante a tela de carregamento do boot, com progresso, e fazer a cena reaproveitar o que já foi baixado. Sem o 3D, o boot não baixa nada a mais.

## 1. Manifesto (`src/data/models.json`)
- Lista `{ id, path, group: 'npc' | 'world' | 'prop', required: boolean }` só com os `.glb` que a cena usa hoje (os 4 clientes). Deixe as peças do kit fora até a arte voltar a usá-las; anote no PR em "Para a arte:".
- Validação no carregador e testes: ids e caminhos únicos; caminho começa com `/models/` e termina em `.glb`; todo `customers.json > model` aparece no manifesto; todo arquivo do manifesto existe em `public/models/` (teste com `fs`, só no Vitest).

## 2. Pré-carregamento (`src/ui/world/assetPreload.ts`)
- `preloadWorld3d({ manifest, fetchModel, importScene, onProgress })`, com dependências injetáveis para testar sem rede nem WebGL:
  - Baixa os `.glb` com concorrência limitada (número no JSON) e progresso `0..1` por bytes quando `Content-Length` existir, senão por arquivo.
  - Faz o `import()` do módulo da cena (`./scene`) e conta isso como uma etapa do progresso.
  - **Reuso:** guarda cada `.glb` no `THREE.Cache` com a mesma URL que o `GLTFLoader` usa (`Cache.enabled = true; Cache.add(url, arrayBuffer)`). Assim a cena não baixa de novo e `scene.ts` não precisa mudar. Escreva um teste que confirma a URL exata usada em `scene.ts` (`/models/` + `customer.model`).
  - Falha em modelo `required` rejeita; falha em modelo opcional registra `console.warn` e segue.
  - Chamar duas vezes não baixa de novo.
- Este arquivo pode importar `three` (é UI), mas o motor (`src/engine`) continua sem Three.js.

## 3. Integração (`src/ui/main.ts`, `hub.ts`, `shop3d.ts`)
- Em `main.ts`, quando `isWorld3dEnabled(...)` for verdadeiro, adicione a etapa "Carregando o mundo" à lista do `preload`, ligada ao progresso da barra. Mantenha os 400 ms mínimos e o fade.
- Erro em modelo obrigatório mostra a tela de erro da T04 ("Recarregar"), **mas** oferece também "Jogar sem 3D", que recarrega com a cidade em menus (por exemplo, `?mundo=0`, que desliga a flag mesmo com `world3d.enabled: true`). Teste esse caminho.
- Se o jogador entrar no 3D sem ter passado pelo preload (por exemplo, a flag foi ligada depois), o hub mostra um texto simples "Carregando…" (`[data-role="world-loading"]`) até a cena ficar pronta, sem tela congelada.
- A cena é criada uma vez e reaproveitada entre cidade 3D e loja 3D quando possível. Se hoje cada uma cria a sua, meça (tempo até o primeiro quadro, no console em modo dev) e anote no LOG; não refatore `scene.ts`.

## 4. Testes
- `assetPreload.test.ts`: progresso crescente terminando em 1; progresso por bytes e por arquivo; concorrência respeitada; segunda chamada sem novo download; `Cache.add` com a URL exata; obrigatório falha, opcional avisa e segue; manifesto vazio resolve na hora.
- `src/data/index.test.ts`: validação do `models.json` e existência dos arquivos.
- Teste de `main`/controlador com dependências falsas: com a flag desligada nenhuma etapa 3D é adicionada; com a flag ligada a etapa entra; `?mundo=0` desliga.

## 5. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- No `npm run preview` com `?mundo=3d`: a barra avança durante o download, e na aba Rede do navegador cada `.glb` aparece **uma vez só** (nada é baixado de novo ao entrar na cidade nem na loja 3D). Anote no PR o tamanho total baixado e o tempo de boot com e sem 3D.
- Sem a flag, nenhum `.glb` nem o chunk do Three.js é baixado no boot (confira na aba Rede).
- `LOG.md`, `ROADMAP.md` (T12 `[x]`) e `TASK_ATUAL.md` com a próxima task de lógica do roadmap (T13, Conteúdo completo), detalhada no mesmo formato, com o status "Começa depois do merge do PR da T12".

## 6. Fora do escopo
Modelagem, troca de peças procedurais por `.glb`, materiais e qualquer mudança em `scene.ts`, `village.ts`, `worldArt.ts`, `layout.ts` ou CSS (arte). Compressão Draco/meshopt (só se a arte pedir). Áudio (T15).
