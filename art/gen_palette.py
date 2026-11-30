"""Gera art/palette.png, src/ui/palette.ts e src/ui/palette.css a partir das listas abaixo.
Uso (na raiz do repo): python art/gen_palette.py .   (precisa do Pillow: pip install pillow)
Mudou uma cor? Mude aqui e no docs/ARTE.md e rode de novo."""
import sys
from PIL import Image
repo = sys.argv[1]
GRID = [  # 8 colunas x 4 linhas, ordem de leitura (linha 0 em cima)
 [("reboco","#e8d9bc"),("reboco_sombra","#b9a27e"),("telha","#cf6a48"),("telha_sombra","#9c4532"),("madeira","#8a5a3c"),("madeira_escura","#5a3a2a"),("pedra","#948a7e"),("pedra_sombra","#6b6259")],
 [("folha","#a8b86a"),("musgo","#6f8f4e"),("musgo_escuro","#3f5a3a"),("terra","#7a5a40"),("agua","#8fb8c8"),("pele","#e4b48c"),("pele_sombra","#b9845f"),("cabelo","#4a3428")],
 [("tecido_vinho","#7d2f3f"),("tecido_azul","#3e5c7a"),("tecido_verde","#4f6e3a"),("tecido_creme","#d8c8a0"),("ouro","#e0a84a"),("lampiao","#ffd27a"),("magia","#a879d6"),("cristal","#7fd0dc")],
 [("ferro","#2e2a33"),("ferro_claro","#5a5560"),("osso","#e6dcc6"),("sangue","#c8463d"),("reservado_1","#ff00ff"),("reservado_2","#ff00ff"),("reservado_3","#ff00ff"),("reservado_4","#ff00ff")],
]
CELL=16; COLS=8; ROWS=4
img = Image.new("RGB",(COLS*CELL,ROWS*CELL))
for r,row in enumerate(GRID):
  for c,(n,h) in enumerate(row):
    for y in range(CELL):
      for x in range(CELL):
        img.putpixel((c*CELL+x,r*CELL+y), tuple(int(h[i:i+2],16) for i in (1,3,5)))
img.save(f"{repo}/art/palette.png")
# tabela markdown para o ARTE.md
rows=[]
for r,row in enumerate(GRID):
  for c,(n,h) in enumerate(row):
    u=(c+.5)/COLS; v=1-(r+.5)/ROWS
    rows.append(f"| `{n}` | `{h}` | {c},{r} | {u:.4f}, {v:.4f} |")
if len(sys.argv) > 2: open(sys.argv[2],"w").write("\n".join(rows))
# palette.ts
town = {n:h for row in GRID for n,h in row if not n.startswith("reservado")}
# Dungeon "Cripta em nanquim" (2D ilustrado). Ver docs/ARTE.md seção 2.3.
DUN = {
  "ink":"#1a1220","page":"#0e0b13","paper":"#f3e6c8","paper-d":"#d9c59e","text":"#efe6d8","soft":"#a99fae",
  "stone-far":"#1e2340","stone-mid":"#2b3358","stone-near":"#3a4570","floor":"#454b6e","floor-l":"#5f668e","void":"#11142a",
  "torch":"#ffb347","flame":"#ff7a2a","flame-core":"#ffe08a",
  "bone":"#efe3c8","bone-d":"#c3b393","fur":"#8a6a8f","fur-d":"#654a6b","belly":"#d9b8c4","eye":"#ffd23f",
  "cloak":"#4f8f5a","cloak-d":"#356b42","skin":"#e4b48c","skin-d":"#c08a66","wood":"#8a5a3c","wood-d":"#5a3a2a","wood-l":"#9c6a48","lamp":"#ffd27a","steel":"#e8eef5","rust":"#b8b2a6","helm":"#6f7590",
  "atk":"#d9483b","atk-d":"#9e2c24","def":"#3f8fd0","def-d":"#25619a","skl":"#9a5fd6","skl-d":"#6a3aa3",
  "hp":"#e04a3f","block":"#4aa3e0","poison":"#8fcf3f","burn":"#ff7a2a","weak":"#b89ad9","strength":"#ff9f43","gold":"#f2b43a",
}
RAR = {"common":"#cfc3ad","uncommon":"#7fcf6a","rare":"#5fb0f0","legendary":"#f2b43a"}
SCENE = {"ceu":"#f2d8a8","neblina":"#e9c99a","sol":"#ffd9a0","sombra_ambiente":"#5a4a66","chao_ambiente":"#6f8f4e"}
def hx(h): return "0x"+h[1:]
ts = ["// Gerado por art/gen_palette.py (paleta Âmbar e Musgo, ver docs/ARTE.md). Não edite à mão.",
"// Uso: placeholders e luzes do Three.js. Na DOM, use as variáveis de src/ui/palette.css.","",
"/** Cores do swatch art/palette.png (mesmos nomes das células). */",
"export const TOWN = {"]+[f"  {k}: {hx(v)}," for k,v in town.items()]+["} as const;","",
"/** Cena 3D: fundo, neblina e luzes. */","export const SCENE = {"]+[f"  {k}: {hx(v)}," for k,v in SCENE.items()]+["} as const;",""]
open(f"{repo}/src/ui/palette.ts","w").write("\n".join(ts))
css = ["/* Tokens de cor e fonte do jogo. Gerado por art/gen_palette.py, ver docs/ARTE.md. Não edite à mão.",
"   O theme.css importa este arquivo. Componentes usam só estas variáveis, nunca hex solto. */","",":root {",
"  /* Dungeon, combate e menus: Cripta em nanquim (DOM 2D) */"]+[f"  --{k}: {v};" for k,v in DUN.items()]+[
"","  /* Raridade: losango da carta e nome do item */"]+[f"  --rarity-{k}: {v};" for k,v in RAR.items()]+[
"","  /* Cidade e loja (painéis DOM por cima do 3D) */"]+[f"  --town-{k.replace('_','-')}: {v};" for k,v in town.items()]+[
"","  /* Fontes (Google Fonts, carregadas no index.html) */",
'  --font-display: "Grenze Gotisch", "Palatino Linotype", Georgia, serif;',
'  --font-body: "Alegreya Sans", "Segoe UI", system-ui, sans-serif;',
'  --font-caps: "Alegreya Sans SC", "Alegreya Sans", system-ui, sans-serif;',"}",""]
open(f"{repo}/src/ui/palette.css","w").write("\n".join(css))
