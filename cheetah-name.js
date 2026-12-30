// Running ASCII cheetah, written in Erin's name.
// Use: <canvas class="cheetah"></canvas> plus this script, on a dark background.
// The run itself is ready-made in assets/cheetah-run.png, so it can start right away. Speed, colours and letters
// can be changed here; to change the drawing or how it moves, see cheetah-maker.js.

const STRIDE_SECONDS = 0.9;  // one full stride; smaller = faster
const HOVER_SPEED = 2;       // how many times faster it runs while hovered
export const FRAMES = 54;           // drawings per stride: 54 in 0.9 seconds is 60 a second
const NAME = 'ERINLI';       // the letters it is made of
// Brightness to colour. The steps are small, so letters fade instead of blinking as the fur moves.
// Dark spots and outlines stay empty
const SHADES = [[.1, [44, 57, 84]], [.27, [84, 104, 136]], [.5, [140, 170, 214]], [.74, [186, 214, 250]], [1, [222, 236, 254]]];
export const TONES = Array.from({ length: 10 }, (_, i) => {
  const from = .91 - i * .09, k = Math.max(1, SHADES.findIndex(s => s[0] >= from));
  const [a, b] = [SHADES[k - 1], SHADES[k]], t = (from - a[0]) / (b[0] - a[0]);
  const rgb = a[1].map((v, c) => Math.round(v + (b[1][c] - v) * t));
  return { from, color: `rgb(${rgb})`, text: from > .5 ? NAME : from > .15 ? NAME.toLowerCase() : '.' };
});
export const EYE_COLOR = '#ff3ddb'; // the pink star

export const X0 = -30, Y0 = 108, W = 1380, H = 540; // area drawn, in artwork pixels
export const CELL_W = 6, CELL_H = 9, STEP = 1.5;    // character size and sampling step
export const COLS = W / CELL_W, ROWS = H / CELL_H, BW = W / STEP, BH = H / STEP;

// One set of rows per tone, so each tone can have its own colour
function toText(tones) {
  const layers = TONES.map(() => []);
  for (let r = 0; r < ROWS; r++) {
    const lines = TONES.map(() => '');
    for (let c = 0; c < COLS; c++) {
      const tone = tones[r * COLS + c] - 1;
      TONES.forEach(({ text }, k) => { lines[k] += k === tone ? text[(c + r * 2) % text.length] : ' '; });
    }
    lines.forEach((line, k) => { // keep only the part with letters in it
      const text = line.trim();
      if (text) layers[k].push([line.indexOf(text[0]), r, text]);
    });
  }
  return layers;
}

// Where the eye is in each frame
const EYES = [[1197.2,229.6],[1184.4,232],[1172.2,234.7],[1161.2,237.2],[1152,239.7],[1144.6,242.2],[1138.8,245],[1134.5,248.1],[1131.3,251.8],[1128.7,255.8],[1126.7,260],[1124.9,263.9],[1123.5,266.9],[1122.6,268.6],[1122.5,268.5],[1123.5,266.5],[1125.6,262.7],[1128.9,257.6],[1133.3,251.8],[1138.3,245.9],[1143.5,240.6],[1148.3,236.5],[1152.3,234],[1155.3,232.9],[1157.2,233.3],[1158.3,234.4],[1159.1,235.9],[1160.2,236.8],[1162.1,236.7],[1165.5,235.2],[1170.5,232.1],[1177.1,227.7],[1185,222.6],[1193.8,217.4],[1202.9,213],[1211.6,209.8],[1219.3,208.4],[1225.7,208.8],[1230.5,211],[1234,214.5],[1236.4,218.7],[1238.2,223],[1239.7,226.5],[1241.2,229],[1242.9,230.1],[1244.6,229.9],[1246,228.9],[1246.7,227.4],[1245.9,226],[1243.3,225],[1238.4,224.6],[1231,224.9],[1221.3,225.9],[1209.8,227.5]];

// Load the ready-made run: all frames stacked in one small picture, one dot per letter, brightness = tone
async function loadFrames() {
  const img = new Image();
  img.src = new URL('assets/cheetah-run.png?v=1', import.meta.url);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = COLS; c.height = ROWS * FRAMES;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, COLS, ROWS * FRAMES).data, size = COLS * ROWS;
  return EYES.map((eye, f) => ({ eye, tones: Uint8Array.from({ length: size }, (_, i) => Math.round(px[(f * size + i) * 4] / 17)) }));
}

export function drawFrame(canvas, frame) {
  const { eye } = frame, layers = frame.layers ??= toText(frame.tones); // made into letters the first time it is needed
  const scale = canvas.width / W, g = canvas.getContext('2d');
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, W, H);
  g.font = 'bold 10px Menlo, Consolas, monospace';
  g.font = `bold ${10 * CELL_W / (g.measureText('0'.repeat(100)).width / 100)}px Menlo, Consolas, monospace`;
  g.textBaseline = 'top';
  layers.forEach((rows, k) => {
    g.fillStyle = TONES[k].color;
    for (const [c, r, text] of rows) g.fillText(text, c * CELL_W, r * CELL_H);
  });
  g.fillStyle = EYE_COLOR; // seven-pointed, like the homepage star
  g.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7 - Math.PI / 2, size = i % 2 ? 4 : 15;
    g.lineTo(eye[0] - X0 + Math.cos(a) * size, eye[1] - Y0 + Math.sin(a) * size);
  }
  g.fill();
}

// Is this point (0 to 1 across and down the canvas) on the cheetah? Looks two letters around it,
// so the empty spots in the fur count as cheetah too
function onCheetah({ tones }, [x, y]) {
  const col = Math.floor(x * COLS), row = Math.floor(y * ROWS);
  for (let r = Math.max(0, row - 1); r <= Math.min(ROWS - 1, row + 1); r++)
    for (let c = Math.max(0, col - 2); c <= Math.min(COLS - 1, col + 2); c++) if (tones[r * COLS + c]) return true;
  return false;
}

for (const canvas of document.querySelectorAll('canvas.cheetah')) {
  const sharp = Math.min(W * 2, canvas.getBoundingClientRect().width * devicePixelRatio * 1.25); // no bigger than the screen can show
  canvas.width = Math.round(sharp);
  canvas.height = Math.round(sharp * H / W);
  const frames = await loadFrames();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let shown = -1, visible = true;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(canvas); // rest when scrolled away
  // Hovering over the cheetah itself speeds it up; the change is gradual, so it accelerates and slows down like an animal
  let mouse = null, speed = 1, stride = .5 / FRAMES, last = performance.now();
  canvas.addEventListener('pointermove', e => {
    const box = canvas.getBoundingClientRect();
    mouse = [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
  });
  canvas.addEventListener('pointerleave', () => { mouse = null; });
  const tick = now => {
    const seconds = Math.min(.1, Math.max(0, now - last) / 1000);
    last = now;
    const hovered = mouse && shown >= 0 && onCheetah(frames[shown], mouse);
    speed += ((hovered ? HOVER_SPEED : 1) - speed) * (1 - Math.exp(-seconds * 5));
    stride = (stride + seconds * speed / STRIDE_SECONDS) % 1;
    const f = still.matches ? Math.round(18 / 22 * FRAMES) : Math.floor(stride * FRAMES);
    if (visible && f !== shown) drawFrame(canvas, frames[shown = f]);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
