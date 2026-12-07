// world.js — the match itself, with no drawing and no DOM: teams, the ball,
// the stoppage clock, tackling, passing, shooting and the keeper's dive.
// main.js renders this state; moments.js stages it for screenshots; the
// Node logic test steps it headlessly. All chance comes from the world's
// seeded RNG, so a fixed seed replays the same match.
import { BALL, CLOCK, CROSSBAR_Z, DEFENCE, GOALS, KEEPER, PITCH, PLAYER, TEAMS } from './config.js';
import { clamp, dist, lerp, mulberry32, range } from './random.js';

const DT = 1 / 60;

function makePlayer(id, team, number, name, role, x, lane, kit) {
  return {
    id, team, number, name, role, x, lane,
    vx: 0, vy: 0, speed: 0, face: team === 'home' ? 1 : -1,
    stamina: PLAYER.staminaMax, state: 'run', stateT: 0,
    slideVx: 0, slideVy: 0, tackleCooldown: 0, pressT: 0, runPhase: Math.random() * 6,
    hasBall: false, celebrate: 0, dive: null,
  };
}

export function createWorld(seed = 20261207) {
  const rng = mulberry32(seed);
  const home = [
    makePlayer('h9', 'home', 9, 'Bima', 'striker', 640, 6, TEAMS.home),
    makePlayer('h8', 'home', 8, 'Raka', 'midfield', 700, -14, TEAMS.home),
    makePlayer('h7', 'home', 7, 'Dedi', 'midfield', 680, 22, TEAMS.home),
    makePlayer('h4', 'home', 4, 'Agus', 'defence', 330, -10, TEAMS.home),
    makePlayer('h5', 'home', 5, 'Joko', 'defence', 380, 18, TEAMS.home),
    makePlayer('h1', 'home', 1, 'Fajar', 'keeper', 108, 4, TEAMS.keeperHome),
  ];
  const away = [
    makePlayer('a11', 'away', 11, 'Rian', 'striker', 420, -8, TEAMS.away),
    makePlayer('a10', 'away', 10, 'Gilang', 'midfield', 800, 14, TEAMS.away),
    makePlayer('a6', 'away', 6, 'Bagas', 'midfield', 1020, -16, TEAMS.away),
    makePlayer('a3', 'away', 3, 'Tono', 'defence', 880, 10, TEAMS.away),
    makePlayer('a2', 'away', 2, 'Eko', 'defence', 1010, -12, TEAMS.away),
    makePlayer('a1', 'away', 1, 'Dimas', 'keeper', 1172, 0, TEAMS.keeperAway),
  ];
  const world = {
    seed, rng, time: 0,
    minute: CLOCK.startMinute,
    homeGoals: 0, awayGoals: 1,
    phase: 'play', phaseT: 0,
    goldenGoal: true,
    winner: null, // 'home' | 'away' | null
    goalScorer: null,
    players: [...home, ...away],
    controlledId: 'h9',
    ball: { x: 640, y: 6, z: 0, vx: 0, vy: 0, vz: 0, owner: null, target: null, trail: [] },
    charge: 0, charging: false,
    message: null, messageT: 0,
    confetti: [], fireworks: [], flashbulbs: [],
    events: [], // human-readable log the test and the HUD read
    stats: { passes: 0, shots: 0, saves: 0, tackles: 0, tacklesBeaten: 0 },
  };
  world.ball.owner = byId(world, 'h9');
  byId(world, 'h9').hasBall = true;
  seedCrowd(world);
  return world;
}

export function byId(world, id) {
  return world.players.find((p) => p.id === id);
}

export function controlled(world) {
  return byId(world, world.controlledId);
}

function seedCrowd(world) {
  // Flashbulb schedule for the whole match, fixed by the seed: the crowd
  // pops its cameras at the same moments every replay.
  for (let i = 0; i < 26; i++) {
    world.flashbulbs.push({ at: 2 + world.rng() * 40, x: 60 + world.rng() * 1160, y: 170 + world.rng() * 230, lit: 0 });
  }
}

