// Visão computacional do Kill GunX
//  - Detecta pessoas e o "esqueleto" (33 pontos) com MediaPipe Pose, rodando no próprio celular (sem internet).
//  - Diz se a mira está na cabeça, tronco ou membros de alguém.
//  - Estima a distância pela altura do tronco na imagem.
//  - Identifica QUEM é a pessoa comparando as cores da roupa com o "scan" que cada jogador fez no lobby.
import { FilesetResolver, PoseLandmarker } from '../vendor/mediapipe/vision_bundle.mjs';

const L = { nose: 0, lEar: 7, rEar: 8, lSh: 11, rSh: 12, lEl: 13, rEl: 14, lWr: 15, rWr: 16, lHip: 23, rHip: 24, lKn: 25, rKn: 26, lAn: 27, rAn: 28 };
const HFOV = 68 * Math.PI / 180;        // campo de visão horizontal típico da câmera principal (paisagem)

export class Vision {
  constructor() { this.pose = null; this.ready = false; this.last = { t: 0, poses: [] }; this.cv = document.createElement('canvas'); this.cx = this.cv.getContext('2d', { willReadFrequently: true }); this.lastTs = 0; }

  async init() {
    if (this.ready || this._loading) return this._loading;
    this._loading = (async () => {
      const files = await FilesetResolver.forVisionTasks(new URL('../vendor/mediapipe/wasm', import.meta.url).href);
      const opts = d => ({ baseOptions: { modelAssetPath: new URL('../models/pose_landmarker_lite.task', import.meta.url).href, delegate: d },
        runningMode: 'VIDEO', numPoses: 3, minPoseDetectionConfidence: .45, minPosePresenceConfidence: .45, minTrackingConfidence: .4 });
      try { this.pose = await PoseLandmarker.createFromOptions(files, opts('GPU')); this.delegate = 'GPU'; }
      catch (e) { console.warn('GPU indisponível, usando CPU', e); this.pose = await PoseLandmarker.createFromOptions(files, opts('CPU')); this.delegate = 'CPU'; }
      this.ready = true;
    })();
    return this._loading;
  }

  // view = { sw, sh, cssZoom, cropZoom, mirror }
  // cropZoom > 1: roda a IA só no centro ampliado (ajuda a achar gente longe quando está mirando)
  detect(video, view) {
    if (!this.ready || !video.videoWidth) return this.last;
    const W = video.videoWidth, H = video.videoHeight, z = Math.max(1, view.cropZoom || 1);
    let src = video, cw = W, ch = H;
    if (z > 1.05) {
      cw = W / z; ch = H / z;
      const c = this._crop || (this._crop = document.createElement('canvas'));
      c.width = Math.round(Math.min(960, cw * 1.5)); c.height = Math.round(c.width * ch / cw);
      c.getContext('2d').drawImage(video, (W - cw) / 2, (H - ch) / 2, cw, ch, 0, 0, c.width, c.height);
      src = c;
    }
    let ts = performance.now(); if (ts <= this.lastTs) ts = this.lastTs + 1; this.lastTs = ts;
    let res;
    try { res = this.pose.detectForVideo(src, ts); } catch (e) { console.warn(e); return this.last; }
    const k = Math.max(view.sw / W, view.sh / H) * (view.cssZoom || 1);
    const f = (W / 2) / Math.tan(HFOV / 2);
    const poses = (res.landmarks || []).map(lms => {
      // ponto normalizado do recorte → pixel do quadro → pixel da tela
      const fr = lms.map(p => ({ x: W / 2 + (p.x - .5) * cw, y: H / 2 + (p.y - .5) * ch, v: p.visibility ?? 1 }));
      const sc = fr.map(p => ({ x: view.sw / 2 + (view.mirror ? -1 : 1) * (p.x - W / 2) * k, y: view.sh / 2 + (p.y - H / 2) * k, v: p.v }));
      const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      const torsoPx = Math.hypot(mid(fr[L.lSh], fr[L.rSh]).x - mid(fr[L.lHip], fr[L.rHip]).x, mid(fr[L.lSh], fr[L.rSh]).y - mid(fr[L.lHip], fr[L.rHip]).y);
      const shPx = Math.hypot(fr[L.lSh].x - fr[L.rSh].x, fr[L.lSh].y - fr[L.rSh].y);
      const est = Math.max(torsoPx / .5, shPx / .4);   // px por metro (tronco ≈ 50 cm, ombros ≈ 40 cm)
      return { fr, sc, dist: est > 1 ? f / est : 99 };
    });
    this.last = { t: performance.now(), poses };
    return this.last;
  }

