'use strict';
/* =========================================================
   ui.js — entrada (teclado/toque), HUD, menus, loja, álbum
   ========================================================= */

// ---------- Entrada ----------
const Input = (() => {
  const MAP = {
    ArrowLeft: ['left'], KeyA: ['left'], ArrowRight: ['right'], KeyD: ['right'],
    ArrowUp: ['jump', 'up'], KeyW: ['jump', 'up'], ArrowDown: ['down'], KeyS: ['down'],
    Space: ['jump'], KeyZ: ['attack'], KeyJ: ['attack'], KeyX: ['shield'], KeyK: ['shield'],
    KeyE: ['interact'], KeyL: ['interact'], KeyP: ['pause'], Escape: ['pause']
  };
  const keys = {}, touch = {};
  let queued = {}; // teclas apertadas desde o último quadro
  let usingTouch = false;

  addEventListener('keydown', e => {
    Sfx.init();
    const a = MAP[e.code];
    if (!a) return;
    if (G.state === 'play') e.preventDefault();
    a.forEach(x => { if (!e.repeat) queued[x] = true; keys[x] = true; });
  });
  addEventListener('keyup', e => {
    const a = MAP[e.code];
    if (a) a.forEach(x => (keys[x] = false));
  });
  addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    for (const k in touch) touch[k] = false;
  });

  return {
    down(a) { return !!(keys[a] || touch[a]); },
    hit(a) { return !!queued[a]; },
    setTouch(a, v) { usingTouch = true; touch[a] = v; if (v) queued[a] = true; },
    isTouch() { return usingTouch; },
    endFrame() { queued = {}; },
    clear() { queued = {}; for (const k in keys) keys[k] = false; for (const k in touch) touch[k] = false; }
  };
})();

