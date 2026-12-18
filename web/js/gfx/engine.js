// Motor 3D (Three.js): vitrine do arsenal/personalização e a arma em primeira pessoa (com braços) por cima da câmera.
import * as THREE from 'three';
import { RoomEnvironment } from '../../vendor/three/addons/RoomEnvironment.js';
import { buildWeapon, materials, round, shell12, CURL } from './models.js';
import { Arms } from './arms.js';
import { WEAPONS } from '../catalog.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// pose da arma "no quadril" (espaço da câmera): posição, rotação
const HIP = {
  pistol:  { p: [.12, -.135, -.45], r: [0, .1, .03] },
  smg:     { p: [.15, -.18, -.42], r: [.05, .24, .07] },
  rifle:   { p: [.16, -.19, -.42], r: [.05, .28, .08] },
  shotgun: { p: [.16, -.19, -.44], r: [.05, .26, .08] },
  sniper:  { p: [.17, -.2, -.46],  r: [.05, .24, .08] },
  lmg:     { p: [.17, -.21, -.46], r: [.05, .26, .08] },
  knife:   { p: [.16, -.16, -.42], r: [.0, .2, .05] },
};
// inclinação durante a recarga: [roll, pitch, yaw, x, y, z]
const TILT = {
  mag: [-.55, .3, .1, -.06, .12, .06], ak: [-.55, .3, .1, -.06, .12, .06], mp5: [-.5, .28, .1, -.06, .11, .06], belt: [-.3, .25, .1, -.05, .1, .05],
  bolt: [-.45, .22, .08, -.05, .1, .05], pistol: [-.4, .35, .05, -.03, .08, .03], revolver: [0, .3, .1, -.04, .1, .03], shell: [-.9, .2, .1, -.06, .12, .05], break: [0, .15, .1, -.04, .08, .04],
};
const FLASH = { pistol: .09, smg: .08, rifle: .12, shotgun: .2, sniper: .2, lmg: .13, knife: 0 };

function flashTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,250,220,1)'); r.addColorStop(.2, 'rgba(255,200,90,.9)'); r.addColorStop(.5, 'rgba(255,120,30,.35)'); r.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + Math.random() * .4; g.save(); g.translate(64, 64); g.rotate(a); const gr = g.createLinearGradient(0, 0, 60, 0); gr.addColorStop(0, 'rgba(255,220,140,.9)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -5); g.lineTo(60, 0); g.lineTo(0, 5); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function smokeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(200,200,200,.5)'); r.addColorStop(1, 'rgba(200,200,200,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function beamTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 4; const g = c.getContext('2d');
  const r = g.createLinearGradient(0, 0, 256, 0); r.addColorStop(0, 'rgba(255,40,30,1)'); r.addColorStop(.15, 'rgba(255,40,30,.6)'); r.addColorStop(1, 'rgba(255,40,30,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Gfx {
  constructor() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.setClearColor(0x000000, 0);
    this.canvas = r.domElement; this.canvas.className = 'gl';
    const pm = new THREE.PMREMGenerator(r);
    this.env = pm.fromScene(new RoomEnvironment(), .04).texture;
    this.view = null; this.host = null;
    this.last = performance.now();
    this.preview = new Preview(this); this.fp = new FirstPerson(this);
    const loop = () => { requestAnimationFrame(loop); this.frame(); };
    requestAnimationFrame(loop);
    addEventListener('resize', () => this.resize());
  }
  mount(el, view) {
    this.view = view; this.host = el;
    if (this.canvas.parentNode !== el) el.appendChild(this.canvas);
    this.resize();
  }
  unmount() { this.view = null; this.canvas.remove(); }
  resize() {
    if (!this.host) return;
    const w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, this.view === this.fp ? 1.75 : 2);
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.size = [w, h];
    this.view?.resize(w, h);
  }
  frame() {
    const now = performance.now(), dt = Math.min(.05, (now - this.last) / 1000); this.last = now;
    if (!this.view || !this.host?.isConnected || !this.host.offsetParent && getComputedStyle(this.host).position !== 'fixed') return;
    this.view.update(dt);
    this.renderer.render(this.view.scene, this.view.camera);
  }
}

