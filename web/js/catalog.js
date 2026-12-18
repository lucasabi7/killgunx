// Catálogo de armas do Kill GunX (compartilhado pelo jogo e pelo host, que recalcula o dano).
// Todos os nomes são fictícios.
//  dmg     dano por bala (pellets: por chumbo)      rate   ms entre tiros        mag/reload  pente e tempo de recarga (ms)
//  range   alcance efetivo (m) — dano cheio até aqui  max    alcance máximo (m) — o dano cai pela metade até aqui, depois erra
//  spread  dispersão sem mirar (graus)               ads    dispersão mirando      zoom   aproximação ao mirar
//  head    multiplicador na cabeça (membros = ×0,75)  scope  usa luneta (tela de luneta ao mirar)

export const CATEGORIES = [
  { id: 'pistol', name: 'Pistolas' },
  { id: 'smg', name: 'Submetralhadoras' },
  { id: 'rifle', name: 'Fuzis' },
  { id: 'shotgun', name: 'Escopetas' },
  { id: 'sniper', name: 'Precisão' },
  { id: 'lmg', name: 'Metralhadoras' },
  { id: 'melee', name: 'Corpo a corpo' },
];

export const WEAPONS = {
  p9:       { cat: 'pistol',  name: 'P9 Striker',     dmg: 22, rate: 210,  auto: false, mag: 15,  reload: 1400, range: 25,  max: 50,  spread: 2.2, ads: .6,  zoom: 1.4, head: 2,   sound: 'pistol' },
  magnum:   { cat: 'pistol',  name: 'Bulldog .44',    dmg: 55, rate: 620,  auto: false, mag: 6,   reload: 2800, range: 35,  max: 70,  spread: 2.6, ads: .35, zoom: 1.6, head: 2,   sound: 'magnum' },
  vx9:      { cat: 'smg',     name: 'VX-9 Hornet',    dmg: 14, rate: 70,   auto: true,  mag: 32,  reload: 1900, range: 20,  max: 45,  spread: 3.0, ads: 1.1, zoom: 1.5, head: 1.8, sound: 'smg' },
  kx47:     { cat: 'rifle',   name: 'KX-47',          dmg: 26, rate: 120,  auto: true,  mag: 30,  reload: 2500, range: 45,  max: 100, spread: 3.2, ads: .9,  zoom: 1.8, head: 2,   sound: 'rifle' },
  r4:       { cat: 'rifle',   name: 'R4 Carbine',     dmg: 22, rate: 90,   auto: true,  mag: 30,  reload: 2200, range: 50,  max: 110, spread: 2.5, ads: .55, zoom: 2,   head: 2,   sound: 'rifle' },
  breacher: { cat: 'shotgun', name: 'Breacher 12',    dmg: 12, rate: 900,  auto: false, mag: 6,   reload: 3200, range: 10,  max: 25,  spread: 6,   ads: 4.5, zoom: 1.3, head: 1.5, sound: 'shotgun', pellets: 8 },
  coach:    { cat: 'shotgun', name: 'Coach 12',       dmg: 13, rate: 280,  auto: false, mag: 2,   reload: 2400, range: 12,  max: 25,  spread: 7,   ads: 5.5, zoom: 1.3, head: 1.5, sound: 'shotgun', pellets: 9 },
  dmr:      { cat: 'sniper',  name: 'Marksman M10',   dmg: 45, rate: 300,  auto: false, mag: 20,  reload: 2800, range: 90,  max: 200, spread: 3.5, ads: .2,  zoom: 4,   head: 2,   sound: 'dmr',    scope: true },
  longbow:  { cat: 'sniper',  name: 'Longbow .338',   dmg: 95, rate: 1500, auto: false, mag: 5,   reload: 3300, range: 150, max: 300, spread: 6,   ads: .05, zoom: 6,   head: 2.5, sound: 'sniper', scope: true },
  titan:    { cat: 'lmg',     name: 'Titan LMG',      dmg: 20, rate: 85,   auto: true,  mag: 100, reload: 5000, range: 55,  max: 110, spread: 4,   ads: 1.5, zoom: 1.6, head: 1.8, sound: 'lmg' },
  claws:    { cat: 'melee',   name: 'Mordida',        dmg: 100,rate: 700,  auto: false, mag: 0,   reload: 0,    range: 2.2, max: 2.2, spread: 8,   ads: 8,   zoom: 1,   head: 1,   sound: 'knife',  melee: true, hidden: true, model: 'knife' },
  knife:    { cat: 'melee',   name: 'Faca tática',    dmg: 60, rate: 550,  auto: false, mag: 0,   reload: 0,    range: 2.2, max: 2.2, spread: 8,   ads: 8,   zoom: 1,   head: 2,   sound: 'knife',  melee: true },
};

export const DEFAULT_LOADOUT = { primary: 'r4', secondary: 'p9' };
export const GUNGAME = ['p9', 'vx9', 'breacher', 'kx47', 'dmr', 'knife'];
export const ZONE_MUL = { head: 0, torso: 1, limb: .75 };   // head usa o multiplicador da arma

// dano de um acerto (usado pelo host)
export function damageFor(w, zone, dist) {
  const W = WEAPONS[w]; if (!W) return 0;
  if (dist > W.max) return 0;
  const fall = dist <= W.range ? 1 : 1 - .5 * (dist - W.range) / Math.max(1, W.max - W.range);
  const z = zone === 'head' ? W.head : ZONE_MUL[zone] ?? 1;
  return Math.round(W.dmg * z * fall);
}

// barras do arsenal (0–1)
export function statBars(W) {
  const dps = W.dmg * (W.pellets || 1) * 1000 / W.rate;
  return [
    ['Dano', Math.min(1, W.dmg * (W.pellets || 1) / 100)],
    ['Cadência', Math.min(1, 60 / W.rate * 1.2)],
    ['Alcance', Math.min(1, W.range / 150)],
    ['Precisão', Math.max(.05, 1 - W.ads / 6)],
    ['Poder de fogo', Math.min(1, dps / 320)],
  ];
}
