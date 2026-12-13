// The Tree Fainted. I Was Praying.
// One single-frame picture: a cat sitting in perfect, haloed innocence
// beside a Christmas tree that has mysteriously fallen over -- while the
// tree's gold star sits crooked on the cat's ear and a strand of the
// tree's lights is still wrapped around its tail.
// Pure local generation: no network, no assets, no randomness. The same
// bytes come out on every run. Writes entry.png (1024x1024) into
// $MAKEFUN_OUTPUT_DIR, or /output when that is not set.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const SS = 2; // supersampling factor, box-downsampled for smooth edges
const SW = W * SS;

type RGB = [number, number, number];

const px = new Uint8ClampedArray(SW * SW * 3);

function hex(s: string): RGB {
  return [
    parseInt(s.slice(1, 3), 16),
    parseInt(s.slice(3, 5), 16),
    parseInt(s.slice(5, 7), 16),
  ];
}

// Paint every supersampled pixel whose centre (in 1024-space) passes
// `inside`, blending colour `c` with alpha `a` over what is there.
function paint(
  x0: number, y0: number, x1: number, y1: number,
  c: RGB, a: number,
  inside: (x: number, y: number) => boolean,
): void {
  const ix0 = Math.max(0, Math.floor(x0 * SS));
  const iy0 = Math.max(0, Math.floor(y0 * SS));
  const ix1 = Math.min(SW - 1, Math.ceil(x1 * SS));
  const iy1 = Math.min(SW - 1, Math.ceil(y1 * SS));
  for (let iy = iy0; iy <= iy1; iy++) {
    const y = (iy + 0.5) / SS;
    let o = (iy * SW + ix0) * 3;
    for (let ix = ix0; ix <= ix1; ix++, o += 3) {
      const x = (ix + 0.5) / SS;
      if (!inside(x, y)) continue;
      px[o] = px[o] * (1 - a) + c[0] * a;
      px[o + 1] = px[o + 1] * (1 - a) + c[1] * a;
      px[o + 2] = px[o + 2] * (1 - a) + c[2] * a;
    }
  }
}

function rect(x: number, y: number, w: number, h: number, c: RGB, a = 1): void {
  paint(x, y, x + w, y + h, c, a, (pxx, pyy) => pxx >= x && pxx < x + w && pyy >= y && pyy < y + h);
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1, rot = 0): void {
  const cos = Math.cos(-rot);
  const sin = Math.sin(-rot);
  const r = Math.max(rx, ry) + 2;
  paint(cx - r, cy - r, cx + r, cy + r, c, a, (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const u = (dx * cos - dy * sin) / rx;
    const v = (dx * sin + dy * cos) / ry;
    return u * u + v * v <= 1;
  });
}

function circle(cx: number, cy: number, r: number, c: RGB, a = 1): void {
  ellipse(cx, cy, r, r, c, a);
}

type Pt = [number, number];

function poly(pts: Pt[], c: RGB, a = 1): void {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y);
    x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  paint(x0, y0, x1, y1, c, a, (x, y) => {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  });
}

// A thick round-capped line segment.
function capsule(x1: number, y1: number, x2: number, y2: number, w: number, c: RGB, a = 1): void {
  const r = w / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  paint(
    Math.min(x1, x2) - r - 1, Math.min(y1, y2) - r - 1,
    Math.max(x1, x2) + r + 1, Math.max(y1, y2) + r + 1,
    c, a,
    (x, y) => {
      let t = ((x - x1) * dx + (y - y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const ex = x - (x1 + t * dx);
      const ey = y - (y1 + t * dy);
      return ex * ex + ey * ey <= r * r;
    },
  );
}

// Stroke a polyline through points.
function stroke(pts: Pt[], w: number, c: RGB, a = 1): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, c, a);
  }
}

// Stroke a quadratic bezier.
function bezier(p0: Pt, p1: Pt, p2: Pt, w: number, c: RGB, a = 1): void {
  const pts: Pt[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const u = 1 - t;
    pts.push([
      u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
      u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
    ]);
  }
  stroke(pts, w, c, a);
}

