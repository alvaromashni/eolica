# Task T14 — Juice (animações, impacto, partículas e transições)

**Status:** implementada em 04/12/2026 na branch `codex/t14-juice-complete`, continuando a base preservada pela T15.

**Validação:** typecheck, 171 testes e build aprovados. Verificação de produção com `npm run build` e `node scripts/verify-t14.mjs`; capturas e relatório em `art/screens/t14/` (desktop/celular, movimento normal/reduzido). Helpers de apresentação em `src/ui/juice.ts`; estilos em `src/ui/juice.css` e `src/ui/theme.css`. Nenhuma edição no motor ou nos dados do jogo.

**Tipo:** 🎨 Arte / Apresentação (para execução pelo GPT / direção de arte)
**Branch sugerida:** `art/t14-juice` (a partir do `main` atual)
**Referências obrigatórias:** `docs/ARTE.md` (seções 2, 4, 6 e 9 — tabela de Juice), `src/ui/palette.css`, `src/ui/theme.css`, `src/ui/combat/render.ts`, `src/ui/combat/screen.ts`, `src/ui/run/screen.ts`, `src/ui/shop/screen.ts`, `src/ui/world/hub.ts`, `src/ui/world/shop3d.ts`.

## Regra de ouro
- **Visual puro, sem alterar nenhuma regra do motor (`src/engine/**` e `src/data/**`).**
- **Cores somente pelas variáveis de `src/ui/palette.css` / `src/ui/palette.ts`** (nunca hex solto em CSS; nunca editar `palette.css` ou `palette.ts` à mão).
- **Respeitar `prefers-reduced-motion: reduce`**: substituir tremidas de tela, voos e flashes intensos por fades curtos e discretos.
- Manter 100% dos `data-*` existentes e todos os testes (`npm run typecheck`, `npm run test`, `npm run build`) verdes.

## 1. Combate (`src/ui/combat/render.ts`, `src/ui/combat/screen.ts`, `src/ui/theme.css`)
Consumir o array `events: CombatEvent[]` que o motor já devolve em `playCard` e `endTurn`:

1. **Hover na carta (120 ms):**
   - Carta na mão sobe `16 px`, rotaciona `-2°`, sombra de tinta cresce; transição suave sem deslocar cartas vizinhas.
2. **Jogar carta (250 ms):**
   - Ao jogar uma carta, clonar/animar o card voando da mão até o alvo (inimigo alvo, centro dos inimigos ou jogador) e encerrar com pequena explosão de faíscas na cor do tipo (`--atk`, `--def`, `--skl`).
3. **Dano no inimigo (`event.kind === 'damage'` com `target.kind === 'enemy'`, 300 ms):**
   - Flash branco breve no sprite do inimigo + tremida horizontal de `6 px`.
   - Número flutuante (`-N`) em `--hp` (Alegreya Sans 800, `tabular-nums`, contorno `--ink`) subindo e sumindo sobre o inimigo.
   - Se `event.blocked > 0`: número flutuante paralelo em `--block` (`🛡 N`).
4. **Dano no jogador (`event.kind === 'damage'` com `target.kind === 'player'`, 250 ms):**
   - Se `event.hpDamage > 0`: tremida de tela `8 px` no palco de combate + vinheta vermelha (`--hp`, opacidade ~20%) piscando nas bordas + número flutuante `-N` sobre o jogador.
   - Se `event.blocked > 0`: destaque metálico / número em `--block` no escudo do jogador.
5. **Status e purificar (`status_applied`, `status_tick`, `status_cleansed`):**
   - Pop curto com ícone/texto na cor do status (`--poison`, `--burn`, `--weak`, `--strength`) e brilho limpo no jogador ao purificar (`status_cleansed`).
6. **Derrota de inimigo (`enemy_died`) e Vitória (`victory`):**
   - Inimigo derrotado faz fade + queda curta; em `victory`, partículas de moeda (`--gold`) voando até o contador de ouro no topo (600 ms).
7. **Título dinâmico da dungeon no combate + cartas `+`:**
   - Exibir o nome real da dungeon atual no topo do combate (hoje fixo como `"Cripta"` em `combat/render.ts`) e dar tratamento visual às cartas `[data-upgraded="true"]` (ex.: brilho sutil `--gold` no título/moldura).

## 2. Loja e Cidade (2D e 3D)
1. **Partículas de moeda (600 ms):**
   - Em venda concluída (tanto em `src/ui/shop/screen.ts` quanto em `src/ui/world/shop3d.ts` no evento `saleCompleted`): disparar 5–8 moedas em `--gold` voando do balcão/botão até o contador de ouro da HUD.
2. **Venda na loja (800 ms):**
   - Balão de reação do cliente (`[data-role="customer-reaction"][data-reaction]`) com entrada elástica (pop-in) e texto `"+N ouro"` flutuando em `--gold` sobre o balcão/painel.
   - Estilizar os painéis wireframe da loja 3D (`[data-role="shop-panel"]`) e o overlay da cidade 3D (`[data-role="city-menu-overlay"]`, hoje transparente sobre o canvas) com o visual de papel/tinta de `ARTE.md`.
3. **Transição Cidade → Dungeon (900 ms):**
   - Ao iniciar uma run pelo Portão (`onStartDungeon` em `src/ui/run/screen.ts` / `src/ui/world/hub.ts`):
     - Em 3D (`?mundo=3d`): leve avanço de câmera em direção ao portão + fade para `--page` antes de montar o mapa.
     - Em 2D: fade curto (250–350 ms) para `--page` na troca cidade ↔ mapa ↔ combate ↔ loja.
4. **Resumo de vitória final (`[data-summary="game-completed"]`):**
   - Destaque comemorativo de pergaminho/dourado na cidade ao zerar o Covil do Dragão.

## 3. Qualidade e testes
- Criar módulo utilitário `src/ui/juice.ts` (ou `src/ui/combat/juice.ts`) com helpers reaproveitáveis (`spawnFloatingNumber`, `spawnCoinBurst`, `shakeElement`, `flashVignette`, `prefersReducedMotion`), limpando todos os nós temporários ao fim da animação (`animationend` / timeout fallback) para nunca vazar elementos no DOM.
- Garantir que animações **não bloqueiem input** (`pointer-events: none`) e não acumulem ao jogar 10 cartas seguidas rapidamente.
- Rodar `npm run typecheck`, `npm run test` e `npm run build` (todos devem passar).
- Verificar visualmente no navegador (`npm run preview`) em `1280×800` e `390×844` (inclusive com `prefers-reduced-motion: reduce`), sem erros de console nem rolagem extra.

## 4. Fora do escopo
- Qualquer edição em `src/engine/**` ou `src/data/**`.
- Áudio / SFX / trilhas (cobertos pela T15).
- Novos modelos 3D ou mudanças na geometria da cena (`scene.ts` / `village.ts` só se for estritamente necessário para a câmera atravessar o portão).