function log(world, text) {
  world.events.push({ t: +world.time.toFixed(2), text });
}

function burstConfetti(world, n, x0, x1) {
  const colors = ['#f5b301', '#d7263d', '#ffffff', '#2563eb', '#22c55e', '#ff7a1a'];
  for (let i = 0; i < n; i++) {
    world.confetti.push({
      x: range(world.rng, x0, x1), y: range(world.rng, -40, 120),
      vx: range(world.rng, -24, 24), vy: range(world.rng, 40, 130),
      color: colors[Math.floor(world.rng() * colors.length)],
      rot: world.rng() * 6.28, vr: range(world.rng, -6, 6), w: range(world.rng, 5, 9), h: range(world.rng, 3, 6),
    });
  }
}

function burstFirework(world, x, y) {
  const colors = ['#f5b301', '#ff5a5a', '#7dd3fc', '#c084fc', '#4ade80'];
  const color = colors[Math.floor(world.rng() * colors.length)];
  world.fireworks.push({ x, y, t: 0, color, sparks: 26, r: range(world.rng, 60, 110) });
}

// --- passing ---------------------------------------------------------------

function bestPassTarget(world, from, fallback = false) {
  const mates = world.players.filter((p) => p.team === from.team && p.id !== from.id && p.role !== 'keeper');
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const d = dist(from.x, from.lane, mate.x, mate.lane);
    if (d > 460 || d < 40) continue;
    // A pass goes forwards or sideways, never backwards into trouble:
    // a mate behind the carrier is a target only when nobody else is.
    const ahead = (mate.x - from.x) * (from.team === 'home' ? 1 : -1);
    if (ahead < -20 && !fallback) continue;
    const nearestFoe = Math.min(...world.players.filter((p) => p.team !== from.team && p.role !== 'keeper').map((p) => dist(mate.x, mate.lane, p.x, p.lane)));
    const score = ahead * 1.6 + nearestFoe * 1.4 - d * 0.35 - (ahead < -20 ? 200 : 0);
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  if (!best && !fallback) return bestPassTarget(world, from, true);
  return best;
}

function doPass(world, from) {
  const target = bestPassTarget(world, from);
  if (!target) return false;
  const ball = world.ball;
  from.hasBall = false;
  ball.owner = null;
  // Lead the receiver: the ball arrives where he will be, not where he is.
  const leadX = target.x + (target.team === 'home' ? 26 : -26);
  const dx = leadX - ball.x;
  const dy = target.lane - ball.y;
  const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  const speed = Math.min(BALL.passSpeed, 300 + d * 0.9);
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = 130;
  ball.target = target;
  // The passer cannot win his own pass straight back for a beat.
  ball.passFrom = from.id;
  ball.passGrace = 0.4;
  world.stats.passes++;
  log(world, `${from.name} passes to ${target.name}`);
  return true;
}

// --- shooting ---------------------------------------------------------------

function doShoot(world, shooter, power, aimY) {
  const ball = world.ball;
  const goal = shooter.team === 'home' ? GOALS.right : GOALS.left;
  const dir = shooter.team === 'home' ? 1 : -1;
  shooter.hasBall = false;
  ball.owner = null;
  ball.target = null;
  // Aim: up/down on the stick picks the height, the seeded error picks the
  // corner. A full-power shot is faster and harder for the keeper to read.
  const targetZ = lerp(14, 78, clamp(0.5 + aimY * 0.5, 0, 1)) + range(world.rng, -8, 8);
  const targetY = clamp(6 + range(world.rng, -38, 38), GOALS.right.depthMin + 6, GOALS.right.depthMax - 6);
  const dx = goal.lineX - ball.x;
  const flight = Math.abs(dx) / lerp(BALL.shotMinSpeed, BALL.shotMaxSpeed, power);
  ball.vx = (dx / flight) * 1.0;
  ball.vy = (targetY - ball.y) / flight;
  ball.vz = (targetZ + 0.5 * BALL.gravity * flight * flight) / flight;
  ball.shot = { team: shooter.team, power, targetY, targetZ, flight, t: 0, saved: false };
  world.stats.shots++;
  log(world, `${shooter.name} shoots! power ${(power * 100) | 0}%`);
  armKeeper(world, shooter.team === 'home' ? byId(world, 'a1') : byId(world, 'h1'), ball);
  return true;
}