// ---------- vitrine (arsenal, personalização, tela de vitória) ----------
class Preview {
  constructor(gfx) {
    this.gfx = gfx;
    const s = this.scene = new THREE.Scene();
    s.environment = gfx.env; s.environmentIntensity = 1.0;
    this.camera = new THREE.PerspectiveCamera(22, 2, .01, 30);
    const key = this.key = new THREE.DirectionalLight(0xfff1dc, 3.2); key.position.set(-1.2, 2, 1.6); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .1, far: 6 }); key.shadow.radius = 6; key.shadow.bias = -.0005;
    const rim = new THREE.DirectionalLight(0xd8f0ff, 3.5); rim.position.set(.4, 1.2, -2);
    const top = new THREE.SpotLight(0xffffff, 6, 6, .5, .8); top.position.set(0, 2.2, .6); s.add(top);
    const fill = new THREE.DirectionalLight(0xffc89a, .6); fill.position.set(1.2, -.3, 1.4);
    s.add(key, rim, fill);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: .45 }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; s.add(this.floor);
    this.turn = new THREE.Group(); s.add(this.turn);
    this.yaw = .5; this.auto = true; this.drag = null; this.key_ = null; this.w = null; this.mode = 'browse'; this.frameEl = null; this.fit = { h: .3 };
  }
  show(id, att) {
    const key = id + JSON.stringify(att || {});
    if (this.key_ === key) return;
    this.key_ = key; this.turn.clear();
    const w = this.w = buildWeapon(id, att);
    const box = new THREE.Box3().setFromObject(w.root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = 1 / Math.max(size.x, size.z);
    w.root.scale.setScalar(k); w.root.position.set(-c.x * k, -c.y * k, -c.z * k);
    const holder = this.holder = new THREE.Group(); holder.add(w.root); holder.rotation.y = Math.PI / 2; this.turn.add(holder);
    this.fit = { h: size.y * k };
    this.floor.position.y = -size.y * k / 2 - .04;
    this.layout();
  }
  setFrame(el) { this.frameEl = el; this.layout(); }
  setMode(m) { this.mode = m; if (m === 'smith') { this.yaw = 0; this.auto = false; } else this.auto = true; this.layout(); }
  layout() {
    const sz = this.gfx.size; if (!sz || !this.frameEl || this.gfx.view !== this) return;
    const [W, H] = sz, hr = this.gfx.host.getBoundingClientRect(), fr = this.frameEl.getBoundingClientRect();
    const fw = Math.max(40, fr.width), fh = Math.max(40, fr.height), cx = fr.left - hr.left + fw / 2, cy = fr.top - hr.top + fh / 2;
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2), asp = W / H;
    const d1 = (W / (.92 * fw)) / (2 * t * asp), d2 = this.fit.h * H / (.82 * fh * 2 * t);
    const d = Math.max(d1, d2);
    this.camera.position.set(0, d * .1, d); this.camera.lookAt(0, 0, 0);
    this.camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    this.camera.updateProjectionMatrix();
    this.frame = { W, H };
  }
  bind(el) {
    el.addEventListener('pointerdown', e => { if (this.mode === 'smith') return; this.drag = { x: e.clientX, y: this.yaw }; this.auto = false; });
    addEventListener('pointermove', e => { if (this.drag) this.yaw = this.drag.y + (e.clientX - this.drag.x) * .01; });
    addEventListener('pointerup', () => { if (this.drag) { this.drag = null; setTimeout(() => { if (this.mode !== 'smith') this.auto = true; }, 2500); } });
  }
  resize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.layout(); }
  update(dt) {
    if (this.mode === 'smith') { this.yaw += (0 - this.yaw) * Math.min(1, dt * 5); this.turn.rotation.set(0, -.12 + Math.sin(performance.now() / 2200) * .05, 0); return; }
    if (this.auto) this.yaw += dt * .35;
    this.turn.rotation.set(Math.sin(this.yaw * .7) * .06, Math.sin(this.yaw) * .75, 0);
  }
  // posição na tela (px dentro do canvas) dos encaixes de acessório
  hotspots() {
    if (!this.w || !this.frame) return {};
    this.turn.updateMatrixWorld(true);
    const out = {};
    for (const k in this.w.hot) {
      const v = this.w.hot[k].clone(); this.w.root.localToWorld(v); v.project(this.camera);
      out[k] = [(v.x + 1) / 2 * this.frame.W, (1 - v.y) / 2 * this.frame.H];
    }
    return out;
  }
}

// ---------- primeira pessoa ----------
const tmpM = new THREE.Matrix4(), tmpM2 = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), ONE = V(1, 1, 1);
function poseMat(p) { return new THREE.Matrix4().compose(p.p, p.q, ONE); }
function moved(p, dx, dy, dz = 0) { return { p: p.p.clone().add(V(dx, dy, dz)), q: p.q.clone(), c: p.c }; }
function withCurl(p, c) { return { p: p.p, q: p.q, c }; }
function rotAbout(p, pivot, ang) {
  const q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), ang);
  const pp = p.p.clone().sub(pivot).applyQuaternion(q).add(pivot);
  return { p: pp, q: q.clone().multiply(p.q), c: p.c };
}
function mix(a, b, t) {
  return { p: a.p.clone().lerp(b.p, t), q: a.q.clone().slerp(b.q, t), c: a.c.map((v, i) => lerp(v, b.c[i], t)) };
}
// amostra uma sequência [[t, pose], ...] no instante f
function sample(seq, f) {
  if (f <= seq[0][0]) return seq[0][1];
  for (let i = 1; i < seq.length; i++) if (f <= seq[i][0]) { const [t0, a] = seq[i - 1], [t1, b] = seq[i]; return mix(a, b, ease(seg(f, t0, t1))); }
  return seq[seq.length - 1][1];
}

