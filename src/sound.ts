let ctx: AudioContext | undefined,
  master: GainNode,
  engine: OscillatorNode,
  gain: GainNode,
  sea: GainNode,
  buf: AudioBuffer;
let enabled = true;
let music: GainNode | undefined;
let level = 0.42;
export function musicLevel(value: number) {
  level = value;
  if (music && ctx) music.gain.setTargetAtTime(level, ctx.currentTime, 0.025);
}
export function audioPause() {
  void ctx?.suspend();
}
async function soundtrack(context: AudioContext) {
  music = context.createGain();
  music.gain.value = level;
  music.connect(master);
  for (const ext of ['m4a', 'ogg']) {
    try {
      const response = await fetch('/audio/night-shift.' + ext);
      if (!response.ok) continue;
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      const track = context.createBufferSource();
      track.buffer = buffer;
      track.loop = true;
      track.loopEnd = Math.min(buffer.duration, 3276800 / 48000);
      track.connect(music);
      track.start();
      return;
    } catch {
      /* Try the alternate codec. */
    }
  }
  console.warn('Instrumental unavailable. Continuing with game sounds.');
}
export function audioStart() {
  if (ctx) {
    void ctx.resume();
    return;
  }
  ctx = new AudioContext();
  master = ctx.createGain();
  master.connect(ctx.destination);
  master.gain.value = enabled ? 0.42 : 0;
  buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const ocean = ctx.createBufferSource();
  ocean.buffer = buf;
  ocean.loop = true;
  const low = ctx.createBiquadFilter();
  low.frequency.value = 560;
  sea = ctx.createGain();
  sea.gain.value = 0.07;
  ocean.connect(low).connect(sea).connect(master);
  ocean.start();
  engine = ctx.createOscillator();
  engine.type = 'triangle';
  gain = ctx.createGain();
  gain.gain.value = 0;
  engine.connect(gain).connect(master);
  engine.start();
  void soundtrack(ctx);
}
export function soundToggle() {
  enabled = !enabled;
  if (ctx) master.gain.value = enabled ? 0.42 : 0;
  return enabled;
}
export function ambience(speed: number, x: number, t: number) {
  if (!ctx) return;
  sea.gain.setTargetAtTime(
    0.045 + Math.max(0, x) * 0.008 * (1 + 0.33 * Math.sin(t * 2)),
    ctx.currentTime,
    0.15,
  );
  gain.gain.setTargetAtTime(speed < 0 ? 0 : 0.14, ctx.currentTime, 0.08);
  engine.frequency.setTargetAtTime(46 + (speed % 10) * 6 + speed * 1.8, ctx.currentTime, 0.08);
}
export function fx(type: 'step' | 'hit' | 'swing' | 'ok') {
  if (!ctx) return;
  const t = ctx.currentTime,
    d = { step: 0.104, hit: 0.21, swing: 0.17, ok: 0.32 }[type];
  const g = ctx.createGain(),
    filter = ctx.createBiquadFilter();
  filter.frequency.value = { step: 510, hit: 250, swing: 1260, ok: 2200 }[type];
  g.gain.setValueAtTime({ step: 0.37, hit: 1.45, swing: 0.13, ok: 0.21 }[type], t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  filter.connect(g).connect(master);
  if (type === 'ok') {
    const tone = ctx.createOscillator();
    tone.frequency.setValueAtTime(660, t);
    tone.frequency.setValueAtTime(990, t + 0.09);
    tone.connect(filter);
    tone.start();
    tone.stop(t + d);
  } else {
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.connect(filter);
    s.start(t, Math.random());
    s.stop(t + d);
  }
}
