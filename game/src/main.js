(() => {
// main.js — Twin Lanterns game logic and screens.
//
// One 1280x720 canvas stage, letterboxed to the window. The two scene
// panels are painted by render.js from the object lists built in
// scenes.js; this file owns state (campaign / zen / daily), input
// (mouse, touch, keyboard), scoring, hints, the magnifier, particles,
// overlays and persistence. Screenshot modes (?shot=title|play|found|
// complete) freeze deterministic, attractive states for the dossier.

// Classic scripts, not ES modules, so the game also runs from file://.
const { LEVELS, PANEL_W, PANEL_H, buildLevel, hitDifference, dailySeed, makeRng } = window.TLScenes;
const { drawScenePanel, drawObject, rr } = window.TLRender;
const { SoundBank } = window.TLAudio;

const W = 1280;
const H = 720;
const PANEL_L = { x: 32, y: 104 };
const PANEL_R = { x: 656, y: 104 };
const SAVE_KEY = 'twin-lanterns-v1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const baseSeed = params.get('seed') || String(Math.floor(1000 + Math.random() * 9000));

// ------------------------------------------------------------- persistence

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { unlocked: 1, stars: {}, best: 0, daily: {}, ...JSON.parse(raw) };
  } catch { /* private mode etc. — play without saving */ }
  return { unlocked: 1, stars: {}, best: 0, daily: {} };
}

const save = loadSave();

function persist() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch { /* ignore */ }
}

// ------------------------------------------------------------------- state

const G = {
  screen: 'title', // title | play | complete | campaign
  mode: 'campaign', // campaign | zen | daily
  levelIndex: 0,
  seed: baseSeed,
  data: null, // buildLevel result
  found: new Set(),
  score: 0,
  campaignScore: 0,
  combo: 0,
  bestCombo: 0,
  mistakes: 0,
  clicks: 0,
  hintsLeft: 3,
  hintsUsed: 0,
  timeLeft: 0,
  timeTotal: 0,
  elapsed: 0,
  paused: false,
  outcome: null, // win | timeup
  stars: 0,
  timeBonus: 0,
  message: '',
  messageUntil: 0,
  hint: null, // { diff, until }
  wrongMarks: [], // { side, x, y, until }
  particles: [],
  floaters: [],
  shakeUntil: 0,
  mouse: { x: -100, y: -100, down: false },
  cursor: { side: 'left', x: PANEL_W / 2, y: PANEL_H / 2, active: false },
  zoomToggle: false,
  shiftHeld: false,
  lastTickSecond: -1,
  t: 0,
  frozen: Boolean(shot),
  shareCopied: false,
  totals: { found: 0, clicks: 0, bestCombo: 0, time: 0 },
};

let buttons = [];
const preview = buildLevel(1, 'preview', 6);

// Offscreen panel renders (2x for crisp magnifier work).
function makePanelCanvas() {
  const c = document.createElement('canvas');
  c.width = PANEL_W * 2;
  c.height = PANEL_H * 2;
  return c;
}
const panelCanvasL = makePanelCanvas();
const panelCanvasR = makePanelCanvas();

function renderPanelOffscreen(target, objects) {
  const c = target.getContext('2d');
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.clearRect(0, 0, PANEL_W, PANEL_H);
  drawScenePanel(c, G.data.scene, objects, G.t);
}

// ------------------------------------------------------------------ sizing

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// --------------------------------------------------------------- game flow

function startLevel(mode, levelIndex, seed) {
  G.mode = mode;
  G.levelIndex = levelIndex;
  G.seed = String(seed);
  const diffOverride = mode === 'daily' ? 7 : null;
  G.data = buildLevel(levelIndex, G.seed, diffOverride);
  G.found = new Set();
  G.score = 0;
  G.combo = 0;
  G.bestCombo = 0;
  G.mistakes = 0;
  G.clicks = 0;
  G.hintsUsed = 0;
  G.hintsLeft = mode === 'zen' ? Infinity : 3;
  G.timeTotal = mode === 'zen' ? 0 : G.data.level.time;
  G.timeLeft = G.timeTotal;
  G.elapsed = 0;
  G.paused = false;
  G.outcome = null;
  G.hint = null;
  G.wrongMarks = [];
  G.particles = [];
  G.floaters = [];
  G.lastTickSecond = -1;
  G.shareCopied = false;
  G.screen = 'play';
  setMessage(
    mode === 'zen'
      ? 'Zen mode — no timer, hints are free. Breathe and look.'
      : `Find ${G.data.diffs.length} differences. Click either picture!`,
    4,
  );
}

function setMessage(text, seconds = 2.6) {
  G.message = text;
  G.messageUntil = G.t + seconds;
}

function remaining() {
  return G.data.diffs.length - G.found.size;
}

