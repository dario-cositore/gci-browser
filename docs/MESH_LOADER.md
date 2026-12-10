# MESH v2 loader: notes from the decrypted engine

Source: the decrypted `Engine.exe` (see the 2026-12-10 entry in the brain
decisions log), decompiled with Ghidra 12.1.4 through REA. Addresses are
in the dumped image, base 0x400000.

## The loader

`FUN_00633d2f` is the MESH loader, `FUN_00633c0e` reads the header and
`FUN_006336b7` reads one piece record.

Header handling, from the pseudocode:

- It checks `magic == 0x4853454d` ("MESH") and `version == 2`.
- `FUN_00633c0e` reads seven u32 fields into the loader object at +4, +8,
  +0xc, +0x10, +0x14, +0x18 and +0x1c, with one variable-length read in
  between (before +0x1c).
- `FUN_00633b0e` computes two allocation sizes from those fields, one for
  the vertex side (`+8 * 0x28`, plus a term from +0xc and +0x10, plus an
  aligned term from +0x1c) and one for the index side (from +8, +0x10,
  +0x14, +0x18). `0x28` is 40, so the per-submesh descriptor is 40 bytes.
- The stream then holds the two blocks, and the piece loop follows. The
  loop count comes from +4.

## Piece record grammar (from the assembly)

Each piece record reads, in this exact order:

| Step | Read | Stored at |
|---|---|---|
| 1 | u32 | local |
| 2 | u32 A, then A bytes | loader +0x1c |
| 3 | u32 B, then B bytes | loader +0x18 |
| 4 | u32 N | local |
| 5 | N times: u32 K, then K * 4 bytes | table |
| 6 | u32 C | loader +8 |
| 7 | 6 times: 36 bytes each | table, at 24-byte stride |

Step 7 runs `[loader +0xc]` times, which is 6 for Ace Chemical, and each
call reads 36 bytes (`FUN_0063f6b7`) while the destination advances by 24
bytes.

## What is still open

The counts in the stream do not yet reconcile with the file layout. The
MESH tail (the 103,864 bytes after the index block) and the 3,959,592
byte block after the vertices both fail the grammar at every tested
offset. So either the stream is interleaved differently from the assumed
layout, or the reader decodes bytes we have not accounted for.

Next steps, in order:

1. Recover the exact read order of `FUN_00633d2f` from its assembly,
   including every call to the stream reader.
2. Identify the stream reader object (a vtable, so the reads can be
   counted) and whether it consumes padding between blocks.
3. Reconcile counts: the header values, the 40-byte descriptor stride,
   and the actual block sizes.
