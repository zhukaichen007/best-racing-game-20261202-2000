// Screenshot mode: `?shot=start|race|overtake|finish&seed=N` puts the game into
// a staged, deterministic state so the screenshots are real renders of the
// game's own code — the same race a player would see, just started for them.
// The autopilot drives the staged cars, so the scene is alive, not posed.

import { RIVAL_DEFS, makeCar, placeOnTrack } from './physics.js';
import { makeRivalBrain } from './rivals.js';
import { makeRng } from './random.js';

// Staged states: where each car sits (distance along the track, lateral
// offset, speed) when the screenshot is taken.
const SHOTS = {
  // The grid, lights on, about to go.
  start: { screen: 'countdown', countdown: 2.2, lap: 1, cars: [
    { s: -120, d: -26, speed: 0 },
    { s: -150, d: 26, speed: 0 },
    { s: -180, d: -26, speed: 0 },
    { s: -210, d: 26, speed: 0 },
  ] },
  // Lap 2, the field bunched through the hairpin at speed.
  race: { screen: 'race', countdown: -1.2, lap: 2, raceTime: 34.5, cars: [
    { s: 0.72, d: 12, speed: 470 },
    { s: 0.716, d: -20, speed: 460 },
    { s: 0.711, d: 28, speed: 455 },
    { s: 0.706, d: -6, speed: 450 },
  ] },
  // The player sweeping past a rival on the main straight, boost lit.
  overtake: { screen: 'race', countdown: -1.2, lap: 2, raceTime: 28.2, cars: [
    { s: 0.075, d: -18, speed: 600, boost: 0.8 },
    { s: 0.070, d: 22, speed: 540 },
    { s: 0.10, d: -10, speed: 560 },
    { s: 0.115, d: 18, speed: 545 },
  ] },
  // The results table after the flag.
  finish: { screen: 'finished', countdown: -1.2, lap: 4, raceTime: 68.4, cars: [
    { s: 0.02, d: -20, speed: 0, finished: true, finishTime: 68.4 },
    { s: 0.015, d: 20, speed: 0, finished: true, finishTime: 70.1 },
    { s: 0.008, d: -30, speed: 0, finished: true, finishTime: 73.7 },
    { s: 0.005, d: 30, speed: 0, finished: true, finishTime: 78.2 },
  ] },
};

export function parseShot(query) {
  const params = new URLSearchParams(query);
  const shot = params.get('shot');
  if (!shot || !SHOTS[shot]) return null;
  const seed = Number(params.get('seed') ?? '1') || 1;
  return { name: shot, seed };
}

// Build the staged race for a screenshot. Returns the cars, their brains and
// the race clock, ready for the main loop to run them with the autopilot.
export function buildShotRace(track, shot, playerChoice, rng) {
  const spec = SHOTS[shot.name];
  const cars = [];
  const brains = [];
  const defs = [playerChoice, ...RIVAL_DEFS];
  spec.cars.forEach((staged, i) => {
    // A staged s is a fraction of the lap (0..1), or a negative offset in
    // units behind the start/finish line (the grid).
    const s = staged.s < 0 ? track.length + staged.s : track.length * staged.s;
    const car = makeCar(defs[i], s, staged.d);
    car.speed = staged.speed;
    car.lap = spec.lap;
    car.lapStartTime = 0;
    if (staged.boost) car.boostTimer = staged.boost;
    if (staged.finished) {
      car.finished = true;
      car.finishTime = staged.finishTime;
    }
    placeOnTrack(track, car);
    car.speed = staged.speed;
    cars.push(car);
    brains.push(makeRivalBrain(defs[i], rng));
  });
  return { cars, brains, raceTime: spec.raceTime ?? 0, countdown: spec.countdown, screen: spec.screen };
}

export function shotRng(seed) {
  return makeRng(seed * 2654435761);
}
