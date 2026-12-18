// Catálogo de armas do Kill GunX (compartilhado pelo jogo e pelo host, que recalcula o dano).
//  dmg     dano por bala (pellets: por chumbo)        rate    ms entre tiros         mag/reload  pente e recarga (ms)
//  range   alcance efetivo (m), dano cheio até aqui    max     alcance máximo (m): o dano cai pela metade até aqui
//  spread  dispersão sem mirar (graus)                 ads     dispersão mirando      zoom    aproximação ao mirar
//  head    multiplicador na cabeça (membros = ×0,75)   recoil  abertura extra por tiro (graus)  adsTime  tempo para mirar (s)
//  reloadKind  como é a recarga (animação): mag, ak, mp5, pistol, revolver, shell, break, bolt, belt

export const CATEGORIES = [
  { id: 'pistol', name: 'Pistolas' },
  { id: 'smg', name: 'Submetralhadoras' },
  { id: 'rifle', name: 'Fuzis' },
  { id: 'shotgun', name: 'Escopetas' },
  { id: 'sniper', name: 'Precisão' },
  { id: 'lmg', name: 'Metralhadoras' },
  { id: 'melee', name: 'Corpo a corpo' },
];

// att: acessórios que cada arma aceita, por encaixe. O primeiro de cada lista é o original da arma.
// Em "mag", o número é a capacidade daquele cartucho.
export const WEAPONS = {
  glock:  { cat: 'pistol', name: 'Glock 17', cal: '9×19 mm', origin: 'Áustria', sight: 'Entalhe em U + ponto branco',
            dmg: 22, rate: 190, auto: false, mag: 17, reload: 1500, range: 25, max: 50, spread: 2.2, ads: .6, zoom: 1.35, head: 2, recoil: 1, adsTime: .15, sound: 'pistol', reloadKind: 'pistol',
            att: { optic: ['iron', 'rmr'], muzzle: ['none', 'sup', 'comp'], under: ['none', 'laser'], mag: { std: 17, ext: 33, drum: 50 } } },
  python: { cat: 'pistol', name: 'Colt Python .357', cal: '.357 Magnum', origin: 'EUA', sight: 'Entalhe ajustável + rampa com inserto vermelho',
            dmg: 55, rate: 560, auto: false, mag: 6, reload: 2900, range: 35, max: 70, spread: 2.4, ads: .35, zoom: 1.5, head: 2, recoil: 2.4, adsTime: .2, sound: 'magnum', reloadKind: 'revolver',
            att: { optic: ['iron', 'reddot'], barrel: ['std', 'long', 'short'] } },
  mp5:    { cat: 'smg', name: 'H&K MP5A3', cal: '9×19 mm', origin: 'Alemanha', sight: 'Tambor rotativo com dioptro + poste com capuz',
            dmg: 15, rate: 75, auto: true, mag: 30, reload: 2200, range: 22, max: 45, spread: 2.6, ads: .8, zoom: 1.45, head: 1.8, recoil: .35, adsTime: .19, sound: 'smg', reloadKind: 'mp5',
            att: { optic: ['iron', 'reddot', 'holo'], muzzle: ['none', 'sup', 'flash'], under: ['none', 'vgrip', 'laser'], mag: { std: 30, ext: 40, dual: 30 }, stock: ['std', 'heavy', 'none'] } },
  ak47:   { cat: 'rifle', name: 'AK-47', cal: '7,62×39 mm', origin: 'URSS', sight: 'Alça tangente com entalhe + poste protegido',
            dmg: 27, rate: 100, auto: true, mag: 30, reload: 2500, range: 45, max: 100, spread: 3, ads: .8, zoom: 1.6, head: 2, recoil: .6, adsTime: .26, sound: 'ak', reloadKind: 'ak',
            att: { optic: ['iron', 'reddot', 'holo', 'acog'], muzzle: ['none', 'sup', 'comp', 'flash'], under: ['none', 'vgrip', 'agrip', 'laser'], mag: { std: 30, ext: 40, drum: 75, dual: 30 }, stock: ['std', 'fold', 'heavy', 'none'] } },
  m4a1:   { cat: 'rifle', name: 'M4A1', cal: '5,56×45 mm', origin: 'EUA', sight: 'Dioptro rebatível + poste triangular (A2)',
            dmg: 22, rate: 75, auto: true, mag: 30, reload: 2300, range: 50, max: 110, spread: 2.5, ads: .5, zoom: 1.6, head: 2, recoil: .4, adsTime: .24, sound: 'rifle', reloadKind: 'mag',
            att: { optic: ['iron', 'reddot', 'holo', 'acog'], muzzle: ['none', 'sup', 'comp', 'brake'], barrel: ['std', 'long', 'short'], under: ['none', 'vgrip', 'agrip', 'laser'], mag: { std: 30, ext: 40, drum: 100, dual: 30 }, stock: ['std', 'heavy', 'none'] } },
  r870:   { cat: 'shotgun', name: 'Remington 870', cal: '12 GA', origin: 'EUA', sight: 'Massa de mira (bead)',
            dmg: 12, pellets: 8, rate: 850, auto: false, mag: 7, reload: 450, reloadStart: 350, reloadEnd: 550, range: 10, max: 25, spread: 6, ads: 4.5, zoom: 1.3, head: 1.5, recoil: 3, adsTime: .28, sound: 'shotgun', reloadKind: 'shell', pump: true,
            att: { optic: ['iron', 'reddot'], muzzle: ['none', 'choke'], barrel: ['std', 'long', 'short'], mag: { std: 7, ext: 9 }, stock: ['std', 'none'] } },
  izh43:  { cat: 'shotgun', name: 'IZh-43 cano duplo', cal: '12 GA', origin: 'Rússia', sight: 'Massa de mira na fita',
            dmg: 14, pellets: 9, rate: 250, auto: false, mag: 2, reload: 2300, range: 12, max: 25, spread: 7, ads: 5.5, zoom: 1.3, head: 1.5, recoil: 3.5, adsTime: .26, sound: 'shotgun2', reloadKind: 'break',
            att: { barrel: ['std', 'short'], stock: ['std', 'none'] } },
  m110:   { cat: 'sniper', name: 'M110 SASS', cal: '7,62×51 mm', origin: 'EUA', sight: 'Luneta Leupold 3,5–10x (retícula Mil-Dot)',
            dmg: 45, rate: 300, auto: false, mag: 20, reload: 2800, range: 90, max: 200, spread: 3.5, ads: .2, zoom: 5, head: 2, recoil: 1.4, adsTime: .34, sound: 'dmr', reloadKind: 'mag', reticle: 'mildot',
            att: { optic: ['scope', 'acog', 'reddot'], muzzle: ['none', 'sup'], under: ['none', 'bipod'], mag: { std: 20, ext: 25 } } },
  awm:    { cat: 'sniper', name: 'AWM .338', cal: '.338 Lapua Magnum', origin: 'Reino Unido', sight: 'Luneta Schmidt & Bender 3–12x (retícula P4)',
            dmg: 95, rate: 1500, auto: false, mag: 5, reload: 3300, range: 150, max: 300, spread: 6, ads: .05, zoom: 8, head: 2.5, recoil: 3, adsTime: .4, sound: 'sniper', reloadKind: 'bolt', bolt: true, reticle: 'p4',
            att: { optic: ['scope', 'acog'], muzzle: ['none', 'sup'], under: ['none', 'bipod'], mag: { std: 5, ext: 10 } } },
  m249:   { cat: 'lmg', name: 'M249 SAW', cal: '5,56×45 mm', origin: 'EUA/Bélgica', sight: 'Dioptro + poste',
            dmg: 20, rate: 70, auto: true, mag: 100, reload: 5200, range: 55, max: 110, spread: 3.8, ads: 1.3, zoom: 1.5, head: 1.8, recoil: .45, adsTime: .4, sound: 'lmg', reloadKind: 'belt',
            att: { optic: ['iron', 'reddot', 'holo', 'acog'], muzzle: ['none', 'flash'], under: ['none', 'vgrip'], mag: { std: 100, ext: 200 } } },
  knife:  { cat: 'melee', name: 'Baioneta M9', cal: 'Lâmina de 18 cm', origin: 'EUA', sight: '—',
            dmg: 60, rate: 550, auto: false, mag: 0, reload: 0, range: 2.2, max: 2.2, spread: 8, ads: 8, zoom: 1, head: 2, recoil: 0, adsTime: .2, sound: 'knife', melee: true, att: {} },
  claws:  { cat: 'melee', name: 'Mordida', dmg: 100, rate: 700, auto: false, mag: 0, reload: 0, range: 2.2, max: 2.2, spread: 8, ads: 8, zoom: 1, head: 1, recoil: 0, adsTime: .2,
            sound: 'knife', melee: true, hidden: true, model: 'knife', att: {} },
};

