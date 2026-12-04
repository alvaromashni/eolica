# Task A05 — Arte v2 dos 20 itens (2D nas telas + 3D nas prateleiras)

**Status:** implementada em 04/12/2026 na branch `art/a05-itens-v2-2d-e-3d`.
**Verificação:** typecheck, 184 testes e build; `node scripts/capture-a05.mjs` produz capturas e relatório em `art/screens/a05/`. Vitrine com nove itens: até 40 draw calls / 59.912 triângulos sem NPCs, incluindo nove cópias do modelo mais pesado.

**Tipo:** 🎨 Arte / Itens 2D e 3D (para execução pelo GPT / direção de arte)
**Branch sugerida:** `art/a05-itens-v2-2d-e-3d` (a partir do `main`)
**Referências obrigatórias:** `docs/ARTE.md` (seção 10 — direção v2 aprovada), `art/concept/items-v2/README.md`, `art/concept/items-v2/prompts.json` e as 4 pranchas em `art/concept/items-v2/*.png`, `src/data/items.json`, `src/ui/art/itemArt.ts`, `src/ui/art/itemFace.ts`, `src/ui/world/worldMerchandise.ts`.

## Regra de ouro
- **Visual puro:** não altere `src/engine/**` nem `src/data/**`.
- **Cores somente pelas variáveis de `src/ui/palette.css` / `src/ui/palette.ts`** (nunca hex solto em CSS).
- Manter todos os `data-*` (`[data-item-id]`, `[data-rarity]`, `[data-location]`, etc.) e todos os testes verdes.

## 1. 20 itens em 2D (`src/ui/art/itemArt.ts` e `src/ui/art/itemFace.ts`)
Seguir a direção **v2 aprovada** (`docs/ARTE.md` seção 10 e pranchas em `art/concept/items-v2/`):
- Contorno preto (`var(--ink)`) grosso e levemente irregular, **um objeto principal por carta**, silhueta clara, fundo limpo/neutro sem amarelado excessivo, poucos detalhes internos, sem hachuras pesadas.
- **Adicionar os 10 itens que ainda não têm arte própria em `itemArt.ts`:**
  - *Floresta Viva (5):* `seiva_pegajosa`, `semente_ancestral`, `broquel_de_casca`, `espinho_real`, `coracao_da_mae_raiz`.
  - *Covil do Dragão (5):* `cinza_vulcanica`, `escama_rubra`, `brasa_eterna`, `lanca_incandescente`, `coracao_do_dragao`.
- **Alinhar os 10 itens da Cripta** (`pocao_menor`, `vela_de_sebo`, `anel_de_cobre`, `amuleto_de_osso`, `escudo_rachado`, `adaga_de_osso`, `calice_da_cripta`, `elmo_do_cavaleiro`, `espada_flamejante_item`, `coroa_do_rei_ossudo`) para a mesma linguagem visual e proporção dos 10 novos.
- **Moldura e leitura em `itemFace.ts`:**
  - Padronizar proporção, badge de raridade (`--rarity-*`), indicador visual de **conjunto** (`item.set !== null`, ex.: pequeno selo/ícone para o Colecionador) e indicador visual de **convertível em carta** (`item.cardId !== null`), além de exibir raridade em português (`Comum`, `Incomum`, `Raro`, `Lendário`) em vez de inglês.

## 2. 20 itens em 3D nas prateleiras (`src/ui/world/worldMerchandise.ts`)
- Garantir que `createWorldMerchandise(itemId)` tenha geometria procedural reconhecível e charmosa (baixo polígono, cores da paleta, dentro do orçamento da cena) para **todos os 20 IDs** de `src/data/items.json`, sem cair num cubo genérico.
- Especial cuidado com os troféus lendários (`coroa_do_rei_ossudo`, `coracao_da_mae_raiz`, `coracao_do_dragao`) e itens de fogo (`espada_flamejante_item`, `brasa_eterna`, `lanca_incandescente`) para que se destaquem na vitrine 3D.

## 3. Verificação e pronto quando
- `npm run typecheck`, `npm run test` e `npm run build` passam com 0 erros.
- Conferir que nenhum item de `src/data/items.json` cai em arte genérica nem em 2D nem em 3D.
- Capturar screenshots em `art/screens/a05/` mostrando: grade/loja 2D com itens das 3 dungeons, tela de loot ("Vender ou Equipar") e vitrine 3D preenchida em `1280×800` e `390×844` (conferindo draw calls ≤ 50 / triângulos ≤ 60k via `scripts/capture-world-v2.mjs` se aplicável).
- Atualizar `LOG.md` e abrir PR `A05: Arte v2 dos 20 itens (2D e 3D)`.
