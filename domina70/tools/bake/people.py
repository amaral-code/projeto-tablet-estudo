"""Gente: um corpo só para todas as civilizações, com roupa, postura e armas trocáveis.

    b = Human(1.55)                      corpo de 1,55 célula, já com esqueleto `b.rig` e juntas `b.j`
    b.flesh()                            pele (Part)
    b.shell("tunica", material, 0.012, dentro=fn)   roupa justa que segue o corpo
    b.skirt("saiote", material, ...)     saia, saiote, barra de túnica
    b.cape("capa", material, ...)        capa que balança
    Model(..., anims=PEOPLE_ANIMS, rig=b.rig, pose=person_pose(...), parts=[...])

No repouso os braços caem ao lado do corpo e a arma sai da mão para a frente (-y): com o cotovelo
dobrado ela aponta para cima. Ossos: root, spine, chest, neck, head, arm/elb/hand (L e R),
leg/kne/foot (L e R), cape1, cape2.
"""
from __future__ import annotations

import math

import numpy as np

from kit import Part, Rig, Sculpt, V, ball_eye, keys, mat, mesh_object, rgb, skin_mat


class Human:
    def __init__(self, height=1.55, *, wide=1.0, heavy=1.0, head=1.12, skin="#8a5a3a", arm=1.0):
        """wide: ombros; heavy: volume; head: cabeça um pouco maior para ler de longe."""
        self.H, self.wide, self.heavy, self.hs, self.skin = height, wide, heavy, head, skin
        H, w = height, wide
        b = {
            "root": (None, (0, 0, 0.525)),
            "spine": ("root", (0, 0.004, 0.60)),
            "chest": ("spine", (0, 0.006, 0.70)),
            "neck": ("chest", (0, 0.008, 0.845)),
            "head": ("neck", (0, 0.0, 0.885)),
            "cape1": ("chest", (0, 0.075, 0.82)),
            "cape2": ("cape1", (0, 0.10, 0.55)),
        }
        for k, s in (("L", 1), ("R", -1)):
            b[f"arm{k}"] = ("chest", (s * 0.118 * w, 0.006, 0.805))
            b[f"elb{k}"] = (f"arm{k}", (s * 0.150 * w, 0.014, 0.805 - 0.160 * arm))
            b[f"hand{k}"] = (f"elb{k}", (s * 0.162 * w, -0.004, 0.805 - 0.310 * arm))
            b[f"leg{k}"] = ("root", (s * 0.056, 0, 0.505))
            b[f"kne{k}"] = (f"leg{k}", (s * 0.064, -0.006, 0.285))
            b[f"foot{k}"] = (f"kne{k}", (s * 0.068, 0.012, 0.050))
        self.rig = Rig({n: (p, V(pos, float) * H) for n, (p, pos) in b.items()})
        self.j = {k: v[1] for k, v in self.rig.bones.items()}
        self._body = None
        self.s = self._sculpt()

    def at(self, bone, dx=0.0, dy=0.0, dz=0.0):
        """Ponto perto de uma junta, com desvio em fração da altura."""
        return self.j[bone] + V([dx, dy, dz], float) * self.H

    def _sculpt(self):
        H, f = self.H, self.heavy
        a, r = self.at, lambda v: v * self.H * self.heavy
        s = Sculpt(0.028 * H, self.skin)
        # Tronco: quadril, cintura, caixa do peito, peitorais, costas.
        s.ball(a("root", 0, 0.004, -0.005), (r(0.088), r(0.064), r(0.062)), bone="root")
        s.cone(a("root", 0, 0, 0.02), a("spine", 0, 0, 0.03), r(0.066), r(0.068), flat=(1.12, 0.78, 1), bone="spine")
        s.ball(a("chest", 0, 0.004, 0.035), (r(0.108) * self.wide, r(0.074), r(0.098)), bone="chest")
        s.ball(a("chest", 0.045 * self.wide, -0.044, 0.050), (r(0.052), r(0.028), r(0.040)), bone="chest")
        s.ball(a("chest", -0.045 * self.wide, -0.044, 0.050), (r(0.052), r(0.028), r(0.040)), bone="chest")
        s.cone(a("neck", 0.075, 0.008, -0.032), a("neck", -0.075, 0.008, -0.032), r(0.036), r(0.036), bone="chest")
        s.cone(a("neck", 0, 0.006, -0.03), a("head", 0, 0.004, 0.0), r(0.040), r(0.034), bone="neck")
        k = self.hs * H
        h = self.j["head"]
        s.ball(h + V([0, 0.006, 0.066]) * k, V([0.047, 0.058, 0.056]) * k, bone="head", blend=0.02 * H)
        s.ball(h + V([0, -0.018, 0.028]) * k, V([0.037, 0.038, 0.044]) * k, bone="head", blend=0.02 * H)
        s.cone(h + V([0, -0.050, 0.050]) * k, h + V([0, -0.064, 0.030]) * k, 0.0085 * k, 0.012 * k, bone="head", blend=0.008 * H)
        s.cone(h + V([-0.026, -0.042, 0.062]) * k, h + V([0.026, -0.042, 0.062]) * k, 0.010 * k, 0.010 * k, bone="head", blend=0.012 * H)
        m = s.mark
        s.ball(h + V([0.049, 0.006, 0.040]) * k, V([0.007, 0.014, 0.019]) * k, bone="head", blend=0.006 * H)
        s.ball(a("armL", 0.002, 0, -0.004), (r(0.044), r(0.044), r(0.050)), bone="armL")
        s.cone(a("armL", 0.008, 0, -0.03), a("elbL"), r(0.036), r(0.027), bone="armL")
        s.ball(a("armL", 0.014, -0.012, -0.085), (r(0.030), r(0.032), r(0.048)), bone="armL")
        s.cone(a("elbL"), a("elbL", 0.004, -0.004, -0.06), r(0.028), r(0.031), bone="elbL")
        s.cone(a("elbL", 0.004, -0.004, -0.06), a("handL"), r(0.030), r(0.019), bone="elbL")
        # Punho fechado, um pouco maior que o natural: segura a arma e lê de longe.
        s.ball(a("handL", 0.002, -0.008, -0.022), (r(0.017), r(0.024), r(0.024)), bone="handL", blend=0.010 * H)
        for i in range(4):
            y = -0.030 + i * 0.0125
            s.path([a("handL", 0.014, y, -0.030), a("handL", 0.006, y - 0.001, -0.052), a("handL", -0.012, y, -0.046)], [r(0.0072)] * 3,
                   bone="handL", blend=0.004 * H)
        s.path([a("handL", -0.010, -0.018, -0.012), a("handL", -0.016, -0.034, -0.026), a("handL", -0.004, -0.038, -0.040)], [r(0.0085)] * 3,
               bone="handL", blend=0.006 * H)
        s.cone(a("legL", 0.004, 0, -0.01), a("kneL", 0, 0.002, 0.02), r(0.060), r(0.040), bone="legL")
        s.ball(a("kneL", 0, -0.010, 0.0), (r(0.036), r(0.038), r(0.042)), bone="kneL")
        s.ball(a("kneL", 0.002, 0.020, -0.075), (r(0.036), r(0.040), r(0.072)), bone="kneL")
        s.cone(a("kneL"), a("footL", 0, 0, 0.01), r(0.034), r(0.022), bone="kneL")
        s.cone(a("footL", 0, 0.012, -0.022), a("footL", 0.008, -0.075, -0.032), r(0.024), r(0.019), flat=(1.15, 1, 0.9), bone="footL", blend=0.016 * H)
        s.mirror(m)
        return s

    def flesh(self, res=0.0105):
        if not self._body:
            self._body = self.s.mesh("pele", skin_mat(), res)
        return self._body

    def shell(self, name, material, thick, inside, res=0.0105, folds=None):
        """Roupa justa: o corpo engrossado em `thick`, só onde inside(P) < 0. folds(P)->relevo extra."""
        body = self.s.field
        g = Sculpt(0.02, "#888888", "root")
        lo = np.min([o[1] for o in self.s.ops], axis=0) - thick * 2
        hi = np.max([o[2] for o in self.s.ops], axis=0) + thick * 2

        def fn(P):
            d = body(P) - thick
            if folds is not None:
                d = d - folds(P)
            return np.maximum(d, inside(P))
        g._add(fn, lo, hi, None, None, 0, False)
        return g.mesh(name, material, res).like(self.flesh())

    def skirt(self, name, material, top=0.585, bottom=0.31, r_top=0.088, r_bottom=0.125, *, flat=0.80, pleats=0, depth=0.006,
              gap=0.0, front=0.0, follow=0.75, flare=1.0, seg=96, rows=16, thick=0.010, wave=0.0):
        """Saia em volta das pernas. Medidas em fração da altura.

        pleats: número de pregas; gap: abertura na frente em graus; front: quanto a frente desce mais;
        follow: quanto acompanha as pernas; flare: curva da barra (1 reta, 2 abre só embaixo).
        """
        H = self.H
        ang0 = math.radians(gap / 2)
        A = np.linspace(-math.pi / 2 + ang0, 1.5 * math.pi - ang0, seg + (1 if gap else 0), endpoint=bool(gap))
        n = len(A)
        vs = []
        for layer in (0, 1):
            for i in range(rows + 1):
                t = i / rows
                for q in A:
                    fr = max(0.0, -math.sin(q)) ** 3
                    z = top + (bottom - front * fr - top) * t
                    r = r_top + (r_bottom - r_top) * t ** flare
                    if pleats:
                        r += depth * (0.25 + 0.75 * t) * (abs(((q * pleats / (2 * math.pi)) % 1) * 2 - 1) * 2 - 1)
                    if wave:
                        r += wave * t * t * math.sin(q * 5 + 1.3)
                    r -= layer * thick
                    vs.append((r * math.cos(q), r * flat * math.sin(q) + 0.004, z))
        fs = []
        m = n if not gap else n - 1
        size = (rows + 1) * n
        for i in range(rows):
            for k in range(m):
                a, b, c, d = i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k
                fs += [(a, d, c, b), (a + size, b + size, c + size, d + size)]
        for k in range(m):
            a, b = rows * n + k, rows * n + (k + 1) % n
            fs.append((a, a + size, b + size, b))
        v = V(vs) * H
        o = mesh_object(name, v, fs, material)
        t = np.clip((top * H - v[:, 2]) / max(1e-6, (top - 0.29) * H), 0, 1) ** 1.2 * follow
        side = 1 / (1 + np.exp(-v[:, 0] / (0.022 * H)))
        W = np.c_[1 - t, t * side, t * (1 - side)]
        return Part(o, v, W, ["root", "legL", "legR"])

    def cape(self, name, material, *, top=0.835, bottom=0.18, w_top=0.115, w_bottom=0.20, out=0.095, folds=5, depth=0.014, thick=0.010):
        """Capa presa nos ombros. Balança com os ossos cape1 e cape2."""
        H, nx, nz = self.H, 40, 26
        vs = []
        for layer in (0, 1):
            for i in range(nz + 1):
                t = i / nz
                for k in range(nx + 1):
                    u = k / nx * 2 - 1
                    w = w_top + (w_bottom - w_top) * t ** 0.8
                    y = 0.045 + (out - 0.045) * min(1, t * 2.2) + 0.03 * t
                    # Nos ombros a capa abraça o corpo; embaixo abre em dobras.
                    y -= (u * u) * 0.055 * (1 - t) ** 2
                    y += depth * t ** 0.7 * math.cos(u * math.pi * folds * 0.5 + 0.4) + layer * thick
                    vs.append((u * w, y, top - 0.02 * u * u * (1 - t) + (bottom - top) * t))
        n, size = nx + 1, (nx + 1) * (nz + 1)
        fs = []
        for i in range(nz):
            for k in range(nx):
                a, b, c, d = i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k
                fs += [(a, b, c, d), (a + size, d + size, c + size, b + size)]
        for i in range(nz):
            for a in (i * n, i * n + nx):
                fs.append((a, a + n, a + n + size, a + size))
        for k in range(nx):
            a = nz * n + k
            fs.append((a, a + 1, a + 1 + size, a + size))
        v = V(vs) * H
        o = mesh_object(name, v, fs, material)
        z = v[:, 2] / H
        a = np.clip((top - z) / 0.22, 0, 1)
        b = np.clip((0.58 - z) / 0.30, 0, 1)
        return Part(o, v, np.c_[1 - a, a * (1 - b), a * b], ["chest", "cape1", "cape2"])

    def eyes(self, iris="#2e1a10"):
        k, h = self.hs * self.H, self.j["head"]
        return [ball_eye(h + V([s * 0.0185, -0.050, 0.048]) * k, 0.0068 * k, iris) for s in (1, -1)]

    def grip(self, side="R"):
        """Centro do punho: por onde passa o cabo da arma."""
        return self.at(f"hand{side}", 0.0, -0.012, -0.036)


