# Contributing

Thanks for wanting to help bring Gotham City Impostors back. This is a hobby
project and every contribution is welcome: code, format research, documentation,
playtesting, or a bug report with a screenshot.

## Before you start

- Small fixes: open a pull request directly.
- Big changes (a new subsystem, a format parser, a gameplay rewrite): open an
  issue first so we can agree on the approach.
- Working with an AI agent? Point it at [AGENTS.md](AGENTS.md) as well.

## Setup

1. Install Python 3, Node.js 24 or newer, and ffmpeg.
2. Own a copy of Gotham City Impostors F2P on Steam. You need it locally to test
   anything that touches game data.
3. Run the pipeline once:

   ```bash
   python3 viewer/build_data.py --game "/path/to/Gotham City Impostors F2P"
   ```

4. Install the game dependencies:

   ```bash
   cd game && npm install && npm run dev
   ```

## Ground rules

- **Never commit extracted game content.** Textures, models, sounds, map data
  and anything else that came out of the archives stay out of git. The
  `.gitignore` already blocks the usual output folders.
- **Write original code.** Do not paste code from the game binaries, from
  decompilers, or from other fan projects. Reverse engineered behavior is fine
  to reimplement, copied code is not.
- **Document formats from evidence.** If you claim a file layout, add the check
  that proves it, in `docs/`.
- **Keep the build green.** `cd game && npx tsc` must pass, and the unit tests
  must run: `node test/raycast.test.ts`.

## What is most useful right now

| Area | Detail |
|---|---|
| Map triangles | Find the submesh table binding the u16 index buffer to vertex ranges. `docs/MESH_FORMAT.md` lists what is ruled out |
| Model converter | MODL / LTB to glTF, so characters and weapons can appear |
| Sound pipeline | The 11,836 WAV files are already usable, a sound browser would help |
| Gameplay | Weapon data from the extracted databases, then bots, then game modes |
| Testing | Tell us how the collision and shooting feel on your machine |

## Pull requests

- One topic per pull request, with a short description of what it changes.
- Mention the map, tool or subsystem you tested with.
- Screenshots or short recordings help for anything visual.

## Questions

Open an issue, or reach out at hello@dariocositore.com.