// ---------- Interface ----------
const UI = {
  el: null,

  init() {
    this.el = document.getElementById('overlay');

    // Botões de toque (multitoque: cada botão cuida do próprio dedo)
    document.querySelectorAll('#touch [data-act]').forEach(btn => {
      const act = btn.dataset.act;
      const set = v => e => {
        e.preventDefault();
        Sfx.init();
        Input.setTouch(act, v);
        btn.classList.toggle('on', v);
      };
      btn.addEventListener('touchstart', set(true), { passive: false });
      btn.addEventListener('touchend', set(false), { passive: false });
      btn.addEventListener('touchcancel', set(false), { passive: false });
      btn.addEventListener('mousedown', set(true));
      btn.addEventListener('mouseup', set(false));
      btn.addEventListener('mouseleave', set(false));
    });

    document.getElementById('btn-pause').addEventListener('click', () => { Sfx.init(); if (G.state === 'play') togglePause(); });
    document.getElementById('btn-sound').addEventListener('click', () => { Sfx.init(); UI.toggleSound(); });
    this.refreshSoundBtn();
    addEventListener('pointerdown', () => Sfx.init(), { once: false });
  },

  isTouchDevice() {
    return ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  },

  setPlaying(on) {
    document.getElementById('touch').classList.toggle('hidden', !(on && this.isTouchDevice()));
    document.getElementById('topbtns').classList.toggle('hidden', !on);
  },

  toggleSound() {
    Sfx.setEnabled(!Sfx.isEnabled());
    if (Sfx.isEnabled() && G.state === 'play' && !G.paused) Sfx.startMusic(G.levelIndex);
    if (Sfx.isEnabled() && G.state === 'menu') Sfx.startMusic(4);
    this.refreshSoundBtn();
    const sb = document.getElementById('b-sound');
    if (sb) sb.textContent = 'Som: ' + (Sfx.isEnabled() ? 'ligado' : 'desligado');
  },
  refreshSoundBtn() {
    const b = document.getElementById('btn-sound');
    b.textContent = Sfx.isEnabled() ? '♪' : '✕♪';
    b.title = Sfx.isEnabled() ? 'Som ligado' : 'Som desligado';
  },

  show(html, cls) {
    this.el.innerHTML = `<div class="panel ${cls || ''}">${html}</div>`;
    this.el.classList.remove('hidden');
    this.el.scrollTop = 0;
    const first = this.el.querySelector('button.primary') || this.el.querySelector('button');
    if (first && !this.isTouchDevice()) setTimeout(() => first.focus(), 30);
  },
  hide() { this.el.classList.add('hidden'); this.el.innerHTML = ''; },
  on(id, fn) {
    const b = document.getElementById(id);
    if (b) b.addEventListener('click', () => { Sfx.init(); Sfx.play('click'); fn(); });
  },

  // ---------- Telas ----------
  menu() {
    G.state = 'menu';
    this.setPlaying(false);
    Sfx.startMusic(4);
    const best = Save.get('best', null);
    this.show(`
      <h1 class="logo">Jaci <small>e a</small> Força do Mar</h1>
      <p class="tag">“Dá pra acender uma cidade inteira só com a força do oceano?”</p>
      <div class="btns col">
        <button class="btn primary" id="b-play">▶ Jogar</button>
        <button class="btn" id="b-album">Álbum de curiosidades (${G.cards.size}/${CARDS.length})</button>
        <button class="btn" id="b-sound">Som: ${Sfx.isEnabled() ? 'ligado' : 'desligado'}</button>
      </div>
      ${best != null ? `<p class="small">Sua melhor nota: <b>${best}</b></p>` : ''}
      <p class="small">Um jogo educativo sobre energia maremotriz, ondamotriz e geotermia submarina.</p>
      <p class="ods small"><b>ODS 7</b> · Energia limpa e acessível</p>`, 'menu');
    this.on('b-play', () => newGame());
    this.on('b-album', () => this.album(() => this.menu()));
    document.getElementById('b-sound').addEventListener('click', () => { Sfx.init(); this.toggleSound(); });
  },

  tutorial(next) {
    G.state = 'tutorial';
    this.show(`
      <h2>Como jogar</h2>
      <p>São Luís apagou! O <b>Barão Carbono</b> engavetou os projetos de energia limpa. Ajude <b>Jaci</b>, o super-herói do mar, a religar a cidade com a força do oceano.</p>
      <div class="cols">
        <div>
          <h3>Teclado</h3>
          <ul class="keys">
            <li><kbd>←</kbd><kbd>→</kbd> ou <kbd>A</kbd><kbd>D</kbd> andar / nadar</li>
            <li><kbd>Espaço</kbd> pular · na água: <b>impulso de corrente</b></li>
            <li><kbd>J</kbd> jato d'água (ataque)</li>
            <li><kbd>K</kbd> bolha-escudo (defesa curta)</li>
            <li><kbd>E</kbd> interagir (comportas, boias, aliados)</li>
            <li><kbd>↓</kbd> mergulhar / descer de plataforma · <kbd>P</kbd> pausa</li>
          </ul>
        </div>
        <div>
          <h3>Celular</h3>
          <p>Use os botões na tela: ◀ ▶ ▼, <b>Pular</b>, <b>Jato</b>, <b>Escudo</b> e <b>Agir</b>. Jogue com o celular deitado!</p>
          <h3>Objetivo</h3>
          <p>Encha o <b>Medidor de Energia da Cidade</b> até 100%. Inimigos drenam a energia.</p>
        </div>
      </div>
      <p class="tip">🌿 <b>Selo Ambiental:</b> não acerte peixes, caranguejos nem a vida marinha com o jato — isso baixa sua nota final!</p>
      <div class="btns"><button class="btn primary" id="b-ok">Entendi, bora!</button></div>`);
    this.on('b-ok', next);
  },

  intro(i) {
    G.state = 'intro';
    this.setPlaying(false);
    const d = LEVELS[i];
    this.show(`
      <div class="lvl-num">Fase ${d.id} de 4</div>
      <h2 class="lvl-name">${esc(d.name)}</h2>
      <span class="badge">${esc(d.energia)}</span>
      <div class="cols">
        <div><h3>Problema real</h3><p>${esc(d.problema)}</p></div>
        <div><h3>Solução</h3><p>${esc(d.solucao)}</p></div>
      </div>
      <h3>Objetivos</h3>
      <ul>${d.objetivos.map(o => `<li>${esc(o)}</li>`).join('')}</ul>
      <p class="small"><b>Inimigos:</b> ${esc(d.inimigos)} · <b>Aliados:</b> ${esc(d.aliados)}${G.hasTurtle ? ' e a tartaruga Mirim' : ''}</p>
      <p class="ods"><b>ODS 7 · Energia limpa e acessível:</b> cada fase vencida leva energia limpa, confiável e acessível a mais um pedaço de São Luís.</p>
      <div class="btns"><button class="btn primary" id="b-go">Bora, Jaci!</button></div>`, 'intro');
    this.on('b-go', () => startLevel(i));
  },

  pause() {
    this.show(`
      <h2>Pausado</h2>
      <p>Jaci aproveitou para arrumar o topete.</p>
      <div class="btns col">
        <button class="btn primary" id="p-cont">Continuar</button>
        <button class="btn" id="p-sound">Som: ${Sfx.isEnabled() ? 'ligado' : 'desligado'}</button>
        <button class="btn" id="p-help">Controles</button>
        <button class="btn" id="p-menu">Sair para o menu</button>
      </div>`);
    this.on('p-cont', () => togglePause());
    document.getElementById('p-sound').addEventListener('click', e => {
      Sfx.init(); Sfx.setEnabled(!Sfx.isEnabled()); this.refreshSoundBtn();
      e.target.textContent = 'Som: ' + (Sfx.isEnabled() ? 'ligado' : 'desligado');
    });
    this.on('p-help', () => this.show(`
      <h2>Controles</h2>
      <ul class="keys">
        <li><kbd>←</kbd><kbd>→</kbd> andar · <kbd>Espaço</kbd> pular / impulso na água · <kbd>↓</kbd> mergulhar</li>
        <li><kbd>J</kbd> jato d'água · <kbd>K</kbd> bolha-escudo · <kbd>E</kbd> interagir · <kbd>P</kbd> pausa</li>
      </ul>
      <div class="btns"><button class="btn primary" id="p-back">Voltar</button></div>`) || this.on('p-back', () => this.pause()));
    this.on('p-menu', () => { G.paused = false; Sfx.stopMusic(); this.menu(); });
  },

  levelClear(L, next) {
    const d = L.def;
    this.show(`
      <div class="lvl-num">Fase ${d.id} concluída!</div>
      <h2>${d.id < 4 ? 'Mais um pedaço de São Luís acendeu!' : 'São Luís está totalmente acesa!'}</h2>
      <ul class="stats">
        <li>Energia da cidade: <b>100%</b></li>
        <li>Cards de curiosidade achados: <b>${L.cardsFound}/${L.cardsTotal}</b></li>
        <li>Vidas restantes: <b>${Math.max(0, L.lives)}</b> de 3</li>
        <li>Fauna atingida nesta fase: <b>${L.faunaHits}</b> ${L.faunaHits === 0 ? '— selo intacto! 🌿' : ''}</li>
        <li>Bônus de conclusão: <b>+15 moedas</b></li>
        ${L.mangue !== undefined ? `<li>Mudas de mangue plantadas: <b>${L.mangue}/3</b></li>` : ''}
        <li>ODS 7: <b>mais um pedaço da cidade com energia limpa ✔</b></li>
      </ul>
      <p>Agora, o quiz do Prof. Bacanga!</p>
      <div class="btns"><button class="btn primary" id="lc-next">Ir para o quiz</button></div>`);
    this.on('lc-next', next);
  },

  shop(next) {
    G.state = 'shop';
    const ITEMS = [
      { id: 'anticorrosao', name: 'Revestimento anticorrosão', cost: 25, desc: 'Seu Ferrugem fica fraco (cai com 1 jato) e as gotas dele não enferrujam mais seus equipamentos.' },
      { id: 'boias', name: 'Boias melhores', cost: 25, desc: 'Boias reforçadas aguentam o dobro de raios da Tormenta.' },
      { id: 'escudo', name: 'Escudo extra', cost: 20, desc: 'A bolha-escudo dura mais e recarrega mais rápido.' }
    ];
    const render = () => {
      this.show(`
        <div class="qhead"><span class="npc-tag ondina">Dra. Ondina</span> Loja de upgrades</div>
        <h2>“Investir bem é metade da engenharia!”</h2>
        <p class="coins">Orçamento: <b>${G.coins}</b> moedas</p>
        <div class="shop">
          ${ITEMS.map(it => {
            const owned = G.upgrades[it.id];
            const can = !owned && G.coins >= it.cost;
            return `<div class="shop-item ${owned ? 'owned' : ''}">
              <h3>${esc(it.name)}</h3><p>${esc(it.desc)}</p>
              <button class="btn ${can ? 'primary' : ''}" data-buy="${it.id}" ${can ? '' : 'disabled'}>
                ${owned ? 'Instalado ✔' : `Comprar · ${it.cost} moedas`}</button></div>`;
          }).join('')}
        </div>
        <div class="btns"><button class="btn primary" id="s-next">Seguir para a próxima fase</button></div>`, 'shop-panel');
      this.el.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
        const it = ITEMS.find(x => x.id === b.dataset.buy);
        if (G.coins >= it.cost && !G.upgrades[it.id]) {
          G.coins -= it.cost; G.upgrades[it.id] = true; Sfx.play('coin'); render();
        }
      }));
      this.on('s-next', next);
    };
    render();
  },

  album(back) {
    G.state = G.state === 'menu' ? 'menu' : G.state;
    this.show(`
      <h2>Álbum de curiosidades</h2>
      <p class="small">${G.cards.size} de ${CARDS.length} cards encontrados. Os cards ficam salvos neste navegador.</p>
      <div class="album">
        ${CARDS.map(c => G.cards.has(c.id)
          ? `<div class="card"><div class="card-f">Fase ${c.fase}</div><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></div>`
          : `<div class="card locked"><div class="card-f">Fase ${c.fase}</div><h3>???</h3><p>Card ainda não encontrado. Explore a fase ${c.fase}!</p></div>`).join('')}
      </div>
      <div class="btns"><button class="btn primary" id="al-back">Voltar</button></div>`, 'wide');
    this.on('al-back', back);
  },

  gameOver() {
    this.setPlaying(false);
    this.show(`
      <h2>Fim de jogo!</h2>
      <p>Jaci ficou sem fôlego... mas herói do mar não desiste: ele volta com o topete ainda mais armado.</p>
      <p class="small">Dica: a <b>bolha-escudo</b> (K) bloqueia raios, ondas gigantes e projéteis.</p>
      <div class="btns col">
        <button class="btn primary" id="go-retry">Tentar a fase de novo</button>
        <button class="btn" id="go-menu">Voltar ao menu</button>
      </div>`);
    this.on('go-retry', () => retryLevel());
    this.on('go-menu', () => this.menu());
  },

  victory() {
    G.state = 'victory';
    this.setPlaying(false);
    Sfx.startMusic(4);
    const quizPct = G.quizTotal ? G.quizCorrect / G.quizTotal : 0;
    const seloPct = G.selo / 100;
    const vidaPct = Math.max(0, 1 - G.livesLost / 12);
    const nota = Math.round((quizPct * 0.45 + seloPct * 0.35 + vidaPct * 0.2) * 100) / 10;
    const titulo = nota >= 9 ? 'Lenda dos Mares' : nota >= 7 ? 'Guardião da Maré' : nota >= 5 ? 'Aprendiz de Corrente' : 'Marinheiro de Primeira Viagem';
    const best = Save.get('best', 0);
    if (nota > best) Save.set('best', nota);
    this.show(`
      <h1 class="logo">São Luís acesa!</h1>
      <p class="tag">Jaci religou a cidade com a força do oceano. “Nem molhei o cabelo. Mentira, molhei.”</p>
      <div class="final">
        <div class="nota"><span>Nota final</span><b>${nota.toFixed(1)}</b><em>${titulo}</em></div>
        <ul class="stats">
          <li>Energia gerada: <b>4 de 4 fases a 100%</b></li>
          <li>Selo Ambiental: <b>${(G.selo / 20).toFixed(1)} de 5 estrelas</b></li>
          <li>Acertos nos quizzes: <b>${G.quizCorrect}/${G.quizTotal}</b></li>
          <li>Vidas perdidas: <b>${G.livesLost}</b></li>
          <li>Cards no álbum: <b>${G.cards.size}/${CARDS.length}</b></li>
        </ul>
      </div>
      <div class="ods-box">
        <b>Missão ODS 7 cumprida!</b> São Luís trocou o diesel do Barão por energia limpa, confiável e acessível vinda do mar — o objetivo da ODS 7 da ONU.
        ${G.hasTurtle ? '<br>A tartaruga <b>Mirim</b>, resgatada da rede no Bacanga, acompanhou você do começo ao fim. 🐢' : ''}
      </div>
      <h3>O que você aprendeu</h3>
      <ul class="learn">${SUMMARY.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      <div class="btns">
        <button class="btn primary" id="v-menu">Voltar ao menu</button>
        <button class="btn" id="v-album">Ver álbum</button>
      </div>`, 'wide');
    this.on('v-menu', () => this.menu());
    this.on('v-album', () => this.album(() => this.victory()));
  },

  // ---------- HUD (desenhado no canvas) ----------
  drawHUD(ctx) {
    const L = G.L;
    if (!L) return;
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(6,18,32,0.82)';
    ctx.fillRect(0, 0, W, 46);

    // Nome da fase
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(`Fase ${L.def.id}`, 12, 14);
    ctx.fillStyle = '#9fd8ff';
    ctx.font = `13px ${FONT}`;
    let nm = L.def.name;
    while (ctx.measureText(nm).width > 280 && nm.length > 4) nm = nm.slice(0, -2);
    if (nm !== L.def.name) nm += '…';
    ctx.fillText(nm, 12, 33);

    // Medidor de energia
    const bx = 310, by = 22, bw = 210, bh = 16;
    ctx.fillStyle = '#cfe8ff'; ctx.font = `11px ${FONT}`;
    ctx.fillText('ENERGIA DA CIDADE', bx, 11);
    // Missão 5: selo da ODS 7
    roundRect(ctx, bx + 150, 3, 60, 15, 7); ctx.fillStyle = '#fcc30b'; ctx.fill();
    ctx.fillStyle = '#10202e'; ctx.font = `bold 10px ${FONT}`; ctx.fillText('ODS 7 ☀', bx + 157, 11);
    roundRect(ctx, bx, by, bw, bh, 8); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
    const e = clamp(L.energy / 100, 0, 1);
    if (e > 0) {
      const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      g.addColorStop(0, '#ffb300'); g.addColorStop(1, '#fff176');
      roundRect(ctx, bx, by, Math.max(16, bw * e), bh, 8); ctx.fillStyle = g; ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; roundRect(ctx, bx, by, bw, bh, 8); ctx.stroke();
    ctx.fillStyle = '#10202e'; ctx.font = `bold 12px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(Math.floor(L.energy) + '%', bx + bw / 2, by + bh / 2 + 1);
    ctx.textAlign = 'left';

    // Selo ambiental
    ctx.fillStyle = '#c8f7c5'; ctx.font = `11px ${FONT}`;
    ctx.fillText('SELO AMBIENTAL', 540, 11);
    const stars = G.selo / 20;
    for (let i = 0; i < 5; i++) drawStar(ctx, 548 + i * 20, 31, 8, clamp(stars - i, 0, 1));

    // Moedas
    ctx.fillStyle = '#ffe082'; ctx.font = `11px ${FONT}`;
    ctx.fillText('MOEDAS', 660, 11);
    ctx.beginPath(); ctx.arc(670, 31, 8, 0, Math.PI * 2); ctx.fillStyle = '#ffc107'; ctx.fill();
    ctx.strokeStyle = '#a66f00'; ctx.stroke();
    ctx.fillStyle = '#7a4f00'; ctx.font = `bold 10px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('$', 670, 31.5);
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(G.coins, 684, 31);

    // Vidas
    ctx.fillStyle = '#ffc1cc'; ctx.font = `11px ${FONT}`;
    ctx.fillText('VIDAS', 750, 11);
    for (let i = 0; i < 3; i++) drawHeart(ctx, 760 + i * 24, 22, 17, i < L.lives);

    // Linha de informações específicas da fase
    const chips = L.def.hudChips ? L.def.hudChips(L) : [];
    if (G.player && G.player.blessT > 0) chips.push({ text: `Bênção de Jaci: ${Math.ceil(G.player.blessT)}s`, color: '#fff59d' });
    if (chips.length) {
      let x = 10;
      ctx.font = `bold 13px ${FONT}`;
      for (const c of chips) {
        const w = ctx.measureText(c.text).width + 18;
        roundRect(ctx, x, 52, w, 24, 12);
        ctx.fillStyle = 'rgba(6,18,32,0.75)'; ctx.fill();
        ctx.fillStyle = c.color || '#fff';
        ctx.fillText(c.text, x + 9, 64.5);
        x += w + 8;
      }
    }

    // Mensagem rápida (card, licença...)
    if (L.toast && L.toast.t > 0) {
      const a = Math.min(1, L.toast.t * 2, (6.5 - L.toast.t) * 4);
      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.font = `14px ${FONT}`;
      const lines = wrapText(ctx, L.toast.text, 560);
      const hh = 40 + lines.length * 19;
      roundRect(ctx, W / 2 - 300, 86, 600, hh, 14);
      ctx.fillStyle = 'rgba(255,253,240,0.97)'; ctx.fill();
      ctx.strokeStyle = L.toast.color || '#ffb300'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#5d3a00'; ctx.font = `bold 16px ${FONT}`;
      ctx.fillText(L.toast.title, W / 2 - 284, 106);
      ctx.fillStyle = '#222'; ctx.font = `14px ${FONT}`;
      lines.forEach((ln, i) => ctx.fillText(ln, W / 2 - 284, 128 + i * 19));
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
};