PEOPLE_ANIMS = {"idle": (1, 1), "walk": (8, 12), "attack": (6, 14)}


def walk(t, *, stride=32, arms=26, lean=6, hold_r=0.45, hold_l=0.6, twist=7):
    """Passo firme. hold_r / hold_l: quanto cada braço balança (arma e escudo balançam menos)."""
    w = 2 * math.pi * t
    s, c = math.sin(w), math.cos(w)
    p = {
        "root": (0, 0, -twist * 0.5 * s),
        "spine": (lean * 0.5, 0, 0),
        "chest": (lean * 0.5, 0, twist * 1.4 * s),
        "head": (-lean * 0.6 - 11, 0, -twist * 0.9 * s),
        "legL": (-stride * s - 4, 0, 0),
        "legR": (stride * s - 4, 0, 0),
        "kneL": (8 + 46 * max(0, c) * (1 - 0.3 * s), 0, 0),
        "kneR": (8 + 46 * max(0, -c) * (1 + 0.3 * s), 0, 0),
        "footL": (-6 + 10 * s, 0, 0),
        "footR": (-6 - 10 * s, 0, 0),
        "armL": (arms * hold_l * s, 0, 0),
        "armR": (-arms * hold_r * s, 0, 0),
        "cape1": (-14 - 5 * abs(c), 0, 0),
        "cape2": (-10 + 8 * math.sin(2 * w), 0, 3 * s),
    }
    return p, (0, 0, 0.018 * abs(c) - 0.012)


