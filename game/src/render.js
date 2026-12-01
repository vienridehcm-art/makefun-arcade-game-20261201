// Everything the player sees: the neon arena, the ships and shapes, the particles and
// the HUD — score at the top centre, lives in the top-left corner, wave at the top
// right — plus the title, pause and game-over screens. The canvas is scaled to fit
// the window while the logical field stays 1280x720.

import { FIELD, FONT, FONT_MONO, PALETTE, PLAYER } from './config.js';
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
} from './entities.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const ENEMY_COLOURS = {
  [KIND_DRIFTER]: PALETTE.drifter,
  [KIND_DARTER]: PALETTE.darter,
  [KIND_SPINNER]: PALETTE.spinner,
  [KIND_SPLITTER]: PALETTE.splitter,
  [KIND_MINI]: PALETTE.mini,
};

const POWER_COLOURS = {
  [POWER_SPREAD]: PALETTE.powerSpread,
  [POWER_RAPID]: PALETTE.powerRapid,
  [POWER_SHIELD]: PALETTE.powerShield,
  [POWER_LIFE]: PALETTE.powerLife,
};

const POWER_LABELS = {
  [POWER_SPREAD]: 'SPREAD',
  [POWER_RAPID]: 'RAPID',
  [POWER_SHIELD]: 'SHIELD',
  [POWER_LIFE]: 'EXTRA LIFE',
};

function polygon(ctx, x, y, radius, sides, angle) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = angle + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawShip(ctx, x, y, angle, radius, colour, glow) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.shadowColor = colour;
  ctx.shadowBlur = glow;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(radius + 6, 0);
  ctx.lineTo(-radius * 0.8, radius * 0.75);
  ctx.lineTo(-radius * 0.4, 0);
  ctx.lineTo(-radius * 0.8, -radius * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.playerCore;
  ctx.beginPath();
  ctx.arc(radius * 0.25, 0, radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, enemy) {
  const colour = ENEMY_COLOURS[enemy.kind];
  const flash = enemy.flash > 0;
  ctx.save();
  ctx.shadowColor = colour;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = flash ? '#ffffff' : colour;
  ctx.fillStyle = flash ? '#ffffff' : colour;
  ctx.lineWidth = 2.5;
  if (enemy.kind === KIND_DRIFTER || enemy.kind === KIND_MINI) {
    polygon(ctx, enemy.x, enemy.y, enemy.radius, 4, enemy.angle);
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    polygon(ctx, enemy.x, enemy.y, enemy.radius * 0.45, 4, -enemy.angle);
    ctx.fillStyle = '#070512';
    ctx.fill();
  } else if (enemy.kind === KIND_DARTER) {
    // A dart that points where it is going; it flashes white while telegraphing a charge.
    const heading = Math.atan2(enemy.vy, enemy.vx);
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(enemy.radius + 4, 0);
    ctx.lineTo(-enemy.radius, enemy.radius * 0.8);
    ctx.lineTo(-enemy.radius * 0.5, 0);
    ctx.lineTo(-enemy.radius, -enemy.radius * 0.8);
    ctx.closePath();
    ctx.globalAlpha = 0.9;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
  } else if (enemy.kind === KIND_SPINNER) {
    polygon(ctx, enemy.x, enemy.y, enemy.radius, 6, enemy.angle);
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    polygon(ctx, enemy.x, enemy.y, enemy.radius * 0.5, 6, -enemy.angle * 1.5);
    ctx.fillStyle = '#070512';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  } else {
    // Splitter: a square with a cross seam, so its split is readable before it happens.
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.angle * 0.4);
    const r = enemy.radius;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.globalAlpha = 0.25;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.stroke();
  }
  ctx.restore();
  if (enemy.hp > 1) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < enemy.hp; i += 1) {
      ctx.fillRect(enemy.x - enemy.hp * 7 + i * 14, enemy.y - enemy.radius - 14, 10, 3);
    }
  }
}

function drawPowerup(ctx, powerup) {
  const colour = POWER_COLOURS[powerup.kind];
  const bob = Math.sin(powerup.pulse) * 3;
  const blink = powerup.age > 7 ? (Math.sin(powerup.pulse * 3) > 0 ? 1 : 0.35) : 1;
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.translate(powerup.x, powerup.y + bob);
  ctx.shadowColor = colour;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const glyph = powerup.kind === POWER_SPREAD ? 'S' : powerup.kind === POWER_RAPID ? 'R' : powerup.kind === POWER_SHIELD ? 'O' : '+';
  ctx.fillText(glyph, 0, 1);
  ctx.restore();
}

