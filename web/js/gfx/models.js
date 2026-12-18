// Modelos 3D das armas (reais), feitos em código com materiais PBR, com acessórios intercambiáveis.
// Sistema de coordenadas de desenho ("vista lateral"): x = para frente (cano), y = para cima, z = lado direito.
// Medidas em metros, eixo do cano em y = 0. Cada arma devolve também onde ficam as mãos (anchors) e os
// encaixes dos acessórios (hot), usados pela animação e pela tela de personalização.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../../vendor/three/addons/RoundedBoxGeometry.js';
import { WEAPONS, cleanAtt } from '../catalog.js';

// ---------- texturas procedurais ----------
function canvasTex(size, draw, { repeat = 1, color = false } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}
const rnd = (() => { let s = 1234567; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const T = {};
function textures() {
  if (T.ok) return T;
  T.stipple = canvasTex(256, (g, n) => { const d = g.createImageData(n, n); for (let i = 0; i < d.data.length; i += 4) { const v = 110 + rnd() * 110; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }, { repeat: 60 });
  T.brushed = canvasTex(256, (g, n) => { g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, n, n); g.globalAlpha = .25; for (let i = 0; i < 900; i++) { const v = 90 + rnd() * 90; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, rnd() * n, n, 1 + rnd()); } g.globalAlpha = 1; }, { repeat: 14 });
  T.wear = canvasTex(256, (g, n) => { g.fillStyle = '#a0a0a0'; g.fillRect(0, 0, n, n); for (let i = 0; i < 500; i++) { const v = rnd() > .5 ? 150 : 120; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.beginPath(); g.ellipse(rnd() * n, rnd() * n, 1 + rnd() * 6, .5 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); } }, { repeat: 24 });
  const grain = (g, n, base) => {
    const grd = g.createLinearGradient(0, 0, 0, n); grd.addColorStop(0, base[0]); grd.addColorStop(.5, base[1]); grd.addColorStop(1, base[2]); g.fillStyle = grd; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 160; i++) { const y = rnd() * n, a = .05 + rnd() * .18; g.strokeStyle = rnd() > .45 ? `rgba(25,10,3,${a})` : `rgba(170,100,50,${a * .6})`; g.lineWidth = .5 + rnd() * 2.2; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= n; x += 16) g.lineTo(x, y + Math.sin(x / 60 + i) * 5 + Math.sin(x / 13 + i * 3) * 1.2); g.stroke(); }
    for (let i = 0; i < 5; i++) { g.strokeStyle = 'rgba(25,10,3,.22)'; g.lineWidth = 1; const cx = rnd() * n, cy = rnd() * n; for (let r = 3; r < 22; r += 4) { g.beginPath(); g.ellipse(cx, cy, r * 2.4, r * .7, 0, 0, 7); g.stroke(); } }
  };
  T.walnut = canvasTex(512, (g, n) => grain(g, n, ['#2e1709', '#3a1f0e', '#271206']), { repeat: 22, color: true });
  T.akwood = canvasTex(512, (g, n) => grain(g, n, ['#3e170a', '#4a1d0c', '#331207']), { repeat: 22, color: true });
  T.grainB = canvasTex(256, (g, n) => { g.fillStyle = '#808080'; g.fillRect(0, 0, n, n); for (let i = 0; i < 120; i++) { const y = rnd() * n; g.strokeStyle = `rgba(0,0,0,${.1 + rnd() * .25})`; g.lineWidth = .5 + rnd() * 1.5; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= n; x += 16) g.lineTo(x, y + Math.sin(x / 40 + i) * 3); g.stroke(); } }, { repeat: 22 });
  T.weave = canvasTex(128, (g, n) => { g.fillStyle = '#808080'; g.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 4) for (let x = 0; x < n; x += 4) { const v = ((x + y) / 4) % 2 ? 150 : 95; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 4, 2); g.fillStyle = `rgb(${245 - v},${245 - v},${245 - v})`; g.fillRect(x, y + 2, 4, 2); } }, { repeat: 120 });
  // camuflado tipo "multicam" para a manga
  T.camo = canvasTex(512, (g, n) => {
    g.fillStyle = '#4a4636'; g.fillRect(0, 0, n, n);
    const blob = (c, k, s) => { for (let i = 0; i < k; i++) { g.fillStyle = c; g.beginPath(); const x = rnd() * n, y = rnd() * n; g.ellipse(x, y, s * (.5 + rnd()), s * (.3 + rnd() * .7), rnd() * 3, 0, 7); g.fill(); for (const dx of [-n, n]) { g.beginPath(); g.ellipse(x + dx, y, s * .8, s * .5, 0, 0, 7); } } };
    blob('#5a5440', 40, 40); blob('#3a3728', 45, 26); blob('#2f3626', 30, 22); blob('#1f1c16', 40, 10); blob('#6a624a', 30, 12);
  }, { repeat: 3, color: true });
  T.ok = true; return T;
}

// ---------- materiais ----------
const MAT = {};
export function materials() {
  if (MAT.ok) return MAT;
  const t = textures();
  const std = o => new THREE.MeshStandardMaterial(o), phy = o => new THREE.MeshPhysicalMaterial(o);
  Object.assign(MAT, {
    steel:  std({ color: 0x26282b, metalness: .92, roughness: .4, roughnessMap: t.wear, bumpMap: t.brushed, bumpScale: .3 }),
    park:   std({ color: 0x2b2d2c, metalness: .72, roughness: .58, roughnessMap: t.wear, bumpMap: t.stipple, bumpScale: .12 }),
    anod:   std({ color: 0x232427, metalness: .55, roughness: .44, roughnessMap: t.wear }),
    black:  std({ color: 0x17181a, metalness: .6, roughness: .5, roughnessMap: t.wear }),
    blued:  phy({ color: 0x161b22, metalness: .95, roughness: .26, roughnessMap: t.wear, clearcoat: .5, clearcoatRoughness: .25 }),
    bright: std({ color: 0xa9adb2, metalness: 1, roughness: .26, roughnessMap: t.wear, bumpMap: t.brushed, bumpScale: .2 }),
    nickel: std({ color: 0xc8cbcf, metalness: 1, roughness: .22, bumpMap: t.brushed, bumpScale: .2 }),
    poly:   std({ color: 0x141516, metalness: 0, roughness: .78, bumpMap: t.stipple, bumpScale: .6 }),
    polyS:  std({ color: 0x1b1c1e, metalness: .05, roughness: .55, roughnessMap: t.wear }),
    fde:    std({ color: 0x5e4e39, metalness: 0, roughness: .72, bumpMap: t.stipple, bumpScale: .45 }),
    aig:    std({ color: 0x46503a, metalness: .15, roughness: .62, bumpMap: t.stipple, bumpScale: .25 }),
    od:     std({ color: 0x4f5237, metalness: 0, roughness: .95, bumpMap: t.weave, bumpScale: .9 }),
    walnut: phy({ map: t.walnut, color: 0xffffff, metalness: 0, roughness: .45, bumpMap: t.grainB, bumpScale: .25, clearcoat: .4, clearcoatRoughness: .35 }),
    akwood: phy({ map: t.akwood, color: 0xffffff, metalness: 0, roughness: .4, bumpMap: t.grainB, bumpScale: .2, clearcoat: .55, clearcoatRoughness: .3 }),
    bakel:  phy({ color: 0x2a1006, metalness: 0, roughness: .42, clearcoat: .5, clearcoatRoughness: .3 }),
    brass:  std({ color: 0xc49a45, metalness: 1, roughness: .28 }),
    copper: std({ color: 0xb8734a, metalness: 1, roughness: .3 }),
    redHull:std({ color: 0x8c1b14, metalness: 0, roughness: .5 }),
    rubber: std({ color: 0x101010, metalness: 0, roughness: .95, bumpMap: t.stipple, bumpScale: 1 }),
    tape:   std({ color: 0x2a2c2a, metalness: 0, roughness: .7 }),
    glass:  phy({ color: 0x0b1416, metalness: 0, roughness: .03, clearcoat: 1, transparent: true, opacity: .35, envMapIntensity: 2.5, depthWrite: false }),
    lens:   phy({ color: 0x1d3a52, metalness: .3, roughness: .05, clearcoat: 1, envMapIntensity: 3 }),
    hole:   std({ color: 0x050505, metalness: 0, roughness: 1 }),
    dot:    new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false }),
    tritium:new THREE.MeshBasicMaterial({ color: 0x9dff6a }),
    fiber:  new THREE.MeshBasicMaterial({ color: 0xff7a10, toneMapped: false }),
    white:  std({ color: 0xeeeeee, roughness: .5 }),
    redIns: std({ color: 0xd01a12, roughness: .4, emissive: 0x400000 }),
    blade:  std({ color: 0xb9bec3, metalness: 1, roughness: .22, bumpMap: t.brushed, bumpScale: .15 }),
    // braços
    glove:  std({ color: 0x131416, metalness: 0, roughness: .9, bumpMap: t.weave, bumpScale: 1.2 }),
    palm:   std({ color: 0x3a3732, metalness: 0, roughness: .7, bumpMap: t.stipple, bumpScale: .4 }),
    knuck:  std({ color: 0x0e0f10, metalness: .05, roughness: .55 }),
    sleeve: std({ map: t.camo, metalness: 0, roughness: .95, bumpMap: t.weave, bumpScale: .8 }),
    cuff:   std({ color: 0x2c2f2a, metalness: 0, roughness: .9, bumpMap: t.weave, bumpScale: .8 }),
  });
  MAT.ok = true; return MAT;
}

