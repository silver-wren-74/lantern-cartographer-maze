// Canvas renderer: lantern-lit corridors, fog that lifts into a permanent
// chart, a golden exit pillar you can hunt by, and the filling minimap.
export function drawBoard(ctx, state, now) {
  const { level, maze, player, explored, flare } = state;
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const cs = Math.min(W / level.cols, H / level.rows);
  const ox = (W - cs * level.cols) / 2, oy = (H - cs * level.rows) / 2;
  state.view = { cs, ox, oy };
  ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, W, H);
  const px = ox + (player.rx + 0.5) * cs, py = oy + (player.ry + 0.5) * cs;
  const flicker = 1 + Math.sin(now / 130) * 0.03 + Math.sin(now / 47) * 0.015;
  const lanternR = cs * 3.4 * flicker * (state.oil < 15 ? 0.72 : 1);

  // Exit light pillar: visible through fog, so the goal is always worth hunting.
  const ex = ox + (maze.exit.x + 0.5) * cs, ey = oy + (maze.exit.y + 0.5) * cs;
  const beam = ctx.createLinearGradient(ex, 0, ex, ey);
  beam.addColorStop(0, 'rgba(255,205,80,0)');
  beam.addColorStop(1, `rgba(255,205,80,${0.34 + Math.sin(now / 300) * 0.08})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(ex - cs * 0.16, 0); ctx.lineTo(ex + cs * 0.16, 0);
  ctx.lineTo(ex + cs * 0.55, ey); ctx.lineTo(ex - cs * 0.55, ey);
  ctx.closePath(); ctx.fill();

  for (const c of maze.cells) {
    const x = ox + c.x * cs, y = oy + c.y * cs;
    const key = c.y * level.cols + c.x;
    const dist = Math.hypot(c.x - player.rx, c.y - player.ry);
    const lit = dist * cs < lanternR;
    const flared = flare && now < flare.until && Math.hypot(c.x - flare.x, c.y - flare.y) <= 4.5;
    if (!explored.has(key) && !lit && !flared) {
      ctx.fillStyle = (c.x + c.y) % 2 ? '#0d1326' : '#0a0f1f';
      ctx.fillRect(x, y, cs, cs);
      ctx.fillStyle = 'rgba(140,160,220,0.13)';
      ctx.beginPath(); ctx.arc(x + cs / 2, y + cs / 2, 1.4, 0, 7); ctx.fill();
      continue;
    }
    const warmth = Math.max(0, 1 - dist / 4.2);
    const base = flared ? [255, 226, 160] : [232 - warmth * -10, 205, 150];
    const dim = explored.has(key) && !lit && !flared ? 0.52 : 0.62 + warmth * 0.38;
    ctx.fillStyle = `rgb(${base.map(v => Math.round(v * dim)).join(',')})`;
    ctx.fillRect(x, y, cs, cs);
    // Parchment grain + route ink on charted cells.
    ctx.fillStyle = 'rgba(120,84,40,0.16)';
    ctx.fillRect(x + cs * 0.12, y + cs * 0.78, cs * 0.3, 1.6);
    if (state.trail.has(key)) {
      ctx.fillStyle = 'rgba(150,52,38,0.55)';
      ctx.beginPath(); ctx.arc(x + cs / 2, y + cs / 2, cs * 0.09, 0, 7); ctx.fill();
    }
    if (c.chalk) {
      ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = Math.max(2, cs * 0.09); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + cs * 0.3, y + cs * 0.3); ctx.lineTo(x + cs * 0.7, y + cs * 0.7);
      ctx.moveTo(x + cs * 0.7, y + cs * 0.3); ctx.lineTo(x + cs * 0.3, y + cs * 0.7);
      ctx.stroke();
    }
  }

  // Walls: thick ink, instantly readable.
  ctx.strokeStyle = '#1c2440'; ctx.lineCap = 'square';
  ctx.lineWidth = Math.max(3, cs * 0.17);
  ctx.beginPath();
  for (const c of maze.cells) {
    const key = c.y * level.cols + c.x;
    const dist = Math.hypot(c.x - player.rx, c.y - player.ry);
    const flared = flare && now < flare.until && Math.hypot(c.x - flare.x, c.y - flare.y) <= 4.5;
    if (!explored.has(key) && dist * cs >= lanternR && !flared) continue;
    const x = ox + c.x * cs, y = oy + c.y * cs;
    if (c.n) { ctx.moveTo(x, y); ctx.lineTo(x + cs, y); }
    if (c.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + cs); }
    if (c.e) { ctx.moveTo(x + cs, y); ctx.lineTo(x + cs, y + cs); }
    if (c.s) { ctx.moveTo(x, y + cs); ctx.lineTo(x + cs, y + cs); }
  }
  ctx.stroke();

  // Locked gates + keys.
  for (const g of maze.gates) {
    if (g.open) continue;
    const x = ox + g.x * cs, y = oy + g.y * cs;
    ctx.fillStyle = '#5a3d99'; ctx.fillRect(x + cs * 0.14, y + cs * 0.14, cs * 0.72, cs * 0.72);
    ctx.strokeStyle = '#d9c8ff'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + cs * 0.14 + i * cs * 0.18, y + cs * 0.14); ctx.lineTo(x + cs * 0.14 + i * cs * 0.18, y + cs * 0.86); ctx.stroke(); }
    ctx.fillStyle = '#ffe27a'; ctx.font = `bold ${cs * 0.42}px Georgia`; ctx.textAlign = 'center';
    ctx.fillText('⚿', x + cs / 2, y + cs * 0.68);
  }
  for (const k of maze.keys) {
    if (k.taken) continue;
    const x = ox + (k.x + 0.5) * cs, y = oy + (k.y + 0.5) * cs + Math.sin(now / 260) * 2;
    ctx.fillStyle = 'rgba(255,210,80,0.3)';
    ctx.beginPath(); ctx.arc(x, y, cs * 0.42, 0, 7); ctx.fill();
    ctx.font = `${cs * 0.62}px Georgia`; ctx.textAlign = 'center';
    ctx.fillText('🗝', x, y + cs * 0.22);
  }

  // Golden exit gate.
  const pulse = 1 + Math.sin(now / 240) * 0.07;
  ctx.save(); ctx.translate(ex, ey); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ffb52e';
  ctx.beginPath();
  ctx.moveTo(-cs * 0.36, cs * 0.42); ctx.lineTo(-cs * 0.36, -cs * 0.1);
  ctx.quadraticCurveTo(0, -cs * 0.62, cs * 0.36, -cs * 0.1);
  ctx.lineTo(cs * 0.36, cs * 0.42); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.moveTo(-cs * 0.22, cs * 0.42); ctx.lineTo(-cs * 0.22, -cs * 0.06);
  ctx.quadraticCurveTo(0, -cs * 0.42, cs * 0.22, -cs * 0.06);
  ctx.lineTo(cs * 0.22, cs * 0.42); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5200'; ctx.font = `bold ${cs * 0.4}px Georgia`; ctx.textAlign = 'center';
  ctx.fillText('★', 0, cs * 0.24);
  ctx.restore();

  // Lantern glow + cartographer.
  const glow = ctx.createRadialGradient(px, py, 0, px, py, lanternR);
  glow.addColorStop(0, 'rgba(255,190,90,0.34)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow; ctx.fillRect(px - lanternR, py - lanternR, lanternR * 2, lanternR * 2);
  ctx.save(); ctx.translate(px, py);
  const bob = Math.sin(now / 180) * cs * 0.03;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, cs * 0.34, cs * 0.26, cs * 0.09, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c73e2e'; // cloak
  ctx.beginPath();
  ctx.moveTo(0, -cs * 0.34 + bob);
  ctx.quadraticCurveTo(cs * 0.3, -cs * 0.05, cs * 0.26, cs * 0.36);
  ctx.lineTo(-cs * 0.26, cs * 0.36);
  ctx.quadraticCurveTo(-cs * 0.3, -cs * 0.05, 0, -cs * 0.34 + bob);
  ctx.fill();
  ctx.fillStyle = '#f2c99a'; // face
  ctx.beginPath(); ctx.arc(0, -cs * 0.2 + bob, cs * 0.16, 0, 7); ctx.fill();
  ctx.fillStyle = '#274b73'; // hat
  ctx.beginPath(); ctx.ellipse(0, -cs * 0.32 + bob, cs * 0.27, cs * 0.09, 0, 0, 7); ctx.fill();
  ctx.fillRect(-cs * 0.14, -cs * 0.52 + bob, cs * 0.28, cs * 0.22);
  // Lantern in hand, toward facing.
  const lx = player.face.x * cs * 0.34, ly = cs * 0.08 + player.face.y * cs * 0.2 + bob;
  ctx.strokeStyle = '#5a3a14'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(player.face.x * cs * 0.14, cs * 0.02); ctx.lineTo(lx, ly - cs * 0.14); ctx.stroke();
  ctx.fillStyle = '#ffd76a'; ctx.fillRect(lx - cs * 0.11, ly - cs * 0.14, cs * 0.22, cs * 0.28);
  ctx.strokeStyle = '#7a5210'; ctx.strokeRect(lx - cs * 0.11, ly - cs * 0.14, cs * 0.22, cs * 0.28);
  ctx.restore();

  // Particles (flare sparks, finish confetti).
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (state.shake > 0) { /* shake applied by caller via transform */ }
}

export function drawMinimap(ctx, state, now) {
  const { level, maze, player, explored } = state;
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const cs = Math.min(W / level.cols, H / level.rows);
  const ox = (W - cs * level.cols) / 2, oy = (H - cs * level.rows) / 2;
  ctx.fillStyle = '#101830'; ctx.fillRect(0, 0, W, H);
  for (const c of maze.cells) {
    const key = c.y * level.cols + c.x;
    if (!explored.has(key)) continue;
    const x = ox + c.x * cs, y = oy + c.y * cs;
    ctx.fillStyle = state.trail.has(key) ? '#e8b96a' : '#cdb27e';
    ctx.fillRect(x, y, cs, cs);
    ctx.strokeStyle = '#26304f'; ctx.lineWidth = Math.max(1, cs * 0.16);
    ctx.beginPath();
    if (c.n) { ctx.moveTo(x, y); ctx.lineTo(x + cs, y); }
    if (c.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + cs); }
    if (c.e) { ctx.moveTo(x + cs, y); ctx.lineTo(x + cs, y + cs); }
    if (c.s) { ctx.moveTo(x, y + cs); ctx.lineTo(x + cs, y + cs); }
    ctx.stroke();
    if (c.chalk) { ctx.fillStyle = '#fff'; ctx.fillRect(x + cs * 0.38, y + cs * 0.38, cs * 0.24, cs * 0.24); }
  }
  // Exit always marked on the chart; player pulses.
  const ex = ox + (maze.exit.x + 0.5) * cs, ey = oy + (maze.exit.y + 0.5) * cs;
  ctx.fillStyle = '#ffb52e';
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(3, cs * 0.42) * (1 + Math.sin(now / 240) * 0.15), 0, 7); ctx.fill();
  ctx.fillStyle = '#5a3600'; ctx.font = `bold ${Math.max(8, cs * 0.7)}px Georgia`; ctx.textAlign = 'center';
  ctx.fillText('★', ex, ey + Math.max(3, cs * 0.26));
  const px = ox + (player.rx + 0.5) * cs, py = oy + (player.ry + 0.5) * cs;
  ctx.fillStyle = '#e23b2e';
  ctx.beginPath(); ctx.arc(px, py, Math.max(2.6, cs * 0.34), 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
}

export function drawCompass(ctx, state) {
  const { maze, player } = state;
  const W = ctx.canvas.width, cx = W / 2, cy = ctx.canvas.height / 2, r = W / 2 - 4;
  ctx.clearRect(0, 0, W, ctx.canvas.height);
  ctx.fillStyle = '#16203c'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#c9a45c'; ctx.font = 'bold 10px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r + 12);
  const ang = Math.atan2(maze.exit.y - player.ry, maze.exit.x - player.rx);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
  ctx.fillStyle = '#ffb52e';
  ctx.beginPath(); ctx.moveTo(r - 8, 0); ctx.lineTo(-6, -5); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, 7); ctx.fill();
}
