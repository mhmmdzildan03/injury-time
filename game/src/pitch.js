// pitch.js — the stadium itself: dusk sky, floodlight cones, packed stands
// with a waving crowd, the striped pitch and the two goals. Everything is
// drawn in code with gradients and glows; no image asset is ever loaded.
// The crowd is placed by hash01(id), so the same seat always holds the same
// fan and the stands never shimmer between frames.
import { GOALS, PITCH, VIEW } from './config.js';
import { hash01 } from './random.js';

const CROWD_COLORS = ['#e8e4d8', '#d7263d', '#2563eb', '#f5b301', '#22c55e', '#ff7a1a', '#c084fc', '#7dd3fc', '#f472b6'];

function skyGradient(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, 470);
  g.addColorStop(0, '#070b24');
  g.addColorStop(0.45, '#1b1745');
  g.addColorStop(0.8, '#4b2350');
  g.addColorStop(1, '#7a2d4d');
  return g;
}

function drawSky(ctx, world) {
  ctx.fillStyle = skyGradient(ctx);
  ctx.fillRect(0, 0, VIEW.w, 480);
  // Early stars, fixed by id.
  for (let i = 0; i < 90; i++) {
    const x = hash01(i * 7 + 1) * VIEW.w;
    const y = hash01(i * 7 + 2) * 150;
    const a = 0.25 + hash01(i * 7 + 3) * 0.55;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  // Low moon glow behind the far stand.
  const moon = ctx.createRadialGradient(1080, 92, 4, 1080, 92, 90);
  moon.addColorStop(0, 'rgba(255,246,220,0.85)');
  moon.addColorStop(0.25, 'rgba(255,240,200,0.28)');
  moon.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(980, 0, 200, 190);
  ctx.fillStyle = '#fff6dc';
  ctx.beginPath();
  ctx.arc(1080, 92, 17, 0, 6.29);
  ctx.fill();
}

const TOWERS = [
  { x: 150, top: 74 }, { x: 500, top: 58 }, { x: 790, top: 58 }, { x: 1130, top: 74 },
];

function drawFloodlights(ctx, world, t) {
  for (const tower of TOWERS) {
    // The cone of light: a soft translucent wedge from the lamp head down
    // to the grass, layered twice for a glow that reads as light, not fill.
    for (const pass of [0.10, 0.05]) {
      const spread = pass === 0.10 ? 130 : 210;
      const g = ctx.createLinearGradient(tower.x, tower.top + 12, tower.x, 560);
      g.addColorStop(0, `rgba(255,250,220,${pass})`);
      g.addColorStop(1, 'rgba(255,250,220,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(tower.x - 26, tower.top + 12);
      ctx.lineTo(tower.x + 26, tower.top + 12);
      ctx.lineTo(tower.x + spread, 560);
      ctx.lineTo(tower.x - spread, 560);
      ctx.closePath();
      ctx.fill();
    }
    // Tower pole and lamp head.
    ctx.fillStyle = '#11142a';
    ctx.fillRect(tower.x - 3, tower.top + 14, 6, 150);
    ctx.fillStyle = '#1c2242';
    ctx.fillRect(tower.x - 34, tower.top, 68, 16);
    for (let i = 0; i < 4; i++) {
      const lx = tower.x - 26 + i * 17;
      const glow = ctx.createRadialGradient(lx, tower.top + 8, 1, lx, tower.top + 8, 22);
      glow.addColorStop(0, 'rgba(255,252,230,0.95)');
      glow.addColorStop(1, 'rgba(255,252,230,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 22, tower.top - 14, 44, 44);
      ctx.fillStyle = '#fffbe8';
      ctx.beginPath();
      ctx.arc(lx, tower.top + 8, 4, 0, 6.29);
      ctx.fill();
    }
  }
}

function drawStands(ctx, world, t) {
  // Two tiers of stands with a walkway between them, receding into dusk.
  const tiers = [
    { y: 148, h: 118, base: '#232044' },
    { y: 282, h: 118, base: '#1a1736' },
  ];
  for (const tier of tiers) {
    const g = ctx.createLinearGradient(0, tier.y, 0, tier.y + tier.h);
    g.addColorStop(0, tier.base);
    g.addColorStop(1, '#0e0c22');
    ctx.fillStyle = g;
    ctx.fillRect(0, tier.y, VIEW.w, tier.h);
    // Row shading: every eighth row a little darker, for depth.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let r = 0; r < tier.h; r += 16) ctx.fillRect(0, tier.y + r, VIEW.w, 3);
  }
  // The crowd: ~640 fans, each a dot with a shirt colour, bobbing gently.
  // A few wave banners; a few more pop camera flashbulbs.
  for (let i = 0; i < 640; i++) {
    const tier = i % 2 === 0 ? tiers[0] : tiers[1];
    const x = 8 + hash01(i * 3 + 1) * (VIEW.w - 16);
    const row = Math.floor(hash01(i * 3 + 2) * 7);
    const y = tier.y + 14 + row * 15;
    const bob = Math.sin(t * 2.2 + i * 0.7) * 1.6 * (hash01(i * 3 + 3) > 0.86 ? 2.4 : 1);
    ctx.fillStyle = CROWD_COLORS[Math.floor(hash01(i * 5 + 4) * CROWD_COLORS.length)];
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(x, y + bob, 3.1, 0, 6.29);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Banners strung across the front of the lower tier.
  const banners = [
    { x: 90, text: 'KAMPUNG UNITED', color: '#d7263d' },
    { x: 480, text: 'INJURY TIME', color: '#f5b301' },
    { x: 880, text: 'AKADEMI BIRU', color: '#2563eb' },
  ];
  for (const b of banners) {
    ctx.fillStyle = b.color;
    ctx.globalAlpha = 0.92;
    ctx.fillRect(b.x, 392, 210, 26);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.text, b.x + 105, 410);
  }
  // Flashbulbs: brief white starbursts where the crowd's cameras pop.
  for (const f of world.flashbulbs) {
    if (f.lit > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(f.lit * 6).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 9, 0, 6.29);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * 6.283;
        ctx.beginPath();
        ctx.moveTo(f.x + Math.cos(a) * 10, f.y + Math.sin(a) * 10);
        ctx.lineTo(f.x + Math.cos(a) * 17, f.y + Math.sin(a) * 17);
        ctx.stroke();
      }
    }
  }
  // LED ad boards along the touchline.
  const ads = ['make.fun', 'INJURY TIME', 'KAMPUNG UNITED', 'AKADEMI BIRU', 'GOLDEN GOAL'];
  for (let i = 0; i < ads.length; i++) {
    const x = 30 + i * 252;
    const g = ctx.createLinearGradient(x, 424, x, 448);
    g.addColorStop(0, '#101736');
    g.addColorStop(1, '#05070f');
    ctx.fillStyle = g;
    ctx.fillRect(x, 424, 240, 24);
    ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#7dd3fc';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ads[i], x + 120, 441);
  }
}

function drawPitch(ctx, world, t) {
  // The grass: a vertical gradient with mowing stripes, a sheen where the
  // floodlights hit, and a worn centre where the battle is fought.
  const g = ctx.createLinearGradient(0, PITCH.farY, 0, VIEW.h);
  g.addColorStop(0, '#2c7a3f');
  g.addColorStop(0.5, '#2f8a45');
  g.addColorStop(1, '#1f6b34');
  ctx.fillStyle = g;
  ctx.fillRect(0, PITCH.farY, VIEW.w, VIEW.h - PITCH.farY);
  for (let i = 0; i < 12; i++) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect((i * VIEW.w) / 12, PITCH.farY, VIEW.w / 12, VIEW.h - PITCH.farY);
  }
  // Sheen under the floodlights.
  const sheen = ctx.createRadialGradient(640, 620, 40, 640, 620, 520);
  sheen.addColorStop(0, 'rgba(255,250,210,0.10)');
  sheen.addColorStop(1, 'rgba(255,250,210,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, PITCH.farY, VIEW.w, VIEW.h - PITCH.farY);

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  // Touchlines.
  ctx.strokeRect(PITCH.left, PITCH.farY + 6, PITCH.right - PITCH.left, VIEW.h - PITCH.farY - 6);
  // Halfway line and centre circle (an ellipse in this side view).
  ctx.beginPath();
  ctx.moveTo(640, PITCH.farY + 6);
  ctx.lineTo(640, VIEW.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(640, 610, 92, 34, 0, 0, 6.29);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(640, 610, 3, 0, 6.29);
  ctx.fill();
  // Penalty boxes and six-yard boxes at both ends.
  for (const side of ['left', 'right']) {
    const dir = side === 'left' ? 1 : -1;
    const gx = side === 'left' ? PITCH.left : PITCH.right;
    ctx.strokeRect(Math.min(gx, gx + dir * 190), 512, 190, 208);
    ctx.strokeRect(Math.min(gx, gx + dir * 84), 540, 84, 152);
    ctx.beginPath();
    ctx.arc(gx + dir * 138, 610, 3, 0, 6.29);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.ellipse(gx + dir * 138, 610, 58, 26, 0, dir === 1 ? -1.1 : Math.PI - 1.1, dir === 1 ? 1.1 : Math.PI + 1.1);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy] of [[PITCH.left, PITCH.farY + 6], [PITCH.right, PITCH.farY + 6], [PITCH.left, VIEW.h], [PITCH.right, VIEW.h]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, 6.29);
    ctx.stroke();
  }
}

function drawGoal(ctx, side, world, t) {
  const goal = GOALS[side];
  const dir = side === 'left' ? 1 : -1;
  const netX = goal.postX + (side === 'left' ? -26 : 0);
  const bulge = world.phase === 'goal' && world.goalScorer === (side === 'right' ? 'home' : 'away') ? Math.sin(t * 14) * 3 : 0;
  // Net: a translucent box receding behind the line, crosshatched.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(netX + bulge * dir, goal.mouthTop, 26, goal.mouthBottom - goal.mouthTop);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let y = goal.mouthTop + 8; y < goal.mouthBottom; y += 12) {
    ctx.beginPath();
    ctx.moveTo(netX, y);
    ctx.lineTo(netX + 26, y);
    ctx.stroke();
  }
  for (let x = netX + 6; x < netX + 26; x += 7) {
    ctx.beginPath();
    ctx.moveTo(x, goal.mouthTop);
    ctx.lineTo(x, goal.mouthBottom);
    ctx.stroke();
  }
  // Posts and crossbar: white with a shaded edge so they read as tubes.
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(goal.lineX - 3, goal.mouthTop - 4, 6, goal.mouthBottom - goal.mouthTop + 4);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(goal.lineX + 3, goal.mouthTop - 4, 2, goal.mouthBottom - goal.mouthTop + 4);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(Math.min(goal.lineX, goal.postX) - 2, goal.mouthTop - 5, Math.abs(goal.postX - goal.lineX) + 8, 6);
  // The far post, a slimmer echo behind the near one.
  ctx.fillStyle = 'rgba(248,250,252,0.75)';
  ctx.fillRect(goal.postX - 2, goal.mouthTop, 4, goal.mouthBottom - goal.mouthTop);
}

export function drawStadiumScene(ctx, world, t) {
  drawSky(ctx, world);
  drawFloodlights(ctx, world, t);
  drawStands(ctx, world, t);
  drawPitch(ctx, world, t);
  drawGoal(ctx, 'left', world, t);
  drawGoal(ctx, 'right', world, t);
}
