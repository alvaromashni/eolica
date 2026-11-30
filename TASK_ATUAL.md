# Task atual: T06 — Mochila e vender/equipar

**Status:** começa depois do merge do PR da T05 (#8).
**Branch:** `task/06-mochila-vender-equipar`
**Referência:** `GEMINI.md` (fluxo, regras e **divisão do trabalho**: telas em wireframe, sem CSS), `docs/GDD.md` seções 3, 5.3, 5.4 e 7.

## Objetivo
O pilar do jogo: itens caem na dungeon e vão para a mochila. Ao voltar vivo, cada item convertível pode virar carta (equipar) ou ir para o estoque da loja (vender na T07). Morrer perde a mochila e as cartas ganhas na run.

## 1. Perfil do jogador (`src/engine/profile.ts`)
O que sobrevive entre runs. A T08 vai salvar isso no `localStorage`.
```ts
ProfileState = { deck: string[]; gold: number; stock: string[]; backpackSlots: number }
```
- `createProfile(data)`: `deck = config.startingDeck`, `gold = 0`, `stock = []`, `backpackSlots = config.backpack.startSlots`.
- `startRun` passa a receber o perfil: a run começa com uma **cópia** do baralho do perfil.
- `applyRunResult(profile, run, decisions)`: só no fim da run.
  - **Vitória:** o baralho do perfil vira o baralho da run (com as recompensas) mais as cartas equipadas. Itens vendidos entram em `stock`. Ouro da run soma no perfil.
  - **Derrota:** baralho do perfil não muda, mochila perdida, ouro da run **mantido** (fica mais leve para quem está aprendendo; o Alvinho balanceia depois).

## 2. Mochila (`src/engine/backpack.ts`)
- `Backpack = { capacity: number; items: string[] }`, serializável, capacidade vinda do perfil.
- `tryAddItem(backpack, itemId)` → `{ ok: true, backpack }` ou `{ ok: false, reason: 'full' }`.
- `replaceItem(backpack, index, itemId)` e `discardItem(backpack, index)`.
- Na run, se a mochila estiver cheia, a fase vira `backpack_full` com o item pendente: o jogador troca por um item da mochila ou larga o novo.

## 3. Drops (dados em `dungeons.json`, lógica em `run.ts`)
Adicione na `cripta`:
```json
"drops": {
  "combat":   { "chance": 0.4, "rarities": ["common", "uncommon"] },
  "elite":    { "chance": 1.0, "rarities": ["uncommon", "rare"] },
  "chest":    { "chance": 1.0, "rarities": ["common", "uncommon", "rare"] },
  "boss":     { "itemId": "coroa_do_rei_ossudo" }
}
```
- O item sorteado vem dos itens da dungeon (`"dungeon": "cripta"` em cada item) dentro das raridades da lista. Tudo pelo RNG da run.
- Vitória em combate: recompensa de carta primeiro e depois o item. Baú: ouro e item juntos.

## 4. Itens da Cripta (`items.json`)
Todo item ganha `"dungeon": "cripta"`. Lista final (mantenha os 3 que já existem):
| id | nome | raridade | valor | tags | set | cardId |
|---|---|---|---|---|---|---|
| `pocao_menor` | Poção Menor | common | 25 | consumivel, magico | — | — |
| `vela_de_sebo` | Vela de Sebo | common | 15 | utilidade | reliquias_da_cripta | — |
| `anel_de_cobre` | Anel de Cobre | common | 40 | joia | — | — |
| `amuleto_de_osso` | Amuleto de Osso | uncommon | 90 | joia | reliquias_da_cripta | — |
| `escudo_rachado` | Escudo Rachado | uncommon | 110 | armadura | — | `escudo_de_tabuas` |
| `adaga_de_osso` | Adaga de Osso | uncommon | 120 | arma | — | `adaga_envenenada` |
| `calice_da_cripta` | Cálice da Cripta | uncommon | 140 | joia, magico | reliquias_da_cripta | — |
| `elmo_do_cavaleiro` | Elmo do Cavaleiro | rare | 320 | armadura | — | `grito_de_guerra` |
| `espada_flamejante_item` | Espada Flamejante | rare | 500 | arma, fogo, magico | — | `espada_flamejante` |
| `coroa_do_rei_ossudo` | Coroa do Rei Ossudo | legendary | 900 | joia, magico | — | `decreto_real` |

Carta nova em `cards.json`: `decreto_real`, "Decreto Real", skill, custo 1, legendary, `source: "item"`, alvo self, efeitos strength 2 + block 8.
Escreva uma `description` curta e com humor para cada item novo.

## 5. Vender ou equipar (ponto único)
- `src/engine/equip.ts`: `equipItem(deck, item)` é **o único lugar** que transforma item em carta. Se o Alvinho trocar para relíquia, só este arquivo muda.
- Depois da vitória no chefe, a run entra na fase `loot`: para cada item da mochila, a decisão é `sell` ou `equip` (`equip` só se `cardId !== null`). Itens sem carta vão direto para `sell`.
- `confirmLoot(run, decisions)` → fase `victory`, e o resultado vai para `applyRunResult`.

## 5b. Correção pequena
- `startCombat` recebe também `playerMaxHp` e usa o máximo da run, não o do `config`. Hoje um evento que aumente o HP máximo seria cortado no combate.

## 6. Testes
- `backpack.test.ts`: limite, cheio, troca, descarte, serialização.
- `run.test.ts`: drop por tipo de nó com seed fixa; boss sempre dá a coroa; `backpack_full` → trocar e largar; derrota perde mochila e mantém baralho e ouro do perfil; vitória aplica equipar e vender; item sem carta não pode ser equipado.
- `profile.test.ts`: `createProfile`, `applyRunResult` nos dois casos, serialização.
- Dados: todo `cardId` de item existe, todo `itemId` de drop existe, toda raridade de drop tem pelo menos um item na dungeon.

## 7. UI em wireframe (sem CSS)
- `run-hud` ganha "Mochila X/Y" (`data-hud="backpack"`), que abre a lista dos itens.
- Tela `backpack-full-screen`: item novo + itens atuais, cada um com "Trocar", e um "Largar o novo".
- Tela `loot-screen`: um bloco por item (`data-item-id`, `data-rarity`) com nome, valor, a carta resultante quando houver, e botões "Vender (N ouro)" e "Equipar". Botão "Confirmar" no fim.
- O resumo de fim de run mostra cartas equipadas, itens para a loja e ouro.
- O perfil fica só na memória por enquanto: "Nova run" usa o perfil atualizado. O save é da T08.
- **Carta na tela:** toda carta mostrada (a carta resultante no `loot-screen`, a lista do baralho) usa `createCardFace(cardDef, 'classe-extra')` de `src/ui/combat/render.ts`, que vem do PR de arte. Se ela ainda não existir no `main`, mostre só o nome com `data-card-id` e anote em "Para a arte:".
- **Item na tela:** só um elemento com `data-item-id` e `data-rarity` e o nome do item. A arte cria o visual (`createItemFace`).
- No PR, liste em **"Para a arte:"** as telas novas e os `data-*`.

## Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- No preview do Cloudflare: coletar itens, encher a mochila, trocar, morrer e perder a mochila; vencer, equipar a coroa e ver a carta no baralho da run seguinte.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` (com a T07 detalhada) atualizados no mesmo PR.

## Fora do escopo
Loja e clientes (T07), cidade e save (T08), qualquer CSS ou visual (arte).
