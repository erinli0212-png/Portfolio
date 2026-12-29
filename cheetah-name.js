// Running ASCII cheetah, written in Erin's name. Takes Erin's drawing (assets/cheetah-drawing.png), bends it
// along a simple skeleton for each frame of a gallop, then turns every frame into letters.
// Use: <canvas class="cheetah"></canvas> plus this script, on a dark background.

const STRIDE_SECONDS = 0.9;  // one full stride; smaller = faster
const HOVER_SPEED = 2;       // how many times faster it runs while hovered
const FRAMES = 54;           // drawings per stride: 54 in 0.9 seconds is 60 a second
const NAME = 'ERINLI';       // the letters it is made of
// Brightness to colour. The steps are small, so letters fade instead of blinking as the fur moves.
// Dark spots and outlines stay empty
const SHADES = [[.1, [44, 57, 84]], [.27, [84, 104, 136]], [.5, [140, 170, 214]], [.74, [186, 214, 250]], [1, [222, 236, 254]]];
const TONES = Array.from({ length: 10 }, (_, i) => {
  const from = .91 - i * .09, k = Math.max(1, SHADES.findIndex(s => s[0] >= from));
  const [a, b] = [SHADES[k - 1], SHADES[k]], t = (from - a[0]) / (b[0] - a[0]);
  const rgb = a[1].map((v, c) => Math.round(v + (b[1][c] - v) * t));
  return { from, color: `rgb(${rgb})`, text: from > .5 ? NAME : from > .15 ? NAME.toLowerCase() : '.' };
});
const EYE = [1254, 111], EYE_COLOR = '#ff3ddb'; // the pink star, placed on the drawing's eye

const X0 = -30, Y0 = 108, W = 1380, H = 540; // area drawn, in artwork pixels
const CELL_W = 6, CELL_H = 9, STEP = 1.5;    // character size and sampling step
const COLS = W / CELL_W, ROWS = H / CELL_H, BW = W / STEP, BH = H / STEP;
const rad = Math.PI / 180;

// ---------- Body parts: outline in the artwork, and the line of joints it bends along ----------
const PARTS = {
  tail: {
    outline: [[445,88],[380,138],[330,166],[200,163],[152,145],[152,122],[184,117],[182,82],[140,70],[98,82],[96,122],[113,162],[158,207],[220,224],[332,219],[384,192],[440,150]],
    joints: [[440,115],[340,188],[230,200],[150,168],[112,110],[160,80]],
  },
  hind: {
    outline: [[560,110],[560,200],[500,222],[446,246],[428,272],[368,311],[306,334],[240,346],[170,366],[122,402],[62,442],[38,470],[10,464],[10,428],[48,392],[100,357],[180,317],[288,256],[376,206],[398,185],[440,110]],
    fade: [[398,185],[440,110],[560,110],[560,200],[500,222]], // melts into the body along this edge
    line: [[[446,246],[428,272],[368,311],[306,334],[240,346],[170,366],[122,402],[62,442]]], // needs a drawn outline here
    joints: [[490,165],[425,238],[285,300],[30,450]],
  },
  front: {
    outline: [[915,130],[908,205],[880,262],[878,305],[918,336],[1060,350],[1142,374],[1172,410],[1198,428],[1268,430],[1278,406],[1242,382],[1172,328],[1122,303],[1040,276],[996,264],[984,215],[980,130]],
    fade: [[908,205],[915,130],[980,130],[984,215],[994,258]],
    joints: [[955,175],[945,290],[1105,332],[1255,418]],
  },
  body: {
    outline: [[418,118],[470,68],[540,48],[600,68],[660,86],[800,78],[880,68],[908,38],[960,24],[1010,34],[1090,42],[1120,34],[1190,34],[1262,70],[1290,110],[1304,165],[1288,202],[1240,208],[1190,184],[1082,190],[1070,230],[1030,264],[985,276],[930,296],[880,305],[820,324],[750,324],[690,312],[640,298],[600,262],[565,236],[505,226],[462,224],[430,200],[414,160]],
    line: [[[565,236],[505,226],[462,224],[430,200],[414,160]], [[1030,264],[985,276],[930,296],[880,305]]], // needs a drawn outline here
    joints: [[420,165],[500,165],[727,172],[955,170],[1090,125],[1290,125]],
  },
};

