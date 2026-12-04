# Personagens animados

Os sete modelos usam a geometria e as cores dos conceitos aprovados v4, com
esqueletos de 20 ossos, skinning e três clipes exportados em cada GLB:

- **Idle**: respiração sugerida pelo tronco, troca discreta de peso e olhar.
- **Walk**: apoio dos pés, flexão de joelhos, subida e descida do quadril,
  contrarrotação do tórax, balanço dos braços e acompanhamento de capa/cabelo.
- **Greet**: levantar o braço, acenar com a mão e retornar ao repouso.

O cumprimento usa arcos limitados em um plano estável: ombro e cotovelo levantam
uma vez, o punho acena enquanto o braço permanece elevado, e o braço baixa.
As rotações não são reconstruídas a partir de direções opostas, evitando giros
de roll ao cruzar a altura do ombro. Os quaternions mantêm sinais contínuos.

O goblin tem passada rápida; o orc tem transferência lateral de peso mais forte;
o elfo anda com movimento mais contido; o mago e o colecionador dão passos curtos.
O bastão usa peso integral em um osso próprio, ligado à posição da mão por uma
pose de braço calculada por IK. Sua malha permanece rígida durante o movimento.
Rosto, orelhas, chapéu e cobertura do cabelo compartilham o osso da cabeça para
preservar o encaixe. Capa e rabo de cavalo têm movimento secundário discreto.

Uma unidade continua valendo um metro. Os GLBs são orientados em +Y vertical,
+Z frontal. As alturas corporais permanecem as da versão estática v4, de 1,05 m
(goblin) a 2,20 m (orc). `manifest.json` contém a velocidade de referência de cada
caminhada. O ator ajusta o tempo do clipe à velocidade real e mistura repouso e
caminhada ao parar e arrancar. Os quatro clientes já usam esses modelos na loja;
elfo, goblin e orc estão disponíveis no estúdio para revisão.

## Revisão

`/?cena=modelos&personagem=todos&animacao=Walk&angle=three` mostra as caminhadas.
O seletor permite comparar os três clipes, pausar, reduzir a velocidade e arrastar
o tempo. `animacao=nenhuma` carrega a pose original v4 para comparar o modelo.
A formação usa as escalas reais, e a revisão individual mostra o conceito 2D.

Fontes editáveis em `art/models/characters-v5/`, com ações e pesos de cada rig.
As faces das pernas ocultas pela túnica fechada do mago foram removidas para não
atravessar o tecido. As mangas duplicadas internas foram removidas, e as abas das
botas do orc foram estreitadas para não se cruzarem durante o passo.

## Reprodução e checagens

```text
blender --background --factory-startup --python-exit-code 1 --python scripts/build-animated-characters.py
node scripts/capture-animated-characters.mjs
node scripts/capture-animated-characters.mjs --poses
node scripts/verify-animated-world.mjs
```

Requer Blender 4.5 e Playwright/Chromium. O gerador reutiliza o modelador v4 e
confere a cobertura do cabelo antes de aplicar o rig. A exportação usa trilhas
NLA separadas para os clipes ([documentação do Blender](https://docs.blender.org/manual/en/4.5/addons/import_export/scene_gltf2.html)).

A checagem no navegador amostra 48 instantes de cada um dos 21 clipes e verifica
coordenadas válidas, contato com o chão, continuidade no fechamento do ciclo,
movimento do corpo e deslizamento durante o apoio. Confere também esqueletos
independentes por instância e preservação das distâncias no bastão. A verificação
da loja carrega os quatro clientes v5, os desloca e registra erros do navegador.
O cumprimento recebe ainda 240 amostras por personagem para limitar a rotação
acumulada e os saltos de ombro, cotovelo e punho, detectando giros completos.
Relatórios e capturas reais ficam em `art/screens/characters-v5/`.
