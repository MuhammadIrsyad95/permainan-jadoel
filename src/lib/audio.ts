/** All sounds are synthesised with WebAudio, so there are no files to download. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let lastClack = 0;

/** Browsers only allow audio after a user gesture; call this from one. */
export function unlockAudio() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.6 : 0;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
}

export function setSoundEnabled(value: boolean) {
  enabled = value;
  if (master) master.gain.value = value ? 0.6 : 0;
}

function tone(freq: number, duration: number, volume: number, type: OscillatorType = "sine", delay = 0, endFreq = freq) {
  if (!ctx || !master || !enabled) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.connect(gain).connect(master);
  osc.start(start);
  osc.stop(start + duration);
}

let noise: AudioBuffer | null = null;
function noiseBuffer(audio: AudioContext) {
  if (!noise) {
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** A short burst of filtered noise: paper, dirt, air. */
function hiss(freq: number, duration: number, volume: number, delay = 0, endFreq = freq) {
  if (!ctx || !master || !enabled) return;
  const start = ctx.currentTime + delay;
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = noiseBuffer(ctx);
  filter.type = "bandpass";
  filter.Q.value = 0.9;
  filter.frequency.setValueAtTime(freq, start);
  filter.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  source.connect(filter).connect(gain).connect(master);
  source.start(start, Math.random() * 0.4);
  source.stop(start + duration);
}

/** The shard leaving the hand. */
export function playRelease(power: number) {
  hiss(700 + power * 500, 0.18, 0.25 + power * 0.2, 0, 2200);
}

/** A shard into a stack of cards; `strength` is 0..1. */
export function playCardHit(strength: number) {
  tone(180, 0.09, 0.2 + strength * 0.3, "triangle", 0, 70);
  hiss(2600, 0.09, 0.25 + strength * 0.35);
}

/** Cards fluttering down. */
export function playCardFall() {
  [0, 0.03, 0.07].forEach((delay) => hiss(3200 + Math.random() * 1800, 0.05, 0.14, delay));
}

let scrape: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
/**
 * The shard dragging over dirt: 0..1 while the throw lasts (0 while it is off the
 * ground, so a hop does not restart the sound), and below 0 to end it.
 */
export function setScrape(level: number) {
  if (!ctx || !master) return;
  if (level < 0 || !enabled) {
    scrape?.source.stop();
    scrape = null;
    return;
  }
  if (!scrape) {
    if (level === 0) return;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = noiseBuffer(ctx);
    source.loop = true;
    filter.type = "bandpass";
    filter.frequency.value = 1100;
    filter.Q.value = 0.7;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    scrape = { source, gain };
  }
  scrape.gain.gain.setTargetAtTime(Math.min(1, level) * 0.22, ctx.currentTime, 0.03);
}

/** Glass on glass; `strength` is 0..1. */
export function playClack(strength: number) {
  if (!ctx || ctx.currentTime - lastClack < 0.025) return;
  lastClack = ctx.currentTime;
  const volume = 0.12 + strength * 0.5;
  const pitch = 2300 + Math.random() * 500;
  tone(pitch, 0.07, volume, "triangle", 0, pitch * 0.8);
  tone(pitch * 1.9, 0.04, volume * 0.4);
}

export function playFlick(power: number) {
  tone(420 + power * 300, 0.12, 0.3, "square", 0, 90);
}

export function playClick() {
  tone(660, 0.07, 0.15, "triangle", 0, 990);
}

/** Two barks from the village dog. */
export function playBark() {
  [0, 0.16].forEach((delay) => tone(330, 0.1, 0.22, "square", delay, 140));
}

export function playScore() {
  [784, 988, 1319].forEach((f, i) => tone(f, 0.22, 0.25, "triangle", i * 0.09));
}

export function playFanfare() {
  [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.3, 0.25, "triangle", i * 0.14));
}

export function playChirp() {
  const base = 2600 + Math.random() * 900;
  for (let i = 0; i < 3; i++) tone(base, 0.08, 0.04, "sine", i * 0.12, base * 1.4);
}

/** The mosque drum that says it is time to go home. */
export function playBedug() {
  [0, 0.55, 0.9, 1.25].forEach((delay) => tone(110, 0.45, 0.5, "sine", delay, 55));
}

/* Village sounds: short one-offs, scheduled by the scene and quieter with distance (level 0..1). */

export function playStep(level: number) {
  hiss(380 + Math.random() * 220, 0.07, 0.09 * level, 0, 160);
}

export function playBell() {
  [0, 0.14].forEach((delay) => tone(2100, 0.35, 0.09, "sine", delay, 2060));
}

export function playRooster(level: number) {
  [[0, 620, 0.14], [0.16, 820, 0.12], [0.3, 900, 0.5]].forEach(([delay, f, d]) => tone(f, d, 0.07 * level, "sawtooth", delay, f * 0.72));
}

export function playCluck(level: number) {
  [0, 0.13, 0.22].forEach((delay) => tone(520 + Math.random() * 90, 0.05, 0.07 * level, "square", delay, 330));
}

export function playCricket(level: number) {
  for (let i = 0; i < 6; i++) tone(4300, 0.035, 0.018 * level, "sine", i * 0.06);
}

/** Wind through the bamboo and leaves. */
export function playWind(level: number) {
  hiss(500, 2.6, 0.05 * level, 0, 900);
  hiss(3400, 1.6, 0.018 * level, 0.5, 2400);
}

export function playWater(level: number) {
  for (let i = 0; i < 5; i++) hiss(900 + Math.random() * 900, 0.3, 0.05 * level, i * 0.17, 500);
}

export function playKids(level: number) {
  for (let i = 0; i < 4; i++) tone(700 + Math.random() * 500, 0.11, 0.035 * level, "triangle", i * 0.15, 900 + Math.random() * 400);
}

export function playChatter(level: number) {
  for (let i = 0; i < 7; i++) tone(170 + Math.random() * 110, 0.09, 0.05 * level, "sawtooth", i * 0.12, 150 + Math.random() * 90);
}

/** A blow that lands. */
export function playThud(power: number) {
  tone(120, 0.12, 0.2 + power * 0.08, "sine", 0, 50);
  hiss(900, 0.07, 0.16, 0, 300);
}

/** The air parted by a swing. */
export function playSwish() {
  hiss(600, 0.12, 0.07, 0, 1800);
}

export function playTins() {
  [0, 0.06, 0.13, 0.22, 0.34].forEach((delay) => tone(1100 + Math.random() * 900, 0.08, 0.1, "square", delay, 700));
}

/** A short put of an engine; repeated while driving. */
export function playEngine(speed: number, car: boolean) {
  tone((car ? 48 : 70) + speed * (car ? 5 : 9), 0.13, 0.05 + Math.min(speed, 12) * 0.003, "sawtooth");
}

export function playHorn() {
  tone(420, 0.3, 0.16, "square");
  tone(530, 0.3, 0.12, "square");
}

export function playKick() {
  tone(150, 0.09, 0.3, "sine", 0, 60);
}
