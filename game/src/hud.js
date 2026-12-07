// hud.js — everything drawn over the match: the scoreboard that tells the
// story in every frame, the stoppage clock, stamina and shot power, the
// control hints, and the big GOAL / FULL TIME / CHAMPIONS banners.
import { CLOCK, TEAMS, VIEW, clockLabel } from './config.js';
import { clamp } from './random.js';

function pill(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

export function drawScoreboard(ctx, world) {
  const cx = VIEW.w / 2;
  const urgent = world.minute >= CLOCK.endMinute - 1;
  // Glass bar: dark navy, gold rim, a red clock when time is nearly gone.
  ctx.fillStyle = 'rgba(5,8,20,0.82)';
  pill(ctx, cx - 250, 14, 500, 46, 12);
  ctx.fill();
  ctx.strokeStyle = urgent ? '#ef4444' : '#f5b301';
  ctx.lineWidth = 2;
  pill(ctx, cx - 250, 14, 500, 46, 12);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5b301';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('FINAL · CUP', cx - 178, 37);
  ctx.fillStyle = urgent ? '#ff6b6b' : '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(clockLabel(world.minute), cx - 92, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.home.short} ${world.homeGoals}–${world.awayGoals} ${TEAMS.away.short}`, cx + 62, 38);
  // Golden-goal tag: the rule that makes one goal win the cup.
  ctx.fillStyle = '#f5b301';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('GOLDEN GOAL', cx + 198, 37);
}

function drawStamina(ctx, world) {
  const me = world.players.find((p) => p.id === world.controlledId);
  if (!me || world.phase !== 'play') return;
  const x = 28;
  const y = VIEW.h - 58;
  ctx.fillStyle = 'rgba(5,8,20,0.75)';
  pill(ctx, x - 8, y - 8, 216, 42, 9);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA', x, y + 3);
  const w = 118;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  pill(ctx, x + 72, y - 6, w, 12, 6);
  ctx.fill();
  const frac = clamp(me.stamina / 100, 0, 1);
  ctx.fillStyle = frac < 0.25 ? '#ef4444' : frac < 0.55 ? '#f5b301' : '#22c55e';
  pill(ctx, x + 72, y - 6, Math.max(8, w * frac), 12, 6);
  ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('SHIFT sprint', x, y + 24);
}

function drawPowerMeter(ctx, world) {
  if (!world.charging) return;
  const me = world.players.find((p) => p.id === world.controlledId);
  if (!me) return;
  const x = me.x - 44;
  const y = 500;
  ctx.fillStyle = 'rgba(5,8,20,0.8)';
  pill(ctx, x - 6, y - 22, 100, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHOT', x, y - 8);
  const w = 88;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  pill(ctx, x, y + 2, w, 10, 5);
  ctx.fill();
  const frac = clamp(world.charge, 0, 1);
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#22c55e');
  g.addColorStop(0.6, '#f5b301');
  g.addColorStop(1, '#ef4444');
  ctx.fillStyle = g;
  pill(ctx, x, y + 2, Math.max(6, w * frac), 10, 5);
  ctx.fill();
}

function drawHints(ctx, world) {
  if (world.phase !== 'play') return;
  ctx.fillStyle = 'rgba(5,8,20,0.62)';
  pill(ctx, VIEW.w / 2 - 300, VIEW.h - 34, 600, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('← → ↑ ↓  move    SHIFT  sprint    X  pass    SPACE  hold, release to shoot    R  restart', VIEW.w / 2, VIEW.h - 22);
}

function bigBanner(ctx, world, t, lines) {
  const cx = VIEW.w / 2;
  const pop = world.phaseT < 0.3 ? 0.7 + (world.phaseT / 0.3) * 0.3 : 1;
  ctx.save();
  ctx.translate(cx, 300);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = lines.color;
  ctx.font = `900 ${lines.size}px system-ui, sans-serif`;
  ctx.fillText(lines.main, 0, 0);
  ctx.shadowBlur = 0;
  if (lines.sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(lines.sub, 0, 46);
  }
  ctx.restore();
}

export function drawHud(ctx, world, t) {
  drawScoreboard(ctx, world);
  drawStamina(ctx, world);
  drawPowerMeter(ctx, world);
  drawHints(ctx, world);

  if (world.message && world.messageT > 0) {
    ctx.save();
    ctx.globalAlpha = clamp(world.messageT, 0, 1);
    ctx.fillStyle = world.message === 'SAVED!' ? '#7dd3fc' : '#f5b301';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12;
    ctx.fillText(world.message, VIEW.w / 2, 190);
    ctx.restore();
  }

  if (world.phase === 'goal') {
    const home = world.goalScorer === 'home';
    bigBanner(ctx, world, t, {
      main: 'GOAL!',
      sub: home ? `Bima wins it — Kampung United ${world.homeGoals}–${world.awayGoals}` : `Akademi Biru ${world.homeGoals}–${world.awayGoals} — golden goal`,
      color: home ? '#f5b301' : '#7dd3fc',
      size: 92,
    });
  }
  if (world.phase === 'cup') {
    bigBanner(ctx, world, t, {
      main: 'CHAMPIONS!',
      sub: `Kampung United lift the cup — ${world.homeGoals}–${world.awayGoals} after ${clockLabel(world.minute)}`,
      color: '#f5b301',
      size: 84,
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Press R for a rematch', VIEW.w / 2, 474);
  }
  if (world.phase === 'fulltime') {
    const won = world.winner === 'home';
    const drawn = world.winner === null;
    bigBanner(ctx, world, t, {
      main: 'FULL TIME',
      sub: drawn
        ? `It ends level — Kampung United ${world.homeGoals}–${world.awayGoals} Akademi Biru`
        : won
          ? `Kampung United win ${world.homeGoals}–${world.awayGoals}`
          : `Akademi Biru win ${world.homeGoals}–${world.awayGoals} — so close`,
      color: won ? '#f5b301' : '#e2e8f0',
      size: 72,
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Press R for a rematch', VIEW.w / 2, 474);
  }
}
