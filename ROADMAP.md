# Roadmap

Uma linha = uma tarefa = um PR. Faça em ordem. Detalhes da tarefa em andamento ficam no `TASK_ATUAL.md`. Referência de design: `docs/GDD.md`.

**Gemini faz a lógica e a estrutura. O visual (CSS, layout, ícones, cena 3D, animações) é da direção de arte (Claude).** Tarefas marcadas com 🎨 são da arte: pule-as. Nas suas, entregue as telas em wireframe (ver `GEMINI.md`).

## Fase 1 — Protótipo jogável e publicado
- [x] **T01 — Scaffold.** Vite + TS estrito + Vitest, pastas engine/data/ui, tipos dos JSON, carregamento dos dados, CI no GitHub Actions rodando test e build.
- [x] **T02 — Motor de combate.** RNG com seed, turnos, energia, compra/descarte, dano, bloqueio, status, intenção dos inimigos, vitória e derrota. Com testes.
- [x] **T03 — UI de combate mínima.** Tela DOM: mão, energia, HP, bloqueio, intenção dos inimigos, botão de fim de turno. Feia é ok.
- [x] **T04 — Deploy + SDK + carregamento.** Cloudflare Pages, SDK da VibeJam no `<head>`, tela de carregamento. **Precisa do Alvinho:** conta Cloudflare e ID do jogo.

## Fase 2 — Loop completo em 2D
- [x] **T05 — Mapa da dungeon.** Geração do mapa de nós (motor + testes) e tela em wireframe. Nós: combate, elite, baú, evento, fogueira, chefe. Recompensa pós-combate: escolher 1 entre 3 cartas.
- [x] **T06 — Mochila e vender/equipar.** Limite de espaços, descarte, morte perde a mochila, conversão item → carta num ponto único do motor.
- [ ] **T07 — Loja (economia + UI em wireframe).** Vitrine, preços, 4 perfis de cliente (Nobre, Aventureiro, Mago, Colecionador), reações ao preço, eventos de demanda. Com testes da regra de preço.
- [ ] **T08 — Cidade (menus em wireframe) e save.** Ferreiro, torre do mago, melhorias da loja, remover carta, save/load em `localStorage`.
- [ ] **T09 — Loop e progressão.** Cidade → dungeon → mochila → loja → cidade, desbloqueio de dungeons, conteúdo completo da Cripta com chefe.

## Fase 3 — Mundo 3D
- [ ] **T10 — Cidade 3D: lógica.** Simulação pura dos NPCs (rotas na avenida, entrar e sair da loja, fila), testável sem Three.js, e a API que a cena vai consumir (`getNpcPositions(t)`, eventos de clique nos prédios → abrir menu).
- [ ] 🎨 **T10a — Cidade 3D: cena.** Three.js, câmera, luz, caminhada procedural. **Arte.**
- [ ] **T11 — Loja 3D: lógica.** Fila de clientes ligada à economia da T07: quem entra, o que olha, a reação ao preço, como eventos.
- [ ] 🎨 **T11a — Loja 3D: cena e balões.** **Arte.**
- [ ] **T12 — Carregamento dos .glb.** Ligar o `preload` da T04 à lista de modelos de `public/models/`. A troca dos placeholders na cena é da arte.

## Fase 4 — Conteúdo, áudio e juice
- [ ] **T13 — Conteúdo completo.** ~25 cartas, 8 inimigos + 3 chefes, 20 itens, Floresta Viva e Covil do Dragão.
- [ ] 🎨 **T14 — Juice.** Tela tremendo, números de dano, partículas de moeda, animação das cartas, transição cidade → dungeon. **Arte.**
- [ ] **T15 — Áudio.** Efeito em toda ação, trilha da cidade e da dungeon, controle de volume.
- [ ] **T16 — Funcionários (idle).** Balconista e aprendiz. **Cortável.**

**Ordem de corte se o tempo apertar:** Covil do Dragão, T16, eventos do mapa, menos NPCs na avenida. **Nunca cortar:** combate e loja.
