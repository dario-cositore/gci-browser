#!/usr/bin/env python3
"""Offline check render of the map triangles (painter's algorithm).

Reads the emitted viewer data and draws a few fixed views, so the index
interpretation can be judged without a browser. Only for verification;
the real viewer is viewer/main.js.
"""
import json
import math
import os
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "viewer", "data")

W, H = 1000, 750


def load(map_name):
    info = json.load(open(os.path.join(DATA, map_name + ".mesh.json")))
    raw = np.fromfile(os.path.join(DATA, map_name + ".mesh-vertices.bin"), dtype=np.uint8)
    stride = info["vertexStride"]
    n = info["vertexCount"]
    v = raw.reshape(n, stride)[:, :12].copy().view(np.float32).reshape(n, 3)
    idx = np.fromfile(os.path.join(DATA, map_name + ".triangles.bin"), dtype=np.uint32).reshape(-1, 3)
    return v, idx, info


def render(v, idx, eye, target, up, path, fov=60.0, near=0.5, light=(-0.4, 0.7, 0.5), step=1):
    eye = np.array(eye, dtype=np.float64)
    target = np.array(target, dtype=np.float64)
    fwd = target - eye
    fwd /= np.linalg.norm(fwd)
    right = np.cross(fwd, up)
    right /= np.linalg.norm(right)
    camup = np.cross(right, fwd)

    tri = idx[::step]
    p = v[tri].astype(np.float64)  # (t, 3, 3)
    rel = p - eye
    x = rel @ right
    y = rel @ camup
    z = rel @ fwd
    valid = (z > near).all(axis=1)
    x, y, z = x[valid], y[valid], z[valid]
    tri = tri[valid]
    p = p[valid]

    f = (H / 2) / math.tan(math.radians(fov) / 2)
    sx = W / 2 + x * f / z
    sy = H / 2 - y * f / z

    # face normal shading
    n = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    ln = np.linalg.norm(n, axis=1)
    ln[ln == 0] = 1
    n /= ln[:, None]
    l = np.array(light, dtype=np.float64)
    l /= np.linalg.norm(l)
    shade = np.abs(n @ l)
    depth = z.mean(axis=1)
    order = np.argsort(-depth)

    img = Image.new("RGB", (W, H), (13, 17, 23))
    dr = ImageDraw.Draw(img)
    pts = np.stack([sx, sy], axis=2)
    for i in order:
        q = pts[i]
        if not np.isfinite(q).all():
            continue
        if q[:, 0].max() < 0 or q[:, 0].min() > W or q[:, 1].max() < 0 or q[:, 1].min() > H:
            continue
        c = shade[i]
        col = (int(30 + 200 * c), int(32 + 190 * c), int(40 + 180 * c))
        dr.polygon([tuple(q[0]), tuple(q[1]), tuple(q[2])], fill=col)
    img.save(path)
    print("wrote", path, "triangles drawn:", len(order))


def main():
    v, idx, info = load("acechemical")
    ok = np.isfinite(v).all(axis=1) & (np.abs(v) < 1e6).all(axis=1)
    lo = np.percentile(v[ok], 0.5, axis=0)
    hi = np.percentile(v[ok], 99.5, axis=0)
    margin = (hi - lo) * 0.5
    lo, hi = lo - margin, hi + margin
    inside = ok & (v >= lo).all(axis=1) & (v <= hi).all(axis=1)
    tri = idx[inside[idx].all(axis=1)]
    print("vertices", len(v), "triangles drawn from", len(tri))
    center = (lo + hi) / 2
    size = np.linalg.norm(hi - lo)

    views = {
        "iso": (center + np.array([0.6, 0.5, 0.6]) * size, center, (0, 1, 0)),
        "top": (center + np.array([0.001, 1.0, 0.001]) * size, center, (0, 0, 1)),
        "front": (center + np.array([0.0, 0.15, 1.0]) * size, center, (0, 1, 0)),
        "street": (center + np.array([-0.25, -0.02, 0.25]) * size, center + np.array([0.1, 0.0, 0.1]) * size, (0, 1, 0)),
    }
    out = os.path.join(DATA, "renders")
    os.makedirs(out, exist_ok=True)
    for name, (eye, tgt, up) in views.items():
        render(v, tri, eye, tgt, up, os.path.join(out, "check-" + name + ".png"))


if __name__ == "__main__":
    sys.exit(main())
