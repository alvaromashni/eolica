# Personagens estáticos · conceitos aprovados v4

Sete modelos GLB low poly modelados com cores chapadas, sem texturas,
esqueleto, skinning ou animações. A geometria segue a paleta, os volumes e os
acessórios das [pranchas aprovadas](../../../art/concept/characters-v4/README.md).

## Escala

Uma unidade equivale a **um metro**. O eixo vertical no GLB é +Y, a frente é +Z
e o chão é Y=0. A origem fica no chão, no centro do corpo; importar com escala 1.
Não normalizar cada arquivo para a mesma altura.

Altura corporal mede dos pés ao topo da cabeça, sem cabelo nem chapéu. Altura
total inclui cabelo, chapéu e pena e corresponde ao bounding box exportado.

| Personagem | Corpo | Total | GLB |
| --- | ---: | ---: | --- |
| Goblin | 1,05 m | 1,11 m | [goblin.glb](goblin.glb) |
| Colecionador | 1,56 m | 1,78 m | [colecionador.glb](colecionador.glb) |
| Aventureira | 1,68 m | 1,81 m | [aventureira.glb](aventureira.glb) |
| Nobre | 1,78 m | 2,12 m | [nobre.glb](nobre.glb) |
| Mago | 1,80 m | 2,23 m | [mago.glb](mago.glb) |
| Elfo | 1,92 m | 1,98 m | [elfo.glb](elfo.glb) |
| Orc | 2,20 m | 2,46 m | [orc.glb](orc.glb) |

O orc tem aproximadamente 2,1 vezes a altura corporal do goblin. A formação na
tela de revisão preserva as dimensões dos arquivos, sem redimensionar os modelos.
O enquadramento individual move a câmera, mantendo a escala do objeto.

## Arquivos e materiais

- `manifest.json`: dimensões, número de triângulos e tamanhos reais dos GLBs.
- `bastao_mago.glb`: bastão independente, com origem no chão. No GLB do mago o
  bastão também permanece uma malha separada do corpo, com o nome `staff` e
  pivô próprio. `extras.gripPointMeters` registra o ponto de pega em coordenadas
  locais do GLB; no Blender há um marcador `staff.grip` na mesma posição.
- Cada corpo usa uma malha/material com a paleta gravada em `COLOR_0` e normais
  facetadas. O mago usa uma segunda malha para o bastão. Preservar vertex colors
  ao importar em outra ferramenta.
- As sete figuras totalizam aproximadamente 10,9 mil triângulos. Os GLBs dos
  personagens somados ficam abaixo de 1 MB.
- [Fonte Blender editável](../../../art/models/characters-v4/personagens.blend):
  partes nomeadas, materiais de cor, unidades métricas, formação comparativa,
  câmera e iluminação. Não contém armature nem ações de animação.

## Polimento das silhuetas

Os perfis `SILHOUETTES` do gerador ajustam proporção de cabeça/tronco, largura e
profundidade por personagem, com o topo da cabeça ancorado na altura corporal.
O colecionador tem casaco e barriga mais largos; os rostos usam planos de bochecha
e mandíbula menores para suavizar o contorno sem perder a linguagem low poly.
As mangas seguem seções perpendiculares ao braço, com fechamento do ombro voltado
ao torso. Nariz, bigode e gola do colecionador foram redesenhados em geometria.
O capuz da aventureira tem abertura frontal em V, e o rabo de cavalo usa um
contorno curvo e afunilado ligado à faixa do cabelo.
As alturas da tabela e o pivô do bastão continuam os mesmos.

## Revisão e reprodução

Execute `npm run dev` e abra `/?cena=modelos&personagem=todos` (ou
`/?cena=personagens`). O seletor abre cada personagem com o conceito 2D ao lado;
arraste para girar, use a roda para aproximar e os botões para vistas ortográficas.
`personagem=orc&angle=side` abre diretamente um modelo e um ângulo.

Geração reproduzível, sem plugins ou serviços pagos:

```text
blender --background --factory-startup --python scripts/build-static-characters.py -- --render
node scripts/capture-static-characters.mjs
```

O primeiro comando requer Blender 4.5; o segundo requer Playwright/Chromium.
As capturas são dos GLBs efetivamente carregados no Three.js. A validação confere
escala, origem no chão, vertex colors, coordenadas finitas, orçamento de triângulos,
ausência de animações/skinning e o bastão independente. Capturas e resultados em
`art/screens/characters-v4/`.

Esta entrega cobre os assets estáticos e o estúdio de revisão. O sistema de
movimentação dos NPCs do jogo é uma etapa separada.
