# Survivor mode: the game everyone can play

## Why

The public game must run for people who do not own Gotham City Impostors.
Extracted game content cannot be shipped, so the public build uses original
assets only, with GCI's premise and feel as the inspiration. Owners can still
load the extracted content in their local build, which is what the sandbox in
`game/` does today.

This is the same move Azeroth Survivors made: a new, smaller game that carries
the original's world and humor, open to anyone.

## The game

A third-person survivor: move through a Gotham-like arena, your weapons fire
automatically, waves of costumed enemies close in, and every level you pick one
of three upgrades. Survive ten minutes and the extraction arrives.

### Core loop

1. Move with WASD, aim is automatic at the nearest enemy.
2. Enemies spawn in escalating waves and walk toward you.
3. Defeated enemies drop XP.
4. Level up: choose 1 of 3 cards (a new weapon, an upgrade to one you own,
   or a passive buff such as speed or health).
5. At 10 minutes the boss wave starts. Beat it to win, or keep going endless.

### Weapons, in GCI spirit

| Weapon | Behaviour |
|---|---|
| Rifle | fast single-target shots |
| Shotgun | short cone, heavy spread |
| Grenade launcher | area damage |
| Shock taser | chains to a nearby enemy |
| Boomerang | pierces and returns |
| Dash | movement ability on a cooldown |

### Enemies

Clown-themed and hero-themed impostor waves: runners (fast, weak), bruisers
(slow, tanky), ranged clowns, and a boss every few minutes. The enemies are
original designs made from primitives. Nothing copyrighted is part of the
build.

### Arena

One handcrafted arena in GCI's visual language (crumbling city blocks,
billboards, pipes) built from simple geometry and original textures. Later a
second and third arena.

## Tech

Reuse the existing stack: Vite, TypeScript, three.js 0.186.

Reused from `game/src/`:

- `raycast.ts` for auto-aim hit detection
- `weapon.ts` for fire rate, damage and reload
- `collision.ts` and the voxel grid for the arena
- `input.ts` for movement

New:

- `survivor/`: camera rig, wave manager, XP and upgrade system, HUD
- `assets/`: original textures and sounds generated for this project
- optional local mode that loads extracted GCI content when present

## Milestones

| # | Milestone | Exit criteria |
|---|---|---|
| S1 | Arena and player | third-person camera, movement, collision |
| S2 | Combat | auto-fire, enemies chase and die |
| S3 | Progression | XP, level ups, upgrade cards |
| S4 | A full run | waves, boss, win and lose screens |
| S5 | Feel | sounds, hit feedback, HUD polish |
| S6 | Co-op | 2 to 4 players over `ws` |

## Policy

- Public build: original assets only. No GCI content in the repository or in
  a published build.
- Local build: extracted content allowed, for owners, never committed.
- The MIT license stays on the code.

## Open questions

1. Top-down camera or close third person.
2. Keyboard and mouse only, or gamepad too.

The name is decided: Gotham City Survivor.
