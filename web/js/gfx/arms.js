// Braços em primeira pessoa: mãos com luva tática (dedos articulados) e antebraço com manga camuflada.
// A mão vive no frame da arma (acompanha recuo e animações); o antebraço é recalculado a cada quadro
// com um IK de dois ossos a partir de um "ombro" fixo fora da tela.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../../vendor/three/addons/RoundedBoxGeometry.js';
import { materials, CURL } from './models.js';

// dedos: [posição do nó (z), comprimentos das 3 falanges, raio]
const FINGERS = [
  { z: -.028, len: [.044, .027, .022], r: .0098 },   // indicador
  { z: -.009, len: [.048, .03, .024], r: .0102 },    // médio
  { z: .01, len: [.045, .028, .022], r: .0098 },     // anelar
  { z: .027, len: [.036, .022, .019], r: .0088 },    // mínimo
];
const BEND = [1.5, 1.65, 1.05];   // dobra máxima de cada articulação (rad)

function capsule(r, len, m) {
  const g = new THREE.CapsuleGeometry(r, Math.max(.001, len - 2 * r * .6), 6, 12);
  g.rotateZ(-Math.PI / 2); g.translate(len / 2, 0, 0);
  return new THREE.Mesh(g, m);
}

export class Hand {
  constructor(side) {
    const M = materials();
    this.side = side;
    this.root = new THREE.Group(); this.root.name = 'hand-' + side;
    const h = this.inner = new THREE.Group(); this.root.add(h);
    if (side === 'L') h.scale.z = -1;   // mão esquerda = espelho da direita
    // palma (com dorso levemente curvo), protetor dos nós e punho da luva
    const palm = new RoundedBoxGeometry(.088, .03, .082, 3, .011); palm.translate(.044, 0, -.001);
    const pm = new THREE.Mesh(palm, M.glove); h.add(pm);
    const pad = new RoundedBoxGeometry(.03, .012, .07, 2, .005); pad.translate(.072, .016, -.001); h.add(new THREE.Mesh(pad, M.knuck));
    const pal = new RoundedBoxGeometry(.07, .006, .07, 2, .003); pal.translate(.04, -.015, 0); h.add(new THREE.Mesh(pal, M.palm));
    const cuff = new THREE.CylinderGeometry(.031, .034, .05, 20); cuff.rotateZ(-Math.PI / 2); cuff.scale(1, .72, 1.05); cuff.translate(-.012, 0, .0); h.add(new THREE.Mesh(cuff, M.cuff));
    const strap = new THREE.CylinderGeometry(.0335, .0335, .014, 20); strap.rotateZ(-Math.PI / 2); strap.scale(1, .74, 1.06); strap.translate(.006, 0, 0); h.add(new THREE.Mesh(strap, M.knuck));
    // dedos
    this.fingers = FINGERS.map(f => {
      const joints = []; let parent = new THREE.Group(); parent.position.set(.084, .002, f.z); h.add(parent);
      for (let i = 0; i < 3; i++) {
        const j = i === 0 ? parent : new THREE.Group();
        if (i > 0) { j.position.set(f.len[i - 1], 0, 0); joints[i - 1].add(j); }
        const r = f.r * (1 - i * .08);
        j.add(capsule(r, f.len[i] + r * .4, M.glove));
        if (i === 0) { const k = new RoundedBoxGeometry(.016, .006, .016, 2, .003); k.translate(.012, r * .9, 0); j.add(new THREE.Mesh(k, M.knuck)); }
        joints.push(j);
      }
      return joints;
    });
    // polegar: base na lateral da palma, aponta para frente e para dentro
    const tb = new THREE.Group(); tb.position.set(.018, -.004, -.034); tb.rotation.set(-.5, .75, -.25); h.add(tb);
    const t1 = new THREE.Group(); t1.position.set(.038, 0, 0); tb.add(t1);
    const t2 = new THREE.Group(); t2.position.set(.03, 0, 0); t1.add(t2);
    tb.add(capsule(.0125, .042, M.glove)); t1.add(capsule(.0112, .034, M.glove)); t2.add(capsule(.0102, .026, M.glove));
    this.thumb = [tb, t1, t2];
    this.curl = CURL.open.slice(); this.apply();
    this.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }
  apply(c = this.curl) {
    this.curl = c;
    this.fingers.forEach((joints, i) => joints.forEach((j, k) => { j.rotation.z = -c[i + 1] * BEND[k]; }));
    const t = c[0];
    this.thumb[0].rotation.set(-.5 - t * .5, .75 - t * .35, -.25 - t * .3);
    this.thumb[1].rotation.z = -t * .8; this.thumb[2].rotation.z = -t * .9;
  }
  // pose no frame da arma
  set(p, q, c) { this.root.position.copy(p); this.root.quaternion.copy(q); if (c) this.apply(c); }
  wrist(target) { return this.root.localToWorld(target.set(-.025, 0, 0)); }
}

