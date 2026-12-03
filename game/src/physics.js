// Car physics: one arcade model shared by the player and the rivals. A car has a
// position, a heading and a speed; steering turns it, the throttle pushes it, the
// grass drags it, and the track edges scrape it. Laps are counted from the track
// distance, so a car only scores by actually driving around the loop.

import { ROAD_HALF_WIDTH, nearestSample, pointAt } from './track.js';

export const TOTAL_LAPS = 3;
export const CAR_RADIUS = 17;

// Three cars to pick from on the title screen: same track, different trade-offs.
export const CAR_CHOICES = [
  {
    id: 'vesper',
    name: 'VESPER',
    color: '#ff5a3c',
    dark: '#a92c17',
    accel: 430,
    topSpeed: 620,
    grip: 2.35,
    brake: 760,
    blurb: 'Top speed — loose in the hairpin',
  },
  {
    id: 'comet',
    name: 'COMET',
    color: '#ffb02e',
    dark: '#a86e08',
    accel: 470,
    topSpeed: 585,
    grip: 2.6,
    brake: 800,
    blurb: 'Balanced — the safe pick',
  },
  {
    id: 'aurora',
    name: 'AURORA',
    color: '#37c8e8',
    dark: '#14708c',
    accel: 500,
    topSpeed: 555,
    grip: 3.05,
    brake: 860,
    blurb: 'Grip — brake late, carry speed',
  },
];

// Rival drivers: same model, their own car and their own racing line.
export const RIVAL_DEFS = [
  { id: 'ash', name: 'ASH', color: '#b678f0', dark: '#6d34a3', accel: 455, topSpeed: 575, grip: 2.6, brake: 790, skill: 0.97, line: -26 },
  { id: 'bram', name: 'BRAM', color: '#7ee081', dark: '#3c8a44', accel: 440, topSpeed: 565, grip: 2.55, brake: 780, skill: 0.93, line: 24 },
  { id: 'cleo', name: 'CLEO', color: '#f078b8', dark: '#a03a72', accel: 465, topSpeed: 560, grip: 2.7, brake: 800, skill: 0.9, line: 0 },
];

export function makeCar(def, s, lateral) {
  return {
    id: def.id,
    name: def.name,
    color: def.color,
    dark: def.dark,
    accel: def.accel,
    topSpeed: def.topSpeed,
    grip: def.grip,
    brake: def.brake,
    skill: def.skill ?? 1,
    line: def.line ?? 0,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    steer: 0,
    s,
    lateral,
    sampleIndex: 0,
    lap: 1,
    totalProgress: s,
    prevS: s,
    finished: false,
    finishTime: null,
    bestLap: null,
    lapStartTime: 0,
    lastLapTime: null,
    wrongWay: false,
    offTrack: false,
    drifting: false,
    boostTimer: 0,
    boostCooldown: 0,
    scrapeTimer: 0,
    spinTimer: 0,
  };
}

export function placeOnTrack(track, car) {
  const p = pointAt(track, car.s);
  const nx = -p.ty;
  const ny = p.tx;
  car.x = p.x + nx * car.lateral;
  car.y = p.y + ny * car.lateral;
  car.angle = Math.atan2(p.ty, p.tx);
  car.sampleIndex = p.index;
  car.prevS = car.s;
  car.totalProgress = car.s;
}

