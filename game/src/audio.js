// Sound: everything is synthesised with WebAudio — an engine hum that rises
// with speed, a skid hiss, a scrape, and the countdown beeps. No audio files,
// no network, and every call is guarded so a browser without audio still plays.

export function makeAudio() {
  return {
    ctx: null,
    engine: null,
    engineGain: null,
    skid: null,
    skidGain: null,
    muted: false,
    started: false,
  };
}

function ensureContext(audio) {
  if (audio.ctx) return true;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    audio.ctx = new Ctor();
    // Engine: two detuned sawtooths through a low-pass filter.
    audio.engine = audio.ctx.createOscillator();
    audio.engine.type = 'sawtooth';
    audio.engine.frequency.value = 55;
    const engine2 = audio.ctx.createOscillator();
    engine2.type = 'sawtooth';
    engine2.frequency.value = 82;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engine.connect(filter);
    engine2.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.ctx.destination);
    audio.engine.start();
    engine2.start();
    audio.engine2 = engine2;
    // Skid: looped white noise through a band-pass filter.
    const len = audio.ctx.sampleRate;
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = audio.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = audio.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900;
    audio.skidGain = audio.ctx.createGain();
    audio.skidGain.gain.value = 0;
    noise.connect(band);
    band.connect(audio.skidGain);
    audio.skidGain.connect(audio.ctx.destination);
    noise.start();
    audio.started = true;
    return true;
  } catch {
    return false;
  }
}

export function startAudio(audio) {
  if (!ensureContext(audio)) return;
  if (audio.ctx.state === 'suspended') {
    audio.ctx.resume().catch(() => {});
  }
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.ctx && audio.engineGain) {
    audio.engineGain.gain.value = 0;
    if (audio.skidGain) audio.skidGain.gain.value = 0;
  }
}

// Called every tick while racing: the engine follows speed, the skid follows drift.
export function updateEngineSound(audio, speed, topSpeed, drifting, offTrack) {
  if (!audio.ctx || audio.muted || !audio.started) return;
  try {
    const ratio = Math.min(1, Math.abs(speed) / topSpeed);
    const freq = 55 + ratio * 165;
    audio.engine.frequency.setTargetAtTime(freq, audio.ctx.currentTime, 0.05);
    audio.engine2.frequency.setTargetAtTime(freq * 1.5, audio.ctx.currentTime, 0.05);
    audio.engineGain.gain.setTargetAtTime(0.05 + ratio * 0.05, audio.ctx.currentTime, 0.1);
    if (audio.skidGain) {
      const skid = drifting || offTrack ? 0.06 : 0;
      audio.skidGain.gain.setTargetAtTime(skid, audio.ctx.currentTime, 0.08);
    }
  } catch {
    // Audio is decoration; a failure here must never stop the race.
  }
}

export function beep(audio, frequency, duration, when = 0) {
  if (!audio.ctx || audio.muted) return;
  try {
    const t = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t);
    osc.stop(t + duration);
  } catch {
    // Decoration only.
  }
}

export function scrapeSound(audio) {
  beep(audio, 180, 0.12);
}
