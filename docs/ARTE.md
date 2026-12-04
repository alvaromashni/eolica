# Direção de arte

> Referência visual do jogo. Vale para o Alvinho no Blender e para quem mexe no código. Complementa a seção 8 do `docs/GDD.md`.
> Versão 0.2 · 30/11/2026 · Cidade: paleta **Âmbar e Musgo** (escolhida em 29/11, [propostas](https://claude.ai/artifact/6myKaiW3aaK1smkNSqW57T)). Dungeon: **Cripta em nanquim** (mockup aprovado em 29/11, [mockup](https://claude.ai/artifact/S4mqVPhhPnyL1F2wjeD7d5)).
> **Quem faz o visual:** o Claude (direção de arte e implementação). O Gemini não mexe em CSS, `render.ts` nem `src/ui/art/`. Divisão completa no `GEMINI.md`.
> Itens com **⏳ PENDENTE** ainda esperam decisão. Até lá, siga a recomendação.

## 1. Ideia em uma frase

**Uma cidade de lampião, quente e aconchegante, por cima de dungeons frias desenhadas a nanquim, onde só a brasa brilha.**

São dois tratamentos, um para cada lado do loop:
- **Cidade e loja (3D):** low poly facetado, cor chapada da paleta Âmbar e Musgo, sol baixo vindo da esquerda e sombra fria.
- **Dungeon (2D):** ilustração com contorno grosso de tinta, cores chapadas e saturadas com uma única sombra dura, criaturas de olhos grandes e interface de papel pregado e madeira. Tudo em SVG e CSS, em `src/ui/art/`.

Regras que valem para os dois:
1. **Cor chapada, sem textura.** Volume vem de faces ou planos com tons diferentes (claro na luz, escuro na sombra). Degradê só em luz (tochas, lanterna, magia).
2. **Toda cor vem da paleta.** No Blender, do `art/palette.png`. No código, de `src/ui/palette.css` ou `src/ui/palette.ts`, gerados por `art/gen_palette.py`. Nenhum hex solto.
3. **Silhueta primeiro.** Cada personagem, inimigo e prédio tem que ser reconhecível só pela silhueta, em tamanho pequeno.
4. **A luz vem da esquerda** nos dois mundos, e a sombra cai à direita.
5. **Cidade quente, dungeon fria.** Na dungeon o cenário é azul e ameixa dessaturado, e só os personagens, as tochas e as cores de efeito acendem.
6. **⏳ PENDENTE (Alvinho): ponte entre os dois.** Recomendado: contorno preto nos modelos 3D (shader de contorno invertido no Three.js), para a cidade conversar com o nanquim da dungeon.

## 2. Paleta

### 2.1 Swatch da cidade e dos modelos 3D (`art/palette.png`)

Imagem de 128 × 64 px, 8 colunas × 4 linhas, células de 16 px. Cada face de um modelo tem a UV inteira **dentro de uma célula** (dá para escalar a ilha UV para quase zero no centro da célula). As células `reservado_*` são magenta de propósito: se aparecer magenta no jogo, alguma UV está errada.

| Nome | Hex | Célula (col, linha) | Centro UV (u, v) no Blender |
|---|---|---|---|
| `reboco` | `#e8d9bc` | 0,0 | 0.0625, 0.8750 |
| `reboco_sombra` | `#b9a27e` | 1,0 | 0.1875, 0.8750 |
| `telha` | `#cf6a48` | 2,0 | 0.3125, 0.8750 |
| `telha_sombra` | `#9c4532` | 3,0 | 0.4375, 0.8750 |
| `madeira` | `#8a5a3c` | 4,0 | 0.5625, 0.8750 |
| `madeira_escura` | `#5a3a2a` | 5,0 | 0.6875, 0.8750 |
| `pedra` | `#948a7e` | 6,0 | 0.8125, 0.8750 |
| `pedra_sombra` | `#6b6259` | 7,0 | 0.9375, 0.8750 |
| `folha` | `#a8b86a` | 0,1 | 0.0625, 0.6250 |
| `musgo` | `#6f8f4e` | 1,1 | 0.1875, 0.6250 |
| `musgo_escuro` | `#3f5a3a` | 2,1 | 0.3125, 0.6250 |
| `terra` | `#7a5a40` | 3,1 | 0.4375, 0.6250 |
| `agua` | `#8fb8c8` | 4,1 | 0.5625, 0.6250 |
| `pele` | `#e4b48c` | 5,1 | 0.6875, 0.6250 |
| `pele_sombra` | `#b9845f` | 6,1 | 0.8125, 0.6250 |
| `cabelo` | `#4a3428` | 7,1 | 0.9375, 0.6250 |
| `tecido_vinho` | `#7d2f3f` | 0,2 | 0.0625, 0.3750 |
| `tecido_azul` | `#3e5c7a` | 1,2 | 0.1875, 0.3750 |
| `tecido_verde` | `#4f6e3a` | 2,2 | 0.3125, 0.3750 |
| `tecido_creme` | `#d8c8a0` | 3,2 | 0.4375, 0.3750 |
| `ouro` | `#e0a84a` | 4,2 | 0.5625, 0.3750 |
| `lampiao` | `#ffd27a` | 5,2 | 0.6875, 0.3750 |
| `magia` | `#a879d6` | 6,2 | 0.8125, 0.3750 |
| `cristal` | `#7fd0dc` | 7,2 | 0.9375, 0.3750 |
| `ferro` | `#2e2a33` | 0,3 | 0.0625, 0.1250 |
| `ferro_claro` | `#5a5560` | 1,3 | 0.1875, 0.1250 |
| `osso` | `#e6dcc6` | 2,3 | 0.3125, 0.1250 |
| `sangue` | `#c8463d` | 3,3 | 0.4375, 0.1250 |
| `reservado_1` | `#ff00ff` | 4,3 | 0.5625, 0.1250 |
| `reservado_2` | `#ff00ff` | 5,3 | 0.6875, 0.1250 |
| `reservado_3` | `#ff00ff` | 6,3 | 0.8125, 0.1250 |
| `reservado_4` | `#ff00ff` | 7,3 | 0.9375, 0.1250 |

Pares claro/sombra (`reboco`/`reboco_sombra`, `telha`/`telha_sombra` etc.) existem para pintar à mão a face que fica na sombra quando a luz não basta para separar os planos (fachada × lateral, as duas águas do telhado).

### 2.2 Cena 3D (`SCENE` em `src/ui/palette.ts`)

| Token | Hex | Uso |
|---|---|---|
| `ceu` | `#f2d8a8` | Cor de fundo do renderer (fim de tarde) |
| `neblina` | `#e9c99a` | `THREE.Fog` no fim da avenida |
| `sol` | `#ffd9a0` | Luz direcional |
| `sombra_ambiente` | `#5a4a66` | Cor de baixo da `HemisphereLight` (sombra fria, levemente roxa) |
| `chao_ambiente` | `#6f8f4e` | Reservado se quisermos rebater verde do chão |

### 2.3 Dungeon: Cripta em nanquim (`src/ui/palette.css`)

Variáveis sem prefixo, usadas pelos SVGs de `src/ui/art/` e pelo `theme.css`. Fonte da verdade: `DUN` em `art/gen_palette.py`.

| Grupo | Variáveis |
|---|---|
| Tinta e papel | `--ink` #1a1220 (todo contorno), `--page` #0e0b13, `--paper` #f3e6c8, `--paper-d`, `--text` #efe6d8, `--soft` |
| Cenário (frio) | `--stone-far` #1e2340, `--stone-mid`, `--stone-near`, `--floor`, `--floor-l`, `--void` |
| Luz (quente) | `--torch` #ffb347, `--flame` #ff7a2a, `--flame-core` #ffe08a, `--lamp` #ffd27a |
| Criaturas | `--bone`, `--bone-d`, `--fur`, `--fur-d`, `--belly`, `--eye` #ffd23f, `--helm`, `--rust`, `--steel` |
| Jogador | `--cloak` #4f8f5a, `--cloak-d`, `--skin`, `--skin-d`, `--wood`, `--wood-d`, `--wood-l` |
| Tipo de carta | `--atk` #d9483b / `--atk-d`, `--def` #3f8fd0 / `--def-d`, `--skl` #9a5fd6 / `--skl-d` |
| Efeitos | `--hp` #e04a3f, `--block` #4aa3e0, `--poison` #8fcf3f, `--burn` #ff7a2a, `--weak` #b89ad9, `--strength` #ff9f43, `--gold` #f2b43a |
| Raridade | `--rarity-common` #cfc3ad, `--rarity-uncommon` #7fcf6a, `--rarity-rare` #5fb0f0, `--rarity-legendary` #f2b43a |

## 3. Tipografia

| Papel | Fonte | Onde |
|---|---|---|
| Títulos (`--font-display`) | **Grenze Gotisch** 600/800 | Nome da carta, nome do inimigo, títulos de tela, botões de madeira |
| Texto (`--font-body`) | **Alegreya Sans** 500/800 | Descrições, números, etiquetas, balões |
| Rótulos (`--font-caps`) | **Alegreya Sans SC** 700 | Tipo da carta, rótulos curtos, abas |

Já carregadas no `index.html` pelo Google Fonts (licença OFL, listadas no `CREDITS.md`).
Números (dano, HP, preço) sempre em Alegreya Sans 800 com `font-variant-numeric: tabular-nums`. Grenze Gotisch nunca em texto corrido nem abaixo de 16 px.

## 4. Cartas

- Proporção **5:7**, contorno de tinta grosso, cantos levemente irregulares (desenhados à mão).
- **Corpo da carta = tipo**: vermelho ataque, azul defesa, roxo habilidade. Moldura interna no tom escuro do tipo.
- **Losango embaixo = raridade** (`--rarity-*`).
- **Custo numa chama** no canto superior esquerdo (a mesma chama da lanterna de energia). Sem energia: carta dessaturada e custo em `--hp`.
- Nome numa faixa de papel em Grenze Gotisch. Tipo numa pílula de tinta. Texto em papel, com os números destacados na cor do tipo.
- Carta que veio de item (`source: "item"`) ganha uma **moeda** no canto superior direito: dava para ter vendido.
- Na mão, as cartas ficam em leque e meio escondidas; passar o mouse levanta e amplia a carta.
- **Arte:** `src/ui/art/cardArt.ts`, uma entrada por `id` do `cards.json` (viewBox 100×70). Carta sem entrada usa a arte padrão do tipo.

## 5. Ícones de intenção e status

Todos em `src/ui/art/icons.ts` (símbolos SVG com contorno de tinta). Números sobre a arte levam contorno de tinta.

| Ícone | Símbolo | Cor |
|---|---|---|
| Atacar N | `i-sword` | aço + punho de madeira |
| Bloquear N / bloqueio | `i-shield` | `--block` |
| Buff | `i-buff` | `--strength` |
| Debuff | `i-poison`, `i-burn` ou `i-debuff` | cor do efeito |
| Veneno / Queimadura / Fraqueza / Força | `i-poison` / `i-burn` / `i-weak` / `i-strength` | cor do efeito |
| Vida, ouro, custo, derrota | `i-heart`, `i-coin`, `i-flamecost`, `i-skull` | — |

## 6. Personagens e cenários 2D

**Decidido:** desenhados em SVG à mão (não render do Blender), em `src/ui/art/sprites.ts`, uma entrada por `id` do `enemies.json`. Inimigo sem entrada aparece como uma sombra genérica de olhos amarelos, então dá para criar inimigo no JSON antes da arte.

Regras do traço:
- Contorno `--ink` de 6 (viewBox de ~250 px), detalhes internos de 3 a 4. O filtro `#rough` treme o traço.
- Uma sombra dura do lado direito, no tom `-d` da cor. Sem degradê no corpo.
- Cabeça e olhos grandes, silhueta clara. Assustador e simpático ao mesmo tempo.
- Inimigos olham para a esquerda, o jogador para a direita. Sombra elíptica preta 45% no chão.
- Elite e chefe têm um halo roxo leve. Chefe é bem maior que os outros.
- Partes que respiram ficam num `<g class="breathe">`; brilhos em `class="glow"`.

Feitos: Mercador (jogador), Esqueleto, Rato Gigante, Cavaleiro Ossudo (elite), Rei Ossudo (chefe da Cripta). A A04 adiciona Broto Venenoso, Casca-Dura, Espinheiro Bravo, Ent Guardião, Mãe-Raiz, Salamandra de Brasa, Guarda das Cinzas, Cavaleiro Dracônico e Dragão Ancião. Os nove novos corpos estão em `src/ui/art/dungeonSprites.ts`, registrados em `sprites.ts`.

Cenários em `src/ui/art/scene.ts` (viewBox 1600×900, recortado para caber em qualquer tela): Cripta (arcos, colunas, tochas e pedra), Floresta Viva (copa fechada, troncos, raízes e esporos) e Covil do Dragão (basalto, arcos quebrados, fissuras e fumaça). `getDungeonScene(dungeonId)` seleciona o fundo do combate, com fallback para a Cripta. Detalhes essenciais permanecem no recorte central do celular.

**Mapa** (`src/ui/map/render.ts`): uma folha de pergaminho com trilhas pontilhadas a tinta. Os nós são ícones desenhados em círculos de papel (`n-combat`, `n-elite`, `n-chest`, `n-event`, `n-campfire`, `n-boss` em `icons.ts`). O caminho já feito fica em tinta vermelha e cada nó vencido ganha um X vermelho. Os nós disponíveis têm halo de tocha pulsando. O chefe fica no topo, maior. Estados por `data-state`: `available`, `current`, `completed`, `locked`.

**Telas da run** (recompensa, fogueira, baú, evento, fim, baralho): painéis de papel pregado sobre a pedra. A recompensa usa a mesma carta da mão (`createCardFace` em `combat/render.ts`): qualquer tela que mostre carta deve usar essa função. O topo da run (vida, ouro, baralho) são etiquetas de papel no canto superior direito, flutuando por cima do combate.

Tela de combate: `src/ui/combat/render.ts` + `src/ui/theme.css`. Palco 16:9 em telas deitadas; em celular em pé, os inimigos sobem e a mão ocupa a base.


## 7. Cidade 3D

**Mundo aprovado — dezembro/2026.** Referência: `art/concept/world-v2/aprovado.png`. `village.ts` constrói um bairro de aproximadamente 30 × 9 m, com loja, oficina do ferreiro do lado oposto, torre de pedra, jardins cercados, muralha e arco da dungeon. Uma faixa de casas, árvores, colinas e castelo preenche o horizonte sem ampliar a área navegável. `worldArt.ts` contém materiais/peças e `worldMerchandise.ts` contém itens de estoque em 3D; `meshBatch.ts` agrupa as peças por material.

A entrada da loja e os móveis mantêm suas coordenadas. A entrada do ferreiro passou para `(5.5, 1.2, 9.24)`; sua integração está coberta por `hub.test.ts`. Colisões de objetos e muralhas vivem em `src/data/world.json`, compartilhadas com a cena. A arte dos personagens é a anterior e fica para uma rodada própria.

### 7.1 Câmera
**Primeira pessoa andando livre** na cidade e na loja (decisão do Alvinho, 30/11). Altura do olho 1,6 m, FOV 70°, mira no centro da tela. A lógica de movimento e colisão é da T10; a cena (A02) só recebe posição e direção da câmera. Mãos estilizadas no canto inferior quando houver item na mão.

### 7.2 Luz e materiais atuais
- Sol branco-quente, intensidade 2.7, posição `(-8, 14, 10)`, única luz com sombra (2048, PCF suave, bias contra artefatos).
- Hemisfério azul claro / chão castanho (1.6) e preenchimento ambiente quente (0.6). Céu em gradiente, neblina de 35 a 95 m.
- Três luzes pontuais: vitrine, interior e forja. Vidraças e lampiões emissivos da vila são agrupados numa única chamada de desenho.
- Ambiente: `MeshStandardMaterial`, cores por vértice, roughness 0.9, flat shading. Frascos usam uma casca de vidro de opacidade 0.24 e líquido sólido, sem refração de tela. Sem textura projetada nos objetos.
- Telhas individuais com sobreposição; telhas da loja têm seção curva. Pedra/caixilhos têm espessura e chanfros, onde visíveis. O calçamento usa dez triângulos por pedra e variação determinística. Casas distantes têm volumes simplificados e telhados fechados.
- As capturas e as regressões de `scripts/capture-world-v2.mjs` verificam o orçamento de 50 draw calls e 60 mil triângulos. Registros em `art/screens/world-v2/metrics.json`.

### 7.3 Kit modular original e medidas (fontes preservadas)
- **1 unidade = 1 metro.** Escala aplicada (Ctrl+A) antes de exportar.
- **Grid de 2 m.** Paredes têm 2 m de largura, **pé-direito de 3 m** por andar, espessura 0.2 m.
- **Origem** de cada peça no **canto inferior esquerdo da face da frente**, no chão (z = 0). Assim tudo encaixa no grid sem ajuste.
- Frente do modelo virada para **-Y** no Blender (vira +Z no Three.js com a exportação padrão +Y up).
- Faces planas (Shade Flat), sem bevel, sem subdivisão.
- Nome do arquivo = nome do objeto, em snake_case: `kit_parede_janela.glb`.

### 7.4 Orçamento de polígonos
| Tipo | Triângulos (máx.) |
|---|---|
| Peça do kit modular | 150 |
| Prop pequeno (barril, caixote, poste) | 150 |
| Árvore | 200 |
| NPC (gerado, um objeto) | 1.500 (2.000 com mochila) |
| Prédio especial montado (torre, portão) | 2.000 |
| **Cena inteira da avenida** | **60.000** |

### 7.5 NPCs (clientes)
Os 4 clientes (`npc_<id>.glb`) foram gerados por imagem→3D (Hunyuan3D-2mini local) a partir da concept em `art/concept/`, com ~1.500 triângulos (colecionador ~2.000) e **um objeto só**, sem rig e sem partes separadas. Textura própria de 528×256 (concept projetada na frente/costas, cor sólida da paleta nas laterais), filtro `Nearest`. Pés na origem, frente em +Z no Three.js, 1,58 m até a cabeça.
A caminhada é feita no código no objeto inteiro: balanço lateral (±4°), pulinho (0,05 m por passo) e leve inclinação para a frente ao andar. Contorno fino (casca invertida) só nos personagens e objetos pequenos.

### 7.6 Exportação
`File > Export > glTF 2.0`, formato **.glb**, +Y up, "Apply Modifiers", materiais exportados, sem câmeras e sem luzes. A `palette.png` vai embutida (são 400 bytes). Um arquivo por modelo em `public/models/`.

## 8. Lista de modelos para o dia de Blender

Em ordem de prioridade. Se o dia acabar no meio, o que sobrou fica com placeholder (caixas) sem quebrar o jogo.

**P1 — Sem isso não há cidade (≈ 4 h)**
1. `kit_parede` (2 × 3 m)
2. `kit_parede_janela`
3. `kit_parede_porta`
4. `kit_canto`
5. `kit_telhado_2m` (uma água)
6. `kit_telhado_ponta` (empena triangular)
7. `kit_chao_rua` (2 × 2 m de pedra)
8. `kit_calcada`
9. `loja_fachada`: placa pendurada, toldo `tecido_vinho`, vitrine com janela larga
10. `npc_nobre`, `npc_aventureiro`, `npc_mago`, `npc_colecionador`

**P2 — Interior da loja (≈ 2 h)**
11. `loja_balcao`
12. `loja_vitrine` (expositor com 3 a 6 nichos)
13. `loja_prateleira`
14. `loja_porta` (abre girando, separada da parede)
15. Itens de vitrine genéricos: `item_espada`, `item_pocao`, `item_amuleto`, `item_bau`

**P3 — Avenida viva (≈ 2 h)**
16. `ferreiro` (montado do kit + bigorna e chaminé)
17. `torre_mago` (cilindro facetado de 8 lados, telhado cônico `tecido_azul`)
18. `portao_dungeon` (arco de pedra com brilho `magia`)
19. Props: `barril`, `caixote`, `poste`, `banca`, `arvore`, `arbusto`
20. Figurantes: `npc_aldeao_1`, `npc_aldeao_2`

**P4 — Se sobrar tempo**
21. Variações do kit: `kit_parede_madeira`, `kit_janela_sacada`.

## 9. Juice (T14, feita pelo Claude)

| Momento | Efeito | Duração |
|---|---|---|
| Hover na carta | Sobe 16 px, gira -2°, sombra maior | 120 ms |
| Jogar carta | Voa até o alvo e some com faísca da cor do tipo | 250 ms |
| Dano no inimigo | Pisca branco, tremida 6 px, número flutuante `--c-dano` subindo | 300 ms |
| Dano no jogador | Tela treme 8 px, vinheta vermelha 20% | 250 ms |
| Bloqueio absorve | Número em `--c-bloqueio` com som de metal | 300 ms |
| Moeda | Partículas `--c-ouro` voando até o contador | 600 ms |
| Venda na loja | Balão do cliente + "+N" em ouro sobre o balcão | 800 ms |
| Cidade → dungeon | Câmera atravessa o portão, fade para `--c-fundo` | 900 ms |

Tremidas e flashes respeitam `prefers-reduced-motion` (troque por fade curto).

## 10. Cartas de itens — direção v2 aprovada (03/12/2026)

As [quatro pranchas de conceitos v2](../art/concept/items-v2/README.md) estabelecem a direção visual aprovada por Alvinho para os 20 itens. Mantêm o contorno preto grosso e levemente irregular, um objeto principal por carta, silhueta clara, fundo simples, poucos detalhes internos e áreas brancas neutras, sem amarelado. Evitar hachuras, textura envelhecida e adereços em excesso.

As pranchas são referências visuais, geradas com ImageGen. As implementações A04/A05 traduzem suas silhuetas para SVGs e geometria procedural; os PNGs não são recortados nem usados como textura. Nome, raridade, valor e ações continuam renderizados pela interface a partir dos dados do jogo. Prompts e IDs estão em `art/concept/items-v2/prompts.json`.

**A04 — combate (04/12/2026):** as 25 cartas de combate adotam a direção v2 em SVG: um elemento central, contorno de 4 unidades, cor chapada e uma sombra dura. Faixas em `--steel` mantêm brancos frios sem amarelado; janela lisa sem filtro de ruído. Ataque, defesa e habilidade continuam identificados pela moldura vermelha, azul e roxa. As oito conversões especificadas na A04 mantêm a identidade dos respectivos itens; IDs com `+` usam a mesma arte da base.

**A05 — itens (04/12/2026):** os 20 itens têm arte própria em `itemArt.ts` nas telas de loja, loot e mochila. Silhuetas de itens convertíveis compartilham a arte da carta correspondente quando aplicável. `itemFace.ts` mostra raridades em português, selo de conjunto e indicador de conversão, com fundo liso e faixas em `--steel`. Os 20 modelos em `worldMerchandise.ts` usam a paleta `TOWN`, uma malha combinada por objeto, sem transparência, e 36–240 triângulos por modelo. Corações, coroa e itens de fogo recebem destaque por forma/cor e emissão discreta.

Verificação: `node scripts/capture-a05.mjs` captura a UI de produção em desktop/celular e usa a cena real para conferir a vitrine com nove itens. O caso de nove coroas fica em 40 draw calls / 59.912 triângulos no enquadramento geral, sem NPCs (o mesmo escopo de orçamento da regressão de inventário do script do mundo). Personagens e a cena existente não são alterados pela A05. Capturas e relatório: `art/screens/a05/`.