function armKeeper(world, keeper, ball) {
  const shot = ball.shot;
  if (!shot) return;
  const goal = shot.team === 'home' ? GOALS.right : GOALS.left;
  // The keeper reads the shot late and guesses the corner: full-power shots
  // give him less time and a wider error.
  const delay = KEEPER.reactionBase + (1 - shot.power) * 0.12;
  const err = (1 - shot.power) * 26 + range(world.rng, -14, 14);
  const diveY = clamp(shot.targetY + err, goal.depthMin, goal.depthMax);
  const diveZ = clamp(shot.targetZ + err * 0.4, 0, CROSSBAR_Z);
  keeper.dive = {
    tx: goal.lineX + (shot.team === 'home' ? 14 : -14),
    ty: diveY, tz: diveZ, delay, t: 0,
    fromX: keeper.x, fromY: keeper.lane, fromZ: 0,
    willSave: world.rng() < KEEPER.saveSkill * (1.15 - shot.power * 0.4),
  };
}

// --- tackling ---------------------------------------------------------------

function tryTackle(world, defender, carrier, dt) {
  if (defender.tackleCooldown > 0 || defender.state === 'slide') return;
  const d = dist(defender.x, defender.lane, carrier.x, carrier.lane);
  if (d > DEFENCE.tackleRange) { defender.pressT = 0; return; }
  // A defender must stay tight on the carrier for a beat before the slide:
  // the carrier gets a real chance to turn away or pass first.
  defender.pressT += dt;
  if (defender.pressT < 0.35) return;
  defender.pressT = 0;
  defender.state = 'slide';
  defender.stateT = 0.55;
  defender.tackleCooldown = DEFENCE.tackleCooldown;
  const dx = carrier.x - defender.x;
  const dy = carrier.lane - defender.lane;
  const len = Math.max(1, Math.hypot(dx, dy));
  defender.slideVx = (dx / len) * DEFENCE.tackleLunge;
  defender.slideVy = (dy / len) * DEFENCE.tackleLunge;
  log(world, `${defender.name} slides in on ${carrier.name}`);
}

function dispossess(world, carrier, tackler) {
  const ball = world.ball;
  carrier.hasBall = false;
  carrier.state = 'stumble';
  carrier.stateT = DEFENCE.stumbleTime;
  ball.owner = null;
  ball.target = null;
  ball.vx = range(world.rng, -140, 140) + (tackler ? tackler.slideVx * 0.35 : 0);
  ball.vy = range(world.rng, -90, 90);
  ball.vz = 120;
  world.stats.tackles++;
  log(world, `${tackler ? tackler.name : 'Nobody'} wins the ball!`);
}

// --- goals ------------------------------------------------------------------

function onGoal(world, team) {
  if (team === 'home') world.homeGoals++;
  else world.awayGoals++;
  world.phase = 'goal';
  world.phaseT = 0;
  world.goalScorer = team;
  world.ball.shot = null;
  world.ball.vx = world.ball.vy = world.ball.vz = 0;
  world.ball.z = 0;
  burstConfetti(world, 220, 200, 1080);
  for (const p of world.players) {
    if (p.team === team && p.role !== 'keeper') p.celebrate = 1;
    if (p.team !== team && p.role !== 'keeper') p.celebrate = 0;
  }
  if (team === 'home') {
    world.winner = 'home';
    log(world, `GOAL! Kampung United ${world.homeGoals}-${world.awayGoals} — golden goal, the cup is theirs!`);
  } else {
    world.winner = 'away';
    log(world, `GOAL for Akademi Biru ${world.homeGoals}-${world.awayGoals} — golden goal, the cup is gone.`);
  }
}

