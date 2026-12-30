// A 3D sketchbook with pages that bend as you turn them.
// To add sketches, put the photos in assets/sketchbook/ and edit SPREADS.
// Each line is one open spread:
//   {}                                          blank pages
//   { wide: 'photo.jpg', fill: true }           one photo covering both pages (best for photos of an open sketchbook)
//   { wide: 'photo.jpg' }                       one picture across both pages, with paper around it
//   { left: 'photo.jpg', right: 'photo.jpg' }   one picture on each page
const ART = 'assets/sketchbook/';
const SPREADS = [
  {},
  {},
  {},
  {},
  {},
  {},
];
const PAPER = '#f5f1e8', COVER = '#a7cbf8', INK = '#091222';

const H = 1.3;               // page height, when a page is 1 wide
const TILT = -.2;            // how far the book leans back
const DISTANCE = 5.5;        // camera distance
const HALF_VIEW = 1.24;      // how much space fits either side of the spine
const LOWER = .13;            // moves the book down a bit, leaving room above for a turning page
const COLS = 40, ROWS = 8;   // page mesh, finer = smoother bend
const THICK = .007;          // gap between sheets
const SPEED = 7;             // how quickly a released page settles

const root = document.querySelector('.sketchbook');
const canvas = root.querySelector('canvas');
const [prevButton, nextButton] = root.querySelectorAll('button');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// ---- What is printed on each side of each sheet ----
const faces = [{ cover: 'front' }, { end: true }, {}];
for (const s of SPREADS) faces.push(s.wide ? { ...s, half: 0 } : { art: s.left }, s.wide ? { ...s, half: 1 } : { art: s.right });
faces.push({}, { end: true }, { cover: 'back' });
const sheets = [];
for (let i = 0; i < faces.length; i += 2) {
  sheets.push({ front: faces[i], back: faces[i + 1], hard: i === 0 || i === faces.length - 2, t: 0, v: 0, to: 0, lean: 0 });
}
const LAST = sheets.length - 1;

// ---- WebGL ----
const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
if (!gl) { root.classList.add('unsupported'); throw new Error('This browser cannot show the 3D sketchbook'); }

const VERTEX = `#version 300 es
in vec3 position; in vec3 normal; in vec2 uv;
uniform vec2 scale, tilt, size; uniform float distance, lower;
out vec2 vUv; out vec3 vNormal; out float vX;
void main() {
  vec3 p = vec3(position.x, position.y * tilt.x - position.z * tilt.y, position.y * tilt.y + position.z * tilt.x);
  float w = distance - p.z, n = distance - 2., f = distance + 2.;
  gl_Position = vec4(p.x * scale.x, p.y * scale.y - lower * w, (f + n) / (f - n) * w - 2. * f * n / (f - n), w);
  vUv = uv; vNormal = normal; vX = position.x;
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vNormal; in float vX;
uniform sampler2D front, back; uniform vec2 size, outer; uniform vec3 shadow;
out vec4 color;
void main() {
  bool isFront = gl_FrontFacing;
  // rounded corners on the open side
  vec2 p = vec2(vUv.x * size.x, (vUv.y - .5) * size.y), q = vec2(p.x - size.x, abs(p.y) - size.y * .5) + .045;
  float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .045;
  float alpha = clamp(.5 - edge / fwidth(edge), 0., 1.);
  if (alpha < .02) discard;
  vec3 c = isFront ? texture(front, vUv).rgb : texture(back, vec2(1. - vUv.x, vUv.y)).rgb;
  vec3 n = normalize(isFront ? vNormal : -vNormal), light = normalize(vec3(-.4, .25, .9));
  float shade = clamp(.45 + .55 * dot(n, light) / light.z, .35, 1.05);
  bool outside = isFront ? outer.x > .5 : outer.y > .5;
  if (outside) shade *= 1. - .16 * smoothstep(.012, .0, abs(p.x - .07)); // crease of the cover
  else shade *= 1. - .34 * exp(-p.x * 11.);                              // darker towards the spine
  // shadow of the page being turned
  float side = vX - shadow.z;
  if (side * shadow.x > 0.) shade *= 1. - shadow.y * smoothstep(abs(shadow.x) + .22, abs(shadow.x) - .08, abs(side));
  color = vec4(c * shade, 1.) * alpha;
}`;
const compile = (type, source) => {
  const s = gl.createShader(type);
  gl.shaderSource(s, source); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
};
const program = gl.createProgram();
gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
gl.linkProgram(program);
gl.useProgram(program);
const uniform = name => gl.getUniformLocation(program, name);
const U = Object.fromEntries(['scale', 'tilt', 'size', 'distance', 'lower', 'front', 'back', 'outer', 'shadow'].map(n => [n, uniform(n)]));
gl.uniform1i(U.front, 0);
gl.uniform1i(U.back, 1);
gl.uniform1f(U.distance, DISTANCE);
gl.uniform1f(U.lower, LOWER);
gl.uniform2f(U.tilt, Math.cos(TILT), Math.sin(TILT));
gl.enable(gl.DEPTH_TEST);
gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);

