import { WEAPONS, CATEGORIES, DEFAULT_LOADOUT, SLOTS, ATTACH, STAT_NAMES, statBars, statsFor, cleanAtt, slotOptions, attName, reloadTime } from './catalog.js';
import { Vision, similarity, sigColor } from './vision.js';
import { Gfx } from './gfx/engine.js';
import { sfx, unlockAudio } from './audio.js';
import { Net, newCode } from './net.js';
import { HostGame, MODES } from './host.js';

const VERSION = 'v0.4.0';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
$('ver').textContent = VERSION;

// ---------- dados salvos neste celular ----------
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('kgx-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('kgx-' + k, JSON.stringify(v)); } catch {} },
};
let loadout = store.get('loadout', DEFAULT_LOADOUT);
if (!WEAPONS[loadout.primary] || !WEAPONS[loadout.secondary]) loadout = { ...DEFAULT_LOADOUT };
const profile = store.get('profile', { xp: 0 });
const attAll = store.get('att', {});   // acessórios escolhidos por arma
const attOf = id => cleanAtt(id, attAll[id]);
const statsOf = id => statsFor(id, attOf(id));
const levelOf = xp => Math.floor(Math.sqrt(xp / 250)) + 1;
const xpAt = lv => 250 * (lv - 1) ** 2;
try { $('inName').value = localStorage.getItem('mr-name') || store.get('name', ''); } catch {}

// ---------- estado ----------
const gfx = new Gfx(), vision = new Vision();
let net = null, host = null, room = null, myId = null, code = '';
const G = { slot: 'primary', ammo: {}, stats: {}, bloom: 0, bloomT: 0, reloading: 0, reloadTimer: 0, lastShot: 0, ads: false, firing: false, autoTimer: 0, endsAt: 0, respawnAt: 0, inGame: false, det: { t: 0, poses: [] }, shots: 0, hits: 0, startXp: 0 };
let stream = null, track = null, facing = null, hwZoom = null, zoomNow = 1, cssZoom = 1, wakeLock = null;
const video = $('cam');

// ---------- utilidades ----------
const SCREENS_WITH_CAM = ['scrScan', 'scrGame'];
function show(id) {
  document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === id));
  $('camWrap').hidden = !SCREENS_WITH_CAM.includes(id);
  if (id === 'scrArsenal') { gfx.mount($('arsView'), gfx.preview); gfx.preview.setFrame($('arsStage')); }
  else if (id === 'scrEnd') { gfx.mount($('endView'), gfx.preview); gfx.preview.setFrame($('endView')); gfx.preview.setMode('browse'); }
  else if (id === 'scrGame') gfx.mount($('fpView'), gfx.fp);
  else gfx.unmount();
}
let toastT;
function toast(t, ms = 2500) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); }
const me = () => room?.players.find(p => p.id === myId);
const pl = id => room?.players.find(p => p.id === id);
const nameOf = id => (id === myId ? 'Você' : pl(id)?.name || '?');
function renderProfile() {
  const lv = levelOf(profile.xp);
  $('pLvl').textContent = lv; $('pName').textContent = $('inName').value.trim() || 'Jogador';
  $('pXp').style.width = (profile.xp - xpAt(lv)) / (xpAt(lv + 1) - xpAt(lv)) * 100 + '%';
}
renderProfile();
$('inName').addEventListener('input', renderProfile);

// ---------- IA ----------
function loadAI() {
  if (vision.ready || vision._loading) return vision._loading;
  aiState('load');
  return vision.init().then(() => aiState('ok')).catch(e => { console.error(e); aiState('err'); });
}
function aiState(s) {
  $('aiDot').className = 'aiDot ' + s;
  $('aiSub').textContent = { load: 'Carregando o modelo (só na primeira vez, ~20 MB)…', ok: `Pronta (${vision.delegate === 'GPU' ? 'placa de vídeo' : 'processador'}). Detecta pessoas sem colete.`, err: 'Não carregou neste aparelho. Use o scan sem IA (colete colorido).' }[s];
  $('aiPill').className = s === 'ok' ? 'ok' : ''; $('aiPill').textContent = s === 'ok' ? 'IA ativa' : s === 'load' ? 'IA carregando…' : 'IA indisponível';
}

// ---------- câmera ----------
async function startCam(f = 'environment') {
  if (stream && facing === f) return true;
  stopCam();
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: f }, width: { ideal: 1280 }, height: { ideal: 720 } } });
  } catch (e) { toast('Sem acesso à câmera. Permita a câmera nas configurações.', 5000); return false; }
  facing = f; video.srcObject = stream;
  track = stream.getVideoTracks()[0];
  const cap = track.getCapabilities?.() || {};
  hwZoom = cap.zoom && cap.zoom.max > 1 ? { min: cap.zoom.min, max: cap.zoom.max } : null;
  video.classList.toggle('mirror', f === 'user');
  await video.play().catch(() => {});
  return true;
}
function stopCam() { stream?.getTracks().forEach(t => t.stop()); stream = null; facing = null; }
function setZoom(z) {
  if (hwZoom) { zoomNow = clamp(z, hwZoom.min, hwZoom.max); track.applyConstraints({ advanced: [{ zoom: zoomNow }] }).catch(() => {}); cssZoom = 1; }
  else { cssZoom = z; zoomNow = 1; }
  video.style.transform = (facing === 'user' ? 'scaleX(-1) ' : '') + (cssZoom > 1 ? `scale(${cssZoom})` : '');
}
const viewInfo = () => ({ sw: innerWidth, sh: innerHeight, cssZoom, cropZoom: hwZoom ? 1 : cssZoom, mirror: facing === 'user' });
// pixels de tela por radiano (para converter dispersão em graus)
function pxPerRad() { const W = video.videoWidth || 1280, H = video.videoHeight || 720; return (W / 2) / Math.tan(34 * Math.PI / 180) * Math.max(innerWidth / W, innerHeight / H) * cssZoom * zoomNow; }

async function goLandscape() {
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch {}
  try { await screen.orientation?.lock?.('landscape'); } catch {}
}
async function keepAwake() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && G.inGame) keepAwake(); });

