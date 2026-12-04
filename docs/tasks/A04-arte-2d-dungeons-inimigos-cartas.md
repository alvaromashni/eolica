# Task A04 — Arte 2D: cenários das dungeons, 9 inimigos e 25 cartas de combate (estilo v2)

**Status:** implementada em 04/12/2026 na branch `art/a04-dungeons-inimigos-cartas`.
**Verificação:** typecheck, 175 testes e build; `node scripts/capture-a04.mjs` salva combate e galerias em `art/screens/a04/`, com relatório de cenários, chefes, cartas e overflow em desktop/celular.

**Tipo:** 🎨 Arte / Ilustração 2D (para execução pelo GPT / direção de arte)
**Branch sugerida:** `art/a04-dungeons-inimigos-cartas` (a partir do `main`)
**Referências obrigatórias:** `docs/ARTE.md` (seções 2, 4, 5, 6 e 10 — direção v2 das cartas), `art/concept/items-v2/*.png` (referência de estilo para as cartas de combate), `src/ui/palette.css`, `src/data/enemies.json`, `src/data/cards.json`, `src/data/dungeons.json`.

## Regra de ouro
- **Visual puro:** não altere `src/engine/**` nem `src/data/**`.
- **Cores somente pelas variáveis de `src/ui/palette.css`** (nunca hex solto no CSS; nos SVGs, use `var(--ink)`, `var(--bone)`, `var(--poison)`, `var(--burn)`, `var(--flame)`, `var(--cloak)`, etc.).
- Manter `npm run typecheck`, `npm run test` e `npm run build` 100% verdes.

## 1. Cenários das 3 dungeons (`src/ui/art/scene.ts`, `src/ui/combat/render.ts`)
Hoje `src/ui/art/scene.ts` só exporta `CRYPT_SCENE`, então **Floresta Viva** e **Covil do Dragão** usam o mesmo fundo de pedra azulada da Cripta.
- Adicionar em `src/ui/art/scene.ts` (mesmo `viewBox="0 0 1600 900"`, `preserveAspectRatio="xMidYMid slice"`, contorno `--ink` e `<g class="glow">` / `<g class="flick">` quando fizer sentido):
  1. `FOREST_SCENE` (`floresta_viva`): troncos retorcidos, copa fechada filtrando feixes de luz, raízes no chão, esporos/vaga-lumes brilhando em `--poison`/`--lamp` e névoa esverdeada escura.
  2. `LAIR_SCENE` (`covil_do_dragao`): arcos de pedra vulcânica/basalto quebrados, fissuras de lava/brasa em `--flame`/`--flame-core`, fumaça quente e chão rachado.
- Exportar helper `getDungeonScene(dungeonId: string): string` (fallback `CRYPT_SCENE`) e ligar em `src/ui/combat/render.ts` / `src/ui/run/screen.ts` (passando `dungeonId` no `CombatScreenOptions`).

## 2. Sprites dos 9 inimigos novos (`src/ui/art/sprites.ts`)
Seguir estritamente as regras da seção 6 de `docs/ARTE.md`: contorno `var(--ink)` de 6 (viewBox ~240–300 px), cor chapada, uma sombra dura à direita, inimigos olham para a **esquerda**, sombra elíptica preta 45% no chão, `<g class="breathe">` nas partes que respiram, chefes bem maiores.
- **Floresta Viva (5):**
  1. `broto_venenoso` (comum): broto carnívoro baixo com gotas de `--poison`.
  2. `casca_dura` (comum): besouro/tronco couraçado em `--wood` / `--wood-d` / `--cloak`.
  3. `espinheiro_bravo` (comum): emaranhado espinhoso agressivo com olhos `--eye`.
  4. `ent_guardiao` (elite, maior): guardião de árvore antiga com musgo e halo roxo leve.
  5. `mae_raiz` (chefe, bem grande): entidade colossal de raízes entrelaçadas, núcleo brilhante (`--poison` / `--lamp`) e halo roxo.
