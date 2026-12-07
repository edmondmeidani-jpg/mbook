// Mbook – 3D gifts: every medium / big gift is a real 3D object (three.js, built here from shapes, no model files),
// lit with studio reflections, with its own entrance, motion and sparkles. Loaded only when a 3D gift plays.

let T = null; // three.js module
let RoomEnv = null;
async function three() {
  if (!T) {
    T = await import("../vendor/three/three.module.js");
    RoomEnv = (await import("../vendor/three/RoomEnvironment.js")).RoomEnvironment;
  }
  return T;
}

/** Start loading three.js early (gift panel / live opened), so the first gift does not wait for it. */
export function preload3d() { if (webglOk()) three().catch(() => {}); }

export const HAS3D = new Set([
  "star", "globe", "pearl", "fireworks", "diamond", "money", "ring", "rocket", "crown", "planet",
  "unicorn", "galaxy", "jet", "lion", "car", "yacht", "castle", "heart", "bouquet", "music",
]);

export function webglOk() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}

/* ------------------------------------------------------------------ materials */
function mats() {
  const P = (o) => new T.MeshPhysicalMaterial(o);
  return {
    gold: P({ color: 0xffc83d, metalness: 1, roughness: 0.18, clearcoat: 0.6 }),
    goldDark: P({ color: 0xd99a1e, metalness: 1, roughness: 0.3 }),
    silver: P({ color: 0xf2f4ff, metalness: 1, roughness: 0.15 }),
    white: P({ color: 0xffffff, metalness: 0.1, roughness: 0.25, clearcoat: 1 }),
    red: P({ color: 0xff1f4b, metalness: 0.2, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }),
    pink: P({ color: 0xff5fc8, metalness: 0.1, roughness: 0.25, clearcoat: 1, sheen: 1, sheenColor: 0xffc0ee }),
    blue: P({ color: 0x2f7bff, metalness: 0.3, roughness: 0.2, clearcoat: 1 }),
    purple: P({ color: 0x8b4dff, metalness: 0.2, roughness: 0.25, clearcoat: 1 }),
    green: P({ color: 0x1fd28a, metalness: 0.2, roughness: 0.3, clearcoat: 1 }),
    black: P({ color: 0x15151c, metalness: 0.4, roughness: 0.35 }),
    glass: P({ color: 0xbfe6ff, metalness: 0, roughness: 0.02, transmission: 1, thickness: 0.6, ior: 1.5, transparent: true }),
    // gems and diamonds: mirror-like facets with rainbow shimmer (a see-through look needs a background behind it)
    gem: (c) => P({ color: c, metalness: 0.35, roughness: 0.02, clearcoat: 1, iridescence: 0.6, flatShading: true, envMapIntensity: 2 }),
    diamond: P({ color: 0xffffff, metalness: 1, roughness: 0.0, clearcoat: 1, iridescence: 1, iridescenceIOR: 2.2,
      iridescenceThicknessMinimum: 120, iridescenceThicknessMaximum: 520, flatShading: true, envMapIntensity: 3.5 }),
    pearl: P({ color: 0xfff6f0, metalness: 0.1, roughness: 0.15, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.3, sheen: 1, sheenColor: 0xffd6f0 }),
    glow: (c) => new T.MeshBasicMaterial({ color: c }),
  };
}

/* ------------------------------------------------------------------ helpers */
/** A bright photo-studio around the gift (soft boxes, coloured rim lights): this is what metal, gems and
 *  lacquer reflect, so they sparkle instead of looking grey. */
function studioEnv() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512;
  const x = c.getContext("2d");
  const bg = x.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, "#fff3dc"); bg.addColorStop(0.3, "#c9a6ff"); bg.addColorStop(0.55, "#6a4aa0"); bg.addColorStop(1, "#1c1030");
  x.fillStyle = bg; x.fillRect(0, 0, 1024, 512);
  const box = (cx, cy, w, h, col, blur = 30) => { x.save(); x.filter = `blur(${blur}px)`; x.fillStyle = col; x.fillRect(cx - w / 2, cy - h / 2, w, h); x.restore(); };
  box(512, 140, 360, 120, "#ffffff", 20);   // big soft box above the front
  box(170, 220, 110, 240, "#fff4dc", 18);   // warm strip left
  box(860, 220, 110, 240, "#e6f0ff", 18);   // cool strip right
  box(350, 330, 160, 60, "#ff4fd8", 40);    // pink floor bounce
  box(700, 330, 160, 60, "#3da0ff", 40);    // blue floor bounce
  box(0, 200, 120, 200, "#ffd84d", 40); box(1024, 200, 120, 200, "#ffd84d", 40); // gold behind
  for (let i = 0; i < 40; i++) { x.fillStyle = "#ffffff"; x.beginPath(); x.arc(Math.random() * 1024, Math.random() * 200, 1 + Math.random() * 2.5, 0, 7); x.fill(); }
  const t = new T.CanvasTexture(c);
  t.mapping = T.EquirectangularReflectionMapping;
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function glowSprite(color, size) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, color + "aa"); g.addColorStop(0.3, color + "44"); g.addColorStop(1, color + "00");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.setScalar(size);
  return s;
}

/** Sparkles all around the gift (additive points that twinkle and drift). */
function sparkles(colors, n = 260, radius = 3.2) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), seed = new Float32Array(n);
  const cc = colors.map((c) => new T.Color(c));
  for (let i = 0; i < n; i++) {
    const r = radius * (0.35 + Math.random()), a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(b) * Math.cos(a); pos[i * 3 + 1] = r * Math.cos(b); pos[i * 3 + 2] = r * Math.sin(b) * Math.sin(a) * 0.6;
    const c = cc[i % cc.length]; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    seed[i] = Math.random() * 10;
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("color", new T.BufferAttribute(col, 3));
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d");
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "#fff"); gr.addColorStop(0.25, "#ffffffcc"); gr.addColorStop(1, "#fff0");
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const m = new T.PointsMaterial({ size: 0.14, map: new T.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const p = new T.Points(g, m);
  p.userData.tick = (t) => { p.rotation.y = t * 0.15; m.size = 0.12 + 0.05 * Math.sin(t * 6); };
  return p;
}

function heartShape(s = 1) {
  const h = new T.Shape();
  h.moveTo(0, -0.9 * s);
  h.bezierCurveTo(-0.2 * s, -0.7 * s, -1.2 * s, -0.1 * s, -1.05 * s, 0.45 * s);
  h.bezierCurveTo(-0.95 * s, 1.0 * s, -0.25 * s, 1.15 * s, 0, 0.6 * s);
  h.bezierCurveTo(0.25 * s, 1.15 * s, 0.95 * s, 1.0 * s, 1.05 * s, 0.45 * s);
  h.bezierCurveTo(1.2 * s, -0.1 * s, 0.2 * s, -0.7 * s, 0, -0.9 * s);
  return h;
}
const extrude = (shape, depth, bevel = 0.12, seg = 6) =>
  new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg, curveSegments: 32 }).center();

