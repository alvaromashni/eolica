# Task atual: T07 — Loja: economia + UI wireframe

**Status:** começa depois do merge do PR da T06.
**Branch:** `task/07-loja-economia`
**Referência:** `GEMINI.md` (fluxo, regras e **divisão do trabalho**: telas em wireframe, sem CSS), `docs/GDD.md` seções 3, 5.5 e 7, `LOG.md`.

## Objetivo
Fechar o segundo pilar do jogo: o estoque vendido ao fim da dungeon vai para a loja, o jogador escolhe o que expor e define preços, e clientes com perfis diferentes reagem ao preço. A economia deve ser determinística quando receber uma seed, com todos os multiplicadores, limites e eventos em JSON.

## 1. Dados da loja (`src/data/`)
- Criar `customers.json` com os quatro perfis do GDD:
  - `nobre`: aceita raros e lendários, multiplicador `1.5`, não pechincha.
  - `aventureiro`: compra itens com tag `arma` ou `armadura`, multiplicador `0.9`, sempre pechincha.
  - `mago`: aceita somente itens com tag `magico`, multiplicador `1.3` para mágicos, sem exigir raridade mínima.
  - `colecionador`: aceita itens com `set` não nulo, multiplicador `1.2` e bônus de coleção definido nos dados.
- Cada cliente deve ter, no mínimo, o formato do GDD: `{ id, name, priceMultiplier, accepts, haggles }`. Regras de tag, raridade, conjunto e bônus devem ser dados, não condicionais com números no motor.
- Criar `shop.json` (ou dividir em JSONs claramente tipados) para os parâmetros de economia: quantidade máxima da vitrine, variação aleatória do teto, limites `0.7`, `1.0` e `1.2` das reações, contraproposta e eventos de demanda.
- Criar dados de eventos de demanda, com texto em português, modificador e filtro por tag/raridade/set. Incluir pelo menos o evento de exemplo “Temporada de dragões”, que dobra itens de fogo.
- Validar nos testes: IDs únicos, clientes presentes, filtros válidos, tags/set referenciados pelos itens e multiplicadores/eventos com números finitos.

## 2. Estado e economia (`src/engine/shop.ts`)
Definir estado serializável e sem mutação em lugar nenhum. A API deve consumir `ProfileState`/itens e retornar cópias:
- `ShopState` deve guardar estoque disponível, itens na vitrine, preço de cada item, cliente atual ou fila, evento ativo, ouro obtido e fase da loja.
- `startShop(seed, profile, data)` começa com cópia do estoque do perfil, vitrine vazia e um evento sorteado pelo RNG da loja.
- `placeItem(shop, itemId)` move um item do estoque para a vitrine até o limite configurado. `removeItem` devolve o item ao estoque. Um item não pode existir simultaneamente nos dois lugares.
- `setPrice(shop, itemId, price)` aceita apenas preço válido conforme os limites vindos do JSON e nunca altera o estado original.
- O teto do cliente é `valorBase × multiplicador do perfil × modificador do evento`, com variação aleatória de ±10% configurada em JSON. O RNG deve ficar no estado para a loja ser serializável e reproduzível.
- Expor uma função pura para classificar a reação ao preço:
  - acima de 120% do teto: `too_expensive`, cliente diz “Caro demais!” e vai embora;
  - entre 100% e 120%: `haggling`, cliente faz contraproposta exatamente no teto;
  - entre 70% e 100%: `satisfied`, cliente compra satisfeito;
  - abaixo de 70%: `instant_buy`, cliente compra na hora.
- Aplicar filtros de aceitação antes da reação: Nobre só aceita `rare` e `legendary` (`minRarity` no JSON, como no exemplo do GDD seção 7), Aventureiro exige arma/armadura, Mago exige `magico`, Colecionador exige conjunto. Item recusado não pode ser vendido para aquele cliente.
- Ao comprar, retirar o item da vitrine, somar o preço efetivamente pago ao ouro da loja e garantir que um mesmo item não seja vendido duas vezes. Em pechincha, o jogador pode aceitar a contraproposta ou recusar sem perder o item.
- O evento de demanda altera somente itens que passam no filtro correspondente; o valor base do JSON não é sobrescrito.
- `finishShop` devolve o estoque que não foi vendido e o ouro ganho, para a próxima etapa da cidade. A aplicação no perfil deve ser feita em um ponto único e manter `deck`, `backpackSlots` e itens não expostos.

## 3. UI em wireframe (`src/ui/shop/screen.ts`)
- Criar a tela de loja com HTML semântico e sem CSS novo. Reutilizar apenas controladores e componentes já existentes; a arte estiliza depois.
- Mostrar estoque e vitrine, com nome do item, raridade, valor base e preço atual. Cada item deve expor `[data-item-id]` e `[data-rarity]`.
- Botões funcionais “Expor”, “Retirar”, controles “Aumentar preço”/“Diminuir preço” ou equivalente e “Atender cliente”. Cada ação deve expor `data-action` e, quando aplicável, `data-item-id`.
- Mostrar cliente atual com `[data-customer-id]`, evento ativo com `[data-event-id]`, teto/contraproposta e reação em português. A arte poderá substituir o rosto e o balão sem mudar o controlador.
- Mostrar o resultado de cada venda, o ouro ganho e um botão “Encerrar loja” com `[data-action="finish-shop"]`.
- Não editar `*.css`, `src/ui/palette.ts`, `src/ui/art/**` ou markup visual existente em `render.ts`.

## 4. Testes
- `shop.test.ts`: estado inicial e cópias, mover item entre estoque/vitrine, limite da vitrine, preço inválido, preço persistido, cliente sem filtro correspondente e venda única.
- Testar os quatro perfis: raridade do Nobre, tags do Aventureiro, `magico` do Mago e `set`/bônus do Colecionador.
- Testar a fórmula do teto com evento e seed fixa, a variação ±10%, e as quatro faixas exatamente nos limites de 70%, 100% e 120%.
- Testar “Caro demais!”, contraproposta, compra satisfeita, compra barata e aceitar/recusar pechincha.
- Testar evento de demanda por tag e confirmar que itens fora do filtro não são alterados.
- Testar serialização/restauração de `ShopState` e determinismo com a mesma seed.
- Dados: todo cliente e evento referenciado deve existir; todo item exposto deve existir e continuar em apenas um lugar.

## 5. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- No preview: abrir a loja com estoque vindo da T06, expor itens, alterar preço, atender pelo menos um cliente de cada perfil, aceitar/recusar contraproposta, ver evento de demanda e encerrar com ouro e estoque corretos.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` atualizados no mesmo PR.

## Fora do escopo
Cidade 3D, save em `localStorage` (T08), funcionários/idle, balanceamento final, qualquer CSS, animação ou modelo 3D.
