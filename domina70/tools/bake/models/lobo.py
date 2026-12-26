"""Lobo-cinzento. Variante `domado`: coleira de couro com a cor do império."""
import math

import numpy as np

from beasts import BEAST_ANIMS, beast_pose, quad_rig
from kit import Fur, Model, Sculpt, V, ball_eye, cloth, fur_mat, leather, bronze, mat, rgb, tube

H, L = 0.80, 0.80


def coat(P, base):
    """Dorso escuro, lombo cinza, ventre e pernas claros, como um lobo de verdade."""
    dark, grey, warm, pale = (V(rgb(c)) for c in ("#232122", "#5f5a55", "#7d6a52", "#b3a893"))
    up = np.clip((P[:, 2] - 0.44) / 0.36, 0, 1)[:, None]
    c = pale * (1 - up) + warm * up
    m = np.clip((P[:, 2] - 0.60) / 0.12, 0, 1)[:, None]
    c = c * (1 - m) + grey * m
    s = np.clip((P[:, 2] - 0.72 - 0.05 * np.sin(P[:, 1] * 9)) / 0.07, 0, 1)[:, None] * np.clip((P[:, 1] + 0.50) / 0.2, 0, 1)[:, None]
    c = c * (1 - s * 0.85) + dark * s * 0.85
    leg = np.clip((0.40 - P[:, 2]) / 0.12, 0, 1)[:, None]
    return c * (1 - leg) + (pale * 0.9 + warm * 0.1) * leg


def build(var=""):
    rig = quad_rig(H, L, 0.105, neck=(0.24, 0.20), head=0.27, tail=0.50)
    j = {k: v[1] for k, v in rig.bones.items()}
    s = Sculpt(0.045)
    # Tronco fundo no peito, fino na barriga.
    s.cone(j["chest"] + V([0, 0.02, -0.03]), j["root"] + V([0, 0.02, 0.0]), 0.160, 0.125, flat=(0.80, 1, 1.12), bone="chest")
    s.cone(j["root"] + V([0, 0.02, 0.0]), j["hips"] + V([0, 0, 0.0]), 0.120, 0.135, flat=(0.86, 1, 1), bone="hips")
    s.cone(j["chest"] + V([0, -0.10, -0.03]), j["neck"] + V([0, 0.00, 0.0]), 0.135, 0.115, flat=(0.85, 1, 1.05), bone="chest")
    s.cone(j["neck"] + V([0, 0.02, -0.01]), j["head"] + V([0, 0.06, -0.01]), 0.120, 0.088, bone="neck")
    h = j["head"]
    s.ball(h + V([0, -0.01, 0.005]), (0.082, 0.098, 0.078), bone="head", blend=0.03)
    s.cone(h + V([0, -0.07, -0.020]), h + V([0, -0.180, -0.042]), 0.052, 0.031, bone="head", blend=0.03)
    s.cone(h + V([0, -0.07, -0.058]), h + V([0, -0.155, -0.076]), 0.032, 0.020, bone="jaw", blend=0.012)
    s.ball(h + V([0, -0.045, 0.050]), (0.055, 0.05, 0.03), bone="head", blend=0.02)
    m = s.mark
    s.cone(h + V([0.047, 0.030, 0.050]), h + V([0.066, 0.040, 0.165]), 0.042, 0.007, flat=(1, 0.55, 1), bone="earL", blend=0.014)
    a, b, c = j["farmL"], j["flowL"], j["footL"]
    s.cone(a + V([-0.02, 0.02, 0.04]), b, 0.080, 0.046, flat=(0.75, 1.1, 1), bone="farmL")
    s.cone(b, c, 0.040, 0.026, bone="flowL", blend=0.02)
    s.cone(c, c * V([1, 1, 0]) + V([0, -0.045, 0.026]), 0.026, 0.030, bone="footL", blend=0.015)
    a, b, c = j["hthiL"], j["hshiL"], j["hfooL"]
    s.cone(a + V([-0.02, 0, 0.0]), b, 0.105, 0.052, flat=(0.68, 1.15, 1), bone="hthiL")
    s.cone(b, c, 0.046, 0.026, bone="hshiL", blend=0.02)
    s.cone(c, V([c[0], c[1] - 0.05, 0.028]), 0.025, 0.024, bone="hfooL", blend=0.015)
    s.cone(V([c[0], c[1] - 0.05, 0.028]), V([c[0], c[1] - 0.10, 0.026]), 0.024, 0.029, bone="hfooL", blend=0.015)
    s.mirror(m)
    t1, t2, t3 = j["tail1"], j["tail2"], j["tail3"]
    s.path([t1, t2], [0.036, 0.055], bone="tail1", blend=0.03)
    s.path([t2, t3], [0.055, 0.050], bone="tail2", blend=0.03)
    s.path([t3, t3 + V([0, 0.09, -0.13])], [0.050, 0.012], bone="tail3", blend=0.03)
    body = s.mesh("lobo", mat("couro-do-lobo", rough=0.8, vcol=True), 0.012)
    fm = fur_mat()

    def length(P):
        n = np.full(len(P), 0.052)
        n[P[:, 2] < 0.36] = 0.018
        n[P[:, 1] < j["head"][1] + 0.05] = 0.020
        n[P[:, 1] < j["head"][1] - 0.09] = 0.008
        ruff = (P[:, 1] < j["chest"][1] + 0.05) & (P[:, 1] > j["head"][1] + 0.05) & (P[:, 2] > 0.42)
        n[ruff] = 0.082
        n[P[:, 1] > j["tail1"][1] + 0.05] = 0.085
        return n

    def where(P):
        return np.where((P[:, 1] < h[1] - 0.17), 0.05, 1.0)
    fur = Fur(body, fm, 15000, length, 0.0042, lie=0.80, flow=(0, 1, -0.35), color=lambda P, c: coat(P, c), where=where)
    face = [
        ball_eye(h + V([0.040, -0.085, 0.022]), 0.0125, "#d8a63a", "head"),
        ball_eye(h + V([-0.040, -0.085, 0.022]), 0.0125, "#d8a63a", "head"),
    ]
    nose = Sculpt(0.006, "#151214", "head").ball(h + V([0, -0.208, -0.030]), (0.019, 0.014, 0.014)).mesh("focinho", mat("focinho", "#151214", 0.25), 0.004)
    parts = [body, fur, nose, *face]
    if var == "domado":
        n = (j["neck"] * 0.45 + j["head"] * 0.55)
        ax = j["head"] - j["neck"]
        ax = ax / np.linalg.norm(ax)
        u = np.cross(ax, V([1.0, 0, 0]))
        ring = [n + (V([1.0, 0, 0]) * math.cos(a) * 0.112 + u * math.sin(a) * 0.124) for a in np.linspace(0, 2 * math.pi, 29)]
        parts.append(tube("coleira", ring, 0.024, cloth("coleira"), bone="neck", cap=False))
        for dz in (-0.022, 0.022):
            parts.append(tube("fio", [p + ax * dz for p in ring], 0.0065, bronze(), bone="neck", cap=False))
    return Model(f"lobo{'-' + var if var else ''}", (1.0, 1.35, 0.85), BEAST_ANIMS, rig, beast_pose(h=H), parts)
