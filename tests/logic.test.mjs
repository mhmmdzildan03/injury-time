// logic.test.mjs — headless Node tests for the INJURY TIME match simulation.
// Run: node tests/logic.test.mjs   (no browser, no DOM: sim.js is pure)
import assert from 'node:assert/strict';
import {
  createMatch,
  stepMatch,
  resetMatch,
  playerById,
  clockLabel,
} from '../game/src/sim.js';
import { GOAL_X, MATCH_END_SECONDS } from '../game/src/pitch.js';

const DT = 1 / 120;
const IDLE = { move: 0, jump: false, sprint: false, pass: false, chargeHeld: false, chargeReleased: false, shootTap: false, aim: 0, restart: false };

function run(match, seconds, inputFor) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    const input = typeof inputFor === 'function' ? inputFor(i, match) : { ...IDLE, ...inputFor };
    stepMatch(match, input, DT);
  }
  return match;
}

function drainEvents(match) {
  const ev = [...match.events];
  match.events.length = 0;
  return ev;
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

// 1. Movement: the striker runs right and the dribbled ball stays with him.
test('striker dribbles right with the ball', () => {
  const m = createMatch(11);
  const x0 = playerById(m, 'striker').x;
  run(m, 1.0, { move: 1 });
  const s = playerById(m, 'striker');
  assert.ok(s.x > x0 + 120, `striker moved (${s.x} vs ${x0})`);
  assert.equal(m.ball.owner, 'striker');
  assert.ok(Math.abs(m.ball.x - (s.x + 26)) < 2, 'ball glued to the dribble offset');
});

// 2. Sprint drains stamina, walking restores it, exhaustion blocks sprint.
test('sprint drains stamina and exhaustion bites', () => {
  const m = createMatch(12);
  const s = playerById(m, 'striker');
  run(m, 2.0, { move: 1, sprint: true });
  assert.ok(s.stamina < 60, `stamina drained to ${s.stamina}`);
  const drained = s.stamina;
  run(m, 1.5, { move: 0 });
  assert.ok(s.stamina > drained, 'stamina recovers at rest');
  const m2 = createMatch(1212);
  playerById(m2, 'def1').x = 200;
  playerById(m2, 'def2').x = 300;
  run(m2, 3.8, { move: 1, sprint: true });
  assert.equal(playerById(m2, 'striker').exhausted, true, 'flat-out sprinting winds him');
});

// 3. Passing switches control to the winger when he receives it.
test('pass reaches the winger and control switches', () => {
  const m = createMatch(13);
  // Move the defenders far away so the pass runs free.
  playerById(m, 'def1').x = 300;
  playerById(m, 'def2').x = 500;
  run(m, 0.1, { pass: true });
  assert.ok(drainEvents(m).includes('pass'));
  run(m, 2.5, {});
  const ev = drainEvents(m);
  assert.ok(ev.includes('received'), `winger received (saw: ${ev.join(',')})`);
  assert.equal(m.ball.owner, 'winger');
  assert.equal(m.controlled, 'winger');
  assert.equal(m.stats.passes, 1);
});

// 4. A charged shot produces a spread of outcomes across seeds: the keeper
//    is real (saves happen) but beatable (goals happen).
test('shots across seeds: goals and saves both occur', () => {
  let goals = 0;
  let saves = 0;
  let attempts = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const m = createMatch(seed * 977 + 5);
    const s = playerById(m, 'striker');
    s.x = 2080;
    playerById(m, 'winger').x = 1500;
    const d1 = playerById(m, 'def1');
    const d2 = playerById(m, 'def2');
    d1.x = 900; d1.cooldown = 99;
    d2.x = 1100; d2.cooldown = 99;
    m.ball.owner = 'striker';
    const chargeTime = 0.3 + (seed % 10) * 0.07; // vary power
    const aimDir = ((seed % 7) - 3) / 3; // vary aim while charging
    run(m, chargeTime, { chargeHeld: true, aim: aimDir });
    run(m, DT, { chargeReleased: true });
    attempts += 1;
    // Judge only the first shot: stop at its first terminal event so a
    // later rebound or a teammate's follow-up cannot pollute the count.
    let outcome = null;
    for (let i = 0; i < 360 && !outcome; i++) {
      stepMatch(m, { ...IDLE }, DT);
      for (const ev of drainEvents(m)) {
        if (ev === 'goal' || ev === 'save' || ev === 'over-bar' || ev === 'keeper-collect') {
          outcome = ev;
          break;
        }
      }
    }
    if (outcome === 'goal') goals += 1;
    if (outcome === 'save') saves += 1;
  }
  assert.equal(attempts, 40);
  assert.ok(goals >= 4, `expected a beatable keeper, got ${goals}/40 goals`);
  assert.ok(saves >= 3, `expected a real keeper, got ${saves}/40 saves`);
  console.log(`   shot outcomes over 40 seeds: ${goals} goals, ${saves} saves`);
});

// 5. The golden goal ends the match with the cup.
test('goal flows through celebration to the cup', () => {
  const m = createMatch(21);
  const s = playerById(m, 'striker');
  s.x = GOAL_X - 130;
  playerById(m, 'def1').x = 800;
  playerById(m, 'def2').x = 900;
  // Keeper drawn far out of his goal: a placed shot must score.
  m.keeper.x = GOAL_X - 190;
  m.keeper.mode = 'track';
  run(m, 0.75, { chargeHeld: true });
  run(m, DT, { chargeReleased: true });
  run(m, 2.0, {});
  assert.ok(drainEvents(m).includes('goal'), 'the shot scored');
  assert.equal(m.score.home, 1);
  assert.equal(m.score.away, 1);
  assert.equal(m.phase, 'goal');
  run(m, 4.0, {});
  assert.equal(m.phase, 'cup', 'celebration hands over to the cup lift');
});

