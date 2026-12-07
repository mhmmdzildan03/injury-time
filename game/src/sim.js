// sim.js — the match itself, as a pure deterministic simulation. No DOM, no
// canvas: the browser shell feeds it inputs and draws what it returns, and
// the headless logic tests drive it directly. One last attack: Kampung
// United, 0-1 down, have from 90:00 to 90+5' to score the golden goal.
//
// Controls (mapped in input.js): move, jump, sprint (stamina), pass,
// charge-and-release shot with aim, restart.

import { createRng, nextFloat, range } from './random.js';
import {
  WORLD_WIDTH,
  GOAL_X,
  GOAL_HEIGHT,
  GOAL_DEPTH,
  BALL_GRAVITY,
  PLAYER_GRAVITY,
  KICKOFF_X,
  MATCH_START_SECONDS,
  MATCH_END_SECONDS,
  CLOCK_RATE,
} from './pitch.js';
import { createKeeper, updateKeeper, keeperReachZ } from './keeper.js';

export const WALK_SPEED = 182;
export const SPRINT_SPEED = 272;
export const DRIBBLE_OFFSET = 26;

function makePlayer(id, team, role, x) {
  return {
    id,
    team,
    role,
    x,
    z: 0,
    vx: 0,
    vz: 0,
    facing: team === 'home' ? 1 : -1,
    stamina: 100,
    exhausted: false,
    stumble: 0,
    animT: 0,
    bikeT: 0, // bicycle-kick animation timer
    slideT: 0,
    celebrateT: 0,
  };
}

function makeDefender(id, homeX) {
  const p = makePlayer(id, 'away', 'defender', homeX);
  p.homeX = homeX;
  p.mode = 'hold'; // hold | windup | slide | recover
  p.modeT = 0;
  p.cooldown = range({ s: id === 'def1' ? 31 : 77 }, 0.4, 1.1);
  p.slideDir = 1;
  return p;
}

export function createMatch(seed) {
  const rng = createRng(seed);
  const striker = makePlayer('striker', 'home', 'striker', KICKOFF_X);
  const winger = makePlayer('winger', 'home', 'winger', KICKOFF_X + 210);
  const def1 = makeDefender('def1', 1560);
  const def2 = makeDefender('def2', 2050);
  const keeper = createKeeper(GOAL_X - 30);
  const match = {
    seed,
    rng,
    time: MATCH_START_SECONDS,
    phase: 'play', // play | goal | cup | fulltime
    phaseT: 0,
    score: { home: 0, away: 1 },
    players: [striker, winger, def1, def2, keeper],
    keeper,
    ball: {
      x: KICKOFF_X + DRIBBLE_OFFSET,
      z: 0,
      vx: 0,
      vz: 0,
      owner: 'striker',
      passTarget: null,
      shotPower: 0,
      lastTouch: 'striker',
    },
    controlled: 'striker',
    charging: false,
    charge: 0,
    aimDeg: 26,
    events: [],
    stats: { shots: 0, saves: 0, tackles: 0, passes: 0 },
  };
  return match;
}

export function playerById(match, id) {
  return match.players.find((p) => p.id === id);
}

export function clockLabel(match) {
  const s = Math.min(match.time, MATCH_END_SECONDS);
  const minute = Math.floor(s / 60);
  const second = Math.floor(s % 60);
  if (minute < 90) return `${minute}:${String(second).padStart(2, '0')}`;
  const added = minute - 90;
  return `90+${added}'`;
}

export function resetMatch(match, seed) {
  const fresh = createMatch(seed ?? match.seed);
  match.rng = fresh.rng;
  match.time = fresh.time;
  match.phase = fresh.phase;
  match.phaseT = fresh.phaseT;
  match.score = fresh.score;
  match.players = fresh.players;
  match.keeper = fresh.keeper;
  match.ball = fresh.ball;
  match.controlled = fresh.controlled;
  match.charging = false;
  match.charge = 0;
  match.aimDeg = 26;
  match.events = [];
  match.stats = fresh.stats;
  match.events.push('restart');
  return match;
}

