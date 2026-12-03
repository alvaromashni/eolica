# eolica

Jogo para a VibeJam: loja medieval de itens mágicos (cidade 3D low poly) + dungeons em deckbuilder (2D, combate por cartas).

- Design: [`docs/GDD.md`](docs/GDD.md)
- Para o Gemini: [`GEMINI.md`](GEMINI.md) → [`TASK_ATUAL.md`](TASK_ATUAL.md)
- Plano: [`ROADMAP.md`](ROADMAP.md) · Histórico: [`LOG.md`](LOG.md)

## Desenvolvimento local

```bash
npm install
npm run dev
```

Outros comandos: `npm run test`, `npm run typecheck`, `npm run build` e `npm run preview`.

A cidade usa o bairro compacto aprovado em [art/concept/world-v2/aprovado.png](art/concept/world-v2/aprovado.png): loja ao norte, ferreiro do outro lado da rua, torre do mago e portão em uma muralha contínua. O cenário e os objetos são geometria procedural; os modelos dos personagens continuam sendo os GLBs existentes.

Prévia: `/?cena=loja&shot=fachada`. Outras vistas: `avenida`, `portao`, `ferreiro`, `torre`, `vitrine`, `planta`, `interior`, `balcao`. A câmera do jogo mantém primeira pessoa a 1,6 m; as vistas de revisão usam enquadramentos próprios.

`node scripts/capture-world-v2.mjs` salva as vistas e `metrics.json` em `art/screens/world-v2/`, verifica o limite de 50 draw calls / 60 mil triângulos (inclusive com nove frascos no estoque), a abertura da porta, troca de itens e colisões. Requer Playwright e Chromium locais; aceita o runtime do Codex como fallback, como o script de captura A02. O servidor de revisão usa porta 4174 e desativa hot reload para permitir outras tarefas no mesmo repositório.

## Deploy (Cloudflare Pages)

1. No painel da Cloudflare, acesse **Workers & Pages → Create → Pages → Connect to Git**.
2. Selecione o repositório `alvaromashni/eolica` e configure:
   - **Framework preset:** `None` (ou `Vite`)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Environment variable:** `NODE_VERSION = 22`
3. Salve e publique. Todo push no `main` atualiza produção e todo PR ganha uma URL de preview.
4. O cache imutável de `/assets/*` e `/models/*` já está configurado em `public/_headers`.

### ID do jogo na VibeJam

O `index.html` carrega o SDK da VibeJam usando a variável `%VITE_VIBEJAM_GAME_ID%`. Para trocar o ID do jogo, edite o arquivo `.env` (ou defina `VITE_VIBEJAM_GAME_ID` nas variáveis de ambiente do Cloudflare Pages):

```env
VITE_VIBEJAM_GAME_ID=vj_15a635860957
```

Veja `.env.example` como referência.
