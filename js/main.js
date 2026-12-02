'use strict';
/* =========================================================
   main.js — laço principal, estados do jogo e fluxo entre telas
   menu → tutorial → fases 1..4 (com quiz e loja entre elas) → vitória
   ========================================================= */

const G = {
  state: 'menu', paused: false, levelIndex: 0,
  L: null, player: null,
  coins: 20, selo: 100,
  upgrades: { anticorrosao: false, boias: false, escudo: false },
  cards: new Set(Save.get('cards', [])),
  quizCorrect: 0, quizTotal: 0, livesLost: 0,
  hasTurtle: false, companion: null,   // Missão 4: a tartaruga Mirim
  snapshot: null, time: 0
};

let canvas, ctx, scale = 1, lastT = 0, menuScene = null;

/* ---------------- Ajudantes usados por todas as fases ---------------- */
function say(target, text, dur) {
  const L = G.L; if (!L) return;
  L.bubbles = L.bubbles.filter(b => b.target !== target);
  L.bubbles.push({ target, text, t: dur || 2.6 });
}
function burst(x, y, color, n, spd, grav) {
  const L = G.L; if (!L) return;
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), s = rand(0.3, 1) * spd;
    L.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.4, 0.9), max: 0.9, color, size: rand(2, 5), grav: grav === undefined ? 300 : grav });
  }
}
function splash(x, y) { burst(x, y, 'rgba(200,240,255,0.9)', 10, 160, 500); }
function floater(x, y, text, color) { if (G.L) G.L.floaters.push({ x, y, text, color: color || '#fff', t: 1.3 }); }
function toast(title, text, color) { if (G.L) G.L.toast = { title, text, color, t: 6.5 }; }
function addEnergy(n, x, y) {
  const L = G.L; if (!L || L.completed) return;
  L.energy = clamp(L.energy + n, 0, 100);
  if (x !== undefined) floater(x, y, `+${n}% energia`, '#ffe066');
}
// Dá um card de curiosidade sem item no mapa (missões especiais)
function grantCard(id) {
  const L = G.L, c = cardById(id);
  if (!L || !c) return;
  L.granted = L.granted || new Set();
  if (L.granted.has(id)) return;
  L.granted.add(id);
  G.cards.add(id); Save.set('cards', [...G.cards]);
  if (c.fase === L.def.id) L.cardsFound++;
  Sfx.play('card');
  toast('Card de curiosidade: ' + c.title, c.text, '#ffb300');
}

function killEnemy(e, energy, color) {
  e.dead = true;
  burst(e.cx, e.cy, color || '#fff', 18, 220);
  Sfx.play('kill');
  addEnergy(energy, e.cx, e.y - 10);
}

function hurtPlayer(src, msg) {
  const L = G.L, P = G.player;
  if (!L || L.completed || P.invul > 0 || G.state !== 'play') return false;
  if (P.shieldT > 0) { Sfx.play('block'); burst(P.cx, P.cy, '#b3e5fc', 10, 180); return false; }
  P.invul = 1.6;
  const sx = src && src.x !== undefined ? src.x + (src.w || 0) / 2 : P.cx;
  P.vx = (P.cx < sx ? -1 : 1) * 260;
  P.vy = -320;
  L.lives--; G.livesLost++;
  L.energy = Math.max(0, L.energy - 5);   // inimigos drenam o medidor
  L.shake = 0.25;
  Sfx.play('hurt');
  floater(P.cx, P.y - 6, '-1 vida  -5% energia', '#ff8a80');
  if (L.lives <= 0) gameOver();
  return true;
}

function loseLifeFall() {
  const L = G.L, P = G.player;
  L.lives--; G.livesLost++;
  Sfx.play('hurt');
  if (L.lives <= 0) { gameOver(); return; }
  P.x = L.checkpoint.x; P.y = L.checkpoint.y; P.vx = 0; P.vy = 0; P.invul = 1.6;
}

/* ---------------- Fluxo do jogo ---------------- */
function newGame() {
  G.coins = 20; G.selo = 100;
  G.upgrades = { anticorrosao: false, boias: false, escudo: false };
  G.quizCorrect = 0; G.quizTotal = 0; G.livesLost = 0;
  G.hasTurtle = false; G.companion = null;
  UI.tutorial(() => UI.intro(0));
}

