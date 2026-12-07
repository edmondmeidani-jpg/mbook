// Mbook – gift effects in the style of short-video apps: side banners with combo counter for small gifts,
// a glowing pop for medium gifts and a full-screen scene for big gifts. All drawn here (emoji + canvas), no images.
import { esc, t } from "./core.js";
import { HAS3D, webglOk, play3d, preload3d } from "./gifts3d.js";
import { CINE, playCine } from "./cinefx.js";
import { videoOf, playGiftVideo, warmVideo } from "./giftvideo.js";
export { warmVideo, videoOf };
export { preload3d };

const can3d = webglOk();

// glossy 3D pictures of the gifts (Fluent Emoji 3D, MIT licence – img/gifts/LICENSE-fluentui-emoji.txt)
const IMG = new Set(["wolf", "whale", "gorilla", "dragon", "rose", "pirate", "heart", "letter", "balloon", "choco", "flyheart", "teddy", "cupid", "bouquet", "music", "globe",
  "star", "pearl", "fireworks", "diamond", "money", "ring", "rocket", "crown", "planet", "unicorn", "galaxy", "jet", "lion", "car", "yacht", "castle"]);
/** The gift's picture (or its emoji when there is no picture). */
export function gImg(g, cls = "") {
  if (!g) return "";
  return IMG.has(g.id)
    ? `<img class="gimg ${cls}" src="img/gifts/${g.id}.webp" alt="${esc(g.emoji)}" draggable="false" loading="eager">`
    : `<span class="gemo ${cls}">${g.emoji}</span>`;
}
const shine = (g) => (IMG.has(g.id) ? `<i class="shine" style="--m:url(img/gifts/${g.id}.webp)"></i>` : "");
// big gifts whose 3D model is shown; the others use their glossy picture in the full-screen scene
for (const id of ["lion", "unicorn", "jet", "yacht", "galaxy", "money", "heart", "star", "globe", "pearl", "bouquet", "music", "diamond", "fireworks"]) HAS3D.delete(id);
const use3d = (g) => can3d && HAS3D.has(g.id);

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const tierOf = (g) => (g.price >= 1000 ? 3 : g.price >= 100 ? 2 : 1);

/* ------------------------------------------------------------------ side banners (all gifts) */
const lanes = [null, null]; // {key, el, count, timer}
const waiting = [];

function stage() {
  let s = document.getElementById("gfxStage");
  if (!s) {
    s = document.createElement("div");
    s.id = "gfxStage";
    document.getElementById("app").appendChild(s);
  }
  return s;
}

function avatar(from) {
  if (from?.avatar) return `<img src="${esc(from.avatar)}" alt="">`;
  return `<i>${esc((from?.name || "?").slice(0, 1).toUpperCase())}</i>`;
}

function banner(g, from, count) {
  const key = (from?.name || "") + "|" + g.id;
  // same person, same gift, still on screen: count up instead of a new banner (combo)
  for (const l of lanes) {
    if (l && l.key === key) {
      l.count += count;
      const c = l.el.querySelector(".gb-x");
      c.textContent = "×" + l.count;
      const bar = l.el.querySelector(".gb-bar"); bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = "";
      c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump");
      clearTimeout(l.timer);
      l.timer = setTimeout(() => endLane(l), 2800);
      return;
    }
  }
  const free = lanes.findIndex((l) => !l);
  if (free < 0) { waiting.push([g, from, count]); return; }
  const el = document.createElement("div");
  el.className = "gbanner t" + tierOf(g);
  el.style.top = (free === 0 ? 17 : 26) + "%";
  el.innerHTML = `<span class="gb-e">${gImg(g)}</span>
    <span class="gb-t"><b><span class="gb-av">${avatar(from)}</span>${esc(from?.name || "")}</b><small>${esc(from?.verb || "sent")} ${esc(g.name)}</small></span>
    <span class="gb-x">×${count}</span><i class="gb-bar"></i>`;
  stage().appendChild(el);
  const l = { key, el, count, timer: 0, i: free };
  lanes[free] = l;
  l.timer = setTimeout(() => endLane(l), 2800);
}

function endLane(l) {
  l.el.classList.add("out");
  setTimeout(() => {
    l.el.remove();
    lanes[l.i] = null;
    const n = waiting.shift();
    if (n) banner(...n);
  }, 350);
}

