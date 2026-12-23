"use strict";
// The whole picture is worked out in code, one dot at a time.
// main.js calls drawScene(t) about 30 times a second and shows these same functions in the code panel.

const SEASONS = ["spring", "summer", "autumn", "winter"];
const SEASON_LENGTH = 7, CHANGE = 2.2, YEAR = SEASON_LENGTH * 4;

// Each row is one colour through spring, summer, autumn, winter. Edit these to repaint the scene.
const PALETTE = {
  skyHigh:   ["#7fb4cf", "#4f9fc0", "#d98e62", "#8b9cc4"],
  skyLow:    ["#fbe3d2", "#dff3d4", "#ffdf9a", "#dfe4f4"],
  hillFar:   ["#86a9a6", "#4f8f8d", "#a9795f", "#a3aecb"],
  hillNear:  ["#3f7259", "#1d5a45", "#74452f", "#5b6a8d"],
  water:     ["#2f7f92", "#0f6f86", "#27697a", "#4a5c86"],
  leafDark:  ["#7d3560", "#123a1a", "#6b1f12", "#3a3a4c"],
  leafMid:   ["#e58bb0", "#4f8f22", "#d9541c", "#8a8fa8"],
  leafLight: ["#ffe3ea", "#cbe34f", "#ffc044", "#e8ecfa"],
  grassDark: ["#2c5a2c", "#173f1a", "#5c4014", "#8f9fcb"],
  grassLight:["#a5d35c", "#9ccb3c", "#eebb3f", "#f3f6ff"],
};
for (const k in PALETTE) PALETTE[k] = PALETTE[k].map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255));

let W, H, img, map, C = {};
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const smooth = v => (v = clamp(v), v * v * (3 - 2 * v));
const hash = (x, y = 0) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v;
}
const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 9, y * 2.1) * .3 + noise(x * 4.3, y * 4.3 + 7) * .15;
function dot(x, y, c, a = 1) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  img[i] += (c[0] - img[i]) * a; img[i + 1] += (c[1] - img[i + 1]) * a; img[i + 2] += (c[2] - img[i + 2]) * a;
}
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// Everything that never moves is measured once per screen size.
function setupScene(w, h) {
  W = w; H = h; img = new Float32Array(W * H * 3);
  const n = W * H, m = map = {
    horizon: Math.round(H * .54), far: [], near: [], shore: [], unit: Math.min(H, W * 1.25),
    wood: new Float32Array(n), leaf: new Float32Array(n), shade: new Float32Array(n), ground: new Float32Array(n), tips: [],
  };
  const u = m.unit;
  for (let x = 0; x < W; x++) {
    m.far[x] = m.horizon - H * (.07 + .15 * fbm(x / u * 2.6 + 3, 1));
    m.near[x] = m.horizon - H * (.015 + .055 * fbm(x / u * 4 + 20, 5)) - (hash(x >> 1, 3) * .022 + hash(x, 8) * .012) * H;
    m.shore[x] = H * (.80 - .05 * smooth(1 - x / W * 1.7) + .022 * noise(x / u * 5, 2)) - hash(x, 4) * 2.4;
  }
  let seed = 11;
  const rnd = () => hash(seed++, 77);
  const disc = (cx, cy, r) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++)
      if (x >= 0 && y >= 0 && x < W && y < H && Math.hypot(x - cx, y - cy) <= r + .3)
        m.wood[y * W + x] = .35 + .65 * clamp(.5 + (x - cx) / (2 * r + 1)) * (.6 + .4 * hash(x, y >> 2));
  };
  const grow = (x, y, angle, len, r, depth) => {
    const bend = (rnd() - .42) * .9;
    for (let s = 0; s < len; s++) {
      const a = angle + bend * s / len;
      x += Math.cos(a); y += Math.sin(a);
      disc(x, y, r * (1 - .45 * s / len));
      if (depth > 1 && s % Math.ceil(u * .05) === 0) m.tips.push([x, y, u * (.05 + .035 * rnd())]);
    }
    if (depth > 4) return;
    for (let k = 0, kids = 2 + (rnd() > .5); k < kids; k++)
      grow(x, y, angle + bend + (k - (kids - 1) / 2) * .75 + (rnd() - .5) * .3, len * (.58 + rnd() * .2), r * .55, depth + 1);
  };
  const tx = Math.round(W * .13), base = H * .86, r = u * .046;
  for (let y = 0; y < base; y++) {
    const k = y / base;
    const mid = tx + Math.sin(k * 3.4) * u * .02, half = r * (.72 + .3 * k + 1.1 * Math.pow(k, 22));
    for (let x = Math.ceil(mid - half); x <= mid + half; x++) {
      const root = base - Math.abs(x - mid) / half * u * .02 - hash(x, 6) * 3;
      if (x >= 0 && x < W && y < root) m.wood[y * W + x] = (.3 + .7 * clamp(.5 + (x - mid) / (2 * half))) * (.65 + .5 * hash(x, y >> 3));
    }
  }
  grow(tx, H * .37, -.62, u * .27, r * .62, 1);
  grow(tx, H * .25, -.5, u * .3, r * .5, 1);
  grow(tx, H * .12, -.12, u * .34, r * .5, 1);
  grow(tx, H * .30, -2.5, u * .16, r * .5, 2);
  for (const [cx, cy, rr] of m.tips)
    for (let y = Math.max(0, cy - rr * 2 | 0); y < Math.min(H, cy + rr * 2); y++)
      for (let x = Math.max(0, cx - rr * 2 | 0); x < Math.min(W, cx + rr * 2); x++)
        m.leaf[y * W + x] += .6 * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (rr * rr));
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const f = fbm(x / u * 15, y / u * 15), d = Math.min(1.5, m.leaf[i]);
    const hang = hash(x >> 1, 12) * noise(x / u * 22, y / u * 5);
    m.leaf[i] = d * (.1 + f * 1.25 + hang * .35) > .44 + hash(x, y) * .1 ? 1 : 0;
    m.shade[i] = clamp((fbm(x / u * 7 + 40, y / u * 9) - .5) * 2.3 + .36 + (f - .5) * .9 + (x - tx) / u * .16 + (1 - d) * .22);
    m.ground[i] = smooth((fbm(x / u * 5 + 60, y / u * 11) - .36) * 4.2);
  }
}

