# Task U01 — Polimento de UX: Cartas visuais na Cidade/Fogueira, hierarquia e clareza

**Tipo:** ✨ UX / UI Design (baseado em `ui-ux-pro-max` + `docs/ARTE.md`)
**Branch sugerida:** `ux/u01-cartas-cidade-fogueira` (a partir do `main`)
**Referências obrigatórias:** `docs/ARTE.md`, `src/ui/palette.css`, `src/ui/art/cardArt.ts`, `src/ui/city/screen.ts`, `src/ui/run/screen.ts`, `src/ui/format.ts`, `src/ui/theme.css`.

## Regra de ouro
- **Sem alterar regras econômicas ou de combate** em `src/engine/**` nem números de balanceamento em `src/data/**`.
- **Cores exclusivamente via tokens de `src/ui/palette.css`** (zero hex/`rgb`/`rgba` novos em `theme.css`).
- Preservar 100% dos atributos `data-*` usados nos testes (`data-card-id`, `data-action`, `data-menu`, `data-disabled-reason`, `data-role`, etc.) e manter `npm run typecheck`, `npm run test` e `npm run build` verdes.

## Princípios de UX aplicados (`ui-ux-pro-max`)
- **Recognition over recall:** o jogador nunca deve escolher uma carta para comprar, melhorar ou remover olhando apenas o nome em texto seco (`"Foco — 55 ouro"`). Toda carta exibida fora do combate deve mostrar **arte v2, custo de energia, tipo (Ataque/Defesa/Habilidade) e descrição legível do efeito**.
- **Progressive disclosure & visual hierarchy:** reduzir ruído visual no topo das telas, agrupar duplicatas no baralho e mostrar o resultado exato de uma melhoria (*Antes → Depois*) antes da confirmação.
- **Feedback imediato & alvos táteis (`≥ 44×44 px`):** feedback visual curto ao comprar/melhorar/remover, estado desabilitado com motivo claro junto ao botão (`Ouro insuficiente`, `Já melhorada`) e zero overflow horizontal em `1280×800` e `390×844`.

## 1. Componente compartilhado de carta para menus (`src/ui/art/cardPreview.ts` ou helper em `src/ui/art/`)
- Criar um helper reutilizável `renderMenuCard(card, options)` que renderiza a **face visual real da carta** (usando `cardArt(card.id, card.type)`, custo de energia em selo circular, badge de tipo traduzido `Ataque`/`Defesa`/`Habilidade`, título com destaque dourado se `+`, e descrição clara dos efeitos formatada a partir de `card.effects`).
- Suportar modo **Comparação de Melhoria (`upgradePreview`)**: exibe o delta exato em destaque verde/dourado (ex.: `Dano 6 → 9`, `Bloqueio 5 → 8`, `Custo 2 → 1`) para o jogador decidir em 1 segundo.

## 2. Torre do Mago, Ferreiro e Fogueira com grade visual de cartas (`src/ui/city/screen.ts`, `src/ui/run/screen.ts`)
- **Torre do Mago — Comprar cartas:** trocar a lista de texto (`Foco — 55 ouro [Comprar]`) por uma **grade de cartas visuais** com o botão `Comprar · 55 ouro` acoplado no rodapé de cada carta.
- **Torre do Mago — Remover carta:**
  - Exibir as cartas do baralho em **grade visual** com arte, custo, tipo e efeito.
  - **Agrupar cópias idênticas** com badge de quantidade (`×4`) — clicar em `Remover` remove 1 cópia (usando o primeiro `uid`/índice daquele `card.id`), evitando uma lista cansativa de 31 linhas repetidas!
  - Adicionar **filtros rápidos por tipo** (`Todas`, `Ataque`, `Defesa`, `Habilidade`) no topo da seção de remoção.
- **Ferreiro — Comprar e Melhorar carta (`[data-menu="blacksmith-upgrade"]`):**
  - Ofertas de compra em grade visual de cartas.
  - Lista de melhoria exibindo a carta visual + **preview do que muda no `+`** (`Antes → Depois`) e agrupamento de cópias não-melhoradas (`×3`), ocultando ou movendo para o fim as cartas já melhoradas.
- **Fogueira — Melhorar carta (`[data-role="campfire-upgrade-list"]`):**
  - Usar o mesmo card visual com preview `Antes → Depois` da melhoria.

## 3. Limpeza de hierarquia e bugs de UI na Cidade
- **Resumo da vitória (`[data-role="run-summary"]`):**
  - Adicionar botão discreto `× Fechar` (ou recolher automaticamente ao trocar de aba para Torre/Ferreiro/Melhorias), para que o resumo não ocupe 180 px fixos no topo de todas as abas.
- **Correção de texto:** corrigir concordância de gênero (`"O Covil do Dragão foi liberado!"` em vez de `"A Covil do Dragão foi liberada!"`).
- **Topo limpo:** remover o texto duplicado `"Cidade"` solto de baixo contraste na barra superior quando a pílula `"Cidade"` já está visível.
- **Feedback de ação:** ao comprar, melhorar ou remover uma carta, exibir um aviso curto (toast inline ou status acessível `aria-live="polite"`) confirmando a ação (`"Foco adicionado ao baralho"`, `"Golpe melhorado para Golpe+"`, `"1× Golpe removido"`).

## 4. Verificação e pronto quando
- `npm run typecheck`, `npm run test` e `npm run build` passam com 0 erros.
- Verificar no navegador (`npm run preview`) em `1280×800` e `390×844`: Torre do Mago (comprar + remover agrupado com filtros), Ferreiro (comprar + melhorar com preview `Antes → Depois`), Fogueira e resumo dispensável, com 0 erros de console e 0 overflow horizontal.
- Atualizar `LOG.md` e abrir PR `U01: Polimento de UX — cartas visuais na Cidade e Fogueira`.
