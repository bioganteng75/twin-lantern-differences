(() => {
// scenes.js — the five illustrated places of Twin Lanterns, described as
// lists of drawable objects. A level is built by taking one scene's object
// list, choosing a seeded subset of its "mutable" objects, and applying one
// fair, object-level change to each (removed, recoloured, resized, moved,
// flipped, re-lettered, lit/unlit, re-patterned). The left panel draws the
// original list, the right panel the altered copy, so every difference the
// player hunts is a real change to a real object — never a pixel trick.
//
// This file is pure data + generation: no DOM, no canvas. It is loaded as
// a classic script (ES modules are blocked on file://) and publishes its
// API as window.TLScenes; the generation is deterministic for a seed.

const PANEL_W = 592;
const PANEL_H = 512;

// ------------------------------------------------------------------ seeds

/** Hash any seed value (number or string) into a 32-bit integer. */
function hashSeed(value) {
  const text = String(value);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: a tiny deterministic PRNG, identical in every browser. */
function makeRng(seed) {
  let a = hashSeed(seed);
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(list, rng) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ----------------------------------------------------------------- levels

const LEVELS = [
  {
    scene: 'harbor',
    name: 'Dawn Harbor',
    tagline: 'Fishing boats at dawn.',
    diffs: 5,
    time: 150,
    accent: '#ffb26b',
  },
  {
    scene: 'market',
    name: 'Night Market',
    tagline: 'Lanterns & noodle steam.',
    diffs: 6,
    time: 165,
    accent: '#ff7d9c',
  },
  {
    scene: 'greenhouse',
    name: 'The Greenhouse',
    tagline: 'Ferns, frogs, one cactus.',
    diffs: 7,
    time: 180,
    accent: '#8fe3a0',
  },
  {
    scene: 'station',
    name: 'Mountain Station',
    tagline: 'The northbound train waits.',
    diffs: 8,
    time: 195,
    accent: '#7dc4ff',
  },
  {
    scene: 'bakery',
    name: 'The Cozy Bakery',
    tagline: 'Warm bread, sleeping cat.',
    diffs: 9,
    time: 210,
    accent: '#ffd166',
  },
];

// ------------------------------------------------------------- object kit
//
// An object is { id, kind, x, y, s, c, c2, text, flip, pattern, lit, angle }
// in panel coordinates (592x512). Mutable objects also carry:
//   mut  — the change the altered panel may apply
//   alt  — the value that change needs (new colour, new text, dx, angle…)
//   r    — click radius that counts as finding it

function collector() {
  const list = [];
  let nextId = 1;
  return {
    list,
    add(kind, x, y, opts = {}) {
      const obj = {
        id: nextId++,
        kind,
        x,
        y,
        s: opts.s ?? 1,
        c: opts.c ?? '#ffffff',
        c2: opts.c2 ?? null,
        text: opts.text ?? null,
        flip: opts.flip ?? 1,
        pattern: opts.pattern ?? false,
        lit: opts.lit ?? true,
        angle: opts.angle ?? 0,
        mut: opts.mut ?? null,
        alt: opts.alt ?? null,
        r: opts.r ?? 42,
      };
      list.push(obj);
      return obj;
    },
  };
}

const LANTERN_COLORS = ['#ff5d5d', '#ffb26b', '#ffd166', '#7de3a7', '#6fc3ff', '#c39bff', '#ff8fb3'];

// ---------------------------------------------------------- scene: harbor

function buildHarbor(rng) {
  const o = collector();
  o.add('sun', 472, 96, { s: 1.15, c: '#ffd166', mut: 'recolor', alt: '#ff7b54', r: 52 });
  o.add('cloud', 138, 72, { s: 1.1, c: '#ffe3d3', mut: 'remove', r: 48 });
  o.add('cloud', 318, 52, { s: 0.8, c: '#ffd9c9' });
  o.add('cloud', 540, 168, { s: 0.7, c: '#ffe9dc' });
  o.add('bird', 210, 118, { c: '#5b4a68', mut: 'flip', r: 36 });
  o.add('bird', 262, 96, { s: 0.8, c: '#5b4a68' });
  o.add('bird', 392, 140, { s: 0.9, c: '#6b5878', mut: 'remove', r: 36 });
  o.add('bird', 96, 150, { s: 0.7, c: '#6b5878' });

  // harbour houses along the horizon
  const houses = [
    [196, '#e88ca0'], [262, '#f2b879'], [330, '#8fc1d4'], [398, '#e5d08a'],
  ];
  houses.forEach(([x, c], i) => {
    o.add('building', x, 262, { s: 0.92, c, c2: '#7a4a5e', lit: i !== 2, mut: i === 1 ? 'lit' : null, r: 46 });
  });
  o.add('lighthouse', 78, 268, { s: 1.05, c: '#f6f0e6', c2: '#e4572e', lit: true, mut: 'lit', r: 52 });
  o.add('flag', 128, 196, { c: '#ff5d5d', mut: 'recolor', alt: '#2ec4b6', r: 38 });
  o.add('flag', 492, 212, { c: '#ffd166', flip: -1 });
  o.add('sign', 300, 330, { c: '#7a4a2b', c2: '#ffe8c2', text: 'HARBOR 7', mut: 'text', alt: 'HARBOR 9', r: 48 });

  // boats on the water
  o.add('boat', 168, 386, { s: 1.05, c: '#2a9d8f', c2: '#fff3d6', mut: 'flip', r: 56 });
  o.add('boat', 424, 404, { s: 1.15, c: '#e4572e', c2: '#ffe8c2', flip: -1, mut: 'recolor', alt: '#7b5ea7', r: 58 });
  o.add('boat', 300, 448, { s: 0.72, c: '#457b9d', c2: '#ffffff', mut: 'remove', r: 46 });
  o.add('buoy', 530, 372, { c: '#e63946', mut: 'resize', r: 40 });
  o.add('fish', 352, 356, { c: '#ffb26b', mut: 'remove', r: 38 });
  o.add('fish', 96, 430, { s: 0.8, c: '#8ecae6', flip: -1 });
  for (let i = 0; i < 16; i++) {
    o.add('wave', 34 + i * 36 + rng() * 10, 356 + (i % 4) * 34 + rng() * 8, {
      s: 0.7 + rng() * 0.5, c: 'rgba(255,255,255,0.5)',
    });
  }

  // pier foreground
  o.add('lantern', 238, 452, { c: '#ffd166', lit: true, mut: 'lit', r: 40 });
  o.add('lantern', 548, 452, { c: '#ff8fb3', lit: true });
  o.add('person', 196, 458, { c: '#4361ee', c2: '#ffd166', mut: 'flip', r: 44 });
  o.add('cat', 462, 478, { c: '#3d405b', mut: 'flip', r: 40 });
  o.add('crate', 84, 472, { c: '#b08968', mut: 'pattern', r: 42 });
  o.add('barrel', 140, 474, { c: '#8a5a3b', mut: 'recolor', alt: '#2a9d8f', r: 42 });
  o.add('crate', 512, 472, { s: 0.9, c: '#c19a6b', pattern: true });
  o.add('anchor', 36, 420, { c: '#4a4e69', mut: 'remove', r: 40 });
  o.add('flower', 330, 478, { c: '#ff8fb3', mut: 'recolor', alt: '#ffd166', r: 38 });
  o.add('flower', 386, 480, { s: 0.85, c: '#c39bff' });
  o.add('bird', 548, 300, { s: 0.85, c: '#f6f0e6', c2: '#ffb26b' });
  return o.list;
}

// ---------------------------------------------------------- scene: market

function buildMarket(rng) {
  const o = collector();
  o.add('moon', 516, 74, { s: 1.05, c: '#ffeec2', mut: 'resize', r: 48 });
  for (let i = 0; i < 42; i++) {
    o.add('star', 16 + rng() * 560, 14 + rng() * 150, { s: 0.35 + rng() * 0.55, c: '#fff3d6' });
  }
  o.add('star', 96, 66, { s: 1.15, c: '#ffd166', mut: 'remove', r: 38 });
  o.add('star', 300, 44, { s: 0.95, c: '#ffe8c2' });

  // rooftops behind the stalls
  const roofs = [[86, '#3d2c54'], [212, '#46325e'], [338, '#3d2c54'], [464, '#4a3566']];
  roofs.forEach(([x, c], i) => {
    o.add('building', x, 218, { s: 1.25, c, c2: '#2a1e40', lit: i !== 2, mut: i === 0 ? 'lit' : null, r: 50 });
  });
  o.add('clock', 300, 168, { s: 1.05, c: '#ffe8c2', angle: 2.2, mut: 'clock', alt: 5.4, r: 44 });

  // two strings of lanterns
  for (let i = 0; i < 7; i++) {
    const x = 52 + i * 82;
    const y = 118 + Math.sin(i * 1.1) * 14;
    const muts = { 1: ['recolor', '#6fc3ff'], 4: ['lit', null], 5: ['remove', null] };
    const m = muts[i];
    o.add('lantern', x, y, {
      s: 0.95, c: LANTERN_COLORS[i % LANTERN_COLORS.length], lit: true,
      mut: m ? m[0] : null, alt: m ? m[1] : null, r: 40,
    });
  }
  for (let i = 0; i < 6; i++) {
    const x = 92 + i * 84;
    const y = 196 + Math.cos(i * 1.3) * 10;
    o.add('lantern', x, y, {
      s: 0.78, c: LANTERN_COLORS[(i + 3) % LANTERN_COLORS.length], lit: i !== 2,
      mut: i === 2 ? 'lit' : null, r: 38,
    });
  }

  // stalls
  o.add('stall', 142, 392, { s: 1.18, c: '#e63946', c2: '#fff3d6', mut: 'pattern', r: 58 });
  o.add('stall', 452, 392, { s: 1.18, c: '#2a9d8f', c2: '#fff3d6', pattern: true });
  o.add('sign', 142, 300, { c: '#5e3a1e', c2: '#ffe8c2', text: 'NOODLES', mut: 'text', alt: 'DUMPLING', r: 48 });
  o.add('sign', 452, 300, { c: '#274156', c2: '#ffe8c2', text: 'TEA 5', mut: 'text', alt: 'TEA 8', r: 46 });
  o.add('sign', 300, 330, { s: 0.9, c: '#6d28a8', c2: '#ffe8c2', text: 'LANTERNS', mut: 'recolor', alt: '#0f766e', r: 46 });

  // goods on the counters
  o.add('jar', 96, 404, { c: '#ffb26b', mut: 'resize', r: 38 });
  o.add('jar', 140, 406, { s: 0.9, c: '#ff8fb3' });
  o.add('jar', 186, 404, { s: 0.95, c: '#8fe3a0', mut: 'remove', r: 38 });
  o.add('cupcake', 408, 408, { c: '#ff8fb3', mut: 'recolor', alt: '#6fc3ff', r: 38 });
  o.add('cupcake', 452, 410, { s: 0.9, c: '#ffd166' });
  o.add('teapot', 498, 402, { c: '#c39bff', mut: 'flip', r: 40 });

  // street life
  o.add('person', 262, 452, { c: '#e63946', c2: '#2b2d42', mut: 'recolor', alt: '#2ec4b6', r: 44 });
  o.add('person', 340, 458, { s: 0.94, c: '#ffd166', c2: '#5e3a1e', flip: -1, mut: 'flip', r: 44 });
  o.add('person', 66, 470, { s: 0.88, c: '#6fc3ff', c2: '#ffe8c2' });
  o.add('cat', 528, 482, { c: '#f4a261', mut: 'remove', r: 40 });
  o.add('balloon', 392, 268, { c: '#ff5d5d', mut: 'remove', r: 42 });
  o.add('balloon', 196, 252, { s: 0.9, c: '#6fc3ff' });
  o.add('crate', 300, 486, { c: '#b08968', mut: 'pattern', r: 42 });
  o.add('barrel', 36, 478, { c: '#8a5a3b' });
  o.add('flower', 556, 470, { c: '#ff8fb3', mut: 'recolor', alt: '#ffffff', r: 38 });
  o.add('flag', 300, 252, { c: '#ffd166', mut: 'flip', r: 38 });
  return o.list;
}

// ------------------------------------------------------ scene: greenhouse

function buildGreenhouse(rng) {
  const o = collector();
  o.add('sun', 96, 84, { s: 0.95, c: '#ffe29a', mut: 'recolor', alt: '#ffb26b', r: 48 });
  o.add('cloud', 430, 66, { s: 0.85, c: 'rgba(255,255,255,0.85)', mut: 'remove', r: 44 });
  o.add('cloud', 268, 48, { s: 0.65, c: 'rgba(255,255,255,0.7)' });
  o.add('bird', 500, 128, { c: '#3f6b4f', mut: 'flip', r: 36 });
  o.add('butterfly', 176, 168, { c: '#ff8fb3', mut: 'recolor', alt: '#6fc3ff', r: 38 });
  o.add('butterfly', 452, 210, { s: 0.9, c: '#c39bff', mut: 'remove', r: 38 });
  o.add('butterfly', 330, 130, { s: 0.8, c: '#ffd166' });

  // the great tree in the middle
  o.add('tree', 296, 330, { s: 1.5, c: '#3e8914', c2: '#7a4a2b', mut: 'recolor', alt: '#e07a2f', r: 62 });
  o.add('lantern', 238, 238, { s: 0.9, c: '#ffd166', lit: true, mut: 'lit', r: 40 });
  o.add('lantern', 360, 252, { s: 0.85, c: '#ff8fb3', lit: true });
  o.add('sign', 296, 452, { c: '#5e3a1e', c2: '#eaffea', text: 'FERNS', mut: 'text', alt: 'HERBS', r: 46 });
  o.add('sign', 512, 196, { s: 0.9, c: '#274156', c2: '#ffffff', text: '24°', mut: 'text', alt: '31°', r: 42 });

  // shelves of pots, left and right
  const shelfRows = [268, 348, 428];
  shelfRows.forEach((y, row) => {
    o.add('plank', 104, y + 34, { s: 1.5, c: '#8a5a3b' });
    o.add('plank', 488, y + 34, { s: 1.5, c: '#8a5a3b' });
    for (let i = 0; i < 3; i++) {
      const lx = 52 + i * 52;
      const rx = 436 + i * 52;
      const kinds = ['flower', 'plant', 'cactus'];
      const kind = kinds[(row + i) % 3];
      const mutLeft = row === 0 && i === 1 ? ['recolor', '#ff5d5d']
        : row === 1 && i === 0 ? ['remove', null]
        : row === 2 && i === 2 ? ['resize', null] : null;
      o.add(kind, lx, y, {
        s: 0.92, c: ['#ff8fb3', '#ffd166', '#c39bff', '#ff7b54'][(row * 3 + i) % 4],
        mut: mutLeft ? mutLeft[0] : null, alt: mutLeft ? mutLeft[1] : null, r: 40,
      });
      const mutRight = row === 0 && i === 2 ? ['remove', null]
        : row === 2 && i === 0 ? ['recolor', '#6fc3ff'] : null;
      o.add(kinds[(row + i + 1) % 3], rx, y, {
        s: 0.92, c: ['#8fe3a0', '#ff8fb3', '#ffd166', '#6fc3ff'][(row + i) % 4],
        mut: mutRight ? mutRight[0] : null, alt: mutRight ? mutRight[1] : null, r: 40,
      });
    }
  });

  // floor life
  o.add('mushroom', 168, 478, { c: '#e63946', mut: 'recolor', alt: '#7b5ea7', r: 40 });
  o.add('mushroom', 420, 484, { s: 0.8, c: '#f4a261' });
  o.add('frog', 226, 486, { c: '#57cc99', mut: 'remove', r: 38 });
  o.add('snail', 372, 488, { c: '#ffb26b', mut: 'flip', r: 38 });
  o.add('cat', 104, 486, { s: 0.95, c: '#8d6e63', mut: 'flip', r: 40 });
  o.add('can', 478, 480, { c: '#2a9d8f', mut: 'recolor', alt: '#e63946', r: 42 });
  o.add('bush', 52, 486, { s: 1.05, c: '#2f7d32' });
  o.add('bush', 548, 486, { s: 1.05, c: '#388e3c', mut: 'resize', r: 44 });
  for (let i = 0; i < 14; i++) {
    o.add('grass', 30 + i * 42 + rng() * 14, 496 + rng() * 8, { s: 0.7 + rng() * 0.5, c: '#43a047' });
  }
  o.add('stone', 262, 492, { c: '#b8b2a7' });
  o.add('stone', 330, 494, { s: 0.8, c: '#a8a29a', mut: 'move', alt: 40, r: 38 });
  return o.list;
}

// --------------------------------------------------------- scene: station

function buildStation(rng) {
  const o = collector();
  o.add('sun', 88, 80, { s: 0.95, c: '#ffd166', mut: 'resize', r: 48 });
  o.add('cloud', 300, 64, { s: 0.95, c: '#ffffff', mut: 'remove', r: 46 });
  o.add('cloud', 500, 110, { s: 0.75, c: '#eef6ff' });
  o.add('bird', 196, 122, { c: '#33526b', mut: 'flip', r: 36 });
  o.add('bird', 420, 84, { s: 0.85, c: '#33526b' });

  // pine forest on the slopes
  const pines = [
    [44, 300, 1.15], [96, 322, 0.95], [150, 296, 1.25], [452, 300, 1.2],
    [508, 326, 0.95], [552, 296, 1.1], [206, 330, 0.8], [398, 332, 0.82],
  ];
  pines.forEach(([x, y, s], i) => {
    o.add('pine', x, y, {
      s, c: '#1f5c46', c2: '#5e3a1e',
      mut: i === 2 ? 'remove' : i === 5 ? 'resize' : null, r: 46,
    });
  });

  // station house, clock, signs
  o.add('building', 296, 252, { s: 1.3, c: '#f2e3c6', c2: '#a63d40', lit: true, mut: 'lit', r: 54 });
  o.add('clock', 296, 196, { s: 1.0, c: '#ffffff', angle: 0.6, mut: 'clock', alt: 3.6, r: 42 });
  o.add('sign', 128, 346, { c: '#274156', c2: '#ffffff', text: 'PLATFORM 2', mut: 'text', alt: 'PLATFORM 5', r: 50 });
  o.add('sign', 494, 346, { c: '#5e3a1e', c2: '#ffe8c2', text: 'NORTH', mut: 'text', alt: 'SOUTH', r: 46 });
  o.add('lamp', 196, 404, { c: '#ffd166', lit: true, mut: 'lit', r: 40 });
  o.add('lamp', 402, 404, { c: '#ffd166', lit: true });

  // the train, waiting at the platform
  o.add('train', 296, 438, { s: 1.28, c: '#c0392b', c2: '#f2e3c6', lit: true, mut: 'recolor', alt: '#1d6f8e', r: 62 });
  o.add('flag', 150, 438, { c: '#2ec4b6', mut: 'recolor', alt: '#ff5d5d', r: 38 });
  o.add('balloon', 508, 250, { c: '#ff8fb3', mut: 'remove', r: 42 });

  // platform life
  o.add('person', 108, 472, { c: '#7b5ea7', c2: '#ffd166', mut: 'flip', r: 44 });
  o.add('suitcase', 142, 490, { c: '#e4572e', mut: 'recolor', alt: '#2a9d8f', r: 40 });
  o.add('person', 500, 472, { s: 0.94, c: '#2a9d8f', c2: '#2b2d42', flip: -1 });
  o.add('bench', 296, 492, { c: '#8a5a3b', mut: 'pattern', r: 46 });
  o.add('snowman', 56, 462, { s: 0.95, c: '#ffffff', c2: '#e63946', mut: 'recolor', alt: '#2ec4b6', r: 44 });
  o.add('crate', 452, 490, { s: 0.9, c: '#b08968', mut: 'move', alt: -42, r: 40 });
  o.add('flower', 228, 488, { c: '#ff8fb3', mut: 'remove', r: 38 });
  o.add('flower', 362, 488, { s: 0.9, c: '#ffd166' });
  o.add('cat', 404, 492, { c: '#3d405b', mut: 'flip', r: 38 });
  for (let i = 0; i < 10; i++) {
    o.add('grass', 36 + i * 58 + rng() * 16, 502 + rng() * 6, { s: 0.65 + rng() * 0.4, c: '#4c956c' });
  }
  return o.list;
}

// ---------------------------------------------------------- scene: bakery

function buildBakery(rng) {
  const o = collector();
  // window with the evening outside
  o.add('window', 96, 138, { s: 1.25, c: '#2b2d5c', c2: '#8a5a3b', lit: true, mut: 'lit', r: 52 });
  o.add('clock', 500, 104, { s: 1.05, c: '#fff6e5', angle: 4.4, mut: 'clock', alt: 1.2, r: 44 });
  o.add('sign', 300, 84, { s: 1.1, c: '#7a3b2e', c2: '#ffe8c2', text: 'BAKERY', mut: 'text', alt: 'CAFE', r: 50 });
  o.add('sign', 500, 196, { s: 0.92, c: '#274156', c2: '#ffffff', text: 'OPEN', mut: 'text', alt: 'CLOSED', r: 44 });
  o.add('sign', 96, 262, { s: 0.92, c: '#3d405b', c2: '#ffe8c2', text: 'PIE 4', mut: 'text', alt: 'PIE 6', r: 44 });

  // pendant lanterns
  o.add('lantern', 200, 150, { c: '#ffd166', lit: true, mut: 'lit', r: 42 });
  o.add('lantern', 300, 132, { s: 0.92, c: '#ff8fb3', lit: true });
  o.add('lantern', 404, 150, { c: '#ffb26b', lit: true, mut: 'recolor', alt: '#6fc3ff', r: 42 });
  for (let i = 0; i < 6; i++) {
    o.add('flag', 196 + i * 42, 196 + Math.sin(i * 1.2) * 8, {
      s: 0.72, c: LANTERN_COLORS[i % LANTERN_COLORS.length],
      mut: i === 3 ? 'remove' : null, r: 36,
    });
  }

  // shelves of jars and loaves
  [252, 330].forEach((y, row) => {
    o.add('plank', 300, y + 36, { s: 2.6, c: '#8a5a3b' });
    const kinds = row === 0
      ? ['jar', 'bread', 'jar', 'cake', 'jar', 'bread']
      : ['cupcake', 'jar', 'bread', 'jar', 'cupcake', 'cake'];
    kinds.forEach((kind, i) => {
      const x = 176 + i * 50;
      const mut = row === 0 && i === 3 ? ['recolor', '#6fc3ff']
        : row === 0 && i === 1 ? ['remove', null]
        : row === 1 && i === 4 ? ['pattern', null]
        : row === 1 && i === 0 ? ['resize', null] : null;
      o.add(kind, x, y, {
        s: 0.95,
        c: ['#ffb26b', '#e8b06a', '#ff8fb3', '#c39bff', '#8fe3a0', '#ffd166'][(i + row * 2) % 6],
        mut: mut ? mut[0] : null, alt: mut ? mut[1] : null, r: 40,
      });
    });
  });

  // counter and tables
  o.add('plank', 300, 452, { s: 3.1, c: '#6d4c41' });
  o.add('cake', 196, 414, { s: 1.2, c: '#ff8fb3', c2: '#ffffff', mut: 'recolor', alt: '#8fe3a0', r: 48 });
  o.add('teapot', 300, 416, { c: '#e63946', mut: 'flip', r: 42 });
  o.add('cup', 356, 424, { c: '#6fc3ff', mut: 'remove', r: 36 });
  o.add('cup', 396, 424, { s: 0.92, c: '#ffd166' });
  o.add('cat', 452, 428, { c: '#f4a261', mut: 'flip', r: 42 });
  o.add('person', 96, 440, { s: 1.05, c: '#ffffff', c2: '#e63946', mut: 'recolor', alt: '#ffd166', r: 46 });
  o.add('table', 500, 470, { c: '#8a5a3b' });
  o.add('flower', 500, 428, { s: 0.9, c: '#ff5d5d', mut: 'recolor', alt: '#ffffff', r: 38 });
  o.add('plant', 44, 478, { s: 1.05, c: '#43a047', mut: 'resize', r: 42 });
  o.add('bread', 548, 478, { c: '#e8b06a', mut: 'move', alt: -44, r: 40 });
  for (let i = 0; i < 8; i++) {
    o.add('star', 40 + rng() * 120, 60 + rng() * 130, { s: 0.4 + rng() * 0.4, c: '#ffeec2' });
  }
  return o.list;
}

const BUILDERS = {
  harbor: buildHarbor,
  market: buildMarket,
  greenhouse: buildGreenhouse,
  station: buildStation,
  bakery: buildBakery,
};

// ------------------------------------------------------------ generation

const MUTATION_VERBS = {
  remove: 'vanished',
  recolor: 'changed colour',
  resize: 'grew',
  shrink: 'shrank',
  move: 'moved',
  flip: 'turned around',
  text: 'was re-lettered',
  lit: 'changed its light',
  pattern: 'changed its pattern',
  clock: 'tells a different time',
};

function applyMutation(obj) {
  const copy = { ...obj };
  switch (obj.mut) {
    case 'remove':
      return null;
    case 'recolor':
      copy.c = obj.alt;
      break;
    case 'resize':
      copy.s = obj.s * 1.45;
      break;
    case 'shrink':
      copy.s = obj.s * 0.62;
      break;
    case 'move':
      copy.x = obj.x + (obj.alt ?? 38);
      break;
    case 'flip':
      copy.flip = -obj.flip;
      break;
    case 'text':
      copy.text = obj.alt;
      break;
    case 'lit':
      copy.lit = !obj.lit;
      break;
    case 'pattern':
      copy.pattern = !obj.pattern;
      break;
    case 'clock':
      copy.angle = obj.alt;
      break;
    default:
      break;
  }
  return copy;
}

/**
 * Build one playable level.
 * @param levelIndex 0..4 (campaign order)
 * @param seed       any string/number; same seed => same differences
 * @param diffCount  override the level's default difference count
 * @returns { level, scene, seed, objects, altered, diffs }
 *   diffs: [{ id, x, y, x2, y2, r, kind, mutation, label }]
 *   (x,y) is the spot in the original panel, (x2,y2) in the altered one;
 *   they differ only for "move" differences. Clicking either counts.
 */
function buildLevel(levelIndex, seed, diffCount = null) {
  const level = LEVELS[levelIndex % LEVELS.length];
  const wanted = diffCount ?? level.diffs;
  const rng = makeRng(`${level.scene}:${seed}`);
  const objects = BUILDERS[level.scene](rng);

  const candidates = shuffled(objects.filter((obj) => obj.mut), rng);
  const chosen = [];
  // Prefer well-spread differences; relax the spacing only if a scene
  // cannot fit the requested count at the generous distance.
  for (const minDist of [96, 78, 60, 0]) {
    for (const cand of candidates) {
      if (chosen.length >= wanted) break;
      if (chosen.includes(cand)) continue;
      const clear = chosen.every(
        (other) => Math.hypot(other.x - cand.x, other.y - cand.y) >= minDist,
      );
      if (clear) chosen.push(cand);
    }
    if (chosen.length >= wanted) break;
  }

  const chosenIds = new Set(chosen.map((obj) => obj.id));
  const altered = [];
  for (const obj of objects) {
    if (!chosenIds.has(obj.id)) {
      altered.push({ ...obj });
    } else {
      const changed = applyMutation(obj);
      if (changed) altered.push(changed);
    }
  }

  const diffs = chosen.map((obj) => {
    const changed = applyMutation(obj);
    return {
      id: obj.id,
      x: obj.x,
      y: obj.y,
      x2: changed ? changed.x : obj.x,
      y2: changed ? changed.y : obj.y,
      r: obj.r,
      kind: obj.kind,
      mutation: obj.mut,
      label: `the ${obj.kind} ${MUTATION_VERBS[obj.mut] ?? 'changed'}`,
    };
  });

  return { level, scene: level.scene, seed: String(seed), objects, altered, diffs };
}

/**
 * Which difference (if any) does a panel-space point hit?
 * `side` is 'left' (original) or 'right' (altered).
 */
function hitDifference(diffs, x, y, side) {
  let best = null;
  let bestDist = Infinity;
  for (const diff of diffs) {
    const cx = side === 'right' ? diff.x2 : diff.x;
    const cy = side === 'right' ? diff.y2 : diff.y;
    const dist = Math.hypot(x - cx, y - cy);
    if (dist <= diff.r && dist < bestDist) {
      best = diff;
      bestDist = dist;
    }
  }
  return best;
}

/** The seed for today's daily puzzle, e.g. "20261215". */
function dailySeed(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

// Classic-script namespace (see the note at the top of this file).
window.TLScenes = {
  PANEL_W, PANEL_H, LEVELS, hashSeed, makeRng, buildLevel, hitDifference, dailySeed,
};

})();