function starShape(r1 = 1, r2 = 0.45, n = 5) {
  const s = new T.Shape();
  for (let i = 0; i <= n * 2; i++) {
    const r = i % 2 ? r2 : r1, a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
}

function diamondMesh(M, size = 1) {
  // brilliant cut: table, crown, girdle, pavilion (8 facets around)
  const pts = [new T.Vector2(0, -1.1), new T.Vector2(1, 0.05), new T.Vector2(1, 0.15), new T.Vector2(0.62, 0.55), new T.Vector2(0, 0.55)]
    .map((p) => p.multiplyScalar(size));
  return new T.Mesh(new T.LatheGeometry(pts, 8), M.diamond);
}

/* ------------------------------------------------------------------ the gifts */
const BUILD = {
  heart(M) {
    const g = new T.Group();
    const m = new T.Mesh(extrude(heartShape(1), 0.45, 0.22, 8), M.red);
    m.rotation.z = Math.PI;
    g.add(m, glowSprite("#ff3b6b", 5));
    return { g, motion: "rise", spin: 0.8, colors: ["#ff4fd8", "#ff3b6b", "#ffd1ec"] };
  },
  star(M) {
    const g = new T.Group();
    const m = new T.Mesh(extrude(starShape(1.2, 0.55), 0.3, 0.18), M.gold);
    g.add(m, glowSprite("#ffd84d", 5));
    return { g, motion: "rise", spin: 1.4, colors: ["#ffd84d", "#fff3b0", "#ffffff"] };
  },
  diamond(M) {
    const g = new T.Group();
    const d = diamondMesh(M, 1.25);
    d.rotation.x = 0.25;
    g.add(d, glowSprite("#9fd8ff", 6));
    return { g, motion: "rise", spin: 1.1, colors: ["#bfe6ff", "#ffffff", "#ff9ff0", "#8b4dff"] };
  },
  ring(M) {
    const g = new T.Group();
    const band = new T.Mesh(new T.TorusGeometry(1, 0.13, 32, 96), M.gold);
    const seat = new T.Mesh(new T.CylinderGeometry(0.28, 0.16, 0.3, 8), M.gold);
    seat.position.y = 1.12;
    const d = diamondMesh(M, 0.48);
    d.position.y = 1.55;
    g.add(band, seat, d, glowSprite("#ffe9a8", 5));
    g.rotation.x = 0.2;
    return { g, motion: "rise", spin: 1, colors: ["#ffd84d", "#ffffff", "#bfe6ff"] };
  },
  crown(M) {
    const g = new T.Group();
    const band = new T.Mesh(new T.CylinderGeometry(1.1, 1.0, 0.7, 64, 1, true), M.gold);
    band.material.side = T.DoubleSide;
    const rimT = new T.Mesh(new T.TorusGeometry(1.1, 0.07, 16, 80), M.goldDark);
    rimT.rotation.x = Math.PI / 2; rimT.position.y = 0.35;
    const rimB = rimT.clone(); rimB.position.y = -0.35; rimB.scale.setScalar(0.92);
    g.add(band, rimT, rimB);
    const gems = [0xff2d55, 0x1fd28a, 0x2f7bff];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const spike = new T.Mesh(new T.ConeGeometry(0.2, 0.85, 24), M.gold);
      spike.position.set(Math.cos(a) * 1.07, 0.75, Math.sin(a) * 1.07);
      const ball = new T.Mesh(new T.SphereGeometry(0.11, 24, 16), M.gold);
      ball.position.set(spike.position.x, 1.22, spike.position.z);
      const gem = new T.Mesh(new T.OctahedronGeometry(0.17), M.gem(gems[i % 3]));
      gem.position.set(Math.cos(a) * 1.13, 0, Math.sin(a) * 1.13);
      gem.lookAt(0, 0, 0);
      g.add(spike, ball, gem);
    }
    const velvet = new T.Mesh(new T.SphereGeometry(0.98, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
      new T.MeshPhysicalMaterial({ color: 0x9a1040, roughness: 0.9, sheen: 1, sheenColor: 0xff4f8a }));
    velvet.position.y = -0.1; velvet.scale.y = 0.75;
    g.add(velvet, glowSprite("#ffd84d", 6.5));
    g.rotation.x = 0.28;
    return { g, motion: "rise", spin: 0.7, colors: ["#ffd84d", "#fff3b0", "#ff2d55", "#1fd28a"] };
  },
  rocket(M) {
    const g = new T.Group();
    const body = new T.Mesh(new T.LatheGeometry([[0, -1.2], [0.45, -1.1], [0.55, -0.4], [0.55, 0.4], [0.42, 0.9], [0, 1.5]].map(([x, y]) => new T.Vector2(x, y)), 48), M.white);
    const nose = new T.Mesh(new T.LatheGeometry([[0.43, 0.88], [0.3, 1.2], [0, 1.52]].map(([x, y]) => new T.Vector2(x, y)), 48), M.red);
    const win = new T.Mesh(new T.SphereGeometry(0.2, 32, 16), M.glass);
    win.position.set(0, 0.35, 0.47);
    const winRim = new T.Mesh(new T.TorusGeometry(0.21, 0.05, 16, 48), M.silver);
    winRim.position.copy(win.position);
    const finS = new T.Shape(); finS.moveTo(0, 0); finS.lineTo(0.55, -0.55); finS.lineTo(0.55, -0.95); finS.lineTo(0, -0.6);
    for (let i = 0; i < 3; i++) {
      const f = new T.Mesh(new T.ExtrudeGeometry(finS, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }), M.red);
      f.position.y = -0.45;
      const holder = new T.Group(); holder.add(f); f.position.x = 0.45;
      holder.rotation.y = (i / 3) * Math.PI * 2 + 0.5;
      g.add(holder);
    }
    const flame = glowSprite("#ff9d2e", 2.2); flame.position.y = -1.6; flame.scale.set(1.3, 2.4, 1);
    const flame2 = glowSprite("#fff1a8", 1.1); flame2.position.y = -1.35;
    g.add(body, nose, win, winRim, flame, flame2);
    const tick = (t) => { const f = 1 + 0.25 * Math.sin(t * 40); flame.scale.set(1.3 * f, 2.4 * f, 1); };
    return { g, motion: "fly", spin: 0, colors: ["#ffd84d", "#ff8a3d", "#ffffff"], tick, scale: 0.9 };
  },
  jet(M) {
    const g = new T.Group();
    const body = new T.Mesh(new T.CapsuleGeometry(0.32, 2.6, 12, 32), M.white);
    body.rotation.z = Math.PI / 2;
    const stripe = new T.Mesh(new T.CylinderGeometry(0.33, 0.33, 2.3, 32, 1, true), M.gold);
    stripe.rotation.z = Math.PI / 2; stripe.scale.set(1, 1, 1); stripe.position.y = -0.02;
    const wingS = new T.Shape(); wingS.moveTo(0, 0); wingS.lineTo(-0.7, 1.7); wingS.lineTo(-1.05, 1.7); wingS.lineTo(-0.7, 0);
    const wingG = new T.ExtrudeGeometry(wingS, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 });
    const w1 = new T.Mesh(wingG, M.silver); w1.rotation.x = Math.PI / 2; w1.position.set(0.25, 0, 0);
    const w2 = new T.Mesh(wingG, M.silver); w2.rotation.x = -Math.PI / 2; w2.position.set(0.25, 0, 0);
    const tailS = new T.Shape(); tailS.moveTo(0, 0); tailS.lineTo(-0.45, 0.8); tailS.lineTo(-0.7, 0.8); tailS.lineTo(-0.5, 0);
    const tail = new T.Mesh(new T.ExtrudeGeometry(tailS, { depth: 0.05, bevelEnabled: false }), M.gold); tail.position.set(-1.1, 0.2, -0.02);
    const cockpit = new T.Mesh(new T.SphereGeometry(0.26, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.glass);
    cockpit.position.set(1.15, 0.12, 0); cockpit.scale.set(1.6, 0.8, 0.9);
    const winG = new T.SphereGeometry(0.06, 12, 8);
    for (let i = 0; i < 7; i++) { const w = new T.Mesh(winG, M.black); w.position.set(0.8 - i * 0.28, 0.1, 0.31); g.add(w); }
    g.add(body, stripe, w1, w2, tail, cockpit);
    return { g, motion: "fly", spin: 0, colors: ["#ffffff", "#ffd84d", "#bfe6ff"], scale: 0.95, side: true };
  },
  car(M) {
    const g = new T.Group();
    const p = new T.Shape();
    p.moveTo(-1.9, 0.15); p.lineTo(-1.95, 0.55); p.quadraticCurveTo(-1.85, 0.75, -1.4, 0.8);
    p.lineTo(-0.7, 0.85); p.quadraticCurveTo(-0.3, 1.35, 0.3, 1.32); p.quadraticCurveTo(0.9, 1.3, 1.2, 0.85);
    p.lineTo(1.75, 0.72); p.quadraticCurveTo(2.05, 0.6, 2.0, 0.3); p.lineTo(1.95, 0.15); p.lineTo(-1.9, 0.15);
    const body = new T.Mesh(extrude(p, 1.3, 0.18, 6), new T.MeshPhysicalMaterial({ color: 0xff1a3a, metalness: 0.6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 }));
    const glass = new T.Mesh(new T.BoxGeometry(1.25, 0.38, 1.36), new T.MeshPhysicalMaterial({ color: 0x101826, metalness: 0.5, roughness: 0.05, clearcoat: 1 }));
    glass.position.set(0.1, 0.43, 0); glass.rotation.z = -0.05;
    g.add(body, glass);
    const wheels = [];
    for (const [x, z] of [[-1.15, 0.72], [1.2, 0.72], [-1.15, -0.72], [1.2, -0.72]]) {
      const w = new T.Group();
      const tire = new T.Mesh(new T.TorusGeometry(0.33, 0.14, 16, 32), M.black);
      const rim = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.1, 20), M.silver); rim.rotation.x = Math.PI / 2;
      for (let k = 0; k < 5; k++) { const s = new T.Mesh(new T.BoxGeometry(0.06, 0.5, 0.05), M.goldDark); s.rotation.z = (k / 5) * Math.PI; s.position.z = z > 0 ? 0.06 : -0.06; w.add(s); }
      w.add(tire, rim); w.position.set(x, -0.42, z);
      wheels.push(w); g.add(w);
    }
    for (const z of [0.4, -0.4]) {
      const l = new T.Mesh(new T.SphereGeometry(0.1, 16, 8), M.glow(0xfff6c8)); l.position.set(2.05, -0.05, z); l.scale.set(0.5, 1, 1.6); g.add(l);
      const s = glowSprite("#fff3c0", 1.2); s.position.set(2.2, -0.05, z); g.add(s);
      const r = new T.Mesh(new T.SphereGeometry(0.08, 16, 8), M.glow(0xff2040)); r.position.set(-2.02, 0.1, z); r.scale.set(0.5, 1, 2); g.add(r);
    }
    const tick = (t, dt, speed = 1) => wheels.forEach((w) => (w.rotation.z -= dt * 14 * speed));
    return { g, motion: "drive", spin: 0, colors: ["#ffd84d", "#ffffff", "#ff3b6b"], tick, scale: 0.8 };
  },
  yacht(M) {
    const g = new T.Group();
    const hull = new T.Shape();
    hull.moveTo(-2.1, 0.3); hull.lineTo(2.3, 0.3); hull.quadraticCurveTo(1.9, -0.45, 1.2, -0.55); hull.lineTo(-1.9, -0.55); hull.lineTo(-2.1, 0.3);
    const h = new T.Mesh(extrude(hull, 1.1, 0.1), M.white);
    const stripe = new T.Mesh(new T.BoxGeometry(3.8, 0.08, 1.32), M.blue); stripe.position.set(0.1, -0.05, 0);
    const c1 = new T.Mesh(new T.BoxGeometry(2.2, 0.45, 0.9), M.white); c1.position.set(-0.2, 0.55, 0);
    const w1 = new T.Mesh(new T.BoxGeometry(2.0, 0.2, 0.92), new T.MeshPhysicalMaterial({ color: 0x0b1a33, metalness: 0.6, roughness: 0.05, clearcoat: 1 })); w1.position.set(-0.15, 0.58, 0);
    const c2 = new T.Mesh(new T.BoxGeometry(1.2, 0.35, 0.75), M.white); c2.position.set(-0.35, 0.95, 0);
    const w2 = new T.Mesh(new T.BoxGeometry(1.1, 0.14, 0.77), w1.material); w2.position.set(-0.3, 0.97, 0);
    const mast = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.8, 8), M.gold); mast.position.set(-0.5, 1.5, 0);
    g.add(h, stripe, c1, w1, c2, w2, mast);
    // water
    const wg = new T.PlaneGeometry(14, 6, 70, 30); wg.rotateX(-Math.PI / 2);
    const water = new T.Mesh(wg, new T.MeshPhysicalMaterial({ color: 0x0b5fd0, metalness: 0, roughness: 0.3, envMapIntensity: 0.35, transparent: true, opacity: 0.95 }));
    water.position.y = -0.45;
    const base = wg.attributes.position.array.slice();
    const tick = (t) => {
      const a = wg.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) a[i + 1] = base[i + 1] + 0.12 * Math.sin(base[i] * 1.3 + t * 2.2) + 0.08 * Math.sin(base[i + 2] * 2 + t * 1.7);
      wg.attributes.position.needsUpdate = true; wg.computeVertexNormals();
      g.position.y = 0.06 * Math.sin(t * 2.2); g.rotation.z = 0.04 * Math.sin(t * 1.6);
    };
    return { g, motion: "sail", spin: 0, colors: ["#ffffff", "#bfe6ff", "#ffd84d"], tick, scale: 0.75, extra: water };
  },
  castle(M) {
    const g = new T.Group();
    const stone = new T.MeshPhysicalMaterial({ color: 0xf3e9ff, roughness: 0.45, clearcoat: 0.3 });
    const roof = new T.MeshPhysicalMaterial({ color: 0x8b4dff, metalness: 0.3, roughness: 0.25, clearcoat: 1 });
    const wall = new T.Mesh(new T.BoxGeometry(2.6, 1.1, 1.2), stone); wall.position.y = -0.4;
    const door = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.1, 24, 1, false, 0, Math.PI), M.goldDark);
    door.rotation.x = Math.PI / 2; door.rotation.z = Math.PI / 2; door.position.set(0, -0.65, 0.61);
    g.add(wall, door);
    const towers = [[-1.3, 1.7, 0.42], [1.3, 1.7, 0.42], [0, 2.4, 0.5], [-0.7, 1.9, 0.3], [0.7, 1.9, 0.3]];
    for (const [x, hgt, r] of towers) {
      const tw = new T.Mesh(new T.CylinderGeometry(r, r * 1.05, hgt, 32), stone); tw.position.set(x, -0.95 + hgt / 2, x === 0 ? -0.15 : 0);
      const cone = new T.Mesh(new T.ConeGeometry(r * 1.3, r * 2.4, 32), roof); cone.position.set(x, -0.95 + hgt + r * 1.2, tw.position.z);
      const flag = new T.Mesh(new T.BoxGeometry(0.28, 0.16, 0.02), M.gold); flag.position.set(x + 0.15, cone.position.y + r * 1.3 + 0.1, tw.position.z);
      const pole = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.4, 6), M.gold); pole.position.set(x, cone.position.y + r * 1.25, tw.position.z);
      for (let k = 0; k < 3; k++) { const w = new T.Mesh(new T.BoxGeometry(0.1, 0.18, 0.05), M.glow(0xffd46b)); w.position.set(x, -0.95 + hgt * (0.45 + k * 0.17), tw.position.z + r); g.add(w); }
      g.add(tw, cone, flag, pole);
    }
    g.add(glowSprite("#b98bff", 7));
    g.scale.setScalar(0.85);
    return { g, motion: "rise", spin: 0.35, colors: ["#8b4dff", "#ffd84d", "#ffffff", "#ff4fd8"], swing: true };
  },
  planet(M) {
    const g = new T.Group();
    const c = document.createElement("canvas"); c.width = 512; c.height = 256;
    const x = c.getContext("2d");
    const bands = ["#ff9d5c", "#ffcf8a", "#e8743b", "#ffd9a8", "#c95a2e", "#ffb26b", "#f6e0b8"];
    for (let i = 0; i < 26; i++) { x.fillStyle = bands[i % bands.length]; x.fillRect(0, i * 10, 512, 10 + Math.random() * 8); }
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const s = new T.Mesh(new T.SphereGeometry(1.1, 64, 32), new T.MeshPhysicalMaterial({ map: tex, roughness: 0.5, clearcoat: 0.4 }));
    const rc = document.createElement("canvas"); rc.width = 256; rc.height = 4;
    const rx = rc.getContext("2d"); const rg = rx.createLinearGradient(0, 0, 256, 0);
    rg.addColorStop(0, "#fff0"); rg.addColorStop(0.2, "#ffe6b3cc"); rg.addColorStop(0.5, "#ff9ff0aa"); rg.addColorStop(0.8, "#bfe6ffcc"); rg.addColorStop(1, "#fff0");
    rx.fillStyle = rg; rx.fillRect(0, 0, 256, 4);
    const ringG = new T.RingGeometry(1.45, 2.4, 128, 1);
    const uv = ringG.attributes.uv, p = ringG.attributes.position;
    for (let i = 0; i < uv.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)); uv.setXY(i, (r - 1.45) / 0.95, 0.5); }
    const ring = new T.Mesh(ringG, new T.MeshBasicMaterial({ map: new T.CanvasTexture(rc), transparent: true, side: T.DoubleSide, depthWrite: false }));
    ring.rotation.x = Math.PI / 2 - 0.35;
    const moon = new T.Mesh(new T.SphereGeometry(0.2, 32, 16), M.pearl);
    g.add(s, ring, moon, glowSprite("#ff9d5c", 5.5));
    g.rotation.z = 0.25;
    const tick = (t) => { s.rotation.y = t * 0.6; moon.position.set(Math.cos(t * 1.4) * 2.8, Math.sin(t * 1.4) * 0.6, Math.sin(t * 1.4) * 1.2); };
    return { g, motion: "orbit", spin: 0, colors: ["#ffcf8a", "#ff9ff0", "#bfe6ff", "#ffffff"], tick };
  },
  galaxy() {
    const g = new T.Group();
    const n = 9000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const inside = new T.Color(0xffd6a0), outside = new T.Color(0x5b3dff), mid = new T.Color(0xff4fd8);
    for (let i = 0; i < n; i++) {
      const r = Math.pow(Math.random(), 1.6) * 3.2, arm = (i % 4) * (Math.PI / 2), sp = r * 1.7;
      const rnd = () => Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * 0.35 * (1 + r * 0.3);
      pos[i * 3] = Math.cos(arm + sp) * r + rnd(); pos[i * 3 + 1] = rnd() * 0.5; pos[i * 3 + 2] = Math.sin(arm + sp) * r + rnd();
      const c = inside.clone().lerp(r < 1.2 ? mid : outside, Math.min(1, r / 3.2));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("color", new T.BufferAttribute(col, 3));
    const pts = new T.Points(geo, new T.PointsMaterial({ size: 0.06, vertexColors: true, blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
    g.add(pts, glowSprite("#ffd6a0", 2.6), glowSprite("#8b4dff", 7));
    g.rotation.x = 0.9;
    const tick = (t) => (pts.rotation.y = t * 0.5);
    return { g, motion: "orbit", spin: 0, colors: ["#ffd6a0", "#8b4dff", "#ff4fd8"], tick, scale: 1.35 };
  },
  money(M) {
    const g = new T.Group();
    const chest = new T.Mesh(new T.BoxGeometry(2, 1, 1.2), new T.MeshPhysicalMaterial({ color: 0x8a4a1c, roughness: 0.55, clearcoat: 0.4 }));
    chest.position.y = -0.6;
    const bandM = M.gold;
    for (const x of [-0.75, 0.75]) { const b = new T.Mesh(new T.BoxGeometry(0.16, 1.04, 1.24), bandM); b.position.set(x, -0.6, 0); g.add(b); }
    const lid = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 2, 32, 1, false, 0, Math.PI), chest.material);
    lid.rotation.z = Math.PI / 2; lid.position.set(0, -0.1, -0.6); lid.rotation.x = -1.1;
    const lock = new T.Mesh(new T.BoxGeometry(0.3, 0.35, 0.1), M.gold); lock.position.set(0, -0.3, 0.62);
    const pile = new T.Mesh(new T.SphereGeometry(0.95, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.gold); pile.scale.set(1, 0.45, 0.6); pile.position.y = -0.1;
    g.add(chest, lid, lock, pile, glowSprite("#ffd84d", 6));
    // flying coins
    const coinG = new T.CylinderGeometry(0.22, 0.22, 0.05, 32);
    const coins = new T.InstancedMesh(coinG, M.gold, 60);
    const st = Array.from({ length: 60 }, () => ({ a: Math.random() * 6.28, v: 2 + Math.random() * 3, s: Math.random() * 3, r: Math.random() * 6 }));
    const o = new T.Object3D();
    g.add(coins);
    const tick = (t) => {
      st.forEach((c, i) => {
        const k = ((t * 0.8 + c.s) % 2.2);
        o.position.set(Math.cos(c.a) * k * 1.3, -0.1 + c.v * k - 2.6 * k * k, Math.sin(c.a) * k * 0.8);
        o.rotation.set(t * 4 + c.r, t * 3 + c.r, 0);
        o.updateMatrix(); coins.setMatrixAt(i, o.matrix);
      });
      coins.instanceMatrix.needsUpdate = true;
    };
    return { g, motion: "rise", spin: 0.3, colors: ["#ffd84d", "#fff3b0"], tick, swing: true };
  },
  globe(M) {
    const g = new T.Group();
    const glass = new T.Mesh(new T.SphereGeometry(1.1, 64, 32), M.glass);
    const base = new T.Mesh(new T.CylinderGeometry(0.85, 1.05, 0.55, 48), new T.MeshPhysicalMaterial({ color: 0x5a2a16, roughness: 0.4, clearcoat: 0.8 }));
    base.position.y = -1.15;
    const trim = new T.Mesh(new T.TorusGeometry(0.88, 0.05, 12, 64), M.gold); trim.rotation.x = Math.PI / 2; trim.position.y = -0.88;
    const tree = new T.Mesh(new T.ConeGeometry(0.42, 1.0, 32), M.green); tree.position.y = -0.3;
    const top = new T.Mesh(extrude(starShape(0.16, 0.07), 0.04, 0.02), M.gold); top.position.y = 0.28;
    const ground = new T.Mesh(new T.SphereGeometry(0.95, 32, 16, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38), M.white);
    g.add(glass, base, trim, tree, top, ground);
    const n = 300, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const r = Math.random() * 0.95, a = Math.random() * 6.28; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 1.8 - 0.8; pos[i * 3 + 2] = Math.sin(a) * r * 0.8; }
    const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(pos, 3));
    const snow = new T.Points(sg, new T.PointsMaterial({ size: 0.05, color: 0xffffff }));
    g.add(snow);
    const tick = (t, dt) => {
      const a = sg.attributes.position.array;
      for (let i = 0; i < n; i++) { a[i * 3 + 1] -= dt * 0.35; if (a[i * 3 + 1] < -0.6) a[i * 3 + 1] = 0.95; a[i * 3] += Math.sin(t * 2 + i) * 0.002; }
      sg.attributes.position.needsUpdate = true;
    };
    return { g, motion: "rise", spin: 0.5, colors: ["#ffffff", "#bfe6ff"], tick, swing: true };
  },
  pearl(M) {
    const g = new T.Group();
    const shellG = new T.SphereGeometry(1.2, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
    const shellM = new T.MeshPhysicalMaterial({ color: 0xffd6e6, roughness: 0.3, clearcoat: 1, iridescence: 1, side: T.DoubleSide });
    const bottom = new T.Mesh(shellG, shellM); bottom.rotation.x = Math.PI; bottom.scale.y = 0.35; bottom.position.y = -0.1;
    const top = new T.Mesh(shellG, shellM); top.scale.y = 0.35;
    const hinge = new T.Group(); hinge.position.set(0, -0.1, -1.15); top.position.set(0, 0, 1.15); hinge.add(top);
    const pearl = new T.Mesh(new T.SphereGeometry(0.42, 48, 32), M.pearl); pearl.position.y = 0.2;
    g.add(bottom, hinge, pearl, glowSprite("#ffd6f0", 4.5));
    g.rotation.x = 0.35;
    const tick = (t) => (hinge.rotation.x = -Math.min(1.1, t * 1.2));
    return { g, motion: "rise", spin: 0.4, colors: ["#ffd6f0", "#bfe6ff", "#ffffff"], tick };
  },
  fireworks() {
    const g = new T.Group();
    const bursts = [];
    const cols = [0xff4fd8, 0xffd84d, 0x3da0ff, 0x2fe39a, 0xff8a3d];
    for (let b = 0; b < 5; b++) {
      const n = 360, dir = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z); dir[i * 3] = r * Math.cos(a); dir[i * 3 + 1] = z; dir[i * 3 + 2] = r * Math.sin(a); }
      const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
      const m = new T.PointsMaterial({ size: 0.13, color: cols[b], blending: T.AdditiveBlending, transparent: true, depthWrite: false });
      const p = new T.Points(geo, m);
      p.position.set((Math.random() - 0.5) * 3, Math.random() * 1.6 - 0.2, (Math.random() - 0.5));
      bursts.push({ p, dir, start: b * 0.45, geo, m }); g.add(p);
    }
    const tick = (t) => bursts.forEach((b) => {
      const k = Math.max(0, t - b.start), r = 1.6 * (1 - Math.exp(-k * 2.5)), drop = 0.25 * k * k;
      const a = b.geo.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) { a[i] = b.dir[i] * r; a[i + 1] = b.dir[i + 1] * r - drop; a[i + 2] = b.dir[i + 2] * r; }
      b.geo.attributes.position.needsUpdate = true;
      b.m.opacity = k <= 0 ? 0 : Math.max(0, 1 - k / 2.2);
    });
    return { g, motion: "still", spin: 0, colors: [], tick };
  },
  lion(M) {
    // a toy-style lion head: mane of golden spikes, face, ears, muzzle, eyes
    const g = new T.Group();
    const fur = new T.MeshPhysicalMaterial({ color: 0xd97a1a, roughness: 0.45, clearcoat: 0.6 });
    const mane = new T.MeshPhysicalMaterial({ color: 0x8a3510, roughness: 0.5, clearcoat: 0.5 });
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + ring * 0.17;
      const c = new T.Mesh(new T.ConeGeometry(0.32, 0.9, 16), ring ? mane : new T.MeshPhysicalMaterial({ color: 0xc8611c, roughness: 0.5, clearcoat: 0.4 }));
      const r = 1.05 + ring * 0.12;
      c.position.set(Math.cos(a) * r, Math.sin(a) * r, -0.25 - ring * 0.15);
      c.rotation.z = a - Math.PI / 2;
      g.add(c);
    }
    const head = new T.Mesh(new T.SphereGeometry(1.0, 48, 32), fur); head.scale.set(1, 0.95, 0.85);
    const muzzle = new T.Mesh(new T.SphereGeometry(0.42, 32, 16), new T.MeshPhysicalMaterial({ color: 0xffe2b0, roughness: 0.5, clearcoat: 0.4 }));
    muzzle.position.set(0, -0.3, 0.68); muzzle.scale.set(1.25, 0.85, 0.8);
    const nose = new T.Mesh(new T.SphereGeometry(0.15, 24, 16), M.black); nose.position.set(0, -0.1, 0.98); nose.scale.set(1.3, 0.8, 0.8);
    const eyeW = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, clearcoat: 1 });
    for (const x of [-0.36, 0.36]) {
      const e = new T.Mesh(new T.SphereGeometry(0.16, 24, 16), eyeW); e.position.set(x, 0.18, 0.74);
      const p = new T.Mesh(new T.SphereGeometry(0.09, 24, 16), M.black); p.position.set(x * 1.03, 0.18, 0.88);
      const ear = new T.Mesh(new T.SphereGeometry(0.25, 24, 16), fur); ear.position.set(x * 2.0, 0.72, 0.1); ear.scale.z = 0.5;
      g.add(e, p, ear);
    }
    const crown = new T.Group();
    for (let i = 0; i < 5; i++) { const s = new T.Mesh(new T.ConeGeometry(0.1, 0.35, 12), M.gold); s.position.set((i - 2) * 0.17, 1.1, 0.2); crown.add(s); }
    const band = new T.Mesh(new T.BoxGeometry(0.95, 0.15, 0.2), M.gold); band.position.set(0, 0.95, 0.2); crown.add(band);
    g.add(head, muzzle, nose, crown, glowSprite("#ffb84d", 4.5));
    return { g, motion: "roar", spin: 0, colors: ["#ffd84d", "#ff9d2e", "#ffffff"] };
  },
  unicorn(M) {
    // a glowing spiral horn on a rainbow over clouds
    const g = new T.Group();
    const pts = [];
    for (let i = 0; i <= 40; i++) { const k = i / 40; pts.push(new T.Vector2(0.38 * (1 - k) + 0.005, k * 2.2 - 1.1)); }
    const hornG = new T.LatheGeometry(pts, 64);
    const pos = hornG.attributes.position;
    for (let i = 0; i < pos.count; i++) { // the spiral groove
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
      const rr = r * (1 + 0.12 * Math.sin(a * 2 + y * 9));
      pos.setXYZ(i, Math.cos(a) * rr, y, Math.sin(a) * rr);
    }
    hornG.computeVertexNormals();
    const horn = new T.Mesh(hornG, new T.MeshPhysicalMaterial({ color: 0xfff1fb, metalness: 0.2, roughness: 0.15, iridescence: 1, iridescenceIOR: 1.6, clearcoat: 1 }));
    horn.rotation.z = -0.2; horn.position.set(0, 0.45, 0.4); horn.scale.setScalar(1.25);
    const colors = [0xff3b6b, 0xff8a3d, 0xffd84d, 0x2fe39a, 0x3da0ff, 0x8b4dff];
    const rainbow = new T.Group();
    colors.forEach((c, i) => {
      const t = new T.Mesh(new T.TorusGeometry(2.4 - i * 0.16, 0.08, 16, 96, Math.PI),
        new T.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.3, clearcoat: 1 }));
      rainbow.add(t);
    });
    rainbow.position.set(0, -1.1, -0.8);
    const cloudM = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.6, sheen: 1, sheenColor: 0xffd6f0 });
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
      const c = new T.Mesh(new T.SphereGeometry(0.35 + (k % 2) * 0.12, 24, 16), cloudM);
      c.position.set(sx * (2.05 + k * 0.28 - 0.4), -1.1 + (k % 2) * 0.18, -0.6 + k * 0.08);
      g.add(c);
    }
    g.add(rainbow, horn, glowSprite("#ffd6f0", 5));
    const tick = (t) => (horn.rotation.y = t * 2.2);
    return { g, motion: "rise", spin: 0, colors: ["#ff9ff0", "#bfe6ff", "#ffd84d", "#ffffff"], tick, swing: true };
  },
  bouquet(M) {
    const g = new T.Group();
    const petalCols = [0xff1f4b, 0xff3fb0, 0xffc21f, 0xb04dff, 0xff6a1f];
    for (let i = 0; i < 9; i++) {
      const f = new T.Group();
      const c = petalCols[i % petalCols.length];
      const mat = new T.MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 0.8, side: T.DoubleSide });
      for (let p = 0; p < 6; p++) {
        const petal = new T.Mesh(new T.SphereGeometry(0.3, 16, 12), mat);
        petal.scale.set(1, 0.45, 0.6);
        petal.position.set(Math.cos(p) * 0.18, 0, Math.sin(p) * 0.18);
        petal.rotation.y = -p; petal.rotation.z = 0.5;
        f.add(petal);
      }
      const center = new T.Mesh(new T.SphereGeometry(0.1, 16, 8), M.gold); f.add(center);
      const a = (i / 9) * Math.PI * 2, r = i ? 0.55 : 0;
      f.position.set(Math.cos(a) * r, 0.6 + (i ? 0 : 0.2), Math.sin(a) * r * 0.6);
      f.rotation.x = 0.9 + Math.random() * 0.4;
      g.add(f);
    }
    const wrap = new T.Mesh(new T.ConeGeometry(0.95, 1.8, 6, 1, true), new T.MeshPhysicalMaterial({ color: 0xff9ff0, roughness: 0.3, clearcoat: 1, side: T.DoubleSide, iridescence: 0.6 }));
    wrap.rotation.x = Math.PI; wrap.position.y = -0.35;
    const bow = new T.Mesh(new T.TorusGeometry(0.22, 0.07, 12, 32), M.gold); bow.position.set(0, -0.25, 0.55);
    g.add(wrap, bow, glowSprite("#ff9ff0", 5));
    return { g, motion: "rise", spin: 0.5, colors: ["#ff4fd8", "#ffd84d", "#ffffff"], swing: true };
  },
  music(M) {
    const g = new T.Group();
    const box = new T.Mesh(new T.BoxGeometry(1.8, 0.9, 1.2), new T.MeshPhysicalMaterial({ color: 0x6b2bd8, roughness: 0.3, clearcoat: 1 }));
    box.position.y = -0.5;
    const trim = new T.Mesh(new T.BoxGeometry(1.86, 0.1, 1.26), M.gold); trim.position.y = -0.1;
    const plate = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.08, 48), M.gold); plate.position.y = 0;
    const dancer = new T.Mesh(new T.ConeGeometry(0.25, 0.7, 32), M.pink); dancer.position.y = 0.45;
    const headD = new T.Mesh(new T.SphereGeometry(0.12, 24, 16), M.pearl); headD.position.y = 0.9;
    g.add(box, trim, plate, dancer, headD);
    const notes = [];
    const noteM = new T.MeshPhysicalMaterial({ color: 0xffd84d, metalness: 1, roughness: 0.2 });
    for (let i = 0; i < 6; i++) {
      const n = new T.Group();
      const h = new T.Mesh(new T.SphereGeometry(0.12, 16, 12), noteM); h.scale.set(1.3, 1, 0.6);
      const s = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.5, 8), noteM); s.position.set(0.13, 0.25, 0);
      n.add(h, s); notes.push(n); g.add(n);
    }
    const tick = (t) => {
      plate.rotation.y = dancer.rotation.y = t * 3;
      notes.forEach((n, i) => { const k = (t * 0.5 + i / 6) % 1; n.position.set(Math.sin(k * 6 + i) * 1.2, 0.2 + k * 2.2, Math.cos(i) * 0.3); n.scale.setScalar(Math.sin(k * Math.PI)); });
    };
    return { g, motion: "rise", spin: 0.4, colors: ["#ffd84d", "#ff9ff0"], tick, swing: true };
  },
};

