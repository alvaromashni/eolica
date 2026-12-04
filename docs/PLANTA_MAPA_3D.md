# Planta 2D do Mapa 3D — Bairro dos Artífices + Horizonte

Plantas em escala real construídas a partir das coordenadas exatas de `src/data/world.json` e `src/ui/world/village.ts`:
- **Planta detalhada da vila (1m = 24px):** [planta-vila-3d.svg](../art/concept/planta-vila-3d.svg)
- **Planta macro + horizonte (1m = 5,5px):** [planta-horizonte-3d.svg](../art/concept/planta-horizonte-3d.svg)

## 1. Coordenadas reais do bairro jogável
- **Recinto murado:** `X = -14.38 .. +16.10` (30,5 m) × `Z = -7.20 .. +14.60` (21,8 m).
- **Avenida caminhável (`calcada_e_avenida`):** `X = -14.0 .. +16.0` × `Z = +0.2 .. +9.0`.
- **Loja do jogador (`loja_interior`):** `X = 0.15 .. 5.85` × `Z = -3.80 .. 0.00`, porta em `(3.0, 0.0)`, 3 prateleiras no fundo (`Z = -3.35`), balcão a leste (`X = 4.72, Z = -2.35`), baú em `(5.1, -1.05)`.
- **4 Prédios interativos (`world.json > buildings`):**
  1. **Loja / Melhorias:** `(4.72, -2.35)` (balcão interno)
  2. **Torre do mago:** `(8.5, -1.55)` (interação em `Z = 0.1`)
  3. **Ferreiro:** `(5.5, 9.4)` (interação em `Z = 9.24`)
  4. **Portão da dungeon:** `(16.08, 5.5)` (interação em `X = 15.0`)
- **6 Casas residenciais:** Norte `(-11.5, -0.25)`, `(-5.7, -0.2)`, `(11.1, -0.55)`; Sul `(-8.3, 10.15)`, `(-1.4, 10.45)`, `(12.6, 9.9)`.
- **Horizonte:** cinturão de 26 telhados (`Z ≈ -13` e `Z ≈ +22`), corredor de pedra da masmorra (`X = 16.1 .. 23.5, Z = 5.5`), 16 colinas (`r ≈ 50–60 m`), Castelo no morro `(31, -24)` e faixa de nuvens ao norte (`Y = 16–20 m`).

## 2. Diagnóstico das incoerências atuais
1. **Spawns mágicos na frente da loja (`shopPoints`):**
   - `shopPoints.spawn` está em `(1.2, 2.2)` — a 1,8 m da porta, **na frente da vitrine**! Clientes materializam do nada no meio da calçada.
   - `shopPoints.exit` está em `(6.5, 2.2)` — clientes desaparecem no ar 3,5 m à direita da porta.
2. **Spawns visíveis nas pontas da avenida (`npcRoutes`):**
   - Rotas nascem/terminam em `X = -13.0` e `X = +15.0`, **dentro da área onde o jogador caminha** (`-14..+16`).
   - A muralha oeste (`X = -14.38`) é sólida e fechada — então NPCs surgem atravessando/colados na parede sem porta nem túnel.
3. **Horizonte oeste aberto atrás da muralha:** falta fechamento de telhados/arvoredo atrás da entrada oeste.

## 3. Correção arquitetural coerente (escopo da Task U03)
- **Portão Oeste da Vila (novo):** abrir vão/arco na muralha oeste em `X = -14.38, Z = 5.0` (largura 3,4 m) com **túnel/corredor sombreado de 5 m atrás** (`X = -19.5 .. -14.4`, igual ao da masmorra a leste, mas bloqueado ao jogador por grade/blocker em `X = -14.0`).
- **Todos os spawns e despawns dentro dos túneis:**
  - Fluxo Oeste ↔ Leste nasce em `X = -17.5, Z = 4.5` (dentro do túnel oeste) e termina em `X = +18.5, Z = 5.5` (dentro do corredor leste) — e vice-versa.
  - Clientes da loja (`shopPoints.spawn` e `shopPoints.exit`) entram vindos do túnel oeste (`X = -16.5, Z = 4.6`) e saem pelo corredor leste (`X = +18.0, Z = 5.5`) ou voltam ao túnel oeste — **nunca** materializam na calçada!
- **Fechamento visual do horizonte oeste:** adicionar 2–4 volumes de telhados/árvores atrás do Portão Oeste (`X ≈ -22`) para continuidade visual com o resto do bairro.
