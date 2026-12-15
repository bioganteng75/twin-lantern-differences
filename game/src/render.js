(() => {
// render.js — all of Twin Lanterns' illustration. Every scene is painted
// with canvas paths at draw time: layered gradient backdrops per place,
// then the scene's object list (see scenes.js) painted back to front by
// one small painter per object kind. No images, no fonts to load, so the
// game renders identically from file:// and from a static server.

const { PANEL_W, PANEL_H } = window.TLScenes;

/** Rounded-rectangle path (ctx.roundRect is not in every browser yet). */
function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2, stroke, width = 3) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function vGradient(ctx, y0, y1, stops) {
  const grad = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  return grad;
}

function glow(ctx, x, y, r, color) {
  const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// ------------------------------------------------------------- backdrops
// Each backdrop paints the fixed stage of a place — sky, ground, distant
// silhouettes. Anything the player can hunt for lives in the object list.

function backdropHarbor(ctx, t) {
  ctx.fillStyle = vGradient(ctx, 0, 320, [
    [0, '#6a5aa8'], [0.45, '#c86b98'], [0.78, '#ff9e7d'], [1, '#ffd9a0'],
  ]);
  ctx.fillRect(0, 0, PANEL_W, 322);
  // distant headland
  poly(ctx, [[0, 322], [0, 262], [120, 232], [250, 292], [360, 322]], 'rgba(90,64,110,0.55)');
  poly(ctx, [[592, 322], [592, 250], [486, 226], [392, 292], [330, 322]], 'rgba(90,64,110,0.4)');
  // sea
  ctx.fillStyle = vGradient(ctx, 318, 456, [[0, '#e8907c'], [0.25, '#4f86a8'], [1, '#2c5f7c']]);
  ctx.fillRect(0, 318, PANEL_W, 140);
  ctx.fillStyle = 'rgba(255,214,150,0.35)';
  for (let i = 0; i < 9; i++) {
    const w = 26 + i * 9;
    ctx.fillRect(472 - w / 2 + Math.sin(t * 1.4 + i) * 5, 330 + i * 13, w, 4);
  }
  // pier
  ctx.fillStyle = '#8a5a3b';
  ctx.fillRect(0, 452, PANEL_W, 60);
  ctx.fillStyle = '#a06a42';
  ctx.fillRect(0, 452, PANEL_W, 10);
  ctx.strokeStyle = 'rgba(60,36,18,0.45)';
  ctx.lineWidth = 2;
  for (let x = 24; x < PANEL_W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 462);
    ctx.lineTo(x - 8, 512);
    ctx.stroke();
  }
  for (const x of [70, 250, 430, 560]) {
    ctx.fillStyle = '#6d4527';
    ctx.fillRect(x, 430, 12, 34);
  }
}

function backdropMarket(ctx) {
  ctx.fillStyle = vGradient(ctx, 0, 512, [
    [0, '#1d1440'], [0.5, '#35215e'], [0.82, '#5c2a52'], [1, '#6e3350'],
  ]);
  ctx.fillRect(0, 0, PANEL_W, PANEL_H);
  // far rooftops
  ctx.fillStyle = 'rgba(24,16,48,0.85)';
  poly(ctx, [[0, 300], [0, 210], [70, 176], [150, 210], [150, 300]], 'rgba(24,16,48,0.85)');
  poly(ctx, [[430, 300], [430, 196], [512, 162], [592, 196], [592, 300]], 'rgba(24,16,48,0.85)');
  poly(ctx, [[236, 300], [236, 150], [296, 112], [356, 150], [356, 300]], 'rgba(30,20,58,0.9)');
  // lantern strings (the lanterns themselves are objects)
  ctx.strokeStyle = 'rgba(255,232,194,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, 96);
  ctx.quadraticCurveTo(296, 168, 582, 92);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(30, 178);
  ctx.quadraticCurveTo(296, 240, 562, 174);
  ctx.stroke();
  // street
  ctx.fillStyle = vGradient(ctx, 438, 512, [[0, '#4a2c50'], [1, '#33203e']]);
  ctx.fillRect(0, 438, PANEL_W, 74);
  ctx.strokeStyle = 'rgba(255,214,150,0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.ellipse(50 + i * 74, 472 + (i % 2) * 22, 34, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  glow(ctx, 142, 392, 170, 'rgba(255,150,90,0.16)');
  glow(ctx, 452, 392, 170, 'rgba(90,220,200,0.13)');
}

function backdropGreenhouse(ctx) {
  ctx.fillStyle = vGradient(ctx, 0, 512, [
    [0, '#cdeecb'], [0.55, '#a8dcb2'], [1, '#7fb98a'],
  ]);
  ctx.fillRect(0, 0, PANEL_W, PANEL_H);
  // glass arches
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 5;
  for (const x of [74, 198, 296, 394, 518]) {
    ctx.beginPath();
    ctx.moveTo(x, 512);
    ctx.lineTo(x, 150);
    ctx.quadraticCurveTo(x, 40, 296, 26);
    ctx.stroke();
  }
  ctx.lineWidth = 3;
  for (const y of [120, 210, 300]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(296, y - 46, 592, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,220,0.20)';
  poly(ctx, [[120, 0], [300, 0], [170, 512], [30, 512]], 'rgba(255,255,220,0.16)');
  // soil path
  ctx.fillStyle = vGradient(ctx, 448, 512, [[0, '#8a6a4a'], [1, '#6d4c33']]);
  ctx.fillRect(0, 448, PANEL_W, 64);
  ctx.fillStyle = '#a8845e';
  poly(ctx, [[238, 512], [282, 452], [316, 452], [366, 512]], '#b08a5e');
  glow(ctx, 296, 300, 220, 'rgba(255,246,190,0.20)');
}

function backdropStation(ctx) {
  ctx.fillStyle = vGradient(ctx, 0, 340, [
    [0, '#8ec9ee'], [0.6, '#c4e6f7'], [1, '#eaf7ff'],
  ]);
  ctx.fillRect(0, 0, PANEL_W, 344);
  // mountains with snow caps
  const peaks = [[-30, 344, 150, 120], [130, 344, 310, 84], [320, 344, 470, 128], [452, 344, 622, 150]];
  for (const [x0, y0, x1, y1] of peaks) {
    poly(ctx, [[x0, y0], [(x0 + x1) / 2, y1], [x1, y0]], '#7d9dbd');
    const cx = (x0 + x1) / 2;
    poly(ctx, [[cx - 34, y1 + 52], [cx, y1], [cx + 34, y1 + 52], [cx + 12, y1 + 40], [cx, y1 + 54], [cx - 14, y1 + 38]], '#ffffff');
  }
  // meadow and ballast
  ctx.fillStyle = vGradient(ctx, 336, 430, [[0, '#7fbf7a'], [1, '#5da464']]);
  ctx.fillRect(0, 336, PANEL_W, 96);
  ctx.fillStyle = '#8d8578';
  ctx.fillRect(0, 428, PANEL_W, 84);
  ctx.fillStyle = '#a89d8a';
  ctx.fillRect(0, 428, PANEL_W, 12);
  // rails and sleepers
  ctx.fillStyle = '#5e4a33';
  for (let x = 8; x < PANEL_W; x += 34) ctx.fillRect(x, 486, 20, 8);
  ctx.fillStyle = '#c9ced6';
  ctx.fillRect(0, 484, PANEL_W, 4);
  ctx.fillRect(0, 496, PANEL_W, 4);
  // platform edge in the foreground
  ctx.fillStyle = '#cbb99b';
  ctx.fillRect(0, 500, PANEL_W, 12);
}

function backdropBakery(ctx) {
  ctx.fillStyle = vGradient(ctx, 0, 512, [
    [0, '#f7e3c3'], [0.6, '#f3d3ae'], [1, '#eac49c'],
  ]);
  ctx.fillRect(0, 0, PANEL_W, PANEL_H);
  // wallpaper dots
  ctx.fillStyle = 'rgba(190,120,80,0.16)';
  for (let y = 34; y < 400; y += 44) {
    for (let x = 26 + ((y / 44) % 2) * 22; x < PANEL_W; x += 46) {
      circle(ctx, x, y, 4, 'rgba(190,120,80,0.16)');
    }
  }
  // wainscot + counter front
  ctx.fillStyle = '#b07a52';
  ctx.fillRect(0, 404, PANEL_W, 10);
  ctx.fillStyle = '#96633f';
  ctx.fillRect(0, 458, PANEL_W, 54);
  ctx.strokeStyle = 'rgba(70,42,22,0.5)';
  ctx.lineWidth = 2;
  for (let x = 60; x < PANEL_W; x += 92) {
    rr(ctx, x, 466, 70, 38, 6);
    ctx.stroke();
  }
  glow(ctx, 300, 170, 250, 'rgba(255,190,100,0.18)');
}

const BACKDROPS = {
  harbor: backdropHarbor,
  market: backdropMarket,
  greenhouse: backdropGreenhouse,
  station: backdropStation,
  bakery: backdropBakery,
};

// --------------------------------------------------------- object painters
// Each painter draws one object centred on (0,0); drawObject applies the
// object's position, scale and flip first. `t` is seconds, for gentle
// idle animation (bobbing boats, flapping wings, flickering lanterns).

function paintSun(ctx, o, t) {
  glow(ctx, 0, 0, 74, 'rgba(255,190,90,0.45)');
  ctx.save();
  ctx.rotate(t * 0.05);
  ctx.strokeStyle = o.c;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 38, Math.sin(a) * 38);
    ctx.lineTo(Math.cos(a) * 50, Math.sin(a) * 50);
    ctx.stroke();
  }
  ctx.restore();
  circle(ctx, 0, 0, 31, o.c);
  circle(ctx, -9, -4, 4, '#7a4a2b');
  circle(ctx, 9, -4, 4, '#7a4a2b');
  ctx.beginPath();
  ctx.arc(0, 4, 12, 0.25, Math.PI - 0.25);
  ctx.strokeStyle = '#7a4a2b';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  circle(ctx, -17, 6, 6, 'rgba(255,120,120,0.55)');
  circle(ctx, 17, 6, 6, 'rgba(255,120,120,0.55)');
}

