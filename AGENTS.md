# Agent guide

This file tells AI agents how to work in this repository. Humans get the
same information from README.md and CONTRIBUTING.md.

## What this project is

A browser remake of the retired team shooter Gotham City Impostors. Content
is extracted from a legally owned copy of the original game and converted to
web formats, then a new TypeScript game runs it in three.js. Do not port the
original engine, and do not run the original Windows binaries.

## Layout

- `ltar.py`: LithTech archive reader. Header, shared-suffix name table,
  32-byte records, chunked zlib payloads.
- `texr.py`: TEXR texture converter. A TEXR file is a 12-byte wrapper around
  a DDS file.
- `viewer/`: three.js point cloud viewer and `build_data.py`, the data
  pipeline entry point.
- `game/`: the playable game. Vite, TypeScript, three.js.
- `docs/`: feasibility study and format notes. Read `docs/MESH_FORMAT.md`
  before touching map geometry.

## Commands

Run from the repository root unless noted.

```bash
# data pipeline (needs the game install)
python3 viewer/build_data.py --game "/path/to/Gotham City Impostors F2P"

# viewer
python3 -m http.server 8781 --bind 127.0.0.1

# game
cd game
npm install
npm run dev          # http://127.0.0.1:5173
npx tsc              # strict typecheck, must pass
node test/raycast.test.ts   # unit tests (Node runs TS natively)
```

## Rules

- Never commit extracted game content. `viewer/data/`, `game/public/data/`
  and anything under the game install are ignored on purpose. A pull request
  containing game assets is rejected.
- Keep the code original. Do not copy code from the game binaries or from
  other fan projects.
- The map units are centimetres. Player height is 180, radius 38.
- Formats are documented from evidence. If you make a claim about a file
  format, put the check that proves it in `docs/`.
- Docs style: plain sentences, no em dashes, no marketing filler.
- The MIT license covers code and docs only.

## Where to help

1. Map triangles: find the submesh table that binds the u16 index buffer to
   vertex ranges. `docs/MESH_FORMAT.md` lists what is ruled out.
2. Model converter: MODL and LTB to glTF.
3. Gameplay: weapon data from the extracted databases, then bots and modes.
