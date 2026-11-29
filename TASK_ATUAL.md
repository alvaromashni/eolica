# Task atual: T04 — Deploy + SDK + carregamento

**Status:** Começa depois do merge do PR da T03 (#4).
**Branch:** `task/04-deploy-sdk-carregamento`
**Referência:** `GEMINI.md` (fluxo e regras), `docs/GDD.md` seções 4 e 12.

## Precisa do Alvinho
- Conta/projeto no **Cloudflare Pages** conectado ao repositório (ou configuração de deploy).
- **ID definitivo do jogo na VibeJam** para substituir `SEU_ID` no `<script src="https://vibejam.dev/sdk/v1/vibejam.js" data-game="SEU_ID" defer></script>` do `index.html`.

## Objetivo
Publicar o protótipo jogável em HTTPS no Cloudflare Pages, validar o SDK da VibeJam rodando no domínio publicado e adicionar uma tela de carregamento estruturada (pronta para exibir o progresso dos `.glb` na T12).

## Fazer
1. Atualizar `data-game` no `index.html` com o ID definitivo da VibeJam assim que fornecido pelo Alvinho (mantendo o script no `<head>`).
2. Implementar a tela de carregamento em `src/ui/loading.ts` com barra de progresso (`0%` a `100%`) e suporte a lista de assets a pré-carregar (por enquanto inicializando os dados do jogo e pronta para receber os `.glb` na T12).
3. Integrar a tela de carregamento no fluxo de entrada em `src/ui/main.ts` antes de montar a tela de combate.
4. Configurar o build/deploy para **Cloudflare Pages** (documentando no `README.md` ou adicionando workflow/configuração mínima se necessário, garantindo que `npm run build` gera `dist/` pronto para publicação em HTTPS).
5. Validar no ambiente publicado (HTTPS): carregamento sem erros no console, SDK da VibeJam inicializando e combate jogável em desktop e celular.

## Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam localmente e no CI.
- Tela de carregamento aparece antes do jogo e transiciona suavemente para o combate.
- Protótipo publicado em HTTPS no Cloudflare Pages com o SDK da VibeJam validado.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` (com a T05 detalhada) atualizados no mesmo PR.

## Fora do escopo
Mapa da dungeon (T05), mochila e vender/equipar (T06), loja (T07), cidade 3D e modelos `.glb` (T10–T12).
