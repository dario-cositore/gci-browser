#!/usr/bin/env python3
"""Extract the textures a map bundle carries and convert them to PNG.

The map's textures live in ``<map>_0000.bndl`` inside the map layer. The
file is a name table followed by one TEXR blob per name, in the same order
(see docs/BNDL_FORMAT.md). Every entry is written as a .tex file under
viewer/data/textures/<map>/, converted to DDS and PNG next to it, and a
curated subset is listed in gallery.json for the viewer.

Usage:
  python3 viewer/build_map_textures.py [--map acechemical] [--game PATH]
"""

import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)

from ltar import Archive  # noqa: E402
import texr  # noqa: E402

DEFAULT_GAME = ("/home/dario/.local/share/Steam/steamapps/common/"
                "Gotham City Impostors F2P")
MAP_LAYER = "Layer04.Arch01"

# names the viewer gallery shows, matched by substring against the texture
# path, first match wins, so the gallery is stable when the bundle changes
GALLERY = [
    ("chemicalplant/brick/brick05_d", "brick"),
    ("chemicalplant/brick/brickwall01/brickwall01_d", "brick wall"),
    ("chemicalplant/concrete/concwall03_d", "concrete"),
    ("chemicalplant/metal/metalcor/metalcor10c_d", "rusted metal"),
    ("chemicalplant/tile/tileace01/tileace01_d", "tile"),
    ("1decals/graffiti/graffiti_universal05_d", "graffiti"),
    ("1decals/grime/largewall01d_d", "grime decal"),
    ("chemicalplant/windows/windowarch01_d", "window"),
]


def read_bundle(data):
    """Return [(name, texr blob)] from a BNDL v3 file."""
    if data[:4] != b"BNDL":
        raise ValueError("not a BNDL file")
    starts = []
    i = data.find(b"TEXR")
    while i >= 0:
        starts.append(i)
        i = data.find(b"TEXR", i + 4)
    region = data[0x18:starts[0]]
    names = [s.decode() for s in region.split(b"\0")
             if s and all(0x20 <= c <= 0x7e for c in s)]
    if len(names) != len(starts):
        raise ValueError("name table and texture count differ: %d vs %d"
                         % (len(names), len(starts)))
    out = []
    for k, off in enumerate(starts):
        end = starts[k + 1] if k + 1 < len(starts) else len(data)
        out.append((names[k], data[off:end]))
    return out


def extract(game, layer, name):
    arch = Archive(os.path.join(game, layer))
    try:
        for rec in arch.records:
            if rec["name"] == name:
                return arch.read(rec)
    finally:
        arch.close()
    raise SystemExit("entry not found: " + name)


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("--game", default=DEFAULT_GAME)
    ap.add_argument("--map", default="acechemical")
    args = ap.parse_args(argv)

    data = extract(args.game, MAP_LAYER, args.map + "_0000.bndl")
    entries = read_bundle(data)
    print("textures in bundle:", len(entries))

    tex_dir = os.path.join(HERE, "data", "textures", args.map)
    png_dir = os.path.join(HERE, "data", "textures", args.map + "-png")
    os.makedirs(tex_dir, exist_ok=True)
    os.makedirs(png_dir, exist_ok=True)

    converted = []
    for name, blob in entries:
        rel = name.replace("\\", "/")
        src = os.path.join(tex_dir, rel)
        os.makedirs(os.path.dirname(src), exist_ok=True)
        with open(src, "wb") as fh:
            fh.write(blob)
        stem = os.path.splitext(rel)[0].replace("/", "__")
        try:
            dds = texr.texr_to_dds(src)
            dds_path = os.path.join(png_dir, stem + ".dds")
            with open(dds_path, "wb") as fh:
                fh.write(dds)
            texr.dds_to_png(dds_path, os.path.join(png_dir, stem + ".png"))
            converted.append((rel, stem))
        except Exception as exc:  # keep going on one bad texture
            print("FAIL", rel, exc, file=sys.stderr)

    print("converted:", len(converted))
    gallery = []
    for needle, label in GALLERY:
        for rel, stem in converted:
            if needle.lower() in rel.lower():
                gallery.append({"name": label,
                                "file": args.map + "-png/" + stem + ".png"})
                break
    path = os.path.join(HERE, "data", "textures", "gallery.json")
    with open(path, "w") as fh:
        json.dump(gallery, fh, indent=1)
    print("gallery:", len(gallery), "->", path)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