function onFullTime(world) {
  world.phase = 'fulltime';
  world.phaseT = 0;
  world.winner = world.homeGoals > world.awayGoals ? 'home' : world.awayGoals > world.homeGoals ? 'away' : null;
  log(world, `Full time: Kampung United ${world.homeGoals}-${world.awayGoals} Akademi Biru`);
}

// --- per-frame AI -------------------------------------------------------------

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.lane;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const s = Math.min(speed, (d / dt) * 0.5);
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
  p.face = dx >= 0 ? 1 : -1;
}

function supportSpot(world, p) {
  // Teammates hold a shape: ahead of the ball when their team has it,
  // goal-side when they do not.
  const ball = world.ball;
  const attacking = ball.owner && ball.owner.team === p.team;
  const dir = p.team === 'home' ? 1 : -1;
  const baseX = p.role === 'midfield' ? ball.x + dir * (attacking ? 110 : -60) : ball.x + dir * (attacking ? 40 : -140);
  return { x: clamp(baseX, 150, 1130), y: clamp(p.lane + (attacking ? 0 : 0), PITCH.laneMin, PITCH.laneMax) };
}

function stepPlayerAI(world, p, dt) {
  const ball = world.ball;
  const carrier = ball.owner;
  if (p.id === world.controlledId) return; // the human moves this one
  if (p.role === 'keeper') return; // keepers are stepped separately
  if (p.state === 'stumble' || p.state === 'slide') return;
  if (carrier === p && p.team === 'away') {
    // Away carrier dribbles at the home goal and shoots from range.
    const goalX = GOALS.left.lineX + 40;
    moveToward(p, goalX, p.lane + Math.sin(world.time * 1.7 + p.id.charCodeAt(1)) * 14, PLAYER.walkSpeed * 1.05, dt);
    if (Math.abs(p.x - goalX) < 300 && world.rng() < dt * 0.9) {
      doShoot(world, p, 0.55 + world.rng() * 0.35, world.rng() * 2 - 1);
    }
    return;
  }
  if (carrier && carrier.team !== p.team) {
    // Press the carrier; the two nearest defenders hunt, the rest hold shape.
    const foes = world.players.filter((q) => q.team === p.team && q.role !== 'keeper');
    const rank = foes.map((q) => ({ q, d: dist(q.x, q.lane, carrier.x, carrier.lane) })).sort((a, b) => a.d - b.d);
    if (rank[0] && rank[0].q === p) {
      // One hunter, at a walker's pace, shadowing goal-side of the carrier:
      // he contains rather than runs head-on into the dribble, so the
      // carrier can beat him with a turn — but dawdling gets tackled.
      const goalSide = p.team === 'home' ? -44 : 44;
      moveToward(p, carrier.x + goalSide, carrier.lane, PLAYER.walkSpeed * 0.98, dt);
      tryTackle(world, p, carrier, dt);
    } else if (rank[1] && rank[1].q === p) {
      // The second man holds a goal-side containing spot, cutting the lane.
      moveToward(p, carrier.x + (p.team === 'home' ? 130 : -130), carrier.lane, PLAYER.walkSpeed * 0.85, dt);
    } else {
      const spot = supportSpot(world, p);
      moveToward(p, spot.x, spot.y, PLAYER.walkSpeed * 0.7, dt);
    }
    return;
  }
  if (!carrier) {
    // Loose ball: the two nearest men of each team hunt it, the rest hold.
    const mates = world.players.filter((q) => q.team === p.team && q.role !== 'keeper');
    const rank = mates.map((q) => ({ q, d: dist(q.x, q.lane, ball.x, ball.y) })).sort((a, b) => a.d - b.d);
    if ((rank[0] && rank[0].q === p) || (rank[1] && rank[1].q === p)) {
      moveToward(p, ball.x, ball.y, PLAYER.walkSpeed * 1.05, dt);
    } else {
      const spot = supportSpot(world, p);
      moveToward(p, spot.x, spot.y, PLAYER.walkSpeed * 0.7, dt);
    }
    return;
  }
  // Own team has the ball (or it is loose): hold shape, drift into space.
  const spot = supportSpot(world, p);
  moveToward(p, spot.x, spot.y, PLAYER.walkSpeed * 0.7, dt);
}

