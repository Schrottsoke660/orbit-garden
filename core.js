/* Spielregeln ohne Abhängigkeit von der Oberfläche. */
(function (root) {
  'use strict';
  const W = 900, H = 520, R = 15, LEVELS = 5;
  const SECTORS = ['Morgennebel', 'Kometengürtel', 'Lichtringe', 'Sternenstrom', 'Polarlicht'];
  const DIFFICULTIES = {
    easy: { speed: 0.78, time: 48, hazards: 1 },
    normal: { speed: 1, time: 40, hazards: 2 },
    hard: { speed: 1.3, time: 34, hazards: 3 }
  };
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function create(difficulty = 'normal', random = Math.random) {
    if (!Object.hasOwn(DIFFICULTIES, difficulty)) difficulty = 'normal';
    const config = DIFFICULTIES[difficulty];
    const s = {
      difficulty, level: 1, score: 0, collected: 0, totalCollected: 0,
      remaining: 0, combo: 0, comboTime: 0, shield: 0, grace: 0,
      player: { x: W / 2, y: H / 2 }, seed: null, bonus: null,
      hazards: [], status: 'playing', events: []
    };
    const goal = () => 4 + s.level * 2;
    function point(avoid = []) {
      for (let i = 0; i < 120; i++) {
        const p = { x: 32 + random() * (W - 64), y: 32 + random() * (H - 64) };
        if (avoid.every(a => distance(p, a) > (a.clearance || 65))) return p;
      }
      // Bei einem sehr ungünstigen Zufall den freiesten Gitterpunkt verwenden.
      let chosen = { x: 32, y: 32 }, best = -Infinity;
      for (let y = 32; y < H - 25; y += 32) for (let x = 32; x < W - 25; x += 32) {
        const p = { x, y };
        const d = Math.min(...avoid.map(a => distance(p, a) - (a.clearance || 65)));
        if (d > best) { best = d; chosen = p; }
      }
      return chosen;
    }
    function safeObjects() {
      return [{ ...s.player, clearance: 85 }, ...s.hazards.map(h => ({ ...h, clearance: h.r + 42 }))];
    }
    function spawnSeed() {
      s.seed = point([...safeObjects(), ...(s.bonus ? [{ ...s.bonus, clearance: 45 }] : [])]);
    }
    function setup() {
      s.player = { x: W / 2, y: H / 2 };
      s.collected = 0; s.combo = 0; s.comboTime = 0; s.shield = 0; s.grace = 1;
      s.remaining = config.time; s.bonus = null; s.hazards = []; s.status = 'playing';
      for (let i = 0; i < config.hazards + s.level - 1; i++) {
        const r = 17 + (i % 3) * 3;
        const p = point([...safeObjects(), ...s.hazards.map(h => ({ ...h, clearance: h.r + r + 12 }))]);
        const angle = random() * Math.PI * 2;
        const speed = (65 + s.level * 13 + (i % 3) * 9) * config.speed;
        if (s.level >= 3 && i % 2 === 0) {
          const rx = 170 + (i % 3) * 48, ry = 105 + (i % 3) * 27;
          let a = angle, q;
          for (let j = 0; j < 32; j++, a += Math.PI / 16) {
            q = { x: W / 2 + Math.cos(a) * rx, y: H / 2 + Math.sin(a) * ry };
            if (s.hazards.every(h => distance(q, h) > h.r + r + 12)) break;
          }
          s.hazards.push({ ...q, r, orbit: { rx, ry, angle: a, rate: (.45 + s.level * .09) * config.speed * (i % 4 ? -1 : 1) } });
        } else {
          s.hazards.push({ ...p, r, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
        }
      }
      spawnSeed();
    }
    function nextLevel() {
      if (s.status !== 'level-complete') return false;
      s.level++; setup(); return true;
    }
    function tick(dt, direction) {
      s.events = [];
      if (s.status !== 'playing' || !Number.isFinite(dt) || dt <= 0) return s.events;
      dt = Math.min(dt, 0.05);
      s.remaining = Math.max(0, s.remaining - dt);
      s.comboTime = Math.max(0, s.comboTime - dt);
      if (!s.comboTime) s.combo = 0;
      s.shield = Math.max(0, s.shield - dt);
      s.grace = Math.max(0, s.grace - dt);
      if (!s.remaining) { s.status = 'game-over'; s.events.push('end'); return s.events; }
      const dx = Number.isFinite(direction?.x) ? direction.x : 0;
      const dy = Number.isFinite(direction?.y) ? direction.y : 0;
      const length = Math.hypot(dx, dy);
      if (length) {
        const step = Math.min(1, length) * 275 * dt;
        s.player.x = clamp(s.player.x + dx / length * step, R, W - R);
        s.player.y = clamp(s.player.y + dy / length * step, R, H - R);
      }
      for (const h of s.hazards) {
        if (h.orbit) {
          h.orbit.angle += h.orbit.rate * dt;
          h.x = W / 2 + Math.cos(h.orbit.angle) * h.orbit.rx;
          h.y = H / 2 + Math.sin(h.orbit.angle) * h.orbit.ry;
        } else {
          h.x += h.vx * dt; h.y += h.vy * dt;
        }
        if (h.x < h.r || h.x > W - h.r) {
          h.x = clamp(h.x, h.r, W - h.r); h.vx = h.x <= h.r ? Math.abs(h.vx) : -Math.abs(h.vx);
        }
        if (h.y < h.r || h.y > H - h.r) {
          h.y = clamp(h.y, h.r, H - h.r); h.vy = h.y <= h.r ? Math.abs(h.vy) : -Math.abs(h.vy);
        }
        if (!s.shield && !s.grace && distance(s.player, h) < R + h.r) {
          s.remaining = Math.max(0, s.remaining - 3);
          s.grace = 1.5; s.combo = 0; s.comboTime = 0; s.events.push('hit');
        }
      }
      if (!s.remaining) { s.status = 'game-over'; s.events.push('end'); return s.events; }
      if (s.bonus && distance(s.player, s.bonus) < R + 13) {
        s.bonus = null; s.shield = 6; s.events.push('shield');
      }
      if (distance(s.player, s.seed) < R + 13) {
        s.combo = s.comboTime > 0 ? Math.min(3, s.combo + 1) : 1;
        s.comboTime = 4;
        s.score += 100 * s.combo;
        s.collected++; s.totalCollected++; s.events.push('seed');
        if (s.collected >= goal()) {
          s.status = s.level === LEVELS ? 'victory' : 'level-complete';
          s.events.push('level'); return s.events;
        }
        if (s.collected % 3 === 0 && !s.bonus && !s.shield) s.bonus = point(safeObjects());
        spawnSeed();
      }
      return s.events;
    }
    setup();
    return { state: s, tick, nextLevel, goal };
  }
  root.OrbitCore = { W, H, R, LEVELS, SECTORS, DIFFICULTIES, create };
})(globalThis);
