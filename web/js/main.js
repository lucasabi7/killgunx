import { WEAPONS, LOADOUT, SVG } from './weapons.js';
import { captureSignature, scan, bestHit, sigCss, hueDist } from './detect.js';
import { sfx, unlockAudio } from './audio.js';
import { Net, newCode } from './net.js';
import { HostGame, MODES } from './host.js';

const VERSION = 'v0.2.0';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
$('ver').textContent = VERSION;

// ---------- estado ----------
let net = null, host = null, room = null, myId = null, code = '';
let calibTarget = 'me';                 // 'me' | 'alvo' (treino solo)
const G = {
  slot: 0, ammo: {}, reloading: 0, reloadTimer: 0, lastShot: 0, ads: false, firing: false, autoTimer: 0,
  forced: null, lock: null, endsAt: 0, respawnAt: 0, inGame: false,
};
let stream = null, track = null, hwZoom = null, cssZoom = 1, wakeLock = null;

// ---------- utilidades de tela ----------
function show(id) {
  document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === id));
  $('camWrap').hidden = !['scrCalib', 'scrGame'].includes(id);
}
let toastT;
function toast(t, ms = 2500) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); }
const me = () => room?.players.find(p => p.id === myId);
const pl = id => room?.players.find(p => p.id === id);
const nameOf = id => (id === myId ? 'Você' : pl(id)?.name || '?');
try { $('inName').value = localStorage.getItem('mr-name') || ''; } catch {}

// ---------- câmera ----------
async function startCam() {
  if (stream) return true;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
  } catch (e) {
    toast('Sem acesso à câmera. Permita a câmera nas configurações do navegador.', 5000);
    return false;
  }
  $('cam').srcObject = stream;
  track = stream.getVideoTracks()[0];
  const cap = track.getCapabilities?.() || {};
  hwZoom = cap.zoom ? { min: cap.zoom.min, max: cap.zoom.max } : null;
  await $('cam').play().catch(() => {});
  return true;
}
function setZoom(z) {
  if (hwZoom) {
    track.applyConstraints({ advanced: [{ zoom: Math.min(hwZoom.max, Math.max(hwZoom.min, z)) }] }).catch(() => {});
    cssZoom = 1;
  } else cssZoom = z;
  $('cam').style.transform = cssZoom > 1 ? `scale(${cssZoom})` : '';
}
// tela cheia + trava na horizontal (o navegador só deixa travar em tela cheia; no APK o Android já trava)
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
  try { localStorage.setItem('mr-name', n); } catch {}
  return n;
}
function wire(n) {
  net = n;
  net.onMsg = (m, from) => {
    if (host && net.isHost && ['join', 'sig', 'team', 'cfg', 'start', 'lobby', 'hit', 'infected', 'leave'].includes(m.t)) return host.handle(m, from);
    onRoomMsg(m);
  };
  net.onPeerLeave = id => host?.handle({ t: 'leave' }, id);
  net.onDown = why => { toast(why === 'host-left' ? 'O host saiu da partida.' : 'Conexão perdida: ' + why, 5000); };
}

$('btnCreate').onclick = async () => {
  const n = myName(); if (!n) return;
  unlockAudio(); goLandscape();
  $('menuMsg').textContent = 'Criando sala…';
  const nn = new Net();
  for (let i = 0; i < 4; i++) {
    code = newCode();
    try { await nn.host(code); break; }
    catch (e) { if (e.type !== 'unavailable-id') { $('menuMsg').textContent = 'Erro de rede: ' + (e.type || e) + '. Você está com internet?'; return; } }
  }
  wire(nn); myId = 'host';
  host = new HostGame(net);
  net.send({ t: 'join', name: n });
  $('menuMsg').textContent = '';
};

