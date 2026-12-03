# A03 — Loja e avenida parecidas com a concept (🎨 arte)

Tarefa da direção de arte. Objetivo: a screenshot `fachada` ficar parecida com `art/concept/loja_fachada.png`, e o interior ficar aconchegante. **Não** mude a API `WorldScene` da A02, `src/engine/**`, `src/data/**` nem as telas 2D. Testes, `tsc` e `build` continuam passando. O orçamento continua: ≤ 60k triângulos visíveis, ≤ 50 draw calls (mesclar estáticos por material), chunk da cena fora do bundle inicial.

Abra a concept e as screenshots atuais (`art/screens/a02/*.png`) lado a lado antes de começar. Cada item abaixo é uma diferença que dá pra ver nas duas imagens.

Referência de jogo (Alvinho, 30/11): a parte da loja/cidade deve lembrar **Fell & Sell**; a dungeon, **Slay the Spire**. Prioridade desta rodada, nesta ordem: **(0) personagens**, **(1) cenário sem cara de papelão**, depois o resto.

## 0. Personagens (prioridade máxima)
Hoje a textura projetada dos NPCs fica toda quebrada (manchas, serrilhado, cores que não batem). Troque a abordagem:
- [ ] Ponto de partida: o commit `1705711` já tem uma variante de cor sólida por face; reaproveite o que servir.
- [ ] **Sem textura de imagem.** Ao carregar cada `npc_*.glb`, converta para **cor por face**: amostre a textura atual no centro de cada triângulo, **quantize para a cor mais próxima da paleta** (`art/palette.png`, ~12 tons de pele/roupa/cabelo) e grave como `vertex color` (geometria não indexada, flat). Depois descarte o `map`. Resultado: blocos de cor chapada, como o resto da cena.
- [ ] Suavize o ruído antes de quantizar: cada face pega a **cor mais comum entre ela e as vizinhas** (1 passada de filtro de moda), para não sobrar face solta de outra cor.
- [ ] Guarde o resultado: script `scripts/bake-npc-colors.mjs` que gera `public/models/npc_<id>_flat.glb` (vertex color, sem textura), e a cena passa a carregar os `_flat`. Os originais ficam.
- [ ] Contorno de casca invertida continua; olhos: 2 pontinhos escuros (`ink`) colados no rosto se a cabeça perder os olhos na quantização.
- [ ] Screenshot `npcs.png`: os 4 clientes lado a lado, de frente e de perfil, a ~2 m da câmera.

## 0.1 Cenário sem cara de papelão
O que dá a impressão de papelão hoje: paredes finas de cor única, cantos sem espessura, nada de sombra de contato, chão liso.
- [ ] **Paredes do kit com espessura real** (0,2 m, como manda o ARTE.md 7.3) e chanfro nas quinas: hoje são planos finos e de lado parecem cartolina. Pode ser em código (extrudar) ou reexportar os .glb.
- [ ] **Toon menos achatado**: gradiente de 4–5 degraus em vez de 3, ou `MeshStandardMaterial` flat como diz o ARTE.md 7.2; testar os dois e ficar com o que separa melhor as faces.
- [ ] **Espessura**: toda borda visível (quinas, beirais, caixilhos, telhado) mostra volume; nada de plano sem espessura visto de lado.
- [ ] **Variação de cor**: cada parede/telha/tábua com variação leve por face (±6% de brilho, `vertex color`), para não ser chapado-liso.
- [ ] **Sombra de contato / AO falso**: escurecer por `vertex color` a base das paredes (0–0,4 m), embaixo dos beirais e os cantos internos; mancha escura macia (plano com gradiente radial) sob NPCs, barris e móveis.
- [ ] **Contorno escuro** fino também nas quinas da fachada (linhas `EdgesGeometry` com ângulo > 40°, cor `ink` a 60%), mesclado num draw call.

## 1. Céu, luz e entorno
- [ ] **Céu azul**, não creme. Gradiente vertical (horizonte `#bfe0f5` → topo `#5aa7e6`) num domo ou `scene.background` com CanvasTexture. Atualize `SCENE.ceu`, `SCENE.neblina` (azul claro esverdeado, ex. `#cfe3e6`) em `art/gen_palette.py` e regenere `palette.css/.ts`.
- [ ] **Nuvens low poly**: 5 a 8 aglomerados de icosaedros brancos achatados, flat shading, parados lá no alto.
- [ ] **Luz menos laranja**: sol branco-quente (`#fff1d6`, int. ~2.4), hemisfério céu azul claro / chão `sombra_ambiente`, exposição ~1.0. A sombra deve ficar fria (lilás), a parte iluminada quente mas não alaranjada.
- [ ] **Fim do mundo escondido**: nada de chão marrom liso no horizonte. Grama verde (`musgo`) atrás das casas, arbustos (esferas facetadas agrupadas), 3 a 5 **árvores** low poly (tronco + 2–3 blocos de copa facetados, ≤ 200 tris cada) e, ao fundo, colinas e a silhueta de um castelo (caixas e cones em cor dessaturada, só silhueta).

