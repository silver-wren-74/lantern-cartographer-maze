// Seeded maze generation: recursive-backtracker carving, then braiding loops
// so harder charts offer route choices instead of one forced corridor.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const LEVELS = [
  { name: 'Ember Hollow', cols: 15, rows: 11, braid: 0.04, oil: 95, flares: 3, gates: 0 },
  { name: 'Chalk Galleries', cols: 19, rows: 13, braid: 0.08, oil: 115, flares: 3, gates: 1 },
  { name: 'The Drowned Stair', cols: 23, rows: 15, braid: 0.12, oil: 140, flares: 4, gates: 1 },
  { name: 'Widow’s Switchbacks', cols: 27, rows: 17, braid: 0.16, oil: 170, flares: 4, gates: 2 },
  { name: 'Cartographer’s Crown', cols: 31, rows: 19, braid: 0.20, oil: 205, flares: 5, gates: 2 },
];

const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opp: 's' },
  { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  { dx: 0, dy: 1, wall: 's', opp: 'n' },
  { dx: -1, dy: 0, wall: 'w', opp: 'e' },
];
export { DIRS };

export function generateMaze(level, seed) {
  const rng = makeRng(seed * 2654435761 + level.cols * 97 + level.rows);
  const cells = [];
  for (let y = 0; y < level.rows; y++)
    for (let x = 0; x < level.cols; x++)
      cells.push({ x, y, n: true, e: true, s: true, w: true, seen: false, chalk: false });
  const at = (x, y) => (x < 0 || y < 0 || x >= level.cols || y >= level.rows) ? null : cells[y * level.cols + x];
  const stack = [at(0, level.rows - 1)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const opts = DIRS.map(d => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) })).filter(o => o.next && !o.next.seen);
    if (!opts.length) { stack.pop(); continue; }
    const { d, next } = opts[Math.floor(rng() * opts.length)];
    cur[d.wall] = false; next[d.opp] = false; next.seen = true; stack.push(next);
  }
  // Braid: knock extra walls to create loops — shortcuts that reward mapping.
  for (const c of cells) {
    if (rng() < level.braid) {
      const d = DIRS[Math.floor(rng() * 4)];
      const next = at(c.x + d.dx, c.y + d.dy);
      if (next) { c[d.wall] = false; next[d.opp] = false; }
    }
  }
  const start = { x: 0, y: level.rows - 1 };
  const exit = { x: level.cols - 1, y: 0 };
  const optimal = shortestPath(cells, level, start, exit).length - 1;
  // Place keys on far dead ends and locked gates on corridor cells.
  const deadEnds = cells.filter(c => openCount(c) === 1 && !(c.x === start.x && c.y === start.y) && !(c.x === exit.x && c.y === exit.y));
  deadEnds.sort(() => rng() - 0.5);
  const keys = deadEnds.slice(0, level.gates).map(c => ({ x: c.x, y: c.y, taken: false }));
  const gateCells = cells.filter(c => openCount(c) === 2 && Math.abs(c.x - start.x) + Math.abs(c.y - start.y) > level.cols / 2);
  gateCells.sort(() => rng() - 0.5);
  const gates = gateCells.slice(0, level.gates).map(c => ({ x: c.x, y: c.y, open: false }));
  return { cells, at, start, exit, optimal, keys, gates, rng };
}

export function openCount(c) { return ['n', 'e', 's', 'w'].filter(w => !c[w]).length; }

export function shortestPath(cells, level, from, to) {
  const key = (x, y) => y * level.cols + x;
  const prev = new Map([[key(from.x, from.y), null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    const cell = cells[key(cur.x, cur.y)];
    for (const d of DIRS) {
      if (cell[d.wall]) continue;
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= level.cols || ny >= level.rows) continue;
      if (!prev.has(key(nx, ny))) { prev.set(key(nx, ny), cur); queue.push({ x: nx, y: ny }); }
    }
  }
  const path = [];
  let cur = to;
  while (cur) { path.unshift(cur); cur = prev.get(key(cur.x, cur.y)); }
  return path;
}