// ---------- The gallop: joint positions in 22 frames, measured from a run-cycle reference ----------
// ground | hip, mid-back, shoulder, head | tail base, middle, tip | then knee, hock, paw of the near
// and far back legs, and elbow, wrist, paw of the two front legs
const POSES = `
119|72,60 107,64 142,66 170,60|60,52 40,66 18,79|92,76 66,70 58,93|88,77 64,73 63,91|138,84 132,105 136,118|152,80 170,95 194,104
125|78,65 110,66 142,68 168,62|64,52 40,72 16,82|92,78 68,80 66,104|91,80 70,83 70,102|128,86 117,108 115,124|152,84 165,102 182,114
123|80,66 108,68 135,68 168,64|66,56 42,74 14,86|96,80 72,82 80,110|93,82 71,86 77,108|124,90 106,106 94,122|144,86 149,106 162,122
122|82,67 106,67 130,70 166,64|68,58 40,78 10,90|96,82 80,92 96,112|92,84 77,88 88,109|118,90 102,102 84,108|128,88 127,106 128,122
122|86,66 109,66 132,72 170,66|70,64 40,80 8,89|100,82 90,98 112,110|96,84 85,91 102,107|114,90 100,98 84,104|122,90 116,106 118,122
121|86,67 108,68 130,72 168,64|68,68 40,80 10,90|100,84 100,100 122,107|98,85 94,94 112,104|114,92 106,99 89,103|118,92 104,106 94,122
123|88,68 113,70 138,72 174,66|76,70 44,84 14,93|106,82 112,102 138,112|102,86 102,97 126,109|118,92 122,99 104,104|116,92 102,104 86,114
122|86,69 109,71 132,74 168,66|74,72 42,86 6,92|100,84 108,102 130,114|97,87 102,100 122,112|112,94 122,98 106,106|110,94 96,104 76,104
128|84,72 110,72 136,76 176,66|70,74 40,88 8,98|102,90 110,110 128,125|100,89 105,105 126,116|122,94 132,102 114,108|118,96 104,101 85,101
134|88,78 117,77 146,80 182,70|74,80 42,94 12,103|102,96 104,114 118,133|108,94 110,106 132,113|138,94 146,108 128,115|128,98 114,107 100,107
126|80,71 108,69 136,72 174,62|66,70 40,86 6,102|90,88 82,108 88,126|102,89 108,99 131,105|134,90 140,102 120,103|124,93 122,101 105,104
124|78,72 112,73 146,72 178,60|64,72 38,90 10,104|86,94 68,108 68,124|104,90 118,106 140,113|138,90 143,102 126,104|138,89 142,97 126,103
127|80,75 109,76 138,74 176,64|62,76 40,92 10,102|76,96 54,106 50,126|100,96 112,114 140,124|130,92 134,105 118,104|144,92 152,98 140,108
131|74,81 106,80 138,76 184,66|58,78 36,94 8,106|68,104 50,114 34,128|94,98 98,114 102,132|132,92 137,106 121,103|150,94 164,98 154,112
137|70,84 112,82 154,76 190,70|56,80 34,92 6,104|58,100 36,112 14,124|80,100 74,118 60,137|142,92 148,110 136,110|164,94 178,98 168,114
129|64,78 105,77 146,70 184,62|54,74 30,88 4,94|52,94 32,100 10,115|72,98 48,112 46,128|142,88 152,96 147,108|158,86 176,88 178,103
129|62,77 104,77 146,72 186,64|50,74 28,86 2,90|46,92 26,98 2,108|66,96 42,110 38,128|150,90 158,98 156,112|164,86 178,92 186,104
129|60,77 105,78 150,72 188,66|48,70 28,82 2,88|46,92 26,94 0,100|54,94 32,106 10,126|158,92 168,102 176,114|164,90 184,98 204,105
130|60,76 105,77 150,72 188,68|46,68 26,80 2,88|50,92 28,94 0,104|56,96 32,100 2,112|163,95 180,108 197,117|166,93 184,104 208,112
133|62,78 107,81 152,76 190,74|48,68 26,82 2,92|60,100 28,93 8,106|64,101 30,91 6,104|164,100 180,118 200,131|168,96 186,104 206,114
132|60,69 105,75 150,73 182,70|46,60 26,74 4,82|64,92 34,82 10,98|58,92 30,81 11,95|156,100 168,118 184,131|160,92 180,98 204,106
133|64,69 106,78 148,76 182,72|44,64 24,76 4,84|72,91 36,82 20,104|64,92 30,80 14,97|148,98 148,116 152,132|162,92 184,104 206,112`
  .trim().split('\n').map(l => l.replaceAll('|', ' ').split(' ').map(p => p.split(',').map(Number)));