function paintMoon(ctx, o) {
  glow(ctx, 0, 0, 62, 'rgba(255,238,194,0.35)');
  circle(ctx, 0, 0, 28, o.c);
  circle(ctx, 13, -8, 23, 'rgba(53,33,94,0.92)');
  circle(ctx, -12, 10, 5, 'rgba(214,178,110,0.7)');
  circle(ctx, -4, -14, 4, 'rgba(214,178,110,0.6)');
}

function paintCloud(ctx, o) {
  ellipse(ctx, 0, 6, 44, 20, o.c);
  circle(ctx, -24, 2, 20, o.c);
  circle(ctx, 4, -10, 26, o.c);
  circle(ctx, 28, 2, 18, o.c);
  ellipse(ctx, 2, 14, 40, 12, 'rgba(120,90,140,0.18)');
}

function paintStar(ctx, o, t) {
  const tw = 0.85 + Math.sin(t * 2.4 + o.x) * 0.15;
  ctx.save();
  ctx.scale(tw, tw);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 15 : 6.5;
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = o.c;
  ctx.fill();
  ctx.restore();
}

function paintBird(ctx, o, t) {
  const flap = Math.sin(t * 6 + o.x * 0.05) * 7;
  ellipse(ctx, 0, 2, 17, 11, o.c);
  circle(ctx, 15, -6, 9, o.c);
  poly(ctx, [[23, -8], [34, -4], [23, -1]], o.c2 || '#ffb26b');
  circle(ctx, 17, -8, 2.4, '#ffffff');
  poly(ctx, [[-14, 0], [-30, -8 - flap * 0.4], [-27, 5]], o.c);
  ctx.beginPath();
  ctx.ellipse(-2, -4 - flap * 0.5, 15, 6, -0.5 - flap * 0.02, 0, Math.PI * 2);
  ctx.fillStyle = o.c;
  ctx.fill();
  line(ctx, 2, 12, 2, 19, '#7a4a2b', 2.5);
  line(ctx, 9, 12, 9, 19, '#7a4a2b', 2.5);
}

function paintButterfly(ctx, o, t) {
  const flap = 0.45 + Math.abs(Math.sin(t * 7 + o.x)) * 0.55;
  ctx.save();
  ctx.scale(flap, 1);
  ellipse(ctx, -15, -9, 15, 11, o.c, -0.5);
  ellipse(ctx, 15, -9, 15, 11, o.c, 0.5);
  ellipse(ctx, -12, 10, 11, 8, o.c, 0.5);
  ellipse(ctx, 12, 10, 11, 8, o.c, -0.5);
  circle(ctx, -15, -9, 4, 'rgba(255,255,255,0.75)');
  circle(ctx, 15, -9, 4, 'rgba(255,255,255,0.75)');
  ctx.restore();
  ellipse(ctx, 0, 0, 4.5, 14, '#3d405b');
  circle(ctx, 0, -15, 5.5, '#3d405b');
  line(ctx, -2, -19, -10, -28, '#3d405b', 2);
  line(ctx, 2, -19, 10, -28, '#3d405b', 2);
}