// ---------- ajudantes de geometria ----------
function rpath(path, pts, r = 0) {
  const n = pts.length, P = i => pts[(i + n) % n];
  for (let i = 0; i < n; i++) {
    const [x, y, pr] = P(i), [px, py] = P(i - 1), [nx, ny] = P(i + 1);
    const rr0 = pr ?? r;
    if (!rr0) { i ? path.lineTo(x, y) : path.moveTo(x, y); continue; }
    const d1 = Math.hypot(px - x, py - y), d2 = Math.hypot(nx - x, ny - y), rr = Math.min(rr0, d1 / 2, d2 / 2);
    const a = [x + (px - x) / d1 * rr, y + (py - y) / d1 * rr], b = [x + (nx - x) / d2 * rr, y + (ny - y) / d2 * rr];
    i ? path.lineTo(a[0], a[1]) : path.moveTo(a[0], a[1]);
    path.quadraticCurveTo(x, y, b[0], b[1]);
  }
  path.closePath(); return path;
}
const mesh = (g, m) => new THREE.Mesh(g, m);
// perfil 2D extrudado com chanfro (pega luz nas bordas)
function ext(pts, t, m, { b = .0015, r = 0, holes = [], z = 0, curve = 6 } = {}) {
  const s = rpath(new THREE.Shape(), pts, r);
  for (const h of holes) s.holes.push(rpath(new THREE.Path(), h.pts || h, h.r ?? r));
  const d = Math.max(.0004, t - 2 * b);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: b > .004 ? 4 : 2, curveSegments: curve });
  g.translate(0, 0, -d / 2 + z);
  return mesh(g, m);
}
function cyl(r, x0, x1, m, { y = 0, z = 0, r2 = r, seg = 28, open = false } = {}) {
  const g = new THREE.CylinderGeometry(r2, r, x1 - x0, seg, 1, open); g.rotateZ(-Math.PI / 2); g.translate((x0 + x1) / 2, y, z);
  return mesh(g, m);
}
function cylY(r, y0, y1, m, { x = 0, z = 0, seg = 20, r2 = r } = {}) { const g = new THREE.CylinderGeometry(r2, r, y1 - y0, seg); g.translate(x, (y0 + y1) / 2, z); return mesh(g, m); }
function cylZ(r, z0, z1, m, { x = 0, y = 0, seg = 20 } = {}) { const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); return mesh(g, m); }
// torno: perfil [[x, raio], ...] girado em volta do eixo x
function lathe(prof, m, { y = 0, z = 0, seg = 40 } = {}) {
  const g = new THREE.LatheGeometry(prof.map(([x, r]) => new THREE.Vector2(Math.max(r, .0001), x)), seg);
  g.rotateZ(-Math.PI / 2); g.translate(0, y, z);
  return mesh(g, m);
}
// tubo de parede grossa (anel) ao longo de x
const tube = (x0, x1, ro, ri, m, o) => lathe([[x0, ri], [x0, ro], [x1, ro], [x1, ri], [x0, ri]], m, o);
function box(x0, x1, y0, y1, t, m, { z = 0, r = .0015 } = {}) {
  const g = new RoundedBoxGeometry(x1 - x0, y1 - y0, t, 2, Math.max(.0001, Math.min(r, (x1 - x0) / 2.1, (y1 - y0) / 2.1, t / 2.1)));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, z); return mesh(g, m);
}
function rail(g, x0, x1, y, m, w = .021, down = false) {
  const s = down ? -1 : 1;
  g.add(box(x0, x1, Math.min(y, y + s * .005), Math.max(y, y + s * .005), w, m, { r: .001 }));
  for (let x = x0 + .004; x < x1 - .004; x += .01) g.add(box(x, x + .0052, Math.min(y + s * .004, y + s * .0085), Math.max(y + s * .004, y + s * .0085), w + .002, m, { r: .0008 }));
}
function grooves(g, x0, x1, y0, y1, zSide, n, m) {
  const step = (x1 - x0) / n;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) g.add(box(x0 + i * step, x0 + i * step + step * .45, y0, y1, .0012, m, { z: s * zSide, r: .0003 }));
}
const at = (g, o, x, y, z = 0) => { o.position.set(x, y, z); g.add(o); return o; };
const mark = (g, name, x, y, z = 0) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); g.add(o); return o; };
const group = (name, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.name = name; o.position.set(x, y, z); return o; };
// move a origem da malha para o centro dela (para girar no lugar)
function centered(o) { o.geometry.computeBoundingBox(); const c = o.geometry.boundingBox.getCenter(new THREE.Vector3()); o.geometry.translate(-c.x, -c.y, -c.z); o.position.add(c); return o; }
function disc(r, m, x, y, z = 0, face = -1) { const d = new THREE.Mesh(new THREE.CircleGeometry(r, 24), m); d.rotation.y = face * Math.PI / 2; d.position.set(x, y, z); return d; }
// cartucho (estojo + projétil) ao longo de x, base em x
function round(x, y, z, m, { r = .0048, l = .057, tip = M_ => M_.copper } = {}) {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [0, r * 1.02], [.002, r * 1.02], [.0025, r * .85], [.003, r], [l * .62, r], [l * .68, r * .82], [l * .7, r * .8], [l * .7, 0]], m.brass, { seg: 14 }));
  g.add(lathe([[l * .7, 0], [l * .7, r * .8], [l * .85, r * .65], [l, .0008], [l, 0]], tip(m), { seg: 14 }));
  g.position.set(x, y, z); return g;
}
function shell12(m) {   // cartucho de escopeta (base de latão, corpo vermelho)
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [0, .0112], [.0015, .0112], [.0015, .0103], [.012, .0103], [.012, 0]], m.brass, { seg: 18 }));
  g.add(lathe([[.012, 0], [.012, .0101], [.068, .0101], [.07, .006], [.07, 0]], m.redHull, { seg: 18 }));
  return g;
}

// ---------- mãos: poses no frame da arma ----------
// Uma pose é { p, q, c }: posição do punho, orientação (X = direção dos dedos, Y = costas da mão) e dobra dos dedos
// [polegar, indicador, médio, anelar, mínimo] de 0 (esticado) a 1 (fechado).
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CURL = {
  grip:  [.55, .32, .92, .95, .97],
  trig:  [.55, .45, .92, .95, .97],
  sup:   [.25, .62, .7, .72, .75],
  hold:  [.45, .6, .68, .72, .78],
  pinch: [.75, .7, .95, 1, 1],
  open:  [.15, .12, .12, .14, .16],
  clamp: [.3, .55, .68, .72, .78],
  fist:  [.8, .95, 1, 1, 1],
};
function pose(p, X, Y, c) {
  X = X.clone().normalize(); Y = Y.clone().sub(X.clone().multiplyScalar(Y.dot(X))).normalize();
  const Z = new THREE.Vector3().crossVectors(X, Y);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  return { p, q, c: c.slice() };
}
const PALM = .085, HALF = .014;
// mão direita na empunhadura (front = frente da empunhadura na altura do dedo médio; lean = inclinação para trás)
function gripR(fx, fy, lean, halfW, c = CURL.grip) {
  const X = V(Math.cos(lean), -Math.sin(lean), 0), Y = V(0, 0, 1);
  const p = V(fx, fy, 0).addScaledVector(X, -PALM + .012); p.z = halfW + HALF;
  return pose(p, X, Y, c);
}
// mão esquerda envolvendo algo "em pé" pelo lado esquerdo (empunhadura vertical, carregador, pistola com 2 mãos)
function wrapL(fx, fy, lean, halfW, c = CURL.grip, out = 0) {
  const X = V(Math.cos(lean), -Math.sin(lean), 0), Y = V(0, 0, -1);
  const p = V(fx, fy, 0).addScaledVector(X, -PALM + .01); p.z = -(halfW + HALF + out);
  return pose(p, X, Y, c);
}
// mão esquerda por baixo do guarda-mão (palma para cima, dedos subindo pelo lado direito)
function underL(x, yc, R, c = CURL.sup) {
  const X = V(0, .12, 1), Y = V(0, -1, .12);
  return pose(V(x, yc - R - HALF, R * .55 - PALM), X, Y, c);
}
// mão esquerda "em C" no guarda-mão: palma no lado esquerdo, polegar por cima, dedos abraçando por baixo
function sideL(x, yc, R, c = CURL.clamp) {
  const X = V(1, -.42, .12), Y = V(-.05, -.3, -1);
  const pz = -(R + HALF + .002);
  return pose(V(x - .07, yc + .018, pz), X, Y, c);
}
// mão (esquerda) pegando algo pequeno pelo lado direito da arma (alavanca de manejo do AK, M249)
function pinchRightSide(x, y, z) { return pose(V(x - .02, y - .03, z + .07), V(.25, .3, -1), V(.2, .9, .3), CURL.pinch); }
// mão (esquerda) por cima pegando algo (manejo do M4, ferrolho de pistola)
function pinchTop(x, y, z = 0) { return pose(V(x + .02, y + .045, z - .06), V(-.2, -.35, 1), V(0, 1, .3), CURL.pinch); }

// ---------- miras ----------
// cada mira devolve { y: altura da linha de visada, eye: distância do olho, reticle }
// dioptro: placa com anel e furo pequeno (vista de trás = anel com o poste da frente no meio)
function aperture(parent, x, base, y, m, { ro = .0055, ri = .0021, w = .02 } = {}) {
  const leaf = group('leaf', x, base, 0); parent.add(leaf);
  const h = y - base, side = w / 2 - ro;
  leaf.add(box(-.0015, .0015, 0, h - ro + .0006, w, m, { r: .0005 }));
  for (const sd of [-1, 1]) leaf.add(box(-.0015, .0015, h - ro, h + ro + .0016, side, m, { z: sd * (ro + side / 2), r: .0005 }));
  leaf.add(box(-.0015, .0015, h + ro - .0004, h + ro + .0016, w, m, { r: .0005 }));
  leaf.add(tube(-.0017, .0017, ro, ri, m, { y: h, seg: 28 }));
  return leaf;
}
function ironPeepRear(g, x, y, M, { fold = false, base = .038 } = {}) {   // dioptro rebatível (estilo MBUS) sobre trilho
  g.add(box(x, x + .03, base, base + .008, .024, M.anod, { r: .002 }));
  const leaf = aperture(g, x + .016, base + .007, y, M.anod);
  if (fold) leaf.rotation.z = -Math.PI / 2 + .06;
  return { y, eye: .095 };
}
function redDot(g, x, y, base, M) {   // Aimpoint Micro T-2 numa base alta (centro na altura y)
  g.add(box(x - .004, x + .05, base, base + .006, .026, M.anod, { r: .002 }));
  g.add(ext([[x + .004, base + .005], [x + .046, base + .005], [x + .042, y - .01], [x + .008, y - .01]], .018, M.anod, { b: .001, r: .002 }));
  g.add(tube(x, x + .064, .0155, .0125, M.anod, { y, seg: 36 }));
  g.add(lathe([[x - .003, .012], [x - .003, .0155], [x + .006, .0158], [x + .006, .012]], M.rubber, { y }));
  g.add(cylY(.0075, y + .012, y + .024, M.anod, { x: x + .032 })); g.add(cylY(.0078, y + .02, y + .026, M.black, { x: x + .032 }));
  g.add(cylZ(.0075, .012, .024, M.anod, { x: x + .032, y })); g.add(cylZ(.0078, .02, .026, M.black, { x: x + .032, y }));
  const gl = disc(.0125, M.glass, x + .058, y, 0, 1); g.add(gl);
  g.add(disc(.0125, M.lens, x + .0635, y, 0, 1)).material = M.lens;
  const d = disc(.0009, M.dot, x + .057, y, 0, -1); d.name = 'reticle'; g.add(d);
  return { y, eye: .17 };
}
function holo(g, x, y, base, M) {   // EOTech EXPS3: janela retangular, anel de 65 MOA + ponto
  g.add(box(x, x + .1, base, base + .012, .03, M.anod, { r: .003 }));
  g.add(cylZ(.004, .014, .022, M.black, { x: x + .02, y: base + .006 }));
  const top = y + .02, bot = y - .016;
  g.add(ext([[x + .03, base + .01], [x + .098, base + .01], [x + .098, top], [x + .09, top + .004], [x + .038, top + .004], [x + .03, top]], .036, M.anod,
    { r: .004, b: .0012, holes: [{ pts: [[x + .036, bot], [x + .092, bot], [x + .092, top - .004], [x + .036, top - .004]], r: .003 }] }));
  g.add(box(x + .002, x + .03, base + .01, y - .002, .03, M.anod, { r: .003 }));   // compartimento da pilha
  for (const dy of [0, .007]) g.add(box(x - .002, x + .004, base + .014 + dy, base + .019 + dy, .012, M.rubber, { r: .002 }));
  g.add(box(x + .088, x + .0895, bot, top - .004, .03, M.glass, { r: .0003 }));
  const rg = new THREE.Mesh(new THREE.TorusGeometry(.0042, .00028, 6, 40), M.dot); rg.rotation.y = Math.PI / 2; rg.position.set(x + .087, y, 0); rg.name = 'reticle'; g.add(rg);
  g.add(disc(.00045, M.dot, x + .087, y, 0, -1));
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { const t = box(-.0003, .0003, .0043, .0053, .0006, M.dot, { r: .0001 }); t.rotation.x = a; t.position.set(x + .087, y, 0); g.add(t); }
  return { y, eye: .15 };
}
function acog(g, x, y, base, M) {   // Trijicon ACOG TA31 4x32 com fibra ótica no topo
  g.add(box(x + .02, x + .12, base, base + .01, .028, M.anod, { r: .003 }));
  g.add(ext([[x + .03, base + .008], [x + .11, base + .008], [x + .1, y - .012], [x + .04, y - .012]], .022, M.anod, { r: .003 }));
  g.add(lathe([[x, .011], [x, .0145], [x + .015, .0148], [x + .03, .0162], [x + .1, .0162], [x + .12, .0185], [x + .15, .0185], [x + .15, .0155]], M.anod, { y }));
  g.add(box(x + .035, x + .1, y - .018, y + .018, .03, M.anod, { r: .007 }));
  g.add(cyl(.0024, x + .03, x + .115, M.fiber, { y: y + .021 })); g.add(box(x + .03, x + .115, y + .016, y + .02, .008, M.anod, { r: .001 }));
  g.add(cylY(.006, y + .016, y + .024, M.anod, { x: x + .065 }));
  g.add(disc(.015, M.lens, x + .1505, y, 0, 1)); g.add(disc(.0105, M.lens, x - .0005, y, 0, -1));
  return { y, eye: .19, scope: true };
}
function scope(g, x0, x1, y, M, { obj = .027, tub = .015, rings = [], base, mat = M.blued } = {}) {   // luneta de precisão
  const L = x1 - x0;
  g.add(lathe([[x0, .0], [x0, .019], [x0 + .004, .021], [x0 + .07, .0205], [x0 + .09, tub + .002], [x0 + .095, tub], [x1 - L * .28, tub], [x1 - L * .18, obj], [x1 - .004, obj], [x1, obj - .002], [x1, 0]], mat, { y }));
  for (const s of [x0 + .074, x0 + .086]) g.add(lathe([[s, 0], [s, .021], [s + .004, .021], [s + .004, 0]], M.rubber, { y }));
  g.add(disc(obj - .004, M.lens, x1 + .0005, y, 0, 1)); g.add(disc(.016, M.lens, x0 - .0005, y, 0, -1));
  const tx = x0 + L * .5;
  g.add(cylY(.012, y + tub - .002, y + tub + .02, mat, { x: tx })); g.add(cylY(.0128, y + tub + .012, y + tub + .023, M.black, { x: tx, seg: 28 }));
  g.add(cylZ(.012, tub - .002, tub + .02, mat, { x: tx, y })); g.add(cylZ(.0128, tub + .012, tub + .023, M.black, { x: tx, y, seg: 28 }));
  g.add(cylZ(.009, -tub - .016, -tub + .002, mat, { x: tx + .01, y }));
  for (const rx of rings) { g.add(tube(rx, rx + .016, tub + .004, tub - .001, M.anod, { y })); g.add(box(rx, rx + .016, base ?? y - tub - .03, y - tub + .002, .024, M.anod, { r: .002 })); }
  return { y, eye: .22, scope: true };
}
function rmr(g, x, base, M) {   // Trijicon RMR no ferrolho da pistola
  const y = base + .016;
  g.add(ext([[x, base], [x + .045, base], [x + .043, base + .018], [x + .036, base + .026], [x + .009, base + .026], [x + .003, base + .02]], .025, M.anod,
    { r: .004, b: .001, holes: [{ pts: [[x + .008, base + .006], [x + .038, base + .006], [x + .034, base + .022], [x + .012, base + .022]], r: .004 }] }));
  g.add(box(x + .03, x + .0305, base + .006, base + .022, .02, M.glass, { r: .0002 }));
  g.add(disc(.0008, M.dot, x + .0295, y, 0, -1)).name = 'reticle';
  return { y, eye: .26 };
}
// mira que encaixa num trilho (altura da base = base). Se a arma não tem trilho, desenha uma montagem até lá.
function mountOptic(g, kind, x, base, lineY, M) {
  if (kind === 'reddot') return redDot(g, x, lineY, base, M);
  if (kind === 'holo') return holo(g, x - .02, lineY, base, M);
  if (kind === 'acog') return acog(g, x - .03, lineY + .008, base, M);
  return null;
}

