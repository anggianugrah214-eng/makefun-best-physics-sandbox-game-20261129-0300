// The screenshot scenes behind ?shot=tower|collapse|bridge|bomb. Each one
// builds a fixed scene from the world's own tools, then plays the real physics
// forward for a fixed number of steps, so the frame is what a short game
// really looks like — and the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import {
  clearWorld, makeBall, makeBallFromParticle, makeBalloon, makeBeam, makeBomb, makeCrate,
  makeRope, stepWorld,
} from './world.js';

function runSteps(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepWorld(world, STEP);
}

/** Give a body's first particle a velocity, in px per second. */
function fling(world, body, vx, vy) {
  const p = world.physics.particles[body.particles[0]];
  p.px = p.x - vx * STEP;
  p.py = p.y - vy * STEP;
}

/** A tall crate pyramid with a bracing frame and a wrecking ball on a rope. */
function stageTower(world) {
  clearWorld(world);
  makeCrate(world, 180, 616);
  makeCrate(world, 228, 616);
  makeCrate(world, 276, 616);
  makeCrate(world, 204, 562);
  makeCrate(world, 252, 562);
  makeBeam(world, 150, 616, 204, 562, 'wood');
  makeBeam(world, 306, 616, 252, 562, 'wood');
  makeBeam(world, 150, 568, 306, 568, 'wood');
  makeCrate(world, 640, 596);
  makeBeam(world, 560, 640, 640, 648, 'wood');
  makeBeam(world, 640, 648, 720, 640, 'wood');
  makeRope(world, 950, 80, 950, 320);
  const rope = world.bodies[world.bodies.length - 1];
  const wrecking = makeBallFromParticle(world, rope.particles[rope.particles.length - 1], '#2e86e4');
  fling(world, wrecking, 120, 0);
  makeBall(world, 1050, 480, '#e4572e');
  makeBall(world, 80, 480, '#43aa5b');
  makeBalloon(world, 480, 220);
  makeBalloon(world, 1120, 260);
  runSteps(world, 0.3);
  return { screen: SCREEN_PLAY, best: 0 };
}

/** A wooden bridge overloaded with crates, caught as it gives way. A bomb
 * tucked among the crates blows at 1.5 s and snaps the beams; the frame is
 * taken 0.4 s later, crates mid-fall into the pit. */
function stageCollapse(world) {
  clearWorld(world);
  makeBeam(world, 560, 640, 640, 652, 'wood');
  makeBeam(world, 640, 652, 720, 640, 'wood');
  makeBeam(world, 580, 640, 640, 622, 'wood');
  makeBeam(world, 700, 640, 640, 622, 'wood');
  makeCrate(world, 640, 596);
  makeCrate(world, 640, 548);
  makeCrate(world, 640, 500);
  makeCrate(world, 600, 596);
  makeCrate(world, 680, 596);
  makeBomb(world, 640, 680);
  makeBall(world, 1050, 480, '#e4572e');
  makeBalloon(world, 420, 200);
  runSteps(world, 2.3);
  return { screen: SCREEN_PLAY, best: 0 };
}

/** A steel bridge, held, with a ball rolling across mid-span. */
function stageBridge(world) {
  clearWorld(world);
  makeBeam(world, 540, 640, 640, 634, 'steel');
  makeBeam(world, 640, 634, 740, 640, 'steel');
  makeBeam(world, 560, 640, 640, 616, 'steel');
  makeBeam(world, 720, 640, 640, 616, 'steel');
  makeBeam(world, 600, 638, 680, 638, 'wood');
  makeCrate(world, 200, 616);
  makeCrate(world, 248, 616);
  makeCrate(world, 224, 568);
  const ball = makeBall(world, 600, 620, '#e4572e');
  fling(world, ball, 200, 0);
  makeBall(world, 1120, 480, '#2e86e4');
  makeBalloon(world, 900, 240);
  makeBalloon(world, 420, 180);
  runSteps(world, 0.6);
  return { screen: SCREEN_PLAY, best: 0 };
}

/** Free play a moment after a bomb goes off: debris, smoke and balloons. */
function stageBomb(world) {
  clearWorld(world);
  makeCrate(world, 200, 616);
  makeCrate(world, 248, 616);
  makeCrate(world, 224, 568);
  makeBeam(world, 170, 568, 278, 568, 'wood');
  makeBall(world, 1050, 480, '#2e86e4');
  makeBall(world, 80, 480, '#43aa5b');
  makeBalloon(world, 900, 220);
  makeBalloon(world, 480, 180);
  makeBalloon(world, 1120, 300);
  makeBeam(world, 560, 640, 640, 648, 'wood');
  makeBeam(world, 640, 648, 720, 640, 'wood');
  const bomb = makeBomb(world, 640, 560);
  void bomb;
  runSteps(world, 1.7);
  return { screen: SCREEN_PLAY, best: 0 };
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Any other name stages the title screen.
 */
export function stageShot(name, world) {
  if (name === 'tower') return stageTower(world);
  if (name === 'collapse') return stageCollapse(world);
  if (name === 'bridge') return stageBridge(world);
  if (name === 'bomb') return stageBomb(world);
  return { screen: SCREEN_TITLE, best: 0 };
}
