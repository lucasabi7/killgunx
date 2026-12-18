// Áudio: gravações reais de tiro e de mecânica (sounds/*.mp3, domínio público CC0 — créditos em sounds/CREDITOS.md) com sons sintetizados
// de reserva (se um arquivo não carregar, o jogo usa o sintetizado — funciona offline também).
let ac, noiseBuf, verb, master;
const BUF = {};   // nome -> AudioBuffer
let loading = null;

// arquivos de som que o jogo procura em sounds/ (os que não existirem ficam no sintetizado)
export const SOUND_FILES = [
  'shot-pistol', 'shot-magnum', 'shot-smg', 'shot-ak', 'shot-rifle', 'shot-dmr', 'shot-sniper', 'shot-shotgun', 'shot-shotgun2', 'shot-lmg',
  'sup-pistol', 'sup-rifle',
  'mech-magOut', 'mech-magIn', 'mech-rack', 'mech-slap', 'mech-pump', 'mech-boltOpen', 'mech-boltClose', 'mech-shell', 'mech-open', 'mech-close',
];

export function unlockAudio() {
  if (!ac) {
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    master = ac.createDynamicsCompressor(); master.threshold.value = -10; master.ratio.value = 6; master.connect(ac.destination);
    // reverberação de "campo aberto" gerada
    verb = ac.createConvolver(); const len = ac.sampleRate * 1.6, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const ch = ir.getChannelData(c); for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.5 * (i < 400 ? i / 400 : 1); }
    verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .35; verb.connect(vg).connect(master);
    loadSounds();
  }
  if (ac.state === 'suspended') ac.resume();
}
function loadSounds() {
  if (loading) return loading;
  loading = Promise.all(SOUND_FILES.map(n => fetch(new URL(`../sounds/${n}.mp3`, import.meta.url)).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
    .then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then(buf => { BUF[n] = buf; }).catch(() => {})));
  return loading;
}
export const soundsReady = () => Object.keys(BUF).length;