function markAt(side, x, y) {
  if (G.screen !== 'play' || G.paused || G.outcome) return;
  const diff = hitDifference(G.data.diffs, x, y, side);
  if (diff && G.found.has(diff.id)) return; // already ringed: no penalty
  G.clicks++;
  if (diff) {
    G.found.add(diff.id);
    G.combo++;
    G.bestCombo = Math.max(G.bestCombo, G.combo);
    const mult = 1 + Math.min(G.combo - 1, 6) * 0.5;
    const points = Math.round(100 * mult);
    G.score += points;
    sound.found(G.combo);
    spawnSparkles(PANEL_L.x + diff.x, PANEL_L.y + diff.y);
    spawnSparkles(PANEL_R.x + diff.x2, PANEL_R.y + diff.y2);
    addFloater(PANEL_R.x + diff.x2, PANEL_R.y + diff.y2 - 34, `+${points}`, '#ffd166');
    if (G.combo >= 3) {
      setMessage(`${G.combo} in a row — the lanterns approve!`, 1.8);
    } else if (remaining() === 1) {
      setMessage('One difference remains…', 2.2);
    }
    if (remaining() === 0) finishLevel(true);
  } else {
    G.mistakes++;
    G.combo = 0;
    G.score = Math.max(0, G.score - 25);
    if (G.mode !== 'zen') G.timeLeft = Math.max(0, G.timeLeft - 5);
    G.wrongMarks.push({ side, x, y, until: G.t + 0.9 });
    G.shakeUntil = G.t + 0.32;
    sound.wrong();
    setMessage(G.mode === 'zen' ? 'Not there — keep looking.' : 'Not there! −25 points, −5 seconds.', 1.8);
    if (G.mode !== 'zen' && G.timeLeft <= 0) finishLevel(false);
  }
}

function useHint() {
  if (G.screen !== 'play' || G.paused || G.outcome) return;
  if (G.hintsLeft <= 0) {
    setMessage('No hints left this level.', 1.8);
    return;
  }
  const unfound = G.data.diffs.filter((d) => !G.found.has(d.id));
  if (!unfound.length) return;
  const rng = makeRng(`${G.seed}:hint:${G.hintsUsed}:${G.found.size}`);
  const diff = unfound[Math.floor(rng() * unfound.length)];
  G.hint = { diff, until: G.t + 2.6 };
  G.hintsUsed++;
  if (G.hintsLeft !== Infinity) G.hintsLeft--;
  if (G.mode !== 'zen') G.score = Math.max(0, G.score - 50);
  sound.hint();
  setMessage(`Hint: something ${diff.label.replace(/^the /, '')}…`, 2.6);
}

function finishLevel(won) {
  G.outcome = won ? 'win' : 'timeup';
  G.completeAt = G.t;
  G.screen = 'complete';
  G.timeBonus = won && G.mode !== 'zen' ? Math.ceil(G.timeLeft) * 10 : 0;
  G.score += G.timeBonus;
  if (won) {
    G.stars = G.mistakes <= 1 && G.hintsUsed === 0 ? 3 : G.mistakes <= 3 ? 2 : 1;
    if (G.mode === 'campaign') {
      const prev = save.stars[G.levelIndex] || 0;
      save.stars[G.levelIndex] = Math.max(prev, G.stars);
      save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, G.levelIndex + 2));
      save.best = Math.max(save.best, G.campaignScore + G.score);
      persist();
    }
    if (G.mode === 'daily') {
      save.daily[G.seed] = { score: G.score, stars: G.stars };
      persist();
    }
    sound.complete();
    for (let i = 0; i < 5; i++) {
      spawnSparkles(240 + i * 200, 180 + (i % 2) * 90, 22);
    }
  } else {
    G.stars = 0;
    sound.timeUp();
  }
}

function nextLevel() {
  if (G.mode === 'campaign' && G.levelIndex >= LEVELS.length - 1) {
    G.totals = {
      found: G.found.size,
      clicks: G.clicks,
      bestCombo: G.bestCombo,
      time: G.elapsed,
    };
    G.screen = 'campaign';
    sound.campaign();
    return;
  }
  if (G.mode === 'campaign') G.campaignScore += G.score;
  const next = G.mode === 'campaign' ? G.levelIndex + 1 : G.levelIndex;
  startLevel(G.mode, next, `${baseSeed}-${next + 1}`);
}

function shareDaily() {
  const accuracy = G.clicks ? Math.round((G.found.size / G.clicks) * 100) : 100;
  const stars = '★'.repeat(G.stars) + '☆'.repeat(3 - G.stars);
  const text = `Twin Lanterns Daily ${G.seed}: ${G.found.size}/${G.data.diffs.length} found, `
    + `${G.score} pts, ${accuracy}% accuracy ${stars} (seed ${G.seed})`;
  const done = () => {
    G.shareCopied = true;
    setMessage('Result copied — share it anywhere!', 2.4);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else {
    fallbackCopy(text, done);
  }
}

function fallbackCopy(text, done) {
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  try {
    document.execCommand('copy');
    done();
  } catch {
    setMessage(text, 5);
  }
  area.remove();
}

// ---------------------------------------------------------------- particles

function spawnSparkles(x, y, count = 16) {
  const colors = ['#ffd166', '#ff8fb3', '#8fe3a0', '#6fc3ff', '#ffffff'];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 130;
    G.particles.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 60,
      life: 0,
      ttl: 0.7 + Math.random() * 0.7,
      r: 2 + Math.random() * 3.4,
      color: colors[i % colors.length],
    });
  }
}

