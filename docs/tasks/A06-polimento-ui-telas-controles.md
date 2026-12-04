# Task A06 — Polimento de UI: controles de áudio, toque 3D, funcionários, cidade e responsivo

**Tipo:** 🎨 Arte / UI & Responsividade (para execução pelo GPT / direção de arte)
**Branch sugerida:** `art/a06-polimento-ui-telas-controles` (a partir do `main`)
**Referências obrigatórias:** `docs/ARTE.md` (seções 2, 3 e 6), `src/ui/palette.css`, `src/ui/theme.css`, `src/ui/juice.css`, `src/ui/audio/controls.ts`, `src/ui/audio/preview.ts`, `src/ui/controls/touch.ts`, `src/ui/city/screen.ts`, `src/ui/loading.ts`, `LOG.md` (pendências "Para a arte:" de T08 a T16).

## Regra de ouro
- **Visual puro:** não altere `src/engine/**` nem `src/data/**`.
- **Cores somente pelas variáveis de `src/ui/palette.css`** (nunca hex solto em CSS; nunca editar `palette.css` à mão).
- Preservar 100% dos seletores `data-*` e acessibilidade (foco visível, área de toque ≥ 44 px, `prefers-reduced-motion`).

## 1. Controles de áudio e página `?sons=1`
- Estilizar `[data-role="audio-controls"]` (no topo da run e dentro da HUD 3D) com o visual de papel/madeira/tinta do jogo:
  - Botão `[data-action="toggle-mute"]` compacto com estado visual claro para `data-muted="true"` vs `"false"`.
  - Sliders `[data-role="volume-sfx"]` e `[data-role="volume-music"]` estilizados com `accent-color` / trilho usando tokens da paleta, sem estourar a barra superior em `390×844` (em telas estreitas, permitir layout compacto ou popover/quebra limpa).
- Estilizar a página de audição `[data-phase="audio-preview"]` (`?sons=1`) em grade organizada de papel/tinta para facilitar a revisão sonora.

## 2. Controles de toque e HUD em primeira pessoa (3D)
- Estilizar os controles de toque (`[data-controls="touch"]`, `[data-control="joystick"]`, `[data-control="look-pad"]`, `[data-action="interact"]` em `src/ui/controls/touch.ts`):
  - Base translúcida + anel do joystick à esquerda, dica sutil de arrasto à direita e botão tátil grande `"Interagir"` (`≥ 56×56 px`) no canto inferior direito com visual de madeira/papel.
- Estilizar a mira `[data-role="crosshair"]`, a dica `[data-role="interact-hint"]` (com distinção visual para `[data-locked="true"]` em espaços bloqueados da prateleira) e o texto `[data-role="world-loading"]`.
- **Correção de sobreposição em `390×844`:** ajustar o posicionamento do `[data-role="city-3d-hud"]` / `[data-role="shop-3d-hud"]` e da `.run-topbar` para que nunca se sobreponham em telas de `390 px` de largura, mantendo zero rolagem no modo 3D.

## 3. Cidade, Funcionários, Fogueira e Loader
- **Funcionários (T16):** estilizar `[data-role="staff-list"]`, `[data-staff-id]`, `[data-level]`, `[data-cost]`, `[data-action="hire-staff"]` e `[data-role="staff-summary"]` dentro de Melhorias e no resumo da cidade.
- **Progressão e Ferreiro (T09):** estilizar `[data-menu="blacksmith-upgrade"]`, `[data-role="unlocked-notice"]`, badges `[data-new="true"]` (destaque `--gold`), estado `[data-locked="true"]` e `[data-disabled-reason]`, e a lista de melhoria na fogueira `[data-role="campfire-upgrade-list"]`.
- **Tela de carregamento / erro (T12):** estilizar o botão secundário `[data-action="play-without-3d"]` ao lado de `"Recarregar"` na `.loading-error`.
- **Loja 2D (`[data-phase="shop"]`):** dar acabamento coeso ao cliente atual (`[data-customer-id]`), evento de demanda (`[data-event-id]`), vitrine vs estoque, preços e botões de pechincha (`[data-action="accept-counteroffer"]`, `[data-action="refuse-counteroffer"]`).

## 4. Verificação e pronto quando
- `npm run typecheck`, `npm run test` e `npm run build` passam com 0 erros.
- Verificar no navegador (`npm run preview`) em **`1280×800`** e **`390×844`** (sem overflow horizontal e sem sobreposição de HUD): Cidade (Ferreiro, Torre, Melhorias + Funcionários, Portão), Loja 2D, Combate, Fogueira, `?sons=1` e `?mundo=3d`.
- Salvar capturas em `art/screens/a06/`, atualizar `LOG.md` e abrir PR `A06: Polimento de UI, controles de áudio, toque 3D e responsivo`.
