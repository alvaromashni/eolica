# Instruções para o Gemini

Você é o desenvolvedor deste jogo para a VibeJam. O Alvinho é o PM: ele revisa, faz o merge e balanceia. A direção de arte e o planejamento são feitos com o Claude.

Leia antes de qualquer coisa:
1. `docs/GDD.md`: o que é o jogo. É a fonte da verdade.
2. `TASK_ATUAL.md`: a tarefa que você deve fazer agora.
3. `ROADMAP.md`: a ordem de todas as tarefas.
4. `LOG.md`: o que já foi feito e decidido.
5. `docs/ARTE.md`: direção de arte (paleta, fontes, cartas, câmera, luz, juice). Cores só pelas variáveis de `src/ui/palette.css` e `src/ui/palette.ts`, nunca hex solto. Esses dois arquivos são gerados por `art/gen_palette.py`: não edite à mão.

## Fluxo de trabalho (uma tarefa = um PR)

1. Atualize o `main` (`git checkout main && git pull`).
2. Confira se ainda existe PR de task aberto (`gh pr list --state open`). Se existir, **pare e avise o Alvinho**: a tarefa anterior ainda não foi mergeada. Se não existir, leia o `TASK_ATUAL.md` e comece.
3. Crie uma branch `task/<NN>-<slug>`, por exemplo `task/02-motor-combate`.
4. Implemente **só** o escopo da tarefa. Se achar algo fora do escopo, anote em "Ideias e pendências" no `LOG.md` em vez de fazer.
5. Rode `npm run test` e `npm run build`. Os dois precisam passar.
6. **No mesmo PR**, atualize:
   - `LOG.md`: adicione uma entrada no topo (modelo abaixo).
   - `TASK_ATUAL.md`: troque pelo conteúdo da próxima tarefa do `ROADMAP.md`, detalhada no mesmo formato, com o status "Começa depois do merge do PR da Txx".
   - `ROADMAP.md`: marque a tarefa como `[x]`.
7. Abra o PR para o `main` com `gh pr create`. Título: `Txx: <nome da tarefa>`. Na descrição: o que foi feito, como testar e o que ficou de fora.
8. **Não faça merge.** Espere o Alvinho revisar e mergear antes de começar a próxima tarefa.

Se a tarefa precisar de algo que só o Alvinho pode fazer (conta no Cloudflare, ID do jogo na VibeJam, uma decisão de design), escreva isso no topo da descrição do PR em **"Precisa do Alvinho:"** e no `LOG.md`.

### Modelo de entrada do LOG.md

```md
## Txx — <nome> · AAAA-MM-DD · PR #<número>
**Feito:** o que foi implementado, em 2 a 4 linhas.
**Decisões:** escolhas técnicas que não estavam no GDD.
**Testes:** quantos testes, o que cobrem.
**Pendências:** o que ficou para depois ou precisa do Alvinho.
```

## Regras do código

- **TypeScript estrito**, Vite, Vitest. Sem framework de UI (nada de React/Vue). DOM e CSS para cartas e menus. Three.js só para a cidade e a loja 3D.
- **Três camadas, sem misturar:**
  - `src/engine/`: lógica pura. Não importa DOM nem Three.js. Toda função testável. Toda aleatoriedade passa pelo RNG com seed (`src/engine/rng.ts`).
  - `src/data/`: JSON. **Nenhum número de balanceamento no código.** Dano, HP, preços, multiplicadores: tudo vem do JSON.
  - `src/ui/`: renderização e input. Lê o estado do motor e chama ações dele. Não contém regra de jogo.
- O motor expõe estado imutável ou facilmente serializável, para o save em `localStorage`.
- Testes do motor em `src/engine/**/*.test.ts`. Cada regra nova do GDD ganha pelo menos um teste.
- Nomes de código em inglês, textos do jogo em português.
- Proibido pelas regras da jam: login, anúncios, compras, coleta de dados, analytics, assets ou marcas de terceiros sem licença.
- **Sem assets prontos.** Modelos 3D vêm do Blender do Alvinho (`public/models/*.glb`). Até eles chegarem, use primitivas (caixas, cilindros) como placeholder.
- Qualquer lib ou recurso de terceiros entra no `CREDITS.md`.
- O `index.html` sempre mantém o SDK da VibeJam no `<head>`.
