// Tumbleworks world: bodies, tools, challenges and score. This is the game's
// rules layer on top of the verlet engine in physics.js. It never touches the
// DOM: input.js calls its methods, render.js draws its state, main.js steps it.
import {
  BALL_RADIUS, BALLOON_RADIUS, BEAM_MAX, BEAM_MIN, BOMB_FUSE, BOMB_POWER,
  BOMB_RADIUS, CHALLENGES, CRATE_SIZE, GROUND_Y, MATERIALS, MAX_PARTS,
  PIT, ROPE_SEGMENT, STEP,
} from './config.js';
import { addConstraint, addParticle, createPhysics, explode, stepPhysics } from './physics.js';

const BALL_COLORS = ['#e4572e', '#2e86e4', '#43aa5b', '#f5a623', '#8e44ad', '#17a2b8'];
const BALLOON_COLORS = ['#e85d75', '#f5a623', '#43aa5b', '#2e86e4', '#8e44ad'];

export function createWorld(rng) {
  const world = {
    rng,
    physics: createPhysics(),
    bodies: [],
    nextBodyId: 1,
    tool: 'grab',
    challengeId: 'free',
    challenge: { status: 'idle', timer: 0, hold: 0, stars: 0, message: '' },
    score: 0,
    parts: 0,
    breaks: 0,
    paused: false,
    slowmo: false,
    gravityFlipped: false,
    grab: null,
    dragStart: null,
    pendingBeam: null,
    shake: 0,
    floats: [],
    time: 0,
    orbBodyId: null,
    orbStart: null,
    bombTimer: 0,
    muted: false,
  };
  buildDemoScene(world);
  return world;
}

function nextId(world) {
  return world.nextBodyId++;
}

