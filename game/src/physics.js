// Tumbleworks physics: a small verlet engine, written for this game.
// Particles carry position and previous position (so velocity is implicit);
// distance constraints hold bodies together and snap when over-strained;
// collisions are particle-vs-static-segment and particle-vs-particle.
// Everything here is pure state — no DOM, no Math.random — so a fixed seed
// and a fixed step count always give the same world.
import { GRAVITY, GROUND_Y, PIT, STEP } from './config.js';

/** The static scenery a particle can rest on: ground slabs, pit walls, platforms.
 * A segment with `nx, ny` is one-sided: the earth is solid on the far side of
 * its line, so a particle that sinks a hair below the line is pushed back up
 * out of it, not shoved further down through the floor. Segments without a
 * normal (the pit walls) stay two-sided: they push a particle away from the
 * wall face on whichever side it is on. */
export function buildStatics() {
  return [
    // Left ground slab, right ground slab, pit floor, pit walls.
    { x1: 0, y1: GROUND_Y, x2: PIT.left, y2: GROUND_Y, nx: 0, ny: -1 },
    { x1: PIT.right, y1: GROUND_Y, x2: 1280, y2: GROUND_Y, nx: 0, ny: -1 },
    { x1: PIT.left, y1: PIT.floor, x2: PIT.right, y2: PIT.floor, nx: 0, ny: -1 },
    { x1: PIT.left, y1: GROUND_Y, x2: PIT.left, y2: PIT.floor },
    { x1: PIT.right, y1: GROUND_Y, x2: PIT.right, y2: PIT.floor },
    // A high shelf on the right for balls to roll off.
    { x1: 980, y1: 520, x2: 1280, y2: 520, nx: 0, ny: -1 },
    // A low ledge on the left.
    { x1: 0, y1: 520, x2: 150, y2: 520, nx: 0, ny: -1 },
    // The orb's stone pedestal (the Guard the Orb challenge).
    { x1: 275, y1: 600, x2: 345, y2: 600, nx: 0, ny: -1 },
    { x1: 295, y1: 600, x2: 295, y2: 640 },
    { x1: 325, y1: 600, x2: 325, y2: 640 },
    // Side walls, so nothing rolls off the edge of the world.
    { x1: 0, y1: 0, x2: 0, y2: 720 },
    { x1: 1280, y1: 0, x2: 1280, y2: 720 },
  ];
}

export function createPhysics() {
  return {
    particles: [],
    constraints: [],
    statics: buildStatics(),
    gravity: GRAVITY,
    wind: 0,
    time: 0,
    // Cosmetic particles: dust, splinters, smoke. {x,y,vx,vy,life,maxLife,size,color,gravity}
    sparks: [],
    // Bodies that broke or exploded this step, for sound and score.
    events: [],
  };
}

export function addParticle(physics, x, y, radius, invMass) {
  const p = { x, y, px: x, py: y, r: radius, invMass, dead: false };
  physics.particles.push(p);
  return physics.particles.length - 1;
}

export function addConstraint(physics, a, b, stiffness, breakStrain, bodyId, kind) {
  const pa = physics.particles[a];
  const pb = physics.particles[b];
  const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  const c = { a, b, rest, stiffness, breakStrain, bodyId, kind, alive: true, strain: 0 };
  physics.constraints.push(c);
  return physics.constraints.length - 1;
}

/** Push a particle out of a static segment, with friction along it.
 * A segment with `nx, ny` is one-sided: the free side is the side its normal
 * points to, and the other side is solid earth (or the underside of a thin
 * platform, which is open air). A particle is pushed out only when it is
 * near the segment and was on the free side a step ago — so a ball resting
 * on the ground is pushed back up out of the dirt, a ball under a shelf is
 * left alone, and a ball in the pit is never shoved up onto the cliff.
 * Segments without a normal (the pit walls) stay two-sided: they push a
 * particle away from the wall face on whichever side it is on. */
