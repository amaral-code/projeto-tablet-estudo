"""Estúdio de arte do Domina 70.

Uma câmera, uma luz e uma escala para todas as peças do jogo. Cada modelo é um arquivo em
`models/` com uma função `build()` que devolve um `Model`. Unidades: 1 = 1 célula do mapa,
z para cima, o personagem olha para -y (para a câmera) e a origem é o ponto que toca o chão.

    /opt/bake/bin/python tools/bake/kit.py lobo --preview   # prova rápida em out/bake/lobo.png
    /opt/bake/bin/python tools/bake/kit.py lobo             # gera art/lobo.webp e art/lobo.json
    /opt/bake/bin/python tools/bake/kit.py lobo --portrait  # retrato grande em out/bake/lobo-retrato.png
"""
from __future__ import annotations

import fcntl
import warnings
import importlib
import json
import math
import os
import sys
import tempfile
import time
from dataclasses import dataclass, field
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw
from skimage.measure import marching_cubes

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
PX = 80
ELEV = math.radians(50)
DIRS = {"s": 0, "se": 45, "e": 90, "ne": 135, "n": 180}
THREADS = int(os.environ.get("BAKE_THREADS", "2"))
SLOTS = int(os.environ.get("BAKE_SLOTS", "2"))

V = np.array
warnings.filterwarnings("ignore", category=DeprecationWarning)


# ------------------------------------------------------------------ cena

def reset() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = 40
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.02
    s.cycles.use_denoising = True
    s.cycles.denoiser = "OPENIMAGEDENOISE"
    s.cycles.max_bounces = 4
    s.cycles.diffuse_bounces = 2
    s.cycles.glossy_bounces = 2
    s.cycles.transparent_max_bounces = 8
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.render.threads_mode = "FIXED"
    s.render.threads = THREADS
    s.render.use_persistent_data = True
    s.render.film_transparent = True
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.render.image_settings.color_depth = "8"
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.view_settings.exposure = 0.12
    _light(s)
    _mask_group()


def _light(s) -> None:
    def sun(name, travel, strength, color, angle, shadow=True):
        d = bpy.data.lights.new(name, "SUN")
        d.energy, d.color, d.angle, d.use_shadow = strength, color, math.radians(angle), shadow
        o = bpy.data.objects.new(name, d)
        o.rotation_euler = Vector(travel).to_track_quat("-Z", "Y").to_euler()
        s.collection.objects.link(o)

    sun("sol", (0.78, 0.36, -0.86), 4.6, (1.0, 0.93, 0.82), 3)
    # Contraluz frio: descola a peça do chão em qualquer bioma.
    sun("contra", (-0.5, -0.75, -0.42), 1.5, (0.80, 0.88, 1.0), 12, False)
    w = bpy.data.worlds.new("ceu")
    s.world = w
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    n.clear()
    geo = n.new("ShaderNodeNewGeometry")
    sep = n.new("ShaderNodeSeparateXYZ")
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = (0.30, 0.24, 0.17, 1)
    ramp.color_ramp.elements[1].position = 0.75
    ramp.color_ramp.elements[1].color = (0.52, 0.63, 0.80, 1)
    add = n.new("ShaderNodeMath")
    add.operation = "MULTIPLY_ADD"
    add.inputs[1].default_value = -0.5
    add.inputs[2].default_value = 0.5
    bg = n.new("ShaderNodeBackground")
    bg.inputs[1].default_value = 0.85
    out = n.new("ShaderNodeOutputWorld")
    l.new(geo.outputs["Incoming"], sep.inputs[0])
    l.new(sep.outputs[2], add.inputs[0])
    l.new(add.outputs[0], ramp.inputs[0])
    l.new(ramp.outputs[0], bg.inputs[0])
    l.new(bg.outputs[0], out.inputs[0])


def _mask_group():
    g = bpy.data.node_groups.new("Camada", "ShaderNodeTree")
    g.interface.new_socket("Fac", in_out="OUTPUT", socket_type="NodeSocketFloat")
    v = g.nodes.new("ShaderNodeValue")
    v.name = "valor"
    v.outputs[0].default_value = 0
    o = g.nodes.new("NodeGroupOutput")
    g.links.new(v.outputs[0], o.inputs[0])


# ------------------------------------------------------------------ materiais

def rgb(hex_or_tuple):
    """Aceita '#rrggbb' (cor de tela) ou tupla linear."""
    if isinstance(hex_or_tuple, str):
        h = hex_or_tuple.lstrip("#")
        c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
    return tuple(hex_or_tuple[:3])


