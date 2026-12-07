// main.js — the browser shell: owns the canvas, the fixed-step loop, the
// camera, the ball trail and the moment theatre (banners, confetti,
// fireworks). All rules live in sim.js; this file only presents them.
//
// Two ways in:
//   /            — play the final. Arrows/WASD move, Shift sprints, X passes,
//                  hold Space to charge a shot (Up/Down aim), W jumps a
//                  slide, R restarts. Score before 90+5' to lift the cup.
//   /?shot=name  — a staged, deterministic scene for screenshots:
//                  attack | skill | goal | cup.

import {
  VIEW_W,
  VIEW_H,
  GOAL_X,
  clampCamera,
  drawStadium,
  worldToScreen,
} from './pitch.js';
import { drawPlayer, drawBall } from './players.js';
import { drawScoreboard, drawMeters, drawBanner, drawHints, drawVignette } from './hud.js';
import {
  makeConfetti,
  stepConfetti,
  drawConfetti,
  makeFireworks,
  drawFireworks,
  drawTrophy,
  stageScene,
} from './moments.js';
import { createMatch, stepMatch, playerById } from './sim.js';
import { createInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 20261207) || 20261207;

let match;
let camX = 0;
let confetti = [];
let fireworks = [];
let banner = null;
let flashLevel = 0;
let trophyLift = false;
let sceneTime = 0;
const trail = [];

if (shotName) {
  const scene = stageScene(shotName);
  match = scene.match;
  camX = scene.camX;
  confetti = scene.confetti;
  fireworks = scene.fireworks;
  flashLevel = scene.flash;
  banner = scene.banner;
  trophyLift = Boolean(scene.trophy);
  // Let the staged players idle-animate so limbs and kits read alive.
  for (const p of match.players) p.animT = 1.3;
  // Start the cup scene part-way into its fireworks volley.
  if (shotName === 'cup') sceneTime = 1.5;
} else {
  match = createMatch(seed);
}

const input = shotName ? null : createInput();

function announce(text) {
  if (status) status.textContent = text;
}

let lastGoalSeen = false;
function watchEvents() {
  while (match.events.length > 0) {
    const ev = match.events.shift();
    if (ev === 'goal') {
      banner = { text: 'GOAL!', sub: 'KAMPUNG UTD 1 – 1 · THE GOLDEN GOAL', t: 0 };
      confetti = makeConfetti(5150, GOAL_X - 60, 300, 160);
      flashLevel = 7;
      lastGoalSeen = true;
      announce('Goal! Kampung United equalise in stoppage time — the golden goal wins the cup.');
    } else if (ev === 'cup') {
      banner = { text: 'CHAMPIONS', sub: 'KAMPUNG UNITED LIFT THE CUP', t: 0 };
      fireworks = makeFireworks(4242, 6);
      trophyLift = true;
      announce('Full time — Kampung United are champions.');
    } else if (ev === 'fulltime') {
      banner = { text: 'FULL TIME', sub: 'THE WHISTLE GOES — SO NEAR, SO FAR', t: 0 };
      announce('Full time. The Academy keep the cup. Press R for the rematch.');
    } else if (ev === 'save') {
      announce('Saved by the keeper!');
    } else if (ev === 'tackle') {
      announce('Tackled — the ball squirts loose.');
    }
  }
}

function render(now) {
  const t = now / 1000;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawStadium(ctx, camX, t, flashLevel);

  // Entities sorted by x so nearer runners overlap naturally.
  const ents = [...match.players].sort((a, b) => a.x - b.x);
  // Ball behind the players when it is on the far side of a dribble.
  const ball = match.ball;
  const ballScreen = worldToScreen(camX, ball.x, ball.z);
  if (ball.owner) drawBall(ctx, ball, ballScreen.sx, null);
  for (const p of ents) {
    const s = worldToScreen(camX, p.x, p.z);
    drawPlayer(ctx, p, s.sx);
  }
  if (!ball.owner) drawBall(ctx, ball, ballScreen.sx, trail);

  if (confetti.length > 0) drawConfetti(ctx, confetti, camX);
  if (fireworks.length > 0) drawFireworks(ctx, fireworks, sceneTime);
  if (trophyLift) {
    const striker = playerById(match, 'striker');
    const s = worldToScreen(camX, striker.x, striker.z);
    drawTrophy(ctx, s.sx + 6, s.sy - 96, t);
  }

  drawScoreboard(ctx, match);
  const me = playerById(match, match.controlled);
  drawMeters(ctx, match, me);
  drawHints(ctx, match.phase);
  if (banner) {
    drawBanner(ctx, banner.text, banner.sub, banner.t, banner.text === 'FULL TIME' ? '#bcd0ff' : '#f2b01e');
  }
  if (match.phase === 'play' && match.time < 90 * 60 + 6) {
    drawBanner(ctx, 'ONE LAST ATTACK', 'SCORE BEFORE 90+5′ — THE GOLDEN GOAL WINS THE CUP', Math.min(1.6, sceneTime), '#ffffff');
  }
  drawVignette(ctx);
}

let last = performance.now();
let acc = 0;
const STEP = 1 / 120;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  sceneTime += dt;
  acc += dt;

  if (input) {
    while (acc >= STEP) {
      stepMatch(match, input.sample(), STEP);
      acc -= STEP;
    }
  } else {
    // Screenshot scenes hold their pose; only ambient timers advance.
    match.phaseT += dt;
    for (const p of match.players) p.animT += dt;
    if (match.keeper.mode === 'dive') match.keeper.animT += dt;
  }

  // Ball trail history (screen-space), for fast shots.
  const ball = match.ball;
  if (Math.abs(ball.vx) + Math.abs(ball.vz) > 420 && !ball.owner) {
    trail.push({ sx: ball.x - camX, z: ball.z });
    if (trail.length > 9) trail.shift();
  } else if (trail.length > 0) {
    trail.shift();
  }

  // Camera: follow whoever the story is about — carrier first, else ball.
  const focus = ball.owner ? playerById(match, ball.owner) : ball;
  const anchor = shotName ? camX : clampCamera(focus.x - 430);
  camX += (anchor - camX) * Math.min(1, dt * 4);

  if (confetti.length > 0) confetti = stepConfetti(confetti, dt);
  if (banner) banner.t += dt;
  if (flashLevel > 0 && sceneTime % 1.4 < dt) flashLevel = Math.max(0, flashLevel - 2);
  watchEvents();
  render(now);
}

requestAnimationFrame(frame);
