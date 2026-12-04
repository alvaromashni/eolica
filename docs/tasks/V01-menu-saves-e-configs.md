# Task V01 — Menu principal, múltiplos slots de save e Configurações

**Tipo:** 🧭 Arquitetura de UI / UX + Persistência offline (v0)
**Branch sugerida:** `task/v01-menu-saves-configs` (a partir do `main`)
**Referências obrigatórias:** `docs/ARTE.md`, `src/ui/palette.css`, `src/ui/theme.css`, `src/ui/main.ts`, `src/ui/save-storage.ts`, `src/engine/save.ts`, `src/ui/run/screen.ts`, `src/ui/audio/audio.ts`, `src/ui/world/hub.ts`, `src/ui/controls/input.ts`.

## Regra de ouro
- **100% offline / sem backend:** tudo salvo em `localStorage` (múltiplos slots + preferências do jogador), com **Exportar / Importar save (.json)** para portabilidade sem servidor.
- **Compatibilidade total com saves antigos:** se existir save na chave legada `saveConfig.key` e o Slot 1 estiver vazio, migrar/carregar automaticamente para o Slot 1 sem perda de progresso.
- **Cores exclusivamente via tokens de `src/ui/palette.css`** (zero hex/`rgb`/`rgba` novos em `theme.css`; `src/ui/theme.test.ts` deve continuar 100% verde).
- **Não alterar regras de combate/economia** em `src/engine/combat.ts`, `shop.ts`, `city.ts`, `staff.ts` nem números de balanceamento em `src/data/*.json`.

## 1. Múltiplos Slots de Save + Exportar/Importar (`src/ui/save-storage.ts`)
- Suportar **3 slots independentes** (`slot 1`, `slot 2`, `slot 3`), com chaves derivadas de `saveConfig.key` (`${key}.slot.1`, `${key}.slot.2`, `${key}.slot.3`) + chave `${key}.activeSlot` guardando o último slot jogado.
- Exportar helpers puros/testáveis em `src/ui/save-storage.ts`:
  - `listSaveSlots(storage, data, config)`: retorna os 3 slots com `{ slot, empty, summary: { gold, runsCompleted, deckSize, unlockedDungeonsCount, highestDungeonName, gameCompleted, savedAt } | null, error }`.
  - `loadSlotSnapshot(storage, slot, data, config)` e `saveSlotSnapshot(storage, slot, snapshot, data, config)`.
  - `deleteSaveSlot(storage, slot, config)`.
  - `getActiveSaveSlot(storage, config)` / `setActiveSaveSlot(storage, slot, config)`.
  - `exportSlotSaveJson(storage, slot, data, config)` e `importSlotSaveJson(storage, slot, rawJson, data, config)` (validando via `restoreSave` antes de gravar, retornando erro amigável se o JSON for inválido).
- Manter `loadGameSnapshot` e `saveGameSnapshot` funcionando para compatibilidade com testes existentes.

## 2. Preferências do jogador (`src/ui/settings.ts`)
- Criar módulo `src/ui/settings.ts` persistido em `localStorage` (`eolica.settings.v1`) com:
  - `worldMode`: `'auto' | '3d' | '2d'` (respeitando override explícito da URL `?mundo=3d` ou `?mundo=0`).
  - `lookSensitivity`: multiplicador numérico `0.5 .. 2.0` (padrão `1.0`), aplicado ao input de mouse/toque.
  - `reducedMotion`: `'system' | 'on' | 'off'` (quando `'on'`, aplica atributo `data-reduced-motion="true"` no `documentElement` e desliga head-bob / animações longas).
- Integrar com `isWorld3dEnabled` (`hub.ts`), `bootstrap.ts` (respeitando preferência 3D/2D quando não houver `?mundo=`), `cameraFeel.ts` e controles de câmera.

## 3. Tela de Menu Principal (`src/ui/menu/screen.ts`) + Botão Menu na partida (`src/ui/run/screen.ts`)
- **Menu Principal (`[data-phase="main-menu"]`):**
  - Cabeçalho temático no estilo papel/tinta/madeira do jogo (título + subtítulo curto explicando o loop: *"Explore masmorras, lute com cartas e administre sua loja."*).
  - **Botão primário "Continuar"** (quando existir ao menos um slot preenchido, mostrando qual slot e resumo rápido) ou **"Jogar"** (iniciando no Slot 1 se todos estiverem vazios).
  - **Seção / painel "Saves" (`[data-role="save-slots"]`):** 3 cartões de slot (`[data-slot="1"|"2"|"3"]`) exibindo ouro, runs, última dungeon liberada, tamanho do baralho e selo de vitória se `gameCompleted`, com botões claros: `Continuar` / `Novo jogo`, `Exportar`, `Importar` e `Apagar` (com confirmação em 2 passos para evitar clique acidental).
  - **Painel "Configurações" (`[data-role="settings-panel"]`):**
    - Controles de áudio integrados (Mudo, Efeitos, Música).
    - Modo de visão da cidade/loja (`Automático`, `3D`, `2D`).
    - Sensibilidade da câmera (`0.5×` a `2.0×`).
    - Movimento reduzido (`Sistema`, `Ativado`, `Desativado`).
  - **Painel "Créditos" (`[data-role="credits-panel"]`):** resumo limpo dos créditos (síntese Web Audio própria, modelos e arte do projeto, VibeJam).
- **Botão "Menu" na partida (`[data-action="open-menu"]` em `src/ui/run/screen.ts`):**
  - Na `.run-topbar`, adicionar botão compacto `Menu` (`>= 44 px`) que abre um modal leve de pausa/configurações ou retorna ao Menu Principal (salvando o estado atual antes de sair e preservando `?sons=1` / `?cena=*` intactos).
  - Para manter automações rápidas e links diretos com seed funcionando bem: no boot normal (`/`), abre no Menu Principal (`[data-phase="main-menu"]`).

## 4. Verificação e pronto quando
- `npm run typecheck`, `npm run test` (incluindo novos testes em `src/ui/save-storage.test.ts` para os 3 slots, migração legada, delete e export/import + `src/ui/settings.test.ts`) e `npm run build` passam com 0 erros.
- Verificar no navegador (`npm run preview`) em `1280×800` e `390×844`: Menu Principal, criação/continuação de slot, painel de Configurações, botão `Menu` dentro da partida retornando ao Menu Principal com progresso salvo, 0 erros de console e 0 overflow horizontal.
- Atualizar `LOG.md` e abrir PR `V01: Menu principal, múltiplos saves e Configurações`.