// ---------- menu ----------
function myName() {
  const n = $('inName').value.trim();
  if (!n) { $('menuMsg').textContent = 'Digite seu nome.'; $('inName').focus(); return null; }
  store.set('name', n); return n;
}
function wire(n) {
  net = n;
  net.onMsg = (m, from) => {
    if (host && net.isHost && ['join', 'sig', 'team', 'cfg', 'start', 'lobby', 'hit', 'infected', 'leave'].includes(m.t)) return host.handle(m, from);
    onRoomMsg(m);
  };
  net.onPeerLeave = id => host?.handle({ t: 'leave' }, id);
  net.onDown = why => toast(why === 'host-left' ? 'O host saiu da partida.' : 'Conexão perdida: ' + why, 5000);
}
$('btnCreate').onclick = async () => {
  const n = myName(); if (!n) return;
  unlockAudio(); goLandscape(); loadAI();
  $('menuMsg').textContent = 'Criando sala…';
  const nn = new Net();
  for (let i = 0; i < 4; i++) {
    code = newCode();
    try { await nn.host(code); break; }
    catch (e) { if (e.type !== 'unavailable-id') { $('menuMsg').textContent = 'Erro de rede: ' + (e.type || e) + '. Você está com internet?'; return; } }
  }
  wire(nn); myId = 'host'; host = new HostGame(net);
  net.send({ t: 'join', name: n });
  $('menuMsg').textContent = '';
};
$('btnJoin').onclick = async () => {
  const n = myName(); if (!n) return;
  const c = $('inCode').value.trim().toUpperCase();
  if (c.length !== 4) { $('menuMsg').textContent = 'O código tem 4 letras.'; return; }
  unlockAudio(); goLandscape(); loadAI();
  $('menuMsg').textContent = 'Conectando…';
  const nn = new Net(); wire(nn);
  try { await nn.join(c); }
  catch (e) { $('menuMsg').textContent = e.type === 'peer-unavailable' || e.type === 'timeout' ? 'Sala não encontrada.' : 'Erro de rede: ' + (e.type || e); return; }
  code = c; myId = nn.myId;
  net.send({ t: 'join', name: n });
  $('menuMsg').textContent = '';
};
$('btnSolo').onclick = () => {
  const n = $('inName').value.trim() || 'Você';
  unlockAudio(); goLandscape(); loadAI();
  const loop = { isHost: true, myId: 'host', send(m) { this.onMsg(m, 'host'); }, broadcast(m) { this.onMsg(m, 'host'); }, close() {} };
  wire(loop); myId = 'host'; code = 'SOLO'; host = new HostGame(net, true);
  net.send({ t: 'join', name: n });
};

// ---------- arsenal + personalização ----------
let arsCat = WEAPONS[loadout.primary].cat, arsSel = loadout.primary, arsBack = 'scrMenu', smith = null;   // smith: encaixe aberto (null = vitrine)
const isSecondary = id => ['pistol', 'melee'].includes(WEAPONS[id].cat);
const pct = v => Math.round(v * 100);
function openArsenal(back) { arsBack = back; smith = null; renderArsenal(); show('scrArsenal'); }
function statRows(S, B) {
  const a = statBars(S), b = B && statBars(B);
  return STAT_NAMES.map((n, i) => {
    const d = b ? a[i] - b[i] : 0;
    const u = Math.abs(d) > .005 ? `<u class="${d > 0 ? 'up' : 'dn'}" style="left:${pct(Math.min(a[i], b[i]))}%;width:${pct(Math.abs(d))}%"></u>` : '';
    return `<div class="st">${n}<i><b style="width:${pct(d < 0 ? a[i] : b ? b[i] : a[i])}%"></b>${u}</i><em>${pct(a[i])}</em></div>`;
  }).join('');
}
const fireMode = W => W.melee ? 'corpo a corpo' : W.auto ? 'automática' : W.bolt ? 'ferrolho manual' : W.pump ? 'de bombear' : W.reloadKind === 'break' ? 'cano duplo' : 'semiautomática';
// efeito do acessório em palavras (verde = melhora, vermelho = piora)
const MOD_TXT = { recoil: ['Recuo', -1], adsTime: ['Tempo de mira', -1], spread: ['Dispersão', -1], ads: ['Dispersão mirando', -1], range: ['Alcance', 1], max: null, reload: ['Recarga', -1] };
function optInfo(id, slot, opt) {
  const o = ATTACH[slot][opt], W = WEAPONS[id], out = [];
  if (slot === 'mag' && !Array.isArray(W.att.mag)) out.push(`${W.att.mag[opt]} balas`);
  if (o?.mod?.zoom) out.push(`Zoom ${o.mod.zoom}x`);
  for (const k in o?.mod || {}) {
    const t = MOD_TXT[k]; if (!t) continue;
    const ch = Math.round((o.mod[k] - 1) * 100); if (!ch) continue;
    const good = ch * t[1] > 0;
    out.push(`<${good ? 'em' : 's'}>${t[0]} ${ch > 0 ? '+' : '−'}${Math.abs(ch)}%</${good ? 'em' : 's'}>`);
  }
  if (o?.quiet) out.push('<em>Silencioso</em>');
  if (o?.laser) out.push('<em>Laser</em>');
  if (!out.length) out.push(opt === slotOptions(id, slot)[0] ? 'Original de fábrica' : esc(o?.desc || ''));
  return out.join(' · ');
}
function renderArsenal() {
  const sec = $('scrArsenal'); sec.classList.toggle('smith', smith != null);
  $('arsCats').innerHTML = CATEGORIES.map(c => `<button data-c="${c.id}" class="${c.id === arsCat ? 'on' : ''}">${c.name}</button>`).join('');
  const list = Object.entries(WEAPONS).filter(([, w]) => w.cat === arsCat && !w.hidden);
  $('arsList').innerHTML = list.map(([id, w]) => `<li data-w="${id}" class="${id === arsSel ? 'on' : ''}">${esc(w.name)}${id === loadout.primary || id === loadout.secondary ? '<span class="tag">EQUIPADA</span>' : ''}<small>${esc(w.cal)} · ${fireMode(w)}</small></li>`).join('');
  const W = WEAPONS[arsSel], S = statsOf(arsSel);
  $('arsTitle').textContent = smith != null ? 'Personalizar' : 'Arsenal';
  $('arsName').textContent = W.name;
  $('arsCat').textContent = `${W.cal} · ${W.origin} · ${isSecondary(arsSel) ? 'secundária' : 'primária'}`;
  $('arsSight').innerHTML = `<b>Mira:</b> ${esc(S.optic === 'iron' || !W.att.optic ? W.sight : attName(arsSel, 'optic', S.optic))}`;
  $('arsStats').innerHTML = statRows(S, smith != null ? statsFor(arsSel, {}) : null);
  $('arsMeta').textContent = W.melee ? 'Golpe a até 2 m' : `${S.mag} ${W.pellets ? 'cartuchos' : 'balas'} · ${fireMode(W)} · ${Math.round(60000 / S.rate)} tiros/min · alcance ${Math.round(S.range)} m`;
  const slot = isSecondary(arsSel) ? 'secondary' : 'primary', eq = loadout[slot] === arsSel;
  $('btnEquip').textContent = eq ? 'Equipada' : 'Equipar';
  $('btnEquip').disabled = eq;
  const canSmith = SLOTS.some(s => slotOptions(arsSel, s.id).length > 1);
  $('btnSmith').textContent = smith != null ? 'Pronto' : 'Personalizar';
  $('btnSmith').disabled = !canSmith;
  $('eqP').textContent = WEAPONS[loadout.primary].name; $('eqS').textContent = WEAPONS[loadout.secondary].name;
  gfx.preview.show(arsSel, attOf(arsSel));
  gfx.preview.setMode(smith != null ? 'smith' : 'browse');
  requestAnimationFrame(() => gfx.preview.setFrame($('arsStage')));
  renderSmith();
}
function renderSmith() {
  if (smith == null) { $('smithHot').innerHTML = ''; $('smithBar').hidden = true; return; }
  const slots = SLOTS.filter(s => slotOptions(arsSel, s.id).length > 1);
  if (!slots.some(s => s.id === smith)) smith = slots[0]?.id || '';
  const A = attOf(arsSel), up = { optic: 1, muzzle: 1, stock: 1 };
  $('smithHot').innerHTML = slots.map(s => `<button data-slot="${s.id}" class="${s.id === smith ? 'on ' : ''}${up[s.id] ? 'up' : 'dn'}"><i></i><span>${s.name}<small>${esc(attName(arsSel, s.id, A[s.id]))}</small></span></button>`).join('');
  $('smithBar').hidden = false;
  $('smithSlot').textContent = SLOTS.find(s => s.id === smith)?.name || '';
  $('smithDesc').textContent = ATTACH[smith]?.[A[smith]]?.desc || '';
  $('smithOpts').innerHTML = slotOptions(arsSel, smith).map(o => `<button data-opt="${o}" class="${A[smith] === o ? 'on' : ''}"><b>${esc(attName(arsSel, smith, o))}</b><small>${optInfo(arsSel, smith, o)}</small></button>`).join('');
  placeHot();
}
// os pontos de encaixe acompanham a arma na tela
let hotRaf = 0;
function placeHot() {
  cancelAnimationFrame(hotRaf);
  if (smith == null || !$('scrArsenal').classList.contains('on')) return;
  const pts = gfx.preview.hotspots();
  for (const b of $('smithHot').children) { const p = pts[b.dataset.slot]; if (p) b.style.transform = `translate(${p[0]}px,${p[1]}px)`; b.hidden = !p; }
  hotRaf = requestAnimationFrame(placeHot);
}
$('arsCats').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; arsCat = b.dataset.c; arsSel = Object.keys(WEAPONS).find(k => WEAPONS[k].cat === arsCat && !WEAPONS[k].hidden); sfx.click(); renderArsenal(); });
$('arsList').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; arsSel = b.dataset.w; sfx.click(); renderArsenal(); });
$('smithHot').addEventListener('click', e => { const b = e.target.closest('[data-slot]'); if (!b) return; smith = b.dataset.slot; sfx.click(); renderSmith(); });
$('smithOpts').addEventListener('click', e => {
  const b = e.target.closest('[data-opt]'); if (!b) return;
  attAll[arsSel] = { ...attOf(arsSel), [smith]: b.dataset.opt }; store.set('att', attAll);
  sfx.mech(smith === 'mag' ? 'magIn' : smith === 'optic' ? 'close' : 'rack'); renderArsenal();
});
$('btnSmith').onclick = () => { unlockAudio(); smith = smith != null ? null : ''; sfx.click(); renderArsenal(); };
$('btnEquip').onclick = () => { loadout[isSecondary(arsSel) ? 'secondary' : 'primary'] = arsSel; store.set('loadout', loadout); sfx.swap(); renderArsenal(); };
$('btnArsenal').onclick = () => { unlockAudio(); openArsenal('scrMenu'); };
$('btnLobbyArsenal').onclick = () => openArsenal('scrLobby');
$('btnArsBack').onclick = () => { if (smith != null) { smith = null; renderArsenal(); return; } show(arsBack); if (arsBack === 'scrLobby' && room) renderLobby(); };
gfx.preview.bind($('arsView'));