- **Covil do Dragão (4):**
  6. `salamandra_brasa` (comum): lagarto ágil com crista em `--flame` / `--flame-core`.
  7. `guarda_cinzas` (comum): sentinela blindada de pedra/aço escurecido com fendas incandescentes.
  8. `cavaleiro_draconico` (elite, maior): guerreiro com elmo de chifres, lança em brasa e halo roxo.
  9. `dragao_anciao` (chefe final, imponente): dragão de silhueta marcante (asas, chifres, peito luminoso `--flame`/`--gold`), ocupando o topo do palco com presença de chefe final.

## 3. Arte das 25 cartas de combate no estilo das cartas de itens v2 (`src/ui/art/cardArt.ts` e moldura em `src/ui/theme.css`)
**Direção visual obrigatória:** criar as **14 cartas novas** e unificar as **11 cartas existentes** no **mesmo estilo visual das cartas de itens v2** (`art/concept/items-v2/*.png` e `docs/ARTE.md` seção 10), para que cartas de combate e cartas de loot pareçam do mesmo jogo:
- Contorno `var(--ink)` grosso e marcante (`stroke-width="3.5"` a `4.2"`, `stroke-linejoin="round"`, `stroke-linecap="round"`), silhueta limpa de **um elemento principal centralizado**, cores chapadas vibrantes com 1 sombra dura simples e brilho especular branco limpo, poucos detalhes internos e sem hachuras pesadas.
- Fundo da janela da arte limpo e contrastado (sem ruído), preservando leitura instantânea mesmo em miniatura na mão e diferenciação clara por tipo (`attack`, `defense`, `skill`) na moldura/faixa da carta.
- **14 cartas novas a criar:**
  - *Cripta / Floresta (6):* `decreto_real`, `frasco_toxico`, `muralha_viva`, `couraca_de_musgo`, `nuvem_de_esporos`, `bencao_da_raiz`.
  - *T13 / Covil do Dragão (8):* `manto_de_cinzas`, `bastiao_de_ferro`, `chuva_de_brasas`, `alento_arcano`, `escudo_ignifugo`, `chama_interior`, `onda_de_chamas`, `furia_do_dragao`.
  - Nas **8 cartas que vêm da conversão de itens** (`decreto_real` ← Coroa do Rei Ossudo, `couraca_de_musgo` ← Broquel de Casca, `nuvem_de_esporos` ← Espinho Real, `bencao_da_raiz` ← Coração da Mãe-Raiz, `escudo_ignifugo` ← Escama Rubra, `chama_interior` ← Brasa Eterna, `onda_de_chamas` ← Lança Incandescente, `furia_do_dragao` ← Coração do Dragão), usar diretamente a silhueta e identidade visual do item correspondente em `art/concept/items-v2/*.png` adaptada para ação de combate.
- **11 cartas já existentes a alinhar ao mesmo estilo v2:** `golpe`, `defesa`, `investida`, `foco`, `espada_flamejante`, `varredura`, `escudo_de_tabuas`, `adaga_envenenada`, `grito_de_guerra`, `tocha`, `martelo_de_osso`.
- **Correção de lookup em `cardArt()`:** normalizar o `cardId` (ex.: `cardId.replace(/\+$/, '')`) para que cartas melhoradas (`+`) sempre encontrem sua arte própria e nunca caiam no fallback genérico `BY_TYPE`.

## 4. Verificação e pronto quando
- `npm run typecheck`, `npm run test` e `npm run build` passam com 0 erros.
- Capturar screenshots em `art/screens/a04/` mostrando: combate na Floresta Viva (com `mae_raiz`), combate no Covil do Dragão (com `dragao_anciao`) e uma galeria/mão com as novas cartas em `1280×800` e `390×844`.
- Atualizar `LOG.md` e abrir PR `A04: Arte 2D das dungeons, 9 inimigos e 25 cartas de combate (estilo v2)`.
