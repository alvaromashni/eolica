# Task atual: T03 — UI de combate mínima

**Status:** começa depois do merge do PR da T02 (#3).
**Branch:** `task/03-ui-combate`
**Referência:** `GEMINI.md` (fluxo e regras), `docs/GDD.md` seções 4, 5.1 e 8.

## Objetivo
Uma tela DOM/CSS que joga um combate inteiro no navegador usando o motor da T02 (`startCombat`, `playCard`, `endTurn`). Feia é ok. O que importa: tudo legível, nenhuma regra de jogo na UI, e uma estrutura que a T14 (juice) consiga animar sem reescrever.

## Arquitetura
```
src/data/index.ts        + export const gameData: GameData = { config, cardsById, enemiesById }
src/ui/main.ts           monta a tela de combate (substitui a lista de cartas da T01)
src/ui/combat/screen.ts  createCombatScreen(root, gameData, seed): controla o estado e redesenha
src/ui/combat/render.ts  funções que recebem CombatState e devolvem/atualizam elementos DOM
src/ui/format.ts         textos puros: formatIntent, formatStatus, formatEvent, formatFailure
src/ui/theme.css         variáveis de cor e fonte (importado no main.ts)
```
- **Um único dono do estado:** `screen.ts` guarda o `CombatState` atual, chama o motor e redesenha. Ninguém mais muta nada.
- **Redesenho simples:** a cada ação, redesenha a tela inteira a partir do estado. Os elementos de carta e inimigo têm `data-uid`, para a T14 achar o elemento certo e animar.
- **Eventos:** depois de cada ação, passe o `events` para uma função `onEvents(events)` em `screen.ts`. Por enquanto ela só preenche o log. A T14 vai pendurar as animações ali.
- Mova o CSS que está inline no `index.html` para o `theme.css`. Deixe no `index.html` só o SDK e o `<main id="app">`.

## Fazer
1. **Início:** combate com `config.startingDeck`, `playerHp = config.player.maxHp`, inimigos `["esqueleto", "rato_gigante"]`, seed vinda de `?seed=123` na URL ou `Date.now()` se não houver. Mostre a seed no canto (ajuda a reproduzir bugs).
2. **Jogador:** HP `hp/maxHp` com barra, bloqueio, energia `energy/energyPerTurn`, status ativos com valor, contadores de compra e descarte.
3. **Inimigos:** nome, barra de HP, bloqueio, status e a **intenção** em destaque acima do inimigo, com ícone de texto simples (⚔ Atacar 6, 🛡 Bloquear 5, ↑ Fortalecer, ☠ Veneno 2). O ataque mostra o dano já com Força e Fraqueza do inimigo: para isso, **exporte do motor** uma função pura `previewEnemyAttack(state, enemyIndex, data)`, com teste. A UI não calcula dano.
4. **Mira:** clique num inimigo vivo seleciona o alvo (borda destacada). Por padrão, o alvo é o primeiro inimigo vivo, e ele troca sozinho quando o alvo morre. Inimigo morto fica esmaecido e não pode ser clicado.
5. **Mão:** cartas com custo, nome, tipo e descrição. Carta sem energia suficiente fica esmaecida. Clique joga a carta no alvo atual (`target === 'enemy'`) ou sem alvo (`self`, `all_enemies`).
6. **Atalhos:** teclas `1` a `9` jogam a carta naquela posição, `E` termina o turno.
7. **Erros:** falha do motor vira mensagem curta em português por 1,5 s ("Energia insuficiente", "Alvo inválido"). Nunca use `alert()`.
8. **Fim do turno:** botão "Fim do turno" chama `endTurn`. Enquanto o combate não acabou, ele é o único jeito de passar o turno.
9. **Log:** as últimas 8 linhas de eventos em português ("Esqueleto sofreu 6 de dano (2 bloqueados)", "Embaralhou 7 cartas no monte").
10. **Celular:** a tela precisa ser jogável em pé, com 390 px de largura (mão rolando na horizontal se não couber, sem rolagem lateral da página).
11. **Fim do combate:** painel por cima com "Vitória! +N de ouro" ou "Derrota", e botão "Jogar novamente" que reinicia com outra seed.

## Cores provisórias (`theme.css`)
Use variáveis CSS para trocar depois pela paleta oficial. Dungeon: fundo `#17131a`, painel `#241e27`, texto `#efe6d8`, destaque quente `#e0a050`, HP `#c0483f`, bloqueio `#5b8fb9`, veneno `#7fae4e`, queimadura `#e07a3a`. Cantos levemente arredondados, sem sombras pesadas.

## Testes
- `src/ui/format.test.ts`: `formatIntent`, `formatEvent` e `formatFailure` para cada tipo.
- `src/engine/combat.test.ts`: `previewEnemyAttack` com e sem Força e Fraqueza.
- Ajuste pequeno no motor: `startCombat` passa a devolver `{ state, events }`, com os eventos da compra inicial, para o log não começar vazio. Atualize os testes da T02.
- A UI em si não precisa de teste automatizado. Teste à mão até a vitória e até a derrota.

## Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- `npm run dev` permite jogar até vitória e até derrota, sem erro no console.
- `src/ui/` não contém nenhum número de balanceamento nem regra de jogo.
- Descrição do PR com um print da tela de combate (desktop e 390 px) e as seeds usadas para chegar à vitória e à derrota.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` (com a T04 detalhada) atualizados no mesmo PR.

## Fora do escopo
Animações e juice (T14), áudio (T15), recompensa de cartas e mapa (T05), mochila e loja, Three.js.