function stepKeeper(world, keeper, dt) {
  const ball = world.ball;
  if (keeper.dive) {
    const d = keeper.dive;
    d.t += dt;
    if (d.t > d.delay) {
      const k = Math.min(1, (d.t - d.delay) / 0.32);
      keeper.x = lerp(d.fromX, d.tx, k);
      keeper.lane = lerp(d.fromY, d.ty, k);
      keeper.diveZ = lerp(d.fromZ, d.tz, k);
      keeper.state = 'dive';
    }
    return;
  }
  // Shuffle along the line, tracking the ball.
  const goal = keeper.team === 'home' ? GOALS.left : GOALS.right;
  const anchor = goal.lineX + (keeper.team === 'home' ? 34 : -34);
  const track = clamp(ball.x, 200, 1080);
  const tx = anchor + (track - 640) * 0.045 * (keeper.team === 'home' ? -1 : 1);
  const ty = clamp(ball.y, GOALS.left.depthMin + 20, GOALS.left.depthMax - 20);
  keeper.x = lerp(keeper.x, tx, Math.min(1, dt * 4));
  keeper.lane = lerp(keeper.lane, ty, Math.min(1, dt * 4));
  keeper.state = 'run';
}

// --- the step -----------------------------------------------------------------

export function stepWorld(world, input, dt = DT) {
  world.time += dt;
  if (world.phase === 'play') {
    world.minute += dt * CLOCK.minutesPerSecond;
    if (world.minute >= CLOCK.endMinute) {
      world.minute = CLOCK.endMinute;
      onFullTime(world);
    }
  } else {
    world.phaseT += dt;
    if (world.phase === 'goal' && world.phaseT > 3.4) {
      world.phase = world.winner === 'home' ? 'cup' : 'fulltime';
      world.phaseT = 0;
      if (world.phase === 'cup') {
        burstConfetti(world, 260, 100, 1180);
        for (let i = 0; i < 5; i++) burstFirework(world, 200 + i * 220, 120 + (i % 2) * 60);
      }
    }
    if (world.phase === 'cup' && world.phaseT > 0.4 && world.rng() < dt * 0.7) {
      burstFirework(world, range(world.rng, 150, 1130), range(world.rng, 80, 220));
    }
  }

  // Particles and flashbulbs always tick so the scene stays alive.
  for (const c of world.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    c.vy = Math.min(c.vy + 30 * dt, 150);
  }
  world.confetti = world.confetti.filter((c) => c.y < 740);
  for (const f of world.fireworks) f.t += dt;
  world.fireworks = world.fireworks.filter((f) => f.t < 1.4);
  for (const b of world.flashbulbs) {
    if (world.time >= b.at && b.lit === 0) b.lit = 0.14;
    if (b.lit > 0) b.lit -= dt;
  }

  if (world.phase !== 'play') {
    // After the whistle the ball rests and the players celebrate or trudge.
    stepBall(world, dt, true);
    return;
  }

  const me = controlled(world);
  const ball = world.ball;

  // --- human control ---------------------------------------------------------
  if (me && me.state !== 'stumble' && me.state !== 'slide') {
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const len = Math.hypot(mx, my) || 1;
    mx /= len; my /= len;
    const sprinting = input.sprint && me.stamina > 1 && (mx !== 0 || my !== 0);
    let speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    if (me.stamina < 25) speed *= PLAYER.lowStaminaSpeed;
    me.sprinting = sprinting;
    if (sprinting) me.stamina = Math.max(0, me.stamina - PLAYER.sprintDrain * dt);
    me.vx = mx * speed;
    me.vy = my * speed * 0.62;
    if (mx !== 0) me.face = mx > 0 ? 1 : -1;
    me.aimY = clamp((me.aimY || 0) + (input.up ? -dt * 1.4 : 0) + (input.down ? dt * 1.4 : 0), -1, 1);
  }

  // Stamina recovers whenever the striker is not sprinting — including
  // while he is picking himself up after a tackle.
  if (me && !me.sprinting) me.stamina = Math.min(PLAYER.staminaMax, me.stamina + PLAYER.staminaRegen * dt);

  // --- pass / shoot -----------------------------------------------------------
  if (input.passPressed && ball.owner === me) doPass(world, me);
  if (ball.owner === me) {
    if (input.shootHeld) {
      world.charging = true;
      world.charge = Math.min(1, world.charge + dt / BALL.chargeTime);
    } else if (world.charging && input.shootReleased) {
      doShoot(world, me, Math.max(0.25, world.charge), me.aimY || 0);
      world.charging = false;
      world.charge = 0;
    } else if (!input.shootHeld) {
      world.charging = false;
      world.charge = 0;
    }
  }

  // --- AI ---------------------------------------------------------------------
  for (const p of world.players) {
    if (p.role === 'keeper') stepKeeper(world, p, dt);
    else stepPlayerAI(world, p, dt);
  }

  // --- integrate players ------------------------------------------------------
  for (const p of world.players) {
    if (p.state === 'slide') {
      p.x += p.slideVx * dt;
      p.lane += p.slideVy * dt;
      p.slideVx *= 0.86;
      p.slideVy *= 0.86;
      p.stateT -= dt;
      if (p.stateT <= 0) p.state = 'run';
      // A sliding defender who reaches the carrier takes the ball.
      const carrier = ball.owner;
      if (carrier && carrier.team !== p.team && dist(p.x, p.lane, carrier.x, carrier.lane) < 26) {
        dispossess(world, carrier, p);
        world.stats.tacklesBeaten++;
      }
    } else if (p.state === 'stumble') {
      p.stateT -= dt;
      p.vx *= 0.85; p.vy *= 0.85;
      if (p.stateT <= 0) p.state = 'run';
    } else {
      p.x += p.vx * dt;
      p.lane += p.vy * dt;
    }
    p.x = clamp(p.x, 56, 1224);
    p.lane = clamp(p.lane, PITCH.laneMin, PITCH.laneMax);
    p.runPhase += (Math.hypot(p.vx, p.vy) / 60) * dt * 9;
    if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
    if (p.celebrate > 0) p.celebrate = Math.max(0, p.celebrate - dt * 0.25);
  }

  stepBall(world, dt, false);

  // Loose-ball pickups.
  if (!ball.owner && ball.z < 24) {
    for (const p of world.players) {
      if (p.state === 'slide' || p.state === 'stumble') continue;
      if (ball.passFrom === p.id && ball.passGrace > 0) continue;
      if (dist(p.x, p.lane, ball.x, ball.y) < 20) {
        ball.owner = p;
        p.hasBall = true;
        ball.vx = ball.vy = ball.vz = 0;
        if (p.team === 'home') world.controlledId = p.id;
        log(world, `${p.name} takes the ball`);
        break;
      }
    }
  }

  // Tackle resolution for a defender already sliding is handled above; the
  // pressers also try fresh tackles each step.
  const carrier = ball.owner;
  if (carrier) {
    for (const p of world.players) {
      if (p.team !== carrier.team && p.role !== 'keeper') tryTackle(world, p, carrier, dt);
    }
  }
}

