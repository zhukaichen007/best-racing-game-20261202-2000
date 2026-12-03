// Emberline Circuit: the game loop and the screens. Title (pick a car) ->
// countdown lights -> three laps against three rivals -> results. The loop
// runs on requestAnimationFrame with a fixed-step physics update, and the
// whole race state is exposed for play-testing through window.__raceState.

import { buildTrack } from './track.js';
import {
  CAR_CHOICES, RIVAL_DEFS, TOTAL_LAPS, collideCars, makeCar, placeOnTrack,
  raceOrder, updateCar,
} from './physics.js';
import { driveAutopilot, driveRival, makeRivalBrain } from './rivals.js';
import {
  drawSpeedLines, makeParticles, spawnBoostFlame, spawnDriftSmoke,
  spawnDust, spawnSparks, updateParticles,
} from './particles.js';
import { drawWorld, fitCamera, makeCamera } from './render.js';
import { drawHud, drawPaused, drawResults, drawTitle } from './hud.js';
import { beep, makeAudio, scrapeSound, setMuted, startAudio, updateEngineSound } from './audio.js';
import { endFrame, makeInput, playerDrive, wasPressed } from './input.js';
import { buildShotRace, parseShot, shotRng } from './shots.js';
import { makeRng } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = makeInput(canvas);
const audio = makeAudio();
const track = buildTrack();
const camera = makeCamera(1280, 720);
const particles = makeParticles();

const query = window.location.search;
const shot = parseShot(query);
const seedParam = new URLSearchParams(query).get('seed');
const seed = Number(seedParam ?? '7') || 7;
const rng = makeRng(seed * 2654435761);
const autopilot = new URLSearchParams(query).get('pilot') === 'good';

const state = {
  screen: 'title',
  track,
  choices: CAR_CHOICES,
  selectedChoice: 1,
  cars: [],
  brains: [],
  player: null,
  order: [],
  raceTime: 0,
  countdown: 3,
  message: '',
  messageTimer: 0,
  time: 0,
  finishedAt: null,
  shotMode: shot !== null,
  shotSettled: false,
};

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  camera.width = canvas.width;
  camera.height = canvas.height;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  camera.width = window.innerWidth;
  camera.height = window.innerHeight;
  fitCamera(camera, track.bounds);
}
window.addEventListener('resize', resize);
resize();

// The grid: four cars, two rows, just past the start/finish line, so the
// first crossing completes a full lap — lap one is a real lap, not a stub.
function startRace() {
  const playerChoice = CAR_CHOICES[state.selectedChoice];
  const defs = [playerChoice, ...RIVAL_DEFS];
  state.cars = [];
  state.brains = [];
  defs.forEach((def, i) => {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -26 : 26;
    const car = makeCar(def, 130 + row * 46, side);
    car.lap = 1;
    car.lapStartTime = 0;
    placeOnTrack(track, car);
    state.cars.push(car);
    state.brains.push(makeRivalBrain(def, rng));
  });
  state.player = state.cars[0];
  state.order = raceOrder(state.cars);
  state.raceTime = 0;
  state.countdown = 3.2;
  state.screen = 'countdown';
  state.message = '';
  state.messageTimer = 0;
  state.finishedAt = null;
  particles.length = 0;
  announce('Race starting. Three laps of the Emberline Circuit.');
}

