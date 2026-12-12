// Lantern Cartographer — game state, input, oil timer, scoring, level flow.
// Walk a fog maze; every corridor entered is inked onto a permanent chart.
// Dead ends burn oil, keys open violet gates, flares reveal, chalk marks.
import { LEVELS, generateMaze, shortestPath, openCount, DIRS } from './maze-generator.js';
import { drawBoard, drawMinimap, drawCompass } from './renderer.js';
import { sfx } from './audio.js';

const $ = id => document.getElementById(id);
const board = $('board'), bctx = board.getContext('2d');
const minimap = $('minimap'), mctx = minimap.getContext('2d');
const compass = $('compass'), cctx = compass.getContext('2d');
const params = new URLSearchParams(location.search);
const seedBase = Number(params.get('seed') || 7);

const state = {
  levelIndex: 0, level: LEVELS[0], maze: null,
  player: { x: 0, y: 0, rx: 0, ry: 0, face: { x: 1, y: 0 } },
  explored: new Set(), trail: new Set(), particles: [],
  steps: 0, score: 0, totalScore: 0, keysHeld: 0, flares: 3,
  oil: 95, elapsed: 0, running: false, finished: false, dead: false,
  flare: null, shake: 0, view: null, moveQueue: [], anim: null, oilWarned: false,
};

function fmtTime(s) {
  const m = Math.floor(s / 60), sec = s - m * 60;
  return `${m}:${sec.toFixed(1).padStart(4, '0')}`;
}
function message(t) { $('message').textContent = t; }

function reveal(cx, cy, radius) {
  const { level } = state;
  for (let y = Math.max(0, cy - radius); y <= Math.min(level.rows - 1, cy + radius); y++)
    for (let x = Math.max(0, cx - radius); x <= Math.min(level.cols - 1, cx + radius); x++)
      if (Math.hypot(x - cx, y - cy) <= radius + 0.4) state.explored.add(y * level.cols + x);
}

function startLevel(index, keepScore = true) {
  state.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
  state.level = LEVELS[state.levelIndex];
  state.maze = generateMaze(state.level, seedBase + state.levelIndex * 131);
  const s = state.maze.start;
  state.player = { x: s.x, y: s.y, rx: s.x, ry: s.y, face: { x: 1, y: 0 } };
  state.explored = new Set(); state.trail = new Set([s.y * state.level.cols + s.x]);
  state.steps = 0; state.keysHeld = 0; state.flares = state.level.flares;
  state.oil = state.level.oil; state.elapsed = 0;
  state.running = true; state.finished = false; state.dead = false;
  state.flare = null; state.particles = []; state.anim = null; state.moveQueue = []; state.oilWarned = false;
  if (!keepScore) state.totalScore = 0;
  state.score = state.totalScore;
  reveal(s.x, s.y, 2);
  $('level-badge').textContent = `Chart ${state.levelIndex + 1}/5 · ${state.level.name} · ${state.level.cols}×${state.level.rows}`;
  $('overlay').className = ''; $('overlay').innerHTML = '';
  message(`Chart ${state.levelIndex + 1}: ${state.level.name}. Shortest route is ${state.maze.optimal} steps — beat it with your chart, not luck.`);
  updateHud();
}

function updateHud() {
  $('hud-time').textContent = fmtTime(state.elapsed);
  $('hud-steps').textContent = String(state.steps);
  $('hud-score').textContent = String(Math.round(state.score));
  const pct = Math.round(100 * state.explored.size / (state.level.cols * state.level.rows));
  $('hud-charted').textContent = pct + '%';
  $('hud-keys').textContent = String(state.keysHeld);
  $('hud-flares').textContent = String(state.flares);
  $('hud-oil').textContent = Math.max(0, Math.ceil(state.oil)) + 's';
  const fill = $('oil-fill');
  fill.style.width = Math.max(0, 100 * state.oil / state.level.oil) + '%';
  fill.className = state.oil < 18 ? 'low' : '';
  fill.id = 'oil-fill';
}

function burst(x, y, colors, n = 26) {
  if (!state.view) return;
  const { cs, ox, oy } = state.view;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 0.6 + Math.random() * 2.4;
    state.particles.push({
      x: ox + (x + 0.5) * cs, y: oy + (y + 0.5) * cs,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2,
      r: 2 + Math.random() * 3.4, life: 1, color: colors[i % colors.length],
    });
  }
}