// ---------- lobby ----------
$('cfgMode').innerHTML = Object.entries(MODES).map(([k, m]) => `<option value="${k}">${m.name}</option>`).join('');
function sendCfg() {
  host?.handle({ t: 'cfg', cfg: { mode: $('cfgMode').value, hp: +$('cfgHp').value || 100, time: +$('cfgTime').value || 10, goal: +$('cfgGoal').value || 10, respawn: Math.max(0, +$('cfgRespawn').value) } }, 'host');
}
['cfgMode', 'cfgHp', 'cfgTime', 'cfgGoal', 'cfgRespawn'].forEach(id => $(id).addEventListener('change', sendCfg));
$('lbPlayers').addEventListener('click', e => { const b = e.target.closest('[data-team]'); if (b && net.isHost) net.send({ t: 'team', id: b.dataset.team }); });
function similarTo(p) {
  if (!p.sig) return null;
  return room.players.find(o => o !== p && o.sig && o.id !== 'alvo' && similarity(o.sig, p.sig) > .8);
}
function renderLobby() {
  const r = room, solo = r.solo, m = me();
  $('lbCode').textContent = solo ? 'TREINO' : code;
  const ok = !!m?.sig;
  $('calibCard').hidden = solo;
  $('calibCard').className = 'card ' + (ok ? 'ok' : 'warn');
  $('mySwatch').style.background = ok ? sigColor(m.sig) : '';
  $('calibTitle').textContent = ok ? 'Roupa escaneada' : 'Escaneie sua roupa';
  $('btnCalib').textContent = ok ? 'Refazer' : 'Escanear';
  const list = r.players.filter(p => !solo || p.id !== 'alvo');
  $('lbCount').textContent = solo ? '' : `(${list.filter(p => p.on).length})`;
  $('lbPlayers').innerHTML = list.map(p => {
    const sim = similarTo(p);
    const st = !p.on ? 'desconectado' : !p.sig ? (list.length > 2 ? 'falta escanear' : 'sem scan (ok em 1×1)') : sim ? `⚠ roupa parecida com ${esc(sim.name)}` : 'pronto';
    const teamBtn = r.cfg.mode === 'tdm' ? `<button class="team t${p.team}" data-team="${esc(p.id)}" ${net.isHost ? '' : 'disabled'}>${p.team === 'A' ? 'AZUL' : 'LARANJA'}</button>` : '';
    return `<li><span class="sw" style="background:${p.sig ? sigColor(p.sig) : ''}"></span><span class="nm">${esc(p.name)}${p.id === myId ? ' (você)' : ''}${p.id === 'host' ? ' ★' : ''}</span><span class="st2">${st}</span>${teamBtn}</li>`;
  }).join('');
  $('hostCfg').hidden = !net.isHost;
  for (const el of [$('cfgMode').closest('label'), $('hostCfg').querySelector('.grid2'), $('hostCfg').querySelector('h3')]) el.hidden = solo;
  $('lbWait').hidden = net.isHost;
  $('lbWait').textContent = `Modo: ${MODES[r.cfg.mode]?.name || ''}. Esperando o host começar…`;
  $('modeDesc').textContent = solo ? 'Treino: aponte para qualquer pessoa (um amigo, uma foto ou a TV). A IA marca a pessoa e você testa as armas, a distância e os tiros na cabeça. O alvo "morre" e volta em 3 s.' : MODES[r.cfg.mode]?.desc || '';
  if (net.isHost && !solo && document.activeElement?.tagName !== 'INPUT') {
    $('cfgMode').value = r.cfg.mode; $('cfgHp').value = r.cfg.hp; $('cfgTime').value = r.cfg.time; $('cfgGoal').value = r.cfg.goal; $('cfgRespawn').value = r.cfg.respawn;
  }
  $('btnStart').disabled = !solo && list.filter(p => p.on).length < 2 && false;
}
$('btnStart').onclick = async () => { await startCam(); net.send({ t: 'start' }); };
$('btnLeave').onclick = () => leave();
function leave() {
  try { net?.send({ t: 'leave' }); } catch {}
  host?.stop(); net?.close(); host = null; net = null; room = null;
  stopGameInput(); G.inGame = false; setZoom(1); stopCam();
  show('scrMenu'); renderProfile();
}

