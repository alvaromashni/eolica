"""Gera as folhas de modelo 2D (art/sheets/*.svg) que servem de referência no Blender.

Cada folha tem vistas ortográficas (frente, lado e topo) em metros, com grade de 0,5 m,
cores nomeadas da paleta (art/palette.png) e notas de origem e orçamento.
Uso (na raiz do repo): python art/sheets/gen_sheets.py
Para mudar um modelo: edite a entrada em SHEETS e rode de novo.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))

# Mesmas cores de art/gen_palette.py (GRID)
PAL = {
    "reboco": "#e8d9bc", "reboco_sombra": "#b9a27e", "telha": "#cf6a48", "telha_sombra": "#9c4532",
    "madeira": "#8a5a3c", "madeira_escura": "#5a3a2a", "pedra": "#948a7e", "pedra_sombra": "#6b6259",
    "folha": "#a8b86a", "musgo": "#6f8f4e", "musgo_escuro": "#3f5a3a", "terra": "#7a5a40",
    "agua": "#8fb8c8", "pele": "#e4b48c", "pele_sombra": "#b9845f", "cabelo": "#4a3428",
    "tecido_vinho": "#7d2f3f", "tecido_azul": "#3e5c7a", "tecido_verde": "#4f6e3a", "tecido_creme": "#d8c8a0",
    "ouro": "#e0a84a", "lampiao": "#ffd27a", "magia": "#a879d6", "cristal": "#7fd0dc",
    "ferro": "#2e2a33", "ferro_claro": "#5a5560", "osso": "#e6dcc6", "sangue": "#c8463d",
}
INK = "#1a1220"
PX = 80  # pixels por metro na folha


def R(c, x, y, w, h):
    return ("rect", c, x, y, w, h)


def P(c, *pts):
    return ("poly", c, pts)


def E(c, cx, cy, rx, ry):
    return ("ell", c, cx, cy, rx, ry)


def L(c, *pts):  # linha de detalhe (sem preenchimento)
    return ("line", c, pts)


# ---------------------------------------------------------------- kit modular
def timber_front(w=2.0, h=3.0):
    return [
        R("reboco", 0, 0, w, h),
        R("madeira_escura", 0, 0, 0.15, h), R("madeira_escura", w - 0.15, 0, 0.15, h),
        R("madeira_escura", 0, 0, w, 0.15), R("madeira_escura", 0, 1.1, w, 0.15), R("madeira_escura", 0, h - 0.15, w, 0.15),
    ]


def wall_side(h=3.0, t=0.2):
    return [R("reboco_sombra", 0, 0, t, h), R("madeira_escura", 0, 0, t, 0.15), R("madeira_escura", 0, 1.1, t, 0.15), R("madeira_escura", 0, h - 0.15, t, 0.15)]


def wall_top(w=2.0, t=0.2):
    return [R("reboco_sombra", 0, 0, w, t), R("madeira_escura", 0, 0, 0.15, t), R("madeira_escura", w - 0.15, 0, 0.15, t)]


STONES = [(0.1, 0.1, 0.55, 0.4), (0.75, 0.08, 0.5, 0.45), (1.35, 0.12, 0.55, 0.38), (0.12, 0.62, 0.42, 0.5), (0.65, 0.65, 0.6, 0.4),
          (1.35, 0.6, 0.5, 0.5), (0.1, 1.22, 0.6, 0.42), (0.8, 1.15, 0.45, 0.5), (1.35, 1.2, 0.55, 0.45), (0.15, 1.72, 0.5, 0.2),
          (0.75, 1.75, 0.55, 0.18), (1.4, 1.74, 0.45, 0.2)]

SHEETS = [
    {
        "id": "kit_parede", "titulo": "Parede", "grupo": "Kit modular (P1)", "tris": 150,
        "origem": "canto inferior esquerdo da face da frente, no chão",
        "notas": ["2 × 3 m, espessura 0,2 m", "vigas de enxaimel salientes 2 cm", "diagonal só na face da frente"],
        "views": {
            "frente": (2.0, 3.0, timber_front() + [P("madeira_escura", (0.25, 1.25), (0.4, 1.25), (1.85, 2.85), (1.7, 2.85))]),
            "lado": (0.2, 3.0, wall_side()),
            "topo": (2.0, 0.2, wall_top()),
        },
    },
    {
        "id": "kit_parede_janela", "titulo": "Parede com janela", "grupo": "Kit modular (P1)", "tris": 150,
        "origem": "canto inferior esquerdo da face da frente, no chão",
        "notas": ["vão 0,8 × 1,0 m, peitoril a 1,25 m", "vidro em lampiao com emissão 0,3", "cruz de madeira de 6 cm"],
        "views": {
            "frente": (2.0, 3.0, timber_front() + [R("madeira_escura", 0.5, 1.15, 1.0, 1.2), R("lampiao", 0.6, 1.25, 0.8, 1.0),
                                                   R("madeira_escura", 0.97, 1.25, 0.06, 1.0), R("madeira_escura", 0.6, 1.72, 0.8, 0.06)]),
            "lado": (0.2, 3.0, wall_side()),
            "topo": (2.0, 0.2, wall_top()),
        },
    },
    {
        "id": "kit_parede_porta", "titulo": "Parede com porta", "grupo": "Kit modular (P1)", "tris": 150,
        "origem": "canto inferior esquerdo da face da frente, no chão",
        "notas": ["vão 1,0 × 2,2 m", "a porta é objeto separado (loja_porta) com pivô na dobradiça", "sem viga baixa no vão"],
        "views": {
            "frente": (2.0, 3.0, [R("reboco", 0, 0, 2, 3), R("madeira_escura", 0, 0, 0.15, 3), R("madeira_escura", 1.85, 0, 0.15, 3),
                                  R("madeira_escura", 0, 0, 0.5, 0.15), R("madeira_escura", 1.5, 0, 0.5, 0.15), R("madeira_escura", 0, 2.85, 2, 0.15),
                                  R("madeira_escura", 0.4, 0, 1.2, 2.35), R("ferro", 0.5, 0, 1.0, 2.2)]),
            "lado": (0.2, 3.0, wall_side()),
            "topo": (2.0, 0.2, [R("reboco_sombra", 0, 0, 0.5, 0.2), R("reboco_sombra", 1.5, 0, 0.5, 0.2), R("madeira_escura", 0.4, 0, 0.1, 0.2), R("madeira_escura", 1.5, 0, 0.1, 0.2)]),
        },
    },
    {
        "id": "kit_canto", "titulo": "Canto (pilar)", "grupo": "Kit modular (P1)", "tris": 60,
        "origem": "centro da base, no chão",
        "notas": ["pilar de 0,3 × 0,3 × 3 m", "base de pedra de 0,4 m"],
        "views": {
            "frente": (0.4, 3.0, [R("madeira_escura", 0.05, 0.4, 0.3, 2.6), R("pedra", 0, 0, 0.4, 0.4), R("pedra_sombra", 0.28, 0, 0.12, 0.4)]),
            "lado": (0.4, 3.0, [R("madeira_escura", 0.05, 0.4, 0.3, 2.6), R("pedra", 0, 0, 0.4, 0.4), R("pedra_sombra", 0.28, 0, 0.12, 0.4)]),
            "topo": (0.4, 0.4, [R("pedra", 0, 0, 0.4, 0.4), R("madeira_escura", 0.05, 0.05, 0.3, 0.3)]),
        },
    },
    {
        "id": "kit_telhado_2m", "titulo": "Telhado (uma água)", "grupo": "Kit modular (P1)", "tris": 120,
        "origem": "beiral inferior esquerdo, no topo da parede (z = 3 m)",
        "notas": ["2 m de largura, 2,4 m de caimento a 35°", "fileiras de telha em degraus (sem textura)", "beiral avança 0,3 m"],
        "views": {
            "frente": (2.0, 1.4, [R("telha", 0, 0, 2, 1.4)] + [R("telha_sombra", 0, y, 2, 0.06) for y in (0.25, 0.55, 0.85, 1.15)]),
            "lado": (2.3, 1.6, [P("telha", (0, 0), (2.3, 1.45), (2.3, 1.6), (0, 0.15)), P("telha_sombra", (0, 0), (2.3, 1.45), (2.3, 1.5), (0, 0.05))]),
            "topo": (2.0, 2.4, [R("telha", 0, 0, 2, 2.4)] + [R("telha_sombra", 0, y, 2, 0.08) for y in (0.4, 0.8, 1.2, 1.6, 2.0)]),
        },
    },
    {
        "id": "kit_telhado_ponta", "titulo": "Empena (ponta do telhado)", "grupo": "Kit modular (P1)", "tris": 40,
        "origem": "centro da base, no topo da parede (z = 3 m)",
        "notas": ["triângulo de 4 m de base e 1,4 m de altura", "fecha casas de 4 m de fundo (2 módulos)", "viga mestra aparente no topo"],
        "views": {
            "frente": (4.0, 1.5, [P("reboco", (0, 0), (4, 0), (2, 1.4)), R("madeira_escura", 0, 0, 4, 0.12), R("madeira_escura", 1.9, 0, 0.2, 1.4), R("madeira_escura", 1.88, 1.3, 0.24, 0.2)]),
            "lado": (0.2, 1.5, [R("reboco_sombra", 0, 0, 0.2, 1.4), R("madeira_escura", 0, 1.3, 0.2, 0.2)]),
            "topo": (4.0, 0.2, [R("reboco_sombra", 0, 0, 4, 0.2)]),
        },
    },
    {
        "id": "kit_chao_rua", "titulo": "Chão da rua (calçamento)", "grupo": "Kit modular (P1)", "tris": 150,
        "origem": "canto inferior esquerdo, no chão",
        "notas": ["2 × 2 m, pedras facetadas com 3 a 5 lados de cima", "pedras saltam 2 a 5 cm, juntas em terra", "girar 90° entre módulos para não repetir"],
        "views": {
            "topo": (2.0, 2.0, [R("terra", 0, 0, 2, 2)] + [R("pedra" if i % 3 else "pedra_sombra", x, y, w, h) for i, (x, y, w, h) in enumerate(STONES)]),
            "frente": (2.0, 0.3, [R("terra", 0, 0, 2, 0.1)] + [R("pedra", x, 0.1, w, 0.04 + (i % 3) * 0.01) for i, (x, _, w, _) in enumerate(STONES[:3])]),
        },
    },
    {
        "id": "kit_calcada", "titulo": "Calçada (meio-fio)", "grupo": "Kit modular (P1)", "tris": 40,
        "origem": "canto inferior esquerdo, no chão",
        "notas": ["2 × 1 m, 0,15 m de altura", "meio-fio de 0,2 m em pedra_sombra na borda da rua"],
        "views": {
            "topo": (2.0, 1.0, [R("pedra", 0, 0, 2, 1), R("pedra_sombra", 0, 0, 2, 0.2), L("pedra_sombra", (1, 0.2), (1, 1))]),
            "frente": (2.0, 0.3, [R("pedra", 0, 0, 2, 0.15), R("pedra_sombra", 0, 0, 2, 0.05)]),
            "lado": (1.0, 0.3, [R("pedra", 0, 0, 1, 0.15), R("pedra_sombra", 0, 0, 0.2, 0.15)]),
        },
    },
]


# ---------------------------------------------------------------- clientes (corpo + cabeça, sem rig)
def npc(roupa, det, hat):
    """Vistas de frente e lado de um cliente de 1,6 m. Centro em x = 0,5 (folha de 1 m de largura)."""
    cx = 0.5
    front = [
        P(roupa, (cx - 0.3, 0.02), (cx + 0.3, 0.02), (cx + 0.2, 1.07), (cx - 0.2, 1.07)),
        R(det, cx - 0.21, 0.72, 0.42, 0.06),
        R(roupa, cx - 0.33, 0.52, 0.1, 0.5), R(roupa, cx + 0.23, 0.52, 0.1, 0.5),
        R("pele", cx - 0.33, 0.45, 0.09, 0.09), R("pele", cx + 0.24, 0.45, 0.09, 0.09),
        E("pele", cx, 1.27, 0.19, 0.19), E("pele_sombra", cx + 0.07, 1.25, 0.06, 0.12),
        R("ferro", cx - 0.085, 1.27, 0.035, 0.05), R("ferro", cx + 0.05, 1.27, 0.035, 0.05),
    ]
    side = [
        P(roupa, (cx - 0.3, 0.02), (cx + 0.3, 0.02), (cx + 0.2, 1.07), (cx - 0.2, 1.07)),
        R(roupa, cx - 0.06, 0.52, 0.12, 0.5), R("pele", cx - 0.045, 0.45, 0.09, 0.09),
        E("pele", cx, 1.27, 0.19, 0.19), R("pele_sombra", cx + 0.17, 1.22, 0.05, 0.05),
    ]
    extra_f, extra_s = hat(cx)
    return {"frente": (1.0, 2.0, front + extra_f), "lado": (1.0, 2.0, side + extra_s)}


def hat_nobre(cx):
    h = [R("ferro", cx - 0.225, 1.41, 0.45, 0.03), R("ferro", cx - 0.16, 1.44, 0.32, 0.3), R("ouro", cx - 0.16, 1.47, 0.32, 0.05),
         P("ouro", (cx + 0.12, 1.55), (cx + 0.2, 1.55), (cx + 0.32, 1.85), (cx + 0.26, 1.86))]
    return h + [R("ouro", cx - 0.18, 0.95, 0.36, 0.05)], h


def hat_aventureiro(cx):
    f = [P("tecido_verde", (cx - 0.26, 1.18), (cx + 0.26, 1.18), (cx, 1.6)), E("pele", cx, 1.25, 0.15, 0.13)]
    s = [P("tecido_verde", (cx - 0.3, 1.15), (cx + 0.22, 1.15), (cx - 0.04, 1.6)), R("madeira", cx - 0.46, 0.6, 0.18, 0.42), R("madeira_escura", cx - 0.46, 0.85, 0.18, 0.04)]
    return f, s


def hat_mago(cx):
    f = [R("tecido_azul", cx - 0.275, 1.38, 0.55, 0.03), P("tecido_azul", (cx - 0.22, 1.41), (cx + 0.22, 1.41), (cx + 0.08, 2.0)),
         R("madeira", cx + 0.4, 0.0, 0.04, 1.7), P("magia", (cx + 0.42, 1.68), (cx + 0.5, 1.76), (cx + 0.42, 1.84), (cx + 0.34, 1.76))]
    return f, f[:3]


def hat_colecionador(cx):
    h = [R("ferro", cx - 0.2, 1.39, 0.4, 0.03), R("ferro", cx - 0.15, 1.42, 0.3, 0.2)]
    f = h + [E("ouro", cx + 0.07, 1.29, 0.045, 0.045), R("madeira_escura", cx + 0.25, 0.4, 0.3, 0.22)]
    return f, h + [R("madeira_escura", cx - 0.15, 0.4, 0.3, 0.22)]


CLIENTES = [
    ("npc_nobre", "Nobre", "tecido_vinho", "ouro", hat_nobre, "chapéu alto com pena; capa vinho com cinto de ouro"),
    ("npc_aventureiro", "Aventureiro", "tecido_verde", "madeira", hat_aventureiro, "capuz pontudo; mochila nas costas"),
    ("npc_mago", "Mago", "tecido_azul", "magia", hat_mago, "chapéu pontudo torto; cajado com cristal (objeto separado)"),
    ("npc_colecionador", "Colecionador", "tecido_creme", "ferro", hat_colecionador, "cartola baixa, monóculo de ouro, maleta"),
]
for cid, nome, roupa, det, hat, desc in CLIENTES:
    SHEETS.append({
        "id": cid, "titulo": nome, "grupo": "Clientes (P1)", "tris": 400,
        "origem": "pés no chão, centro do corpo (objeto corpo); cabeça com origem na base do pescoço",
        "notas": [desc, "dois objetos no .glb: corpo e cabeca (sem rig)", "braços em objetos à parte (braco_e, braco_d) com pivô no ombro", "altura total 1,6 m (sem chapéu)"],
        "views": npc(roupa, det, hat),
    })

# ---------------------------------------------------------------- SVG
GAP = 0.6  # m entre vistas


def shape_svg(s, ox, oy, H):
    def X(x): return ox + x * PX
    def Y(y): return oy + (H - y) * PX
    kind, c = s[0], s[1]
    fill = PAL.get(c, c)
    st = f'stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"'
    if kind == "rect":
        _, _, x, y, w, h = s
        return f'<rect x="{X(x):.1f}" y="{Y(y + h):.1f}" width="{w * PX:.1f}" height="{h * PX:.1f}" fill="{fill}" {st}/>'
    if kind == "poly":
        pts = " ".join(f"{X(x):.1f},{Y(y):.1f}" for x, y in s[2])
        return f'<polygon points="{pts}" fill="{fill}" {st}/>'
    if kind == "ell":
        _, _, cx, cy, rx, ry = s
        return f'<ellipse cx="{X(cx):.1f}" cy="{Y(cy):.1f}" rx="{rx * PX:.1f}" ry="{ry * PX:.1f}" fill="{fill}" {st}/>'
    if kind == "line":
        pts = " ".join(f"{X(x):.1f},{Y(y):.1f}" for x, y in s[2])
        return f'<polyline points="{pts}" fill="none" stroke="{INK}" stroke-width="2"/>'
    raise ValueError(kind)


def grid(ox, oy, w, h):
    out = []
    step = 0.5
    n = int(round(w / step))
    for i in range(n + 1):
        x = ox + i * step * PX
        out.append(f'<line x1="{x:.1f}" y1="{oy:.1f}" x2="{x:.1f}" y2="{oy + h * PX:.1f}" stroke="#c9b99a" stroke-width="{1.4 if i % 2 == 0 else 0.7}"/>')
    m = int(round(h / step))
    for j in range(m + 1):
        y = oy + h * PX - j * step * PX
        out.append(f'<line x1="{ox:.1f}" y1="{y:.1f}" x2="{ox + w * PX:.1f}" y2="{y:.1f}" stroke="#c9b99a" stroke-width="{1.4 if j % 2 == 0 else 0.7}"/>')
    return out


def sheet_svg(sh):
    global PX
    views = sh["views"]
    PX = min(200, 360 / max(views[v][1] for v in views))  # escala por folha: vista mais alta com ~360 px
    order = [v for v in ("frente", "lado", "topo") if v in views]
    pad = 40
    head = 110
    maxh = max(views[v][1] for v in order)
    colw = [max(views[v][0] * PX, 120) for v in order]
    width_px = sum(colw) + 60 * (len(order) - 1)
    used = sorted({c for v in order for s in views[v][2] for c in [s[1]] if c in PAL})
    legend_h = 40 + 26 * ((len(used) + 3) // 4)
    notes_h = 26 * len(sh["notas"]) + 70
    W = max(int(width_px + 2 * pad), 760)
    Hh = int(head + maxh * PX + 80 + legend_h + notes_h)
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {Hh}" width="{W}" height="{Hh}" font-family="Alegreya Sans, Segoe UI, sans-serif">',
         f'<rect width="{W}" height="{Hh}" fill="#f3e6c8"/>',
         f'<text x="{pad}" y="48" font-size="34" font-weight="800" fill="{INK}">{sh["titulo"]}</text>',
         f'<text x="{pad}" y="78" font-size="17" fill="#5a3a2a">{sh["id"]}.glb · {sh["grupo"]} · até {sh["tris"]} triângulos · grade de 0,5 m · escala {PX:.0f} px/m</text>']
    x = pad
    base = head + maxh * PX
    for v, cw in zip(order, colw):
        w, h, shapes = views[v]
        oy = base - h * PX
        o += grid(x, oy, w, h)
        o += [shape_svg(s, x, oy, h) for s in shapes]
        o.append(f'<text x="{x:.1f}" y="{base + 28:.1f}" font-size="16" font-weight="800" fill="{INK}">{v.upper()}</text>')
        o.append(f'<text x="{x:.1f}" y="{base + 48:.1f}" font-size="14" fill="#5a3a2a">{w:g} × {h:g} m</text>')
        x += cw + 60
    y = base + 84
    o.append(f'<text x="{pad}" y="{y}" font-size="16" font-weight="800" fill="{INK}">CORES (células do art/palette.png)</text>')
    for i, c in enumerate(used):
        cx = pad + (i % 4) * 180
        cy = y + 16 + (i // 4) * 26
        o.append(f'<rect x="{cx}" y="{cy}" width="20" height="18" fill="{PAL[c]}" stroke="{INK}" stroke-width="2"/>')
        o.append(f'<text x="{cx + 28}" y="{cy + 14}" font-size="15" fill="{INK}">{c}</text>')
    y += legend_h + 10
    o.append(f'<text x="{pad}" y="{y}" font-size="16" font-weight="800" fill="{INK}">NOTAS</text>')
    for i, n in enumerate(["Origem: " + sh["origem"]] + sh["notas"]):
        o.append(f'<text x="{pad}" y="{y + 26 + i * 24}" font-size="15" fill="{INK}">• {n}</text>')
    o.append("</svg>")
    return "\n".join(o)


def main():
    index = []
    for sh in SHEETS:
        svg = sheet_svg(sh)
        with open(os.path.join(HERE, f'{sh["id"]}.svg'), "w", encoding="utf-8") as f:
            f.write(svg)
        index.append({"id": sh["id"], "titulo": sh["titulo"], "grupo": sh["grupo"], "tris": sh["tris"], "arquivo": f'art/sheets/{sh["id"]}.svg'})
    with open(os.path.join(HERE, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=2)
    print(f"{len(SHEETS)} folhas geradas")


if __name__ == "__main__":
    main()
