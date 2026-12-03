// Rendering: the whole look of the race. A sunset desert seen from above —
// warm sand, a dark asphalt loop with red-and-white kerbs, a checkered
// start/finish line, and four cars told apart by silhouette and colour. The
// camera fits the whole circuit, so the track reads in a single screenshot.

import { ROAD_HALF_WIDTH } from './track.js';
import { drawParticles } from './particles.js';

export function makeCamera(width, height) {
  return { x: 0, y: 0, scale: 1, ox: 0, oy: 0, width, height, shake: 0 };
}

// Fit the track bounds into the canvas with a margin, and keep it there.
export function fitCamera(camera, bounds) {
  const margin = 90;
  const w = bounds.maxX - bounds.minX + margin * 2;
  const h = bounds.maxY - bounds.minY + margin * 2;
  camera.scale = Math.min(camera.width / w, camera.height / h);
  camera.x = bounds.minX + (bounds.maxX - bounds.minX) / 2;
  camera.y = bounds.minY + (bounds.maxY - bounds.minY) / 2;
  camera.ox = camera.width / 2;
  camera.oy = camera.height / 2;
}

function toScreen(camera, x, y) {
  return {
    x: (x - camera.x) * camera.scale + camera.ox,
    y: (y - camera.y) * camera.scale + camera.oy,
  };
}