const SIZE = 5.6, GROUND = 590, MIDDLE = 690; // reference units to artwork pixels, and where it runs

// Line every frame up on the same ground and centre, then even out small wobbles between frames
const lined = POSES.map(([[ground], ...pts]) => {
  const cx = (pts[0][0] + pts[2][0]) / 2;
  return pts.map(([x, y]) => [MIDDLE + (x - cx) * SIZE, GROUND + (y - ground) * SIZE]);
});
// Turn each joint's path into one smooth, endless loop (a few sine waves), then read off as many
// in-between poses as needed
const WAVES = 4;
const JOINTS = Array.from({ length: FRAMES }, (_, f) => lined[0].map((_, k) => [0, 1].map(axis => {
  let sum = 0;
  lined.forEach((pts, p) => {
    const a = 2 * Math.PI * (f / FRAMES - p / lined.length);
    let weight = 1;
    for (let n = 1; n <= WAVES; n++) weight += 2 * Math.cos(n * a);
    sum += pts[k][axis] * weight;
  });
  return sum / lined.length;
})));

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => (t = Math.min(1, Math.max(0, t)), t * t * (3 - 2 * t));

// ---------- Skeleton: each part is a mesh that follows its line of joints ----------
const DS = 6, GRID = 10;
function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}

function toLine(points, x, y) { // distance from a point to a line of points
  let best = 1e9;
  for (let k = 0; k < points.length - 1; k++) {
    const [ax, ay] = points[k], [bx, by] = points[k + 1], dx = bx - ax, dy = by - ay;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return best;
}

function buildPart({ outline, joints, fade, line: drawn = [] }, { density, alpha, w: sw, h: sh }) {
  const line = [], ends = [0]; // points along the joints, and the length at each joint
  let total = 0;
  for (let k = 0; k < joints.length - 1; k++) {
    const [ax, ay] = joints[k], [bx, by] = joints[k + 1], len = Math.hypot(bx - ax, by - ay);
    const n = Math.round(len / DS);
    for (let i = 0; i < n; i++) line.push([lerp(ax, bx, i / n), lerp(ay, by, i / n), total + len * i / n]);
    ends.push(total += len);
  }
  line.push([...joints.at(-1), total]);

  const mask = new Float32Array(sw * sh), ink = density.slice(); // how solid, and how bright, each point is
  const xs = outline.map(p => p[0]), ys = outline.map(p => p[1]);
  const x0 = Math.min(...xs) - GRID, x1 = Math.max(...xs) + GRID, y0 = Math.min(...ys) - GRID, y1 = Math.max(...ys) + GRID;
  for (let y = Math.max(0, y0); y < Math.min(sh, y1); y++)
    for (let x = Math.max(0, x0); x < Math.min(sw, x1); x++) {
      const i = y * sw + x;
      if (!alpha[i] || !inside(outline, x, y)) continue;
      mask[i] = alpha[i] * (fade ? smooth((toLine(fade, x, y) - 3) / 34) : 1);
      for (const l of drawn) ink[i] = Math.min(ink[i], smooth((toLine(l, x, y) - 5) / 4));
    }

  const gw = Math.ceil((x1 - x0) / GRID) + 1, gh = Math.ceil((y1 - y0) / GRID) + 1, verts = [];
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = x0 + i * GRID, y = y0 + j * GRID;
    const d = line.map(p => (p[0] - x) ** 2 + (p[1] - y) ** 2), min = Math.min(...d);
    let sum = 0, at = 0;
    d.forEach((v, k) => { const w = Math.exp((min - v) / 900); sum += w; at += w * k; });
    verts.push([x, y, at / sum]);
  }
  return { line, ends, mask, ink, sw, sh, verts, gw, gh };
}