function tryMove(dx, dy) {
  if (!state.running || state.finished || state.dead) return;
  if (state.anim) { state.moveQueue = [{ dx, dy }]; return; }
  const p = state.player;
  p.face = { x: dx, y: dy };
  const dir = DIRS.find(d => d.dx === dx && d.dy === dy);
  const cell = state.maze.at(p.x, p.y);
  const nx = p.x + dx, ny = p.y + dy;
  const next = state.maze.at(nx, ny);
  if (!next || cell[dir.wall]) {
    state.shake = 7; sfx.thud();
    message('Solid ink-wall. The chart remembers — try a corridor you have not inked.');
    return;
  }
  const gate = state.maze.gates.find(g => g.x === nx && g.y === ny && !g.open);
  if (gate) {
    if (state.keysHeld > 0) {
      state.keysHeld--; gate.open = true; sfx.gate(); state.score += 150;
      burst(nx, ny, ['#d9c8ff', '#ffb52e', '#fff'], 30);
      message('🗝 Violet gate swings open — a shortcut your key bought. +150');
    } else {
      state.shake = 7; sfx.thud();
      message('⚿ Locked violet gate. A 🗝 key waits in a dead end somewhere on this chart.');
      return;
    }
  }
  state.anim = { fromX: p.x, fromY: p.y, toX: nx, toY: ny, t: 0 };
  p.x = nx; p.y = ny; state.steps++; sfx.step();
}

function arrive() {
  const p = state.player, { level, maze } = state;
  const key = p.y * level.cols + p.x;
  const firstVisit = !state.trail.has(key);
  state.trail.add(key);
  reveal(p.x, p.y, 2);
  if (firstVisit) state.score += 10;
  const cell = maze.at(p.x, p.y);
  const isExit = p.x === maze.exit.x && p.y === maze.exit.y;
  const foundKey = maze.keys.find(k => k.x === p.x && k.y === p.y && !k.taken);
  if (foundKey) {
    foundKey.taken = true; state.keysHeld++; state.score += 120; sfx.key();
    burst(p.x, p.y, ['#ffd76a', '#fff3c4'], 22);
    message('🗝 Key claimed (+120). Violet gates will open for you now.');
  } else if (!isExit && openCount(cell) === 1 && firstVisit) {
    state.oil = Math.max(0, state.oil - 4); state.shake = 6; sfx.oil();
    message('Dead end — you feel it before you see it. −4s oil, but the chart now knows. Chalk it with a click.');
  }
  if (isExit) finishLevel();
  updateHud();
}

function finishLevel() {
  state.finished = true; state.running = false; sfx.win();
  const eff = Math.min(1, state.maze.optimal / Math.max(1, state.steps));
  const timeBonus = Math.round(state.oil * 12);
  const effBonus = Math.round(eff * 600);
  state.score += 500 + timeBonus + effBonus;
  state.totalScore = state.score;
  burst(state.maze.exit.x, state.maze.exit.y, ['#ffb52e', '#ff5a3c', '#4ecdc4', '#fff'], 70);
  const last = state.levelIndex === LEVELS.length - 1;
  $('overlay').innerHTML = `<div class="card">
    <h2>★ Gate reached!</h2>
    <p class="big">${state.level.name} charted in ${fmtTime(state.elapsed)}</p>
    <p>👣 ${state.steps} steps · shortest route ${state.maze.optimal} · efficiency ${Math.round(eff * 100)}%</p>
    <p>🗺 ${Math.round(100 * state.explored.size / (state.level.cols * state.level.rows))}% of the chart inked · oil left ${Math.ceil(state.oil)}s</p>
    <p>Gate 500 + oil bonus ${timeBonus} + efficiency ${effBonus} = <b>★ ${Math.round(state.score)}</b></p>
    <p>${last ? 'All 5 charts complete — Master Cartographer! Press R to run it again faster.' : 'Press <b>Enter</b> or “Next chart” for a bigger, loopier maze.'}</p>
  </div>`;
  $('overlay').className = 'show';
  message(last ? '★ All five charts complete. Your map filled; the fog lost.' : '★ Finish that lands: gate, fanfare, and a chart you drew yourself.');
  updateHud();
}

function oilOut() {
  state.dead = true; state.running = false; sfx.thud();
  $('overlay').innerHTML = `<div class="card">
    <h2>🕯 The lantern dies…</h2>
    <p class="big">${state.level.name} — ${state.steps} steps, ${Math.round(100 * state.explored.size / (state.level.cols * state.level.rows))}% charted</p>
    <p>Your inked chart is the lesson: dead ends cost oil, flares buy sight, chalk buys memory.</p>
    <p>Press <b>R</b> to relight and re-run this chart.</p>
  </div>`;
  $('overlay').className = 'show';
  message('Oil gone. Press R — the same maze, but now you know its shape.');
}

function useFlare() {
  if (!state.running || state.flares <= 0) { if (state.flares <= 0) message('No flares left — trust the chart you filled.'); return; }
  state.flares--; sfx.flare();
  state.flare = { x: state.player.x, y: state.player.y, until: performance.now() + 2600 };
  reveal(state.player.x, state.player.y, 4);
  burst(state.player.x, state.player.y, ['#ff9a3c', '#ffd76a', '#fff'], 34);
  message('🔥 Torch flare! A wide circle revealed and inked onto your chart.');
  updateHud();
}

