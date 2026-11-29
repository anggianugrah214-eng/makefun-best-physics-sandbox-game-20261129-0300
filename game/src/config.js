// Tumbleworks: the numbers every other module agrees on.
// One canvas, one world: 1280 by 720 pixels, the ground at y 640 with a pit
// in the middle (x 600..680) that the bridge challenge has to span.
export const VIEW = { width: 1280, height: 720 };
export const GROUND_Y = 640;
export const PIT = { left: 600, right: 680, floor: 700 };
export const STEP = 1 / 60;
export const GRAVITY = 1400;
export const MAX_PARTS = 400;

// Tools the player picks from the toolbar, in toolbar order.
export const TOOLS = {
  grab: 'grab',
  wood: 'wood',
  steel: 'steel',
  rope: 'rope',
  ball: 'ball',
  crate: 'crate',
  balloon: 'balloon',
  bomb: 'bomb',
  erase: 'erase',
};

// What each buildable material is: how heavy, how far it stretches before it
// snaps, how bouncy it is, and what it looks like.
export const MATERIALS = {
  wood: { density: 1.0, breakStrain: 0.14, restitution: 0.15, color: '#b07a3e', dark: '#8a5c28', label: 'Wood beam' },
  steel: { density: 2.4, breakStrain: 0.05, restitution: 0.1, color: '#9aa7b5', dark: '#6e7d8d', label: 'Steel beam' },
  rope: { density: 0.4, breakStrain: 0.3, restitution: 0.0, color: '#d8c08a', dark: '#a98f56', label: 'Rope' },
  ball: { density: 0.9, breakStrain: Infinity, restitution: 0.72, color: '#e4572e', dark: '#b23a18', label: 'Bouncy ball' },
  crate: { density: 1.1, breakStrain: Infinity, restitution: 0.1, color: '#c98f4a', dark: '#96682f', label: 'Crate' }, // solid: crates never break, only beams snap
  balloon: { density: 0.15, breakStrain: Infinity, restitution: 0.4, color: '#e85d75', dark: '#b23a52', label: 'Balloon' },
  bomb: { density: 1.6, breakStrain: Infinity, restitution: 0.2, color: '#2b2f36', dark: '#17191d', label: 'Bomb' },
};

export const BALL_RADIUS = 18;
export const CRATE_SIZE = 48;
export const BALLOON_RADIUS = 20;
export const BEAM_MIN = 40;
export const BEAM_MAX = 240;
export const ROPE_SEGMENT = 18;
export const BOMB_FUSE = 1.5;
export const BOMB_RADIUS = 170;
export const BOMB_POWER = 2600;

// The three challenges: what to build, and what counts as a win.
export const CHALLENGES = {
  free: {
    id: 'free',
    name: 'Free Play',
    hint: 'Build anything. Beams snap when they strain — watch them glow red first.',
  },
  bridge: {
    id: 'bridge',
    name: 'Bridge the Gap',
    hint: 'Span the pit with beams so a ball can roll from the left cliff to the right. Hold it for 3 s.',
    holdSeconds: 3,
  },
  tower: {
    id: 'tower',
    name: 'Tower High',
    hint: 'Stack crates and beams as high as you can. Reach 110 px above the ground and hold it for 3 s. Brace it — a bare column topples.',
    targetHeight: 110,
    holdSeconds: 3,
  },
  orb: {
    id: 'orb',
    name: 'Guard the Orb',
    hint: 'Shelter the golden orb on its pedestal. Bombs rain for 20 s — keep the orb safe.',
    duration: 20,
    bombEvery: 4,
  },
};

export const BEST_KEY = 'tumbleworks-best';
