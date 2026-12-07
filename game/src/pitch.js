// pitch.js — the ground itself: world geometry constants plus the painterly
// stadium rendering. Everything is drawn in code with gradients, soft glows
// and pre-rendered crowd texture; there are no image assets at all.
//
// World coordinates: x runs along the pitch from Kampung United's half (0)
// to the Academy goal (GOAL_X and a little beyond, into the net). z is height
// above the turf. The renderer maps world -> screen through the camera.

export const WORLD_WIDTH = 2560;
export const GOAL_X = 2470;
export const GOAL_HEIGHT = 118; // crossbar height in world units
export const GOAL_DEPTH = 64;
export const BALL_GRAVITY = 780;
export const PLAYER_GRAVITY = 980;
export const KICKOFF_X = 620;
export const MATCH_START_SECONDS = 90 * 60; // the board reads 90:00 at kickoff
export const MATCH_END_SECONDS = 95 * 60; // the referee allows five added minutes
export const CLOCK_RATE = 3; // match-seconds per real second

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HORIZON_Y = 452; // screen y where the stands meet the pitch apron
export const GROUND_Y = 640; // screen y of the touchline the players run on

export function worldToScreen(camX, x, z) {
  return { sx: x - camX, sy: GROUND_Y - z };
}

export function clampCamera(camX) {
  return Math.max(0, Math.min(WORLD_WIDTH - VIEW_W, camX));
}

// ---------------------------------------------------------------------------
// Pre-rendered layers. The crowd and the night sky are painted once onto
// offscreen canvases (seeded, so every load looks the same) and then blitted
// each frame under the live glow and weather of the moment.
// ---------------------------------------------------------------------------

import { createRng, nextFloat, range } from './random.js';

let skyCanvas = null;
let crowdCanvas = null;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function paintSky() {
  const c = makeCanvas(VIEW_W, HORIZON_Y + 40);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, HORIZON_Y + 40);
  grad.addColorStop(0, '#070b26');
  grad.addColorStop(0.45, '#101a44');
  grad.addColorStop(0.8, '#27336e');
  grad.addColorStop(1, '#3c447f');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  // A low moon and a scatter of faint stars, painted once.
  const rng = createRng(1207);
  for (let i = 0; i < 130; i++) {
    const x = nextFloat(rng) * VIEW_W;
    const y = nextFloat(rng) * 190;
    const r = 0.6 + nextFloat(rng) * 1.3;
    g.globalAlpha = 0.25 + nextFloat(rng) * 0.55;
    g.fillStyle = '#dfe7ff';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  const moon = g.createRadialGradient(1086, 74, 4, 1086, 74, 90);
  moon.addColorStop(0, 'rgba(240,246,255,0.95)');
  moon.addColorStop(0.18, 'rgba(214,226,255,0.55)');
  moon.addColorStop(1, 'rgba(160,180,255,0)');
  g.fillStyle = moon;
  g.fillRect(960, 0, 260, 200);
  g.fillStyle = '#eef3ff';
  g.beginPath();
  g.arc(1086, 74, 26, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(190,205,240,0.5)';
  g.beginPath();
  g.arc(1076, 66, 6, 0, Math.PI * 2);
  g.arc(1096, 84, 4, 0, Math.PI * 2);
  g.fill();
  return c;
}

function paintCrowd() {
  // One stand section, tiled across the back of the stadium. Thousands of
  // individual supporters as soft dots in mixed colours, banners strung
  // along the front, and a red-and-white kampung end behind the goal.
  const c = makeCanvas(640, 300);
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, 0, 300);
  base.addColorStop(0, '#131c3f');
  base.addColorStop(1, '#1d2a58');
  g.fillStyle = base;
  g.fillRect(0, 0, 640, 300);
  const rng = createRng(9042);
  const palette = ['#b9b4a6', '#8e2f35', '#a8893a', '#5f7ea8', '#a86a48', '#76936b', '#c9c9c9', '#6b4a73'];
  for (let row = 0; row < 26; row++) {
    const y = 26 + row * 10.4;
    for (let x = 6; x < 640; x += 8.6) {
      const jx = x + range(rng, -1.6, 1.6);
      const jy = y + range(rng, -1.8, 1.8);
      g.globalAlpha = 0.38 + nextFloat(rng) * 0.4;
      g.fillStyle = palette[Math.floor(nextFloat(rng) * palette.length)];
      g.beginPath();
      g.arc(jx, jy, 2.5 + nextFloat(rng) * 1.1, 0, Math.PI * 2);
      g.fill();
      if (nextFloat(rng) < 0.16) {
        // a raised scarf or flag above a head
        g.globalAlpha = 0.85;
        g.fillRect(jx - 3.4, jy - 6.4, 6.8, 3.4);
      }
    }
  }
  g.globalAlpha = 1;
  return c;
}

