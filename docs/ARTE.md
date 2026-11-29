# Direção de arte

> Referência visual do jogo. Vale para o Alvinho no Blender e para o Gemini no código. Complementa a seção 8 do `docs/GDD.md`.
> Versão 0.1 · 29/11/2026 · Paleta oficial: **Âmbar e Musgo**, escolhida pelo Alvinho em 29/11 ([página com as 3 propostas](https://claude.ai/artifact/6myKaiW3aaK1smkNSqW57T)).
> Itens com **⏳ PENDENTE** ainda esperam decisão. Até lá, siga a recomendação.

## 1. Ideia em uma frase

**Uma cidade de lampião, quente e aconchegante, por cima de dungeons frias onde só a brasa brilha.** Os dois mundos usam o mesmo material: formas facetadas, cor chapada, sol baixo vindo da esquerda e sombra fria. O 2D da dungeon parece feito das mesmas peças que o low poly da cidade.

Regras que valem para tudo:
1. **Cor chapada, sem textura e sem degradê.** Volume vem de faces com tons diferentes (claro na luz, escuro na sombra), nunca de gradiente.
2. **Toda cor vem da paleta.** No Blender, do `art/palette.png`. No código, de `src/ui/palette.css` ou `src/ui/palette.ts`. Nenhum hex solto.
3. **Silhueta primeiro.** Cada personagem, inimigo e prédio tem que ser reconhecível só pela silhueta, em tamanho pequeno.
4. **Cidade quente, dungeon fria.** Na cidade, o tom dominante é âmbar. Na dungeon o fundo é ameixa escura e só as cores de efeito (brasa, dano, veneno, magia) acendem.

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

### 2.3 Dungeon, combate e menus (`src/ui/palette.css`)

| Variável | Hex | Uso |
|---|---|---|
| `--c-fundo` | `#15121c` | Fundo da dungeon e do combate |
| `--c-painel` | `#231d2b` | Cartas, painéis, barras vazias |
| `--c-painel-2` | `#342a3d` | Painel em destaque, hover, bordas internas |
| `--c-texto` | `#efe6d8` | Texto principal |
| `--c-texto-suave` | `#a99fae` | Texto secundário, contadores |
| `--c-brasa` | `#e0a050` | Destaque: energia, botão principal, seleção, alvo |
| `--c-dano` | `#c8463d` | HP, dano, intenção de ataque |
| `--c-bloqueio` | `#6fa3c7` | Bloqueio, intenção de defesa |
| `--c-veneno` | `#8fbf4a` | Veneno |
| `--c-queimadura` | `#e8743a` | Queimadura |
| `--c-magia` | `#a879d6` | Habilidades, buffs, debuffs |
| `--c-cura` | `#7fd09a` | Cura, fogueira |
| `--c-ouro` | `#e0a84a` | Moedas e preço |

As cores provisórias da T03 (`#17131a`, `#241e27`, `#efe6d8`, `#e0a050`) mapeiam direto para `--c-fundo`, `--c-painel`, `--c-texto` e `--c-brasa`.

## 3. Tipografia

| Papel | Fonte | Onde |
|---|---|---|
| Títulos (`--font-display`) | **Grenze Gotisch** 500/700 | Nome da carta, nome do inimigo, títulos de tela, nome da loja |
| Texto (`--font-body`) | **Alegreya Sans** 400/500/800 | Descrições, números, botões, balões |
| Rótulos (`--font-caps`) | **Alegreya Sans SC** 500/700 | Tipo da carta, rótulos curtos, abas |

Carregar no `index.html` (Google Fonts, licença OFL, listar no `CREDITS.md`):
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Grenze+Gotisch:wght@500;700&family=Alegreya+Sans:wght@400;500;800&family=Alegreya+Sans+SC:wght@500;700&display=swap">
```
Números (dano, HP, preço) sempre em Alegreya Sans 800 com `font-variant-numeric: tabular-nums`. Grenze Gotisch nunca em texto corrido nem abaixo de 16 px.

## 4. Cartas

- Proporção **5:7**, cantos **chanfrados** (polígono de 8 lados via `clip-path`), não arredondados.
- **Borda = raridade** (`--rarity-common` `#b9ae9f` osso, `--rarity-uncommon` `#7fb069` verde, `--rarity-rare` `#5f9fd6` azul, `--rarity-legendary` `#e0a84a` ouro). Lendária ganha um brilho lento na borda.
- **Rótulo do tipo e arte = tipo** (`--type-attack` dano, `--type-defense` bloqueio, `--type-skill` magia).
- Custo num losango de `--c-brasa` no canto superior esquerdo. Se faltar energia: carta em 45% de opacidade e custo em `--c-dano`.
- Cartas que vieram de item (`source: "item"`) mostram um pequeno selo de moeda no canto superior direito, para lembrar que aquilo podia ter sido vendido.
- Arte da carta: até ter ilustração, um bloco com dois triângulos (tom do tipo + o mesmo tom 30% mais escuro), igual à página das propostas.

## 5. Ícones de intenção e status

Formas simples, facetadas, em SVG inline de 1 cor (a cor do token). Até os SVGs existirem, use o caractere.

| Ícone | Placeholder | Cor |
|---|---|---|
| Atacar N | ⚔ N | `--c-dano` |
| Bloquear N | 🛡 N | `--c-bloqueio` |
| Fortalecer | ↑ | `--c-magia` |
| Debuff (veneno, fraqueza) | ☠ N | `--c-veneno` ou `--c-magia` |
| Veneno / Queimadura / Fraqueza / Força (status) | gota / chama / espada quebrada / punho | token de cada efeito |

## 6. Inimigos 2D

**⏳ PENDENTE (decisão do Alvinho): como fazer os inimigos.** Recomendado: **render ortográfico do Blender**. Modelar o inimigo com o mesmo swatch, renderizar de frente (câmera ortográfica, 3/4 de leve, fundo transparente, Workbench ou EEVEE com luz da esquerda) em PNG de 512 px, salvar em `public/enemies/<id>.png`. Une os dois mundos de verdade e reaproveita o dia de Blender. Alternativa mais barata: SVG facetado desenhado à mão, como o esqueleto da página de propostas.

Em qualquer caso: inimigo olha para a esquerda (para o jogador), olhos ou ponto focal em `--c-brasa`, sombra elíptica preta 35% no chão. Animação no código: respirar (escala Y 1 → 1.03, 2 s), avançar 12 px ao atacar, piscar branco ao levar dano.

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
21. Inimigos para render 2D (se a seção 6 for aprovada): `esqueleto`, `rato_gigante` primeiro.
22. Variações do kit: `kit_parede_madeira`, `kit_janela_sacada`.

## 9. Juice (para a T14)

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
