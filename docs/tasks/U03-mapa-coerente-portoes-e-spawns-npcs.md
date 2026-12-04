# Task U03 — Mapa 3D coerente: Portão Oeste, túneis ocultos e fim do spawn mágico de NPCs

**Tipo:** 🗺️ Level Design / Cena 3D + Dados de Mundo
**Branch sugerida:** `task/u03-mapa-coerente-spawns-npcs` (a partir do `main`)
**Referências obrigatórias:** `docs/PLANTA_MAPA_3D.md`, `art/concept/planta-vila-3d.svg`, `art/concept/planta-horizonte-3d.svg`, `src/data/world.json`, `src/ui/world/village.ts`, `src/engine/townNpcs.ts`, `src/engine/shop3d.ts`.

## Regra de ouro
- **Nenhum NPC pode aparecer ou desaparecer dentro do campo de visão do jogador** — todo spawn e despawn acontece dentro de um túnel/corredor coberto atrás dos portões!
- **Orçamento 3D:** manter a cena dentro de `≤ 50 draw calls` e `≤ 60.000 triângulos` (mesclar geometrias novas em `muralhas-continuas` e `horizonte-vila-colinas-castelo` para adicionar **0 draw calls extras**).
- Manter `npm run typecheck`, `npm run test` e `npm run build` 100% verdes.

## 1. Portão Oeste da Vila + corredor sombreado (`src/ui/world/village.ts`)
Seguindo exatamente `docs/PLANTA_MAPA_3D.md` e `art/concept/planta-vila-3d.svg`:
- **Abrir a muralha oeste (`X = -14.38`)** em dois segmentos (norte `Z = -7.2 .. 3.3` e sul `Z = 6.7 .. 14.6`), criando o vão do **Portão Oeste da Cidade** em `Z = 5.0` (largura `3,4 m`).
- **Construir o arco do Portão Oeste + túnel sombreado** (`X = -19.5 .. -14.4, Z = 3.3 .. 6.7`, piso de pedra, paredes laterais, teto de pedra e fundo escuro em `X = -19.5`), espelhando a solução já usada no Corredor da Masmorra a leste, mesclado em `muralhas-continuas` / `horizonte-vila-colinas-castelo` (**0 draw calls novos**).
- **Barreira coerente para o jogador:** manter `walkable` do jogador encerrando em `X = -14.0` (e/ou colocar dois postes/corrente baixa ou guarda visual na soleira oeste) para que o jogador veja a rua continuar pelo arco sem sair do recinto jogável.
- **Fechamento do horizonte oeste:** adicionar 2–4 casas/telhados + árvores atrás do Portão Oeste (`X ≈ -22`) dentro de `horizonte-vila-colinas-castelo` para que olhar para oeste tenha a mesma profundidade de vila que norte/sul/leste.

## 2. Rotas e spawns reais em `src/data/world.json`
- **Rotas da avenida (`npcRoutes`):**
  - `avenida_leste`: nasce dentro do túnel oeste (`x: -17.5, z: 4.5`) → sai pelo Portão Oeste (`-13.5, 4.2`) → cruza a avenida → entra pelo Portão Leste (`15.5, 5.2`) → termina dentro do corredor leste (`18.5, 5.2`).
  - `avenida_oeste`: nasce dentro do corredor leste (`x: 18.5, z: 5.8`) → sai pelo Portão Leste (`15.5, 5.8`) → cruza a avenida → entra pelo Portão Oeste (`-13.5, 5.6`) → termina dentro do túnel oeste (`-17.5, 5.6`).
  - `visita_loja_leste` e `visita_loja_oeste`: nascem e terminam dentro dos túneis (`x: -17.5` / `x: 18.5`), nunca na calçada visível!
- **Loja 3D (`shopPoints`):**
  - Substituir `shopPoints.spawn` (`{ x: 1.2, z: 2.2 }` — na cara da vitrine!) por `{ x: -16.5, z: 4.5 }` (ou alternância entre túnel oeste `-16.5, 4.5` e corredor leste `18.0, 5.5`), com waypoint intermediário na avenida antes de chegar em `doorOutside (3.0, 1.4)`.
  - Substituir `shopPoints.exit` (`{ x: 6.5, z: 2.2 }` — desaparecendo na calçada!) por `{ x: 18.0, z: 5.5 }` (entrando no corredor leste antes de sumir).
- **Spawns iniciais (`townNpcs.ts`):** quando `initialCount` popula a rua no primeiro quadro, distribuir NPCs iniciais já no meio do trajeto da avenida (não empilhados no ponto 0), mas todos os novos spawns após o início nascem exclusivamente dentro dos túneis.

## 3. Verificação e pronto quando
- `npm run typecheck`, `npm run test` (incluindo validação em `src/data/index.test.ts` ou `townNpcs.test.ts` garantindo que todo ponto de spawn/exit de `npcRoutes` e `shopPoints` esteja fora do retângulo `calcada_e_avenida` do jogador!) e `npm run build` passam com 0 erros.
- Verificar no navegador (`npm run preview`, `/?mundo=3d&seed=42`) em `1280×800` e `390×844`: olhar para oeste (Portão Oeste + túnel + horizonte) e leste (Portão da Masmorra), observar NPCs entrando e saindo pelos arcos sem nunca materializar ou sumir no ar.
- Atualizar `LOG.md` e abrir PR `U03: Mapa 3D coerente — Portão Oeste, túneis e spawns reais de NPCs`.
