'use strict';
/* =========================================================
   audio.js — efeitos sonoros e musiquinha gerados com WebAudio
   (nenhum arquivo de som externo)
   ========================================================= */

const Sfx = (() => {
  let ac = null, master = null, noiseBuf = null;
  let enabled = Save.get('sound', true);
  let musicTimer = null, step = 0, track = 0;

  // O navegador só libera áudio após um gesto do usuário
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain();
      master.gain.value = 0.22;
      master.connect(ac.destination);
    } catch (e) { ac = null; }
  }

  function tone(f, d, type, vol, slideTo, delay) {
    if (!ac || !enabled) return;
    const t = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + d);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + d + 0.05);
  }

  function noise(d, vol, delay) {
    if (!ac || !enabled) return;
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    const t = ac.currentTime + (delay || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + d + 0.05);
  }

  const SOUNDS = {
    jump:    () => tone(320, 0.14, 'square', 0.1, 640),
    swim:    () => tone(240, 0.14, 'sine', 0.15, 460),
    shoot:   () => { noise(0.1, 0.12); tone(900, 0.1, 'triangle', 0.07, 500); },
    pickup:  () => { tone(880, 0.07, 'square', 0.08); tone(1318, 0.12, 'square', 0.08, null, 0.07); },
    coin:    () => { tone(1046, 0.06, 'square', 0.07); tone(1568, 0.1, 'square', 0.07, null, 0.05); },
    card:    () => [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0.15, 'triangle', 0.15, null, i * 0.07)),
    hurt:    () => { tone(300, 0.3, 'sawtooth', 0.15, 90); noise(0.2, 0.15); },
    shield:  () => tone(400, 0.3, 'sine', 0.18, 900),
    block:   () => tone(1200, 0.12, 'sine', 0.15, 600),
    gate:    () => { tone(196, 0.12, 'triangle', 0.25); tone(294, 0.18, 'triangle', 0.25, null, 0.1); },
    hit:     () => tone(500, 0.12, 'square', 0.1, 180),
    kill:    () => { noise(0.25, 0.18); tone(700, 0.2, 'square', 0.08, 100); },
    thunder: () => noise(0.9, 0.35),
    correct: () => { tone(660, 0.1, 'triangle', 0.2); tone(990, 0.2, 'triangle', 0.2, null, 0.1); },
    wrong:   () => tone(220, 0.28, 'square', 0.1, 140),
    oops:    () => tone(520, 0.25, 'sine', 0.15, 240),
    charge:  () => tone(300, 0.45, 'sine', 0.12, 900),
    click:   () => tone(700, 0.04, 'square', 0.05),
    win:     () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, 'triangle', 0.18, null, i * 0.12)),
    lose:    () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.18, null, i * 0.16)),
    boss:    () => { tone(110, 0.5, 'sawtooth', 0.15, 70); noise(0.4, 0.2); }
  };

  // ---------- Música: sequenciador simples ----------
  const mf = n => 440 * Math.pow(2, (n - 69) / 12);
  const TRACKS = [
    { bass: [45, 45, 52, 52, 50, 50, 47, 47], mel: [69, 0, 72, 74, 76, 0, 74, 72, 69, 0, 67, 69, 72, 0, 69, 0] },            // Fase 1
    { bass: [43, 43, 50, 50, 48, 48, 45, 45], mel: [67, 70, 72, 0, 74, 72, 70, 67, 70, 0, 72, 74, 77, 0, 74, 0] },          // Fase 2
    { bass: [40, 40, 47, 47, 43, 43, 45, 45], mel: [64, 0, 67, 0, 71, 0, 69, 67, 64, 0, 62, 0, 64, 0, 0, 0] },              // Fase 3
    { bass: [38, 38, 38, 41, 43, 43, 41, 36], mel: [62, 65, 67, 0, 69, 67, 65, 62, 74, 0, 72, 0, 69, 0, 67, 0] },          // Chefão
    { bass: [48, 48, 55, 55, 53, 53, 50, 50], mel: [72, 0, 76, 79, 81, 0, 79, 76, 74, 0, 72, 74, 76, 0, 0, 0] }            // Menu
  ];
  function startMusic(i) {
    stopMusic();
    track = i; step = 0;
    musicTimer = setInterval(() => {
      if (!ac || !enabled) return;
      const tr = TRACKS[track];
      const m = tr.mel[step % tr.mel.length];
      if (m) tone(mf(m), 0.16, 'triangle', 0.04);
      if (step % 2 === 0) tone(mf(tr.bass[(step / 2) % tr.bass.length]), 0.3, 'sine', 0.07);
      step++;
    }, 190);
  }
  function stopMusic() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; }

  return {
    init,
    play(name) { try { if (SOUNDS[name]) SOUNDS[name](); } catch (e) { /* ignora falhas de áudio */ } },
    startMusic, stopMusic,
    isEnabled: () => enabled,
    setEnabled(v) { enabled = v; Save.set('sound', v); }
  };
})();
