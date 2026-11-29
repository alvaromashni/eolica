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
DUN = {"fundo":"#15121c","painel":"#231d2b","painel_2":"#342a3d","texto":"#efe6d8","texto_suave":"#a99fae","brasa":"#e0a050",
  "dano":"#c8463d","bloqueio":"#6fa3c7","veneno":"#8fbf4a","queimadura":"#e8743a","magia":"#a879d6","cura":"#7fd09a","ouro":"#e0a84a"}
RAR = {"common":"#b9ae9f","uncommon":"#7fb069","rare":"#5f9fd6","legendary":"#e0a84a"}
TYPE = {"attack":"#c8463d","defense":"#6fa3c7","skill":"#a879d6"}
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
"  /* Dungeon, combate e menus (DOM 2D) */"]+[f"  --c-{k.replace('_','-')}: {v};" for k,v in DUN.items()]+[
"","  /* Raridade: cor da borda da carta e do nome do item */"]+[f"  --rarity-{k}: {v};" for k,v in RAR.items()]+[
"","  /* Tipo de carta: cor do rótulo e da arte */"]+[f"  --type-{k}: {v};" for k,v in TYPE.items()]+[
"","  /* Cidade e loja (painéis DOM por cima do 3D) */"]+[f"  --town-{k.replace('_','-')}: {v};" for k,v in town.items()]+[
"","  /* Fontes (Google Fonts, carregadas no index.html) */",
'  --font-display: "Grenze Gotisch", "Palatino Linotype", Georgia, serif;',
'  --font-body: "Alegreya Sans", "Segoe UI", system-ui, sans-serif;',
'  --font-caps: "Alegreya Sans SC", "Alegreya Sans", system-ui, sans-serif;',"}",""]
open(f"{repo}/src/ui/palette.css","w").write("\n".join(css))