// ---------- bocas ----------
function muzzleDev(g, kind, x, r, M, { y = 0, cal = 'rifle', def } = {}) {   // devolve a ponta (x)
  if (kind === 'none') kind = def || 'thread';
  if (kind === 'thread') { g.add(cyl(r * .8, x, x + .012, M.blued, { y })); g.add(cyl(r * .5, x + .0115, x + .0125, M.hole, { y })); return x + .012; }
  if (kind === 'sup') {
    const R = cal === 'pistol' ? .016 : cal === 'big' ? .022 : .0195, L = cal === 'pistol' ? .15 : cal === 'big' ? .22 : .17;
    g.add(lathe([[x, 0], [x, r * 1.05], [x + .006, R * .9], [x + .012, R], [x + L - .008, R], [x + L, R * .82], [x + L, .0045], [x + L - .002, .0045], [x + L - .002, 0]], M.anod, { y, seg: 40 }));
    for (const s of [x + .016, x + .022]) g.add(lathe([[s, 0], [s, R + .0005], [s + .002, R + .0005], [s + .002, 0]], M.black, { y, seg: 40 }));
    g.add(cyl(.004, x + L - .001, x + L + .0005, M.hole, { y }));
    return x + L;
  }
  if (kind === 'comp') {
    const R = r * 1.4, L = .05;
    g.add(lathe([[x, 0], [x, R], [x + L, R], [x + L, R * .85], [x + L, 0]], M.blued, { y }));
    for (let i = 0; i < 3; i++) g.add(box(x + .01 + i * .013, x + .018 + i * .013, y + R * .3, y + R + .001, .008, M.hole, { r: .001 }));
    for (const s of [-1, 1]) g.add(box(x + .012, x + .04, y - .003, y + .003, .004, M.hole, { z: s * R * .95, r: .001 }));
    g.add(cyl(.0045, x + L - .001, x + L + .0005, M.hole, { y }));
    return x + L;
  }
  if (kind === 'brake') {
    const R = r * 1.55, L = .065;
    g.add(box(x, x + L, y - R, y + R, R * 2.1, M.blued, { r: .004 }));
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) g.add(box(x + .01 + i * .018, x + .021 + i * .018, y - R * .6, y + R * .6, .003, M.hole, { z: s * R * 1.05, r: .001 }));
    g.add(cyl(.0045, x + L - .001, x + L + .0005, M.hole, { y }));
    return x + L;
  }
  if (kind === 'flash' || kind === 'birdcage') {   // quebra-chamas "gaiola"
    const R = r * 1.25, L = .055;
    g.add(lathe([[x, 0], [x, R], [x + L, R], [x + L, R * .7], [x + L, 0]], M.blued, { y }));
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + .3; const s = box(x + .014, x + L - .004, -.0013, .0013, .004, M.hole, { r: .0005 }); s.position.set(0, y + Math.cos(a) * R * .98, Math.sin(a) * R * .98); s.rotation.x = -a; g.add(s); }
    g.add(cyl(R * .7, x + L - .001, x + L + .0005, M.hole, { y }));
    return x + L;
  }
  if (kind === 'slant') {   // freio oblíquo do AKM
    const R = r * 1.3, L = .034;
    g.add(lathe([[x, 0], [x, R], [x + L, R], [x + L, 0]], M.blued, { y }));
    const cut = centered(box(x + L - .012, x + L + .004, y - R * 1.2, y - R * .2, R * 2.4, M.hole, { r: .0005 })); cut.rotation.z = .5; g.add(cut);
    g.add(cyl(.0045, x + L - .001, x + L + .0005, M.hole, { y }));
    return x + L;
  }
  if (kind === 'choke') {
    const L = .035;
    g.add(lathe([[x, 0], [x, r * 1.05], [x + L, r * 1.12], [x + L, r * .8], [x + L, 0]], M.anod, { y }));
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + .78; const s = box(x + .01, x + .026, -.0015, .0015, .004, M.hole, { r: .0005 }); s.position.set(0, y + Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08); s.rotation.x = -a; g.add(s); }
    g.add(cyl(r * .82, x + L - .001, x + L + .0005, M.hole, { y }));
    return x + L;
  }
  return x;
}

// ---------- acessórios de baixo ----------
function underAcc(g, kind, x, y, M, { railed = true, len = .1 } = {}) {   // y = face de baixo do guarda-mão
  if (kind === 'none') return null;
  if (!railed) { g.add(box(x - len / 2, x + len / 2, y - .006, y + .002, .024, M.anod, { r: .001 })); rail(g, x - len / 2 + .004, x + len / 2 - .004, y - .005, M.anod, .02, true); y -= .009; }
  if (kind === 'vgrip') {
    g.add(box(x - .02, x + .02, y - .012, y, .026, M.poly, { r: .004 }));
    const v = cylY(.0135, y - .095, y - .008, M.poly, { x, seg: 24, r2: .0145 }); g.add(v);
    for (let k = 0; k < 4; k++) g.add(cylY(.0145, y - .085 + k * .018, y - .082 + k * .018, M.rubber, { x, seg: 24 }));
    g.add(cylY(.012, y - .1, y - .094, M.polyS, { x, seg: 24 }));
    return { kind, x, y, bottom: y - .1 };
  }
  if (kind === 'agrip') {
    g.add(ext([[x - .04, y], [x + .03, y], [x + .03, y - .012], [x + .012, y - .03, .006], [x - .022, y - .022], [x - .04, y - .006]], .028, M.poly, { r: .003, b: .003 }));
    return { kind, x, y };
  }
  if (kind === 'laser') {
    g.add(box(x - .035, x + .035, y - .028, y, .03, M.poly, { r: .004 }));
    g.add(box(x - .02, x + .01, y - .03, y - .026, .024, M.rubber, { r: .002 }));
    g.add(cyl(.0055, x + .034, x + .038, M.black, { y: y - .016, z: .006 })); g.add(disc(.004, M.dot, x + .0385, y - .016, .006, 1));
    g.add(cyl(.0055, x + .034, x + .038, M.black, { y: y - .016, z: -.007 })); g.add(disc(.004, M.lens, x + .0385, y - .016, -.007, 1));
    const e = mark(g, 'laser', x + .039, y - .016, .006);
    return { kind, x, y, emitter: e };
  }
  if (kind === 'bipod') {
    g.add(box(x - .025, x + .025, y - .02, y, .03, M.black, { r: .003 }));
    for (const s of [-1, 1]) { g.add(cyl(.0042, x, x + .19, M.black, { y: y - .014, z: s * .014, seg: 12 })); g.add(cyl(.0034, x + .19, x + .23, M.steel, { y: y - .014, z: s * .014, seg: 12 })); g.add(box(x + .224, x + .236, y - .02, y - .008, .012, M.rubber, { z: s * .014, r: .003 })); }
    return { kind, x, y };
  }
  return null;
}

// ---------- empunhaduras, guarda-mato ----------
function a2Grip(g, x, y, M, m = M.poly, len = .125) {
  g.add(ext([[x, y], [x + .03, y], [x + .026, y - .03, .012], [x + .021, y - .045, .006], [x + .025, y - .06, .006], [x + .016, y - len + .006], [x - .012, y - len + .008, .01], [x - .008, y - .04]], .031, m, { r: .006, b: .007 }));
}
function trigGuard(g, x0, x1, y, M, m = M.anod, d = .03) {
  g.add(ext([[x0, y], [x1, y], [x1, y - .008], [x1 - .012, y - d, .01], [x0 + .004, y - d - .002, .008], [x0, y - .02]], .012, m,
    { r: .002, holes: [[[x0 + .008, y - .005], [x1 - .008, y - .005], [x1 - .016, y - d + .006], [x0 + .009, y - d + .004]]] }));
  const tg = group('trigger'); g.add(tg);
  tg.add(ext([[x0 + .02, y], [x0 + .028, y], [x0 + .027, y - .015], [x0 + .034, y - .022], [x0 + .028, y - .023], [x0 + .018, y - .013]], .006, M.bright, { b: .0008 }));
  return [x0 + .03, y - .018];
}

