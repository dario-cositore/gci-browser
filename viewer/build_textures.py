#!/usr/bin/env python3
"""Convert a curated set of GCI textures into viewer/data/textures.

Searches every archive layer for each name, converts TEXR to PNG with
texr.py, and writes gallery.json for the texture browser page.

Usage: python3 viewer/build_textures.py [--game PATH]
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

LAYERS = [f"Layer{i:02d}.Arch01" for i in range(1, 7)]

WANTED = [
    # interface
    "hudassets.tex", "equipframe.tex", "menuselection.tex", "console_font.tex",
    "mainmenu_tempart.tex", "mainmenu_tempart_joker.tex", "menubgtextures.tex",
    "challengeicons.tex", "fail.tex", "nav_arrow.tex", "keypadbutton_d.tex",
    "interactioncircle.tex",
    # characters and teams
    "teamjokerz.tex", "magcover_jokerz.tex", "penguin_d_xdet.tex",
    # weapons and gadgets
    "semiautopistol.tex", "shotgun.tex", "penetrate_rifle.tex",
    "icon_bundle_weapon_pro.tex", "icon_bundle_gadget_pro.tex",
    # environment
    "buildingdetails01_d_xdet.tex", "conduitcover_d_xdet.tex",
]


def find_and_extract(game, name, outdir):
    for layer in LAYERS:
        path = os.path.join(game, layer)
        if not os.path.exists(path):
            continue
        arch = Archive(path)
        try:
            for rec in arch.records:
                if rec["name"] == name:
                    data = arch.read(rec)
                    dest = os.path.join(outdir, "src", name)
                    os.makedirs(os.path.dirname(dest), exist_ok=True)
                    with open(dest, "wb") as fh:
                        fh.write(data)
                    return dest
        finally:
            arch.close()
    return None


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("--game", default=DEFAULT_GAME)
    args = ap.parse_args(argv)

    tex_dir = os.path.join(HERE, "data", "textures")
    os.makedirs(tex_dir, exist_ok=True)
    gallery = []
    for name in WANTED:
        src = find_and_extract(args.game, name, tex_dir)
        if not src:
            print("missing:", name)
            continue
        try:
            texr.convert(src, tex_dir)
        except Exception as exc:
            print("failed:", name, exc)
            continue
        stem = os.path.splitext(name)[0]
        gallery.append({"name": stem, "file": stem + ".png"})
    with open(os.path.join(tex_dir, "gallery.json"), "w") as fh:
        json.dump(gallery, fh, indent=1)
    print("textures:", len(gallery))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
