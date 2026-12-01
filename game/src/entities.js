// The things that fly around the arena: enemies, bullets, particles and power-ups.
// Each factory returns a plain object; behaviour lives in the update functions here,
// so world.js only has to call them and resolve what they hit.

import { BULLET, ENEMY, FIELD, PLAYER, POWERUP } from './config.js';
import { pick, range } from './random.js';

export const KIND_DRIFTER = 'drifter';
export const KIND_DARTER = 'darter';
export const KIND_SPINNER = 'spinner';
export const KIND_SPLITTER = 'splitter';
export const KIND_MINI = 'mini';

export const POWER_SPREAD = 'spread';
export const POWER_RAPID = 'rapid';
export const POWER_SHIELD = 'shield';
export const POWER_LIFE = 'life';

const SPAWN_MARGIN = 40;

/** A point on a random edge, at least `clearOf` away from `point`. */
export function edgeSpawn(random, point, clearOf) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const side = Math.floor(random() * 4);
    let x;
    let y;
    if (side === 0) {
      x = range(random, SPAWN_MARGIN, FIELD.width - SPAWN_MARGIN);
      y = SPAWN_MARGIN;
    } else if (side === 1) {
      x = range(random, SPAWN_MARGIN, FIELD.width - SPAWN_MARGIN);
      y = FIELD.height - SPAWN_MARGIN;
    } else if (side === 2) {
      x = SPAWN_MARGIN;
      y = range(random, SPAWN_MARGIN, FIELD.height - SPAWN_MARGIN);
    } else {
      x = FIELD.width - SPAWN_MARGIN;
      y = range(random, SPAWN_MARGIN, FIELD.height - SPAWN_MARGIN);
    }
    if (Math.hypot(x - point.x, y - point.y) >= clearOf) return { x, y };
  }
  return { x: FIELD.width / 2, y: SPAWN_MARGIN };
}

export function spawnEnemy(random, kind, wave, player) {
  const def = ENEMY[kind];
  const at = edgeSpawn(random, player, 260);
  const speedScale = 1 + (wave - 1) * 0.06;
  return {
    kind,
    x: at.x,
    y: at.y,
    vx: 0,
    vy: 0,
    radius: def.radius,
    hp: def.hp,
    speed: def.speed * speedScale,
    score: def.score,
    angle: random() * Math.PI * 2,
    spin: range(random, -2.4, 2.4),
    // Darter state machine: wander -> telegraph (flash) -> charge -> recover.
    mode: 'wander',
    modeTimer: range(random, 0.6, 1.6),
    shootTimer: range(random, 1.2, ENEMY.spinner.shootInterval),
    flash: 0,
    born: 0,
  };
}

export function spawnMini(random, x, y, wave) {
  const def = ENEMY.mini;
  return {
    kind: KIND_MINI,
    x: x + range(random, -14, 14),
    y: y + range(random, -14, 14),
    vx: range(random, -140, 140),
    vy: range(random, -140, 140),
    radius: def.radius,
    hp: def.hp,
    speed: def.speed * (1 + (wave - 1) * 0.05),
    score: def.score,
    angle: random() * Math.PI * 2,
    spin: range(random, -4, 4),
    mode: 'wander',
    modeTimer: 0,
    shootTimer: 0,
    flash: 0,
    born: 0,
  };
}

