# MESH v2 loader: notes from the decrypted engine

Source: the decrypted `Engine.exe` (see the 2026-12-10 entry in the brain
decisions log), decompiled with Ghidra 12.1.4 through REA. Addresses are
in the dumped image, base 0x400000.

## Key functions

| Function | Role |
|---|---|
| `FUN_00633d2f` | the loader entry |
| `FUN_00633c0e` | header reader |
| `FUN_00633b0e` | computes the two block sizes |
| `FUN_0063f8df` | material and technique table parser |
| `FUN_00633d13` | builds the per-piece table |
| `FUN_006336b7` | reads one piece record |
| `FUN_0063f6b7` | reads one 36-byte vertex stream descriptor |

## Stream order, from the loader assembly

1. `magic` (`MESH`, 0x4853454d as a dword) and `version` (must be 2).
2. Seven u32 header fields, with one variable-length read after the sixth.
3. The material table (`FUN_0063f8df`).
4. The piece table setup (`FUN_00633d13`), sized by header field 0x08.
5. One piece record per entry in that table.

## Header fields

| File offset | Meaning |
|---|---|
| 0x08 | piece count (1 for Ace Chemical) |
| 0x0c | descriptor count (2880), each 40 bytes in the table |
| 0x10 | vertex stream count (6) |
| 0x14 | 38 |
| 0x18 | total vertex and index bytes |
| 0x1c | 0 |
| 0x2c | 2880, repeated for the alignment term |

The vertex-side allocation is `0x0c * 40 + f(0x10, 0x14) + align(0x2c)`,
and the index side is `f(0x0c, 0x14, 0x18, 0x1c)`.

## Material table (FUN_0063f8df)

A count, then per entry:

| Field | Size |
|---|---|
| technique name, NUL terminated | 24 |
| three boolean flags | 3 x u32 |
| pass count | u32 |
| per pass: 16-byte header, then a size-prefixed blob (texture references) | variable |

## Piece record (FUN_006336b7)

| Step | Read |
|---|---|
| 1 | u32 |
| 2 | u32 A, then A bytes |
| 3 | u32 B, then B bytes |
| 4 | u32 N, then N x (u32 K, then K x u32) |
| 5 | u32 C |
| 6 | 6 x 36-byte stream descriptors, written at 24-byte stride |

## What is still open

The block boundaries now reconcile: the header, one piece record, the six
arrays and the descriptor table account for every byte of the file (see
`MESH_FORMAT.md`). The loader reads one piece record per piece and writes
the descriptor table at the end, which is the table that binds index ranges
to vertex ranges.

What remains open is the 32 extra bytes per vertex (uv, tangent, colour and
their packing) and the material id to material name mapping, which needs the
runtime material table built while the engine walks the world objects.