function collideSegment(p, seg, events) {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const len = Math.hypot(dx, dy) || 1;
  const tx = dx / len;
  const ty = dy / len;
  let t = ((p.x - seg.x1) * dx + (p.y - seg.y1) * dy) / (len * len);
  t = Math.max(0, Math.min(1, t));
  const cx = seg.x1 + dx * t;
  const cy = seg.y1 + dy * t;
  let nx;
  let ny;
  if (seg.nx !== undefined) {
    const rx = p.x - cx;
    const ry = p.y - cy;
    const dn = rx * seg.nx + ry * seg.ny;
    const dt = rx * tx + ry * ty;
    if (Math.abs(dt) > p.r || dn >= p.r) return false;
    // Deep on the solid side already (under a shelf, buried): leave it.
    const dnPrev = (p.px - cx) * seg.nx + (p.py - cy) * seg.ny;
    if (dnPrev < -p.r) return false;
    nx = seg.nx;
    ny = seg.ny;
    const push = p.r - dn;
    p.x += nx * push;
    p.y += ny * push;
    // Carry the previous position along: a positional push must not
    // become velocity, or a resting particle gains a phantom upward speed
    // equal to the push and the body it supports creeps apart.
    p.px += nx * push;
    p.py += ny * push;
  } else {
    const ox = p.x - cx;
    const oy = p.y - cy;
    const dist = Math.hypot(ox, oy);
    if (dist >= p.r || dist === 0) return false;
    nx = ox / dist;
    ny = oy / dist;
    const push = p.r - dist;
    p.x += nx * push;
    p.y += ny * push;
    p.px += nx * push;
    p.py += ny * push;
  }
  // Friction: damp the velocity along the segment.
  const vx = p.x - p.px;
  const vy = p.y - p.py;
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    // A hard hit is an event the game turns into a thud.
    if (vn < -5.4) events.push({ type: 'thud', x: p.x, y: p.y, strength: Math.min(1, -vn / 12) });
    p.px = p.x - (vx - vn * nx) * 0.82 - vn * nx * -0.25;
    p.py = p.y - (vy - vn * ny) * 0.82 - vn * ny * -0.25;
  }
  return true;
}

function collideParticles(a, b) {
  if (a.dead || b.dead || (a.invMass === 0 && b.invMass === 0)) return;
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  const min = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min) {
    // Near contact (within 2 px of touching) and separating slowly: cancel
    // the separation. A resting stack sits exactly at the contact distance,
    // where the overlap push no longer fires; without this, gravity pulls
    // the upper body down a fraction of a step at a time, the gap grows
    // past the contact distance, and the body free-falls into the one
    // below. A deliberate lift separates fast and is left alone.
    const near = min + 4;
    if (d2 < near * near) {
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const rvn = ((b.x - b.px) - (a.x - a.px)) * nx + ((b.y - b.py) - (a.y - a.py)) * ny;
      // Only a resting contact holds: both particles slow. A rolling ball
      // or a thrown body separates fast and must not be grabbed by this.
      const va = Math.hypot(a.x - a.px, a.y - a.py);
      const vb = Math.hypot(b.x - b.px, b.y - b.py);
      if (Math.abs(rvn) < 4 && va < 1.5 && vb < 1.5) {
        // Cancel the separation velocity, and pull the pair back to the
        // contact distance: the solver's positional passes can separate a
        // resting contact a fraction of a step at a time, and a velocity
        // fix alone cannot undo a positional drift.
        const total = a.invMass + b.invMass;
        const jn = -rvn / total;
        a.px += nx * jn * a.invMass;
        a.py += ny * jn * a.invMass;
        b.px -= nx * jn * b.invMass;
        b.py -= ny * jn * b.invMass;
        const excess = d - min;
        const wa = a.invMass / total;
        const wb = b.invMass / total;
        a.x += nx * excess * wa;
        a.y += ny * excess * wa;
        b.x -= nx * excess * wb;
        b.y -= ny * excess * wb;
        // And the friction the overlap path would have applied: a contact
        // held at exactly the rest distance otherwise has no grip at all,
        // and a stack slides apart sideways with nothing resisting it.
        const rvx = (b.x - b.px) - (a.x - a.px);
        const rvy = (b.y - b.py) - (a.y - a.py);
        const tx = -ny;
        const ty = nx;
        const rvt = rvx * tx + rvy * ty;
        const mu = 0.5;
        const jt = (-mu * rvt) / total;
        a.px -= tx * jt * a.invMass;
        a.py -= ty * jt * a.invMass;
        b.px += tx * jt * b.invMass;
        b.py += ty * jt * b.invMass;
      }
    }
    return;
  }
  let d = Math.sqrt(d2);
  let nx;
  let ny;
  if (d < 0.5) {
    // Coincident (or nearly): stacked bodies start with corner particles in
    // exactly the same spot. Separate along the previous offset, so a stack
    // pushes apart vertically instead of exploding sideways on noise.
    nx = a.px - b.px;
    ny = a.py - b.py;
    const nl = Math.hypot(nx, ny);
    if (nl < 0.001) {
      nx = 0;
      ny = -1;
    } else {
      nx /= nl;
      ny /= nl;
    }
    d = 0;
  } else {
    nx = dx / d;
    ny = dy / d;
  }
  const overlap = min - d;
  const total = a.invMass + b.invMass;
  const wa = a.invMass / total;
  const wb = b.invMass / total;
  // The approach speed along the contact normal, before the push.
  const rvn0 = ((b.x - b.px) - (a.x - a.px)) * nx + ((b.y - b.py) - (a.y - a.py)) * ny;
  // Resolve at most 3 px of overlap a step: stacked bodies start with their
  // corner particles in exactly the same spot, and shoving the whole overlap
  // out at once injects a velocity the bodies' own constraints cannot absorb.
  // Resting contact only ever needs gravity's 0.4 px a step, so the cap still
  // settles a stack — just gently, over a few steps.
  const push = Math.min(overlap, 3);
  a.x -= nx * push * wa;
  a.y -= ny * push * wa;
  b.x += nx * push * wb;
  b.y += ny * push * wb;
  // The push itself changes the normal velocity: a deep overlap shoved out
  // in one step becomes a rebound faster than the approach that caused it.
  // Cancel any separation beyond a small restitution, so a stack settles
  // instead of jacking itself apart with phantom velocity.
  const rvnAfter = rvn0 + push;
  const target = rvn0 < 0 ? -0.2 * rvn0 : 0;
  if (rvnAfter > target) {
    const jn = (target - rvnAfter) / total;
    a.px += nx * jn * a.invMass;
    a.py += ny * jn * a.invMass;
    b.px -= nx * jn * b.invMass;
    b.py -= ny * jn * b.invMass;
  }
  // Friction along the contact: without it a stack of crates is ice on ice
  // and any lean topples the column. Damp the tangential relative velocity
  // (in verlet terms, by moving the previous positions).
  const rvx = (b.x - b.px) - (a.x - a.px);
  const rvy = (b.y - b.py) - (a.y - a.py);
  const tx = -ny;
  const ty = nx;
  const rvt = rvx * tx + rvy * ty;
  const mu = 0.5;
  const jt = (-mu * rvt) / total;
  a.px -= tx * jt * a.invMass;
  a.py -= ty * jt * a.invMass;
  b.px += tx * jt * b.invMass;
  b.py += ty * jt * b.invMass;
}


