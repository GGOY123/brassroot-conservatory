# Brassroot Conservatory

![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/GGOY123/brassroot-conservatory/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/GGOY123/brassroot-conservatory/reward.svg)

An entry in the make.fun bounty [Make the best maze game](https://make.fun/c/best-maze-game-20261212-1200).

Bounty page: https://make.fun/bounty/best-maze-game-20261212-1200 — a make.fun competition entry, built and judged on make.fun.

Brassroot Conservatory is a maze game set in a brass-and-glass greenhouse. You are the keeper, and each of the three wings — Fern Court, Orchid Gallery and The Glass Heart — hides sun-seeds in its dead ends. Gather every seed to unlock the glowing exit gate, which shows the count it still owes. Pruning shears cut through vine gates and open shortcuts that change your route; thorn patches add five seconds and slow you down, so a wrong turn costs real time; rotating hedge gates swing open and shut on an eight-second timer with a countdown ring on the brass post. The whole maze is on screen, the map beside it fills in as you explore (dead ends marked, exit always glowing), and every run is timed and step-counted. Wings grow from 19x13 to 31x21 with more seeds, thorns and gates, and the win screen rates the full run with stars.

## Play

Static files, no build step, no network. Serve the `game/` folder with any static HTTP server and open it in a desktop browser:

```
node serve.ts
```

then open http://localhost:8080.

- **WASD / Arrows** — walk the keeper
- **Shift** — dash (drains stamina, shown in the panel)
- **Mouse hover** — preview the route to a corridor; **click** — pathfind and walk there
- **P** — pause · **H** — help · **R** — restart · **M** — mute

Sound is synthesized with WebAudio; there are no image or audio assets. `main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
