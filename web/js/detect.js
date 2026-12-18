// Detecção de acerto por cor: cada jogador usa um colete/camiseta/faixa de cor forte e única.
// No tiro, o app olha os pixels no centro da mira e verifica qual "assinatura de cor" ocupa a área.

const N = 40;                         // amostra reduzida N×N pixels (barato, roda em qualquer celular)
const cv = document.createElement('canvas');
cv.width = cv.height = N;
const cx = cv.getContext('2d', { willReadFrequently: true });

function rgb2hsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return [h, mx ? d / mx : 0, mx];
}
export const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

// Lê um quadrado do centro do vídeo (com deslocamento opcional) em fração do menor lado da TELA.
// zoomCss = zoom digital aplicado no <video> via CSS (o recorte encolhe na mesma proporção).
function grab(video, radiusFrac, zoomCss = 1, offX = 0, offY = 0) {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return null;
  const sw = innerWidth, sh = innerHeight;
  // object-fit: cover → escala do vídeo para a tela
  const k = Math.max(sw / vw, sh / vh) * zoomCss;
  const rScreen = radiusFrac * Math.min(sw, sh);
  const r = rScreen / k;                               // raio em pixels do vídeo
  const cxv = vw / 2 + (offX * Math.min(sw, sh)) / k;
  const cyv = vh / 2 + (offY * Math.min(sw, sh)) / k;
  cx.drawImage(video, cxv - r, cyv - r, 2 * r, 2 * r, 0, 0, N, N);
  return cx.getImageData(0, 0, N, N).data;
}

// Gera a assinatura da cor do colete a partir do centro da câmera
export function captureSignature(video) {
  const d = grab(video, 0.12);
  if (!d) return { error: 'Câmera ainda não está pronta.' };
  let sx = 0, sy = 0, ws = 0, ss = 0, vs = 0, n = 0, tot = 0, rr = 0, gg = 0, bb = 0;
  for (let i = 0; i < d.length; i += 4) {
    const x = (i / 4) % N - N / 2 + .5, y = Math.floor(i / 4 / N) - N / 2 + .5;
    if (x * x + y * y > (N / 2) ** 2) continue;
    tot++;
    const [h, s, v] = rgb2hsv(d[i], d[i + 1], d[i + 2]);
    if (s < .3 || v < .2) continue;
    const a = h * Math.PI / 180;
    sx += Math.cos(a) * s; sy += Math.sin(a) * s; ws += s;
    ss += s; vs += v; n++; rr += d[i]; gg += d[i + 1]; bb += d[i + 2];
  }
  if (n < tot * .45) return { error: 'Cor muito fraca/cinza. Use um colete de cor forte (neon é o ideal) e boa luz.' };
  const R = Math.min(1, Math.hypot(sx, sy) / ws);
  if (R < .55) return { error: 'Tem cores misturadas no círculo. Chegue mais perto para encher com uma cor só.' };
  let h = Math.atan2(sy, sx) * 180 / Math.PI; if (h < 0) h += 360;
  const std = Math.sqrt(-2 * Math.log(R)) * 180 / Math.PI;
  return {
    sig: {
      h: Math.round(h), ht: Math.round(Math.min(28, Math.max(12, std * 2.2))),
      s: +(ss / n).toFixed(2), v: +(vs / n).toFixed(2),
      rgb: [rr / n | 0, gg / n | 0, bb / n | 0],
    }
  };
}

// Para cada candidato {id, sig}, devolve a fração da área da mira coberta pela cor dele
export function scan(video, candidates, radiusFrac, zoomCss = 1, offX = 0, offY = 0) {
  const out = {};
  if (!candidates.length) return out;
  const d = grab(video, radiusFrac, zoomCss, offX, offY);
  if (!d) return out;
  const cnt = candidates.map(() => 0);
  let tot = 0;
  for (let i = 0; i < d.length; i += 4) {
    const x = (i / 4) % N - N / 2 + .5, y = Math.floor(i / 4 / N) - N / 2 + .5;
    if (x * x + y * y > (N / 2) ** 2) continue;
    tot++;
    const [h, s, v] = rgb2hsv(d[i], d[i + 1], d[i + 2]);
    for (let c = 0; c < candidates.length; c++) {
      const g = candidates[c].sig;
      if (s >= Math.max(.25, g.s * .5) && v >= Math.max(.15, g.v * .4) && hueDist(h, g.h) <= g.ht) cnt[c]++;
    }
  }
  candidates.forEach((c, i) => out[c.id] = cnt[i] / tot);
  return out;
}

// Melhor alvo acima do limite
export function bestHit(fill, minFill) {
  let id = null, f = 0;
  for (const k in fill) if (fill[k] > f) { f = fill[k]; id = k; }
  return f >= minFill ? { id, fill: f } : null;
}

export const sigCss = s => s ? `rgb(${s.rgb.join(',')})` : '';