// ---------- carregadores ----------
function curvedMag(m, top0, top1, bot0, bot1, y0, y1, w, curve, { ribs = 0, ribM, base } = {}) {
  const g = group('magbody'), s = new THREE.Shape();
  s.moveTo(top0, y0); s.lineTo(top1, y0);
  s.quadraticCurveTo(top1 + curve, (y0 + y1) / 2, bot1, y1); s.lineTo(bot0, y1 - .006);
  s.quadraticCurveTo(top0 + curve, (y0 + y1) / 2, top0, y0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: w - .004, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 2, curveSegments: 16 }); geo.translate(0, 0, -(w - .004) / 2);
  g.add(mesh(geo, m));
  if (ribs) for (const zz of [-1, 1]) {
    const r = new THREE.Shape(), k = .25;
    r.moveTo(top0 + (top1 - top0) * k, y0 - .02); r.quadraticCurveTo(top0 + (top1 - top0) * k + curve * 1.05, (y0 + y1) / 2, bot0 + (bot1 - bot0) * k, y1 + .015);
    r.lineTo(bot0 + (bot1 - bot0) * k + .005, y1 + .016); r.quadraticCurveTo(top0 + (top1 - top0) * k + curve * 1.05 + .005, (y0 + y1) / 2, top0 + (top1 - top0) * k + .005, y0 - .02);
    const rg = new THREE.ExtrudeGeometry(r, { depth: .0018, bevelEnabled: false, curveSegments: 12 }); rg.translate(0, 0, zz * (w / 2) - .0009); g.add(mesh(rg, ribM || m));
  }
  if (base) g.add(base);
  return g;
}
// "fita dupla": segundo carregador invertido ao lado, preso com fita
function dualMag(make, z, midY, x0, x1) {
  const g = group('mag'); const a = make(); g.add(a);
  const b = make(); b.scale.y = -1; b.position.set(0, 2 * midY, z); g.add(b);
  const M = materials();
  for (const ty of [midY - .03, midY + .03]) g.add(box(x0 - .003, x1 + .003, ty - .009, ty + .009, Math.abs(z) + .03, M.tape, { z: z / 2, r: .002 }));
  return g;
}

// ============================================================
// ARMAS
// ============================================================

// ---------- M4A1 e M110 (plataforma AR) ----------
function buildAR(M, A, v) {
  const big = v === 'm110';
  const g = new THREE.Group(), P = {}, H = {};
  const fur = big ? M.fde : M.poly, rec = M.anod;
  const s = big ? 1.08 : 1;
  const B = big ? .5 : { std: .34, long: .48, short: .24 }[A.barrel || 'std'];
  const hgL = big ? .38 : { std: .18, long: .3, short: .15 }[A.barrel || 'std'];
  const LS = big ? .078 : .066;   // linha de visada
  // receptor superior (flat-top) e inferior
  g.add(ext([[.205, -.005], [.45, -.005], [.45, .03], [.21, .03], [.205, .022]], .047 * s, rec, { r: .003, b: .002 }));
  rail(g, .207, .448, .03, rec);
  g.add(ext([[.215, -.005], [.43, -.005], [.43, -.03], [.405, -.04], [.405, -.09], [.333, -.09], [.333, -.062], [.25, -.062], [.215, -.05]], .043 * s, rec, { r: .003, b: .002 }));
  g.add(ext([[.336, -.087], [.404, -.087], [.404, -.093], [.336, -.093]], .046 * s, rec, { r: .002, b: .001 }));   // boca do alojamento
  g.add(box(.29, .36, .002, .022, .002, M.black, { z: .0245 * s, r: .0006 }));      // tampa da janela de ejeção
  g.add(ext([[.268, .0], [.288, .0], [.288, .028], [.274, .03]], .01, rec, { z: .024 * s, b: .001 }));   // defletor
  const fa = cylZ(.0075, -.008, .008, rec); fa.position.set(.4, .016, .026); fa.rotation.y = -.6; g.add(fa);   // assistente de avanço
  g.add(cylZ(.0045, .022, .025, M.steel, { x: .335, y: -.04 }));                     // botão do carregador
  g.add(box(.262, .282, -.03, -.022, .004, M.steel, { z: -.023, r: .001 }));         // seletor
  g.add(box(.318, .345, -.012, -.002, .004, M.steel, { z: -.023, r: .001 }));        // retém do ferrolho
  for (const x of [.23, .4]) for (const sd of [-1, 1]) g.add(cylZ(.0025, sd * .021 * s, sd * .0228 * s, M.steel, { x, y: -.02 }));
  // alavanca de manejo
  const ch = group('bolt'); ch.add(box(.188, .214, .018, .028, .044, rec, { r: .002 })); ch.add(box(.188, .2, .018, .028, .056, rec, { r: .003 })); g.add(ch); P.bolt = ch;
  // guarda-mão (trilho quádruplo RIS para M4; trilho longo livre para M110)
  const hx0 = .452, hx1 = hx0 + hgL;
  if (big) {
    g.add(ext([[hx0, -.026], [hx1, -.026], [hx1 + .004, -.02], [hx1 + .004, .026], [hx0, .03]], .05, fur, { r: .006, b: .002 }));
    for (let x = hx0 + .03; x < hx1 - .02; x += .04) for (const sd of [-1, 1]) g.add(box(x, x + .022, -.012, .0, .002, M.hole, { z: sd * .025, r: .003 }));
    rail(g, hx0, hx1, .03, rec, .021);
  } else {
    g.add(box(hx0, hx1, -.024, .028, .044, rec, { r: .006 }));
    rail(g, hx0, hx1, .029, rec, .021); rail(g, hx0 + .01, hx1 - .01, -.024, rec, .021, true);
    for (const sd of [-1, 1]) { const r2 = new THREE.Group(); rail(r2, hx0 + .01, hx1 - .01, 0, rec, .02); r2.rotation.x = sd * Math.PI / 2; r2.position.set(0, .002, sd * .022); g.add(r2); }
    g.add(lathe([[hx0 - .006, .0], [hx0 - .006, .03], [hx0 + .002, .03], [hx0 + .002, .0]], rec, { y: .002 }));
  }
  g.add(cyl(.0085, .45, .45 + B, M.blued, { seg: 24 }));
  // base da massa de mira (A2, triangular) ou bloco de gás baixo
  const fsb = hx1 + .014;
  if (!big) {
    g.add(lathe([[fsb - .012, .0], [fsb - .012, .016], [fsb + .012, .016], [fsb + .012, 0]], M.park));
    g.add(ext([[fsb - .012, .012], [fsb + .012, .012], [fsb + .004, LS - .012], [fsb - .006, LS - .012]], .016, M.park, { b: .001, r: .002 }));
    for (const sd of [-1, 1]) g.add(ext([[fsb - .007, LS - .016], [fsb + .004, LS - .016], [fsb + .002, LS + .006], [fsb - .005, LS + .006]], .0035, M.park, { z: sd * .0075, b: .0005, r: .001 }));
    g.add(box(fsb - .0024, fsb + .0004, LS - .016, LS, .0028, M.black, { r: .0004 }));   // poste
    g.add(box(fsb - .006, fsb + .006, -.03, -.012, .012, M.park, { r: .002 }));          // ressalto da baioneta
  } else g.add(lathe([[hx1 + .006, 0], [hx1 + .006, .014], [hx1 + .03, .014], [hx1 + .03, 0]], M.black));
  // boca
  const mz = muzzleDev(g, A.muzzle, .45 + B, .0085, M, { def: 'birdcage', cal: big ? 'big' : 'rifle' });
  mark(g, 'muzzle', mz + .004, 0);
  // tubo do buffer + coronha
  const stock = A.stock || 'std';
  g.add(cyl(.0145, stock === 'none' ? .13 : .07, .215, rec, { y: -.002 }));
  g.add(lathe([[.205, 0], [.205, .018], [.213, .018], [.213, 0]], M.steel, { y: -.002 }));
  if (stock === 'std' && !big) {
    for (let x = .08; x < .2; x += .018) g.add(box(x, x + .006, -.019, -.014, .012, M.hole, { r: .0005 }));
    g.add(ext([[.025, -.088], [.045, -.091], [.15, -.03], [.156, -.014], [.156, .018], [.035, .022], [.025, .019]], .036, fur,
      { r: .006, b: .006, holes: [{ pts: [[.05, -.06], [.1, -.036], [.1, -.016], [.05, -.016]], r: .008 }] }));
    g.add(box(.012, .03, -.096, .026, .042, M.rubber, { r: .005 }));
    g.add(box(.09, .14, -.04, -.03, .02, M.poly, { r: .003 }));
  } else if (stock === 'heavy' || big) {
    g.add(ext([[0, -.1], [.02, -.104], [.2, -.03], [.215, -.03], [.215, .016], [.02, .026], [0, .022]], .038, fur, { r: .007, b: .007 }));
    if (big) g.add(box(.05, .17, .024, .036, .03, fur, { r: .005 }));
    g.add(box(-.012, .003, -.108, .028, .044, M.rubber, { r: .005 }));
  } else g.add(lathe([[.13, 0], [.13, .0165], [.126, .0165], [.12, .01], [.12, 0]], M.rubber, { y: -.002 }));
  a2Grip(g, .228, -.045, M, fur, .125);
  const trig = trigGuard(g, .262, .335, -.058, M, rec);
  // carregador
  const mk = () => {
    if (big) { const m = group('magbody'); m.add(ext([[.338, -.06], [.402, -.06], [.408, -.2], [.344, -.205]], .024, M.polyS, { r: .003, b: .002 })); m.add(box(.338, .41, -.212, -.2, .028, M.polyS, { r: .003 })); return m; }
    const len = A.mag === 'ext' ? -.3 : -.245;
    return curvedMag(M.anod, .336, .402, .363, .43 + (len < -.25 ? .01 : 0), -.06, len, .022, .012, { ribs: 1 });
  };
  let mag;
  if (A.mag === 'drum' && !big) {   // tambor duplo de 100 (estilo C-Mag)
    mag = group('mag'); mag.add(box(.336, .402, -.12, -.06, .022, M.polyS, { r: .003 }));
    for (const sd of [-1, 1]) { const d = cylZ(.058, sd * .011, sd * .05, M.polyS, { x: .37, y: -.17, seg: 40 }); mag.add(d); mag.add(cylZ(.02, sd * .049, sd * .053, M.poly, { x: .37, y: -.17 })); }
  } else if (A.mag === 'dual') mag = dualMag(mk, .026, -.16, .336, .43);
  else { mag = group('mag'); mag.add(mk()); if (big && A.mag === 'ext') mag.scale.y = 1.18, mag.position.y = .011; }
  g.add(mag); P.mag = mag;
  // miras
  let sight;
  const opt = A.optic;
  if (opt === 'scope') { const r = scope(g, .19, .52, .085, M, { rings: [.25, .41], base: .038, obj: .026, mat: M.anod }); sight = { x: .17, ...r }; }
  else if (opt === 'iron') { sight = { x: .226, ...ironPeepRear(g, .21, LS, M) }; }
  else {
    ironPeepRear(g, .21, LS, M, { fold: true });
    const r = mountOptic(g, opt, .28, .038, LS, M); sight = { x: opt === 'acog' ? .25 : .28, ...r };
    if (opt === 'acog') sight.x = .24;
  }
  // de baixo
  const ux = hx0 + hgL * (big ? .62 : .58), ua = underAcc(g, A.under, ux, big ? -.026 : -.033, M, { railed: true });
  if (ua?.emitter) H.laser = ua.emitter;
  // mãos
  const anchors = {
    R: gripR(.252, -.095, .26, .016),
    L: A.under === 'vgrip' ? wrapL(ux + .014, -.09, 0, .014) : A.under === 'agrip' ? underL(ux - .01, -.006, .03, CURL.sup) : underL(hx0 + hgL * (big ? .5 : .55), .002, .029),
    mag: wrapL(.42, -.13, -.15, .011, CURL.hold), magWell: [.37, -.09], magDrop: [.32, -.5, -.05],
    ch: pinchTop(.205, .03), chPull: [-.07, 0, 0],
  };
  mark(g, 'eject', .33, .012, .03);
  return { g, P, kind: big ? 'sniper' : 'rifle', anchors, trig, sight: { x: sight.x, y: sight.y, eye: sight.eye, scope: sight.scope }, laser: H.laser,
    hot: { optic: [.3, sight.y + .03], muzzle: [mz - .02, 0], barrel: [.45 + B * .85, 0], under: [ux, -.05], mag: [.39, -.16], stock: [.09, -.02] }, pivot: [.24, -.075] };
}