// ---------------------------------------------------------------------------
// The step. input = { move:-1..1, jump, sprint, pass, chargeHeld,
// chargeReleased, shootTap, aim:-1..1, restart }
// ---------------------------------------------------------------------------

export function stepMatch(match, input, dt) {
  if (input.restart) return resetMatch(match);
  match.phaseT += dt;

  if (match.phase === 'goal') {
    stepBall(match, dt, true);
    updateCelebrations(match, dt);
    if (match.phaseT > 3.4) {
      match.phase = 'cup';
      match.phaseT = 0;
      match.events.push('cup');
    }
    return match;
  }
  if (match.phase === 'cup' || match.phase === 'fulltime') {
    updateCelebrations(match, dt);
    stepBall(match, dt, true);
    return match;
  }

  // The stoppage-time clock only runs during open play.
  match.time += dt * CLOCK_RATE;
  if (match.time >= MATCH_END_SECONDS) {
    match.time = MATCH_END_SECONDS;
    match.phase = 'fulltime';
    match.phaseT = 0;
    match.events.push('fulltime');
    return match;
  }

  const me = playerById(match, match.controlled);
  stepControlled(match, me, input, dt);
  stepWinger(match, dt);
  for (const d of match.players) if (d.role === 'defender') stepDefender(match, d, dt);
  updateKeeper(match, match.keeper, dt);
  stepBall(match, dt, false);
  resolvePossession(match, dt);
  return match;
}

function stepControlled(match, me, input, dt) {
  me.animT += dt;
  if (me.bikeT > 0) me.bikeT -= dt;
  if (me.stumble > 0) {
    me.stumble -= dt;
    me.x += me.vx * dt;
    me.vx *= Math.max(0, 1 - dt * 6);
    applyPlayerGravity(me, dt);
    return;
  }

  const ball = match.ball;
  const iOwn = ball.owner === me.id;

  // Charging a shot roots the shooter; aim with up/down while holding.
  if (iOwn && input.chargeHeld) {
    match.charging = true;
    match.charge = Math.min(1, match.charge + dt / 0.85);
    match.aimDeg = Math.max(8, Math.min(52, match.aimDeg + input.aim * dt * 46));
    me.vx = 0;
    return;
  }
  if (iOwn && input.chargeReleased) {
    strikeBall(match, me, match.charge, match.aimDeg, false);
    match.charging = false;
    match.charge = 0;
    return;
  }
  match.charging = false;

  // A tap of the shot key with the ball in the air nearby: bicycle kick.
  if (!iOwn && input.shootTap && ball.z > 34 && Math.abs(ball.x - me.x) < 56 && ball.x > me.x - 10) {
    me.bikeT = 0.72;
    me.vz = 300;
    ball.owner = null;
    ball.passTarget = null;
    const power = 800;
    ball.vx = power * 0.94;
    ball.vz = power * 0.34;
    ball.shotPower = 0.92;
    ball.lastTouch = me.id;
    match.stats.shots += 1;
    match.events.push('bicycle');
    applyPlayerGravity(me, dt);
    return;
  }

  if (iOwn && input.pass) {
    passBall(match, me);
    return;
  }

  // Movement, with a stamina-gated sprint.
  const wantSprint = input.sprint && !me.exhausted && input.move !== 0;
  if (wantSprint) {
    me.stamina = Math.max(0, me.stamina - 27 * dt);
    if (me.stamina <= 0) me.exhausted = true;
  } else {
    me.stamina = Math.min(100, me.stamina + (input.move === 0 ? 20 : 13) * dt);
    if (me.exhausted && me.stamina > 30) me.exhausted = false;
  }
  const speed = wantSprint ? SPRINT_SPEED : WALK_SPEED;
  me.vx = input.move * speed;
  if (input.move !== 0) me.facing = input.move;
  me.x += me.vx * dt;
  me.x = Math.max(30, Math.min(GOAL_X - 60, me.x));
  if (input.jump && me.z <= 0) me.vz = 355;
  applyPlayerGravity(me, dt);
}