/* ------------------------------------------------------------------ motion over time */
const ease = (k) => 1 - Math.pow(1 - k, 3);
const back = (k) => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

function place(o, motion, t, dur, info) {
  const k = t / dur, g = o;
  switch (motion) {
    case "fly": { // from bottom-left, a pause in the middle, out to the top-right, nose along the path
      const p = k < 0.35 ? ease(k / 0.35) : k < 0.7 ? 1 : 1 + ease((k - 0.7) / 0.3);
      const x = -6 + p * 6, y = -7 + p * 7, wob = Math.sin(t * 3) * 0.08;
      g.position.set(x * 0.8, y + wob, 0);
      if (info.side) { g.rotation.set(0.55, -0.85 + Math.sin(t) * 0.1, 0.6); }
      else g.rotation.set(0.2 * Math.sin(t * 2), t * 1.2, -0.75);
      g.scale.setScalar(info.scale);
      break;
    }
    case "drive": {
      const p = k < 0.3 ? ease(k / 0.3) : k < 0.72 ? 1 : 1 + Math.pow((k - 0.72) / 0.28, 2) * 2;
      g.position.set(7 - p * 7, -0.6, 0);
      // seen from the side and a little from the front, it turns to show off while it stands
      const turn = k < 0.3 || k > 0.72 ? 0 : Math.sin(((k - 0.3) / 0.42) * Math.PI) * 0.9;
      g.rotation.set(0.18, Math.PI - 0.35 - turn, 0);
      g.scale.setScalar(info.scale);
      info.speed = k < 0.3 || k > 0.72 ? 1.4 : 0.15;
      break;
    }
    case "sail": {
      g.position.x = 4 - ease(Math.min(1, k / 0.4)) * 4 - Math.max(0, k - 0.75) * 12;
      g.rotation.y = -0.6;
      g.scale.setScalar(info.scale);
      break;
    }
    case "orbit": {
      const s = k < 0.25 ? back(k / 0.25) : 1;
      g.scale.setScalar(Math.max(0.001, s * (info.scale || 1)));
      g.position.y = 0.1 * Math.sin(t * 1.5);
      break;
    }
    case "roar": {
      const s = k < 0.18 ? back(k / 0.18) * 1.15 : k < 0.3 ? 1.15 - (k - 0.18) * 1.2 : 1;
      g.scale.setScalar(Math.max(0.001, s));
      const shake = k > 0.12 && k < 0.32 ? 0.08 : 0;
      g.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0);
      g.rotation.y = 0.25 * Math.sin(t * 1.3);
      break;
    }
    case "still": break;
    default: { // rise: up from below with a bounce, float and turn
      const s = k < 0.28 ? back(k / 0.28) : 1;
      g.scale.setScalar(Math.max(0.001, s * (info.scale || 1)));
      g.position.y = k < 0.28 ? -3 * (1 - ease(k / 0.28)) : 0.12 * Math.sin(t * 1.8);
      if (info.swing) g.rotation.y = 0.35 * Math.sin(t * 1.4);
      else g.rotation.y = t * (info.spin || 0.6);
    }
  }
}