/* ------------------------------------------------------------------ particles (canvas) */
function particles(kind, ms, oy = 0.45) {
  const c = document.createElement("canvas");
  c.className = "gfx-canvas";
  const app = document.getElementById("app");
  const w = (c.width = app.clientWidth * devicePixelRatio);
  const h = (c.height = app.clientHeight * devicePixelRatio);
  stage().appendChild(c);
  const x = c.getContext("2d");
  const cols = {
    love: ["#ff4fd8", "#ff7aa8", "#ffd1ec", "#ff3b6b"],
    fun: ["#3da0ff", "#2fe39a", "#ffd84d", "#ff8a3d"],
    luxury: ["#ffd84d", "#fff3b0", "#ffb800", "#ffffff"],
    special: ["#8b4dff", "#3da0ff", "#ff4fd8", "#ffffff"],
  }[kind] || ["#fff"];
  const P = [];
  const add = (n, from) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (2 + Math.random() * 7) * devicePixelRatio;
      P.push({ x: from?.x ?? w / 2, y: from?.y ?? h * oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: 60 + Math.random() * 50,
        r: (2 + Math.random() * 4) * devicePixelRatio, c: cols[(Math.random() * cols.length) | 0], heart: kind === "love" && Math.random() < 0.4 });
    }
  };
  add(140);
  let t0 = performance.now(), last = 0;
  const heart = (px, py, r) => {
    x.beginPath();
    x.moveTo(px, py + r * 0.3);
    x.bezierCurveTo(px, py - r * 0.6, px - r * 1.6, py - r * 0.4, px, py + r * 1.2);
    x.bezierCurveTo(px + r * 1.6, py - r * 0.4, px, py - r * 0.6, px, py + r * 0.3);
    x.fill();
  };
  const loop = (now) => {
    const el = now - t0;
    if (el - last > 700 && el < ms - 900) { last = el; add(60, { x: w * (0.2 + Math.random() * 0.6), y: h * (0.15 + Math.random() * 0.4) }); }
    x.clearRect(0, 0, w, h);
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.12 * devicePixelRatio; p.vx *= 0.99; p.life--;
      if (p.life <= 0) { P.splice(i, 1); continue; }
      x.globalAlpha = Math.min(1, p.life / 40);
      x.fillStyle = p.c;
      x.shadowColor = p.c; x.shadowBlur = 12;
      if (p.heart) heart(p.x, p.y, p.r * 1.8);
      else { x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); }
    }
    if (el < ms) requestAnimationFrame(loop); else c.remove();
  };
  requestAnimationFrame(loop);
}

/* ------------------------------------------------------------------ medium gifts: glowing pop */
// one 3D gift at a time (one drawing surface), the others wait their turn
let chain = Promise.resolve();
function queue3d(job) { chain = chain.then(job, job); return chain; }

function pop(g) {
  if (use3d(g)) {
    queue3d(async () => {
      const wrap = document.createElement("div");
      wrap.className = "g3dwrap";
      stage().appendChild(wrap);
      try { await play3d(g, wrap, false); } catch { pop2d(g); }
      wrap.remove();
    });
    return;
  }
  pop2d(g);
}
function pop2d(g) {
  const el = document.createElement("div");
  el.className = "gpop " + g.cat;
  el.innerHTML = `<span class="ring"></span><span class="e">${gImg(g)}${shine(g)}</span>`;
  stage().appendChild(el);
  if (!reduced) particles(g.cat, 2200, 0.3);
  setTimeout(() => el.remove(), 2400);
}

/* ------------------------------------------------------------------ big gifts: full-screen scenes */
// how each big gift moves on screen
const MOTION = {
  rocket: "fly", jet: "fly", car: "drive", yacht: "sail", castle: "rise", crown: "rise", ring: "rise",
  planet: "orbit", galaxy: "orbit", lion: "roar", unicorn: "rainbow", money: "rain", diamond: "rain",
};
const bigQueue = [];
let bigBusy = false;

function scene(g, from) {
  if (CINE.has(g.id) && !reduced) {
    queue3d(async () => {
      try { await playCine(g, stage(), from, `img/gifts/${g.id}.webp`, avatar(from)); } catch { /* nothing */ }
    });
    return;
  }
  if (use3d(g)) { queue3d(() => scene3d(g, from)); return; }
  if (bigBusy) { bigQueue.push([g, from]); return; }
  bigBusy = true;
  const m = MOTION[g.id] || "rise";
  const el = document.createElement("div");
  el.className = "gscene m-" + m + " " + g.cat;
  const rain = m === "rain" ? Array.from({ length: 26 }, (_, i) =>
    `<i style="left:${(i * 37) % 100}%;animation-delay:${(i % 9) * 0.18}s;width:${30 + (i % 4) * 12}px">${gImg(g)}</i>`).join("") : "";
  el.innerHTML = `<div class="sky"></div><div class="rays"></div><svg class="hexr" viewBox="-2 -2 104 104"><polygon points="25,4 75,4 100,50 75,96 25,96 0,50"/></svg><svg class="hexr r2" viewBox="-2 -2 104 104"><polygon points="25,4 75,4 100,50 75,96 25,96 0,50"/></svg>${rain}
    ${m === "rainbow" ? '<div class="rainbow"></div>' : ""}${m === "sail" ? '<div class="waves"></div>' : ""}
    ${m === "drive" ? '<div class="road"></div>' : ""}
    <div class="hero">${gImg(g)}${shine(g)}</div>
    <div class="card"><span class="gb-av">${avatar(from)}</span><span><b>${esc(from?.name || "")}</b><small>${esc(from?.verb || "sent")} ${esc(g.name)}</small></span><span class="ce">${gImg(g)}</span></div>`;
  stage().appendChild(el);
  if (!reduced) particles(g.cat, 4200);
  if (m === "roar" && navigator.vibrate) navigator.vibrate([60, 40, 120]);
  setTimeout(() => el.classList.add("out"), 4200);
  setTimeout(() => {
    el.remove();
    bigBusy = false;
    const n = bigQueue.shift();
    if (n) scene(...n);
  }, 4700);
}

