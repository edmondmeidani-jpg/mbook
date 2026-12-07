// Mbook – video gifts: a gift can have its own animation clip (made in 3D software or with AI), played full screen
// over the video / live, like the big gifts of the big apps. Three kinds of clip work:
//   name.webm        – video with a transparent background (VP9 alpha): shown as it is
//   name.sbs.mp4     – "side by side": colour on the left half, transparency (white = visible) on the right half;
//                      put together here with a small WebGL program, works on every phone
//   name.mp4 (other) – clip on a black background: the black is blended away (screen)
// Where the clips come from: gift_catalog.video_url (Supabase), or the list VIDEO_GIFTS below (files in gifts/video/).

export const VIDEO_GIFTS = {
  // id: "gifts/video/<file>"   – add a line per clip, e.g.  wolf: "gifts/video/wolf.sbs.mp4",
};

export const videoOf = (g) => g?.video_url || VIDEO_GIFTS[g?.id] || "";

const kindOf = (url) => (/\.webm(\?|$)/i.test(url) ? "alpha" : /\.sbs\.mp4(\?|$)/i.test(url) ? "sbs" : "screen");

/** Fetches a clip into the phone's cache so it starts at once next time. */
export async function warmVideo(url) {
  if (!url || !("caches" in window)) return;
  try {
    const c = await caches.open("mbook-giftvideo");
    if (!(await c.match(url))) await c.add(url);
  } catch { /* offline or not allowed: it streams instead */ }
}
async function source(url) {
  try {
    const c = await caches.open("mbook-giftvideo");
    const hit = await c.match(url);
    if (hit) return URL.createObjectURL(await hit.blob());
  } catch { /* no cache */ }
  return url;
}

/** Plays the clip of gift `g` inside `host`; resolves when it ends. Rejects if it cannot play (the caller falls back). */
export async function playGiftVideo(g, host, cardHtml) {
  const url = videoOf(g);
  if (!url) throw new Error("no clip");
  const kind = kindOf(url);
  const src = await source(url);
  const wrap = document.createElement("div");
  wrap.className = "gvideo " + kind;
  const v = document.createElement("video");
  v.src = src; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto"; v.crossOrigin = "anonymous";
  wrap.appendChild(v);
  let canvas = null, gl = null, stop = () => {};
  if (kind === "sbs") {
    canvas = document.createElement("canvas");
    wrap.appendChild(canvas);
    gl = canvas.getContext("webgl", { premultipliedAlpha: false, alpha: true });
    if (!gl) throw new Error("no webgl");
  }
  if (cardHtml) wrap.insertAdjacentHTML("beforeend", `<div class="card">${cardHtml}</div>`);
  host.appendChild(wrap);
  try {
    // with sound when the phone allows it, otherwise silent
    try { v.muted = false; await v.play(); } catch { v.muted = true; await v.play(); }
  } catch (e) { wrap.remove(); throw e; }
  if (gl) stop = sbsRenderer(gl, canvas, v);
  await new Promise((done) => {
    const end = () => done();
    v.onended = end; v.onerror = end;
    setTimeout(end, Math.max(4000, (v.duration || 10) * 1000 + 1500)); // never stays on screen
  });
  stop();
  wrap.classList.add("out");
  await new Promise((r) => setTimeout(r, 400));
  wrap.remove();
  if (src.startsWith("blob:")) URL.revokeObjectURL(src);
}

/** Draws a side-by-side clip: colour from the left half, transparency from the right half. */
function sbsRenderer(gl, canvas, v) {
  const vs = `attribute vec2 p; varying vec2 uv; void main(){ uv = vec2((p.x+1.)/2., 1.-(p.y+1.)/2.); gl_Position = vec4(p,0.,1.); }`;
  const fs = `precision mediump float; varying vec2 uv; uniform sampler2D t;
    void main(){ vec3 c = texture2D(t, vec2(uv.x*.5, uv.y)).rgb; float a = texture2D(t, vec2(.5+uv.x*.5, uv.y)).r; gl_FragColor = vec4(c*a, a); }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let raf = 0;
  const draw = () => {
    if (v.readyState >= 2 && v.videoWidth) {
      const w = v.videoWidth / 2, h = v.videoHeight;
      if (canvas.width !== w) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    raf = requestAnimationFrame(draw);
  };
  draw();
  return () => cancelAnimationFrame(raf);
}