$('btnJoin').onclick = async () => {
  const n = myName(); if (!n) return;
  const c = $('inCode').value.trim().toUpperCase();
  if (c.length !== 4) { $('menuMsg').textContent = 'O código tem 4 letras.'; return; }
  unlockAudio(); goLandscape();
  $('menuMsg').textContent = 'Conectando…';
  const nn = new Net();
  wire(nn);
  try { await nn.join(c); }
  catch (e) { $('menuMsg').textContent = e.type === 'peer-unavailable' || e.type === 'timeout' ? 'Sala não encontrada.' : 'Erro de rede: ' + (e.type || e); return; }
  code = c; myId = nn.myId;
  net.send({ t: 'join', name: n });
  $('menuMsg').textContent = '';
};

$('btnSolo').onclick = () => {
  const n = $('inName').value.trim() || 'Você';
  unlockAudio(); goLandscape();
  const loop = { isHost: true, myId: 'host', send(m) { this.onMsg(m, 'host'); }, broadcast(m) { this.onMsg(m, 'host'); }, close() {} };
  wire(loop); myId = 'host'; code = 'SOLO';
  host = new HostGame(net, true);
  net.send({ t: 'join', name: n });
};

// ---------- lobby ----------
$('cfgMode').innerHTML = Object.entries(MODES).map(([k, m]) => `<option value="${k}">${m.name}</option>`).join('');
function sendCfg() {
  host?.handle({ t: 'cfg', cfg: { mode: $('cfgMode').value, hp: +$('cfgHp').value || 100, time: +$('cfgTime').value || 10, goal: +$('cfgGoal').value || 10, respawn: Math.max(0, +$('cfgRespawn').value) } }, 'host');
}
['cfgMode', 'cfgHp', 'cfgTime', 'cfgGoal', 'cfgRespawn'].forEach(id => $(id).addEventListener('change', sendCfg));
$('lbPlayers').addEventListener('click', e => { const b = e.target.closest('[data-team]'); if (b && net.isHost) net.send({ t: 'team', id: b.dataset.team }); });

function similarTo(p) {
  if (!p.sig) return null;
  return room.players.find(o => o !== p && o.sig && o.id !== 'alvo' && hueDist(o.sig.h, p.sig.h) < Math.min(o.sig.ht, p.sig.ht) + 6);
}

function renderLobby() {
  const r = room, solo = r.solo, m = me();
  $('lbCode').textContent = solo ? 'TREINO' : code;
  const target = solo ? pl('alvo') : m;
  const ok = !!target?.sig;
  $('calibCard').className = 'card ' + (ok ? 'ok' : 'warn');
  $('mySwatch').style.background = ok ? sigCss(target.sig) : '';
  $('calibTitle').textContent = solo ? (ok ? 'Alvo calibrado' : 'Calibre a cor do alvo') : (ok ? 'Seu colete está calibrado' : 'Calibre a cor do seu colete');
  $('calibSub').textContent = solo ? 'Use qualquer objeto de cor forte (bola, camiseta, almofada) como alvo.' : 'Cada jogador precisa de uma cor forte e diferente (neon funciona melhor).';
  $('btnCalib').textContent = ok ? 'Refazer' : 'Calibrar';
  const list = r.players.filter(p => !solo || p.id !== 'alvo');
  $('lbCount').textContent = solo ? '' : `(${list.filter(p => p.on).length})`;
  $('lbPlayers').innerHTML = list.map(p => {
    const sim = similarTo(p);
    const st = !p.on ? 'desconectado' : !p.sig ? 'falta calibrar' : sim ? `⚠ cor parecida com ${esc(sim.name)}` : 'pronto';
    const teamBtn = r.cfg.mode === 'tdm' ? `<button class="team t${p.team}" data-team="${esc(p.id)}" ${net.isHost ? '' : 'disabled'}>${p.team === 'A' ? 'AZUL' : 'LARANJA'}</button>` : '';
    return `<li><span class="sw" style="background:${p.sig ? sigCss(p.sig) : ''}"></span><span class="nm">${esc(p.name)}${p.id === myId ? ' (você)' : ''}${p.id === 'host' ? ' ★' : ''}</span><span class="st">${st}</span>${teamBtn}</li>`;
  }).join('');
  $('hostCfg').hidden = !net.isHost || solo;
  $('lbWait').hidden = net.isHost;
  $('lbWait').textContent = `Modo: ${MODES[r.cfg.mode]?.name || ''}. Esperando o host começar…`;
  $('modeDesc').textContent = MODES[r.cfg.mode]?.desc || '';
  if (net.isHost && !solo && document.activeElement?.tagName !== 'INPUT') {
    $('cfgMode').value = r.cfg.mode; $('cfgHp').value = r.cfg.hp; $('cfgTime').value = r.cfg.time; $('cfgGoal').value = r.cfg.goal; $('cfgRespawn').value = r.cfg.respawn;
  }
  for (const el of [$('cfgMode').closest('label'), $('hostCfg').querySelector('.grid2'), $('hostCfg').querySelector('h3')]) el.hidden = solo;
  if (solo) { $('hostCfg').hidden = false; $('modeDesc').textContent = 'Treino: atire no objeto calibrado. Ele "morre" e volta em 3 s. Teste distância, luz e cada arma.'; }
  $('btnStart').disabled = solo ? !ok : list.filter(p => p.on && p.sig).length < 1;
}