def mat(name, color="#888888", rough=0.7, metal=0.0, *, vcol=False, spots=0.0, spot_scale=14.0, bump=0.0,
        bump_scale=60.0, stretch=(1, 1, 1), sheen=0.0, sss=0.0, glow=0.0, alpha=1.0, wear=None, empire=False):
    """Material PBR com variação de cor e relevo. `vcol` usa a cor pintada na escultura.

    spots: quanto a cor varia; bump: altura do relevo fino; stretch: estica o ruído (veio de madeira,
    fio de pelo); wear: cor que aparece nas partes salientes (bronze gasto, pedra clara na quina).
    """
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    p = n.new("ShaderNodeBsdfPrincipled")
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if sheen:
        p.inputs["Sheen Weight"].default_value = sheen
        p.inputs["Sheen Roughness"].default_value = 0.5
    if sss:
        p.inputs["Subsurface Weight"].default_value = sss
        p.inputs["Subsurface Radius"].default_value = (0.03, 0.012, 0.006)
        p.inputs["Subsurface Scale"].default_value = 0.6
    if alpha < 1:
        p.inputs["Alpha"].default_value = alpha
    # Coordenada de repouso: o desenho do material não escorrega quando o corpo se move.
    rest = n.new("ShaderNodeAttribute")
    rest.attribute_name = "rest"
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = stretch
    l.new(rest.outputs["Vector"], mp.inputs[0])
    if vcol:
        a = n.new("ShaderNodeAttribute")
        a.attribute_name = "Col"
        base = a.outputs["Color"]
    else:
        c = n.new("ShaderNodeRGB")
        c.outputs[0].default_value = (*rgb(color), 1)
        base = c.outputs[0]
    if spots:
        t = n.new("ShaderNodeTexNoise")
        t.inputs["Scale"].default_value = spot_scale
        t.inputs["Detail"].default_value = 5
        l.new(mp.outputs[0], t.inputs["Vector"])
        r = n.new("ShaderNodeMapRange")
        r.inputs["From Min"].default_value = 0.3
        r.inputs["From Max"].default_value = 0.7
        r.inputs["To Min"].default_value = 1 - spots
        r.inputs["To Max"].default_value = 1 + spots * 0.6
        l.new(t.outputs["Fac"], r.inputs["Value"])
        mx = n.new("ShaderNodeVectorMath")
        mx.operation = "SCALE"
        l.new(base, mx.inputs[0])
        l.new(r.outputs[0], mx.inputs["Scale"])
        base = mx.outputs[0]
    if wear:
        geo = n.new("ShaderNodeNewGeometry")
        r = n.new("ShaderNodeMapRange")
        r.inputs["From Min"].default_value = 0.5
        r.inputs["From Max"].default_value = 0.62
        l.new(geo.outputs["Pointiness"], r.inputs["Value"])
        mx = n.new("ShaderNodeMix")
        mx.data_type = "RGBA"
        l.new(r.outputs[0], mx.inputs["Factor"])
        l.new(base, mx.inputs[6])
        mx.inputs[7].default_value = (*rgb(wear), 1)
        base = mx.outputs[2]
    l.new(base, p.inputs["Base Color"])
    if glow:
        l.new(base, p.inputs["Emission Color"])
        p.inputs["Emission Strength"].default_value = glow
    if bump:
        t = n.new("ShaderNodeTexNoise")
        t.inputs["Scale"].default_value = bump_scale
        t.inputs["Detail"].default_value = 4
        l.new(mp.outputs[0], t.inputs["Vector"])
        b = n.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = min(1, bump)
        b.inputs["Distance"].default_value = 0.02
        l.new(t.outputs["Fac"], b.inputs["Height"])
        l.new(b.outputs[0], p.inputs["Normal"])
    # Interruptor da segunda passada: branco onde é cor do império, preto no resto.
    g = n.new("ShaderNodeGroup")
    g.node_tree = bpy.data.node_groups["Camada"]
    e = n.new("ShaderNodeEmission")
    e.inputs[0].default_value = (1, 1, 1, 1) if empire else (0, 0, 0, 1)
    e.inputs[1].default_value = 1
    mix = n.new("ShaderNodeMixShader")
    l.new(g.outputs[0], mix.inputs[0])
    l.new(p.outputs[0], mix.inputs[1])
    l.new(e.outputs[0], mix.inputs[2])
    out = n.new("ShaderNodeOutputMaterial")
    l.new(mix.outputs[0], out.inputs[0])
    m["empire"] = empire
    return m


def cloth(name="tecido-imperio", rough=0.9, bump=0.5, color="#c9c9c9"):
    """Tecido na cor do império. Fica cinza claro aqui; o jogo pinta. O desbotado e as fibras vêm daqui."""
    return mat(name, color, rough, sheen=0.35, spots=0.30, spot_scale=11, bump=bump, bump_scale=95, wear="#e6e6e6", empire=True)


def painted(name="pintura-imperio", rough=0.45, metal=0.0, color="#cfcfcf"):
    """Escudo, faixa ou placa pintada na cor do império."""
    return mat(name, color, rough, metal, spots=0.32, spot_scale=13, bump=0.25, wear="#8f8a84", empire=True)


def skin_mat(vcol=True, color="#8a5a3c"):
    return mat("pele", color, 0.55, vcol=vcol, spots=0.10, spot_scale=9, bump=0.10, bump_scale=70, sss=0.12)


def bronze(color="#b07a34"):
    return mat("bronze", color, 0.34, 1.0, spots=0.25, spot_scale=26, bump=0.12, bump_scale=60, wear="#f0c878")


def iron(color="#8d939c"):
    return mat("ferro", color, 0.36, 1.0, spots=0.22, spot_scale=30, bump=0.14, bump_scale=70, wear="#dfe5ee")


def gold(color="#d9a534"):
    return mat("ouro", color, 0.24, 1.0, spots=0.10, spot_scale=30, wear="#ffe9a8")


def leather(color="#5b3a22"):
    return mat("couro", color, 0.62, spots=0.30, spot_scale=20, bump=0.35, bump_scale=90, wear="#8f6440")