// ---------- scan da roupa ----------
let scanT, scanFacing = 'user';
$('btnCalib').onclick = async () => { show('scrScan'); loadAI(); if (!(await startCam(scanFacing))) return show('scrLobby'); scanLoop(); };
$('btnScanFlip').onclick = async () => { scanFacing = scanFacing === 'user' ? 'environment' : 'user'; await startCam(scanFacing); };
function scanLoop() {
  clearTimeout(scanT);
  if (!$('scrScan').classList.contains('on')) return clearOverlay();
  const sig = currentScan();
  $('scanLive').style.background = sig ? sigColor(sig.sig) : '';
  $('scanStatus').textContent = !vision.ready ? (vision._loading ? 'Carregando IA… (dá para capturar sem IA)' : 'Sem IA: aponte o centro para o peito/colete') : sig?.pose ? 'Pessoa encontrada ✓' : 'Procurando pessoa…';
  scanT = setTimeout(scanLoop, 160);
}
function currentScan() {
  if (vision.ready) {
    const det = vision.detect(video, { ...viewInfo(), cropZoom: 1, cssZoom: 1 });
    drawOverlay(det.poses, true);
    const p = [...det.poses].sort((a, b) => a.dist - b.dist)[0];
    if (p) { const sig = vision.signature(video, p); if (sig) return { sig, pose: p }; }
    return null;
  }
  const sig = vision.centerSignature(video);
  return sig ? { sig } : null;
}
$('btnCapture').onclick = () => {
  const r = currentScan() || (!vision.ready || confirmNoAi() ? { sig: vision.centerSignature(video) } : null);
  if (!r?.sig) return toast('Não achei ninguém. Afaste o celular para aparecer o tronco inteiro.', 3500);
  net.send({ t: 'sig', sig: r.sig, who: 'me' });
  sfx.beep(); toast('Roupa escaneada!');
  stopCam(); show('scrLobby');
};
let noAiTries = 0;
function confirmNoAi() { if (++noAiTries >= 2) { noAiTries = 0; toast('Capturado pelo centro da câmera (sem IA).'); return true; } toast('Nenhuma pessoa encontrada. Toque de novo para capturar só o centro da câmera.', 3500); return false; }
$('btnScanCancel').onclick = () => { stopCam(); show('scrLobby'); };

// ---------- marcações da IA na tela ----------
const ov = $('overlay'), octx = ov.getContext('2d');
function clearOverlay() { octx.clearRect(0, 0, ov.width, ov.height); }
function drawOverlay(poses, skeleton = false) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (ov.width !== innerWidth * dpr) { ov.width = innerWidth * dpr; ov.height = innerHeight * dpr; }
  octx.setTransform(dpr, 0, 0, dpr, 0, 0); octx.clearRect(0, 0, innerWidth, innerHeight);
  for (const p of poses) {
    const pts = p.sc.filter(q => q.v > .4), xs = pts.map(q => q.x), ys = pts.map(q => q.y);
    if (!pts.length) continue;
    const x0 = Math.min(...xs) - 14, x1 = Math.max(...xs) + 14, y0 = Math.min(...ys) - 30, y1 = Math.max(...ys) + 10;
    const who = skeleton ? null : identify(p);
    const col = skeleton ? '#c6ff3d' : !who ? '#ffc83d' : who.ally ? '#4d9bff' : who.dead ? '#888' : '#ff3b3b';
    octx.strokeStyle = col; octx.lineWidth = 2; const L = Math.min(18, (x1 - x0) / 4);
    for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { octx.beginPath(); octx.moveTo(x + dx * L, y); octx.lineTo(x, y); octx.lineTo(x, y + dy * L); octx.stroke(); }
    if (skeleton) {
      octx.globalAlpha = .7; octx.beginPath();
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]]) if (p.sc[a].v > .4 && p.sc[b].v > .4) { octx.moveTo(p.sc[a].x, p.sc[a].y); octx.lineTo(p.sc[b].x, p.sc[b].y); }
      octx.stroke(); octx.globalAlpha = 1;
    } else {
      const label = `${who ? who.name : '?'} · ${p.dist < 50 ? p.dist.toFixed(1) : Math.round(p.dist)} m`;
      octx.font = '600 12px "Chakra Petch",sans-serif'; const tw = octx.measureText(label).width + 10;
      octx.fillStyle = '#000a'; octx.fillRect(x0, y0 - 18, tw, 16); octx.fillStyle = col; octx.fillText(label, x0 + 5, y0 - 6);
    }
  }
}