function seasonAt(t) {
  // hold one season, then cross-fade into the next
  const year = t % YEAR;
  const now = Math.floor(year / SEASON_LENGTH);
  const into = year - now * SEASON_LENGTH;
  const change = smooth((into - SEASON_LENGTH + CHANGE) / CHANGE);
  const next = (now + 1) % 4;
  const weight = [0, 0, 0, 0];
  weight[now] = 1 - change;
  weight[next] += change;
  for (const name in PALETTE)
    C[name] = mix(PALETTE[name][now], PALETTE[name][next], change);
  // trees thin out before the snow and bud after it
  let leaves = 1;
  if (now === 2) leaves = 1 - smooth((into - 2.5) / 4);
  if (now === 3) leaves = change;
  return { now: change > .5 ? next : now, weight, leaves, snow: weight[3] };
}

function sky(sunX, sunY) {
  // a tall gradient, brightest around a low sun
  for (let y = 0; y < map.horizon; y++) {
    const row = mix(C.skyHigh, C.skyLow, smooth(y / map.horizon));
    for (let x = 0; x < W; x++) {
      const far = Math.hypot(x - sunX, y - sunY) / map.unit;
      const glow = Math.exp(-far * far * 14) * .75;
      dot(x, y, mix(row, [1, .98, .88], glow));
    }
  }
}

function hills() {
  // two ridges: the far one hazy, the near one full of firs
  for (let x = 0; x < W; x++) {
    for (let y = map.far[x] | 0; y < map.horizon; y++) {
      const haze = (y - map.far[x]) / (map.horizon - map.far[x]);
      dot(x, y, mix(C.hillFar, C.skyLow, haze * .4));
    }
    for (let y = map.near[x] | 0; y < map.horizon; y++)
      dot(x, y, mix(C.hillNear, C.hillFar, hash(x, y) * .25));
  }
}

