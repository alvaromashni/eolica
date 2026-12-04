# Task A07 — Mundo 3D: etiquetas de preço, balões de clientes, placas e personagens v4 (T10a + T11a)

**Tipo:** 🎨 Arte / Cena 3D (para execução pelo GPT / direção de arte)
**Branch sugerida:** `art/a07-mundo-3d-etiquetas-baloes-npcs` (a partir do `main`)
**Referências obrigatórias:** `docs/ARTE.md` (seção 7), `ROADMAP.md` (T10a e T11a), `src/ui/world/scene.ts`, `src/ui/world/village.ts`, `src/ui/world/characters.ts`, `src/ui/world/hub.ts`, `src/ui/world/shop3d.ts`, `src/data/world.json`, `public/models/characters-v4/manifest.json`, `scripts/capture-world-v2.mjs`.

## Regra de ouro
- **Sem mudar regras do motor (`src/engine/**`).**
- Manter o orçamento de performance da cena 3D (`≤ 50 draw calls` e `≤ 60.000 triângulos`, medidos por `scripts/capture-world-v2.mjs` / `scene.getStats()`).
- Preservar todos os métodos da interface `WorldScene` (só adicionar métodos opcionais se necessário, mantendo `hub.test.ts` e `shop3d.test.ts` verdes).

## 1. Loja 3D — Etiquetas de preço e balões de reação (T11a)
- **Etiquetas de preço nos 9 espaços das prateleiras (`shelfSlots` 0..8):**
  - Exibir visualmente na cena (sprite/placa `CanvasTexture` leve ou projeção 3D→2D sincronizada com a câmera) o preço em ouro em cada espaço ocupado (`setShelfItem` / novo método opcional `setShelfPrice(slot, price | null)` ou overlay projetado em `shop3d.ts`).
  - Indicar sutilmente espaços desbloqueados vazios vs bloqueados (`data-locked`) quando o jogador olha para as prateleiras.
- **Balão de reação sobre a cabeça do cliente:**
  - Ao receber `customerReacted` (`instant_buy`, `satisfied`, `haggling`, `too_expensive`) ou `customerRejected` em `shop3d.ts`, exibir balão de papel/tinta sobre o cliente (com cor/ícone da reação) por ~1,8 s, em vez de depender só do texto fixo no topo.
  - Quando o cliente chega ao balcão (`customerWaitingAtCounter`), mostrar indicador visual discreto de "Aguardando atendimento" (ex.: ícone/balão de moeda pulsando).

## 2. Cidade 3D — Sinalização dos prédios e atmosfera (T10a)
- **Placas/sinalização legível na avenida** para os 4 interativos de `world.json > buildings`:
  - **Loja do jogador** (toldo + placa pendurada com ícone de moeda/espada).
  - **Ferreiro** (placa de bigorna/martelo + brilho quente da forja).
  - **Torre do mago** (placa/estandarte arcano em `--skl`).
  - **Portão da dungeon** (arco de pedra com brilho sutil convidando à run).
- **Mão / item segurado (opcional, se couber limpo):** quando o jogador abre um item ou interage na loja, ou um detalhe sutil de hotbar/mão no canto inferior em primeira pessoa (respeitando `prefers-reduced-motion`).

## 3. Personagens 3D (`characters-v4` → avaliação / integração)
- Avaliar os novos modelos `public/models/characters-v4/` (já criados no repo) vs `characters-v3`:
  - Se o visual e a performance forem superiores, integrar `characters-v4` em `src/ui/world/characters.ts` (e atualizar `src/data/customers.json`, `src/data/models.json` e `src/ui/world/assetPreload.test.ts` para manter a URL 100% sincronizada com `THREE.Cache`!).
  - Garantir que o preload da T12 continue baixando cada `.glb` **exatamente 1×** (zero duplicatas na aba Rede).

## 4. Verificação e pronto quando
- `npm run typecheck`, `npm run test` e `npm run build` passam com 0 erros.
- `scripts/capture-world-v2.mjs` (ou capturas em `art/screens/a07/`) confirma orçamento `≤ 50 draw calls` e `≤ 60k triângulos`, e mostra: fachada/avenida, placas dos prédios, loja 3D com etiquetas de preço e balão sobre o cliente, em `1280×800` e `390×844`, com 0 erros de console.
- Marcar **T10a** e **T11a** como `[x]` no `ROADMAP.md`, atualizar `LOG.md` e abrir PR `A07: Mundo 3D — etiquetas de preço, balões, placas e refinamento da vila`.