function startLevel(i) {
  G.levelIndex = i;
  G.snapshot = { coins: G.coins, selo: G.selo, livesLost: G.livesLost, hasTurtle: G.hasTurtle };
  G.L = null;
  const L = createLevel(i);
  G.L = L;
  G.player = new Player(L.spawn.x, L.spawn.y);
  G.companion = G.hasTurtle ? new Companion(L.spawn.x - 40, L.spawn.y + 20) : null;
  L.camX = clamp(G.player.cx - W * 0.42, 0, Math.max(0, L.worldW - W));
  G.state = 'play'; G.paused = false;
  Input.clear();
  UI.hide();
  UI.setPlaying(true);
  Sfx.startMusic(i);
  if (L.startAid) toast('Dra. Ondina adiantou a verba', 'Seu orçamento foi completado para 24 moedas: dá para 2 boias.', '#ff7043');
}

function retryLevel() {
  if (G.snapshot) { G.coins = G.snapshot.coins; G.selo = G.snapshot.selo; G.livesLost = G.snapshot.livesLost; G.hasTurtle = G.snapshot.hasTurtle; }
  startLevel(G.levelIndex);
}

function gameOver() {
  G.state = 'gameover';
  Sfx.stopMusic(); Sfx.play('lose');
  UI.gameOver();
}

function togglePause() {
  if (G.state !== 'play') return;
  G.paused = !G.paused;
  Input.clear();
  if (G.paused) { Sfx.stopMusic(); UI.pause(); UI.setPlaying(false); document.getElementById('topbtns').classList.remove('hidden'); }
  else { UI.hide(); UI.setPlaying(true); Sfx.startMusic(G.levelIndex); }
}

function completeLevel() {
  const L = G.L;
  L.completed = true; L.celebrate = 3.4;
  L.energy = 100;
  for (const e of L.entities) if (e.hostile && !e.dead) { e.dead = true; burst(e.cx || 0, e.cy || 0, '#fff', 12, 200); }
  L.eshots.length = 0;
  G.player.victory = true;
  Sfx.play('win');
  say(G.player, pick(JACI_WIN), 3);
  if (L.def.id === 1) grantCard('ods7');   // Missão 5: ODS 7
}

function finishLevel() {
  const L = G.L;
  G.state = 'levelclear';
  UI.setPlaying(false);
  Sfx.stopMusic();
  G.coins += 15;
  UI.levelClear(L, () => {
    G.state = 'quiz';
    Quiz.run(G.levelIndex, () => {
      if (G.levelIndex < 3) UI.shop(() => UI.intro(G.levelIndex + 1));
      else UI.victory();
    });
  });
}

function collect(it) {
  const L = G.L, P = G.player;
  it.taken = true;
  switch (it.type) {
    case 'crystal':
      addEnergy(3, it.x, it.y - 10); Sfx.play('pickup');
      burst(it.x, it.y, '#7ff9ff', 10, 140, 0);
      break;
    case 'coin':
      G.coins += 2; Sfx.play('coin');
      floater(it.x, it.y - 10, '+2 moedas', '#ffe082');
      break;
    case 'lua': // Missão 1: Bênção de Jaci (power-up temporário)
      P.blessT = 12;
      Sfx.play('shield'); Sfx.play('card');
      burst(it.x, it.y, '#fffde7', 20, 200, 0);
      floater(it.x, it.y - 16, 'Bênção de Jaci!', '#fff59d');
      grantCard('lua_jaci');
      break;
    case 'card': {
      const c = cardById(it.cardId);
      G.cards.add(it.cardId); Save.set('cards', [...G.cards]);
      L.cardsFound++;
      Sfx.play('card');
      toast('Card de curiosidade: ' + c.title, c.text, '#ffb300');
      break;
    }
    case 'license': {
      L.licenses[it.lic] = true;
      Sfx.play('card');
      const n = L.licenses.filter(Boolean).length;
      toast(`Licença obtida: ${L.licNames[it.lic]} (${n}/3)`, n === 3
        ? 'Checklist completo! Todas as comportas estão liberadas.'
        : 'Licenciamento longo é um desafio real do setor.', '#43a047');
      break;
    }
  }
}

