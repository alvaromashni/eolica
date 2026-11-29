# GDD — [Nome do jogo: pendente]

> Jogo para a VibeJam (navegador). Documento de referência para quem desenvolve (Gemini) e para a direção de arte.
> Versão 0.2 · 29/11/2026 · PM: Alvinho
> Itens marcados com **⏳ PENDENTE** ainda não foram decididos. Até a decisão, implemente a opção recomendada de forma fácil de trocar.

---

## 1. Pitch

Você é dono de uma loja medieval de itens mágicos raros. Para ter estoque, desce em dungeons perigosas com um baralho de cartas. **Todo item raro que você traz pode virar dinheiro (vender) ou poder (equipar no baralho).** Essa escolha aparece em toda run.

**Frase de cadastro (até 120 caracteres, rascunho):** "Saqueie dungeons com seu baralho e decida: vender o tesouro na sua loja ou empunhá-lo contra o próximo chefe."

## 2. Pilares

1. **Vender ou equipar.** Toda run termina com uma decisão difícil sobre pelo menos um item.
2. **Dois mundos, um jogo.** Cidade viva em 3D low poly e dungeon em 2D com cartas, unidos pela mesma paleta e luz.
3. **Prender por mais de 10 minutos.** A votação só libera depois de 10 min de jogo. O arco da seção 9 é desenhado para isso.

## 3. Loop principal

```
Cidade (3D) ──► Portão ──► Dungeon: mapa de nós (2D) ──► Combates/eventos ──► Chefe
   ▲                                                                       │
   │                                                                       ▼
Melhorias ◄── Loja: fase de vendas (3D, ~60 s) ◄── Escolha: vender ou equipar ◄── Mochila
```

| Etapa | Duração alvo | O que acontece |
|---|---|---|
| Dungeon | ~3 min | Mapa de 6 a 8 nós até o chefe. Itens vão para a mochila. |
| Mochila | ~15 s | Limite de espaço. Escolher o que levar. Morreu: perde a mochila, mantém o baralho base. |
| Vender ou equipar | ~15 s | Cada item convertível pode virar carta (vai para o baralho) ou ir para a vitrine. |
| Loja | ~60 s | Expor itens, definir preços, atender de 4 a 6 clientes. |
| Cidade | livre | Ferreiro e mago vendem cartas, remover carta, aumentar mochila, contratar funcionários. |

## 4. Telas

| Tela | Tecnologia | Conteúdo |
|---|---|---|
| Carregamento | DOM | Obrigatória (o 3D pesa). Barra de progresso dos modelos .glb. |
| Cidade / avenida | Three.js | Loja, ferreiro, torre do mago e portão da dungeon numa avenida. NPCs andando e entrando/saindo da loja. Clique nos prédios abre os menus (DOM por cima). |
| Loja (fase de vendas) | Three.js + DOM | Interior da loja em 3D. Clientes entram, olham a vitrine, mostram balão de reação. Painel DOM de preços e vitrine. |
| Mapa da dungeon | DOM/CSS 2D | Mapa de nós com caminhos ramificados, estilo deckbuilder clássico. |
| Combate | DOM/CSS 2D | Mão de cartas, energia, inimigos com intenção visível, HP e bloqueio. |
| Mochila / vender ou equipar | DOM | Grade da mochila e, para cada item convertível, os botões "Vender" e "Equipar". |

Transição cidade → dungeon: o jogador atravessa o portão e a câmera desce até um mapa 2D (fade ou "virada" da câmera).

## 5. Sistemas

### 5.1 Combate (por turnos, sem tempo real)
- 3 de energia por turno, compra 5 cartas, descarta a mão no fim do turno.
- Tipos de carta: **Ataque**, **Defesa** (bloqueio, zera no início do seu turno), **Habilidade** (efeitos e buffs).
- Status mínimos: **Veneno** (dano por turno, cai 1 por turno), **Queimadura**, **Fraqueza** (-25% de dano), **Força** (+dano).
- Inimigos mostram a **intenção** do próximo turno: atacar (com número), defender, buffar, debuffar.
- Vitória: recompensa de ouro + escolha de 1 entre 3 cartas (opcional) + itens para a mochila.
- RNG com seed no motor, para testes reproduzíveis.

### 5.2 Mapa da dungeon
- 6 a 8 nós por andar, 2 ou 3 caminhos ramificados, chefe no final.
- Tipos de nó: **Combate**, **Elite** (mais difícil, item raro garantido), **Baú**, **Evento** (texto com 2 escolhas), **Fogueira** (curar 30% ou melhorar uma carta), **Chefe**.

