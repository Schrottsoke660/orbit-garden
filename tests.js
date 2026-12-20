/* Automatische Tests. Im Browser über tests.html oder mit node tests.js starten. */
(function (root) {
  'use strict';
  if (!root.OrbitCore && typeof require === 'function') require('./core.js');
  const { create, W, H, R, LEVELS, SECTORS } = root.OrbitCore;
  const results = [];
  function test(name, fn) {
    try { fn(); results.push({ name, ok: true }); }
    catch (e) { results.push({ name, ok: false, error: String(e.message || e) }); }
  }
  function assert(value, message = 'Bedingung nicht erfüllt') { if (!value) throw new Error(message); }
  function random() {
    let n = 12345;
    return () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };
  }
  function game(difficulty = 'normal') { return create(difficulty, random()); }
  function collect(g) {
    g.state.hazards = []; g.state.player = { ...g.state.seed };
    return g.tick(.01, { x: 0, y: 0 });
  }
  test('Fünf Sektoren mit Namen', () => assert(LEVELS === 5 && SECTORS.length === LEVELS));
  test('Unbekannte Schwierigkeit verwendet Normal', () => assert(game('unbekannt').state.difficulty === 'normal'));
  test('Schwierigkeiten haben unterschiedliche Zeit und Nebelzahl', () => {
    const easy = game('easy').state, hard = game('hard').state;
    assert(easy.remaining > hard.remaining && easy.hazards.length < hard.hazards.length);
  });
  test('Startposition und Objekte liegen im Feld', () => {
    for (const h of [game().state.seed, ...game().state.hazards]) {
      assert(h.x >= 0 && h.x <= W && h.y >= 0 && h.y <= H);
    }
  });
  test('Bewegung bleibt innerhalb der Grenzen', () => {
    const g = game(); g.state.hazards = [];
    for (let i = 0; i < 300; i++) g.tick(.05, { x: -1, y: -1 });
    assert(g.state.player.x >= R && g.state.player.y >= R);
  });
  test('Ungültige Zeit verändert den Spielstand nicht', () => {
    const g = game(), time = g.state.remaining;
    g.tick(NaN); g.tick(-1); g.tick(0); assert(g.state.remaining === time);
  });
  test('Große Zeitschritte werden begrenzt', () => {
    const g = game(), time = g.state.remaining; g.tick(10);
    assert(time - g.state.remaining < .051);
  });
  test('Sterne erhöhen Punkte und Kombination', () => {
    const g = game(); collect(g); collect(g); collect(g);
    assert(g.state.score === 600 && g.state.combo === 3 && g.state.totalCollected === 3);
  });
  test('Kombination verfällt nach vier Sekunden', () => {
    const g = game(); collect(g); g.state.hazards = [];
    for (let i = 0; i < 82; i++) g.tick(.05);
    assert(g.state.combo === 0);
  });
  test('Schutzbonus erscheint nach drei Sternen', () => {
    const g = game(); collect(g); collect(g); collect(g); assert(g.state.bonus !== null);
    g.state.player = { ...g.state.bonus }; const events = g.tick(.01);
    assert(events.includes('shield') && g.state.shield === 6 && g.state.bonus === null);
  });
  test('Nebel kostet Zeit und schützt kurz vor Mehrfachtreffern', () => {
    const g = game(), s = g.state;
    s.grace = 0; s.hazards = [{ ...s.player, r: 20, vx: 0, vy: 0 }];
    const before = s.remaining; assert(g.tick(.01).includes('hit'));
    assert(before - s.remaining > 3); assert(!g.tick(.01).includes('hit'));
  });
  test('Schutz verhindert Zeitabzug', () => {
    const g = game(), s = g.state;
    s.shield = 2; s.grace = 0; s.hazards = [{ ...s.player, r: 20, vx: 0, vy: 0 }];
    assert(!g.tick(.01).includes('hit'));
  });
  test('Zeitablauf beendet das Spiel einmalig', () => {
    const g = game(); g.state.remaining = .001;
    assert(g.tick(.02).includes('end') && g.state.status === 'game-over');
    assert(g.tick(.02).length === 0);
  });
  test('Sektorwechsel und Sieg funktionieren bis zum Ende', () => {
    const g = game();
    assert(!g.nextLevel());
    for (let level = 1; level <= LEVELS; level++) {
      for (let i = 0; i < g.goal(); i++) collect(g);
      assert(g.state.status === (level === LEVELS ? 'victory' : 'level-complete'));
      if (level < LEVELS) { assert(g.nextLevel()); assert(g.state.level === level + 1 && g.state.collected === 0); }
    }
    assert(!g.nextLevel());
  });
  test('Spätere Sektoren enthalten bewegte Orbit-Nebel', () => {
    const g = game();
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < g.goal(); j++) collect(g);
      g.nextLevel();
    }
    const h = g.state.hazards.find(h => h.orbit); assert(h);
    const x = h.x, y = h.y; g.tick(.05); assert(h.x !== x || h.y !== y);
  });
  root.OrbitTestResults = results;
  if (typeof document !== 'undefined') {
    const out = document.getElementById('results');
    if (out) {
      const failures = results.filter(r => !r.ok).length;
      out.textContent = results.map(r => (r.ok ? '✓ ' : '✗ ') + r.name + (r.error ? ' – ' + r.error : '')).join('\n')
        + '\n\n' + (results.length - failures) + '/' + results.length + ' Tests bestanden.';
    }
  } else if (typeof console !== 'undefined') {
    results.forEach(r => console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.error ? ' ' + r.error : '')));
    if (results.some(r => !r.ok) && typeof process !== 'undefined') process.exitCode = 1;
  }
})(globalThis);
