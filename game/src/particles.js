// Particles: tyre smoke on a drift, dust on the grass, sparks on a scrape, and
// the speed lines that sell velocity at the edge of the screen. All of it is
// drawn, nothing is an asset.

export function makeParticles() {
  return [];
}

export function spawnDriftSmoke(particles, x, y, angle, rng) {
  if (particles.length > 320) return;
  particles.push({
    kind: 'smoke',
    x: x + (rng() - 0.5) * 14,
    y: y + (rng() - 0.5) * 14,
    vx: -Math.cos(angle) * 40 + (rng() - 0.5) * 40,
    vy: -Math.sin(angle) * 40 + (rng() - 0.5) * 40,
    life: 0.7,
    maxLife: 0.7,
    size: 9 + rng() * 8,
  });
}

export function spawnDust(particles, x, y, rng) {
  if (particles.length > 320) return;
  particles.push({
    kind: 'dust',
    x: x + (rng() - 0.5) * 18,
    y: y + (rng() - 0.5) * 18,
    vx: (rng() - 0.5) * 60,
    vy: (rng() - 0.5) * 60,
    life: 0.9,
    maxLife: 0.9,
    size: 6 + rng() * 7,
  });
}

export function spawnSparks(particles, x, y, angle, rng) {
  if (particles.length > 320) return;
  for (let i = 0; i < 6; i += 1) {
    particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(angle + (rng() - 0.5) * 2.4) * (120 + rng() * 160),
      vy: Math.sin(angle + (rng() - 0.5) * 2.4) * (120 + rng() * 160),
      life: 0.35,
      maxLife: 0.35,
      size: 2 + rng() * 2,
    });
  }
}

export function spawnBoostFlame(particles, x, y, angle, rng) {
  if (particles.length > 320) return;
  particles.push({
    kind: 'flame',
    x: x - Math.cos(angle) * 18,
    y: y - Math.sin(angle) * 18,
    vx: -Math.cos(angle) * 90 + (rng() - 0.5) * 30,
    vy: -Math.sin(angle) * 90 + (rng() - 0.5) * 30,
    life: 0.3,
    maxLife: 0.3,
    size: 7 + rng() * 5,
  });
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 1.4 * dt;
    p.vy *= 1 - 1.4 * dt;
    if (p.kind === 'smoke' || p.kind === 'dust') p.size += 26 * dt;
  }
}

export function drawParticles(ctx, particles, camera) {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    const sx = (p.x - camera.x) * camera.scale + camera.ox;
    const sy = (p.y - camera.y) * camera.scale + camera.oy;
    if (p.kind === 'smoke') {
      ctx.globalAlpha = alpha * 0.45;
      ctx.fillStyle = '#e8e2d8';
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * camera.scale, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'dust') {
      ctx.globalAlpha = alpha * 0.5;
      ctx.fillStyle = '#c9a86a';
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * camera.scale, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(sx - p.size / 2, sy - p.size / 2, p.size, p.size);
    } else if (p.kind === 'flame') {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * camera.scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// Speed lines at the screen edges, drawn in screen space, only when the
// player is really moving.
export function drawSpeedLines(ctx, width, height, speed, topSpeed, time) {
  const ratio = Math.max(0, (Math.abs(speed) - topSpeed * 0.55) / (topSpeed * 0.45));
  if (ratio <= 0.05) return;
  ctx.save();
  ctx.globalAlpha = Math.min(0.5, ratio * 0.5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  const lines = 10;
  for (let i = 0; i < lines; i += 1) {
    const edge = i % 4;
    const along = ((time * 900 + i * 173) % 1);
    const len = 26 + ratio * 60;
    ctx.beginPath();
    if (edge === 0) {
      const x = along * width;
      ctx.moveTo(x, -6);
      ctx.lineTo(x, len);
    } else if (edge === 1) {
      const x = along * width;
      ctx.moveTo(x, height + 6);
      ctx.lineTo(x, height - len);
    } else if (edge === 2) {
      const y = along * height;
      ctx.moveTo(-6, y);
      ctx.lineTo(len, y);
    } else {
      const y = along * height;
      ctx.moveTo(width + 6, y);
      ctx.lineTo(width - len, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}
