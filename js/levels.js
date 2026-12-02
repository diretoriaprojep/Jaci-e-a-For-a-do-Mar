'use strict';
/* =========================================================
   levels.js — as 4 fases: maré (comportas), ondas (boias),
   geotermia (fontes hidrotermais) e o chefão.
   Cada fase define: build, update, waterY, desenho e HUD.
   ========================================================= */

// ---------- Construtores de cenário ----------
function solid(L, x, y, w, h, style) { L.solids.push({ x, y, w, h, style: style || 'ground' }); }
function ledge(L, x, y, w, style) { L.oneways.push({ x, y, w, h: 12, oneway: true, style: style || 'ledge' }); }
function addItem(L, type, x, y, extra) {
  const it = Object.assign({ type, x, y, t: rand(0, 6), taken: false }, extra || {});
  L.items.push(it);
  return it;
}

// ---------- Barco que boia com a maré (plataforma móvel) ----------
class FloatPlat {
  constructor(x, w, restTop) { this.x = x; this.w = w; this.h = 12; this.restTop = restTop; this.y = restTop; this.dx = 0; this.dy = 0; this.oneway = true; }
  update(L) {
    const ny = Math.min(L.waterY(this.x + this.w / 2) - 8, this.restTop);
    this.dy = ny - this.y; this.y = ny;
  }
  draw(ctx, L) {
    const x = this.x, y = this.y, p = L.pv;
    ctx.fillStyle = mix('#5d4037', '#a1662f', p);
    ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + this.w + 6, y); ctx.lineTo(x + this.w - 8, y + 18); ctx.lineTo(x + 8, y + 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = mix('#795548', '#ffcc80', p); ctx.fillRect(x - 6, y, this.w + 12, 4);
    ctx.fillStyle = mix('#8d6e63', '#e53935', p); ctx.fillRect(x + 6, y + 7, this.w - 12, 3);
  }
}

// ---------- Desenho genérico ----------
function drawSkyGrad(ctx, top, bottom) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function drawWaterSurface(ctx, L, cam, p) {
  const c = L.def.colors;
  let minY = H;
  ctx.beginPath(); ctx.moveTo(cam - 10, H);
  for (let x = cam - 10; x <= cam + W + 20; x += 12) { const y = L.waterY(x); minY = Math.min(minY, y); ctx.lineTo(x, y); }
  ctx.lineTo(cam + W + 20, H); ctx.closePath();
  const g = ctx.createLinearGradient(0, minY, 0, H);
  g.addColorStop(0, mix(c.waterD, c.waterC, p, 0.62));
  g.addColorStop(1, mix(c.deepD, c.deepC, p, 0.85));
  ctx.fillStyle = g; ctx.fill();
  // linha da superfície
  ctx.beginPath();
  for (let x = cam - 10; x <= cam + W + 20; x += 12) ctx.lineTo(x, L.waterY(x));
  ctx.strokeStyle = `rgba(255,255,255,${0.25 + p * 0.35})`; ctx.lineWidth = 2; ctx.stroke();
  // manchas de óleo enquanto está poluído
  if (p < 0.85) {
    ctx.fillStyle = `rgba(20,15,10,${(0.85 - p) * 0.7})`;
    for (let i = 0; i < 9; i++) {
      const ox = Math.floor(cam / 400) * 400 + i * 170 + hashRand(i) * 60;
      ctx.beginPath(); ctx.ellipse(ox, L.waterY(ox) + 3, 30 + hashRand(i + 9) * 25, 4, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // brilhos quando limpa
  if (p > 0.3) {
    ctx.fillStyle = `rgba(255,255,255,${(p - 0.3) * 0.5})`;
    for (let i = 0; i < 14; i++) {
      const ox = cam + ((i * 97 + L.t * 30) % (W + 40));
      ctx.fillRect(ox, L.waterY(ox) + 8 + (i % 4) * 14, 10, 2);
    }
  }
}

function drawItem(ctx, it, t) {
  const bob = Math.sin(t * 3 + it.t) * 4;
  const x = it.x, y = it.y + bob;
  switch (it.type) {
    case 'crystal': {
      ctx.save(); ctx.shadowColor = '#7ff9ff'; ctx.shadowBlur = 14;
      ctx.fillStyle = '#4ff0ff';
      ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x + 8, y); ctx.lineTo(x, y + 12); ctx.lineTo(x - 8, y); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 3, y - 1); ctx.lineTo(x, y + 2); ctx.closePath(); ctx.fill();
      break;
    }
    case 'coin': {
      const sx = Math.abs(Math.cos(t * 3 + it.t));
      ctx.fillStyle = '#ffc107'; ctx.beginPath(); ctx.ellipse(x, y, 8 * sx + 1, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a66f00'; ctx.lineWidth = 1.5; ctx.stroke();
      break;
    }
    case 'card': {
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 2 + it.t) * 0.15);
      ctx.shadowColor = '#ffeb3b'; ctx.shadowBlur = 16;
      ctx.fillStyle = '#fff8e1'; roundRect(ctx, -12, -16, 24, 32, 4); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ff8f00'; ctx.lineWidth = 2; roundRect(ctx, -12, -16, 24, 32, 4); ctx.stroke();
      ctx.fillStyle = '#ff6f00'; ctx.font = `bold 18px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('?', 0, 7); ctx.textAlign = 'left';
      ctx.restore();
      break;
    }
    case 'lua': { // Bênção de Jaci (Missão 1)
      ctx.save();
      ctx.shadowColor = '#fffde7'; ctx.shadowBlur = 22;
      ctx.fillStyle = '#fff8c4';
      ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(40,50,90,0.85)';
      ctx.beginPath(); ctx.arc(x + 6, y - 4, 11, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#fffde7'; ctx.font = `bold 10px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('Jaci', x, y + 26); ctx.textAlign = 'left';
      break;
    }
    case 'license': {
      ctx.save(); ctx.translate(x, y);
      ctx.shadowColor = '#a5d6a7'; ctx.shadowBlur = 14;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-13, -17, 26, 34);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-9, -10 + i * 6); ctx.lineTo(9, -10 + i * 6); ctx.stroke(); }
      ctx.fillStyle = '#2e7d32'; ctx.beginPath(); ctx.arc(5, 10, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `bold 8px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('OK', 5, 13); ctx.textAlign = 'left';
      ctx.restore();
      break;
    }
  }
}

/* =========================================================
   FASE 1 — Comporta da usina de maré
   ========================================================= */
class Comporta {
  constructor(x, groundY, lic, n) {
    this.x = x; this.y = groundY - 120; this.w = 130; this.h = 120;
    this.lic = lic; this.n = n; this.open = false; this.rusty = false; this.used = false;
    this.spin = 0; this.correct = false; this.equipment = true; this.dead = false; this.t = 0;
  }
  canRust(L) { return L.licenses[this.lic]; }
  equipRect() { return this; }
  interactRect() { return { x: this.x + 88, y: this.y + 30, w: 44, h: 90 }; }
  interactLabel(L) {
    if (!L.licenses[this.lic]) return 'Comporta lacrada (falta: ' + L.licNames[this.lic] + ')';
    if (this.rusty) return 'Limpar ferrugem';
    return this.open ? 'Fechar comporta' : 'Abrir comporta';
  }
  onInteract(L) {
    const P = G.player;
    if (!L.licenses[this.lic]) { Sfx.play('wrong'); say(P, `Sem a ${L.licNames[this.lic]}, o Papelão não deixa!`, 2.6); return; }
    if (this.rusty) { this.rusty = false; Sfx.play('gate'); burst(this.x + 45, this.y + 80, '#b5541f', 14, 160); return; }
    this.open = !this.open; this.used = true;
    Sfx.play('gate');
    const ok = this.open === L.rising;
    floater(this.x + 110, this.y + 30, ok ? 'Na hora certa!' : 'Maré errada!', ok ? '#a5d6a7' : '#ef9a9a');
  }
  update(dt, L) {
    this.t += dt;
    if (!L.licenses[this.lic] || this.rusty || !this.used) { this.correct = false; return; }
    this.correct = this.open === L.rising;
    // Abrir na cheia e fechar na vazante gera mais; errar o tempo gera menos
    if (!L.completed) L.energy += (this.correct ? 0.75 : 0.1) * dt;
    this.spin += (this.correct ? 7 : 0.6) * dt;
  }
  draw(ctx, L) {
    const x = this.x, y = this.y, p = L.pv;
    const locked = !L.licenses[this.lic];
    // muro da barragem
    ctx.fillStyle = mix('#5a5752', '#9e9e9e', p);
    ctx.fillRect(x, y + 10, 88, 110);
    ctx.fillStyle = mix('#46443f', '#757575', p);
    ctx.fillRect(x, y + 10, 88, 8);
    // fenda da comporta e a comporta
    ctx.fillStyle = '#1b2a33'; ctx.fillRect(x + 28, y + 20, 32, 100);
    const gy = this.open ? y - 30 : y + 20;
    ctx.fillStyle = mix('#6d6a64', '#546e7a', p); ctx.fillRect(x + 26, gy, 36, 70);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + 26, gy + i * 17); ctx.lineTo(x + 62, gy + i * 17); ctx.stroke(); }
    // fluxo de água quando aberta
    if (this.open && !this.rusty) {
      ctx.fillStyle = mix('#5b6b5b', '#4dd0e1', p, 0.8);
      for (let i = 0; i < 4; i++) { const fx = x + 30 + ((this.t * 60 + i * 9) % 30); ctx.fillRect(fx, y + 60, 3, 50); }
    }
    // turbina
    ctx.save(); ctx.translate(x + 44, y + 95);
    ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(this.spin);
    ctx.fillStyle = this.correct ? mix('#9e9e9e', '#ffd54f', p) : '#78909c';
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.fillRect(-3, -18, 6, 15); }
    ctx.restore();
    // painel com alavanca
    ctx.fillStyle = '#37474f'; roundRect(ctx, x + 92, y + 52, 34, 58, 5); ctx.fill();
    ctx.fillStyle = locked ? '#9e9e9e' : this.correct ? '#66bb6a' : this.used ? '#ef5350' : '#ffca28';
    ctx.beginPath(); ctx.arc(x + 109, y + 64, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 109, y + 96); ctx.lineTo(x + 109 + (this.open ? 10 : -10), y + 78); ctx.stroke();
    // cadeado
    if (locked) {
      ctx.fillStyle = '#c62828'; ctx.fillRect(x + 35, y + 50, 18, 14);
      ctx.strokeStyle = '#c62828'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + 44, y + 50, 6, Math.PI, 0); ctx.stroke();
    }
    // ferrugem
    if (this.rusty) {
      ctx.fillStyle = 'rgba(181,84,31,0.85)';
      for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(x + 10 + hashRand(i) * 70, y + 30 + hashRand(i + 3) * 80, 6 + hashRand(i + 7) * 8, 0, Math.PI * 2); ctx.fill(); }
    }
    // placa
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; roundRect(ctx, x + 6, y - 12, 76, 18, 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `bold 11px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(`Comporta ${this.n}`, x + 44, y + 1); ctx.textAlign = 'left';
  }
}

