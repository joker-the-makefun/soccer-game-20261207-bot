// input.js — keyboard and mouse state for the match.
// Keys are read by code ('KeyW', 'Space', ...). Presses and releases are
// edge-triggered: consumePress / consumeRelease answer once, then clear,
// so a single tap never fires twice. endFrame clears the mouse click.

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    released: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    sprint: false,
  };

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code.startsWith('Arrow')) {
      event.preventDefault();
    }
    if (!event.repeat) {
      input.pressed.add(event.code);
    }
    input.keys.add(event.code);
  });

  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
    input.released.add(event.code);
  });

  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.mouse.x = (event.clientX - rect.left) * scaleX;
    input.mouse.y = (event.clientY - rect.top) * scaleY;
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
  });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.mouse.x = (event.clientX - rect.left) * scaleX;
    input.mouse.y = (event.clientY - rect.top) * scaleY;
  });

  return input;
}

// Held movement direction, normalised, from WASD or the arrow keys.
export function moveVector(input) {
  let x = 0;
  let y = 0;
  for (const code of input.keys) {
    const dir = MOVE_KEYS[code];
    if (dir) {
      x += dir[0];
      y += dir[1];
    }
  }
  const len = Math.hypot(x, y);
  if (len > 0) {
    x /= len;
    y /= len;
  }
  return { x, y };
}

export function isDown(input, code) {
  return input.keys.has(code);
}

export function consumePress(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

export function consumeRelease(input, code) {
  if (input.released.has(code)) {
    input.released.delete(code);
    return true;
  }
  return false;
}

// True once for a mouse click; the click point stays in input.mouse.
export function consumeClick(input) {
  if (input.mouse.clicked) {
    input.mouse.clicked = false;
    return true;
  }
  return false;
}

// Call once per frame after the match has read the input.
export function endFrame(input) {
  input.pressed.clear();
  input.released.clear();
}
