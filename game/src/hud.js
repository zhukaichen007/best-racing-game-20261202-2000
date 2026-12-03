// The HUD: everything the driver needs, kept off the road. Lap and position
// top left, the speedometer top right, a live minimap bottom right, and the
// countdown, messages and results in the middle. All drawn on the same canvas
// as the race, so a screenshot shows the whole game at once.

import { TOTAL_LAPS } from './physics.js';

function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 12, 24, 0.72)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx, state, width, height) {
  const { player, order, screen, countdown, raceTime, message, messageTimer } = state;
  const position = order.indexOf(player) + 1;

  // Top left: lap and position.
  panel(ctx, 16, 14, 208, 78);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 30, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`P${position} / ${order.length}`, 30, 74);
  ctx.fillStyle = '#ffb02e';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(formatTime(raceTime), 132, 74);

  // Top right: the speedometer.
  panel(ctx, width - 196, 14, 180, 78);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(Math.abs(player.speed) * 0.32)}`, width - 66, 52);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('km/h', width - 30, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(player.name, width - 30, 76);
  // Speed bar.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(width - 180, 84, 148, 5);
  ctx.fillStyle = player.boostTimer > 0 ? '#37e0a0' : '#ff5a3c';
  ctx.fillRect(width - 180, 84, 148 * Math.min(1, Math.abs(player.speed) / player.topSpeed), 5);

  // Bottom left: best lap and last lap.
  panel(ctx, 16, height - 66, 240, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`BEST  ${formatTime(player.bestLap)}`, 30, height - 44);
  ctx.fillText(`LAST  ${formatTime(player.lastLapTime)}`, 30, height - 24);

  drawMinimap(ctx, state, width, height);

  // Countdown lights: the start has to feel like a start.
  if (screen === 'countdown') {
    const step = Math.max(0, 3 - Math.floor(countdown));
    ctx.save();
    ctx.fillStyle = 'rgba(16, 12, 24, 0.45)';
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 3; i += 1) {
      const cx = width / 2 - 66 + i * 66;
      ctx.beginPath();
      ctx.arc(cx, height * 0.32, 26, 0, Math.PI * 2);
      ctx.fillStyle = i < step ? '#ff3b30' : 'rgba(255, 255, 255, 0.18)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(step < 3 ? `${3 - step}` : 'GO!', width / 2, height * 0.32 + 74);
    ctx.restore();
  }

  if (screen === 'race' && countdown <= 0 && countdown > -1) {
    ctx.save();
    ctx.fillStyle = '#37e0a0';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.max(0, 1 + countdown);
    ctx.fillText('GO!', width / 2, height * 0.3);
    ctx.restore();
  }

  if (player.wrongWay && screen === 'race') {
    ctx.save();
    ctx.fillStyle = '#ff3b30';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ WRONG WAY', width / 2, height * 0.22);
    ctx.restore();
  }

  if (message && messageTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, messageTimer);
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(message, width / 2, height - 96);
    ctx.restore();
  }
}

function drawMinimap(ctx, state, width, height) {
  const { track } = state;
  const mw = 190;
  const mh = 132;
  const x0 = width - mw - 16;
  const y0 = height - mh - 16;
  panel(ctx, x0, y0, mw, mh);
  const b = track.bounds;
  const scale = Math.min((mw - 24) / (b.maxX - b.minX), (mh - 24) / (b.maxY - b.minY));
  const cx = x0 + mw / 2;
  const cy = y0 + mh / 2;
  const mx = (b.minX + b.maxX) / 2;
  const my = (b.minY + b.maxY) / 2;
  const toMap = (x, y) => ({ x: cx + (x - mx) * scale, y: cy + (y - my) * scale });
  ctx.save();
  ctx.beginPath();
  track.points.forEach((p, i) => {
    const m = toMap(p.x, p.y);
    if (i === 0) ctx.moveTo(m.x, m.y);
    else ctx.lineTo(m.x, m.y);
  });
  ctx.closePath();
  ctx.strokeStyle = '#8a8a96';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#e8e4da';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (const car of state.cars) {
    const m = toMap(car.x, car.y);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(m.x, m.y, car === state.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car === state.player) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawTitle(ctx, state, width, height, mouse) {
  const { choices, selectedChoice } = state;
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, '#2a1230');
  g.addColorStop(0.6, '#7a3247');
  g.addColorStop(1, '#c96f3f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERLINE', width / 2, 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('S U N S E T   C I R C U I T   G P', width / 2, 176);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Three laps. Four cars. One sunset. Brake early for the hairpin.', width / 2, 214);

  // Car cards: click one (or press 1 / 2 / 3), then Space to race.
  const cardW = 250;
  const cardH = 190;
  const gap = 26;
  const totalW = choices.length * cardW + (choices.length - 1) * gap;
  const x0 = (width - totalW) / 2;
  const y0 = 268;
  choices.forEach((choice, i) => {
    const x = x0 + i * (cardW + gap);
    const selected = i === selectedChoice;
    const hovered = mouse.x >= x && mouse.x <= x + cardW && mouse.y >= y0 && mouse.y <= y0 + cardH;
    ctx.fillStyle = selected ? 'rgba(255, 217, 138, 0.22)' : 'rgba(16, 12, 24, 0.6)';
    ctx.strokeStyle = selected ? '#ffd98a' : hovered ? '#ffffff' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y0, cardW, cardH, 12);
    ctx.fill();
    ctx.stroke();
    // The car, drawn big.
    ctx.save();
    ctx.translate(x + cardW / 2, y0 + 62);
    ctx.fillStyle = choice.dark;
    ctx.fillRect(-58, -16, 8, 32);
    ctx.fillStyle = choice.color;
    ctx.beginPath();
    ctx.moveTo(58, 0);
    ctx.lineTo(46, -15);
    ctx.lineTo(-48, -15);
    ctx.lineTo(-56, 0);
    ctx.lineTo(-48, 15);
    ctx.lineTo(46, 15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1d2433';
    ctx.beginPath();
    ctx.ellipse(4, 0, 16, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(choice.name, x + cardW / 2, y0 + 122);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(choice.blurb, x + cardW / 2, y0 + 148);
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`[${i + 1}]  TOP ${Math.round(choice.topSpeed * 0.32)} km/h`, x + cardW / 2, y0 + 172);
  });

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press SPACE or click START to race', width / 2, 516);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('↑ / W accelerate   ↓ / S brake   ← → steer   P pause   M mute', width / 2, 550);
  ctx.fillText('Green chevrons are boost pads. The field stays close — mind the hairpin.', width / 2, 576);
  ctx.restore();
}

export function drawResults(ctx, state, width, height) {
  const { order, player, raceTime } = state;
  ctx.save();
  ctx.fillStyle = 'rgba(16, 12, 24, 0.78)';
  ctx.fillRect(0, 0, width, height);
  const won = order[0] === player;
  ctx.fillStyle = won ? '#ffd98a' : '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(won ? '🏆 YOU WIN!' : `P${order.indexOf(player) + 1} — RACE OVER`, width / 2, 120);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Emberline Circuit  •  3 laps  •  your time ${formatTime(raceTime)}`, width / 2, 160);

  const rowH = 52;
  const tableW = 560;
  const x0 = (width - tableW) / 2;
  const y0 = 210;
  order.forEach((car, i) => {
    const y = y0 + i * rowH;
    ctx.fillStyle = car === player ? 'rgba(255, 217, 138, 0.18)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(x0, y, tableW, rowH - 8, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`P${i + 1}`, x0 + 20, y + 30);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(x0 + 96, y + 22, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(car.name, x0 + 122, y + 30);
    ctx.textAlign = 'right';
    ctx.fillText(formatTime(car.finishTime), x0 + tableW - 20, y + 30);
  });

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R or SPACE to race again', width / 2, y0 + order.length * rowH + 40);
  ctx.restore();
}

export function drawPaused(ctx, width, height) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 12, 24, 0.6)';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', width / 2, height / 2 - 10);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P to keep racing', width / 2, height / 2 + 30);
  ctx.restore();
}
