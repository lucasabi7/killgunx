// Lógica "autoritativa" que roda só no celular do host: valida acertos, aplica dano,
// conta abates, faz renascer e decide quem venceu. Os outros celulares só exibem.
import { WEAPONS, GUNGAME, damageFor, statsFor } from './catalog.js';

export const MODES = {
  ffa:     { name: 'Mata-mata', desc: 'Todos contra todos. Vence quem chegar primeiro à meta de abates, ou quem tiver mais abates quando o tempo acabar.' },
  tdm:     { name: 'Time contra time', teams: true, desc: 'Azul x Laranja, sem fogo amigo. Vence o time que somar a meta de abates primeiro. O host escolhe os times tocando no botão de cada jogador.' },
  lms:     { name: 'Último de pé', desc: 'Cada jogador tem 3 vidas. Perdeu todas, está fora. Vence o último que sobrar (ou quem tiver mais vidas quando o tempo acabar).' },
  infec:   { name: 'Infecção', desc: 'Um jogador começa zumbi. Zumbi só morde de perto (até 2 m, a IA mede a distância) ou encostando: quem foi tocado aperta FUI PEGO. Mordido vira zumbi. Humanos vencem se alguém sobreviver até o fim do tempo.' },
  gungame: { name: 'Corrida de armas', desc: 'Cada abate troca sua arma: pistola, submetralhadora, escopeta, fuzil, precisão e faca. Vence quem fizer um abate com a faca.' },
};

export class HostGame {
  constructor(net, solo = false) {
    this.net = net; this.solo = solo;
    this.players = new Map();
    this.cfg = { mode: 'ffa', hp: 100, time: 10, goal: 10, respawn: 15 };
    this.phase = 'lobby'; this.endsAt = 0; this.result = null;
    this.tick = setInterval(() => this.update(), 400);
    if (solo) {
      this.cfg = { mode: 'solo', hp: 100, time: 30, goal: 999, respawn: 3 };
      this.players.set('alvo', this.newPlayer('alvo', 'Alvo de treino'));
    }
  }
  newPlayer(id, name) {
    return { id, name, sig: null, team: 'A', hp: this.cfg.hp, maxHp: this.cfg.hp, alive: true, kills: 0, deaths: 0,
             lives: 3, tier: 0, zombie: false, respawnAt: 0, protectUntil: 0, on: true, lastShot: 0, hs: 0, dmg: 0 };
  }

  handle(m, from) {
    const P = this.players;
    switch (m.t) {
      case 'join': {
        let p = P.get(from);
        if (!p) {
          p = this.newPlayer(from, (m.name || 'Jogador').slice(0, 14));
          const a = [...P.values()].filter(x => x.team === 'A').length, b = P.size - a;
          p.team = a > b ? 'B' : 'A';
          if (this.phase === 'play') { p.alive = false; p.respawnAt = Date.now() + 5000; p.zombie = this.cfg.mode === 'infec'; }
          P.set(from, p);
        }
        p.on = true; p.name = (m.name || p.name).slice(0, 14);
        break;
      }
      case 'sig': { const p = P.get(m.who === 'alvo' && this.solo ? 'alvo' : from); if (p) p.sig = m.sig; break; }
      case 'team': if (from === 'host' && P.get(m.id)) P.get(m.id).team = P.get(m.id).team === 'A' ? 'B' : 'A'; break;
      case 'cfg': if (from === 'host' && this.phase === 'lobby') Object.assign(this.cfg, m.cfg); break;
      case 'start': if (from === 'host') this.start(); break;
      case 'lobby': if (from === 'host') { this.phase = 'lobby'; this.result = null; } break;
      case 'hit': this.hit(from, m); return;
      case 'infected': {
        const p = P.get(from);
        if (this.phase === 'play' && this.cfg.mode === 'infec' && p && !p.zombie) this.infect(p, null);
        break;
      }
      case 'leave': if (P.get(from)) P.get(from).on = false; break;
    }
    this.push();
  }

