// Gera todas as imagens do jogo a partir de art/keyart.html e art/mark.svg.
// Uso: node art/render.cjs  (precisa do servidor em http://localhost:8090 servindo a raiz do repo)
const { chromium } = require('playwright');
const fs = require('fs');
const R = __dirname + '/..';
const BASE = 'http://localhost:8090/art/keyart.html';
const mark = fs.readFileSync(__dirname + '/mark.svg', 'utf8');
const RES = R + '/android/app/src/main/res';
const icon = (size, { bg = true, round = false, scale = 1 } = {}) => `<!DOCTYPE html><html><body style="margin:0;background:transparent">
<svg width="${size}" height="${size}" viewBox="-128 -128 256 256" xmlns="http://www.w3.org/2000/svg">
<defs><radialGradient id="g" cx=".5" cy="1" r="1"><stop offset="0" stop-color="#ff7a2f" stop-opacity=".55"/><stop offset=".55" stop-color="#0e1110" stop-opacity="0"/></radialGradient></defs>
${bg ? (round ? '<circle r="128" fill="#0e1110"/><circle r="128" fill="url(#g)"/>' : '<rect x="-128" y="-128" width="256" height="256" rx="44" fill="#0e1110"/><rect x="-128" y="-128" width="256" height="256" rx="44" fill="url(#g)"/>') : ''}
<g transform="scale(${scale})">${mark}</g></svg></body></html>`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const shot = async (v, path, opts = {}) => {
    await p.goto(BASE + '?v=' + v); await p.waitForSelector('body[data-ready]'); await p.waitForTimeout(300);
    await p.locator('#s').screenshot({ path, omitBackground: true, ...opts });
  };
  fs.mkdirSync(R + '/web/img', { recursive: true });
  await shot('full', R + '/web/img/keyart.jpg', { type: 'jpeg', quality: 86 });
  await shot('scene', R + '/web/img/scene.jpg', { type: 'jpeg', quality: 80 });
  await shot('logo', R + '/web/img/logo.png');

  const icons = [['mdpi', 48, 108], ['hdpi', 72, 162], ['xhdpi', 96, 216], ['xxhdpi', 144, 324], ['xxxhdpi', 192, 432]];
  const ic = async (html, size, path) => { await p.setViewportSize({ width: size, height: size }); await p.setContent(html); await p.locator('svg').screenshot({ path, omitBackground: true }); };
  await ic(icon(512, { scale: .92 }), 512, R + '/web/icon-512.png');
  await ic(icon(192, { scale: .92 }), 192, R + '/web/icon-192.png');
  fs.writeFileSync(R + '/web/icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-128 -128 256 256"><rect x="-128" y="-128" width="256" height="256" rx="44" fill="#0e1110"/>${mark.replace(/<!--.*?-->/s, '').replace('<g>', '<g transform="scale(.92)">')}</svg>`);
  for (const [d, s, f] of icons) {
    await ic(icon(s, { scale: .92 }), s, `${RES}/mipmap-${d}/ic_launcher.png`);
    await ic(icon(s, { round: true, scale: .86 }), s, `${RES}/mipmap-${d}/ic_launcher_round.png`);
    await ic(icon(f, { bg: false, scale: .58 }), f, `${RES}/mipmap-${d}/ic_launcher_foreground.png`);
  }
  // telas de abertura (splash) do Android
  const splash = async (w, h, path) => {
    await p.setViewportSize({ width: w, height: h });
    const img = fs.readFileSync(R + '/web/img/logo.png').toString('base64');
    await p.setContent(`<body style="margin:0;width:${w}px;height:${h}px;background:#0e1110 radial-gradient(90% 60% at 50% 100%,#5a2a14,#0e1110 70%);display:grid;place-items:center"><img src="data:image/png;base64,${img}" style="width:${Math.min(w, h) * .9}px"></body>`);
    await p.screenshot({ path });
  };
  for (const f of fs.readdirSync(RES).filter(f => f.startsWith('drawable'))) {
    const fp = `${RES}/${f}/splash.png`; if (!fs.existsSync(fp)) continue;
    const buf = fs.readFileSync(fp); await splash(buf.readUInt32BE(16), buf.readUInt32BE(20), fp);
  }
  await b.close();
  console.log('ok');
})();