### 5.3 Mochila
- Começa com 6 espaços. Melhoria na cidade aumenta.
- Item cheio: o jogador escolhe o que descartar ao pegar um novo.

### 5.4 Vender ou equipar
- Itens com `cardId` no JSON são **convertíveis**: equipar remove o item e adiciona a carta ao baralho permanente.
- **⏳ PENDENTE: item equipado vira carta ou relíquia passiva.** Recomendado: **carta** (fácil de entender e de balancear em JSON). Relíquias podem entrar depois como recompensa de chefe. Implementar a conversão num único ponto do motor para facilitar a troca.

### 5.5 Loja e clientes
- O jogador coloca até N itens na vitrine e define o preço de cada um (slider ou +/-), com o **valor base** do item como referência.
- Cada cliente tem um **teto de preço** = `valorBase × multiplicador do perfil × modificador de evento`, com variação aleatória de ±10%.
- Reação ao preço:
  - acima de 120% do teto: **"Caro demais!"**, vai embora;
  - entre 100% e 120%: **pechincha** (contraproposta no teto);
  - entre 70% e 100%: **compra satisfeito**;
  - abaixo de 70%: **compra na hora**, balão de alegria (você deixou dinheiro na mesa).
- Eventos de demanda por dia, por exemplo "Temporada de dragões: itens de fogo valem 2x".

| Perfil | Comportamento | Multiplicador |
|---|---|---|
| Nobre | Paga caro por raros e lendários, ignora comuns. | 1.5x em raro+ |
| Aventureiro | Compra armas e armaduras, sempre pechincha. | 0.9x |
| Mago | Só compra itens com a tag `magico`. | 1.3x em mágicos |
| Colecionador | Só compra itens de um conjunto (`set` no JSON) e paga bônus ao completar a coleção. Reforça "guardar em vez de vender". | 1.2x + bônus de conjunto |

### 5.6 Cidade e melhorias
- **Ferreiro:** vende cartas de ataque e defesa, melhora cartas.
- **Torre do mago:** vende cartas de habilidade, remove cartas do baralho.
- **Loja:** aumentar mochila, aumentar vitrine.
- **Camada idle (cortável):** **Balconista** vende itens comuns sozinho enquanto você está na dungeon. **Aprendiz** faz expedições automáticas e traz material.

### 5.7 Save
- `localStorage`, salvo ao fim de cada etapa do loop. Sem login, sem coleta de dados.

## 6. Progressão

| Dungeon | Chefe | Estilo de baralho exigido |
|---|---|---|
| 1. Cripta | a definir no JSON | Dano em área (muitos inimigos pequenos) |
| 2. Floresta Viva | a definir no JSON | Veneno e defesa |
| 3. Covil do Dragão | Dragão (objetivo final) | Resistência a fogo |

Cada chefe dropa um item lendário convertível que ajuda na dungeon seguinte, mas vale muito ouro: a escolha central do jogo.

## 7. Dados (`/src/data/*.json`)

Balancear o jogo = editar JSON. O motor nunca tem números fixos no código.

```jsonc
// cards.json
{ "id": "espada_flamejante", "name": "Espada Flamejante", "type": "attack", "cost": 2,
  "rarity": "rare", "effects": [{ "kind": "damage", "value": 12 }, { "kind": "burn", "value": 3 }],
  "source": "item" }          // "starter" | "shop" | "item"

// enemies.json
{ "id": "esqueleto", "name": "Esqueleto", "hp": 22, "dungeon": "cripta",
  "intents": [{ "kind": "attack", "value": 6 }, { "kind": "block", "value": 5 }],
  "pattern": "cycle" }        // "cycle" | "random"

// items.json
{ "id": "espada_flamejante_item", "name": "Espada Flamejante", "rarity": "rare",
  "baseValue": 500, "tags": ["arma", "fogo", "magico"], "set": null,
  "cardId": "espada_flamejante" }   // null = não convertível

// customers.json
{ "id": "nobre", "name": "Nobre", "priceMultiplier": 1.5, "accepts": { "minRarity": "rare" },
  "haggles": false, "model": "npc_nobre.glb" }

// dungeons.json
{ "id": "cripta", "name": "Cripta", "nodes": { "min": 6, "max": 8 },
  "nodeWeights": { "combat": 5, "elite": 1, "chest": 1, "event": 1, "campfire": 1 },
  "enemyPool": ["esqueleto", "rato_gigante"], "boss": "rei_ossudo", "unlock": null }
```

