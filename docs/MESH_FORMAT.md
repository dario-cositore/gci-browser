# MESH v2 (`.wldmsh`) format notes

Source of the facts: direct analysis of `acechemical.global.wldmsh`
(59,187,896 bytes) extracted from `Layer04.Arch01`, plus the decrypted
engine loader notes in `MESH_LOADER.md`. Every claim below was checked
against the data with `viewer/build_mesh.py --check`, which asserts them
before it writes anything.

## Container

`MESH` v2, read as a single blob. The `.wldmsh` file is the render mesh of a
map. The `.wld` file next to it is the WorldEdit object database (`WLDP`
v129), `.wldclnt` is the client attribute overrides (`WLDC` v129) and
`.wldsrvr` the server copy.

## Header (0x2c bytes)

| Offset | Value in acechemical | Meaning |
|---|---|---|
| 0x00 | `MESH` | magic |
| 0x04 | 2 | version |
| 0x08 | 1 | piece count |
| 0x0c | 2880 | submesh descriptor count |
| 0x10 | 6 | vertex stream count |
| 0x14 | 38 | vertex stream descriptor size |
| 0x18 | 59,083,976 | vertex bytes + index bytes |
| 0x1c..0x28 | 0 | unknown |
| 0x28 | 0 | unknown |

## Piece record

The header is followed by one piece record per piece (one here):

| Field | Value | Meaning |
|---|---|---|
| u32 | 2880 | submesh count, same as 0x0c |
| u32 A | 55,124,384 | vertex block bytes |
| u32 B | 3,959,592 | index block bytes |
| A bytes | | vertex block |
| B bytes | | index block |
| u32 N | 6 | array count, six `(u32 K, K x u32)` arrays follow |
| u32 C | 2880 | descriptor count |
| C x 36 bytes | | submesh descriptor table, the last bytes of the file |

The file size adds up exactly: 0x38 + A + B + 4 + 176 + 4 + 103,680.

## Vertex buffer (proven)

Starts at 0x38, 55,124,384 bytes, stride 56, so 984,364 vertices.

| Field | Size |
|---|---|
| position, 3 x f32 | 12 |
| normal, 3 x f32 | 12 |
| vertex extras | 32 |

Evidence: at stride 56 the normal slot is a unit vector for every sampled
vertex (5000 of 5000), and positions stay in a plausible map range. Roughly
4 percent of the records are sentinels (non-finite or absurd values), so an
extractor must filter them. The 32 extra bytes are not decoded yet: read as
eight f32 they mix huge values with signed unit-range values, so they carry
packed data such as uv, tangent and colour in a layout that is still open.

## Index buffer (proven)

At 0x38 + 55,124,384: 1,979,796 u16 indices, 659,932 triangles, three
indices per triangle, in descriptor order. Each submesh uses a contiguous
slice of it.

## Submesh descriptor table (proven)

2880 records of 9 u32 fields at the end of the file.

| Field | Meaning |
|---|---|
| field0 | offset of the submesh range inside the u16 window |
| field1 | vertices referenced by the submesh |
| field2 | first u16 index, cumulative |
| field3 | base of the u16 window |
| field4 | triangle count |
| field5 | material id, 0..692 |
| field6, field7 | unknown, 0 in every record |
| field8 | stream id, 0..5 |

How vertices resolve: the submesh references global vertices
`field3 + index`, and the referenced range is exactly
`[field3 + field0, field3 + field0 + field1)`. The window base `field3`
exists because indices are u16, so one submesh can only address a 64 KiB
window of the 984,364 vertex buffer.

The checks behind the table:

- `field2[i+1] = field2[i] + 3 * field4[i]` for every neighbouring pair,
  and the last range ends at 1,979,796. The triangle count is exact.
- For every submesh, `min(index) >= field0` and `max(index) = field0 + field1 - 1`.
  All 2880 records pass, so the range is used completely and never overrun.
- Inside a run of equal stream id, `field3 + field0` chains exactly:
  the next start is the previous start plus `field1` (2863 of 2863 pairs),
  and the last range ends at 984,364, the vertex count.
- Sum of `field1` is 960,833, which is 23,531 short of 984,364 because the
  ranges restart their window now and then and the chain test only holds
  inside a stream run.

field0 is a window offset. Record 2 starts with field0 = 494, the vertex
count of record 1, while field3 stays 0. The base that renders correctly is
field3, checked by comparing candidates on spatial spread (median submesh
bounding box 894 cm for field3 against 1,159 cm for field3+field0 and
1,737 cm for no base) and on shared edges (46 percent of edges are used by
exactly two triangles with field3, against 12.7 percent with raw indices).

## Practical consequences

- `viewer/build_mesh.py` parses the file, asserts the checks above, and
  writes the index preserving vertex block, `triangles.bin` (u32 global
  indices) and a per material range table.
- 636,650 of the 659,932 triangles survive; 23,282 reference sentinel
  vertices and are dropped.
- `viewer/main.js` draws the result as a three.js mesh with one material
  slot per material id. `viewer/check_mesh.py` renders fixed views offline
  for a quick visual check without a browser.
- Material names are not in the `.wldmsh`: its material table count is 0.
  The `.wld` references 965 distinct `.mat` names (406 lightmap materials
  and 559 others) and the map bundle carries 1,050 textures, so the exact
  material id to name mapping needs the engine's runtime material table,
  built while it walks the world objects. That walk is the next task.