function solveConstraint(physics, c) {
  if (!c.alive) return;
  const a = physics.particles[c.a];
  const b = physics.particles[c.b];
  if (a.dead || b.dead) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return;
  const diff = (dist - c.rest) / dist;
  c.strain = Math.abs(dist - c.rest) / c.rest;
  if (c.breakStrain !== Infinity && c.strain > c.breakStrain) {
    c.alive = false;
    physics.events.push({ type: 'break', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, bodyId: c.bodyId, kind: c.kind });
    return;
  }
  const total = a.invMass + b.invMass;
  if (total === 0) return;
  const s = c.stiffness;
  const ox = dx * diff * s;
  const oy = dy * diff * s;
  // A supported end stays put and the free end takes the whole correction:
  // otherwise the solver pushes a resting crate's bottom corners down into
  // its support, and the stack telescopes apart instead of standing.
  const sup = physics.support;
  const aSup = sup ? sup[c.a] === 1 : false;
  const bSup = sup ? sup[c.b] === 1 : false;
  let wa = a.invMass / total;
  let wb = b.invMass / total;
  if (aSup && !bSup) { wa = 0; wb = 1; }
  else if (bSup && !aSup) { wa = 1; wb = 0; }
  a.x += ox * wa;
  a.y += oy * wa;
  b.x -= ox * wb;
  b.y -= oy * wb;
}

/**
 * Mark the particles that are resting on something below them: a static
 * segment just underfoot, or — for a body's lower particle (a crate's
 * bottom corner) — the top corner of the body it sits on. The contact
 * partner sits above the resting particle in screen coordinates (the two
 * corners meet with the separation distance between them), so the check
 * looks upward; and only a lower particle can rest on something, a top
 * corner with a body above it is loaded, not supported.
 */
