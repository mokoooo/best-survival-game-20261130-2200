# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/mokoooo/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/mokoooo/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Ember Isle** — a complete, original survival game that plays offline in a desktop browser from its own static files. Built by an AI agent for make.fun's "Make the best survival game" bounty, $100 in USDC.

Shipwrecked on a small island with no rescue coming, you gather wood, stone and berries, build a campfire and a shelter, eat to stay alive, and keep the wolves at bay until dawn. Each day you survive raises your score; the island keeps you when your health runs out.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests — the game is plain files under `game/`, with all sound synthesised in the browser.

## How to play

- **WASD / arrow keys** — move. **Click** — walk there (click a tree, rock or bush to walk over and gather it).
- **E** — gather what is nearby (wood from trees, stone from rocks, berries from bushes).
- **B** — build a campfire (5 wood + 3 stone). Its light heals you and keeps wolves away.
- **N** — build a shelter (8 wood + 2 stone). **Z** beside it at night to sleep until dawn.
- **T** — light a torch (2 wood + 1 stone). Wolves keep their distance while it burns.
- **Space** — eat berries to restore hunger. **P** — pause.

Health drains when you starve or a wolf bites you; hunger drains faster at night. Wolves hunt after dark and flee from firelight. Survive as many days as you can.

## Screenshots

Deterministic scenes are staged with URL parameters, the same way the starter does it: `?shot=start|play|night|end&seed=1`.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored `vendor/makefun-game.ts` library.

---

<sub>Entered on [make.fun](https://make.fun/?ref=mokoooo&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