/* ------------------------------------------------------------------ player */
/**
 * Plays one 3D gift inside `host` (an element covering the screen). Resolves when it has finished.
 * Big gifts: 4.6 s and bigger; medium gifts: 2.8 s.
 */
export async function play3d(g, host, big) {
  await three();
  const M = mats();
  const make = BUILD[g.id];
  if (!make) throw new Error("no 3d model");
  const w = host.clientWidth, h = host.clientHeight;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.domElement.className = "g3d";
  host.appendChild(renderer.domElement);

  const scene = new T.Scene();
  const pm = new T.PMREMGenerator(renderer);
  const env = pm.fromEquirectangular(studioEnv()).texture;
  scene.environment = env;
  const cam = new T.PerspectiveCamera(34, w / h, 0.1, 100);
  // fit the width of the screen (phones are tall and narrow): about 6.4 units across for big gifts, 5 for medium
  const across = big ? 4.6 : 4.2;
  cam.position.set(0, 0.3, Math.max(8, across / (2 * Math.tan((34 * Math.PI) / 360) * Math.min(1, w / h))));
  const key = new T.DirectionalLight(0xffffff, 2.2); key.position.set(3, 5, 6);
  const rim = new T.DirectionalLight(0xff9ff0, 1.6); rim.position.set(-5, 2, -4);
  scene.add(key, rim, new T.AmbientLight(0xffffff, 0.35));

  const info = make(M);
  info.scale = (info.scale || 1) * (big ? 1 : 0.85);
  const holder = new T.Group();
  holder.position.y = big ? 0.35 : 1.6;
  holder.add(info.g);
  scene.add(holder);
  if (info.extra) holder.add(info.extra);
  const spark = info.colors.length ? sparkles(info.colors, big ? 320 : 160, big ? 3.6 : 2.6) : null;
  if (spark) holder.add(spark);

  const dur = big ? 4.6 : 2.8;
  const t0 = performance.now();
  let last = t0;
  await new Promise((done) => {
    const frame = (now) => {
      const t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      place(info.g, info.motion, t, dur, info);
      info.tick?.(t, dt, info.speed ?? 1);
      spark?.userData.tick(t);
      if (spark) spark.material.opacity = Math.min(1, t * 2) * (t > dur - 0.6 ? Math.max(0, (dur - t) / 0.6) : 1);
      renderer.domElement.style.opacity = t > dur - 0.45 ? Math.max(0, (dur - t) / 0.45) : 1;
      renderer.render(scene, cam);
      if (t < dur) requestAnimationFrame(frame); else done();
    };
    requestAnimationFrame(frame);
  });

  scene.traverse((o) => {
    o.geometry?.dispose();
    const m = o.material;
    (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { x.map?.dispose(); x.dispose(); });
  });
  env.dispose(); pm.dispose();
  renderer.dispose();
  renderer.forceContextLoss?.();
  renderer.domElement.remove();
}
