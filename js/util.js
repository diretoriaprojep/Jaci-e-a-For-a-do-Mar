'use strict';
/* =========================================================
   util.js — funções utilitárias compartilhadas por todo o jogo
   ========================================================= */

// Resolução lógica do jogo (o canvas é escalado para caber na tela)
const W = 960, H = 540;
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function approach(v, target, step) { return v < target ? Math.min(v + step, target) : Math.max(v - step, target); }
function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}
function distToRect(px, py, r) {
  const dx = Math.max(r.x - px, 0, px - (r.x + r.w));
  const dy = Math.max(r.y - py, 0, py - (r.y + r.h));
  return Math.hypot(dx, dy);
}

// Número pseudoaleatório determinístico (para cenários que não "piscam")
function hashRand(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// ---------- Cores: interpolação entre "poluído" e "limpo" ----------
const _rgbCache = {};
function hexRgb(h) {
  if (_rgbCache[h]) return _rgbCache[h];
  const s = h.replace('#', '');
  const v = [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  _rgbCache[h] = v;
  return v;
}
function mix(a, b, t, alpha) {
  t = clamp(t, 0, 1);
  const A = hexRgb(a), B = hexRgb(b);
  const r = Math.round(lerp(A[0], B[0], t)), g = Math.round(lerp(A[1], B[1], t)), bl = Math.round(lerp(A[2], B[2], t));
  return alpha === undefined ? `rgb(${r},${g},${bl})` : `rgba(${r},${g},${bl},${alpha})`;
}

// ---------- Desenho ----------
function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function wrapText(ctx, text, maxW) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
function drawStar(ctx, x, y, r, fill) {
  // fill: 0..1 (estrela parcialmente preenchida)
  const path = () => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 === 0 ? r : r * 0.45;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  };
  path(); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fill();
  if (fill > 0) {
    ctx.save(); path(); ctx.clip();
    ctx.fillStyle = '#ffd54f'; ctx.fillRect(x - r, y - r, 2 * r * clamp(fill, 0, 1), 2 * r);
    ctx.restore();
  }
  path(); ctx.strokeStyle = 'rgba(255,213,79,0.9)'; ctx.lineWidth = 1.2; ctx.stroke();
}
function drawHeart(ctx, x, y, s, full) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.65, x, y + s * 0.8, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.65, x + s * 0.5, y + s * 0.35);
  ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.35);
  ctx.fillStyle = full ? '#ff5c7a' : 'rgba(255,255,255,0.15)';
  ctx.fill();
  ctx.strokeStyle = full ? '#ffc1cc' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.2; ctx.stroke();
}

// ---------- Salvamento (localStorage com try/catch) ----------
const Save = {
  get(k, def) {
    try { const v = localStorage.getItem('jaci_' + k); return v == null ? def : JSON.parse(v); }
    catch (e) { return def; }
  },
  set(k, v) {
    try { localStorage.setItem('jaci_' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: segue o jogo */ }
  }
};

// Escapa texto para inserir em HTML com segurança
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