Raridades: `common`, `uncommon`, `rare`, `legendary`.

**Primeiro lote de dados (para o protótipo):** 5 cartas, 2 inimigos, 3 itens.

## 8. Direção de arte

- **Tema visual:** **fantasia aconchegante na cidade e na loja, com toque sombrio nas dungeons.** O contraste reforça os dois lados do loop.
- **Ponte 3D ↔ 2D:** mesma paleta e luz quente nos dois. Ilustrações 2D da dungeon com formas chapadas e facetadas, que lembram o low poly.
- **Assets 100% próprios**, criados no Blender via MCP. Nenhum pacote pronto.
  - **Kit modular:** cerca de 15 peças (paredes, telhados, portas, janelas, cantos) que encaixam num grid e montam a avenida inteira.
  - **Cor por paleta, sem textura:** todos os modelos usam UVs apontando para uma imagem pequena de swatches da paleta. Leve e coeso.
  - **NPCs sem rig:** corpo e cabeça separados; caminhada procedural no Three.js (balanço e passinho).
  - Exportar em `.glb`, um arquivo por modelo, em `/public/models/`.
- **Lista de modelos (mínimo):** kit modular (~15), loja (interior: balcão, vitrine, prateleiras), ferreiro, torre do mago, portão da dungeon, props da avenida (barril, caixote, poste, banca, árvore), 4 clientes + 2 NPCs de figuração.
- **Juice:** tela tremendo no dano, números de dano flutuando, partículas de moeda, cartas com hover, arrasto e animação ao jogar.

## 9. Arco dos primeiros 12 minutos

| Tempo | O jogador... |
|---|---|
| 0–3 min | Faz a primeira run na Cripta e a primeira venda. Entende os dois lados. |
| 3–9 min | Derrota o chefe da Cripta, libera a Floresta, contrata o primeiro funcionário. |
| 10–12 min | A Floresta exige outro baralho. Continua jogando e passa dos 10 min (pode votar). |
| Depois | Covil do Dragão como objetivo final. |

## 10. Áudio

Categoria de nota onde quase todo jogo de jam perde ponto. Efeito sonoro em **toda ação**: jogar carta, dano, bloqueio, moeda, porta da loja, passos, balão de cliente. Duas trilhas simples: cidade (acolhedora) e dungeon (tensa). Fonte e créditos dos sons em `CREDITS.md`.

## 11. Escopo do MVP

- ~25 cartas (12 iniciais ou de loja, 13 vindas de itens)
- 8 inimigos + 3 chefes
- 20 itens (metade convertível em carta)
- 4 perfis de cliente
- 3 dungeons

**Ordem de corte se o tempo apertar:** 1) Covil do Dragão, 2) funcionários (idle), 3) eventos do mapa, 4) menos NPCs na avenida (a loja 3D fica).
**Nunca cortar:** combate e loja.

## 12. Arquitetura (para o Gemini)

- TypeScript + Vite. Three.js só para cidade e loja. Dungeon, combate e menus em DOM/CSS.
- `/src/engine`: lógica pura, sem DOM e sem Three.js. Combate, mapa, mochila, economia da loja, RNG com seed. **Testado com Vitest.**
- `/src/data`: JSONs da seção 7.
- `/src/ui`: renderização e input (DOM e cena Three.js), lendo o estado do motor.
- `index.html` com o SDK da VibeJam no `<head>`:
  `<script src="https://vibejam.dev/sdk/v1/vibejam.js" data-game="SEU_ID" defer></script>`
- Deploy no Cloudflare Pages (HTTPS). `CREDITS.md` com libs e qualquer recurso de terceiros.
- Proibido pelas regras: login, anúncios, compras, coleta de dados, marcas de terceiros.

**Ordem de implementação:** scaffold → motor de combate com testes → UI mínima de combate → deploy com SDK (validar cedo) → mapa → mochila e vender/equipar → loja (primeiro em DOM, depois na cena 3D) → cidade 3D com NPCs → conteúdo, áudio e juice.

## 13. Pendências

| Pendência | Recomendação |
|---|---|
| Item equipado: carta ou relíquia | Carta |
| Datas e tema da temporada | Conferir em vibejam.dev antes do cronograma |
| Nome do jogo | A definir (3 a 60 caracteres) |