function drawBackground(ctx, state) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Two soft nebula blobs, painted as radial gradients.
  const nebula = (x, y, radius, colour) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, colour);
    g.addColorStop(1, 'rgba(7,5,18,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  };
  nebula(260, 170, 420, 'rgba(27,15,61,0.85)');
  nebula(1050, 560, 460, 'rgba(13,43,69,0.8)');
  // A faint perspective grid, brighter near the bottom.
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= FIELD.width; x += 80) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, FIELD.height);
  }
  for (let y = 0; y <= FIELD.height; y += 80) {
    ctx.moveTo(0, y);
    ctx.lineTo(FIELD.width, y);
  }
  ctx.stroke();
  // Twinkling stars, three depths.
  for (const star of state.stars) {
    const alpha = 0.35 + 0.4 * Math.abs(Math.sin(star.twinkle));
    ctx.globalAlpha = alpha * (0.5 + star.layer * 0.25);
    ctx.fillStyle = '#cdd8ff';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawBullets(ctx, state) {
  ctx.save();
  ctx.shadowColor = PALETTE.bullet;
  ctx.shadowBlur = 10;
  ctx.fillStyle = PALETTE.bullet;
  for (const bullet of state.bullets) {
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowColor = PALETTE.enemyBullet;
  ctx.fillStyle = PALETTE.enemyBullet;
  for (const bullet of state.enemyBullets) {
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, state) {
  ctx.save();
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.restore();
}

function drawPlayer(ctx, state) {
  const player = state.player;
  if (player.invulnerable > 0 && Math.floor(state.time * 14) % 2 === 0) return;
  if (player.shield > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(90,169,255,0.8)';
    ctx.lineWidth = 2;
    ctx.shadowColor = PALETTE.powerShield;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  drawShip(ctx, player.x, player.y, player.angle, player.radius, PALETTE.player, 18);
}

function drawLives(ctx, state) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText('LIVES', 24, 18);
  for (let i = 0; i < state.lives; i += 1) {
    drawShip(ctx, 40 + i * 34, 52, -Math.PI / 2, 11, i === 0 && state.lives === 1 ? PALETTE.danger : PALETTE.player, 8);
  }
  if (state.player.shield > 0) {
    ctx.fillStyle = PALETTE.powerShield;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`SHIELD ${Math.ceil(state.player.shield)}s`, 24, 74);
  }
  ctx.restore();
}

function drawHud(ctx, state) {
  // Score, top centre, always visible while playing.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText('SCORE', FIELD.width / 2, 14);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 34px ${FONT_MONO}`;
  ctx.shadowColor = 'rgba(55,245,211,0.55)';
  ctx.shadowBlur = 12;
  ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 32);
  ctx.shadowBlur = 0;
  if (state.combo >= 2) {
    const mult = Math.min(state.combo, 8);
    ctx.fillStyle = mult >= 5 ? PALETTE.gold : PALETTE.player;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(`COMBO x${mult}`, FIELD.width / 2, 72);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillRect(FIELD.width / 2 - 40, 94, 80 * (state.comboTimer / 2.5), 3);
  }
  // Wave, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText('WAVE', FIELD.width - 24, 18);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 34px ${FONT_MONO}`;
  ctx.fillText(String(state.wave), FIELD.width - 24, 32);
  const remaining = state.enemies.length + state.toSpawn;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(remaining === 1 ? '1 HOSTILE LEFT' : `${remaining} HOSTILES LEFT`, FIELD.width - 24, 72);
  ctx.restore();
  drawLives(ctx, state);
  // Active weapon timers, bottom left.
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.font = `600 14px ${FONT}`;
  let line = 0;
  for (const [kind, seconds] of [[POWER_SPREAD, state.player.spread], [POWER_RAPID, state.player.rapid]]) {
    if (seconds > 0) {
      ctx.fillStyle = POWER_COLOURS[kind];
      ctx.fillText(`${POWER_LABELS[kind]} ${Math.ceil(seconds)}s`, 24, FIELD.height - 20 - line * 22);
      line += 1;
    }
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('P pause · M mute', FIELD.width - 24, FIELD.height - 20);
  ctx.restore();
  // Wave banner, centre.
  if (state.waveBanner > 0) {
    const alpha = Math.min(1, state.waveBanner / 0.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 64px ${FONT}`;
    ctx.shadowColor = 'rgba(55,245,211,0.7)';
    ctx.shadowBlur = 24;
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width / 2, FIELD.height / 2 - 60);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(state.wave === 1 ? 'Clear the drifters — good hunting' : 'Hostiles incoming', FIELD.width / 2, FIELD.height / 2 - 8);
    ctx.restore();
  }
}

function panel(ctx, x, y, width, height) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,5,18,0.72)';
  ctx.strokeStyle = 'rgba(55,245,211,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 14);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTitle(ctx, state, best) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 26px ${FONT}`;
  ctx.shadowColor = 'rgba(255,228,94,0.6)';
  ctx.shadowBlur = 16;
  ctx.fillText('★ NEON NOVA DRIFT ★', FIELD.width / 2, 128);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 84px ${FONT}`;
  ctx.shadowColor = 'rgba(55,245,211,0.8)';
  ctx.shadowBlur = 30;
  ctx.fillText('NEON NOVA', FIELD.width / 2, 205);
  ctx.fillText('DRIFT', FIELD.width / 2, 290);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText('One ship. Endless geometry. How long can you drift?', FIELD.width / 2, 360);
  panel(ctx, FIELD.width / 2 - 330, 396, 660, 128);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 17px ${FONT}`;
  ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      HOLD CLICK / SPACE — fire', FIELD.width / 2, 428);
  ctx.fillText('Chain kills for COMBO x8 · Grab S / R / shield drops · P pauses · M mutes', FIELD.width / 2, 460);
  ctx.fillText('Darters telegraph their charge — watch the flash. Splitters split in two.', FIELD.width / 2, 492);
  const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.player;
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', FIELD.width / 2, 580);
  ctx.globalAlpha = 1;
  if (best > 0) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.fillText(`BEST  ${String(best).padStart(6, '0')}`, FIELD.width / 2, 628);
  }
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,5,18,0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 64px ${FONT}`;
  ctx.shadowColor = 'rgba(55,245,211,0.7)';
  ctx.shadowBlur = 24;
  ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 30);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText('Press P or Space to keep drifting', FIELD.width / 2, FIELD.height / 2 + 30);
  ctx.restore();
}

function drawOver(ctx, state, best) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,5,18,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = `800 72px ${FONT}`;
  ctx.shadowColor = 'rgba(255,77,109,0.7)';
  ctx.shadowBlur = 26;
  ctx.fillText('GAME OVER', FIELD.width / 2, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText('FINAL SCORE', FIELD.width / 2, 268);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 72px ${FONT_MONO}`;
  ctx.shadowColor = 'rgba(255,228,94,0.55)';
  ctx.shadowBlur = 20;
  ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 330);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText(`WAVE ${state.wave}  ·  ${state.kills} KILLS  ·  BEST COMBO x${Math.min(state.comboBest, 8)}`, FIELD.width / 2, 400);
  ctx.fillStyle = state.score >= best && state.score > 0 ? PALETTE.gold : PALETTE.muted;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(state.score >= best && state.score > 0 ? '★ NEW BEST SCORE ★' : `BEST  ${String(best).padStart(6, '0')}`, FIELD.width / 2, 448);
  const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.player;
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText('PRESS SPACE OR CLICK TO FLY AGAIN', FIELD.width / 2, 520);
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    scale = Math.min(width / FIELD.width, height / FIELD.height) * dpr;
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  return {
    toLogical(clientX, clientY) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      return {
        x: ((clientX * dpr) - offsetX) / scale,
        y: ((clientY * dpr) - offsetY) / scale,
      };
    },
    draw(state, screen, best) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
      const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
      ctx.setTransform(scale, 0, 0, scale, offsetX + shakeX * scale, offsetY + shakeY * scale);
      drawBackground(ctx, state);
      for (const powerup of state.powerups) drawPowerup(ctx, powerup);
      for (const enemy of state.enemies) drawEnemy(ctx, enemy);
      drawBullets(ctx, state);
      drawParticles(ctx, state);
      if (screen !== SCREEN_TITLE) drawPlayer(ctx, state);
      if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
      else if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(ctx, state);
      if (screen === SCREEN_PAUSED) drawPaused(ctx);
      if (screen === SCREEN_OVER) drawOver(ctx, state, best);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
  };
}
