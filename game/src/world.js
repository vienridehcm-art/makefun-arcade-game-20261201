// The game state and its rules: waves, movement, shooting, collisions, combos,
// power-ups and game over. The renderer only paints `state`; this module decides
// everything that happens in it.

import {
  COMBO,
  ENEMY,
  FIELD,
  LIVES_START,
  PLAYER,
  POOLS,
  POWERUP,
  STEP,
  WAVE,
} from './config.js';
import { pick, range } from './random.js';
import {
  KIND_DARTER,
  KIND_DRIFTER,
  KIND_MINI,
  KIND_SPLITTER,
  KIND_SPINNER,
  POWER_LIFE,
  POWER_RAPID,
  POWER_SHIELD,
  POWER_SPREAD,
  spawnEnemy,
  spawnEnemyBullet,
  spawnExplosion,
  spawnMini,
  spawnPlayerBullet,
  spawnPowerup,
  spawnThrust,
  updateEnemy,
} from './entities.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE_CLEAR = 4;
export const EVENT_WAVE_START = 8;

const WAVE_MIX = [
  [KIND_DRIFTER],
  [KIND_DRIFTER, KIND_DARTER],
  [KIND_DRIFTER, KIND_DARTER, KIND_SPINNER],
  [KIND_DRIFTER, KIND_DARTER, KIND_SPINNER, KIND_SPLITTER],
];

/** Which kinds a wave may field; the mix widens one kind a wave, up to wave 4. */
function waveKinds(wave) {
  return WAVE_MIX[Math.min(wave - 1, WAVE_MIX.length - 1)];
}

function waveCount(wave) {
  return WAVE.baseCount + WAVE.perWave * wave;
}

function freshPlayer() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER.radius,
    invulnerable: 0,
    fireTimer: 0,
    thrusting: false,
    spread: 0,
    rapid: 0,
    shield: 0,
  };
}