// ---------- AK-47 ----------
function buildAK(M, A) {
  const g = new THREE.Group(), P = {}, H = {};
  const LS = .046;
  // receptor estampado + tampa ranhurada
  g.add(ext([[.25, -.048], [.52, -.048], [.526, -.035], [.526, .016], [.25, .016]], .044, M.park, { r: .003, b: .002 }));
  g.add(box(.44, .5, -.03, -.012, .002, M.hole, { z: .0225, r: .004 }));   // reentrância sobre o carregador
  const dc = cyl(.0225, .258, .506, M.park, { y: .0, seg: 32 }); dc.scale.set(1, .6, 1); dc.position.y = .015; g.add(dc);
  for (let x = .29; x < .49; x += .04) { const r = cyl(.0228, x, x + .012, M.park, { seg: 32 }); r.scale.set(1, .6, 1); r.position.y = .0152; g.add(r); }
  g.add(box(.25, .262, .008, .03, .012, M.park, { r: .002 }));
  for (const x of [.275, .33, .41, .48]) for (const sd of [-1, 1]) g.add(cylZ(.002, sd * .0222, sd * .0238, M.bright, { x, y: -.03 }));
  // bloco da alça de mira + alça tangente com entalhe
  g.add(box(.505, .6, .012, .032, .03, M.park, { r: .003 }));
  g.add(box(.514, .59, .032, .039, .018, M.park, { r: .001 }));
  for (const sd of [-1, 1]) g.add(box(.512, .52, .036, LS + .005, .006, M.park, { z: sd * .0045, r: .0006 }));   // "orelhas" do entalhe
  g.add(box(.512, .52, .036, LS, .004, M.park, { r: .0004 }));
  g.add(box(.54, .552, .038, .043, .02, M.bright, { r: .001 }));   // cursor de distância
  // tubo de gás, guarda-mãos de madeira, bloco de gás
  g.add(cyl(.0095, .6, .78, M.park, { y: .028 }));
  const ug = cyl(.0145, .6, .74, M.akwood, { seg: 28 }); ug.scale.set(1, .85, 1); ug.position.y = .03; g.add(ug);
  g.add(ext([[.58, -.034], [.745, -.028], [.75, -.012], [.75, .01], [.58, .013]], .046, M.akwood, { r: .006, b: .006 }));
  for (const x of [.575, .745]) g.add(box(x, x + .01, -.036, .016, .05, M.park, { r: .002 }));
  g.add(ext([[.775, -.006], [.8, -.006], [.8, .036], [.785, .04], [.775, .04]], .024, M.park, { r: .002 }));
  // cano e massa de mira com capuz
  g.add(cyl(.0085, .52, .87, M.park, { seg: 24 }));
  g.add(lathe([[.83, 0], [.83, .013], [.862, .013], [.862, 0]], M.park));
  g.add(ext([[.835, .008], [.86, .008], [.858, .03], [.84, .03]], .016, M.park, { b: .001, r: .002 }));
  g.add(cylY(.0017, .028, LS, M.black, { x: .848 }));
  const hood = new THREE.Mesh(new THREE.TorusGeometry(.0095, .0016, 8, 28, Math.PI * 1.45), M.park);
  hood.rotation.set(0, Math.PI / 2, Math.PI / 2 + Math.PI * .275); hood.position.set(.848, LS - .002, 0); hood.scale.set(1, 1, 1.4); g.add(hood);
  g.add(box(.835, .86, -.022, -.008, .012, M.park, { r: .002 }));   // ressalto da baioneta
  const mz = muzzleDev(g, A.muzzle, .87, .0085, M, { def: 'slant' });
  mark(g, 'muzzle', mz + .004, 0);
  // empunhadura, guarda-mato, seletor, manejo
  g.add(ext([[.318, -.046], [.352, -.046], [.337, -.1, .01], [.33, -.15, .01], [.298, -.152, .01], [.296, -.14]], .03, M.bakel, { r: .008, b: .008 }));
  const trig = trigGuard(g, .355, .43, -.048, M, M.park, .026);
  g.add(box(.3, .445, -.002, .009, .004, M.park, { z: .024, r: .0015 }));
  g.add(box(.425, .432, -.075, -.048, .016, M.park, { r: .001 }));   // retém do carregador
  const bolt = group('bolt'); bolt.add(box(.43, .47, .002, .014, .006, M.bright, { z: .025 })); bolt.add(cylZ(.0066, .025, .045, M.bright, { x: .468, y: .008 })); g.add(bolt); P.bolt = bolt;
  g.add(box(.34, .43, .004, .014, .002, M.hole, { z: .0232, r: .0005 }));
  // carregador
  const mk = () => {
    if (A.mag === 'ext') return curvedMag(M.park, .432, .49, .545, .605, -.046, -.33, .026, .05, { ribs: 1 });   // RPK de 40
    return curvedMag(M.park, .432, .49, .515, .575, -.046, -.262, .026, .035, { ribs: 1 });   // 30 de aço com nervuras
  };
  let mag;
  if (A.mag === 'drum') {
    mag = group('mag'); mag.add(ext([[.432, -.046], [.49, -.046], [.5, -.1], [.44, -.1]], .026, M.park, { r: .003 }));
    mag.add(cylZ(.085, -.022, .022, M.park, { x: .49, y: -.175, seg: 48 })); mag.add(cylZ(.07, -.0235, .0235, M.park, { x: .49, y: -.175, seg: 48 }));
    mag.add(cylZ(.012, -.03, .03, M.steel, { x: .49, y: -.175 }));
  } else if (A.mag === 'dual') mag = dualMag(mk, .03, -.155, .432, .58);
  else { mag = group('mag'); mag.add(mk()); }
  g.add(mag); P.mag = mag;
  // coronha
  const stock = A.stock || 'std';
  if (stock === 'std') {
    g.add(ext([[0, -.14], [.014, -.142], [.232, -.05], [.255, -.046], [.255, .012], [.225, .014], [.014, -.034], [0, -.036]], .042, M.akwood, { r: .007, b: .008 }));
    g.add(box(-.006, .004, -.146, -.03, .044, M.park, { r: .003 }));
  } else if (stock === 'fold') {
    g.add(ext([[0, -.125], [.02, -.125], [.02, -.018], [0, -.018]], .04, M.park, { r: .004, holes: [{ pts: [[.006, -.11], [.014, -.11], [.014, -.035], [.006, -.035]], r: .003 }] }));
    for (const [y0, y1] of [[.004, -.024], [-.04, -.112]]) {
      const len = Math.hypot(.23, y0 - y1);
      for (const sd of [-1, 1]) { const st = cyl(.0045, -len / 2, len / 2, M.park, { seg: 12 }); st.position.set(.135, (y0 + y1) / 2, sd * .016); st.rotation.z = Math.atan2(y0 - y1, .23); g.add(st); }
    }
  } else if (stock === 'heavy') {
    g.add(ext([[0, -.13], [.02, -.135], [.2, -.06], [.255, -.05], [.255, .012], [.03, .004], [0, .0]], .04, M.poly, { r: .007, b: .006, holes: [{ pts: [[.06, -.09], [.17, -.055], [.17, -.025], [.06, -.03]], r: .01 }] }));
    g.add(box(-.01, .004, -.14, .006, .044, M.rubber, { r: .005 }));
  } else g.add(box(.238, .256, -.04, .01, .04, M.park, { r: .004 }));
  // miras
  let sight;
  if (A.optic === 'iron') sight = { x: .516, y: LS, eye: .2 };
  else {   // trilho lateral (lado esquerdo) com braço por cima da tampa
    g.add(box(.36, .44, -.02, -.004, .005, M.park, { z: -.0245, r: .001 }));   // trilho rabo-de-andorinha
    g.add(ext([[.365, -.018], [.435, -.018], [.44, .02], [.43, .05], [.37, .05], [.36, .02]], .007, M.anod, { z: -.03, r: .003, holes: [{ pts: [[.38, -.008], [.42, -.008], [.42, .014], [.38, .014]], r: .004 }] }));
    g.add(cylZ(.0055, -.042, -.033, M.steel, { x: .4, y: -.011 }));   // alavanca de trava
    g.add(box(.33, .45, .045, .055, .056, M.anod, { z: -.006, r: .003 }));
    rail(g, .332, .448, .055, M.anod);
    const ly = .085, r = mountOptic(g, A.optic, .35, .06, ly, M);
    sight = { x: A.optic === 'acog' ? .31 : .35, ...r };
  }
  const ux = .67, ua = underAcc(g, A.under, ux, -.032, M, { railed: false });
  if (ua?.emitter) H.laser = ua.emitter;
  const anchors = {
    R: gripR(.345, -.1, .24, .015),
    L: A.under === 'vgrip' ? wrapL(ux + .014, -.1, 0, .014) : A.under === 'agrip' ? underL(ux - .01, -.016, .032) : underL(.665, -.012, .026),
    mag: wrapL(.5, -.12, -.35, .013, CURL.hold), magWell: [.46, -.06], magRock: true, magDrop: [.43, -.5, -.05],
    ch: pinchRightSide(.468, .008, .045), chPull: [-.1, 0, 0],
  };
  mark(g, 'eject', .4, .012, .026);
  return { g, P, kind: 'rifle', anchors, trig, sight, laser: H.laser,
    hot: { optic: [.4, .07], muzzle: [mz - .015, 0], under: [ux, -.05], mag: [.5, -.16], stock: [.12, -.05] }, pivot: [.33, -.075] };
}

