// Tumbleworks input: mouse and touch on the canvas, keyboard shortcuts, and
// the toolbar and control buttons in the DOM. It translates page coordinates
// into world coordinates and hands the world its pointer events.
import { CHALLENGES, TOOLS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESET = 4;

/** Convert a pointer event on the canvas to world coordinates. */
function toWorld(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

export function createInput(canvas, world, hooks) {
  let actions = 0;
  let pointerDown = false;

  function press(event) {
    event.preventDefault();
    const p = toWorld(canvas, event);
    pointerDown = true;
    canvas.setPointerCapture?.(event.pointerId);
    hooks.onPointerDown?.(p.x, p.y);
  }

  function move(event) {
    if (!pointerDown) return;
    event.preventDefault();
    const p = toWorld(canvas, event);
    hooks.onPointerMove?.(p.x, p.y);
  }

  function release(event) {
    if (!pointerDown) return;
    pointerDown = false;
    const p = toWorld(canvas, event);
    hooks.onPointerUp?.(p.x, p.y);
  }

  canvas.addEventListener('pointerdown', press);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (key === 'p' || key === 'escape') {
      actions |= ACTION_PAUSE;
    } else if (key === 'r') {
      actions |= ACTION_RESET;
    } else if (key === '1') hooks.onTool?.(TOOLS.grab);
    else if (key === '2') hooks.onTool?.(TOOLS.wood);
    else if (key === '3') hooks.onTool?.(TOOLS.steel);
    else if (key === '4') hooks.onTool?.(TOOLS.rope);
    else if (key === '5') hooks.onTool?.(TOOLS.ball);
    else if (key === '6') hooks.onTool?.(TOOLS.crate);
    else if (key === '7') hooks.onTool?.(TOOLS.balloon);
    else if (key === '8') hooks.onTool?.(TOOLS.bomb);
    else if (key === '9' || key === 'x') hooks.onTool?.(TOOLS.erase);
    else if (key === 'g') hooks.onGravity?.();
    else if (key === 'w') hooks.onWind?.();
  });

  // The toolbar: one button per tool, kept in sync with the world.
  const toolButtons = [...document.querySelectorAll('[data-tool]')];
  function syncTools() {
    for (const button of toolButtons) {
      button.classList.toggle('active', button.dataset.tool === world.tool);
      button.setAttribute('aria-pressed', button.dataset.tool === world.tool ? 'true' : 'false');
    }
  }
  for (const button of toolButtons) {
    button.addEventListener('click', () => hooks.onTool?.(button.dataset.tool));
  }

  // Challenge picker and control buttons.
  const challengeSelect = document.getElementById('challenge');
  if (challengeSelect) {
    for (const [id, ch] of Object.entries(CHALLENGES)) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = ch.name;
      challengeSelect.appendChild(option);
    }
    challengeSelect.value = world.challengeId;
    challengeSelect.addEventListener('change', () => hooks.onChallenge?.(challengeSelect.value));
  }

  const bind = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', fn);
  };
  bind('btn-start', () => hooks.onStartChallenge?.());
  bind('btn-pause', () => hooks.onPause?.());
  bind('btn-gravity', () => hooks.onGravity?.());
  bind('btn-wind', () => hooks.onWind?.());
  bind('btn-slowmo', () => hooks.onSlowmo?.());
  bind('btn-clear', () => hooks.onClear?.());
  bind('btn-sound', () => hooks.onSound?.());

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    syncTools,
  };
}