$('btnStart').onclick = async () => {
  await startCam();
  net.send({ t: 'start' });
};
$('btnLeave').onclick = () => leave();
function leave() {
  try { net?.send({ t: 'leave' }); } catch {}
  host?.stop(); net?.close(); host = null; net = null; room = null;
  stopGameInput(); G.inGame = false; setZoom(1);
  show('scrMenu');
}

// ---------- calibração ----------
$('btnCalib').onclick = async () => {
  calibTarget = room?.solo ? 'alvo' : 'me';
  $('calibHead').textContent = calibTarget === 'alvo' ? 'Aponte para o objeto-alvo' : 'Aponte para o SEU colete';
  show('scrCalib');
  if (!(await startCam())) return show('scrLobby');
  liveSwatch();
};
let liveT;
function liveSwatch() {
  clearTimeout(liveT);
  if (!$('scrCalib').classList.contains('on')) return;
  const r = captureSignature($('cam'));
  $('calibLive').style.background = r.sig ? sigCss(r.sig) : '';
  liveT = setTimeout(liveSwatch, 300);
}
$('btnCapture').onclick = () => {
  const r = captureSignature($('cam'));
  if (r.error) return toast(r.error, 4000);
  net.send({ t: 'sig', sig: r.sig, who: calibTarget });
  sfx.beep();
  toast('Cor capturada!');
  show('scrLobby');
};
$('btnCalibCancel').onclick = () => show('scrLobby');

// ---------- mensagens do host ----------
let lastPhase = null;
function onRoomMsg(m) {
  if (m.t === 'room') {
    room = m;
    G.endsAt = performance.now() + m.endsIn;
    const p = me();
    if (p) G.respawnAt = performance.now() + p.respawnIn;
    if (m.phase === 'lobby') { if (!$('scrCalib').classList.contains('on')) show('scrLobby'); renderLobby(); stopGameInput(); G.inGame = false; }
    if (m.phase === 'play') { if (!G.inGame) enterGame(); renderHud(); }
    if (m.phase === 'end' && lastPhase !== 'end') endGame();
    lastPhase = m.phase;
    return;
  }
  if (m.t === 'go') { if (room) room.phase = 'play'; return; }
  if (m.t === 'dmg') return onDamage(m);
  if (m.t === 'kill') return onKill(m);
  if (m.t === 'tier' && m.id === myId) { toast('Nova arma: ' + WEAPONS[m.w].name); }
}

// ---------- jogo ----------
async function enterGame() {
  G.inGame = true;
  if (!(await startCam())) return;
  show('scrGame');
  keepAwake();
  goLandscape();
  G.slot = 0; G.ammo = {}; G.reloading = 0; G.ads = false;
  for (const k in WEAPONS) G.ammo[k] = WEAPONS[k].mag;
  $('hpName').textContent = me()?.name || '';
  $('btnInfected').hidden = room.cfg.mode !== 'infec';
  $('feed').innerHTML = ''; $('dmgLog').innerHTML = '';
  banner(room.solo ? 'TREINO' : MODES[room.cfg.mode]?.name.toUpperCase(), 2200);
  sfx.beep();
  drawWeapon();
  scanLoop();
}

