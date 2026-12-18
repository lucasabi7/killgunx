// Motor 3D (Three.js): vitrine do arsenal e a arma em primeira pessoa por cima da câmera.
import * as THREE from 'three';
import { RoomEnvironment } from '../../vendor/three/addons/RoomEnvironment.js';
import { buildWeapon } from './models.js';
import { WEAPONS } from '../catalog.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

// pose da arma "no quadril" por tipo (espaço da câmera): posição, rotação
const HIP = {
  pistol:  { p: [.14, -.16, -.43],  r: [.05, .05, .06] },
  smg:     { p: [.17, -.2, -.48],   r: [.03, .08, .03] },
  rifle:   { p: [.18, -.215, -.52], r: [.03, .07, .03] },
  shotgun: { p: [.18, -.215, -.52], r: [.03, .07, .03] },
  sniper:  { p: [.19, -.225, -.56], r: [.03, .06, .03] },
  lmg:     { p: [.19, -.23, -.54],  r: [.03, .07, .04] },
  knife:   { p: [.17, -.16, -.4],   r: [.35, .25, -.5] },
};
const FLASH = { pistol: .09, magnum: .14, smg: .08, rifle: .12, dmr: .15, sniper: .2, shotgun: .2, lmg: .13, knife: 0 };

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
    this.view?.resize(w, h);
  }
  frame() {
    const now = performance.now(), dt = Math.min(.05, (now - this.last) / 1000); this.last = now;
    if (!this.view || !this.host?.isConnected || !this.host.offsetParent && getComputedStyle(this.host).position !== 'fixed') return;
    this.view.update(dt);
    this.renderer.render(this.view.scene, this.view.camera);
  }
}

// ---------- vitrine (arsenal, tela de vitória) ----------
class Preview {
  constructor(gfx) {
    this.gfx = gfx;
    const s = this.scene = new THREE.Scene();
    s.environment = gfx.env; s.environmentIntensity = 1.0;
    this.camera = new THREE.PerspectiveCamera(30, 2, .01, 20);
    this.camera.position.set(0, .12, 1.9); this.camera.lookAt(0, 0, 0);
    const key = new THREE.DirectionalLight(0xfff1dc, 3.2); key.position.set(-1.2, 2, 1.6); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .1, far: 6 }); key.shadow.radius = 6; key.shadow.bias = -.0005;
    const rim = new THREE.DirectionalLight(0xd8f0ff, 3.5); rim.position.set(.4, 1.2, -2);
    const top = new THREE.SpotLight(0xffffff, 6, 6, .5, .8); top.position.set(0, 2.2, .6); s.add(top);
    const fill = new THREE.DirectionalLight(0xffc89a, .5); fill.position.set(1.2, -.3, 1.4);
    s.add(key, rim, fill);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: .45 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -.3; floor.receiveShadow = true; s.add(floor);
    this.turn = new THREE.Group(); s.add(this.turn);
    this.yaw = .5; this.auto = true; this.drag = null; this.id = null;
  }
  show(id) {
    if (this.id === id) return;
    this.id = id; this.turn.clear();
    const w = buildWeapon(WEAPONS[id]?.model || id);
    const box = new THREE.Box3().setFromObject(w.root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = 1.55 / Math.max(size.x, size.z, size.y * 2.6);
    w.root.scale.setScalar(k); w.root.position.set(-c.x * k, -c.y * k, -c.z * k);
    const holder = new THREE.Group(); holder.add(w.root); holder.rotation.y = Math.PI / 2; this.turn.add(holder);
  }
  bind(el) {
    el.addEventListener('pointerdown', e => { this.drag = { x: e.clientX, y: this.yaw }; this.auto = false; });
    addEventListener('pointermove', e => { if (this.drag) this.yaw = this.drag.y + (e.clientX - this.drag.x) * .01; });
    addEventListener('pointerup', () => { if (this.drag) { this.drag = null; setTimeout(() => this.auto = true, 2500); } });
  }
  resize(w, h) { this.camera.aspect = w / h; this.camera.fov = w / h < 1.2 ? 42 : 30; this.camera.updateProjectionMatrix(); }
  update(dt) {
    if (this.auto) this.yaw += dt * .35;
    this.turn.rotation.set(Math.sin(this.yaw * .7) * .08, Math.sin(this.yaw) * .9, 0);
  }
}

