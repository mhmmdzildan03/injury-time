// moments.js — the theatre around the football: confetti and fireworks
// particle systems, the trophy the striker lifts at the end, and the staged
// scenes the screenshot route (?shot=...) sets up so the four captures in
// screenshots/ are real renders of this exact code, frozen at the four
// beats of the story: the last attack, the moment of skill, the goal, the cup.

import { createRng, nextFloat, range } from './random.js';
import { GOAL_X, GROUND_Y } from './pitch.js';
import { createMatch, playerById } from './sim.js';

const CONFETTI_COLOURS = ['#c22430', '#f4f1e8', '#f2b01e', '#57d977', '#7fa6d9', '#ffffff'];

export function makeConfetti(seed, cx, cy, count = 130) {
  const rng = createRng(seed);
  const pieces = [];
  for (let i = 0; i < count; i++) {
    pieces.push({
      x: cx + range(rng, -70, 70),
      y: cy + range(rng, -30, 20),
      vx: range(rng, -150, 150),
      vy: range(rng, -330, -60),
      w: range(rng, 5, 10),
      h: range(rng, 3, 6),
      rot: range(rng, 0, Math.PI * 2),
      vr: range(rng, -7, 7),
      colour: CONFETTI_COLOURS[Math.floor(nextFloat(rng) * CONFETTI_COLOURS.length)],
      life: range(rng, 2.4, 4.4),
    });
  }
  return pieces;
}

export function stepConfetti(pieces, dt) {
  for (const p of pieces) {
    p.life -= dt;
    p.vy += 300 * dt;
    p.vx *= 1 - 0.7 * dt;
    p.vy *= 1 - 0.4 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.y > GROUND_Y + 18) {
      p.y = GROUND_Y + 18;
      p.vy = 0;
      p.vx = 0;
      p.vr = 0;
    }
  }
  return pieces.filter((p) => p.life > -1.5);
}

