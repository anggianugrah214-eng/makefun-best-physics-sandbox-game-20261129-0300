// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and game over (challenge won/lost
// banners draw over play). Sounds play from the step's physics events.
//
// ?seed=N fixes the random colours and the demo scene. ?shot=tower|collapse|
// bridge|bomb (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, CHALLENGES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, pointerDown, pointerMove, pointerUp, resetWorld, setChallenge, startChallenge, stepWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESET, createInput } from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const scoreEl = document.getElementById('score');
const challengeEl = document.getElementById('challenge-name');
const hintEl = document.getElementById('hint');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit.
  }
}

function syncHud() {
  if (scoreEl) scoreEl.textContent = `Score ${world.score}`;
  const ch = CHALLENGES[world.challengeId];
  if (challengeEl) challengeEl.textContent = ch.name;
  if (hintEl) {
    const statusText = world.challenge.status === 'running'
      ? `Challenge running — ${Math.max(0, Math.ceil((CHALLENGES[world.challengeId].duration ?? 0) - world.challenge.timer))}s left`
      : world.challenge.message || ch.hint;
    hintEl.textContent = statusText;
  }
  const startBtn = document.getElementById('btn-start');
  if (startBtn) {
    startBtn.disabled = world.challengeId === 'free' || world.challenge.status === 'running';
    startBtn.textContent = world.challenge.status === 'won' ? 'Won!' : world.challenge.status === 'lost' ? 'Try again' : 'Start challenge';
  }
  const pauseBtn = document.getElementById('btn-pause');
  if (pauseBtn) pauseBtn.textContent = world.paused ? 'Resume' : 'Pause';
  const gravityBtn = document.getElementById('btn-gravity');
  if (gravityBtn) gravityBtn.textContent = world.gravityFlipped ? 'Gravity: Up' : 'Gravity: Down';
  const windBtn = document.getElementById('btn-wind');
  if (windBtn) windBtn.textContent = world.physics.wind === 0 ? 'Wind: Off' : world.physics.wind > 0 ? 'Wind: →' : 'Wind: ←';
  const slowBtn = document.getElementById('btn-slowmo');
  if (slowBtn) slowBtn.textContent = world.slowmo ? 'Slow-mo: On' : 'Slow-mo: Off';
  const soundBtn = document.getElementById('btn-sound');
  if (soundBtn) soundBtn.textContent = sound.isMuted() ? 'Sound: Off' : 'Sound: On';
}

function runShot(name) {
  const scene = stageShot(name, world);
  syncHud();
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, world, {
    onPointerDown: (x, y) => {
      sound.unlock();
      pointerDown(world, x, y);
    },
    onPointerMove: (x, y) => pointerMove(world, x, y),
    onPointerUp: (x, y) => pointerUp(world, x, y),
    onTool: (tool) => {
      world.tool = tool;
      sound.click();
      input.syncTools();
    },
    onChallenge: (id) => {
      setChallenge(world, id);
      screen = SCREEN_PLAY;
      syncHud();
    },
    onStartChallenge: () => {
      if (world.challengeId === 'free') return;
      if (world.challenge.status === 'won' || world.challenge.status === 'lost') {
        setChallenge(world, world.challengeId);
      }
      startChallenge(world);
      screen = SCREEN_PLAY;
      syncHud();
    },
    onPause: () => {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        world.paused = true;
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        world.paused = false;
      }
      syncHud();
    },
    onGravity: () => {
      world.gravityFlipped = !world.gravityFlipped;
      world.physics.gravity = world.gravityFlipped ? -1400 : 1400;
      syncHud();
    },
    onWind: () => {
      world.physics.wind = world.physics.wind === 0 ? 260 : world.physics.wind > 0 ? -260 : 0;
      syncHud();
    },
    onSlowmo: () => {
      world.slowmo = !world.slowmo;
      syncHud();
    },
    onClear: () => {
      resetWorld(world);
      syncHud();
    },
    onSound: () => {
      sound.setMuted(!sound.isMuted());
      syncHud();
    },
  });

  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    screen = SCREEN_PLAY;
    announce('Playing. Build something, then break it.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.paused = true;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      world.paused = false;
      announce('Playing.');
    }
    if (actions & ACTION_RESET) {
      resetWorld(world);
      screen = SCREEN_PLAY;
      world.paused = false;
      announce('Fresh scene.');
    }
    syncHud();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    const dt = world.slowmo ? STEP / 2 : STEP;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= dt) {
        const events = stepWorld(world, dt);
        for (const event of events) sound.playEvent(event);
        accumulator -= dt;
      }
    } else {
      accumulator = 0;
    }
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
    renderer.draw(world, screen, best);
    syncHud();
  }

  // Leaving the tab pauses a running game rather than letting it run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.paused = true;
      announce('Paused.');
    }
  });

  input.syncTools();
  syncHud();
  announce('Tumbleworks. Press Space or click to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