/** Big gift in 3D: the coloured sky and light rays, the 3D gift, the name card. */
async function scene3d(g, from) {
  const el = document.createElement("div");
  el.className = "gscene is3d " + g.cat;
  el.innerHTML = `<div class="sky"></div><div class="rays"></div><svg class="hexr" viewBox="-2 -2 104 104"><polygon points="25,4 75,4 100,50 75,96 25,96 0,50"/></svg><svg class="hexr r2" viewBox="-2 -2 104 104"><polygon points="25,4 75,4 100,50 75,96 25,96 0,50"/></svg>
    <div class="card"><span class="gb-av">${avatar(from)}</span><span><b>${esc(from?.name || "")}</b><small>${esc(from?.verb || "sent")} ${esc(g.name)}</small></span><span class="ce">${gImg(g)}</span></div>`;
  stage().appendChild(el);
  if (g.id === "lion" && navigator.vibrate) navigator.vibrate([60, 40, 120]);
  try {
    await play3d(g, el, true);
  } catch {
    el.remove();
    can3dFailed(g, from);
    return;
  }
  el.classList.add("out");
  await new Promise((r) => setTimeout(r, 450));
  el.remove();
}
function can3dFailed(g, from) {
  HAS3D.delete(g.id); // this device cannot draw it: the 2D scene from now on
  scene(g, from);
}

/**
 * Show a gift: `from` = {name, avatar, verb}; `count` = how many at once (combo).
 * Small gifts: banner. Medium: banner + pop. Big: full-screen scene with a name card.
 */
export function giftFx(g, from = {}, count = 1) {
  if (!g) return;
  const tier = localStorage.getItem("mbook.nofx") ? 1 : tierOf(g);
  // a gift with its own animation clip: the clip, full screen (falls back to the drawn effect if it cannot play)
  if (tier > 1 && videoOf(g) && !reduced) {
    queue3d(async () => {
      const card = `<span class="gb-av">${avatar(from)}</span><span><b>${esc(from?.name || "")}</b><small>${esc(from?.verb || "sent")} ${esc(g.name)}</small></span>`;
      try { await playGiftVideo(g, stage(), card); }
      catch { if (tier === 3) scene(g, from); else pop2d(g); }
    });
    if (tier < 3) banner(g, from, count);
    return;
  }
  // big gifts have their own name card in the scene
  if (tier < 3) banner(g, from, count);
  if (tier === 2) pop(g);
  if (tier === 3) scene(g, from);
}

/* ------------------------------------------------------------------ repeat pill (send again fast) */
let comboEl = null;
/** After a gift is sent: a pill at the bottom left with a draining charge bar; every tap sends the same gift again. */
export function showCombo(g, sendAgain) {
  comboEl?.remove();
  const el = document.createElement("button");
  el.className = "gcombo";
  el.type = "button";
  el.innerHTML = `<span class="hex">${gImg(g)}</span><span class="txt"><small>${t("repeatG")}</small><b>×1</b></span><i class="charge"></i>`;
  document.getElementById("app").appendChild(el);
  comboEl = el;
  let n = 1, timer = 0, busy = false;
  const arm = () => {
    clearTimeout(timer);
    const c = el.querySelector(".charge");
    c.style.animation = "none"; void c.offsetWidth; c.style.animation = "";
    timer = setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 250); if (comboEl === el) comboEl = null; }, 4000);
  };
  arm();
  el.onclick = async () => {
    if (busy) return;
    busy = true;
    const ok = await sendAgain();
    busy = false;
    if (!ok) { el.remove(); return; }
    n++;
    const b = el.querySelector("b");
    b.textContent = "×" + n;
    b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
    arm();
  };
}