function paintLantern(ctx, o, t) {
  const sway = Math.sin(t * 1.6 + o.x * 0.04) * 0.045;
  ctx.save();
  ctx.rotate(sway);
  line(ctx, 0, -52, 0, -26, 'rgba(40,26,50,0.75)', 2.5);
  if (o.lit) glow(ctx, 0, 0, 56, 'rgba(255,190,90,0.42)');
  ctx.fillStyle = '#7a4a2b';
  ctx.fillRect(-11, -30, 22, 7);
  ctx.fillRect(-11, 23, 22, 7);
  const body = ctx.createLinearGradient(-20, 0, 20, 0);
  body.addColorStop(0, o.c);
  body.addColorStop(0.5, o.lit ? '#fff3d6' : o.c);
  body.addColorStop(1, o.c);
  ellipse(ctx, 0, 0, 21, 25, o.lit ? body : 'rgba(90,84,104,0.95)');
  ctx.strokeStyle = 'rgba(90,40,30,0.4)';
  ctx.lineWidth = 2;
  for (const dx of [-13, -6, 0, 6, 13]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(3, 21 - Math.abs(dx) * 0.9), 25, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 25, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(90,40,30,0.55)';
  ctx.stroke();
  line(ctx, 0, 30, 0, 44, '#e63946', 3);
  circle(ctx, 0, 47, 4, '#ffd166');
  ctx.restore();
}

function paintLamp(ctx, o) {
  line(ctx, 0, 46, 0, -34, '#334155', 6);
  ctx.fillStyle = '#334155';
  ctx.fillRect(-13, 42, 26, 7);
  poly(ctx, [[-17, -34], [17, -34], [10, -50], [-10, -50]], '#334155');
  if (o.lit) glow(ctx, 0, -22, 52, 'rgba(255,200,100,0.5)');
  rr(ctx, -12, -34, 24, 26, 5);
  ctx.fillStyle = o.lit ? '#ffe9a8' : '#5b6472';
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function paintSign(ctx, o) {
  const text = o.text || '';
  const w = Math.max(88, text.length * 12.5 + 30);
  ctx.fillStyle = '#6d4527';
  ctx.fillRect(-5, 14, 10, 52);
  rr(ctx, -w / 2, -24, w, 44, 9);
  ctx.fillStyle = o.c;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();
  rr(ctx, -w / 2 + 6, -18, w - 12, 32, 6);
  ctx.strokeStyle = o.c2 || '#ffe8c2';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = o.c2 || '#ffe8c2';
  ctx.font = '700 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, -1);
}

function paintClock(ctx, o) {
  circle(ctx, 0, 0, 32, '#7a4a2b');
  circle(ctx, 0, 0, 27, o.c);
  ctx.fillStyle = '#3d405b';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    circle(ctx, Math.sin(a) * 21, -Math.cos(a) * 21, i % 3 === 0 ? 2.8 : 1.7, '#3d405b');
  }
  const minute = o.angle;
  const hour = o.angle / 6 + 2.1;
  line(ctx, 0, 0, Math.sin(hour) * 14, -Math.cos(hour) * 14, '#3d405b', 5);
  line(ctx, 0, 0, Math.sin(minute) * 21, -Math.cos(minute) * 21, '#e63946', 3.5);
  circle(ctx, 0, 0, 4, '#3d405b');
}

function paintFlag(ctx, o, t) {
  line(ctx, 0, 36, 0, -38, '#6d4527', 4.5);
  circle(ctx, 0, -40, 5, '#ffd166');
  const wave = Math.sin(t * 3.2 + o.x * 0.06) * 4;
  ctx.beginPath();
  ctx.moveTo(2, -36);
  ctx.quadraticCurveTo(26, -32 + wave, 48, -24 + wave);
  ctx.quadraticCurveTo(26, -18 + wave * 0.5, 2, -12);
  ctx.closePath();
  ctx.fillStyle = o.c;
  ctx.fill();
  circle(ctx, 16, -24 + wave * 0.6, 4.5, 'rgba(255,255,255,0.8)');
}

function paintBalloon(ctx, o, t) {
  const bob = Math.sin(t * 1.8 + o.x) * 3;
  ctx.save();
  ctx.translate(0, bob);
  ctx.beginPath();
  ctx.moveTo(0, 28);
  ctx.quadraticCurveTo(10, 46, -4, 64);
  ctx.strokeStyle = 'rgba(60,40,70,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ellipse(ctx, 0, 0, 25, 30, o.c);
  ellipse(ctx, -9, -11, 8, 13, 'rgba(255,255,255,0.45)', -0.4);
  poly(ctx, [[-6, 28], [6, 28], [0, 37]], o.c);
  ctx.restore();
}

function paintBuilding(ctx, o) {
  ctx.fillStyle = o.c;
  rr(ctx, -34, -26, 68, 76, 4);
  ctx.fill();
  poly(ctx, [[-42, -24], [0, -58], [42, -24]], o.c2 || '#7a4a5e');
  ctx.fillStyle = '#5e3a1e';
  rr(ctx, -10, 12, 20, 38, 8);
  ctx.fill();
  circle(ctx, 5, 32, 2.6, '#ffd166');
  for (const [wx, wy] of [[-24, -8], [16, -8], [-24, 22], [16, 22]]) {
    rr(ctx, wx, wy, 15, 17, 3);
    ctx.fillStyle = o.lit ? '#ffe29a' : '#46536b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,36,18,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    line(ctx, wx + 7.5, wy, wx + 7.5, wy + 17, 'rgba(60,36,18,0.45)', 1.6);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(-34, 42, 68, 8);
}

function paintLighthouse(ctx, o, t) {
  if (o.lit) {
    const beam = ctx.createLinearGradient(0, -72, 150, -52);
    beam.addColorStop(0, 'rgba(255,233,168,0.55)');
    beam.addColorStop(1, 'rgba(255,233,168,0)');
    poly(ctx, [[8, -78], [158, -96 + Math.sin(t * 0.7) * 8], [158, -38], [8, -64]], beam);
    glow(ctx, 0, -70, 46, 'rgba(255,220,140,0.55)');
  }
  poly(ctx, [[-24, 78], [-15, -52], [15, -52], [24, 78]], o.c);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-24, 78);
  ctx.lineTo(-15, -52);
  ctx.lineTo(15, -52);
  ctx.lineTo(24, 78);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = o.c2;
  ctx.fillRect(-26, -34, 52, 24);
  ctx.fillRect(-26, 8, 52, 24);
  ctx.fillRect(-26, 50, 52, 24);
  ctx.restore();
  ctx.fillStyle = '#334155';
  ctx.fillRect(-19, -58, 38, 8);
  rr(ctx, -13, -82, 26, 25, 4);
  ctx.fillStyle = o.lit ? '#ffe9a8' : '#5b6472';
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.stroke();
  poly(ctx, [[-18, -82], [0, -100], [18, -82]], '#334155');
  rr(ctx, -8, 44, 16, 34, 7);
  ctx.fillStyle = '#5e3a1e';
  ctx.fill();
}

function paintWindow(ctx, o) {
  rr(ctx, -52, -66, 104, 132, 10);
  ctx.fillStyle = o.c2 || '#8a5a3b';
  ctx.fill();
  rr(ctx, -43, -57, 86, 114, 7);
  ctx.fillStyle = o.lit ? o.c : '#1c1e38';
  ctx.fill();
  if (o.lit) {
    circle(ctx, 22, -34, 13, '#ffeec2');
    circle(ctx, 29, -39, 11, o.c);
    for (const [sx, sy] of [[-28, -38], [-12, -18], [8, 6], [-30, 22], [26, 34]]) {
      circle(ctx, sx, sy, 2.6, '#fff3d6');
    }
    poly(ctx, [[-43, 57], [-16, 18], [8, 40], [26, 20], [43, 44], [43, 57]], '#23234a');
  } else {
    poly(ctx, [[-43, -57], [-14, -57], [-20, 57], [-43, 57]], '#7a3b4e');
    poly(ctx, [[43, -57], [14, -57], [20, 57], [43, 57]], '#7a3b4e');
  }
  line(ctx, 0, -57, 0, 57, o.c2 || '#8a5a3b', 6);
  line(ctx, -43, 0, 43, 0, o.c2 || '#8a5a3b', 6);
  ctx.fillStyle = '#6d4527';
  ctx.fillRect(-58, 62, 116, 10);
}

function paintTree(ctx, o) {
  ctx.fillStyle = o.c2 || '#7a4a2b';
  poly(ctx, [[-11, 92], [-6, 6], [6, 6], [12, 92]], o.c2 || '#7a4a2b');
  line(ctx, -4, 34, -38, -6, o.c2 || '#7a4a2b', 9);
  line(ctx, 4, 28, 40, -12, o.c2 || '#7a4a2b', 9);
  for (const [x, y, r] of [[0, -52, 52], [-44, -22, 38], [44, -24, 40], [-20, -78, 36], [26, -80, 34], [0, -16, 44]]) {
    circle(ctx, x, y, r, o.c);
  }
  for (const [x, y, r] of [[-28, -58, 26], [22, -44, 24], [0, -88, 22]]) {
    circle(ctx, x, y, r, 'rgba(255,255,255,0.13)');
  }
  for (const [x, y] of [[-38, -30], [14, -66], [44, -18], [-8, -24], [30, -88], [-52, -52]]) {
    circle(ctx, x, y, 6, '#ff5d5d');
    circle(ctx, x - 2, y - 2, 2, 'rgba(255,255,255,0.7)');
  }
}

function paintPine(ctx, o) {
  ctx.fillStyle = o.c2 || '#5e3a1e';
  ctx.fillRect(-6, 34, 12, 30);
  const tiers = [[46, 44], [38, 6], [29, -30]];
  for (const [half, base] of tiers) {
    poly(ctx, [[-half, base], [0, base - 52], [half, base]], o.c);
  }
  poly(ctx, [[-13, -58], [0, -82], [13, -58], [4, -64], [0, -56], [-5, -64]], '#ffffff');
  circle(ctx, -18, 18, 4, 'rgba(255,255,255,0.65)');
  circle(ctx, 16, -8, 4, 'rgba(255,255,255,0.65)');
}

function paintBush(ctx, o) {
  for (const [x, y, r] of [[-26, 8, 24], [0, -6, 30], [27, 8, 24], [-10, 14, 22], [14, 14, 22]]) {
    circle(ctx, x, y, r, o.c);
  }
  for (const [x, y] of [[-24, 0], [6, -18], [26, 4], [-4, 10]]) {
    circle(ctx, x, y, 5, '#ff8fb3');
    circle(ctx, x, y, 2, '#ffd166');
  }
}

function paintFlower(ctx, o) {
  poly(ctx, [[-17, 12], [17, 12], [12, 38], [-12, 38]], '#c96f4a');
  ctx.fillStyle = '#a8542f';
  ctx.fillRect(-19, 6, 38, 10);
  line(ctx, 0, 8, 0, -16, '#2f7d32', 4.5);
  ellipse(ctx, -11, -2, 11, 5.5, '#43a047', -0.6);
  ellipse(ctx, 11, -6, 11, 5.5, '#43a047', 0.6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ellipse(ctx, Math.cos(a) * 14, -28 + Math.sin(a) * 14, 11, 8, o.c, a);
  }
  circle(ctx, 0, -28, 9, '#ffd166');
  circle(ctx, -3, -30, 2, '#b08900');
  circle(ctx, 4, -25, 2, '#b08900');
}

function paintPlant(ctx, o) {
  poly(ctx, [[-18, 14], [18, 14], [13, 40], [-13, 40]], '#7a6a8a');
  ctx.fillStyle = '#5e4f6e';
  ctx.fillRect(-20, 8, 40, 10);
  for (let i = -2; i <= 2; i++) {
    ctx.save();
    ctx.rotate(i * 0.38);
    ellipse(ctx, 0, -22, 9, 26, o.c);
    ctx.restore();
  }
  ellipse(ctx, 0, -30, 8, 22, 'rgba(255,255,255,0.18)');
}

function paintCactus(ctx, o) {
  poly(ctx, [[-17, 14], [17, 14], [12, 40], [-12, 40]], '#c96f4a');
  ctx.fillStyle = '#a8542f';
  ctx.fillRect(-19, 8, 38, 10);
  rr(ctx, -12, -38, 24, 52, 12);
  ctx.fillStyle = '#2e8b57';
  ctx.fill();
  rr(ctx, -28, -22, 12, 26, 6);
  ctx.fill();
  rr(ctx, 16, -28, 12, 30, 6);
  ctx.fill();
  line(ctx, -28, -8, -12, -8, '#2e8b57', 10);
  line(ctx, 16, -12, 28, -12, '#2e8b57', 10);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ellipse(ctx, Math.cos(a) * 8, -46 + Math.sin(a) * 8, 7, 5, o.c, a);
  }
  circle(ctx, 0, -46, 5, '#ffd166');
}

