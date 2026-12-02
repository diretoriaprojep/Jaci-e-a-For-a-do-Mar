'use strict';
/* =========================================================
   player.js — Jaci: física, nado, jato d'água, bolha-escudo
   ========================================================= */

const JACI_OUCH = ['Ai! Minha capa!', 'Isso foi... estratégia. Juro.', 'Amassou meu topete!', 'Ui! Ninguém viu isso, né?'];
const JACI_PICKUP = ['Brilhou, meu bem!', 'Energia limpa e cabelo impecável.', 'Mais um pro currículo de herói!', 'Olha esse brilho... e o cristal também.'];
const JACI_WIN = ['São Luís, pode acender!', 'Nem molhei o cabelo. Mentira, molhei.', 'Força do mar: 1, Barão: 0!'];
const JACI_OOPS = ['Ops! Desculpa, amiguinho!', 'Foi mal, peixe! Jato errado!', 'Ai não, a fauna não!'];

class Player {
  constructor(x, y) {
    this.x = x; this.y = y; this.w = 26; this.h = 46;
    this.vx = 0; this.vy = 0; this.facing = 1;
    this.onGround = false; this.ground = null; this.coyote = 0; this.jumpBuf = 0; this.dropT = 0;
    this.inWater = false;
    this.shieldT = 0; this.shieldCd = 0; this.shootCd = 0; this.shootAnim = 0;
    this.invul = 0; this.slowT = 0; this.boostT = 0;
    this.blessT = 0; // Bênção de Jaci (power-up temporário da Lua)
    this.anim = 0; this.frozen = false; this.victory = false;
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  update(dt, L) {
    // Temporizadores
    this.shieldT = Math.max(0, this.shieldT - dt);
    this.shieldCd = Math.max(0, this.shieldCd - dt);
    this.shootCd = Math.max(0, this.shootCd - dt);
    this.shootAnim = Math.max(0, this.shootAnim - dt);
    this.invul = Math.max(0, this.invul - dt);
    this.slowT = Math.max(0, this.slowT - dt);
    this.boostT = Math.max(0, this.boostT - dt);
    this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    this.dropT = Math.max(0, this.dropT - dt);
    this.blessT = Math.max(0, this.blessT - dt);
    this.anim += dt;

    // Plataforma móvel carrega Jaci (barcos, boias)
    if (this.ground && this.ground.dy !== undefined) {
      this.x += this.ground.dx || 0;
      this.y += this.ground.dy || 0;
    }

    const surf = L.waterY(this.cx);
    const wasWater = this.inWater;
    this.inWater = this.cy > surf;
    if (this.inWater !== wasWater && Math.abs(this.vy) > 150) splash(this.cx, surf);

    // Correntes (pressão no abismo)
    let cfx = 0, cfy = 0;
    for (const c of L.currents) if (pointInRect(this.cx, this.cy, c)) { cfx += c.fx; cfy += c.fy; }

    // Movimento horizontal
    const ctrl = !this.frozen;
    let dir = 0;
    if (ctrl) { if (Input.down('left')) dir -= 1; if (Input.down('right')) dir += 1; }
    if (dir) this.facing = dir;
    let maxSp = 235;
    if (this.inWater) maxSp *= 0.82;
    if (this.slowT > 0) maxSp *= 0.5;
    if (this.boostT > 0) maxSp *= 1.6;
    if (this.blessT > 0) maxSp *= 1.25;
    const acc = (this.onGround ? 2400 : 1500) * dt;
    this.vx = approach(this.vx, dir * maxSp, acc);

    if (ctrl && Input.hit('jump')) this.jumpBuf = 0.13;
    if (ctrl && Input.hit('down') && this.onGround && this.ground && this.ground.oneway) this.dropT = 0.25;

    if (this.inWater) {
      // Nado: afunda devagar, "pular" segurado sobe, "pular" apertado = impulso de corrente
      const depth = this.cy - surf;
      this.vy += 260 * dt;
      if (ctrl && Input.down('jump')) this.vy -= 820 * dt;
      if (ctrl && Input.down('down')) this.vy += 520 * dt;
      if (this.vy > -380) this.vy *= Math.pow(0.18, dt);
      if (this.jumpBuf > 0) {
        this.jumpBuf = 0;
        if (depth < 36 && surf > -500) {         // perto da superfície: salto para fora d'água
          this.vy = -640; Sfx.play('jump');
        } else {                                  // impulso de corrente
          this.vy = Math.min(this.vy, -330);
          this.boostT = 0.35;
          Sfx.play('swim');
          for (let i = 0; i < 5; i++) G.L.particles.push({ x: this.cx, y: this.y + this.h, vx: rand(-40, 40), vy: rand(20, 80), life: 0.6, max: 0.6, color: 'rgba(200,240,255,0.8)', size: rand(2, 4), grav: -120, bubble: true });
        }
      }
      this.vy = clamp(this.vy, -700, 240);
      this.coyote = 0;
    } else {
      this.vy += 1500 * dt;
      if (this.onGround) this.coyote = 0.1; else this.coyote -= dt;
      if (this.jumpBuf > 0 && this.coyote > 0) {
        this.vy = -580; this.coyote = 0; this.jumpBuf = 0;
        this.onGround = false; this.ground = null;
        Sfx.play('jump');
      }
      if (!Input.down('jump') && this.vy < -250) this.vy += 1600 * dt; // pulo variável
      this.vy = Math.min(this.vy, 900);
    }

    // Ataque: jato d'água
    if (ctrl && Input.hit('attack') && this.shootCd <= 0) {
      this.shootCd = 0.28; this.shootAnim = 0.15;
      const blessed = this.blessT > 0;
      L.shots.push({ x: this.cx + this.facing * 16, y: this.y + 20, vx: this.facing * 620 + this.vx * 0.3, life: blessed ? 0.75 : 0.55, power: blessed ? 2 : 1, dead: false });
      Sfx.play('shoot');
    }
    // Defesa: bolha-escudo
    if (ctrl && Input.hit('shield') && this.shieldCd <= 0) {
      const up = G.upgrades.escudo;
      this.shieldT = up ? 1.5 : 0.9;
      this.shieldCd = up ? 1.5 : 2.4;
      Sfx.play('shield');
    }

    // Lentidão por poças de óleo
    for (const z of L.slowZones) if (rectsOverlap(this, z)) this.slowT = Math.max(this.slowT, 0.4);

    // Movimento com colisão (2 subpassos para não atravessar plataformas)
    this.onGround = false; this.ground = null;
    const steps = 2;
    for (let i = 0; i < steps; i++) this.move(L, (this.vx + cfx) * dt / steps, (this.vy + cfy) * dt / steps);
  }

  move(L, dx, dy) {
    // Eixo X
    this.x += dx;
    for (const s of L.solids) {
      if (!rectsOverlap(this, s)) continue;
      if (dx > 0) { this.x = s.x - this.w; this.vx = 0; }
      else if (dx < 0) { this.x = s.x + s.w; this.vx = 0; }
      // dx == 0: deixa o eixo Y resolver (evita "teleportar" de lado ao encostar no chão)
    }
    this.x = clamp(this.x, 0, L.worldW - this.w);

    // Eixo Y
    const prevBottom = this.y + this.h;
    this.y += dy;
    for (const s of L.solids) {
      if (!rectsOverlap(this, s)) continue;
      if (dy > 0) { this.y = s.y - this.h; this.vy = 0; this.onGround = true; this.ground = s; }
      else if (dy < 0) { this.y = s.y + s.h; this.vy = Math.max(this.vy, 0); }
    }
    if (dy >= 0 && this.dropT <= 0) {
      const land = p => {
        if (this.x + this.w > p.x + 3 && this.x < p.x + p.w - 3 && prevBottom <= p.y + 6 && this.y + this.h >= p.y) {
          this.y = p.y - this.h; this.vy = 0; this.onGround = true; this.ground = p;
        }
      };
      for (const p of L.oneways) land(p);
      for (const p of L.movers) if (!p.dead) land(p);
    }
  }

  draw(ctx) {
    const blink = this.invul > 0 && Math.floor(this.invul * 12) % 2 === 0;
    const x = Math.round(this.x), y = Math.round(this.y);
    // Aura prateada da Bênção de Jaci
    if (this.blessT > 0) {
      const a = 0.35 + 0.15 * Math.sin(this.anim * 8);
      const g = ctx.createRadialGradient(this.cx, this.cy, 5, this.cx, this.cy, 42);
      g.addColorStop(0, `rgba(255,250,210,${a})`); g.addColorStop(1, 'rgba(255,250,210,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(this.cx, this.cy, 42, 0, Math.PI * 2); ctx.fill();
    }
    if (!blink) {
      const moving = Math.abs(this.vx) > 20;
      const swim = this.inWater && !this.onGround;
      const leg = moving && this.onGround ? Math.sin(this.anim * 14) * 5 : (swim ? Math.sin(this.anim * 8) * 4 : 0);
      const wave = Math.sin(this.anim * 9) * 4;
      const speed = Math.abs(this.vx);
      ctx.save();
      ctx.translate(x + this.w / 2, y);
      ctx.scale(this.facing, 1); // desenhado olhando para a direita

      // Capa azul-turquesa
      ctx.fillStyle = '#16c4bd';
      ctx.beginPath();
      ctx.moveTo(-5, 16);
      ctx.quadraticCurveTo(-18 - speed * 0.03, 28 + wave, -15 - speed * 0.05, 45 + wave * 0.5);
      ctx.lineTo(-1, 40);
      ctx.lineTo(4, 16);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0e9c97';
      ctx.fillRect(-6, 15, 11, 3);

      // Pernas e botas
      ctx.fillStyle = '#0d2b52';
      ctx.fillRect(-7 + leg * 0.5, 34, 6, 11);
      ctx.fillRect(1 - leg * 0.5, 34, 6, 11);
      ctx.fillStyle = '#16c4bd';
      ctx.fillRect(-8 + leg * 0.5, 42, 8, 4);
      ctx.fillRect(0 - leg * 0.5, 42, 8, 4);

      // Corpo
      ctx.fillStyle = '#1e6fd9';
      roundRect(ctx, -9, 16, 18, 20, 5); ctx.fill();
      ctx.fillStyle = '#f5c542';
      ctx.fillRect(-9, 31, 18, 3);
      // Lua crescente no peito
      ctx.fillStyle = '#fff6c9';
      ctx.beginPath(); ctx.arc(1, 23.5, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e6fd9';
      ctx.beginPath(); ctx.arc(3.6, 22, 4.2, 0, Math.PI * 2); ctx.fill();

      // Braço
      ctx.strokeStyle = '#b97a4b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(2, 19);
      if (this.victory) ctx.lineTo(9, 2);
      else if (this.shootAnim > 0) ctx.lineTo(16, 20);
      else if (swim) ctx.lineTo(12, 14 + Math.sin(this.anim * 8) * 5);
      else ctx.lineTo(5 + leg * 0.3, 30);
      ctx.stroke();
      if (this.shootAnim > 0) { ctx.fillStyle = '#7fe7ff'; ctx.beginPath(); ctx.arc(18, 20, 3, 0, Math.PI * 2); ctx.fill(); }

      // Cabeça
      ctx.fillStyle = '#b97a4b';
      ctx.beginPath(); ctx.arc(1, 9, 8.5, 0, Math.PI * 2); ctx.fill();
      // Cabelo em ondas (com topete vaidoso)
      ctx.fillStyle = '#0b4f6c';
      ctx.beginPath(); ctx.arc(-5, 3, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(1, 0, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(7, 1, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-8, 8, 3.8, 0, Math.PI * 2); ctx.fill();
      const tw = Math.sin(this.anim * 5) * 1.5;
      ctx.beginPath(); ctx.arc(10, -3 + tw, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3fd8e6'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-8, 1); ctx.quadraticCurveTo(-4, -4, 0, 0); ctx.quadraticCurveTo(4, -5, 8, -1); ctx.stroke();
      // Rosto
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(5, 9, 2.4, 2.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#10202e';
      ctx.beginPath(); ctx.arc(6, 9.5, 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#10202e'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(3, 5.5); ctx.lineTo(7.5, 4.8); ctx.stroke(); // sobrancelha confiante
      ctx.beginPath(); ctx.arc(4, 12.5, 2.5, 0.1, Math.PI * 0.8); ctx.stroke(); // sorriso
      ctx.restore();
    }

    // Bolha-escudo
    if (this.shieldT > 0) {
      const cx = this.cx, cy = this.cy, r = 36 + Math.sin(this.anim * 20) * 1.5;
      const g = ctx.createRadialGradient(cx - 10, cy - 12, 3, cx, cy, r);
      g.addColorStop(0, 'rgba(255,255,255,0.55)');
      g.addColorStop(0.6, 'rgba(120,230,255,0.15)');
      g.addColorStop(1, 'rgba(80,200,255,0.5)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(210,250,255,0.9)'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
}

/* =========================================================
   Missão 4 — Mirim, a filhote de tartaruga marinha resgatada.
   Segue a Jaci até o final do jogo e pega moedas por perto.
   ========================================================= */
class Companion {
  constructor(x, y) {
    this.x = x; this.y = y; this.w = 26; this.h = 16;
    this.t = 0; this.dir = 1; this.trail = []; this.talkT = 6; this.name = 'Mirim';
  }
  update(dt, L) {
    const P = G.player;
    this.t += dt;
    // segue a trilha da Jaci, um pouco atrás dela
    this.trail.push({ x: P.cx - P.facing * 34, y: P.y + P.h - 18 + Math.sin(this.t * 3) * 3 });
    if (this.trail.length > 16) this.trail.shift();
    const tg = this.trail[0];
    const nx = this.x + (tg.x - this.w / 2 - this.x) * Math.min(1, dt * 6);
    if (Math.abs(nx - this.x) > 0.3) this.dir = nx > this.x ? 1 : -1;
    this.x = nx;
    this.y += (tg.y - this.y) * Math.min(1, dt * 6);
    // pega moedas perto dela
    for (const it of L.items) {
      if (it.type === 'coin' && !it.taken && dist(it.x, it.y, this.x + 13, this.y + 8) < 46) collect(it);
    }
  }
  draw(ctx) {
    const x = this.x + 13, y = this.y + 8, d = this.dir;
    const fl = Math.sin(this.t * 8) * 0.5;
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1);
    // nadadeiras
    ctx.fillStyle = '#7cb342';
    ctx.save(); ctx.rotate(fl); ctx.beginPath(); ctx.ellipse(6, 6, 7, 3, 0.6, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save(); ctx.rotate(-fl); ctx.beginPath(); ctx.ellipse(-8, 6, 5, 2.5, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    // cabeça
    ctx.beginPath(); ctx.arc(14, -1, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(16, -2, 1.2, 0, Math.PI * 2); ctx.fill();
    // casco
    ctx.fillStyle = '#558b2f'; ctx.beginPath(); ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c5e1a5'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(0, -6); ctx.lineTo(6, -4); ctx.lineTo(6, 3); ctx.lineTo(0, 5); ctx.lineTo(-6, 3); ctx.closePath(); ctx.stroke();
    ctx.restore();
    // coraçãozinho de companheira
    if (Math.sin(this.t * 1.5) > 0.95) { ctx.fillStyle = '#ff80ab'; ctx.font = `bold 11px ${FONT}`; ctx.fillText('♥', x - 3, y - 14); }
  }
}
