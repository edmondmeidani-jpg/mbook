// Mbook – cinematic gift scenes, drawn live in code (canvas + the gift's 3D picture):
// lightning, energy rings, light beams, smoke, embers, waves and splashes, ground cracks, shock waves,
// camera shake and a stone "thank you" sign. Each scene is a timeline of a few seconds.
import { esc, t } from "./core.js";

export const CINE = new Set(["wolf", "whale", "gorilla", "lion", "dragon"]);
const DUR = { wolf: 6.6, whale: 6.4, gorilla: 6.2, lion: 6.2, dragon: 6.4 };

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (k) => 1 - Math.pow(1 - clamp(k), 3);
const inOut = (k) => (k = clamp(k), k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const back = (k) => { k = clamp(k); const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const win = (t, a, b) => clamp((t - a) / (b - a));

/* ------------------------------------------------------------------ drawing kit */
function kit(x, W, H, dpr) {
  const P = []; // particles: {x,y,vx,vy,life,max,r,c,kind,g,drag}
  const bolts = []; // lightning: {pts, branches, life}
  const rings = []; // shock waves: {x,y,r,v,life,c,w}
  const cracks = []; // ground cracks: [{pts, grow}]
  const K = {
    P, bolts, rings, cracks,
    add(o) { P.push(Object.assign({ vx: 0, vy: 0, g: 0, drag: 1, life: 1, max: 1, r: 3, c: "#fff", kind: "dot" }, o)); },
    smoke(cx, cy, n, col, spread = 160, up = -0.4) {
      for (let i = 0; i < n; i++) K.add({ kind: "smoke", x: cx + rand(-spread, spread) * dpr, y: cy + rand(-spread * 0.4, spread * 0.4) * dpr,
        vx: rand(-0.4, 0.4) * dpr, vy: rand(up - 0.3, up + 0.2) * dpr, r: rand(40, 110) * dpr, c: col, life: rand(1.6, 3.2), drag: 0.995 });
    },
    embers(cx, cy, n, col = "#ffb02e", spread = 200) {
      for (let i = 0; i < n; i++) K.add({ kind: "glow", x: cx + rand(-spread, spread) * dpr, y: cy + rand(-40, 60) * dpr,
        vx: rand(-0.6, 0.6) * dpr, vy: rand(-3.2, -0.8) * dpr, r: rand(1.2, 3.2) * dpr, c: col, life: rand(1.2, 2.6), drag: 0.99 });
    },
    burst(cx, cy, n, cols, speed = 9, g = 0.12, kind = "glow") {
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2), v = rand(0.3, 1) * speed * dpr;
        K.add({ kind, x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: g * dpr, r: rand(1.5, 4) * dpr, c: cols[i % cols.length], life: rand(0.8, 1.8), drag: 0.97 });
      }
    },
    splash(cx, cy, n, power = 14) {
      for (let i = 0; i < n; i++) {
        const a = rand(-Math.PI * 0.92, -Math.PI * 0.08), v = rand(0.35, 1) * power * dpr;
        K.add({ kind: "drop", x: cx + rand(-60, 60) * dpr, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.38 * dpr, r: rand(2, 6) * dpr,
          c: Math.random() < 0.7 ? "#e8f6ff" : "#7cc8ff", life: rand(1, 2), drag: 0.99 });
      }
      for (let i = 0; i < n / 3; i++) K.add({ kind: "smoke", x: cx + rand(-120, 120) * dpr, y: cy + rand(-30, 10) * dpr, vx: rand(-1, 1) * dpr,
        vy: rand(-1.4, -0.3) * dpr, r: rand(30, 70) * dpr, c: "rgba(220,240,255,", life: rand(0.8, 1.6), drag: 0.98 });
    },
    bolt(x1, y1, x2, y2, col = "#fff6b0", width = 3, life = 0.28) {
      const pts = [[x1, y1], [x2, y2]];
      let disp = Math.hypot(x2 - x1, y2 - y1) * 0.25;
      for (let k = 0; k < 6; k++) {
        for (let i = pts.length - 1; i > 0; i--) {
          const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
          pts.splice(i, 0, [(ax + bx) / 2 + rand(-disp, disp), (ay + by) / 2 + rand(-disp, disp)]);
        }
        disp *= 0.55;
      }
      const branches = [];
      for (let i = 0; i < 3; i++) {
        const s = pts[(Math.random() * pts.length * 0.8) | 0], a = rand(0, Math.PI * 2), L = rand(40, 140) * dpr;
        const bp = [s]; let [bx, by] = s;
        for (let j = 0; j < 8; j++) { bx += Math.cos(a) * L / 8 + rand(-8, 8) * dpr; by += Math.sin(a) * L / 8 + rand(-8, 8) * dpr; bp.push([bx, by]); }
        branches.push(bp);
      }
      bolts.push({ pts, branches, life, max: life, col, width: width * dpr });
    },
    shock(cx, cy, col = "#fff", v = 14, w = 6) { rings.push({ x: cx, y: cy, r: 10 * dpr, v: v * dpr, life: 0.9, max: 0.9, col, w: w * dpr }); },
    crack(cx, cy, n = 7) {
      for (let i = 0; i < n; i++) {
        const a = rand(Math.PI * 0.05, Math.PI * 0.95) + (Math.random() < 0.5 ? Math.PI : 0);
        const pts = [[cx, cy]]; let px = cx, py = cy, ang = a;
        const L = rand(120, 260) * dpr;
        for (let j = 0; j < 10; j++) { ang += rand(-0.4, 0.4); px += Math.cos(ang) * L / 10; py += Math.sin(ang) * L / 10 * 0.35; pts.push([px, py]); }
        cracks.push({ pts, grow: 0 });
      }
    },
    step(dt) {
      const f = dt * 60;
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        p.vx *= Math.pow(p.drag, f); p.vy *= Math.pow(p.drag, f); p.vy += p.g * f;
        p.x += p.vx * f; p.y += p.vy * f; p.life -= dt;
        if (p.kind === "smoke") p.r += 0.35 * dpr * f;
        if (p.life <= 0) P.splice(i, 1);
      }
      for (let i = bolts.length - 1; i >= 0; i--) if ((bolts[i].life -= dt) <= 0) bolts.splice(i, 1);
      for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.r += r.v * f; r.v *= Math.pow(0.97, f); if ((r.life -= dt) <= 0) rings.splice(i, 1); }
      cracks.forEach((c) => (c.grow = Math.min(1, c.grow + dt * 3)));
    },
    draw() {
      x.save();
      // smoke (normal blending, soft)
      for (const p of P) if (p.kind === "smoke") {
        const a = Math.min(1, p.life / 1) * 0.28;
        const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, p.c + a + ")"); g.addColorStop(1, p.c + "0)");
        x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill();
      }
      // cracks
      for (const c of cracks) {
        const n = Math.max(2, Math.floor(c.pts.length * c.grow));
        x.lineCap = "round";
        for (const [w, col] of [[7 * dpr, "rgba(255,120,30,.35)"], [2.4 * dpr, "#ffcf6a"]]) {
          x.strokeStyle = col; x.lineWidth = w; x.shadowColor = "#ff8a1e"; x.shadowBlur = 14 * dpr;
          x.beginPath(); c.pts.slice(0, n).forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.stroke();
        }
      }
      x.globalCompositeOperation = "lighter";
      for (const p of P) if (p.kind !== "smoke") {
        const a = clamp(p.life / 0.6);
        x.globalAlpha = a; x.fillStyle = p.c; x.shadowColor = p.c; x.shadowBlur = (p.kind === "drop" ? 4 : 12) * dpr;
        x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill();
      }
      x.globalAlpha = 1;
      for (const b of bolts) {
        const a = clamp(b.life / b.max) * (Math.random() < 0.15 ? 0.4 : 1);
        x.globalAlpha = a; x.strokeStyle = b.col; x.shadowColor = b.col; x.lineJoin = "round";
        for (const [w, blur] of [[b.width * 3, 30], [b.width, 12], [b.width * 0.35, 0]]) {
          x.lineWidth = w; x.shadowBlur = blur * dpr; x.strokeStyle = w < b.width ? "#ffffff" : b.col;
          x.beginPath(); b.pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.stroke();
          if (w === b.width) b.branches.forEach((br) => { x.beginPath(); br.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.stroke(); });
        }
      }
      x.globalAlpha = 1;
      for (const r of rings) {
        x.globalAlpha = clamp(r.life / r.max); x.strokeStyle = r.col; x.lineWidth = r.w * clamp(r.life / r.max + 0.2); x.shadowColor = r.col; x.shadowBlur = 20 * dpr;
        x.beginPath(); x.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, 7); x.stroke();
      }
      x.restore();
    },
  };
  return K;
}