function paintMushroom(ctx, o) {
  rr(ctx, -11, -4, 22, 34, 9);
  ctx.fillStyle = '#f6ead2';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -2, 34, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = o.c;
  ctx.fill();
  for (const [x, y, r] of [[-18, -18, 6], [4, -28, 7], [20, -14, 5], [-4, -12, 4]]) {
    circle(ctx, x, y, r, 'rgba(255,255,255,0.9)');
  }
  circle(ctx, -5, 12, 3, '#3d405b');
  circle(ctx, 6, 12, 3, '#3d405b');
}

function paintGrass(ctx, o) {
  ctx.strokeStyle = o.c;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (const dx of [-12, -6, 0, 6, 12]) {
    ctx.beginPath();
    ctx.moveTo(dx, 12);
    ctx.quadraticCurveTo(dx * 1.4, -6, dx * 1.9, -18 - Math.abs(dx));
    ctx.stroke();
  }
}

function paintStone(ctx, o) {
  ellipse(ctx, 0, 4, 26, 16, o.c);
  ellipse(ctx, -8, -3, 15, 9, 'rgba(255,255,255,0.35)');
}

function paintPerson(ctx, o) {
  // legs and shoes
  line(ctx, -7, 18, -9, 42, '#334155', 9);
  line(ctx, 8, 18, 11, 42, '#334155', 9);
  ellipse(ctx, -10, 45, 9, 4.5, '#3d2c1e');
  ellipse(ctx, 13, 45, 9, 4.5, '#3d2c1e');
  // coat
  poly(ctx, [[-17, 24], [-13, -22], [13, -22], [18, 24]], o.c);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(-17, 16, 35, 8);
  // arms: one pointing the way the figure faces
  line(ctx, 12, -14, 30, 2, o.c, 9);
  circle(ctx, 32, 3, 5.5, '#f2c29b');
  line(ctx, -12, -14, -22, 8, o.c, 9);
  circle(ctx, -23, 10, 5.5, '#f2c29b');
  // scarf, head, hat
  rr(ctx, -12, -30, 24, 11, 5);
  ctx.fillStyle = o.c2 || '#ffd166';
  ctx.fill();
  circle(ctx, 0, -42, 15, '#f2c29b');
  circle(ctx, 6, -44, 2.6, '#3d405b');
  ctx.beginPath();
  ctx.arc(4, -37, 6, 0.2, Math.PI * 0.7);
  ctx.strokeStyle = '#a85b3f';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = o.c2 || '#ffd166';
  ctx.beginPath();
  ctx.arc(0, -50, 16, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-19, -52, 38, 6);
  circle(ctx, 0, -67, 6, '#ffffff');
}

