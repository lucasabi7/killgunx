// Sons sintetizados (sem arquivos): funcionam offline e não pesam no app.
let ac, noiseBuf;
export function unlockAudio() {
  if (!ac) {
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    noiseBuf = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
}
function noise(dur, freq, vol, q = .8) {
  if (!ac) return;
  const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + dur);
}
function tone(freq, dur, vol, type = 'square', to) {
  if (!ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
}
export const sfx = {
  shot(w) {
    const p = { pistol: [.18, 2600, .7], rifle: [.12, 3200, .55], shotgun: [.35, 1400, .9], sniper: [.5, 1800, 1] }[w];
    if (p) { noise(...p); tone(120, .12, .4, 'sine', 40); } else noise(.12, 6000, .3, 4);
  },
  empty() { tone(1800, .03, .2); },
  reload() { tone(500, .05, .2); setTimeout(() => tone(900, .05, .2), 180); },
  hit() { tone(1400, .06, .25, 'triangle'); },
  kill() { tone(900, .08, .3, 'triangle'); setTimeout(() => tone(1500, .12, .3, 'triangle'), 80); },
  hurt() { noise(.25, 500, .8); tone(180, .2, .35, 'sawtooth', 60); },
  die() { tone(400, .8, .35, 'sawtooth', 50); },
  beep() { tone(880, .1, .25); },
};
