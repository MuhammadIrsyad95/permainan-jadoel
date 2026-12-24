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