// ---------- H&K MP5A3 ----------
function buildMP5(M, A) {
  const g = new THREE.Group(), P = {}, H = {};
  const LS = .049;
  // receptor (chapa estampada, topo arredondado)
  g.add(ext([[.2, -.022], [.505, -.022], [.505, .016], [.2, .016]], .042, M.park, { r: .003, b: .002 }));
  const top = cyl(.021, .2, .505, M.park, { y: .016, seg: 32 }); g.add(top);
  for (const sd of [-1, 1]) g.add(box(.23, .48, .0, .004, .002, M.park, { z: sd * .0215, r: .001 }));   // nervuras
  g.add(box(.28, .34, -.004, .012, .002, M.hole, { z: .0215, r: .001 }));       // janela de ejeção
  g.add(box(.36, .5, .006, .01, .002, M.hole, { z: -.0215, r: .0005 }));        // fenda do manejo
  // tubo do manejo, cano, massa de mira com anel
  g.add(cyl(.0115, .5, .655, M.park, { y: .016 }));
  g.add(cyl(.0075, .5, .69, M.park, { seg: 24 }));
  g.add(lathe([[.665, 0], [.665, .0105], [.7, .0105], [.7, 0]], M.park));
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const l = box(.668, .69, -.003, .003, .004, M.park, { r: .001 }); l.position.set(0, Math.cos(a) * .011, Math.sin(a) * .011); l.rotation.x = -a; g.add(l); }
  g.add(ext([[.638, .022], [.656, .022], [.656, .036], [.638, .036]], .018, M.park, { b: .001 }));
  g.add(cylY(.0016, .034, LS, M.black, { x: .647 }));
  g.add(tube(.641, .653, .0112, .0094, M.park, { y: LS }));
  // tambor de dioptro traseiro
  g.add(box(.206, .236, .036, .041, .024, M.park, { r: .002 }));
  g.add(tube(.21, .232, .012, .0019, M.park, { y: LS, seg: 32 }));
  for (const sd of [-1, 1]) g.add(box(.206, .236, .036, LS + .01, .003, M.park, { z: sd * .0135, r: .0006 }));
  // guarda-mão fino
  g.add(ext([[.505, -.026], [.638, -.02], [.644, -.012], [.644, .03], [.505, .034]], .04, M.poly, { r: .006, b: .004 }));
  for (let x = .52; x < .63; x += .02) for (const sd of [-1, 1]) g.add(box(x, x + .008, -.01, .02, .0012, M.hole, { z: sd * .0205, r: .0004 }));
  // alavanca de manejo (lado esquerdo, na frente)
  const ch = group('bolt'); const arm = box(-.004, .004, 0, .028, .006, M.park, { r: .002 }); arm.rotation.x = -.6; arm.position.set(.625, .02, -.012); ch.add(arm);
  ch.add(cylZ(.0055, -.04, -.03, M.poly, { x: .625, y: .036 })); g.add(ch); P.bolt = ch;
  const mz = muzzleDev(g, A.muzzle, .7, .008, M, { def: 'thread', cal: 'pistol' });
  mark(g, 'muzzle', mz + .004, 0);
  // grupo do gatilho (polímero) com empunhadura
  g.add(ext([[.245, -.022], [.42, -.022], [.42, -.045], [.395, -.058], [.3, -.058], [.255, -.05]], .036, M.poly, { r: .004, b: .003 }));
  g.add(ext([[.258, -.05], [.29, -.05], [.285, -.09, .01], [.274, -.165], [.244, -.162, .01], [.252, -.09]], .032, M.poly, { r: .007, b: .007 }));
  const trig = trigGuard(g, .29, .35, -.056, M, M.poly, .026);
  g.add(box(.252, .26, -.04, -.03, .02, M.steel, { r: .001 }));   // seletor
  // alojamento + carregador curvo
  g.add(box(.42, .465, -.06, -.02, .028, M.park, { r: .002 }));
  const mk = () => curvedMag(M.park, .426, .462, .47 + (A.mag === 'ext' ? .02 : 0), .508 + (A.mag === 'ext' ? .025 : 0), -.058, A.mag === 'ext' ? -.3 : -.245, .02, .03, { ribs: 1 });
  let mag;
  if (A.mag === 'dual') { mag = group('mag'); mag.add(mk()); const b = mk(); b.position.z = .024; mag.add(b); mag.add(box(.418, .47, -.08, -.064, .05, M.black, { z: .012, r: .002 })); }
  else { mag = group('mag'); mag.add(mk()); }
  g.add(mag); P.mag = mag;
  // coronha
  const stock = A.stock || 'std';
  g.add(lathe([[.19, 0], [.19, .019], [.2, .02], [.2, 0]], M.poly, { y: .008 }));
  if (stock === 'std') {
    for (const sd of [-1, 1]) g.add(cyl(.0042, .03, .2, M.park, { y: .006, z: sd * .017, seg: 12 }));
    g.add(ext([[.0, -.07], [.03, -.07], [.03, .036], [.0, .036]], .04, M.park, { r: .006, holes: [{ pts: [[.008, -.05], [.022, -.05], [.022, .015], [.008, .015]], r: .004 }] }));
    g.add(box(-.012, .002, -.074, .04, .044, M.rubber, { r: .006 }));
  } else if (stock === 'heavy') {
    g.add(ext([[0, -.1], [.02, -.104], [.17, -.04], [.195, -.03], [.195, .03], [.02, .034], [0, .03]], .038, M.poly, { r: .008, b: .007 }));
    g.add(box(-.012, .002, -.106, .032, .042, M.rubber, { r: .005 }));
  }
  let sight;
  if (A.optic === 'iron') sight = { x: .214, y: LS, eye: .11 };
  else {   // montagem de garra (claw) sobre o receptor
    g.add(box(.25, .37, .03, .042, .03, M.anod, { r: .003 })); for (const x of [.26, .35]) g.add(box(x, x + .012, .016, .04, .046, M.anod, { r: .003 }));
    rail(g, .252, .368, .042, M.anod);
    const ly = .07, r = mountOptic(g, A.optic, .27, .05, ly, M); sight = { x: .27, ...r };
  }
  const ux = .575, ua = underAcc(g, A.under, ux, -.025, M, { railed: false, len: .08 });
  if (ua?.emitter) H.laser = ua.emitter;
  const anchors = {
    R: gripR(.283, -.1, .2, .016),
    L: A.under === 'vgrip' ? wrapL(ux + .014, -.09, 0, .014) : underL(.575, .002, .025),
    mag: wrapL(.478, -.12, -.3, .01, CURL.hold), magWell: [.444, -.06], magDrop: [.4, -.5, -.05],
    ch: pose(V(.6, .0, -.075), V(.3, .25, .9), V(-.2, .9, -.3), CURL.pinch), chPull: [-.08, 0, 0], chLock: true,
  };
  mark(g, 'eject', .31, .008, .025);
  return { g, P, kind: 'smg', anchors, trig, sight, laser: H.laser,
    hot: { optic: [.3, .07], muzzle: [mz - .01, 0], under: [ux, -.045], mag: [.46, -.15], stock: [.08, -.01] }, pivot: [.27, -.07] };
}

// ---------- Glock 17 ----------
function buildGlock(M, A) {
  const g = new THREE.Group(), P = {}, H = {};
  const LS = .031;
  const slide = group('slide');
  slide.add(ext([[0, -.008], [.186, -.008], [.186, .015], [.18, .022], [.006, .022], [0, .017]], .0254, M.park, { r: .0015, b: .003 }));
  grooves(slide, .012, .045, -.005, .018, .0128, 8, M.hole); grooves(slide, .145, .176, -.005, .016, .0128, 6, M.hole);
  slide.add(box(.072, .12, .006, .0225, .002, M.hole, { z: .0118, r: .0005 }));
  slide.add(box(.075, .118, .019, .0225, .012, M.hole, { z: .004, r: .0005 }));
  slide.add(box(.08, .116, .0175, .0218, .01, M.park, { z: .004, r: .0006 }));   // capô do cano
  // alça em U com contorno branco e massa com ponto branco
  for (const sd of [-1, 1]) slide.add(box(.006, .018, .022, LS, .0062, M.poly, { z: sd * .0049, r: .0008 }));
  slide.add(box(.006, .018, .022, .0265, .016, M.poly, { r: .0006 }));
  for (const sd of [-1, 1]) slide.add(box(.0055, .0062, .0265, LS - .0005, .0008, M.white, { z: sd * .0021, r: .0001 }));
  slide.add(box(.0055, .0062, .026, .0268, .0046, M.white, { r: .0001 }));
  slide.add(box(.172, .179, .022, LS, .0035, M.poly, { r: .0006 }));
  slide.add(disc(.0011, M.white, .1715, .028, 0, -1));
  g.add(slide); P.slide = slide;
  g.add(lathe([[.186, 0], [.186, .0065], [.19, .0065], [.19, .0045], [.19, 0]], M.park)); g.add(cyl(.0045, .1895, .1905, M.hole));
  // armação de polímero
  g.add(ext([[.035, -.008], [.184, -.008], [.184, -.022], [.12, -.026], [.105, -.03], [.06, -.03], [.03, -.022]], .0254, M.poly, { r: .003, b: .002 }));
  for (let x = .143; x < .178; x += .01) g.add(box(x, x + .005, -.026, -.021, .027, M.hole, { r: .0005 }));
  g.add(ext([[-.004, -.012], [.05, -.012], [.047, -.024], [.016, -.113, .006], [-.037, -.113, .008], [-.009, -.04], [-.02, -.027, .005], [-.012, -.014]], .029, M.poly, { r: .005, b: .0075 }));
  for (let i = 0; i < 3; i++) g.add(cylZ(.0035, -.012, .012, M.poly, { x: .034 - i * .0085, y: -.05 - i * .024 }));   // apoios dos dedos
  const trig = trigGuard(g, .058, .118, -.024, M, M.poly, .026);
  // carregador
  const mag = group('mag');
  mag.add(ext([[-.038, -.112], [.016, -.112], [.014, -.12], [-.04, -.12]], .03, M.poly, { r: .002, b: .002 }));
  if (A.mag === 'ext') { const st = centered(box(-.03, .002, -.2, -.112, .024, M.polyS, { r: .003 })); st.position.x += .015; st.rotation.z = .35; mag.add(st); }
  if (A.mag === 'drum') { mag.add(cylZ(.045, -.022, .022, M.polyS, { x: -.03, y: -.16, seg: 40 })); mag.add(cylZ(.012, -.025, .025, M.poly, { x: -.03, y: -.16 })); }
  g.add(mag); P.mag = mag;
  const mz = muzzleDev(g, A.muzzle, .19, .0065, M, { def: 'none0', cal: 'pistol' });
  mark(g, 'muzzle', Math.max(mz, .19) + .004, 0);
  let sight;
  if (A.optic === 'rmr') { const r = rmr(slide, .03, .022, M); sight = { x: .03, ...r }; }
  else sight = { x: .012, y: LS - .0005, eye: .25 };
  const ua = A.under === 'laser' ? (() => { g.add(box(.135, .184, -.042, -.024, .026, M.poly, { r: .004 })); g.add(cyl(.004, .183, .186, M.black, { y: -.033 })); g.add(disc(.0035, M.dot, .1865, -.033, 0, 1)); return { emitter: mark(g, 'laser', .187, -.033, 0) }; })() : null;
  if (ua) H.laser = ua.emitter;
  const anchors = {
    R: gripR(.029, -.07, .34, .015),
    L: wrapL(.042, -.083, .34, .015, CURL.grip, .011),
    magWell: [-.012, -.112], magDrop: [-.04, -.45, 0], magFree: true,
    ch: pose(V(-.03, .04, -.05), V(.15, -.4, 1), V(.1, 1, .25), CURL.pinch), chPull: [-.03, 0, 0],
  };
  mark(g, 'eject', .1, .016, .02);
  return { g, P, kind: 'pistol', anchors, trig, sight, laser: H.laser,
    hot: { optic: [.05, .04], muzzle: [Math.max(mz, .2) - .01, 0], under: [.16, -.035], mag: [-.012, -.118] }, pivot: [.02, -.06] };
}

// ---------- Colt Python .357 ----------
function buildPython(M, A) {
  const g = new THREE.Group(), P = {};
  const L = { std: .152, long: .203, short: .102 }[A.barrel || 'std'];
  const LS = .029;
  g.add(ext([[-.012, .016], [.125, .016], [.125, -.032], [.058, -.036], [.03, -.042], [.002, -.03], [-.016, -.004]], .034, M.blued,
    { r: .004, b: .002, holes: [{ pts: [[.04, .009], [.118, .009], [.118, -.03], [.04, -.03]], r: .004 }] }));
  // alça ajustável com entalhe
  g.add(box(.0, .022, .016, .025, .016, M.blued, { r: .002 }));
  for (const sd of [-1, 1]) g.add(box(.0, .006, .016, LS, .0062, M.blued, { z: sd * .0048, r: .0006 }));
  // cano com fita ventilada e proteção da vareta
  const x1 = .125 + L;
  g.add(cyl(.0095, .125, x1, M.blued, { seg: 28 })); g.add(cyl(.0052, x1 - .001, x1 + .0005, M.hole));
  g.add(box(.125, x1, -.03, -.004, .019, M.blued, { r: .004 }));
  g.add(box(.125, x1, .014, .019, .009, M.blued, { r: .001 }));
  for (let x = .135; x < x1 - .03; x += .022) g.add(box(x, x + .014, .008, .014, .006, M.blued, { r: .0006 }));
  g.add(ext([[x1 - .028, .018], [x1 - .004, .018], [x1 - .007, LS - .001], [x1 - .014, LS]], .004, M.blued, { b: .0005 }));
  g.add(box(x1 - .0145, x1 - .0135, .022, LS - .001, .0042, M.redIns, { r: .0002 }));
  // tambor no "berço" (crane) que abre para a esquerda
  const crane = group('crane', .078, -.03, -.012); g.add(crane);
  const cy = group('cyl', 0, .02, .012); crane.add(cy);
  const cg = new THREE.CylinderGeometry(.0225, .0225, .072, 36); cg.rotateZ(-Math.PI / 2); cy.add(mesh(cg, M.blued));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + Math.PI / 6;
    const fl = box(-.026, .026, -.004, .004, .004, M.hole, { r: .002 }); fl.position.set(0, Math.cos(a) * .0218, Math.sin(a) * .0218); fl.rotation.x = -a; cy.add(fl);
    const b = Math.cos(a + Math.PI / 6) * .0142, c = Math.sin(a + Math.PI / 6) * .0142;
    cy.add(cyl(.0052, -.0365, -.0355, M.brass, { y: b, z: c }));
  }
  P.cyl = cy; P.crane = crane;
  const hammer = group('hammer', .0, .008, 0);
  hammer.add(ext([[-.006, 0], [.01, 0], [.006, .015], [-.008, .021], [-.019, .019], [-.012, .011]], .007, M.blued, { b: .001 })); g.add(hammer); P.hammer = hammer;
  g.add(ext([[-.012, -.018], [.024, -.04], [.021, -.11, .01], [-.018, -.116, .012], [-.027, -.097], [-.02, -.03]], .03, M.walnut, { r: .01, b: .008 }));
  const trig = trigGuard(g, .025, .085, -.042, M, M.blued, .026);
  mark(g, 'muzzle', x1 + .004, 0);
  let sight;
  if (A.optic === 'reddot') { g.add(box(.005, .1, .016, .026, .02, M.anod, { r: .002 })); rail(g, .01, .095, .026, M.anod, .02); const r = redDot(g, .02, .052, .031, M); sight = { x: .02, ...r }; }
  else sight = { x: .004, y: LS - .0005, eye: .26 };
  const anchors = {
    R: gripR(.022, -.08, .32, .016),
    L: wrapL(.038, -.092, .32, .016, CURL.grip, .011),
    load: pose(V(.03, -.06, -.09), V(.9, .25, .2), V(-.2, .1, -1), CURL.hold),
  };
  mark(g, 'eject', .06, .0, -.03);
  return { g, P, kind: 'pistol', anchors, trig, sight,
    hot: { optic: [.05, .04], barrel: [.125 + L * .6, .0] }, pivot: [.0, -.07] };
}

