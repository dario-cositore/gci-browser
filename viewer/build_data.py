#!/usr/bin/env python3
"""Build the data the viewer loads.

Reads the Gotham City Impostors install, extracts one map's global render
mesh and a set of textures, and writes them under viewer/data/.

  viewer/data/<map>.vertices.bin   f32 x6 per vertex: position xyz, normal xyz
  viewer/data/textures/*.png      converted TEXR textures

Usage:
  python3 viewer/build_data.py [--map acechemical] [--game PATH]
"""

import argparse
import math
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)

from ltar import Archive  # noqa: E402
import texr  # noqa: E402

DEFAULT_GAME = ("/home/dario/.local/share/Steam/steamapps/common/"
                "Gotham City Impostors F2P")

# The render meshes live in Layer04; textures are spread over every layer.
MAP_LAYER = "Layer04.Arch01"
TEXTURE_LAYER = "Layer01.Arch01"
SAMPLE_TEXTURES = [
    "keypadbutton_d.tex",
    "nav_arrow.tex",
    "interactioncircle.tex",
    "fail.tex",
    "challengeicons.tex",
    "hudassets.tex",
    "menuselection.tex",
    "equipframe.tex",
    "console_font.tex",
    "mainmenu_tempart.tex",
    "menubgtextures.tex",
]

MESH_HEADER = 0x38
MESH_VERTEX_STRIDE = 56


def extract(game, layer, name, outdir):
    path = os.path.join(game, layer)
    arch = Archive(path)
    try:
        for rec in arch.records:
            if rec["name"] == name:
                data = arch.read(rec)
                dest = os.path.join(outdir, name.replace("\\", "/"))
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                with open(dest, "wb") as fh:
                    fh.write(data)
                return dest, data
    finally:
        arch.close()
    raise SystemExit("entry not found: " + name)


def parse_vertices(data):
    """Read the vertex stream from a MESH v2 blob.

    Layout established from the shipped data (see docs/FEASIBILITY.md):
      header 0x38 bytes, then vertices with a 56-byte stride:
        +0  f32[3] position
        +12 f32[3] normal
        +24 32 bytes of uv / tangent / colour data
    The u16 index buffer follows the vertex stream.
    """
    if data[:4] != b"MESH":
        raise ValueError("not a MESH blob")
    version = struct.unpack("<I", data[4:8])[0]
    if version != 2:
        raise ValueError("unsupported MESH version %d" % version)
    vertex_bytes = struct.unpack("<I", data[0x30:0x34])[0]
    count = vertex_bytes // MESH_VERTEX_STRIDE
    valid = []
    for i in range(count):
        o = MESH_HEADER + i * MESH_VERTEX_STRIDE
        x, y, z, nx, ny, nz = struct.unpack("<6f", data[o:o + 24])
        # the buffer carries unused sentinel vertices with non-finite or
        # absurd values, skip them
        if not all(math.isfinite(v) and abs(v) < 1e6 for v in (x, y, z)):
            continue
        if not all(math.isfinite(v) and abs(v) < 2 for v in (nx, ny, nz)):
            continue
        valid.append((i, x, y, z))

    # a few outlier clusters survive the magnitude filter, so keep only the
    # points inside an expanded percentile box
    def bounds(axis):
        vals = sorted(v[axis] for v in valid)
        n = len(vals)
        lo = vals[int(n * 0.005)]
        hi = vals[int(n * 0.995)]
        margin = (hi - lo) * 0.5
        return lo - margin, hi + margin

    bx, by, bz = bounds(1), bounds(2), bounds(3)
    out = bytearray()
    kept = 0
    for i, x, y, z in valid:
        if not (bx[0] <= x <= bx[1] and by[0] <= y <= by[1] and bz[0] <= z <= bz[1]):
            continue
        o = MESH_HEADER + i * MESH_VERTEX_STRIDE
        out += data[o:o + 24]
        kept += 1
    return kept, bytes(out)


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("--game", default=DEFAULT_GAME)
    ap.add_argument("--map", default="acechemical")
    args = ap.parse_args(argv)

    data_dir = os.path.join(HERE, "data")
    os.makedirs(data_dir, exist_ok=True)

    mesh_name = args.map + ".global.wldmsh"
    _path, mesh = extract(args.game, MAP_LAYER, mesh_name, "/tmp/opencode/gci_cache")
    count, vertices = parse_vertices(mesh)
    dest = os.path.join(data_dir, args.map + ".vertices.bin")
    with open(dest, "wb") as fh:
        fh.write(vertices)
    print("vertices:", count, "->", dest)

    tex_dir = os.path.join(HERE, "data", "textures")
    os.makedirs(tex_dir, exist_ok=True)
    gallery = []
    for tex in SAMPLE_TEXTURES:
        src, _ = extract(args.game, TEXTURE_LAYER, tex, "/tmp/opencode/gci_cache")
        texr.convert(src, tex_dir)
        gallery.append({"name": os.path.splitext(tex)[0],
                        "file": os.path.splitext(tex)[0] + ".png"})
    with open(os.path.join(tex_dir, "gallery.json"), "w") as fh:
        import json
        json.dump(gallery, fh, indent=1)
    print("textures:", len(gallery), "->", tex_dir)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