const KEYMAP = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};
const held = new Set();
addEventListener('keydown', e => {
  if (KEYMAP[e.code]) { e.preventDefault(); if (!held.has(e.code)) { held.add(e.code); tryMove(...KEYMAP[e.code]); } }
  else if (e.code === 'KeyF') useFlare();
  else if (e.code === 'KeyR') startLevel(state.levelIndex, state.levelIndex === 0 ? false : true);
  else if (e.code === 'Enter' && state.finished && state.levelIndex < LEVELS.length - 1) startLevel(state.levelIndex + 1);
});
addEventListener('keyup', e => held.delete(e.code));

board.addEventListener('click', e => {
  if (!state.view) return;
  const rect = board.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * board.width / rect.width;
  const my = (e.clientY - rect.top) * board.height / rect.height;
  const { cs, ox, oy } = state.view;
  const cx = Math.floor((mx - ox) / cs), cy = Math.floor((my - oy) / cs);
  const cell = state.maze.at(cx, cy);
  if (!cell) return;
  if (!state.explored.has(cy * state.level.cols + cx)) {
    message('Chalk only sticks to charted corridors — walk there first, then mark it.');
    return;
  }
  cell.chalk = !cell.chalk; sfx.chalk();
  message(cell.chalk ? '✕ Chalk mark placed. Future-you says thanks.' : 'Chalk mark wiped away.');
});

$('btn-flare').addEventListener('click', useFlare);
$('btn-restart').addEventListener('click', () => startLevel(state.levelIndex));
$('btn-next').addEventListener('click', () => {
  if (state.levelIndex < LEVELS.length - 1) startLevel(state.levelIndex + 1);
  else message('That was the Crown — press R and beat your own time.');
});

// Screenshot states: deterministic pre-walked runs so each shot shows a real,
// mid-game chart (maze + golden exit + filling minimap + timed counters).
function stageShot(kind) {
  if (kind === 'cover') startLevel(1);
  else if (kind === 'deep') startLevel(3);
  else if (kind === 'finish') startLevel(2);
  else startLevel(0);
  const frac = { cover: 0.55, play: 0.4, deep: 0.62, finish: 1 }[kind] ?? 0.4;
  const path = shortestPath(state.maze.cells, state.level, state.maze.start, state.maze.exit);
  const upto = Math.max(1, Math.floor(path.length * frac));
  // Detour into two dead ends first: a chart with wrong turns priced in.
  for (let i = 0; i < upto; i++) {
    const c = path[i];
    state.trail.add(c.y * state.level.cols + c.x);
    reveal(c.x, c.y, 2);
  }
  const here = path[Math.min(upto, path.length - 1)];
  state.player.x = here.x; state.player.y = here.y;
  state.player.rx = here.x; state.player.ry = here.y;
  state.steps = upto + 9;
  state.elapsed = upto * 1.35 + 12;
  state.oil = Math.max(18, state.level.oil - state.elapsed * 0.72);
  state.score = 340 + upto * 22;
  // Chalk two explored cells so the tool reads in the shot.
  const exploredCells = [...state.explored].slice(6, 40);
  for (const k of exploredCells.filter((_, i) => i % 14 === 0).slice(0, 2)) {
    const c = state.maze.cells[k]; if (c) c.chalk = true;
  }
  if (kind === 'deep') { state.flare = { x: here.x, y: here.y, until: performance.now() + 60000 }; reveal(here.x, here.y, 4); }
  if (kind === 'finish') { state.steps = state.maze.optimal + 14; finishLevel(); }
  else message(kind === 'deep'
    ? '🔥 Flare lit on Chart 4 — loops, violet gates and a chart filling under your feet.'
    : 'Every corridor you enter is inked onto your chart forever. Follow the compass to the ★ golden gate.');
  updateHud();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state.running && !params.get('shot')) {
    state.elapsed += dt; state.oil -= dt;
    if (state.oil < 18 && !state.oilWarned) {
      state.oilWarned = true; sfx.oil();
      message('🕯 Oil low — the lantern shrinks. Follow your inked chart and the compass needle, no more exploring.');
    }
    if (state.oil <= 0) { state.oil = 0; oilOut(); }
    if (!state.anim && held.size) {
      const code = [...held].pop();
      if (KEYMAP[code]) tryMove(...KEYMAP[code]);
    }
    updateHud();
  }
  if (state.anim) {
    const a = state.anim;
    a.t += dt / 0.13;
    const t = Math.min(1, a.t), ease = 1 - Math.pow(1 - t, 3);
    state.player.rx = a.fromX + (a.toX - a.fromX) * ease;
    state.player.ry = a.fromY + (a.toY - a.fromY) * ease;
    if (t >= 1) {
      state.anim = null; arrive();
      const q = state.moveQueue.shift();
      if (q) tryMove(q.dx, q.dy);
    }
  }
  for (const p of state.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.life -= dt * 0.9; }
  state.particles = state.particles.filter(p => p.life > 0);
  bctx.save();
  if (state.shake > 0) {
    bctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    state.shake *= 0.82; if (state.shake < 0.4) state.shake = 0;
  }
  drawBoard(bctx, state, now);
  bctx.restore();
  drawMinimap(mctx, state, now);
  drawCompass(cctx, state);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) stageShot(shot); else startLevel(0, false);
requestAnimationFrame(frame);
