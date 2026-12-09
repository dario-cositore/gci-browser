# Gotham City Impostors F2P: feasibility of a browser project

Date: 2026-12-09. Target folder: `/home/dario/workspace-v2/games/Try`.
Evidence: the shipped Steam build at
`/home/dario/.local/share/Steam/steamapps/common/Gotham City Impostors F2P/`,
inspected with REA (PE inspection) and direct data analysis of the archives.

## 1. What the folder contains

| Piece | Detail |
|---|---|
| Engine | LithTech (Monolith Productions), 2011 build, 32-bit Windows |
| Physics | Havok |
| UI | Scaleform GFx |
| Video | Bink (`BIKi`), 85 clips in the archives plus the menu videos on disk |
| Platform | Steamworks |
| Game code | `Game/GameClient.dll` (8.8 MB), `Game/GameServer.dll` (4.7 MB) |

Content ships in six `Layer0N.Arch01` archives: **6.76 GB stored, 10.04 GB
uncompressed, 29,446 entries.**

Top of the inventory by extension:

| Ext | Count | What it is |
|---|---|---|
| .wav | 11,836 | sound effects and voice |
| .tex | 8,683 | textures (`TEXR` v2) |
| .bndl | 5,987 | LithTech asset bundles |
| .mdl | 1,190 | models (`MODL`) |
| .inst | 247 | object instances |
| .anim | 129 | animation data |
| .fxp / .snd / .vid | 99 / 90 / 85 | particle FX, sound defs, video |
| .mesh | 80 | static meshes |
| .wld / .wldmsh / .wldclnt | 9 / 9 / 9 | the nine maps |
| .gamedb / .strdb | 11 / 11 | game rules and localization |

The nine maps are acechemical, amusementmile, crimealley, gothampower,
thedocks, tutorial, 25thfloor, eastend and asylum.

## 2. What this pass proved

The `LTAR` v3 archive format was reversed from the shipped data: a 0x34
header, a shared-suffix name table, 32-byte records and 4-byte-aligned
chunked zlib payloads. `ltar.py` in this folder implements the reader, and
every one of the 29,446 entries extracts byte-exact against its declared
size.

PE-level inspection of `Engine.exe` succeeded through REA. Deep
decompilation of the engine is blocked: the executable is Steam DRM
wrapped (`.text` entropy 8.00, entry point inside the `.bind` section), so
its code is encrypted on disk and only decrypts when Steam launches the
game. Ghidra 12.1.4 is installed on this machine and works through REA,
and the unwrapped `GameClient.dll` and `GameServer.dll` remain fully
analyzable.

## 3. Three meanings of "browser port"

**Tier A: asset museum.** A browser viewer of models, textures, sounds and
maps from the game. Fully feasible with the extraction that already works.
The work is format conversion (see below), with no game code involved.

**Tier B: playable remake.** One map, the weapons and gadgets, bots, the
HUD, local or small-server multiplayer. This is the realistic fan-project
scope, and it matches what "Azeroth Survivors" style projects are: a new
game built on the original's identity and assets. It needs a full gameplay
reimplementation.

**Tier C: faithful multiplayer recreation.** All nine maps, all weapons,
psych profiles and costumes, the original game modes, matchmaking and a
server backend. Technically possible and very large.

Running the original binaries in the browser is not a tier. It is a 32-bit
Windows D3D9 game with Havok and Steamworks, so emulation would be
impractical even before multiplayer.

## 4. Technical path

Asset conversion (Tier A and B share it):

| Source | Target | Difficulty |
|---|---|---|
| `.wav` | direct | none |
| `.tex` (TEXR, DXT inside) | PNG / KTX2 | medium, well-scoped |
| `.mdl` (MODL / LTB) | glTF | medium to hard: meshes, skeletons, anim trees |
| `.wld` + `.wldmsh` | scene graph, collision, lightmaps | hard, the biggest asset task |
| `.vid` / `.vib` (Bink) | MP4 via ffmpeg | easy |
| `.strdb` / `.gamedb` | JSON | medium |
| `.bndl` | container to unpack first | medium |

Runtime for Tier B: three.js or PlayCanvas for rendering, Rapier for
physics, a Colyseus or plain WebSocket server for multiplayer, and the
weapon and mode rules rebuilt from `GameClient.dll` as the reference. REA
with a 12.1.x Ghidra can decompile the weapon database, the mode rules and
the netcode message shapes, which removes most guesswork.

## 5. Effort estimate

| Step | Estimate |
|---|---|
| Extractor and converters (textures, models, audio) | days to two weeks |
| Map pipeline for one map | one to three weeks |
| Tier A viewer | days after the converters |
| Tier B vertical slice (one map, core weapons, bots, HUD) | one to three months of focused work |
| Full multiplayer (Tier C) | a year or more |

The bottleneck is gameplay reconstruction. Asset extraction, usually the
reason such ports die, is already solved here.

## 6. Legal position

This project is a local-only edit for testing purposes. Nothing is distributed,
so there is no takedown exposure. The assets, characters and code belong to
Warner Bros. Discovery and Monolith, and that only matters if a build ever
leaves this machine: a public release with original assets can receive a
takedown, and fan projects of Warner properties have received them. The safe
public options, if one is ever wanted, are original assets in the same spirit,
or a viewer limited to content the player already owns.

## 7. Recommendation

1. Keep the project private for now, and treat `ltar.py` as the base.
2. Build the converters in order, starting with textures, then sounds,
   models and maps.
3. Decide the tier with the first playable map in view. Tier B is the
   sweet spot.
4. If the gameplay code should drive the remake, get Ghidra 12.1.4 in place
   so REA can decompile `GameClient.dll` and `GameServer.dll`.

## 8. Open questions

- Which tier to target (A, B or C).
- Whether to install Ghidra 12.1.4 for deep analysis of the game code.
- Whether the project stays private or aims at a public release.