function applyPlayerGravity(p, dt) {
  if (p.z > 0 || p.vz > 0) {
    p.vz -= PLAYER_GRAVITY * dt;
    p.z += p.vz * dt;
    if (p.z <= 0) {
      p.z = 0;
      p.vz = 0;
    }
  }
}

function strikeBall(match, me, charge, aimDeg, auto) {
  const ball = match.ball;
  const speed = 400 + 560 * charge;
  const rad = (aimDeg * Math.PI) / 180;
  ball.owner = null;
  ball.passTarget = null;
  ball.vx = Math.cos(rad) * speed * (me.facing >= 0 ? 1 : -1);
  ball.vz = Math.sin(rad) * speed;
  ball.shotPower = charge;
  ball.lastTouch = me.id;
  match.stats.shots += 1;
  match.events.push(auto ? 'winger-shot' : 'shot');
}

function passBall(match, me) {
  const ball = match.ball;
  const other = playerById(match, me.id === 'striker' ? 'winger' : 'striker');
  const lead = other.x + other.vx * 0.32;
  const dx = lead - ball.x;
  const dist = Math.abs(dx);
  const speed = 460;
  ball.owner = null;
  ball.passTarget = other.id;
  ball.vx = Math.sign(dx) * speed;
  ball.vz = 40 + dist * 0.12;
  ball.lastTouch = me.id;
  match.stats.passes += 1;
  match.events.push('pass');
}

function stepWinger(match, dt) {
  const winger = playerById(match, 'winger');
  const striker = playerById(match, 'striker');
  const ball = match.ball;
  winger.animT += dt;
  if (winger.stumble > 0) {
    winger.stumble -= dt;
    applyPlayerGravity(winger, dt);
    return;
  }
  if (ball.owner === 'winger') {
    // Dribble at the goal; if a defender closes in, lay it back to the
    // striker; if the angle opens near the box, take the shot himself.
    const nearest = nearestDefender(match, winger.x);
    if (ball.x > GOAL_X - 330) {
      strikeBall(match, winger, 0.66, 23, true);
      return;
    }
    if (nearest && Math.abs(nearest.x - winger.x) < 86) {
      passBall(match, winger);
      match.controlled = 'striker';
      return;
    }
    winger.facing = 1;
    winger.vx = 196;
    winger.x += winger.vx * dt;
  } else if (ball.passTarget === 'winger') {
    // Run onto the pass.
    const target = ball.x - 8;
    winger.vx = Math.max(-240, Math.min(240, (target - winger.x) * 6));
    winger.x += winger.vx * dt;
    if (winger.vx !== 0) winger.facing = Math.sign(winger.vx);
  } else if (match.controlled === 'winger') {
    // Loose ball and the winger is the controlled man: hold a run in support.
    winger.vx = 0;
  } else {
    // Support run: stay ahead of the striker, wide of the defenders.
    const target = Math.min(striker.x + 215, GOAL_X - 420);
    winger.vx = Math.max(-210, Math.min(210, (target - winger.x) * 3.2));
    winger.x += winger.vx * dt;
    if (winger.vx !== 0) winger.facing = Math.sign(winger.vx);
  }
  winger.x = Math.max(40, Math.min(GOAL_X - 80, winger.x));
  applyPlayerGravity(winger, dt);
}