// ---------- primeira pessoa ----------
class FirstPerson {
  constructor(gfx) {
    this.gfx = gfx;
    const s = this.scene = new THREE.Scene();
    s.environment = gfx.env; s.environmentIntensity = .7;
    this.camera = new THREE.PerspectiveCamera(42, 2, .005, 20);
    s.add(this.camera);
    this.hemi = new THREE.HemisphereLight(0xdde6ff, 0x3a3530, 1.1); s.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xfff4e6, 2.4); this.key.position.set(-1, 2, 1); s.add(this.key);
    const rim = new THREE.DirectionalLight(0xffffff, 1.2); rim.position.set(1, .5, -1); s.add(rim);
    this.holder = new THREE.Group(); this.camera.add(this.holder);
    // clarão do disparo
    const ft = flashTexture();
    this.flash = new THREE.Group();
    const fm = new THREE.MeshBasicMaterial({ map: ft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.flashFront = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fm); this.flash.add(this.flashFront);
    for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .8), fm); p.position.z = -.9; p.rotation.set(0, Math.PI / 2, i * Math.PI / 2); p.rotation.order = 'YXZ'; this.flash.add(p); }
    this.flash.visible = false; this.camera.add(this.flash);
    this.flashLight = new THREE.PointLight(0xffa040, 0, 1.2, 2); this.camera.add(this.flashLight);
    // cápsulas e fumaça
    this.shells = []; const sg = new THREE.CylinderGeometry(.0045, .0045, .028, 10); sg.rotateZ(Math.PI / 2);
    const sm = new THREE.MeshStandardMaterial({ color: 0xc49a45, metalness: 1, roughness: .3 });
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(sg, sm); m.visible = false; this.camera.add(m); this.shells.push({ m, v: new THREE.Vector3(), w: new THREE.Vector3(), life: 0 }); }
    const smt = smokeTexture();
    this.smoke = []; for (let i = 0; i < 6; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smt, transparent: true, depthWrite: false, opacity: 0 })); sp.visible = false; this.camera.add(sp); this.smoke.push({ sp, life: 0 }); }
    this.w = null; this.id = null;
    this.st = { ads: 0, adsT: 0, kick: 0, kickR: 0, kickY: 0, swayX: 0, swayY: 0, vx: 0, vy: 0, bob: 0, t: 0, reload: null, swap: null, fire: null, visible: true };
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
  equip(id, animate = true) {
    if (this.id === id && this.w) return;
    const go = () => {
      this.holder.clear(); this.w = buildWeapon(WEAPONS[id].model || id); this.id = id; this.holder.add(this.w.root);
      for (const k in this.w.parts) this.w.parts[k].userData.base = this.w.parts[k].position.clone();
      this.cylT = 0;
      const W = WEAPONS[id];
      this.hip = HIP[W.cat === 'melee' ? 'knife' : W.cat] || HIP.rifle;
      if (id === 'magnum') this.hip = HIP.pistol;
      this.st.reload = null;
    };
    if (!this.w || !animate) { go(); return; }
    this.st.swap = { t: 0, dur: .45, go, done: false };
  }
  setAds(on) { this.st.adsT = on ? 1 : 0; }
  // luz da cena acompanha a cor média da câmera (a arma "pertence" ao ambiente)
  ambient(rgb) {
    const [r, g, b] = rgb.map(v => v / 255), lum = .2126 * r + .7152 * g + .0722 * b;
    this.hemi.color.setRGB(r * .8 + .3, g * .8 + .3, b * .8 + .3); this.hemi.groundColor.setRGB(r * .4, g * .4, b * .4);
    this.hemi.intensity = .5 + lum * 1.4; this.key.intensity = 1.2 + lum * 2.4; this.scene.environmentIntensity = .35 + lum * .8;
  }
  fire() {
    const W = WEAPONS[this.id], st = this.st;
    const k = { pistol: [.035, .11], smg: [.018, .035], rifle: [.026, .05], shotgun: [.06, .16], sniper: [.07, .14], lmg: [.02, .04], melee: [0, 0] }[W.cat];
    const m = this.id === 'magnum' ? [.05, .2] : this.id === 'dmr' ? [.04, .08] : k;
    st.kick += m[0]; st.kickR += m[1] * (1 - st.ads * .5); st.kickY += (Math.random() - .5) * m[1] * .4;
    st.fire = { t: 0 };
    if (this.w.parts.cyl) this.cylT -= Math.PI / 3;
    if (W.melee) return;
    // clarão
    const s = (FLASH[this.id] || FLASH[W.cat] || .1) * (1 - st.ads * .35);
    this.flash.visible = true; this.flash.scale.setScalar(s); this.flashFront.rotation.z = Math.random() * 6.28;
    this.flashT = .045; this.flashLight.intensity = 5;
    this.w.muzzle.updateWorldMatrix(true, false);
    const mp = new THREE.Vector3(); this.w.muzzle.getWorldPosition(mp); this.camera.worldToLocal(mp);
    this.flash.position.copy(mp); this.flashLight.position.copy(mp);
    // fumaça
    const sm = this.smoke.find(x => x.life <= 0) || this.smoke[0]; sm.life = .9; sm.sp.position.copy(mp); sm.sp.scale.setScalar(.03); sm.sp.visible = true;
    // cápsula
    if (!['magnum', 'coach'].includes(this.id) && (this.id !== 'longbow')) this.ejectShell();
  }
  ejectShell() {
    const sh = this.shells.find(x => x.life <= 0) || this.shells[0];
    this.w.eject.updateWorldMatrix(true, false);
    const p = new THREE.Vector3(); this.w.eject.getWorldPosition(p); this.camera.worldToLocal(p);
    sh.m.position.copy(p); sh.m.visible = true; sh.life = .8;
    sh.m.scale.setScalar(WEAPONS[this.id].cat === 'pistol' || this.id === 'vx9' ? .75 : this.id === 'breacher' ? 1.6 : 1);
    sh.v.set(.9 + Math.random() * .6, 1 + Math.random() * .6, .2 + Math.random() * .3); sh.w.set(Math.random() * 30, Math.random() * 30, 0);
  }
  reload(ms) { if (!this.w) return; this.st.reload = { t: 0, dur: ms / 1000 }; }
  cancelReload() { this.st.reload = null; }
  hide(h) { this.st.visible = !h; }
  resize(w, h) { this.camera.aspect = w / h; this.camera.fov = w / h < 1.2 ? 62 : 46; this.camera.updateProjectionMatrix(); }

  update(dt) {
    const st = this.st; st.t += dt;
    if (!this.w) return;
    // flash/luz
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) { this.flash.visible = false; this.flashLight.intensity = 0; } }
    for (const sh of this.shells) if (sh.life > 0) { sh.life -= dt; sh.v.y -= 9.8 * dt * .35; sh.m.position.addScaledVector(sh.v, dt * .35); sh.m.rotation.x += sh.w.x * dt; sh.m.rotation.y += sh.w.y * dt; if (sh.life <= 0) sh.m.visible = false; }
    for (const s of this.smoke) if (s.life > 0) { s.life -= dt; s.sp.position.y += dt * .03; s.sp.scale.multiplyScalar(1 + dt * 1.8); s.sp.material.opacity = Math.max(0, s.life) * .35; if (s.life <= 0) s.sp.visible = false; }
    // mira
    st.ads += (st.adsT - st.ads) * Math.min(1, dt * 12);
    // recuo e balanço (molas)
    st.kick *= Math.exp(-dt * 14); st.kickR *= Math.exp(-dt * 11); st.kickY *= Math.exp(-dt * 10);
    st.swayX += (st.vx - st.swayX) * Math.min(1, dt * 8); st.swayY += (st.vy - st.swayY) * Math.min(1, dt * 8); st.vx *= Math.exp(-dt * 6); st.vy *= Math.exp(-dt * 6);
    const breathe = (1 - st.ads * .85), bobA = st.bob * breathe;
    const H = this.hip, a = ease(st.ads);
    const sight = this.w.sight;
    const adsP = [-sight.x, -sight.y, -(.2 + (WEAPONS[this.id].scope ? .02 : 0)) - sight.z];
    let px = lerp(H.p[0], adsP[0], a), py = lerp(H.p[1], adsP[1], a), pz = lerp(H.p[2], adsP[2], a);
    let rx = lerp(H.r[0], 0, a), ry = lerp(H.r[1], 0, a), rz = lerp(H.r[2], 0, a);
    px += Math.sin(st.t * 1.3) * .002 * breathe - clamp(st.swayX, -.04, .04) * breathe + Math.sin(st.t * 9) * .006 * bobA;
    py += Math.sin(st.t * 2.1) * .0025 * breathe + clamp(st.swayY, -.04, .04) * breathe + Math.abs(Math.cos(st.t * 9)) * .006 * bobA;
    pz += st.kick; rx += st.kickR; ry += st.kickY + clamp(st.swayX, -.05, .05) * 1.5 * breathe;
    // troca de arma
    if (st.swap) {
      st.swap.t += dt; const f = st.swap.t / st.swap.dur;
      if (f >= .5 && !st.swap.done) { st.swap.done = true; st.swap.go(); }
      const d = f < .5 ? ease(f * 2) : 1 - ease((f - .5) * 2); py -= d * .25; rx -= d * .6;
      if (f >= 1) st.swap = null;
    }
    // recarga
    const P = this.w.parts;
    if (P.mag) { P.mag.position.set(0, 0, 0); P.mag.rotation.set(0, 0, 0); P.mag.visible = true; }
    if (P.barrels) P.barrels.rotation.z = 0;
    if (P.cover) P.cover.rotation.z = 0;
    if (st.reload) {
      st.reload.t += dt; const f = st.reload.t / st.reload.dur;
      const tilt = ease(seg(f, 0, .15)) * (1 - ease(seg(f, .85, 1)));
      rz += tilt * .45; rx += tilt * .18; py -= tilt * .03; px -= tilt * .02;
      if (P.mag) {
        const out = ease(seg(f, .15, .35)), inn = ease(seg(f, .5, .72));
        const dy = f < .5 ? -out * .3 : -(1 - inn) * .3;
        P.mag.position.y = dy; P.mag.position.x = f < .5 ? -out * .03 : -(1 - inn) * .03; P.mag.visible = !(f > .35 && f < .5);
      }
      if (P.barrels) P.barrels.rotation.z = -.55 * ease(seg(f, .08, .25)) * (1 - ease(seg(f, .75, .88)));
      if (P.cover) P.cover.rotation.z = .9 * ease(seg(f, .1, .25)) * (1 - ease(seg(f, .7, .85)));
      this.partAnim(seg(f, .78, .95), true);
      if (f >= 1) st.reload = null;
    }
    // animação de disparo das peças
    if (st.fire) { st.fire.t += dt; this.partAnim(st.fire.t, false); if (st.fire.t > 1.2) st.fire = null; }
    else if (!st.reload) this.partAnim(-1);
    // faca: estocada
    if (WEAPONS[this.id].melee && st.fire) { const f = st.fire.t / .35; const s = f < .4 ? ease(f / .4) : 1 - ease((f - .4) / .6); pz -= s * .16; px -= s * .08; rx -= s * .4; ry += s * .5; }
    const root = this.w.root;
    root.position.set(px, py, pz); root.rotation.set(rx, ry, rz);
    this.holder.visible = st.visible;
  }
  // t em segundos desde o tiro (ou fração 0–1 na recarga com charge=true); t<0 = repouso
  partAnim(t, charge) {
    const P = this.w.parts, id = this.id;
    const X = (part, dx) => { if (part) part.position.x = part.userData.base.x + dx; };
    const pulse = (t0, up, down, amt) => t < t0 ? 0 : t < t0 + up ? (t - t0) / up * amt : t < t0 + up + down ? (1 - (t - t0 - up) / down) * amt : 0;
    if (charge) {   // na recarga, fração f vira "puxar o ferrolho"
      const f = t; const back = f <= 0 ? 0 : f < .5 ? ease(f * 2) : 1 - ease((f - .5) * 2);
      X(P.slide, -back * .03); X(P.bolt, -back * (id === 'longbow' ? .07 : .06)); X(P.pump, -back * .09);
      if (P.bolt && id === 'longbow') P.bolt.rotation.x = Math.min(1, back * 3) * 1.2;
      return;
    }
    if (P.cyl) P.cyl.rotation.x += (this.cylT - P.cyl.rotation.x) * .3;
    if (t < 0) { X(P.slide, 0); X(P.bolt, 0); X(P.pump, 0); if (P.bolt) P.bolt.rotation.x = 0; return; }
    X(P.slide, -pulse(0, .03, .07, .028));
    if (id === 'longbow') {   // ferrolho manual: gira, puxa, empurra, fecha
      const f = (t - .35) / .8; const up = ease(seg(f, 0, .2)) * (1 - ease(seg(f, .8, 1))); const back = ease(seg(f, .2, .45)) * (1 - ease(seg(f, .5, .75)));
      P.bolt.rotation.x = up * 1.2; X(P.bolt, -back * .08);
      if (f > .3 && f < .34 && !this._ej) { this._ej = 1; this.ejectShell(); } if (f > .6) this._ej = 0;
    } else X(P.bolt, -pulse(0, .025, .06, .045));
    X(P.pump, -pulse(.18, .14, .2, .09));
    if (P.pump && t > .3 && t < .34 && !this._pj) { this._pj = 1; this.ejectShell(); } if (t > .5) this._pj = 0;
    if (P.hammer) P.hammer.rotation.z = -.5 * (1 - ease(seg(t, 0, .25)));
  }
}
