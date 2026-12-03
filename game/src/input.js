// Input: keyboard and mouse, in one place. The game reads a plain object each
// tick — which keys are held, which were just pressed, where the mouse is —
// so the screens can share it without touching the DOM themselves.

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: -1, y: -1, clicked: false, down: false },
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.mouse.down = true;
    input.mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });

  return input;
}

export function wasPressed(input, ...codes) {
  return codes.some((code) => input.pressed.has(code));
}

export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

// Steering and pedals for the player, from keys or from holding the mouse:
// with the mouse held, the car steers toward the cursor and accelerates.
export function playerDrive(input, canvasWidth) {
  const left = input.keys.has('ArrowLeft') || input.keys.has('KeyA');
  const right = input.keys.has('ArrowRight') || input.keys.has('KeyD');
  const up = input.keys.has('ArrowUp') || input.keys.has('KeyW');
  const down = input.keys.has('ArrowDown') || input.keys.has('KeyS');
  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  let throttle = up ? 1 : 0;
  let brake = down ? 1 : 0;
  if (input.mouse.down && input.mouse.x >= 0) {
    const side = input.mouse.x < canvasWidth / 2 ? -1 : 1;
    const strength = Math.min(1, Math.abs(input.mouse.x - canvasWidth / 2) / (canvasWidth / 2));
    steer = side * Math.max(0.25, strength);
    throttle = 1;
  }
  return { throttle, brake, steer };
}
