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

Feitos: Mercador (jogador), Esqueleto, Rato Gigante, Cavaleiro Ossudo (elite), Rei Ossudo (chefe da Cripta).

Cenários em `src/ui/art/scene.ts` (viewBox 1600×900, recortado para caber em qualquer tela). Feito: Cripta (arcos, colunas, tochas, chão de pedra). Floresta Viva e Covil do Dragão vêm depois, com a mesma estrutura.

**Mapa** (`src/ui/map/render.ts`): uma folha de pergaminho com trilhas pontilhadas a tinta. Os nós são ícones desenhados em círculos de papel (`n-combat`, `n-elite`, `n-chest`, `n-event`, `n-campfire`, `n-boss` em `icons.ts`). O caminho já feito fica em tinta vermelha e cada nó vencido ganha um X vermelho. Os nós disponíveis têm halo de tocha pulsando. O chefe fica no topo, maior. Estados por `data-state`: `available`, `current`, `completed`, `locked`.

**Telas da run** (recompensa, fogueira, baú, evento, fim, baralho): painéis de papel pregado sobre a pedra. A recompensa usa a mesma carta da mão (`createCardFace` em `combat/render.ts`): qualquer tela que mostre carta deve usar essa função. O topo da run (vida, ouro, baralho) são etiquetas de papel no canto superior direito, flutuando por cima do combate.

Tela de combate: `src/ui/combat/render.ts` + `src/ui/theme.css`. Palco 16:9 em telas deitadas; em celular em pé, os inimigos sobem e a mão ocupa a base.


## 7. Cidade 3D

### 7.1 Câmera
Recomendado: **câmera fixa em perspectiva de 3/4, alta, com FOV baixo (~30°)**, olhando a avenida de lado, quase isométrica. O jogador só faz **pan horizontal** ao longo da avenida (arrastar ou setas), sem girar e sem zoom livre. Isso esconde a parte de trás dos prédios (não precisa modelar) e mantém o enquadramento sempre bonito. Ao clicar num prédio, a câmera desliza até ele.

### 7.2 Luz
- `DirectionalLight` cor `SCENE.sol`, intensidade ~2.2, vinda da **esquerda e de cima** (posição relativa ≈ (-6, 8, 4)), ângulo de fim de tarde. Única luz com sombra (`shadow.mapSize` 1024, sombra suave PCF).
- `HemisphereLight` com céu `SCENE.ceu` e chão `SCENE.sombra_ambiente`, intensidade ~0.9. É ela que deixa a sombra fria e levemente roxa.
- Janelas e lampiões usam a célula `lampiao` com `emissive` igual à cor (brilho falso, sem luz real). No máximo 2 ou 3 `PointLight` reais (porta da loja, portão da dungeon).
- `THREE.Fog` com `SCENE.neblina` para sumir as pontas da avenida.
- Materiais: `MeshStandardMaterial` com `roughness` 1, `metalness` 0, `flatShading: true`, textura `palette.png` com `NearestFilter`.

### 7.3 Kit modular e medidas (Blender)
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
| NPC (corpo + cabeça) | 400 |
| Prédio especial montado (torre, portão) | 2.000 |
| **Cena inteira da avenida** | **60.000** |

### 7.5 NPCs sem rig
Dois objetos separados no mesmo `.glb`: `corpo` (origem nos pés) e `cabeca` (origem na base do pescoço). O código faz a caminhada: balanço lateral do corpo (±4°), pulinho (0.05 m a cada passo) e a cabeça atrasada um pouco em relação ao corpo. Altura do NPC: **1.6 m** (passa com folga pela porta de 2 × 3 m). Cada cliente se distingue pela silhueta do chapéu e pela cor do tecido.

| Cliente | Silhueta | Tecido |
|---|---|---|
| Nobre | Chapéu alto com pena, capa | `tecido_vinho` + `ouro` |
| Aventureiro | Capuz, mochila nas costas | `tecido_verde` + `madeira` |
| Mago | Chapéu pontudo, cajado | `tecido_azul` + `magia` |
| Colecionador | Cartola baixa, monóculo, maleta | `tecido_creme` + `ferro` |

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