class FirstPerson {
  constructor(gfx) {
    this.gfx = gfx;
    const s = this.scene = new THREE.Scene();
    s.environment = gfx.env; s.environmentIntensity = .7;
    this.camera = new THREE.PerspectiveCamera(46, 2, .005, 20);
    s.add(this.camera);
    this.hemi = new THREE.HemisphereLight(0xdde6ff, 0x3a3530, 1.1); s.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xfff4e6, 2.4); this.key.position.set(-1, 2, 1); s.add(this.key);
    const rim = new THREE.DirectionalLight(0xffffff, 1.2); rim.position.set(1, .5, -1); s.add(rim);
    this.holder = new THREE.Group(); this.camera.add(this.holder);
    this.arms = new Arms(); this.camera.add(this.arms.group);
    // clarão do disparo
    const ft = flashTexture();
    this.flash = new THREE.Group();
    const fm = new THREE.MeshBasicMaterial({ map: ft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.flashFront = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fm); this.flash.add(this.flashFront);
    for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .8), fm); p.position.z = -.9; p.rotation.set(0, Math.PI / 2, i * Math.PI / 2); p.rotation.order = 'YXZ'; this.flash.add(p); }
    this.flash.visible = false; this.camera.add(this.flash);
    this.flashLight = new THREE.PointLight(0xffa040, 0, 1.2, 2); this.camera.add(this.flashLight);
    // cápsulas, cartuchos de escopeta e fumaça
    const M = materials();
    this.shells = []; const sg = new THREE.CylinderGeometry(.0045, .0045, .028, 10); sg.rotateZ(Math.PI / 2);
    for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(sg, M.brass); m.visible = false; this.camera.add(m); this.shells.push({ m, v: V(0, 0, 0), w: V(0, 0, 0), life: 0 }); }
    this.hulls = []; for (let i = 0; i < 3; i++) { const m = shell12(M); m.visible = false; this.camera.add(m); this.hulls.push({ m, v: V(0, 0, 0), w: V(0, 0, 0), life: 0 }); }
    const smt = smokeTexture();
    this.smoke = []; for (let i = 0; i < 6; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smt, transparent: true, depthWrite: false, opacity: 0 })); sp.visible = false; this.camera.add(sp); this.smoke.push({ sp, life: 0 }); }
    // objetos que a mão esquerda carrega na recarga
    this.props = {
      shell: shell12(M), shells2: (() => { const g = new THREE.Group(); for (const z of [-.012, .012]) { const s = shell12(M); s.position.z = z; g.add(s); } return g; })(),
      loader: (() => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CylinderGeometry(.021, .021, .012, 24).rotateZ(Math.PI / 2), M.black)); g.add(new THREE.Mesh(new THREE.CylinderGeometry(.007, .009, .022, 16).rotateZ(Math.PI / 2).translate(-.016, 0, 0), M.black));
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const r = round(.006, Math.cos(a) * .0142, Math.sin(a) * .0142, M, { r: .0045, l: .04 }); g.add(r); } return g; })(),
    };
    for (const k in this.props) this.props[k].visible = false;
    // laser
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(1, .0016).translate(.5, 0, 0), new THREE.MeshBasicMaterial({ map: beamTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.beam.scale.x = 4; this.beam2 = this.beam.clone(); this.beam2.rotation.x = Math.PI / 2; this.beam.add(this.beam2);
    this.w = null; this.id = null; this.onEvent = null;
    this.st = { ads: 0, adsT: 0, adsSpeed: 12, kick: 0, kickR: 0, kickY: 0, swayX: 0, swayY: 0, vx: 0, vy: 0, bob: 0, t: 0, reload: null, swap: null, fire: null, visible: true, locked: false };
    this.listen();
  }
  listen() {
    let last = null;
    addEventListener('deviceorientation', e => {
      if (e.alpha == null) return;
      if (last) { let da = e.alpha - last.a; if (da > 180) da -= 360; if (da < -180) da += 360; this.st.vx += clamp(da, -8, 8) * .0012; this.st.vy += clamp(e.beta - last.b, -8, 8) * .0012; }
      last = { a: e.alpha, b: e.beta };
    });
    addEventListener('devicemotion', e => { const a = e.acceleration; if (a && a.x != null) this.st.bob = Math.min(1, this.st.bob * .9 + Math.hypot(a.x, a.y, a.z) * .03); });
  }
  emit(name) { try { this.onEvent?.(name); } catch {} }
  equip(id, att, stats, animate = true) {
    const key = id + JSON.stringify(att || {});
    if (this.wkey === key && this.w) { this.stats = stats || this.stats; return; }
    const go = () => {
      this.holder.clear(); this.w = buildWeapon(id, att); this.id = id; this.wkey = key; this.stats = stats || WEAPONS[id];
      this.holder.add(this.w.root);
      this.arms.attach(this.w.frame);
      for (const k in this.props) this.w.frame.add(this.props[k]);
      this.cylT = 0; this.st.locked = false;
      const W = WEAPONS[id];
      this.hip = HIP[W.cat === 'melee' ? 'knife' : W.cat] || HIP.rifle;
      this.st.reload = null; this.st.fire = null;
      if (this.w.laser && this.stats?.laser) this.w.laser.add(this.beam);
      this.st.adsSpeed = 3.2 / Math.max(.1, this.stats?.adsTime || .25);
      this.homeHands(true);
    };
    if (!this.w || !animate) { go(); return; }
    this.st.swap = { t: 0, dur: .5, go, done: false };
  }
  homeHands() {
    const A = this.w.anchors;
    this.arms.R.set(A.R.p, A.R.q, A.R.c);
    if (A.L) this.arms.L.set(A.L.p, A.L.q, A.L.c);
  }
  setAds(on) { this.st.adsT = on ? 1 : 0; }
  ambient(rgb) {
    const [r, g, b] = rgb.map(v => v / 255), lum = .2126 * r + .7152 * g + .0722 * b;
    this.hemi.color.setRGB(r * .8 + .3, g * .8 + .3, b * .8 + .3); this.hemi.groundColor.setRGB(r * .4, g * .4, b * .4);
    this.hemi.intensity = .5 + lum * 1.4; this.key.intensity = 1.2 + lum * 2.4; this.scene.environmentIntensity = .35 + lum * .8;
  }
  // tiro: empty = acabou a munição (ferrolho da pistola fica aberto)
  fire({ empty = false } = {}) {
    const W = WEAPONS[this.id], S = this.stats || W, st = this.st;
    const k = { pistol: [.035, .11], smg: [.018, .035], rifle: [.026, .05], shotgun: [.06, .16], sniper: [.07, .14], lmg: [.02, .04], melee: [0, 0] }[W.cat];
    const rec = clamp((S.recoil || 1) / (W.recoil || 1), .4, 1.6);
    const m = this.id === 'python' ? [.05, .2] : this.id === 'm110' ? [.04, .08] : k;
    st.kick += m[0] * rec; st.kickR += m[1] * rec * (1 - st.ads * .5); st.kickY += (Math.random() - .5) * m[1] * .4 * rec;
    st.fire = { t: 0, empty };
    if (this.w.parts.cyl) this.cylT -= Math.PI / 3;
    if (W.melee) return;
    if (empty && this.w.parts.slide) st.locked = true;
    const fl = (FLASH[W.cat] || .1) * (S.flash ?? 1) * (1 - st.ads * .35);
    if (fl > .01) {
      this.flash.visible = true; this.flash.scale.setScalar(fl); this.flashFront.rotation.z = Math.random() * 6.28;
      this.flashT = .045; this.flashLight.intensity = 5 * Math.min(1, (S.flash ?? 1) * 1.5);
    }
    this.w.muzzle.updateWorldMatrix(true, false);
    const mp = V(0, 0, 0); this.w.muzzle.getWorldPosition(mp); this.camera.worldToLocal(mp);
    this.flash.position.copy(mp); this.flashLight.position.copy(mp);
    const sm = this.smoke.find(x => x.life <= 0) || this.smoke[0]; sm.life = .9; sm.sp.position.copy(mp); sm.sp.scale.setScalar(.03); sm.sp.visible = true;
    if (!['python', 'izh43', 'awm', 'r870'].includes(this.id)) this.ejectShell();
  }
  ejectShell(kind = 'brass') {
    const pool = kind === 'hull' ? this.hulls : this.shells;
    const sh = pool.find(x => x.life <= 0) || pool[0];
    this.w.eject.updateWorldMatrix(true, false);
    const p = V(0, 0, 0); this.w.eject.getWorldPosition(p); this.camera.worldToLocal(p);
    sh.m.position.copy(p); sh.m.visible = true; sh.life = .8;
    const cat = WEAPONS[this.id].cat;
    if (kind === 'brass') sh.m.scale.setScalar(cat === 'pistol' || cat === 'smg' ? .75 : this.id === 'awm' ? 1.4 : 1);
    sh.v.set(.9 + Math.random() * .6, 1 + Math.random() * .6, .2 + Math.random() * .3); sh.w.set(Math.random() * 30, Math.random() * 30, 0);
    return sh;
  }
  // recarga: kind = tipo (catálogo), dur em ms, empty = estava sem bala, n = cartuchos (escopeta)
  reload(o) {
    if (!this.w) return;
    this.st.reload = { t: 0, dur: o.dur / 1000, kind: o.kind, empty: o.empty, n: o.n || 1, fired: {} };
    this.st.fire = null;
    this.st.locked = this.st.locked && o.empty;
  }
  cancelReload() { if (this.st.reload) { this.st.reload = null; this.homeHands(); for (const k in this.props) this.props[k].visible = false; } }
  hide(h) { this.st.visible = !h; }
  resize(w, h) { this.camera.aspect = w / h; this.camera.fov = w / h < 1.2 ? 58 : 40; this.camera.updateProjectionMatrix(); }

  update(dt) {
    const st = this.st; st.t += dt;
    if (!this.w) return;
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) { this.flash.visible = false; this.flashLight.intensity = 0; } }
    for (const pool of [this.shells, this.hulls]) for (const sh of pool) if (sh.life > 0) { sh.life -= dt; sh.v.y -= 9.8 * dt * .35; sh.m.position.addScaledVector(sh.v, dt * .35); sh.m.rotation.x += sh.w.x * dt; sh.m.rotation.y += sh.w.y * dt; if (sh.life <= 0) sh.m.visible = false; }
    for (const s of this.smoke) if (s.life > 0) { s.life -= dt; s.sp.position.y += dt * .03; s.sp.scale.multiplyScalar(1 + dt * 1.8); s.sp.material.opacity = Math.max(0, s.life) * .35; if (s.life <= 0) s.sp.visible = false; }
    st.ads += (st.adsT - st.ads) * Math.min(1, dt * st.adsSpeed);
    st.kick *= Math.exp(-dt * 14); st.kickR *= Math.exp(-dt * 11); st.kickY *= Math.exp(-dt * 10);
    st.swayX += (st.vx - st.swayX) * Math.min(1, dt * 8); st.swayY += (st.vy - st.swayY) * Math.min(1, dt * 8); st.vx *= Math.exp(-dt * 6); st.vy *= Math.exp(-dt * 6);
    const breathe = (1 - st.ads * .85), bobA = st.bob * breathe;
    const H = this.hip, a = ease(clamp(st.ads, 0, 1));
    const sight = this.w.sight;
    const adsP = [-sight.x, -sight.y, -this.w.eye - sight.z];
    let px = lerp(H.p[0], adsP[0], a), py = lerp(H.p[1], adsP[1], a), pz = lerp(H.p[2], adsP[2], a);
    let rx = lerp(H.r[0], 0, a), ry = lerp(H.r[1], 0, a), rz = lerp(H.r[2], 0, a);
    px += Math.sin(st.t * 1.3) * .002 * breathe - clamp(st.swayX, -.04, .04) * breathe + Math.sin(st.t * 9) * .006 * bobA;
    py += Math.sin(st.t * 2.1) * .0025 * breathe + clamp(st.swayY, -.04, .04) * breathe + Math.abs(Math.cos(st.t * 9)) * .006 * bobA;
    pz += st.kick; rx += st.kickR; ry += st.kickY + clamp(st.swayX, -.05, .05) * 1.5 * breathe;
    if (st.swap) {
      st.swap.t += dt; const f = st.swap.t / st.swap.dur;
      if (f >= .5 && !st.swap.done) { st.swap.done = true; st.swap.go(); }
      const d = f < .5 ? ease(f * 2) : 1 - ease((f - .5) * 2); py -= d * .25; rx -= d * .6;
      if (f >= 1) st.swap = null;
    }
    // peças em repouso
    const P = this.w.parts, A = this.w.anchors;
    for (const k in P) { const o = P[k]; o.position.copy(o.userData.base); o.rotation.copy(o.userData.baseR); o.scale.copy(o.userData.baseS); o.visible = true; }
    for (const k in this.props) this.props[k].visible = false;
    let L = A.L, R = A.R, showL = !!A.L;
    // tiro (peças e mãos)
    const fr = this.fireAnim(dt);
    if (fr?.R) R = fr.R; if (fr?.L) L = fr.L;
    // recarga
    if (st.reload) {
      const r = st.reload; r.t += dt;
      const out = this.reloadAnim(r);
      if (out) { if (out.L) L = out.L; if (out.R) R = out.R; rz += out.rz || 0; rx += out.rx || 0; ry += out.ry || 0; py += out.py || 0; px += out.px || 0; pz += out.pz || 0; }
      if (r.t >= r.dur) { st.reload = null; st.locked = false; }
    }
    if (st.locked && P.slide) P.slide.position.x = P.slide.userData.base.x - .028;
    // faca: estocada
    if (WEAPONS[this.id].melee && st.fire) { const f = st.fire.t / .35; const s = f < .4 ? ease(f / .4) : 1 - ease((f - .4) / .6); pz -= s * .18; px -= s * .07; rx -= s * .5; ry += s * .3; }
    const root = this.w.root;
    root.position.set(px, py, pz); root.rotation.set(rx, ry, rz);
    // mãos
    const trig = st.fire && st.fire.t < .12 ? 1 : 0;
    this.arms.R.set(R.p, R.q, trig && R === A.R ? R.c.map((v, i) => i === 1 ? v + .18 : v) : R.c);
    if (showL && L) this.arms.L.set(L.p, L.q, L.c);
    this.holder.visible = st.visible; this.arms.group.visible = st.visible;
    root.updateMatrixWorld(true);
    this.arms.update(this.camera, showL && st.visible);
    if (this.beam.parent) this.beam.visible = st.ads < .5;
  }

  // animações depois do tiro (ferrolho, pump, cão, ferrolho manual)
  fireAnim(dt) {
    const st = this.st, P = this.w.parts, A = this.w.anchors, id = this.id;
    if (P.cyl) P.cyl.rotation.x += (this.cylT - P.cyl.rotation.x) * Math.min(1, dt * 18);
    if (!st.fire) return null;
    const t = st.fire.t += dt;
    if (t > 1.4) { st.fire = null; return null; }
    const pulse = (t0, up, down, amt) => t < t0 ? 0 : t < t0 + up ? (t - t0) / up * amt : t < t0 + up + down ? (1 - (t - t0 - up) / down) * amt : 0;
    if (P.slide && !st.locked) P.slide.position.x -= pulse(0, .03, .07, .028);
    if (P.hammer) P.hammer.rotation.z = -.5 * (1 - ease(seg(t, 0, .25)));
    if (P.trigger) P.trigger.rotation.z = -.15 * (t < .1 ? 1 : 0);
    if (id === 'ak47' && P.bolt) P.bolt.position.x -= pulse(0, .025, .06, .1);
    if (id === 'r870') {   // bombeia a telha (mão esquerda vai junto)
      const b = pulse(.2, .16, .18, .085); P.pump.position.x -= b;
      if (t > .3 && !st.fire.ej) { st.fire.ej = 1; this.ejectShell('hull'); this.emit('pump'); }
      return { L: moved(A.L, -b, 0) };
    }
    if (id === 'awm' && A.bolt) {   // ferrolho manual com a mão direita
      const f = (t - .25) / 1.0;
      const toBolt = ease(seg(f, 0, .18)) * (1 - ease(seg(f, .85, 1)));
      const up = ease(seg(f, .18, .3)) * (1 - ease(seg(f, .65, .76)));
      const back = ease(seg(f, .3, .45)) * (1 - ease(seg(f, .5, .65)));
      P.bolt.rotation.x = up * 1.1; P.bolt.position.x -= back * .09;
      if (f > .38 && !st.fire.ej) { st.fire.ej = 1; this.ejectShell(); this.emit('boltOpen'); }
      if (f > .62 && !st.fire.cl) { st.fire.cl = 1; this.emit('boltClose'); }
      const bp = moved(A.bolt, -back * .09, up * .03, 0);
      return { R: mix(A.R, bp, toBolt) };
    }
    return null;
  }

  // recargas por tipo de arma (mãos, carregador, peças)
  reloadAnim(r) {
    const A = this.w.anchors, P = this.w.parts, f = clamp(r.t / r.dur, 0, 1), ev = (name, at) => { if (f >= at && !r.fired[name + at]) { r.fired[name + at] = 1; this.emit(name); } };
    const tilt = ease(seg(f, 0, .12)) * (1 - ease(seg(f, .86, 1)));
    const T = this.tilt || TILT[r.kind] || TILT.mag;   // arma gira para mostrar o encaixe do carregador
    const out = { rz: tilt * T[0], rx: tilt * T[1], ry: tilt * T[2], px: tilt * T[3], py: tilt * T[4], pz: tilt * T[5] };
    const kind = r.kind, home = A.L;
    const carry = (pose, grab) => {   // o carregador acompanha a mão (mesmo deslocamento desde a pega)
      if (!P.mag) return; const b = P.mag.userData;
      tmpM.compose(b.base, tmpQ.setFromEuler(b.baseR), b.baseS);
      poseMat(pose).multiply(tmpM2.copy(poseMat(grab)).invert()).multiply(tmpM).decompose(P.mag.position, P.mag.quaternion, P.mag.scale);
    };
    const magSwap = (t0, t1, grab, extra) => {   // tira e põe o carregador entre t0 e t1 (frações)
      const d = t1 - t0, T = x => t0 + x * d;
      const below = moved(grab, 0, -.05, 0), dropV = A.magDrop || [0, -.5, 0];
      const off = moved(grab, dropV[0] - (A.magWell?.[0] ?? 0) + .0, dropV[1] + .1, dropV[2]);
      let rock = grab; if (A.magRock) rock = rotAbout(grab, V(A.magWell[0] + .03, A.magWell[1], 0), .45);
      const seq = [[T(0), extra?.from || home], [T(.16), grab], [T(.22), grab], ...(A.magRock ? [[T(.3), rock]] : []), [T(.44), moved(rock, 0, -.12, -.03)], [T(.55), off], [T(.6), off], [T(.78), A.magRock ? rock : below], [T(.86), grab], [T(.9), withCurl(moved(grab, 0, .006, 0), CURL.open)]];
      const L = sample(seq, f);
      if (f > T(.2) && f < T(.88)) carry(L, grab);
      if (f > T(.5) && f < T(.62)) P.mag.visible = false;   // trocou de carregador fora da tela
      ev('magOut', T(.22)); ev('magIn', T(.86));
      return L;
    };
    if (kind === 'mag' || kind === 'ak' || kind === 'bolt' && !r.empty) {
      const end = r.empty ? .66 : .86;
      let L = magSwap(0, end, A.mag);
      if (f > end) {
        if (r.empty && (A.ch || A.bolt)) {
          if (kind === 'bolt') { L = sample([[end, A.mag], [1, home]], f); out.R = this.boltCycle(seg(f, end, .98)); }
          else {
            const pulled = moved(A.ch, ...A.chPull);
            L = sample([[end, A.mag], [end + .08, A.ch], [end + .15, pulled], [end + .19, pulled], [end + .22, A.ch], [.98, home]], f);
            const k = seg(f, end + .08, end + .15) * (1 - seg(f, end + .19, end + .21));
            if (P.bolt) P.bolt.position.x += A.chPull[0] * k;
            ev('rack', end + .15);
          }
        } else L = sample([[end, A.mag], [.98, home]], f);
      }
      out.L = L;
      return out;
    }
    if (kind === 'bolt') {   // AWM vazia: troca carregador + manobra o ferrolho
      out.L = f < .66 ? magSwap(0, .66, A.mag) : sample([[.66, A.mag], [.9, home]], f);
      if (f > .62) out.R = this.boltCycle(seg(f, .62, .98));
      return out;
    }
    if (kind === 'mp5') {   // "HK slap": trava o manejo atrás, troca, bate para soltar
      const ch = A.ch, pulled = moved(ch, ...A.chPull), locked = moved(pulled, 0, .012, 0);
      const k = r.empty ? 1 : 0;
      if (!k) { out.L = magSwap(0, .9, A.mag); if (f > .9) out.L = sample([[.9, A.mag], [1, home]], f); return out; }
      let L;
      if (f < .26) L = sample([[0, home], [.08, ch], [.16, pulled], [.2, locked], [.26, A.mag]], f);
      else if (f < .76) L = magSwap(.22, .76, A.mag, { from: locked });
      else L = sample([[.76, A.mag], [.82, locked], [.86, withCurl(moved(ch, -.01, .0, -.01), CURL.open)], [.96, home]], f);
      const back = f < .16 ? seg(f, .08, .16) : f < .85 ? 1 : 1 - seg(f, .85, .87);
      if (P.bolt) { P.bolt.position.x += A.chPull[0] * back; P.bolt.rotation.x = f > .2 && f < .85 ? -.25 : 0; }
      ev('rack', .16); ev('slap', .86);
      out.L = L; return out;
    }
    if (kind === 'pistol') {
      const well = A.magWell, inPose = underL(well[0] + .01, well[1] - .004, .0);
      const offP = moved(inPose, -.05, -.32, -.05), below = moved(inPose, 0, -.06, 0);
      let L = sample([[0, home], [.12, moved(home, -.06, -.25, -.04)], [.3, offP], [.5, below], [.6, inPose], [.64, withCurl(moved(inPose, 0, .006, 0), CURL.open)]], f);
      // carregador velho cai sozinho, o novo vem na mão
      if (f > .08 && f < .3) { const g = seg(f, .08, .3); P.mag.position.y -= g * g * .4; P.mag.visible = g < .9; }
      else if (f >= .3 && f < .6) carry(L, inPose);
      ev('magOut', .08); ev('magIn', .6);
      if (f > .64) {
        if (r.empty) {
          const pulled = moved(A.ch, ...A.chPull);
          L = sample([[.64, inPose], [.74, A.ch], [.8, pulled], [.83, A.ch], [.96, home]], f);
          ev('rack', .8);
          if (f > .74 && f < .83) this.st.locked = f < .8;
        } else L = sample([[.64, inPose], [.9, home]], f);
      }
      out.L = L; return out;
    }
    if (kind === 'revolver') {
      const crane = P.crane, ld = A.load;
      const open = ease(seg(f, .1, .2)) * (1 - ease(seg(f, .7, .78)));
      crane.rotation.x = -open * 1.25;
      out.rx = ease(seg(f, .2, .3)) * .7 * (1 - ease(seg(f, .34, .42))) - ease(seg(f, .36, .44)) * .25 * (1 - ease(seg(f, .7, .8)));
      out.rz = open * .25;
      const off = moved(ld, -.08, -.3, -.05);
      const L = sample([[0, home], [.1, ld], [.2, moved(ld, 0, 0, -.03)], [.3, withCurl(moved(ld, -.02, .01, -.02), CURL.open)], [.36, ld], [.46, off], [.54, off], [.66, moved(ld, -.035, .0, .0)], [.72, ld], [.8, withCurl(moved(ld, 0, 0, .01), CURL.open)], [.95, home]], f);
      if (f > .32 && !r.fired.ej) { r.fired.ej = 1; for (let i = 0; i < 6; i++) { const s = this.ejectShell(); s.v.set(-.3 + Math.random() * .2, -.6 - Math.random() * .4, Math.random() * .2 - .1); } }
      if (f > .5 && f < .7) { const pr = this.props.loader; pr.visible = true; pr.position.copy(L.p).add(V(.03, .02, .04).applyQuaternion(L.q)); pr.quaternion.identity(); }
      ev('open', .14); ev('eject', .3); ev('load', .68); ev('close', .76);
      out.L = L; return out;
    }
    if (kind === 'shell') {   // um cartucho por vez pela janela de baixo
      const S = this.stats, t = r.t, t0 = (S.reloadStart || 350) / 1000, per = (S.reload || 450) / 1000, n = r.n;
      const ld = A.load, port = moved(ld, A.loadIn[0] - ld.p.x + .0, .045, .02), off = moved(ld, -.04, -.22, -.04);

      let L;
      if (t < t0) L = sample([[0, home], [1, off]], t / t0);
      else if (t < t0 + n * per) {
        const i = Math.floor((t - t0) / per), u = (t - t0 - i * per) / per;
        L = sample([[0, off], [.45, ld], [.62, port], [.7, withCurl(port, CURL.open)], [1, off]], u);
        if (u < .64) { const s = this.props.shell; s.visible = true; s.position.copy(L.p).add(V(.06, .03, .02).applyQuaternion(L.q)); s.quaternion.copy(L.q).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2)); }
        if (u > .62 && !r.fired['s' + i]) { r.fired['s' + i] = 1; this.emit('shell'); }
      } else {
        const u = (t - t0 - n * per) / Math.max(.05, r.dur - t0 - n * per);
        if (r.empty) {
          L = sample([[0, off], [.4, home], [.55, moved(home, -.085, 0)], [.75, home], [1, home]], u);
          const b = u > .4 && u < .75 ? Math.sin((u - .4) / .35 * Math.PI) * .085 : 0; P.pump.position.x -= b;
          if (u > .55 && !r.fired.pump) { r.fired.pump = 1; this.emit('pump'); }
        } else L = sample([[0, off], [1, home]], u);
      }
      out.L = L; return out;
    }
    if (kind === 'break') {
      const br = P.barrels, ld = A.load, open = ease(seg(f, .06, .16)) * (1 - ease(seg(f, .74, .82)));
      br.rotation.z = -open * .55;
      out.rx = -open * .12;
      const off = moved(ld, -.06, -.25, -.06);
      const L = sample([[0, home], [.08, moved(home, 0, -.02)], [.24, off], [.4, off], [.56, ld], [.64, moved(ld, .03, .02, .0)], [.7, withCurl(moved(home, -.04, -.01), CURL.sup)], [.82, home]], f);
      if (f > .18 && !r.fired.ej) { r.fired.ej = 1; for (const dz of [-.01, .01]) { const s = this.ejectShell('hull'); s.v.set(-1.2, 1.4, dz * 20); } }
      if (f > .38 && f < .62) { const s = this.props.shells2; s.visible = true; s.position.copy(L.p).add(V(.07, .03, .03).applyQuaternion(L.q)); s.quaternion.copy(L.q); }
      ev('open', .12); ev('load', .62); ev('close', .8);
      out.L = L; return out;
    }
    if (kind === 'belt') {
      const cov = P.cover, open = ease(seg(f, .08, .16)) * (1 - ease(seg(f, .7, .78)));
      cov.rotation.z = open * 1.0;
      let L;
      if (f < .2) L = sample([[0, home], [.07, A.cover], [.16, moved(A.cover, -.02, .06)], [.2, A.mag]], f);
      else if (f < .66) L = magSwap(.14, .66, A.mag, { from: moved(A.cover, -.02, .06) });
      else L = sample([[.66, A.mag], [.7, moved(A.cover, -.02, .06)], [.78, A.cover], ...(r.empty ? [[.84, A.ch], [.9, moved(A.ch, ...A.chPull)], [.92, A.ch]] : []), [.98, home]], f);
      if (P.belt) P.belt.visible = f < .3 || f > .64;
      if (r.empty && P.bolt) P.bolt.position.x += A.chPull[0] * seg(f, .84, .9) * (1 - seg(f, .9, .92));
      ev('cover', .12); ev('close', .76); if (r.empty) ev('rack', .9);
      out.L = L; return out;
    }
    return out;
  }
  // ferrolho manual (mão direita), u de 0 a 1
  boltCycle(u) {
    const A = this.w.anchors, P = this.w.parts;
    const toBolt = ease(seg(u, 0, .2)) * (1 - ease(seg(u, .85, 1)));
    const up = ease(seg(u, .2, .32)) * (1 - ease(seg(u, .66, .76)));
    const back = ease(seg(u, .32, .46)) * (1 - ease(seg(u, .5, .64)));
    P.bolt.rotation.x = up * 1.1; P.bolt.position.x -= back * .09;
    const r = this.st.reload; if (r) { if (u > .4 && !r.fired.bo) { r.fired.bo = 1; this.emit('boltOpen'); } if (u > .62 && !r.fired.bc) { r.fired.bc = 1; this.emit('boltClose'); } }
    return mix(A.R, moved(A.bolt, -back * .09, up * .03, 0), toBolt);
  }
}
// pose de "palma para cima" (usada para empurrar o carregador da pistola)
function underL(x, y, R) {
  const X = V(0, .15, 1), Y = V(0, -1, .15);
  X.normalize(); Y.sub(X.clone().multiplyScalar(Y.dot(X))).normalize();
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, new THREE.Vector3().crossVectors(X, Y)));
  return { p: V(x, y - R - .014, -.06), q, c: CURL.sup.slice() };
}
