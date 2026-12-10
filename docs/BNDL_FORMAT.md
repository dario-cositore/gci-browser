# BNDL v3 format notes

Source: `acechemical_0000.bndl` (72,563,376 bytes) extracted from
`Layer04.Arch01`, the bundle that carries one map's textures. Checked by
`viewer/build_map_textures.py`, which extracts every entry and converts it.

## Header (0x18 bytes)

| Offset | Value in acechemical | Meaning |
|---|---|---|
| 0x00 | `BNDL` | magic |
| 0x04 | 3 | version |
| 0x08 | 56,092 | unknown |
| 0x0c | 0 | unknown |
| 0x10 | 0 | unknown |
| 0x14 | 1,050 | texture count |

## Name table

Starts at 0x18 and runs to the first texture. Each entry is a NUL
terminated path, padded with zeros to a 4-byte boundary:

```
materials\0dev\detailtex\normal\detailtex_rough_07_n.tex\0\0\0\0
prefabs\chemicalplant\cratechemical\source\cratechem_01_d.tex\0...
```

The last name ends exactly where the first texture starts
(0xdb3c, 56,124 bytes in).

## Texture data

One `TEXR` blob per name, in the same order, back to back until the end of
the file. A TEXR blob is a 12-byte wrapper around a complete DDS file
(`texr.py` documents the wrapper): 1,050 names, 1,050 `TEXR` magics and
1,050 `DDS ` magics were counted, and every blob converts. The blob length
is the distance to the next `TEXR`, so no length field is needed.

The textures are the usual material set: `_d` diffuse, `_n` normal, `_s`
specular, `_ssb` subsurface and so on, all under `materials\`,
`prefabs\`, `models\` and `fx\`.

## What is not known

The header fields at 0x08, 0x0c and 0x10. The 0x08 value is close to the
first texture offset but does not equal it (56,092 against 56,124), so it is
not a plain offset.