export function drawConfetti(ctx, pieces, camX) {
  for (const p of pieces) {
    ctx.save();
    ctx.translate(p.x - camX, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.colour;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
}

export function makeFireworks(seed, count = 5) {
  const rng = createRng(seed);
  const shells = [];
  for (let i = 0; i < count; i++) {
    shells.push({
      x: 120 + nextFloat(rng) * 1040,
      y: 70 + nextFloat(rng) * 150,
      born: i * 0.55 + nextFloat(rng) * 0.3,
      colour: CONFETTI_COLOURS[Math.floor(nextFloat(rng) * CONFETTI_COLOURS.length)],
      sparks: Array.from({ length: 42 }, () => ({
        a: nextFloat(rng) * Math.PI * 2,
        s: 60 + nextFloat(rng) * 170,
      })),
    });
  }
  return shells;
}

export function drawFireworks(ctx, shells, t) {
  for (const sh of shells) {
    const age = t - sh.born;
    if (age < 0 || age > 1.7) continue;
    const fade = 1 - age / 1.7;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = sh.colour;
    ctx.shadowColor = sh.colour;
    ctx.shadowBlur = 12;
    for (const sp of sh.sparks) {
      const r = sp.s * (1 - Math.pow(1 - Math.min(1, age / 1.2), 2)) + age * age * 26;
      const x = sh.x + Math.cos(sp.a) * r;
      const y = sh.y + Math.sin(sp.a) * r + age * age * 30;
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// The cup itself, drawn in the striker's raised hands: a gold silhouette
// with handles, a stem and a plinth, catching the floodlights.
export function drawTrophy(ctx, sx, baseY, t) {
  const bobY = baseY + Math.sin(t * 2.4) * 3;
  ctx.save();
  ctx.translate(sx, bobY);
  ctx.shadowColor = 'rgba(242,176,30,0.85)';
  ctx.shadowBlur = 26;
  const gold = ctx.createLinearGradient(-26, -64, 26, 6);
  gold.addColorStop(0, '#ffe9a3');
  gold.addColorStop(0.45, '#f2b01e');
  gold.addColorStop(1, '#a86e08');
  ctx.fillStyle = gold;
  // Bowl
  ctx.beginPath();
  ctx.moveTo(-25, -62);
  ctx.lineTo(25, -62);
  ctx.quadraticCurveTo(23, -26, 7, -20);
  ctx.lineTo(-7, -20);
  ctx.quadraticCurveTo(-23, -26, -25, -62);
  ctx.closePath();
  ctx.fill();
  // Handles
  ctx.strokeStyle = gold;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.arc(-27, -46, 10, Math.PI * 0.4, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(27, -46, 10, Math.PI * 1.5, Math.PI * 0.6, true);
  ctx.stroke();
  // Stem and plinth
  ctx.fillRect(-4.5, -20, 9, 12);
  ctx.fillRect(-15, -8, 30, 7);
  ctx.fillRect(-19, -1, 38, 6);
  ctx.shadowBlur = 0;
  // Sparkle
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  const tw = (Math.sin(t * 5.1) + 1) / 2;
  ctx.globalAlpha = 0.35 + tw * 0.6;
  ctx.beginPath();
  ctx.arc(-10, -48, 2.6, 0, Math.PI * 2);
  ctx.arc(13, -34, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Staged scenes for screenshots. Each returns { match, camX, extras } where
// extras describes the particles/banners the shell should render. The scenes
// pose the real simulation state — same entities, same renderer, no fakery.
// ---------------------------------------------------------------------------

export function stageScene(name) {
  const match = createMatch(20261207);
  const striker = playerById(match, 'striker');
  const winger = playerById(match, 'winger');
  const def1 = playerById(match, 'def1');
  const def2 = playerById(match, 'def2');
  const keeper = match.keeper;
  const ball = match.ball;

  if (name === 'attack') {
    match.time = 90 * 60 + 74; // 90+1'
    striker.x = 700;
    winger.x = 940;
    def1.x = 1420;
    def2.x = 1980;
    keeper.x = GOAL_X - 30;
    ball.owner = 'striker';
    return { match, camX: 330, confetti: [], fireworks: [], flash: 0, banner: null };
  }

  if (name === 'skill') {
    match.time = 90 * 60 + 128; // 90+2'
    striker.x = 1870;
    striker.z = 64;
    striker.bikeT = 0.4;
    striker.facing = 1;
    winger.x = 1620;
    def1.mode = 'slide';
    def1.slideT = 0.3;
    def1.x = 1790;
    def1.facing = 1;
    def2.x = 2150;
    ball.owner = null;
    ball.x = 1932;
    ball.z = 96;
    ball.vx = 760;
    ball.vz = 120;
    return { match, camX: 1180, confetti: [], fireworks: [], flash: 5, banner: null };
  }

  if (name === 'goal') {
    match.time = 90 * 60 + 183; // 90+3'
    match.phase = 'goal';
    match.phaseT = 1.15;
    match.score.home = 1;
    ball.owner = null;
    ball.x = GOAL_X + 30;
    ball.z = 58;
    ball.vx = 0;
    ball.vz = 0;
    keeper.mode = 'sprawled';
    keeper.x = GOAL_X - 52;
    keeper.z = 0;
    striker.x = 2290;
    striker.celebrateT = 3;
    winger.x = 2170;
    winger.celebrateT = 3;
    def1.x = 2010;
    def2.x = 2100;
    const confetti = makeConfetti(4411, GOAL_X - 130, 330, 150);
    // Pre-roll the confetti so it fills the air in the still.
    for (let i = 0; i < 26; i++) stepConfetti(confetti, 1 / 30);
    return {
      match,
      camX: 1290,
      confetti,
      fireworks: [],
      flash: 7,
      banner: { text: 'GOAL!', sub: 'KAMPUNG UTD 1 – 1 · THE GOLDEN GOAL', t: 1.2 },
    };
  }

  // 'cup' — full time, the trophy lift at the centre of the pitch.
  match.time = 95 * 60;
  match.phase = 'cup';
  match.phaseT = 2.2;
  match.score.home = 1;
  striker.x = 1280;
  striker.celebrateT = 9;
  winger.x = 1170;
  winger.celebrateT = 9;
  def1.x = 900;
  def2.x = 1700;
  ball.owner = null;
  ball.x = 1210;
  ball.z = 0;
  ball.vx = 0;
  ball.vz = 0;
  const confetti = makeConfetti(90210, 1280, 300, 170);
  for (let i = 0; i < 40; i++) stepConfetti(confetti, 1 / 30);
  return {
    match,
    camX: 640,
    confetti,
    fireworks: makeFireworks(777, 6),
    flash: 3,
    banner: { text: 'CHAMPIONS', sub: 'KAMPUNG UNITED LIFT THE CUP', t: 2.2 },
    trophy: true,
  };
}