/** The nearest live particle within `radius` of a point, or -1. */
export function findParticleNear(world, x, y, radius) {
  let best = -1;
  let bestD = radius;
  for (let i = 0; i < world.physics.particles.length; i += 1) {
    const p = world.physics.particles[i];
    if (p.dead) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** The nearest body with a particle (or, for beams and ropes, a segment) within `radius` of a point. */
function findBodyNear(world, x, y, radius) {
  let best = null;
  let bestD = radius;
  const distToSegment = (ax, ay, bx, by) => {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((x - ax) * dx + (y - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
  };
  for (const body of world.bodies) {
    const ps = world.physics.particles;
    if (body.kind === 'beam' && body.particles.length === 2) {
      const a = ps[body.particles[0]];
      const b = ps[body.particles[1]];
      const d = distToSegment(a.x, a.y, b.x, b.y);
      if (d < bestD) {
        bestD = d;
        best = body;
      }
      continue;
    }
    if (body.kind === 'rope') {
      for (let i = 0; i + 1 < body.particles.length; i += 1) {
        const a = ps[body.particles[i]];
        const b = ps[body.particles[i + 1]];
        const d = distToSegment(a.x, a.y, b.x, b.y);
        if (d < bestD) {
          bestD = d;
          best = body;
        }
      }
      continue;
    }
    for (const pi of body.particles) {
      const p = ps[pi];
      if (p.dead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = body;
      }
    }
  }
  return best;
}

function particleCount(world) {
  return world.physics.particles.filter((p) => !p.dead).length;
}

function addBody(world, body) {
  world.bodies.push(body);
  world.parts += 1;
  world.score += 10;
  return body;
}

function nearestStaticPoint(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const seg of world.physics.statics) {
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((x - seg.x1) * dx + (y - seg.y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = seg.x1 + dx * t;
    const cy = seg.y1 + dy * t;
    const d = Math.hypot(x - cx, y - cy);
    if (d < bestD) {
      bestD = d;
      best = { x: cx, y: cy };
    }
  }
  return best;
}

function weldOrNew(world, x, y, radius, invMass) {
  const near = findParticleNear(world, x, y, 26);
  if (near >= 0) return near;
  // A beam end laid on the ground, a cliff or a shelf pins there: that is
  // what holds a bridge up, and a pinned end never slides inward.
  const anchor = nearestStaticPoint(world, x, y, 14);
  if (anchor) return addParticle(world.physics, anchor.x, anchor.y, radius, 0);
  return addParticle(world.physics, x, y, radius, invMass);
}

export function makeBeam(world, x1, y1, x2, y2, material) {
  const mat = MATERIALS[material];
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < BEAM_MIN || len > BEAM_MAX) return null;
  if (particleCount(world) + 2 > MAX_PARTS) return null;
  const invMass = 1 / (mat.density * (len / 60));
  const a = weldOrNew(world, x1, y1, 7, invMass);
  const b = weldOrNew(world, x2, y2, 7, invMass);
  if (a === b) return null;
  const id = nextId(world);
  const c = addConstraint(world.physics, a, b, material === 'steel' ? 1 : 0.9, mat.breakStrain, id, 'beam');
  const body = { id, kind: 'beam', material, particles: [a, b], constraints: [c], length: len };
  return addBody(world, body);
}

export function makeRope(world, x1, y1, x2, y2) {
  const mat = MATERIALS.rope;
  const len = Math.hypot(x2 - x1, y2 - y1);
  const segments = Math.max(2, Math.round(len / ROPE_SEGMENT));
  if (particleCount(world) + segments + 1 > MAX_PARTS) return null;
  const id = nextId(world);
  const particles = [];
  const constraints = [];
  let prev = -1;
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    let idx;
    if (i === 0) {
      const near = findParticleNear(world, x, y, 26);
      idx = near >= 0 ? near : addParticle(world.physics, x, y, 4, 0);
      if (near < 0) world.physics.particles[idx].invMass = 0; // pinned to the sky
    } else {
      idx = addParticle(world.physics, x, y, 4, 1 / mat.density);
    }
    particles.push(idx);
    if (prev >= 0) {
      constraints.push(addConstraint(world.physics, prev, idx, 0.95, mat.breakStrain, id, 'rope'));
    }
    prev = idx;
  }
  const body = { id, kind: 'rope', material: 'rope', particles, constraints };
  return addBody(world, body);
}

export function makeBall(world, x, y, color) {
  if (particleCount(world) + 1 > MAX_PARTS) return null;
  const mat = MATERIALS.ball;
  const idx = addParticle(world.physics, x, y, BALL_RADIUS, 1 / mat.density);
  return makeBallFromParticle(world, idx, color);
}

/** A bouncy ball body around a particle that already exists (e.g. a rope's end). */
export function makeBallFromParticle(world, idx, color) {
  const p = world.physics.particles[idx];
  p.r = BALL_RADIUS;
  p.invMass = 1 / MATERIALS.ball.density;
  const id = nextId(world);
  const body = {
    id, kind: 'ball', material: 'ball', particles: [idx], constraints: [],
    radius: BALL_RADIUS, color: color ?? world.rng.pick(BALL_COLORS),
  };
  return addBody(world, body);
}

export function makeCrate(world, x, y) {
  if (particleCount(world) + 4 > MAX_PARTS) return null;
  const mat = MATERIALS.crate;
  const h = CRATE_SIZE / 2;
  const invMass = 1 / (mat.density * 2);
  // Corner particles are small: crates stacked face-to-face start with their
  // corners in exactly the same spot, and a wide radius would shove them
  // apart hard enough to snap the crate's own constraints.
  const corners = [
    [x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h],
  ];
  const particles = corners.map(([cx, cy]) => addParticle(world.physics, cx, cy, 3, invMass));
  const id = nextId(world);
  const constraints = [];
  // Edges keep the size; diagonals keep it square. The diagonals carry a
  // distinct kind so the solver can run them last: a diagonal solved early
  // "corrects" a vertical squeeze by shoving the corners sideways along
  // the diagonal, and that sideways shove is what walks a stack apart.
  // Solved after the edges, they only ever correct residual shear.
  const pairs = [[0, 1, 'crate'], [1, 2, 'crate'], [2, 3, 'crate'], [3, 0, 'crate'], [0, 2, 'crate-diag'], [1, 3, 'crate-diag']];
  for (const [a, b, kind] of pairs) {
    constraints.push(addConstraint(world.physics, particles[a], particles[b], 1, mat.breakStrain, id, kind));
  }
  const body = { id, kind: 'crate', material: 'crate', particles, constraints, size: CRATE_SIZE };
  return addBody(world, body);
}

export function makeBalloon(world, x, y) {
  if (particleCount(world) + 1 > MAX_PARTS) return null;
  const mat = MATERIALS.balloon;
  const idx = addParticle(world.physics, x, y, BALLOON_RADIUS, 1 / mat.density);
  const id = nextId(world);
  const body = {
    id, kind: 'balloon', material: 'balloon', particles: [idx], constraints: [],
    radius: BALLOON_RADIUS, color: world.rng.pick(BALLOON_COLORS),
  };
  return addBody(world, body);
}

export function makeBomb(world, x, y) {
  if (particleCount(world) + 1 > MAX_PARTS) return null;
  const mat = MATERIALS.bomb;
  const idx = addParticle(world.physics, x, y, 14, 1 / mat.density);
  const id = nextId(world);
  const body = { id, kind: 'bomb', material: 'bomb', particles: [idx], constraints: [], fuse: BOMB_FUSE };
  return addBody(world, body);
}

export function makeOrb(world, x, y) {
  const idx = addParticle(world.physics, x, y, 16, 1 / 1.2);
  const id = nextId(world);
  const body = { id, kind: 'orb', material: 'ball', particles: [idx], constraints: [], radius: 16, color: '#f5c542' };
  world.orbBodyId = id;
  world.orbStart = { x, y };
  return addBody(world, body);
}

export function removeBody(world, body) {
  for (const pi of body.particles) world.physics.particles[pi].dead = true;
  for (const ci of body.constraints) world.physics.constraints[ci].alive = false;
  world.bodies = world.bodies.filter((b) => b !== body);
  if (body.id === world.orbBodyId) world.orbBodyId = null;
}

/** The pointer went down: begin a drag for the current tool. */
export function pointerDown(world, x, y) {
  const tool = world.tool;
  if (tool === 'grab') {
    const idx = findParticleNear(world, x, y, 42);
    // Pinned ends (a beam anchored to the ground) stay put: grab the free ones.
    if (idx >= 0 && world.physics.particles[idx].invMass > 0) world.grab = { index: idx, x, y };
    return;
  }
  if (tool === 'erase') {
    const body = findBodyNear(world, x, y, 55);
    if (body) {
      if (body.kind === 'balloon') world.physics.events.push({ type: 'pop', x, y });
      removeBody(world, body);
      addFloat(world, x, y, 'Removed', '#cfd6de');
    }
    world.dragStart = { x, y, tool };
    return;
  }
  if (tool === 'ball') { makeBall(world, x, y); return; }
  if (tool === 'crate') { makeCrate(world, x, y); return; }
  if (tool === 'balloon') { makeBalloon(world, x, y); return; }
  if (tool === 'bomb') { makeBomb(world, x, y); return; }
  if (tool === 'wood' || tool === 'steel' || tool === 'rope') {
    world.dragStart = { x, y, tool };
    world.pendingBeam = { x1: x, y1: y, x2: x, y2: y, tool };
  }
}

/** The pointer moved while down: update the drag preview or the grab. */
export function pointerMove(world, x, y) {
  if (world.grab) {
    world.grab.x = x;
    world.grab.y = y;
    return;
  }
  if (world.dragStart) {
    const { tool } = world.dragStart;
    if (tool === 'erase') {
      const body = findBodyNear(world, x, y, 40);
      if (body) removeBody(world, body);
      return;
    }
    if (world.pendingBeam) {
      world.pendingBeam.x2 = x;
      world.pendingBeam.y2 = y;
    }
  }
}

/** The pointer went up: finish the drag (place a beam or a rope). */
export function pointerUp(world, x, y) {
  if (world.grab) {
    world.grab = null;
    return;
  }
  if (!world.dragStart) return;
  const { tool, x: x1, y: y1 } = world.dragStart;
  world.dragStart = null;
  world.pendingBeam = null;
  if (tool === 'wood') makeBeam(world, x1, y1, x, y, 'wood');
  else if (tool === 'steel') makeBeam(world, x1, y1, x, y, 'steel');
  else if (tool === 'rope') makeRope(world, x1, y1, x, y);
}

export function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color: color ?? '#ffffff', life: 1.4, maxLife: 1.4 });
}

