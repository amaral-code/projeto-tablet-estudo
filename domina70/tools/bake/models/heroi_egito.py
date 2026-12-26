"""O nosso herói: comandante do vale do Nilo. Pano de cabeça listrado, gola larga de contas,
saiote de linho pregueado, capa e escudo na cor do império, khopesh de bronze."""
import math

import numpy as np

from kit import Model, Sculpt, V, bronze, cloth, gold, leather, mat, painted, plate, rgb, tube, wood
from people import HOLD_BLADE, HOLD_SHIELD, PEOPLE_ANIMS, Human, holds, person_pose, slash

H = 1.55


def khopesh(b, mt, grip):
    """Espada em foice: cabo, trecho reto e lâmina curva. Sai da mão para a frente (-y)."""
    c = b.grip("R")
    outline = []
    # Perfil no plano (comprimento, largura): borda de fora e depois a de dentro.
    L = 0.62
    for t in np.linspace(0, 1, 22):
        x = 0.05 + L * t
        bend = 0.0 if t < 0.36 else 0.115 * math.sin((t - 0.36) / 0.64 * math.pi * 0.92)
        outline.append((x, -bend - 0.020 - (0.022 * math.sin((t - 0.36) / 0.64 * math.pi) if t > 0.36 else 0)))
    for t in np.linspace(1, 0, 22):
        x = 0.05 + L * t
        bend = 0.0 if t < 0.36 else 0.115 * math.sin((t - 0.36) / 0.64 * math.pi * 0.92)
        outline.append((x, -bend + 0.014))
    p = plate("khopesh", outline, 0.022, mt, bevel=0.008, bone="handR")
    # plano xz -> comprimento para -y, largura em z
    p.moved(rot=(0, 0, -90)).moved(center=c)
    return [p, tube("cabo", [c + V([0, 0.075, 0]), c + V([0, -0.07, 0])], 0.019, grip, bone="handR"),
            tube("pomo", [c + V([0, 0.072, 0]), c + V([0, 0.100, 0])], [0.024, 0.030], mt, bone="handR")]


def shield(b, face, rim):
    """Escudo de couro cru, topo arredondado, preso no antebraço esquerdo."""
    pts = [(0.17 * math.cos(a), 0.16 + 0.17 * math.sin(a)) for a in np.linspace(0, math.pi, 18)] + [(-0.18, -0.24), (0.18, -0.24)]
    c = b.at("handL", 0.045, -0.02, 0.05)
    kw = dict(rot=(0, 0, 90), center=c)
    out = [plate("escudo", pts, 0.026, face, bevel=0.010, bone="elbL", **kw)]
    edge = [V([0, p[0], p[1]]) + c for p in pts]
    out.append(tube("aro", edge + [edge[0]], 0.015, rim, bone="elbL", cap=False))
    boss = Sculpt(0.004, bone="elbL").ball(c + V([0.012, 0, 0.05]), (0.030, 0.050, 0.050)).mesh("umbo", rim, 0.008)
    out.append(boss)
    return out


