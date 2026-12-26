"""Quadrúpedes: um corpo paramétrico para todos os animais andarem no mesmo padrão.

Medidas em células para um animal com `h` de altura na cernelha. O bicho olha para -y.
"""
from __future__ import annotations

import math

import numpy as np

from kit import Fur, Model, Rig, Sculpt, V, ball_eye, fur_mat, keys, mat, rgb  # noqa: F401


def quad_rig(h=0.85, length=0.95, width=0.13, neck=(0.30, 0.22), head=0.26, tail=0.5, hind=1.0):
    """h: cernelha; length: ombro até quadril; neck: (avanço, subida) da cabeça a partir do ombro."""
    s, q = -length / 2, length / 2
    z = h * 0.80
    b = {
        "root": (None, (0, 0, z)),
        "hips": ("root", (0, q * 0.80, z * 1.0)),
        "chest": ("root", (0, s * 0.70, z)),
        "neck": ("chest", (0, s * 0.95, z * 1.08)),
        "head": ("neck", (0, s * 0.95 - neck[0], z * 1.08 + neck[1])),
        "jaw": ("head", (0, s * 0.95 - neck[0] - head * 0.1, z * 1.08 + neck[1] - head * 0.14)),
        "tail1": ("hips", (0, q * 1.10, z * 1.06)),
        "tail2": ("tail1", (0, q * 1.10 + tail * 0.40, z * 1.06 - tail * 0.18)),
        "tail3": ("tail2", (0, q * 1.10 + tail * 0.75, z * 1.06 - tail * 0.42)),
    }
    for k, sx in (("L", 1), ("R", -1)):
        b[f"earL"[:3] + k] = ("head", (sx * head * 0.22, s * 0.95 - neck[0] + head * 0.12, z * 1.08 + neck[1] + head * 0.26))
        # Dianteira: ombro, cotovelo, punho. Traseira: quadril, joelho, jarrete.
        b[f"farm{k}"] = ("chest", (sx * width, s * 0.78, h * 0.72))
        b[f"flow{k}"] = (f"farm{k}", (sx * width, s * 0.70, h * 0.42))
        b[f"foot{k}"] = (f"flow{k}", (sx * width, s * 0.74, h * 0.13))
        b[f"hthi{k}"] = ("hips", (sx * width * 1.02, q * 0.80, h * 0.72))
        b[f"hshi{k}"] = (f"hthi{k}", (sx * width, q * 0.62, h * 0.42 * hind))
        b[f"hfoo{k}"] = (f"hshi{k}", (sx * width, q * 1.02, h * 0.22 * hind))
    return Rig(b)


def trot(t, *, stride=30, lift=42, bob=0.02, sway=3, head=4):
    """Trote: patas em diagonal. t de 0 a 1 é um ciclo completo."""
    w = 2 * math.pi * t
    p = {}
    for k, ph in (("L", 0.0), ("R", math.pi)):
        f, b = w + ph, w + ph + math.pi
        p[f"farm{k}"] = (-stride * math.sin(f), 0, 0)
        p[f"flow{k}"] = (-lift * max(0, math.cos(f)) - 4, 0, 0)
        p[f"foot{k}"] = (lift * 1.1 * max(0, math.cos(f)), 0, 0)
        p[f"hthi{k}"] = (-stride * 0.95 * math.sin(b), 0, 0)
        p[f"hshi{k}"] = (lift * 0.9 * max(0, math.cos(b)), 0, 0)
        p[f"hfoo{k}"] = (-lift * 0.7 * max(0, math.cos(b)), 0, 0)
    p["chest"] = (sway * 0.5 * math.sin(2 * w), 0, sway * math.sin(w))
    p["hips"] = (-sway * 0.5 * math.sin(2 * w), 0, -sway * math.sin(w))
    p["neck"] = (head * 0.6 * math.sin(2 * w + 0.6), 0, -sway * 0.6 * math.sin(w))
    p["head"] = (-head * 0.5 * math.sin(2 * w + 0.6), 0, 0)
    p["tail1"] = (-12, 0, 10 * math.sin(w))
    p["tail2"] = (-4, 0, 12 * math.sin(w - 0.7))
    p["tail3"] = (-4, 0, 12 * math.sin(w - 1.4))
    return p, (0, 0, bob * abs(math.sin(w)))


def lunge_bite(t, reach=0.16, crouch=0.05):
    """Bote: encolhe, salta com a boca aberta e volta."""
    a = {"chest": (4, 0, 0), "neck": (-14, 0, 0), "head": (10, 0, 0), "farmL": (18, 0, 0), "farmR": (18, 0, 0),
         "flowL": (-30, 0, 0), "flowR": (-30, 0, 0), "hthiL": (-18, 0, 0), "hthiR": (-18, 0, 0),
         "hshiL": (26, 0, 0), "hshiR": (26, 0, 0), "tail1": (10, 0, 0)}
    b = {"root": (-10, 0, 0), "chest": (-6, 0, 0), "neck": (20, 0, 0), "head": (-14, 0, 0), "jaw": (30, 0, 0),
         "farmL": (-52, 0, 0), "farmR": (-40, 0, 0), "flowL": (-14, 0, 0), "flowR": (-22, 0, 0),
         "hthiL": (30, 0, 0), "hthiR": (24, 0, 0), "tail1": (-34, 0, 0), "earL": (-24, 0, 0), "earR": (-24, 0, 0)}
    pose = keys([(0, {}), (0.22, a), (0.48, b), (0.66, b), (1, {})], t)
    y = np.interp(t, [0, 0.22, 0.48, 0.66, 1], [0, 0.05, -reach, -reach * 0.8, 0])
    z = np.interp(t, [0, 0.22, 0.48, 0.66, 1], [0, -crouch, crouch * 0.9, 0, 0])
    return pose, (0, float(y), float(z))


def tired(h=0.85):
    """Rendido: deitado, cabeça baixa. Sem ferida, só cansaço."""
    p = {"neck": (38, 0, 14), "head": (-8, 0, 8), "earL": (-30, 0, 0), "earR": (-30, 0, 0), "tail1": (-30, 0, 24),
         "tail2": (0, 0, 24), "tail3": (0, 0, 20)}
    for k in "LR":
        p[f"farm{k}"] = (-62, 0, 0)
        p[f"flow{k}"] = (-24, 0, 0)
        p[f"foot{k}"] = (0, 0, 0)
        p[f"hthi{k}"] = (-66, 0, 0)
        p[f"hshi{k}"] = (112, 0, 0)
        p[f"hfoo{k}"] = (-116, 0, 0)
    return p, (0, 0, -h * 0.44)


def beast_pose(**kw):
    """Junta as animações padrão. Passe trot=dict(...), bite=dict(...), h=altura, idle=função(t)."""
    def pose(anim, t):
        if anim == "walk":
            return trot(t, **kw.get("trot", {}))
        if anim == "attack":
            return lunge_bite(t, **kw.get("bite", {}))
        if anim == "weak":
            return tired(kw.get("h", 0.85))
        return kw["idle"](t) if "idle" in kw else ({"neck": (4 * math.sin(2 * math.pi * t), 0, 0), "tail1": (-4, 0, 6)}, (0, 0, 0))
    return pose


BEAST_ANIMS = {"idle": (1, 1), "walk": (8, 12), "attack": (6, 12), "weak": (1, 1)}