// Stroke an arc of a (possibly rotated) ellipse, angles in radians.
function arc(
  cx: number, cy: number, rx: number, ry: number,
  a0: number, a1: number, w: number, c: RGB, alpha = 1, rot = 0,
): void {
  const pts: Pt[] = [];
  const steps = Math.max(8, Math.floor(Math.abs(a1 - a0) * 40));
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  for (let i = 0; i <= steps; i++) {
    const t = a0 + ((a1 - a0) * i) / steps;
    const ex = Math.cos(t) * rx;
    const ey = Math.sin(t) * ry;
    pts.push([cx + ex * cos - ey * sin, cy + ex * sin + ey * cos]);
  }
  stroke(pts, w, c, alpha);
}

function star(cx: number, cy: number, rOut: number, rIn: number, rot: number, c: RGB, a = 1): void {
  const pts: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const t = rot + (i * Math.PI) / 5 - Math.PI / 2;
    pts.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]);
  }
  poly(pts, c, a);
}

// ---------- palette ----------
const WALL = hex("#173f3a");
const WALL_LT = hex("#1e4d46");
const FLOOR = hex("#7a4a2e");
const FLOOR_DK = hex("#653d25");
const RUG = hex("#a63a3a");
const RUG_RING = hex("#e8cfa0");
const GREEN_DK = hex("#17573a");
const GREEN = hex("#1e6b45");
const GREEN_LT = hex("#2c8a58");
const TRUNK = hex("#5d3a22");
const CAT = hex("#e89b4e");
const CAT_DK = hex("#c7742e");
const CREAM = hex("#fbe3c2");
const INK = hex("#3a2417");
const PINK = hex("#f2a0a8");
const GOLD = hex("#ffd34d");
const GOLD_DK = hex("#e0a81e");
const RED = hex("#d64545");
const TEAL = hex("#3fb6b2");
const WHITE = hex("#fff6e8");

// ---------- room ----------
rect(0, 0, W, W, WALL);
for (let i = 0; i < 6; i++) rect(40 + i * 170, 0, 70, 770, WALL_LT, 0.35);
// a poster-style arch of lighter wall behind the cat
ellipse(712, 478, 302, 392, hex("#27655a"), 0.55);
// floor
rect(0, 768, W, W - 768, FLOOR);
rect(0, 768, W, 10, FLOOR_DK);
for (let i = 0; i < 5; i++) capsule(0, 812 + i * 48, W, 812 + i * 48, 4, FLOOR_DK, 0.5);
// rug
ellipse(520, 895, 480, 112, RUG);
arc(520, 895, 430, 92, 0, Math.PI * 2, 7, RUG_RING, 0.85);
arc(520, 895, 360, 72, 0, Math.PI * 2, 4, RUG_RING, 0.5);

// ---------- the fallen tree ----------
// Axis from trunk base (near the cat) to the tip, lying across the rug.
const base: Pt = [556, 776];
const tip: Pt = [78, 436];
const axis: Pt = [tip[0] - base[0], tip[1] - base[1]];
const axisLen = Math.hypot(axis[0], axis[1]);
const dir: Pt = [axis[0] / axisLen, axis[1] / axisLen];
const perp: Pt = [-dir[1], dir[0]];
const along = (t: number, side: number): Pt => [
  base[0] + axis[0] * t + perp[0] * side,
  base[1] + axis[1] * t + perp[1] * side,
];

// shadow under the tree
ellipse(340, 812, 340, 54, hex("#000000"), 0.22, -0.2);