  // Qual parte do corpo está no ponto (px, py) da tela?  → { pose, zone: 'head'|'torso'|'limb' } ou null
  hitTest(poses, px, py) {
    let best = null;
    for (const p of poses) {
      const s = p.sc, sh = Math.hypot(s[L.lSh].x - s[L.rSh].x, s[L.lSh].y - s[L.rSh].y), torsoLen = Math.hypot((s[L.lSh].x + s[L.rSh].x - s[L.lHip].x - s[L.rHip].x) / 2, (s[L.lSh].y + s[L.rSh].y - s[L.lHip].y - s[L.rHip].y) / 2);
      const unit = Math.max(sh, torsoLen * .8, 8);
      // cabeça: círculo no centro entre orelhas/nariz
      const hc = { x: (s[L.lEar].x + s[L.rEar].x + s[L.nose].x) / 3, y: (s[L.lEar].y + s[L.rEar].y + s[L.nose].y) / 3 };
      const hr = Math.max(Math.hypot(s[L.lEar].x - s[L.rEar].x, s[L.lEar].y - s[L.rEar].y) * .8, unit * .3);
      let zone = null;
      if (Math.hypot(px - hc.x, py - hc.y) <= hr) zone = 'head';
      else if (inPoly(px, py, grow([s[L.lSh], s[L.rSh], s[L.rHip], s[L.lHip]], 1.12))) zone = 'torso';
      else {
        const limbs = [[L.lSh, L.lEl, .13], [L.lEl, L.lWr, .11], [L.rSh, L.rEl, .13], [L.rEl, L.rWr, .11], [L.lHip, L.lKn, .19], [L.lKn, L.lAn, .14], [L.rHip, L.rKn, .19], [L.rKn, L.rAn, .14]];
        for (const [a, b, r] of limbs) if (s[a].v > .35 && s[b].v > .35 && segDist(px, py, s[a], s[b]) <= unit * r) { zone = 'limb'; break; }
      }
      if (zone && (!best || p.dist < best.pose.dist)) best = { pose: p, zone };   // o mais perto bloqueia quem está atrás
    }
    return best;
  }

  // Histograma de cores da roupa (tronco e, se visível, pernas). Serve para identificar o jogador.
  signature(video, pose) {
    const f = pose.fr, top = this._hist(video, shrink([f[L.lSh], f[L.rSh], f[L.rHip], f[L.lHip]], .78));
    const legsVisible = f[L.lKn].v > .5 && f[L.rKn].v > .5;
    const bottom = legsVisible ? this._hist(video, shrink([f[L.lHip], f[L.rHip], f[L.rKn], f[L.lKn]], .7)) : null;
    return top ? { top, bottom } : null;
  }
  // Assinatura sem IA (aponta a câmera para o peito/colete): círculo central
  centerSignature(video, frac = .12) {
    const W = video.videoWidth, H = video.videoHeight, r = Math.min(W, H) * frac, poly = [];
    for (let i = 0; i < 12; i++) poly.push({ x: W / 2 + Math.cos(i / 12 * 6.283) * r, y: H / 2 + Math.sin(i / 12 * 6.283) * r });
    const top = this._hist(video, poly);
    return top ? { top, bottom: null } : null;
  }

  _hist(video, poly) {
    const xs = poly.map(p => p.x), ys = poly.map(p => p.y);
    const x0 = Math.max(0, Math.min(...xs)), y0 = Math.max(0, Math.min(...ys)), x1 = Math.min(video.videoWidth, Math.max(...xs)), y1 = Math.min(video.videoHeight, Math.max(...ys));
    if (x1 - x0 < 6 || y1 - y0 < 6) return null;
    const N = 32; this.cv.width = this.cv.height = N;
    this.cx.drawImage(video, x0, y0, x1 - x0, y1 - y0, 0, 0, N, N);
    const d = this.cx.getImageData(0, 0, N, N).data, h = new Float32Array(BINS);
    let n = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const X = x0 + (i + .5) / N * (x1 - x0), Y = y0 + (j + .5) / N * (y1 - y0);
      if (!inPoly(X, Y, poly)) continue;
      const o = (j * N + i) * 4; h[bin(d[o], d[o + 1], d[o + 2])]++; n++;
    }
    if (n < 20) return null;
    return Array.from(h, x => Math.round(x / n * 1000) / 1000);
  }
}

// 12 matizes × 2 níveis de saturação + 4 tons neutros (preto, cinza escuro, cinza claro, branco)
const BINS = 28;
function bin(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, v = mx / 255, s = mx ? d / mx : 0;
  if (s < .22 || v < .16) return 24 + Math.min(3, Math.floor(v * 4));
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return Math.floor(h / 30) * 2 + (s > .55 ? 1 : 0);
}
const inter = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.min(a[i], b[i]); return s; };
export function similarity(a, b) {
  if (!a?.top || !b?.top) return 0;
  const t = inter(a.top, b.top);
  return a.bottom && b.bottom ? t * .7 + inter(a.bottom, b.bottom) * .3 : t;
}
// cor "média" da assinatura para mostrar na tela
export function sigColor(sig) {
  if (!sig?.top) return '#333';
  let best = 0, bi = 0; sig.top.forEach((v, i) => { if (v > best) { best = v; bi = i; } });
  if (bi >= 24) return ['#111', '#555', '#aaa', '#eee'][bi - 24];
  return `hsl(${Math.floor(bi / 2) * 30 + 15} ${bi % 2 ? 85 : 45}% 50%)`;
}

function inPoly(x, y, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > y) !== (p[j].y > y) && x < (p[j].x - p[i].x) * (y - p[i].y) / (p[j].y - p[i].y) + p[i].x) c = !c; return c; }
function center(p) { return { x: p.reduce((a, q) => a + q.x, 0) / p.length, y: p.reduce((a, q) => a + q.y, 0) / p.length }; }
function grow(p, k) { const c = center(p); return p.map(q => ({ x: c.x + (q.x - c.x) * k, y: c.y + (q.y - c.y) * k })); }
const shrink = grow;
function segDist(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l));
  return Math.hypot(px - a.x - t * dx, py - a.y - t * dy);
}
export { L as LANDMARKS };
