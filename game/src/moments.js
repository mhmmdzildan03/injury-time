// moments.js — the four screenshot moments, staged from the same world
// the player plays in. Each builder takes a fresh seeded world and poses
// it into one frozen instant of the story arc, so a screenshot is a real
// render of the game's own code, never a composite. The seed is fixed, so
// every capture of the same moment looks the same.
import { byId, createWorld } from './world.js';
import { GOALS } from './config.js';
import { range } from './random.js';

export const MOMENTS = [
  { id: 1, name: '1-last-attack.jpg', title: 'The Last Attack', query: '?shot=1&seed=1' },
  { id: 2, name: '2-moment-of-skill.jpg', title: 'The Moment of Skill', query: '?shot=2&seed=1' },
  { id: 3, name: '3-goal.jpg', title: 'GOAL — the payoff', query: '?shot=3&seed=1' },
  { id: 4, name: '4-the-cup.jpg', title: 'The Cup', query: '?shot=4&seed=1' },
];

function confettiInto(world, n, x0, x1, y0, y1) {
  const colors = ['#f5b301', '#d7263d', '#ffffff', '#2563eb', '#22c55e', '#ff7a1a'];
  for (let i = 0; i < n; i++) {
    world.confetti.push({
      x: range(world.rng, x0, x1), y: range(world.rng, y0, y1),
      vx: range(world.rng, -24, 24), vy: range(world.rng, 40, 130),
      color: colors[Math.floor(world.rng() * colors.length)],
      rot: world.rng() * 6.28, vr: range(world.rng, -6, 6),
      w: range(world.rng, 5, 9), h: range(world.rng, 3, 6),
    });
  }
}

function fireworkInto(world, x, y, color) {
  world.fireworks.push({ x, y, t: 0.55, color, sparks: 26, r: 95 });
}

function momentLastAttack() {
  const world = createWorld(1);
  world.minute = 91.0;
  // The press is already on: both academy defenders close on Bima.
  byId(world, 'a3').x = 716;
  byId(world, 'a3').lane = 2;
  byId(world, 'a2').x = 812;
  byId(world, 'a2').lane = -10;
  byId(world, 'a10').x = 760;
  return { world, t: 1.4 };
}

function momentSkill() {
  const world = createWorld(1);
  world.minute = 92.4;
  const bima = byId(world, 'h9');
  // Bima meets the cross with a bicycle kick, thirty yards out.
  bima.x = 880;
  bima.lane = 4;
  bima.bicycle = true;
  bima.diveZ = 42;
  bima.face = 1;
  const ball = world.ball;
  ball.owner = null;
  ball.x = 906;
  ball.y = 4;
  ball.z = 72;
  ball.vx = 320; ball.vy = 0; ball.vz = 60;
  ball.trail = [
    { x: 906, y: 4, z: 72 }, { x: 872, y: 4, z: 62 }, { x: 838, y: 5, z: 50 },
    { x: 806, y: 5, z: 38 }, { x: 776, y: 6, z: 26 }, { x: 750, y: 6, z: 14 },
  ];
  // A defender slides under him, a beat too late.
  const tono = byId(world, 'a3');
  tono.x = 856;
  tono.lane = 12;
  tono.state = 'slide';
  tono.face = -1;
  byId(world, 'a2').x = 980;
  byId(world, 'a10').x = 700;
  // The crowd's cameras pop for the poster moment.
  for (const f of world.flashbulbs.slice(0, 9)) f.lit = 0.12;
  return { world, t: 1.4 };
}

function momentGoal() {
  const world = createWorld(1);
  world.minute = 93.0;
  world.homeGoals = 1;
  world.phase = 'goal';
  world.phaseT = 0.9;
  world.goalScorer = 'home';
  world.winner = 'home';
  // The ball is in the net, bulging it; the keeper is sprawled on the turf.
  const ball = world.ball;
  ball.owner = null;
  ball.x = GOALS.right.lineX + 10;
  ball.y = 6;
  ball.z = 34;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.trail = [
    { x: 1212, y: 6, z: 34 }, { x: 1170, y: 5, z: 44 }, { x: 1124, y: 4, z: 52 },
    { x: 1078, y: 3, z: 56 }, { x: 1032, y: 2, z: 54 },
  ];
  const keeper = byId(world, 'a1');
  keeper.x = 1146;
  keeper.lane = 26;
  keeper.state = 'dive';
  keeper.diveZ = 0;
  keeper.face = -1;
  // Bima wheels away; his teammates slide in to celebrate.
  const bima = byId(world, 'h9');
  bima.x = 1004;
  bima.lane = 2;
  bima.celebrate = 1;
  bima.face = 1;
  const raka = byId(world, 'h8');
  raka.x = 948;
  raka.lane = -8;
  raka.state = 'slide';
  raka.face = 1;
  const dedi = byId(world, 'h7');
  dedi.x = 930;
  dedi.lane = 16;
  dedi.celebrate = 1;
  confettiInto(world, 200, 150, 1150, 40, 320);
  for (const f of world.flashbulbs.slice(0, 14)) f.lit = 0.12;
  return { world, t: 1.4 };
}

function momentCup() {
  const world = createWorld(1);
  world.minute = 95.0;
  world.homeGoals = 1;
  world.phase = 'cup';
  world.phaseT = 1.6;
  world.goalScorer = 'home';
  world.winner = 'home';
  world.cupNight = true;
  // The lift happens at the centre spot; the team gathers round it.
  const bima = byId(world, 'h9');
  bima.x = 640;
  bima.lane = 10;
  bima.celebrate = 1;
  for (const [id, x, lane] of [['h8', 566, -14], ['h7', 716, 26], ['h4', 560, 22], ['h5', 724, -18], ['h1', 610, -24]]) {
    const p = byId(world, id);
    p.x = x;
    p.lane = lane;
    p.celebrate = 1;
  }
  for (const [id, x, lane] of [['a1', 1172, 0], ['a3', 980, 10], ['a11', 420, -8]]) {
    const p = byId(world, id);
    p.x = x;
    p.lane = lane;
  }
  world.ball.owner = null;
  world.ball.x = 700;
  world.ball.y = 24;
  world.ball.z = 0;
  confettiInto(world, 260, 100, 1180, 30, 380);
  fireworkInto(world, 300, 130, '#f5b301');
  fireworkInto(world, 980, 110, '#ff5a5a');
  fireworkInto(world, 640, 90, '#7dd3fc');
  for (const f of world.flashbulbs.slice(0, 18)) f.lit = 0.12;
  return { world, t: 1.4 };
}

export function buildMoment(n) {
  if (n === 1) return momentLastAttack();
  if (n === 2) return momentSkill();
  if (n === 3) return momentGoal();
  if (n === 4) return momentCup();
  return momentLastAttack();
}
