'use strict';
/* =========================================================
   enemies.js — adversários, fauna, aliados, projéteis e o
   chefão Barão Carbono. Cada adversário representa um
   problema real da energia oceânica.
   ========================================================= */

class Ent {
  constructor(x, y, w, h) {
    this.x = x; this.y = y; this.w = w; this.h = h;
    this.dead = false; this.flash = 0; this.t = rand(0, 10);
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
}

// Olhos bravos genéricos
function angryEyes(ctx, x, y, s, look) {
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x - s, y, s * 0.8, 0, Math.PI * 2); ctx.arc(x + s, y, s * 0.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(x - s + look, y + 1, s * 0.4, 0, Math.PI * 2); ctx.arc(x + s + look, y + 1, s * 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - s * 1.8, y - s * 1.2); ctx.lineTo(x - s * 0.3, y - s * 0.6);
  ctx.moveTo(x + s * 1.8, y - s * 1.2); ctx.lineTo(x + s * 0.3, y - s * 0.6); ctx.stroke();
}

/* ---------------- Seu Ferrugem (corrosão) ---------------- */
class Ferrugem extends Ent {
  constructor(x1, x2, groundY) {
    super(x1 + 10, groundY - 34, 34, 34);
    this.x1 = x1; this.x2 = x2; this.vx = 55;
    this.hp = G.upgrades.anticorrosao ? 1 : 3;
    this.timer = rand(1, 2.5);
    this.shootable = true; this.touchDamage = true; this.hostile = true;
  }
  update(dt, L) {
    this.t += dt; this.flash -= dt;
    this.x += this.vx * dt;
    if (this.x < this.x1) { this.x = this.x1; this.vx = Math.abs(this.vx); }
    if (this.x + this.w > this.x2) { this.x = this.x2 - this.w; this.vx = -Math.abs(this.vx); }
    this.timer -= dt;
    const P = G.player;
    if (this.timer <= 0 && Math.abs(P.cx - this.cx) < 480) {
      this.timer = 2.4;
      const dir = P.cx > this.cx ? 1 : -1;
      L.eshots.push(new EShot('rust', this.cx, this.y + 4, dir * rand(70, 150), -260));
    }
  }
  onShot(L, s) {
    this.hp -= (s && s.power) || 1; this.flash = 0.15; Sfx.play('hit');
    if (this.hp <= 0) {
      killEnemy(this, 3, '#c0622b');
    }
    return true;
  }
  draw(ctx) {
    const x = this.x, y = this.y, bob = Math.sin(this.t * 8) * 2;
    ctx.fillStyle = this.flash > 0 ? '#fff' : '#b5541f';
    ctx.beginPath(); ctx.ellipse(x + 17, y + 18 + bob, 17, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a3b12';
    ctx.beginPath(); ctx.arc(x + 9, y + 24 + bob, 4, 0, Math.PI * 2); ctx.arc(x + 25, y + 12 + bob, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9822b';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + 6 + i * 7, y + 6 + bob, 2, 0, Math.PI * 2); ctx.fill(); }
    // pingos de ferrugem
    ctx.fillStyle = '#9c4a1a';
    ctx.beginPath(); ctx.arc(x + 12, y + 33 + Math.sin(this.t * 3) * 2, 2.5, 0, Math.PI * 2); ctx.fill();
    // perninhas
    ctx.strokeStyle = '#5a2a0e'; ctx.lineWidth = 3;
    const l = Math.sin(this.t * 12) * 4;
    ctx.beginPath(); ctx.moveTo(x + 10, y + 30); ctx.lineTo(x + 8 + l, y + 34); ctx.moveTo(x + 24, y + 30); ctx.lineTo(x + 26 - l, y + 34); ctx.stroke();
    angryEyes(ctx, x + 17, y + 15 + bob, 5, this.vx > 0 ? 1.5 : -1.5);
  }
}

/* ---------------- Papelão (burocracia e licenças) ---------------- */
class Papelao extends Ent {
  constructor(homeX, y) {
    super(homeX, y, 42, 46);
    this.homeX = homeX; this.baseY = y; this.timer = 2; this.n = 0; this.leaving = 0; this.talkCd = 0;
    this.shootable = true; this.touchDamage = false; this.hostile = true;
  }
  update(dt, L) {
    this.t += dt; this.flash -= dt; this.talkCd -= dt;
    const P = G.player;
    if (this.leaving > 0) {
      this.leaving -= dt; this.y -= 60 * dt;
      if (this.leaving <= 0) { this.dead = true; addEnergy(6, this.cx, this.y); burst(this.cx, this.cy, '#d8b98a', 20, 200); }
      return;
    }
    if (L.checklistDone && L.checklistDone()) {
      this.leaving = 1.6;
      say(this, 'Checklist completo?! ...Arquivado. Deferido. Fui!', 2.5);
      Sfx.play('correct');
      return;
    }
    const near = Math.abs(P.cx - this.cx) < 560;
    const side = P.cx > this.homeX ? -1 : 1;
    const tx = near ? clamp(P.cx + side * 170, this.homeX - 700, this.homeX + 700) : this.homeX;
    this.x = approach(this.x, tx - this.w / 2, 80 * dt);
    this.y = this.baseY + Math.sin(this.t * 2) * 18;
    this.timer -= dt;
    if (near && this.timer <= 0) {
      this.n++;
      this.timer = 2.2;
      if (this.n % 3 === 0) {
        L.eshots.push(new EShot('stamp', clamp(P.cx + rand(-40, 40), 20, L.worldW - 20), -30, 0, 0));
      } else {
        const dir = P.cx > this.cx ? 1 : -1;
        L.eshots.push(new EShot('paper', this.cx, this.cy, dir * 190, 0));
      }
    }
  }
  onShot(L) {
    if (this.leaving > 0) return false;
    this.flash = 0.1;
    if (this.talkCd <= 0) {
      this.talkCd = 8;
      const faltam = L.licenses ? L.licenses.filter(v => !v).length : 0;
      say(this, `Sem licença, sem dano! Faltam ${faltam} no checklist.`, 2.4);
    }
    Sfx.play('block');
    return true;
  }
  draw(ctx) {
    const x = this.x, y = this.y;
    ctx.globalAlpha = this.leaving > 0 ? clamp(this.leaving / 1.6, 0, 1) : 1;
    // asinhas de papel
    const fl = Math.sin(this.t * 14) * 6;
    ctx.fillStyle = '#f5f1e6';
    ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.lineTo(x - 16, y + 4 + fl); ctx.lineTo(x - 4, y + 24); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 42, y + 14); ctx.lineTo(x + 58, y + 4 + fl); ctx.lineTo(x + 46, y + 24); ctx.fill();
    // caixa
    ctx.fillStyle = this.flash > 0 ? '#fff' : '#c79a5b';
    ctx.fillRect(x, y + 8, 42, 38);
    ctx.fillStyle = '#a8793e';
    ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.lineTo(x + 10, y - 2); ctx.lineTo(x + 21, y + 8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 21, y + 8); ctx.lineTo(x + 32, y - 2); ctx.lineTo(x + 42, y + 8); ctx.fill();
    // papéis saindo
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 6, y - 6, 10, 14); ctx.fillRect(x + 24, y - 9, 10, 16);
    ctx.fillStyle = '#c62828'; ctx.font = `bold 8px ${FONT}`; ctx.fillText('NEGADO', x + 4, y + 42);
    angryEyes(ctx, x + 21, y + 22, 5, G.player.cx > this.cx ? 1.5 : -1.5);
    // carimbo na mão
    ctx.fillStyle = '#6d4c41'; ctx.fillRect(x + 44, y + 26, 6, 10);
    ctx.fillStyle = '#c62828'; ctx.fillRect(x + 41, y + 35, 12, 5);
    ctx.globalAlpha = 1;
  }
}

/* ---------------- Tormenta (tempestades) ---------------- */
class Tormenta extends Ent {
  constructor() {
    super(300, 60, 150, 60);
    this.boltT = 4; this.waveT = 12; this.warn = 0; this.strike = 0; this.targetX = 0; this.hostile = true;
  }
  update(dt, L) {
    this.t += dt;
    const P = G.player;
    const tx = clamp(P.cx - this.w / 2 + Math.sin(this.t * 0.7) * 220, 0, L.worldW - this.w);
    this.x = approach(this.x, tx, 140 * dt);
    this.y = 58 + Math.sin(this.t * 1.3) * 6;
    // Raio: aviso -> descarga
    if (this.warn > 0) {
      this.warn -= dt;
      if (this.warn <= 0) {
        this.strike = 0.28;
        Sfx.play('thunder');
        L.flash = 0.25;
        if (Math.abs(P.cx - this.targetX) < 30) hurtPlayer(this, 'Raio da Tormenta!');
        for (const m of L.movers) {
          if (!(m instanceof Buoy) || m.dead || Math.abs(m.x + m.w / 2 - this.targetX) >= 40) continue;
          // a bolha-escudo da Jaci protege a boia em que ela está
          if (P.shieldT > 0 && Math.abs(P.cx - (m.x + m.w / 2)) < 50 && Math.abs(P.cy - m.y) < 80) { burst(m.x + 27, m.y, '#b3e5fc', 10, 150); continue; }
          m.hit(L);
        }
      }
    } else {
      this.boltT -= dt;
      if (this.boltT <= 0) {
        this.boltT = rand(3.4, 5);
        const buoys = L.movers.filter(m => m instanceof Buoy && !m.dead && Math.abs(m.x - P.x) < 520);
        this.targetX = buoys.length && Math.random() < 0.4 ? pick(buoys).x + 27 : P.cx;
        this.warn = 1.15;
      }
    }
    this.strike -= dt;
    // Onda gigante
    this.waveT -= dt;
    if (this.waveT <= 0) {
      this.waveT = rand(13, 17);
      const fromLeft = Math.random() < 0.5;
      L.entities.push(new GiantWave(fromLeft ? L.camX - 120 : L.camX + W + 20, fromLeft ? 1 : -1));
    }
  }
  draw(ctx, L) {
    const x = this.x, y = this.y;
    // aviso do raio
    if (this.warn > 0) {
      const a = 0.25 + 0.25 * Math.sin(this.t * 30);
      ctx.fillStyle = `rgba(255,240,120,${a})`;
      ctx.fillRect(this.targetX - 22, y + 50, 44, H - y - 50);
      ctx.fillStyle = '#fff59d'; ctx.font = `bold 20px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('⚠', this.targetX, y + 80); ctx.textAlign = 'left';
    }
    if (this.strike > 0) {
      ctx.strokeStyle = '#fffde7'; ctx.lineWidth = 5; ctx.shadowColor = '#fff59d'; ctx.shadowBlur = 20;
      ctx.beginPath(); let bx = this.targetX, by = y + 50; ctx.moveTo(bx, by);
      while (by < H) { by += rand(20, 40); bx = this.targetX + rand(-16, 16); ctx.lineTo(bx, by); }
      ctx.stroke(); ctx.shadowBlur = 0;
    }
    // nuvem
    ctx.fillStyle = '#4a4f5c';
    for (const [ox, oy, r] of [[25, 35, 25], [55, 22, 32], [95, 25, 30], [125, 38, 24], [75, 42, 26]]) {
      ctx.beginPath(); ctx.arc(x + ox, y + oy + Math.sin(this.t * 2 + ox) * 2, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#5c6272';
    ctx.beginPath(); ctx.arc(x + 55, y + 16, 20, 0, Math.PI * 2); ctx.fill();
    angryEyes(ctx, x + 75, y + 34, 6, G.player.cx > x + 75 ? 2 : -2);
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + 75, y + 52, 8, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  }
}

class GiantWave extends Ent {
  constructor(x, dir) { super(x, 0, 100, 0); this.dir = dir; this.hitDone = false; this.hostile = true; }
  update(dt, L) {
    this.t += dt;
    this.x += this.dir * 330 * dt;
    if ((this.dir > 0 && this.x > L.camX + W + 200) || (this.dir < 0 && this.x < L.camX - 300)) this.dead = true;
    const surf = L.waterY(this.x + 50);
    this.y = surf - 115; this.h = 165;
    const P = G.player;
    if (!this.hitDone && rectsOverlap(P, { x: this.x + 10, y: this.y + 15, w: 80, h: this.h })) {
      this.hitDone = true;
      if (P.shieldT > 0) { Sfx.play('block'); }
      else { hurtPlayer(this, 'Onda gigante!'); P.vx = this.dir * 400; }
    }
  }
  draw(ctx) {
    const x = this.x, y = this.y, d = this.dir;
    const g = ctx.createLinearGradient(0, y, 0, y + 165);
    g.addColorStop(0, 'rgba(220,240,255,0.95)'); g.addColorStop(0.3, 'rgba(70,120,160,0.9)'); g.addColorStop(1, 'rgba(40,70,100,0.7)');
    ctx.fillStyle = g;
    ctx.beginPath();
    const fx = d > 0 ? x + 100 : x;
    ctx.moveTo(d > 0 ? x : x + 100, y + 165);
    ctx.quadraticCurveTo(d > 0 ? x + 20 : x + 80, y + 20, fx - d * 20, y);
    ctx.quadraticCurveTo(fx + d * 15, y + 10, fx, y + 45);
    ctx.quadraticCurveTo(fx - d * 15, y + 30, fx - d * 10, y + 60);
    ctx.lineTo(fx, y + 165);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(fx - d * (i * 12), y + 4 + Math.sin(this.t * 10 + i) * 3, 5, 0, Math.PI * 2); ctx.fill(); }
  }
}

/* ---------------- Dona Cifra (custo alto) ---------------- */
class DonaCifra extends Ent {
  constructor(homeX, y) {
    super(homeX, y, 38, 42);
    this.homeX = homeX; this.baseY = y; this.hp = 3; this.timer = 2; this.touchCd = 0;
    this.shootable = true; this.touchDamage = false; this.hostile = true;
  }
  update(dt, L) {
    this.t += dt; this.flash -= dt; this.touchCd -= dt;
    const P = G.player;
    const near = Math.abs(P.cx - this.homeX) < 650;
    const tx = near ? P.cx - this.w / 2 + Math.sin(this.t * 0.8) * 120 : this.homeX;
    this.x = approach(this.x, clamp(tx, this.homeX - 700, this.homeX + 700), 75 * dt);
    this.y = this.baseY + Math.sin(this.t * 2.2) * 15;
    this.timer -= dt;
    if (near && this.timer <= 0) {
      this.timer = 2.6;
      const dx = P.cx - this.cx, dy = P.cy - this.cy, d = Math.hypot(dx, dy) || 1;
      L.eshots.push(new EShot('coin', this.cx, this.cy, dx / d * 200, dy / d * 200 - 40));
    }
    if (this.touchCd <= 0 && rectsOverlap(P, this) && P.shieldT <= 0) {
      this.touchCd = 1.5;
      const lost = Math.min(G.coins, 5);
      G.coins -= lost;
      Sfx.play('wrong');
      floater(P.cx, P.y, `-${lost} moedas`, '#ffcc80');
    }
  }
  onShot(L, s) {
    this.hp -= (s && s.power) || 1; this.flash = 0.15; Sfx.play('hit');
    if (this.hp <= 0) {
      killEnemy(this, 3, '#ffd54f');
      for (let i = 0; i < 4; i++) addItem(L, 'coin', this.cx - 30 + i * 20, Math.min(this.cy + 40, 300));
      L.respawns.push({ t: 25, make: () => new DonaCifra(this.homeX, this.baseY) });
    }
    return true;
  }
  draw(ctx) {
    const x = this.x, y = this.y;
    // moedas orbitando
    for (let i = 0; i < 3; i++) {
      const a = this.t * 3 + i * 2.1;
      ctx.fillStyle = '#ffc107';
      ctx.beginPath(); ctx.arc(x + 19 + Math.cos(a) * 30, y + 22 + Math.sin(a) * 10, 4, 0, Math.PI * 2); ctx.fill();
    }
    // bolsa
    ctx.fillStyle = this.flash > 0 ? '#fff' : '#7b1fa2';
    roundRect(ctx, x, y + 10, 38, 32, 10); ctx.fill();
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + 19, y + 10, 10, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#ffd54f'; ctx.fillRect(x + 15, y + 8, 8, 6);
    // rosto
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x + 12, y + 24, 5, 0, Math.PI * 2); ctx.arc(x + 26, y + 24, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e6a800'; ctx.font = `bold 8px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('$', x + 12, y + 27); ctx.fillText('$', x + 26, y + 27); ctx.textAlign = 'left';
    ctx.fillStyle = '#e91e63';
    ctx.beginPath(); ctx.ellipse(x + 19, y + 34, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    // cílios
    ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + 7, y + 17); ctx.lineTo(x + 9, y + 19); ctx.moveTo(x + 31, y + 17); ctx.lineTo(x + 29, y + 19); ctx.stroke();
  }
}

/* ---------------- Mancha (lama de óleo) ---------------- */
class Mancha extends Ent {
  constructor(x, y) {
    super(x, y, 40, 30);
    this.home = { x, y }; this.hp = 2; this.timer = rand(1.5, 3);
    this.shootable = true; this.touchDamage = true; this.hostile = true;
  }
  update(dt, L) {
    this.t += dt; this.flash -= dt;
    const P = G.player;
    const d = dist(P.cx, P.cy, this.cx, this.cy);
    let tx = this.home.x + Math.sin(this.t * 0.5) * 80, ty = this.home.y + Math.cos(this.t * 0.7) * 30;
    if (d < 340) { tx = P.cx - this.w / 2; ty = P.cy - this.h / 2; }
    this.x = approach(this.x, tx, 45 * dt);
    this.y = approach(this.y, ty, 45 * dt);
    this.timer -= dt;
    if (d < 420 && this.timer <= 0) {
      this.timer = rand(2.6, 3.4);
      const dx = P.cx - this.cx, dy = P.cy - this.cy, dd = Math.hypot(dx, dy) || 1;
      L.eshots.push(new EShot('oil', this.cx, this.cy, dx / dd * 170, dy / dd * 170));
    }
  }
  onShot(L, s) {
    this.hp -= (s && s.power) || 1; this.flash = 0.15; Sfx.play('hit');
    if (this.hp <= 0) {
      killEnemy(this, 4, '#333');
    }
    return true;
  }
  draw(ctx) {
    const x = this.x, y = this.y;
    ctx.fillStyle = this.flash > 0 ? '#fff' : '#15131a';
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const r = 18 + Math.sin(this.t * 4 + i * 1.7) * 3;
      ctx.lineTo(x + 20 + Math.cos(a) * r * 1.1, y + 15 + Math.sin(a) * r * 0.8);
    }
    ctx.fill();
    // brilho iridescente
    const g = ctx.createLinearGradient(x, y, x + 40, y + 30);
    g.addColorStop(0, 'rgba(120,60,200,0.5)'); g.addColorStop(0.5, 'rgba(40,180,160,0.4)'); g.addColorStop(1, 'rgba(200,180,40,0.4)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x + 14, y + 8, 8, 3, -0.4, 0, Math.PI * 2); ctx.fill();
    angryEyes(ctx, x + 20, y + 15, 4.5, G.player.cx > this.cx ? 1.5 : -1.5);
  }
}

/* ---------------- Fauna marinha (não pode ser atingida!) ---------------- */
const FAUNA_COLORS = { peixe: '#ffb74d', caranguejo: '#e64a19', tubo: '#e53935', anemona: '#ec407a', aguaviva: '#ce93d8', estrela: '#ffca28' };
class Fauna extends Ent {
  constructor(kind, x, y, range) {
    const size = { peixe: [24, 14], caranguejo: [26, 16], tubo: [22, 40], anemona: [30, 24], aguaviva: [26, 30], estrela: [22, 22] }[kind];
    super(x, y, size[0], size[1]);
    this.kind = kind; this.home = { x, y }; this.range = range || 80;
    this.vx = kind === 'peixe' ? rand(40, 70) * (Math.random() < 0.5 ? 1 : -1) : kind === 'caranguejo' ? 30 : 0;
    this.color = FAUNA_COLORS[kind];
    this.hurtT = 0; this.flee = 0;
    this.shootable = true; this.isFauna = true;
  }
  update(dt, L) {
    this.t += dt; this.hurtT -= dt; this.flee -= dt;
    const sp = this.flee > 0 ? 3 : 1;
    if (this.kind === 'peixe' || this.kind === 'caranguejo') {
      this.x += this.vx * sp * dt;
      if (this.x < this.home.x - this.range) this.vx = Math.abs(this.vx);
      if (this.x > this.home.x + this.range) this.vx = -Math.abs(this.vx);
    }
    if (this.kind === 'peixe') {
      const surf = L.waterY(this.cx);
      const want = this.home.y + Math.sin(this.t * 1.5) * 8;
      this.y = Math.max(want, surf + 10);
    }
    if (this.kind === 'aguaviva') this.y = this.home.y + Math.sin(this.t * 0.9) * 40;
  }
  onShot(L) {
    if (this.hurtT > 0) return true;
    this.hurtT = 1.2; this.flee = 2;
    G.selo = Math.max(0, G.selo - 10);
    L.faunaHits++;
    Sfx.play('oops');
    floater(this.cx, this.y - 8, '-½ estrela do Selo', '#ff8a80');
    return true;
  }
  draw(ctx, L) {
    const x = this.x, y = this.y;
    const col = L.def.id === 3 ? mix('#5f5f66', this.color, 0.15 + L.pv * 0.85) : this.color;
    if (this.hurtT > 0 && Math.floor(this.hurtT * 10) % 2) return;
    ctx.fillStyle = col;
    switch (this.kind) {
      case 'peixe': {
        const d = this.vx >= 0 ? 1 : -1;
        ctx.beginPath(); ctx.ellipse(x + 12, y + 7, 11, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + 12 - d * 9, y + 7); ctx.lineTo(x + 12 - d * 17, y + 1 + Math.sin(this.t * 12) * 2); ctx.lineTo(x + 12 - d * 17, y + 13); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 12 + d * 5, y + 5, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + 12 + d * 5.5, y + 5, 1.1, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'caranguejo': {
        ctx.beginPath(); ctx.ellipse(x + 13, y + 10, 11, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 2;
        const l = Math.sin(this.t * 14) * 2;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) { ctx.moveTo(x + 6, y + 11 + i * 2); ctx.lineTo(x - 1, y + 15 + i * 2 + l); ctx.moveTo(x + 20, y + 11 + i * 2); ctx.lineTo(x + 27, y + 15 + i * 2 - l); }
        ctx.stroke();
        ctx.beginPath(); ctx.arc(x + 2, y + 3, 4, 0, Math.PI * 2); ctx.arc(x + 24, y + 3, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + 10, y + 4, 1.5, 0, Math.PI * 2); ctx.arc(x + 16, y + 4, 1.5, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'tubo': {
        for (let i = 0; i < 3; i++) {
          const sway = Math.sin(this.t * 2 + i) * 3;
          ctx.fillStyle = mix('#5f5f66', '#eeeeee', L.pv);
          ctx.fillRect(x + 2 + i * 7, y + 8, 5, this.h - 8);
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(x + 4.5 + i * 7 + sway, y + 6 + i * 3, 5, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case 'anemona': {
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI + (i + 0.5) / 7 * Math.PI;
          const sway = Math.sin(this.t * 2.5 + i) * 0.2;
          ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x + 15, y + 22);
          ctx.lineTo(x + 15 + Math.cos(a + sway) * 15, y + 22 + Math.sin(a + sway) * 20); ctx.stroke();
        }
        ctx.fillStyle = mix('#5f5f66', '#ffeb3b', L.pv);
        ctx.beginPath(); ctx.ellipse(x + 15, y + 22, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'aguaviva': {
        ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.arc(x + 13, y + 10, 12, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) { ctx.moveTo(x + 4 + i * 6, y + 10); ctx.quadraticCurveTo(x + 4 + i * 6 + Math.sin(this.t * 4 + i) * 5, y + 20, x + 4 + i * 6, y + 30); }
        ctx.stroke(); ctx.globalAlpha = 1;
        break;
      }
      case 'estrela': {
        drawStarShape(ctx, x + 11, y + 11, 11, col);
        break;
      }
    }
  }
}
function drawStarShape(ctx, x, y, r, col) {
  ctx.fillStyle = col; ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
}

/* ---------------- Aliados ---------------- */
const NPC_NAMES = { bacanga: 'Prof. Bacanga', ondina: 'Dra. Ondina', boto: 'Seu Boto', raimundo: 'Mestre Raimundo' };
class NPC extends Ent {
  constructor(kind, x, y, lines, opts) {
    super(x, y, kind === 'boto' ? 52 : 30, kind === 'boto' ? 24 : 50);
    this.kind = kind; this.lines = lines || []; this.li = 0;
    this.name = NPC_NAMES[kind];
    opts = opts || {};
    this.checkpoint = !!opts.checkpoint; this.active = !!opts.active;
    this.home = { x, y }; this.range = opts.range || 0; this.dir = 1;
    this.bottom = opts.bottom || 520;
  }
  interactLabel() { return this.lines.length ? 'Falar com ' + this.name : null; }
  onInteract() {
    // Missão 2: o Seu Boto é o Boto da lenda amazônica
    if (this.kind === 'boto' && this.li === 0) {
      say(this, 'Dizem que nas noites de festa eu viro um rapaz elegante de chapéu... É lenda, viu? Mas o chapéu eu guardei!', 5.5);
      grantCard('boto_lenda');
      this.li++;
      Sfx.play('click');
      return;
    }
    say(this, this.lines[(this.kind === 'boto' ? this.li - 1 : this.li) % this.lines.length], 5);
    this.li++;
    Sfx.play('click');
  }
  update(dt, L) {
    this.t += dt;
    if (this.kind === 'boto') {
      const nx = this.home.x + Math.sin(this.t * 0.5) * this.range;
      this.dir = nx >= this.x ? 1 : -1;
      this.x = nx;
      const surf = L.waterY(this.cx);
      this.y = clamp(Math.max(this.home.y, surf + 14) + Math.sin(this.t * 2) * 4, -1000, this.bottom - this.h);
    }
    if (this.checkpoint && !this.active) {
      const P = G.player;
      if (Math.abs(P.cx - this.cx) < 40 && Math.abs(P.cy - this.cy) < 70) {
        for (const e of L.entities) if (e instanceof NPC && e.checkpoint) e.active = false;
        this.active = true;
        L.checkpoint = { x: this.x, y: this.y + this.h - 46 };
        floater(this.cx, this.y - 12, 'Checkpoint salvo!', '#a5d6a7');
        Sfx.play('gate');
      }
    }
  }
  draw(ctx) {
    const x = this.x, y = this.y;
    if (this.kind === 'boto') return this.drawBoto(ctx);
    if (this.checkpoint) {
      ctx.fillStyle = '#ddd'; ctx.fillRect(x - 14, y - 6, 3, 56);
      ctx.fillStyle = this.active ? '#43a047' : '#9e9e9e';
      ctx.beginPath(); ctx.moveTo(x - 11, y - 6); ctx.lineTo(x + 8, y + 1 + Math.sin(this.t * 4) * 2); ctx.lineTo(x - 11, y + 8); ctx.fill();
    }
    const skin = { bacanga: '#d9a066', ondina: '#8d5524', raimundo: '#c68642' }[this.kind];
    // pernas
    ctx.fillStyle = '#37474f'; ctx.fillRect(x + 8, y + 36, 6, 14); ctx.fillRect(x + 16, y + 36, 6, 14);
    // corpo
    const body = { bacanga: '#fafafa', ondina: '#ff7043', raimundo: '#1976d2' }[this.kind];
    ctx.fillStyle = body; roundRect(ctx, x + 4, y + 16, 22, 24, 5); ctx.fill();
    if (this.kind === 'raimundo') { ctx.fillStyle = '#fff'; for (let i = 0; i < 3; i++) ctx.fillRect(x + 4, y + 20 + i * 7, 22, 2); }
    if (this.kind === 'ondina') { ctx.fillStyle = '#ffeb3b'; ctx.fillRect(x + 4, y + 26, 22, 3); }
    if (this.kind === 'bacanga') { ctx.strokeStyle = '#bbb'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 15, y + 16); ctx.lineTo(x + 15, y + 40); ctx.stroke(); ctx.fillStyle = '#8d6e63'; ctx.fillRect(x + 22, y + 24, 9, 12); }
    // cabeça
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(x + 15, y + 9, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + 12, y + 9, 1.3, 0, Math.PI * 2); ctx.arc(x + 18, y + 9, 1.3, 0, Math.PI * 2); ctx.fill();
    if (this.kind === 'bacanga') {
      ctx.fillStyle = '#e0e0e0';
      ctx.beginPath(); ctx.arc(x + 6, y + 4, 5, 0, Math.PI * 2); ctx.arc(x + 24, y + 4, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#333'; ctx.lineWidth = 1.2; ctx.strokeRect(x + 9.5, y + 7, 5, 4); ctx.strokeRect(x + 15.5, y + 7, 5, 4);
    } else if (this.kind === 'ondina') {
      ctx.fillStyle = '#fdd835'; ctx.beginPath(); ctx.arc(x + 15, y + 5, 10, Math.PI, 0); ctx.fill(); ctx.fillRect(x + 3, y + 4, 24, 3);
      ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 27, y + 22); ctx.lineTo(x + 33, y + 34); ctx.stroke();
    } else if (this.kind === 'raimundo') {
      ctx.fillStyle = '#eeeeee'; ctx.beginPath(); ctx.arc(x + 15, y + 15, 6, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#d7b56d'; ctx.beginPath(); ctx.ellipse(x + 15, y + 2, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 15, y + 1, 8, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 26, y + 30); ctx.lineTo(x + 44, y - 10); ctx.stroke();
      ctx.strokeStyle = '#ccc'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 44, y - 10); ctx.lineTo(x + 46, y + 20); ctx.stroke();
    }
  }
  drawBoto(ctx) {
    const x = this.x, y = this.y, d = this.dir;
    ctx.save(); ctx.translate(x + 26, y + 12); ctx.scale(d, 1);
    ctx.fillStyle = '#f48fb1';
    ctx.beginPath(); ctx.ellipse(0, 0, 24, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(26, 2, 9, 3, 0.1, 0, Math.PI * 2); ctx.fill();         // bico
    ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-32, -8 + Math.sin(this.t * 6) * 3); ctx.lineTo(-30, 8); ctx.fill(); // cauda
    ctx.beginPath(); ctx.moveTo(-2, -8); ctx.lineTo(4, -15); ctx.lineTo(8, -8); ctx.fill(); // nadadeira
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(14, -2, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c2185b'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(14, 3, 4, 0.2, Math.PI * 0.7); ctx.stroke();
    // chapéu branco da lenda do Boto
    ctx.fillStyle = '#fafafa';
    ctx.beginPath(); ctx.ellipse(6, -9, 11, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(0, -17, 12, 8);
    ctx.fillStyle = '#e91e63'; ctx.fillRect(0, -11, 12, 2);
    ctx.restore();
  }
}

/* ---------------- Projéteis inimigos ---------------- */
class EShot {
  constructor(kind, x, y, vx, vy) {
    this.kind = kind; this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.r = { rust: 6, paper: 9, stamp: 14, coin: 7, oil: 9 }[kind];
    this.grav = { rust: 700, paper: 0, stamp: 900, coin: 0, oil: 0 }[kind];
    this.life = kind === 'stamp' ? 5 : 4;
    this.t = 0; this.dead = false; this.bounces = 0;
    this.warn = kind === 'stamp' ? 0.7 : 0;
    this.drain = 3; this.harm = kind !== 'paper' && kind !== 'coin';
  }
  update(dt, L) {
    this.t += dt;
    if (this.warn > 0) { this.warn -= dt; return; }
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    this.vy += this.grav * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt + (this.kind === 'paper' ? Math.sin(this.t * 8) * 1.2 : 0);
    // colisão com o cenário
    let hitSolid = false;
    for (const s of L.solids) if (pointInRect(this.x, this.y + this.r * 0.5, s)) { hitSolid = true; break; }
    if (!hitSolid && this.vy > 0) for (const p of L.oneways) if (this.x > p.x && this.x < p.x + p.w && this.y > p.y && this.y < p.y + 14 && this.kind !== 'paper') { hitSolid = true; break; }
    if (hitSolid) return this.land(L);
    // equipamentos (comportas, turbinas) enferrujam
    if (this.kind === 'rust') {
      for (const e of L.entities) {
        if (e.equipment && !e.rusty && e.canRust && e.canRust(L) && pointInRect(this.x, this.y, e.equipRect())) {
          this.dead = true;
          if (G.upgrades.anticorrosao) { floater(this.x, this.y - 10, 'Anticorrosão!', '#80deea'); }
          else { e.rusty = true; floater(this.x, this.y - 14, 'Enferrujou! Limpe com Agir', '#ffab91'); Sfx.play('wrong'); }
          return;
        }
      }
    }
    // Jaci
    const P = G.player;
    if (this.x > P.x - this.r && this.x < P.x + P.w + this.r && this.y > P.y - this.r && this.y < P.y + P.h + this.r) {
      this.dead = true;
      if (P.shieldT > 0) { Sfx.play('block'); burst(this.x, this.y, '#b3e5fc', 8, 150); return; }
      if (this.kind === 'paper') {
        P.slowT = 3; Sfx.play('wrong');
        floater(P.cx, P.y - 6, 'Papelada: mais lento!', '#e0e0e0');
      } else if (this.kind === 'coin') {
        const lost = Math.min(G.coins, this.drain);
        G.coins -= lost; Sfx.play('wrong');
        floater(P.cx, P.y, `-${lost} moedas`, '#ffcc80');
        if (L.def.id === 4) hurtPlayer(this, 'Chuva de dinheiro sujo!');
      } else hurtPlayer(this);
    }
  }
  land(L) {
    if (this.kind === 'coin' && this.grav > 0 && this.bounces < 2) { this.bounces++; this.vy = -Math.abs(this.vy) * 0.6; this.y -= 4; return; }
    this.dead = true;
    if (this.kind === 'oil' && L.def.id === 4) L.slowZones.push({ x: this.x - 30, y: this.y - 14, w: 60, h: 16, t: 4.5 });
    if (this.kind === 'stamp') { Sfx.play('hit'); L.shake = 0.15; }
    burst(this.x, this.y, { rust: '#b5541f', paper: '#fff', stamp: '#c62828', coin: '#ffc107', oil: '#222' }[this.kind], 6, 120);
  }
  draw(ctx, L) {
    const x = this.x, y = this.y;
    if (this.kind === 'stamp' && this.warn > 0) {
      // sombra de aviso
      let gy = H;
      for (const s of L.solids.concat(L.oneways)) if (x > s.x && x < s.x + s.w && s.y > 60 && s.y < gy) gy = s.y;
      ctx.fillStyle = `rgba(198,40,40,${0.3 + 0.3 * Math.sin(this.t * 25)})`;
      ctx.beginPath(); ctx.ellipse(x, gy - 2, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
      return;
    }
    switch (this.kind) {
      case 'rust': ctx.fillStyle = '#b5541f'; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#e07b39'; ctx.beginPath(); ctx.arc(x - 2, y - 2, 2, 0, Math.PI * 2); ctx.fill(); break;
      case 'paper':
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(this.t * 6) * 0.5);
        ctx.fillStyle = '#fff'; ctx.fillRect(-9, -11, 18, 22); ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 1;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-6, -6 + i * 5); ctx.lineTo(6, -6 + i * 5); ctx.stroke(); }
        ctx.restore(); break;
      case 'stamp':
        ctx.fillStyle = '#6d4c41'; ctx.fillRect(x - 6, y - 22, 12, 14);
        ctx.fillStyle = '#c62828'; ctx.fillRect(x - 14, y - 8, 28, 10);
        ctx.fillStyle = '#fff'; ctx.font = `bold 7px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('NEGADO', x, y); ctx.textAlign = 'left';
        break;
      case 'coin': ctx.fillStyle = '#ffc107'; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#7a4f00'; ctx.font = `bold 9px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('$', x, y + 3); ctx.textAlign = 'left'; break;
      case 'oil': ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(140,90,220,0.6)'; ctx.beginPath(); ctx.arc(x - 3, y - 3, 3, 0, Math.PI * 2); ctx.fill(); break;
    }
  }
}

/* =========================================================
   CHEFÃO: Barão Carbono — 3 braços de poder
   O dano vem de respostas certas (acertar a bolha certa com o jato)
   ========================================================= */
class AnswerBubble extends Ent {
  constructor(boss, idx, x, y) { super(x - 28, y - 28, 56, 56); this.boss = boss; this.idx = idx; this.shootable = true; this.bx = x; this.by = y; this.t = 0; }
  update(dt) {
    this.t += dt;
    this.y = this.by - 28 + Math.sin(this.t * 2 + this.idx) * 6;
  }
  // Só o jato d'água responde (encostar não conta, para evitar respostas sem querer)
  onShot() { if (this.t > 0.4) this.boss.answer(this.idx); return true; }
  draw(ctx) {
    const x = this.cx, y = this.cy;
    const g = ctx.createRadialGradient(x - 8, y - 10, 4, x, y, 28);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(79,195,247,0.75)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 28, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e1f5fe'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#01579b'; ctx.font = `bold 28px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('ABC'[this.idx], x, y + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
}

class Barao extends Ent {
  constructor() {
    super(420, 70, 120, 180);
    this.arms = [
      { name: 'Burocracia', tipo: 'maremotriz', hp: 1, used: [] },   // 1 resposta certa derruba cada braço
      { name: 'Dinheiro', tipo: 'ondamotriz', hp: 1, used: [] },
      { name: 'Óleo', tipo: 'geotermia', hp: 1, used: [] }
    ];
    this.armIdx = 0; this.phase = 'intro'; this.timer = 3; this.atkT = 1; this.rage = 0;
    this.q = null; this.bubbles = []; this.msg = ''; this.msgOk = false; this.hitFlash = 0; this.dyingT = 0;
    this.touchDamage = true; this.hostile = false;
  }
  hitbox() { return { x: 430, y: 90, w: 100, h: 150 }; }
  get alive() { return this.arms.filter(a => a.hp > 0); }

  update(dt, L) {
    this.t += dt; this.hitFlash -= dt; this.timer -= dt;
    const P = G.player;
    const totalHp = this.arms.reduce((s, a) => s + a.hp, 0);
    if (this.phase !== 'dead') L.energy = Math.min(99, (3 - totalHp) / 3 * 100);

    if (this.phase === 'intro') {
      if (this.timer <= 0) { this.startAttack(L); say(this, 'Energia limpa? Só por cima da minha fuligem!', 3); }
    } else if (this.phase === 'attack') {
      this.atkT -= dt;
      if (this.atkT <= 0) this.attack(L);
      if (this.timer <= 0) this.startQuestion(L);
    } else if (this.phase === 'feedback') {
      if (this.timer <= 0) {
        if (this.alive.length === 0) {
          this.phase = 'dying'; this.timer = 3; Sfx.play('boss');
          say(this, 'Nããão! Meu império de fuligem!', 3);
          L.entities.forEach(e => { if (e !== this && e.hostile) e.dead = true; });
        } else this.startAttack(L);
      }
    } else if (this.phase === 'dying') {
      L.shake = 0.2;
      if (Math.random() < 0.4) burst(rand(420, 540), rand(80, 250), pick(['#555', '#777', '#ffb74d']), 3, 150);
      if (this.timer <= 0) { this.phase = 'dead'; L.energy = 100; this.dead = true; }
    }
    // dano por contato com o corpo do Barão
    if (this.phase !== 'dying' && rectsOverlap(P, this.hitbox())) hurtPlayer(this, 'Encostei na fuligem!');
  }

  startAttack(L) {
    this.phase = 'attack';
    this.timer = 7;
    this.atkT = 0.6;
    const alive = this.alive;
    if (!alive.includes(this.arms[this.armIdx])) this.armIdx = this.arms.indexOf(alive[0]);  }

  attack(L) {
    const P = G.player, arm = this.arms[this.armIdx];
    const speed = 1 + this.rage * 0.15;
    if (arm.name === 'Burocracia') {
      L.eshots.push(new EShot('stamp', clamp(P.cx + rand(-110, 110), 30, W - 30), -30, 0, 0));
      if (Math.random() < 0.35) L.eshots.push(new EShot('paper', 400, 160, P.cx > 400 ? 170 : -170, 30));
      this.atkT = 0.85 / speed;
    } else if (arm.name === 'Dinheiro') {
      const sx = 560, sy = 170;
      const tt = 1.1;
      const s = new EShot('coin', sx, sy, (P.cx - sx) / tt, -150);
      s.grav = 520; s.drain = 2;
      L.eshots.push(s);
      this.atkT = 0.8 / speed;
    } else {
      const sx = 375, sy = 70, tx = clamp(P.cx + rand(-60, 60), 40, W - 40), tt = 1.2;
      const s = new EShot('oil', sx, sy, (tx - sx) / tt, -260);
      s.grav = 520; s.harm = true;
      L.eshots.push(s);
      this.atkT = 1.0 / speed;
    }
  }

  startQuestion(L) {
    this.phase = 'question';
    const arm = this.arms[this.armIdx];
    const bank = BOSS_Q[arm.tipo];
    let avail = bank.map((_, i) => i).filter(i => !arm.used.includes(i));
    if (!avail.length) { arm.used = []; avail = bank.map((_, i) => i); }
    const qi = pick(avail);
    arm.used.push(qi);
    this.q = bank[qi];
    const pos = [[220, 332], [480, 240], [740, 332]];   // na altura do jato de quem está na plataforma
    this.bubbles = pos.map((p, i) => new AnswerBubble(this, i, p[0], p[1]));
    this.bubbles.forEach(b => L.entities.push(b));  }

  answer(idx) {
    if (this.phase !== 'question') return;
    const L = G.L, arm = this.arms[this.armIdx];
    this.bubbles.forEach(b => { b.dead = true; burst(b.cx, b.cy, '#b3e5fc', 10, 160); });
    this.bubbles = [];
    this.phase = 'feedback';
    if (idx === this.q.c) {
      arm.hp--; this.hitFlash = 0.6; Sfx.play('correct'); Sfx.play('boss'); L.shake = 0.3;
      this.msgOk = true;
      if (arm.hp <= 0) {
        this.msg = `Acertou! O braço da ${arm.name} caiu — parte de São Luís acendeu!`;
        L.cityLit++;
        burst(this.armPos(this.arms.indexOf(arm)).x, this.armPos(this.arms.indexOf(arm)).y, '#ffb74d', 30, 260);
        const cardIds = ['fossil', 'meta'];
        if (L.cityLit <= 2) addItem(L, 'card', [300, 660][L.cityLit - 1], 440, { cardId: cardIds[L.cityLit - 1] });
        if (L.cityLit === 1) addItem(L, 'lua', 480, 248); // Bênção de Jaci aparece na plataforma do meio        // passa para o próximo braço vivo
        const alive = this.alive;
        if (alive.length) this.armIdx = this.arms.indexOf(alive[0]);
      } else {
        this.msg = 'Acertou! ' + this.q.e;
      }
      this.timer = 3.5;
    } else {
      this.rage++;
      Sfx.play('wrong');
      this.msgOk = false;
      this.msg = 'Errou! ' + this.q.e;
      this.timer = 4.5;
    }
  }

  armPos(i) { return [{ x: 395, y: 150 }, { x: 565, y: 150 }, { x: 375, y: 80 }][i]; }

  draw(ctx, L) {
    if (this.phase === 'dead') return;
    const t = this.t;
    let sx = 0, sy = 0;
    if (this.phase === 'dying') { sx = rand(-3, 3); sy = (3 - this.timer) * 30; }
    ctx.save(); ctx.translate(sx, sy);
    if (this.phase === 'dying') ctx.globalAlpha = clamp(this.timer / 3, 0, 1);
    // capa de fumaça
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = `rgba(60,60,60,${0.35 + 0.1 * Math.sin(t * 2 + i)})`;
      ctx.beginPath(); ctx.arc(420 + i * 15, 230 + Math.sin(t * 3 + i) * 6, 26 + Math.sin(t * 2 + i * 2) * 4, 0, Math.PI * 2); ctx.fill();
    }
    const flash = this.hitFlash > 0 && Math.floor(this.hitFlash * 12) % 2 === 0;
    // braços
    this.arms.forEach((a, i) => {
      const p = this.armPos(i);
      const active = this.arms[this.armIdx] === a && this.phase === 'attack';
      if (a.hp <= 0) {
        ctx.fillStyle = 'rgba(90,90,90,0.6)';
        ctx.beginPath(); ctx.arc(p.x, p.y + Math.sin(t * 3) * 4, 10, 0, Math.PI * 2); ctx.fill();
        return;
      }
      ctx.strokeStyle = flash ? '#fff' : '#263238'; ctx.lineWidth = 14; ctx.lineCap = 'round';
      const sh = i === 2 ? { x: 450, y: 122 } : { x: i === 0 ? 445 : 515, y: 130 };
      const wav = Math.sin(t * (active ? 8 : 2) + i) * (active ? 10 : 4);
      ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(p.x, p.y + wav); ctx.stroke();
      if (i === 0) { // carimbo
        ctx.fillStyle = '#6d4c41'; ctx.fillRect(p.x - 8, p.y + wav - 10, 16, 18);
        ctx.fillStyle = '#c62828'; ctx.fillRect(p.x - 16, p.y + wav + 6, 32, 10);
      } else if (i === 1) { // saco de dinheiro
        ctx.fillStyle = '#8d6e63'; ctx.beginPath(); ctx.arc(p.x, p.y + wav + 6, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd54f'; ctx.font = `bold 16px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('$', p.x, p.y + wav + 12); ctx.textAlign = 'left';
      } else { // barril de óleo pingando
        ctx.fillStyle = '#6d4c41'; ctx.fillRect(p.x - 14, p.y + wav - 26, 28, 30);
        ctx.strokeStyle = '#a1887f'; ctx.lineWidth = 2; ctx.strokeRect(p.x - 14, p.y + wav - 26, 28, 30);
        ctx.fillStyle = '#ffb300'; ctx.fillRect(p.x - 14, p.y + wav - 16, 28, 4);
        ctx.fillStyle = '#111'; ctx.font = `bold 8px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('ÓLEO', p.x, p.y + wav - 2); ctx.textAlign = 'left';
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(p.x + 10, p.y + wav + 8 + (t * 40) % 20, 3, 0, Math.PI * 2); ctx.fill();
      }
      // vida do braço
      for (let k = 0; k < 1; k++) {
        ctx.fillStyle = k < a.hp ? '#ff5252' : 'rgba(255,255,255,0.25)';
        ctx.fillRect(p.x - 12 + k * 13, i === 2 ? p.y + 16 : p.y - 40, 11, 5);
      }
    });
    // corpo de terno
    ctx.fillStyle = flash ? '#fff' : '#263238';
    roundRect(ctx, 438, 118, 84, 110, 14); ctx.fill();
    ctx.fillStyle = '#eceff1'; ctx.beginPath(); ctx.moveTo(468, 120); ctx.lineTo(480, 160); ctx.lineTo(492, 120); ctx.fill();
    ctx.fillStyle = '#c62828'; ctx.beginPath(); ctx.moveTo(476, 124); ctx.lineTo(484, 124); ctx.lineTo(487, 165); ctx.lineTo(480, 175); ctx.lineTo(473, 165); ctx.fill();
    // fuligem
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(455, 190, 12, 0, Math.PI * 2); ctx.arc(505, 170, 9, 0, Math.PI * 2); ctx.fill();
    // cabeça
    ctx.fillStyle = flash ? '#fff' : '#8d8d8d';
    ctx.beginPath(); ctx.arc(480, 95, 28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#212121'; ctx.fillRect(458, 52, 44, 30); ctx.fillRect(448, 78, 64, 6); // cartola
    ctx.fillStyle = '#c62828'; ctx.fillRect(458, 72, 44, 5);
    ctx.fillStyle = '#212121'; // bigodão
    ctx.beginPath(); ctx.ellipse(468, 108, 12, 5, 0.3, 0, Math.PI * 2); ctx.ellipse(492, 108, 12, 5, -0.3, 0, Math.PI * 2); ctx.fill();
    angryEyes(ctx, 480, 93, 6, clamp((G.player.cx - 480) / 100, -2, 2));
    // pernas
    ctx.fillStyle = '#1c2429'; ctx.fillRect(452, 226, 18, 26); ctx.fillRect(490, 226, 18, 26);
    ctx.restore();
  }

  // Painel de perguntas (coordenadas de tela)
  drawPanel(ctx) {
    if (this.phase !== 'question' && this.phase !== 'feedback') return;
    const arm = this.arms[this.armIdx];
    ctx.save();
    roundRect(ctx, 30, 84, 900, this.phase === 'question' ? 128 : 78, 14);
    ctx.fillStyle = 'rgba(255,253,240,0.96)'; ctx.fill();
    ctx.strokeStyle = this.phase === 'feedback' ? (this.msgOk ? '#43a047' : '#e53935') : '#0288d1'; ctx.lineWidth = 3; ctx.stroke();
    ctx.textBaseline = 'alphabetic';
    if (this.phase === 'question') {
      ctx.fillStyle = '#01579b'; ctx.font = `bold 13px ${FONT}`;
      ctx.fillText(`BRAÇO DA ${arm.name.toUpperCase()} · pergunta de ${arm.tipo} — acerte a bolha certa com o jato!`, 48, 104);
      ctx.fillStyle = '#111'; ctx.font = `bold 18px ${FONT}`;
      ctx.fillText(this.q.q, 48, 130);
      ctx.font = `16px ${FONT}`;
      this.q.o.forEach((o, i) => ctx.fillText(`${'ABC'[i]}) ${o}`, 48 + (i % 2) * 440, 156 + Math.floor(i / 2) * 24));
    } else {
      ctx.fillStyle = this.msgOk ? '#2e7d32' : '#c62828'; ctx.font = `bold 16px ${FONT}`;
      const lines = wrapText(ctx, this.msg, 860);
      lines.slice(0, 3).forEach((ln, i) => ctx.fillText(ln, 48, 110 + i * 22));
    }
    ctx.restore();
  }
}