function drawDesert(ctx, camera, time) {
  const g = ctx.createLinearGradient(0, 0, 0, camera.height);
  g.addColorStop(0, '#3d1c33');
  g.addColorStop(0.45, '#7a3247');
  g.addColorStop(0.75, '#c96f3f');
  g.addColorStop(1, '#e8a34e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, camera.width, camera.height);
  // Dunes: soft darker bands drifting slowly across the sand.
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = '#5a2438';
  for (let i = 0; i < 5; i += 1) {
    const y = ((time * 6 + i * 173) % (camera.height + 240)) - 120;
    ctx.beginPath();
    ctx.ellipse(camera.width * (0.15 + 0.18 * i), y, camera.width * 0.42, 46, 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // A low sun and a few clouds, far above the circuit and clear of the HUD.
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(camera.width * 0.5, camera.height * 0.08, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#ffd9c2';
  ctx.beginPath();
  ctx.ellipse(camera.width * 0.2, camera.height * 0.09, 90, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(camera.width * 0.74, camera.height * 0.06, 70, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTrackSurface(ctx, track, camera) {
  const half = ROAD_HALF_WIDTH;
  // Grass ring: the road drawn wide in dusty green, then the asphalt on top.
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  track.points.forEach((p, i) => {
    const s = toScreen(camera, p.x, p.y);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.strokeStyle = '#8a7a4a';
  ctx.lineWidth = (half + 64) * camera.scale;
  ctx.stroke();
  ctx.strokeStyle = '#a08c55';
  ctx.lineWidth = (half + 44) * camera.scale;
  ctx.stroke();
  // Kerbs: red and white dashes along both edges.
  for (const side of [-1, 1]) {
    for (let i = 0; i < track.count; i += 4) {
      const p = track.points[i];
      const nx = -track.tangent[i * 2 + 1];
      const ny = track.tangent[i * 2];
      const cx = p.x + nx * side * (half + 4);
      const cy = p.y + ny * side * (half + 4);
      const s = toScreen(camera, cx, cy);
      ctx.fillStyle = Math.floor(i / 4) % 2 === 0 ? '#e8e4da' : '#d23b2e';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5 * camera.scale + 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Asphalt.
  ctx.beginPath();
  track.points.forEach((p, i) => {
    const s = toScreen(camera, p.x, p.y);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.strokeStyle = '#33333d';
  ctx.lineWidth = half * 2 * camera.scale;
  ctx.stroke();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(232, 228, 218, 0.55)';
  ctx.lineWidth = 2.5 * camera.scale;
  ctx.setLineDash([18 * camera.scale, 26 * camera.scale]);
  ctx.beginPath();
  track.points.forEach((p, i) => {
    const s = toScreen(camera, p.x, p.y);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawStartLine(ctx, track, camera) {
  const p = track.points[0];
  const tx = track.tangent[0];
  const ty = track.tangent[1];
  const nx = -ty;
  const ny = tx;
  const half = ROAD_HALF_WIDTH;
  const rows = 2;
  const cols = 8;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const along = -8 + r * 8;
      const across = -half + (c + 0.5) * ((half * 2) / cols);
      const wx = p.x + tx * along + nx * across;
      const wy = p.y + ty * along + ny * across;
      const s = toScreen(camera, wx, wy);
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f2efe8' : '#17171c';
      ctx.fillRect(s.x - 5 * camera.scale, s.y - 4 * camera.scale, 10 * camera.scale, 8 * camera.scale);
    }
  }
  // "START" painted on the road just past the line.
  const label = pointAtSafe(track, 46);
  const ls = toScreen(camera, label.x, label.y);
  ctx.save();
  ctx.translate(ls.x, ls.y);
  ctx.rotate(Math.atan2(label.ty, label.tx));
  ctx.fillStyle = 'rgba(242, 239, 232, 0.85)';
  ctx.font = `bold ${Math.max(11, 15 * camera.scale)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S T A R T', 0, 0);
  ctx.restore();
}

function pointAtSafe(track, s) {
  const wrapped = ((s % track.length) + track.length) % track.length;
  let i = 0;
  while (i < track.count - 1 && track.dist[i + 1] < wrapped) i += 1;
  const a = track.points[i];
  const b = track.points[(i + 1) % track.count];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, tx: track.tangent[i * 2], ty: track.tangent[i * 2 + 1] };
}

function drawBoostPads(ctx, track, camera, time) {
  for (const pad of track.boostPads) {
    const c = pointAtSafe(track, pad.s);
    const s = toScreen(camera, c.x, c.y);
    const pulse = 0.55 + 0.35 * Math.sin(time * 5);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.atan2(c.ty, c.tx));
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#37e0a0';
    for (let k = -1; k <= 1; k += 1) {
      ctx.beginPath();
      ctx.moveTo(k * 16 * camera.scale - 8, -26 * camera.scale);
      ctx.lineTo(k * 16 * camera.scale + 8, -26 * camera.scale);
      ctx.lineTo(k * 16 * camera.scale + 8, -6 * camera.scale);
      ctx.lineTo(k * 16 * camera.scale - 8, -6 * camera.scale);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(k * 16 * camera.scale, 2 * camera.scale);
      ctx.lineTo(k * 16 * camera.scale + 12, 16 * camera.scale);
      ctx.lineTo(k * 16 * camera.scale - 12, 16 * camera.scale);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawGrandstand(ctx, track, camera) {
  // A little grandstand and a timing tower beside the main straight.
  const c = pointAtSafe(track, track.length * 0.04);
  const s = toScreen(camera, c.x - (-c.ty) * 150, c.y - c.tx * 150);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = 'rgba(20, 16, 28, 0.55)';
  ctx.fillRect(-52, -26, 104, 52);
  ctx.fillStyle = '#e8e4da';
  ctx.fillRect(-48, -22, 96, 10);
  ctx.fillStyle = '#ff5a3c';
  ctx.fillRect(-48, -8, 96, 6);
  ctx.fillStyle = '#37c8e8';
  ctx.fillRect(-48, 2, 96, 6);
  ctx.fillStyle = '#ffb02e';
  ctx.fillRect(-48, 12, 96, 6);
  ctx.restore();
}

// One car, drawn from above: a body with a nose, a cockpit, a rear wing, and
// headlights when it boosts. The player gets a white outline and a marker.
export function drawCar(ctx, car, camera, isPlayer, time) {
  const s = toScreen(camera, car.x, car.y);
  // Drawn a little larger than the physics body, as top-down racers do, so
  // the cars read at the whole-track zoom.
  const len = 48 * camera.scale;
  const wid = 24 * camera.scale;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(car.angle);
  if (car.spinTimer > 0) ctx.rotate(Math.sin(time * 30) * 0.4);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  // Rear wing.
  ctx.fillStyle = car.dark;
  ctx.fillRect(-len / 2 - 2, -wid / 2 - 2, 5, wid + 4);
  // Body.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.moveTo(len / 2, 0);
  ctx.lineTo(len / 2 - 8, -wid / 2);
  ctx.lineTo(-len / 2 + 4, -wid / 2);
  ctx.lineTo(-len / 2, 0);
  ctx.lineTo(-len / 2 + 4, wid / 2);
  ctx.lineTo(len / 2 - 8, wid / 2);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = 'transparent';
  // Cockpit and stripe.
  ctx.fillStyle = '#1d2433';
  ctx.beginPath();
  ctx.ellipse(2, 0, 10 * camera.scale, 7.5 * camera.scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fillRect(-len / 2 + 8, -1.5, len - 20, 3);
  // Wheels.
  ctx.fillStyle = '#14141a';
  const ww = 9 * camera.scale;
  const wh = 5 * camera.scale;
  ctx.fillRect(len / 4 - ww / 2, -wid / 2 - wh + 1, ww, wh);
  ctx.fillRect(len / 4 - ww / 2, wid / 2 - 1, ww, wh);
  ctx.fillRect(-len / 4 - ww / 2, -wid / 2 - wh + 1, ww, wh);
  ctx.fillRect(-len / 4 - ww / 2, wid / 2 - 1, ww, wh);
  // Boost flame.
  if (car.boostTimer > 0) {
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath();
    ctx.moveTo(-len / 2 - 2, -5);
    ctx.lineTo(-len / 2 - 14 - Math.random() * 8, 0);
    ctx.lineTo(-len / 2 - 2, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (isPlayer) {
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, (len / 2 + 7) * 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(11, 12 * camera.scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('YOU', s.x, s.y - len / 2 - 12);
    ctx.restore();
  }
}

export function drawWorld(ctx, track, cars, player, particles, camera, time) {
  ctx.save();
  if (camera.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * camera.shake, (Math.random() - 0.5) * camera.shake);
  }
  drawDesert(ctx, camera, time);
  drawGrandstand(ctx, track, camera);
  drawTrackSurface(ctx, track, camera);
  drawStartLine(ctx, track, camera);
  drawBoostPads(ctx, track, camera, time);
  drawParticles(ctx, particles, camera);
  for (const car of cars) {
    drawCar(ctx, car, camera, car === player, time);
  }
  ctx.restore();
}