const mesh = new Float32Array((COLS + 1) * (ROWS + 1) * 8);
const vertexBuffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
gl.bufferData(gl.ARRAY_BUFFER, mesh.byteLength, gl.DYNAMIC_DRAW);
[['position', 3, 0], ['normal', 3, 12], ['uv', 2, 24]].forEach(([name, n, offset]) => {
  const at = gl.getAttribLocation(program, name);
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, n, gl.FLOAT, false, 32, offset);
});
const triangles = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const a = r * (COLS + 1) + c, b = a + COLS + 1;
  triangles.push(a, a + 1, b, b, a + 1, b + 1);
}
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW);

// ---- Drawing the pages ----
const TEX_W = matchMedia('(pointer: coarse)').matches ? 640 : 1024, TEX_H = Math.round(TEX_W * H);
const newTexture = () => {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([245, 241, 232, 255]));
  return t;
};
const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
const images = new Map();
const load = src => {
  if (!images.has(src)) images.set(src, new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => fail(new Error(`Could not load ${src}`));
    img.src = src;
  }));
  return images.get(src);
};
async function paint(face) {
  const c = document.createElement('canvas');
  c.width = TEX_W; c.height = TEX_H;
  const g = c.getContext('2d'), k = TEX_W / 1024, W = 1024, HH = TEX_H / k;
  g.scale(k, k);
  g.fillStyle = face.cover || face.end ? COVER : PAPER;
  g.fillRect(0, 0, W, HH);
  const star = async (x, y, size) => { g.drawImage(await load('assets/star-hero.svg'), x - size / 2, y - size / 2, size, size); };
  const place = (img, x, y, w, h, fill) => {
    const s = Math[fill ? 'max' : 'min'](w / img.width, h / img.height), iw = img.width * s, ih = img.height * s;
    g.save();
    if (!fill) { g.shadowColor = '#0004'; g.shadowBlur = 14 * k; g.shadowOffsetY = 5 * k; }
    g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
    g.restore();
  };
  if (face.cover === 'front') {
    await document.fonts.load('700 120px "Red Rose"').catch(() => {});
    await star(W / 2, 480, 300);
    g.fillStyle = INK; g.textAlign = 'center';
    g.font = '700 120px "Red Rose", sans-serif'; g.fillText('Erin Li', W / 2, 850);
    g.font = '40px "Mukta Vaani", sans-serif'; g.letterSpacing = '8px'; g.fillText('SKETCHBOOK', W / 2 + 4, 930);
  } else if (face.cover) await star(W / 2, HH - 170, 90);
  else if (face.art) place(await load(ART + face.art), 90, 100, W - 180, HH - 200);
  else if (face.wide) {
    const m = face.fill ? 0 : 90;
    place(await load(ART + face.wide), m - face.half * W, m, W * 2 - m * 2, HH - m * 2, face.fill);
  }
  return c;
}
async function fillTextures() {
  for (const s of sheets) for (const side of ['front', 'back']) {
    if (!s[side].cover && !s[side].end && !s[side].art && !s[side].wide) continue; // blank paper needs no picture
    try {
      const picture = await paint(s[side]);
      gl.bindTexture(gl.TEXTURE_2D, s[side].texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (anisotropy) gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      wake();
    } catch (error) { console.error(error); }
  }
}
for (const s of sheets) for (const side of ['front', 'back']) s[side].texture = newTexture();

// ---- Bending ----
// Angle of the page at distance u (0 to 1) from the spine: the open edge moves first and the rest follows
const angle = (t, u, hard) => {
  const lag = hard ? .06 : .5, a = clamp(t * (1 + lag) - lag * (1 - u));
  return Math.PI * (a + a * a * (3 - 2 * a)) / 2;
};
const edgeOf = (t, hard) => {
  let x = 0;
  for (let i = 0; i < COLS; i++) x += Math.cos(angle(t, (i + .5) / COLS, hard)) / COLS;
  return x;
};
// A closed book sits in the middle, an open one has its spine there
const spine = (first = sheets[0].t, last = sheets[LAST].t) => (first - 1 + last) / 2;

function shape(sheet, i, cx) {
  const w = sheet.hard ? 1.025 : 1, h = sheet.hard ? H + .05 : H;
  // both stacks have their top page at the same height, so the two halves line up at the spine
  const done = sheets.reduce((sum, s) => sum + s.t, 0);
  const lift = -THICK * ((i - done) * (1 - sheet.t) + (done - 1 - i) * sheet.t);
  let k = 0;
  for (let r = 0; r <= ROWS; r++) {
    const y = r / ROWS, t = clamp(sheet.t + (sheet.hard ? 0 : .07) * sheet.lean * (y * 2 - 1) * Math.sin(Math.PI * sheet.t));
    let x = cx, z = lift;
    for (let c = 0; c <= COLS; c++) {
      const u = c / COLS, a = angle(t, u, sheet.hard);
      mesh.set([x, (y - .5) * h, z, -Math.sin(a), 0, Math.cos(a), u, y], k);
      k += 8;
      const mid = angle(t, u + .5 / COLS, sheet.hard);
      x += Math.cos(mid) * w / COLS;
      z += Math.sin(mid) * w / COLS;
    }
  }
  return [w, h];
}

let scale = [1, 1];
function draw() {
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniform2f(U.scale, ...scale);
  const cx = spine();
  const turning = sheets.reduce((a, b) => Math.sin(Math.PI * b.t) > Math.sin(Math.PI * a.t) ? b : a);
  const strength = Math.sin(Math.PI * turning.t);
  sheets.forEach((sheet, i) => {
    const [w, h] = shape(sheet, i, cx);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh);
    gl.uniform2f(U.size, w, h);
    gl.uniform2f(U.outer, i === 0, i === LAST);
    gl.uniform3f(U.shadow, sheet === turning ? 0 : edgeOf(turning.t, turning.hard), .4 * Math.sqrt(strength), cx);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sheet.front.texture);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sheet.back.texture);
    gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
  });
}

