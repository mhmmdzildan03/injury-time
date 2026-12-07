// render.js — the players, the ball and the night itself: shadows, kit
// gradients, run cycles, slide tackles, bicycle kicks, keeper dives,
// confetti, fireworks and the ball's motion trail. One frame is drawn by
// drawScene(ctx, world, t); t is seconds, frozen by the staged moments.
import { PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { clamp, hash01 } from './random.js';
import { drawStadiumScene } from './pitch.js';

function groundY(lane) {
  // A lane offset below the ground line reads as nearer the camera.
  return PITCH.groundY + (lane - 6) * 0.9;
}

function drawShadow(ctx, x, y, z, scale) {
  const s = Math.max(0.25, 1 - z / 220) * scale;
  ctx.fillStyle = `rgba(0,0,0,${(0.34 * s).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 17 * s, 5 * s, 0, 0, 6.29);
  ctx.fill();
}

function kitGradient(ctx, x, y, color, color2) {
  const g = ctx.createLinearGradient(x - 10, y - 26, x + 10, y + 6);
  g.addColorStop(0, color2);
  g.addColorStop(0.45, color);
  g.addColorStop(1, '#00000055');
  return g;
}

function drawPlayer(ctx, p, world, t) {
  const y = groundY(p.lane) - (p.diveZ || 0);
  const z = p.diveZ || 0;
  const running = Math.hypot(p.vx, p.vy) > 24;
  const swing = running ? Math.sin(p.runPhase) * 9 : 0;
  const isKeeper = p.role === 'keeper';
  const kit = isKeeper ? (p.team === 'home' ? TEAMS.keeperHome : TEAMS.keeperAway) : TEAMS[p.team];
  const controlled = world.controlledId === p.id && world.phase === 'play';

  drawShadow(ctx, p.x, groundY(p.lane), z, isKeeper ? 1.05 : 1);

  ctx.save();
  ctx.translate(p.x, y);

  if (p.state === 'slide') {
    // Sliding tackle: body horizontal, one leg out, grass kicking up.
    ctx.rotate(p.face * 1.35);
    ctx.fillStyle = kit.shorts;
    ctx.fillRect(-14, -5, 26, 9);
    ctx.fillStyle = kitGradient(ctx, 0, 0, kit.kit, kit.kit2);
    ctx.fillRect(-8, -14, 18, 12);
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(12, -8, 5.5, 0, 6.29);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (p.bicycle) {
    // The bicycle kick: body horizontal in the air, one leg scissored up.
    // Drawn big, with a glow behind him, so the poster moment reads at a
    // glance even when the contact sheet shrinks it.
    const glow = ctx.createRadialGradient(0, -10, 4, 0, -10, 52);
    glow.addColorStop(0, 'rgba(255,255,255,0.34)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-52, -62, 104, 104);
    ctx.scale(1.55, 1.55);
    ctx.rotate(-p.face * 1.45);
    ctx.fillStyle = kit.shorts;
    ctx.fillRect(-12, -4, 22, 9);
    ctx.fillStyle = kitGradient(ctx, 0, 0, kit.kit, kit.kit2);
    ctx.fillRect(-6, -14, 16, 12);
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(10, -8, 5.5, 0, 6.29);
    ctx.fill();
    // The striking leg, kicked high.
    ctx.strokeStyle = '#1c2733';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-10, 2);
    ctx.lineTo(-22, -18);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (p.state === 'dive') {
    // Keeper mid-dive: body stretched toward the ball, gloves out.
    const reach = p.face;
    ctx.rotate(reach * 0.9);
    ctx.fillStyle = kitGradient(ctx, 0, 0, kit.kit, kit.kit2);
    ctx.fillRect(-16, -12, 30, 13);
    ctx.fillStyle = kit.shorts;
    ctx.fillRect(-14, 1, 24, 8);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(16, -8, 5, 0, 6.29);
    ctx.arc(16, 2, 5, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(-18, -6, 5.5, 0, 6.29);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (p.celebrate > 0) {
    // Arms raised, mid-celebration bounce.
    const bounce = Math.abs(Math.sin(t * 7 + p.id.charCodeAt(1))) * 6;
    ctx.translate(0, -bounce);
    ctx.strokeStyle = '#e8b98a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-8, -18);
    ctx.lineTo(-16, -34);
    ctx.moveTo(8, -18);
    ctx.lineTo(16, -34);
    ctx.stroke();
  } else if (running) {
    // Arms pumping with the run.
    ctx.strokeStyle = '#e8b98a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-8, -18);
    ctx.lineTo(-8 + swing * 0.5, -8);
    ctx.moveTo(8, -18);
    ctx.lineTo(8 - swing * 0.5, -8);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#e8b98a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-8, -18);
    ctx.lineTo(-9, -8);
    ctx.moveTo(8, -18);
    ctx.lineTo(9, -8);
    ctx.stroke();
  }

  // Legs: two dark socks stepping through the run cycle.
  ctx.strokeStyle = kit.socks;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-4, -2);
  ctx.lineTo(-4 + swing, 0);
  ctx.moveTo(4, -2);
  ctx.lineTo(4 - swing, 0);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-7 + swing, -2, 7, 4);
  ctx.fillRect(1 - swing, -2, 7, 4);

  // Torso: the kit, shaded as a gradient, with a white chest band for home.
  ctx.fillStyle = kitGradient(ctx, 0, 0, kit.kit, kit.kit2);
  ctx.beginPath();
  ctx.roundRect(-11, -30, 22, 30, 6);
  ctx.fill();
  if (p.team === 'home' && !isKeeper) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-11, -22, 22, 5);
  }
  // Shirt number, small but readable.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(p.number), 0, -15);
  // Shorts.
  ctx.fillStyle = kit.shorts;
  ctx.fillRect(-10, -3, 20, 6);

  // Head: skin, hair, and a hint of a face turned toward play.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(0, -37, 7.5, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#14100c';
  ctx.beginPath();
  ctx.arc(0, -39, 7.5, Math.PI, 6.29);
  ctx.fill();
  ctx.fillStyle = '#14100c';
  ctx.fillRect(-7.5 + (p.face > 0 ? 4 : 0), -41, 4, 3);

  // The controlled striker gets a gold ring so the eye finds him at once.
  if (controlled) {
    ctx.strokeStyle = '#f5b301';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 2, 20, 7, 0, 0, 6.29);
    ctx.stroke();
    ctx.fillStyle = '#f5b301';
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(-6, -46);
    ctx.lineTo(6, -46);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBall(ctx, world, t) {
  const ball = world.ball;
  const y = groundY(ball.y) - ball.z;
  // Motion trail: the last positions, fading, so a shot reads at speed.
  for (let i = ball.trail.length - 1; i >= 1; i--) {
    const tp = ball.trail[i];
    const a = 0.28 * (1 - i / ball.trail.length);
    if (a <= 0.02) continue;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(tp.x, groundY(tp.y) - tp.z, 7 * (1 - i / 14), 0, 6.29);
    ctx.fill();
  }
  drawShadow(ctx, ball.x, groundY(ball.y), ball.z, 0.7);
  // The ball: white with dark patches and a seam, spinning with its roll.
  ctx.save();
  ctx.translate(ball.x, y);
  ctx.rotate(world.time * 4);
  const g = ctx.createRadialGradient(-2, -3, 1, 0, 0, 8);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, 6.29);
  ctx.fill();
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * 6.283 + 0.6;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 5.2, Math.sin(a) * 5.2, 1.6, 0, 6.29);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, world, t) {
  // Confetti: coloured slips tumbling down over the pitch.
  for (const c of world.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
  // Fireworks: expanding rings of sparks over the stands.
  for (const f of world.fireworks) {
    const k = f.t / 1.4;
    const alpha = Math.max(0, 1 - k);
    for (let i = 0; i < f.sparks; i++) {
      const a = (i / f.sparks) * 6.283 + f.t;
      const r = f.r * (0.25 + 0.75 * k);
      ctx.fillStyle = f.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r * 0.85, 2.4, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawTrophyLift(ctx, world, t) {
  // The cup moment: the striker lifts the trophy at the centre spot while
  // his teammates slide in around him, fireworks overhead.
  const cx = 640;
  const cy = groundY(10);
  ctx.save();
  ctx.translate(cx, cy - 26 - Math.abs(Math.sin(t * 3)) * 4);
  // Trophy: gold cup with handles, glinting.
  const g = ctx.createLinearGradient(-14, -64, 14, -10);
  g.addColorStop(0, '#fff3b0');
  g.addColorStop(0.5, '#f5b301');
  g.addColorStop(1, '#b8860b');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-13, -62);
  ctx.lineTo(13, -62);
  ctx.lineTo(10, -38);
  ctx.quadraticCurveTo(0, -28, -10, -38);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f5b301';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-15, -52, 7, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(15, -52, 7, Math.PI * 1.5, Math.PI * 0.5);
  ctx.stroke();
  ctx.fillStyle = '#f5b301';
  ctx.fillRect(-4, -30, 8, 12);
  ctx.fillRect(-12, -18, 24, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(-5, -54, 3, 0, 6.29);
  ctx.fill();
  ctx.restore();
}

export function drawScene(ctx, world, t) {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  drawStadiumScene(ctx, world, t);
  // The cup is lifted under a deeper night than the match was played in.
  if (world.cupNight) {
    ctx.fillStyle = 'rgba(5,8,30,0.22)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }

  // Players, far lanes first so nearer ones overlap correctly.
  const sorted = [...world.players].sort((a, b) => a.lane - b.lane);
  for (const p of sorted) drawPlayer(ctx, p, world, t);
  if (world.phase === 'cup') drawTrophyLift(ctx, world, t);
  drawBall(ctx, world, t);
  drawParticles(ctx, world, t);

  // A soft vignette pulls the eye to the middle of the pitch.
  const v = ctx.createRadialGradient(640, 380, 260, 640, 380, 760);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.30)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

// A still frame of the current world, used by the staged moments: the
// caller picks t, the scene draws exactly that instant.
export function drawStill(ctx, world, t) {
  drawScene(ctx, world, t);
}