export const SLOTS = [
  { id: 'optic', name: 'Mira' },
  { id: 'muzzle', name: 'Boca' },
  { id: 'barrel', name: 'Cano' },
  { id: 'under', name: 'Empunhadura' },
  { id: 'mag', name: 'Cartucho' },
  { id: 'stock', name: 'Coronha' },
];

// mod: multiplicadores (range, max, spread, ads, recoil, adsTime, reload, dmg) e valor fixo (zoom)
export const ATTACH = {
  optic: {
    iron:   { name: 'Mira de ferro', desc: 'A mira original da arma.' },
    scope:  { name: 'Luneta original', desc: 'A luneta de fábrica da arma.' },
    rmr:    { name: 'Mini red dot', desc: 'Ponto vermelho fixo no ferrolho. Mira mais limpa.', mod: { ads: .85 } },
    reddot: { name: 'Red dot', desc: 'Ponto vermelho de 2 MOA. Rápido e limpo.', mod: { ads: .85, zoom: 1.7 } },
    holo:   { name: 'Holográfica', desc: 'Anel de 65 MOA com ponto central. Ótima de perto.', mod: { ads: .8, spread: .92, zoom: 1.55 } },
    acog:   { name: 'Luneta 4x', desc: 'Aumento de 4 vezes com retícula em V. Para média distância.', mod: { ads: .55, adsTime: 1.2, zoom: 4, range: 1.1 } },
  },
  muzzle: {
    none:   { name: 'Original', desc: 'Bocal de fábrica.' },
    sup:    { name: 'Supressor', desc: 'Abafa o tiro e esconde o clarão. Alcance um pouco menor.', mod: { range: .9, max: .95, recoil: .9 }, quiet: true, flash: .1 },
    comp:   { name: 'Compensador', desc: 'Joga os gases para cima: a arma sobe menos.', mod: { recoil: .7 }, flash: 1.2 },
    flash:  { name: 'Quebra-chamas', desc: 'Esconde o clarão e segura um pouco o recuo.', mod: { recoil: .9 }, flash: .3 },
    brake:  { name: 'Freio de boca', desc: 'Corta muito o recuo, mas abre um pouco sem mirar.', mod: { recoil: .6, spread: 1.08 }, flash: 1.3 },
    choke:  { name: 'Choke', desc: 'Fecha o leque dos chumbos: alcança mais longe.', mod: { spread: .75, ads: .75, range: 1.25, max: 1.15 } },
  },
  barrel: {
    std:    { name: 'Original', desc: 'Cano de fábrica.' },
    long:   { name: 'Cano longo', desc: 'Mais alcance e precisão. Mira um pouco mais lenta.', mod: { range: 1.2, max: 1.15, ads: .9, adsTime: 1.12 } },
    short:  { name: 'Cano curto', desc: 'Mais ágil, mas o dano cai mais cedo.', mod: { range: .78, max: .85, spread: .9, adsTime: .85 } },
  },
  under: {
    none:   { name: 'Nenhuma', desc: 'Sem acessório embaixo.' },
    vgrip:  { name: 'Empunhadura vertical', desc: 'Segura o recuo nas rajadas.', mod: { recoil: .75, adsTime: 1.05 } },
    agrip:  { name: 'Empunhadura angulada', desc: 'Mira mais rápido.', mod: { adsTime: .82, recoil: .92 } },
    laser:  { name: 'Laser', desc: 'Feixe vermelho: tiro sem mirar bem mais preciso.', mod: { spread: .68 }, laser: true },
    bipod:  { name: 'Bipé', desc: 'Mais firme mirando.', mod: { ads: .7, recoil: .8, adsTime: 1.1 } },
  },
  mag: {
    std:    { name: 'Original', desc: 'Carregador de fábrica.' },
    ext:    { name: 'Estendido', desc: 'Mais balas, recarga um pouco mais lenta.', mod: { reload: 1.12, adsTime: 1.04 } },
    drum:   { name: 'Tambor', desc: 'Muitas balas. Recarga e mira bem mais lentas.', mod: { reload: 1.45, adsTime: 1.15 } },
    dual:   { name: 'Fita dupla', desc: 'Dois carregadores presos: troca muito mais rápido.', mod: { reload: .72 } },
  },
  stock: {
    std:    { name: 'Original', desc: 'Coronha de fábrica.' },
    fold:   { name: 'Dobrável', desc: 'Mais leve: mira mais rápido, recua um pouco mais.', mod: { adsTime: .9, recoil: 1.1 } },
    heavy:  { name: 'Tática fixa', desc: 'Mais apoio no ombro: menos recuo.', mod: { recoil: .8, adsTime: 1.08 } },
    none:   { name: 'Sem coronha', desc: 'Muito ágil, mas o recuo fica forte.', mod: { adsTime: .75, recoil: 1.35, spread: .92 } },
  },
};

