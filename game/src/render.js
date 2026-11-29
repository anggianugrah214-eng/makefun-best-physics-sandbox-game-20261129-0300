// Tumbleworks renderer: paints the world on a 2D canvas. Sky, hills and ground
// are drawn from the same seeded positions every frame, so a staged scene
// always looks the same; bodies are drawn from live particle positions.
import { GROUND_Y, MATERIALS, PIT, VIEW } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rng = createRandom(20261129);
  const clouds = [];
  for (let i = 0; i < 7; i += 1) {
    clouds.push({ x: rng.range(0, VIEW.width), y: rng.range(40, 200), s: rng.range(0.7, 1.5), v: rng.range(4, 12) });
  }
  const speckles = [];
  for (let i = 0; i < 160; i += 1) {
    speckles.push({ x: rng.range(0, VIEW.width), y: rng.range(GROUND_Y + 12, 716), r: rng.range(1, 3) });
  }
  const birds = [];
  for (let i = 0; i < 4; i += 1) {
    birds.push({ x: rng.range(0, VIEW.width), y: rng.range(90, 220), v: rng.range(18, 30) });
  }

  function drawSky(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, '#7ec3ee');
    sky.addColorStop(0.55, '#bfe3f7');
    sky.addColorStop(1, '#fdeec9');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Sun.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(1120, 96, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
    ctx.beginPath();
    ctx.arc(1120, 96, 64, 0, Math.PI * 2);
    ctx.fill();
    // Clouds drift with world time, so a staged shot is stable.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    for (const c of clouds) {
      const x = ((c.x + time * c.v) % (VIEW.width + 240)) - 120;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 52 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 34 * c.s, c.y + 6, 36 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 36 * c.s, c.y + 7, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Birds.
    ctx.strokeStyle = '#4a5a6a';
    ctx.lineWidth = 2;
    for (const b of birds) {
      const x = ((b.x + time * b.v) % (VIEW.width + 80)) - 40;
      const flap = Math.sin(time * 6 + b.x) * 4;
      ctx.beginPath();
      ctx.moveTo(x - 10, b.y);
      ctx.quadraticCurveTo(x - 3, b.y - 6 - flap, x, b.y);
      ctx.quadraticCurveTo(x + 3, b.y - 6 - flap, x + 10, b.y);
      ctx.stroke();
    }
    // Distant hills.
    ctx.fillStyle = '#8fc98a';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(320, 480, 640, GROUND_Y);
    ctx.quadraticCurveTo(960, 520, 1280, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7ab573';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(420, 540, 900, GROUND_Y);
    ctx.quadraticCurveTo(1120, 580, 1280, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround() {
    // Dirt slabs.
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(0, GROUND_Y, PIT.left, VIEW.height - GROUND_Y);
    ctx.fillRect(PIT.right, GROUND_Y, VIEW.width - PIT.right, VIEW.height - GROUND_Y);
    ctx.fillRect(PIT.left, PIT.floor, PIT.right - PIT.left, VIEW.height - PIT.floor);
    ctx.fillStyle = '#6e4525';
    ctx.fillRect(PIT.left, GROUND_Y, 10, PIT.floor - GROUND_Y);
    ctx.fillRect(PIT.right - 10, GROUND_Y, 10, PIT.floor - GROUND_Y);
    // Grass tops.
    ctx.fillStyle = '#58a34c';
    ctx.fillRect(0, GROUND_Y, PIT.left, 10);
    ctx.fillRect(PIT.right, GROUND_Y, VIEW.width - PIT.right, 10);
    ctx.fillStyle = '#3f8a37';
    for (let x = 0; x < VIEW.width; x += 14) {
      if (x > PIT.left - 14 && x < PIT.right) continue;
      ctx.fillRect(x, GROUND_Y - 3, 3, 5);
    }
    // Dirt speckles.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (const s of speckles) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // The pit's dark interior.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(PIT.left + 10, GROUND_Y + 10, PIT.right - PIT.left - 20, PIT.floor - GROUND_Y - 10);
    // Wooden shelf and ledge.
    ctx.fillStyle = '#a4713a';
    ctx.fillRect(980, 512, 300, 12);
    ctx.fillRect(0, 512, 150, 12);
    ctx.fillStyle = '#7d5327';
    ctx.fillRect(980, 522, 300, 3);
    ctx.fillRect(0, 522, 150, 3);
    // The orb pedestal.
    ctx.fillStyle = '#9aa0a8';
    ctx.fillRect(275, 600, 70, 40);
    ctx.fillStyle = '#7c828b';
    ctx.fillRect(275, 600, 70, 6);
    ctx.fillStyle = '#b7bcc2';
    ctx.fillRect(283, 608, 54, 4);
  }

  function drawBeam(world, body, particles, constraints) {
    const a = particles[body.particles[0]];
    const b = particles[body.particles[1]];
    const mat = MATERIALS[body.material];
    const c = constraints[body.constraints[0]];
    const strain = c ? c.strain : 0;
    const danger = c && c.breakStrain !== Infinity ? Math.min(1, strain / (c.breakStrain * 0.7)) : 0;
    ctx.lineCap = 'round';
    ctx.strokeStyle = mat.color;
    ctx.lineWidth = body.material === 'steel' ? 10 : 13;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    // Grain along the beam.
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const nx = -(b.y - a.y);
    const ny = b.x - a.x;
    const nl = Math.hypot(nx, ny) || 1;
    ctx.moveTo(a.x + (nx / nl) * 3, a.y + (ny / nl) * 3);
    ctx.lineTo(b.x + (nx / nl) * 3, b.y + (ny / nl) * 3);
    ctx.stroke();
    // Rivets on steel, bolts on wood — and a pinned end shows its anchor plate.
    ctx.fillStyle = mat.dark;
    for (const pi of body.particles) {
      const p = particles[pi];
      if (p.invMass === 0) {
        ctx.fillStyle = '#3a3f47';
        ctx.fillRect(p.x - 6, p.y - 6, 12, 12);
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = mat.dark;
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Strain glows red before the beam snaps — the game's warning sign.
    if (danger > 0.25) {
      ctx.strokeStyle = `rgba(230, 60, 30, ${0.25 + danger * 0.6})`;
      ctx.lineWidth = body.material === 'steel' ? 15 : 18;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  function drawRope(world, body, particles) {
    ctx.strokeStyle = MATERIALS.rope.color;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    body.particles.forEach((pi, i) => {
      const p = particles[pi];
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }

  function drawCrate(world, body, particles) {
    const pts = body.particles.map((pi) => particles[pi]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = MATERIALS.crate.color;
    ctx.fill();
    ctx.strokeStyle = MATERIALS.crate.dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.moveTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[3].x, pts[3].y);
    ctx.stroke();
    ctx.fillStyle = MATERIALS.crate.dark;
    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBall(world, body, particles, time) {
    const p = particles[body.particles[0]];
    const grad = ctx.createRadialGradient(p.x - 6, p.y - 7, 2, p.x, p.y, body.radius);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, body.color);
    grad.addColorStop(1, shade(body.color, -30));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, body.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // A stripe so spin reads.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, body.radius - 6, 0.6 + time * 0.4, 2.2 + time * 0.4);
    ctx.stroke();
  }

  function drawBalloon(world, body, particles, time) {
    const p = particles[body.particles[0]];
    const grad = ctx.createRadialGradient(p.x - 6, p.y - 8, 2, p.x, p.y, body.radius);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.3, body.color);
    grad.addColorStop(1, shade(body.color, -30));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, body.radius * 0.9, body.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Knot and a wavy string.
    ctx.fillStyle = shade(body.color, -30);
    ctx.beginPath();
    ctx.moveTo(p.x - 5, p.y + body.radius - 2);
    ctx.lineTo(p.x + 5, p.y + body.radius - 2);
    ctx.lineTo(p.x, p.y + body.radius + 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + body.radius + 5);
    const sway = Math.sin(time * 2 + p.x) * 6;
    ctx.quadraticCurveTo(p.x + sway, p.y + body.radius + 18, p.x - sway * 0.5, p.y + body.radius + 30);
    ctx.stroke();
  }

  function drawBomb(world, body, particles, time) {
    const p = particles[body.particles[0]];
    ctx.fillStyle = MATERIALS.bomb.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a4f58';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Fuse with a spark that hurries as the fuse runs out.
    const urgent = body.fuse < 0.6;
    ctx.strokeStyle = '#c9a35c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 13);
    ctx.quadraticCurveTo(p.x + 6, p.y - 22, p.x + 2, p.y - 26);
    ctx.stroke();
    const sparkR = urgent ? 5 + Math.sin(time * 30) * 2 : 3.5;
    ctx.fillStyle = urgent ? '#ff5a2e' : '#ffd94d';
    ctx.beginPath();
    ctx.arc(p.x + 2, p.y - 27, sparkR, 0, Math.PI * 2);
    ctx.fill();
    // Blinking warning when it is about to go.
    if (urgent && Math.sin(time * 14) > 0) {
      ctx.fillStyle = '#ff3b2e';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', p.x, p.y + 5);
    }
  }

  function drawOrb(world, body, particles, time) {
    const p = particles[body.particles[0]];
    const grad = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, body.radius);
    grad.addColorStop(0, '#fff6c9');
    grad.addColorStop(0.4, '#f5c542');
    grad.addColorStop(1, '#c8932a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, body.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a67c1a';
    ctx.lineWidth = 2;
    ctx.stroke();
    const tw = 0.6 + 0.4 * Math.sin(time * 5);
    ctx.fillStyle = `rgba(255, 255, 255, ${tw})`;
    ctx.beginPath();
    ctx.arc(p.x - 5, p.y - 6, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBody(world, body, time) {
    const particles = world.physics.particles;
    const constraints = world.physics.constraints;
    if (body.kind === 'beam') drawBeam(world, body, particles, constraints);
    else if (body.kind === 'rope') drawRope(world, body, particles);
    else if (body.kind === 'crate') drawCrate(world, body, particles);
    else if (body.kind === 'ball') drawBall(world, body, particles, time);
    else if (body.kind === 'balloon') drawBalloon(world, body, particles, time);
    else if (body.kind === 'bomb') drawBomb(world, body, particles, time);
    else if (body.kind === 'orb') drawOrb(world, body, particles, time);
  }

  function drawSparks(world) {
    for (const s of world.physics.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloats(world) {
    ctx.textAlign = 'center';
    for (const f of world.floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - (1.4 - f.life) * 30);
    }
    ctx.globalAlpha = 1;
  }

  function drawGhost(world) {
    const g = world.pendingBeam;
    if (!g) return;
    const len = Math.hypot(g.x2 - g.x1, g.y2 - g.y1);
    const ok = len >= 40 && len <= 240;
    ctx.strokeStyle = ok ? 'rgba(46, 160, 80, 0.9)' : 'rgba(220, 60, 40, 0.9)';
    ctx.lineWidth = g.tool === 'rope' ? 4 : 12;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(g.x1, g.y1);
    ctx.lineTo(g.x2, g.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = ok ? '#2ea050' : '#dc3c28';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(len)} px`, (g.x1 + g.x2) / 2, (g.y1 + g.y2) / 2 - 14);
  }

  function drawGrab(world) {
    if (!world.grab) return;
    const p = world.physics.particles[world.grab.index];
    if (!p || p.dead) return;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(world.grab.x, world.grab.y);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(world.grab.x, world.grab.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e86e4';
    ctx.beginPath();
    ctx.arc(world.grab.x, world.grab.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function banner(title, sub, color) {
    ctx.fillStyle = 'rgba(20, 28, 38, 0.72)';
    const w = 620;
    const h = sub ? 118 : 88;
    roundRect(ctx, (VIEW.width - w) / 2, 150, w, h, 16);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW.width / 2, 150 + 48);
    if (sub) {
      ctx.fillStyle = '#e8eef4';
      ctx.font = '17px sans-serif';
      ctx.fillText(sub, VIEW.width / 2, 150 + 82);
    }
  }

  function drawOverlay(world, screen, best) {
    const ch = world.challenge;
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(20, 28, 38, 0.45)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 64px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TUMBLEWORKS', VIEW.width / 2, 210);
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('A physics sandbox — build it, break it, rebuild it', VIEW.width / 2, 252);
      ctx.fillStyle = '#e8eef4';
      ctx.font = '18px sans-serif';
      ctx.fillText('Drag with Wood, Steel or Rope to build · Grab parts with the hand · Bombs go boom', VIEW.width / 2, 300);
      ctx.fillText('Three challenges: Bridge the Gap · Tower High · Guard the Orb', VIEW.width / 2, 328);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('Click or press Space to play', VIEW.width / 2, 392);
      if (best > 0) {
        ctx.fillStyle = '#ffd94d';
        ctx.font = '18px sans-serif';
        ctx.fillText(`Best score: ${best}`, VIEW.width / 2, 424);
      }
    } else if (screen === SCREEN_PAUSED) {
      banner('Paused', 'Press P or click Resume to keep building', '#e8eef4');
    } else if (ch.status === 'won') {
      banner(`${'★'.repeat(ch.stars)} ${ch.message}`, `Score ${world.score} · press R for a fresh scene`, '#ffd94d');
    } else if (ch.status === 'lost') {
      banner(ch.message, 'Press R to try again', '#ff8a5c');
    }
  }

  function draw(world, screen, best) {
    const time = world.time;
    ctx.save();
    if (world.shake > 0) {
      // Deterministic shake, driven by world time rather than Math.random.
      ctx.translate(Math.sin(time * 47.3) * world.shake * 0.5, Math.cos(time * 39.7) * world.shake * 0.5);
    }
    drawSky(time);
    drawGround();
    for (const body of world.bodies) drawBody(world, body, time);
    drawSparks(world);
    drawGhost(world);
    drawGrab(world);
    drawFloats(world);
    drawOverlay(world, screen, best);
    ctx.restore();
  }

  return { draw };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Darken a #rrggbb colour by `amount` (negative lightens it the other way). */
function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}