// ---------- quem é a pessoa? ----------
function isAlly(a, b) { const m = room.cfg.mode; return !!a && !!b && ((m === 'tdm' && a.team === b.team) || (m === 'infec' && a.zombie === b.zombie)); }
function identify(pose) {
  if (pose._who !== undefined) return pose._who;
  let who = null;
  if (room.solo) who = pl('alvo');
  else {
    const others = room.players.filter(p => p.id !== myId && p.on !== false);
    if (others.length === 1) who = others[0];
    else if (others.length) {
      const sig = vision.signature(video, pose);
      let best = null, bs = 0;
      for (const o of others) { const s = o.sig && sig ? similarity(sig, o.sig) : 0; if (s > bs) { bs = s; best = o; } }
      if (best && bs >= .35) who = best;
      else { const noSig = others.filter(o => !o.sig); if (noSig.length === 1) who = noSig[0]; }
    }
  }
  pose._who = identifyFixed(who);
  return pose._who;
}
// Sem IA (aparelho que não roda o modelo): compara a cor no centro da mira com a roupa escaneada de cada um
function colorTarget() {
  if (!room || !video.videoWidth) return null;
  const sig = vision.centerSignature(video, .05);
  const pose = { dist: 0 };
  if (room.solo) { pose._who = identifyFixed(pl('alvo')); return { pose, zone: 'torso' }; }
  let best = null, bs = 0;
  for (const o of room.players) if (o.id !== myId && o.sig && sig) { const s = similarity(sig, o.sig); if (s > bs) { bs = s; best = o; } }
  if (!best || bs < .55) return null;
  pose._who = identifyFixed(best);
  return { pose, zone: 'torso' };
}
function identifyFixed(o) { const m = me(); return o ? { id: o.id, name: o.id === 'alvo' ? 'Alvo' : o.name, ally: isAlly(m, o), dead: !o.alive, enemy: o.alive && !isAlly(m, o) } : null; }
function detectNow(maxAge = 0) {
  if (!vision.ready) return G.det;
  if (performance.now() - G.det.t > maxAge) G.det = vision.detect(video, viewInfo());
  return G.det;
}

// ---------- mensagens do host ----------
let lastPhase = null;
function onRoomMsg(m) {
  if (m.t === 'room') {
    room = m;
    G.endsAt = performance.now() + m.endsIn;
    const p = me();
    if (p) G.respawnAt = performance.now() + p.respawnIn;
    if (m.phase === 'lobby') {
      if (!['scrScan', 'scrArsenal'].some(id => $(id).classList.contains('on'))) show('scrLobby');
      renderLobby(); if (G.inGame) { stopGameInput(); G.inGame = false; }
    }
    if (m.phase === 'play') { if (!G.inGame) enterGame(); renderHud(); }
    if (m.phase === 'end' && lastPhase !== 'end') endGame();
    lastPhase = m.phase;
    return;
  }
  if (m.t === 'dmg') return onDamage(m);
  if (m.t === 'kill') return onKill(m);
  if (m.t === 'tier' && m.id === myId) { toast('Nova arma: ' + WEAPONS[m.w].name); }
}

// ---------- jogo ----------
async function enterGame() {
  G.inGame = true;
  if (!(await startCam('environment'))) return;
  loadAI();
  show('scrGame');
  keepAwake(); goLandscape();
  G.slot = 'primary'; G.ammo = {}; G.stats = {}; G.reloading = 0; G.ads = false; G.shots = 0; G.hits = 0; G.bloom = 0; G.startXp = profile.xp;
  refill();
  $('hpName').textContent = me()?.name || '';
  $('btnInfected').hidden = room.cfg.mode !== 'infec';
  $('feed').innerHTML = ''; $('dmgLog').innerHTML = '';
  banner(room.solo ? 'TREINO' : MODES[room.cfg.mode]?.name.toUpperCase(), 2200);
  sfx.beep();
  const w = curWeapon(); gfx.fp.equip(w, attOf(w), curStats(), false);
  drawWeapon(); loop();
}
function curWeapon() { return me()?.w || loadout[G.slot]; }
function curStats(id = curWeapon()) { return G.stats[id] ||= statsOf(id); }
function refill() { for (const k in WEAPONS) G.ammo[k] = curStats(k).mag; }
function drawWeapon() {
  const w = curWeapon(), W = WEAPONS[w], S = curStats(w);
  if (gfx.fp.id !== w) { cancelReload(); gfx.fp.equip(w, attOf(w), S); if (G.ads) setAds(false); G.bloom = 0; }
  $('wpnName').textContent = W.name.toUpperCase();
  $('ammoNow').textContent = W.mag ? G.ammo[w] : '∞';
  $('ammoNow').classList.toggle('empty', !!W.mag && G.ammo[w] === 0);
  $('ammoMax').textContent = W.mag ? '/' + S.mag : '';
  $('btnReload').disabled = !W.mag;
  const forced = !!me()?.w;
  $('btnSwap').disabled = forced;
  $('swapName').textContent = forced ? '—' : WEAPONS[loadout[G.slot === 'primary' ? 'secondary' : 'primary']].name;
}
function canShoot() { const p = me(); return G.inGame && room?.phase === 'play' && p?.alive && !G.reloading && $('pauseOv').hidden && !gfx.fp.st.swap; }

// abertura da mira: dispersão base + recuo acumulado (volta ao normal em ~0,4 s sem atirar)
function spreadNow(S) {
  const k = Math.max(0, 1 - (performance.now() - G.bloomT) / 450);
  return (G.ads ? S.ads : S.spread) + G.bloom * k * (G.ads ? .45 : 1);
}
function fire() {
  if (G.reloading && WEAPONS[curWeapon()].reloadKind === 'shell' && G.ammo[curWeapon()] > 0) cancelReload();   // escopeta: dá para atirar no meio da recarga
  if (!canShoot()) return;
  const id = curWeapon(), W = WEAPONS[id], S = curStats(id), now = performance.now();
  if (now - G.lastShot < S.rate) return;
  if (W.mag && G.ammo[id] <= 0) { sfx.dry(); reload(); return; }
  const spread = spreadNow(S);
  G.bloom = Math.min(S.melee ? 0 : 6, G.bloom * Math.max(0, 1 - (now - G.bloomT) / 450) + (S.recoil || 0) * .9); G.bloomT = now;
  G.lastShot = now; if (W.mag) G.ammo[id]--;
  sfx.shot(W.sound, S.quiet); gfx.fp.fire({ empty: !!W.mag && G.ammo[id] === 0 }); G.shots++;
  $('btnFire').classList.add('on'); setTimeout(() => $('btnFire').classList.remove('on'), 80);
  const det = detectNow(90);
  const r = Math.tan(spread * Math.PI / 180) * pxPerRad();
  const cx = innerWidth / 2, cy = innerHeight / 2, by = {};
  const noAi = !vision.ready && colorTarget();
  for (let i = 0; i < (W.pellets || 1); i++) {
    const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r;
    const h = noAi ? (d < r * .6 ? noAi : null) : vision.hitTest(det.poses, cx + Math.cos(a) * d, cy + Math.sin(a) * d);
    if (!h) continue;
    const who = identify(h.pose);
    if (!who?.enemy) continue;
    if (h.pose.dist > S.max) { if (!by._far) { by._far = 1; pop('FORA DE ALCANCE', false); } continue; }
    (by[who.id] ||= { z: [], d: h.pose.dist }).z.push(h.zone);
  }
  for (const t in by) if (t !== '_far') net.send({ t: 'hit', target: t, w: id, a: attOf(id), z: by[t].z, d: Math.round(by[t].d * 10) / 10 });
  drawWeapon();
  if (W.mag && G.ammo[id] === 0) setTimeout(reload, W.bolt ? 1300 : 300);
}

