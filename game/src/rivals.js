// Rival drivers: each one chases a point ahead of it on the racing line, brakes
// for the corners it can see coming, and keeps the field close — a rival a long
// way behind finds a little extra pace, one a long way ahead eases off, so the
// race is still a race on the last lap.

import { maxCurvatureAhead, pointAt } from './track.js';

export function makeRivalBrain(def, rng) {
  return {
    def,
    lineOffset: def.line ?? 0,
    lineTimer: 2 + rng() * 3,
    targetSpeed: 0,
  };
}

// One tick of driving for a rival car. Returns the { throttle, brake, steer }
// the physics step consumes. `playerProgress` is the player's total progress,
// for the rubber band.
export function driveRival(track, car, brain, playerProgress, dt, rng) {
  // Pick a new racing line every few seconds: rivals overtake and defend.
  brain.lineTimer -= dt;
  if (brain.lineTimer <= 0) {
    brain.lineTimer = 2.5 + rng() * 3;
    brain.lineOffset = (rng() * 2 - 1) * 34;
  }

  // Aim at a point ahead on the centreline, pulled toward the rival's line.
  // The lookahead is short on purpose: a far aim point cuts the corner
  // across the infield, a near one keeps the car on the road.
  const lookAhead = 90 + Math.abs(car.speed) * 0.22;
  const target = pointAt(track, car.s + lookAhead);
  const aimX = target.x + -target.ty * brain.lineOffset;
  const aimY = target.y + target.tx * brain.lineOffset;
  const dx = aimX - car.x;
  const dy = aimY - car.y;
  const wantAngle = Math.atan2(dy, dx);
  let angleDiff = wantAngle - car.angle;
  while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
  while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, angleDiff * 2.2));

  // Corners reward braking early: the sharper the bend ahead, the slower the
  // target speed — the fastest speed the tyres can hold through a bend of
  // that curvature. The rival's skill scales how close it dares to get.
  const sharp = maxCurvatureAhead(track, car.s, 420);
  const cornerSpeed = Math.sqrt(1000 / Math.max(sharp, 0.0006));
  let targetSpeed = Math.min(car.topSpeed, cornerSpeed) * car.skill;

  // Rubber band: stay in the fight without ever catching up for free.
  const gap = playerProgress - car.totalProgress;
  if (gap > 350) targetSpeed *= 1.09;
  else if (gap < -450) targetSpeed *= 0.94;
  brain.targetSpeed = targetSpeed;

  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 25 ? 1 : 0;
  return { throttle, brake, steer };
}

// The autopilot the screenshot mode and the play-test use: the same brain as a
// rival, so a staged race drives itself exactly like a real one.
export function driveAutopilot(track, car, brain, dt, rng) {
  return driveRival(track, car, brain, car.totalProgress, dt, rng);
}