// ---- Movement: only runs while something is moving ----
let held = null, running = false, last = 0;
function wake() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(step);
}
function step(now) {
  const dt = Math.min(.04, Math.max(0, now - last) / 1000);
  last = now;
  let moving = false;
  sheets.forEach(s => {
    if (held?.sheet === s && held.dragging) {
      const before = s.t;
      s.t += (held.t - s.t) * (1 - Math.exp(-dt * 26)); // the page trails slightly behind the hand
      s.v = dt ? (s.t - before) / dt : 0;
      moving = true;
    } else if (reduced.matches) { s.t = s.to; s.v = 0; }
    else if (Math.abs(s.to - s.t) > .0004 || Math.abs(s.v) > .002) {
      s.v += (SPEED * SPEED * (s.to - s.t) - 2 * SPEED * s.v) * dt;
      s.t = clamp(s.t + s.v * dt);
      moving = true;
    } else { s.t = s.to; s.v = 0; }
  });
  for (let i = 1; i <= LAST; i++) sheets[i].t = Math.min(sheets[i].t, sheets[i - 1].t); // pages never pass through each other
  draw();
  running = moving;
  if (moving) requestAnimationFrame(step);
}

let turned = 0; // how many sheets are on the left
function goTo(n) {
  turned = clamp(n, 0, sheets.length);
  sheets.forEach((s, i) => { s.to = i < turned ? 1 : 0; });
  prevButton.disabled = turned === 0;
  nextButton.disabled = turned === sheets.length;
  wake();
}