// toca uma gravação (variação leve de tom para não soar repetido)
function play(name, { vol = 1, rev = .15, rate = 1, jitter = .04 } = {}) {
  const b = BUF[name]; if (!b) return false;
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = b; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
  g.gain.value = vol; s.connect(g).connect(master);
  if (rev) { const r = ac.createGain(); r.gain.value = rev; g.connect(r).connect(verb); }
  s.start(now()); return true;
}
function noise(t, dur, { type = 'lowpass', f = 2000, q = .7, vol = .5, attack = .001, rev = .5, f2 } = {}) {
  const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.playbackRate.value = .9 + Math.random() * .2; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(fl).connect(g); g.connect(master); if (rev) { const r = ac.createGain(); r.gain.value = rev; g.connect(r).connect(verb); }
  s.start(t, Math.random() * .5); s.stop(t + dur + .05);
}
function tone(t, f, dur, { vol = .3, type = 'sine', to, rev = 0 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(master); if (rev) { const r = ac.createGain(); r.gain.value = rev; g.connect(r).connect(verb); }
  o.start(t); o.stop(t + dur + .05);
}
const now = () => ac.currentTime + .005;
// perfil sintetizado de cada arma: estalo, corpo, grave, cauda
const GUN = {
  pistol:  { crack: [.05, 5000, .6], body: [.16, 1800, .8], sub: [140, .12, .5], tail: .35 },
  magnum:  { crack: [.06, 4200, .8], body: [.3, 1300, 1], sub: [95, .25, .8], tail: .7 },
  smg:     { crack: [.03, 5500, .45], body: [.09, 2400, .55], sub: [160, .07, .35], tail: .2 },
  ak:      { crack: [.05, 4600, .65], body: [.17, 1700, .85], sub: [105, .14, .65], tail: .5 },
  rifle:   { crack: [.045, 5200, .6], body: [.14, 2000, .75], sub: [120, .12, .55], tail: .45 },
  dmr:     { crack: [.06, 4800, .7], body: [.22, 1600, .85], sub: [105, .18, .65], tail: .6 },
  sniper:  { crack: [.08, 4500, .9], body: [.35, 1200, 1], sub: [80, .32, .9], tail: .9 },
  shotgun: { crack: [.07, 3500, .8], body: [.35, 1100, 1], sub: [75, .3, .9], tail: .7 },
  shotgun2:{ crack: [.07, 3200, .85], body: [.4, 1000, 1], sub: [70, .32, .95], tail: .8 },
  lmg:     { crack: [.04, 4800, .55], body: [.13, 1900, .7], sub: [115, .11, .55], tail: .4 },
};
const SUP = { pistol: 'sup-pistol', magnum: 'sup-pistol', smg: 'sup-pistol' };
// mecânica: gravação ou sintetizado
const MECH = {
  magOut: t => { noise(t, .05, { type: 'bandpass', f: 1600, q: 4, vol: .3, rev: 0 }); tone(t, 420, .04, { vol: .08, type: 'triangle' }); },
  magIn: t => { noise(t, .06, { type: 'bandpass', f: 1100, q: 3, vol: .45, rev: 0 }); noise(t + .05, .03, { type: 'highpass', f: 4000, vol: .2, rev: 0 }); },
  rack: t => { noise(t, .06, { type: 'bandpass', f: 2200, q: 3, vol: .35, rev: 0 }); noise(t + .12, .07, { type: 'bandpass', f: 1500, q: 3, vol: .45, rev: 0 }); },
  slap: t => { noise(t, .05, { type: 'bandpass', f: 1300, q: 2, vol: .5, rev: 0 }); noise(t + .02, .08, { type: 'bandpass', f: 2400, q: 3, vol: .35, rev: 0 }); },
  pump: t => { noise(t, .07, { type: 'bandpass', f: 900, q: 2, vol: .45, rev: 0 }); noise(t + .17, .08, { type: 'bandpass', f: 1200, q: 2, vol: .5, rev: 0 }); },
  boltOpen: t => { noise(t, .04, { type: 'bandpass', f: 2600, q: 4, vol: .3, rev: 0 }); noise(t + .06, .07, { type: 'bandpass', f: 1500, q: 3, vol: .35, rev: 0 }); },
  boltClose: t => { noise(t, .06, { type: 'bandpass', f: 1400, q: 3, vol: .4, rev: 0 }); noise(t + .07, .04, { type: 'bandpass', f: 2800, q: 4, vol: .3, rev: 0 }); },
  shell: t => { noise(t, .05, { type: 'bandpass', f: 900, q: 3, vol: .35, rev: 0 }); noise(t + .03, .03, { type: 'highpass', f: 3500, vol: .15, rev: 0 }); },
  open: t => { noise(t, .06, { type: 'bandpass', f: 1800, q: 3, vol: .35, rev: 0 }); },
  close: t => { noise(t, .05, { type: 'bandpass', f: 1200, q: 3, vol: .45, rev: 0 }); tone(t, 300, .05, { vol: .08, type: 'triangle' }); },
  dry: t => { noise(t, .025, { type: 'bandpass', f: 3000, q: 3, vol: .3, rev: 0 }); },
};
const MECH_ALIAS = { eject: 'shell', load: 'shell', cover: 'open' };
export const sfx = {
  shot(kind, quiet = false) {
    if (!ac) return; const t = now();
    if (kind === 'knife') { noise(t, .18, { type: 'bandpass', f: 1800, f2: 600, q: 1.5, vol: .35, rev: .05 }); return; }
    if (quiet) {   // supressor: estalo do mecanismo + "puf" abafado
      if (play(SUP[kind] || 'sup-rifle', { vol: .9, rev: .05 })) return;
      noise(t, .02, { type: 'bandpass', f: 3500, q: 2, vol: .35, rev: 0 }); noise(t, .12, { f: 900, f2: 250, vol: .5, rev: .08 }); tone(t, 110, .06, { vol: .2, to: 50 });
      return;
    }
    if (play('shot-' + kind, { vol: 1, rev: .25 })) return;
    const p = GUN[kind] || GUN.rifle;
    noise(t, p.crack[0], { type: 'highpass', f: p.crack[1], vol: p.crack[2], rev: .2 });
    noise(t, p.body[0], { f: p.body[1], f2: 300, vol: p.body[2], rev: p.tail });
    tone(t, p.sub[0], p.sub[1], { vol: p.sub[2], to: 35 });
    if (kind === 'sniper') noise(t + .02, .6, { f: 500, vol: .2, rev: 1 });
  },
  mech(name) {
    if (!ac) return; name = MECH_ALIAS[name] || name;
    if (play('mech-' + name, { vol: .9, rev: 0, jitter: .03 })) return;
    MECH[name]?.(now());
  },
  dry() { this.mech('dry'); },
  magOut() { this.mech('magOut'); },
  magIn() { this.mech('magIn'); },
  rack() { this.mech('rack'); },
  swap() { if (!ac) return; const t = now(); noise(t, .12, { type: 'bandpass', f: 900, q: 1, vol: .12, rev: 0 }); noise(t + .1, .04, { type: 'bandpass', f: 2600, q: 4, vol: .25, rev: 0 }); },
  click() { if (!ac) return; const t = now(); noise(t, .03, { type: 'bandpass', f: 2400, q: 4, vol: .25, rev: 0 }); tone(t, 700, .03, { vol: .05, type: 'triangle' }); },
  hit() { if (!ac) return; const t = now(); tone(t, 1700, .05, { vol: .22, type: 'triangle' }); },
  head() { if (!ac) return; const t = now(); tone(t, 2400, .09, { vol: .25, type: 'triangle' }); tone(t + .04, 3200, .12, { vol: .18, type: 'sine' }); },
  kill() { if (!ac) return; const t = now(); tone(t, 900, .08, { vol: .28, type: 'triangle' }); tone(t + .08, 1500, .16, { vol: .28, type: 'triangle' }); },
  hurt() { if (!ac) return; const t = now(); noise(t, .22, { f: 600, vol: .9, rev: .1 }); tone(t, 160, .2, { vol: .4, type: 'sawtooth', to: 60 }); },
  die() { if (!ac) return; const t = now(); tone(t, 300, .9, { vol: .3, type: 'sawtooth', to: 40, rev: .4 }); },
  beep() { if (!ac) return; tone(now(), 880, .1, { vol: .2 }); },
  win() { if (!ac) return; const t = now(); [523, 659, 784, 1046].forEach((f, i) => tone(t + i * .12, f, .35, { vol: .2, type: 'triangle', rev: .3 })); },
  lose() { if (!ac) return; const t = now(); [392, 330, 262].forEach((f, i) => tone(t + i * .18, f, .5, { vol: .2, type: 'triangle', rev: .3 })); },
};
