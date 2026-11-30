# A01 — Arte dos itens e das telas de mochila, loot e loja (🎨 arte)

Tarefa da direção de arte. Mexe só em arquivos de visual: `src/ui/art/**`, `src/ui/theme.css` e o markup de apresentação dos itens. **Não** mude `src/engine/**`, `src/data/**`, regras, textos de regra nem os `data-*` existentes (a lógica e os testes dependem deles). Siga o estilo "Cripta em nanquim" do `docs/ARTE.md` (seções 2.3 e 6): contorno grosso `var(--ink)`, cores chapadas da paleta, uma sombra dura, papel pregado e madeira, filtro `#rough` onde já é usado.

## 1. Arte dos 10 itens (`src/ui/art/itemArt.ts`, novo)
- `export function itemArt(itemId: string): string` devolve o conteúdo SVG (viewBox `0 0 100 100`) de cada item de `src/data/items.json`, desenhado à mão em paths, no mesmo traço de `cardArt.ts` e `icons.ts` (stroke `var(--ink)` 4–5 px, `stroke-linejoin="round"`, cores por token: `--gold`, `--steel`, `--wood`, `--bone`, `--hp`, `--poison`, `--burn`, `--flame`, `--flame-core`, `--skl`, `--paper`...).
  - pocao_menor (frasco redondo com líquido vermelho e rolha), vela_de_sebo (vela com pingos e chama), anel_de_cobre (anel cobre com pedra), amuleto_de_osso (osso pendurado num cordão), escudo_rachado (escudo de tábuas com rachadura), adaga_de_osso (adaga com lâmina de osso e gota verde de veneno), calice_da_cripta (cálice escuro com brilho roxo), elmo_do_cavaleiro (elmo com viseira e pluma), espada_flamejante_item (espada com chamas), coroa_do_rei_ossudo (coroa dourada com pedras e um osso).
- Fallback genérico (saco de pano com "?") para id desconhecido.

## 2. `createItemFace` (`src/ui/art/itemFace.ts`, novo)
- `export function createItemFace(item: Item, opts?: { price?: number; compact?: boolean; extraClass?: string }): HTMLElement` monta o "cartão de item": moldura de papel pregado com cor de raridade (`--rarity-common|uncommon|rare|legendary`, já em palette.css), arte do item (`svgEl('0 0 100 100', itemArt(id))`), nome em Grenze Gotisch, faixa de raridade em Alegreya Sans SC, valor base com `useEl('i-coin')`, e, se `price` vier, uma etiqueta de preço pendurada (barbante + papel) com o preço.
- Mantém `data-item-id` e `data-rarity`. Se o item vira carta (`cardId`), mostra um selo pequeno "vira carta".

## 3. Usar nas telas (sem mudar a lógica)
- `src/ui/shop/screen.ts` (`createItemRow`) e `src/ui/run/screen.ts` (modal da mochila, `backpack-full-screen`, `loot-screen`): troque só a parte visual (nome/meta em texto) pelo `createItemFace`, mantendo **todos** os botões, `data-action`, `data-item-id`, `data-location`, `data-loot-index`, `data-role` e textos dos botões. Os testes existentes precisam continuar passando sem alteração.

## 4. CSS em `src/ui/theme.css`
- `.item-face` (cartão de item, ~9em de largura, grid responsivo), estados `:hover`/`:focus-visible`, `[data-rarity]` mudando a cor da moldura e um brilho leve no lendário.
- Telas: `.backpack-full-screen`, `.loot-screen` e `.shop-screen` no mesmo idioma de `.encounter-panel` (papel pregado sobre a cena), com grids de cartões, ações como botões de madeira, e:
  - Loja: `[data-role="customer"]` como um balcão de madeira com o nome do cliente e o balão de reação (`[data-reaction]` muda a cor do balão: satisfeito verde/musgo, caro vermelho, contraproposta ouro); `[data-role="showcase"]` como prateleira de madeira; `[data-role="demand-event"]` como aviso pregado; ouro ganho com ícone de moeda.
  - Mochila cheia: o item novo destacado; os itens atuais em grade.
  - Loot: cada linha com o cartão do item, a prévia da carta (já existe `loot-card-preview`) e as ações vender/guardar como botões.
- Retrato e celular (até 400 px de largura): grids viram 2 colunas, nada estoura a largura.

## 5. Pronto quando
- `npm run build`, `npm test` e `npx tsc --noEmit` passam.
- Screenshots (Playwright, 1280×720 e 390×844) da loja, mochila cheia, loot e modal da mochila em `art/screens/a01/` mostram tudo legível, sem sobreposição.
- Nenhum arquivo de `src/engine/**` ou `src/data/**` alterado.
