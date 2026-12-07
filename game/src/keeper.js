// keeper.js — the Academy keeper: positioning, reaction delay and the dive.
// He is beatable but honest: he reads a shot only after it is struck, waits
// out a human-like reaction time, then dives at the height the ball will
// cross his line at. A well-placed, well-powered shot beats him; a tame one
// does not. All of his decisions live here so the match sim stays readable.

import { GOAL_X, GOAL_HEIGHT, BALL_GRAVITY } from './pitch.js';
import { range } from './random.js';

export function createKeeper(x) {
  return {
    id: 'keeper',
    team: 'away',
    role: 'keeper',
    x,
    z: 0, // height of his feet above the turf (rises as he leaves the ground)
    vx: 0,
    vz: 0,
    facing: -1,
    mode: 'track', // track | wait | dive | sprawled | collect
    modeT: 0,
    reaction: 0, // seconds left before he commits to the dive
    diveTargetZ: 0, // ball height at the line he is diving to meet
    stumble: 0,
    animT: 0,
    hasBall: 0, // seconds he has held the ball before punting it clear
  };
}

// Where will the ball be, height-wise, when it reaches the goal line?
// Plain projectile maths on the current velocity; the keeper trusts it,
// which is why a late deflection or a dipping shot can wrong-foot him.
export function predictCrossingZ(ball) {
  if (ball.vx <= 40) return ball.z;
  const t = (GOAL_X - ball.x) / ball.vx;
  if (t <= 0) return ball.z;
  const z = ball.z + ball.vz * t - 0.5 * BALL_GRAVITY * t * t;
  return Math.max(0, Math.min(GOAL_HEIGHT + 30, z));
}

// His glove/body centre while standing or diving; the save test uses this.
export function keeperReachZ(keeper) {
  return keeper.mode === 'dive' || keeper.mode === 'sprawled'
    ? keeper.z + 34
    : 44;
}

export function updateKeeper(match, keeper, dt) {
  const ball = match.ball;
  keeper.modeT += dt;
  keeper.animT += dt;

  if (match.phase !== 'play') {
    if (keeper.mode === 'dive' && keeper.z <= 0 && keeper.vz <= 0) {
      keeper.mode = 'sprawled';
    }
    applyKeeperPhysics(keeper, dt);
    return;
  }

  const shotComing =
    ball.owner === null && ball.vx > 150 && ball.x > GOAL_X - 760 && ball.x < GOAL_X;

  if (keeper.mode === 'track') {
    // Shuffle along his line and shadow the ball's height a little, so a
    // striker sees him set — but stay rooted enough that a curler across
    // him has a chance.
    const homeX = GOAL_X - 30;
    keeper.x += Math.max(-90 * dt, Math.min(90 * dt, homeX - keeper.x));
    const shadow = Math.max(0, Math.min(26, ball.z * 0.22));
    keeper.z += (shadow - keeper.z) * Math.min(1, dt * 5);
    keeper.vz = 0;
    if (shotComing) {
      keeper.mode = 'wait';
      keeper.modeT = 0;
      // Reaction time: a snapshot at 940 px/s gives him ~0.20 s of thinking;
      // a side-foot pass-shot at 400 px/s gives him ~0.36 s. He commits to
      // the flight as first read — a dipping or rising ball can wrong-foot
      // him, which is exactly how he gets beaten.
      keeper.reaction = Math.max(0.2, Math.min(0.46, 0.48 - ball.vx / 3400));
      keeper.diveTargetZ = predictCrossingZ(ball);
    }
  } else if (keeper.mode === 'wait') {
    keeper.reaction -= dt;
    if (keeper.reaction <= 0) {
      keeper.mode = 'dive';
      keeper.modeT = 0;
      // The read is not perfect: the harder the shot, the more his dive
      // target can be off — up to a body's width on a real thunderbolt.
      const err = range(match.rng, -1, 1) * (26 + ball.vx / 16);
      const dz = keeper.diveTargetZ + err - keeperReachZ(keeper);
      keeper.vz = Math.max(-280, Math.min(480, dz * 5.1));
      keeper.vx = 120; // he steps out to meet the ball at the line
      match.events.push('keeper-dive');
    }
    if (!shotComing && ball.owner !== null) keeper.mode = 'track';
  } else if (keeper.mode === 'dive') {
    applyKeeperPhysics(keeper, dt);
    if (keeper.z <= 0 && keeper.vz < 0 && keeper.modeT > 0.22) {
      keeper.mode = 'sprawled';
      keeper.modeT = 0;
      keeper.vz = 0;
      keeper.z = 0;
    }
  } else if (keeper.mode === 'sprawled') {
    keeper.vx = 0;
    if (keeper.modeT > 1.15 && !shotComing) {
      keeper.mode = 'track';
      keeper.modeT = 0;
    }
  } else if (keeper.mode === 'collect') {
    keeper.hasBall += dt;
    keeper.x += (GOAL_X - 30 - keeper.x) * Math.min(1, dt * 3);
    if (keeper.hasBall > 0.85) {
      // Punt it long, back toward halfway: the attack must build again.
      keeper.hasBall = 0;
      keeper.mode = 'track';
      ball.owner = null;
      ball.x = keeper.x - 14;
      ball.z = 26;
      ball.vx = range(match.rng, -640, -520);
      ball.vz = 300;
      match.events.push('keeper-punt');
    }
  }
}

function applyKeeperPhysics(keeper, dt) {
  keeper.x += keeper.vx * dt;
  keeper.z += keeper.vz * dt;
  if (keeper.mode === 'dive') keeper.vz -= 900 * dt;
  if (keeper.z < 0) {
    keeper.z = 0;
    keeper.vz = 0;
  }
  if (keeper.x > GOAL_X - 6) keeper.x = GOAL_X - 6;
}