// sons da recarga e do ferrolho vêm da animação (ficam sincronizados com as mãos)
gfx.fp.onEvent = e => {
  sfx.mech(e);
  if (e === 'shell' && G.reloading) {   // escopeta: cada cartucho entra na hora
    const w = curWeapon(); G.ammo[w] = Math.min(curStats(w).mag, G.ammo[w] + 1); drawWeapon();
  }
};
function reload() {
  const w = curWeapon(), W = WEAPONS[w], S = curStats(w);
  if (!W.mag || G.reloading || G.ammo[w] >= S.mag || !me()?.alive) return;
  if (G.ads) setAds(false);
  const ammo = G.ammo[w], dur = reloadTime(S, ammo);
  G.reloading = performance.now();
  gfx.fp.reload({ kind: W.reloadKind, dur, empty: ammo === 0, n: S.mag - ammo });
  $('reloadBar').classList.add('on');
  const bar = $('reloadBar').firstElementChild;
  bar.style.transition = 'none'; bar.style.width = '0';
  requestAnimationFrame(() => { bar.style.transition = `width ${dur}ms linear`; bar.style.width = '100%'; });
  G.reloadTimer = setTimeout(() => { G.ammo[w] = S.mag; G.reloading = 0; $('reloadBar').classList.remove('on'); drawWeapon(); }, dur);
}
function cancelReload() { clearTimeout(G.reloadTimer); if (G.reloading) gfx.fp.cancelReload(); G.reloading = 0; $('reloadBar').classList.remove('on'); }

let scopeT;
function setAds(on) {
  const id = curWeapon(), W = WEAPONS[id], S = curStats(id);
  if (W.melee) on = false;
  G.ads = on;
  gfx.fp.setAds(on); setZoom(on ? S.zoom : 1);
  $('btnAim').classList.toggle('on', on);
  clearTimeout(scopeT);
  if (S.scope && on) scopeT = setTimeout(() => { if (G.ads) { drawScope(S.scope); $('scope').classList.add('on'); gfx.fp.hide(true); $('xhair').classList.add('hide'); } }, S.adsTime * 900);
  else { $('scope').classList.remove('on'); gfx.fp.hide(false); $('xhair').classList.remove('hide'); }
}
// retícula da luneta: ACOG (chevron com escala de queda), Mil-Dot (M110) e P4 (AWM)
function drawScope(type) {
  const c = $('scope'), dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  c.width = W * dpr; c.height = H * dpr; const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cx = W / 2, cy = H / 2, R = Math.min(W, H) * .46;
  // tubo: preto fora, borda escurecida e reflexo sutil
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip(); g.clearRect(0, 0, W, H);
  const vg = g.createRadialGradient(cx, cy, R * .7, cx, cy, R); vg.addColorStop(0, '#0000'); vg.addColorStop(.85, '#0006'); vg.addColorStop(1, '#000e');
  g.fillStyle = vg; g.fillRect(cx - R, cy - R, R * 2, R * 2);
  const gl = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R); gl.addColorStop(0, '#9fd3ff14'); gl.addColorStop(.5, '#0000'); g.fillStyle = gl; g.fillRect(cx - R, cy - R, R * 2, R * 2);
  g.strokeStyle = '#000'; g.fillStyle = '#000'; g.lineCap = 'butt';
  const u = R / 10;   // 1 "mil" na tela
  if (type === 'acog') {
    g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx, cy + 2); g.lineTo(cx, cy + R); g.stroke();
    for (let i = 1; i <= 5; i++) { const y = cy + u * 1.4 * i, w = u * (1.2 - i * .16); g.beginPath(); g.moveTo(cx - w, y); g.lineTo(cx + w, y); g.stroke(); g.font = '600 10px sans-serif'; g.fillText(String(i + 3), cx + w + 4, y + 3); }
    g.fillStyle = '#ff3a1f'; g.shadowColor = '#ff3a1f'; g.shadowBlur = 8;
    g.beginPath(); g.moveTo(cx, cy - 1); g.lineTo(cx - u * .45, cy + u * .55); g.lineTo(cx - u * .3, cy + u * .55); g.lineTo(cx, cy + u * .18); g.lineTo(cx + u * .3, cy + u * .55); g.lineTo(cx + u * .45, cy + u * .55); g.closePath(); g.fill();
    g.shadowBlur = 0;
  } else if (type === 'p4') {
    g.lineWidth = 6; for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1]]) { g.beginPath(); g.moveTo(cx + dx * R, cy + dy * R); g.lineTo(cx + dx * u * 3, cy + dy * u * 3); g.stroke(); }
    g.lineWidth = 1.3; g.beginPath(); g.moveTo(cx - u * 3, cy); g.lineTo(cx + u * 3, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + u * 3); g.stroke();
    for (let i = 1; i <= 2; i++) { g.beginPath(); g.moveTo(cx - u * .3, cy + u * i); g.lineTo(cx + u * .3, cy + u * i); g.stroke(); }
    g.fillStyle = '#ff2a1a'; g.beginPath(); g.arc(cx, cy, 1.8, 0, 7); g.fill();
  } else {   // mil-dot
    g.lineWidth = 5; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { g.beginPath(); g.moveTo(cx + dx * R, cy + dy * R); g.lineTo(cx + dx * u * 5, cy + dy * u * 5); g.stroke(); }
    g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - u * 5, cy); g.lineTo(cx + u * 5, cy); g.moveTo(cx, cy - u * 5); g.lineTo(cx, cy + u * 5); g.stroke();
    for (let i = -4; i <= 4; i++) if (i) { g.beginPath(); g.ellipse(cx + i * u, cy, u * .09, u * .11, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx, cy + i * u, u * .11, u * .09, 0, 0, 7); g.fill(); }
  }
  g.restore();
  g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
}