// antebraço + braço (manga). Ombro e polo no espaço da câmera.
class Limb {
  constructor(side) {
    const M = materials();
    this.side = side;
    const fg = new THREE.CylinderGeometry(.034, .05, 1, 22, 1, true); fg.translate(0, .5, 0);
    this.fore = new THREE.Mesh(fg, M.sleeve);
    const ug = new THREE.CylinderGeometry(.05, .06, 1, 22, 1, true); ug.translate(0, .5, 0);
    this.upper = new THREE.Mesh(ug, M.sleeve);
    const eg = new THREE.SphereGeometry(.052, 18, 12); this.elbow = new THREE.Mesh(eg, M.sleeve);
    const rg = new THREE.TorusGeometry(.034, .006, 8, 22); rg.rotateX(Math.PI / 2); this.ring = new THREE.Mesh(rg, M.cuff);   // barra da manga
    this.group = new THREE.Group(); this.group.add(this.fore, this.upper, this.elbow, this.ring);
    this.group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    // ombros abaixo da tela (o braço "sobe" até a arma, como nos jogos de tiro)
    this.shoulder = side === 'R' ? new THREE.Vector3(.26, -.62, -.2) : new THREE.Vector3(-.05, -.7, -.5);
    this.pole = side === 'R' ? new THREE.Vector3(1, -.4, .3) : new THREE.Vector3(-1, -.3, .3);
    this.a = .32; this.b = .3;
  }
  solve(w) {   // w = punho (espaço da câmera)
    const S = this.shoulder, d = new THREE.Vector3().subVectors(w, S), L = Math.min(d.length(), this.a + this.b - .001);
    const dir = d.clone().normalize();
    const cosA = (this.a * this.a + L * L - this.b * this.b) / (2 * this.a * L);
    const pole = this.pole.clone().sub(dir.clone().multiplyScalar(this.pole.dot(dir))).normalize();
    const E = S.clone().addScaledVector(dir, this.a * cosA).addScaledVector(pole, this.a * Math.sqrt(Math.max(0, 1 - cosA * cosA)));
    const wr = S.clone().addScaledVector(dir, L).lerp(w, 1);
    place(this.fore, E, wr); place(this.upper, S, E);
    this.elbow.position.copy(E); this.ring.position.copy(wr).addScaledVector(new THREE.Vector3().subVectors(E, wr).normalize(), .02);
    this.ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(E, wr).normalize());
  }
}
const UP = new THREE.Vector3(0, 1, 0);
function place(m, a, b) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  m.position.copy(a); m.quaternion.setFromUnitVectors(UP, d.normalize()); m.scale.set(1, L, 1);
}

export class Arms {
  constructor() {
    this.R = new Hand('R'); this.L = new Hand('L');
    this.limbR = new Limb('R'); this.limbL = new Limb('L');
    this.group = new THREE.Group(); this.group.add(this.limbR.group, this.limbL.group);
    this.tmp = new THREE.Vector3();
  }
  // liga as mãos ao frame da arma
  attach(frame) { frame.add(this.R.root); frame.add(this.L.root); }
  // depois que a arma foi posicionada: recalcula antebraços (espaço da câmera == mundo, câmera na origem)
  update(camera, showL = true) {
    this.R.root.updateWorldMatrix(true, false); this.L.root.updateWorldMatrix(true, false);
    const wr = this.R.wrist(new THREE.Vector3()); camera.worldToLocal(wr); this.limbR.solve(wr);
    this.limbL.group.visible = this.L.root.visible = showL;
    if (showL) { const wl = this.L.wrist(new THREE.Vector3()); camera.worldToLocal(wl); this.limbL.solve(wl); }
  }
}
