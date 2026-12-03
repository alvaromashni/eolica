# A02 — Cena 3D da loja e da avenida (🎨 arte, parte da T11a/T10a)

Tarefa da direção de arte: montar a **cena** em Three.js com os modelos que já estão em `public/models/`. A lógica de movimento, colisão e interação é da T10/T11 (código) e **não** entra aqui. A cena expõe uma API pequena que a lógica vai dirigir depois. Leia `docs/ARTE.md` seções 2.1, 2.2 e 7 antes de começar.

Não mexa em `src/engine/**`, `src/data/**` nem nas telas 2D existentes. Os testes atuais precisam passar sem alteração.

## 1. Dependência
- Adicione `three` (versão fixa, ex. `0.170.0`) e `@types/three` em `package.json`. Importe com tree-shaking (`import { Scene, ... } from 'three'` e `GLTFLoader` de `three/examples/jsm/loaders/GLTFLoader.js`).
- A cena carrega só quando aberta (import dinâmico), para não pesar no carregamento da dungeon.

## 2. Montagem (`src/ui/world/`)
- `layout.ts`: dados da planta em metros (posições e rotações das peças do kit), sem lógica. Loja de **3 × 2 módulos** (6 m de frente × 4 m de fundo, pé-direito 3 m) com:
  - fachada na avenida: `kit_parede_porta` no centro com `loja_porta` (pivô na dobradiça), `kit_parede_janela` dos dois lados, `kit_canto` nas quinas, telhado de duas águas com `kit_telhado_2m` e `kit_telhado_ponta` nas empenas;
  - paredes laterais e do fundo com `kit_parede` e `kit_parede_janela`;
  - piso de tábuas (plano facetado na cor `madeira`) dentro, `kit_calcada` na frente da loja e `kit_chao_rua` formando uma avenida de ~30 m na frente;
  - 2 ou 3 casas vizinhas montadas com o mesmo kit (fachada só, com variação de janela/porta e cor de reboco), para a avenida não ficar vazia.
- Móveis simples feitos em código com caixas facetadas (até sair um .glb próprio): balcão, 3 prateleiras de vitrine com **slots numerados** (posições onde itens aparecem), um baú de estoque, barris e um lampião pendurado.
- `scene.ts`: `createWorldScene(canvas: HTMLCanvasElement): Promise<WorldScene>`.

## 3. Visual (seguir o protótipo aprovado e o ARTE.md 7.2)
- Céu `SCENE.ceu`, `Fog` `SCENE.neblina`, `DirectionalLight` `SCENE.sol` com sombra (PCF soft, mapSize 1024) e `HemisphereLight` céu/`sombra_ambiente`.
- Materiais: `MeshToonMaterial` com `gradientMap` de 3 degraus (`DataTexture`, `NearestFilter`) e o mapa original do .glb (palette.png embutida ou textura do NPC) com `NearestFilter`; `flatShading`.
- Vidros das janelas (célula `lampiao`) com `emissive` quente; à noite/dentro da loja eles brilham.
- Contorno: casca invertida (`BackSide`, cor `--ink` `#1a1220`, espessura ~0,015 m) **só** nos NPCs, itens e móveis pequenos.
- `renderer.toneMapping = ACESFilmic`, exposição ~0,85, `outputColorSpace = SRGB`, pixel ratio limitado a 2.

## 4. API para a lógica (sem decidir nada de jogo)
```ts
interface WorldScene {
  setCamera(pos: {x:number;y:number;z:number}, yaw: number, pitch: number): void;
  spawnNpc(customerId: string): NpcHandle;          // usa customers.json → model
  moveNpc(h: NpcHandle, pos: {x:number;z:number}, heading: number, walking: boolean): void;
  removeNpc(h: NpcHandle): void;
  setShelfItem(slot: number, itemId: string | null): void; // ícone do item (itemArt.ts → CanvasTexture) num suporte na prateleira
  setDoorOpen(open: boolean): void;                  // anima a loja_porta
  pick(): { kind: 'shelf'|'counter'|'door'|'npc'|'chest'; id: string } | null; // o que está no centro da mira (raycast)
  readonly colliders: Array<{ min:[number,number,number]; max:[number,number,number] }>; // caixas para a T10
  resize(w:number,h:number): void;
  dispose(): void;
}
```
- Caminhada do NPC no `update` interno quando `walking` é true: balanço lateral ±4°, pulinho 0,05 m por passo, inclinação leve para a frente.
- Loop de render com `requestAnimationFrame`, pausado quando a aba está oculta.

## 5. Rota de prévia
- `?cena=loja` em `main.ts` abre só a cena com uma câmera de depuração (WASD + mouse com pointer lock, sem colisão) começando na calçada olhando a loja, 2 clientes andando na avenida em loop, 1 entrando na loja, e 5 itens nas prateleiras. Isso é só para a arte conferir; a T10 troca pela câmera de verdade.

## 6. Pronto quando
- `npm test`, `npx tsc --noEmit` e `npm run build` passam; o chunk da cena fica fora do bundle inicial.
- Screenshots (Playwright, 1280×720) em `art/screens/a02/`: fachada vista da avenida, interior a partir da porta, balcão com cliente, e a avenida com as casas vizinhas. Use `?cena=loja&shot=<nome>` para posicionar a câmera de cada screenshot.
- Média de 60 fps num notebook comum: no máximo ~60k triângulos visíveis e ≤ 50 draw calls (mesclar peças estáticas do kit com `BufferGeometryUtils.mergeGeometries` por material).