function nearestDefender(match, x) {
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.role !== 'defender') continue;
    const d = Math.abs(p.x - x);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function stepDefender(match, d, dt) {
  d.animT += dt;
  d.modeT += dt;
  if (d.cooldown > 0) d.cooldown -= dt;
  if (d.stumble > 0) d.stumble -= dt;
  const ball = match.ball;
  const carrier = ball.owner ? playerById(match, ball.owner) : null;
  const targetX = carrier ? carrier.x : ball.x;

  if (d.mode === 'hold') {
    // Goal-side of the carrier, shadowing him, but never dragged all the
    // way back into his own keeper.
    const guard = Math.max(d.homeX - 190, Math.min(d.homeX + 30, targetX + 120));
    const dx = guard - d.x;
    d.vx = Math.max(-168, Math.min(168, dx * 3.4));
    d.x += d.vx * dt;
    d.facing = d.x < targetX ? 1 : -1;
    if (carrier && carrier.team === 'home' && Math.abs(carrier.x - d.x) < 148 && d.cooldown <= 0) {
      d.mode = 'windup';
      d.modeT = 0;
      match.events.push('press-windup');
    }
  } else if (d.mode === 'windup') {
    // The tell: he crouches for just under half a second. Jump, sprint past
    // or pass the ball away and the slide is wasted.
    d.vx = 0;
    if (d.modeT >= 0.45) {
      d.mode = 'slide';
      d.modeT = 0;
      d.slideDir = targetX >= d.x ? 1 : -1;
      d.facing = d.slideDir;
      match.events.push('slide');
    }
    if (!carrier) {
      d.mode = 'hold';
      d.modeT = 0;
    }
  } else if (d.mode === 'slide') {
    d.slideT = 0.34;
    d.vx = d.slideDir * 445;
    d.x += d.vx * dt;
    if (carrier && carrier.team === 'home' && Math.abs(carrier.x - d.x) < 30) {
      if (carrier.z < 22) {
        // Clean through the ball: it squirts loose and the carrier stumbles.
        ball.owner = null;
        ball.passTarget = null;
        ball.vx = -70 - nextFloat(match.rng) * 90;
        ball.vz = 150 + nextFloat(match.rng) * 90;
        ball.lastTouch = d.id;
        carrier.stumble = 0.75;
        match.stats.tackles += 1;
        match.events.push('tackle');
        d.mode = 'recover';
        d.modeT = 0;
        d.cooldown = 1.7;
      } else if (!d.whiffed) {
        d.whiffed = true;
        match.events.push('dodge');
      }
    }
    if (d.modeT >= 0.5) {
      d.mode = 'recover';
      d.modeT = 0;
      d.cooldown = 1.7;
      d.whiffed = false;
    }
  } else if (d.mode === 'recover') {
    d.vx *= Math.max(0, 1 - dt * 5);
    d.x += d.vx * dt;
    if (d.slideT > 0) d.slideT -= dt;
    if (d.modeT > 0.9) {
      d.mode = 'hold';
      d.modeT = 0;
    }
  }
  d.x = Math.max(60, Math.min(GOAL_X - 40, d.x));
  applyPlayerGravity(d, dt);
}

function stepBall(match, dt, frozen) {
  const ball = match.ball;
  if (ball.owner) {
    const owner = playerById(match, ball.owner);
    ball.x = owner.x + owner.facing * DRIBBLE_OFFSET;
    ball.z = Math.abs(Math.sin(owner.animT * 9)) * 5;
    ball.vx = owner.vx;
    ball.vz = 0;
    return;
  }
  ball.vz -= BALL_GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.z += ball.vz * dt;
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = -ball.vz * 0.52;
    if (Math.abs(ball.vz) < 46) ball.vz = 0;
    ball.vx *= 0.86;
  }
  if (ball.z === 0) {
    // Rolling friction.
    const f = 300 * dt;
    if (Math.abs(ball.vx) <= f) ball.vx = 0;
    else ball.vx -= Math.sign(ball.vx) * f;
  }
  if (frozen) return;

  // The goal frame: over the bar or wide of the far post is a goal kick.
  const prevX = ball.x - ball.vx * dt;
  if (prevX < GOAL_X && ball.x >= GOAL_X) {
    if (ball.z <= GOAL_HEIGHT) {
      onGoal(match);
      return;
    }
    match.events.push('over-bar');
    goalKick(match);
    return;
  }
  if (ball.x > GOAL_X + GOAL_DEPTH + 130) goalKick(match);
  if (ball.x < 26) {
    ball.x = 26;
    ball.vx = Math.abs(ball.vx) * 0.5;
  }
  if (ball.x > WORLD_WIDTH - 10) {
    ball.x = WORLD_WIDTH - 10;
    ball.vx = -Math.abs(ball.vx) * 0.3;
  }
}