// turn(u) = how far the part is rotated at distance u along its joints
function bend(part, root, turn, stretch, anchor = 0) {
  const { line } = part, out = [[0, 0, turn(0)]];
  for (let k = 1; k < line.length; k++) {
    const u = (line[k][2] + line[k - 1][2]) / 2, a = turn(u), size = stretch(u), c = Math.cos(a), s = Math.sin(a);
    const dx = (line[k][0] - line[k - 1][0]) * size, dy = (line[k][1] - line[k - 1][1]) * size, p = out[k - 1];
    out.push([p[0] + dx * c - dy * s, p[1] + dx * s + dy * c, turn(line[k][2])]);
  }
  const [ax, ay] = out[anchor];
  for (const p of out) { p[0] += root[0] - ax; p[1] += root[1] - ay; }
  return (x, y, at) => {
    const k = Math.min(line.length - 2, Math.floor(at)), f = at - k, A = line[k], B = line[k + 1], P = out[k], Q = out[k + 1];
    const a = lerp(P[2], Q[2], f), c = Math.cos(a), s = Math.sin(a), dx = x - lerp(A[0], B[0], f), dy = y - lerp(A[1], B[1], f);
    return [lerp(P[0], Q[0], f) + dx * c - dy * s, lerp(P[1], Q[1], f) + dx * s + dy * c, a];
  };
}

function place(part, x, y, map) { // where a point of the artwork ends up
  let best = 0, bd = 1e9;
  part.line.forEach((p, k) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < bd) { bd = d; best = k; } });
  return map(x, y, best);
}

const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const wrap = (a, min = -Math.PI) => a - 2 * Math.PI * Math.floor((a - min) / (2 * Math.PI)); // into min .. min + 360 degrees

// Value along a part: one value per segment, blended smoothly around each joint
const along = (part, values, soft) => u => {
  let v = values[0];
  for (let k = 1; k < values.length; k++) v += (values[k] - values[k - 1]) * smooth((u - part.ends[k]) / (2 * soft) + .5);
  return v;
};

// Bend a leg so its joints land on the given points. Knees and wrists only fold the natural way
function bendLeg(part, joints, points, rootTurn, front) {
  const turns = [], sizes = [];
  for (let k = 0; k < 3; k++) {
    const d = angle(points[k], points[k + 1]) - angle(joints[k], joints[k + 1]);
    turns.push(k ? turns[k - 1] + wrap(d - turns[k - 1], front && k === 2 ? -Math.PI / 2 : -Math.PI) : wrap(d));
    sizes.push(length(points[k], points[k + 1]) / length(joints[k], joints[k + 1]));
  }
  const turn = along(part, turns, 26);
  return bend(part, points[0], u => lerp(rootTurn, turn(u), smooth((u + 5) / 45)), along(part, sizes, 20));
}