function curWeapon() {
  const p = me();
  if (p?.w) return p.w;   // arma forçada pelo modo (corrida de armas / zumbi)
  return LOADOUT[G.slot];
}
let drawn = '';
function drawWeapon() {
  const w = curWeapon();
  if (drawn !== w) { $('gun').innerHTML = SVG[w]; drawn = w; }
  const W = WEAPONS[w];
  $('wpnName').textContent = W.name;
  $('ammoNow').textContent = W.mag ? G.ammo[w] : '∞';
  $('ammoNow').classList.toggle('empty', W.mag && G.ammo[w] === 0);
  $('ammoMax').textContent = W.mag ? '/' + W.mag : '';
  $('btnReload').disabled = !W.mag;
  $('btnSwap').disabled = !!me()?.w;
}

function canShoot() {
  const p = me();
  return G.inGame && room?.phase === 'play' && p?.alive && !G.reloading && $('pauseOv').hidden;
}

function fire() {
  if (!canShoot()) return;
  const w = curWeapon(), W = WEAPONS[w], now = performance.now();
  if (now - G.lastShot < W.rate) return;
  if (W.mag && G.ammo[w] <= 0) { sfx.empty(); reload(); return; }
  G.lastShot = now;
  if (W.mag) G.ammo[w]--;
  sfx.shot(w);
  const g = $('gun'); g.classList.remove('recoil'); void g.offsetWidth; g.classList.add('recoil');
  // sniper sem mirar: a bala sai torta
  let ox = 0, oy = 0;
  if (W.hipWobble && !G.ads) { const a = Math.random() * 6.283, r = W.hipWobble * (.4 + Math.random() * .6); ox = Math.cos(a) * r; oy = Math.sin(a) * r; }
  const fill = scan($('cam'), targets(), G.ads ? W.adsSpread : W.spread, cssZoom, ox, oy);
  const hit = bestHit(fill, W.minFill);
  if (hit) net.send({ t: 'hit', target: hit.id, w, fill: +hit.fill.toFixed(2) });
  drawWeapon();
  if (W.mag && G.ammo[w] === 0) setTimeout(reload, 250);
}

function reload() {
  const w = curWeapon(), W = WEAPONS[w];
  if (!W.mag || G.reloading || G.ammo[w] === W.mag) return;
  G.reloading = performance.now();
  sfx.reload();
  $('gun').classList.add('reload');
  $('reloadBar').classList.add('on');
  const bar = $('reloadBar').firstElementChild;
  bar.style.transition = 'none'; bar.style.width = '0';
  requestAnimationFrame(() => { bar.style.transition = `width ${W.reload}ms linear`; bar.style.width = '100%'; });
  G.reloadTimer = setTimeout(() => {
    G.ammo[w] = W.mag; G.reloading = 0;
    $('gun').classList.remove('reload'); $('reloadBar').classList.remove('on');
    drawWeapon();
  }, W.reload);
}
function cancelReload() { clearTimeout(G.reloadTimer); G.reloading = 0; $('gun').classList.remove('reload'); $('reloadBar').classList.remove('on'); }

function setAds(on) {
  G.ads = on;
  const W = WEAPONS[curWeapon()];
  setZoom(on ? W.zoom : 1);
  $('btnAim').classList.toggle('on', on);
  $('xhair').classList.toggle('ads', on);
  $('gun').classList.toggle('ads', on);
}

// candidatos a alvo = jogadores inimigos vivos com cor calibrada
function targets() {
  const p = me(); if (!p || !room) return [];
  return room.players.filter(o => o.id !== myId && o.sig && o.alive && o.on !== false && !isAlly(p, o)).map(o => ({ id: o.id, sig: o.sig }));
}
function isAlly(a, b) {
  const m = room.cfg.mode;
  return (m === 'tdm' && a.team === b.team) || (m === 'infec' && a.zombie === b.zombie);
}

