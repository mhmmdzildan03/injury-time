# injury-time

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/mhmmdzildan033/injury-time/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/mhmmdzildan033/injury-time/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**INJURY TIME** — a floodlit, side-view soccer final in one last attack. Kampung United, a kampung street team in red, are 0–1 down to the Academy in the cup final. The board says 90+1'. The golden goal wins the cup: dribble past two sliding defenders, pass to your winger, charge the shot, pick your height, and beat a keeper who reads the flight, waits out a real reaction time, and dives. Score before 90+5' and lift the trophy under the fireworks; run out of clock and it's full time.

Everything is drawn in code on a canvas — layered stands with a waving crowd, floodlight cones, a striped wet pitch, confetti and fireworks — with zero external assets and zero network requests. The match is a pure deterministic simulation (`game/src/sim.js`), so the same seed and inputs always replay the same final; a headless Node test suite (`tests/logic.test.mjs`) covers movement, stamina, passing, tackles, keeper saves, shot outcomes across seeds, the goal→cup flow, the full-time whistle and determinism.

**Controls:** ←/→ or A/D move · Shift sprint (watch the stamina bar) · W or ↑ jump a slide · X pass · hold Space to charge a shot, ↑/↓ to aim, release to strike · tap Space on a high loose ball for a bicycle kick · R restart.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 — or just open game/index.html in a browser
node tests/logic.test.mjs   # headless simulation tests
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the grader dossier
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=mhmmdzildan033&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