// ---------- Remington 870 ----------
function buildR870(M, A) {
  const g = new THREE.Group(), P = {};
  const L = { std: .47, long: .66, short: .36 }[A.barrel || 'std'];
  const LS = .026;
  const stock = A.stock || 'std';
  if (stock === 'std') {
    g.add(ext([[0, -.13], [.02, -.136], [.205, -.064], [.25, -.05], [.25, .014], [.225, .008], [.17, -.012], [.03, -.03], [0, -.034]], .038, M.walnut, { r: .008, b: .008 }));
    g.add(box(-.014, .002, -.14, -.028, .046, M.rubber, { r: .005 }));
  } else {
    g.add(ext([[.24, -.02], [.255, -.03], [.245, -.07, .01], [.232, -.13, .02], [.2, -.14, .012], [.195, -.12], [.215, -.04]], .034, M.poly, { r: .008, b: .008 }));
  }
  // receptor
  g.add(ext([[.25, -.04], [.47, -.04], [.47, .02], [.462, .0255], [.262, .0255], [.25, .018]], .048, M.blued, { r: .004, b: .002 }));
  g.add(box(.32, .41, -.012, .016, .002, M.hole, { z: .0245, r: .002 }));
  g.add(box(.3, .42, -.044, -.039, .03, M.hole, { r: .002 }));   // janela de carga
  g.add(box(.27, .37, -.05, -.04, .03, M.blued, { r: .002 }));
  const trig = trigGuard(g, .28, .35, -.048, M, M.blued, .026);
  g.add(cylZ(.004, -.026, .026, M.bright, { x: .272, y: -.034 }));
  // cano, massa de mira, tubo do depósito
  const x1 = .47 + L;
  g.add(cyl(.0115, .47, x1, M.blued, { seg: 28 }));
  if (A.barrel === 'long') g.add(box(.47, x1, .011, .016, .008, M.blued, { r: .001 }));
  g.add(box(x1 - .02, x1 - .006, .008, .021, .006, M.blued, { r: .001 }));
  at(g, new THREE.Mesh(new THREE.SphereGeometry(.0028, 14, 10), M.white), x1 - .013, LS - .0028, 0);
  const tubeL = Math.min(L, .42) + (A.mag === 'ext' ? .09 : 0);
  g.add(cyl(.011, .47, .47 + tubeL, M.blued, { y: -.024, seg: 24 })); g.add(cyl(.0115, .47 + tubeL, .47 + tubeL + .016, M.black, { y: -.024 }));
  if (A.mag === 'ext') g.add(box(.47 + tubeL - .03, .47 + tubeL - .005, -.038, .014, .03, M.black, { r: .003 }));
  const mz = muzzleDev(g, A.muzzle, x1, .0115, M, { def: 'none0' });
  mark(g, 'muzzle', Math.max(mz, x1) + .004, 0);
  // telha (pump)
  const pump = group('pump');
  pump.add(ext([[.53, -.047], [.72, -.047], [.72, -.004], [.71, .002], [.54, .002], [.53, -.004]], .048, M.walnut, { r: .01, b: .008 }));
  for (let x = .55; x < .71; x += .014) pump.add(box(x, x + .005, -.052, -.04, .052, M.hole, { r: .002 }));
  for (const sd of [-1, 1]) pump.add(box(.36, .53, -.03, -.025, .003, M.bright, { z: sd * .016, r: .0005 }));
  g.add(pump); P.pump = pump;
  let sight;
  if (A.optic === 'reddot') { g.add(box(.28, .44, .025, .032, .05, M.anod, { r: .002 })); for (const sd of [-1, 1]) g.add(box(.29, .43, -.0, .03, .003, M.anod, { z: sd * .0255, r: .001 })); rail(g, .3, .42, .032, M.anod); const r = redDot(g, .33, .056, .037, M); sight = { x: .33, ...r }; }
  else sight = { x: .262, y: LS, eye: .2 };
  const anchors = {
    R: stock === 'std' ? gripR(.236, -.07, .85, .016) : gripR(.236, -.085, .4, .016),
    L: underL(.625, -.03, .028), pumpL: true,
    load: pose(V(.34, -.09, -.06), V(.55, .6, .3), V(-.2, .1, -1), CURL.hold), loadIn: [.36, -.045, 0],
  };
  mark(g, 'eject', .36, .0, .03);
  return { g, P, kind: 'shotgun', anchors, trig, sight,
    hot: { optic: [.35, .05], muzzle: [Math.max(mz, x1) - .01, 0], barrel: [.47 + L * .8, .01], mag: [.47 + tubeL * .85, -.03], stock: [stock === 'std' ? .1 : .22, -.06] }, pivot: [.26, -.06] };
}

// ---------- IZh-43 (cano duplo) ----------
function buildIZH(M, A) {
  const g = new THREE.Group(), P = {};
  const L = A.barrel === 'short' ? .3 : .7;
  const LS = .024;
  if ((A.stock || 'std') === 'std') {
    g.add(ext([[0, -.14], [.02, -.143], [.2, -.07], [.25, -.034], [.25, .012], [.225, .006], [.16, -.014], [.02, -.034], [0, -.038]], .038, M.walnut, { r: .008, b: .008 }));
    g.add(box(-.01, .003, -.146, -.032, .044, M.rubber, { r: .004 }));
  } else g.add(ext([[.25, -.034], [.25, .012], [.21, .014], [.19, -.02], [.17, -.1, .014], [.2, -.115, .012], [.225, -.06]], .036, M.walnut, { r: .008, b: .008 }));
  g.add(ext([[.24, -.034], [.33, -.034], [.33, .014], [.31, .02], [.25, .02], [.24, .012]], .05, M.nickel, { r: .006, b: .002 }));
  for (let i = 0; i < 9; i++) for (const sd of [-1, 1]) { const c = new THREE.Mesh(new THREE.TorusGeometry(.004 + rnd() * .006, .0006, 4, 18), M.hole); c.position.set(.255 + rnd() * .06, -.026 + rnd() * .036, sd * .0255); g.add(c); }
  g.add(box(.25, .29, .02, .026, .012, M.blued, { r: .002 }));
  for (const sd of [-1, 1]) { const hm = ext([[0, 0], [.008, 0], [.006, .02], [-.006, .026], [-.012, .024], [-.004, .016]], .005, M.blued, { b: .0008 }); hm.position.set(.235, .01, sd * .012); g.add(hm); }
  const trig = trigGuard(g, .245, .31, -.034, M, M.nickel, .026); g.add(box(.283, .287, -.034, -.05, .005, M.bright));
  const br = group('barrels', .33, -.02, 0);
  for (const sd of [-1, 1]) { br.add(cyl(.0118, 0, L, M.blued, { y: .02, z: sd * .0118, seg: 28 })); br.add(cyl(.0092, L - .001, L + .001, M.hole, { y: .02, z: sd * .0118 })); }
  br.add(box(0, L, .03, .036, .008, M.blued, { r: .001 }));
  br.add(ext([[.02, -.008], [.2, -.004], [.21, .012], [.02, .012]], .05, M.walnut, { r: .008, b: .003 }));
  at(br, new THREE.Mesh(new THREE.SphereGeometry(.0024, 12, 8), M.white), L - .008, LS + .02 - .0024, 0);
  g.add(br); P.barrels = br;
  mark(g, 'muzzle', .33 + L + .004, .0);
  const anchors = {
    R: gripR(.225, -.062, .75, .017),
    L: underL(.44, -.01, .028),
    load: pose(V(.27, -.05, -.07), V(.9, .3, .3), V(-.2, .2, -1), CURL.hold), loadIn: [.33, .0, 0],
  };
  mark(g, 'eject', .33, .01, .0);
  return { g, P, kind: 'shotgun', anchors, trig, sight: { x: .26, y: LS, eye: .2 },
    hot: { barrel: [.33 + L * .7, .02], stock: [.1, -.06] }, pivot: [.25, -.06] };
}