## 2. Fachada da loja (o que mais pesa)
- [ ] **2 andares** + sótão na empena (o kit tem pé-direito 3 m por andar). O 2º andar **projeta ~0,4 m para a frente** (beiral/jetty) com mãos-francesas de madeira embaixo.
- [ ] **Enxaimel** visível: vigas escuras em X e diagonais sobre reboco creme no 2º andar e empena (pode ser geometria fina sobre a parede).
- [ ] **Vitrine grande** no térreo à esquerda da porta (~2,5 m × 1,6 m, caixilho de madeira em grade, vidro `lampiao` emissivo), com 2 prateleiras atrás **mostrando os itens dos slots** de verdade (frascos, espada, cristal). Use os slots da A02 que ficam perto da vitrine.
- [ ] **Placa pendurada** num braço de ferro saindo da quina: escudo de madeira com o ícone de poção (`itemArt('pocao_menor')` → CanvasTexture), balançando de leve.
- [ ] **3 lampiões de parede** (um de cada lado da porta, um na quina), vidro emissivo; 1 `PointLight` quente e fraca na porta.
- [ ] **Floreiras** em todas as janelas de cima e **vasos de flor** no chão (caixa de madeira + bolinhas laranja/brancas + folhas verdes).
- [ ] **Chaminé** de pedra no telhado, **degrau de pedra** na porta, **base de pedra** (~0,4 m) ao longo do térreo.
- [ ] Props na calçada: 2 barris, 1 caixote, 1 banco ou cerca baixa.

## 3. Avenida e vizinhos
- [ ] **Pedras do chão**: hoje são lajes grandes e espaçadas sobre marrom. Troque por paralelepípedos pequenos (~0,3–0,5 m) bem juntos, cinza-bege com variação leve de cor; o rejunte escuro mal aparece. Uma textura gerada em canvas (Voronoi simples) num plano facetado resolve e economiza triângulos.
- [ ] Vizinhos com **alturas diferentes** (1, 2 e 2 andares + empena), recuos diferentes e telhados virados para lados diferentes (um com a empena para a rua, outro com o beiral). Nada de fileira chapada.
- [ ] Casas **também do outro lado** da avenida (só fachada, atrás da câmera da shot `fachada`), para a shot `avenida` não ter vazio.
- [ ] Poste de lampião na rua a cada ~8 m.

## 4. Interior
- [ ] **Corrigir o artefato** da parede lateral (mancha clara na janela; provavelmente z-fighting entre vidro e parede ou face invertida).
- [ ] Paredes internas de **tábuas** (não reboco verde liso) com rodapé e vigas no teto.
- [ ] **Móveis com cara de móvel** (geometria em código, com pernas, tampo, tábuas, ≤ 300 tris cada): balcão com frente em tábuas e tampo mais claro, estantes fechadas (laterais + fundo + 3 prateleiras) em vez de pranchas soltas, suportes de item como pequenos expositores (não blocos marrons), baú com tampa curva e ferragens.
- [ ] **Decoração**: tapete no chão, ervas e uma réstia penduradas, 2–3 velas acesas no balcão, livros/rolos numa prateleira, balança no balcão, quadro ou mapa na parede, barril de espadas no canto.
- [ ] **Lampião do teto** pequeno (o atual vira um borrão gigante); luz interna quente vinda dele + feixe de luz entrando pela vitrine (plano aditivo transparente).

## 6. Pronto quando
- `npm test`, `npx tsc --noEmit`, `npm run build` passam; orçamento respeitado (mostrar no HUD da prévia).
- Screenshots 1280×720 regeradas em `art/screens/a03/` (`fachada`, `interior`, `balcao`, `avenida`, `npcs`) **e** uma imagem `fachada_vs_concept.png` com a concept e a screenshot lado a lado.
- Cada checkbox acima marcado no corpo do PR, com a observação de onde aparece na screenshot.