/** Steer one enemy for a step; returns a bullet to fire, or null. */
export function updateEnemy(enemy, dt, player, wave) {
  enemy.born += dt;
  enemy.angle += enemy.spin * dt;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  if (enemy.kind === KIND_DARTER) {
    enemy.modeTimer -= dt;
    if (enemy.mode === 'wander') {
      enemy.vx += (nx * enemy.speed - enemy.vx) * Math.min(1, dt * 2);
      enemy.vy += (ny * enemy.speed - enemy.vy) * Math.min(1, dt * 2);
      if (enemy.modeTimer <= 0) {
        enemy.mode = 'telegraph';
        enemy.modeTimer = 0.45;
      }
    } else if (enemy.mode === 'telegraph') {
      enemy.flash = 0.45 - enemy.modeTimer;
      enemy.vx *= Math.max(0, 1 - dt * 6);
      enemy.vy *= Math.max(0, 1 - dt * 6);
      if (enemy.modeTimer <= 0) {
        enemy.mode = 'charge';
        enemy.modeTimer = 0.65;
        enemy.vx = nx * ENEMY.darter.chargeSpeed;
        enemy.vy = ny * ENEMY.darter.chargeSpeed;
      }
    } else if (enemy.mode === 'charge') {
      if (enemy.modeTimer <= 0) {
        enemy.mode = 'recover';
        enemy.modeTimer = 0.9;
      }
    } else {
      enemy.vx *= Math.max(0, 1 - dt * 3);
      enemy.vy *= Math.max(0, 1 - dt * 3);
      if (enemy.modeTimer <= 0) {
        enemy.mode = 'wander';
        enemy.modeTimer = range(Math.random, 0.8, 1.8);
      }
    }
  } else if (enemy.kind === KIND_SPINNER) {
    // Keep a standoff ring around the player and strafe around it.
    const want = 260;
    const radial = (dist - want) / want;
    const tx = nx * radial * enemy.speed + -ny * enemy.speed * 0.7;
    const ty = ny * radial * enemy.speed + nx * enemy.speed * 0.7;
    enemy.vx += (tx - enemy.vx) * Math.min(1, dt * 2.5);
    enemy.vy += (ty - enemy.vy) * Math.min(1, dt * 2.5);
    enemy.shootTimer -= dt;
    if (enemy.shootTimer <= 0 && dist < 560 && enemy.born > 0.6) {
      enemy.shootTimer = ENEMY.spinner.shootInterval * (1 - Math.min(0.3, (wave - 1) * 0.03));
      return spawnEnemyBullet(enemy, nx, ny);
    }
  } else {
    // Drifters, splitters and minis home in on the player, gently.
    enemy.vx += (nx * enemy.speed - enemy.vx) * Math.min(1, dt * 2);
    enemy.vy += (ny * enemy.speed - enemy.vy) * Math.min(1, dt * 2);
  }

  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  // The arena walls bounce enemies back in; nothing leaves the field.
  if (enemy.x < enemy.radius) {
    enemy.x = enemy.radius;
    enemy.vx = Math.abs(enemy.vx);
  } else if (enemy.x > FIELD.width - enemy.radius) {
    enemy.x = FIELD.width - enemy.radius;
    enemy.vx = -Math.abs(enemy.vx);
  }
  if (enemy.y < enemy.radius) {
    enemy.y = enemy.radius;
    enemy.vy = Math.abs(enemy.vy);
  } else if (enemy.y > FIELD.height - enemy.radius) {
    enemy.y = FIELD.height - enemy.radius;
    enemy.vy = -Math.abs(enemy.vy);
  }
  return null;
}

export function spawnEnemyBullet(enemy, nx, ny) {
  return {
    x: enemy.x + nx * (enemy.radius + 6),
    y: enemy.y + ny * (enemy.radius + 6),
    vx: nx * ENEMY.spinner.bulletSpeed,
    vy: ny * ENEMY.spinner.bulletSpeed,
    radius: BULLET.enemyRadius,
    life: 4,
  };
}

export function spawnPlayerBullet(player, aim, spread) {
  const baseAngle = Math.atan2(aim.y - player.y, aim.x - player.x);
  const offsets = spread ? [-0.16, 0, 0.16] : [0];
  return offsets.map((offset) => {
    const angle = baseAngle + offset;
    return {
      x: player.x + Math.cos(angle) * (PLAYER.radius + 6),
      y: player.y + Math.sin(angle) * (PLAYER.radius + 6),
      vx: Math.cos(angle) * PLAYER.bulletSpeed,
      vy: Math.sin(angle) * PLAYER.bulletSpeed,
      radius: BULLET.radius,
      life: BULLET.lifeSeconds,
    };
  });
}

export function spawnPowerup(random, x, y) {
  const roll = random();
  const kind = roll < POWERUP.lifeChance ? POWER_LIFE : pick(random, [POWER_SPREAD, POWER_RAPID, POWER_SHIELD]);
  return {
    kind,
    x: Math.max(30, Math.min(FIELD.width - 30, x)),
    y: Math.max(30, Math.min(FIELD.height - 30, y)),
    vx: range(random, -24, 24),
    vy: range(random, -24, 24),
    age: 0,
    pulse: random() * Math.PI * 2,
  };
}

/** A burst of glowing shards for an explosion, plus a few slow sparks. */
export function spawnExplosion(particles, x, y, colour, count, power = 1) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const speed = (60 + Math.random() * 260) * power;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + Math.random() * 0.45,
      maxLife: 0.8,
      size: 2 + Math.random() * 3.5,
      colour,
      drag: 2.2,
    });
  }
}

export function spawnThrust(particles, x, y, angle) {
  particles.push({
    x: x - Math.cos(angle) * 18,
    y: y - Math.sin(angle) * 18,
    vx: -Math.cos(angle) * 90 + (Math.random() - 0.5) * 40,
    vy: -Math.sin(angle) * 90 + (Math.random() - 0.5) * 40,
    life: 0.28,
    maxLife: 0.28,
    size: 2.5,
    colour: '#37f5d3',
    drag: 1,
  });
}