/** Light beams fanning out from (cx, cy). */
function rays(x, cx, cy, R, n, col, alpha, rot) {
  x.save(); x.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2, w = 0.06 + 0.04 * Math.sin(i * 3.1);
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, col + alpha + ")"); g.addColorStop(1, col + "0)");
    x.fillStyle = g; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R, a - w, a + w); x.closePath(); x.fill();
  }
  x.restore();
}
/** Glowing energy rings around (cx, cy), seen at an angle, turning. */
function energyRings(x, cx, cy, R, t, col, dpr, alpha = 1) {
  x.save(); x.globalCompositeOperation = "lighter"; x.globalAlpha = alpha;
  for (let k = 0; k < 3; k++) {
    const r = R * (0.75 + k * 0.22), tilt = 0.28 + k * 0.05, spin = t * (1.6 - k * 0.4) * (k % 2 ? -1 : 1);
    x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = 22 * dpr; x.lineWidth = (3.2 - k * 0.7) * dpr;
    for (let s = 0; s < 3; s++) { // broken arcs, like electricity
      const a0 = spin + (s / 3) * Math.PI * 2;
      x.beginPath(); x.ellipse(cx, cy, r, r * tilt, -0.12, a0, a0 + Math.PI * 0.5); x.stroke();
    }
    x.lineWidth = 0.8 * dpr; x.globalAlpha = alpha * 0.5;
    x.beginPath(); x.ellipse(cx, cy, r, r * tilt, -0.12, 0, 7); x.stroke(); x.globalAlpha = alpha;
  }
  x.restore();
}
function waves(x, W, H, t, level, dpr, alpha = 1) {
  const layers = [["#0b3f8a", 0.9, 22, 0.010, 1.4], ["#1667c7", 0.85, 16, 0.016, 2.1], ["#4aa8ff", 0.75, 10, 0.024, 2.9]];
  x.save(); x.globalAlpha = alpha;
  layers.forEach(([c, a, amp, fq, sp], i) => {
    const y0 = H * level + i * 18 * dpr;
    x.fillStyle = c; x.globalAlpha = a * alpha; x.beginPath(); x.moveTo(0, H);
    for (let px = 0; px <= W; px += 8 * dpr) x.lineTo(px, y0 + Math.sin(px * fq / dpr + t * sp) * amp * dpr + Math.sin(px * fq * 2.3 / dpr - t * sp * 1.3) * amp * 0.4 * dpr);
    x.lineTo(W, H); x.closePath(); x.fill();
    // foam on top of each wave
    x.strokeStyle = "rgba(235,248,255,.7)"; x.lineWidth = 2 * dpr; x.beginPath();
    for (let px = 0; px <= W; px += 8 * dpr) { const yy = y0 + Math.sin(px * fq / dpr + t * sp) * amp * dpr + Math.sin(px * fq * 2.3 / dpr - t * sp * 1.3) * amp * 0.4 * dpr; px ? x.lineTo(px, yy) : x.moveTo(px, yy); }
    x.stroke();
  });
  x.restore();
}