// ---------- Drawing ----------
function drawPart(buf, part, map, shade) {
  const { verts, gw, gh, mask, ink, sw, sh } = part;
  const p = verts.map(([x, y, at]) => { const q = map(x, y, at); return [(q[0] - X0) / STEP, (q[1] - Y0) / STEP, x, y]; });
  const tri = (a, b, c) => {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (area <= 0) return; // folded over itself
    const minX = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))), maxX = Math.min(BW - 1, Math.floor(Math.max(a[0], b[0], c[0])));
    const minY = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))), maxY = Math.min(BH - 1, Math.floor(Math.max(a[1], b[1], c[1])));
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const wb = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / area;
      const wc = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area, wa = 1 - wb - wc;
      if (wa < 0 || wb < 0 || wc < 0) continue;
      const sx = wa * a[2] + wb * b[2] + wc * c[2], sy = wa * a[3] + wb * b[3] + wc * c[3];
      const ix = Math.floor(sx), iy = Math.floor(sy), fx = sx - ix, fy = sy - iy;
      if (ix < 0 || iy < 0 || ix >= sw - 1 || iy >= sh - 1) continue;
      let solid = 0, dark = 0;
      for (let k = 0; k < 4; k++) {
        const i = (iy + (k >> 1)) * sw + ix + (k & 1), m = (k & 1 ? fx : 1 - fx) * (k >> 1 ? fy : 1 - fy) * mask[i];
        solid += m; dark += m * ink[i];
      }
      if (solid < .02) continue;
      const o = y * BW + x;
      buf[o] = shade(dark / solid) * solid + buf[o] * (1 - solid);
    }
  };
  for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
    const a = p[j * gw + i], b = p[j * gw + i + 1], c = p[(j + 1) * gw + i + 1], d = p[(j + 1) * gw + i];
    tri(a, b, c); tri(a, c, d);
  }
}

// Average brightness under each letter
function toCells(buf) {
  const cells = new Float32Array(COLS * ROWS), nx = CELL_W / STEP, ny = CELL_H / STEP;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    let v = 0;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) v += buf[(r * ny + y) * BW + c * nx + x];
    cells[r * COLS + c] = v / (nx * ny);
  }
  return cells;
}

// One set of rows per tone, so each tone can have its own colour
function toText(cells) {
  const layers = TONES.map(() => []);
  for (let r = 0; r < ROWS; r++) {
    const lines = TONES.map(() => '');
    for (let c = 0; c < COLS; c++) {
      const tone = TONES.findIndex(t => cells[r * COLS + c] >= t.from);
      TONES.forEach(({ text }, k) => { lines[k] += k === tone ? text[(c + r * 2) % text.length] : ' '; });
    }
    lines.forEach((line, k) => { // keep only the part with letters in it
      const text = line.trim();
      if (text) layers[k].push([line.indexOf(text[0]), r, text]);
    });
  }
  return layers;
}

// How bright (0 to 1) and how solid (0 outside, 1 inside) every point of the drawing is
async function loadDrawing(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement('canvas'), w = c.width = img.naturalWidth * 2, h = c.height = img.naturalHeight * 2;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, density = new Float32Array(w * h), alpha = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { alpha[i] = px[i * 4 + 3] / 255; density[i] = alpha[i] ? px[i * 4] / 255 : 0; }
  return { density, alpha, w, h };
}