def wood(color="#7a5230"):
    return mat("madeira", color, 0.75, spots=0.40, spot_scale=9, bump=0.5, bump_scale=30, stretch=(6, 6, 0.7), wear="#a67c4e")


def stone(color="#8c877f"):
    return mat("pedra", color, 0.88, spots=0.35, spot_scale=7, bump=0.8, bump_scale=22, wear="#b9b3a8")


# ------------------------------------------------------------------ escultura por campos de distância

class Sculpt:
    """Escultura orgânica: some volumes simples, eles se fundem como argila.

    Cada volume tem cor e osso. A malha sai com cor por vértice (`Col`) e pesos de pele já prontos.
    `blend` é o raio da fusão. Volumes com `cut=True` escavam. `carve(fn)` aplica uma função livre
    `fn(P, d) -> d` sobre o campo inteiro (dobras, sulcos, pregas).
    """

    def __init__(self, blend=0.02, color="#888888", bone="root"):
        self.k, self.color, self.bone, self.ops = blend, rgb(color), bone, []

    def _add(self, fn, lo, hi, color, bone, blend, cut):
        self.ops.append((fn, V(lo, float), V(hi, float), rgb(color) if color is not None else self.color,
                         bone or self.bone, self.k if blend is None else blend, cut))
        return self

    def cone(self, a, b, ra, rb=None, *, color=None, bone=None, blend=None, cut=False, flat=(1, 1, 1)):
        """Cápsula de a até b com raios ra e rb. flat achata por eixo (ex.: (1,.7,1) para um tronco)."""
        rb = ra if rb is None else rb
        f = V(flat, float)
        a, b = V(a, float), V(b, float)
        A, B = a / f, b / f
        ab = B - A
        L = max(1e-9, ab @ ab)

        def fn(P):
            q = P / f - A
            h = np.clip(q @ ab / L, 0, 1)
            return (np.linalg.norm(q - h[:, None] * ab, axis=1) - (ra + (rb - ra) * h)) * f.min()
        r = max(ra, rb) * f
        return self._add(fn, np.minimum(a, b) - r, np.maximum(a, b) + r, color, bone, blend, cut)

    def ball(self, c, r, *, color=None, bone=None, blend=None, cut=False, rot=None):
        """Esfera (r número) ou elipsoide (r tupla). rot = graus em x, y, z."""
        c = V(c, float)
        r = V([r] * 3 if np.isscalar(r) else r, float)
        M = euler(*(rot or (0, 0, 0))).T

        def fn(P):
            q = (P - c) @ M.T
            k0 = np.linalg.norm(q / r, axis=1)
            k1 = np.linalg.norm(q / (r * r), axis=1)
            return np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -r.min())
        e = V([r.max()] * 3) if rot else r
        return self._add(fn, c - e, c + e, color, bone, blend, cut)

    def box(self, c, size, *, round=0.01, color=None, bone=None, blend=None, cut=False, rot=None):
        c = V(c, float)
        h = V(size, float) / 2 - round
        M = euler(*(rot or (0, 0, 0))).T

        def fn(P):
            q = np.abs((P - c) @ M.T) - h
            return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - round
        e = V([np.linalg.norm(size) / 2] * 3) if rot else V(size, float) / 2
        return self._add(fn, c - e, c + e, color, bone, blend, cut)

    def path(self, pts, radii, **kw):
        """Tubo por vários pontos, com um raio em cada ponto: cauda, corda, chifre, tronco."""
        for i in range(len(pts) - 1):
            self.cone(pts[i], pts[i + 1], radii[i], radii[i + 1], **kw)
        return self

    def mirror(self, start, swap=("L", "R")):
        """Espelha em x os volumes a partir do índice `start`, trocando o fim do nome do osso."""
        for fn, lo, hi, col, bone, k, cut in self.ops[start:]:
            S = V([-1.0, 1, 1])
            nb = bone[:-1] + swap[1] if bone.endswith(swap[0]) else bone[:-1] + swap[0] if bone.endswith(swap[1]) else bone
            self.ops.append(((lambda P, f=fn, S=S: f(P * S)), V([-hi[0], lo[1], lo[2]]), V([-lo[0], hi[1], hi[2]]), col, nb, k, cut))
        return self

    @property
    def mark(self):
        return len(self.ops)

    def carve(self, fn):
        self.ops.append((fn, None, None, None, None, 0, "free"))
        return self

    def field(self, P):
        d = np.full(len(P), 1e3)
        for fn, lo, hi, _, _, k, cut in self.ops:
            if cut == "free":
                d = fn(P, d)
                continue
            di = fn(P)
            if cut:
                h = np.clip(0.5 - 0.5 * (d + di) / max(k, 1e-6), 0, 1)
                d = d * (1 - h) - di * h + k * h * (1 - h)
            else:
                h = np.clip(0.5 + 0.5 * (di - d) / max(k, 1e-6), 0, 1)
                d = di * (1 - h) + d * h - k * h * (1 - h)
        return d

    def _paint(self, P):
        d = np.full(len(P), 1e3)
        col = np.zeros((len(P), 3))
        bones = sorted({o[4] for o in self.ops if o[4] and not o[6]})
        W = np.zeros((len(P), len(bones)))
        for fn, _, _, c, bone, k, cut in self.ops:
            if cut:
                continue
            di = fn(P)
            h = np.clip(0.5 + 0.5 * (di - d) / max(k * 0.6, 1e-6), 0, 1)
            d = np.minimum(d, di)
            col = V(c)[None] * (1 - h[:, None]) + col * h[:, None]
            W[:, bones.index(bone)] += np.exp(-np.maximum(di, 0) / self.soft)
        W /= np.maximum(W.sum(1, keepdims=True), 1e-12)
        return col, W, bones

    soft = 0.012

    def mesh(self, name, material, res=0.012, only=None):
        """Transforma em malha. res = tamanho do voxel. `only(P)->bool` mantém só parte dos vértices."""
        adds = [o for o in self.ops if not o[6]]
        lo = np.min([o[1] for o in adds], axis=0) - res * 4 - self.k
        hi = np.max([o[2] for o in adds], axis=0) + res * 4 + self.k
        ax = [np.arange(lo[i], hi[i] + res, res) for i in range(3)]
        shape = tuple(len(a) for a in ax)
        if np.prod(shape) > 9e6:
            raise ValueError(f"{name}: malha fina demais {shape}; aumente res")
        G = np.stack(np.meshgrid(*ax, indexing="ij"), -1).reshape(-1, 3)
        D = np.concatenate([self.field(c) for c in np.array_split(G, max(1, len(G) // 400000))]).reshape(shape)
        v, f, _, _ = marching_cubes(D, 0, spacing=(res,) * 3)
        v = v + lo
        col, W, bones = self._paint(v)
        o = mesh_object(name, v, f[:, ::-1], material, col)
        o["_"] = 1
        return Part(o, v, W, bones)


# ------------------------------------------------------------------ malhas simples

def mesh_object(name, verts, faces, material, colors=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in verts], [], [tuple(int(i) for i in f) for f in faces])
    me.update()
    if smooth:
        me.shade_smooth()
    verts = np.asarray(verts, float)
    a = me.attributes.new("rest", "FLOAT_VECTOR", "POINT")
    a.data.foreach_set("vector", verts.ravel())
    if colors is not None:
        c = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        c.data.foreach_set("color", np.c_[colors, np.ones(len(colors))].ravel())
    if material:
        me.materials.append(material)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def lathe(name, profile, material, seg=32, center=(0, 0, 0), axis="z", smooth=True, bone=None):
    """Torno: gira o perfil [(raio, altura), ...] em volta do eixo. Vaso, elmo, escudo, coluna."""
    prof = V(profile, float)
    ang = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    vs = [(r * math.cos(a), r * math.sin(a), h) for r, h in prof for a in ang]
    fs = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j)
          for i in range(len(prof) - 1) for j in range(seg)]
    v = V(vs)
    if axis == "y":
        v = v[:, [0, 2, 1]] * V([1, -1, 1])
    elif axis == "x":
        v = v[:, [2, 1, 0]]
    return Part.rigid(mesh_object(name, v + V(center), fs, material, smooth=smooth), bone)


def block(name, center, size, material, bevel=0.01, rot=(0, 0, 0), bone=None):
    """Caixa com quina gasta: tábua, tijolo, degrau, placa."""
    h = V(size, float) / 2
    vs = V([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * h @ euler(*rot).T + V(center)
    fs = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = mesh_object(name, vs, fs, material, smooth=False)
    if bevel:
        b = o.modifiers.new("quina", "BEVEL")
        b.width, b.segments = bevel, 2
    return Part.rigid(o, bone)


def tube(name, pts, radii, material, seg=10, bone=None, cap=True):
    """Tubo liso por vários pontos: lança, mastro, corda, galho."""
    pts, n = V(pts, float), len(pts)
    radii = [radii] * n if np.isscalar(radii) else list(radii)
    vs, fs = [], []
    up = V([0.0, 0, 1])
    for i in range(n):
        t = pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]
        t = t / (np.linalg.norm(t) + 1e-9)
        ref = up if abs(t @ up) < 0.95 else V([1.0, 0, 0])
        a = np.cross(t, ref)
        a /= np.linalg.norm(a)
        b = np.cross(t, a)
        for j in range(seg):
            w = 2 * math.pi * j / seg
            vs.append(pts[i] + (a * math.cos(w) + b * math.sin(w)) * radii[i])
    for i in range(n - 1):
        for j in range(seg):
            fs.append((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j))
    if cap:
        fs += [tuple(range(seg))[::-1], tuple(range((n - 1) * seg, n * seg))]
    return Part.rigid(mesh_object(name, vs, fs, material), bone)


def plate(name, outline, thickness, material, center=(0, 0, 0), rot=(0, 0, 0), bevel=0.004, bone=None):
    """Chapa recortada no plano xz: lâmina, machado, estandarte, telha."""
    o2 = V(outline, float)
    n = len(o2)
    t = thickness / 2
    vs = np.r_[np.c_[o2[:, 0], np.full(n, -t), o2[:, 1]], np.c_[o2[:, 0], np.full(n, t), o2[:, 1]]]
    vs = vs @ euler(*rot).T + V(center)
    fs = [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    o = mesh_object(name, vs, fs, material, smooth=False)
    if bevel:
        b = o.modifiers.new("quina", "BEVEL")
        b.width, b.segments = bevel, 2
    return Part.rigid(o, bone)


# ------------------------------------------------------------------ esqueleto e pele

def euler(rx=0.0, ry=0.0, rz=0.0):
    return np.array(Matrix.Rotation(math.radians(rz), 3, "Z") @ Matrix.Rotation(math.radians(ry), 3, "Y")
                    @ Matrix.Rotation(math.radians(rx), 3, "X"))


class Rig:
    """Ossos com eixos alinhados ao mundo no repouso.

    Girar em x com número POSITIVO inclina para a frente quem está para cima (tronco, cabeça) e leva
    para trás quem está pendurado (braço, perna). Joelho dobra com x positivo; cotovelo com negativo.
    """

    def __init__(self, bones):
        self.bones = {n: (p, V(pos, float)) for n, (p, pos) in bones.items()}

    def solve(self, pose, move=(0, 0, 0), heading=0.0, scale=1.0):
        out = {}
        H = euler(0, 0, heading) * scale
        for n, (parent, pos) in self.bones.items():
            R = euler(*pose.get(n, (0, 0, 0)))
            if parent is None:
                out[n] = (H @ R, H @ (pos + V(move, float)))
            else:
                PR, PP = out[parent]
                out[n] = (PR @ R, PR @ (pos - self.bones[parent][1]) + PP)
        return out

    def deform(self, T, verts, W, names):
        out = np.zeros_like(verts)
        for i, n in enumerate(names):
            w = W[:, i]
            k = w > 1e-4
            if not k.any():
                continue
            R, p = T[n]
            out[k] += w[k, None] * ((verts[k] - self.bones[n][1]) @ R.T + p)
        return out


class Part:
    """Uma peça ligada ao esqueleto: malha com pele (W) ou objeto rígido preso a um osso."""

    def __init__(self, obj, verts, W, bones):
        self.obj, self.verts, self.W, self.bones = obj, verts, W, bones

    @classmethod
    def rigid(cls, obj, bone):
        co = np.empty(len(obj.data.vertices) * 3)
        obj.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)
        return cls(obj, co, np.ones((len(co), 1)), [bone or "root"])

    def on(self, bone):
        self.W, self.bones = np.ones((len(self.verts), 1)), [bone]
        return self

    def moved(self, center=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
        """Reposiciona a peça no repouso."""
        self.verts = (self.verts * scale) @ euler(*rot).T + V(center, float)
        self.obj.data.vertices.foreach_set("co", self.verts.ravel())
        self.obj.data.update()
        return self

    def like(self, other):
        """Copia os pesos de pele da peça mais próxima: roupa que acompanha o corpo."""
        from scipy.spatial import cKDTree
        d, i = cKDTree(other.verts).query(self.verts, k=4)
        w = 1 / np.maximum(d, 1e-5)
        w /= w.sum(1, keepdims=True)
        self.W = (other.W[i] * w[..., None]).sum(1)
        self.bones = other.bones
        return self

    def update(self, rig, T):
        v = rig.deform(T, self.verts, self.W, self.bones)
        self.obj.data.vertices.foreach_set("co", v.ravel())
        self.obj.data.update()


class Fur:
    """Pelo de verdade: fios curvos que nascem na pele e acompanham o movimento."""

    def __init__(self, part, material, count=9000, length=0.06, radius=0.004, lie=0.75, flow=(0, 1, -0.25), jitter=0.35,
                 droop=0.3, where=None, seed=1, color=None, tip=1.25, segs=3):
        """lie: 0 em pé, 1 deitado; flow: para onde o pelo deita; length número ou função(P)->comprimento;
        where: função(P)->0..1 que escolhe onde nasce; color: função(P, cor)->cor; tip: brilho da ponta."""
        rng = np.random.default_rng(seed)
        me = part.obj.data
        me.calc_loop_triangles()
        tri = np.empty(len(me.loop_triangles) * 3, int)
        me.loop_triangles.foreach_get("vertices", tri)
        tri = tri.reshape(-1, 3)
        v = part.verts
        a, b, c = v[tri[:, 0]], v[tri[:, 1]], v[tri[:, 2]]
        nrm = np.cross(b - a, c - a)
        area = np.linalg.norm(nrm, axis=1)
        nrm /= np.maximum(area[:, None], 1e-12)
        w = area.copy()
        if where is not None:
            w *= np.clip(where((a + b + c) / 3), 0, None)
        t = rng.choice(len(tri), count, p=w / w.sum())
        r1, r2 = np.sqrt(rng.random(count)), rng.random(count)
        B = np.c_[1 - r1, r1 * (1 - r2), r1 * r2]
        root = (B[:, :, None] * v[tri[t]]).sum(1)
        N = nrm[t]
        F = V(flow, float)
        F = F / np.linalg.norm(F)
        T = F - (N @ F)[:, None] * N
        T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-6)
        d = N * (1 - lie) + T * lie + rng.normal(0, jitter * 0.4, (count, 3))
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        L = (length(root) if callable(length) else np.full(count, length)) * rng.uniform(0.65, 1.2, count)
        s = np.linspace(0, 1, segs + 1)
        P = root[:, None] - N[:, None] * 0.004 + d[:, None] * (L[:, None] * s)[..., None]
        P[..., 2] -= (droop * L[:, None] * s ** 2)
        self.P = P
        self.W = (B[:, :, None] * part.W[tri[t]]).sum(1)
        self.bones, self.n, self.k = part.bones, count, segs + 1
        me2 = bpy.data.hair_curves.new("pelo")
        me2.add_curves([self.k] * count)
        rad = radius * np.linspace(1, 0.35, self.k)
        me2.attributes.new("radius", "FLOAT", "POINT") if "radius" not in me2.attributes else None
        me2.attributes["radius"].data.foreach_set("value", np.tile(rad, count))
        cols = np.empty(len(v) * 4)
        base = None
        if "Col" in me.color_attributes:
            me.color_attributes["Col"].data.foreach_get("color", cols)
            base = (B[:, :, None] * cols.reshape(-1, 4)[:, :3][tri[t]]).sum(1)
        if color is not None:
            base = color(root, base)
        if base is None:
            base = np.full((count, 3), 0.4)
        base = base * rng.uniform(0.72, 1.22, (count, 1))
        ca = np.repeat(base[:, None], self.k, 1) * np.linspace(0.62, tip, self.k)[None, :, None]
        at = me2.attributes.new("Col", "FLOAT_COLOR", "POINT")
        at.data.foreach_set("color", np.c_[ca.reshape(-1, 3), np.ones(count * self.k)].ravel())
        self.data = me2
        self.obj = bpy.data.objects.new("pelo", me2)
        me2.materials.append(material)
        bpy.context.scene.collection.objects.link(self.obj)
        self._set(P)

    def _set(self, P):
        self.data.attributes["position"].data.foreach_set("vector", P.reshape(-1, 3).astype(np.float32).ravel())
        self.data.update_tag()

    def update(self, rig, T):
        W = np.repeat(self.W, self.k, 0)
        self._set(rig.deform(T, self.P.reshape(-1, 3), W, self.bones))


def fur_mat(name="pelo", rough=0.6):
    return mat(name, rough=rough, vcol=True, sheen=0.3)


def ball_eye(center, r, iris="#5a3a1e", bone="head"):
    """Olho úmido: pega um ponto de luz e dá vida ao rosto."""
    s = Sculpt(0.001, iris, bone).ball(center, r)
    return s.mesh("olho", bpy.data.materials.get(f"olho{iris}") or mat(f"olho{iris}", iris, 0.08), r / 3)


# ------------------------------------------------------------------ poses

def mix_pose(a, b, k):
    return {n: tuple((1 - k) * x + k * y for x, y in zip(a.get(n, (0, 0, 0)), b.get(n, (0, 0, 0)))) for n in {**a, **b}}


def keys(frames, t):
    """Poses-chave [(t, pose), ...] com passagem suave."""
    for (t0, a), (t1, b) in zip(frames, frames[1:]):
        if t <= t1:
            k = (t - t0) / max(1e-6, t1 - t0)
            return mix_pose(a, b, k * k * (3 - 2 * k))
    return frames[-1][1]


@dataclass
class Model:
    """O que um arquivo de modelo devolve.

    box: tamanho do quadro em células: (metade da largura, acima do apoio, abaixo do apoio).
    anims: nome -> (quadros, quadros por segundo). Vazio = peça parada.
    pose: função(anim, t de 0 a 1) -> (pose do Rig, deslocamento). 
    parts: peças com pele. variants: nome -> função que muda a cena (peça parada com vários estados).
    """
    name: str
    box: tuple = (0.9, 1.7, 0.45)
    anims: dict = field(default_factory=dict)
    rig: Rig | None = None
    pose: object = None
    parts: list = field(default_factory=list)
    scale: float = 1.0
    variants: dict = field(default_factory=dict)
    shadow: bool = True
    dirs: tuple = ("s", "se", "e", "ne", "n")
    after: object = None

    def apply(self, anim, t, heading):
        p, move = self.pose(anim, t) if self.pose else ({}, (0, 0, 0))
        T = self.rig.solve(p, move, heading, self.scale)
        for q in self.parts:
            q.update(self.rig, T)
        if self.after:
            self.after(T, anim, t)


# ------------------------------------------------------------------ câmera e renderização

class Studio:
    def __init__(self, box, px=PX):
        self.half, self.up, self.down = box
        self.px = px
        s = bpy.context.scene
        self.w = 2 * math.ceil(self.half * px)
        self.h = 2 * math.ceil((self.up + self.down) * px / 2)
        s.render.resolution_x, s.render.resolution_y = self.w, self.h
        s.render.resolution_percentage = 100
        cam = bpy.data.cameras.new("camera")
        cam.type = "ORTHO"
        cam.ortho_scale = max(self.w, self.h) / px
        cam.clip_end = 200
        o = bpy.data.objects.new("camera", cam)
        s.collection.objects.link(o)
        s.camera = o
        o.rotation_euler = (math.pi / 2 - ELEV, 0, 0)
        upv = Vector((0, math.sin(ELEV), math.cos(ELEV)))
        back = Vector((0, -math.cos(ELEV), math.sin(ELEV)))
        # A origem do mundo cai `down` células acima da borda de baixo do quadro.
        o.location = back * 50 + upv * ((self.h / px) / 2 - self.down)
        self.anchor = (self.w / 2, self.h - self.down * px)
        self.tmp = tempfile.mkdtemp(prefix="bake-")
        self.floor = None
        self.masked = any(m.get("empire") for m in bpy.data.materials)

    def _shot(self):
        s = bpy.context.scene
        s.render.filepath = f"{self.tmp}/q.png"
        fd = os.dup(1)
        null = os.open(os.devnull, os.O_WRONLY)
        os.dup2(null, 1)
        try:
            bpy.ops.render.render(write_still=True)
        finally:
            os.dup2(fd, 1)
            os.close(fd)
            os.close(null)
        return np.asarray(Image.open(s.render.filepath).convert("RGBA")).astype(np.float32) / 255

    def color(self):
        return self._shot()

    def mask(self):
        """Segunda passada: só a silhueta do que leva a cor do império."""
        s = bpy.context.scene
        keep = (s.cycles.samples, s.cycles.use_denoising, s.cycles.max_bounces, s.view_settings.view_transform,
                s.view_settings.look, s.view_settings.exposure)
        v = bpy.data.node_groups["Camada"].nodes["valor"].outputs[0]
        v.default_value = 1
        s.cycles.samples, s.cycles.use_denoising, s.cycles.max_bounces = 12, False, 0
        s.view_settings.look = "None"
        s.view_settings.view_transform = "Standard"
        s.view_settings.exposure = 0
        img = self._shot()
        v.default_value = 0
        (s.cycles.samples, s.cycles.use_denoising, s.cycles.max_bounces, s.view_settings.view_transform) = keep[:4]
        s.view_settings.look, s.view_settings.exposure = keep[4:]
        return img[..., 0]

    def ground_shadow(self):
        if self.floor is None:
            self.floor = mesh_object("chao", [(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [(0, 1, 2, 3)], None)
            self.floor.is_shadow_catcher = True
        others = [o for o in bpy.context.scene.objects if o.type in ("MESH", "CURVES") and o is not self.floor and not o.hide_render]
        for o in others:
            o.visible_camera = False
        self.floor.hide_render = False
        s = bpy.context.scene
        n, s.cycles.samples = s.cycles.samples, 14
        s.render.resolution_percentage = 50
        img = self._shot()
        s.cycles.samples = n
        s.render.resolution_percentage = 100
        img = np.asarray(Image.fromarray((img * 255).astype(np.uint8), "RGBA").resize((self.w, self.h), Image.BICUBIC)).astype(np.float32) / 255
        self.floor.hide_render = True
        for o in others:
            o.visible_camera = True
        return img


def tidy(img):
    """Contraste local leve: devolve a nitidez que a redução de ruído come."""
    a = img[..., 3:]
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8), "RGBA")
    from PIL import ImageFilter
    s = np.asarray(im.filter(ImageFilter.UnsharpMask(radius=1.1, percent=55, threshold=2))).astype(np.float32) / 255
    return np.concatenate([s[..., :3], a], -1)


# ------------------------------------------------------------------ montagem

class Sheet:
    def __init__(self):
        self.items = []

    def add(self, name, img, anchor):
        al = img[..., 3] > 0.012
        if not al.any():
            return
        ys, xs = np.where(al.any(1))[0], np.where(al.any(0))[0]
        x0, x1, y0, y1 = xs[0], xs[-1] + 1, ys[0], ys[-1] + 1
        crop = (np.clip(img[y0:y1, x0:x1], 0, 1) * 255 + 0.5).astype(np.uint8)
        self.items.append((name, crop, anchor[0] - x0, anchor[1] - y0))

    def save(self, name, meta):
        out = ROOT / "art"
        out.mkdir(exist_ok=True)
        rects = [(c.shape[1], c.shape[0]) for _, c, _, _ in self.items]
        W, H, pos = shelf(rects)
        page = np.zeros((H, W, 4), np.uint8)
        frames = {}
        for (n, c, ax, ay), (x, y) in zip(self.items, pos):
            h, w = c.shape[:2]
            page[y:y + h, x:x + w] = c
            frames[n] = [x, y, w, h, round(ax, 1), round(ay, 1)]
        Image.fromarray(page, "RGBA").save(out / f"{name}.webp", quality=92, method=6, exact=False)
        (out / f"{name}.json").write_text(json.dumps({**meta, "frames": frames}, separators=(",", ":")))
        return W, H, (out / f"{name}.webp").stat().st_size


def shelf(rects, pad=2, width=None):
    area = sum((w + pad) * (h + pad) for w, h in rects)
    W = width or max(max(w for w, _ in rects) + pad, int(math.sqrt(area) * 1.08))
    order = sorted(range(len(rects)), key=lambda i: -rects[i][1])
    pos, x, y, row = [None] * len(rects), 0, 0, 0
    for i in order:
        w, h = rects[i]
        if x + w > W:
            x, y, row = 0, y + row + pad, 0
        pos[i] = (x, y)
        x += w + pad
        row = max(row, h)
    return W, y + row, pos


def frames_of(m: Model):
    if not m.anims:
        for v in (m.variants or {"": None}):
            yield (f"{m.name}-{v}" if v else m.name), None, 0, None, v
        return
    for a, (n, _) in m.anims.items():
        for d in m.dirs:
            for i in range(n):
                yield f"{m.name}/{a}/{d}/{i}", a, i / n, d, None


class Queue:
    """Fila entre processos: a máquina é pequena e muitos agentes usam o estúdio."""

    def __enter__(self):
        t0 = time.time()
        while True:
            for i in range(SLOTS):
                f = open(f"/tmp/bake-fila-{i}", "w")
                try:
                    fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    self.f = f
                    return self
                except OSError:
                    f.close()
            if time.time() - t0 > 5:
                print("esperando vaga no estúdio…", flush=True)
                t0 = time.time() + 25
            time.sleep(0.4)

    def __exit__(self, *_):
        self.f.close()


def load(name) -> Model:
    sys.path.insert(0, str(HERE))
    sys.path.insert(0, str(HERE / "models"))
    sys.modules.setdefault("kit", sys.modules[__name__])
    reset()
    mod, _, var = name.partition(":")
    m = importlib.import_module(mod.replace("-", "_"))
    return m.build(var) if var else m.build()


# As mesmas cores do jogo, como tintura de pano ao sol (src/render/art/sprites.ts usa a mesma conta).
def dye(hexa):
    c = V([int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
    g = float(c @ V([0.3, 0.59, 0.11], np.float32))
    return c * 0.80 + (g * 0.75 + 0.10) * 0.20


GROUNDS = {"terra": "#5f6b3a", "areia": "#c9a66b", "gelo": "#dfe8ee"}


def over(bg, img):
    return bg * (1 - img[..., 3:]) + img[..., :3] * img[..., 3:]


def compose(st, tint, ground, shadow=True):
    """Prova: chão, sombra, peça e cor do império, como o jogo monta."""
    base = tidy(st.color())
    bg = np.ones((*base.shape[:2], 3), np.float32) * V([int(ground[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
    if shadow:
        bg = over(bg, st.ground_shadow())
    out = over(bg, base)
    if st.masked:
        k = st.mask()[..., None] * base[..., 3:]
        out = out * (1 - k) + np.clip(base[..., :3] * 1.18, 0, 1) * dye(tint) * k
    return np.clip(out, 0, 1)


def preview(m: Model, px=PX, only=None):
    """Folha de prova: cada animação nas cinco direções, sobre três chãos e três cores."""
    st = Studio(m.box, px)
    bpy.context.scene.cycles.samples = 24
    tints = ["#2F5BEA", "#E23D4B", "#1FA35B", "#F28A1C", "#8A46D8"]
    grounds = list(GROUNDS.values())
    rows = []
    if not m.anims:
        row = []
        for i, v in enumerate(m.variants or {"": None}):
            if v:
                m.variants[v]()
            row.append(compose(st, tints[i % 5], grounds[i % 3]))
        rows.append(row)
    for a, (n, _) in m.anims.items():
        if only and a not in only:
            continue
        picks = [0] if n == 1 else [1, n // 2] if a == "walk" else [n // 3, n // 2]
        for j, i in enumerate(picks):
            row = []
            for k, d in enumerate(m.dirs):
                m.apply(a, i / n, DIRS[d])
                row.append(compose(st, tints[k], grounds[(k + j) % 3], shadow=False))
            rows.append(row)
    W = max(len(r) for r in rows)
    blank = np.ones_like(rows[0][0]) * 0.2
    page = np.vstack([np.hstack(r + [blank] * (W - len(r))) for r in rows])
    im = Image.fromarray((page * 255).astype(np.uint8))
    out = ROOT / "out" / "bake"
    out.mkdir(parents=True, exist_ok=True)
    im.save(out / f"{m.name}.png")
    print(out / f"{m.name}.png", im.size)


def portrait(m: Model, px=420):
    """Uma pose de três quartos em tamanho grande, com luz de jogo e fundo neutro."""
    if m.rig:
        m.apply("idle" if "idle" in m.anims else next(iter(m.anims)), 0, 30)
    st = Studio(m.box, px)
    bpy.context.scene.cycles.samples = 64
    img = compose(st, "#2F5BEA", GROUNDS["areia"])
    out = ROOT / "out" / "bake"
    out.mkdir(parents=True, exist_ok=True)
    Image.fromarray((img * 255).astype(np.uint8)).save(out / f"{m.name}-retrato.png")
    print(out / f"{m.name}-retrato.png", img.shape)


def bake(m: Model):
    st = Studio(m.box)
    sheet = Sheet()
    t0 = time.time()
    n = 0
    for name, a, t, d, v in frames_of(m):
        if a:
            m.apply(a, t, DIRS[d])
        elif v:
            m.variants[v]()
        img = tidy(st.color())
        sheet.add(name, img, st.anchor)
        if st.masked:
            k = st.mask() * img[..., 3]
            if k.max() > 0.05:
                sheet.add(f"{name}~c", np.dstack([np.clip(img[..., :3] * 1.18, 0, 1), k]), st.anchor)
        if not a and m.shadow:
            sheet.add(f"{name}~s", st.ground_shadow(), st.anchor)
        n += 1
        if n % 20 == 0:
            print(f"{n} quadros, {time.time() - t0:.0f} s", flush=True)
    meta = {"anims": {k: list(v) for k, v in m.anims.items()}}
    W, H, size = sheet.save(m.name, meta)
    print(f"{m.name}: {n} quadros, folha {W}x{H}, {size // 1024} KB, {time.time() - t0:.0f} s")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    only = [f[7:] for f in flags if f.startswith("--only=")]
    for name in args:
        with Queue():
            model = load(name)
            if "--portrait" in flags:
                portrait(model)
            elif "--preview" in flags:
                preview(model, PX * (2 if "--big" in flags else 1), only)
            else:
                bake(model)
