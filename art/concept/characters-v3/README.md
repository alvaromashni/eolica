# Personagens orgânicos — reconstrução do sketch

`aprovado.png` registra a direção visual aprovada. As oito imagens `*-front.png`
e `*-back.png` são referências técnicas geradas com ImageGen a partir dessa direção:
uma figura inteira, vista ortográfica, pose A relaxada, rosto/roupa/acessórios
consistentes. As costas são inferidas, portanto não são uma reprodução exata de
partes que o sketch não mostra.

## Produção dos GLBs

1. `scripts/generate-character-shape.py` usa o Hunyuan3D-2mini local, mini-turbo,
   5 passos, resolução 384 e seed 12345. Requer PyTorch/CUDA e pesos já instalados.
   Defina `EOLICA_AI3D_HOME` para a pasta que contém o checkout `Hunyuan3D-2`.
   O script trabalha offline e não chama serviços pagos.
2. `scripts/prepare-character-albedo.py <id>` prepara as referências frente/costas
   com dilatação de cor nas bordas transparentes (Python, Pillow, NumPy, OpenCV).
3. Blender 4.5: `blender --background --factory-startup --python
   scripts/finish-generated-character.py -- <id>` reduz a malha para aproximadamente
   16 mil triângulos, projeta/bakeia a cor em uma textura 2048², gera uma LOD de
   aproximadamente 4,5 mil triângulos e exporta o esqueleto de 18 ossos com Idle/Walk.

IDs: `aventureiro`, `mago`, `nobre`, `colecionador`. Intermediários ficam em
`tmp/characters-v3/`, ignorado pelo Git. Os GLBs finais em
`public/models/characters-v3/` são suficientes para executar o jogo; não é
necessário instalar Python, Blender ou modelos de IA para jogar/buildar.

## Revisão no navegador

`npm run dev`, depois `/?cena=personagens&personagem=todos`.
Arraste para girar; selecione um personagem para examiná-lo de perto.
Parâmetros adicionais: `angle=front|three|side|back`, `pose=idle|walk`,
`paused=1` e `time=0.25`. A tela mostra os GLBs reais com as animações exportadas.

`node scripts/capture-characters.mjs` captura a formação e 16 quadros de caminhada.
`--character=mago --quick` examina um personagem. Requer Playwright/Chromium.
Também verifica clonagem independente dos esqueletos, deformação durante o ciclo,
coordenadas finitas, contato com o chão, texturas e visibilidade das LODs.

A malha distante entra a 10 metros; cada NPC visível usa uma malha/material.
O orçamento de revisão da cena com NPCs próximos passa a 140 mil triângulos;
o mundo sem NPCs e com inventário cheio continua limitado a 60 mil.
FPS de captura em Chromium/SwiftShader é apenas diagnóstico, não benchmark mobile.

## Limites visuais

A reconstrução mantém silhueta e detalhes reconhecíveis, mas ainda é uma
aproximação do desenho. A pintura projetada pode esticar em vistas de perfil,
especialmente nas mangas e em acessórios que a referência frontal oculta.
Roupas e cabelo usam pesos de esqueleto; não há simulação física de tecido.