// The fallen cone: half-width shrinks from trunk to tip. Bands of
// branches wrap the cone, each with a scalloped lower edge, so the
// silhouette reads instantly as a Christmas tree lying on its side.
const halfAt = (t: number): number => 188 * (1 - t) + 6;
poly([along(1.02, 0), along(0, -halfAt(0)), along(0, halfAt(0))], GREEN_DK);
const bandCols = [GREEN, GREEN_DK, GREEN, GREEN_DK, GREEN, GREEN_DK];
for (let i = 0; i < 6; i++) {
  const t0 = i * 0.155;
  const t1 = t0 + 0.24;
  const col = bandCols[i];
  poly([
    along(t0, -halfAt(t0)), along(t0, halfAt(t0)),
    along(t1, halfAt(t1)), along(t1, -halfAt(t1)),
  ], col);
  // scalloped branch tips along the band's wide edge
  const half = halfAt(t0);
  const n = Math.max(3, Math.round(half / 34));
  for (let j = 0; j <= n; j++) {
    const s = -half + (2 * half * j) / n;
    const p = along(t0 + 0.01, s);
    circle(p[0], p[1], Math.min(38, half * 0.2), col);
  }
  // a lighter sweep on the upper side for volume
  const hi = along(t0 + 0.1, -halfAt(t0 + 0.1) * 0.42);
  ellipse(hi[0], hi[1], half * 0.42, half * 0.16, GREEN_LT, 0.32, Math.atan2(dir[1], dir[0]));
}
// trunk and splayed stand poking out at the base end, by the cat's feet
poly([along(-0.09, -24), along(-0.09, 24), along(0.03, 19), along(0.03, -19)], TRUNK);
capsule(base[0] + 18, base[1] + 30, base[0] + 96, base[1] + 78, 15, hex("#8a5a33"));
capsule(base[0] + 26, base[1] + 6, base[0] + 104, base[1] - 26, 15, hex("#8a5a33"));
// bare tip where the star used to be
capsule(tip[0] + 26, tip[1] + 14, tip[0] - 8, tip[1] - 4, 12, TRUNK);

// tinsel swags across the fallen branches
bezier(along(0.08, -148), along(0.2, 0), along(0.08, 152), 8, GOLD, 0.8);
bezier(along(0.34, -106), along(0.45, 0), along(0.34, 110), 7, GOLD, 0.8);
bezier(along(0.58, -68), along(0.67, 0), along(0.58, 72), 6, GOLD, 0.8);
bezier(along(0.79, -36), along(0.86, 0), along(0.79, 38), 5, GOLD, 0.8);

// ornaments still clinging to the branches
const baubles: Array<[number, number, number, RGB]> = [
  [0.12, -112, 27, RED], [0.16, 58, 25, GOLD], [0.09, 138, 23, TEAL],
  [0.36, -84, 25, GOLD], [0.4, 80, 27, RED], [0.33, 6, 21, PINK],
  [0.6, -56, 23, TEAL], [0.63, 44, 25, GOLD], [0.55, -5, 20, RED],
  [0.8, -28, 20, RED], [0.82, 25, 19, TEAL],
];
for (const [t, side, r, col] of baubles) {
  const p = along(t, side);
  circle(p[0], p[1], r, col);
  circle(p[0] - r * 0.35, p[1] - r * 0.4, r * 0.32, WHITE, 0.75);
}

// string lights along the tree, still glowing
const bulbCols = [RED, GOLD, TEAL, PINK];
for (let i = 0; i < 16; i++) {
  const t = 0.05 + i * 0.055;
  const side = Math.sin(i * 2.4) * (128 - i * 6.5);
  const p = along(t, side);
  const col = bulbCols[i % bulbCols.length];
  circle(p[0], p[1], 17, col, 0.28);
  circle(p[0], p[1], 8, col);
  circle(p[0] - 2.5, p[1] - 2.5, 2.6, WHITE, 0.9);
}

