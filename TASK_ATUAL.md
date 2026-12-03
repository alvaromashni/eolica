# Task atual: T15 — Áudio (efeitos, trilhas procedurais e volume)

**Status:** começa depois do merge do PR da T13 (#26). A T14 (juice) é da arte e fica de fora.
**Branch:** `task/15-audio`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md`, `docs/GDD.md` seção 10 (Áudio), `docs/ARTE.md` (tabela de juice, que já cita "som de metal" no bloqueio), `LOG.md`.

## Contexto
O jogo está mudo. O GDD diz que áudio é onde quase todo jogo de jam perde ponto: efeito em **toda ação** (jogar carta, dano, bloqueio, moeda, porta da loja, passos, balão de cliente) e duas trilhas simples, cidade (acolhedora) e dungeon (tensa). A regra do projeto proíbe assets prontos de terceiros, então tudo é **sintetizado na hora com Web Audio API**, com os parâmetros em JSON. Sem biblioteca externa e sem arquivo de áudio.

O motor já emite eventos para quase tudo: `CombatEvent[]` (`combat.ts`), interações e resultados da loja (`shop.ts` e os eventos de `shop3d.ts`), NPCs (`townNpcs.ts`), portas (`doors.ts`) e passos (posição do jogador em `firstPerson.ts`). O áudio deve **ouvir esses eventos**, não ser chamado espalhado pela UI.

## 1. Dados (`src/data/audio.json`)
- `settings`: volumes padrão (mestre, efeitos, música), chave do `localStorage`, máximo de vozes simultâneas e tempo de crossfade entre trilhas.
- `sfx`: cada som com id e receita de síntese: forma de onda ou ruído, frequência inicial e final, envelope (ataque, sustentação, queda), filtro, volume, variação aleatória pequena de tom (para não cansar). Camadas permitidas (ex.: moeda = dois tons curtos).
- `events`: tabela evento → som, por exemplo `combat.card_played → carta`, `combat.damage → golpe`, `combat.block_gained → metal`, `combat.status_applied.burn → chama`, `combat.status_cleansed → purificar`, `combat.victory`, `combat.defeat`, `shop.sale → moeda`, `shop.reaction.too_expensive → balao_negativo`, `shop3d.customerEntered → sino_porta`, `door.open`, `door.close`, `city.purchase`, `card.upgraded`, `ui.click`, `player.step`. Cubra **todos** os eventos que o GDD 10 lista.
- `music`: duas trilhas como sequências curtas em loop (tempo, escala, padrões de notas por voz, timbre de cada voz). Cidade em modo maior, calma; dungeon em modo menor, mais grave e lenta. Não precisa ser longa: 8 a 16 compassos em loop.
- Validação no carregador e testes: ids únicos, todo evento aponta para um som existente, números finitos e dentro de faixas seguras (volume 0..1, frequências audíveis, envelopes positivos).

## 2. Áudio (`src/ui/audio/`)
- `synth.ts`: toca uma receita num `AudioContext` injetável (testável com contexto falso). Respeita o máximo de vozes, sem acumular nós (desconecta ao terminar).
- `music.ts`: sequenciador simples com agendamento à frente (lookahead no relógio do `AudioContext`, não `setInterval` solto), crossfade ao trocar de trilha, pausa quando a aba fica oculta.
- `audio.ts`: `createAudio({ config, storage, createContext })` com `handleEvents(source, events)`, `playSfx(id)`, `setMusic('city' | 'dungeon' | 'none')`, volumes e mudo. Desbloqueia o contexto no primeiro `pointerdown`/`keydown`; sem `AudioContext` ou com autoplay bloqueado, fica mudo sem erro.
- Preferências (volumes e mudo) num adaptador seguro de `localStorage` em `src/ui/`, separado do save do jogo.

## 3. Ligação
- Os controladores que já recebem eventos do motor (`combat/screen.ts`, `run/screen.ts`, `shop/screen.ts`, `city/screen.ts`, `world/hub.ts`, `world/shop3d.ts`) repassam esses eventos para `audio.handleEvents(...)`. Nenhuma regra de jogo muda.
- Passos: no 3D, um passo a cada N metros andados (N no JSON), mais rápido correndo.
- Música: cidade e loja usam `city`; mapa e combate usam `dungeon`; troca com crossfade.
- Controles wireframe sempre visíveis no topo: `[data-role="audio-controls"]` com `[data-action="toggle-mute"]` e dois `input[type=range]` (`[data-role="volume-sfx"]`, `[data-role="volume-music"]`). Tecla `M` alterna o mudo. Sem CSS próprio: anote em "Para a arte:".
- **Página de audição:** `?sons=1` abre uma lista com todos os efeitos e as duas trilhas, cada um com botão de tocar, para o Alvinho ouvir e ajustar o `audio.json` sem jogar.

## 4. Testes
- `synth.test.ts`: receita vira os nós e envelopes esperados no contexto falso; limite de vozes; nós desconectados ao terminar.
- `music.test.ts`: agendamento em loop, crossfade sem duas trilhas tocando cheias, pausa com a aba oculta.
- `audio.test.ts`: evento mapeado toca o som certo; evento sem mapeamento não quebra; mudo zera o ganho; volumes persistem; sem `AudioContext` fica mudo sem erro; desbloqueio no primeiro gesto.
- `src/data/index.test.ts`: validação do `audio.json`, incluindo que cada ação do GDD 10 tem som.

## 5. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- No navegador: uma run inteira com som em carta, dano, bloqueio, status, vitória e derrota; loja com som de colocar item, venda, pechincha e reação; cidade com compra; em `?mundo=3d`, passos, porta e cliente entrando. Mudo e volumes funcionam e persistem ao recarregar. Sem erro no console.
- Nenhum som estoura nem fica preso tocando; com 10 cartas jogadas seguidas não há acúmulo de vozes.
- `?sons=1` funciona e está descrita no PR.
- `CREDITS.md` diz que todo o áudio é sintetizado pelo próprio jogo.
- `LOG.md`, `ROADMAP.md` (T15 `[x]`) e `TASK_ATUAL.md` com a T16 (Funcionários, cortável) detalhada no mesmo formato, com o status "Começa depois do merge do PR da T15 e só se o Alvinho confirmar que não vai cortar".

## 6. Fora do escopo
Arquivos de áudio, bibliotecas de áudio, juice visual (T14), CSS dos controles, mudanças nas regras do jogo.
