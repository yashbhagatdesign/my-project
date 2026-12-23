"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const scene = document.querySelector(".scene"), root = document.documentElement;
  const pixels = $("pixels"), glow = $("glow");
  const ctx = pixels.getContext("2d"), gctx = glow.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  // 4x4 ordered dither gives the limited-palette grain
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - .47);
  const LEVELS = 22;
  let frame, t = 9, last = 0, running = !still.matches, lineHeight = 20;

  /* code panel: the real source of the functions in scene.js */
  const parts = [drawScene, seasonAt, sky, hills, lake, meadow, jetty, boat, sunbeams, tree, falling, snowfall];
  const starts = [], rows = [];
  for (const fn of parts) {
    starts.push(rows.length);
    rows.push(...fn.toString().split(/\r?\n/), "");
  }
  const TOKEN = /(\/\/.*)|\b(function|const|let|for|if|return|continue|of|in)\b|("[^"]*"|(?:\b\d+)?\.?\d+\b)/g;
  const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const paint = s => {
    let out = "", at = 0;
    for (const m of s.matchAll(TOKEN)) {
      out += esc(s.slice(at, m.index)) + `<span class="${m[1] ? "c" : m[2] ? "k" : "v"}">${esc(m[0])}</span>`;
      at = m.index + m[0].length;
    }
    return out + esc(s.slice(at));
  };
  $("lines").innerHTML = rows.map((r, i) => `<div class="ln" data-n="${i + 1}">${paint(r)}</div>`).join("");

  // Which function to read at each moment of the year, matched to what is on screen.
  const TOUR = [falling, sky, tree, sunbeams, lake, boat, seasonAt, falling, tree, snowfall, jetty, meadow];
  function lineAt(time) {
    const step = YEAR / TOUR.length, p = (time % YEAR) / step, n = Math.floor(p);
    const at = k => starts[parts.indexOf(TOUR[(k + TOUR.length) % TOUR.length])];
    const inside = Math.floor((p - n) * 9);
    const glide = Math.min(1, (p - n) * 5), ease = 1 - (1 - glide) ** 3;
    return ease < 1 ? at(n - 1) + 8 + (at(n) + inside - at(n - 1) - 8) * ease : at(n) + inside;
  }

  function resize() {
    const css = getComputedStyle(root), cell = parseFloat(css.getPropertyValue("--cell"));
    lineHeight = parseFloat(css.getPropertyValue("--line"));
    const w = Math.ceil(scene.clientWidth / cell), h = Math.ceil(scene.clientHeight / cell);
    if (!frame || frame.width !== w || frame.height !== h) {
      for (const c of [pixels, glow]) {
        c.width = w; c.height = h;
        c.style.width = w * cell + "px"; c.style.height = h * cell + "px";
      }
      frame = ctx.createImageData(w, h);
      setupScene(w, h);
    }
    draw();
  }

  function draw() {
    const s = drawScene(t), out = frame.data;
    for (let y = 0, i = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
      const d = BAYER[(y & 3) * 4 + (x & 3)];
      for (let k = 0; k < 3; k++) out[o + k] = Math.round(img[i++] * LEVELS + d) / LEVELS * 255;
      out[o + 3] = 255;
    }
    ctx.putImageData(frame, 0, 0);
    gctx.drawImage(pixels, 0, 0);
    const pad = n => String(n).padStart(3);
    $("clock").textContent = `t ${(t % YEAR).toFixed(2).padStart(5, "0")}s`;
    $("season").textContent = s.name;
    $("sparkles").textContent = "sparkles " + pad(s.sparkles);
    $("falling").textContent = s.flakes > s.leaves ? "flakes " + pad(s.flakes) : (s.name === "spring" ? "petals " : "leaves ") + pad(s.leaves);
    $("boat").textContent = `boat ${s.roll < -.05 ? "-" : "+"}${Math.abs(s.roll).toFixed(1)}°`;
    $("lines").style.transform = `translateY(${-lineAt(t) * lineHeight}px)`;
  }

  function tick(now) {
    if (!running) return;
    requestAnimationFrame(tick);
    const dt = now - last;
    if (dt < 31) return;                 // about 30 frames a second
    last = now;
    t += Math.min(dt, 100) / 1000;       // no jump after the tab was hidden
    draw();
  }

  function setRunning(on) {
    running = on;
    document.body.classList.toggle("paused", !on);
    $("status").textContent = on ? "running" : "paused";
    $("toggle").setAttribute("aria-label", on ? "Running. Pause animation" : "Paused. Play animation");
    if (on) { last = performance.now(); requestAnimationFrame(tick); }
  }
  $("toggle").addEventListener("click", () => setRunning(!running));
  still.addEventListener("change", e => { if (e.matches) setRunning(false); });
  new ResizeObserver(resize).observe(scene);

  // Open on a chosen moment of the 28 second year with ?t=17
  const at = parseFloat(new URLSearchParams(location.search).get("t"));
  if (at >= 0) t = at;
  resize();
  setRunning(running);
})();