// Steering, throttle and braking for one tick. `drive` is { throttle 0..1,
// brake 0..1, steer -1..1 }. Returns events the game loop turns into feedback.
export function updateCar(track, car, drive, dt, time) {
  const events = [];
  if (car.spinTimer > 0) {
    car.spinTimer -= dt;
    car.speed *= Math.max(0, 1 - 2.2 * dt);
  }

  const onGrass = Math.abs(car.lateral) > ROAD_HALF_WIDTH;
  car.offTrack = onGrass;
  const surfaceGrip = onGrass ? 0.55 : 1;
  const surfaceDrag = onGrass ? 260 : 60;

  // Steering bites harder at low speed, less at full speed; a hard steer at
  // speed is a drift: tighter turn, smoke, and a little speed scrubbed off.
  const speedRatio = Math.min(1, Math.abs(car.speed) / car.topSpeed);
  const steerAuthority = car.grip * (1 - 0.55 * speedRatio) * surfaceGrip;
  const hardSteer = Math.abs(drive.steer) > 0.75 && Math.abs(car.speed) > 300;
  car.drifting = hardSteer && !onGrass;
  const turnRate = drive.steer * steerAuthority * (car.drifting ? 1.45 : 1) * Math.sign(car.speed || 1);
  car.angle += turnRate * dt;
  car.steer = drive.steer;

  if (car.boostTimer > 0) car.boostTimer -= dt;
  if (car.boostCooldown > 0) car.boostCooldown -= dt;

  const boost = car.boostTimer > 0 ? 1.35 : 1;
  const top = car.topSpeed * boost * (onGrass ? 0.55 : 1);
  if (drive.throttle > 0) {
    car.speed += drive.throttle * car.accel * boost * dt;
  }
  if (drive.brake > 0) {
    car.speed -= drive.brake * car.brake * dt;
    if (car.speed < 0) car.speed = Math.max(car.speed, -140);
  }
  if (drive.throttle <= 0 && drive.brake <= 0) {
    car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), 140 * dt);
  }
  car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), surfaceDrag * dt);
  if (car.drifting) car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), 90 * dt);
  if (car.speed > top) car.speed = Math.max(top, car.speed - 900 * dt);
  if (car.speed < -150) car.speed = -150;

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Where the car is on the track now, and whether it crossed the line.
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.lateral = near.lateral;
  const prevS = car.s;
  car.s = near.s;
  car.prevS = prevS;

  // Crossing the start/finish line forward: the track distance wraps from the
  // end back to the start. Backwards over the line does not count.
  const wrappedForward = prevS > track.length * 0.75 && car.s < track.length * 0.25 && car.speed > 0;
  const wrappedBackward = prevS < track.length * 0.25 && car.s > track.length * 0.75 && car.speed < 0;
  if (wrappedForward) {
    car.lap += 1;
    car.lastLapTime = time - car.lapStartTime;
    if (car.bestLap === null || car.lastLapTime < car.bestLap) car.bestLap = car.lastLapTime;
    car.lapStartTime = time;
    events.push({ type: 'lap', lap: car.lap, lapTime: car.lastLapTime });
    if (car.lap > TOTAL_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = time;
      events.push({ type: 'finish', time });
    }
  }
  if (wrappedBackward) car.lap = Math.max(1, car.lap - 1);

  // Wrong way: the car's heading fights the track direction for a while.
  const p = pointAt(track, car.s);
  const forwardDot = Math.cos(car.angle) * p.tx + Math.sin(car.angle) * p.ty;
  car.wrongWay = car.speed > 60 && forwardDot < -0.35;
  car.totalProgress = (car.lap - 1) * track.length + car.s;

  // The wall: past the kerb the car scrapes along it, losing speed and paint.
  const limit = ROAD_HALF_WIDTH + 34;
  if (Math.abs(car.lateral) > limit) {
    const over = Math.abs(car.lateral) - limit;
    const nx = -p.ty;
    const ny = p.tx;
    const side = Math.sign(car.lateral);
    car.x -= nx * side * over;
    car.y -= ny * side * over;
    car.lateral = side * limit;
    if (Math.abs(car.speed) > 120) {
      car.speed *= Math.max(0.55, 1 - 1.6 * dt);
      car.scrapeTimer = 0.25;
      events.push({ type: 'scrape' });
    }
  }

  // Boost pads: a chevron strip across the road that fires once per pass.
  for (const pad of track.boostPads) {
    let ds = car.s - pad.s;
    if (ds > track.length / 2) ds -= track.length;
    if (ds < -track.length / 2) ds += track.length;
    if (Math.abs(ds) < 26 && Math.abs(car.lateral) < ROAD_HALF_WIDTH && car.boostCooldown <= 0) {
      car.boostTimer = 1.1;
      car.boostCooldown = 4;
      events.push({ type: 'boost' });
    }
  }
  return events;
}

// Shove two overlapping cars apart and trade a little speed, so the field
// stays close instead of ghosting through each other.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = CAR_RADIUS * 2 - 2;
  if (d >= min || d === 0) return false;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const along = (b.speed - a.speed) * 0.25;
  a.speed += along;
  b.speed -= along;
  return true;
}

// Race order: finished cars first (by finish time), then by total progress.
export function raceOrder(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
}