// ---- Mouse and touch ----
const pointAt = e => {
  const box = canvas.getBoundingClientRect(), sin = Math.sin(TILT), cos = Math.cos(TILT);
  const nx = (e.clientX - box.left) / box.width * 2 - 1, ny = 1 - (e.clientY - box.top) / box.height * 2 + LOWER;
  const y = ny * DISTANCE / (scale[1] * cos + ny * sin);
  return { x: nx * (DISTANCE - y * sin) / scale[0], y };
};
// The sheet under the pointer: right side turns forward, left side turns back
const sheetAt = p => {
  const x = p.x - spine();
  if (Math.abs(p.y) > H / 2 + .04 || Math.abs(x) > 1.05) return -1;
  const i = x > 0 ? turned : turned - 1;
  return i >= 0 && i <= LAST ? i : -1;
};
// How far a sheet must be turned for its edge to be at x
const turnFor = (i, x) => {
  let a = 0, b = 1;
  for (let n = 0; n < 18; n++) {
    const t = (a + b) / 2;
    const cx = spine(i === 0 ? t : sheets[0].t, i === LAST ? t : sheets[LAST].t);
    if (cx + edgeOf(t, sheets[i].hard) > x) a = t; else b = t;
  }
  return (a + b) / 2;
};
const settle = () => goTo(turned);

canvas.addEventListener('pointerdown', e => {
  if (e.button || held) return;
  const p = pointAt(e), i = sheetAt(p);
  if (i < 0) return;
  const s = sheets[i];
  canvas.setPointerCapture(e.pointerId);
  // remember where on the page it was picked up, so the page doesn't jump to the pointer
  const edge = spine() + edgeOf(s.t, s.hard);
  held = { id: e.pointerId, sheet: s, i, startX: e.clientX, gap: edge - p.x, from: p.x, t: s.t, dragging: false };
  s.lean = clamp(p.y / (H / 2), -1, 1) * .9;
});
canvas.addEventListener('pointermove', e => {
  const p = pointAt(e);
  if (!held) {
    if (e.pointerType !== 'mouse') return;
    // lift the edge a little to show that the page can be turned
    const i = sheetAt(p);
    sheets.forEach((s, k) => {
      const rest = k < turned ? 1 : 0, near = k === i && Math.abs(p.x - spine()) > .72;
      s.to = near ? Math.abs(rest - (s.hard ? .03 : .09)) : rest;
      if (near) s.lean = clamp(p.y / (H / 2), -1, 1);
    });
    return wake();
  }
  if (e.pointerId !== held.id) return;
  if (!held.dragging && Math.abs(e.clientX - held.startX) < 5) return;
  held.dragging = true;
  // the gap closes as the page is pulled across
  const gap = held.gap * clamp(1 - Math.abs(p.x - held.from) / .8);
  held.t = turnFor(held.i, p.x + gap);
  wake();
});
const release = e => {
  if (!held || e.pointerId !== held.id) return;
  const { sheet, i, dragging } = held;
  held = null;
  if (e.type === 'pointercancel') return settle();
  if (!dragging) return goTo(i < turned ? i : i + 1); // a simple click turns the page
  const ahead = sheet.t + sheet.v * .15;              // a quick flick is enough to turn it
  goTo(ahead > .5 ? i + 1 : i);
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('pointerleave', () => { if (!held) settle(); });
canvas.addEventListener('dragstart', e => e.preventDefault());

prevButton.addEventListener('click', () => goTo(turned - 1));
nextButton.addEventListener('click', () => goTo(turned + 1));
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || held) return;
  if (e.key === 'ArrowRight') goTo(turned + 1);
  if (e.key === 'ArrowLeft') goTo(turned - 1);
});

function resize() {
  const box = canvas.getBoundingClientRect(), sharp = Math.min(devicePixelRatio, 2);
  if (!box.width) return;
  canvas.width = Math.round(box.width * sharp);
  canvas.height = Math.round(box.height * sharp);
  scale = [DISTANCE / HALF_VIEW, DISTANCE / HALF_VIEW * box.width / box.height];
  if (!running) draw();
}
new ResizeObserver(resize).observe(canvas);
addEventListener('resize', resize);
resize();
goTo(0);
fillTextures();