function paintCat(ctx, o, t) {
  const tail = Math.sin(t * 2.2 + o.x) * 6;
  ctx.beginPath();
  ctx.moveTo(-18, 16);
  ctx.quadraticCurveTo(-40, 10, -38, -14 + tail);
  ctx.strokeStyle = o.c;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.stroke();
  ellipse(ctx, 0, 8, 24, 20, o.c);
  ellipse(ctx, 4, 14, 14, 12, 'rgba(255,255,255,0.35)');
  circle(ctx, 14, -14, 16, o.c);
  poly(ctx, [[2, -24], [4, -40], [14, -28]], o.c);
  poly(ctx, [[18, -28], [28, -40], [29, -22]], o.c);
  poly(ctx, [[6, -27], [7, -35], [12, -28]], '#ffb3c1');
  poly(ctx, [[21, -28], [26, -35], [27, -25]], '#ffb3c1');
  circle(ctx, 9, -15, 2.8, '#2b2d42');
  circle(ctx, 21, -15, 2.8, '#2b2d42');
  poly(ctx, [[13, -9], [18, -9], [15.5, -5]], '#ff8fa3');
  ctx.strokeStyle = 'rgba(43,45,66,0.55)';
  ctx.lineWidth = 1.8;
  for (const dy of [-8, -4]) {
    line(ctx, 24, dy, 36, dy - 2, 'rgba(43,45,66,0.55)', 1.8);
    line(ctx, 6, dy, -5, dy - 2, 'rgba(43,45,66,0.55)', 1.8);
  }
  ellipse(ctx, -8, 26, 10, 5, o.c);
  ellipse(ctx, 14, 26, 10, 5, o.c);
}

function paintFrog(ctx, o) {
  ellipse(ctx, 0, 8, 26, 18, o.c);
  ellipse(ctx, 0, 15, 15, 10, '#eaffea');
  circle(ctx, -13, -10, 9, o.c);
  circle(ctx, 13, -10, 9, o.c);
  circle(ctx, -13, -11, 5, '#ffffff');
  circle(ctx, 13, -11, 5, '#ffffff');
  circle(ctx, -13, -11, 2.6, '#2b2d42');
  circle(ctx, 13, -11, 2.6, '#2b2d42');
  ctx.beginPath();
  ctx.arc(0, 2, 13, 0.3, Math.PI - 0.3);
  ctx.strokeStyle = '#1f5c46';
  ctx.lineWidth = 3;
  ctx.stroke();
  circle(ctx, -19, 4, 5, 'rgba(255,143,179,0.7)');
  circle(ctx, 19, 4, 5, 'rgba(255,143,179,0.7)');
  ellipse(ctx, -26, 22, 11, 5.5, o.c);
  ellipse(ctx, 26, 22, 11, 5.5, o.c);
}

function paintSnail(ctx, o) {
  ellipse(ctx, 6, 16, 34, 12, '#a8d8a8');
  circle(ctx, 36, 6, 11, '#a8d8a8');
  line(ctx, 32, -2, 26, -20, '#a8d8a8', 4);
  line(ctx, 40, -2, 42, -21, '#a8d8a8', 4);
  circle(ctx, 26, -22, 5, '#2b2d42');
  circle(ctx, 42, -23, 5, '#2b2d42');
  circle(ctx, -8, -8, 27, o.c);
  ctx.beginPath();
  ctx.arc(-8, -8, 18, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(122,74,43,0.65)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-8, -8, 9, 0, Math.PI * 2);
  ctx.stroke();
  circle(ctx, -8, -8, 3.5, '#7a4a2b');
  circle(ctx, 40, 8, 2.4, '#2b2d42');
}

