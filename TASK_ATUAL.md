# Task atual: T05 — Mapa da dungeon e run

**Status:** começa depois do merge do PR da T04 (#6).
**Branch:** `task/05-mapa-dungeon`
**Referência:** `GEMINI.md` (fluxo e regras), `docs/GDD.md` seções 5.1, 5.2 e 7.

## Objetivo
Uma run completa na Cripta: mapa de nós → encontros → recompensas → chefe. HP, baralho e ouro continuam de um nó para o outro. Ao fim (vitória no chefe ou derrota), uma tela de resumo com "Nova run". A cidade e a loja entram depois, então por enquanto a run recomeça direto.

## 1. Dados novos (`src/data/`)
Adicione exatamente isto. São números de partida, o Alvinho balanceia depois.

**`cards.json`** (+6, `source: "shop"`, entram no sorteio de recompensa):
| id | nome | tipo | custo | raridade | efeitos | alvo |
|---|---|---|---|---|---|---|
| `varredura` | Varredura | attack | 1 | common | damage 4 | all_enemies |
| `escudo_de_tabuas` | Escudo de Tábuas | defense | 2 | common | block 11 | self |
| `adaga_envenenada` | Adaga Envenenada | attack | 1 | common | damage 3, poison 3 | enemy |
| `grito_de_guerra` | Grito de Guerra | skill | 1 | uncommon | strength 2 | self |
| `tocha` | Tocha | attack | 1 | uncommon | damage 5, burn 2 | enemy |
| `martelo_de_osso` | Martelo de Osso | attack | 2 | uncommon | damage 14 | enemy |

**`enemies.json`** (+2):
- `cavaleiro_ossudo`, "Cavaleiro Ossudo", hp 48, tier `elite`, cycle: attack 10 → block 8 + (próximo) attack 7 → buff strength 2. Ouro 25–35.
- `rei_ossudo`, "Rei Ossudo", hp 90, tier `boss`, cycle: buff strength 2 → attack 12 → block 12 → attack 8 → debuff weak 2. Ouro 60–80.

**`dungeons.json`** (novo):
```json
[{ "id": "cripta", "name": "Cripta", "floors": { "min": 6, "max": 8 }, "nodesPerFloor": { "min": 2, "max": 3 },
   "nodeWeights": { "combat": 5, "elite": 1, "chest": 1, "event": 1, "campfire": 1 },
   "encounters": { "combat": [["esqueleto"], ["rato_gigante", "rato_gigante"], ["esqueleto", "rato_gigante"]],
                   "elite": [["cavaleiro_ossudo"]], "boss": ["rei_ossudo"] },
   "chestGold": { "min": 30, "max": 50 }, "campfireHealPercent": 0.3, "cardRewardCount": 3, "unlock": null }]
```

**`events.json`** (novo, 2 eventos, cada escolha é uma lista de efeitos simples `gold`, `hp`, `maxHp`, `addCard`, `removeRandomCard`):
- "Altar Rachado": "Doar sangue" (hp -8, addCard `martelo_de_osso`) ou "Seguir em frente" (nada).
- "Mercador Perdido": "Pagar 40 de ouro" (gold -40, hp +15; desabilitada sem ouro) ou "Roubar a bolsa" (gold +30, hp -6).

## 2. Regras do mapa (`src/engine/map.ts`)
- O mapa é uma grade de **andares**. Número de andares e de nós por andar vêm do JSON. Depois deles vem um andar final só com o **chefe**.
- **Conexões:** cada nó liga a 1 ou 2 nós do andar seguinte, só para índices vizinhos (mesma coluna relativa ou ±1), sem caminhos se cruzando. Todo nó tem pelo menos uma entrada (exceto o andar 0) e uma saída.
- **Tipos:** andar 0 é sempre `combat`. O último andar antes do chefe é sempre `campfire`. `elite` não aparece nos andares 0 e 1. O resto sorteia pelos `nodeWeights`. No máximo um `chest` por andar.
- Funções puras: `generateDungeonMap(seed, dungeon)`, `availableNodes(map, currentNodeId)`, `moveTo(map, nodeId)` (falha se não for acessível).

## 3. Run (`src/engine/run.ts`)
- `RunState`: `{ dungeonId, rngState, map, currentNodeId, hp, maxHp, deck: string[], gold, phase, pending }`, serializável (o save da T08 usa).
- `phase`: `map` | `combat` | `reward` | `campfire` | `event` | `chest` | `victory` | `defeat`.
- `startRun(seed, dungeonId, data)` usa `config.startingDeck` e `config.player.maxHp`.
- `enterNode(run, nodeId, data)`: entra no nó. Combate, elite e chefe criam o combate com o `startCombat` da T02 (HP da run, encontro sorteado da lista do JSON). Seed do combate derivada do RNG da run.
- `finishCombat(run, combatState)`: copia o HP e soma o ouro. Vitória em combat/elite → `reward` com N cartas distintas sorteadas entre as `source: "shop"`. Vitória no chefe → `victory`. Derrota → `defeat`.
- `chooseReward(run, cardId | null)`: adiciona a carta ao baralho (ou pula) e volta para `map`.
- `restAtCampfire(run)`: cura `floor(maxHp × campfireHealPercent)`, sem passar do máximo. A melhoria de carta fica para depois.
- `openChest(run)`: dá ouro no intervalo do JSON. Os itens entram na T06.
- `chooseEventOption(run, index)`: aplica os efeitos. HP nunca passa do máximo, ouro nunca fica negativo e HP 0 vira `defeat`.

## 4. Testes
- `map.test.ts`: mesma seed = mesmo mapa; andares e nós dentro dos limites; todo nó leva ao chefe; regras de tipo (andar 0, fogueira antes do chefe, sem elite cedo, um baú por andar); `moveTo` inválido falha.
- `run.test.ts`: HP e baralho continuam entre combates; recompensa com cartas distintas e só `shop`; pular recompensa; fogueira sem passar do máximo; baú; os dois eventos; derrota encerra a run; vitória no chefe; `JSON.parse(JSON.stringify(run))` continua jogável.
- Teste de dados: todo id de inimigo e de carta citado em `dungeons.json` e `events.json` existe.

## 5. UI funcional em wireframe (`src/ui/run/` e `src/ui/map/`)
O visual destas telas é da direção de arte (ver "Divisão do trabalho" no `GEMINI.md`). Aqui você entrega só o funcionamento.
- `run/screen.ts` vira o dono do estado (no lugar do combate solto) e troca de tela conforme `phase`. Ponha `data-phase` no container.
- Cada tela tem um container raiz com classe própria: `run-hud`, `map-screen`, `reward-screen`, `campfire-screen`, `chest-screen`, `event-screen`, `run-end-screen`. A arte estiliza por elas.
- **Mapa:** lista dos andares de baixo para cima, chefe no topo, cada nó como `<button data-node-id data-node-type data-floor data-state="available|done|current|locked">`, com o tipo em texto e as conexões em `data-links="id1 id2"`. Só os nós acessíveis ficam clicáveis. **Não desenhe linhas, ícones ou animação.**
- **Barra da run:** HP, ouro e "Baralho (N)" (abre a lista das cartas), com `data-hud`.
- **Combate:** reaproveite a tela da T03 como está. No fim do combate, o botão chama `finishCombat`. Não mude o `render.ts` nem o CSS do combate.
- **Recompensa:** 3 cartas com `data-card-id` + botão "Pular".
- **Fogueira, baú e evento:** título, texto e botões.
- **Fim da run:** "A Cripta foi purificada!" ou "Você caiu na Cripta", andares vencidos, ouro e "Nova run".
- `?seed=` na URL continua valendo, agora para a run.
- Não crie nem edite CSS. Se a tela ficar sem estilo, tudo bem.
- No PR, liste em **"Para a arte:"** as telas novas e os `data-*` disponíveis.

## Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- Dá para jogar uma run inteira até o chefe no preview do Cloudflare (feio é ok).
- Descrição do PR com a URL de preview e uma seed que chega no chefe.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` (com a T06 detalhada) atualizados no mesmo PR.

## Fora do escopo
Itens, mochila e vender/equipar (T06), loja (T07), cidade e save (T08), melhoria de carta na fogueira, **todo o visual** (é da arte).
