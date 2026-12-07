// input.js — keyboard state -> the sim's per-step input record. Edge events
// (pass pressed, shot released, restart) are latched until the next step
// consumes them, so a tap between frames is never lost.

export function createInput() {
  const held = new Set();
  const latched = { pass: false, chargeReleased: false, shootTap: false, jump: false, restart: false };
  let chargeHeld = false;

  const down = (e) => {
    const k = e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault();
    if (k === ' ' && !chargeHeld) latched.shootTap = true;
    if (k === ' ') chargeHeld = true;
    if ((k === 'x' || k === 'X') && !held.has('pass')) latched.pass = true;
    if ((k === 'w' || k === 'W' || k === 'ArrowUp') && !held.has('jump')) latched.jump = true;
    if (k === 'r' || k === 'R') latched.restart = true;
    held.add(k.length === 1 ? k.toLowerCase() : k);
    if (k === 'x' || k === 'X') held.add('pass');
    if (k === 'w' || k === 'W' || k === 'ArrowUp') held.add('jump');
  };
  const up = (e) => {
    const k = e.key;
    held.delete(k.length === 1 ? k.toLowerCase() : k);
    if (k === 'x' || k === 'X') held.delete('pass');
    if (k === 'w' || k === 'W' || k === 'ArrowUp') held.delete('jump');
    if (k === ' ') {
      if (chargeHeld) latched.chargeReleased = true;
      chargeHeld = false;
    }
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);

  return {
    sample() {
      const left = held.has('ArrowLeft') || held.has('a');
      const right = held.has('ArrowRight') || held.has('d');
      const aimUp = held.has('ArrowUp') || held.has('w');
      const aimDown = held.has('ArrowDown') || held.has('s');
      const input = {
        move: (right ? 1 : 0) - (left ? 1 : 0),
        jump: latched.jump,
        sprint: held.has('Shift'),
        pass: latched.pass,
        chargeHeld,
        chargeReleased: latched.chargeReleased,
        shootTap: latched.shootTap,
        aim: (aimUp ? 1 : 0) - (aimDown ? 1 : 0),
        restart: latched.restart,
      };
      latched.pass = false;
      latched.chargeReleased = false;
      latched.shootTap = false;
      latched.jump = false;
      latched.restart = false;
      return input;
    },
  };
}