  start() {
    const c = this.cfg, list = [...this.players.values()];
    for (const p of list) Object.assign(p, { hp: c.hp, maxHp: c.hp, alive: true, kills: 0, deaths: 0, lives: 3, tier: 0, zombie: false, respawnAt: 0, protectUntil: Date.now() + 5000, hs: 0, dmg: 0, team: c.mode === 'infec' ? 'A' : p.team });
    if (c.mode === 'infec') {
      const on = list.filter(p => p.on);
      const z = on[Math.random() * on.length | 0];
      if (z) this.makeZombie(z);
    }
    this.phase = 'play'; this.result = null;
    this.endsAt = Date.now() + c.time * 60000;
    this.net.broadcast({ t: 'go' });
  }

  weaponOf(p) {
    if (this.cfg.mode === 'gungame') return GUNGAME[Math.min(p.tier, GUNGAME.length - 1)];
    if (this.cfg.mode === 'infec' && p.zombie) return 'claws';
    return null; // livre
  }
  makeZombie(p) { p.zombie = true; p.team = 'Z'; p.maxHp = Math.round(this.cfg.hp * 1.5); p.hp = p.maxHp; }

  hit(from, m) {
    if (this.phase !== 'play') return;
    const s = this.players.get(from), t = this.players.get(m.target), W = WEAPONS[m.w];
    const S = W && statsFor(m.w, m.a && typeof m.a === 'object' ? m.a : {});   // acessórios inválidos viram os originais
    if (!s || !t || !W || s === t || !s.alive || !t.alive) return;
    const now = Date.now();
    if (now < t.protectUntil) return;
    if (now - s.lastShot < S.rate * .6) return;              // anti-spam simples
    const forced = this.weaponOf(s);
    if (forced ? forced !== m.w : W.hidden) return;
    const mode = this.cfg.mode;
    if (mode === 'tdm' && s.team === t.team) return;
    if (mode === 'infec' && s.zombie === t.zombie) return;
    const zones = (Array.isArray(m.z) ? m.z : []).slice(0, W.pellets || 1).filter(z => z === 'head' || z === 'torso' || z === 'limb');
    const dist = Math.max(0, Math.min(500, +m.d || 0));
    let dmg = 0; for (const z of zones) dmg += damageFor(S, z, dist);
    if (!dmg) return;
    s.lastShot = now;
    const head = zones.includes('head');
    if (mode === 'infec' && s.zombie) { this.net.broadcast({ t: 'dmg', from, to: t.id, dmg: t.hp, w: m.w, hp: 0, kill: true, head }); this.infect(t, s); this.push(); return; }
    dmg = Math.min(dmg, t.hp);
    t.hp -= dmg; s.dmg += dmg;
    const kill = t.hp <= 0;
    this.net.broadcast({ t: 'dmg', from, to: t.id, dmg, w: m.w, hp: t.hp, kill, head });
    if (kill) { if (head) s.hs++; this.kill(s, t, m.w, head); }
    this.push();
  }

  infect(t, by) {
    t.deaths++; if (by) by.kills++;
    this.makeZombie(t);
    t.alive = false; t.respawnAt = Date.now() + 5000;
    this.net.broadcast({ t: 'kill', killer: by?.id || null, victim: t.id, w: 'claws', infected: true });
  }

  kill(s, t, w, head) {
    const mode = this.cfg.mode;
    s.kills++; t.deaths++; t.alive = false;
    let respawn = true;
    if (mode === 'lms') { t.lives--; respawn = t.lives > 0; }
    t.respawnAt = respawn ? Date.now() + this.cfg.respawn * 1000 : 0;
    this.net.broadcast({ t: 'kill', killer: s.id, victim: t.id, w, out: !respawn, head });
    if (mode === 'gungame') {
      if (w === GUNGAME[GUNGAME.length - 1]) return this.finish(`${s.name} venceu com a faca!`, s.id);
      s.tier++;
      this.net.broadcast({ t: 'tier', id: s.id, w: GUNGAME[Math.min(s.tier, GUNGAME.length - 1)] });
    }
    this.checkWin();
  }

