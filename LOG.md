# Log de desenvolvimento

Entradas mais recentes no topo. Modelo de entrada no `GEMINI.md`.

## Ideias e pendências
- ⏳ Item equipado vira carta ou relíquia? Usando **carta** até decisão do Alvinho.
- ⏳ Datas e tema da temporada da VibeJam: conferir em vibejam.dev.
- ⏳ Nome do jogo.
- A recompensa "escolher 1 entre 3 cartas" do GDD (5.1) não está em nenhuma task. Entra na T05.
- `npm audit` aponta vulnerabilidades no vitest 3 (só dev, não vai para o jogo). Atualizar o vitest numa task futura.

---

## T01 — Scaffold · 2026-11-29 · PR #1
**Feito:** Projeto configurado com Vite, TypeScript estrito e Vitest, estrutura de três camadas (`src/engine`, `src/data`, `src/ui`), tipos dos JSON em `src/engine/types.ts`, RNG com seed (mulberry32) em `src/engine/rng.ts`, carregamento tipado dos dados em `src/data/index.ts`, tela mínima listando as cartas carregadas em `src/ui/main.ts`, `index.html` com SDK da VibeJam, workflow de CI no GitHub Actions, `.gitignore`, `CREDITS.md` e `public/models/.gitkeep`.
**Decisões:** `noUncheckedIndexedAccess: true` no `tsconfig.json` para maior segurança; `src/data/index.ts` também exporta mapas por ID (`cardsById`, `enemiesById`, `itemsById`) para facilitar consultas no motor; `npm run test` executa `vitest run` para encerrar limpo no CI.
**Testes:** 11 testes passando (7 cobrindo determinismo e validações do RNG em `src/engine/rng.test.ts`; 4 cobrindo integridade de `cardId`, `startingDeck` e unicidade de IDs em `src/data/index.test.ts`).
**Pendências:** ID definitivo do jogo no SDK da VibeJam (ainda `SEU_ID`, previsto para a T04).

## T00 — Setup do repositório · 2026-11-29 · commit inicial
**Feito:** GDD em `docs/GDD.md`, fluxo de trabalho em `GEMINI.md`, `ROADMAP.md`, `TASK_ATUAL.md` com a T01, e o primeiro lote de dados em `src/data/` (config, 5 cartas, 2 inimigos, 3 itens).
**Decisões:** 4º cliente = Colecionador. Tema visual = aconchegante na cidade/loja, sombrio na dungeon. Item equipado vira carta (provisório).
**Testes:** nenhum ainda.
**Pendências:** as listadas acima.