// escaped ornaments rolling across the floor, motion arcs behind them
const escaped: Array<[number, number, number, RGB]> = [
  [196, 918, 30, RED], [352, 952, 24, GOLD], [96, 862, 22, TEAL],
];
for (const [x, y, r, col] of escaped) {
  arc(x - r - 16, y, r * 0.9, r * 0.9, Math.PI * 0.65, Math.PI * 1.35, 6, WHITE, 0.55);
  arc(x - r - 34, y, r * 1.15, r * 1.15, Math.PI * 0.7, Math.PI * 1.3, 6, WHITE, 0.35);
  ellipse(x, y + r * 0.92, r * 0.95, r * 0.22, hex("#000000"), 0.2);
  circle(x, y, r, col);
  rect(x - 7, y - r - 8, 14, 12, GOLD_DK);
  circle(x - r * 0.35, y - r * 0.4, r * 0.32, WHITE, 0.8);
}
// scattered pine needles near the wreck
for (let i = 0; i < 26; i++) {
  const x = 130 + ((i * 173) % 520);
  const y = 830 + ((i * 97) % 130);
  const a = (i * 2.39) % Math.PI;
  capsule(x, y, x + Math.cos(a) * 26, y + Math.sin(a) * 9, 5, GREEN, 0.8);
}

// ---------- the cat, in perfect innocence ----------
const cx = 712; // cat centre line
ellipse(cx + 10, 908, 215, 40, hex("#000000"), 0.25);

// tail curled around the side -- with the tree's light strand on it
bezier([cx + 130, 850], [cx + 265, 880], [cx + 250, 745], 62, CAT);
bezier([cx + 150, 858], [cx + 250, 872], [cx + 240, 770], 20, CAT_DK, 0.55);
const tailLights: Array<[number, number, RGB]> = [
  [cx + 196, 872, RED], [cx + 242, 838, GOLD], [cx + 252, 788, TEAL], [cx + 238, 742, PINK],
];
for (const [x, y, col] of tailLights) {
  circle(x, y, 19, col, 0.3);
  circle(x, y, 9.5, col);
  circle(x - 3, y - 3, 3, WHITE, 0.9);
}

// haunches and body: a prim, upright pear
ellipse(cx - 128, 822, 92, 78, CAT);
ellipse(cx + 128, 822, 92, 78, CAT);
ellipse(cx, 668, 172, 218, CAT);
ellipse(cx, 712, 112, 158, CREAM); // chest and belly
// tabby stripes on the haunches
for (const s of [-1, 1]) {
  arc(cx + s * 150, 800, 52, 40, s > 0 ? -0.4 : Math.PI - 1.1, s > 0 ? 1.1 : Math.PI + 0.4, 13, CAT_DK, 0.75);
  arc(cx + s * 162, 848, 46, 34, s > 0 ? -0.4 : Math.PI - 1.1, s > 0 ? 1.1 : Math.PI + 0.4, 12, CAT_DK, 0.75);
}
// hind paws peeking out, toes neat
for (const s of [-1, 1]) {
  ellipse(cx + s * 118, 900, 62, 30, CAT);
  for (const d of [-24, 0, 24]) capsule(cx + s * 118 + d, 884, cx + s * 118 + d, 902, 5, CAT_DK, 0.8);
}

// one front paw pressed flat to the chest: "who, me?"
capsule(cx + 92, 636, cx + 40, 688, 56, CAT);
ellipse(cx + 34, 692, 42, 36, CAT);
for (const d of [-16, 4]) capsule(cx + 34 + d, 674, cx + 34 + d, 692, 5, CAT_DK, 0.8);

// the other paw raised in a solemn oath, clean pink pads on show
capsule(cx - 96, 648, cx - 178, 528, 58, CAT);
ellipse(cx - 186, 492, 52, 58, CAT, 1, -0.25);
ellipse(cx - 186, 506, 27, 24, PINK); // main pad
for (const [dx, dy] of [[-34, -34], [-12, -46], [12, -46], [34, -32]] as Array<[number, number]>) {
  ellipse(cx - 186 + dx, 492 + dy, 11, 14, PINK);
}

