# Task atual: Revisão final e publicação (VibeJam)

**Status:** todas as tarefas de lógica do `ROADMAP.md` (T01 a T16) foram concluídas após o merge do PR da T16 (#30).

## Checklist final para o Alvinho
1. **Decisões de lançamento:**
   - Definir se liga `"world3d": { "enabled": true }` em `src/data/config.json` (após finalizar T10a / T11a com a arte) ou mantém o modo 2D por padrão com `?mundo=3d` opcional.
   - Confirmar nome final do jogo e conferir `index.html` (título, meta tags e SDK da VibeJam `vj_15a635860957`).
   - Revisar números provisórios de balanceamento em `src/data/` (cartas, inimigos, itens, `shop.json`, `staff.json`, `audio.json` via `/?sons=1`).
2. **Qualidade antes de submeter:**
   - Rodar `npm run typecheck`, `npm run test`, `npm run build` e `node scripts/balance-bot.mjs`.
   - Jogar uma campanha completa em produção (Cloudflare Pages) em desktop (`1280×800`) e celular (`390×844`), sem erros no console.
   - Conferir `CREDITS.md` e regras da VibeJam (sem login, anúncios, compras, analytics ou assets de terceiros sem licença).