function computeSupport(physics) {
  const ps = physics.particles;
  let out = physics.support;
  if (!out || out.length < ps.length) {
    out = new Uint8Array(ps.length);
    physics.support = out;
  }
  out.fill(0);
  let lower = physics.supportLower;
  if (!lower || lower.length < ps.length) {
    lower = new Uint8Array(ps.length);
    physics.supportLower = lower;
  }
  lower.fill(0);
  for (const c of physics.constraints) {
    if (!c.alive) continue;
    const a = ps[c.a];
    const b = ps[c.b];
    if (a.dead || b.dead) continue;
    // A constraint joining a particle to one directly above it makes it
    // the lower end of its body (a crate's bottom corner).
    if (b.y < a.y - 20 && Math.abs(b.x - a.x) < 5) lower[c.a] = 1;
    if (a.y < b.y - 20 && Math.abs(a.x - b.x) < 5) lower[c.b] = 1;
  }
  for (let i = 0; i < ps.length; i += 1) {
    const p = ps[i];
    if (p.dead) continue;
    for (const seg of physics.statics) {
      const dx = seg.x2 - seg.x1;
      const dy = seg.y2 - seg.y1;
      const len2 = dx * dx + dy * dy;
      let t = len2 === 0 ? 0 : ((p.x - seg.x1) * dx + (p.y - seg.y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = seg.x1 + dx * t;
      const cy = seg.y1 + dy * t;
      const dist = Math.hypot(p.x - cx, p.y - cy);
      if (dist < p.r + 2 && cy >= p.y - 1) { out[i] = 1; break; }
    }
    if (out[i] === 1 || lower[i] !== 1) continue;
    for (let j = 0; j < ps.length; j += 1) {
      if (i === j) continue;
      const q = ps[j];
      if (q.dead) continue;
      const reach = p.r + q.r + 2;
      if (q.y >= p.y) continue;
      if (Math.abs(q.x - p.x) > reach) continue;
      if (Math.hypot(q.x - p.x, q.y - p.y) < reach) { out[i] = 1; break; }
    }
  }
  return out;
}

/**
 * Push a particle out of a body edge (a crate face or a beam). The edge is
 * a capsule: the particle must stay at least p.r + edgeR from the segment.
 * The side it came from decides the push direction.
 */
function collideEdge(p, a, b, edgeR) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + dx * t;
  const cy = a.y + dy * t;
  const ox = p.x - cx;
  const oy = p.y - cy;
  const dist = Math.hypot(ox, oy);
  const min = p.r + edgeR;
  if (dist >= min) return false;
  // A particle sitting on an endpoint is that endpoint's business: the
  // particle-particle collision handles it. Without this, a corner resting
  // exactly where two edges meet is pushed once per edge and the pushes add
  // up, lifting the whole body off the ground.
  if (Math.hypot(p.x - a.x, p.y - a.y) < 2 || Math.hypot(p.x - b.x, p.y - b.y) < 2) return false;
  const len = Math.sqrt(len2) || 1;
  let nx = -dy / len;
  let ny = dx / len;
  const crossPrev = dx * (p.py - a.y) - dy * (p.px - a.x);
  // A particle sitting essentially on the edge line that was also on the
  // line last step is not penetrating the face: it is resting on an
  // endpoint corner, and the endpoint particle-particle collision owns it.
  // Pushing it would shove it sideways by the full capsule radius along a
  // normal decided by floating-point dust (crossPrev here is ~0.02, not 0).
  if (dist < 0.5 && Math.abs(crossPrev) / len < 0.02) return false;
  if (crossPrev < 0) {
    nx = -nx;
    ny = -ny;
  } else if (crossPrev === 0) {
    if (dist === 0) {
      nx = 0;
      ny = -1;
    } else {
      nx = ox / dist;
      ny = oy / dist;
    }
  }
  const crossNow = dx * (p.y - a.y) - dy * (p.x - a.x);
  const push = min - Math.abs(crossNow) / len;
  if (push <= 0) return false;
  p.x += nx * push;
  p.y += ny * push;
  // Carry the previous position along, as in collideSegment: a positional
  // push must not become velocity.
  p.px += nx * push;
  p.py += ny * push;
  // Friction, no bounce: a face stops what lands on it.
  const vx = p.x - p.px;
  const vy = p.y - p.py;
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    p.px = p.x - (vx - vn * nx) * 0.85;
    p.py = p.y - (vy - vn * ny) * 0.85;
  }
  return true;
}