// varredura contínua (≈8x/s) só para pintar a mira de vermelho quando há inimigo nela
let scanT;
function scanLoop() {
  clearTimeout(scanT);
  if (!G.inGame) return;
  const W = WEAPONS[curWeapon()];
  const fill = scan($('cam'), targets(), G.ads ? W.adsSpread : W.spread, cssZoom);
  const h = bestHit(fill, W.minFill);
  $('xhair').classList.toggle('lock', !!h);
  $('lockName').textContent = h ? nameOf(h.id) : '';
  // tempo e contagem de renascimento
  const left = Math.max(0, G.endsAt - performance.now());
  $('timer').textContent = room?.phase === 'play' ? `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}` : '--:--';
  const p = me();
  if (p && !p.alive) $('deadCount').textContent = G.respawnAt > performance.now() ? Math.ceil((G.respawnAt - performance.now()) / 1000) : (p.respawnIn ? '…' : '');
  scanT = setTimeout(scanLoop, 120);
}

// ---------- HUD ----------
let lastHp = null, wasAlive = true;
function renderHud() {
  const p = me(); if (!p) return;
  setHp(p.hp, p.maxHp);
  const r = room, m = r.cfg.mode;
  let s = '';
  if (r.solo) s = `<b>${p.kills}</b> abates`;
  else if (m === 'tdm') {
    const k = T => r.players.filter(o => o.team === T).reduce((a, o) => a + o.kills, 0);
    s = `<span style="color:#6fa8ff">AZUL ${k('A')}</span> × <span style="color:#ff9a5c">${k('B')} LARANJA</span><br>meta ${r.cfg.goal}`;
  } else if (m === 'lms') s = `<b>${'♥'.repeat(Math.max(0, p.lives))}</b><br>${r.players.filter(o => o.alive || o.respawnIn).length} vivos`;
  else if (m === 'infec') s = `${p.zombie ? '<b style="color:#8fdc4a">ZUMBI</b>' : '<b>HUMANO</b>'}<br>${r.players.filter(o => !o.zombie).length} humanos`;
  else if (m === 'gungame') s = `<b>${WEAPONS[p.w].name}</b><br>nível ${p.tier + 1}/5`;
  else s = `<b>${p.kills}</b> / ${r.cfg.goal} abates`;
  $('score').innerHTML = s;
  $('deadOv').hidden = p.alive;
  if (!p.alive && wasAlive) { setAds(false); cancelReload(); }
  if (p.alive && !wasAlive) { for (const k in WEAPONS) G.ammo[k] = WEAPONS[k].mag; banner('DE VOLTA AO JOGO', 1500); }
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
  lastHp = hp;
}
function banner(t, ms) { $('banner').textContent = t; $('banner').classList.add('on'); setTimeout(() => $('banner').classList.remove('on'), ms); }