/* ------------------------------------------------------------------ the scenes */
// each: (S) => per-frame function, S = {x, W, H, dpr, K, hero(style), t, dt, shake(n), flash(n), bg(css)}
const SCENES = {
  wolf(S) {
    const { W, H, dpr, K } = S; const cx = W / 2, cy = H * 0.5;
    let struck = 0, beam = false;
    return (t, dt) => {
      S.bg(`radial-gradient(ellipse at 50% 55%, rgba(90,60,10,${0.55 + 0.2 * win(t, 1, 2)}), rgba(8,5,2,.92) 70%)`);
      if (t < 1.0) { // smoke and two eyes in the dark
        if (Math.random() < 0.5) K.smoke(cx, cy + 40 * dpr, 2, "rgba(60,45,25,", 180, -0.2);
        const a = win(t, 0.3, 0.7);
        S.x.save(); S.x.globalCompositeOperation = "lighter"; S.x.fillStyle = `rgba(255,200,60,${a})`; S.x.shadowColor = "#ffb02e"; S.x.shadowBlur = 30 * dpr;
        for (const s of [-1, 1]) { S.x.beginPath(); S.x.ellipse(cx + s * 26 * dpr, cy - 10 * dpr, 9 * dpr, 4 * dpr, s * 0.2, 0, 7); S.x.fill(); }
        S.x.restore();
        S.hero({ opacity: 0 });
        return;
      }
      if (!struck) { struck = 1; S.flash(1); S.shake(14); K.shock(cx, cy + 120 * dpr, "#ffd25a", 18, 8); K.burst(cx, cy, 120, ["#ffe08a", "#ffb02e", "#fff"], 12, 0.05); }
      rays(S.x, cx, cy, Math.max(W, H), 14, "rgba(255,200,80,", 0.18 + 0.08 * Math.sin(t * 5), t * 0.2);
      energyRings(S.x, cx, cy + 30 * dpr, 150 * dpr, t, "#ffcf4a", dpr, win(t, 1, 1.5) * (1 - win(t, 5.6, 6.2)));
      if (Math.random() < 0.08 && t < 5) { const a = rand(0, Math.PI * 2); K.bolt(cx + Math.cos(a) * 60 * dpr, cy + Math.sin(a) * 40 * dpr, cx + Math.cos(a) * rand(200, 320) * dpr, cy + Math.sin(a) * rand(160, 300) * dpr, "#ffe27a", 2.4, 0.22); }
      if (Math.random() < 0.35) K.embers(cx, cy + 150 * dpr, 2, "#ffb02e", 220);
      if (t > 4.4 && !beam) { beam = true; K.bolt(cx, 0, cx, cy, "#fff3b0", 6, 0.5); K.bolt(cx + 4, 0, cx - 10, cy, "#ffd25a", 3, 0.5); S.flash(0.9); S.shake(18); K.shock(cx, cy + 120 * dpr, "#fff3b0", 22, 10); }
      const s = 0.4 + 0.75 * back(win(t, 1, 1.7)), breath = 1 + 0.02 * Math.sin(t * 4);
      S.hero({ opacity: 1, scale: s * breath, y: -10, glow: "#ffcf4a", bright: 1.15 + 0.25 * Math.max(0, Math.sin(t * 7)) });
    };
  },
  whale(S) {
    const { W, H, dpr, K } = S;
    let splashed = 0, splashed2 = 0;
    return (t) => {
      S.bg("linear-gradient(#0a1a3d, #123a74 55%, #0a2550)");
      waves(S.x, W, H, t * 1.2, 0.72, dpr, 1);
      // the whale leaps in an arc out of the water and dives back
      const k = win(t, 0.6, 4.4);
      const px = -0.15 + 1.3 * inOut(k), arc = Math.sin(Math.PI * clamp(k)) ;
      const x = W * px, y = H * (0.82 - 0.55 * arc);
      if (k > 0.03 && !splashed) { splashed = 1; K.splash(W * -0.08 + 120 * dpr, H * 0.74, 160, 18); S.shake(8); }
      if (k > 0.97 && !splashed2) { splashed2 = 1; K.splash(W * 1.0 - 80 * dpr, H * 0.74, 220, 22); S.shake(16); K.shock(W * 0.85, H * 0.76, "#bfe6ff", 16, 6); }
      if (k > 0.05 && k < 0.95 && Math.random() < 0.6) K.add({ kind: "drop", x: x + rand(-40, 40) * dpr, y: y + 60 * dpr, vx: rand(-1, 1) * dpr, vy: rand(-1, 1) * dpr, g: 0.3 * dpr, r: rand(2, 4) * dpr, c: "#e8f6ff", life: 1.2 });
      const angle = Math.atan2(Math.cos(Math.PI * clamp(k)) * -0.55 * H, 1.3 * W) * 180 / Math.PI;
      S.hero({ opacity: k > 0 && k < 1 ? 1 : 0, left: x / dpr, top: y / dpr, scale: 1.35, rot: angle * 0.8, glow: "#7cc8ff" });
      // a second, smaller jump for the finale
      if (t > 4.6) { const k2 = win(t, 4.6, 5.6); if (k2 > 0 && k2 < 1) S.hero({ opacity: 1, left: W / dpr * (0.35 + 0.3 * k2), top: (H * (0.8 - 0.3 * Math.sin(Math.PI * k2))) / dpr, scale: 0.9, rot: -20 + 40 * k2, glow: "#7cc8ff" }); if (k2 > 0.9 && splashed2 === 1) { splashed2 = 2; K.splash(W * 0.65, H * 0.74, 120, 14); } }
    };
  },
  gorilla(S) {
    const { W, H, dpr, K } = S; const cx = W / 2, ground = H * 0.68;
    let landed = 0, beats = 0;
    return (t) => {
      S.bg(`radial-gradient(ellipse at 50% 65%, rgba(70,55,40,.85), rgba(10,8,6,.95) 75%)`);
      // rocky ground
      const x = S.x; x.save(); const g = x.createLinearGradient(0, ground, 0, H); g.addColorStop(0, "#3b3128"); g.addColorStop(1, "#14100c");
      x.fillStyle = g; x.beginPath(); x.moveTo(0, ground + 20 * dpr); for (let px = 0; px <= W; px += 30 * dpr) x.lineTo(px, ground + Math.sin(px * 0.05) * 8 * dpr); x.lineTo(W, H); x.lineTo(0, H); x.fill(); x.restore();
      const k = win(t, 0.3, 0.85);
      if (k >= 1 && !landed) { landed = 1; S.shake(26); S.flash(0.35); K.crack(cx, ground + 10 * dpr, 9); K.shock(cx, ground + 10 * dpr, "#ffcf8a", 20, 8); K.smoke(cx, ground, 26, "rgba(120,100,80,", 220, -0.6); K.burst(cx, ground, 60, ["#a08060", "#6b5542"], 10, 0.35, "drop"); }
      // three chest beats
      const beatT = [2.0, 2.6, 3.2]; let pump = 0;
      beatT.forEach((bt, i) => { if (t > bt && beats <= i) { beats = i + 1; S.shake(14); K.shock(cx, H * 0.48, "#ffffff", 16, 5); K.smoke(cx, ground, 6, "rgba(120,100,80,", 160, -0.5); } pump += Math.max(0, 1 - Math.abs(t - bt) * 7); });
      if (t > 4.2 && beats === 3) { beats = 4; S.shake(30); K.crack(cx, ground + 10 * dpr, 6); K.shock(cx, ground, "#ffcf8a", 26, 10); K.smoke(cx, ground, 30, "rgba(120,100,80,", 260, -0.8); S.flash(0.4); }
      const y = k < 1 ? -H / dpr * 0.6 * (1 - ease(k)) * (1 - ease(k)) : 0;
      S.hero({ opacity: 1, top: (ground / dpr) - 150 + y, scale: 1.25 + pump * 0.12 + (t > 4.2 && t < 4.5 ? 0.15 : 0), glow: "#ffcf8a" });
    };
  },
  lion(S) {
    const { W, H, dpr, K } = S; const cx = W / 2, cy = H * 0.48;
    let roared = 0;
    return (t) => {
      S.bg(`radial-gradient(ellipse at 50% 45%, rgba(255,170,60,.55), rgba(40,18,4,.92) 72%)`);
      rays(S.x, cx, H * 0.2, Math.max(W, H) * 1.1, 16, "rgba(255,210,120,", 0.14, -t * 0.05);
      if (Math.random() < 0.3) K.smoke(cx, H * 0.75, 1, "rgba(190,140,80,", 220, -0.3);
      if (Math.random() < 0.3) K.embers(cx, H * 0.7, 1, "#ffd27a", 240);
      // walks in, comes very close (paw to the camera), steps back and roars
      const near = win(t, 1.5, 2.2) - win(t, 2.6, 3.2);
      if (t > 3.3 && !roared) { roared = 1; S.shake(18); K.shock(cx, cy, "#ffe2a0", 22, 8); K.shock(cx, cy, "#ffffff", 14, 4); K.burst(cx, cy, 80, ["#ffe08a", "#fff"], 10, 0.02); if (navigator.vibrate) navigator.vibrate([60, 40, 140]); }
      const roar = t > 3.3 && t < 4.2 ? 1 + 0.08 * Math.sin((t - 3.3) * 30) * (1 - win(t, 3.3, 4.2)) : 1;
      S.hero({ opacity: win(t, 0.2, 0.7), scale: (0.7 + 0.5 * ease(win(t, 0.2, 1.4)) + 1.6 * inOut(near)) * roar, top: cy / dpr - 20 + 60 * near, glow: "#ffcf4a", blur: near > 0.6 ? (near - 0.6) * 6 : 0 });
    };
  },
  dragon(S) {
    const { W, H, dpr, K } = S;
    return (t) => {
      S.bg(`radial-gradient(ellipse at 50% 40%, rgba(160,40,10,.6), rgba(12,4,2,.94) 72%)`);
      if (Math.random() < 0.5) K.embers(W / 2, H * 0.95, 3, Math.random() < 0.5 ? "#ff6a1e" : "#ffcf4a", W / dpr / 2);
      // flies in from the right, breathes fire to the left, circles and settles
      const k = win(t, 0.3, 1.6);
      const x = W * (1.2 - 0.7 * ease(k)) + Math.sin(t * 1.6) * 20 * dpr, y = H * (0.42 + 0.03 * Math.sin(t * 2.4));
      if (t > 1.8 && t < 3.6) { // fire breath
        for (let i = 0; i < 14; i++) {
          const a = Math.PI + rand(-0.22, 0.22), v = rand(10, 20) * dpr;
          K.add({ kind: "glow", x: x - 70 * dpr, y: y + 10 * dpr, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.5 * dpr, r: rand(4, 12) * dpr,
            c: ["#fff2a8", "#ffcf4a", "#ff8a1e", "#ff3b1e"][(Math.random() * 4) | 0], life: rand(0.5, 1), drag: 0.985 });
        }
        if (Math.random() < 0.3) K.smoke(W * 0.25, y, 1, "rgba(90,50,30,", 120, -0.6);
        if (Math.random() < 0.15) S.shake(5);
      }
      if (t > 3.8 && t < 3.9) { S.flash(0.5); K.shock(x, y, "#ffcf4a", 18, 8); }
      S.hero({ opacity: 1, left: x / dpr, top: y / dpr, scale: 1.5 + 0.1 * Math.sin(t * 3), rot: -8 + 6 * Math.sin(t * 2), glow: "#ff6a1e", flip: true });
    };
  },
};

