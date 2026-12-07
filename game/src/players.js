// players.js — drawing the footballers. Big, expressive side-view figures
// built from shaded shapes: a running stride, a crouched press tell, a full
// slide, a bicycle kick, a keeper's dive and a cup-final celebration. Kits:
// Kampung United in red shirts and white shorts, the Academy in blue.

import { GROUND_Y } from './pitch.js';

const HOME = { shirt: '#c22430', shirtDark: '#8f1620', shorts: '#f4f1e8', socks: '#c22430', skin: '#8a5a34', hair: '#17130f' };
const AWAY = { shirt: '#2456c8', shirtDark: '#173c8f', shorts: '#12275e', socks: '#2456c8', skin: '#c98d5f', hair: '#241a10' };
const KEEPER_KIT = { shirt: '#f2b01e', shirtDark: '#c78d10', shorts: '#191919', socks: '#f2b01e', skin: '#6e4525', hair: '#0f0d0b' };

export function kitFor(p) {
  if (p.role === 'keeper') return KEEPER_KIT;
  return p.team === 'home' ? HOME : AWAY;
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawShadow(ctx, sx, groundDist, scale = 1) {
  ctx.save();
  ctx.globalAlpha = Math.max(0.08, 0.34 - groundDist * 0.0022);
  ctx.fillStyle = '#06230d';
  ellipse(ctx, sx, GROUND_Y + 24, 30 * scale, 7 * scale);
  ctx.restore();
}

function limb(ctx, x1, y1, x2, y2, w, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// A runner in profile. pose carries the animation: stride phase, body lean,
// vertical bob, and one of the special poses (slide / bicycle / celebrate /
// crouch / sprawl). All proportions are in world units, feet at (0,0) local.
function drawFigure(ctx, p, sx, kit) {
  const groundY = GROUND_Y - p.z;
  const run = Math.abs(p.vx) > 12 && p.z <= 0;
  const phase = p.animT * (Math.abs(p.vx) > 200 ? 13 : 10);
  const stride = run ? Math.sin(phase) : 0;
  const stride2 = run ? Math.sin(phase + Math.PI) : 0;
  const bob = run ? Math.abs(Math.cos(phase)) * 3.4 : Math.sin(p.animT * 2.2) * 1.1;
  const f = p.facing;

  ctx.save();
  ctx.translate(sx, groundY);
  ctx.scale(f, 1);

  const sliding = p.slideT > 0 || (p.mode === 'slide');
  const crouching = p.mode === 'windup';
  const sprawled = p.mode === 'sprawled';
  const bicycle = p.bikeT > 0;
  const celebrating = p.celebrateT > 0;

  if (sprawled) {
    // Flat on the turf, one arm flung out toward where the ball went.
    limb(ctx, -6, -6, -34, -3, 9, kit.shorts);
    limb(ctx, -30, -3, -52, -6, 7, kit.socks);
    limb(ctx, 0, -10, 26, -8, 10, kit.shirt);
    limb(ctx, 24, -8, 48, -14, 7, kit.skin);
    ctx.fillStyle = kit.shirt;
    ellipse(ctx, 4, -12, 15, 10);
    ctx.fillStyle = kit.skin;
    ellipse(ctx, 26, -14, 8.5, 8);
    ctx.fillStyle = kit.hair;
    ellipse(ctx, 27, -19, 8, 5);
    ctx.restore();
    return;
  }

  if (sliding) {
    // One leg stretched at the ball, the other trailing, body low.
    limb(ctx, 0, -16, 34, -6, 9, kit.shorts);
    limb(ctx, 32, -6, 52, -4, 7, kit.socks); // boot toward the ball
    limb(ctx, -2, -14, -24, -8, 9, kit.shorts);
    limb(ctx, -22, -8, -38, -14, 7, kit.socks);
    ctx.fillStyle = kit.shirtDark;
    ellipse(ctx, -2, -22, 17, 10);
    ctx.fillStyle = kit.shirt;
    ellipse(ctx, 2, -24, 15, 9);
    limb(ctx, 4, -26, -14, -34, 7, kit.skin); // arm bracing behind
    ctx.fillStyle = kit.skin;
    ellipse(ctx, 20, -30, 8.5, 8.5);
    ctx.fillStyle = kit.hair;
    ellipse(ctx, 21, -36, 8.5, 5);
    ctx.restore();
    return;
  }

  if (bicycle) {
    // Upside down in the air, striking leg whipped over his head.
    const k = 1 - Math.abs(p.bikeT / 0.72 - 0.5) * 2; // 0..1..0 arc
    ctx.translate(0, -34 - k * 16);
    ctx.rotate(-0.85 - k * 0.85);
    limb(ctx, 0, 0, 26, -18 - k * 10, 9, kit.shorts);
    limb(ctx, 24, -16 - k * 10, 44, -30 - k * 14, 7, kit.socks); // striking boot
    limb(ctx, 0, 0, -20, 10, 9, kit.shorts);
    limb(ctx, -18, 9, -30, 26, 7, kit.socks);
    ctx.fillStyle = kit.shirt;
    ellipse(ctx, -4, 6, 16, 10);
    limb(ctx, -8, 8, -26, 22, 7, kit.skin);
    ctx.fillStyle = kit.skin;
    ellipse(ctx, -22, 12, 8.5, 8.5);
    ctx.fillStyle = kit.hair;
    ellipse(ctx, -23, 7, 8.5, 5);
    ctx.restore();
    return;
  }

  // Legs (shorts thigh + sock shin), animated by the stride.
  const hipY = -46 + (crouching ? 10 : 0) - bob;
  const knee1 = { x: 6 + stride * 13, y: -24 + (crouching ? 6 : 0) };
  const foot1 = { x: 4 + stride * 22, y: Math.min(0, -Math.abs(stride) * 9) - (p.z > 0 ? 6 : 0) };
  const knee2 = { x: -4 + stride2 * 12, y: -24 + (crouching ? 6 : 0) };
  const foot2 = { x: -2 + stride2 * 20, y: Math.min(0, -Math.abs(stride2) * 8) - (p.z > 0 ? 4 : 0) };
  limb(ctx, 2, hipY, knee1.x, knee1.y, 10, kit.shorts);
  limb(ctx, knee1.x, knee1.y, foot1.x, foot1.y, 7.5, kit.socks);
  limb(ctx, -2, hipY, knee2.x, knee2.y, 10, kit.shorts);
  limb(ctx, knee2.x, knee2.y, foot2.x, foot2.y, 7.5, kit.socks);
  // Boots
  ctx.fillStyle = '#14100c';
  ellipse(ctx, foot1.x + 3, foot1.y - 1, 6.5, 3.4);
  ellipse(ctx, foot2.x + 3, foot2.y - 1, 6.5, 3.4);

  // Torso: a shaded shirt leaning into the run (or rearing up to celebrate).
  const lean = celebrating ? -0.12 : crouching ? 0.34 : Math.max(-0.08, Math.min(0.3, p.vx * 0.0009 * f + (run ? 0.14 : 0.03)));
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  const torso = ctx.createLinearGradient(0, -38, 0, 2);
  torso.addColorStop(0, kit.shirt);
  torso.addColorStop(1, kit.shirtDark);
  ctx.fillStyle = torso;
  ctx.beginPath();
  ctx.moveTo(-11, 2);
  ctx.lineTo(11, 2);
  ctx.lineTo(8, -34);
  ctx.lineTo(-8, -34);
  ctx.closePath();
  ctx.fill();
  // Shirt number flash
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-2.5, -28, 5, 12);
  // Arms
  if (celebrating) {
    limb(ctx, 6, -30, 20, -52, 7, kit.skin);
    limb(ctx, -6, -30, -18, -50, 7, kit.skin);
  } else if (crouching) {
    limb(ctx, 7, -28, 18, -12, 7, kit.skin);
    limb(ctx, -7, -28, -16, -10, 7, kit.skin);
  } else {
    const swing = run ? stride * 12 : Math.sin(p.animT * 2.2) * 3;
    limb(ctx, 7, -30, 14 + swing, -12, 7, kit.skin);
    limb(ctx, -7, -30, -12 - swing, -13, 7, kit.skin);
  }
  // Head
  ctx.fillStyle = kit.skin;
  ellipse(ctx, 2, -44, 9, 9.5);
  ctx.fillStyle = kit.hair;
  ctx.beginPath();
  ctx.ellipse(1, -49, 9.4, 6, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

export function drawKeeper(ctx, keeper, sx) {
  const kit = kitFor(keeper);
  if (keeper.mode === 'dive' || keeper.mode === 'sprawled') {
    // Horizontal in the air (or on the ground), gloves stretched to the ball.
    ctx.save();
    ctx.translate(sx, GROUND_Y - keeper.z);
    ctx.scale(keeper.facing, 1);
    const air = keeper.mode === 'dive';
    ctx.rotate(air ? -0.28 : 0);
    limb(ctx, -30, 0, -52, 8, 8, kit.shorts);
    limb(ctx, -48, 7, -64, 14, 6.5, kit.socks);
    limb(ctx, -26, 2, -40, -10, 8, kit.shorts);
    const body = ctx.createLinearGradient(0, -12, 0, 10);
    body.addColorStop(0, kit.shirt);
    body.addColorStop(1, kit.shirtDark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    limb(ctx, 26, -4, 52, -10, 7.5, kit.skin); // top glove arm
    limb(ctx, 24, 4, 46, 10, 7.5, kit.skin);
    ctx.fillStyle = '#f7f7f7';
    ellipse(ctx, 55, -11, 6.5, 6.5);
    ellipse(ctx, 49, 11, 6.5, 6.5);
    ctx.fillStyle = kit.skin;
    ellipse(ctx, 36, -8, 8.5, 8.5);
    ctx.fillStyle = kit.hair;
    ellipse(ctx, 37, -13, 8.5, 5);
    ctx.restore();
    return;
  }
  drawFigure(ctx, keeper, sx, kit);
}

export function drawPlayer(ctx, p, sx) {
  drawShadow(ctx, sx, p.z, p.role === 'keeper' ? 1.05 : 1);
  if (p.role === 'keeper') {
    drawKeeper(ctx, p, sx);
    return;
  }
  drawFigure(ctx, p, sx, kitFor(p));
}

// The ball: a shaded sphere with pentagon patches and a motion trail when it
// is travelling fast, plus its shadow on the turf.
export function drawBall(ctx, ball, sx, trail) {
  const sy = GROUND_Y - ball.z;
  ctx.save();
  ctx.globalAlpha = Math.max(0.1, 0.32 - ball.z * 0.0016);
  ctx.fillStyle = '#06230d';
  ellipse(ctx, sx, GROUND_Y + 24, 13 + ball.z * 0.02, 4.4);
  ctx.restore();
  if (trail) {
    for (let i = 0; i < trail.length; i++) {
      const t = trail[i];
      ctx.save();
      ctx.globalAlpha = (i / trail.length) * 0.35;
      ctx.fillStyle = '#ffffff';
      ellipse(ctx, t.sx, GROUND_Y - t.z, 10.5, 10.5);
      ctx.restore();
    }
  }
  const g = ctx.createRadialGradient(sx - 4, sy - 5, 2, sx, sy, 13);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.65, '#e8ecf2');
  g.addColorStop(1, '#9aa5b5');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c2733';
  ellipse(ctx, sx, sy - 1, 4.2, 4.2);
  ellipse(ctx, sx - 7, sy + 4, 3, 3);
  ellipse(ctx, sx + 7, sy + 4, 3, 3);
  ellipse(ctx, sx + 1, sy + 8, 3, 2.6);
}