// ---------- AWM ----------
function buildAWM(M, A) {
  const g = new THREE.Group(), P = {}, H = {};
  // chassi verde com coronha de furo para o polegar e apoio de rosto
  g.add(ext([[0, -.15], [.03, -.152], [.13, -.092], [.2, -.088], [.25, -.062], [.27, -.058], [.27, .0], [.24, .0], [.215, .022], [.08, .022], [.06, .014], [0, .012]], .046, M.aig,
    { r: .007, b: .006, holes: [{ pts: [[.17, -.072], [.215, -.052], [.222, -.022], [.175, -.03]], r: .012 }, { pts: [[.06, -.09], [.13, -.065], [.13, -.035], [.06, -.03]], r: .01 }] }));
  g.add(box(.06, .2, .022, .036, .034, M.aig, { r: .006 }));
  for (const x of [.08, .18]) g.add(cylY(.004, .016, .03, M.steel, { x }));
  g.add(box(-.014, .002, -.156, .016, .05, M.rubber, { r: .006 }));
  // ação, trilho, ferrolho
  g.add(cyl(.019, .24, .47, M.blued, { y: .014, seg: 32 }));
  rail(g, .25, .47, .031, M.anod);
  g.add(box(.3, .37, -.0, .026, .002, M.hole, { z: .019, r: .001 }));
  const bolt = group('bolt', .26, .014, 0);
  bolt.add(cyl(.011, -.05, .0, M.bright, { seg: 24 })); bolt.add(cyl(.0125, -.06, -.046, M.blued));
  const armB = cylZ(.0035, 0, .05, M.bright, { x: -.03 }); armB.rotation.x = -.55; armB.position.y = -.012; bolt.add(armB);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.0095, 18, 12), M.black); knob.position.set(-.03, -.036, .045); bolt.add(knob);
  g.add(bolt); P.bolt = bolt;
  const trig = trigGuard(g, .27, .34, -.058, M, M.aig, .03);
  const mag = group('mag'); mag.add(box(.375, .45, A.mag === 'ext' ? -.16 : -.115, -.05, .034, M.black, { r: .004 })); mag.add(box(.373, .452, A.mag === 'ext' ? -.166 : -.121, A.mag === 'ext' ? -.158 : -.113, .036, M.polyS, { r: .003 })); g.add(mag); P.mag = mag;
  g.add(ext([[.47, -.058], [.78, -.05], [.786, -.03], [.786, .004], [.47, .004]], .05, M.aig, { r: .008, b: .004 }));
  for (let x = .5; x < .76; x += .04) for (const sd of [-1, 1]) g.add(box(x, x + .022, -.034, -.016, .002, M.hole, { z: sd * .025, r: .004 }));
  g.add(cyl(.0125, .47, 1.15, M.blued, { y: .014, r2: .0095, seg: 32 }));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const f = box(.6, 1.08, -.0012, .0012, .004, M.hole, { r: .0006 }); f.position.set(0, .014 + Math.cos(a) * .0102, Math.sin(a) * .0102); f.rotation.x = -a; g.add(f); }
  const mz = A.muzzle === 'sup' ? muzzleDev(g, 'sup', 1.15, .0095, M, { y: .014, cal: 'big' }) : (() => {
    g.add(box(1.15, 1.235, -.006, .034, .036, M.blued, { r: .004 }));
    for (const x of [1.165, 1.19, 1.215]) for (const sd of [-1, 1]) g.add(box(x, x + .014, .0, .028, .002, M.hole, { z: sd * .0182, r: .001 }));
    return 1.235;
  })();
  mark(g, 'muzzle', mz + .004, .014);
  let sight;
  if (A.optic === 'acog') { const r = acog(g, .27, .07, .039, M); sight = { x: .27, ...r }; }
  else { const r = scope(g, .2, .58, .08, M, { rings: [.28, .44], base: .039, obj: .029 }); sight = { x: .17, ...r }; }
  const ux = .7; underAcc(g, A.under, ux, -.05, M);
  const anchors = {
    R: gripR(.262, -.09, .45, .018),
    L: underL(.64, -.025, .032),
    mag: wrapL(.46, -.09, -.05, .017, CURL.hold), magWell: [.41, -.05], magDrop: [.38, -.5, -.05],
    bolt: pose(V(.18, -.05, .1), V(.4, .2, -.9), V(-.1, .95, .2), CURL.pinch),
  };
  mark(g, 'eject', .33, .016, .02);
  return { g, P, kind: 'sniper', anchors, trig, sight,
    hot: { optic: [.4, .11], muzzle: [mz - .02, .014], under: [ux, -.065], mag: [.41, -.1] }, pivot: [.26, -.075] };
}

// ---------- M249 ----------
function buildM249(M, A) {
  const g = new THREE.Group(), P = {}, H = {};
  const LS = .062;
  g.add(ext([[.22, -.05], [.58, -.05], [.58, .03], [.22, .03]], .056, M.park, { r: .004, b: .002 }));
  for (const x of [.25, .36, .55]) for (const sd of [-1, 1]) g.add(cylZ(.0025, sd * .028, sd * .03, M.bright, { x, y: -.03 }));
  const cover = group('cover', .53, .03, 0);
  cover.add(box(-.25, .0, .0, .022, .058, M.park, { r: .005 }));
  rail(cover, -.24, -.01, .022, M.anod);
  g.add(cover); P.cover = cover;
  // alça de dioptro traseira e massa no cano
  g.add(box(.228, .25, .03, .04, .03, M.park, { r: .002 }));
  aperture(g, .24, .04, LS, M.park, { w: .018 });
  g.add(cyl(.0125, .58, 1.02, M.park, { seg: 28 }));
  g.add(ext([[.97, .008], [.99, .008], [.986, LS - .01], [.974, LS - .01]], .014, M.park, { b: .001 }));
  for (const sd of [-1, 1]) g.add(box(.974, .986, LS - .016, LS + .005, .003, M.park, { z: sd * .006, r: .0005 }));
  g.add(cylY(.0016, LS - .012, LS, M.black, { x: .98 }));
  g.add(cyl(.01, .58, .86, M.park, { y: -.03 }));
  // alça de transporte
  g.add(box(.64, .66, .012, .05, .012, M.park, { r: .003 })); g.add(box(.7, .72, .012, .05, .012, M.park, { r: .003 })); g.add(box(.62, .74, .045, .06, .018, M.poly, { r: .006 }));
  // bipé integrado dobrado
  for (const sd of [-1, 1]) g.add(cyl(.0042, .62, .88, M.park, { y: -.045, z: sd * .012, seg: 10 }));
  g.add(box(.6, .64, -.05, -.026, .03, M.park, { r: .003 }));
  g.add(ext([[.58, -.05], [.7, -.05], [.7, -.012], [.58, -.012]], .05, M.poly, { r: .006, b: .003 }));
  const mz = muzzleDev(g, A.muzzle === 'none' ? 'birdcage' : 'flash', 1.02, .0125, M);
  mark(g, 'muzzle', mz + .004, 0);
  // coronha, empunhadura, manejo
  g.add(ext([[0, -.1], [.02, -.104], [.2, -.055], [.225, -.05], [.225, .02], [.02, .03], [0, .026]], .04, M.poly, { r: .008, b: .006 }));
  g.add(box(-.012, .002, -.106, .03, .044, M.rubber, { r: .005 }));
  a2Grip(g, .3, -.05, M, M.poly, .125);
  const trig = trigGuard(g, .335, .41, -.05, M, M.park);
  const bolt = group('bolt'); bolt.add(box(.49, .53, -.012, .004, .008, M.park, { z: .032 })); bolt.add(cylZ(.008, .032, .055, M.poly, { x: .515, y: -.004 })); g.add(bolt); P.bolt = bolt;
  // caixa de munição + fita
  const mag = group('mag');
  if (A.mag === 'ext') { mag.add(box(.33, .52, -.23, -.05, .07, M.polyS, { z: -.03, r: .008 })); mag.add(box(.36, .49, -.23, -.215, .074, M.poly, { z: -.03, r: .003 })); }
  else { mag.add(box(.35, .5, -.19, -.05, .06, M.od, { z: -.03, r: .014 })); mag.add(box(.36, .49, -.08, -.05, .064, M.od, { z: -.03, r: .004 })); }
  g.add(mag); P.mag = mag;
  const belt = group('belt'); for (let i = 0; i < 6; i++) { const rd = round(0, 0, 0, M, { r: .0029, l: .057 }); rd.rotation.y = Math.PI / 2; rd.position.set(.4, -.04 + i * .011, -.04 + i * .007); belt.add(rd); }
  g.add(belt); P.belt = belt;
  let sight;
  if (A.optic === 'iron') sight = { x: .24, y: LS, eye: .1 };
  else { const r = mountOptic(cover, A.optic, -.18, .03, LS + .02 - .03, M); sight = { x: .35, ...r, y: r.y + .03 }; }
  const ux = .64; const ua = underAcc(g, A.under, ux, -.05, M, { railed: false, len: .07 });
  const anchors = {
    R: gripR(.324, -.1, .26, .016),
    L: A.under === 'vgrip' ? wrapL(ux + .014, -.11, 0, .014) : underL(.65, -.032, .028),
    mag: wrapL(.52, -.14, 0, .035, CURL.hold, .03), magWell: [.43, -.12], magDrop: [.42, -.55, -.08],
    cover: pinchTop(.32, .055), ch: pinchRightSide(.515, -.004, .055), chPull: [-.1, 0, 0],
  };
  mark(g, 'eject', .4, -.05, .0);
  return { g, P, kind: 'lmg', anchors, trig, sight,
    hot: { optic: [.4, .1], muzzle: [mz - .02, 0], under: [ux, -.07], mag: [.43, -.16] }, pivot: [.32, -.075] };
}

// ---------- Baioneta M9 (montada inclinada, como na mão) ----------
function buildKnife(M) {
  const g = new THREE.Group(), P = {};
  const k = new THREE.Group(); g.add(k);
  // cabo cilíndrico com quadriculado, guarda com anel, lâmina com serrilha nas costas
  k.add(lathe([[-.125, 0], [-.125, .011], [-.12, .0135], [-.105, .0145], [-.02, .0145], [-.01, .015], [0, .015], [0, 0]], M.od, { seg: 28 }));
  for (let x = -.1; x < -.02; x += .008) k.add(lathe([[x, 0], [x, .0151], [x + .002, .0151], [x + .002, 0]], M.rubber, { seg: 28 }));
  k.add(lathe([[-.135, 0], [-.135, .008], [-.125, .012], [-.125, 0]], M.blued));
  k.add(box(0, .008, -.03, .028, .03, M.blued, { r: .003 }));
  k.add(tube(0, .008, .012, .009, M.blued, { y: .036 }));
  const bl = ext([[.008, -.014], [.13, -.016], [.17, -.006], [.19, .006], [.15, .009], [.11, .012], [.008, .014]], .005, M.blade, { r: .002, b: .0018, curve: 10, holes: [{ pts: [[.02, -.006], [.04, -.006], [.04, .002], [.02, .002]], r: .004 }] });
  k.add(bl);
  for (let x = .05; x < .11; x += .007) k.add(ext([[x, .012], [x + .007, .012], [x + .0035, .017]], .004, M.blade, { b: .0004 }));
  // inclina a faca: cabo vira "empunhadura" (para trás e para baixo), lâmina para frente e para cima
  k.rotation.z = .9;
  const ang = .9;
  const front = V(-.06 * Math.cos(ang), -.06 * Math.sin(ang), 0).add(V(Math.sin(ang), -Math.cos(ang), 0).multiplyScalar(.014));
  const lean = Math.PI / 2 - ang;
  mark(g, 'muzzle', Math.cos(ang) * .19, Math.sin(ang) * .19); mark(g, 'eject', 0, 0, 0);
  return { g, P, kind: 'knife', anchors: { R: gripR(front.x, front.y, lean, .015, CURL.fist) }, trig: null,
    sight: { x: -.1, y: .05, eye: .2 }, hot: {}, pivot: [-.03, -.04] };
}

const BUILDERS = {
  glock: buildGlock, python: buildPython, mp5: buildMP5, ak47: buildAK, m4a1: (M, A) => buildAR(M, A, 'm4'), m110: (M, A) => buildAR(M, A, 'm110'),
  r870: buildR870, izh43: buildIZH, awm: buildAWM, m249: buildM249, knife: buildKnife,
};

// Cria a arma: root (frame do jogo: cano para -z, origem na empunhadura) + partes + marcadores + mãos
export function buildWeapon(id, att) {
  const M = materials();
  const mid = WEAPONS[id]?.model || id;
  const A = cleanAtt(mid, att);
  const b = BUILDERS[mid](M, A);
  b.g.position.set(-b.pivot[0], -b.pivot[1], 0);
  const side = new THREE.Group(); side.add(b.g); side.rotation.y = Math.PI / 2;
  const root = new THREE.Group(); root.add(side); root.name = id;
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const find = n => { let r = null; b.g.traverse(o => { if (o.name === n) r = o; }); return r; };
  root.updateMatrixWorld(true);
  const toRoot = (x, y, z = 0) => { const v = V(x, y, z); b.g.localToWorld(v); return v; };
  const sight = toRoot(b.sight.x, b.sight.y);
  const hot = {}; for (const k in b.hot) hot[k] = toRoot(b.hot[k][0], b.hot[k][1]);
  for (const k in b.P) { const u = b.P[k].userData; u.base = b.P[k].position.clone(); u.baseR = b.P[k].rotation.clone(); u.baseS = b.P[k].scale.clone(); }
  return { id, root, frame: b.g, parts: b.P, kind: b.kind, att: A, anchors: b.anchors, trig: b.trig,
    muzzle: find('muzzle'), eject: find('eject'), laser: find('laser'), reticle: find('reticle'),
    sight, eye: b.sight.eye, scope: !!b.sight.scope, hot };
}
export { BUILDERS, round, shell12, pose, gripR, wrapL, underL, sideL, pinchTop, pinchRightSide };
