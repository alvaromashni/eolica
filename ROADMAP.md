# Roadmap

Uma linha = uma tarefa = um PR. Faça em ordem. Detalhes da tarefa em andamento ficam no `TASK_ATUAL.md`. Referência de design: `docs/GDD.md`.

## Fase 1 — Protótipo jogável e publicado
- [x] **T01 — Scaffold.** Vite + TS estrito + Vitest, pastas engine/data/ui, tipos dos JSON, carregamento dos dados, CI no GitHub Actions rodando test e build.
- [x] **T02 — Motor de combate.** RNG com seed, turnos, energia, compra/descarte, dano, bloqueio, status, intenção dos inimigos, vitória e derrota. Com testes.
- [x] **T03 — UI de combate mínima.** Tela DOM: mão, energia, HP, bloqueio, intenção dos inimigos, botão de fim de turno. Feia é ok.
- [ ] **T04 — Deploy + SDK + carregamento.** Cloudflare Pages, SDK da VibeJam no `<head>`, tela de carregamento. **Precisa do Alvinho:** conta Cloudflare e ID do jogo.

## Fase 2 — Loop completo em 2D
- [ ] **T05 — Mapa da dungeon.** Geração do mapa de nós (motor + testes) e tela DOM. Nós: combate, elite, baú, evento, fogueira, chefe. Recompensa pós-combate: escolher 1 entre 3 cartas.
- [ ] **T06 — Mochila e vender/equipar.** Limite de espaços, descarte, morte perde a mochila, conversão item → carta num ponto único do motor.
- [ ] **T07 — Loja (economia + UI DOM).** Vitrine, preços, 4 perfis de cliente (Nobre, Aventureiro, Mago, Colecionador), reações ao preço, eventos de demanda. Com testes da regra de preço.
- [ ] **T08 — Cidade (menus DOM) e save.** Ferreiro, torre do mago, melhorias da loja, remover carta, save/load em `localStorage`.
- [ ] **T09 — Loop e progressão.** Cidade → dungeon → mochila → loja → cidade, desbloqueio de dungeons, conteúdo completo da Cripta com chefe.

## Fase 3 — Mundo 3D
- [ ] **T10 — Cidade 3D.** Cena Three.js com placeholders, câmera, clique nos prédios abre os menus, NPCs com caminhada procedural na avenida.
- [ ] **T11 — Loja 3D.** Interior da loja, clientes entram, andam até a vitrine, balão de reação, saem. Liga com a economia da T07.
- [ ] **T12 — Trocar placeholders pelos .glb.** Carregar os modelos do Blender, paleta única, barra de progresso no carregamento.

## Fase 4 — Conteúdo, áudio e juice
- [ ] **T13 — Conteúdo completo.** ~25 cartas, 8 inimigos + 3 chefes, 20 itens, Floresta Viva e Covil do Dragão.
- [ ] **T14 — Juice.** Tela tremendo, números de dano, partículas de moeda, animação das cartas, transição cidade → dungeon.
- [ ] **T15 — Áudio.** Efeito em toda ação, trilha da cidade e da dungeon, controle de volume.
- [ ] **T16 — Funcionários (idle).** Balconista e aprendiz. **Cortável.**

**Ordem de corte se o tempo apertar:** Covil do Dragão, T16, eventos do mapa, menos NPCs na avenida. **Nunca cortar:** combate e loja.
