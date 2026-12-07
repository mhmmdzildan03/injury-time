// input.js — keyboard state for the match. Arrows or WASD move, Shift
// sprints, X passes, Space charges and releases the shot, R restarts after
// the whistle. The shape this module hands the world is plain data, so the
// logic test can drive the same world with scripted input.
export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    sprint: false, shootHeld: false,
    passPressed: false, shootReleased: false, restartPressed: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  Space: 'shootHeld',
};

export function attachInput(input, onAction) {
  function down(e) {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    const field = KEYMAP[e.code];
    if (field) {
      if (field === 'shootHeld' && !input.shootHeld) input.shootHeld = true;
      else if (field !== 'shootHeld') input[field] = true;
      return;
    }
    if (e.code === 'KeyX' && !e.repeat) onAction('pass');
    if (e.code === 'KeyR' && !e.repeat) onAction('restart');
  }
  function up(e) {
    const field = KEYMAP[e.code];
    if (field === 'shootHeld' && input.shootHeld) {
      input.shootHeld = false;
      onAction('shoot');
    } else if (field) {
      input[field] = false;
    }
  }
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

// One-frame edge triggers, consumed by the loop and cleared each frame.
export function consumeEdges(input) {
  const edges = { passPressed: input.passPressed, shootReleased: input.shootReleased, restartPressed: input.restartPressed };
  input.passPressed = false;
  input.shootReleased = false;
  input.restartPressed = false;
  return edges;
}
