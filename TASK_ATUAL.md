# Task atual: T11 — Loja 3D: lógica (vitrine nas prateleiras, preços e atendimento)

**Status:** começa depois do merge do PR da T10b (#18).
**Branch:** `task/11-loja-3d-logica`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md`, `docs/GDD.md` seção 5.5, `docs/tasks/A02-cena-3d-da-loja.md` seção 4 (API `WorldScene`), `LOG.md` (T07, T10 e T10b).

## Contexto
- A economia da loja está pronta e testada em `src/engine/shop.ts` (T07): `startShop`, `placeItem`, `removeItem`, `setPrice`, `serveCustomer(shop, itemId)`, `resolveHaggle`/`acceptCounteroffer`/`refuseCounteroffer`, `finishShop`, `getCurrentCustomer`, `isItemAccepted`. Ela atende **um cliente por vez** (`customerQueue` + `currentCustomerId`), a vitrine é uma lista de ids (`showcase`) limitada por `showcaseSize` (3 no início, até 5 com melhorias) e a reação ao preço é calculada **na hora do `serveCustomer`**.
- A T10b entregou o hub 3D da cidade atrás da flag (`world3d.enabled` / `?mundo=3d`), portas que bloqueiam (`doors.ts`), NPCs por lógica (`townNpcs.ts`, com eventos `npcEnteredShop`, `npcAtShelf`, `npcAtCounter`, `npcLeftShop`) e prédios como interativos. Hoje, depois do loot de uma vitória, a loja abre em DOM (`src/ui/shop/screen.ts`).
- Na cena (`src/ui/world/scene.ts`) há **9 espaços** de item: 3 prateleiras (centro em `x = 0,95 + 2,05·p`, `z = -3,35`) com 3 níveis cada (item em `y ≈ 1,10 / 1,80 / 2,50`, `z ≈ -3,13`), slot = `p·3 + nível`, preenchidos com `setShelfItem(slot, itemId | null)`. O `world.json` só conhece as 3 prateleiras.

**Regra desta task:** `shop.ts` continua sendo a única fonte das regras e do estado econômico. A loja 3D é uma camada por cima: onde cada item está, por onde o cliente anda e quando o jogador interage. Nenhuma fórmula de teto, reação, pechincha ou conjunto é reescrita.

## 1. Dados
- `world.json`: `shelfSlots` com os 9 espaços (`slot`, `position`, `radius`), alinhados à cena; um `shopSpawn` (posição e yaw atrás do balcão, olhando para a porta); e, em cada rota de cliente da loja, o ponto diante de cada prateleira e o ponto do balcão.
- `world.json`: os espaços que podem ser usados vêm do `showcaseSize` atual da loja, preenchendo na ordem de `shopSlotOrder` (lista no JSON, ex.: níveis do meio primeiro). Espaços além do limite aparecem bloqueados (`data-locked`).
- `npcs.json`: tempo que o cliente olha a prateleira, tempo máximo de espera no balcão antes de ir embora (ou `null` para esperar sempre) e quantos passantes continuam na avenida durante a loja.
- Validação no carregador e testes: 9 espaços únicos `0..8`, `shopSlotOrder` sem repetição, posições dentro da loja, `shopSpawn` válido.

## 2. Mira nos espaços (`src/engine/firstPerson.ts`)
Os espaços ficam empilhados (70 cm entre níveis). Escolher o "mais próximo" erra o nível. Para `kind: 'shelfSlot'`, escolha o alvo de **menor ângulo** até a mira, dentro do alcance; para os outros tipos, mantenha a regra atual. Teste com o jogador diante da prateleira olhando para cima, para o meio e para baixo.

## 3. Camada da loja 3D (`src/engine/shop3d.ts`)
Estado serializável `{ shop: ShopState, slots: (string | null)[9], customer: { uid, customerId, phase: 'entering' | 'browsing' | 'toCounter' | 'atCounter' | 'leaving', targetItemId, position, heading, waypointIndex, timer } | null, rngState }`.
- `startShop3d(shop, world, config)`: distribui os itens que já estão em `shop.showcase` nos espaços pela ordem de `shopSlotOrder`.
- `placeInSlot(state, slot, itemId, data)` / `removeFromSlot(state, slot, data)` / `setSlotPrice(state, slot, price, data)`: chamam `placeItem`/`removeItem`/`setPrice` de `shop.ts` e mantêm `slots` coerente com `shop.showcase`. Espaço bloqueado, espaço ocupado, item fora do estoque e vitrine cheia falham com motivo.
- `stepShop3d(state, dt, player, doors, world, config)` → `{ state, events, doorRequests }`:
  1. Sem cliente e com `currentCustomerId` na fila: o cliente atual entra pela porta (pede para abrir) e anda até a prateleira do item que ele quer.
  2. **Escolha do item:** entre os itens expostos que `isItemAccepted` aceita para ele, o primeiro pela ordem dos espaços (ou sorteado com o `Rng`, desde que determinístico). Se nenhum serve, ele olha uma prateleira, emite `customerRejected` (balão "Não é o que procuro.") e sai. Use a mesma ação de `shop.ts` que hoje trata a rejeição, para a fila andar igual à loja DOM.
  3. Depois de olhar (`timer`), vai ao balcão com o item escolhido e emite `customerWaitingAtCounter`.
  4. Quando o cliente sai pela porta, ele some e o próximo da fila entra.
- `serveAtCounter(state, data)`: só com cliente `atCounter`; chama `serveCustomer(shop, targetItemId)`, emite `customerReacted { uid, reaction, text, price }` (o balão da arte), tira o item do espaço se vendeu e manda o cliente embora; se a reação for pechincha, entra em `pendingHaggle` e espera `answerHaggle(state, accept, data)` (que chama `resolveHaggle`).
- Eventos para a UI e a arte: `shelfItemPlaced`, `shelfItemRemoved`, `priceChanged`, `customerEntered`, `customerBrowsing`, `customerRejected`, `customerWaitingAtCounter`, `customerReacted`, `saleCompleted`, `customerLeft`, `queueEmpty`.
- `finishShop3d(state)` → `ShopResult` via `finishShop`. Pode ser chamado a qualquer momento (o que não foi vendido volta ao estoque, como na loja DOM).
- Passantes da avenida continuam vindo de `townNpcs.ts`, mas sem rotas que entram na loja durante a fase da loja.

## 4. Controlador (`src/ui/world/shop3d.ts` e `src/ui/run/screen.ts`)
Com a flag ligada e `shopState !== null`, a loja abre na cena 3D (mesma cena do hub, sem recriar o WebGL se der) com o jogador no `shopSpawn`. Sem a flag, a loja DOM fica idêntica.
- Espaço vazio + `E`: painel wireframe com os itens do estoque (`[data-item-id]`, `[data-action="place-item"]`). Escolher coloca no espaço (`scene.setShelfItem(slot, itemId)`).
- Espaço ocupado + `E`: painel da etiqueta com `−`/`+` no passo do `shop.json`, preço atual e base (`[data-slot]`, `[data-item-id]`, `[data-price]`, `[data-action="increase-price" | "decrease-price" | "remove-item"]`).
- Cliente no balcão (mirar no balcão ou no cliente) + `E`: atende. Reação aparece num texto simples `[data-role="customer-reaction"][data-reaction]`; pechincha abre `[data-action="accept-counteroffer" | "refuse-counteroffer"]`.
- Painéis abertos soltam o pointer lock e pausam o movimento; `Esc` fecha.
- HUD mínima em texto: ouro ganho, cliente atual e quantos faltam na fila, evento de demanda ativo.
- "Encerrar loja": interagir com a porta pelo lado de dentro, ou `[data-action="finish-shop"]` na HUD, pede confirmação se ainda há fila, chama `finishShop3d` → `applyShopResult` → cidade 3D no `spawn`.
- **Balcão durante a loja:** na fase da loja, mirar no balcão atende cliente; o interativo "Melhorias" (que a T10b pôs no balcão) só vale fora da loja. Garanta que os dois não brigam pela mira.
- Save: `ShopState` já é salvo; salve também `slots` (onde cada item está) junto. Recarregar no meio da loja volta com os itens nos mesmos espaços e o cliente atual entrando de novo pela porta (posição dos NPCs não precisa ser salva).
- Não mexer em `scene.ts`, `layout.ts`, CSS, materiais, luz nem modelos. Etiqueta 3D, balão sobre a cabeça e moedas vão em "Para a arte:".

## 5. Testes
- `shop3d.test.ts`: distribuir a vitrine nos espaços; colocar, retirar e mudar preço por espaço, com todos os motivos de falha e o limite do `showcaseSize`; cliente escolhe item aceito pelo perfil, vai ao balcão e espera; rejeição sai sem balcão; `serveAtCounter` em cada faixa de reação (compra na hora, satisfeito, pechincha aceita e recusada, caro demais) com os **mesmos** resultados de ouro e estoque que a loja DOM para a mesma seed; fila inteira até `queueEmpty`; `finishShop3d` igual ao `finishShop`; determinismo e round-trip JSON.
- `firstPerson.test.ts`: escolha por ângulo entre espaços empilhados.
- Teste de controlador sem WebGL (`WorldScene` falsa): colocar item chama `setShelfItem`; atender atualiza ouro e limpa o espaço; encerrar volta à cidade 3D com o perfil atualizado; flag desligada usa a loja DOM.
- `src/data/index.test.ts`: validação dos dados novos.

## 6. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- Em `?mundo=3d`: vencer uma run, cair na loja 3D atrás do balcão, colocar itens mirando nos espaços (inclusive no nível de cima e no de baixo), ajustar preço, ver o cliente entrar, olhar, ir ao balcão e reagir ao ser atendido, aceitar ou recusar uma pechincha, encerrar e voltar à cidade 3D com o ouro certo. Recarregar no meio da loja mantém itens e preços. Sem erro no console em 1280×800 e 390×844 (toque emulado).
- Sem a flag, a loja DOM continua idêntica.
- `LOG.md`, `ROADMAP.md` (T11 `[x]`) e `TASK_ATUAL.md` (T12 detalhada, "Começa depois do merge do PR da T11").

## 7. Fora do escopo
Etiquetas 3D, balões sobre a cabeça, partículas de moeda e qualquer CSS (T11a, arte), carregamento dos `.glb` (T12), áudio (T15), funcionários (T16) e mudanças na economia ou nos números do `shop.json`.