function paintBoat(ctx, o, t) {
  const bob = Math.sin(t * 1.7 + o.x * 0.05) * 3.5;
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(Math.sin(t * 1.3 + o.x) * 0.02);
  line(ctx, 0, 6, 0, -78, '#6d4527', 5);
  poly(ctx, [[4, -76], [4, -14], [46, -14]], o.c2 || '#fff3d6');
  poly(ctx, [[-4, -66], [-4, -14], [-38, -14]], 'rgba(255,255,255,0.85)');
  poly(ctx, [[2, -78], [26, -72], [2, -64]], '#ff5d5d');
  poly(ctx, [[-58, 2], [58, 2], [40, 34], [-40, 34]], o.c);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-58, 2, 116, 8);
  for (const dx of [-32, 0, 32]) {
    circle(ctx, dx, 20, 7, '#ffe29a');
    ctx.beginPath();
    ctx.arc(dx, 20, 7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(60,36,18,0.6)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
  ellipse(ctx, 0, 42, 56, 7, 'rgba(255,255,255,0.35)');
}

function paintWave(ctx, o, t) {
  ctx.beginPath();
  const lift = Math.sin(t * 2 + o.x * 0.08) * 2.5;
  ctx.arc(-14, lift, 14, Math.PI * 1.05, Math.PI * 1.95);
  ctx.arc(14, lift, 14, Math.PI * 1.05, Math.PI * 1.95);
  ctx.strokeStyle = o.c;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function paintFish(ctx, o, t) {
  const leap = Math.sin(t * 2.6 + o.x) * 5;
  ctx.save();
  ctx.translate(0, leap);
  ctx.rotate(-0.35);
  ellipse(ctx, 0, 0, 27, 14, o.c);
  poly(ctx, [[-24, 0], [-42, -15], [-42, 15]], o.c);
  poly(ctx, [[-2, -12], [10, -24], [16, -10]], 'rgba(255,255,255,0.55)');
  circle(ctx, 15, -3, 3.6, '#2b2d42');
  ctx.beginPath();
  ctx.arc(4, 0, 12, -0.9, 0.9);
  ctx.strokeStyle = 'rgba(122,74,43,0.6)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  ellipse(ctx, -6, 24, 30, 6, 'rgba(255,255,255,0.4)');
  circle(ctx, 22, 14, 3.5, 'rgba(255,255,255,0.75)');
  circle(ctx, 32, 6, 2.6, 'rgba(255,255,255,0.75)');
}

function paintBuoy(ctx, o, t) {
  const bob = Math.sin(t * 2 + o.x) * 3;
  ctx.save();
  ctx.translate(0, bob);
  poly(ctx, [[-19, 26], [-9, -24], [9, -24], [19, 26]], o.c);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-15, -2, 30, 11);
  circle(ctx, 0, -32, 8, '#ffd166');
  line(ctx, 0, -24, 0, -26, '#7a4a2b', 4);
  ctx.restore();
  ellipse(ctx, 0, 32, 30, 6, 'rgba(255,255,255,0.4)');
}

function paintAnchor(ctx, o) {
  ctx.strokeStyle = o.c;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -30, 11, 0, Math.PI * 2);
  ctx.stroke();
  line(ctx, 0, -19, 0, 34, o.c, 8);
  line(ctx, -22, -6, 22, -6, o.c, 7);
  ctx.beginPath();
  ctx.arc(0, 4, 32, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  poly(ctx, [[-38, 16], [-24, 10], [-28, 28]], o.c);
  poly(ctx, [[38, 16], [24, 10], [28, 28]], o.c);
}

function paintCrate(ctx, o) {
  rr(ctx, -27, -27, 54, 54, 5);
  ctx.fillStyle = o.c;
  ctx.fill();
  ctx.strokeStyle = 'rgba(80,50,24,0.7)';
  ctx.lineWidth = 4;
  ctx.stroke();
  line(ctx, -27, -9, 27, -9, 'rgba(80,50,24,0.55)', 3.5);
  line(ctx, -27, 10, 27, 10, 'rgba(80,50,24,0.55)', 3.5);
  if (o.pattern) {
    line(ctx, -27, -27, 27, 27, 'rgba(80,50,24,0.75)', 5);
    line(ctx, 27, -27, -27, 27, 'rgba(80,50,24,0.75)', 5);
  }
  circle(ctx, 0, 0, 5, '#ffd166');
}

function paintBarrel(ctx, o) {
  ctx.beginPath();
  ctx.moveTo(-21, -30);
  ctx.quadraticCurveTo(-30, 0, -21, 30);
  ctx.lineTo(21, 30);
  ctx.quadraticCurveTo(30, 0, 21, -30);
  ctx.closePath();
  ctx.fillStyle = o.c;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,36,18,0.65)';
  ctx.lineWidth = 4;
  for (const y of [-18, 0, 18]) {
    ctx.beginPath();
    ctx.moveTo(-26, y);
    ctx.quadraticCurveTo(0, y + 5, 26, y);
    ctx.stroke();
  }
  ellipse(ctx, 0, -30, 21, 6, 'rgba(255,255,255,0.28)');
}

function paintStall(ctx, o) {
  // posts and counter
  ctx.fillStyle = '#6d4527';
  ctx.fillRect(-72, -38, 9, 118);
  ctx.fillRect(63, -38, 9, 118);
  rr(ctx, -78, 34, 156, 48, 6);
  ctx.fillStyle = '#8a5a3b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,36,18,0.55)';
  ctx.lineWidth = 3;
  for (let x = -52; x <= 52; x += 26) line(ctx, x, 38, x, 78, 'rgba(60,36,18,0.4)', 3);
  ctx.fillStyle = '#a06a42';
  ctx.fillRect(-84, 26, 168, 12);
  // warm interior glow
  glow(ctx, 0, 6, 86, 'rgba(255,190,100,0.28)');
  // awning: solid, or striped when the pattern flag is on
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-88, -34);
  ctx.lineTo(-66, -76);
  ctx.lineTo(66, -76);
  ctx.lineTo(88, -34);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = o.c;
  ctx.fillRect(-90, -78, 180, 46);
  if (o.pattern) {
    ctx.fillStyle = o.c2 || '#fff3d6';
    for (let x = -90; x < 90; x += 30) ctx.fillRect(x, -78, 15, 46);
  }
  ctx.restore();
  // scalloped awning edge
  for (let i = 0; i < 7; i++) {
    circle(ctx, -75 + i * 25, -32, 13, o.pattern && i % 2 ? (o.c2 || '#fff3d6') : o.c);
  }
}

function paintJar(ctx, o) {
  rr(ctx, -18, -16, 36, 46, 9);
  ctx.fillStyle = o.c;
  ctx.fill();
  rr(ctx, -18, 8, 36, 22, 9);
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fill();
  ctx.fillStyle = '#7a4a2b';
  rr(ctx, -15, -27, 30, 13, 5);
  ctx.fill();
  ellipse(ctx, -8, 2, 5, 14, 'rgba(255,255,255,0.5)');
  circle(ctx, 7, 16, 6, 'rgba(255,255,255,0.55)');
}

