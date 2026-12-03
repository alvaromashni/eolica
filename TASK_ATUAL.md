# Task atual: T16 — Funcionários (idle: Balconista e Aprendiz) [Cortável]

**Status:** começa depois do merge do PR da T15 e **só se o Alvinho confirmar que não vai cortar**.
**Branch:** `task/16-funcionarios`
**Referência:** `GEMINI.md` (fluxo, regras e divisão do trabalho), `ROADMAP.md`, `docs/GDD.md`, `LOG.md` (T15).

## Contexto
No `ROADMAP.md`, a T16 é a última tarefa da Fase 4 e está explicitamente marcada como **cortável** se o tempo da jam apertar. O objetivo é permitir contratar dois funcionários na cidade que automatizam tarefas leves entre runs sem substituir a diversão principal do combate e da loja:
- **Balconista:** vende automaticamente itens comuns/incomuns parados no estoque ao fim de cada run (por um percentual configurável do `baseValue`, abaixo do teto manual da loja, para que vender na mão continue valendo mais).
- **Aprendiz:** coleta recursos/ouro passivo ou reabastece/organiza vitrine automaticamente ao abrir a loja.

## 1. Dados (`src/data/city.json` ou `src/data/staff.json`)
- Definir custos de contratação, níveis/efeitos e multiplicadores de venda automática inteiramente em JSON (nenhum número no TypeScript).
- Validar no carregador (`src/data/index.ts` e `src/data/index.test.ts`).

## 2. Motor puro (`src/engine/staff.ts` + integração em `profile.ts` / `city.ts` / `save.ts`)
- Campo opcional `hiredStaff?: string[]` em `ProfileState` (100% compatível com saves v2 existentes sem migração).
- Comandos puros: `hireStaff(profile, city, staffId, data)` e `applyStaffBetweenRuns(profile, data)` (determinístico, sem `Date.now()`).

## 3. UI wireframe (`src/ui/city/screen.ts`)
- Seção de contratação em Melhorias (`[data-role="staff-list"]`, `[data-staff-id]`, `[data-action="hire-staff"]`) e linha no resumo da cidade mostrando o que os funcionários renderam.

## 4. Testes
- `src/engine/staff.test.ts`: contratação (ouro insuficiente, já contratado), venda automática respeitando multiplicador do JSON, compatibilidade com saves v2 antigos e determinismo.

## 5. Pronto quando
- `npm run test`, `npm run typecheck` e `npm run build` passam local e no CI.
- Fluxo testado no navegador sem erros no console.
- `LOG.md`, `ROADMAP.md` (T16 `[x]`) e `TASK_ATUAL.md` atualizados.

## 6. Fora do escopo
Modelos 3D dos funcionários, animações e CSS (arte).