/* Missão 4: filhote de tartaruga presa numa rede de pesca abandonada */
class TurtleNet {
  constructor(x, y) { this.x = x; this.y = y; this.w = 56; this.h = 34; this.dead = false; this.t = 0; }
  interactLabel() { return 'Libertar a tartaruguinha da rede'; }
  onInteract(L) {
    this.dead = true;
    G.hasTurtle = true;
    G.companion = new Companion(this.x + 15, this.y + 8);
    Sfx.play('card');
    burst(this.x + 28, this.y + 15, '#a5d6a7', 16, 160, 0);
    addEnergy(3, this.x + 28, this.y - 10);
    say(G.companion, 'Obrigada, Jaci! Eu sou a Mirim. Vou com você até o fim!', 3.5);
    toast('Missão: animal resgatado!', 'A Mirim, filhote de tartaruga marinha, vai te acompanhar até o final.', '#66bb6a');
  }
  update(dt) { this.t += dt; }
  draw(ctx) {
    const x = this.x, y = this.y;
    // tartaruguinha se debatendo
    const w = Math.sin(this.t * 10) * 2;
    ctx.fillStyle = '#7cb342';
    ctx.beginPath(); ctx.arc(x + 44 + w, y + 18, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#558b2f'; ctx.beginPath(); ctx.ellipse(x + 28 + w, y + 20, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
    // rede
    ctx.strokeStyle = 'rgba(230,230,210,0.9)'; ctx.lineWidth = 1.3;
    for (let i = 0; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(x + i * 9, y); ctx.lineTo(x + i * 9 + 6, y + this.h); ctx.stroke(); }
    for (let j = 0; j <= 4; j++) { ctx.beginPath(); ctx.moveTo(x, y + j * 8.5); ctx.lineTo(x + this.w, y + j * 8.5 + 3); ctx.stroke(); }
    ctx.fillStyle = '#ff7043'; ctx.beginPath(); ctx.arc(x + 4, y + 2, 4, 0, Math.PI * 2); ctx.fill(); // boia da rede
    ctx.fillStyle = '#fff'; ctx.font = `bold 11px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('Socorro!', x + 28, y - 8 + Math.sin(this.t * 4) * 2); ctx.textAlign = 'left';
  }
}

/* Missão 3: plantio de mudas de mangue (área verde que protege a costa) */
class MangueSpot {
  constructor(x, groundY) { this.x = x - 22; this.y = groundY - 50; this.w = 44; this.h = 50; this.planted = false; this.grow = 0; this.dead = false; this.t = 0; }
  interactLabel() { return this.planted ? null : 'Plantar muda de mangue (área verde)'; }
  onInteract(L) {
    this.planted = true;
    L.mangue++;
    addEnergy(3, this.x + 22, this.y - 10);
    Sfx.play('pickup');
    burst(this.x + 22, this.y + 40, '#81c784', 14, 120, 0);
    if (L.mangue >= 3) grantCard('mangue');
  }
  update(dt) { this.t += dt; if (this.planted) this.grow = Math.min(1, this.grow + dt * 0.7); }
  draw(ctx, L) {
    const cx = this.x + 22, base = this.y + this.h;
    if (!this.planted) {
      ctx.strokeStyle = 'rgba(129,199,132,0.9)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, base - 3, 20, 6, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#795548'; ctx.fillRect(cx - 1, base - 26, 3, 22);
      ctx.fillStyle = '#c8e6c9'; ctx.fillRect(cx - 18, base - 38, 36, 13);
      ctx.fillStyle = '#1b5e20'; ctx.font = `bold 9px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('MANGUE', cx, base - 28); ctx.textAlign = 'left';
      return;
    }
    const g = this.grow;
    // raízes-escora
    ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 2.5;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(cx, base - 22 * g); ctx.quadraticCurveTo(cx + i * 10, base - 16 * g, cx + i * 12 * g, base); ctx.stroke(); }
    ctx.fillStyle = '#5d4037'; ctx.fillRect(cx - 2, base - 40 * g, 4, 20 * g);
    // copa
    ctx.fillStyle = mix('#558b2f', '#2e7d32', L.pv);
    for (const [ox, oy, r] of [[-12, -42, 12], [0, -50, 14], [12, -42, 12]]) {
      ctx.beginPath(); ctx.arc(cx + ox * g, base + oy * g + Math.sin(this.t * 2 + ox) * 1.5, r * g, 0, Math.PI * 2); ctx.fill();
    }
  }
}