// laço do HUD (~9x/s): IA, mira, marcações, relógio, luz
let loopT, lightN = 0;
const lc = document.createElement('canvas'); lc.width = lc.height = 4; const lx = lc.getContext('2d', { willReadFrequently: true });
function loop() {
  clearTimeout(loopT);
  if (!G.inGame) return clearOverlay();
  const W = curStats();
  const det = detectNow(0);
  const h = vision.ready ? vision.hitTest(det.poses, innerWidth / 2, innerHeight / 2) : colorTarget();
  const who = h && identify(h.pose);
  drawOverlay(det.poses);
  const x = $('xhair');
  x.classList.toggle('lock', !!who?.enemy); x.classList.toggle('ally', !!who?.ally); x.classList.toggle('unk', !!h && !who);
  x.style.setProperty('--g', Math.max(5, Math.min(70, Math.tan(spreadNow(W) * Math.PI / 180) * pxPerRad())) + 'px');
  const zl = { head: 'CABEÇA', torso: 'TRONCO', limb: 'MEMBRO' };
  $('lockName').innerHTML = !h ? '' : !vision.ready ? (who ? `<b>${esc(who.name)}</b> · pela cor` : '') : `${who ? `<b>${esc(who.name)}</b>` : 'não identificado'} · ${h.pose.dist.toFixed(1)} m · ${zl[h.zone]}${h.pose.dist > W.max ? ' · <b>fora de alcance</b>' : ''}`;
  const left = Math.max(0, G.endsAt - performance.now());
  $('timer').textContent = room?.phase === 'play' ? `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}` : '--:--';
  const p = me();
  if (p && !p.alive) $('deadCount').textContent = G.respawnAt > performance.now() ? Math.ceil((G.respawnAt - performance.now()) / 1000) : (p.respawnIn ? '…' : '');
  if (++lightN % 5 === 0 && video.videoWidth) { lx.drawImage(video, 0, 0, 4, 4); const d = lx.getImageData(0, 0, 4, 4).data; let r = 0, g = 0, b = 0; for (let i = 0; i < 64; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } gfx.fp.ambient([r / 16, g / 16, b / 16]); }
  loopT = setTimeout(loop, 90);
}

// ---------- HUD ----------
let wasAlive = true;
function renderHud() {
  const p = me(); if (!p) return;
  setHp(p.hp, p.maxHp);
  const r = room, m = r.cfg.mode;
  let s = '';
  if (r.solo) s = `<b>${p.kills}</b> abates · ${p.hs} na cabeça`;
  else if (m === 'tdm') { const k = T => r.players.filter(o => o.team === T).reduce((a, o) => a + o.kills, 0); s = `<span style="color:#6fa8ff">AZUL ${k('A')}</span> × <span style="color:#ff9a5c">${k('B')} LARANJA</span> · meta ${r.cfg.goal}`; }
  else if (m === 'lms') s = `<b>${'♥'.repeat(Math.max(0, p.lives))}</b> · ${r.players.filter(o => o.alive || o.respawnIn).length} vivos`;
  else if (m === 'infec') s = `${p.zombie ? '<b style="color:#8fdc4a">ZUMBI</b>' : '<b>HUMANO</b>'} · ${r.players.filter(o => !o.zombie).length} humanos`;
  else if (m === 'gungame') s = `<b>${WEAPONS[p.w].name}</b> · nível ${p.tier + 1}/6`;
  else s = `<b>${p.kills}</b> / ${r.cfg.goal} abates`;
  $('score').innerHTML = s;
  $('deadOv').hidden = p.alive;
  if (!p.alive && wasAlive) { setAds(false); cancelReload(); stopFire(); }
  if (p.alive && !wasAlive) { refill(); banner('DE VOLTA AO JOGO', 1500); }
  wasAlive = p.alive;
  drawWeapon();
}
function setHp(hp, max) {
  const pc = Math.max(0, hp / max * 100);
  $('hpNum').textContent = hp;
  $('hpFill').style.width = pc + '%';
  $('hpFill').className = pc <= 30 ? 'low' : pc <= 60 ? 'mid' : '';
  requestAnimationFrame(() => $('hpGhost').style.width = pc + '%');
  $('vignette').classList.toggle('low', pc > 0 && pc <= 30);
}
function banner(t, ms) { $('banner').textContent = t; $('banner').classList.add('on'); setTimeout(() => $('banner').classList.remove('on'), ms); }
function pop(text, head) { const s = document.createElement('span'); s.textContent = text; if (head) s.className = 'head'; $('pops').append(s); setTimeout(() => s.remove(), 850); }
const restart = (el, ...cls) => { el.classList.remove(...cls); void el.offsetWidth; el.classList.add(...cls); };

function onDamage(m) {
  if (m.to === myId) {
    restart($('flash'), 'go'); restart($('scrGame'), 'shake');
    navigator.vibrate?.(m.kill ? [200, 60, 300] : m.head ? [120, 40, 60] : [70]);
    sfx.hurt();
    const li = document.createElement('li');
    li.textContent = `−${m.dmg}  ${nameOf(m.from)} · ${WEAPONS[m.w]?.name || ''}${m.head ? ' · CABEÇA' : ''}`;
    $('dmgLog').prepend(li);
    while ($('dmgLog').children.length > 5) $('dmgLog').lastChild.remove();
    const p = me(); if (p) { p.hp = m.hp; setHp(m.hp, p.maxHp); }
  }
  if (m.from === myId) {
    const h = $('hitmark'); h.classList.remove('go', 'kill', 'head'); void h.offsetWidth; h.classList.add('go'); if (m.kill) h.classList.add('kill'); else if (m.head) h.classList.add('head');
    m.kill ? sfx.kill() : m.head ? sfx.head() : sfx.hit();
    pop((m.head ? '✛ ' : '') + m.dmg, m.head);
    G.hits++;
    navigator.vibrate?.(15);
  }
}
function onKill(m) {
  const li = document.createElement('li');
  li.innerHTML = m.infected ? esc(`${m.killer ? nameOf(m.killer) + ' infectou ' : ''}${nameOf(m.victim)}${m.killer ? '' : ' foi infectado'}`) : `${esc(nameOf(m.killer))} [${esc(WEAPONS[m.w]?.name)}${m.head ? ' <em>✛</em>' : ''}] ${esc(nameOf(m.victim))}${m.out ? ' — FORA' : ''}`;
  if (m.killer === myId || m.victim === myId) li.className = 'me';
  $('feed').prepend(li);
  while ($('feed').children.length > 4) $('feed').lastChild.remove();
  if (m.victim === myId) {
    sfx.die();
    $('deadBy').textContent = m.infected ? 'Você virou ZUMBI! Volta em alguns segundos.' : `por ${nameOf(m.killer)} · ${WEAPONS[m.w]?.name}${m.head ? ' · tiro na cabeça' : ''}`;
    $('deadOv').querySelector('h2').textContent = m.infected ? 'INFECTADO' : m.out ? 'FORA DO JOGO' : 'ELIMINADO';
  }
  if (m.killer === myId) banner(m.infected ? 'INFECTOU!' : m.head ? 'TIRO NA CABEÇA!' : 'ABATE!', 900);
}