function ensureLayers() {
  if (!skyCanvas) skyCanvas = paintSky();
  if (!crowdCanvas) crowdCanvas = paintCrowd();
}

// ---------------------------------------------------------------------------
// Frame rendering
// ---------------------------------------------------------------------------

export function drawStadium(ctx, camX, t, flashSeed) {
  ensureLayers();
  // Sky and the far stand roof line.
  ctx.drawImage(skyCanvas, 0, 0);
  // Stands: three tiled sections scroll slowly against the camera (parallax).
  const off = -((camX * 0.35) % 640);
  for (let x = off - 640; x < VIEW_W + 640; x += 640) {
    ctx.drawImage(crowdCanvas, x, 108);
  }
  // Roof shadow and the stand's front wall, with hand-painted banners.
  const shade = ctx.createLinearGradient(0, 92, 0, 150);
  shade.addColorStop(0, 'rgba(4,6,18,0.85)');
  shade.addColorStop(1, 'rgba(4,6,18,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 92, VIEW_W, 60);
  ctx.fillStyle = '#0d1430';
  ctx.fillRect(0, 402, VIEW_W, 52);
  drawBanners(ctx, camX);
  // Floodlight pylons and their cones of light.
  drawFloodlight(ctx, 150 - camX * 0.55, t);
  drawFloodlight(ctx, 700 - camX * 0.55, t);
  drawFloodlight(ctx, 1250 - camX * 0.55, t);
  // Apron between stand and pitch.
  const apron = ctx.createLinearGradient(0, HORIZON_Y, 0, GROUND_Y);
  apron.addColorStop(0, '#2c6e35');
  apron.addColorStop(1, '#1e4d26');
  ctx.fillStyle = apron;
  ctx.fillRect(0, HORIZON_Y, VIEW_W, GROUND_Y - HORIZON_Y + 80);
  drawPitch(ctx, camX, t);
  // Camera flashes popping in the crowd during big moments.
  if (flashSeed > 0) drawFlashes(ctx, t, flashSeed);
}

function drawBanners(ctx, camX) {
  const banners = [
    { x: 240, w: 300, text: 'KAMPUNG UNITED', bg: '#a31621', fg: '#fff7ea' },
    { x: 1060, w: 340, text: 'ONE LAST ATTACK', bg: '#f2ead8', fg: '#a31621' },
    { x: 1900, w: 300, text: '90 + 5 · BELIEVE', bg: '#a31621', fg: '#fff7ea' },
  ];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const b of banners) {
    const sx = b.x - camX * 0.35;
    if (sx + b.w < -40 || sx > VIEW_W + 40) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(sx + 4, 424, b.w, 30);
    ctx.fillStyle = b.bg;
    ctx.fillRect(sx, 418, b.w, 30);
    ctx.fillStyle = b.fg;
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(b.text, sx + b.w / 2, 434);
  }
}