// 6. The clock runs out: full time, no cup, the loss ending.
test('clock expiry ends the match at full time', () => {
  const m = createMatch(22);
  m.time = MATCH_END_SECONDS - 3; // one real second of play left
  run(m, 1.6, {});
  assert.equal(m.phase, 'fulltime');
  assert.ok(drainEvents(m).includes('fulltime'));
  assert.equal(m.score.home, 0);
  assert.equal(clockLabel(m), "90+5'");
});

// 7. A defender's slide tackle wins the ball off a standing carrier.
test('sliding defender tackles a standing carrier', () => {
  const m = createMatch(23);
  const s = playerById(m, 'striker');
  s.x = 1500;
  run(m, 4.0, {});
  const ev = drainEvents(m);
  assert.ok(ev.includes('press-windup'), 'the press was telegraphed');
  assert.ok(ev.includes('slide'), 'the defender slid in');
  assert.ok(ev.includes('tackle'), `the tackle landed (saw: ${ev.join(',')})`);
  assert.notEqual(m.ball.owner, 'striker');
  assert.equal(m.stats.tackles >= 1, true);
});

// 8. Jumping the slide dodges it: the carrier keeps the ball.
test('jumping over the slide keeps possession', () => {
  const m = createMatch(24);
  const s = playerById(m, 'striker');
  s.x = 1500;
  let jumped = false;
  run(m, 3.0, (i, match) => {
    const ev = match.events;
    if (!jumped && ev.includes('press-windup')) {
      jumped = true;
      return { jump: true };
    }
    return {};
  });
  const ev = drainEvents(m);
  assert.ok(ev.includes('dodge') || m.ball.owner === 'striker', 'the slide was avoided or possession kept');
});

// 9. A loose ball can be picked back up by a home player.
test('loose ball is picked up again', () => {
  const m = createMatch(25);
  const s = playerById(m, 'striker');
  m.ball.owner = null;
  m.ball.x = s.x + 90;
  m.ball.z = 0;
  m.ball.vx = -60;
  m.ball.vz = 0;
  run(m, 1.2, { move: 1 });
  const ev = drainEvents(m);
  assert.ok(ev.includes('pickup'), `picked up (saw: ${ev.join(',')})`);
  assert.equal(m.ball.owner, 'striker');
});

// 10. A keeper save is recorded and the ball stays in play.
test('keeper save keeps the ball live', () => {
  let sawSave = false;
  for (let seed = 1; seed <= 30 && !sawSave; seed++) {
    const m = createMatch(seed * 31 + 7);
    const s = playerById(m, 'striker');
    s.x = 2150;
    playerById(m, 'def1').x = 800;
    playerById(m, 'def2').x = 900;
    run(m, 0.35, { chargeHeld: true }); // tame, central shot: a keeper's dream
    run(m, DT, { chargeReleased: true });
    run(m, 2.0, {});
    if (drainEvents(m).includes('save')) {
      sawSave = true;
      assert.equal(m.phase, 'play', 'play goes on after a save');
      assert.ok(m.stats.saves >= 1);
    }
  }
  assert.ok(sawSave, 'at least one tame shot was saved in 30 tries');
});

// 11. Restart resets the whole story.
test('restart resets score, clock and phase', () => {
  const m = createMatch(26);
  run(m, 3.0, { move: 1, sprint: true });
  m.score.home = 1;
  stepMatch(m, { ...IDLE, restart: true }, DT);
  assert.equal(m.phase, 'play');
  assert.equal(m.score.home, 0);
  assert.equal(m.score.away, 1);
  assert.equal(m.ball.owner, 'striker');
  assert.ok(m.time < MATCH_END_SECONDS - 200, 'clock rewound to 90:00');
});

// 12. Determinism: identical seed + inputs replay to identical state.
test('the simulation is deterministic', () => {
  const script = (i) => ({
    move: i % 300 < 150 ? 1 : 0,
    sprint: i % 500 < 120,
    pass: i === 700,
    chargeHeld: i >= 1000 && i < 1060,
    chargeReleased: i === 1060,
    jump: i === 400,
    aim: i % 90 < 45 ? 1 : -1,
  });
  const a = run(createMatch(99), 25, script);
  const b = run(createMatch(99), 25, script);
  const snap = (m) => JSON.stringify(m, (k, v) => (k === 'events' ? undefined : v));
  assert.equal(snap(a), snap(b), 'two runs of seed 99 agree exactly');
});

// 13. The bicycle kick fires on an airborne loose ball.
test('bicycle kick connects with a high loose ball', () => {
  const m = createMatch(27);
  const s = playerById(m, 'striker');
  s.x = 1900;
  m.ball.owner = null;
  m.ball.x = s.x + 30;
  m.ball.z = 70;
  m.ball.vx = 40;
  m.ball.vz = 30;
  stepMatch(m, { ...IDLE, shootTap: true }, DT);
  assert.ok(drainEvents(m).includes('bicycle'), 'the bicycle kick triggered');
  assert.ok(m.ball.vx > 500, 'the ball is struck hard toward goal');
  assert.equal(m.stats.shots, 1);
});

console.log(`\nAll ${passed} logic tests passed.`);