/** Clear every player-built body and reset the score for a fresh scene. */
export function clearWorld(world) {
  for (const body of [...world.bodies]) removeBody(world, body);
  world.physics.sparks.length = 0;
  world.floats.length = 0;
  world.score = 0;
  world.parts = 0;
  world.breaks = 0;
  world.challenge = { status: 'idle', timer: 0, hold: 0, stars: 0, message: '' };
  world.orbBodyId = null;
  world.orbStart = null;
}

/** Set up the scene for a challenge (or the free-play demo). */
export function setChallenge(world, id) {
  world.challengeId = id;
  clearWorld(world);
  if (id === 'free') {
    buildDemoScene(world);
    world.challenge.message = CHALLENGES.free.hint;
    return;
  }
  if (id === 'orb') {
    makeOrb(world, 310, 580);
    world.challenge.message = 'Press Start challenge when your shelter is ready.';
    return;
  }
  if (id === 'bridge') {
    // A ball waits on the left cliff: the bridge is proven when it can cross.
    makeBall(world, 540, 600, '#2e86e4');
    world.challenge.message = 'Press Start challenge, then span the pit.';
    return;
  }
  world.challenge.message = CHALLENGES[id].hint;
}

export function startChallenge(world) {
  if (world.challengeId === 'free') return;
  world.challenge = { status: 'running', timer: 0, hold: 0, stars: 0, message: 'Go!' };
  world.bombTimer = 0;
}

