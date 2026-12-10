#!/usr/bin/env python3
"""Build the triangle data the viewer loads.

Parses a MESH v2 global render mesh (`.wldmsh`, format in
docs/MESH_FORMAT.md), checks the descriptor invariants that were proven
against Ace Chemical, and writes:

  viewer/data/<map>.mesh-vertices.bin  source vertex block, 56-byte stride,
                                      index preserving (position, normal,
                                      32 bytes of extras)
  viewer/data/<map>.triangles.bin      u32 x 3 per triangle, global vertex
                                      indices, one entry per surviving
                                      triangle
  viewer/data/<map>.mesh.json         counts, per material ranges, skipped
                                      triangles

Triangles that reference a sentinel vertex (non-finite or absurd position)
are dropped, and the material ranges are written after that filter so they
stay correct.

Usage:
  python3 viewer/build_mesh.py [--map acechemical] [--game PATH]
  python3 viewer/build_mesh.py --mesh ~/.cache/gci-dump/maps/acechemical.global.wldmsh

The default game install is the Steam path used by build_data.py.
"""

import argparse
import json
import math
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)

from ltar import Archive  # noqa: E402

DEFAULT_GAME = ("/home/dario/.local/share/Steam/steamapps/common/"
                "Gotham City Impostors F2P")
MAP_LAYER = "Layer04.Arch01"
VERTEX_STRIDE = 56
POSITION_LIMIT = 1e6


class Mesh:
    """One MESH v2 blob: header, one piece record and the descriptor table."""

    def __init__(self, data):
        if data[:4] != b"MESH":
            raise ValueError("not a MESH blob")
        self.data = data
        self.version = struct.unpack_from("<I", data, 4)[0]
        if self.version != 2:
            raise ValueError("unsupported MESH version %d" % self.version)
        # header fields: 0x08 piece count, 0x0c descriptor count,
        # 0x10 vertex stream count, 0x14 stream descriptor size,
        # 0x18 vertex plus index bytes, 0x2c alignment/count repeated
        self.piece_count = struct.unpack_from("<I", data, 8)[0]
        self.descriptor_count = struct.unpack_from("<I", data, 0x0c)[0]
        self.stream_count = struct.unpack_from("<I", data, 0x10)[0]
        self.stream_size = struct.unpack_from("<I", data, 0x14)[0]
        self.geometry_bytes = struct.unpack_from("<I", data, 0x18)[0]

        # piece record: u32 count, u32 vertex bytes, u32 index bytes, blocks
        self.submesh_count, self.vertex_bytes, self.index_bytes = \
            struct.unpack_from("<3I", data, 0x2c)
        self.vertex_offset = 0x38
        self.index_offset = self.vertex_offset + self.vertex_bytes
        p = self.index_offset + self.index_bytes

        # arrays after the index block
        n = struct.unpack_from("<I", data, p)[0]
        p += 4
        self.arrays = []
        for _ in range(n):
            k = struct.unpack_from("<I", data, p)[0]
            p += 4
            self.arrays.append(struct.unpack_from("<%dI" % k, data, p))
            p += 4 * k
        c = struct.unpack_from("<I", data, p)[0]
        p += 4
        if c != self.descriptor_count:
            raise ValueError("descriptor count mismatch: %d vs %d"
                             % (c, self.descriptor_count))
        self.descriptors = [struct.unpack_from("<9I", data, p + i * 36)
                            for i in range(c)]
        if p + c * 36 != len(data):
            raise ValueError("trailing bytes after the descriptor table")

        self.vertex_count = self.vertex_bytes // VERTEX_STRIDE
        self.index_count = self.index_bytes // 2

    def vertices(self):
        """Yield (position, normal) per vertex, sentinels included."""
        for i in range(self.vertex_count):
            o = self.vertex_offset + i * VERTEX_STRIDE
            yield struct.unpack_from("<6f", self.data, o)

    def check(self):
        """Assert the descriptor invariants; return a report dict."""
        d = self.descriptors
        n = len(d)
        triangles = sum(x[4] for x in d)
        if triangles * 3 != self.index_count:
            raise ValueError("triangle count %d does not fill %d indices"
                             % (triangles, self.index_count))
        for i in range(n - 1):
            if d[i + 1][2] != d[i][2] + 3 * d[i][4]:
                raise ValueError("index chain breaks at descriptor %d" % i)
        if d[-1][2] + 3 * d[-1][4] != self.index_count:
            raise ValueError("index chain does not end at the index count")
        if d[-1][3] + d[-1][0] + d[-1][1] != self.vertex_count:
            raise ValueError("vertex chain does not end at the vertex count")

        # every submesh reads exactly [field0, field0+field1) from its base
        for i, x in enumerate(d):
            f0, f1, f2, f3, f4 = x[:5]
            if f4 == 0:
                continue
            idx = struct.unpack_from("<%dH" % (3 * f4), self.data,
                                     self.index_offset + 2 * f2)
            if min(idx) < f0 or max(idx) != f0 + f1 - 1:
                raise ValueError("descriptor %d index range is not "
                                 "[%d, %d)" % (i, f0, f0 + f1))

        # inside a run of equal stream id (field8) the ranges tile exactly
        chain_ok = chain_total = 0
        for i in range(n - 1):
            if d[i][8] != d[i + 1][8]:
                continue
            chain_total += 1
            if d[i + 1][3] + d[i + 1][0] == d[i][3] + d[i][0] + d[i][1]:
                chain_ok += 1
        if chain_total and chain_ok != chain_total:
            raise ValueError("vertex chain breaks inside a stream run")

        return {
            "descriptors": n,
            "triangles": triangles,
            "vertices": self.vertex_count,
            "streams": sorted(set(x[8] for x in d)),
            "materials": len(set(x[5] for x in d)),
            "chain_inside_stream": [chain_ok, chain_total],
        }

    def build(self):
        """Return (kept triangles, per material ranges, stats)."""
        valid = []
        for i in range(self.vertex_count):
            o = self.vertex_offset + i * VERTEX_STRIDE
            x, y, z = struct.unpack_from("<3f", self.data, o)
            valid.append(all(math.isfinite(v) and abs(v) < POSITION_LIMIT
                             for v in (x, y, z)))

        out = []
        materials = {}
        skipped = 0
        for x in self.descriptors:
            f0, f1, f2, f3, f4, f5 = x[:6]
            idx = struct.unpack_from("<%dH" % (3 * f4), self.data,
                                     self.index_offset + 2 * f2)
            kept = []
            for t in range(f4):
                a, b, c = idx[3 * t], idx[3 * t + 1], idx[3 * t + 2]
                ga, gb, gc = f3 + a, f3 + b, f3 + c
                if valid[ga] and valid[gb] and valid[gc]:
                    kept.append((ga, gb, gc))
                else:
                    skipped += 1
            if not kept:
                continue
            first = len(out)
            out.extend(kept)
            entry = materials.setdefault(f5, {"id": f5, "first": first,
                                              "triangles": 0})
            entry["triangles"] += len(kept)

        stats = {"triangles": len(out), "skipped": skipped,
                 "vertices": self.vertex_count}
        return out, materials, stats