  checkWin() {
    const c = this.cfg, list = [...this.players.values()].filter(p => p.id !== 'alvo');
    if (c.mode === 'ffa') { const top = list.find(p => p.kills >= c.goal); if (top) this.finish(`${top.name} venceu!`, top.id); }
    if (c.mode === 'tdm') for (const T of ['A', 'B']) {
      const k = list.filter(p => p.team === T).reduce((a, p) => a + p.kills, 0);
      if (k >= c.goal) this.finish(`Time ${T === 'A' ? 'Azul' : 'Laranja'} venceu!`, T);
    }
    if (c.mode === 'lms') {
      const alive = list.filter(p => p.on && (p.alive || p.respawnAt));
      if (list.length > 1 && alive.length <= 1) this.finish(alive[0] ? `${alive[0].name} é o último de pé!` : 'Ninguém sobrou!', alive[0]?.id);
    }
    if (c.mode === 'infec') {
      const humans = list.filter(p => p.on && !p.zombie);
      if (list.length > 1 && !humans.length) this.finish('Os zumbis dominaram!', 'Z');
    }
  }

  timeUp() {
    const c = this.cfg, list = [...this.players.values()].filter(p => p.id !== 'alvo');
    const by = f => [...list].sort((a, b) => f(b) - f(a))[0];
    if (c.mode === 'tdm') {
      const k = T => list.filter(p => p.team === T).reduce((a, p) => a + p.kills, 0);
      const a = k('A'), b = k('B');
      return this.finish(a === b ? 'Empate!' : `Time ${a > b ? 'Azul' : 'Laranja'} venceu!`, a > b ? 'A' : 'B');
    }
    if (c.mode === 'infec') {
      const h = list.filter(p => !p.zombie);
      return this.finish(h.length ? `Humanos sobreviveram! (${h.map(p => p.name).join(', ')})` : 'Os zumbis dominaram!', h.length ? 'H' : 'Z');
    }
    const w = c.mode === 'lms' ? by(p => p.lives * 1000 + p.kills) : c.mode === 'gungame' ? by(p => p.tier * 1000 + p.kills) : by(p => p.kills);
    this.finish(w ? `${w.name} venceu!` : 'Fim de jogo', w?.id);
  }

  finish(text, winner) {
    if (this.phase !== 'play') return;
    this.phase = 'end'; this.result = { text, winner };
    this.push();
  }

  update() {
    if (this.phase !== 'play') return;
    const now = Date.now(); let ch = false;
    for (const p of this.players.values()) if (!p.alive && p.respawnAt && now >= p.respawnAt) {
      p.alive = true; p.hp = p.maxHp; p.respawnAt = 0; p.protectUntil = now + 3000; ch = true;
    }
    if (now >= this.endsAt) return this.timeUp();
    if (ch) this.push();
    else if (++this._n % 5 === 0) this.push();   // sincroniza relógio de vez em quando
  }
  _n = 0;

  snapshot() {
    const now = Date.now();
    return {
      t: 'room', phase: this.phase, cfg: this.cfg, result: this.result, solo: this.solo,
      endsIn: this.phase === 'play' ? this.endsAt - now : 0,
      players: [...this.players.values()].map(p => ({
        id: p.id, name: p.name, sig: p.sig, team: p.team, hp: p.hp, maxHp: p.maxHp, alive: p.alive,
        kills: p.kills, deaths: p.deaths, lives: p.lives, tier: p.tier, zombie: p.zombie, on: p.on, hs: p.hs, dmg: p.dmg,
        respawnIn: p.respawnAt ? Math.max(0, p.respawnAt - now) : 0, w: this.weaponOf(p),
      })),
    };
  }
  push() { this.net.broadcast(this.snapshot()); }
  stop() { clearInterval(this.tick); }
}