/** Is there a chain of live constraints joining the left cliff to the right one? */
function bridgeConnected(world) {
  const phys = world.physics;
  // Anchors: a particle resting on the ground on either side of the pit.
  const isLeftAnchor = (p) => !p.dead && p.y >= GROUND_Y - 12 && p.x < PIT.left - 5;
  const isRightAnchor = (p) => !p.dead && p.y >= GROUND_Y - 12 && p.x > PIT.right + 5;
  const adjacency = new Map();
  for (const c of phys.constraints) {
    if (!c.alive) continue;
    if (!adjacency.has(c.a)) adjacency.set(c.a, []);
    if (!adjacency.has(c.b)) adjacency.set(c.b, []);
    adjacency.get(c.a).push(c.b);
    adjacency.get(c.b).push(c.a);
  }
  const seeds = [];
  for (let i = 0; i < phys.particles.length; i += 1) {
    if (isLeftAnchor(phys.particles[i])) seeds.push(i);
  }
  if (seeds.length === 0) return false;
  const seen = new Set(seeds);
  const queue = [...seeds];
  while (queue.length > 0) {
    const cur = queue.pop();
    const p = phys.particles[cur];
    if (isRightAnchor(p)) return true;
    for (const next of adjacency.get(cur) ?? []) {
      if (seen.has(next)) continue;
      // The chain must stay out of the pit, not dangle deep in it; a sagging
      // bridge still counts.
      const np = phys.particles[next];
      if (np.y > GROUND_Y + 40 && !isRightAnchor(np) && !isLeftAnchor(np)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return false;
}

/** The highest player-built particle, as height above the ground. */
function towerHeight(world) {
  let top = GROUND_Y;
  for (const body of world.bodies) {
    if (body.kind === 'ball' || body.kind === 'balloon' || body.kind === 'bomb') continue;
    for (const pi of body.particles) {
      const p = world.physics.particles[pi];
      if (!p.dead && p.y < top) top = p.y;
    }
  }
  return GROUND_Y - top;
}

function awardStars(world, stars, message) {
  world.challenge.status = 'won';
  world.challenge.stars = stars;
  world.challenge.message = message;
  world.score += 100 * stars + 200;
  addFloat(world, 640, 300, `${'★'.repeat(stars)} ${message}`, '#f5c542');
  world.physics.events.push({ type: 'win', x: 640, y: 300 });
}

function stepChallenge(world, dt) {
  const ch = world.challenge;
  if (ch.status !== 'running') return;
  ch.timer += dt;
  if (world.challengeId === 'bridge') {
    if (bridgeConnected(world)) {
      ch.hold += dt;
      if (ch.hold >= CHALLENGES.bridge.holdSeconds) {
        const stars = world.parts <= 10 ? 3 : world.parts <= 16 ? 2 : 1;
        awardStars(world, stars, 'Bridge held!');
      }
    } else {
      ch.hold = 0;
    }
  } else if (world.challengeId === 'tower') {
    const height = towerHeight(world);
    if (height >= CHALLENGES.tower.targetHeight) {
      ch.hold += dt;
      if (ch.hold >= CHALLENGES.tower.holdSeconds) {
        const stars = height >= 170 ? 3 : height >= 140 ? 2 : 1;
        awardStars(world, stars, `Tower ${Math.round(height)} px tall!`);
      }
    } else {
      ch.hold = 0;
    }
  } else if (world.challengeId === 'orb') {
    world.bombTimer += dt;
    if (world.bombTimer >= CHALLENGES.orb.bombEvery && ch.timer < CHALLENGES.orb.duration) {
      world.bombTimer = 0;
      makeBomb(world, world.rng.range(200, 440), 40);
    }
    const orb = world.bodies.find((b) => b.id === world.orbBodyId);
    if (!orb) {
      ch.status = 'lost';
      ch.message = 'The orb is gone!';
      return;
    }
    const p = world.physics.particles[orb.particles[0]];
    const moved = world.orbStart ? Math.hypot(p.x - world.orbStart.x, p.y - world.orbStart.y) : 999;
    if (p.y > GROUND_Y + 10 || p.x < 120 || p.x > 520) {
      ch.status = 'lost';
      ch.message = 'The orb fell off its pedestal!';
      return;
    }
    if (ch.timer >= CHALLENGES.orb.duration) {
      const stars = moved < 30 ? 3 : moved < 90 ? 2 : 1;
      awardStars(world, stars, 'Orb guarded!');
    }
  }
}

/** The busy title-screen scene: a tower, a bridge, balls and balloons, all live. */
export function buildDemoScene(world) {
  // A crate tower on the left, with beams bracing it.
  makeCrate(world, 200, 616);
  makeCrate(world, 248, 616);
  makeCrate(world, 224, 568);
  makeCrate(world, 224, 520);
  makeBeam(world, 150, 560, 300, 560, 'wood');
  makeBeam(world, 176, 616, 224, 520, 'wood');
  makeBeam(world, 272, 616, 224, 520, 'wood');
  // A wooden bridge across the pit, sagging slightly under two crates.
  makeBeam(world, 560, 640, 640, 648, 'wood');
  makeBeam(world, 640, 648, 720, 640, 'wood');
  makeBeam(world, 580, 640, 640, 620, 'wood');
  makeBeam(world, 700, 640, 640, 620, 'wood');
  makeCrate(world, 640, 596);
  // Balls on the shelf and the ledge, balloons drifting up.
  makeBall(world, 1050, 480, '#e4572e');
  makeBall(world, 1120, 480, '#2e86e4');
  makeBall(world, 80, 480, '#43aa5b');
  makeBalloon(world, 900, 300);
  makeBalloon(world, 480, 200);
  makeBalloon(world, 1080, 220);
}

/** The faces things land on: each crate's four sides and each beam, as
 * particle pairs the physics step collides other particles against. */
function bodyEdges(world) {
  const edges = [];
  for (const body of world.bodies) {
    if (body.kind === 'crate') {
      const [p0, p1, p2, p3] = body.particles;
      edges.push(
        { a: p0, b: p1, r: 3 }, { a: p1, b: p2, r: 3 },
        { a: p2, b: p3, r: 3 }, { a: p3, b: p0, r: 3 },
      );
    } else if (body.kind === 'beam') {
      edges.push({ a: body.particles[0], b: body.particles[1], r: 6 });
    }
  }
  return edges;
}

/** Advance the world one fixed step; returns the physics events of the step. */
export function stepWorld(world, dt) {
  if (world.paused) return [];
  const phys = world.physics;
  // Balloons rise: a lift stronger than gravity, capped near the sky.
  for (const body of world.bodies) {
    if (body.kind !== 'balloon') continue;
    const p = phys.particles[body.particles[0]];
    if (p.dead) continue;
    p.py += 2100 * dt * dt;
    if (p.y < 70) {
      p.y = 70;
      p.py = p.y;
    }
  }
  // Bombs tick down and blow.
  for (const body of [...world.bodies]) {
    if (body.kind !== 'bomb') continue;
    body.fuse -= dt;
    const p = phys.particles[body.particles[0]];
    if (body.fuse <= 0 && !p.dead) {
      explode(phys, p.x, p.y, BOMB_RADIUS, BOMB_POWER, world.rng);
      world.shake = 14;
      removeBody(world, body);
    }
  }
  // stepPhysics clears the event list at its start, so keep the blast's
  // events (its break events are what the score counts) across the call.
  const preEvents = phys.events.splice(0, phys.events.length);
  stepPhysics(phys, dt, world.grab, bodyEdges(world));
  const events = [...preEvents, ...phys.events];
  for (const e of events) {
    if (e.type === 'break') {
      world.breaks += 1;
      world.score += 25;
      addFloat(world, e.x, e.y, 'SNAP!', '#ff8a5c');
      for (let i = 0; i < 8; i += 1) {
        phys.sparks.push({
          x: e.x, y: e.y,
          vx: world.rng.range(-160, 160), vy: world.rng.range(-220, 40),
          life: world.rng.range(0.3, 0.8), maxLife: 0.8,
          size: world.rng.range(2, 5), color: '#b07a3e', gravity: 900,
        });
      }
    }
  }
  for (const f of world.floats) f.life -= dt;
  world.floats = world.floats.filter((f) => f.life > 0);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 40);
  world.time += dt;
  stepChallenge(world, dt);
  return events;
}

/** Reset to the free-play demo, keeping the selected challenge. */
export function resetWorld(world) {
  setChallenge(world, world.challengeId);
  world.score = 0;
  world.parts = 0;
  world.breaks = 0;
}
