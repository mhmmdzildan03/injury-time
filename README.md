# injury-time

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/mhmmdzildan03/injury-time/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/mhmmdzildan03/injury-time/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

INJURY TIME — a floodlit stoppage-time soccer final. Kampung United are one goal down in the cup final, the clock says 90+1', and they get one last attack. Golden goal: the next goal lifts the cup.

A stylized 2D side-view game, all art drawn in code: parallax stands with a waving crowd, floodlight cones, a striped pitch, and big readable players. Dribble past two sliding defenders, charge a shot past a diving keeper, and win it before 90+5' — or lose the cup. Passing, pressing, shooting and stamina reward shaping a move rather than chasing the ball.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. Move with arrow keys or WASD, sprint with Shift, pass with X, hold Space to charge a shot and release to shoot (up/down aims it). R restarts after full time. No network requests, no external assets — everything is hand-rolled.

## The game

- `game/src/world.js` — the match: teams, ball physics, tackling, passing, keeper dive AI, golden-goal rules, stoppage clock
- `game/src/pitch.js` — the stadium: dusk sky, floodlights, stands, crowd, striped pitch, goals
- `game/src/render.js` — players, ball, confetti, fireworks, the trophy lift
- `game/src/hud.js` — scoreboard, clock, stamina, shot power, banners
- `game/src/moments.js` — the four staged screenshot moments
- `game/src/input.js` — keyboard input
- `game/src/main.js` — the game loop and the staged-moment mode (`?shot=1..4`)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