function addFloater(x, y, text, color) {
  G.floaters.push({ x, y, text, color, life: 0, ttl: 1.25 });
}

function updateFx(dt) {
  for (const p of G.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 190 * dt;
    p.vx *= 0.985;
  }
  G.particles = G.particles.filter((p) => p.life < p.ttl);
  for (const f of G.floaters) {
    f.life += dt;
    f.y -= 42 * dt;
  }
  G.floaters = G.floaters.filter((f) => f.life < f.ttl);
  G.wrongMarks = G.wrongMarks.filter((m) => G.t < m.until);
  if (G.hint && G.t > G.hint.until) G.hint = null;
}

// ----------------------------------------------------------------- drawing

function text(str, x, y, size, color, align = 'center', weight = 700) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function stageBackground() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#241843');
  grad.addColorStop(0.55, '#1b1233');
  grad.addColorStop(1, '#140d26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // quiet stars
  const rng = makeRng('stage-stars');
  for (let i = 0; i < 90; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(G.t * 0.9 + i * 1.7));
    ctx.fillStyle = `rgba(255,240,210,${0.16 * tw})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function lanternString(y, count, scale = 0.72) {
  ctx.strokeStyle = 'rgba(255,232,194,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, y - 34);
  ctx.quadraticCurveTo(W / 2, y + 44, W + 10, y - 34);
  ctx.stroke();
  const colors = ['#ff5d5d', '#ffb26b', '#ffd166', '#7de3a7', '#6fc3ff', '#c39bff', '#ff8fb3'];
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const x = u * W;
    const sag = Math.sin(u * Math.PI) * 40;
    drawObject(ctx, {
      kind: 'lantern', x, y: y - 6 + sag, s: scale, flip: 1,
      c: colors[i % colors.length], lit: true,
    }, G.t);
  }
}

function button(x, y, w, h, label, action, opts = {}) {
  const hover = !opts.disabled
    && G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  buttons.push({ x, y, w, h, action, disabled: Boolean(opts.disabled) });
  ctx.save();
  if (opts.disabled) ctx.globalAlpha = 0.42;
  rr(ctx, x, y, w, h, h / 2);
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (opts.primary) {
    grad.addColorStop(0, hover ? '#ffc46b' : '#ffb26b');
    grad.addColorStop(1, hover ? '#ff8f5e' : '#f4842c');
  } else {
    grad.addColorStop(0, hover ? '#4a3577' : '#3a2a5e');
    grad.addColorStop(1, hover ? '#3a2a5e' : '#2c1f4a');
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = opts.primary ? 'rgba(255,240,210,0.85)' : 'rgba(255,214,150,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 19,
    opts.primary ? '#4a2408' : '#f3e5c8');
  ctx.restore();
  return hover;
}

function panelFrame(origin, label, accent) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  rr(ctx, origin.x - 5, origin.y - 5, PANEL_W + 10, PANEL_H + 10, 20);
  ctx.fillStyle = '#2c1f4a';
  ctx.fill();
  ctx.restore();
  rr(ctx, origin.x - 5, origin.y - 5, PANEL_W + 10, PANEL_H + 10, 20);
  ctx.strokeStyle = 'rgba(255,214,150,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // label chip
  rr(ctx, origin.x + 14, origin.y + 12, 132, 30, 15);
  ctx.fillStyle = 'rgba(20,13,38,0.78)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(label, origin.x + 80, origin.y + 28, 15, '#ffe8c2');
}

function foundRing(x, y, r, pulse = 0) {
  const wobble = 1 + Math.sin(G.t * 3.2 + x * 0.02) * 0.035 + pulse;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r * wobble, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(20,13,38,0.65)';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * wobble, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * wobble, -0.6, 0.9);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.stroke();
  // check badge
  const bx = x + r * wobble * 0.72;
  const by = y - r * wobble * 0.72;
  ctx.beginPath();
  ctx.arc(bx, by, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#2ec4b6';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bx - 6, by);
  ctx.lineTo(bx - 1.5, by + 5);
  ctx.lineTo(bx + 7, by - 5.5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawPanels() {
  const shake = G.t < G.shakeUntil
    ? Math.sin(G.t * 90) * 5 * ((G.shakeUntil - G.t) / 0.32)
    : 0;
  renderPanelOffscreen(panelCanvasL, G.data.objects);
  renderPanelOffscreen(panelCanvasR, G.data.altered);

  for (const [origin, img, label] of [
    [PANEL_L, panelCanvasL, 'ORIGINAL'],
    [PANEL_R, panelCanvasR, 'SPOT IT HERE'],
  ]) {
    ctx.save();
    ctx.translate(shake, 0);
    panelFrame(origin, label, G.data.level.accent);
    ctx.save();
    rr(ctx, origin.x, origin.y, PANEL_W, PANEL_H, 15);
    ctx.clip();
    ctx.drawImage(img, origin.x, origin.y, PANEL_W, PANEL_H);
    ctx.restore();
    ctx.restore();
  }

  // rings on both panels for every found difference
  ctx.save();
  ctx.translate(shake, 0);
  for (const diff of G.data.diffs) {
    if (!G.found.has(diff.id)) continue;
    foundRing(PANEL_L.x + diff.x, PANEL_L.y + diff.y, Math.min(diff.r, 46));
    foundRing(PANEL_R.x + diff.x2, PANEL_R.y + diff.y2, Math.min(diff.r, 46));
  }
  // hint pulse
  if (G.hint) {
    const d = G.hint.diff;
    const phase = (G.t * 1.6) % 1;
    for (const [origin, cx, cy] of [
      [PANEL_L, d.x, d.y], [PANEL_R, d.x2, d.y2],
    ]) {
      ctx.beginPath();
      ctx.arc(origin.x + cx, origin.y + cy, 30 + phase * 46, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(125,227,167,${0.85 * (1 - phase)})`;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(origin.x + cx, origin.y + cy, 26, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(125,227,167,0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // wrong-click marks
  for (const mark of G.wrongMarks) {
    const origin = mark.side === 'left' ? PANEL_L : PANEL_R;
    const left = Math.max(0, mark.until - G.t);
    ctx.save();
    ctx.globalAlpha = Math.min(1, left / 0.45);
    const x = origin.x + mark.x;
    const y = origin.y + mark.y;
    ctx.strokeStyle = '#ff5d5d';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 15, y - 15);
    ctx.lineTo(x + 15, y + 15);
    ctx.moveTo(x + 15, y - 15);
    ctx.lineTo(x - 15, y + 15);
    ctx.stroke();
    ctx.restore();
  }
  // keyboard cursor ring
  if (G.cursor.active && G.screen === 'play') {
    const origin = G.cursor.side === 'left' ? PANEL_L : PANEL_R;
    const x = origin.x + G.cursor.x;
    const y = origin.y + G.cursor.y;
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
  ctx.restore();
}

function drawMagnifier() {
  if (G.screen !== 'play' || G.paused) return;
  if (!G.zoomToggle && !G.shiftHeld) return;
  const { x, y } = G.mouse;
  const inL = x >= PANEL_L.x && x < PANEL_L.x + PANEL_W && y >= PANEL_L.y && y < PANEL_L.y + PANEL_H;
  const inR = x >= PANEL_R.x && x < PANEL_R.x + PANEL_W && y >= PANEL_R.y && y < PANEL_R.y + PANEL_H;
  if (!inL && !inR) return;
  const origin = inL ? PANEL_L : PANEL_R;
  const img = inL ? panelCanvasL : panelCanvasR;
  const zoom = 1.9;
  const radius = 112;
  const sx = (x - origin.x) * 2;
  const sy = (y - origin.y) * 2;
  const srcR = (radius / zoom) * 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#140d26';
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(img, sx - srcR, sy - srcR, srcR * 2, srcR * 2,
    x - radius, y - radius, radius * 2, radius * 2);
  // rings stay visible inside the lens
  for (const diff of G.data.diffs) {
    if (!G.found.has(diff.id)) continue;
    const cx = inL ? diff.x : diff.x2;
    const cy = inL ? diff.y : diff.y2;
    foundRing(x + (cx - (x - origin.x)) * zoom, y + (cy - (y - origin.y)) * zoom,
      Math.min(diff.r, 46) * zoom);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, radius - 6, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  lineHandle(x, y, radius);
}

function lineHandle(x, y, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius * 0.72, y + radius * 0.72);
  ctx.lineTo(x + radius * 1.12, y + radius * 1.12);
  ctx.strokeStyle = '#8a5a3b';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawFx() {
  for (const p of G.particles) {
    const a = 1 - p.life / p.ttl;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
    ctx.restore();
  }
  for (const f of G.floaters) {
    const a = 1 - f.life / f.ttl;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '800 30px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(20,13,38,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

// ------------------------------------------------------------------ screens

function drawTitle() {
  stageBackground();
  lanternString(34, 9, 0.62);
  text('TWIN LANTERNS', W / 2, 104, 60, '#ffe8c2', 'center', 800);
  text('S P O T   T H E   D I F F E R E N C E', W / 2, 144, 20, '#ffb26b');
  text('Two pictures. A handful of sneaky changes. How sharp are your eyes?',
    W / 2, 172, 17, '#cdbfe8', 'center', 600);

  // live preview: the night market, three differences already ringed
  const pw = 306;
  const ph = pw * (PANEL_H / PANEL_W);
  const py = 192;
  const lx = W / 2 - pw - 14;
  const rx = W / 2 + 14;
  for (const [px, objects, label] of [
    [lx, preview.objects, 'ORIGINAL'],
    [rx, preview.altered, 'SPOT IT HERE'],
  ]) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    rr(ctx, px - 4, py - 4, pw + 8, ph + 8, 16);
    ctx.fillStyle = '#2c1f4a';
    ctx.fill();
    ctx.restore();
    ctx.save();
    rr(ctx, px, py, pw, ph, 12);
    ctx.clip();
    ctx.translate(px, py);
    ctx.scale(pw / PANEL_W, pw / PANEL_W);
    drawScenePanel(ctx, preview.scene, objects, G.t);
    ctx.restore();
    rr(ctx, px + 10, py + 9, 118, 26, 13);
    ctx.fillStyle = 'rgba(20,13,38,0.78)';
    ctx.fill();
    text(label, px + 69, py + 23, 13, '#ffe8c2');
  }
  const scale = pw / PANEL_W;
  [preview.diffs[2], preview.diffs[4], preview.diffs[5]].forEach((diff) => {
    foundRing(lx + diff.x * scale, py + diff.y * scale, Math.min(diff.r, 46) * scale);
    foundRing(rx + diff.x2 * scale, py + diff.y2 * scale, Math.min(diff.r, 46) * scale);
  });
  text('3 of 6 found — 3 remain', W / 2, py + ph + 24, 18, '#8fe3a0');

  const by = py + ph + 44;
  button(W / 2 - 402, by, 252, 52, '▶  Campaign', () => {
    G.campaignScore = 0;
    startLevel('campaign', 0, `${baseSeed}-1`);
  }, { primary: true, size: 21 });
  button(W / 2 - 126, by, 252, 52, '☾  Zen mode', () => {
    startLevel('zen', Math.floor(Math.random() * LEVELS.length), baseSeed);
  }, { size: 21 });
  button(W / 2 + 150, by, 252, 52, '✦  Daily puzzle', () => {
    const seed = dailySeed();
    const levelIndex = Number(seed.slice(-2)) % LEVELS.length;
    startLevel('daily', levelIndex, seed);
  }, { size: 21 });

  // level select cards
  const cardW = 232;
  const cardY = by + 66;
  LEVELS.forEach((level, i) => {
    const x = W / 2 - (cardW * 5 + 16 * 4) / 2 + i * (cardW + 16);
    const unlocked = i < save.unlocked;
    const hover = unlocked && G.mouse.x >= x && G.mouse.x <= x + cardW
      && G.mouse.y >= cardY && G.mouse.y <= cardY + 82;
    buttons.push({
      x, y: cardY, w: cardW, h: 82, disabled: !unlocked,
      action: () => {
        G.campaignScore = 0;
        startLevel('campaign', i, `${baseSeed}-${i + 1}`);
      },
    });
    ctx.save();
    if (!unlocked) ctx.globalAlpha = 0.45;
    rr(ctx, x, cardY, cardW, 82, 14);
    ctx.fillStyle = hover ? '#44316e' : '#2c1f4a';
    ctx.fill();
    ctx.strokeStyle = level.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(`${i + 1}. ${level.name}`, x + cardW / 2, cardY + 24, 18, '#ffe8c2');
    const stars = save.stars[i] || 0;
    text(unlocked ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}  ·  ${level.diffs} differences` : '🔒 locked',
      x + cardW / 2, cardY + 52, 16, level.accent, 'center', 600);
    text(level.tagline, x + cardW / 2, cardY + 69, 12.5, '#a99cc9', 'center', 600);
    ctx.restore();
  });

  text(`Best campaign score ${save.best}   ·   seed ${baseSeed}   ·   Click either picture · H hint · Shift magnifier · Arrows + Enter to play by keyboard`,
    W / 2, H - 20, 14.5, '#8f81b5', 'center', 600);
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawHud() {
  const level = G.data.level;
  const modeLabel = G.mode === 'campaign'
    ? `Level ${G.levelIndex + 1} of ${LEVELS.length}`
    : G.mode === 'zen' ? 'Zen mode' : `Daily ${G.seed}`;
  text(level.name, 36, 34, 30, '#ffe8c2', 'left', 800);
  text(`${modeLabel} · seed ${G.seed}`, 36, 66, 16, '#a99cc9', 'left', 600);

  // found counter with dots — the heart of the HUD
  const total = G.data.diffs.length;
  const found = G.found.size;
  text(`${found} / ${total} found`, W / 2, 32, 32, '#ffffff', 'center', 800);
  text(`${total - found} remain${total - found === 1 ? 's' : ''}`, W / 2, 64, 16, '#8fe3a0', 'center', 700);
  const dotGap = 26;
  const dotsX = W / 2 - ((total - 1) * dotGap) / 2;
  for (let i = 0; i < total; i++) {
    ctx.beginPath();
    ctx.arc(dotsX + i * dotGap, 86, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < found ? '#ffd166' : 'rgba(255,255,255,0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,150,0.6)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (i < found) {
      ctx.beginPath();
      ctx.moveTo(dotsX + i * dotGap - 4, 86);
      ctx.lineTo(dotsX + i * dotGap - 1, 90);
      ctx.lineTo(dotsX + i * dotGap + 5, 81);
      ctx.strokeStyle = '#4a2408';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  // score, combo, timer
  text(`Score ${G.score}`, W - 36, 34, 28, '#ffd166', 'right', 800);
  if (G.combo >= 2) {
    const flicker = 1 + Math.sin(G.t * 9) * 0.08;
    ctx.save();
    ctx.translate(W - 36, 66);
    ctx.scale(flicker, flicker);
    text(`🔥 combo ×${G.combo}`, 0, 0, 19, '#ff9e6b', 'right', 800);
    ctx.restore();
  } else if (G.mode === 'zen') {
    text('no timer — breathe', W - 36, 66, 16, '#a99cc9', 'right', 600);
  }
  if (G.mode !== 'zen') {
    const frac = Math.max(0, G.timeLeft / G.timeTotal);
    const barW = 300;
    const barX = W - 36 - barW;
    rr(ctx, barX, 80, barW, 12, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fill();
    if (frac > 0) {
      rr(ctx, barX, 80, Math.max(12, barW * frac), 12, 6);
      ctx.fillStyle = G.timeLeft <= 15 ? '#ff5d5d' : frac < 0.35 ? '#ffb26b' : '#7de3a7';
      ctx.fill();
    }
    text(`⏱ ${formatTime(G.timeLeft)}`, barX - 14, 87, 19,
      G.timeLeft <= 15 ? '#ff8f8f' : '#cdbfe8', 'right', 800);
  }
}

function drawBottomBar() {
  const y = 640;
  const hintLabel = G.hintsLeft === Infinity ? '💡 Hint (H) ∞' : `💡 Hint (H) ×${G.hintsLeft}`;
  button(36, y, 196, 48, hintLabel, useHint, { disabled: G.hintsLeft <= 0, size: 18 });
  button(246, y, 196, 48, G.zoomToggle ? '🔍 Zoom on' : '🔍 Zoom (Shift)', () => {
    G.zoomToggle = !G.zoomToggle;
  }, { size: 18 });
  button(456, y, 150, 48, G.paused ? '▶ Resume' : '❚❚ Pause', () => {
    G.paused = !G.paused;
  }, { size: 18 });
  button(620, y, 150, 48, sound.muted ? '🔇 Sound' : '🔊 Sound', () => {
    sound.setMuted(!sound.muted);
  }, { size: 18 });
  button(784, y, 150, 48, '⌂ Menu', () => {
    G.screen = 'title';
  }, { size: 18 });
  button(948, y, 196, 48, '↻ Restart', () => {
    startLevel(G.mode, G.levelIndex, G.seed);
  }, { size: 18 });
  if (G.message && G.t < G.messageUntil) {
    text(G.message, W / 2, 630, 15.5, '#ffe8c2', 'center', 700);
  } else {
    text('Click a difference on either picture · arrows + Enter · Tab switches picture · M mute · Esc pause',
      W / 2, 630, 14.5, '#8f81b5', 'center', 600);
  }
}

function drawPlay() {
  stageBackground();
  drawHud();
  drawPanels();
  drawBottomBar();
  drawMagnifier();
  drawFx();
  if (G.paused) {
    ctx.fillStyle = 'rgba(16,10,32,0.72)';
    ctx.fillRect(0, 0, W, H);
    lanternString(150, 7, 0.8);
    text('Paused', W / 2, 320, 54, '#ffe8c2', 'center', 800);
    text('The lanterns wait for you.', W / 2, 366, 20, '#cdbfe8', 'center', 600);
    button(W / 2 - 130, 404, 260, 56, '▶  Keep looking', () => { G.paused = false; },
      { primary: true, size: 21 });
    button(W / 2 - 130, 476, 260, 52, '⌂  Menu', () => { G.screen = 'title'; }, { size: 19 });
  }
}

function starRow(cx, y, earned, size = 44) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * (size + 22);
    const pop = G.frozen ? 1 : Math.min(1, Math.max(0, (G.t - (G.completeAt || 0) - i * 0.22) * 3));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pop, pop);
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? size : size * 0.46;
      const a = -Math.PI / 2 + (k / 10) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = i < earned ? '#ffd166' : 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.strokeStyle = i < earned ? '#f4842c' : 'rgba(255,214,150,0.4)';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }
}

function statLine(label, value, x, y) {
  text(label, x - 150, y, 19, '#a99cc9', 'left', 600);
  text(value, x + 150, y, 20, '#ffe8c2', 'right', 800);
}

function drawComplete() {
  stageBackground();
  drawHud();
  drawPanels();
  ctx.fillStyle = 'rgba(16,10,32,0.62)';
  ctx.fillRect(0, 0, W, H);
  drawFx();

  const cardW = 560;
  const cardH = 520;
  const x = W / 2 - cardW / 2;
  const y = H / 2 - cardH / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  rr(ctx, x, y, cardW, cardH, 26);
  const grad = ctx.createLinearGradient(0, y, 0, y + cardH);
  grad.addColorStop(0, '#3a2a5e');
  grad.addColorStop(1, '#241843');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, cardW, cardH, 26);
  ctx.strokeStyle = 'rgba(255,214,150,0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const won = G.outcome === 'win';
  text(won ? 'Level complete!' : "Time's up!", W / 2, y + 58, 42, '#ffe8c2', 'center', 800);
  text(`${G.data.level.name} · ${G.mode === 'daily' ? `Daily ${G.seed}` : G.mode}`,
    W / 2, y + 98, 18, '#a99cc9', 'center', 600);
  if (won) starRow(W / 2, y + 158, G.stars);
  else text(`You found ${G.found.size} of ${G.data.diffs.length} — ${remaining()} still hide.`,
    W / 2, y + 152, 20, '#ffb3c1', 'center', 700);

  const accuracy = G.clicks ? Math.round((G.found.size / G.clicks) * 100) : 100;
  let sy = y + 226;
  statLine('Differences found', `${G.found.size} / ${G.data.diffs.length}`, W / 2, sy); sy += 38;
  statLine('Accuracy', `${accuracy}%  (${G.mistakes} misses)`, W / 2, sy); sy += 38;
  statLine('Best combo', `×${Math.max(G.bestCombo, 1)}`, W / 2, sy); sy += 38;
  if (G.mode !== 'zen') {
    statLine(won ? 'Time bonus' : 'Time left', won ? `+${G.timeBonus}` : formatTime(G.timeLeft), W / 2, sy);
    sy += 38;
  }
  statLine('Score', `${G.score}`, W / 2, sy);

  const by = y + cardH - 76;
  if (G.mode === 'daily' && won) {
    button(x + 36, by, 226, 54, G.shareCopied ? '✓ Copied!' : '⧉ Share result', shareDaily,
      { primary: true, size: 19 });
    button(x + 282, by, 242, 54, '⌂  Menu', () => { G.screen = 'title'; }, { size: 19 });
  } else if (won && G.mode === 'campaign') {
    const last = G.levelIndex >= LEVELS.length - 1;
    button(x + 36, by, 242, 54, last ? '🏮 Finish' : 'Next level ▶', nextLevel,
      { primary: true, size: 20 });
    button(x + 298, by, 226, 54, '↻ Replay', () => startLevel(G.mode, G.levelIndex, G.seed),
      { size: 19 });
  } else {
    button(x + 36, by, 242, 54, '↻ Try again', () => startLevel(G.mode, G.levelIndex, G.seed),
      { primary: true, size: 20 });
    button(x + 298, by, 226, 54, '⌂  Menu', () => { G.screen = 'title'; }, { size: 19 });
  }
}

function drawCampaign() {
  stageBackground();
  lanternString(86, 11, 0.9);
  text('🏮  Campaign complete!  🏮', W / 2, 210, 52, '#ffe8c2', 'center', 800);
  text('Every lantern in the valley is lit, and every difference found.',
    W / 2, 262, 21, '#cdbfe8', 'center', 600);
  const totalStars = LEVELS.reduce((sum, _l, i) => sum + (save.stars[i] || 0), 0);
  starRow(W / 2, 340, Math.min(3, Math.round(totalStars / 5)), 40);
  text(`${totalStars} of ${LEVELS.length * 3} stars across five scenes`, W / 2, 402, 19, '#ffd166');
  let sy = 452;
  statLine('Campaign score', `${G.campaignScore + G.score}`, W / 2, sy); sy += 40;
  statLine('Best campaign score', `${save.best}`, W / 2, sy); sy += 40;
  statLine('Best combo (final level)', `×${Math.max(G.totals.bestCombo, 1)}`, W / 2, sy);
  button(W / 2 - 262, 596, 252, 56, '↻  Play again', () => {
    G.campaignScore = 0;
    startLevel('campaign', 0, `${baseSeed}-1`);
  }, { primary: true, size: 20 });
  button(W / 2 + 10, 596, 252, 56, '⌂  Menu', () => { G.screen = 'title'; }, { size: 20 });
}

// -------------------------------------------------------------------- input

function toStage(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const pos = toStage(event);
  G.mouse.x = pos.x;
  G.mouse.y = pos.y;
});

canvas.addEventListener('pointerdown', (event) => {
  sound.unlock();
  const pos = toStage(event);
  G.mouse.x = pos.x;
  G.mouse.y = pos.y;
  G.mouse.down = true;
  G.cursor.active = false;
  for (const b of buttons) {
    if (b.disabled) continue;
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
      sound.click();
      b.action();
      return;
    }
  }
  if (G.screen !== 'play' || G.paused) return;
  for (const [side, origin] of [['left', PANEL_L], ['right', PANEL_R]]) {
    if (pos.x >= origin.x && pos.x < origin.x + PANEL_W
      && pos.y >= origin.y && pos.y < origin.y + PANEL_H) {
      markAt(side, pos.x - origin.x, pos.y - origin.y);
      return;
    }
  }
});

window.addEventListener('pointerup', () => {
  G.mouse.down = false;
});

window.addEventListener('keydown', (event) => {
  sound.unlock();
  const key = event.key;
  if (key === 'Shift') G.shiftHeld = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(key)) {
    event.preventDefault();
  }
  if (key === 'm' || key === 'M') {
    sound.setMuted(!sound.muted);
    return;
  }
  if (G.screen !== 'play') {
    if ((key === 'Enter' || key === ' ') && G.screen === 'title') {
      G.campaignScore = 0;
      startLevel('campaign', 0, `${baseSeed}-1`);
    }
    return;
  }
  if (key === 'Escape' || key === 'p' || key === 'P') {
    G.paused = !G.paused;
    return;
  }
  if (G.paused) return;
  const step = event.shiftKey ? 42 : 18;
  switch (key) {
    case 'ArrowLeft':
      G.cursor.active = true;
      G.cursor.x = Math.max(16, G.cursor.x - step);
      break;
    case 'ArrowRight':
      G.cursor.active = true;
      G.cursor.x = Math.min(PANEL_W - 16, G.cursor.x + step);
      break;
    case 'ArrowUp':
      G.cursor.active = true;
      G.cursor.y = Math.max(16, G.cursor.y - step);
      break;
    case 'ArrowDown':
      G.cursor.active = true;
      G.cursor.y = Math.min(PANEL_H - 16, G.cursor.y + step);
      break;
    case 'Tab':
      G.cursor.active = true;
      G.cursor.side = G.cursor.side === 'left' ? 'right' : 'left';
      break;
    case 'Enter':
    case ' ':
      G.cursor.active = true;
      markAt(G.cursor.side, G.cursor.x, G.cursor.y);
      break;
    case 'h':
    case 'H':
      useHint();
      break;
    case 'z':
    case 'Z':
      G.zoomToggle = !G.zoomToggle;
      break;
    default:
      break;
  }
});

window.addEventListener('keyup', (event) => {
  if (event.key === 'Shift') G.shiftHeld = false;
});

// ------------------------------------------------------------- screenshot rig
// ?shot=title|play|found|complete renders a frozen, seeded state so the
// dossier screenshots are real frames of the game at its best.

function setupShot(name) {
  G.t = 2.4;
  if (name === 'title') {
    G.screen = 'title';
    return;
  }
  if (name === 'play') {
    startLevel('campaign', 1, '7');
    preFind(3, 850, 3);
    G.timeLeft = 118;
    setMessage('3 in a row — the lanterns approve!', 99);
    return;
  }
  if (name === 'found') {
    startLevel('campaign', 4, '7');
    preFind(5, 1650, 4);
    G.timeLeft = 142;
    G.hintsLeft = 2;
    setMessage('One of the bakery lanterns changed colour…', 99);
    return;
  }
  if (name === 'complete') {
    startLevel('campaign', 2, '7');
    preFind(G.data.diffs.length, 1240, 5);
    G.timeLeft = 74;
    G.completeAt = G.t - 2;
    finishLevel(true);
    G.completeAt = G.t - 2;
  }
}

function preFind(count, score, combo) {
  G.data.diffs.slice(0, count).forEach((diff) => G.found.add(diff.id));
  G.score = score;
  G.combo = combo;
  G.bestCombo = combo;
  G.clicks = count;
  // a few frozen sparkles around the most recent find
  const last = G.data.diffs[count - 1];
  if (last) {
    const rng = makeRng('shot-sparkles');
    for (let i = 0; i < 26; i++) {
      const a = rng() * Math.PI * 2;
      const d = 24 + rng() * 52;
      G.particles.push({
        x: PANEL_R.x + last.x2 + Math.cos(a) * d,
        y: PANEL_R.y + last.y2 + Math.sin(a) * d,
        vx: 0, vy: 0, life: 0, ttl: 99,
        r: 2 + rng() * 3.4,
        color: ['#ffd166', '#ff8fb3', '#8fe3a0', '#ffffff'][i % 4],
      });
    }
    G.floaters.push({
      x: PANEL_R.x + last.x2, y: PANEL_R.y + last.y2 - 44,
      text: '+200', color: '#ffd166', life: 0, ttl: 99,
    });
  }
}

// ---------------------------------------------------------------- main loop

let lastFrame = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!G.frozen) {
    G.t += dt;
    if (G.screen === 'play' && !G.paused && !G.outcome) {
      G.elapsed += dt;
      if (G.mode !== 'zen') {
        G.timeLeft -= dt;
        const whole = Math.ceil(G.timeLeft);
        if (whole <= 10 && whole > 0 && whole !== G.lastTickSecond) {
          G.lastTickSecond = whole;
          sound.tick();
        }
        if (G.timeLeft <= 0) {
          G.timeLeft = 0;
          finishLevel(false);
        }
      }
    }
    updateFx(dt);
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buttons = [];
  if (G.screen === 'title') drawTitle();
  else if (G.screen === 'play') drawPlay();
  else if (G.screen === 'complete') drawComplete();
  else if (G.screen === 'campaign') drawCampaign();
  requestAnimationFrame(frame);
}

// --------------------------------------------------------------------- boot

if (shot) {
  setupShot(shot);
} else if (params.get('level')) {
  const levelIndex = Math.max(0, Math.min(LEVELS.length - 1, Number(params.get('level')) - 1 || 0));
  startLevel(params.get('mode') || 'campaign', levelIndex, baseSeed);
} else if (params.get('mode') === 'daily') {
  const seed = dailySeed();
  startLevel('daily', Number(seed.slice(-2)) % LEVELS.length, seed);
} else if (params.get('mode') === 'zen') {
  startLevel('zen', 0, baseSeed);
}

requestAnimationFrame(frame);

})();
