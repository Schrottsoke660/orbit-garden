/* Oberfläche, Eingabe und Darstellung für Orbit Garden. */
(() => {
  'use strict';
  const { W, H, R, LEVELS, SECTORS, create } = OrbitCore;
  const $ = id => document.getElementById(id);
  const canvas = $('board'), ctx = canvas.getContext('2d');
  const store = {
    read(key, fallback) {
      try { const value = localStorage.getItem('orbitGardenV2:' + key); return value === null ? fallback : JSON.parse(value); }
      catch (_) { return fallback; }
    },
    write(key, value) { try { localStorage.setItem('orbitGardenV2:' + key, JSON.stringify(value)); } catch (_) {} }
  };
  const saved = store.read('settings', {});
  const settings = {
    difficulty: ['easy', 'normal', 'hard'].includes(saved?.difficulty) ? saved.difficulty : 'normal',
    audio: saved?.audio === true,
    reduced: typeof saved?.reduced === 'boolean' ? saved.reduced : matchMedia('(prefers-reduced-motion: reduce)').matches
  };
  function readRecord(difficulty) {
    const n = store.read('best:' + difficulty, 0);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  }
  const records = Object.fromEntries(['easy', 'normal', 'hard'].map(d => [d, readRecord(d)]));
  function record(difficulty) { return records[difficulty] || 0; }
  const names = { easy: 'Leicht', normal: 'Normal', hard: 'Schwer' };
  let game = create(settings.difficulty), mode = 'ready', last = 0, target = null;
  let keys = new Set(), particles = [], trail = [], audio = null, visualTime = 0;
  let previousFocus = null, uiElapsed = 0;
  const steps = Array.from({ length: LEVELS }, (_, i) => {
    const span = document.createElement('span'); span.textContent = String(i + 1).padStart(2, '0');
    $('steps').append(span); return span;
  });
  function announce(text) { $('announce').textContent = text; }
  function text(id, value) {
    const node = $(id), str = String(value);
    if (node.textContent !== str) node.textContent = str;
  }
  function format(n) { return n.toLocaleString('de-DE'); }
  function updateUI() {
    const s = game.state, goal = game.goal(), difficulty = s.difficulty;
    text('sector', String(s.level).padStart(2, '0') + ' · ' + SECTORS[s.level - 1]);
    text('clock', Math.ceil(s.remaining) + ' s');
    $('clock').classList.toggle('urgent', s.remaining <= 8);
    text('score', format(s.score)); text('best', format(record(difficulty)));
    text('count', s.collected + ' / ' + goal);
    text('combo', '×' + Math.max(1, s.combo));
    text('shield', s.shield > 0 ? Math.ceil(s.shield) + ' s' : 'Aus');
    text('mode', names[difficulty]);
    $('progress-fill').style.width = (s.collected / goal * 100) + '%';
    $('progress').setAttribute('aria-valuemax', goal);
    $('progress').setAttribute('aria-valuenow', s.collected);
    steps.forEach((step, i) => {
      step.className = i < s.level - 1 || (s.status === 'victory' && i === s.level - 1) ? 'done' : i === s.level - 1 ? 'current' : '';
    });
  }
  function showScreen(kind, kicker, title, description, action, reset = false) {
    $('screen').dataset.kind = kind; $('screen').hidden = false;
    text('kicker', kicker); text('screen-title', title); text('screen-text', description);
    $('action').querySelector('span').textContent = action;
    $('reset').hidden = !reset;
  }
  function hideScreen() { $('screen').hidden = true; }
  function clearInput() { keys.clear(); target = null; }
  function setMode(next) {
    mode = next; last = 0; clearInput();
    $('pause').disabled = mode !== 'playing' && mode !== 'paused';
    $('pause').querySelector('span').textContent = mode === 'paused' ? 'Weiter' : 'Pause';
  }
  function newGame() {
    game = create(settings.difficulty); particles = []; trail = []; visualTime = 0;
    setMode('playing'); hideScreen(); updateUI(); sound('start');
    announce('Reise gestartet. Sektor 1 von 5.');
    canvas.focus({ preventScroll: true });
  }
  function pauseGame() {
    if (mode === 'playing') {
      setMode('paused');
      showScreen('pause', 'REISE ANGEHALTEN', 'Pause', 'Dein Spielstand bleibt für diese Reise erhalten.', 'Weiterspielen', true);
      $('action').focus({ preventScroll: true }); announce('Spiel pausiert.');
    } else if (mode === 'paused') {
      setMode('playing'); hideScreen(); canvas.focus({ preventScroll: true }); announce('Spiel fortgesetzt.');
    }
  }
  function finish() {
    const s = game.state;
    const isRecord = s.score > record(s.difficulty);
    if (isRecord) {
      records[s.difficulty] = s.score;
      store.write('best:' + s.difficulty, s.score);
    }
    setMode('end');
    const won = s.status === 'victory';
    showScreen('end', won ? 'REISE ABGESCHLOSSEN' : 'ZEIT ABGELAUFEN',
      won ? 'Sternenreise geschafft!' : 'Reise beendet',
      format(s.score) + ' Punkte · ' + s.totalCollected + ' Sterne' + (isRecord ? ' · Neuer Rekord!' : ''),
      'Nochmal spielen');
    updateUI(); $('action').focus({ preventScroll: true }); announce(won ? 'Reise geschafft.' : 'Zeit abgelaufen.');
  }
  function handleEvents(events) {
    const s = game.state;
    for (const event of events) {
      if (event === 'seed') { sound('seed'); burst(s.player, '#ffd37b', 14); }
      if (event === 'shield') { sound('shield'); burst(s.player, '#78ebc4', 22); announce('Schutz für sechs Sekunden.'); }
      if (event === 'hit') { sound('hit'); burst(s.player, '#ff83ba', 12); announce('Nebel berührt. Drei Sekunden Abzug.'); }
      if (event === 'level') {
        sound('level');
        if (s.status === 'victory') finish();
        else {
          setMode('level');
          showScreen('level', 'SEKTOR ' + s.level + ' ABGESCHLOSSEN', SECTORS[s.level],
            'Als Nächstes folgt Sektor ' + (s.level + 1) + '. Sammle dort die nächsten Sterne.', 'Nächster Sektor');
          $('action').focus({ preventScroll: true }); announce('Sektor abgeschlossen.');
        }
      }
      if (event === 'end') { sound('hit'); finish(); }
    }
  }
  function action() {
    if (mode === 'ready' || mode === 'end') newGame();
    else if (mode === 'paused') pauseGame();
    else if (mode === 'level' && game.nextLevel()) {
      particles = []; trail = []; setMode('playing'); hideScreen(); updateUI(); sound('start');
      canvas.focus({ preventScroll: true }); announce('Sektor ' + game.state.level + ' gestartet.');
    }
  }
  $('action').addEventListener('click', action);
  $('reset').addEventListener('click', newGame);
  $('pause').addEventListener('click', pauseGame);
  const movement = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd']);
  window.addEventListener('keydown', e => {
    if ($('dialog').open || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (mode === 'playing' && movement.has(key)) { e.preventDefault(); keys.add(key); target = null; return; }
    if (e.repeat || (e.target.closest && e.target.closest('input, select, summary'))) return;
    if (key === ' ' && e.target.closest && e.target.closest('button, a')) return;
    if ((key === ' ' || key === 'p' || key === 'escape') && (mode === 'playing' || mode === 'paused')) {
      e.preventDefault(); pauseGame();
    }
  });
  window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => { clearInput(); if (mode === 'playing') pauseGame(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'playing') pauseGame();
    last = 0;
  });
  canvas.tabIndex = 0;
  let pointer = null;
  function setTarget(e) {
    const rect = canvas.getBoundingClientRect();
    target = { x: Math.max(R, Math.min(W - R, (e.clientX - rect.left) * W / rect.width)),
      y: Math.max(R, Math.min(H - R, (e.clientY - rect.top) * H / rect.height)) };
    keys.clear();
  }
  canvas.addEventListener('pointerdown', e => {
    if (mode !== 'playing' || !e.isPrimary || e.button !== 0) return;
    e.preventDefault(); pointer = e.pointerId; canvas.setPointerCapture(e.pointerId);
    canvas.focus({ preventScroll: true }); setTarget(e);
  });
  canvas.addEventListener('pointermove', e => { if (mode === 'playing' && e.pointerId === pointer) setTarget(e); });
  function release(e) { if (e.pointerId === pointer) pointer = null; }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', e => { release(e); target = null; });
  canvas.addEventListener('lostpointercapture', release);
  function direction(dt) {
    let x = Number(keys.has('arrowright') || keys.has('d')) - Number(keys.has('arrowleft') || keys.has('a'));
    let y = Number(keys.has('arrowdown') || keys.has('s')) - Number(keys.has('arrowup') || keys.has('w'));
    if (!x && !y && target) {
      x = target.x - game.state.player.x; y = target.y - game.state.player.y;
      const d = Math.hypot(x, y);
      if (d < 1) { target = null; return { x: 0, y: 0 }; }
      const scale = Math.min(1, d / (275 * Math.max(dt, .001))) / d;
      return { x: x * scale, y: y * scale };
    }
    return { x, y };
  }
  function enableAudio() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return false;
      if (!audio) audio = new Audio();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      return true;
    } catch (_) { return false; }
  }
  function sound(type) {
    if (!settings.audio || !enableAudio()) return;
    const notes = { start: [440, 660], seed: [660, 880], shield: [440, 660, 880], hit: [180, 130], level: [523, 659, 784, 1047] }[type] || [];
    try {
      const now = audio.currentTime;
      notes.forEach((hz, i) => {
        const osc = audio.createOscillator(), gain = audio.createGain(), t = now + i * .075;
        osc.type = 'sine'; osc.frequency.value = hz;
        gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(.055, t + .012);
        gain.gain.exponentialRampToValueAtTime(.001, t + .14);
        osc.connect(gain); gain.connect(audio.destination); osc.start(t); osc.stop(t + .15);
      });
    } catch (_) {}
  }
  function applySettings() {
    document.body.classList.toggle('reduced', settings.reduced);
    $('sound').setAttribute('aria-pressed', String(settings.audio));
    $('sound').querySelector('span').textContent = settings.audio ? 'Ton an' : 'Ton aus';
    store.write('settings', settings);
  }
  $('sound').addEventListener('click', () => {
    settings.audio = !settings.audio;
    if (settings.audio && !enableAudio()) settings.audio = false;
    applySettings(); if (settings.audio) sound('seed');
  });
  $('settings').addEventListener('click', () => {
    if (mode === 'playing') pauseGame();
    previousFocus = $('settings');
    $('difficulty').value = settings.difficulty; $('audio-setting').checked = settings.audio;
    $('motion-setting').checked = settings.reduced; $('dialog').returnValue = '';
    $('dialog').showModal();
  });
  $('close-settings').addEventListener('click', () => $('dialog').close('cancel'));
  $('dialog').querySelector('form').addEventListener('submit', e => {
    if (e.submitter !== $('save')) return;
    settings.difficulty = $('difficulty').value;
    settings.audio = $('audio-setting').checked && enableAudio();
    settings.reduced = $('motion-setting').checked;
    if (settings.reduced) { particles = []; trail = []; }
    applySettings();
    if (mode === 'ready') { game = create(settings.difficulty); updateUI(); }
    announce('Einstellungen gespeichert.');
  });
  $('dialog').addEventListener('close', () => { previousFocus?.focus(); previousFocus = null; });

  // Die Kulisse wird einmal gezeichnet und danach wiederverwendet.
  const backdrop = document.createElement('canvas'); backdrop.width = W; backdrop.height = H;
  const bg = backdrop.getContext('2d');
  let seedRandom = 137;
  function rand() { seedRandom = (seedRandom * 16807) % 2147483647; return (seedRandom - 1) / 2147483646; }
  function disk(c, x, y, r, color) {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = color; c.fill();
  }
  const palettes = [
    ['#14243b', '#172b43', '#252441', '57,160,151', '103,82,163'],
    ['#242237', '#312b44', '#3e293a', '194,122,80', '125,88,167'],
    ['#122d36', '#163744', '#20324c', '70,184,177', '74,122,178'],
    ['#222342', '#302747', '#38263c', '129,106,210', '176,93,154'],
    ['#102b34', '#173e40', '#24334d', '86,204,154', '96,119,204']
  ];
  let paintedLevel = 0;
  function background(level) {
    const palette = palettes[level - 1];
    seedRandom = 137 + level * 17;
    const g = bg.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, palette[0]); g.addColorStop(.52, palette[1]); g.addColorStop(1, palette[2]);
    bg.fillStyle = g; bg.fillRect(0, 0, W, H);
    for (const [x, y, r, color] of [[690, 130, 300, palette[3]], [180, 440, 260, palette[4]]]) {
      const glow = bg.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, 'rgba(' + color + ',.22)'); glow.addColorStop(1, 'rgba(' + color + ',0)');
      bg.fillStyle = glow; bg.fillRect(0, 0, W, H);
    }
    bg.strokeStyle = '#91b5cc12'; bg.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { bg.beginPath(); bg.moveTo(x, 0); bg.lineTo(x, H); bg.stroke(); }
    for (let y = 0; y < H; y += 40) { bg.beginPath(); bg.moveTo(0, y); bg.lineTo(W, y); bg.stroke(); }
    for (let i = 0; i < 145; i++) {
      const x = rand() * W, y = rand() * H, r = .5 + rand() * 1.5;
      disk(bg, x, y, r, 'rgba(190,223,246,' + (.15 + rand() * .42) + ')');
    }
    bg.strokeStyle = '#8edcc31c'; bg.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      bg.beginPath(); bg.ellipse(760, 420, 115 + i * 36, 45 + i * 21, -.45, 0, Math.PI * 2); bg.stroke();
    }
  }
  background(1); paintedLevel = 1;
  function burst(p, color, count) {
    if (settings.reduced) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, speed = 35 + Math.random() * 105;
      particles.push({ x: p.x, y: p.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        life: .35 + Math.random() * .3, color });
    }
  }
  function gem(x, y, size, color, time) {
    ctx.save(); ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 1.6) * .1);
    ctx.shadowColor = color; ctx.shadowBlur = 18;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? size * .48 : size;
      if (!i) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.shadowBlur = 0;
    disk(ctx, -2, -3, 2.5, '#fff3cb'); ctx.restore();
  }
  function drawHazard(h) {
    ctx.save(); ctx.translate(h.x, h.y);
    const g = ctx.createRadialGradient(-h.r * .3, -h.r * .4, 1, 0, 0, h.r);
    g.addColorStop(0, '#ffc1df'); g.addColorStop(.42, '#e573ad'); g.addColorStop(1, '#783d79');
    ctx.shadowColor = '#f374ae'; ctx.shadowBlur = 12;
    disk(ctx, 0, 0, h.r, g); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffb7d77a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, 0, h.r + 4, h.r * .46, -.5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  function drawShip(p, angle, shield, grace) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(angle);
    if (shield > 0 || grace > 0) {
      ctx.strokeStyle = shield > 0 ? '#8df9e6' : '#f6d5aa'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, R + 7, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.shadowColor = '#78ebc4'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(19, 0); ctx.quadraticCurveTo(2, -15, -15, -10);
    ctx.lineTo(-9, 0); ctx.lineTo(-15, 10); ctx.quadraticCurveTo(2, 15, 19, 0);
    ctx.fillStyle = '#78ebc4'; ctx.fill(); ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.ellipse(3, 0, 6, 4, 0, 0, Math.PI * 2); ctx.fillStyle = '#effff7'; ctx.fill();
    ctx.restore();
  }
  let angle = 0;
  function draw(dt) {
    const s = game.state, t = settings.reduced ? 0 : visualTime;
    if (paintedLevel !== s.level) { background(s.level); paintedLevel = s.level; }
    ctx.drawImage(backdrop, 0, 0);
    if (mode === 'ready') {
      // Die Startansicht zeigt die tatsächlichen Spielobjekte.
      drawHazard({ x: 730, y: 340, r: 25 });
      gem(660, 160, 19, '#ffd37b', t);
      drawShip({ x: 565, y: 290 }, -.55, 0, 0);
      return;
    }
    if (mode === 'playing' && !settings.reduced) {
      if (Math.random() < .75) trail.push({ x: s.player.x, y: s.player.y, life: .22 });
      if (trail.length > 35) trail.shift();
    }
    if (mode === 'playing') {
      for (const p of trail) p.life -= dt;
      for (const p of particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      trail = trail.filter(p => p.life > 0); particles = particles.filter(p => p.life > 0);
    }
    ctx.save();
    for (const p of trail) { ctx.globalAlpha = Math.min(.38, p.life * 1.5); disk(ctx, p.x, p.y, 6, '#78ebc4'); }
    ctx.restore();
    gem(s.seed.x, s.seed.y, 15 + Math.sin(t * 3) * 1.2, '#ffd37b', t);
    if (s.bonus) {
      ctx.save(); ctx.translate(s.bonus.x, s.bonus.y);
      ctx.shadowColor = '#78ebc4'; ctx.shadowBlur = 14;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 - Math.PI / 2;
        if (!i) ctx.moveTo(15 * Math.cos(a), 15 * Math.sin(a));
        else ctx.lineTo(15 * Math.cos(a), 15 * Math.sin(a));
      }
      ctx.closePath(); ctx.fillStyle = '#287c70'; ctx.fill(); ctx.strokeStyle = '#91f5d6'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    }
    s.hazards.forEach(drawHazard);
    if (target && mode === 'playing') {
      ctx.strokeStyle = '#78ebc477'; ctx.lineWidth = 1.5; ctx.beginPath();
      ctx.arc(target.x, target.y, 9, 0, Math.PI * 2); ctx.stroke();
    }
    if (mode === 'playing') {
      const d = direction(dt || .016);
      if (Math.hypot(d.x, d.y) > .01) angle = Math.atan2(d.y, d.x);
    }
    drawShip(s.player, angle, s.shield, s.grace);
    ctx.save();
    for (const p of particles) { ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2)); disk(ctx, p.x, p.y, 3, p.color); }
    ctx.restore();
  }
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  resize(); window.addEventListener('resize', resize);
  function frame(timestamp) {
    const dt = last ? Math.min((timestamp - last) / 1000, .05) : 0;
    last = timestamp;
    if (mode === 'playing' && dt > 0) {
      visualTime += dt;
      const events = game.tick(dt, direction(dt));
      handleEvents(events); uiElapsed += dt;
      if (events.length || uiElapsed >= .1) { updateUI(); uiElapsed = 0; }
    } else if (mode === 'ready' && !settings.reduced) visualTime += dt;
    draw(dt);
    requestAnimationFrame(frame);
  }
  applySettings(); updateUI();
  showScreen('ready', 'BEREIT FÜR DEN START', 'Starte deine Reise',
    'Sammle Sterne, weiche den Nebeln aus und hole dir den Schutzbonus.', 'Spiel starten');
  requestAnimationFrame(frame);
})();
