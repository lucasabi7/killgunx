// Armas: números de balanceamento + desenho SVG (vista em primeira pessoa, canto inferior direito).
// spread  = raio da área de "acerto" em fração do menor lado da tela (quanto maior, mais fácil acertar)
// minFill = fração mínima da área que precisa estar coberta pela cor do alvo (alto = só funciona de perto)
// pellets = escopeta: o dano escala com o quanto o alvo preenche a área (mais perto = mais chumbo)

export const WEAPONS = {
  pistol:  { name:'PISTOLA',  dmg:20, mag:12, rate:260,  auto:false, reload:1300, spread:.055, adsSpread:.04,  zoom:1.5, minFill:.28 },
  rifle:   { name:'FUZIL',    dmg:12, mag:30, rate:110,  auto:true,  reload:2200, spread:.05,  adsSpread:.035, zoom:2,   minFill:.28 },
  shotgun: { name:'ESCOPETA', dmg:10, mag:6,  rate:850,  auto:false, reload:2600, spread:.15,  adsSpread:.12,  zoom:1.3, minFill:.18, pellets:8 },
  sniper:  { name:'SNIPER',   dmg:90, mag:5,  rate:1300, auto:false, reload:3000, spread:.02,  adsSpread:.02,  zoom:4,   minFill:.35, hipWobble:.14 },
  knife:   { name:'FACA',     dmg:100,mag:0,  rate:600,  auto:false, reload:0,    spread:.24,  adsSpread:.24,  zoom:1,   minFill:.55, melee:true },
  claws:   { name:'MORDIDA',  dmg:100,mag:0,  rate:700,  auto:false, reload:0,    spread:.26,  adsSpread:.26,  zoom:1,   minFill:.5,  melee:true },
};

export const LOADOUT = ['rifle','pistol','shotgun','sniper'];
export const GUNGAME = ['pistol','shotgun','rifle','sniper','knife'];

const mz = (x,y) => `<g class="mz" transform="translate(${x} ${y})"><path d="M0 0 L-46 -18 L-30 -2 L-60 4 L-30 8 L-44 26 Z" fill="#ffd34d"/><path d="M0 0 L-26 -8 L-18 1 L-30 6 L-14 9 Z" fill="#fff6c2"/></g>`;

// Desenhos originais simples, apontando para o centro da tela (esquerda/cima)
export const SVG = {
  pistol: `<svg viewBox="0 0 400 260"><g transform="rotate(-14 200 200)">
    ${mz(118,150)}
    <rect x="120" y="138" width="190" height="34" rx="5" fill="#2b2f2d"/>
    <rect x="124" y="140" width="182" height="8" fill="#3d4340"/>
    <path d="M250 170 h60 l24 110 h-70 z" fill="#1d201f"/>
    <path d="M232 170 q0 30 26 30 h6 v-12 h-14 q-8 0 -8 -18z" fill="#1d201f"/>
    <rect x="128" y="132" width="8" height="8" fill="#c6ff3d"/></g>
    <path d="M300 240 q40 -70 100 -60 v80 h-100z" fill="#c49a74"/></svg>`,
  rifle: `<svg viewBox="0 0 400 260"><g transform="rotate(-12 200 200)">
    ${mz(40,146)}
    <rect x="40" y="140" width="110" height="14" rx="3" fill="#232725"/>
    <rect x="140" y="128" width="220" height="44" rx="6" fill="#2f3532"/>
    <rect x="180" y="110" width="90" height="18" rx="3" fill="#1a1d1c"/>
    <circle cx="190" cy="119" r="7" fill="#c6ff3d" opacity=".7"/>
    <path d="M230 172 h34 l10 70 h-40z" fill="#1d201f"/>
    <path d="M290 172 h40 l18 90 h-50z" fill="#1d201f"/>
    <rect x="150" y="150" width="70" height="20" rx="4" fill="#3a413d"/></g>
    <path d="M320 250 q30 -60 80 -50 v60 h-80z" fill="#c49a74"/></svg>`,
  shotgun: `<svg viewBox="0 0 400 260"><g transform="rotate(-11 200 200)">
    ${mz(30,140)}
    <rect x="30" y="132" width="200" height="16" rx="5" fill="#26292a"/>
    <rect x="30" y="150" width="170" height="12" rx="5" fill="#1c1e1f"/>
    <rect x="90" y="148" width="90" height="22" rx="8" fill="#6b4a2f"/>
    <rect x="220" y="124" width="120" height="44" rx="6" fill="#2b2f2d"/>
    <path d="M300 160 h70 l20 100 h-80z" fill="#6b4a2f"/></g>
    <path d="M330 250 q30 -60 70 -50 v60 h-70z" fill="#c49a74"/></svg>`,
  sniper: `<svg viewBox="0 0 400 260"><g transform="rotate(-10 200 200)">
    ${mz(0,150)}
    <rect x="0" y="144" width="190" height="12" rx="3" fill="#202322"/>
    <rect x="170" y="134" width="200" height="38" rx="6" fill="#3b4a3a"/>
    <rect x="190" y="96" width="140" height="26" rx="12" fill="#151817"/>
    <circle cx="196" cy="109" r="11" fill="#3d8bff" opacity=".55"/>
    <rect x="240" y="122" width="12" height="14" fill="#151817"/>
    <path d="M300 170 h60 l26 90 h-70z" fill="#3b4a3a"/></g>
    <path d="M330 250 q30 -60 70 -50 v60 h-70z" fill="#c49a74"/></svg>`,
  knife: `<svg viewBox="0 0 400 260"><g transform="rotate(-28 260 220)">
    <path d="M110 170 L250 150 L250 176 Q170 182 110 170Z" fill="#cfd6d2"/>
    <path d="M110 170 L250 150 L250 160Z" fill="#fff" opacity=".6"/>
    <rect x="248" y="144" width="14" height="40" rx="3" fill="#222"/>
    <rect x="262" y="150" width="90" height="28" rx="10" fill="#2b2f2d"/></g>
    <path d="M300 250 q40 -70 100 -60 v70 h-100z" fill="#c49a74"/></svg>`,
  claws: `<svg viewBox="0 0 400 260">
    <path d="M250 260 q10 -120 70 -150 q40 -10 80 10 v140z" fill="#6f8f4a"/>
    <path d="M262 150 l-40 -60 l50 46z M290 122 l-24 -80 l44 70z M322 108 l-4 -84 l28 82z" fill="#e8e2c8"/>
    <path d="M270 200 q20 -10 40 0 M300 170 q20 -8 34 4" stroke="#3d5126" stroke-width="5" fill="none"/></svg>`,
};