/* ------------------------------------------------------------------ player */
/**
 * Plays the cinematic scene for gift `g` in `host`, then the stone "thank you" sign.
 * from = {name, avatar, verb}; `img` = the gift's picture address.
 */
export function playCine(g, host, from, img, avatarHtml) {
  return new Promise((done) => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const box = document.createElement("div");
    box.className = "cine";
    box.innerHTML = `<div class="cine-bg"></div><canvas></canvas>
      <div class="cine-hero"><img src="${img}" alt="" draggable="false"></div>
      <canvas class="top"></canvas><div class="cine-flash"></div>
      <div class="card"><span class="gb-av">${avatarHtml}</span><span><b>${esc(from?.name || "")}</b><small>${esc(from?.verb || "")} ${esc(g.name)}</small></span></div>`;
    host.appendChild(box);
    const [cv, top] = box.querySelectorAll("canvas");
    const W = (cv.width = top.width = host.clientWidth * dpr), H = (cv.height = top.height = host.clientHeight * dpr);
    const x = cv.getContext("2d"), x2 = top.getContext("2d");
    const K = kit(x2, W, H, dpr);
    const heroEl = box.querySelector(".cine-hero"), bgEl = box.querySelector(".cine-bg"), flashEl = box.querySelector(".cine-flash");
    let shakeA = 0, flashA = 0;
    const S = {
      x, W, H, dpr, K,
      bg: (css) => (bgEl.style.background = css),
      shake: (n) => (shakeA = Math.max(shakeA, n)),
      flash: (n) => (flashA = Math.max(flashA, n * 0.6)),
      hero: (o) => {
        const left = o.left ?? W / dpr / 2, topp = o.top ?? H / dpr * 0.46;
        heroEl.style.opacity = o.opacity ?? 1;
        heroEl.style.transform = `translate(${left}px, ${topp}px) translate(-50%,-50%) rotate(${o.rot || 0}deg) scale(${(o.scale || 1) * (o.flip ? -1 : 1)}, ${o.scale || 1})`;
        heroEl.style.filter = `drop-shadow(0 0 ${30}px ${o.glow || "#fff"}) brightness(${o.bright || 1})${o.blur ? ` blur(${o.blur}px)` : ""}`;
      },
    };
    const scene = SCENES[g.id](S);
    const dur = DUR[g.id] || 6;
    const t0 = performance.now(); let last = t0;
    const frame = (now) => {
      const tt = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
      x.clearRect(0, 0, W, H); x2.clearRect(0, 0, W, H);
      scene(tt, dt);
      K.step(dt); K.draw();
      // camera shake and flash
      shakeA *= Math.pow(0.86, dt * 60);
      box.style.transform = shakeA > 0.3 ? `translate(${rand(-shakeA, shakeA)}px, ${rand(-shakeA, shakeA)}px)` : "";
      flashA *= Math.pow(0.82, dt * 60);
      flashEl.style.opacity = flashA;
      if (tt < dur) requestAnimationFrame(frame);
      else thanks();
    };
    requestAnimationFrame(frame);

    // the stone "thank you" sign with the gift peeking over it
    function thanks() {
      box.querySelector(".cine-hero").style.transition = "opacity .3s"; box.querySelector(".cine-hero").style.opacity = 0;
      const s = document.createElement("div");
      s.className = "stone";
      s.innerHTML = `<img src="${img}" alt=""><div class="slab"><span>${esc(t("thanksBig"))}</span></div>`;
      box.appendChild(s);
      setTimeout(() => box.classList.add("out"), 1700);
      setTimeout(() => { box.remove(); done(); }, 2200);
    }
  });
}
