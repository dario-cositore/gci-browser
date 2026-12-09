# MESH v2 (`.wldmsh`) format notes

Source of the facts: direct analysis of `acechemical.global.wldmsh`
(59,187,896 bytes) extracted from `Layer04.Arch01`. Observations only,
each one checked against the data.

## Container

`MESH` v2, read as a single blob. The `.wldmsh` file is the render mesh of a
map. The `.wld` file next to it is the WorldEdit object database (`WLDP`
v129), and `.wldclnt` is the client attribute overrides (`WLDC` v129).

## Header (0x38 bytes)

| Offset | Value in acechemical | Meaning |
|---|---|---|
| 0x00 | `MESH` | magic |
| 0x04 | 2 | version |
| 0x08 | 1 | unknown |
| 0x0c | 2880 | unknown, repeated at 0x2c; probably the submesh count |
| 0x10 | 6 | unknown |
| 0x14 | 38 | unknown |
| 0x18 | 59,083,976 | vertex bytes + index bytes (exact sum) |
| 0x1c..0x28 | 0 | unknown |
| 0x2c | 2880 | same value as 0x0c |
| 0x30 | 55,124,384 | vertex buffer bytes |
| 0x34 | 3,959,592 | index buffer bytes |

## Vertex buffer (proven)

Starts at 0x38, 55,124,384 bytes, stride 56, so 984,364 vertices.

| Field | Size |
|---|---|
| position, 3 x f32 | 12 |
| normal, 3 x f32 | 12 |
| vertex extras (uv, tangent and similar) | 32 |

Evidence: at stride 56 the normal slot is a unit vector for every sampled
vertex (5000 of 5000), and positions stay in a plausible map range. Roughly
4 percent of the records are sentinels (non-finite or absurd values), so an
extractor must filter them.

## Index buffer (partly proven)

At 0x38 + 55,124,384 there are 3,959,592 bytes that read as u16 pairs where
both halves stay under 65536 for all 989,898 dwords. The consistent reading
is 1,979,796 u16 indices = 659,932 triangles, with indices relative to a
per-submesh vertex base (each submesh is smaller than 64K vertices).

## Open: the submesh table

The per-submesh vertex bases are not yet located. What has been ruled out:

- The 103,864-byte tail after the index block does not parse as 2880
  records with cumulative ranges, and no field in it matches the totals
  984,364 or 1,979,796.
- The per-vertex extra words carry no submesh id and no monotone counter.
- Segmenting the index stream by change detection cannot reconcile the
  vertex total: the best splits overshoot 984,364 by more than 50 percent,
  so vertex ranges are not ordered the way the draw order suggests.

The loader code would settle it, but `Engine.exe` is Steam DRM wrapped
(`.text` entropy 8.00, entry point inside the `.bind` section), so the
engine code cannot be decompiled statically from the installed files.
`GameClient.dll` and `GameServer.dll` are not wrapped and remain open to
analysis.

## Practical consequences

- The viewer draws the vertex cloud, which is exact.
- Real triangles need one of: a decrypted `Engine.exe` (dump from a running
  Proton session), or a smarter reconstruction that uses material grouping
  from the `.wld` object database.
