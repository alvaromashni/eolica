# Task atual: T15 — Áudio (SFX, trilhas procedurais e controle de volume)

**Status:** começa depois do merge do PR da T13. *(T14 — Juice é da arte 🎨 e foi pulada conforme o Roadmap.)*
**Branch:** `task/15-audio`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md`, `docs/GDD.md`, `LOG.md` (T13).

## Contexto
O jogo está completo em conteúdo (3 dungeons, 25 cartas, 20 itens, cidade e loja 2D/3D), mas ainda é 100% mudo. Pelas regras da jam, não podemos usar assets de terceiros sem licença; a forma mais limpa, leve e sem dependências externas é síntese procedural via **Web Audio API** (com parâmetros de volume/timbre em JSON) + suporte opcional a arquivos locais se o Alvinho quiser trocar depois.

## 1. Dados (`src/data/audio.json`)
- Definir configurações em JSON: volume mestre padrão (`0.7`), volume SFX (`0.8`), volume música (`0.4`), estado `muted` (`false`), chave de persistência em `localStorage` e definições dos sons (frequências, durações, envelopes) para:
  - Combate: jogar carta, dano, bloqueio, status/purificar, vitória, derrota.
  - Loja/Cidade: colocar item, moeda/venda, pechincha, compra no Ferreiro/Torre, porta abrindo/fechando.
  - Trilhas leves em loop: tema da cidade/loja e tema da dungeon.
- Validar `audio.json` em `src/data/index.ts` e `src/data/index.test.ts`.

## 2. Motor/Controlador de Áudio (`src/ui/audio.ts`)
- Criar gerenciador desacoplado com `AudioContext` injetável (testável no Vitest sem navegador real):
  - Desbloqueio seguro no primeiro gesto do usuário (`pointerdown`/`keydown`), sem lançar erro se o navegador bloquear autoplay ou não tiver `AudioContext`.
  - `playSfx(id)`, `setMusic(track: 'city' | 'dungeon' | 'none')`, `setMasterVolume(v)`, `setMuted(muted)`, `getSettings()`.
  - Persistir volume e `muted` em `localStorage` via adaptador seguro.

## 3. Integração na UI (`src/ui/run/screen.ts`, `combat/screen.ts`, `shop/screen.ts`, `world/hub.ts`, `world/shop3d.ts`)
- Ligar eventos de combate, loja, cidade e portas ao `playSfx(...)` e alternar `setMusic('city' | 'dungeon')` ao entrar/sair de runs.
- Adicionar controle wireframe de mudo e volume na barra superior / HUD (`[data-role="audio-controls"]`, `[data-action="toggle-mute"]`, `[data-role="volume-slider"]`), sem CSS próprio.

## 4. Testes
- `src/ui/audio.test.ts`: `AudioContext` falso; tocar SFX, alternar música sem empilhar osciladores, mudo zera ganho, persistência de preferências, degradação silenciosa quando `AudioContext` não existe.
- `src/data/index.test.ts`: validação de `audio.json`.

## 5. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- No navegador: ações de combate, compra, venda e porta tocam SFX sem erro no console; botão de mudo e slider de volume funcionam e persistem ao recarregar.
- `LOG.md`, `ROADMAP.md` (T15 `[x]`) e `TASK_ATUAL.md` (T16 ou revisão final da jam).

## 6. Fora do escopo
Juice visual/partículas/tremor de tela (T14 — arte), CSS do controle de volume (anotar em "Para a arte:") e bibliotecas externas de áudio.
