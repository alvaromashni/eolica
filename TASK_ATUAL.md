# Task atual: T04 — Deploy + SDK + carregamento

**Status:** começa depois do merge do PR da T03 (#4).
**Branch:** `task/04-deploy-sdk-carregamento`
**Referência:** `GEMINI.md` (fluxo e regras), `docs/GDD.md` seções 4 e 12, regras da jam em vibejam.dev/regras.

## Precisa do Alvinho (antes ou durante a task)
1. **VibeJam:** criar o rascunho do jogo em vibejam.dev e copiar o ID de "Meus jogos".
2. **Cloudflare Pages:** em Workers & Pages → Create → Pages → Connect to Git, escolher `alvaromashni/eolica` e configurar:
   - Framework preset: `None` (ou Vite)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Variável de ambiente: `NODE_VERSION = 22`
   Com isso, todo push no `main` publica, e todo PR ganha uma URL de preview.

O Gemini **não** espera por isso para começar: faz os itens abaixo, abre o PR com `SEU_ID` se o ID ainda não existir e lista o que falta em "Precisa do Alvinho:".

## Fazer
1. **ID do SDK por variável:** troque `data-game="SEU_ID"` por `data-game="%VITE_VIBEJAM_GAME_ID%"` (o Vite substitui variáveis `VITE_*` no `index.html`). Crie `.env` com `VITE_VIBEJAM_GAME_ID=SEU_ID` e um `.env.example` igual. O script continua no `<head>`, com `defer`. Quando o Alvinho passar o ID, basta trocar no `.env`.
2. **O jogo nunca depende do SDK:** se o script da VibeJam falhar ao carregar (bloqueador, rede, ambiente local), o jogo abre normalmente. Não chame nenhuma função do SDK nesta task. Só a tag basta para a votação.
3. **Tela de carregamento** em `src/ui/loading.ts`:
   - `createLoader(root)` com `setProgress(0..1, label)` e `done()`.
   - `preload(tasks: Array<{ label: string; run: () => Promise<void> }>)` roda as tarefas em ordem e atualiza a barra. Hoje: "Carregando dados" e "Carregando fontes" (`document.fonts.ready`). A T12 vai adicionar os `.glb` aqui.
   - Fica na tela por no mínimo 400 ms, para não piscar, e sai com fade de 250 ms.
   - Se uma tarefa falhar, mostre "Não foi possível carregar. Recarregue a página." com um botão "Recarregar". Nunca use `alert()`.
   - Visual: título do jogo (provisório "Eolica"), barra fina na cor de destaque, fundo escuro da dungeon. Tudo pelas variáveis do `theme.css`.
4. **`main.ts`:** loader → `preload` → monta a tela de combate.
5. **Cache dos assets:** `public/_headers` do Cloudflare com `Cache-Control: public, max-age=31536000, immutable` para `/assets/*` e `/models/*`.
6. **Meta da página:** `<title>` provisório, `<meta name="description">` com a frase curta do GDD, `theme-color` escuro e um favicon SVG simples (um losango na cor de destaque) em `public/favicon.svg`.
7. **README:** seção "Deploy" com os passos do Cloudflare acima e como trocar o ID da VibeJam.

## Validação
- `npm run build && npx vite preview`: o loader aparece, some e o combate funciona em 1280 px e 390 px, sem erros no console além da falha do SDK em ambiente local.
- No PR, cole a **URL de preview do Cloudflare** se já estiver configurado. Se não estiver, escreva em "Precisa do Alvinho:".

## Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- `dist/index.html` contém a tag do SDK no `<head>` com o ID do `.env`.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` (com a T05 detalhada) atualizados no mesmo PR.

## Fora do escopo
Mapa (T05), mochila (T06), loja (T07), cidade 3D e `.glb` (T10–T12), paleta oficial na UI (vem do PR de arte, `docs/ARTE.md`).