export async function makeFrames(src = new URL('assets/cheetah-drawing.png', import.meta.url)) {
  const art = await loadDrawing(src);
  const parts = Object.fromEntries(Object.entries(PARTS).map(([k, v]) => [k, buildPart(v, art)]));
  // The far legs sit behind the body, so they don't need to melt into it
  for (const k of ['front', 'hind']) parts[k + 'Far'] = buildPart({ ...PARTS[k], fade: null }, art);
  const same = v => v, darker = v => v * .82;
  const frames = [];
  for (let f = 0; f < FRAMES; f++) {
    const buf = new Float32Array(BW * BH), J = JOINTS[f];
    const [hip, back, shoulder, head, tail0, tail1, tail2] = J;

    // Body: runs through hip, back and shoulder; the pelvis tilts with the tail base and the head stays level
    const B = PARTS.body.joints, turnOf = (a, b, k) => wrap(angle(a, b) - angle(B[k], B[k + 1]));
    const trunk = bend(parts.body, hip,
      along(parts.body, [(angle(tail0, hip) - .5) * .7, turnOf(hip, back, 1), turnOf(back, shoulder, 2), turnOf(shoulder, head, 3) * .6, 0], 60),
      along(parts.body, [1, length(hip, back) / length(B[1], B[2]), length(back, shoulder) / length(B[2], B[3]), 1, 1], 40),
      parts.body.line.findIndex(p => p[0] >= B[1][0]));
    // Slim the trunk towards its spine line (but not the head). As hips and shoulders come together,
    // round the back and flatten the shoulder hump
    const curl = smooth((490 - length(hip, shoulder)) / 200);
    const body = (x, y, at) => {
      const hump = curl * .3 * Math.max(0, Math.cos(Math.PI * Math.min(1, Math.abs(x - 955) / 130) / 2));
      const slim = lerp(y > 168 ? .84 : .95 - hump, 1, smooth((x - 1000) / 100));
      const arch = x > 430 && x < 1000 ? 44 * curl * Math.sin(Math.PI * ((x - 430) / 570) ** .85) ** 2 : 0;
      return trunk(x, 168 + (y - 168) * slim - arch, at);
    };
    const draw = (name, map, shade = same) => drawPart(buf, parts[name], map, shade);
    const leg = (name, at, i) => {
      const { joints } = PARTS[name], root = place(parts.body, ...joints[0], body);
      return bendLeg(parts[name], joints, [root, ...J.slice(i, i + 3)], root[2], at === 'front');
    };
    const T = PARTS.tail.joints, base = place(parts.body, ...T[0], body);
    const lift1 = wrap(angle(tail0, tail1) - angle(T[0], T[2])), lift2 = wrap(angle(tail1, tail2) - 165 * rad);
    const tail = bend(parts.tail, base, along(parts.tail, [lift1, lift1, lift2, lift2, lift2], 50), () => 1);

    draw('tail', tail);
    draw('frontFar', leg('front', 'front', 16), darker);
    draw('hindFar', leg('hind', 'hind', 10), darker);
    draw('body', body);
    draw('hind', leg('hind', 'hind', 7));
    draw('front', leg('front', 'front', 13));
    frames.push({ cells: toCells(buf), eye: place(parts.body, ...EYE, body) });
    await new Promise(done => setTimeout(done)); // let the page breathe between frames
  }
  // Blend each frame with its neighbours, so letters glide from one spot to the next
  const BLEND = [0, .18, .64, .18, 0];
  return frames.map(({ eye, cells }, f) => {
    const near = BLEND.map((_, i) => frames[(f + i - 2 + FRAMES) % FRAMES].cells);
    return { eye, cells, layers: toText(near[2].map((_, i) => BLEND.reduce((sum, w, n) => sum + w * near[n][i], 0))) };
  });
}

export function drawFrame(canvas, { layers, eye }) {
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
function onCheetah({ cells }, [x, y]) {
  const col = Math.floor(x * COLS), row = Math.floor(y * ROWS);
  for (let r = Math.max(0, row - 1); r <= Math.min(ROWS - 1, row + 1); r++)
    for (let c = Math.max(0, col - 2); c <= Math.min(COLS - 1, col + 2); c++) if (cells[r * COLS + c] > .1) return true;
  return false;
}

for (const canvas of document.querySelectorAll('canvas.cheetah')) {
  const sharp = Math.min(W * 2, canvas.getBoundingClientRect().width * devicePixelRatio * 1.25); // no bigger than the screen can show
  canvas.width = Math.round(sharp);
  canvas.height = Math.round(sharp * H / W);
  const frames = await makeFrames();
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