def add_pose(a, b):
    return {n: tuple(x + y for x, y in zip(a.get(n, (0, 0, 0)), b.get(n, (0, 0, 0)))) for n in {**a, **b}}


# Jeito de segurar as coisas, somado a qualquer animação.
# Vista de cima, a arma só aparece se sair para o lado: por isso o braço abre e o punho gira para fora.
HOLD_BLADE = {"armR": (-14, 24, 0), "elbR": (-52, 0, 0), "handR": (6, 0, -46)}
HOLD_SPEAR = {"armR": (-20, 20, 0), "elbR": (-70, 0, 0), "handR": (-8, 0, -14)}
HOLD_SHIELD = {"armL": (-20, -16, 0), "elbL": (-58, 0, -6)}
HOLD_BOW = {"armL": (-30, 10, 0), "elbL": (-40, 0, 0)}
STANCE = {"legL": (-10, 0, 0), "kneL": (12, 0, 0), "legR": (9, 0, 0), "kneR": (6, 0, 0), "footL": (-2, 0, 0), "footR": (-15, 0, 0),
          "chest": (3, 0, 8), "root": (2, 0, -6), "head": (-13, 0, -3), "cape1": (-5, 0, 0)}


def slash(t):
    """Golpe de cima para baixo, com o corpo inteiro."""
    a = {"root": (-4, 0, -10), "chest": (-12, 0, -30), "armR": (-128, -20, 0), "elbR": (-30, 0, 0), "legR": (14, 0, 0), "legL": (-16, 0, 0)}
    b = {"root": (6, 0, 12), "chest": (22, 0, 34), "armR": (-34, 24, 0), "elbR": (44, 0, 0), "legL": (-34, 0, 0), "kneL": (30, 0, 0),
         "legR": (30, 0, 0), "armL": (30, 10, 0), "head": (-14, 0, -20), "cape1": (-26, 0, 0)}
    y = np.interp(t, [0, 0.3, 0.5, 0.7, 1], [0, 0.05, -0.10, -0.10, 0])
    return keys([(0, {}), (0.30, a), (0.50, b), (0.66, b), (1, {})], t), (0, float(y), float(-0.03 * np.interp(t, [0, 0.4, 0.55, 1], [0, 0, 1, 0])))


