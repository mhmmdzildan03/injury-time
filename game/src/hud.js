// hud.js — the broadcast furniture: the scoreboard that tells the story of
// the final in every frame, the stamina and shot-charge meters, the big
// moment banners (GOAL!, CHAMPIONS) and the control hints. All gradients and
// soft shadows; nothing flat, nothing clipped.

import { VIEW_W } from './pitch.js';
import { clockLabel } from './sim.js';

function roundRect(ctx, x, y, w, h, r = 10) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(16,22,48,0.94)');
  g.addColorStop(1, 'rgba(7,10,26,0.94)');
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(150,180,255,0.35)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
}

export function scoreboardText(match) {
  const clock = clockLabel(match);
  if (match.phase === 'cup') return `FULL TIME · ${clock} · CHAMPIONS`;
  if (match.phase === 'fulltime') return `FULL TIME · ${clock}`;
  if (match.phase === 'goal') return `GOAL · ${clock} · GOLDEN GOAL`;
  return `FINAL · ${clock} · GOLDEN GOAL`;
}

export function drawScoreboard(ctx, match) {
  const clock = clockLabel(match);
  panel(ctx, 26, 22, 468, 86);
  ctx.textBaseline = 'middle';
  // Competition tag
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2b01e';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('INJURY TIME — THE CUP FINAL', 44, 40);
  // Teams and score (sized to clear the clock chip on the right)
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(`KAMPUNG UTD  ${match.score.home} – ${match.score.away}  ACADEMY`, 44, 70);
  // Clock chip on the right of the panel
  const chipG = ctx.createLinearGradient(0, 52, 0, 92);
  chipG.addColorStop(0, '#c22430');
  chipG.addColorStop(1, '#8f1620');
  roundRect(ctx, 372, 52, 104, 40, 9);
  ctx.fillStyle = chipG;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(clockLabel(match), 424, 73);
  // Story line under the score
  ctx.textAlign = 'left';
  ctx.fillStyle = '#bcd0ff';
  ctx.font = '700 14.5px system-ui, sans-serif';
  const story =
    match.phase === 'cup'
      ? `FULL TIME · ${clock} · CHAMPIONS`
      : match.phase === 'fulltime'
        ? `FULL TIME · ${clock} · SO NEAR`
        : match.phase === 'goal'
          ? `GOAL · ${clock} · THE GOLDEN GOAL`
          : `FINAL · CUP · ${clock} · GOLDEN GOAL`;
  ctx.fillText(story, 44, 96 - 2);
  return story;
}

export function drawMeters(ctx, match, striker) {
  // Stamina bar, bottom-left, with the sprint label.
  const x = 26;
  const y = 646;
  panel(ctx, x, y - 14, 252, 58);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#bcd0ff';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(striker.exhausted ? 'STAMINA — WINDED' : 'STAMINA · SHIFT TO SPRINT', x + 14, y + 2);
  const w = 224;
  roundRect(ctx, x + 14, y + 12, w, 13, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const frac = Math.max(0, Math.min(1, striker.stamina / 100));
  if (frac > 0.02) {
    const g = ctx.createLinearGradient(x + 14, 0, x + 14 + w, 0);
    g.addColorStop(0, striker.exhausted ? '#d95f4b' : '#57d977');
    g.addColorStop(1, striker.exhausted ? '#f2b01e' : '#b8f25e');
    roundRect(ctx, x + 14, y + 12, w * frac, 13, 6);
    ctx.fillStyle = g;
    ctx.fill();
  }
  // Shot charge, bottom-centre, only while charging.
  if (match.charging) {
    const cx = VIEW_W / 2 - 170;
    const cy = 640;
    panel(ctx, cx, cy, 340, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHOT POWER — RELEASE SPACE · AIM WITH ↑ ↓', VIEW_W / 2, cy + 15);
    roundRect(ctx, cx + 18, cy + 27, 304, 13, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fill();
    const g = ctx.createLinearGradient(cx + 18, 0, cx + 322, 0);
    g.addColorStop(0, '#f2b01e');
    g.addColorStop(1, '#e33f2e');
    roundRect(ctx, cx + 18, cy + 27, Math.max(8, 304 * match.charge), 13, 6);
    ctx.fillStyle = g;
    ctx.fill();
  }
}

export function drawBanner(ctx, text, sub, t, colour = '#f2b01e') {
  // A broadcast banner that scales in with a soft glow, mid-screen.
  const pop = Math.min(1, t * 3.2);
  const scale = 0.7 + 0.3 * (1 - Math.pow(1 - pop, 3));
  ctx.save();
  ctx.translate(VIEW_W / 2, 252);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, t * 4);
  ctx.shadowColor = colour;
  ctx.shadowBlur = 42;
  ctx.fillStyle = colour;
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText(sub, 0, 66);
  ctx.restore();
}

export function drawHints(ctx, phase) {
  ctx.save();
  ctx.globalAlpha = 0.92;
  panel(ctx, VIEW_W - 356, 22, 330, 62);
  ctx.fillStyle = '#dbe6ff';
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (phase === 'play') {
    ctx.fillText('← → MOVE · SHIFT SPRINT · X PASS', VIEW_W - 338, 42);
    ctx.fillText('HOLD SPACE: SHOT · W JUMP · R RESTART', VIEW_W - 338, 64);
  } else {
    ctx.fillText('PRESS R FOR THE REMATCH', VIEW_W - 338, 53);
  }
  ctx.restore();
}

export function drawVignette(ctx) {
  const g = ctx.createRadialGradient(VIEW_W / 2, 360, 320, VIEW_W / 2, 360, 780);
  g.addColorStop(0, 'rgba(2,4,12,0)');
  g.addColorStop(1, 'rgba(2,4,12,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, 720);
}
