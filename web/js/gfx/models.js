// Modelos 3D das armas, feitos em código (sem arquivos externos) com materiais PBR.
// Sistema de coordenadas de desenho ("vista lateral"): x = para frente (cano), y = para cima, z = lado direito.
// Medidas em metros, com o eixo do cano em y = 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../../vendor/three/addons/RoundedBoxGeometry.js';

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
  T.brushed = canvasTex(256, (g, n) => { g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, n, n); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() > .5 ? 255 : 0},${0},${0},0)`; const v = 90 + rnd() * 90; g.fillStyle = `rgb(${v},${v},${v})`; g.globalAlpha = .25; g.fillRect(0, rnd() * n, n, 1 + rnd()); } g.globalAlpha = 1; }, { repeat: 14 });
  T.wear = canvasTex(256, (g, n) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, n, n); for (let i = 0; i < 260; i++) { const v = rnd() > .5 ? 170 : 70; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.beginPath(); g.ellipse(rnd() * n, rnd() * n, 2 + rnd() * 14, 1 + rnd() * 5, rnd() * 3, 0, 7); g.fill(); } }, { repeat: 10 });
  T.wood = canvasTex(512, (g, n) => {
    const grd = g.createLinearGradient(0, 0, 0, n); grd.addColorStop(0, '#5a2e14'); grd.addColorStop(.5, '#6e3a1a'); grd.addColorStop(1, '#4e2610'); g.fillStyle = grd; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 140; i++) { const y = rnd() * n, a = .05 + rnd() * .16; g.strokeStyle = rnd() > .5 ? `rgba(30,12,4,${a})` : `rgba(160,90,40,${a * .7})`; g.lineWidth = .5 + rnd() * 2.5; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= n; x += 16) g.lineTo(x, y + Math.sin(x / 60 + i) * 5 + Math.sin(x / 13 + i * 3) * 1.2); g.stroke(); }
    for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(25,10,3,.25)'; g.lineWidth = 1; const cx = rnd() * n, cy = rnd() * n; for (let r = 3; r < 22; r += 4) { g.beginPath(); g.ellipse(cx, cy, r * 2.4, r * .7, 0, 0, 7); g.stroke(); } }
  }, { repeat: 22, color: true });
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
    black:  std({ color: 0x17181a, metalness: .6, roughness: .52, roughnessMap: t.wear }),
    blued:  phy({ color: 0x1b2026, metalness: .95, roughness: .3, roughnessMap: t.wear, clearcoat: .4, clearcoatRoughness: .3 }),
    bright: std({ color: 0xa9adb2, metalness: 1, roughness: .26, roughnessMap: t.wear, bumpMap: t.brushed, bumpScale: .2 }),
    stain:  std({ color: 0xc4c7cb, metalness: 1, roughness: .32, bumpMap: t.brushed, bumpScale: .25 }),
    poly:   std({ color: 0x141516, metalness: 0, roughness: .8, bumpMap: t.stipple, bumpScale: .6 }),
    polyS:  std({ color: 0x18191a, metalness: .05, roughness: .6, roughnessMap: t.wear }),
    tan:    std({ color: 0x6b5a40, metalness: 0, roughness: .78, bumpMap: t.stipple, bumpScale: .5 }),
    od:     std({ color: 0x3b4029, metalness: 0, roughness: .8, bumpMap: t.stipple, bumpScale: .5 }),
    wood:   phy({ map: t.wood, color: 0x9a7a66, metalness: 0, roughness: .48, clearcoat: .35, clearcoatRoughness: .4 }),
    bakel:  phy({ color: 0x4a1a0c, metalness: 0, roughness: .42, clearcoat: .5, clearcoatRoughness: .3 }),
    brass:  std({ color: 0xc49a45, metalness: 1, roughness: .3 }),
    rubber: std({ color: 0x101010, metalness: 0, roughness: .95, bumpMap: t.stipple, bumpScale: 1 }),
    glass:  phy({ color: 0x0b1416, metalness: 0, roughness: .03, clearcoat: 1, transparent: true, opacity: .55, envMapIntensity: 2.5 }),
    lens:   phy({ color: 0x1d3a52, metalness: .3, roughness: .05, clearcoat: 1, envMapIntensity: 3 }),
    hole:   std({ color: 0x050505, metalness: 0, roughness: 1 }),
    dot:    new THREE.MeshBasicMaterial({ color: 0xff2a1a }),
    tritium:new THREE.MeshBasicMaterial({ color: 0x9dff6a }),
    white:  std({ color: 0xe8e8e8, roughness: .5 }),
    blade:  std({ color: 0xb9bec3, metalness: 1, roughness: .22, bumpMap: t.brushed, bumpScale: .15 }),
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
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); return o; };
// perfil 2D extrudado com chanfro (pega luz nas bordas)
function ext(pts, t, m, { b = .0015, r = 0, holes = [], z = 0, curve = 6 } = {}) {
  const s = rpath(new THREE.Shape(), pts, r);
  for (const h of holes) s.holes.push(rpath(new THREE.Path(), h.pts || h, h.r ?? r));
  const d = Math.max(.0004, t - 2 * b);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: b > .004 ? 4 : 2, curveSegments: curve });
  g.translate(0, 0, -d / 2 + z);
  return mesh(g, m);
}
// cilindro ao longo de x
function cyl(r, x0, x1, m, { y = 0, z = 0, r2 = r, seg = 28, open = false } = {}) {
  const g = new THREE.CylinderGeometry(r2, r, x1 - x0, seg, 1, open); g.rotateZ(-Math.PI / 2); g.translate((x0 + x1) / 2, y, z);
  return mesh(g, m);
}
// cilindro "em pé" (eixo y) ou de lado (eixo z)
function cylY(r, y0, y1, m, { x = 0, z = 0, seg = 20 } = {}) { const g = new THREE.CylinderGeometry(r, r, y1 - y0, seg); g.translate(x, (y0 + y1) / 2, z); return mesh(g, m); }
function cylZ(r, z0, z1, m, { x = 0, y = 0, seg = 20 } = {}) { const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); return mesh(g, m); }
// torno: perfil [[x, raio], ...] girado em volta do eixo x
function lathe(prof, m, { y = 0, z = 0, seg = 40 } = {}) {
  const g = new THREE.LatheGeometry(prof.map(([x, r]) => new THREE.Vector2(Math.max(r, .0001), x)), seg);
  g.rotateZ(-Math.PI / 2); g.translate(0, y, z);
  return mesh(g, m);
}
function box(x0, x1, y0, y1, t, m, { z = 0, r = .0015 } = {}) {
  const g = new RoundedBoxGeometry(x1 - x0, y1 - y0, t, 2, Math.min(r, (x1 - x0) / 2.1, (y1 - y0) / 2.1, t / 2.1));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, z); return mesh(g, m);
}
// trilho picatinny
function rail(g, x0, x1, y, m, w = .021) {
  g.add(box(x0, x1, y, y + .005, w, m, { r: .001 }));
  for (let x = x0 + .004; x < x1 - .004; x += .01) g.add(box(x, x + .0052, y + .004, y + .0085, w + .002, m, { r: .0008 }));
}
// ranhuras (serrilhado) nas laterais
function grooves(g, x0, x1, y0, y1, zSide, n, m) {
  const step = (x1 - x0) / n;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) g.add(box(x0 + i * step, x0 + i * step + step * .45, y0, y1, .0012, m, { z: s * zSide, r: .0003 }));
}
const at = (g, o, x, y, z = 0) => { o.position.set(x, y, z); g.add(o); return o; };
const mark = (g, name, x, y, z = 0) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); g.add(o); return o; };

// ---------- miras ----------
function redDot(g, x, y, M) {   // mira holográfica sobre o trilho em y
  g.add(box(x, x + .075, y, y + .012, .034, M.black, { r: .003 }));
  g.add(ext([[x + .008, y + .01], [x + .07, y + .01], [x + .07, y + .046], [x + .064, y + .05], [x + .016, y + .05], [x + .008, y + .044]], .036, M.black,
    { r: .004, b: .001, holes: [[[x + .015, y + .015], [x + .063, y + .015], [x + .063, y + .044], [x + .015, y + .044]]] }));
  const gl = box(x + .06, x + .0615, y + .015, y + .044, .03, M.glass, { r: .0004 }); g.add(gl);
  g.add(cylZ(.0055, .017, .025, M.polyS, { x: x + .035, y: y + .03 }));
  g.add(box(x + .002, x + .012, y + .004, y + .02, .03, M.black, { r: .002 }));
  const d = new THREE.Mesh(new THREE.CircleGeometry(.0012, 16), M.dot); d.rotation.y = -Math.PI / 2; d.position.set(x + .059, y + .0295, 0); g.add(d);
  return y + .0295;   // altura da linha de visada
}
function scope(g, x0, x1, y, M, { obj = .028, tube = .015, rings = [], turret = true } = {}) {
  const L = x1 - x0;
  g.add(lathe([[x0, .0], [x0, .02], [x0 + .004, .022], [x0 + .07, .021], [x0 + .09, tube + .002], [x0 + .095, tube], [x1 - L * .28, tube], [x1 - L * .18, obj], [x1 - .004, obj], [x1, obj - .002], [x1, 0]], M.blued, { y }));
  for (const s of [x0 + .074, x0 + .086]) g.add(lathe([[s, 0], [s, .0215], [s + .004, .0215], [s + .004, 0]], M.rubber, { y }));
  const rl = new THREE.Mesh(new THREE.CircleGeometry(obj - .004, 40), M.lens); rl.rotation.y = Math.PI / 2; rl.position.set(x1 + .0005, y, 0); g.add(rl);
  const el = new THREE.Mesh(new THREE.CircleGeometry(.017, 40), M.lens); el.rotation.y = -Math.PI / 2; el.position.set(x0 - .0005, y, 0); g.add(el);
  if (turret) {
    const tx = x0 + L * .5;
    g.add(cylY(.012, y + tube - .002, y + tube + .02, M.blued, { x: tx })); g.add(cylY(.0125, y + tube + .012, y + tube + .022, M.black, { x: tx }));
    g.add(cylZ(.012, tube - .002, tube + .02, M.blued, { x: tx, y })); g.add(cylZ(.0125, tube + .012, tube + .022, M.black, { x: tx, y }));
    g.add(cylZ(.009, -tube - .016, -tube + .002, M.blued, { x: tx + .01, y }));
  }
  for (const rx of rings) { g.add(lathe([[rx, 0], [rx, tube + .004], [rx + .016, tube + .004], [rx + .016, 0]], M.black, { y })); g.add(box(rx, rx + .016, y - tube - .03, y - tube + .002, .022, M.black, { r: .002 })); }
  return y;
}

// ---------- armas ----------
function stdGrip(g, x, y, M, m = M.poly, len = .115) {
  g.add(ext([[x, y], [x + .03, y], [x + .025, y - .03, .012], [x + .016, y - len + .006], [x - .012, y - len + .008, .01], [x - .008, y - .04]], .033, m, { r: .006, b: .008 }));
}
function guard(g, x0, x1, y, M, m = M.black) {
  g.add(ext([[x0, y], [x1, y], [x1, y - .008], [x1 - .012, y - .032, .01], [x0 + .004, y - .034, .008], [x0, y - .02]], .012, m,
    { r: .002, holes: [[[x0 + .008, y - .005], [x1 - .008, y - .005], [x1 - .016, y - .027], [x0 + .009, y - .027]]] }));
  g.add(ext([[x0 + .022, y], [x0 + .03, y], [x0 + .028, y - .016], [x0 + .036, y - .024], [x0 + .03, y - .025], [x0 + .019, y - .014]], .006, M.bright, { b: .0008 }));
}

function buildKX47(M) {
  const g = new THREE.Group(), P = {};
  g.add(ext([[0, -.112], [.014, -.114], [.205, -.05], [.215, -.04], [.215, .012], [.17, .015], [.012, -.004], [0, -.008]], .04, M.wood, { r: .006, b: .008 }));
  g.add(box(-.006, .004, -.12, -.002, .045, M.steel, { r: .002 }));
  g.add(box(.205, .47, -.04, .019, .048, M.blued, { r: .003 }));
  const dc = cyl(.0235, .215, .462, M.blued, { y: .016 }); dc.scale.set(1, .62, 1); dc.position.y = .007; g.add(dc);
  for (let x = .24; x < .44; x += .045) g.add(box(x, x + .02, .028, .031, .03, M.black, { r: .001 }));
  for (const x of [.23, .28, .36, .44]) for (const s of [-1, 1]) g.add(cylZ(.0022, s * .024, s * .0255, M.bright, { x, y: -.03 }));
  g.add(box(.44, .49, .018, .04, .032, M.blued, { r: .002 })); g.add(box(.448, .5, .04, .047, .03, M.blued, { r: .001 }));
  g.add(ext([[.475, .024], [.655, .024], [.655, .036], [.49, .04]], .03, M.wood, { r: .006, b: .006 }));
  g.add(cyl(.011, .62, .7, M.blued, { y: .032 }));
  g.add(ext([[.476, -.034], [.664, -.026], [.676, .0], [.674, .008], [.476, .01]], .042, M.wood, { r: .008, b: .008 }));
  g.add(cyl(.0088, .47, .87, M.blued, { seg: 24 }));
  g.add(box(.66, .7, -.012, .042, .03, M.blued, { r: .003 }));
  g.add(box(.79, .832, -.012, .022, .024, M.blued, { r: .002 }));
  g.add(box(.806, .811, .02, .051, .004, M.black, { r: .0005 }));
  for (const s of [-1, 1]) g.add(box(.8, .816, .02, .056, .003, M.blued, { z: s * .011, r: .0006 }));
  g.add(lathe([[.865, 0], [.865, .0125], [.905, .0125], [.905, .009], [.908, .009], [.908, 0]], M.blued));
  g.add(box(.875, .9, .009, .014, .004, M.hole, { r: .0005 }));
  // empunhadura + guarda-mato + gatilho
  g.add(ext([[.258, -.042], [.288, -.042], [.27, -.15, .01], [.242, -.152, .01], [.24, -.14]], .03, M.bakel, { r: .008, b: .008 }));
  guard(g, .29, .37, -.04, M, M.blued);
  // carregador curvo
  const mag = new THREE.Group(); mag.name = 'mag';
  const ms = new THREE.Shape(); ms.moveTo(.372, -.04); ms.lineTo(.44, -.04); ms.quadraticCurveTo(.465, -.15, .505, -.245); ms.lineTo(.47, -.262); ms.quadraticCurveTo(.405, -.15, .372, -.04);
  const mg = new THREE.ExtrudeGeometry(ms, { depth: .026, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 2, curveSegments: 16 }); mg.translate(0, 0, -.013);
  mag.add(mesh(mg, M.bakel));
  const rs = new THREE.Shape(); rs.moveTo(.395, -.06); rs.quadraticCurveTo(.43, -.16, .47, -.23); rs.lineTo(.476, -.227); rs.quadraticCurveTo(.437, -.157, .402, -.058);
  for (const s of [-1, 1]) { const rg = new THREE.ExtrudeGeometry(rs, { depth: .002, bevelEnabled: false, curveSegments: 12 }); rg.translate(0, 0, s * .0165 - .001); mag.add(mesh(rg, M.bakel)); }
  g.add(mag); P.mag = mag;
  g.add(box(.36, .375, -.06, -.04, .012, M.blued));
  // seletor e alavanca de manejo (direita)
  g.add(box(.3, .445, -.004, .007, .004, M.blued, { z: .026, r: .0015 }));
  const bolt = new THREE.Group(); bolt.name = 'bolt'; bolt.add(box(.395, .44, .002, .014, .006, M.bright, { z: .026 })); bolt.add(cylZ(.0065, .026, .045, M.bright, { x: .438, y: .008 })); g.add(bolt); P.bolt = bolt;
  g.add(box(.335, .4, .004, .019, .002, M.hole, { z: .0245, r: .0005 }));
  mark(g, 'muzzle', .91, 0); mark(g, 'eject', .37, .012, .03); mark(g, 'sight', .3, .05);
  return { g, P, pivot: [.27, -.07], kind: 'rifle' };
}

function buildAR(M, o) {
  const g = new THREE.Group(), P = {};
  const body = o.color === 'tan' ? M.tan : M.black, fur = o.color === 'tan' ? M.tan : M.poly;
  const B = o.barrel;   // comprimento do cano após o receptor
  // receptor inferior + superior
  g.add(ext([[.2, -.005], [.43, -.005], [.43, -.03], [.405, -.04], [.405, -.088], [.33, -.088], [.33, -.06], [.24, -.06], [.205, -.05]], .042, M.black, { r: .003, b: .002 }));
  g.add(ext([[.198, -.005], [.45, -.005], [.45, .03], [.21, .03], [.198, .02]], .046, M.black, { r: .003, b: .002 }));
  rail(g, .205, .45, .03, M.black);
  g.add(box(.3, .37, .004, .02, .002, M.black, { z: .0236, r: .0005 }));   // tampa da janela de ejeção
  g.add(cylZ(.0075, .018, .034, M.black, { x: .42, y: .018 }));            // forward assist
  const bolt = new THREE.Group(); bolt.name = 'bolt'; bolt.add(box(.19, .215, .016, .028, .05, M.black, { r: .002 })); g.add(bolt); P.bolt = bolt;
  for (const x of [.23, .4]) for (const s of [-1, 1]) g.add(cylZ(.0025, s * .021, s * .0225, M.steel, { x, y: -.02 }));
  // guarda-mão octogonal com trilho
  const hg = new THREE.CylinderGeometry(.024, .024, B * .82, 8); hg.rotateZ(-Math.PI / 2); hg.rotateX(Math.PI / 8); hg.translate(.45 + B * .41, .006, 0);
  g.add(mesh(hg, body)); rail(g, .45, .45 + B * .82, .028, M.black, .02);
  for (let x = .48; x < .45 + B * .78; x += .045) for (const s of [-1, 1]) g.add(box(x, x + .022, -.004, .006, .001, M.hole, { z: s * .023, r: .0005 }));
  g.add(cyl(.0085, .45, .45 + B + .01, M.black, { seg: 24 }));
  const mz = .45 + B + .01;
  g.add(lathe([[mz, 0], [mz, .011], [mz + .055, .011], [mz + .055, .008], [mz + .058, .008], [mz + .058, 0]], M.black));
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; const s = box(mz + .012, mz + .05, -.0015, .0015, .004, M.hole, { r: .0005 }); s.position.set(0, Math.cos(a) * .0105, Math.sin(a) * .0105); s.rotation.x = -a; g.add(s); }
  // tubo do buffer + coronha
  g.add(cyl(.015, .06, .205, M.black, { y: .0 }));
  for (let x = .08; x < .19; x += .018) g.add(box(x, x + .006, -.017, -.012, .012, M.hole, { r: .0005 }));
  g.add(ext([[0, -.084], [.02, -.089], [.14, -.03], [.15, -.012], [.15, .02], [.02, .024], [0, .018]], .036, fur,
    { r: .006, b: .006, holes: [{ pts: [[.035, -.056], [.095, -.03], [.095, -.012], [.035, -.012]], r: .008 }] }));
  g.add(box(-.008, .002, -.094, .028, .048, M.rubber, { r: .004 }));
  stdGrip(g, .228, -.045, M, fur, .125);
  guard(g, .262, .335, -.058, M);
  // carregador STANAG levemente curvo
  const mag = new THREE.Group(); mag.name = 'mag';
  const ms = new THREE.Shape(); ms.moveTo(.334, -.06); ms.lineTo(.401, -.06); ms.quadraticCurveTo(.41, -.16, .43, -(o.mag === 20 ? .19 : .245)); ms.lineTo(.363, -(o.mag === 20 ? .198 : .253)); ms.quadraticCurveTo(.345, -.16, .334, -.06);
  const mg = new THREE.ExtrudeGeometry(ms, { depth: .018, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 2, curveSegments: 14 }); mg.translate(0, 0, -.009);
  mag.add(mesh(mg, o.color === 'tan' ? M.tan : M.polyS));
  g.add(mag); P.mag = mag;
  let sy;
  if (o.optic === 'scope') sy = scope(g, .19, .5, .085, M, { rings: [.26, .4], obj: .026, tube: .015 });
  else { sy = redDot(g, .27, .036, M); g.add(box(.44, .46, .036, .056, .014, M.black, { r: .002 })); }
  mark(g, 'muzzle', mz + .06, 0); mark(g, 'eject', .34, .012, .03); mark(g, 'sight', o.optic === 'scope' ? .12 : .22, sy);
  return { g, P, pivot: [.235, -.07], kind: 'rifle' };
}

function buildP9(M) {
  const g = new THREE.Group(), P = {};
  const slide = new THREE.Group(); slide.name = 'slide';
  slide.add(ext([[0, -.01], [.19, -.01], [.19, .016], [.183, .022], [.006, .022], [0, .016]], .026, M.blued, { r: .002, b: .0035 }));
  grooves(slide, .012, .05, -.006, .018, .0137, 8, M.hole); grooves(slide, .15, .18, -.006, .018, .0137, 6, M.hole);
  slide.add(box(.085, .13, .006, .022, .002, M.hole, { z: .0128, r: .0005 }));
  slide.add(box(.008, .022, .021, .031, .022, M.black, { r: .0015 }));
  for (const s of [-1, 1]) slide.add(cylZ(.0012, s * .003, s * .0035, M.tritium, { x: .015, y: .027 }));
  slide.add(box(.174, .182, .021, .029, .005, M.black, { r: .001 })); slide.add(cylZ(.0013, -.0027, .0027, M.tritium, { x: .178, y: .0265 }));
  g.add(slide); P.slide = slide;
  g.add(lathe([[.185, 0], [.185, .0065], [.193, .0065], [.193, .0045], [.193, 0]], M.bright));
  g.add(cyl(.0042, .186, .1935, M.hole));
  g.add(ext([[.035, -.01], [.188, -.01], [.188, -.022], [.12, -.026], [.105, -.03], [.06, -.03], [.03, -.024]], .026, M.poly, { r: .003, b: .002 }));
  for (let x = .14; x < .18; x += .012) g.add(box(x, x + .005, -.026, -.021, .028, M.hole, { r: .0005 }));
  g.add(ext([[-.01, -.014], [.05, -.014], [.046, -.03], [.032, -.122, .008], [.002, -.12, .01], [-.012, -.036], [-.022, -.024, .006], [-.018, -.014]], .022, M.poly, { r: .005, b: .0075 }));
  g.add(box(-.007, .04, -.136, -.122, .03, M.polyS, { r: .003 }));
  guard(g, .058, .118, -.024, M, M.poly);
  mark(g, 'muzzle', .195, 0); mark(g, 'eject', .1, .016, .02); mark(g, 'sight', -.02, .029);
  return { g, P, pivot: [.02, -.06], kind: 'pistol' };
}

function buildMagnum(M) {
  const g = new THREE.Group(), P = {};
  g.add(ext([[-.01, .014], [.125, .014], [.125, -.04], [.06, -.042], [.03, -.046], [0, -.032], [-.015, -.004]], .03, M.stain, { r: .004, b: .002, holes: [{ pts: [[.04, .008], [.116, .008], [.116, -.036], [.04, -.036]], r: .004 }] }));
  g.add(cyl(.0095, .125, .33, M.stain, { seg: 28 })); g.add(cyl(.005, .3295, .331, M.hole));
  g.add(box(.125, .33, .006, .019, .012, M.stain, { r: .002 }));
  for (let x = .14; x < .3; x += .028) g.add(box(x, x + .02, .016, .0195, .0125, M.hole, { r: .0005 }));
  g.add(box(.125, .33, -.03, -.004, .019, M.stain, { r: .004 }));
  g.add(box(.312, .322, .019, .03, .004, M.black, { r: .001 })); g.add(box(.314, .32, .022, .028, .0042, M.dot, { r: .0005 }));
  g.add(box(-.002, .02, .014, .022, .02, M.black, { r: .002 }));
  const cy = new THREE.Group(); cy.name = 'cyl'; cy.position.set(.078, -.014, 0);
  const cg = new THREE.CylinderGeometry(.023, .023, .072, 36); cg.rotateZ(-Math.PI / 2); cy.add(mesh(cg, M.stain));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + Math.PI / 6;
    const fl = box(-.028, .028, -.004, .004, .004, M.hole, { r: .002 }); fl.position.set(0, Math.cos(a) * .022, Math.sin(a) * .022); fl.rotation.x = -a; cy.add(fl);
    const ch = cyl(.0055, .035, .0365, M.brass); ch.position.set(0, Math.cos(a + Math.PI / 6) * .014, Math.sin(a + Math.PI / 6) * .014); cy.add(ch);
  }
  g.add(cy); P.cyl = cy;
  const hammer = new THREE.Group(); hammer.name = 'hammer'; hammer.position.set(.0, .006, 0);
  hammer.add(ext([[-.008, 0], [.012, 0], [.006, .02], [-.012, .03], [-.022, .028], [-.016, .018]], .008, M.stain, { b: .001 })); g.add(hammer); P.hammer = hammer;
  g.add(ext([[-.014, -.02], [.026, -.044], [.024, -.126, .012], [-.026, -.132, .014], [-.032, -.108], [-.023, -.032]], .028, M.wood, { r: .01, b: .009 }));
  guard(g, .025, .085, -.042, M, M.stain);
  mark(g, 'muzzle', .335, 0); mark(g, 'eject', .08, .0, .03); mark(g, 'sight', -.03, .025);
  return { g, P, pivot: [.0, -.07], kind: 'pistol' };
}

function buildVX9(M) {
  const g = new THREE.Group(), P = {};
  g.add(ext([[.17, -.018], [.43, -.018], [.43, .028], [.415, .034], [.18, .034], [.17, .024]], .046, M.poly, { r: .004, b: .003 }));
  rail(g, .19, .42, .034, M.black, .02);
  g.add(ext([[.2, -.018], [.37, -.018], [.37, -.03], [.355, -.05], [.29, -.05], [.27, -.065], [.21, -.06]], .042, M.poly, { r: .004, b: .002 }));
  g.add(box(.27, .33, -.006, .018, .002, M.hole, { z: .0235, r: .0005 }));
  const bolt = new THREE.Group(); bolt.name = 'bolt'; bolt.add(box(.36, .39, .004, .012, .03, M.black, { z: -.03, r: .002 })); g.add(bolt); P.bolt = bolt;
  g.add(lathe([[.43, 0], [.43, .021], [.44, .0225], [.6, .0225], [.61, .021], [.612, .008], [.612, 0]], M.black, { seg: 36 }));
  for (let x = .455; x < .59; x += .012) g.add(lathe([[x, 0], [x, .0228], [x + .002, .0228], [x + .002, 0]], M.polyS, { seg: 36 }));
  g.add(cyl(.0055, .611, .6125, M.hole));
  stdGrip(g, .21, -.05, M, M.poly, .11);
  guard(g, .245, .3, -.055, M, M.poly);
  const mag = new THREE.Group(); mag.name = 'mag';
  mag.add(ext([[.3, -.05], [.345, -.05], [.352, -.25], [.312, -.25]], .022, M.polyS, { r: .003, b: .002 })); mag.add(box(.308, .356, -.258, -.248, .026, M.poly, { r: .003 }));
  g.add(mag); P.mag = mag;
  for (const s of [-1, 1]) g.add(cyl(.004, .02, .18, M.black, { y: -.005, z: s * .019, seg: 12 }));
  g.add(box(.0, .02, -.075, .02, .045, M.rubber, { r: .006 }));
  g.add(box(.02, .04, -.03, -.0, .046, M.black, { r: .003 }));
  const sy = redDot(g, .26, .042, M);
  mark(g, 'muzzle', .615, 0); mark(g, 'eject', .3, .006, .03); mark(g, 'sight', .2, sy);
  return { g, P, pivot: [.215, -.07], kind: 'smg' };
}

function buildBreacher(M) {
  const g = new THREE.Group(), P = {};
  g.add(ext([[0, -.126], [.02, -.132], [.2, -.058], [.25, -.044], [.25, .012], [.21, .016], [.03, .002], [0, -.004]], .036, M.poly, { r: .008, b: .008 }));
  g.add(box(-.012, .002, -.136, .004, .048, M.rubber, { r: .005 }));
  g.add(ext([[.245, -.042], [.46, -.042], [.46, .026], [.44, .032], [.26, .032], [.245, .02]], .05, M.blued, { r: .006, b: .002 }));
  g.add(box(.31, .4, -.012, .016, .002, M.hole, { z: .0255, r: .001 }));
  g.add(box(.3, .42, -.044, -.04, .028, M.hole, { r: .001 }));
  guard(g, .27, .345, -.042, M, M.blued);
  g.add(cyl(.0115, .46, 1.0, M.blued, { y: .006, seg: 28 })); g.add(cyl(.009, .999, 1.001, M.hole, { y: .006 }));
  g.add(cyl(.011, .46, .93, M.blued, { y: -.022, seg: 24 })); g.add(cyl(.0105, .93, .945, M.black, { y: -.022 }));
  g.add(box(.9, .925, -.034, .018, .028, M.black, { r: .003 }));
  at(g, new THREE.Mesh(new THREE.SphereGeometry(.0028, 12, 8), M.brass), .99, .02, 0);
  g.add(box(.44, .47, .028, .036, .01, M.black, { r: .0015 }));
  const pump = new THREE.Group(); pump.name = 'pump';
  pump.add(ext([[.524, -.042], [.716, -.042], [.716, -.004], [.705, .002], [.535, .002], [.524, -.004]], .044, M.poly, { r: .01, b: .008 }));
  for (let x = .54; x < .71; x += .016) pump.add(box(x, x + .006, -.048, -.04, .06, M.hole, { r: .002 }));
  g.add(pump); P.pump = pump;
  mark(g, 'muzzle', 1.005, .006); mark(g, 'eject', .36, .0, .03); mark(g, 'sight', .22, .02);
  return { g, P, pivot: [.26, -.06], kind: 'shotgun' };
}

function buildCoach(M) {
  const g = new THREE.Group(), P = {};
  g.add(ext([[0, -.136], [.02, -.139], [.19, -.058], [.235, -.046], [.25, -.03], [.25, .008], [.2, .014], [.02, -.006], [0, -.01]], .036, M.wood, { r: .008, b: .008 }));
  g.add(box(-.01, .003, -.144, -.004, .044, M.rubber, { r: .004 }));
  g.add(ext([[.24, -.034], [.33, -.034], [.33, .014], [.31, .02], [.25, .02], [.24, .012]], .05, M.stain, { r: .006, b: .002 }));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.TorusGeometry(.004 + rnd() * .006, .0006, 4, 18), M.hole); c.position.set(.255 + rnd() * .06, -.026 + rnd() * .036, s * .0255); g.add(c); }
  g.add(box(.29, .325, .02, .026, .01, M.blued, { r: .002 }));
  guard(g, .245, .31, -.034, M, M.stain); g.add(box(.278, .283, -.034, -.05, .005, M.bright));
  const br = new THREE.Group(); br.name = 'barrels'; br.position.set(.33, -.02, 0);
  for (const s of [-1, 1]) { br.add(cyl(.0118, 0, .64, M.blued, { y: .022, z: s * .0118, seg: 28 })); br.add(cyl(.0092, .639, .641, M.hole, { y: .022, z: s * .0118 })); }
  br.add(box(0, .64, .03, .036, .008, M.blued, { r: .001 }));
  br.add(ext([[.02, -.006], [.24, -.002], [.25, .012], [.02, .012]], .05, M.wood, { r: .008, b: .003 }));
  at(br, new THREE.Mesh(new THREE.SphereGeometry(.0026, 12, 8), M.brass), .632, .039, 0);
  g.add(br); P.barrels = br;
  mark(g, 'muzzle', .975, .002); mark(g, 'eject', .33, .01, .02); mark(g, 'sight', .2, .022);
  return { g, P, pivot: [.25, -.06], kind: 'shotgun' };
}

function buildLongbow(M) {
  const g = new THREE.Group(), P = {};
  g.add(ext([[0, -.13], [.03, -.136], [.12, -.075], [.21, -.072], [.255, -.05], [.66, -.046], [.67, -.03], [.67, -.004], [.25, -.004], [.215, .018], [.03, .016], [0, .01]], .05, M.tan,
    { r: .006, b: .007, holes: [{ pts: [[.055, -.086], [.11, -.06], [.11, -.024], [.055, -.024]], r: .01 }, { pts: [[.41, -.03], [.61, -.029], [.61, -.02], [.41, -.02]], r: .004 }] }));
  g.add(box(.04, .17, .016, .034, .036, M.tan, { r: .005 })); for (const x of [.08, .14]) g.add(cylY(.004, .0, .02, M.black, { x }));
  g.add(box(-.012, .002, -.138, .012, .052, M.rubber, { r: .005 }));
  g.add(cyl(.018, .22, .46, M.blued, { y: .014, seg: 32 }));
  rail(g, .23, .45, .032, M.black, .02);
  g.add(box(.3, .37, -.003, .024, .002, M.hole, { z: .0185, r: .001 }));
  const bolt = new THREE.Group(); bolt.name = 'bolt'; bolt.position.set(.225, .014, 0);
  bolt.add(cyl(.0105, -.03, .0, M.bright, { seg: 24 }));
  const arm = cylZ(.0035, 0, .045, M.bright, { x: -.012 }); arm.rotation.x = -.5; arm.position.y = -.01; bolt.add(arm);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.009, 18, 12), M.black); knob.position.set(-.012, -.032, .04); bolt.add(knob);
  g.add(bolt); P.bolt = bolt;
  g.add(cyl(.012, .46, 1.12, M.blued, { y: .014, r2: .0088, seg: 32 }));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const f = box(.56, 1.0, -.0012, .0012, .004, M.hole, { r: .0006 }); f.position.set(0, .014 + Math.cos(a) * .0102, Math.sin(a) * .0102); f.rotation.x = -a; g.add(f); }
  g.add(box(1.115, 1.195, -.004, .032, .034, M.blued, { r: .004 }));
  for (const x of [1.13, 1.155, 1.18]) for (const s of [-1, 1]) g.add(box(x, x + .012, .0, .028, .002, M.hole, { z: s * .0172, r: .001 }));
  stdGrip(g, .255, -.05, M, M.tan, .11);
  guard(g, .29, .36, -.046, M, M.black);
  const mag = new THREE.Group(); mag.name = 'mag'; mag.add(box(.37, .44, -.11, -.04, .03, M.black, { r: .004 })); g.add(mag); P.mag = mag;
  for (const s of [-1, 1]) g.add(cyl(.005, .5, .66, M.black, { y: -.054, z: s * .012, seg: 10 }));
  const sy = scope(g, .2, .62, .085, M, { rings: [.28, .46] });
  mark(g, 'muzzle', 1.2, .014); mark(g, 'eject', .33, .014, .02); mark(g, 'sight', .12, sy);
  return { g, P, pivot: [.26, -.07], kind: 'sniper' };
}

function buildTitan(M) {
  const g = new THREE.Group(), P = {};
  g.add(ext([[0, -.096], [.02, -.1], [.2, -.048], [.24, -.04], [.24, .02], [.02, .026], [0, .02]], .036, M.poly, { r: .008, b: .007, holes: [{ pts: [[.045, -.064], [.165, -.038], [.165, -.008], [.045, -.008]], r: .008 }] }));
  g.add(box(-.01, .002, -.104, .03, .05, M.rubber, { r: .004 }));
  g.add(box(.235, .56, -.048, .036, .066, M.blued, { r: .005 }));
  const cover = new THREE.Group(); cover.name = 'cover'; cover.add(box(.3, .5, .036, .05, .062, M.black, { r: .004 })); g.add(cover); P.cover = cover;
  rail(g, .3, .5, .05, M.black, .02);
  g.add(box(.3, .44, .0, .02, .002, M.hole, { z: .0335, r: .001 }));
  const bolt = new THREE.Group(); bolt.name = 'bolt'; bolt.add(box(.47, .5, .005, .015, .016, M.black, { z: .04, r: .002 })); g.add(bolt); P.bolt = bolt;
  g.add(cyl(.013, .56, 1.04, M.blued, { y: .0, seg: 28 }));
  g.add(cyl(.024, .56, .79, M.black, { seg: 28, open: false }));
  for (let x = .58; x < .77; x += .024) for (let a = 0; a < 6; a++) { const h = cylY(.0045, -.001, .001, M.hole, { seg: 10 }); const an = a / 6 * Math.PI * 2; h.position.set(x + (a % 2) * .012, Math.cos(an) * .0241, Math.sin(an) * .0241); h.rotation.x = -an; g.add(h); }
  g.add(lathe([[1.04, 0], [1.04, .015], [1.09, .015], [1.09, .011], [1.094, .011], [1.094, 0]], M.black));
  g.add(box(.6, .66, .036, .085, .012, M.black, { r: .004 })); g.add(box(.6, .74, .078, .09, .02, M.black, { r: .005 })); g.add(box(.72, .74, .036, .085, .012, M.black, { r: .004 }));
  // bipé aberto
  for (const s of [-1, 1]) { const leg = cyl(.005, 0, .2, M.black, { seg: 10 }); leg.position.set(.92, -.012, s * .01); leg.rotation.set(s * .25, 0, -1.25); g.add(leg); g.add(box(.9, .94, -.02, -.005, .04, M.black)); }
  stdGrip(g, .25, -.048, M, M.poly, .115);
  guard(g, .285, .35, -.048, M, M.black);
  const mag = new THREE.Group(); mag.name = 'mag';
  mag.add(box(.36, .5, -.17, -.048, .095, M.od, { r: .008 })); mag.add(box(.38, .48, -.16, -.15, .097, M.black, { r: .002 }));
  for (let i = 0; i < 5; i++) { const c = cyl(.0055, 0, .056, M.brass, { seg: 12 }); c.rotation.y = Math.PI / 2; c.position.set(.42 + i * .011, -.04 + i * .006, -.045); mag.add(c); }
  g.add(mag); P.mag = mag;
  const sy = redDot(g, .34, .055, M);
  mark(g, 'muzzle', 1.1, 0); mark(g, 'eject', .38, .01, .035); mark(g, 'sight', .26, sy);
  return { g, P, pivot: [.255, -.07], kind: 'lmg' };
}

function buildKnife(M) {
  const g = new THREE.Group(), P = {};
  g.add(ext([[.0, -.016], [.12, -.016], [.12, .016], [.0, .016]], .026, M.rubber, { r: .012, b: .003 }));
  for (let x = .02; x < .11; x += .018) { const r = lathe([[x, 0], [x, .0172], [x + .006, .0172], [x + .006, 0]], M.rubber, { seg: 24 }); r.scale.set(1, 1, .85); g.add(r); }
  g.add(box(.118, .128, -.03, .03, .03, M.black, { r: .003 }));
  g.add(box(-.012, .002, -.018, .018, .03, M.black, { r: .005 }));
  const bl = ext([[.128, -.014], [.26, -.016], [.3, -.006], [.33, .008], [.28, .006], [.2, .012], [.128, .016]], .0045, M.blade, { r: .002, b: .0018, curve: 10 });
  g.add(bl);
  g.add(ext([[.14, .012], [.2, .009], [.2, .015], [.14, .016]], .005, M.black, { b: .0005 }));
  mark(g, 'muzzle', .33, 0); mark(g, 'eject', .1, 0, 0); mark(g, 'sight', -.1, .05);
  return { g, P, pivot: [.05, 0], kind: 'knife' };
}

const BUILDERS = {
  kx47: buildKX47, p9: buildP9, magnum: buildMagnum, vx9: buildVX9, breacher: buildBreacher, coach: buildCoach, longbow: buildLongbow, titan: buildTitan, knife: buildKnife,
  r4: M => buildAR(M, { barrel: .3, color: 'black', optic: 'dot', mag: 30 }),
  dmr: M => buildAR(M, { barrel: .42, color: 'tan', optic: 'scope', mag: 20 }),
};

// Cria a arma: root (frame do jogo: cano para -z, origem na empunhadura) + partes animáveis + marcadores
export function buildWeapon(id) {
  const M = materials();
  const b = BUILDERS[id](M);
  b.g.position.set(-b.pivot[0], -b.pivot[1], 0);
  const side = new THREE.Group(); side.add(b.g); side.rotation.y = Math.PI / 2;
  const root = new THREE.Group(); root.add(side); root.name = id;
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const find = n => { let r = null; root.traverse(o => { if (o.name === n) r = o; }); return r; };
  root.updateMatrixWorld(true);
  const local = n => { const o = find(n); const v = new THREE.Vector3(); o.getWorldPosition(v); return v; };
  return { id, root, parts: b.P, kind: b.kind, muzzle: find('muzzle'), eject: find('eject'), sight: local('sight'), muzzleLocal: local('muzzle') };
}
export { BUILDERS };