/* ---------------- Atualização ---------------- */
function update(dt) {
  const L = G.L, P = G.player;
  if (Input.hit('pause')) { togglePause(); return; }
  L.t += dt;
  if (L.def.update) L.def.update(L, dt);
  for (const m of L.movers) if (!m.dead) m.update(L, dt);

  P.frozen = L.completed;
  P.update(dt, L);
  if (G.companion) G.companion.update(dt, L);

  // Jatos d'água da Jaci
  for (const s of L.shots) {
    s.x += s.vx * dt; s.life -= dt;
    if (s.life <= 0) { s.dead = true; continue; }
    for (const so of L.solids) if (pointInRect(s.x, s.y, so)) { s.dead = true; splash(s.x, s.y); break; }
    if (s.dead) continue;
    for (const e of L.entities) {
      if (e.dead || !e.shootable) continue;
      const hb = e.hitbox ? e.hitbox() : e;
      if (pointInRect(s.x, s.y, { x: hb.x - 4, y: hb.y - 4, w: hb.w + 8, h: hb.h + 8 })) {
        if (e.onShot(L, s) !== false) { s.dead = true; burst(s.x, s.y, '#b3e5fc', 6, 120); break; }
      }
    }
  }

  // Entidades
  for (const e of L.entities) {
    if (e.dead) continue;
    e.update(dt, L);
    if (e.touchDamage && !e.dead && !(e instanceof Barao) && rectsOverlap(P, e)) hurtPlayer(e);
  }
  for (const s of L.eshots) s.update(dt, L);

  // Itens
  for (const it of L.items) if (!it.taken && Math.abs(it.x - P.cx) < 24 && Math.abs(it.y - P.cy) < 32) collect(it);

  // Reaparecimentos (Dona Cifra)
  for (const r of L.respawns) { r.t -= dt; if (r.t <= 0 && !L.completed) { L.entities.push(r.make()); r.done = true; } }
  L.respawns = L.respawns.filter(r => !r.done);

  // Poças de óleo
  for (const z of L.slowZones) z.t -= dt;
  L.slowZones = L.slowZones.filter(z => z.t > 0);

  // Interação (E / Agir)
  L.prompt = null;
  if (!L.completed) {
    let best = null, bd = 1e9;
    for (const e of L.entities) {
      if (e.dead || !e.interactLabel) continue;
      const lab = e.interactLabel(L);
      if (!lab) continue;
      const r = e.interactRect ? e.interactRect() : e;
      const d = distToRect(P.cx, P.cy, r);
      if (d < 34 && d < bd) { bd = d; best = e; L.prompt = { e, lab, r }; }
    }
    if (best && Input.hit('interact')) best.onInteract(L);
  }

  // Limpeza
  L.shots = L.shots.filter(s => !s.dead);
  L.eshots = L.eshots.filter(s => !s.dead);
  L.entities = L.entities.filter(e => !e.dead);
  L.movers = L.movers.filter(m => !m.dead);
  L.items = L.items.filter(it => !it.taken);

  // Partículas, textos e balões
  for (const p of L.particles) { p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  L.particles = L.particles.filter(p => p.life > 0);
  if (L.particles.length > 500) L.particles.splice(0, L.particles.length - 500);
  for (const f of L.floaters) { f.y -= 30 * dt; f.t -= dt; }
  L.floaters = L.floaters.filter(f => f.t > 0);
  for (const b of L.bubbles) b.t -= dt;
  L.bubbles = L.bubbles.filter(b => b.t > 0 && !(b.target.dead && b.target !== P));
  if (L.toast) { L.toast.t -= dt; if (L.toast.t <= 0) L.toast = null; }
  L.shake = Math.max(0, L.shake - dt);
  L.flash = Math.max(0, L.flash - dt);

  // Queda para fora do mapa
  if (G.state === 'play' && P.y > H + 60) loseLifeFall();

  // Progresso visual (cores mudam conforme a energia sobe)
  L.energy = clamp(L.energy, 0, 100);
  L.pv += (L.energy / 100 - L.pv) * Math.min(1, dt * 1.5);

  if (!L.completed && L.energy >= 100) {
    if (!L.def.canComplete || L.def.canComplete(L)) completeLevel();
    else { L.energy = 99; L.pv = Math.min(L.pv, 0.99); }
  }
  if (L.completed) {
    L.celebrate -= dt;
    if (Math.random() < 0.25) burst(L.camX + rand(100, W - 100), rand(90, 260), pick(['#ffeb3b', '#4fc3f7', '#ff8a65', '#a5d6a7']), 16, 220, 120);
    if (L.celebrate <= 0 && G.state === 'play') finishLevel();
  }

  // Câmera
  const target = clamp(P.cx - W * 0.42, 0, Math.max(0, L.worldW - W));
  L.camX += (target - L.camX) * Math.min(1, dt * 8);
}

/* ---------------- Desenho ---------------- */
function drawBubble(ctx, b, cam) {
  const tg = b.target;
  ctx.font = `14px ${FONT}`;
  const lines = wrapText(ctx, b.text, 230);
  const bw = Math.max(...lines.map(l => ctx.measureText(l).width)) + 20;
  const bh = lines.length * 18 + 12;
  const tx = tg.x + (tg.w || 0) / 2;
  let bx = clamp(tx - bw / 2, cam + 6, cam + W - bw - 6);
  let by = tg.y - bh - 14;
  if (by < 84) by = 84;
  ctx.globalAlpha = clamp(b.t * 3, 0, 1);
  ctx.fillStyle = tg === G.player ? '#e0f7fa' : '#ffffff';
  roundRect(ctx, bx, by, bw, bh, 10); ctx.fill();
  ctx.strokeStyle = tg === G.player ? '#00acc1' : '#455a64'; ctx.lineWidth = 2; ctx.stroke();
  const tipX = clamp(tx, bx + 12, bx + bw - 12);
  ctx.fillStyle = tg === G.player ? '#e0f7fa' : '#ffffff';
  ctx.beginPath(); ctx.moveTo(tipX - 7, by + bh - 1); ctx.lineTo(tipX, by + bh + 9); ctx.lineTo(tipX + 7, by + bh - 1); ctx.fill();
  ctx.fillStyle = '#10202e';
  lines.forEach((l, i) => ctx.fillText(l, bx + 10, by + 20 + i * 18));
  ctx.globalAlpha = 1;
}

function renderLevel() {
  const L = G.L, P = G.player, def = L.def, p = L.pv;
  const sh = L.shake > 0 ? rand(-4, 4) : 0;
  const cam = Math.round(L.camX);

  def.drawBg(ctx, L, cam, p);

  ctx.save();
  ctx.translate(-cam + sh, sh * 0.5);

  for (const s of L.solids) {
    if (s.x > cam + W || s.x + s.w < cam) continue;
    def.drawSolid(ctx, s, L, p);
  }
  for (const o of L.oneways) {
    if (o.x > cam + W || o.x + o.w < cam) continue;
    ctx.fillStyle = def.id === 3 ? mix('#2e2e3a', '#4a6b8a', p) : def.id === 4 ? '#5a5a66' : mix('#6d5a45', '#c58b4e', p);
    roundRect(ctx, o.x, o.y, o.w, 12, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(o.x + 4, o.y + 2, o.w - 8, 2);
  }
  for (const z of L.slowZones) { ctx.fillStyle = 'rgba(15,10,20,0.85)'; ctx.beginPath(); ctx.ellipse(z.x + z.w / 2, z.y + z.h - 2, z.w / 2, 6, 0, 0, Math.PI * 2); ctx.fill(); }

  for (const m of L.movers) m.draw(ctx, L);
  for (const e of L.entities) if (!e.isFauna) e.draw(ctx, L);
  for (const e of L.entities) if (e.isFauna) e.draw(ctx, L);
  for (const it of L.items) drawItem(ctx, it, L.t);

  if (G.companion) G.companion.draw(ctx);
  P.draw(ctx);

  // Jatos d'água (dourados com a Bênção de Jaci)
  for (const s of L.shots) {
    const big = s.power > 1;
    ctx.fillStyle = big ? 'rgba(255,245,180,0.95)' : 'rgba(160,240,255,0.9)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, big ? 13 : 9, big ? 6 : 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(s.x - Math.sign(s.vx) * 8, s.y, 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const s of L.eshots) s.draw(ctx, L);

  if (def.waterY && def.id !== 3) drawWaterSurface(ctx, L, cam, p);
  if (def.drawOverlay) def.drawOverlay(ctx, L, cam, p);

  for (const pa of L.particles) {
    ctx.globalAlpha = clamp(pa.life / pa.max, 0, 1);
    ctx.fillStyle = pa.color;
    if (pa.bubble) { ctx.strokeStyle = pa.color; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(pa.x, pa.y, pa.size, 0, Math.PI * 2); ctx.stroke(); }
    else ctx.fillRect(pa.x - pa.size / 2, pa.y - pa.size / 2, pa.size, pa.size);
  }
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  for (const f of L.floaters) {
    ctx.globalAlpha = clamp(f.t, 0, 1);
    ctx.font = `bold 14px ${FONT}`;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';

  // Aviso de interação
  if (L.prompt) {
    const r = L.prompt.r;
    const key = Input.isTouch() || UI.isTouchDevice() ? 'Agir' : 'E';
    const text = `[${key}] ${L.prompt.lab}`;
    ctx.font = `bold 13px ${FONT}`;
    const tw = ctx.measureText(text).width + 16;
    const px = clamp(r.x + r.w / 2 - tw / 2, cam + 4, cam + W - tw - 4);
    const py = Math.max(84, r.y - 30);
    ctx.fillStyle = 'rgba(6,18,32,0.88)'; roundRect(ctx, px, py, tw, 22, 8); ctx.fill();
    ctx.strokeStyle = '#4fc3f7'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillText(text, px + 8, py + 15);
  }

  for (const b of L.bubbles) drawBubble(ctx, b, cam);
  ctx.restore();

  if (L.flash > 0) { ctx.fillStyle = `rgba(255,255,240,${L.flash * 1.6})`; ctx.fillRect(0, 0, W, H); }
  if (def.drawScreen) def.drawScreen(ctx, L);

  UI.drawHUD(ctx);

  if (L.completed) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `bold 34px ${FONT}`;
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    const msg = def.id === 4 ? 'SÃO LUÍS ACESA POR COMPLETO!' : 'SÃO LUÍS ESTÁ ACENDENDO!';
    ctx.strokeText(msg, W / 2, 260); ctx.fillStyle = '#ffeb3b'; ctx.fillText(msg, W / 2, 260);
    ctx.restore();
  }
}

// Cena animada do menu
function renderMenu() {
  const t = G.time;
  drawSkyGrad(ctx, '#1d2b5c', '#f6a55a');
  ctx.fillStyle = '#fffde7'; ctx.beginPath(); ctx.arc(760, 110, 30, 0, Math.PI * 2); ctx.fill();
  const pal = ['#f2c14e', '#e76f51', '#2a9d8f', '#e9c46a', '#8ab17d', '#4ea8de'];
  for (let i = 0; i < 16; i++) {
    const x = i * 62, h = 70 + hashRand(i) * 80;
    ctx.fillStyle = pal[i % pal.length]; ctx.fillRect(x, 420 - h, 58, h);
    ctx.fillStyle = '#c1502e'; ctx.beginPath(); ctx.moveTo(x - 3, 420 - h); ctx.lineTo(x + 29, 405 - h); ctx.lineTo(x + 61, 420 - h); ctx.fill();
    for (let k = 0; k < 2; k++) for (let r = 0; r < Math.floor(h / 34); r++) { ctx.fillStyle = hashRand(i * 9 + k + r) > 0.3 ? '#ffe082' : '#333'; ctx.fillRect(x + 10 + k * 26, 432 - h + r * 32, 10, 16); }
  }
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 12) ctx.lineTo(x, 430 + Math.sin(x * 0.02 - t * 2) * 8);
  ctx.lineTo(W, H); ctx.fillStyle = 'rgba(28,198,189,0.85)'; ctx.fill();
  if (!menuScene) menuScene = new Player(130, 380);
  menuScene.anim = t; menuScene.facing = 1; menuScene.victory = Math.sin(t) > 0.3;
  menuScene.y = 372 + Math.sin(t * 2) * 6;
  menuScene.inWater = true;
  ctx.save(); ctx.translate(130, 370); ctx.scale(2.2, 2.2); ctx.translate(-130, -370);
  menuScene.draw(ctx);
  ctx.restore();
}

function render() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.textBaseline = 'alphabetic';
  if (G.L && G.player && G.state !== 'menu' && G.state !== 'tutorial' && !(G.state === 'intro')) renderLevel();
  else renderMenu();
}

/* ---------------- Laço ---------------- */
function frame(ts) {
  const dt = Math.min(0.033, Math.max(0, (ts - lastT) / 1000));
  lastT = ts;
  G.time += dt;
  try {
    if (G.state === 'play' && !G.paused) update(dt);
    else if (G.state === 'play' && G.paused && Input.hit('pause')) togglePause();
    render();
  } catch (err) {
    console.error(err);
  }
  Input.endFrame();
  requestAnimationFrame(frame);
}

function resize() {
  const stage = document.getElementById('stage');
  const w = Math.min(innerWidth, innerHeight * 16 / 9);
  const h = w * 9 / 16;
  stage.style.width = w + 'px';
  stage.style.height = h + 'px';
  document.documentElement.style.setProperty('--u', (w / 960) + 'px');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  scale = canvas.width / W;
  document.body.classList.toggle('portrait', innerHeight > innerWidth && UI.isTouchDevice());
}

window.addEventListener('load', () => {
  canvas = document.getElementById('game');
  ctx = canvas.getContext('2d');
  UI.init();
  resize();
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 200));
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !G.paused) togglePause(); });
  UI.menu();
  requestAnimationFrame(ts => { lastT = ts; frame(ts); });
});
