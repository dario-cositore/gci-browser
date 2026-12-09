#!/usr/bin/env python3
"""TEXR v2 texture converter for Gotham City Impostors F2P.

A TEXR file is a 12-byte wrapper around a complete DDS file:

    0x00  char[4]  "TEXR"
    0x04  u32      version, 2
    0x08  u32      0
    0x0c  ...      a standard DDS file (DXT1 / DXT3 / DXT5, optional mips)

The converter writes the embedded DDS out as-is and, unless --dds-only is
given, also renders a PNG of the top mip through ffmpeg.

Usage:
  python3 texr.py <file.tex | directory> <outdir> [--dds-only]
"""

import argparse
import os
import shutil
import struct
import subprocess
import sys


def texr_to_dds(path):
    with open(path, "rb") as fh:
        data = fh.read()
    if len(data) < 12 + 128 or data[:4] != b"TEXR":
        raise ValueError("not a TEXR file: " + path)
    version, _zero = struct.unpack("<II", data[4:12])
    if version != 2:
        raise ValueError(f"unsupported TEXR version {version}: {path}")
    dds = data[12:]
    if dds[:4] != b"DDS ":
        raise ValueError("embedded payload is not DDS: " + path)
    return dds


def dds_info(dds):
    height, width = struct.unpack("<II", dds[12:20])
    mips = struct.unpack("<I", dds[28:32])[0]
    fourcc = dds[84:88].decode("ascii", "replace")
    return width, height, mips, fourcc


def dds_to_png(dds_path, png_path):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg not found, use --dds-only")
    cmd = [ffmpeg, "-y", "-loglevel", "error", "-i", dds_path, png_path]
    subprocess.run(cmd, check=True)


def convert(path, outdir, dds_only=False):
    dds = texr_to_dds(path)
    w, h, mips, fourcc = dds_info(dds)
    stem = os.path.splitext(os.path.basename(path))[0]
    os.makedirs(outdir, exist_ok=True)
    dds_path = os.path.join(outdir, stem + ".dds")
    with open(dds_path, "wb") as fh:
        fh.write(dds)
    line = f"{stem}: {w}x{h} {fourcc} mips={mips}"
    if not dds_only:
        png_path = os.path.join(outdir, stem + ".png")
        dds_to_png(dds_path, png_path)
        line += " -> " + png_path
    print(line)


def main(argv):
    ap = argparse.ArgumentParser(description="convert TEXR textures to DDS/PNG")
    ap.add_argument("source", help="a .tex file or a directory of them")
    ap.add_argument("outdir")
    ap.add_argument("--dds-only", action="store_true")
    args = ap.parse_args(argv)

    if os.path.isdir(args.source):
        files = [os.path.join(args.source, n) for n in sorted(os.listdir(args.source))
                 if n.lower().endswith(".tex")]
    else:
        files = [args.source]
    if not files:
        print("no .tex files found", file=sys.stderr)
        return 1
    failed = 0
    for f in files:
        try:
            convert(f, args.outdir, args.dds_only)
        except Exception as exc:  # keep going on a bad file
            failed += 1
            print("FAIL", f, exc, file=sys.stderr)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