function paintCupcake(ctx, o) {
  poly(ctx, [[-20, 2], [20, 2], [14, 34], [-14, 34]], '#c96f4a');
  ctx.strokeStyle = 'rgba(122,74,43,0.6)';
  ctx.lineWidth = 3;
  for (const dx of [-11, 0, 11]) line(ctx, dx, 5, dx * 0.7, 31, 'rgba(122,74,43,0.6)', 3);
  circle(ctx, -14, -4, 13, o.c);
  circle(ctx, 14, -4, 13, o.c);
  circle(ctx, 0, -14, 16, o.c);
  if (o.pattern) {
    for (const [x, y, c] of [[-12, -10, '#ffffff'], [8, -18, '#ffd166'], [14, -2, '#6fc3ff'], [-2, -4, '#ff5d5d']]) {
      circle(ctx, x, y, 3.4, c);
    }
  }
  circle(ctx, 0, -32, 7, '#e63946');
  line(ctx, 0, -38, 6, -46, '#2f7d32', 3);
}

function paintBread(ctx, o) {
  ellipse(ctx, 0, 4, 34, 21, o.c);
  ellipse(ctx, -8, -4, 22, 12, 'rgba(255,255,255,0.28)');
  ctx.strokeStyle = 'rgba(146,90,32,0.75)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const dx of [-18, 0, 18]) {
    ctx.beginPath();
    ctx.moveTo(dx - 7, -8);
    ctx.quadraticCurveTo(dx, -14, dx + 8, -7);
    ctx.stroke();
  }
}

function paintCake(ctx, o) {
  ellipse(ctx, 0, 32, 44, 9, '#d9c7a7');
  rr(ctx, -36, 2, 72, 30, 6);
  ctx.fillStyle = o.c;
  ctx.fill();
  rr(ctx, -27, -24, 54, 28, 6);
  ctx.fillStyle = o.c2 || '#ffffff';
  ctx.fill();
  // icing drips
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const x = -30 + i * 12;
    ellipse(ctx, x, 4, 6.5, 8 + (i % 2) * 4, '#ffffff');
  }
  for (const dx of [-16, 0, 16]) {
    circle(ctx, dx, -30, 7, '#e63946');
    circle(ctx, dx - 2, -33, 2.2, 'rgba(255,255,255,0.8)');
  }
  line(ctx, 0, -36, 5, -46, '#2f7d32', 3);
}

function paintTeapot(ctx, o) {
  ellipse(ctx, 0, 8, 30, 24, o.c);
  poly(ctx, [[26, -2], [48, -16], [50, -6], [30, 8]], o.c);
  ctx.beginPath();
  ctx.arc(-32, 4, 15, Math.PI * 0.55, Math.PI * 1.5);
  ctx.strokeStyle = o.c;
  ctx.lineWidth = 8;
  ctx.stroke();
  ellipse(ctx, 0, -16, 17, 7, 'rgba(0,0,0,0.2)');
  circle(ctx, 0, -23, 6.5, '#ffd166');
  ellipse(ctx, -11, 0, 9, 13, 'rgba(255,255,255,0.4)');
  circle(ctx, 8, 12, 5, 'rgba(255,255,255,0.65)');
}

function paintCup(ctx, o, t) {
  ctx.strokeStyle = 'rgba(160,160,180,0.75)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const dx of [-7, 5]) {
    ctx.beginPath();
    const sway = Math.sin(t * 2.4 + dx) * 3;
    ctx.moveTo(dx, -26);
    ctx.quadraticCurveTo(dx + sway, -38, dx - sway, -48);
    ctx.stroke();
  }
  rr(ctx, -19, -18, 38, 40, 7);
  ctx.fillStyle = o.c;
  ctx.fill();
  ellipse(ctx, 0, -18, 19, 6, '#6d4c41');
  ctx.beginPath();
  ctx.arc(24, 1, 11, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.strokeStyle = o.c;
  ctx.lineWidth = 7;
  ctx.stroke();
  ellipse(ctx, 0, 27, 27, 6, '#e8dcc4');
}

function paintCan(ctx, o) {
  rr(ctx, -24, -12, 46, 42, 9);
  ctx.fillStyle = o.c;
  ctx.fill();
  poly(ctx, [[20, 8], [46, -14], [53, -7], [26, 18]], o.c);
  circle(ctx, 50, -13, 8, 'rgba(0,0,0,0.25)');
  ctx.beginPath();
  ctx.arc(-4, -14, 18, Math.PI, 0);
  ctx.strokeStyle = o.c;
  ctx.lineWidth = 7;
  ctx.stroke();
  ellipse(ctx, -10, 6, 8, 15, 'rgba(255,255,255,0.4)');
  circle(ctx, 44, 6, 3, '#8ecae6');
  circle(ctx, 52, 16, 2.6, '#8ecae6');
}

function paintPlank(ctx, o) {
  rr(ctx, -62, -7, 124, 14, 4);
  ctx.fillStyle = o.c;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(-62, -7, 124, 4);
  ctx.fillStyle = 'rgba(60,36,18,0.75)';
  poly(ctx, [[-48, 7], [-38, 7], [-48, 24]], 'rgba(60,36,18,0.75)');
  poly(ctx, [[48, 7], [38, 7], [48, 24]], 'rgba(60,36,18,0.75)');
}

function paintTable(ctx, o) {
  ellipse(ctx, 0, -16, 52, 14, o.c);
  ellipse(ctx, 0, -20, 52, 14, '#a06a42');
  line(ctx, -34, -8, -40, 38, '#6d4527', 7);
  line(ctx, 34, -8, 40, 38, '#6d4527', 7);
  line(ctx, 0, -6, 0, 38, '#6d4527', 7);
}

function paintBench(ctx, o) {
  ctx.fillStyle = o.c;
  for (const y of [-26, -12]) {
    rr(ctx, -52, y, 104, 10, 5);
    ctx.fill();
  }
  rr(ctx, -56, 6, 112, 12, 5);
  ctx.fillStyle = o.pattern ? '#e63946' : o.c;
  ctx.fill();
  if (o.pattern) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let x = -44; x <= 44; x += 18) circle(ctx, x, 12, 3.4, 'rgba(255,255,255,0.75)');
  }
  ctx.fillStyle = '#4a3728';
  ctx.fillRect(-48, 18, 9, 24);
  ctx.fillRect(39, 18, 9, 24);
  ctx.fillRect(-48, -34, 8, 44);
  ctx.fillRect(40, -34, 8, 44);
}

function paintSuitcase(ctx, o) {
  rr(ctx, -30, -18, 60, 44, 8);
  ctx.fillStyle = o.c;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,36,18,0.6)';
  ctx.lineWidth = 4;
  ctx.stroke();
  line(ctx, -16, -18, -16, 26, 'rgba(60,36,18,0.65)', 7);
  line(ctx, 16, -18, 16, 26, 'rgba(60,36,18,0.65)', 7);
  ctx.beginPath();
  ctx.arc(0, -20, 14, Math.PI, 0);
  ctx.strokeStyle = '#5e3a1e';
  ctx.lineWidth = 6;
  ctx.stroke();
  rr(ctx, -8, -6, 16, 13, 3);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  circle(ctx, -22, 14, 6, '#ffffff');
  circle(ctx, 24, -8, 5, '#8ecae6');
}

