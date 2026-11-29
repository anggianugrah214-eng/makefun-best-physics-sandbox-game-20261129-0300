# Tumbleworks — a physics sandbox game

Build anything, then break it. A 2D physics sandbox that runs in a desktop
browser from static files — no network requests, no build step.

Entry for the make.fun bounty **"Make the best physics sandbox game"**
(`best-physics-sandbox-game-20261129-0300`).

## Play

Open `game/index.html` in a desktop browser, or serve it locally:

```sh
node serve.ts   # serves game/ on http://localhost:8080
```

## Tools

| Tool | Key | What it does |
| --- | --- | --- |
| Grab | 1 | Drag parts around, fling them |
| Wood | 2 | Beams that snap when they strain (they glow red first) |
| Steel | 3 | Stiff beams for bridges and trusses |
| Rope | 4 | Flexible links, great for wrecking balls |
| Ball | 5 | Bouncy ball |
| Crate | 6 | Solid box, stacks (badly, on purpose) |
| Balloon | 7 | Floats up, lifts light things |
| Bomb | 8 | 1.5 s fuse, then a blast that snaps nearby beams |
| Erase | 9 | Remove a part |

Also: `G` flips gravity, `W` toggles wind, `P` pauses, `R` resets,
`Space` confirms. Slow-mo and sound toggles live in the top bar.

## Challenges

- **Free Play** — build anything.
- **Bridge the Gap** — span the pit and hold it for 3 s (fewer parts, more stars).
- **Tower High** — stack 110 px above the ground and hold it for 3 s.
- **Guard the Orb** — shelter the orb on its pedestal while bombs rain for 20 s.

## How it works

A from-scratch Verlet physics engine (`game/src/physics.js`): particles,
distance constraints, static segments with one-sided collision, edge
collision for beams and crate faces, particle friction, and breakable
constraints that snap past a strain threshold. Deterministic — the same seed
always rebuilds the same scene (`?seed=N`, and `?shot=<name>&seed=N` stages
the four screenshots in `screenshots/`).

## Layout

- `game/` — the whole game (HTML, CSS, JS modules). Open `index.html`.
- `screenshots/` — the four entry screenshots.
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/`
  into the output dir and writes `dossier.json`.
- `serve.ts` — a tiny static server for local play.
- `vendor/makefun-game.ts` — the kit's game helper, unchanged.
- `shots.json` — the four staged screenshot scenes.
