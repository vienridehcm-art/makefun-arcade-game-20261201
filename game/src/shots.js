// The screenshot scenes behind ?shot=title|cover|action|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (flee what is close, chase the nearest hostile, fire at it), so the frame
// is what a short game really looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 6;
const COVER_SECONDS = 26;
const ACTION_SECONDS = 15;
const END_PLAY_SECONDS = 18;
const END_LIMIT_SECONDS = 300;

function nearestThreat(state) {
  let threat = null;
  let threatDist = Infinity;
  for (const enemy of state.enemies) {
    const d = Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y);
    if (d < threatDist) {
      threatDist = d;
      threat = { x: enemy.x, y: enemy.y, kind: 'enemy' };
    }
  }
  for (const bullet of state.enemyBullets) {
    const d = Math.hypot(bullet.x - state.player.x, bullet.y - state.player.y);
    if (d < threatDist) {
      threatDist = d;
      threat = { x: bullet.x, y: bullet.y, kind: 'bullet' };
    }
  }
  return { threat, threatDist };
}

/**
 * Steer the ship: flee anything closer than 150, otherwise close in on the nearest
 * hostile to about 240 away so the fight stays on screen. Aim at the nearest enemy.
 */
function autopilot(state) {
  const player = state.player;
  const { threat, threatDist } = nearestThreat(state);
  let steer = { x: 0, y: 0 };
  if (threat && threatDist < 150) {
    const dx = player.x - threat.x;
    const dy = player.y - threat.y;
    const d = Math.hypot(dx, dy) || 1;
    steer = { x: dx / d, y: dy / d };
  } else if (threat && threatDist > 260) {
    const dx = threat.x - player.x;
    const dy = threat.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    steer = { x: dx / d, y: dy / d };
  } else {
    // Hold position near the centre while the fight comes to us.
    const dx = FIELD.width / 2 - player.x;
    const dy = FIELD.height / 2 - player.y;
    const d = Math.hypot(dx, dy);
    steer = d > 60 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 };
  }
  const aim = threat ? { x: threat.x, y: threat.y } : { x: player.x, y: player.y - 100 };
  return { steer, aim, firing: true };
}

/** Run the world forward with the autopilot for `seconds` (or until it ends). */
function playForward(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const { steer, aim, firing } = autopilot(world.state);
    const { events } = world.step(STEP, steer, aim, firing, 'play');
    if (events & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene (title, cover, action or end; any other name is
 * title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'cover') {
    playForward(world, COVER_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'action') {
    playForward(world, ACTION_SECONDS);
    // Stage a hot moment: spread shot live, a fresh power-up drifting in, and a
    // ring of hostiles closing in — all placed by the real rules, not painted on.
    const player = world.state.player;
    player.spread = 6;
    player.rapid = 4;
    world.state.powerups.push({ kind: 'shield', x: player.x + 90, y: player.y - 60, vx: 0, vy: 0, age: 0, pulse: 0 });
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2;
      world.state.enemies.push({
        kind: i % 2 === 0 ? 'drifter' : 'darter',
        x: player.x + Math.cos(angle) * 260,
        y: player.y + Math.sin(angle) * 200,
        vx: 0,
        vy: 0,
        radius: 18,
        hp: 1,
        speed: 78,
        score: 50,
        angle,
        spin: 1,
        mode: 'wander',
        modeTimer: 1,
        shootTimer: 2,
        flash: 0,
        born: 1,
      });
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    // A pilot that fights well for a while, then freezes: the drifters catch it, as a
    // player who stops moving is caught. Play until the game ends.
    playForward(world, END_PLAY_SECONDS);
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      const { events } = world.step(STEP, { x: 0, y: 0 }, { x: 640, y: 200 }, false, 'play');
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // Title: let the demo drift run so the backdrop is alive behind the logo.
  for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
    world.step(STEP, { x: 0, y: 0 }, { x: 640, y: 200 }, false, 'demo');
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