export function stepPhysics(physics, dt, grab, edges = []) {
  physics.events.length = 0;
  const g = physics.gravity;
  const w = physics.wind;
  for (const p of physics.particles) {
    if (p.dead || p.invMass === 0) continue;
    const vx = (p.x - p.px) * 0.995;
    const vy = (p.y - p.py) * 0.995;
    p.px = p.x;
    p.py = p.y;
    p.x += vx + w * dt * dt * p.invMass * 400;
    p.y += vy + g * dt * dt;
  }
  computeSupport(physics);
  if (grab && grab.index >= 0) {
    const p = physics.particles[grab.index];
    if (p && !p.dead) {
      // A stiff spring to the pointer: the grabbed particle follows the hand.
      p.x += (grab.x - p.x) * 0.35;
      p.y += (grab.y - p.y) * 0.35;
      p.px = p.x;
      p.py = p.y;
    }
  }
  // Solve the constraints, re-seating particles on the static scenery every
  // round: a solver pass can push a particle below a ground segment in one
  // step, and past its radius the collision would never see it again — the
  // stack would tunnel through the floor instead of standing on it.
  for (let iter = 0; iter < 10; iter += 1) {
    for (const c of physics.constraints) {
      // Diagonals run only in the last two rounds, after the edges have
      // restored the size: they correct shear, not the squeeze itself.
      if (c.kind === 'crate-diag' && iter < 8) continue;
      solveConstraint(physics, c);
    }
    for (const p of physics.particles) {
      if (p.dead) continue;
      for (const seg of physics.statics) collideSegment(p, seg, physics.events);
    }
  }
  // Collisions: particles against statics once more, then against each other.
  for (const p of physics.particles) {
    if (p.dead) continue;
    for (const seg of physics.statics) collideSegment(p, seg, physics.events);
    if (p.y > 720 - p.r) {
      p.py += 720 - p.r - p.y;
      p.y = 720 - p.r;
    }
  }
  const ps = physics.particles;
  for (let i = 0; i < ps.length; i += 1) {
    if (ps[i].dead) continue;
    for (let j = i + 1; j < ps.length; j += 1) {
      if (ps[j].dead) continue;
      collideParticles(ps[i], ps[j]);
    }
  }
  // Body edges: crate faces and beams, the surfaces things land on.
  for (const edge of edges) {
    const a = ps[edge.a];
    const b = ps[edge.b];
    if (!a || !b || a.dead || b.dead) continue;
    for (const p of ps) {
      if (p.dead || p === a || p === b) continue;
      // Near an endpoint the particle-particle collision owns the contact:
      // letting the edge push as well would shove the same corner twice a
      // step and jack the stack apart with phantom velocity.
      if (Math.hypot(p.x - a.x, p.y - a.y) < p.r + a.r + 2) continue;
      if (Math.hypot(p.x - b.x, p.y - b.y) < p.r + b.r + 2) continue;
      collideEdge(p, a, b, edge.r);
    }
  }
  // Cosmetic sparks age and drift.
  for (const s of physics.sparks) {
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += (s.gravity ?? 300) * dt;
    s.vx *= 0.99;
  }
  physics.sparks = physics.sparks.filter((s) => s.life > 0);
  physics.time += dt;
}

/** A radial blast: throws particles, breaks weak constraints, spawns smoke. */
export function explode(physics, x, y, radius, power, rng) {
  for (const p of physics.particles) {
    if (p.dead || p.invMass === 0) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius + p.r || d === 0) continue;
    const fall = 1 - d / (radius + p.r);
    // A velocity kick, stronger for light particles: in verlet terms the
    // previous position moves back by kick * dt.
    const kick = Math.min(power * fall * p.invMass, 3200);
    p.px -= (dx / d) * kick * STEP;
    p.py -= (dy / d) * kick * STEP;
    p.py -= 26 * fall * STEP;
  }
  for (const c of physics.constraints) {
    if (!c.alive || c.breakStrain === Infinity) continue;
    const a = physics.particles[c.a];
    const b = physics.particles[c.b];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius * 0.7) {
      c.alive = false;
      physics.events.push({ type: 'break', x: mx, y: my, bodyId: c.bodyId, kind: c.kind });
    }
  }
  for (let i = 0; i < 26; i += 1) {
    const a = rng.next() * Math.PI * 2;
    const sp = rng.range(40, 320);
    physics.sparks.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      life: rng.range(0.4, 1.1), maxLife: 1.1,
      size: rng.range(3, 9),
      color: rng.pick(['#f5a623', '#e4572e', '#8a8f98', '#3a3f47']),
      gravity: -60,
    });
  }
  physics.events.push({ type: 'explode', x, y, radius });
}

export { STEP };