def extract(game, layer, name):
    path = os.path.join(game, layer)
    arch = Archive(path)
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
    ap.add_argument("--mesh", help="use an already extracted .wldmsh")
    ap.add_argument("--check", action="store_true",
                    help="verify the descriptor invariants and stop")
    args = ap.parse_args(argv)

    if args.mesh:
        data = open(os.path.expanduser(args.mesh), "rb").read()
    else:
        data = extract(args.game, MAP_LAYER, args.map + ".global.wldmsh")

    mesh = Mesh(data)
    report = mesh.check()
    print("checked:", json.dumps(report, sort_keys=True))
    if args.check:
        return 0

    triangles, materials, stats = mesh.build()
    print("triangles kept: %(triangles)d, skipped for sentinel vertices: "
          "%(skipped)d, vertices: %(vertices)d" % stats)

    data_dir = os.path.join(HERE, "data")
    os.makedirs(data_dir, exist_ok=True)

    # index preserving vertex block, so u32 indices stay meaningful
    vdest = os.path.join(data_dir, args.map + ".mesh-vertices.bin")
    with open(vdest, "wb") as fh:
        fh.write(data[mesh.vertex_offset:
                      mesh.vertex_offset + mesh.vertex_bytes])

    tdest = os.path.join(data_dir, args.map + ".triangles.bin")
    with open(tdest, "wb") as fh:
        for tri in triangles:
            fh.write(struct.pack("<3I", *tri))

    mdest = os.path.join(data_dir, args.map + ".mesh.json")
    with open(mdest, "w") as fh:
        json.dump({
            "map": args.map,
            "vertexCount": mesh.vertex_count,
            "vertexStride": VERTEX_STRIDE,
            "triangleCount": len(triangles),
            "indexCount": len(triangles) * 3,
            "skippedTriangles": stats["skipped"],
            "descriptors": report["descriptors"],
            "materials": sorted(materials.values(), key=lambda m: m["id"]),
        }, fh, indent=1)

    print("wrote", vdest)
    print("wrote", tdest)
    print("wrote", mdest)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