function onDamage(m) {
  if (m.to === myId) {
    // animação de tomar dano
    const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
    const s = $('scrGame'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake');
    navigator.vibrate?.(m.kill ? [200, 60, 300] : [70]);
    sfx.hurt();
    const li = document.createElement('li');
    li.textContent = `−${m.dmg}  ${nameOf(m.from)} · ${WEAPONS[m.w]?.name || ''}`;
    $('dmgLog').prepend(li);
    while ($('dmgLog').children.length > 5) $('dmgLog').lastChild.remove();
    const p = me(); if (p) { p.hp = m.hp; setHp(m.hp, p.maxHp); }
  }
  if (m.from === myId) {
    const h = $('hitmark'); h.classList.remove('go', 'kill'); void h.offsetWidth; h.classList.add('go'); h.classList.toggle('kill', !!m.kill);
    m.kill ? sfx.kill() : sfx.hit();
    navigator.vibrate?.(15);
  }
}
function onKill(m) {
  const li = document.createElement('li');
  li.textContent = m.infected ? `${m.killer ? nameOf(m.killer) + ' infectou ' : ''}${nameOf(m.victim)}${m.killer ? '' : ' foi infectado'}` : `${nameOf(m.killer)} [${WEAPONS[m.w]?.name}] ${nameOf(m.victim)}${m.out ? ' — FORA' : ''}`;
  if (m.killer === myId || m.victim === myId) li.className = 'me';
  $('feed').prepend(li);
  while ($('feed').children.length > 4) $('feed').lastChild.remove();
  if (m.victim === myId) {
    sfx.die();
    $('deadBy').textContent = m.infected ? 'Você virou ZUMBI! Volta em alguns segundos.' : `por ${nameOf(m.killer)} · ${WEAPONS[m.w]?.name}`;
    $('deadOv').querySelector('h2').textContent = m.infected ? 'INFECTADO' : m.out ? 'FORA DO JOGO' : 'ELIMINADO';
  }
  if (m.killer === myId) banner(m.infected ? 'INFECTOU!' : 'ABATE!', 900);
}

function endGame() {
  G.inGame = false; stopGameInput(); setAds(false);
  try { wakeLock?.release(); } catch {}
  const r = room;
  $('endTitle').textContent = r.result?.text || 'Fim de jogo';
  $('endTable').innerHTML = scoreRows(r);
  $('btnBackLobby').hidden = !net.isHost;
  show('scrEnd');
  sfx.kill();
}
function scoreRows(r) {
  const list = r.players.filter(p => !r.solo || p.id !== 'alvo').sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  return `<tr><th>Jogador</th><th class="n">Abates</th><th class="n">Mortes</th></tr>` +
    list.map(p => `<tr><td><span class="sw" style="display:inline-block;width:14px;height:14px;vertical-align:middle;background:${p.sig ? sigCss(p.sig) : '#333'}"></span> ${esc(p.name)}${r.cfg.mode === 'tdm' ? (p.team === 'A' ? ' · azul' : ' · laranja') : ''}${p.zombie ? ' · zumbi' : ''}</td><td class="n">${p.kills}</td><td class="n">${p.deaths}</td></tr>`).join('');
}
$('btnBackLobby').onclick = () => net.send({ t: 'lobby' });

// ---------- controles ----------
const fz = $('fireZone');
fz.addEventListener('pointerdown', e => {
  e.preventDefault();
  unlockAudio();
  G.firing = true;
  fire();
  const W = WEAPONS[curWeapon()];
  clearInterval(G.autoTimer);
  if (W.auto) G.autoTimer = setInterval(() => G.firing ? fire() : clearInterval(G.autoTimer), W.rate);
});
const stopFire = () => { G.firing = false; clearInterval(G.autoTimer); };
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => fz.addEventListener(ev, stopFire));
function stopGameInput() { stopFire(); clearTimeout(scanT); }

$('btnAim').addEventListener('pointerdown', e => { e.preventDefault(); if (me()?.alive) setAds(!G.ads); });
$('btnReload').addEventListener('pointerdown', e => { e.preventDefault(); reload(); });
$('btnSwap').addEventListener('pointerdown', e => {
  e.preventDefault();
  if (me()?.w) return;
  cancelReload(); setAds(false);
  G.slot = (G.slot + 1) % LOADOUT.length;
  drawWeapon(); sfx.reload();
  toast(WEAPONS[curWeapon()].name, 900);
});
$('btnInfected').addEventListener('click', () => { if (me()?.alive && !me()?.zombie) net.send({ t: 'infected' }); });
$('btnMenu').addEventListener('click', () => { $('pauseTable').innerHTML = scoreRows(room); $('pauseOv').hidden = false; stopFire(); });
$('btnResume').onclick = () => { $('pauseOv').hidden = true; };
$('btnQuit').onclick = () => { $('pauseOv').hidden = true; leave(); };
document.addEventListener('contextmenu', e => e.preventDefault());

// ---------- PWA (funciona offline depois de aberto uma vez) ----------
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// gancho de testes automatizados
window.__mr = { G, get room() { return room; }, get myId() { return myId; }, setSig: (sig, who = 'me') => net.send({ t: 'sig', sig, who }), fire, reload, setAds };