// ---------- fim de partida ----------
function iWon(r) {
  const w = r.result?.winner, p = me(); if (!p || !w) return false;
  return w === myId || (r.cfg.mode === 'tdm' && w === p.team) || (w === 'H' && !p.zombie) || (w === 'Z' && p.zombie);
}
function endGame() {
  G.inGame = false; stopGameInput(); setAds(false);
  try { wakeLock?.release(); } catch {}
  const r = room, p = me() || { kills: 0, deaths: 0, hs: 0, dmg: 0 }, win = iWon(r);
  const acc = G.shots ? Math.round(G.hits / G.shots * 100) : 0;
  const gained = r.solo ? p.kills * 40 + p.hs * 20 : 50 + p.kills * 100 + p.hs * 50 + Math.round(p.dmg / 2) + (win ? 300 : 0);
  const before = profile.xp; profile.xp += gained; store.set('profile', profile);
  $('endTitle').textContent = r.solo ? 'TREINO' : win ? 'VITÓRIA' : 'DERROTA';
  $('endTitle').className = win || r.solo ? 'win' : 'lose';
  $('endSub').textContent = r.result?.text || '';
  $('endStats').innerHTML = [['Abates', p.kills], ['Mortes', p.deaths], ['Na cabeça', p.hs], ['Dano', p.dmg], ['Precisão', acc + '%']].map(([n, v]) => `<span><b>${v}</b>${n}</span>`).join('');
  $('endTable').innerHTML = scoreRows(r);
  $('btnBackLobby').hidden = !net.isHost;
  gfx.preview.show(loadout.primary, attOf(loadout.primary)); gfx.preview.auto = true;
  show('scrEnd');
  win || r.solo ? sfx.win() : sfx.lose();
  // barra de XP animada
  const lv0 = levelOf(before), lv1 = levelOf(profile.xp);
  $('endLvl').textContent = lv0; $('endXpTxt').textContent = `+${gained} XP`;
  const bar = $('endXp'); bar.style.transition = 'none'; bar.style.width = (before - xpAt(lv0)) / (xpAt(lv0 + 1) - xpAt(lv0)) * 100 + '%';
  setTimeout(() => { bar.style.transition = ''; bar.style.width = lv1 > lv0 ? '100%' : (profile.xp - xpAt(lv1)) / (xpAt(lv1 + 1) - xpAt(lv1)) * 100 + '%'; }, 400);
  if (lv1 > lv0) setTimeout(() => { $('endLvl').textContent = lv1; toast(`Subiu para o nível ${lv1}!`); bar.style.transition = 'none'; bar.style.width = '0'; setTimeout(() => { bar.style.transition = ''; bar.style.width = (profile.xp - xpAt(lv1)) / (xpAt(lv1 + 1) - xpAt(lv1)) * 100 + '%'; }, 50); }, 1700);
}
function scoreRows(r) {
  const list = r.players.filter(p => !r.solo || p.id !== 'alvo').sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  return `<tr><th>Jogador</th><th class="n">Abates</th><th class="n">Mortes</th><th class="n">Cabeça</th><th class="n">Dano</th></tr>` +
    list.map(p => `<tr class="${p.id === myId ? 'me' : ''}"><td><span class="sw" style="display:inline-block;width:12px;height:12px;vertical-align:middle;background:${sigColor(p.sig)}"></span> ${esc(p.name)}${r.cfg.mode === 'tdm' ? (p.team === 'A' ? ' · azul' : ' · laranja') : ''}${p.zombie ? ' · zumbi' : ''}</td><td class="n">${p.kills}</td><td class="n">${p.deaths}</td><td class="n">${p.hs || 0}</td><td class="n">${p.dmg || 0}</td></tr>`).join('');
}
$('btnBackLobby').onclick = () => net.send({ t: 'lobby' });
$('btnEndMenu').onclick = () => leave();

// ---------- controles ----------
function startFire(e) {
  e?.preventDefault(); unlockAudio();
  G.firing = true; fire();
  clearInterval(G.autoTimer);
  const S = curStats();
  if (S.auto) G.autoTimer = setInterval(() => G.firing ? fire() : clearInterval(G.autoTimer), S.rate);
}
function stopFire() { G.firing = false; clearInterval(G.autoTimer); }
function stopGameInput() { stopFire(); clearTimeout(loopT); clearOverlay(); }
for (const el of [$('fireZone'), $('btnFire')]) {
  el.addEventListener('pointerdown', startFire);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => el.addEventListener(ev, stopFire));
}
$('btnAim').addEventListener('pointerdown', e => { e.preventDefault(); if (me()?.alive) setAds(!G.ads); });
$('btnReload').addEventListener('pointerdown', e => { e.preventDefault(); reload(); });
$('btnSwap').addEventListener('pointerdown', e => {
  e.preventDefault();
  if (me()?.w) return;
  cancelReload(); setAds(false);
  G.slot = G.slot === 'primary' ? 'secondary' : 'primary';
  sfx.swap(); drawWeapon();
});
$('btnInfected').addEventListener('click', () => { if (me()?.alive && !me()?.zombie) net.send({ t: 'infected' }); });
$('btnMenu').addEventListener('click', () => { $('pauseTable').innerHTML = scoreRows(room); $('pauseOv').hidden = false; stopFire(); });
$('btnResume').onclick = () => { $('pauseOv').hidden = true; };
$('btnQuit').onclick = () => { $('pauseOv').hidden = true; leave(); };
document.addEventListener('contextmenu', e => e.preventDefault());

// ---------- PWA ----------
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// gancho de testes automatizados
window.__kg = { G, gfx, vision, attOf, curStats, get room() { return room; }, get myId() { return myId; }, setSig: sig => net.send({ t: 'sig', sig, who: 'me' }), fire, reload, setAds, loadAI, identify };
