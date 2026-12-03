// input.js — keyboard state for the player car and the menu keys.

const held = new Set();
const pressed = new Set();

export function installInput(target) {
  target.addEventListener('keydown', (event) => {
    if (!held.has(event.code)) pressed.add(event.code);
    held.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  target.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  target.addEventListener('blur', () => {
    held.clear();
  });
}

function down(...codes) {
  return codes.some((code) => held.has(code));
}

export function playerInput() {
  let throttle = 0;
  if (down('ArrowUp', 'KeyW')) throttle += 1;
  if (down('ArrowDown', 'KeyS')) throttle -= 1;
  let steer = 0;
  if (down('ArrowLeft', 'KeyA')) steer -= 1;
  if (down('ArrowRight', 'KeyD')) steer += 1;
  return { throttle, steer, handbrake: down('Space') };
}

// One-shot key presses, consumed by the caller.
export function takePress(code) {
  if (pressed.has(code)) {
    pressed.delete(code);
    return true;
  }
  return false;
}

export function clearPresses() {
  pressed.clear();
}