// ears
for (const s of [-1, 1]) {
  poly([[cx + s * 52, 300], [cx + s * 148, 196], [cx + s * 158, 330]], CAT);
  poly([[cx + s * 82, 296], [cx + s * 138, 232], [cx + s * 140, 318]], PINK);
}
// head
circle(cx, 408, 158, CAT);
// forehead tabby stripes
for (const [dx, len] of [[-52, 44], [0, 54], [52, 44]] as Array<[number, number]>) {
  capsule(cx + dx, 268, cx + dx * 1.15, 268 + len, 15, CAT_DK, 0.8);
}
// cheek stripes
for (const s of [-1, 1]) {
  capsule(cx + s * 128, 452, cx + s * 158, 442, 11, CAT_DK, 0.7);
  capsule(cx + s * 124, 492, cx + s * 152, 492, 11, CAT_DK, 0.7);
}
// muzzle
ellipse(cx, 478, 86, 58, CREAM);
// eyes serenely closed, brows raised in wounded innocence
for (const s of [-1, 1]) {
  arc(cx + s * 64, 404, 36, 26, Math.PI * 0.12, Math.PI * 0.88, 11, INK);
  arc(cx + s * 64, 356, 34, 20, Math.PI * 1.15, Math.PI * 1.85, 9, CAT_DK, 0.9);
}
// nose and the smallest, blameless mouth
poly([[cx - 17, 452], [cx + 17, 452], [cx, 474]], hex("#e56b7c"));
arc(cx - 17, 478, 18, 13, Math.PI * 0.05, Math.PI * 0.95, 7, INK);
arc(cx + 17, 478, 18, 13, Math.PI * 0.05, Math.PI * 0.95, 7, INK);
// blush
ellipse(cx - 112, 472, 30, 17, PINK, 0.55);
ellipse(cx + 112, 472, 30, 17, PINK, 0.55);
// whiskers, immaculate
for (const s of [-1, 1]) {
  capsule(cx + s * 58, 462, cx + s * 168, 438, 5, WHITE, 0.85);
  capsule(cx + s * 60, 482, cx + s * 172, 482, 5, WHITE, 0.85);
  capsule(cx + s * 56, 500, cx + s * 160, 526, 5, WHITE, 0.85);
}

// the halo, tilted just a little
arc(cx, 196, 92, 26, 0, Math.PI * 2, 20, GOLD, 0.3, -0.1);
arc(cx, 196, 92, 26, 0, Math.PI * 2, 11, GOLD, 1, -0.1);

// ...and the tree's star, crooked on one ear, giving the game away
star(cx + 138, 238, 58, 25, 0.5, GOLD_DK);
star(cx + 138, 238, 50, 21, 0.5, GOLD);
circle(cx + 138, 238, 9, hex("#fff3c4"));

// a few pine needles clinging to the cat's raised paw: caught green-pawed
for (const [dx, dy, a] of [[-30, 38, 0.6], [-8, 46, 1.1], [16, 40, 0.3]] as Array<[number, number, number]>) {
  capsule(
    cx - 186 + dx, 492 + dy,
    cx - 186 + dx + Math.cos(a) * 24, 492 + dy + Math.sin(a) * 14,
    5, GREEN, 0.9,
  );
}

// ---------- encode a deterministic PNG ----------
function downsample(): Uint8Array {
  const out = new Uint8Array(W * W * 3);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 3;
      for (let ch = 0; ch < 3; ch++) {
        let sum = 0;
        for (let dy = 0; dy < SS; dy++) {
          for (let dx = 0; dx < SS; dx++) {
            sum += px[((y * SS + dy) * SW + x * SS + dx) * 3 + ch];
          }
        }
        out[o + ch] = Math.round(sum / (SS * SS));
      }
    }
  }
  return out;
}

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function encodePng(rgb: Uint8Array): Uint8Array {
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, W);
  view.setUint32(4, W);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  const raw = new Uint8Array(W * (1 + W * 3));
  for (let y = 0; y < W; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(rgb.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", new Uint8Array(0)),
  ];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const png = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    png.set(p, o);
    o += p.length;
  }
  return png;
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
const png = encodePng(downsample());
writeFileSync(join(outDir, "entry.png"), png);
console.log(`entry.png ${W}x${W} ${png.length} bytes`);