// Nome de cada acessório naquela arma (modelo real)
const REAL = {
  glock: { rmr: 'Trijicon RMR', sup: 'Supressor 9 mm', comp: 'Compensador', laser: 'Laser de trilho', ext: 'Carregador de 33', drum: 'Tambor de 50' },
  python: { reddot: 'Red dot no trilho', long: 'Cano de 8"', short: 'Cano de 4"' },
  mp5: { reddot: 'Aimpoint em garra', holo: 'EOTech em garra', sup: 'Supressor estilo SD', flash: 'Quebra-chamas', vgrip: 'Empunhadura vertical', ext: 'Carregador de 40', dual: 'Fita dupla (2×30)', heavy: 'Coronha fixa A2', none: 'Sem coronha (tampa)' },
  ak47: { reddot: 'Red dot em trilho lateral', holo: 'EOTech em trilho lateral', acog: 'ACOG 4x em trilho lateral', sup: 'Supressor PBS-1', comp: 'Compensador', flash: 'Quebra-chamas', ext: 'Carregador RPK de 40', drum: 'Tambor RPK de 75', dual: 'Fita dupla (2×30)', fold: 'Coronha dobrável AKMS', heavy: 'Coronha tática', none: 'Sem coronha' },
  m4a1: { reddot: 'Aimpoint CompM4', holo: 'EOTech EXPS3', acog: 'Trijicon ACOG 4x32', sup: 'Supressor 5,56', comp: 'Compensador', brake: 'Freio de boca', long: 'Cano de 20"', short: 'Cano de 10,3" (CQB)', ext: 'Carregador de 40', drum: 'Tambor duplo de 100', dual: 'Fita dupla (2×30)', heavy: 'Coronha fixa A2', none: 'Só o tubo do buffer' },
  r870: { reddot: 'Red dot na sela', choke: 'Choke estendido', long: 'Cano de 26"', short: 'Cano de 14"', ext: 'Extensão do tubo (+2)', none: 'Só empunhadura de pistola' },
  izh43: { short: 'Canos serrados', none: 'Coronha serrada' },
  m110: { scope: 'Leupold Mk4 3,5–10x', acog: 'ACOG 4x', reddot: 'Red dot', sup: 'Supressor 7,62', bipod: 'Bipé Harris', ext: 'Carregador de 25' },
  awm: { scope: 'Schmidt & Bender 3–12x', acog: 'ACOG 4x', sup: 'Supressor .338', bipod: 'Bipé', ext: 'Carregador de 10' },
  m249: { reddot: 'Red dot', holo: 'EOTech', acog: 'ACOG 4x', flash: 'Quebra-chamas', vgrip: 'Empunhadura vertical', ext: 'Caixa de 200' },
};
export function attName(id, slot, opt) { return (opt !== 'none' || slot === 'stock') && REAL[id]?.[opt] || ATTACH[slot][opt]?.name || opt; }

