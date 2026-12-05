# Task V03 — UX de toda a interface + onboarding do jogador novo

**Tipo:** UX / UI + lógica de tutorial
**Branch:** `claude/project-thread-ak4tds` (a partir do `main`, depois do PR #41)
**Referência visual:** o menu principal novo (`src/ui/menu/screen.ts`, `src/ui/menu/menu.css`, PR #41). O Alvinho aprovou essa estética: placas de madeira com contorno de tinta, papel pregado em madeira, brilho de lampião no hover/foco, Grenze Gotisch nos títulos. **Toda tela do jogo deve conversar com ela.**
**Leitura obrigatória:** `docs/ARTE.md`, `docs/GDD.md` (seções 3 e 4: loop e telas), `src/ui/palette.css`, `src/ui/run/screen.ts`, `src/ui/world/hub.ts`, `src/ui/world/shop3d.ts`, `src/ui/city/screen.ts`, `src/ui/shop/screen.ts`, `src/ui/combat/screen.ts`, `src/ui/map/render.ts`, `src/ui/theme.css`.

## Regras
- Cores só por tokens de `src/ui/palette.css` (o `src/ui/theme.test.ts` precisa continuar verde).
- **Não mexer em regras nem números** de combate, economia, loja ou dungeon (`src/engine/*` existente e `src/data/*.json`). Lógica nova pura vai em arquivo novo do `src/engine/` com teste.
- Manter os hooks `data-*` que os testes usam; adicionar novos à vontade.
- Funcionar em 1440×900, 1280×800 e 390×844 (toque). Sem rolagem horizontal. Respeitar movimento reduzido (`html[data-reduced-motion='true']` e `prefers-reduced-motion`).
- Canto inferior direito livre: é onde o SDK da VibeJam desenha o botão de login.
- Textos em português do Brasil, curtos e no tom do jogo.

## Problemas encontrados (prints em 1440×900)
1. **HUD duplicada e poluída.** Na cidade 3D aparecem ao mesmo tempo um resumo em texto no canto superior esquerdo ("Ouro: 0 · Baralho: 10 · Estoque: 0") e as fichas no topo direito com a mesma informação. O controle de áudio (Som, Efeitos, Música) fica sempre aberto na tela, em todas as fases. Na dungeon aparece "seed: 42" (debug). A ficha "Cidade" parece botão mas não faz nada. As fichas ficam soltas no meio do topo na dungeon e à direita na cidade.
2. **Botões da HUD que não respondem.** Na cidade 3D, clicar em "Baralho (10)" e "Estoque 0" não abriu nada visível (conferir: pode ser pointer lock ou painel atrás do canvas).
3. **Menu de pausa** é uma caixa de papel genérica com visual diferente do menu principal; não tem o modo 3D/2D, nem atalhos de teclado listados, nem "Como jogar".
4. **Chegada na cidade 3D:** o jogador nasce com a cara na porta da loja ("[E] Abrir porta") e não sabe o que fazer, para onde ir, nem quais são os controles.
5. **Mapa da dungeon:** painel estreito centralizado, o topo do mapa aparece cortado e a tela começa rolada; não há legenda dos ícones (combate, elite, evento, fogueira, baú, chefe); o nó atual/escolhível só se distingue pelo anel.
6. **Combate:** em 1440×900 a mão de cartas fica cortada pela borda de baixo; o registro (log) fica por cima do cenário no canto superior esquerdo sem fundo legível; a intenção dos inimigos é só um ícone com número, sem explicação; "Cripta · turno 1" fica colado no topo.
7. Telas 2D da cidade/loja (modo 2D) e painéis de prédio (Ferreiro, Torre, Melhorias, Portão) são caixas de papel simples com botões soltos.

## Entregas

### 1. HUD única e consistente (`src/ui/run/screen.ts` + CSS)
- Uma barra de HUD só, igual em todas as fases (cidade 3D, cidade 2D, loja, mapa, combate): à esquerda, fichas de **Vida** (só quando relevante, na dungeon), **Ouro**, e o contexto (ex.: "Cripta · andar 3/8", "Loja · aberta"); à direita, botões **Mochila/Estoque**, **Baralho** e **Menu** (ícone + rótulo; no celular só ícone com `aria-label`).
- Remover o resumo em texto duplicado e o "seed:" (deixe o seed só visível com `?debug=1`, se quiser).
- O controle de áudio sai da HUD e vai para o menu de pausa. Na HUD fica só um botão pequeno de mudo (tecla M continua funcionando).
- Visual: plaquinhas de madeira/papel no mesmo estilo das placas do menu principal (contorno de tinta, sombra dura, brilho de lampião no hover/foco).
- Baralho e Mochila/Estoque abrem um painel no estilo do painel do menu principal (papel pregado em madeira, deslizando da direita; bottom sheet no celular), funcionando também na cidade 3D (sair do pointer lock ao abrir e voltar ao fechar). Fechar com Esc ou botão ×.

### 2. Menu de pausa = mesmo sistema do menu principal
- Reaproveitar o visual (e, se possível, os componentes) de `src/ui/menu/`: placas à esquerda (Retomar, Como jogar, Configurações, Voltar ao menu principal) e painel à direita, com o jogo escurecido atrás.
- Configurações completas: áudio, modo 3D/2D (avisar que vale ao voltar para a cidade), sensibilidade, movimento reduzido. Extrair o painel de configurações do `menu/screen.ts` para um módulo compartilhado (ex.: `src/ui/menu/settingsPanel.ts`) usado pelos dois menus.
- "Como jogar": uma página curta com o loop do jogo (dungeon → mochila → vender ou equipar → loja → melhorias) e a lista de controles (teclado/mouse e toque), mais o botão **"Rever o tutorial"** que reinicia o onboarding.

### 3. Onboarding do jogador novo (principal entrega)
Objetivo: um jogador que nunca viu o jogo entende o que fazer nos primeiros 2 minutos, sem parede de texto.

**Lógica (pura, testável): `src/engine/tutorial.ts` + `src/engine/tutorial.test.ts`**
- Máquina de passos com ids estáveis. Sugestão de passos:
  1. `controles` — andar e olhar (WASD/mouse; joystick no toque). Conclui depois de andar ~2 m.
  2. `ir-ao-portao` — "Vá até o Portão da dungeon no fim da avenida." Conclui ao entrar no portão/iniciar a run.
  3. `mapa` — explicar o mapa: escolher um nó, o que é cada ícone, chefe no topo. Conclui ao escolher o primeiro nó.
  4. `combate` — 3 dicas em sequência, uma de cada vez, apontando para: a lanterna de energia, a intenção do inimigo e o botão Fim do turno. Conclui ao vencer o primeiro combate.
  5. `mochila` — itens vão para a mochila; ao voltar, cada item pode ser **vendido** (vai para a loja) ou **equipado** (vira carta). Conclui na primeira escolha vender/equipar.
  6. `loja` — pôr itens nas prateleiras, abrir a loja e atender clientes no balcão. Conclui ao fim da primeira fase de vendas.
  7. `melhorias` — Ferreiro, Torre do mago e Melhorias gastam o ouro em poder. Conclui ao abrir qualquer um deles, ou na volta seguinte ao portão.
- API: `createTutorialState()`, `advanceTutorial(state, event)` com eventos tipados (`moved`, `entered-gate`, `run-started`, `node-chosen`, `combat-won`, `item-decided`, `shop-phase-ended`, `building-opened`, `skip`, `restart`), `currentTutorialStep(state)`. Pular deve ser possível a qualquer momento.
- Persistência por slot de save, sem mudar o schema do save: chave própria no `localStorage` (ex.: `${saveConfig.key}.slot.N.tutorial`) gerida em `src/ui/save-storage.ts` ou módulo vizinho; apagar o slot apaga o tutorial dele. Slot que já tem progresso (runs > 0) começa com o tutorial concluído.

**Apresentação (`src/ui/tutorial/`)**
- **Cartão de objetivo**: um bilhete de papel pregado no canto superior esquerdo, abaixo da HUD, com o passo atual (título curto + 1 frase) e um link "Pular tutorial". Animação de "carimbo" ao concluir um passo.
- **Marcador no mundo 3D**: um marcador de lampião/seta flutuando sobre o destino (portão, balcão, prateleira), usando `projectWorldPoint` da cena; quando o destino está fora da tela, uma seta na borda apontando para ele e a distância em metros. Também ajustar o spawn inicial da cidade para o jogador nascer olhando para a avenida/portão, e não colado na porta da loja (ver `src/data/world.json` `spawn`, sem quebrar os testes de `walkable`).
- **Cartão de controles** no primeiro passo (teclas WASD, mouse, E para interagir, Esc/Menu; no toque: joystick e botão de interagir), que some sozinho quando o jogador anda.
- **Dicas ancoradas** (coach marks) nas telas 2D: balão de papel com seta apontando para o elemento (energia, intenção, fim do turno, nó do mapa, botões vender/equipar), um por vez, com "Entendi". Não bloquear o clique no resto da tela.
- Tudo acessível: o texto do passo vai também para uma região `aria-live="polite"`.

### 4. Mapa da dungeon
- Painel maior, ocupando a altura útil, rolagem automática para mostrar os nós escolhíveis no começo, e nada cortado no topo.
- Legenda dos ícones (pequena, num canto, recolhível no celular).
- Nós escolhíveis com destaque claro (brilho de lampião pulsando, respeitando movimento reduzido); nós já visitados marcados; caminho percorrido em traço cheio.
- Tooltip/rótulo no hover/foco com o nome do tipo de nó.

### 5. Combate
- A mão inteira visível em 1280×800 e 1440×900 (cartas podem ficar parcialmente sobrepostas em leque, mas nenhum corte pela borda); no celular, mão rolável/compacta.
- Registro de combate em painel recolhível com fundo legível (papel), fechado por padrão.
- Tooltip na intenção do inimigo ("Vai atacar causando 4 de dano", "Vai aplicar veneno 2" etc.) e nos status.
- Título "Cripta · turno N" com respiro do topo e usando o nome da dungeon atual.

### 6. Telas da cidade e da loja (2D e painéis do 3D)
- Painéis de prédio (Ferreiro, Torre do mago, Melhorias, Portão) e de loja no mesmo sistema de painel do menu (papel pregado em madeira, título, ×, Esc), com ação principal destacada em cor de lampião e secundárias em papel, como nos saves do menu.
- Na cidade 2D, os prédios viram placas grandes com ícone e uma linha dizendo para que servem.

## Aceite
- `npm run typecheck`, `npm run test` e `npm run build` verdes, com testes novos para `tutorial.ts` e para a persistência do tutorial.
- Prints em 1440×900 e 390×844 de: cidade 3D na chegada (com cartão de objetivo, controles e marcador), mapa com dica, combate com dica, mochila/vender-equipar, loja, menu de pausa (configurações e como jogar), painel de baralho. Guardar em `/home/claude/shots/v03/`.
- Jogar do Novo jogo até o fim do primeiro combate seguindo só o onboarding, em `?mundo=3d` e `?mundo=2d`, sem erros no console.
- Atualizar `LOG.md` com a entrada da V03.
