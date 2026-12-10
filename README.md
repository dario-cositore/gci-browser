# GCI Browser

Bringing Gotham City Impostors back to life as a browser game.

Gotham City Impostors was a fast, weird team shooter: ordinary Gothamites in
homemade Batman and Joker costumes, grappling hooks, gliders, and a lot of
gadgets. The official servers are retired, so the game cannot be played online
anymore. This project rebuilds it as an open source hobby game that runs in the
browser, using content extracted from a legally owned copy of the original.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Fan project. Not affiliated with Warner Bros. Discovery, Monolith Productions
or any other rights holder. No game assets are included in this repository.

## Status: early prototype

The hard part of any game port is content, and that part already works. The
six game archives extract completely, textures convert losslessly, and the map
geometry is understood down to the vertex stream. A first-person sandbox with
weapons and bots runs on the Ace Chemical map.

| Piece | State |
|---|---|
| Archive extraction (`ltar.py`) | complete, verified on all 29,446 files |
| Texture conversion (`texr.py`) | complete, TEXR to DDS and PNG |
| Map point cloud viewer (`viewer/`) | complete |
| FPS sandbox with weapon and bots (`game/`) | prototype |
| Map triangles (`viewer/build_mesh.py`) | complete, 636,650 triangles rendered |
| Map materials and textures | in progress: 1,050 map textures extracted, material id mapping open |
| Character models | not started |
| Multiplayer | not started |

## What is in the box

| Path | What it does |
|---|---|
| `ltar.py` | LithTech `LTAR` archive reader: `info`, `list`, `extract` |
| `texr.py` | `TEXR` texture converter to DDS and PNG |
| `viewer/` | three.js viewer of a map point cloud plus a texture gallery |
| `game/` | the playable game: Vite, TypeScript, three.js |
| `docs/` | feasibility study and binary format notes |

## How it works

The original game ships as Windows binaries around six content archives. The
port does not run those binaries. It does three things instead:

1. **Extract.** `ltar.py` reads the archive index and pulls out the 29,446
   files: textures, models, sounds, map data, string and game databases.
2. **Convert.** Each LithTech format is decoded into a web format. Textures
   become PNG or KTX2, models will become glTF, sounds stay WAV.
3. **Rebuild.** The game itself is new code in TypeScript on three.js. Map
   geometry, collision, weapons and game modes are reconstructed from the
   extracted data and from the behavior of the original.

## Getting started

You need a legally owned copy of Gotham City Impostors F2P (Steam), Python 3,
Node.js 24 or newer, and ffmpeg for texture conversion.

```bash
# 1. extract and convert one map plus a few textures
python3 viewer/build_data.py --game "/path/to/Gotham City Impostors F2P"

# 2. open the viewer
python3 -m http.server 8781 --bind 127.0.0.1
# then http://127.0.0.1:8781/viewer/

# 3. play the sandbox
cd game
npm install
npm run dev
# then http://127.0.0.1:5173
```

The default Steam path is
`~/.local/share/Steam/steamapps/common/Gotham City Impostors F2P` on Linux,
`C:\Program Files (x86)\Steam\steamapps\common\Gotham City Impostors F2P` on
Windows.

Pull any file out of the archives:

```bash
python3 ltar.py list    "/path/to/Layer04.Arch01" .wld
python3 ltar.py extract "/path/to/Layer04.Arch01" acechemical.wld /tmp/out
```

## The game today

- First-person controller with pointer lock, jump, sprint and fly mode
- Solid collision against the map, voxelized from the point cloud
- Hitscan rifle with magazine, reload, tracers and muzzle flash
- Six bots that wander, chase, take damage, die and respawn

## Roadmap

- [x] Full archive extraction
- [x] Texture conversion
- [x] Map point cloud viewer
- [x] First-person sandbox with collision
- [x] Weapon and bots
- [x] Map triangles
- [ ] Map materials and textures
- [ ] Character and weapon models (MODL to glTF)
- [ ] Real weapon stats from the game data
- [ ] One full game mode with bots
- [ ] Multiplayer server

## Contributing

Everything is open: file an issue, open a pull request, or join with a whole
subsystem. Good first areas are the model converter, the map parser and the
game loop. Read [CONTRIBUTING.md](CONTRIBUTING.md) before a large change.
Working with an AI agent? Point it at [AGENTS.md](AGENTS.md).

## Legal

- This is a non-commercial fan project, made because the game is gone.
- It is not affiliated with, endorsed by or sponsored by Warner Bros.
  Discovery, Monolith Productions, or any other rights holder.
- The repository contains only original code and documentation. Extracted
  game content stays out of it, and every contributor extracts from their own
  copy.
- The MIT license covers our code. The game content remains the property of
  its owners, and this project does not claim any rights over it.
- If a rights holder objects, the project stops. That is the deal with fan
  projects.

## License

MIT, see [LICENSE](LICENSE).