function lake(t, sunX, snow) {
  // the far shore upside down, pulled sideways by ripples
  let sparkles = 0;
  const top = map.horizon;
  for (let y = top; y < H * .84; y++) {
    const near = (y - top) / (H * .84 - top);
    const up = Math.max(0, Math.round(top - 1 - (y - top) * 1.25));
    for (let x = 0; x < W; x++) {
      if (y > map.shore[x] + 2) continue;
      const wave = Math.sin(y * 1.7 / (1 + near) + t * 1.6 + x * .05);
      const from = clamp(Math.round(x + wave * (1 + near * 3)), 0, W - 1);
      const i = (up * W + from) * 3;
      const mirror = [img[i], img[i + 1], img[i + 2]];
      let c = mix(mirror, C.water, .5 + near * .32);
      c = mix(c, [0, .06, .14], near * .3 + (wave > .75 ? .1 : 0));
      // sunlight breaks into glitter below the sun
      const path = Math.exp(-(((x - sunX) / (map.unit * (.05 + near * .2))) ** 2));
      const swell = noise(x * .16 + t * .5, y * .9 - t * .8);
      const shine = path * (1 - snow * .65);
      c = mix(c, [.85, .98, .92], shine * smooth((swell - .35) * 2.2) * .6);
      const flick = hash(x + (y << 9), Math.floor(t * 5 + hash(x, y) * 5));
      if (flick > 1 - shine * smooth((swell - .5) * 4) * .5 - .003) {
        c = mix(c, [1, 1, .92], .8);
        sparkles++;
      }
      dot(x, y, c);
    }
  }
  return sparkles;
}

function meadow(t, snow) {
  // patches of light and shade, buried when winter comes
  for (let x = 0; x < W; x++) {
    for (let y = Math.max(0, map.shore[x] | 0); y < H; y++) {
      const light = map.ground[y * W + x];
      const blade = hash(x, y >> 2) * .3 - .15;
      const breeze = Math.sin(x * .12 + y * .05 - t * 1.4) * .05;
      const edge = y - map.shore[x] < 3 ? .3 : 0;
      let c = mix(C.grassDark, C.grassLight, clamp(light + blade * (1 - snow) + breeze + edge));
      // spring flowers
      if (hash(x, y + 500) > .985) c = mix(c, C.leafLight, .8);
      dot(x, y, c);
    }
  }
}

function jetty(snow) {
  // planks on posts, with a lantern for the dark months
  const deck = Math.round(H * .715), from = Math.round(W * .74);
  const wood = [.42, .29, .2], cap = [.95, .97, 1];
  for (let x = from; x < W; x++) {
    const plank = (x - from) % 5 === 0 ? .55 : 1;
    dot(x, deck, mix(wood.map(v => v * 1.6 * plank), cap, snow));
    dot(x, deck + 1, wood.map(v => v * plank));
    dot(x, deck + 2, wood.map(v => v * .4));
    if ((x - from) % 14 < 2)
      for (let y = deck + 2; y < H * .79; y++) dot(x, y, wood.map(v => v * .5));
  }
  const tall = Math.round(H * .085);
  for (let y = deck - tall; y < deck; y++) dot(from + 1, y, wood);
  const lit = .35 + snow * .65;
  for (let y = -7; y <= 7; y++)
    for (let x = -7; x <= 7; x++)
      dot(from + 1 + x, deck - tall + y, [1, .72, .3], lit * Math.exp(-(x * x + y * y) / 7));
}

function boat(t, snow) {
  // a small rowing boat that rolls as the water passes under it
  const roll = Math.sin(t * 1.3) * .045 + Math.sin(t * .7) * .02;
  const half = map.unit * .105, deep = map.unit * .042;
  const cx = W * .53 + Math.sin(t * .4) * 1.5;
  const cy = H * .71 + Math.sin(t * 1.1);
  for (let x = -half; x <= half; x++) {
    const k = x / half;
    const rim = -deep * .55 * k * k + x * Math.sin(roll);
    const keel = deep * (1 - Math.pow(Math.abs(k), 3.5));
    for (let y = rim; y <= keel; y++) {
      const top = y - rim < 1.2;
      const paint = top ? mix([.96, .88, .72], [1, 1, 1], snow) : [.62, .17, .13];
      dot(cx + x, cy + y, paint.map(v => v * (top ? 1 : 1 - (y - rim) / deep * .45)));
    }
    dot(cx + x, cy + deep + 2 + Math.abs(k), [0, .05, .1], .5);
  }
  // the rope sags toward the jetty post
  const ax = cx + half, ay = cy - deep * .5, bx = W * .74, by = H * .70;
  for (let s = 0; s <= 1; s += .02)
    dot(ax + (bx - ax) * s, ay + (by - ay) * s + Math.sin(s * Math.PI) * 4, [.8, .7, .5], .8);
  return roll * 180 / Math.PI;
}