export const DEFAULT_LOADOUT = { primary: 'm4a1', secondary: 'glock' };
export const GUNGAME = ['glock', 'mp5', 'r870', 'ak47', 'm110', 'knife'];
export const ZONE_MUL = { head: 0, torso: 1, limb: .75 };   // head usa o multiplicador da arma

// Opções que a arma aceita num encaixe e a escolha válida a partir de qualquer valor
export function slotOptions(id, slot) { const a = WEAPONS[id]?.att?.[slot]; return !a ? [] : Array.isArray(a) ? a : Object.keys(a); }
export function cleanAtt(id, att) {
  const out = {}, W = WEAPONS[id]; if (!W) return out;
  for (const slot in W.att) { const opts = slotOptions(id, slot); out[slot] = opts.includes(att?.[slot]) ? att[slot] : opts[0]; }
  return out;
}

// Atributos finais da arma com os acessórios
export function statsFor(id, att) {
  const W = WEAPONS[id]; if (!W) return null;
  const A = cleanAtt(id, att);
  const S = { ...W, id, att: A, flash: 1, quiet: false, laser: false, optic: A.optic || 'iron', scope: null };
  for (const slot in A) {
    const o = ATTACH[slot][A[slot]]; if (!o) continue;
    for (const k in o.mod || {}) { if (k === 'zoom') S.zoom = o.mod.zoom; else S[k] *= o.mod[k]; }
    if (o.quiet) S.quiet = true;
    if (o.flash != null) S.flash *= o.flash;
    if (o.laser) S.laser = true;
    if (slot === 'mag' && !Array.isArray(W.att.mag)) S.mag = W.att.mag[A.mag];
  }
  if (S.optic === 'scope') S.scope = W.reticle || 'mildot';
  if (S.optic === 'acog') S.scope = 'acog';
  S.reload = Math.round(S.reload);
  return S;
}