function onGoal(match) {
  const ball = match.ball;
  match.score.home = 1;
  match.phase = 'goal';
  match.phaseT = 0;
  // The net swallows the ball's pace.
  ball.vx *= 0.16;
  ball.vz *= 0.3;
  ball.x = GOAL_X + 26;
  match.events.push('goal');
  for (const p of match.players) if (p.team === 'home') p.celebrateT = 3.4;
}

function goalKick(match) {
  const ball = match.ball;
  const keeper = match.keeper;
  ball.owner = 'keeper';
  ball.x = keeper.x;
  ball.z = 10;
  ball.vx = 0;
  ball.vz = 0;
  keeper.mode = 'collect';
  keeper.hasBall = 0;
  match.events.push('goal-kick');
}

function resolvePossession(match, dt) {
  const ball = match.ball;
  const keeper = match.keeper;
  if (ball.owner) return;

  // Keeper save: a diving keeper covers a glove's radius around his reach;
  // a standing keeper only smothers what arrives close to his body — a shot
  // placed high or wide of him is a goal, not a save.
  const diving = keeper.mode === 'dive' || keeper.mode === 'sprawled';
  const saveRadius = diving ? 30 : 20;
  const saveDepth = diving ? 44 : 30;
  if (
    ball.vx > 60 &&
    ball.x > GOAL_X - saveDepth &&
    ball.x < GOAL_X + 6 &&
    Math.abs(ball.x - keeper.x) < 56 &&
    Math.abs(ball.z - keeperReachZ(keeper)) < saveRadius &&
    keeper.mode !== 'collect'
  ) {
    ball.vx = -Math.abs(ball.vx) * (0.32 + nextFloat(match.rng) * 0.2);
    ball.vz = 120 + nextFloat(match.rng) * 160;
    ball.passTarget = null;
    match.stats.saves += 1;
    match.events.push('save');
    if (keeper.mode !== 'dive') keeper.mode = 'sprawled';
    return;
  }
  // Keeper smothers a slow loose ball near his line.
  if (
    Math.abs(ball.vx) < 130 &&
    ball.z < 30 &&
    ball.x > GOAL_X - 120 &&
    keeper.mode !== 'dive'
  ) {
    goalKick(match);
    match.events.push('keeper-collect');
    return;
  }

  // Pass reception.
  if (ball.passTarget) {
    const target = playerById(match, ball.passTarget);
    const intercepted = match.players.some(
      (p) => p.role === 'defender' && Math.abs(p.x - ball.x) < 22 && ball.z < 30,
    );
    if (intercepted) {
      ball.passTarget = null;
      ball.vx *= 0.3;
      match.events.push('intercepted');
    } else if (Math.abs(target.x - ball.x) < 30 && ball.z < 44) {
      ball.owner = target.id;
      ball.passTarget = null;
      ball.vx = 0;
      ball.vz = 0;
      match.controlled = target.id;
      match.events.push('received');
    } else if (ball.z === 0 && Math.abs(ball.vx) < 30) {
      ball.passTarget = null; // the pass died on the turf: loose ball
      match.events.push('pass-loose');
    }
    return;
  }

  // Loose ball: first man to it, if it is playable height.
  if (ball.z < 42) {
    for (const p of match.players) {
      if (p.role === 'keeper' || p.stumble > 0) continue;
      if (Math.abs(p.x - ball.x) < 26) {
        if (p.team === 'home') {
          ball.owner = p.id;
          ball.vx = 0;
          ball.vz = 0;
          match.controlled = p.id;
          match.events.push('pickup');
        } else {
          // A defender hacks it clear, back toward halfway.
          ball.vx = -520 - nextFloat(match.rng) * 160;
          ball.vz = 250 + nextFloat(match.rng) * 90;
          ball.lastTouch = p.id;
          match.events.push('clearance');
        }
        return;
      }
    }
  }
}

function updateCelebrations(match, dt) {
  for (const p of match.players) {
    p.animT += dt;
    if (p.celebrateT > 0) p.celebrateT -= dt;
    if (p.role === 'keeper') updateKeeper(match, p, dt);
  }
}