function stepBall(world, dt, frozen) {
  const ball = world.ball;
  if (ball.passGrace > 0) ball.passGrace -= dt;
  // Trail for the motion blur the render draws.
  ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 10) ball.trail.pop();

  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.face * PLAYER.dribbleOffset;
    ball.y = o.lane;
    ball.z = Math.max(0, Math.sin(world.time * 9) * 1.5);
    ball.vx = ball.vy = ball.vz = 0;
    return;
  }
  if (frozen) return;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= BALL.gravity * dt;
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = -ball.vz * BALL.bounce;
    if (Math.abs(ball.vz) < 40) ball.vz = 0;
    ball.vx *= 0.86;
    ball.vy *= 0.86;
  }
  if (ball.z === 0) {
    ball.vx *= Math.pow(BALL.friction, dt * 60);
    ball.vy *= Math.pow(BALL.friction, dt * 60);
  }

  // Goal detection: crossing a goal line inside the mouth, under the bar.
  const shot = ball.shot;
  if (shot) {
    shot.t += dt;
    const goal = shot.team === 'home' ? GOALS.right : GOALS.left;
    const crossed = shot.team === 'home' ? ball.x >= goal.lineX : ball.x <= goal.lineX;
    if (crossed) {
      const keeper = shot.team === 'home' ? byId(world, 'a1') : byId(world, 'h1');
      const d = keeper.dive;
      let saved = false;
      if (d && d.willSave) {
        const kx = d.tx;
        const ky = d.ty;
        const kz = d.tz;
        const gap = Math.hypot(ball.y - ky, ball.z - kz) + Math.abs(ball.x - kx) * 0.4;
        if (gap < KEEPER.reach + 22) saved = true;
      }
      ball.shot = null;
      if (keeper.dive) keeper.dive = null;
      if (saved) {
        world.stats.saves++;
        ball.vx = -ball.vx * 0.32;
        ball.vy = range(world.rng, -160, 160);
        ball.vz = 260;
        ball.x = goal.lineX + (shot.team === 'home' ? -8 : 8);
        log(world, `${keeper.name} saves it! The crowd gasps`);
        world.message = 'SAVED!';
        world.messageT = 1.4;
      } else if (ball.z < CROSSBAR_Z && ball.y > goal.depthMin && ball.y < goal.depthMax) {
        onGoal(world, shot.team);
        return;
      } else {
        // Off target or over the bar: the ball rattles away, play goes on.
        ball.vx = -ball.vx * 0.3;
        ball.vz = Math.abs(ball.vz) * 0.4 + 120;
        log(world, 'Off target — inches wide!');
        world.message = 'WIDE!';
        world.messageT = 1.2;
      }
    }
    if (shot.t > shot.flight * 1.6 + 0.4) ball.shot = null;
  }

  // Keep the ball on the pitch: side walls bounce, the goal mouths swallow.
  if (ball.x < 52) { ball.x = 52; ball.vx = Math.abs(ball.vx) * 0.5; }
  if (ball.x > 1228) { ball.x = 1228; ball.vx = -Math.abs(ball.vx) * 0.5; }
  if (ball.y < PITCH.laneMin - 4) { ball.y = PITCH.laneMin - 4; ball.vy = Math.abs(ball.vy) * 0.5; }
  if (ball.y > PITCH.laneMax + 4) { ball.y = PITCH.laneMax + 4; ball.vy = -Math.abs(ball.vy) * 0.5; }
  if (Math.hypot(ball.vx, ball.vy) < 12 && ball.z === 0) { ball.vx = 0; ball.vy = 0; }

  if (world.messageT > 0) world.messageT -= dt;
}

// Reset the match for a rematch (R). The seed moves on so no two
// rematches play the same.
export function resetMatch(world) {
  const fresh = createWorld((world.seed + 7919) >>> 0);
  for (const key of Object.keys(world)) delete world[key];
  Object.assign(world, fresh);
}
