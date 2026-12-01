// NEON NOVA DRIFT — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  accel: 2600,
  maxSpeed: 430,
  drag: 3.2,
  fireInterval: 0.13,
  rapidFireInterval: 0.07,
  bulletSpeed: 820,
  invulnerableAfterHit: 2.0,
  maxLives: 5,
};

export const LIVES_START = 3;

/** Points for each enemy kind, before the combo multiplier is applied. */
export const SCORES = { drifter: 50, darter: 100, spinner: 150, splitter: 100, mini: 25 };

export const ENEMY = {
  drifter: { radius: 18, hp: 1, speed: 78, score: SCORES.drifter },
  darter: { radius: 16, hp: 1, speed: 130, chargeSpeed: 380, score: SCORES.darter },
  spinner: { radius: 22, hp: 2, speed: 64, shootInterval: 2.3, bulletSpeed: 235, score: SCORES.spinner },
  splitter: { radius: 26, hp: 3, speed: 52, score: SCORES.splitter },
  mini: { radius: 11, hp: 1, speed: 150, score: SCORES.mini },
};

/** Wave n fields 5 + 3n enemies; the mix widens as waves climb. */
export const WAVE = {
  baseCount: 5,
  perWave: 3,
  spawnInterval: 0.9,
  spawnIntervalMin: 0.32,
  intervalScale: 0.94,
  clearBonusBase: 100,
  clearBonusPerWave: 50,
  breatherSeconds: 2.5,
};

export const COMBO = { windowSeconds: 2.5, maxMultiplier: 8 };

export const POWERUP = {
  dropChance: 0.12,
  lifeChance: 0.14,
  durationSeconds: 8,
  shieldSeconds: 14,
  pickupRadius: 42,
  expireSeconds: 10,
};

export const BULLET = { radius: 4, lifeSeconds: 1.1, enemyRadius: 6 };

/** How many of each thing can exist at once; pools are allocated once, at boot. */
export const POOLS = { enemies: 48, bullets: 128, enemyBullets: 96, particles: 320, powerups: 8, stars: 110 };

export const PALETTE = {
  backdrop: '#070512',
  nebulaA: '#1b0f3d',
  nebulaB: '#0d2b45',
  grid: '#171233',
  player: '#37f5d3',
  playerCore: '#eafffb',
  bullet: '#ffe45e',
  enemyBullet: '#ff4d6d',
  drifter: '#ff5df2',
  darter: '#ff9f1c',
  spinner: '#b388ff',
  splitter: '#7CFC66',
  mini: '#ff5df2',
  powerSpread: '#ff9f1c',
  powerRapid: '#37f5d3',
  powerShield: '#5aa9ff',
  powerLife: '#ff4d6d',
  text: '#f2f5ff',
  muted: '#8f96b8',
  danger: '#ff4d6d',
  gold: '#ffe45e',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const FONT_MONO = '"Consolas", "SF Mono", ui-monospace, monospace';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-nova-drift.best';