function drawFloodlight(ctx, sx, t) {
  if (sx < -260 || sx > VIEW_W + 260) return;
  // Pylon: a slim mast, mostly lost against the dark stand.
  ctx.strokeStyle = 'rgba(8,12,28,0.6)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx, 112);
  ctx.lineTo(sx, 430);
  ctx.stroke();
  // Lamp bank
  ctx.save();
  ctx.shadowColor = 'rgba(210,228,255,0.95)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#eaf2ff';
  ctx.fillRect(sx - 44, 66, 88, 40);
  ctx.restore();
  ctx.fillStyle = '#b9c8e8';
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 4; i++) ctx.fillRect(sx - 38 + i * 20, 72 + r * 18, 13, 12);
  }
  // Cone of light washing down onto the pitch, gently breathing.
  const breathe = 0.1 + Math.sin(t * 0.7 + sx) * 0.012;
  const cone = ctx.createLinearGradient(sx, 100, sx, GROUND_Y);
  cone.addColorStop(0, `rgba(205,225,255,${breathe + 0.05})`);
  cone.addColorStop(1, 'rgba(205,225,255,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(sx - 40, 104);
  ctx.lineTo(sx + 40, 104);
  ctx.lineTo(sx + 300, GROUND_Y + 60);
  ctx.lineTo(sx - 300, GROUND_Y + 60);
  ctx.closePath();
  ctx.fill();
  // Pool of light where the cone lands.
  const pool = ctx.createRadialGradient(sx, GROUND_Y + 6, 10, sx, GROUND_Y + 6, 320);
  pool.addColorStop(0, 'rgba(220,238,255,0.13)');
  pool.addColorStop(1, 'rgba(220,238,255,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(sx - 330, GROUND_Y - 60, 660, 140);
}

function drawFlashes(ctx, t, seed) {
  const rng = createRng(seed * 7919 + Math.floor(t * 3));
  for (let i = 0; i < 7; i++) {
    const x = nextFloat(rng) * VIEW_W;
    const y = 140 + nextFloat(rng) * 230;
    const a = 0.25 + nextFloat(rng) * 0.6;
    const r = 5 + nextFloat(rng) * 9;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
  }
}

function drawPitch(ctx, camX, t) {
  // Mowing stripes in world space, alternating sheen, converging to the goal.
  const stripeW = 160;
  const first = Math.floor(camX / stripeW);
  for (let i = first - 1; i < first + 10; i++) {
    const sx = i * stripeW - camX;
    const grad = ctx.createLinearGradient(0, HORIZON_Y + 60, 0, VIEW_H);
    if (i % 2 === 0) {
      grad.addColorStop(0, '#2f7a3c');
      grad.addColorStop(1, '#256b31');
    } else {
      grad.addColorStop(0, '#27702f');
      grad.addColorStop(1, '#1e5c28');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(sx, HORIZON_Y + 60, stripeW, VIEW_H - HORIZON_Y);
  }
  // A moving sheen, as if the grass is wet under the lights.
  const sheen = ctx.createLinearGradient(0, 0, VIEW_W, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(230,245,255,0.05)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, HORIZON_Y + 60, VIEW_W, VIEW_H - HORIZON_Y);
  // Touchline the players run on, and the penalty-box lines near the goal.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(0, GROUND_Y + 26, VIEW_W, 4);
  const boxX = GOAL_X - 300 - camX;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(boxX, GROUND_Y + 26);
  ctx.lineTo(boxX, GROUND_Y - 118);
  ctx.lineTo(GOAL_X + GOAL_DEPTH + 30 - camX, GROUND_Y - 118);
  ctx.stroke();
  // The centre line and circle, back at kickoff, for depth.
  const centre = 1280 - camX;
  if (centre > -240 && centre < VIEW_W + 240) {
    ctx.beginPath();
    ctx.moveTo(centre, HORIZON_Y + 60);
    ctx.lineTo(centre, VIEW_H);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(centre, GROUND_Y + 30, 120, 20, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawGoal(ctx, camX);
}

export function drawGoal(ctx, camX) {
  const gx = GOAL_X - camX;
  const top = GROUND_Y - GOAL_HEIGHT;
  // Net: a soft translucent box behind the line with a woven pattern.
  ctx.fillStyle = 'rgba(220,235,255,0.10)';
  ctx.fillRect(gx, top, GOAL_DEPTH, GOAL_HEIGHT);
  ctx.strokeStyle = 'rgba(220,235,255,0.28)';
  ctx.lineWidth = 1;
  for (let x = 8; x < GOAL_DEPTH; x += 11) {
    ctx.beginPath();
    ctx.moveTo(gx + x, top);
    ctx.lineTo(gx + x, GROUND_Y);
    ctx.stroke();
  }
  for (let y = 10; y < GOAL_HEIGHT; y += 11) {
    ctx.beginPath();
    ctx.moveTo(gx, top + y);
    ctx.lineTo(gx + GOAL_DEPTH, top + y);
    ctx.stroke();
  }
  // Posts and bar with a lit rim.
  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.8)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#f4f7ff';
  ctx.fillRect(gx - 3, top - 4, GOAL_DEPTH + 6, 6); // crossbar
  ctx.fillRect(gx - 3, top - 4, 6, GOAL_HEIGHT + 4); // near post
  ctx.fillRect(gx + GOAL_DEPTH - 3, top - 4, 6, GOAL_HEIGHT + 4); // far post
  ctx.restore();
}