const LEVEL1 = {
  id: 1,
  name: 'O Estuário Apagado do Bacanga',
  energia: 'Energia maremotriz',
  problema: 'O Brasil tem grande potencial de marés no litoral norte, mas quase não o usa. Em São Luís, o Barão Carbono desviou a verba da usina de maré do Bacanga, e a cidade, refém do diesel, apagou.',
  solucao: 'A usina de barragem: a diferença de altura entre a maré alta e a baixa move a água por comportas e gira turbinas.',
  objetivos: [
    'Pegue as 3 licenças e ABRA as comportas na maré cheia / FECHE na vazante (a Lua mostra a maré).',
    'Liberte a tartaruguinha presa na rede e plante 3 mudas de mangue.',
    'Encha o Medidor de Energia da Cidade até 100%.'
  ],
  extraCards: 4,
  canComplete(L) {
    if (G.hasTurtle) return true;
    if (!L.turtleWarned) {
      L.turtleWarned = true;
      toast('Falta uma missão!', 'Liberte a tartaruguinha presa na rede, no primeiro canal.', '#66bb6a');
    }
    return false;
  },
  inimigos: 'Seu Ferrugem e Papelão',
  aliados: 'Prof. Bacanga, Mestre Raimundo e Seu Boto',
  worldW: 3900,
  T: 16,
  colors: {
    skyTopD: '#3d3a38', skyTopC: '#1d2b5c', skyBotD: '#77706a', skyBotC: '#f6a55a',
    waterD: '#4a4532', waterC: '#1cc6bd', deepD: '#2a281e', deepC: '#0b6f7a'
  },
  waterY(L) { return L.tideY; },
  update(L, dt) {
    const ph = L.t * 2 * Math.PI / this.T + 0.4;
    L.tidePh = ph;
    L.tideY = 412 - 77 * Math.sin(ph);   // 335 (cheia) … 489 (seca)
    L.rising = Math.cos(ph) > 0;          // água entrando
  },
  build(L) {
    this.update(L, 0);
    L.spawn = { x: 70, y: 424 };
    L.licenses = [false, false, false];
    L.mangue = 0;
    L.licNames = ['Licença Ambiental', 'Consulta à Comunidade', 'Estudo de Fauna'];
    L.checklistDone = () => L.licenses.every(Boolean);

    // Cais (chão) e fundo dos canais
    for (const [a, b] of [[0, 760], [900, 1700], [1850, 2700], [2850, 3900]]) solid(L, a, 470, b - a, 70, 'quay');
    solid(L, 0, 520, 3900, 20, 'mud');

    // Plataformas
    ledge(L, 330, 385, 110); ledge(L, 470, 300, 110); ledge(L, 610, 215, 130);
    ledge(L, 1290, 250, 150);                   // só alcançável na maré alta
    ledge(L, 1470, 385, 100); ledge(L, 1590, 300, 90);
    ledge(L, 2250, 385, 100); ledge(L, 2390, 300, 100); ledge(L, 2530, 215, 110);
    ledge(L, 3060, 250, 160);                   // só alcançável na maré alta
    ledge(L, 3250, 385, 110); ledge(L, 3380, 300, 100);
    L.movers.push(new FloatPlat(1180, 90, 458), new FloatPlat(2955, 90, 458));

    // Comportas
    L.stations = [new Comporta(1000, 470, 0, 1), new Comporta(1960, 470, 1, 2), new Comporta(3520, 470, 2, 3)];
    L.stations.forEach(s => L.entities.push(s));

    // Aliados
    L.entities.push(new NPC('bacanga', 30, 420, ['Bem-vindo, Jaci! Eu sou o Prof. Bacanga.', 'A maré sobe e desce puxada pela Lua. Observe o céu!', 'Encostar em mim salva o checkpoint.'], { checkpoint: true, active: true }));
    L.entities.push(new NPC('raimundo', 190, 420, [
      'Ô, Jaci! A maré aqui no Bacanga sobe e desce que é uma beleza.',
      'Missão: pegue as 3 licenças e ligue as comportas da barragem.',
      'Abre na maré CHEIA, quando a água tá entrando. Fecha na VAZANTE!',
      'Instala sem atrapalhar a pesca, viu? O estuário é o ganha-pão da comunidade.',
      'Tem uma tartaruguinha presa numa rede velha no canal aqui na frente. Ajuda ela!',
      'E planta umas mudas de mangue nas margens: o mangue segura a terra e é berçário de peixe.']));
    // Missões 3 e 4
    if (!G.hasTurtle) L.entities.push(new TurtleNet(802, 484));
    L.entities.push(new MangueSpot(715, 470), new MangueSpot(1880, 470), new MangueSpot(2660, 470));
    L.entities.push(new NPC('bacanga', 1640, 420, ['Checkpoint! A usina de barragem usa a diferença de altura entre as marés.'], { checkpoint: true }));
    L.entities.push(new NPC('bacanga', 2890, 420, ['Checkpoint! Falta pouco para São Luís acender.'], { checkpoint: true }));
    L.entities.push(new NPC('boto', 1750, 480, [
      'Psiu! Os cardumes passam pelos canais. Jato d\'água neles, não!',
      'Na maré alta, nade até a superfície e aperte Pular para saltar alto.',
      'Tem um card de curiosidade aqui no fundo do canal. Mergulha!'], { range: 45, bottom: 520 }));

    // Inimigos
    L.entities.push(new Ferrugem(380, 740, 470), new Ferrugem(2120, 2600, 470), new Ferrugem(3150, 3480, 470));
    L.entities.push(new Papelao(2450, 170));

    // Fauna
    L.entities.push(new Fauna('peixe', 830, 500, 45), new Fauna('peixe', 1790, 505, 50), new Fauna('peixe', 2775, 500, 50));
    L.entities.push(new Fauna('caranguejo', 230, 454, 50), new Fauna('caranguejo', 2700 - 260, 454, 60), new Fauna('caranguejo', 3700, 454, 60));

    // Itens
    addItem(L, 'license', 700, 185, { lic: 0 });
    addItem(L, 'license', 1400, 218, { lic: 1 });
    addItem(L, 'license', 3150, 218, { lic: 2 });
    addItem(L, 'card', 645, 185, { cardId: 'bacanga' });
    addItem(L, 'card', 1335, 218, { cardId: 'previsivel' });
    addItem(L, 'card', 1775, 497, { cardId: 'mare_br' });
    addItem(L, 'card', 2585, 182, { cardId: 'usinas' });
    addItem(L, 'lua', 3205, 215);   // Bênção de Jaci no alto (maré cheia)
    addItem(L, 'lua', 1040, 300);
    for (const [x, y] of [[385, 352], [525, 267], [830, 455], [1520, 352], [1635, 267], [2300, 352], [2440, 267], [3305, 352], [3430, 267], [3770, 440]]) addItem(L, 'crystal', x, y);
    for (const [x, y] of [[262, 445], [292, 445], [950, 445], [1240, 445], [1900, 445], [2200, 445], [3000, 445], [3200, 445], [3700, 445], [3830, 445]]) addItem(L, 'coin', x, y);

    // Casarões ao fundo (paralaxe)
    L.houses = [];
    const pal = ['#f2c14e', '#e76f51', '#2a9d8f', '#e9c46a', '#8ab17d', '#f4a261', '#4ea8de', '#ef8fb0'];
    for (let i = 0, x = -40; x < 2400; i++) {
      const w = 60 + hashRand(i) * 50, h = 80 + hashRand(i + 50) * 70;
      const wins = [];
      for (let r = 0; r < Math.floor(h / 34); r++) for (let c = 0; c < Math.floor(w / 22); c++) wins.push({ x: 8 + c * 22, y: 14 + r * 32, th: hashRand(i * 31 + r * 7 + c) });
      L.houses.push({ x, w, h, col: pal[i % pal.length], wins });
      x += w + 4;
    }
  },
  hudChips(L) {
    const n = L.licenses.filter(Boolean).length;
    const ok = L.stations.filter(s => s.correct).length;
    return [
      { text: L.rising ? 'Maré ENCHENDO ▲ (água entrando)' : 'Maré VAZANDO ▼ (água saindo)', color: L.rising ? '#81d4fa' : '#ffcc80' },
      { text: `Licenças ${n}/3`, color: n === 3 ? '#a5d6a7' : '#ffffff' },
      { text: `Turbinas girando: ${ok}/3`, color: ok ? '#a5d6a7' : '#ef9a9a' },
      { text: `Mangue ${L.mangue}/3`, color: L.mangue >= 3 ? '#a5d6a7' : '#c5e1a5' }
    ];
  },
  drawBg(ctx, L, cam, p) {
    const c = this.colors;
    drawSkyGrad(ctx, mix(c.skyTopD, c.skyTopC, p), mix(c.skyBotD, c.skyBotC, p));
    // Lua — posição ligada à maré (no alto = maré cheia)
    const ph = L.tidePh;
    const mx = 480 - 400 * Math.cos(ph), my = 250 - 180 * Math.sin(ph);
    const g = ctx.createRadialGradient(mx, my, 5, mx, my, 70);
    g.addColorStop(0, 'rgba(255,253,231,0.55)'); g.addColorStop(1, 'rgba(255,253,231,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, 70, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffde7'; ctx.beginPath(); ctx.arc(mx, my, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(200,200,180,0.5)'; ctx.beginPath(); ctx.arc(mx - 6, my - 4, 5, 0, Math.PI * 2); ctx.arc(mx + 7, my + 6, 4, 0, Math.PI * 2); ctx.fill();
    // colina distante
    ctx.fillStyle = mix('#3b3936', '#3c4f7a', p);
    ctx.beginPath(); ctx.moveTo(0, 400);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 330 + Math.sin((x + cam * 0.2) * 0.01) * 25);
    ctx.lineTo(W, 400); ctx.fill();
    // casarões de São Luís
    for (const h of L.houses) {
      const sx = h.x - cam * 0.5;
      if (sx > W + 20 || sx + h.w < -20) continue;
      const base = 440;
      ctx.fillStyle = mix('#5d5a57', h.col, p * 0.9);
      ctx.fillRect(sx, base - h.h, h.w, h.h);
      ctx.fillStyle = mix('#4a4643', '#c1502e', p);
      ctx.beginPath(); ctx.moveTo(sx - 4, base - h.h); ctx.lineTo(sx + h.w / 2, base - h.h - 16); ctx.lineTo(sx + h.w + 4, base - h.h); ctx.fill();
      for (const w of h.wins) {
        ctx.fillStyle = p > w.th * 0.95 ? '#ffe082' : '#2b2a28';
        ctx.fillRect(sx + w.x, base - h.h + w.y, 10, 16);
      }
      if (p > 0.5) { // azulejos
        ctx.fillStyle = `rgba(30,90,200,${(p - 0.5) * 0.5})`;
        for (let k = 0; k < h.w - 6; k += 8) ctx.fillRect(sx + 3 + k, base - 12, 5, 5);
      }
    }
  },
  drawSolid(ctx, s, L, p) {
    if (s.style === 'mud') { ctx.fillStyle = mix('#2c2a24', '#5d4a36', p); ctx.fillRect(s.x, s.y, s.w, s.h); return; }
    ctx.fillStyle = mix('#4e4a45', '#8d6e63', p); ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = mix('#6b665f', '#d7a35b', p); ctx.fillRect(s.x, s.y, s.w, 8);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1;
    for (let x = s.x + 30; x < s.x + s.w; x += 40) { ctx.beginPath(); ctx.moveTo(x, s.y + 8); ctx.lineTo(x, s.y + 38); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(s.x, s.y + 38); ctx.lineTo(s.x + s.w, s.y + 38); ctx.stroke();
  }
};

/* =========================================================
   FASE 2 — Boias de ondas (Pecém)
   ========================================================= */
const BUOY_COST = 12;
class Buoy {
  constructor(spot) {
    this.spot = spot; this.w = 54; this.h = 14; this.x = spot.sx - 27; this.y = 380;
    this.dx = 0; this.dy = 0; this.hp = G.upgrades.boias ? 4 : 2; this.maxHp = this.hp;
    this.active = false; this.cd = 0; this.wasOn = false; this.dead = false; this.spark = 0; this.t = 0; this.oneway = true;
  }
  update(L, dt) {
    this.t += dt;
    const ny = L.waterY(this.x + this.w / 2) - 10;
    this.dy = ny - this.y; this.y = ny; this.dx = 0;
    this.cd -= dt; this.spark -= dt;
    const on = G.player.ground === this;
    if (on && !this.wasOn) {
      if (!this.active) { this.active = true; say(G.player, 'Gerador ligado! Sobe e desce = eletricidade!', 2.4); }
      if (this.cd <= 0) { addEnergy(2 * this.spot.str, this.x + 27, this.y - 20); this.cd = 1.5; this.spark = 0.5; Sfx.play('pickup'); }
    }
    this.wasOn = on;
    if (this.active && !L.completed) L.energy += this.spot.str * 0.17 * dt;
  }
  hit(L) {
    this.hp--;
    burst(this.x + 27, this.y, '#fff59d', 12, 200);
    if (this.hp <= 0) {
      this.dead = true; this.spot.buoy = null;
      Sfx.play('kill');
      floater(this.x + 27, this.y - 20, 'Boia destruída!', '#ef9a9a');
    }
  }
  draw(ctx) {
    const x = this.x, y = this.y;
    ctx.fillStyle = '#455a64'; ctx.fillRect(x + 22, y + 14, 10, 26);
    ctx.fillStyle = '#e53935'; roundRect(ctx, x, y, this.w, 20, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 10, y, 8, 20); ctx.fillRect(x + 36, y, 8, 20);
    ctx.fillStyle = '#ffeb3b'; ctx.fillRect(x, y, this.w, 4);
    ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 27, y); ctx.lineTo(x + 27, y - 18); ctx.stroke();
    ctx.fillStyle = this.active ? (Math.sin(this.t * 8) > 0 ? '#76ff03' : '#33691e') : '#9e9e9e';
    ctx.beginPath(); ctx.arc(x + 27, y - 20, 4, 0, Math.PI * 2); ctx.fill();
    if (this.spark > 0) {
      ctx.strokeStyle = '#fff176'; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + this.t * 10; ctx.beginPath(); ctx.moveTo(x + 27, y - 20); ctx.lineTo(x + 27 + Math.cos(a) * 16, y - 20 + Math.sin(a) * 16); ctx.stroke(); }
    }
    for (let i = 0; i < this.maxHp; i++) { ctx.fillStyle = i < this.hp ? '#66bb6a' : 'rgba(0,0,0,0.3)'; ctx.fillRect(x + 6 + i * 11, y + 22, 9, 4); }
  }
}

