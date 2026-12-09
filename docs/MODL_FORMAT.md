# MODL (`.mdl`) format notes

Source of the facts: direct analysis of models extracted from
`Layer01.Arch01` with `ltar.py`. Observations only, each one checked
against the data.

## Samples inspected

| File | Bytes |
|---|---|
| `env_bubblesphere.mdl` | 443 |
| `levelupcrown01a.mdl` | 484 |
| `fx_global_target.mdl` | 522 |
| `newsrmodel.mdl` | 1,078 |
| `tough_weapons.mdl` | 72,346 |
| `burly_weapons.mdl` | 72,130 |

## What is visible

The file starts with the tag `MODL` followed by a header word that reads
`0x2c` (44) in every sample. After it comes a small set of u32 fields,
then NUL-terminated names, then binary data.

Examples:

- `env_bubblesphere.mdl`: fields `2, 1, 1, 1, 1, 0, 2, 0x2c`, names
  `base`, `Root`.
- `fx_global_target.mdl`: fields `2, 1, 2, 1, 1, 1, 2, 0x34`, names
  `base`, `Null`.
- `tough_weapons.mdl`: fields `0x2200, 0x250, 0x45, 0, 1, 0, 0, 0x3454`,
  names include `mpSprint_Ass...` animation or skin names.

This is the classic LithTech Binary (LTB) node layout: a tagged tree of
named nodes, where each node carries a type, a size and a payload. Mesh
nodes hold vertices and triangles, skin nodes hold bones, anim nodes hold
keyframes, material nodes hold texture references.

## Open questions

1. The exact node record layout (type, size, count, name fields and their
   order).
2. Where vertices, indices, bones and animation tracks live in the tree.
3. How models reference the `.bndl` bundles and `.tex` textures by name.
4. Whether a subset of the 1,190 `.mdl` files (props first, characters
   later) is enough to bring visible content into the game.

## Plan

1. Build a generic LTB node walker that prints the tree of one model.
2. Identify the mesh node by matching a node size against the vertex
   count times a vertex stride.
3. Write `mdl.py` that exports static meshes to glTF, then add skins and
   animations.