def thrust(t):
    """Estocada de lança."""
    a = {"root": (0, 0, -14), "chest": (-4, 0, -26), "armR": (36, -8, 0), "elbR": (-34, 0, 0), "handR": (-64, 0, 0), "legR": (12, 0, 0)}
    b = {"root": (6, 0, 14), "chest": (16, 0, 30), "armR": (-62, 0, 0), "elbR": (56, 0, 0), "handR": (-84, 0, 0), "legL": (-36, 0, 0),
         "kneL": (34, 0, 0), "legR": (32, 0, 0), "head": (-12, 0, -20), "cape1": (-24, 0, 0)}
    y = np.interp(t, [0, 0.3, 0.5, 0.7, 1], [0, 0.05, -0.12, -0.12, 0])
    return keys([(0, {}), (0.30, a), (0.50, b), (0.66, b), (1, {})], t), (0, float(y), float(-0.03 * np.interp(t, [0, 0.4, 0.55, 1], [0, 0, 1, 0])))


def person_pose(hold=None, attack=slash, stance=STANCE, **walk_kw):
    """hold: soma de HOLD_*; attack: slash, thrust ou função própria (t) -> (pose, deslocamento)."""
    hold = hold or {}

    def pose(anim, t):
        if anim == "walk":
            p, mv = walk(t, **walk_kw)
        elif anim == "attack":
            q, mv = attack(t)
            p = add_pose(stance, q)
        else:
            p, mv = stance, (0, 0, 0)
        return add_pose(p, hold), mv
    return pose


def holds(*items):
    out = {}
    for i in items:
        out = add_pose(out, i)
    return out