class BuoySpot {
  constructor(x, str) { this.sx = x; this.x = x - 40; this.y = 300; this.w = 80; this.h = 200; this.str = str; this.buoy = null; this.dead = false; this.t = 0; }
  interactRect() { return { x: this.sx - 70, y: 300, w: 140, h: 240 }; }
  interactLabel() {
    if (this.buoy) return null;
    return `Instalar boia (${BUOY_COST} moedas) · onda ${'●'.repeat(this.str)}${'○'.repeat(3 - this.str)}`;
  }
  onInteract(L) {
    const P = G.player;
    if (G.coins < BUOY_COST) { Sfx.play('wrong'); say(P, 'Orçamento curto! Pegue moedas ou vença a Dona Cifra.', 2.6); return; }
    G.coins -= BUOY_COST;
    this.buoy = new Buoy(this);
    L.movers.push(this.buoy);
    Sfx.play('gate');
    if (this.str === 1) {
      const lost = Math.min(G.coins, 5); G.coins -= lost;
      const dc = L.entities.find(e => e instanceof DonaCifra && !e.dead);
      say(dc || P, `Hihihi! Onda fraca! Gastou mal, querido! (-${lost} moedas)`, 3);
      floater(P.cx, P.y - 10, `-${lost} moedas`, '#ffcc80');
    }
  }
  update(dt) { this.t += dt; }
  draw(ctx, L) {
    const wy = L.waterY(this.sx);
    if (!this.buoy) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(this.sx, wy + 2, 34, 8, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    // placa flutuante com a força da onda
    const sy = wy - 70 + Math.sin(this.t * 2) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; roundRect(ctx, this.sx - 44, sy, 88, 24, 8); ctx.fill();
    ctx.fillStyle = this.str === 3 ? '#a5d6a7' : this.str === 2 ? '#fff59d' : '#ef9a9a';
    ctx.font = `bold 12px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('Onda ' + '●'.repeat(this.str) + '○'.repeat(3 - this.str), this.sx, sy + 16);
    ctx.textAlign = 'left';
  }
}

const LEVEL2 = {
  id: 2,
  name: 'Ondas Rebeldes do Pecém',
  energia: 'Energia ondamotriz',
  problema: 'As ondas têm muita energia, mas os equipamentos sofrem com corrosão e tempestades, e o custo é alto.',
  solucao: 'Conversores que transformam o sobe e desce das ondas em eletricidade, como boias e colunas de água oscilante.',
  objetivos: [
    `Instale boias (${BUOY_COST} moedas) onde a onda é FORTE (●●●) e pule nelas para ligar o gerador.`,
    'A bolha-escudo (K) protege você e a boia dos raios e das ondas gigantes.',
    'Encha o Medidor de Energia da Cidade até 100%.'
  ],
  inimigos: 'Tormenta e Dona Cifra',
  aliados: 'Dra. Ondina e Seu Boto',
  worldW: 3800,
  colors: {
    skyTopD: '#2f343b', skyTopC: '#1976d2', skyBotD: '#6b7078', skyBotC: '#9fdcff',
    waterD: '#46525a', waterC: '#1e88e5', deepD: '#22292e', deepC: '#0d47a1'
  },
  SPOTS: [[660, 2], [1320, 1], [1980, 3], [2620, 1], [3280, 3]],
  amp(x, t) {
    let a = 5;
    for (const [sx, str] of this.SPOTS) { const d = (x - sx) / 170; a += str * 9 * Math.exp(-d * d); }
    return a * (0.8 + 0.2 * Math.sin(t * 0.6));
  },
  waterY(L, x) { return 400 + this.amp(x, L.t) * Math.sin(0.02 * x - 2.4 * L.t) + 2 * Math.sin(0.05 * x + L.t); },
  update(L, dt) {
    // Verba de emergência da Dra. Ondina para nunca travar o jogo
    L.aidT = (L.aidT || 0) - dt;
    const active = L.movers.filter(m => m instanceof Buoy && !m.dead).length;
    if (G.coins < BUOY_COST && active === 0 && L.aidT <= 0 && !L.completed) {
      L.aidT = 20; G.coins += BUOY_COST;
      toast('Dra. Ondina enviou verba!', `Verba de emergência: +${BUOY_COST} moedas. Agora invista nas ondas fortes!`, '#ff7043');
    }
  },
  build(L) {
    L.spawn = { x: 80, y: 284 };
    if (G.coins < 24) { G.coins = 24; L.startAid = true; }
    const piers = [[0, 520], [800, 1160], [1480, 1820], [2140, 2460], [2780, 3120], [3440, 3800]];
    for (const [a, b] of piers) solid(L, a, 330, b - a, 16, 'pier');
    solid(L, 0, 525, 3800, 15, 'sand');
    // contêineres e plataformas nos píeres
    solid(L, 160, 270, 90, 60, 'container'); solid(L, 380, 290, 70, 40, 'container');
    solid(L, 950, 280, 80, 50, 'container'); ledge(L, 1040, 230, 90, 'plank');
    solid(L, 1600, 270, 90, 60, 'container'); ledge(L, 1700, 240, 90, 'plank');
    solid(L, 2250, 280, 80, 50, 'container'); ledge(L, 2350, 220, 80, 'plank');
    solid(L, 2900, 270, 90, 60, 'container'); ledge(L, 3000, 220, 90, 'plank');
    solid(L, 3560, 280, 80, 50, 'container');

    L.spots = this.SPOTS.map(([x, s]) => new BuoySpot(x, s));
    L.spots.forEach(s => L.entities.push(s));

    L.entities.push(new NPC('bacanga', 30, 280, ['Checkpoint! Bem-vindo ao Pecém, Jaci.'], { checkpoint: true, active: true }));
    L.entities.push(new NPC('ondina', 230, 220, [
      `Jaci! Eu sou a Dra. Ondina, engenheira. Cada boia custa ${BUOY_COST} moedas.`,
      'Veja as placas: instale nos pontos de onda FORTE (●●●). Onda fraca é dinheiro jogado no mar!',
      'Depois de instalar, pule em cima da boia para ligar o gerador.',
      'Raio da Tormenta destrói boia. Proteja-se com a bolha-escudo!',
      'Os equipamentos de ondas sofrem com corrosão e tempestades. Por isso os upgrades da minha loja ajudam.']));
    L.entities.push(new NPC('bacanga', 1500, 280, ['Checkpoint! As ondas mantêm energia até à noite e no inverno.'], { checkpoint: true }));
    L.entities.push(new NPC('bacanga', 2800, 280, ['Checkpoint! Quase lá!'], { checkpoint: true }));
    L.entities.push(new NPC('boto', 1320, 440, [
      'Esse ponto aqui tem onda fraquinha... não vale a moeda.',
      'Cardume passando! Mira longe dos peixes, tá?',
      'Mergulha que tem card de curiosidade no fundo, perto do píer.'], { range: 90, bottom: 525 }));

    L.entities.push(new Tormenta());
    L.entities.push(new DonaCifra(1600, 170), new DonaCifra(3000, 170));

    L.entities.push(new Fauna('peixe', 640, 470, 70), new Fauna('peixe', 1300, 480, 80), new Fauna('peixe', 1990, 470, 70),
      new Fauna('peixe', 2600, 490, 70), new Fauna('peixe', 3300, 470, 70), new Fauna('estrela', 1240, 503, 0));

    addItem(L, 'card', 205, 240, { cardId: 'pecem' });
    addItem(L, 'card', 1180, 500, { cardId: 'desafios' });
    addItem(L, 'card', 3045, 190, { cardId: 'emec' });
    addItem(L, 'lua', 1060, 195);   // Bênção de Jaci
    for (const [x, y] of [[420, 260], [990, 250], [1085, 200], [1745, 210], [2290, 250], [2390, 190], [2950, 240], [3600, 250]]) addItem(L, 'crystal', x, y);
    for (const [x, y] of [[300, 300], [330, 300], [880, 300], [1550, 300], [1770, 300], [2200, 300], [2420, 300], [2840, 300], [3500, 300], [3700, 300], [3740, 300], [1980, 500]]) addItem(L, 'coin', x, y);

    L.cranes = [];
    for (let i = 0; i < 9; i++) L.cranes.push({ x: i * 260 + hashRand(i) * 80, h: 120 + hashRand(i + 4) * 60 });
  },
  hudChips(L) {
    const act = L.movers.filter(m => m instanceof Buoy && !m.dead && m.active).length;
    return [
      { text: `Boias ativas: ${act}`, color: act ? '#a5d6a7' : '#fff' },
      { text: `Boia: ${BUOY_COST} moedas`, color: '#ffe082' },
      { text: 'Onda forte ●●● rende mais', color: '#81d4fa' }
    ];
  },
  drawBg(ctx, L, cam, p) {
    const c = this.colors;
    drawSkyGrad(ctx, mix(c.skyTopD, c.skyTopC, p), mix(c.skyBotD, c.skyBotC, p));
    if (p > 0.6) { ctx.fillStyle = `rgba(255,236,150,${(p - 0.6) * 1.5})`; ctx.beginPath(); ctx.arc(800, 90, 34, 0, Math.PI * 2); ctx.fill(); }
    // nuvens pesadas
    ctx.fillStyle = mix('#3d424a', '#ffffff', p, 0.8);
    for (let i = 0; i < 8; i++) {
      const x = ((i * 190 - cam * 0.15 + L.t * 8) % (W + 300)) - 150, y = 70 + hashRand(i) * 60;
      ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.arc(x + 35, y - 10, 38, 0, Math.PI * 2); ctx.arc(x + 75, y, 28, 0, Math.PI * 2); ctx.fill();
    }
    // guindastes do porto (silhuetas)
    ctx.strokeStyle = mix('#3a3f46', '#546e7a', p); ctx.lineWidth = 6;
    for (const cr of L.cranes) {
      const x = cr.x - cam * 0.35;
      if (x < -150 || x > W + 150) continue;
      ctx.beginPath(); ctx.moveTo(x, 400); ctx.lineTo(x, 400 - cr.h); ctx.lineTo(x + 90, 400 - cr.h); ctx.moveTo(x - 30, 400 - cr.h); ctx.lineTo(x, 400 - cr.h);
      ctx.moveTo(x + 70, 400 - cr.h); ctx.lineTo(x + 70, 400 - cr.h + 50); ctx.stroke();
    }
    ctx.fillStyle = mix('#2f343b', '#37474f', p);
    ctx.fillRect(0, 395, W, 10);
    // chuva
    if (p < 0.8) {
      ctx.strokeStyle = `rgba(200,210,230,${(0.8 - p) * 0.6})`; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 70; i++) {
        const x = (i * 53 + L.t * 120) % W, y = (i * 97 + L.t * 600) % H;
        ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 16);
      }
      ctx.stroke();
    }
  },
  drawSolid(ctx, s, L, p) {
    if (s.style === 'sand') { ctx.fillStyle = mix('#3e3a33', '#c2a878', p); ctx.fillRect(s.x, s.y, s.w, s.h); return; }
    if (s.style === 'container') {
      const cols = ['#c62828', '#1565c0', '#2e7d32', '#ef6c00'];
      ctx.fillStyle = mix('#555', cols[Math.floor(hashRand(s.x) * 4)], p * 0.8 + 0.2); ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
      for (let x = s.x + 8; x < s.x + s.w; x += 10) { ctx.beginPath(); ctx.moveTo(x, s.y + 4); ctx.lineTo(x, s.y + s.h - 4); ctx.stroke(); }
      return;
    }
    // píer de madeira com pilares
    ctx.fillStyle = mix('#3a2f26', '#5d4037', p);
    for (let x = s.x + 20; x < s.x + s.w - 10; x += 70) ctx.fillRect(x, s.y + s.h, 12, H - s.y);
    ctx.fillStyle = mix('#5b4a3a', '#a1887f', p); ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
    for (let x = s.x + 24; x < s.x + s.w; x += 24) { ctx.beginPath(); ctx.moveTo(x, s.y); ctx.lineTo(x, s.y + s.h); ctx.stroke(); }
  }
};

/* =========================================================
   FASE 3 — Fontes hidrotermais (geotermia submarina)
   ========================================================= */
class Vent {
  constructor(x, big) {
    this.x = x; this.big = big; this.cool = 0; this.charging = false; this.charge = 0;
    this.rusty = false; this.spin = 0; this.equipment = true; this.t = rand(0, 5); this.dead = false;
    this.ring = { x: x + 120, y: 395, r: 42 };
    this.w = 1; this.h = 1; this.y = 460;
  }
  canRust() { return true; }
  equipRect() { return { x: this.x + 95, y: 430, w: 50, h: 70 }; }
  plume() {
    const top = (this.big ? 140 : 210) + Math.sin(this.t * 1.6) * 55;
    return { x: this.x - 18, y: top, w: 36, h: 465 - top };
  }
  interactRect() { return { x: this.ring.x - 42, y: this.ring.y - 42, w: 84, h: 84 }; }
  interactLabel() {
    if (this.rusty) return 'Limpar ferrugem da turbina';
    if (this.charging) return null;
    if (this.cool > 0) return 'Fonte recarregando...';
    return 'Coletar calor (ponto seguro)';
  }
  onInteract() {
    const P = G.player;
    if (this.rusty) { this.rusty = false; Sfx.play('gate'); return; }
    if (this.cool > 0) return;
    this.charging = true; this.charge = 0; Sfx.play('charge');
  }
  update(dt, L) {
    this.t += dt;
    this.cool = Math.max(0, this.cool - dt);
    this.spin += (this.cool > 0 ? 9 : 0.4) * dt;
    const P = G.player;
    if (rectsOverlap(P, this.plume()) && hurtPlayer(this) && !L.heatWarned) {
      L.heatWarned = true;
      say(P, 'Quente demais! Só coleto no ponto seguro.', 2.4);
    }
    if (this.charging) {
      if (dist(P.cx, P.cy, this.ring.x, this.ring.y) > this.ring.r + 14) {
        this.charging = false; say(P, 'Saí do ponto seguro, perdi o calor!', 2);
      } else {
        this.charge += dt / 1.8;
        if (this.charge >= 1) {
          this.charging = false; this.cool = 6; L.heatCharges++;
          addEnergy(10, this.ring.x, this.ring.y - 50);
          Sfx.play('pickup');
          burst(this.x + 120, 460, '#ffb74d', 18, 180, -60);
        }
      }
    }
    if (Math.random() < 0.35) L.particles.push({ x: this.x + rand(-10, 10), y: 462, vx: rand(-12, 12), vy: -rand(70, 150), life: 1.8, max: 1.8, color: 'rgba(255,170,80,0.7)', size: rand(2, 5), grav: 0 });
  }
  draw(ctx, L) {
    const p = L.pv, x = this.x;
    // pluma de calor
    const pl = this.plume();
    const g = ctx.createLinearGradient(0, pl.y, 0, pl.y + pl.h);
    g.addColorStop(0, 'rgba(255,120,40,0)'); g.addColorStop(0.4, 'rgba(255,140,60,0.35)'); g.addColorStop(1, 'rgba(255,200,90,0.7)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(pl.x + 8, pl.y + pl.h);
    ctx.quadraticCurveTo(pl.x - 6 + Math.sin(this.t * 3) * 6, pl.y + pl.h / 2, pl.x + 4, pl.y);
    ctx.lineTo(pl.x + pl.w - 4, pl.y);
    ctx.quadraticCurveTo(pl.x + pl.w + 6 + Math.sin(this.t * 3 + 1) * 6, pl.y + pl.h / 2, pl.x + pl.w - 8, pl.y + pl.h);
    ctx.fill();
    // chaminé
    ctx.fillStyle = mix('#2b2730', '#4e342e', p);
    ctx.beginPath(); ctx.moveTo(x - 30, 500); ctx.lineTo(x - 14, 462); ctx.lineTo(x + 14, 462); ctx.lineTo(x + 30, 500); ctx.fill();
    ctx.fillStyle = mix('#8a4b20', '#ff9800', p); ctx.fillRect(x - 14, 460, 28, 5);
    // cano até a turbina
    ctx.fillStyle = '#546e7a'; ctx.fillRect(x + 20, 478, 80, 8);
    // turbina de vapor
    const tx = x + 120, ty = 470;
    ctx.fillStyle = '#37474f'; roundRect(ctx, tx - 26, ty - 18, 52, 48, 6); ctx.fill();
    ctx.save(); ctx.translate(tx, ty + 4); ctx.rotate(this.spin);
    ctx.fillStyle = this.cool > 0 ? '#ffd54f' : '#90a4ae';
    for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); ctx.fillRect(-2, -16, 4, 13); }
    ctx.restore();
    if (this.rusty) {
      ctx.fillStyle = 'rgba(181,84,31,0.9)';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(tx - 18 + hashRand(i + x) * 36, ty - 10 + hashRand(i + 2 + x) * 36, 6, 0, Math.PI * 2); ctx.fill(); }
    }
    if (this.cool > 0) { ctx.fillStyle = '#ffb74d'; ctx.fillRect(tx - 24, ty + 32, 48 * (this.cool / 6), 4); }
  }
  // desenhado por cima da escuridão para ficar visível
  drawGlow(ctx) {
    const r = this.ring;
    ctx.save();
    ctx.strokeStyle = this.cool > 0 ? 'rgba(255,183,77,0.6)' : 'rgba(105,240,174,0.9)';
    ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -this.t * 20;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    if (this.charging) {
      ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.charge); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(105,240,174,0.9)'; ctx.font = `bold 11px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('ponto seguro', r.x, r.y - r.r - 8);
    ctx.textAlign = 'left';
    const g = ctx.createRadialGradient(this.x, 460, 4, this.x, 460, 90);
    g.addColorStop(0, 'rgba(255,150,60,0.45)'); g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(this.x, 460, 90, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

const LEVEL3 = {
  id: 3,
  name: 'O Abismo Quente das Fontes',
  energia: 'Geotermia submarina',
  problema: 'A geotermia funciona 24 horas e independe do clima, mas só é viável onde há atividade geotérmica. O potencial geotérmico do Brasil é baixo.',
  solucao: 'Aproveitar o calor do interior da Terra. No fundo do mar existem fontes hidrotermais, perto das dorsais oceânicas — com ecossistemas sensíveis.',
  objetivos: [
    'Colete calor nos PONTOS SEGUROS (círculos verdes) com Agir (E) para girar as turbinas.',
    'Fuja das plumas quentes e limpe as Manchas sem acertar os organismos coloridos.',
    'Encha o Medidor de Energia da Cidade até 100%.'
  ],
  inimigos: 'Mancha (e a volta do Seu Ferrugem)',
  aliados: 'Seu Boto e Prof. Bacanga',
  worldW: 3400,
  waterY() { return -9999; },   // tudo submerso
  build(L) {
    L.spawn = { x: 70, y: 420 };
    L.heatCharges = 0;
    solid(L, 0, 0, 3400, 40, 'rock'); solid(L, 0, 500, 3400, 40, 'rock');
    for (const r of [[430, 40, 80, 150], [900, 330, 120, 170], [1150, 40, 100, 190], [1650, 300, 140, 200], [1950, 40, 90, 200], [2380, 320, 130, 180], [2680, 40, 100, 170], [3150, 290, 120, 210]]) solid(L, r[0], r[1], r[2], r[3], 'rock');
    ledge(L, 260, 330, 100, 'rockledge'); ledge(L, 1350, 250, 100, 'rockledge'); ledge(L, 2850, 260, 100, 'rockledge');

    L.vents = [new Vent(650, false), new Vent(1400, false), new Vent(2150, true), new Vent(2900, true)];
    L.vents.forEach(v => { L.entities.push(v); solid(L, v.x - 22, 466, 44, 34, 'chimney'); });

    L.currents.push({ x: 1850, y: 40, w: 450, h: 460, fx: 0, fy: 110 });
    L.currents.push({ x: 2520, y: 40, w: 330, h: 460, fx: -90, fy: 50 });

    L.entities.push(new NPC('bacanga', 30, 450, ['Checkpoint! Aqui embaixo a pressão é grande.'], { checkpoint: true, active: true }));
    L.entities.push(new NPC('bacanga', 1280, 450, ['Checkpoint! A geotermia opera 24 horas e independe do clima.'], { checkpoint: true }));
    L.entities.push(new NPC('bacanga', 2560, 450, ['Checkpoint! Correntes fortes por aqui. Força, Jaci!'], { checkpoint: true }));
    L.entities.push(new NPC('boto', 190, 230, [
      'Curiosidade: o potencial geotérmico do Brasil é baixo. Mas o fundo do mar tem fontes hidrotermais!',
      'Esses bichinhos coloridos vivem num ecossistema sensível. Mira com carinho!',
      'Colete calor só nos círculos verdes. Dentro da pluma você vira camarão cozido!',
      'A Mancha sujou tudo. Limpe e as fontes voltam a brilhar.'], { range: 60 }));

    for (const [x, y] of [[850, 200], [1250, 300], [1760, 180], [2100, 250], [2620, 200], [3000, 230]]) L.entities.push(new Mancha(x, y));
    L.entities.push(new Ferrugem(1655, 1785, 300));

    for (const v of L.vents) {
      L.entities.push(new Fauna('tubo', v.x - 82, 460), new Fauna('anemona', v.x + 175, 476));
    }
    L.entities.push(new Fauna('aguaviva', 1050, 220), new Fauna('aguaviva', 1820, 260), new Fauna('aguaviva', 2480, 200), new Fauna('aguaviva', 3300, 150));
    L.entities.push(new Fauna('peixe', 600, 300, 120), new Fauna('peixe', 2000, 380, 100));

    addItem(L, 'card', 1100, 455, { cardId: 'geo' });
    addItem(L, 'card', 2250, 90, { cardId: 'hidro' });
    addItem(L, 'card', 3320, 240, { cardId: 'pequeno' });
    addItem(L, 'lua', 2862, 226);   // Bênção de Jaci
    for (const [x, y] of [[310, 300], [560, 230], [1000, 260], [1400, 220], [1720, 260], [2050, 320], [2620, 270], [2900, 225]]) addItem(L, 'crystal', x, y);
    for (const [x, y] of [[400, 450], [1220, 450], [1550, 120], [2300, 450], [2780, 450], [3080, 120], [3330, 450], [800, 100]]) addItem(L, 'coin', x, y);
  },
  hudChips(L) {
    const P = G.player;
    const pressure = P && P.cx > 1800 ? 'ALTA' : 'normal';
    const left = L.entities.filter(e => e instanceof Mancha && !e.dead).length;
    return [
      { text: `Cargas de calor: ${L.heatCharges}`, color: '#ffcc80' },
      { text: `Pressão: ${pressure}`, color: pressure === 'ALTA' ? '#ef9a9a' : '#b3e5fc' },
      { text: `Manchas de óleo: ${left}`, color: left ? '#e0e0e0' : '#a5d6a7' }
    ];
  },
  drawBg(ctx, L, cam, p) {
    drawSkyGrad(ctx, mix('#05070d', '#0b3a5c', p), mix('#0d1117', '#071d33', p));
    // rochas ao fundo
    ctx.fillStyle = mix('#0f1118', '#14304a', p);
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 30) ctx.lineTo(x, 300 + Math.sin((x + cam * 0.3) * 0.013) * 60 + Math.sin((x + cam * 0.3) * 0.05) * 15);
    ctx.lineTo(W, H); ctx.fill();
    // partículas em suspensão
    ctx.fillStyle = `rgba(180,220,255,${0.15 + p * 0.2})`;
    for (let i = 0; i < 40; i++) {
      const x = (i * 131 - cam * 0.6 + 2000) % W, y = (i * 71 + L.t * 10) % H;
      ctx.fillRect(x, y, 2, 2);
    }
  },
  drawSolid(ctx, s, L, p) {
    if (s.style === 'chimney') return; // desenhado pela fonte
    ctx.fillStyle = mix('#22222b', '#3e2f52', p); ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = mix('#2e2e3a', '#4a6b8a', p);
    if (s.y > 100) ctx.fillRect(s.x, s.y, s.w, 5); else ctx.fillRect(s.x, s.y + s.h - 5, s.w, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < s.w / 30; i++) { ctx.beginPath(); ctx.arc(s.x + 15 + i * 30, s.y + s.h / 2 + hashRand(s.x + i) * 30 - 15, 6, 0, Math.PI * 2); ctx.fill(); }
  },
  drawOverlay(ctx, L, cam, p) {
    // Água/escuridão do abismo, com a luz da Jaci
    const P = G.player;
    const dark = 0.86 * (1 - p) + 0.12;
    const g = ctx.createRadialGradient(P.cx, P.cy, 40, P.cx, P.cy, 300);
    g.addColorStop(0, 'rgba(2,6,14,0)');
    g.addColorStop(1, `rgba(2,6,14,${dark})`);
    ctx.fillStyle = g; ctx.fillRect(cam, 0, W, H);
    for (const v of L.vents) v.drawGlow(ctx);
    // correntes visíveis
    ctx.strokeStyle = 'rgba(150,200,255,0.25)'; ctx.lineWidth = 2;
    for (const c of L.currents) {
      for (let i = 0; i < 14; i++) {
        const x = c.x + (i * 37 % c.w), y = c.y + ((i * 59 + L.t * (Math.abs(c.fy) + Math.abs(c.fx))) % c.h);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + c.fx * 0.15, y + c.fy * 0.15); ctx.stroke();
      }
    }
  }
};

/* =========================================================
   FASE 4 — A Torre do Barão Carbono (chefão)
   ========================================================= */
const LEVEL4 = {
  id: 4,
  name: 'A Torre do Barão Carbono',
  energia: 'Chefão: maré + ondas + geotermia',
  problema: 'A dependência de combustível fóssil deixa cidades vulneráveis a crises de preço e de abastecimento. O Barão quer São Luís para sempre refém do diesel.',
  solucao: 'Usar o conhecimento sobre as energias do oceano! Cada braço de poder do Barão cai com respostas certas.',
  objetivos: [
    'Desvie dos carimbos, das moedas e do óleo do Barão.',
    'Na hora da pergunta, suba nas plataformas e acerte com o jato (J) a bolha da resposta certa.',
    'Derrube os 3 braços para acender São Luís.'
  ],
  inimigos: 'Barão Carbono',
  aliados: 'Todo mundo torcendo por você!',
  worldW: W,
  extraCards: 2,
  build(L) {
    L.spawn = { x: 90, y: 424 };
    L.cityLit = 0;
    solid(L, 0, 470, W, 70, 'roof');
    ledge(L, 120, 370, 200, 'metal'); ledge(L, 640, 370, 200, 'metal'); ledge(L, 380, 280, 200, 'metal');
    L.boss = new Barao();
    L.entities.push(L.boss);
    L.city = [];
    for (let i = 0, x = -10; x < W + 20; i++) {
      const w = 40 + hashRand(i + 3) * 55, h = 70 + hashRand(i + 11) * 150;
      const wins = [];
      for (let r = 0; r < Math.floor(h / 24); r++) for (let c = 0; c < Math.floor(w / 16); c++) wins.push({ x: 5 + c * 16, y: 8 + r * 24, th: hashRand(i * 13 + r * 5 + c) });
      L.city.push({ x, w, h, wins, kind: hashRand(i + 99) < 0.4 ? 'casa' : 'predio' });
      x += w + 3;
    }
  },
  update(L) {
    if (L.boss.phase === 'dead') L.cityLit = 3;
  },
  hudChips(L) {
    return L.boss.arms.map(a => ({ text: `${a.name}: ${a.hp > 0 ? 'de pé' : 'derrubado ✔'}`, color: a.hp > 0 ? '#ef9a9a' : '#a5d6a7' }))
      .concat([{ text: 'J = jato · K = escudo', color: '#b3e5fc' }]);
  },
  drawBg(ctx, L, cam, p) {
    drawSkyGrad(ctx, mix('#0b0d1a', '#1a3a6e', p), mix('#3a2a4a', '#ffb74d', p));
    ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - p)})`;
    for (let i = 0; i < 60; i++) ctx.fillRect(hashRand(i) * W, hashRand(i + 70) * 260, 2, 2);
    // São Luís ao fundo: cada braço derrubado acende um terço da cidade
    const lit = L.cityLit;
    for (const b of L.city) {
      const section = Math.floor(clamp(b.x + b.w / 2, 0, W - 1) / (W / 3));
      const on = section < lit;
      const base = 470;
      ctx.fillStyle = on ? (b.kind === 'casa' ? '#e9a35b' : '#4f5b7a') : '#1d1f2b';
      ctx.fillRect(b.x, base - b.h, b.w, b.h);
      if (b.kind === 'casa') { ctx.fillStyle = on ? '#b5452a' : '#15161f'; ctx.beginPath(); ctx.moveTo(b.x - 3, base - b.h); ctx.lineTo(b.x + b.w / 2, base - b.h - 12); ctx.lineTo(b.x + b.w + 3, base - b.h); ctx.fill(); }
      for (const w of b.wins) {
        ctx.fillStyle = on && w.th < 0.85 ? '#ffe082' : '#272a38';
        ctx.fillRect(b.x + w.x, base - b.h + w.y, 8, 12);
      }
    }
    // torre da Petrolândia (atrás do Barão)
    ctx.fillStyle = '#20232b'; ctx.fillRect(400, 250, 160, 220);
    ctx.fillStyle = '#2e323d'; ctx.fillRect(390, 245, 180, 10);
    ctx.fillStyle = '#ffb300'; ctx.font = `bold 13px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('PETROLÂNDIA S.A.', 480, 290); ctx.textAlign = 'left';
    // chaminés com fumaça
    for (const cx of [60, 900]) {
      ctx.fillStyle = '#2b2b33'; ctx.fillRect(cx - 12, 300, 24, 170);
      for (let i = 0; i < 5; i++) {
        const t = (L.t * 0.5 + i * 0.2) % 1;
        ctx.fillStyle = `rgba(70,70,70,${0.5 * (1 - t) * (1 - p)})`;
        ctx.beginPath(); ctx.arc(cx + Math.sin(t * 6 + i) * 10, 295 - t * 120, 12 + t * 20, 0, Math.PI * 2); ctx.fill();
      }
    }
  },
  drawSolid(ctx, s, L, p) {
    ctx.fillStyle = '#2b2b33'; ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = '#454552'; ctx.fillRect(s.x, s.y, s.w, 6);
    ctx.strokeStyle = '#555'; ctx.lineWidth = 2;
    for (let x = s.x + 10; x < s.x + s.w; x += 30) { ctx.beginPath(); ctx.moveTo(x, s.y - 18); ctx.lineTo(x, s.y); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(s.x, s.y - 18); ctx.lineTo(s.x + s.w, s.y - 18); ctx.stroke();
  },
  drawScreen(ctx, L) { L.boss.drawPanel(ctx); }
};

const LEVELS = [LEVEL1, LEVEL2, LEVEL3, LEVEL4];

function createLevel(i) {
  const def = LEVELS[i];
  const L = {
    def, idx: i, t: 0, energy: 0, pv: 0, lives: 3,
    solids: [], oneways: [], movers: [], entities: [], items: [],
    shots: [], eshots: [], particles: [], floaters: [], bubbles: [],
    slowZones: [], currents: [], respawns: [],
    camX: 0, shake: 0, flash: 0, completed: false, celebrate: 0,
    spawn: { x: 60, y: 400 }, cardsTotal: 0, cardsFound: 0, faunaHits: 0,
    worldW: def.worldW, prompt: null, toast: null
  };
  L.waterY = x => (def.waterY ? def.waterY(L, x) : 99999);
  G.L = L; // alguns construtores consultam G.L
  def.build(L);
  L.checkpoint = { x: L.spawn.x, y: L.spawn.y };
  L.cardsTotal = L.items.filter(it => it.type === 'card').length + (def.extraCards || 0);
  return L;
}
