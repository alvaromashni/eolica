# Task V04 — Rebalanceamento de economia (dinheiro) e dificuldade das dungeons

**Tipo:** ⚖️ Balanceamento / Dados JSON + Simulação (v0)
**Branch sugerida:** `task/v04-balanceamento-economia-dungeons` (a partir do `main`)
**Referências obrigatórias:** `docs/GDD.md`, `scripts/balance-bot.mjs`, `src/data/enemies.json`, `src/data/dungeons.json`, `src/data/items.json`, `src/data/shop.json`, `src/data/city.json`, `src/data/staff.json`, `src/data/cards.json`, `src/data/index.test.ts`.

## Regra de ouro
- **Nenhum número de balanceamento no código TypeScript:** todos os ajustes de HP, dano, status, preços, recompensas, custos de melhoria e funcionários acontecem exclusivamente nos arquivos JSON em `src/data/`.
- **Sem mudar regras do motor** (`src/engine/**` permanece intacto).
- Manter 100% de integridade dos JSONs, `npm run typecheck`, `npm run test` e `npm run build` verdes.

## Problemas relatados pelo PM
1. **Dungeons extremamente fáceis:** hoje o jogador atravessa Cripta, Floresta Viva e Covil do Dragão quase sem perigo real.
2. **Dinheiro sobrando demais:** após poucas runs e vendas na loja, o jogador acumula 1.500+ ouro fácil, tirando o peso das escolhas entre vender vs converter item em carta, comprar/melhorar/remover cartas, expandir mochila/vitrine ou contratar funcionários.

## 1. Diagnóstico objetivo (ANTES)
- Rodar `node scripts/balance-bot.mjs` (300 runs por dungeon + 100 campanhas) e registrar os números atuais de:
  - Taxa de vitória, HP médio ao vencer e mortes por tipo de nó (comum / elite / chefe) em cada uma das 3 dungeons.
  - Duração média da campanha (em runs) e métricas econômicas (ouro ganho por run, ouro ganho por sessão de loja e saldo acumulado na campanha).
- Se `scripts/balance-bot.mjs` ainda não reportar as métricas econômicas (ouro médio por run/loja/campanha), estendê-lo para imprimir esse resumo claramente.

## 2. Calibração de dificuldade das dungeons (`enemies.json`, `dungeons.json`)
- **Cripta (1ª dungeon):**
  - Aumentar pressão de HP e dano/intenções dos comuns, do elite e do **Rei Ossudo** para que o jogador precise usar Bloqueio e sequenciar cartas desde a primeira run.
  - Meta no bot (deck inicial, 300 runs): **50%–65%** de vitória (antes: ~80%), com HP médio ao vencer mais tenso (~10–18 HP) e risco real no Elite e no Chefe (sem mortes injustas no 1º combate).
- **Floresta Viva (2ª dungeon):**
  - Fortalecer inimigos de Veneno/Espinhos, `ent_guardiao` e a chefe **Mãe-Raiz**.
  - Meta no bot (deck inicial, 300 runs): **30%–42%** (exigindo melhorias/cartas da cidade para ficar consistente na campanha).
- **Covil do Dragão (3ª dungeon — chefe final):**
  - Fortalecer inimigos de Queimadura, `cavaleiro_draconico` e o chefe final **Dragão Ancião** para ter presença real de boss final.
  - Meta no bot (deck inicial, 300 runs): **18%–28%** (vencível com consistência apenas após montar build, melhorar cartas e usar `cleanse`/defesa na campanha).
- **Campanha completa (100 campanhas no bot):**
  - 100% ou ~95%+ completáveis em **6,5 a 9,5 runs** (~20–28 min), com progressão clara de poder entre Cripta → Floresta → Covil.

## 3. Calibração da economia (`items.json`, `shop.json`, `city.json`, `staff.json`, `dungeons.json`)
- **Reduzir inflação de ouro:**
  - Reequilibrar `baseValue` dos itens em `items.json` (especialmente raros/lendários e itens da Floresta/Covil) e recompensas de ouro das lutas/eventos para que uma run bem-sucedida + sessão de loja renda o suficiente para **1–2 decisões importantes** na cidade, não 6 compras simultâneas.
  - Ajustar custos em `city.json` (Ferreiro compra/melhoria, Torre do Mago compra/remoção, upgrades de mochila/vitrine) e `staff.json` (Balconista e Aprendiz) para que:
    - O jogador sempre tenha um objetivo claro para juntar ouro (próxima melhoria de mochila/vitrine, próximo funcionário ou upgrade de carta).
    - A escolha entre **vender um item raro/lendário vs converter em carta** tenha trade-off real.
    - `staff.json` ajude no fluxo sem quebrar a economia (ouro passivo do Aprendiz e vendas do Balconista proporcionais à nova escala).

## 4. Verificação e pronto quando
- `node scripts/balance-bot.mjs` executado ANTES e DEPOIS com tabela comparativa clara (combate + economia).
- `npm run typecheck`, `npm run test` (ajustando em `src/data/index.test.ts` apenas asserções hardcoded de valores provisórios antigos se necessário) e `npm run build` passam com 0 erros.
- Atualizar `LOG.md` com o comparativo ANTES vs DEPOIS e abrir PR `V04: Rebalanceamento de economia e dificuldade das dungeons`.
