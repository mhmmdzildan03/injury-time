// main.js — INJURY TIME. Boots the match, runs the fixed-step loop, and
// serves the staged screenshot moments: with ?shot=1..4 in the URL the page
// draws one frozen moment instead of playing, so a screenshot is a real
// render of the game's own code at a chosen instant.
import { VIEW } from './config.js';
import { attachInput, consumeEdges, createInput } from './input.js';
import { buildMoment } from './moments.js';
import { drawHud } from './hud.js';
import { drawScene } from './render.js';
import { createWorld, resetMatch, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const params = new URLSearchParams(location.search);
const shotParam = Number(params.get('shot') || 0);
const seedParam = Number(params.get('seed') || 1);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

if (shotParam >= 1 && shotParam <= 4) {
  // Staged moment: one frozen frame, drawn once, for the screenshots.
  const { world, t } = buildMoment(shotParam);
  drawScene(ctx, world, t);
  drawHud(ctx, world, t);
  document.title = `INJURY TIME — moment ${shotParam}`;
} else {
  startMatch(seedParam);
}

function startMatch(seed) {
  let world = createWorld(seed === 1 ? 20261207 : seed);
  const input = createInput();
  let audio = null;

  // A two-note whistle and a soft crowd swell, synthesised — no audio file.
  function whistle(kind) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const now = audio.currentTime;
      const notes = kind === 'goal' ? [2093, 2637, 2093] : [1568, 1568];
      notes.forEach((freq, i) => {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, now + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.16 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.15);
        osc.connect(gain).connect(audio.destination);
        osc.start(now + i * 0.16);
        osc.stop(now + i * 0.16 + 0.16);
      });
    } catch {
      // Silence is fine: the game never depends on sound.
    }
  }

  let lastPhase = world.phase;
  function announce() {
    if (world.phase === 'goal' && lastPhase !== 'goal') {
      statusEl.textContent = world.goalScorer === 'home'
        ? `Goal! Kampung United ${world.homeGoals} against ${world.awayGoals}.`
        : `Goal for Akademi Biru, ${world.homeGoals} against ${world.awayGoals}.`;
      whistle('goal');
    }
    if (world.phase === 'cup' && lastPhase !== 'cup') {
      statusEl.textContent = 'Full time. Kampung United are champions!';
      whistle('goal');
    }
    if (world.phase === 'fulltime' && lastPhase !== 'fulltime') {
      statusEl.textContent = `Full time: Kampung United ${world.homeGoals}, Akademi Biru ${world.awayGoals}. Press R for a rematch.`;
      whistle('fulltime');
    }
    lastPhase = world.phase;
  }

  attachInput(input, (action) => {
    if (action === 'pass') input.passPressed = true;
    if (action === 'shoot') input.shootReleased = true;
    if (action === 'restart') input.restartPressed = true;
  });

  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const edges = consumeEdges(input);
    if (edges.restartPressed && (world.phase === 'cup' || world.phase === 'fulltime')) {
      resetMatch(world);
      lastPhase = world.phase;
      statusEl.textContent = 'Rematch. Kampung United against Akademi Biru, golden goal.';
    }
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      stepWorld(world, { ...input, ...edges }, STEP);
      acc -= STEP;
      edges.passPressed = false;
      edges.shootReleased = false;
    }
    drawScene(ctx, world, now / 1000);
    drawHud(ctx, world, now / 1000);
    announce();
    requestAnimationFrame(frame);
  }
  statusEl.textContent = 'INJURY TIME. Kampung United trail 0-1 in the cup final. Golden goal — the next goal wins it.';
  requestAnimationFrame(frame);
}
