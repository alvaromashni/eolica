# Task atual: T09 — Loop e progressão

**Status:** começa depois do merge do PR da T08.
**Branch:** `task/09-loop-progressao`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md`, `docs/GDD.md` seções 3, 5.1–5.7 e 6, `LOG.md`, `TASK_ATUAL.md` da T08.

## Objetivo
Fechar o loop persistente Cidade → dungeon → mochila → loja → cidade, usando os comandos puros e o save da T08. Implementar a progressão entre dungeons em JSON e completar o conteúdo jogável da Cripta até o chefe, sem acoplar a lógica à futura cidade 3D.

## 1. Loop completo (`src/engine/run.ts`, `src/engine/city.ts`, controladores)
- O Portão inicia uma run apenas para uma dungeon desbloqueada, usando o `ProfileState` atual.
- Uma vitória percorre mapa → recompensa → mochila/loot → aplicar resultado ao perfil → loja → `Encerrar loja` → cidade.
- Uma derrota aplica somente o ouro permitido, perde mochila e cartas temporárias, e volta à cidade sem abrir a loja.
- O resumo de vitória/derrota continua acessível na cidade; não criar botão de “Nova run” que pule o Portão.
- O perfil usado pela nova run deve refletir cartas compradas/removidas, melhorias, ouro, estoque e os desbloqueios feitos antes dela.
- Cada transição deve manter cópias imutáveis e salvar o snapshot no ponto correto; refresh em qualquer etapa deve continuar naquela etapa sem duplicar recompensas, itens ou ouro.
- A UI continua DOM/CSS 2D ou wireframe nos controladores existentes. Não alterar CSS, `palette.ts`, `art/**`, `render.ts` visual existente ou criar a cidade 3D.

## 2. Progressão em dados (`src/data/`)
- Ampliar `dungeons.json` com as dungeons previstas no GDD/roadmap e suas condições de desbloqueio, sempre declaradas em JSON.
- Usar uma definição de progressão em JSON quando a condição não couber em `Dungeon.unlock`; não duplicar custos, requisitos, HP, ouro, drops ou limites no TypeScript.
- Manter a Cripta como primeira dungeon e completar sua tabela de encontros, nós, drops, eventos, fogueira e chefe usando os IDs já validados pelo carregador.
- Adicionar somente cartas, inimigos, itens, eventos e recompensas necessários ao conteúdo da Cripta. Toda referência cruzada inválida deve falhar no carregamento/teste.
- A progressão deve ser determinística com o RNG serializável e compatível com saves da versão atual e migrações conhecidas.

## 3. Testes
- Fixture de loop completo: cidade → Portão → run → vitória → loot → loja → cidade → nova run com o perfil atualizado.
- Fixture de derrota: mochila perdida, ouro correto, estoque/baralho permanentes preservados e retorno à cidade sem loja.
- Testar que uma recompensa, drop, venda ou desbloqueio não é aplicado duas vezes após restaurar o snapshot em cada transição.
- Testar dungeon bloqueada/desbloqueada com suas condições vindas exclusivamente dos JSONs.
- Testar todas as referências novas de cartas, inimigos, itens, eventos, drops e encontros da Cripta.
- Testar determinismo com a mesma seed e round-trip do save em mapa, mochila, loot, loja e combate.
- Testar controladores/UI com ações sem acesso direto ao engine de `localStorage`; a futura cena 3D deverá poder chamar os mesmos comandos.

## 4. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- No preview, o jogador consegue iniciar pela cidade, atravessar o Portão, concluir ou perder a run, vender/equipar, encerrar a loja e voltar à cidade.
- A segunda run começa com o perfil atualizado e uma dungeon só aparece como disponível quando a progressão em JSON permitir.
- Refresh na cidade, mapa, mochila, loot, loja e combate continua do mesmo ponto, sem duplicar estado.
- `LOG.md`, `ROADMAP.md` e `TASK_ATUAL.md` são atualizados no mesmo PR.

## 5. Fora do escopo
Cidade 3D, loja 3D, NPCs, cena, CSS, animação, modelos, áudio, sincronização em nuvem, login, analytics e qualquer save fora do `localStorage`.