// dano de um acerto (usado pelo host)
export function damageFor(S, zone, dist) {
  if (!S) return 0;
  if (dist > S.max) return 0;
  const fall = dist <= S.range ? 1 : 1 - .5 * (dist - S.range) / Math.max(1, S.max - S.range);
  const z = zone === 'head' ? S.head : ZONE_MUL[zone] ?? 1;
  return Math.round(S.dmg * z * fall);
}

// barras do arsenal (0–1)
export const STAT_NAMES = ['Dano', 'Cadência', 'Alcance', 'Precisão', 'Controle', 'Agilidade'];
export function statBars(S) {
  return [
    S.dmg * (S.pellets || 1) / 100,
    60 / S.rate * 1.2,
    S.range / 150,
    Math.max(.05, 1 - S.ads / 6) * .6 + Math.max(0, 1 - S.spread / 8) * .4,
    S.melee ? 1 : 1 - S.recoil / 3.6,
    1 - (S.adsTime - .12) / .4,
  ].map(v => Math.max(.03, Math.min(1, v)));
}
// tempo de recarga de verdade (escopeta carrega cartucho por cartucho)
export function reloadTime(S, ammo) {
  const empty = ammo === 0;
  if (S.reloadKind === 'shell') return S.reloadStart + (S.mag - ammo) * S.reload + (empty ? S.reloadEnd : 0);
  if (['mag', 'ak', 'pistol', 'bolt'].includes(S.reloadKind) && !empty) return Math.round(S.reload * .82);   // recarga tática: não precisa puxar o ferrolho
  return S.reload;
}