function startShotRace() {
  const playerChoice = CAR_CHOICES[1];
  const built = buildShotRace(track, shot, playerChoice, shotRng(seed));
  state.cars = built.cars;
  state.brains = built.brains;
  state.player = state.cars[0];
  state.order = raceOrder(state.cars);
  state.raceTime = built.raceTime;
  state.countdown = built.countdown;
  state.screen = built.screen;
  state.finishedAt = built.screen === 'finished' ? built.raceTime : null;
  state.cars.forEach((car) => {
    car.lapStartTime = 0;
  });
  announce('Emberline Circuit screenshot mode.');
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function showMessage(text, seconds = 2.2) {
  state.message = text;
  state.messageTimer = seconds;
}

function handleEvents(car, events) {
  for (const event of events) {
    if (event.type === 'lap' && car === state.player) {
      if (event.lap <= TOTAL_LAPS) {
        showMessage(`LAP ${event.lap} — ${event.lapTime.toFixed(2)}s`);
        beep(audio, 660, 0.12);
        announce(`Lap ${event.lap} of ${TOTAL_LAPS}.`);
      }
    }
    if (event.type === 'finish') {
      if (car === state.player) {
        const place = raceOrder(state.cars).indexOf(car) + 1;
        showMessage(place === 1 ? 'YOU WIN!' : `FINISHED P${place}`, 4);
        beep(audio, 880, 0.3);
        announce(`Finished in place ${place}.`);
      }
      if (state.cars.every((c) => c.finished) && state.screen === 'race') {
        state.screen = 'finished';
        state.finishedAt = state.raceTime;
      }
    }
    if (event.type === 'scrape' && car === state.player) {
      camera.shake = 7;
      scrapeSound(audio);
    }
    if (event.type === 'boost' && car === state.player) {
      showMessage('BOOST!', 1.2);
      beep(audio, 990, 0.1);
    }
  }
}

function update(dt) {
  state.time += dt;
  if (camera.shake > 0) camera.shake = Math.max(0, camera.shake - 30 * dt);
  if (state.messageTimer > 0) state.messageTimer -= dt;

  if (state.screen === 'title') {
    if (wasPressed(input, 'Digit1', 'Numpad1')) state.selectedChoice = 0;
    if (wasPressed(input, 'Digit2', 'Numpad2')) state.selectedChoice = 1;
    if (wasPressed(input, 'Digit3', 'Numpad3')) state.selectedChoice = 2;
    if (input.mouse.clicked) {
      const cardW = 250;
      const gap = 26;
      const totalW = 3 * cardW + 2 * gap;
      const x0 = (camera.width - totalW) / 2;
      const y0 = 268;
      for (let i = 0; i < 3; i += 1) {
        const x = x0 + i * (cardW + gap);
        if (input.mouse.x >= x && input.mouse.x <= x + cardW && input.mouse.y >= y0 && input.mouse.y <= y0 + 190) {
          state.selectedChoice = i;
        }
      }
    }
    if (wasPressed(input, 'Space', 'Enter')) {
      startAudio(audio);
      startRace();
    }
    return;
  }

  if (state.screen === 'countdown') {
    state.countdown -= dt;
    const step = Math.ceil(state.countdown);
    if (step !== state.countdownStep) {
      state.countdownStep = step;
      if (step >= 1 && step <= 3) beep(audio, 440, 0.14);
      if (step === 0) beep(audio, 880, 0.35);
    }
    if (state.countdown <= 0) {
      state.screen = 'race';
      state.countdown = -0.9;
      state.cars.forEach((car) => {
        car.lapStartTime = 0;
      });
    }
    return;
  }

  if (state.screen === 'race') {
    if (state.countdown < 0) state.countdown += dt;
    state.raceTime += dt;
    const player = state.player;

    // The player drives; rivals drive themselves. In shot mode the player
    // drives too, so a staged race is a real race.
    const drive = autopilot || state.shotMode
      ? driveAutopilot(track, player, state.brains[0], dt, rng)
      : playerDrive(input, camera.width);
    state.lastDrive = drive;
    const events = updateCar(track, player, drive, dt, state.raceTime);
    handleEvents(player, events);

    state.cars.forEach((car, i) => {
      if (car === player) return;
      const brain = state.brains[i];
      const carDrive = driveRival(track, car, brain, player.totalProgress, dt, rng);
      handleEvents(car, updateCar(track, car, carDrive, dt, state.raceTime));
    });

    // Car-to-car contact.
    for (let i = 0; i < state.cars.length; i += 1) {
      for (let j = i + 1; j < state.cars.length; j += 1) {
        if (collideCars(state.cars[i], state.cars[j]) && state.cars[i] === player) {
          camera.shake = Math.max(camera.shake, 4);
        }
      }
    }

    // Feedback: smoke, dust, sparks and flames from what the cars are doing.
    for (const car of state.cars) {
      if (car.drifting && rng() < 0.6) {
        spawnDriftSmoke(particles, car.x - Math.cos(car.angle) * 14, car.y - Math.sin(car.angle) * 14, car.angle, rng);
      }
      if (car.offTrack && Math.abs(car.speed) > 120) {
        spawnDust(particles, car.x, car.y, rng);
      }
      if (car.scrapeTimer > 0) {
        car.scrapeTimer -= dt;
        spawnSparks(particles, car.x, car.y, car.angle + Math.PI / 2, rng);
      }
      if (car.boostTimer > 0) {
        spawnBoostFlame(particles, car.x, car.y, car.angle, rng);
      }
    }
    updateParticles(particles, dt);
    updateEngineSound(audio, player.speed, player.topSpeed, player.drifting, player.offTrack);
    state.order = raceOrder(state.cars);

    // Once the player is over the line, let the stragglers come home, then
    // show the table — nobody waits for a rival a lap down.
    if (player.finished && state.raceTime - player.finishTime > 5) {
      state.screen = 'finished';
      state.finishedAt = state.raceTime;
    }

    if (wasPressed(input, 'KeyP', 'Escape')) {
      state.screen = 'paused';
    }
    return;
  }

  if (state.screen === 'paused') {
    if (wasPressed(input, 'KeyP', 'Escape', 'Space')) state.screen = 'race';
    return;
  }

  if (state.screen === 'finished') {
    updateParticles(particles, dt);
    if (wasPressed(input, 'KeyR', 'Space', 'Enter')) {
      state.screen = 'title';
      state.selectedChoice = 1;
    }
  }
}

function render() {
  const width = camera.width;
  const height = camera.height;
  ctx.clearRect(0, 0, width, height);
  if (state.screen === 'title') {
    drawTitle(ctx, state, width, height, input.mouse);
    return;
  }
  drawWorld(ctx, track, state.cars, state.player, particles, camera, state.time);
  drawSpeedLines(ctx, width, height, state.player ? state.player.speed : 0, state.player ? state.player.topSpeed : 600, state.time);
  if (state.screen === 'finished') {
    drawResults(ctx, state, width, height);
  } else if (state.screen === 'paused') {
    drawHud(ctx, state, width, height);
    drawPaused(ctx, width, height);
  } else {
    drawHud(ctx, state, width, height);
  }
}

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  accumulator += elapsed;
  let guard = 0;
  while (accumulator >= STEP && guard < 5) {
    update(STEP);
    accumulator -= STEP;
    guard += 1;
  }
  if (wasPressed(input, 'KeyM')) setMuted(audio, !audio.muted);
  render();
  endFrame(input);
  requestAnimationFrame(frame);
}