def build(var=""):
    b = Human(H, wide=1.06, heavy=1.04, skin="#7b4a2c")
    k = b.hs * H
    hd = b.j["head"]
    br, gd, lt = bronze(), gold(), leather()
    linen = mat("linho", "#d8cdb4", 0.85, spots=0.10, spot_scale=18, bump=0.3, bump_scale=120, sheen=0.2)
    red = cloth("pano")
    parts = [b.flesh(), *b.eyes()]

    # Pano de cabeça na cor do império, com listras douradas em relevo e as duas abas na frente.
    s = Sculpt(0.018, bone="head")
    s.ball(hd + V([0, 0.012, 0.072]) * k, V([0.060, 0.070, 0.062]) * k)
    s.cone(hd + V([0, 0.058, 0.055]) * k, hd + V([0, 0.075, -0.045]) * k, 0.046 * k, 0.034 * k, flat=(1.35, 0.8, 1), bone="head")
    m = s.mark
    s.cone(hd + V([0.052, 0.018, 0.060]) * k, hd + V([0.072, 0.004, -0.050]) * k, 0.028 * k, 0.025 * k, flat=(0.8, 1, 1), bone="head")
    s.cone(hd + V([0.068, -0.012, -0.040]) * k, hd + V([0.056, -0.050, -0.110]) * k, 0.023 * k, 0.019 * k, flat=(1.1, 0.6, 1), bone="chest")
    s.mirror(m)
    s.ball(hd + V([0, -0.062, 0.030]) * k, V([0.040, 0.050, 0.046]) * k, cut=True, blend=0.012)
    s.carve(lambda P, d: d - 0.0035 * np.sin((P[:, 2] - hd[2] + 0.35 * np.abs(P[:, 0])) * 95))
    parts.append(s.mesh("pano", red, 0.0085))
    band = [hd + V([0.058 * math.cos(a), 0.010 - 0.066 * math.sin(a), 0.070]) * k for a in np.linspace(0.12, math.pi - 0.12, 20)]
    parts.append(tube("testeira", band, 0.0085, gd, bone="head"))

    # Gola larga de contas: anéis de ouro, turquesa e lápis sobre os ombros.
    turq = mat("turquesa", "#2f8f8a", 0.35, spots=0.2)
    lapis = mat("lapis", "#27407f", 0.35, spots=0.25)
    neck = b.at("neck", 0, 0.006, -0.035)
    for i, (m_, r) in enumerate([(gd, 0.066), (turq, 0.084), (gd, 0.101), (lapis, 0.118), (gd, 0.134)]):
        ring = [neck + V([r * 1.10 * math.cos(a), r * 0.80 * math.sin(a) - 0.010, -0.010 * i - 0.030 * (r / 0.134) ** 2 * (0.4 + abs(math.cos(a)))]) * H
                for a in np.linspace(0, 2 * math.pi, 37)]
        parts.append(tube(f"gola{i}", ring, 0.0145, m_, bone="chest", cap=False))

    # Saiote de linho pregueado, avental e faixa na cor do império, cinto de couro com fivela.
    parts.append(b.skirt("saiote", linen, 0.585, 0.315, 0.090, 0.132, pleats=34, depth=0.0055, front=0.02))
    parts.append(b.skirt("faixa", red, 0.590, 0.470, 0.098, 0.121, pleats=0, wave=0.004, follow=0.5))
    ap = b.skirt("avental", red, 0.585, 0.300, 0.104, 0.142, gap=304, pleats=0, front=0.0, rows=14, seg=14)
    parts.append(ap)
    belt = [b.at("root", 0.098 * math.cos(a), 0.080 * math.sin(a) + 0.004, 0.058) for a in np.linspace(0, 2 * math.pi, 37)]
    parts.append(tube("cinto", belt, 0.019, lt, bone="root", cap=False))
    parts.append(Sculpt(0.002, bone="root").ball(b.at("root", 0, -0.080, 0.056), (0.034, 0.014, 0.030)).mesh("fivela", gd, 0.006))

    # Correia cruzada, braceletes, tornozeleiras e sandálias.
    strap = [b.at("chest", 0.105, 0.02, 0.085), b.at("chest", 0.060, -0.074, 0.060), b.at("spine", 0.0, -0.066, 0.05), b.at("spine", -0.066, -0.040, 0.0)]
    parts.append(tube("correia", strap, 0.014, lt, bone="chest"))
    for sd in ("L", "R"):
        sg = 1 if sd == "L" else -1
        for bone, dz, r in ((f"arm{sd}", -0.105, 0.040), (f"elb{sd}", -0.125, 0.027)):
            c = b.at(bone, 0.013 * sg if bone[0] == "a" else 0.008 * sg, 0.002, dz)
            ring = [c + V([r * math.cos(a), r * math.sin(a), 0]) * H for a in np.linspace(0, 2 * math.pi, 21)]
            for o in (0.012, -0.012):
                parts.append(tube("bracelete", [q + V([0, 0, o]) for q in ring], 0.011, gd, bone=bone, cap=False))
        sole = Sculpt(0.004, bone=f"foot{sd}").cone(b.at(f"foot{sd}", 0, 0.016, -0.044), b.at(f"foot{sd}", 0.008 * sg, -0.080, -0.046), 0.040, 0.034, flat=(1, 1, 0.34))
        parts.append(sole.mesh("sola", lt, 0.008))
        a = b.at(f"foot{sd}", 0, 0.0, 0.0)
        parts.append(tube("tira", [a + V([0.034 * math.cos(q), 0.034 * math.sin(q), 0.012]) for q in np.linspace(0, 2 * math.pi, 15)], 0.008, lt, bone=f"kne{sd}", cap=False))

    parts.append(b.cape("capa", red, bottom=0.20, w_top=0.100, w_bottom=0.165))
    parts += khopesh(b, br, lt)
    parts += shield(b, painted("couro-pintado", 0.55), br)
    return Model("heroi-egito", (1.0, 1.55, 0.55), PEOPLE_ANIMS, b.rig, person_pose(holds(HOLD_BLADE, HOLD_SHIELD), slash), parts)