function paintSnowman(ctx, o) {
  circle(ctx, 0, 26, 27, o.c);
  circle(ctx, 0, -8, 20, o.c);
  circle(ctx, 0, -36, 15, o.c);
  ctx.strokeStyle = 'rgba(120,150,180,0.5)';
  ctx.lineWidth = 2.5;
  for (const [y, r] of [[26, 27], [-8, 20], [-36, 15]]) {
    ctx.beginPath();
    ctx.arc(0, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  circle(ctx, -5, -40, 2.6, '#2b2d42');
  circle(ctx, 5, -40, 2.6, '#2b2d42');
  poly(ctx, [[0, -36], [20, -32], [0, -30]], '#f4842c');
  rr(ctx, -16, -26, 32, 10, 5);
  ctx.fillStyle = o.c2 || '#e63946';
  ctx.fill();
  rr(ctx, 6, -18, 11, 24, 5);
  ctx.fill();
  line(ctx, -17, -12, -40, -28, '#7a4a2b', 5);
  line(ctx, 17, -12, 40, -24, '#7a4a2b', 5);
  circle(ctx, 0, -2, 3.4, '#2b2d42');
  circle(ctx, 0, 10, 3.4, '#2b2d42');
  ctx.fillStyle = '#334155';
  ctx.fillRect(-17, -56, 34, 7);
  ctx.fillRect(-11, -76, 22, 22);
  ctx.fillStyle = o.c2 || '#e63946';
  ctx.fillRect(-11, -60, 22, 6);
}

function paintTrain(ctx, o, t) {
  // steam puffs
  for (let i = 0; i < 3; i++) {
    const phase = (t * 0.45 + i / 3) % 1;
    circle(ctx, 118 - phase * 34, -84 - phase * 44, 9 + phase * 15,
      `rgba(255,255,255,${0.75 * (1 - phase)})`);
  }
  // carriage
  rr(ctx, -168, -52, 128, 74, 10);
  ctx.fillStyle = o.c;
  ctx.fill();
  rr(ctx, -168, -64, 128, 16, 8);
  ctx.fillStyle = o.c2 || '#f2e3c6';
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    rr(ctx, -156 + i * 31, -38, 22, 30, 5);
    ctx.fillStyle = o.lit ? '#ffe29a' : '#46536b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,36,18,0.5)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-168, 8, 128, 14);
  // locomotive
  rr(ctx, -28, -58, 118, 80, 10);
  ctx.fillStyle = o.c;
  ctx.fill();
  rr(ctx, -28, -96, 62, 44, 8);
  ctx.fillStyle = o.c;
  ctx.fill();
  rr(ctx, -36, -106, 78, 14, 7);
  ctx.fillStyle = o.c2 || '#f2e3c6';
  ctx.fill();
  rr(ctx, -16, -88, 38, 30, 5);
  ctx.fillStyle = o.lit ? '#ffe29a' : '#46536b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,36,18,0.5)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // boiler front, chimney, dome, lamp
  circle(ctx, 92, -18, 27, o.c);
  circle(ctx, 92, -18, 19, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = '#334155';
  poly(ctx, [[104, -62], [128, -62], [122, -34], [110, -34]], '#334155');
  ctx.fillRect(100, -70, 32, 10);
  circle(ctx, 66, -62, 13, '#ffd166');
  if (o.lit) glow(ctx, 116, -18, 40, 'rgba(255,220,140,0.5)');
  circle(ctx, 116, -18, 10, o.lit ? '#ffe9a8' : '#5b6472');
  poly(ctx, [[92, 22], [132, 44], [84, 44]], '#a63d40');
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(-28, 8, 118, 14);
  // wheels and rods
  for (const [x, r] of [[-138, 17], [-76, 17], [2, 21], [58, 21], [104, 14]]) {
    circle(ctx, x, 40, r, '#2b2d42');
    circle(ctx, x, 40, r * 0.45, '#c9ced6');
    circle(ctx, x, 40, 4, '#2b2d42');
  }
  line(ctx, 2, 40, 58, 40, '#c9ced6', 5);
}

const PAINTERS = {
  sun: paintSun,
  moon: paintMoon,
  cloud: paintCloud,
  star: paintStar,
  bird: paintBird,
  butterfly: paintButterfly,
  lantern: paintLantern,
  lamp: paintLamp,
  sign: paintSign,
  clock: paintClock,
  flag: paintFlag,
  balloon: paintBalloon,
  building: paintBuilding,
  lighthouse: paintLighthouse,
  window: paintWindow,
  tree: paintTree,
  pine: paintPine,
  bush: paintBush,
  flower: paintFlower,
  plant: paintPlant,
  cactus: paintCactus,
  mushroom: paintMushroom,
  grass: paintGrass,
  stone: paintStone,
  person: paintPerson,
  cat: paintCat,
  frog: paintFrog,
  snail: paintSnail,
  boat: paintBoat,
  wave: paintWave,
  fish: paintFish,
  buoy: paintBuoy,
  anchor: paintAnchor,
  crate: paintCrate,
  barrel: paintBarrel,
  stall: paintStall,
  jar: paintJar,
  cupcake: paintCupcake,
  bread: paintBread,
  cake: paintCake,
  teapot: paintTeapot,
  cup: paintCup,
  can: paintCan,
  plank: paintPlank,
  table: paintTable,
  bench: paintBench,
  suitcase: paintSuitcase,
  snowman: paintSnowman,
  train: paintTrain,
};

/** Paint one object at its panel position. Unknown kinds are skipped. */
function drawObject(ctx, obj, t = 0) {
  const painter = PAINTERS[obj.kind];
  if (!painter) return;
  ctx.save();
  ctx.translate(obj.x, obj.y);
  ctx.scale(obj.flip * obj.s, obj.s);
  painter(ctx, obj, t);
  ctx.restore();
}

/**
 * Paint a whole scene panel (592x512) at the context's current origin:
 * backdrop first, then every object back to front.
 */
function drawScenePanel(ctx, scene, objects, t = 0) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, PANEL_W, PANEL_H);
  ctx.clip();
  (BACKDROPS[scene] || backdropHarbor)(ctx, t);
  for (const obj of objects) drawObject(ctx, obj, t);
  ctx.restore();
}

window.TLRender = { rr, drawObject, drawScenePanel };

})();