if (shot) {
  startShotRace();
  // Let the staged race run a little so the scene is alive — cars at speed,
  // a little smoke — before the screenshot is taken. The start shot warms up
  // only briefly, so the countdown lights are still on.
  const warmupTicks = { start: 40, race: 150, overtake: 150, finish: 5 }[shot.name] ?? 150;
  let warmup = 0;
  const warmupTimer = setInterval(() => {
    warmup += 1;
    if (warmup >= warmupTicks || state.screen === 'finished') {
      clearInterval(warmupTimer);
      state.shotSettled = true;
    }
  }, 16);
} else {
  state.screen = 'title';
}

window.__gameReady = true;
window.__raceState = () => {
  const player = state.player;
  return {
    screen: state.screen,
    seed,
    shot: shot ? shot.name : null,
    raceTime: Number(state.raceTime.toFixed(2)),
    countdown: Number(state.countdown.toFixed(2)),
    lap: player ? player.lap : 0,
    position: player ? raceOrder(state.cars).indexOf(player) + 1 : 0,
    speed: player ? Math.round(Math.abs(player.speed) * 0.32) : 0,
    speedRaw: player ? Math.round(player.speed) : 0,
    playerX: player ? Math.round(player.x) : 0,
    playerY: player ? Math.round(player.y) : 0,
    playerS: player ? Math.round(player.s) : 0,
    offTrack: player ? player.offTrack : false,
    wrongWay: player ? player.wrongWay : false,
    finished: player ? player.finished : false,
    cars: state.cars.map((car) => ({
      name: car.name,
      lap: car.lap,
      s: Math.round(car.s),
      speed: Math.round(car.speed),
      finished: car.finished,
      finishTime: car.finishTime,
    })),
    order: raceOrder(state.cars).map((car) => car.name),
    particles: particles.length,
    shotSettled: state.shotSettled,
    debug: player ? {
      accel: player.accel,
      topSpeed: player.topSpeed,
      lateral: Math.round(player.lateral * 10) / 10,
      sampleIndex: player.sampleIndex,
      angle: Math.round(player.angle * 1000) / 1000,
      steer: player.steer,
      boostTimer: Math.round(player.boostTimer * 100) / 100,
      lastDrive: state.lastDrive ?? null,
      trackLength: Math.round(track.length),
      trackCount: track.count,
    } : null,
  };
};

requestAnimationFrame(frame);
