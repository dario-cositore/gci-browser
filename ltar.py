#!/usr/bin/env python3
"""LithTech LTAR v3 archive reader for Gotham City Impostors F2P.

Format notes (reversed from the shipped archives and verified against
the declared entry sizes):

  header (0x34 bytes)
    0x00  char[4]  "LTAR"
    0x04  u32      version, 3
    0x08  u32      name-area extent; the entry table starts at 0x34 + this - 4
    0x0c  u32      unknown (varies per layer)
    0x10  u32      entry count
    0x14  u32      1     0x18 u32 0     0x1c u32 1
    0x20  byte[16] guid
    0x30  u32      0

  name table, from 0x34 to the entry table: NUL-terminated strings.
  Names share suffixes, so an entry's name offset may point into the
  middle of another name. A full name is found by walking back to the
  previous NUL.

  entry table: entry_count records of 32 bytes, little endian:
    u32 name_offset (relative to 0x34)
    u64 data_offset
    u32 stored_size      u32 unknown
    u32 size             u32 unknown
    u32 flags            (0 = stored raw, 9 = chunked zlib)

  data: when flags == 9 the payload is a sequence of blocks, each
  starting on a 4-byte boundary:
    u32 compressed_size  u32 uncompressed_size  byte[compressed_size]
  A block whose bytes are not a zlib stream is stored as-is.

Usage:
  python3 ltar.py info   <Layer01.Arch01>
  python3 ltar.py list   <Layer01.Arch01> [substring]
  python3 ltar.py extract <Layer01.Arch01> <name-substring> <outdir>
"""

import argparse
import os
import struct
import sys
import zlib

HEADER_SIZE = 0x34
RECORD_SIZE = 32


class Archive:
    def __init__(self, path):
        self.path = path
        self.file = open(path, "rb")
        self.file_size = os.path.getsize(path)
        h = self.file.read(HEADER_SIZE)
        if len(h) < HEADER_SIZE or h[:4] != b"LTAR":
            raise ValueError("not an LTAR archive: " + path)
        (_magic, self.version, self._name_extent, self._u0c,
         self.entry_count, *_rest) = struct.unpack("<4sI6I", h[:0x20])
        self._table_start = self._find_table()
        self._names = self._read_names()
        self._records = self._read_records()

    # -- layout ---------------------------------------------------------
    def _find_table(self):
        """The table normally starts at 0x34 + name_extent - 4; validate
        and fall back to a scan if a future build moves it."""
        candidate = HEADER_SIZE + self._name_extent - 4
        if self._table_valid(candidate):
            return candidate
        for delta in range(-4096, 4097, 1):
            if self._table_valid(candidate + delta):
                return candidate + delta
        raise ValueError("entry table not found in " + self.path)

    def _table_valid(self, start):
        if start < HEADER_SIZE or start + RECORD_SIZE * self.entry_count > self.file_size:
            return False
        self.file.seek(start)
        raw = self.file.read(RECORD_SIZE * min(self.entry_count, 32))
        for i in range(0, len(raw) - RECORD_SIZE + 1, RECORD_SIZE):
            name, off, stored, _b, size, _c, flags = struct.unpack(
                "<IQIIIII", raw[i:i + RECORD_SIZE])
            if name >= self._name_extent:
                return False
            if off >= self.file_size or flags not in (0, 9):
                return False
            if stored > self.file_size or size > 4 * self.file_size:
                return False
        return True

    def _read_names(self):
        self.file.seek(HEADER_SIZE)
        return self.file.read(self._table_start - HEADER_SIZE)

    def _read_records(self):
        self.file.seek(self._table_start)
        raw = self.file.read(RECORD_SIZE * self.entry_count)
        out = []
        for i in range(self.entry_count):
            name, off, stored, _b, size, _c, flags = struct.unpack(
                "<IQIIIII", raw[i * RECORD_SIZE:(i + 1) * RECORD_SIZE])
            out.append({
                "name": self._full_name(name),
                "offset": off,
                "stored_size": stored,
                "size": size,
                "flags": flags,
            })
        return out

    def _full_name(self, offset):
        if offset >= len(self._names):
            return "?"
        start = self._names.rfind(b"\x00", 0, offset) + 1
        end = self._names.find(b"\x00", offset)
        return self._names[start:end].decode("ascii", "replace")

    # -- public ---------------------------------------------------------
    @property
    def records(self):
        return self._records

    def read(self, record):
        self.file.seek(record["offset"])
        blob = self.file.read(record["stored_size"])
        if record["flags"] == 0:
            return blob
        out = bytearray()
        pos = 0
        while pos + 8 <= len(blob):
            pos = (pos + 3) // 4 * 4
            if pos + 8 > len(blob):
                break
            csize, _usize = struct.unpack("<II", blob[pos:pos + 8])
            if csize == 0 or pos + 8 + csize > len(blob):
                break
            data = blob[pos + 8:pos + 8 + csize]
            try:
                out += zlib.decompress(data)
            except zlib.error:
                out += data
            pos += 8 + csize
        return bytes(out)

    def close(self):
        self.file.close()


def main(argv):
    ap = argparse.ArgumentParser(description="LithTech LTAR v3 reader")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p_info = sub.add_parser("info")
    p_info.add_argument("archive")

    p_list = sub.add_parser("list")
    p_list.add_argument("archive")
    p_list.add_argument("filter", nargs="?", default="")

    p_ext = sub.add_parser("extract")
    p_ext.add_argument("archive")
    p_ext.add_argument("filter")
    p_ext.add_argument("outdir")

    args = ap.parse_args(argv)
    arch = Archive(args.archive)
    try:
        if args.cmd == "info":
            print("archive:   ", arch.path)
            print("version:   ", arch.version)
            print("entries:   ", arch.entry_count)
            print("table at:  ", hex(arch._table_start))
            total = sum(r["size"] for r in arch.records)
            print("uncompressed:", total, "bytes")
        elif args.cmd == "list":
            for r in arch.records:
                if args.filter.lower() in r["name"].lower():
                    print(f'{r["size"]:>12}  {r["name"]}')
        elif args.cmd == "extract":
            hits = [r for r in arch.records if args.filter.lower() in r["name"].lower()]
            if not hits:
                print("no entry matches", args.filter, file=sys.stderr)
                return 1
            for r in hits:
                safe = r["name"].replace("\\", "/").lstrip("/")
                dest = os.path.join(args.outdir, safe)
                os.makedirs(os.path.dirname(dest) or args.outdir, exist_ok=True)
                with open(dest, "wb") as fh:
                    fh.write(arch.read(r))
                print("wrote", dest, r["size"], "bytes")
    finally:
        arch.close()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