export function createWorld(random) {
  const state = {
    player: freshPlayer(),
    enemies: [],
    bullets: [],
    enemyBullets: [],
    particles: [],
    powerups: [],
    stars: [],
    score: 0,
    lives: LIVES_START,
    wave: 0,
    combo: 0,
    comboTimer: 0,
    comboBest: 0,
    kills: 0,
    toSpawn: 0,
    spawnTimer: 0,
    breather: 0,
    waveBanner: 0,
    shake: 0,
    time: 0,
    over: false,
  };

  // Three layers of background stars, seeded so the title screen is stable.
  for (let i = 0; i < POOLS.stars; i += 1) {
    state.stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      layer: i % 3,
      size: 1 + (i % 3) * 0.7,
      twinkle: random() * Math.PI * 2,
    });
  }

  function startWave(wave) {
    state.wave = wave;
    state.toSpawn = waveCount(wave);
    state.spawnTimer = 0.6;
    state.waveBanner = 2.2;
  }

  function reset() {
    state.player = freshPlayer();
    state.enemies.length = 0;
    state.bullets.length = 0;
    state.enemyBullets.length = 0;
    state.particles.length = 0;
    state.powerups.length = 0;
    state.score = 0;
    state.lives = LIVES_START;
    state.wave = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.comboBest = 0;
    state.kills = 0;
    state.toSpawn = 0;
    state.spawnTimer = 0;
    state.breather = 0;
    state.waveBanner = 0;
    state.shake = 0;
    state.time = 0;
    state.over = false;
    startWave(1);
  }

  function spawnOne() {
    const kinds = waveKinds(state.wave);
    // Drifters stay the bulk; the newer kinds join in small numbers.
    const kind = state.wave === 1 ? KIND_DRIFTER : pick(random, [...kinds, KIND_DRIFTER, KIND_DRIFTER]);
    state.enemies.push(spawnEnemy(random, kind, state.wave, state.player));
  }

  function awardKill(enemy) {
    state.kills += 1;
    state.combo += 1;
    state.comboTimer = COMBO.windowSeconds;
    if (state.combo > state.comboBest) state.comboBest = state.combo;
    const multiplier = Math.min(state.combo, COMBO.maxMultiplier);
    state.score += enemy.score * multiplier;
    spawnExplosion(state.particles, enemy.x, enemy.y, enemyColour(enemy.kind), 16, 1);
    if (enemy.kind === KIND_SPLITTER) {
      state.enemies.push(spawnMini(random, enemy.x, enemy.y, state.wave));
      state.enemies.push(spawnMini(random, enemy.x, enemy.y, state.wave));
    }
    if (random() < POWERUP.dropChance) {
      state.powerups.push(spawnPowerup(random, enemy.x, enemy.y));
    }
  }

  function enemyColour(kind) {
    if (kind === KIND_DRIFTER || kind === KIND_MINI) return '#ff5df2';
    if (kind === KIND_DARTER) return '#ff9f1c';
    if (kind === KIND_SPINNER) return '#b388ff';
    return '#7CFC66';
  }

  function hurtPlayer() {
    const player = state.player;
    if (player.invulnerable > 0 || state.over) return 0;
    if (player.shield > 0) {
      player.shield = 0;
      player.invulnerable = 1.2;
      state.shake = 10;
      spawnExplosion(state.particles, player.x, player.y, '#5aa9ff', 18, 0.8);
      return EVENT_HIT;
    }
    state.lives -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    player.invulnerable = PLAYER.invulnerableAfterHit;
    player.spread = 0;
    player.rapid = 0;
    state.shake = 16;
    spawnExplosion(state.particles, player.x, player.y, '#37f5d3', 30, 1.4);
    if (state.lives <= 0) {
      state.over = true;
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function applyPowerup(powerup) {
    const player = state.player;
    if (powerup.kind === POWER_SPREAD) player.spread = POWERUP.durationSeconds;
    else if (powerup.kind === POWER_RAPID) player.rapid = POWERUP.durationSeconds;
    else if (powerup.kind === POWER_SHIELD) player.shield = POWERUP.shieldSeconds;
    else if (powerup.kind === POWER_LIFE && state.lives < PLAYER.maxLives) state.lives += 1;
  }

  function stepPlayer(dt, steer, aim, firing) {
    const player = state.player;
    player.vx += steer.x * PLAYER.accel * dt;
    player.vy += steer.y * PLAYER.accel * dt;
    const damp = Math.max(0, 1 - PLAYER.drag * dt);
    player.vx *= damp;
    player.vy *= damp;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > PLAYER.maxSpeed) {
      player.vx = (player.vx / speed) * PLAYER.maxSpeed;
      player.vy = (player.vy / speed) * PLAYER.maxSpeed;
    }
    player.x = Math.max(player.radius, Math.min(FIELD.width - player.radius, player.x + player.vx * dt));
    player.y = Math.max(player.radius, Math.min(FIELD.height - player.radius, player.y + player.vy * dt));
    player.angle = Math.atan2(aim.y - player.y, aim.x - player.x);
    player.thrusting = steer.x !== 0 || steer.y !== 0;
    if (player.thrusting && state.particles.length < POOLS.particles - 4) {
      spawnThrust(state.particles, player.x, player.y, player.angle + Math.PI);
    }
    if (player.invulnerable > 0) player.invulnerable -= dt;
    if (player.spread > 0) player.spread -= dt;
    if (player.rapid > 0) player.rapid -= dt;
    if (player.shield > 0) player.shield -= dt;

    player.fireTimer -= dt;
    if (firing && player.fireTimer <= 0) {
      player.fireTimer = player.rapid > 0 ? PLAYER.rapidFireInterval : PLAYER.fireInterval;
      const shots = spawnPlayerBullet(player, aim, player.spread > 0);
      for (const bullet of shots) {
        if (state.bullets.length < POOLS.bullets) state.bullets.push(bullet);
      }
      return true;
    }
    return false;
  }

  function stepBullets(dt) {
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.bullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < -20 || bullet.x > FIELD.width + 20 || bullet.y < -20 || bullet.y > FIELD.height + 20) {
        state.bullets.splice(i, 1);
      }
    }
    for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.enemyBullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < -20 || bullet.x > FIELD.width + 20 || bullet.y < -20 || bullet.y > FIELD.height + 20) {
        state.enemyBullets.splice(i, 1);
      }
    }
  }

  function stepCollisions() {
    let events = 0;
    const player = state.player;
    // Player bullets vs enemies.
    for (let bi = state.bullets.length - 1; bi >= 0; bi -= 1) {
      const bullet = state.bullets[bi];
      let spent = false;
      for (let ei = state.enemies.length - 1; ei >= 0; ei -= 1) {
        const enemy = state.enemies[ei];
        const rr = bullet.radius + enemy.radius;
        if (Math.abs(bullet.x - enemy.x) < rr && Math.abs(bullet.y - enemy.y) < rr && Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y) < rr) {
          enemy.hp -= 1;
          spent = true;
          if (enemy.hp <= 0) {
            state.enemies.splice(ei, 1);
            awardKill(enemy);
          } else {
            enemy.flash = 0.12;
            spawnExplosion(state.particles, bullet.x, bullet.y, '#ffffff', 4, 0.5);
          }
          break;
        }
      }
      if (spent) state.bullets.splice(bi, 1);
    }
    // Enemies vs the player.
    if (player.invulnerable <= 0 && !state.over) {
      for (let ei = state.enemies.length - 1; ei >= 0; ei -= 1) {
        const enemy = state.enemies[ei];
        const rr = player.radius * 0.85 + enemy.radius * 0.9;
        if (Math.hypot(enemy.x - player.x, enemy.y - player.y) < rr) {
          events |= hurtPlayer();
          // A ramming enemy dies with the player, so one hit cannot chain-kill.
          state.enemies.splice(ei, 1);
          awardKill(enemy);
          break;
        }
      }
    }
    // Enemy bullets vs the player.
    if (player.invulnerable <= 0 && !state.over) {
      for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
        const bullet = state.enemyBullets[i];
        const rr = player.radius * 0.85 + bullet.radius;
        if (Math.hypot(bullet.x - player.x, bullet.y - player.y) < rr) {
          state.enemyBullets.splice(i, 1);
          events |= hurtPlayer();
          break;
        }
      }
    }
    // Power-ups vs the player.
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const powerup = state.powerups[i];
      if (Math.hypot(powerup.x - player.x, powerup.y - player.y) < POWERUP.pickupRadius) {
        applyPowerup(powerup);
        state.powerups.splice(i, 1);
        spawnExplosion(state.particles, powerup.x, powerup.y, '#ffe45e', 10, 0.7);
      }
    }
    return events;
  }

  function stepWaves(dt) {
    let events = 0;
    if (state.toSpawn > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnOne();
        state.toSpawn -= 1;
        const interval = Math.max(WAVE.spawnIntervalMin, WAVE.spawnInterval * Math.pow(WAVE.intervalScale, state.wave - 1));
        state.spawnTimer = interval * range(random, 0.7, 1.3);
      }
    } else if (state.enemies.length === 0 && !state.over) {
      if (state.breather <= 0) {
        state.breather = WAVE.breatherSeconds;
        const bonus = WAVE.clearBonusBase + WAVE.clearBonusPerWave * state.wave;
        state.score += bonus;
        events |= EVENT_WAVE_CLEAR;
      } else {
        state.breather -= dt;
        if (state.breather <= 0) {
          startWave(state.wave + 1);
          events |= EVENT_WAVE_START;
        }
      }
    }
    return events;
  }

  /**
   * Advance the world one fixed step. `mode` is 'play' or 'demo': in demo (the title
   * screen) enemies drift for show, the player is safe and nothing is scored.
   * Returns EVENT_* flags; `fired` reports whether the player shot this step.
   */
  function step(dt, steer, aim, firing, mode = 'play') {
    state.time += dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.waveBanner > 0) state.waveBanner -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
    for (const star of state.stars) star.twinkle += dt * 2;
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.max(0, 1 - p.drag * dt);
      p.vy *= Math.max(0, 1 - p.drag * dt);
    }

    let events = 0;
    let fired = false;
    if (mode === 'demo') {
      // A slow ambient drift for the title screen: a few enemies, no shooting, no score.
      if (state.enemies.length < 6) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          state.spawnTimer = 1.4;
          state.enemies.push(spawnEnemy(random, pick(random, [KIND_DRIFTER, KIND_DARTER, KIND_SPINNER]), 1, state.player));
        }
      }
      for (const enemy of state.enemies) updateEnemy(enemy, dt, state.player, 1);
      return { events: 0, fired: false };
    }

    fired = stepPlayer(dt, steer, aim, firing);
    stepBullets(dt);
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const bullet = updateEnemy(state.enemies[i], dt, state.player, state.wave);
      if (bullet && state.enemyBullets.length < POOLS.enemyBullets) state.enemyBullets.push(bullet);
    }
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const powerup = state.powerups[i];
      powerup.age += dt;
      powerup.pulse += dt * 5;
      powerup.x += powerup.vx * dt;
      powerup.y += powerup.vy * dt;
      if (powerup.x < 24 || powerup.x > FIELD.width - 24) powerup.vx *= -1;
      if (powerup.y < 24 || powerup.y > FIELD.height - 24) powerup.vy *= -1;
      if (powerup.age > POWERUP.expireSeconds) state.powerups.splice(i, 1);
    }
    events |= stepCollisions();
    if (!state.over) events |= stepWaves(dt);
    if (state.over) events |= EVENT_OVER;
    return { events, fired };
  }

  reset();
  return { state, reset, step, startWave, hurtPlayer };
}