function sunbeams(t, sunX, sunY, snow) {
  // soft shafts fanning out from the sun
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x - sunX, dy = y - sunY + map.unit * .5;
      const angle = Math.atan2(dx, dy);
      const shaft = noise(angle * 9 + 30, t * .12);
      const fade = clamp(1.15 - Math.hypot(dx, dy) / map.unit * .8);
      const a = smooth((shaft - .52) * 4) * fade * (.42 - snow * .26);
      if (a > .01) dot(x, y, [1, .96, .78], a);
    }
  }
}

function tree(t, leaves, snow) {
  // bare wood first, then every leaf that is still holding on
  const wind = Math.sin(t * .9) * 1.2 + Math.sin(t * 2.3) * .6;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const bark = map.wood[y * W + x];
      if (bark) {
        const above = y > 0 && !map.wood[(y - 1) * W + x];
        const c = [.25 * bark, .16 * bark, .13 * bark];
        dot(x, y, above ? mix(c, [.93, .95, 1], snow) : c);
      }
      const sway = Math.round(wind * noise(x * .06, y * .06 + t * .3));
      const i = y * W + clamp(x + sway, 0, W - 1);
      if (!map.leaf[i] || hash(i, 9) >= leaves) continue;
      const lit = clamp(map.shade[i] + (hash(i, Math.floor(t * 3)) > .97 ? .35 : 0));
      const c = lit < .5
        ? mix(C.leafDark, C.leafMid, lit * 2)
        : mix(C.leafMid, C.leafLight, lit * 2 - 1);
      dot(x, y, c);
    }
  }
}

function falling(t, weight) {
  // petals in spring, leaves in autumn, one or two in summer
  const amount = weight[0] * .45 + weight[1] * .06 + weight[2];
  let seen = 0;
  for (let n = 0; n < 90; n++) {
    if (hash(n, 20) > amount) continue;
    const speed = .07 + hash(n, 21) * .07;
    const drop = (hash(n, 22) + t * speed) % 1;
    const flutter = Math.sin(t * 2 + n) * 3;
    const x = (hash(n, 23) * 1.1 - .1 + drop * .25) * W + flutter;
    const y = H * (.08 + drop * .85);
    const c = mix(C.leafMid, C.leafLight, hash(n, 24));
    dot(x, y, c);
    if (Math.sin(t * 5 + n) > 0) dot(x + 1, y, c);
    seen++;
  }
  return seen;
}

function snowfall(t, snow) {
  // near flakes are bigger and fall faster
  let seen = 0;
  for (let n = 0; n < 150; n++) {
    if (hash(n, 30) > snow) continue;
    const near = hash(n, 31) > .8;
    const y = (hash(n, 32) + t * (near ? .16 : .08)) % 1 * H;
    const x = hash(n, 33) * W + Math.sin(t * .8 + n) * 4;
    for (let k = 0; k < (near ? 4 : 1); k++)
      dot(x + (k & 1), y + (k >> 1), [1, 1, 1], near ? .95 : .7);
    seen++;
  }
  return seen;
}

function drawScene(t) {
  // back to front, the way you would paint it
  const season = seasonAt(t);
  const sunX = W * .7, sunY = H * .33;
  sky(sunX, sunY);
  hills();
  const sparkles = lake(t, sunX, season.snow);
  meadow(t, season.snow);
  jetty(season.snow);
  const roll = boat(t, season.snow);
  sunbeams(t, sunX, sunY, season.snow);
  tree(t, season.leaves, season.snow);
  const leaves = falling(t, season.weight);
  const flakes = snowfall(t, season.snow);
  return { name: SEASONS[season.now], sparkles, leaves, flakes, roll };
}
