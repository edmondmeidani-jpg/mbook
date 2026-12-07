// Mbook – LIVE: camera streamed peer-to-peer (WebRTC), signalling + chat + gifts over Supabase Realtime
import { GIFTS_ON, sb, S, t, $, $$, view, esc, num, ICON, verifiedBadge, avatarHtml, toast, loginWall, errText, uid, giftBurst, giftById, loadGifts } from "./core.js";
import { giftFx, preload3d } from "./gifts.js";
import { openGiftSheet } from "./social.js";

const ICE = { iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }, { urls: "stun:stun.cloudflare.com:3478" }] };
const HOST_SEL = "*, host:profiles!lives_host_id_fkey(id, username, display_name, avatar_url, verified)";
let room = null; // the live that is open now (host or viewer)

export function stopLive() {
  if (!room) return;
  const r = room;
  room = null;
  r.stop();
}

/* ---------- list ---------- */
export async function pageLives() {
  let tab = sessionStorage.getItem("mbook.ltab") || "top";
  view().innerHTML = `<div class="page"><div class="ptitle">LIVE<a class="r hbtn" href="#/golive" title="${t("goLive")}">${ICON.plus}</a></div>
    <div class="ltabs">${[["top", t("lTop")], ["following", t("following")], ["new", t("lNew")]].map(([k, l]) => `<button data-lt="${k}" class="${k === tab ? "on" : ""}">${l}</button>`).join("")}</div>
    <div id="ll"><div class="spinner"></div></div></div>`;
  const since = new Date(Date.now() - 75_000).toISOString();
  const { data, error } = await sb.from("lives").select(HOST_SEL).is("ended_at", null).gt("heartbeat", since).order("started_at", { ascending: false }).limit(50);
  const ll = $("#ll");
  if (!ll) return;
  if (error) { ll.innerHTML = `<p class="muted" style="text-align:center;padding:30px">${esc(errText(error))}</p>`; return; }
  const draw = () => {
  let list = data || [];
  if (tab === "following") list = list.filter((l) => S.followingIds.has(l.host?.id));
  if (tab === "top") list = [...list].sort((a, b) => (b.viewers || 0) - (a.viewers || 0));
  ll.innerHTML = list.length ? `<div class="lgrid">${list.map((l) => `<a class="lcard" href="#/live/${l.id}"><span class="lbadge">● LIVE</span>${avatarHtml(l.host)}
      <b>${esc(l.title || "LIVE")}</b><small>@${esc(l.host?.username)}</small></a>`).join("")}</div>`
    : `<div style="text-align:center;padding:40px 10px"><div style="font-size:60px">📡</div><p class="muted">${t("noLives")}</p><a class="btn primary" href="#/golive">${ICON.live}${t("goLive")}</a></div>`;
  };
  draw();
  $$("[data-lt]").forEach((b) => (b.onclick = () => { tab = b.dataset.lt; sessionStorage.setItem("mbook.ltab", tab); $$("[data-lt]").forEach((x) => x.classList.toggle("on", x === b)); draw(); }));
}

/* ---------- shared room screen ---------- */
function roomHtml(host, isHost) {
  return `<div class="liveview">
    <video id="lv" autoplay playsinline ${isHost ? 'muted class="mirror"' : ""}></video>
    <div class="wait" id="lw">${isHost ? "" : `<div><div class="spinner"></div>${t("waitingHost")}</div>`}</div>
    <div class="lhead"><div class="host">${avatarHtml(host)}<b>${esc(host.display_name || host.username)}</b>${host.verified ? verifiedBadge : ""}<span class="lbadge">LIVE</span></div>
      <div class="viewers">${ICON.eye}<span id="lvn">0</span></div><button class="lx" id="lx">${ICON.close}</button></div>
    <div class="lchat" id="lc"></div><div class="hearts" id="lh"></div>
    <form class="lbar" id="lf"><input id="li" maxlength="200" placeholder="${t("sayHi")}" autocomplete="off">
      ${isHost ? `<button type="button" id="lflip">${ICON.flip}</button>` : `${GIFTS_ON ? `<button type="button" id="lgift">🎁</button>` : ""}<button type="button" id="lheart">❤️</button>`}</form>
  </div>`;
}
function chatLine(html, cls = "") {
  const lc = $("#lc");
  if (!lc) return;
  lc.insertAdjacentHTML("beforeend", `<div class="${cls}">${html}</div>`);
  while (lc.children.length > 60) lc.firstElementChild.remove();
  lc.scrollTop = lc.scrollHeight;
}
function floatHeart() {
  const lh = $("#lh");
  if (!lh) return;
  const s = document.createElement("span");
  s.textContent = ["❤️", "💖", "💜", "💗", "🩷"][Math.floor(Math.random() * 5)];
  s.style.setProperty("--dx", (Math.random() * 60 - 30) + "px");
  lh.appendChild(s);
  setTimeout(() => s.remove(), 2000);
}
function myName() { return S.me?.username || "guest"; }

/** wiring common to host and viewer: chat, hearts, gifts, viewer count */
function commonRoom(ch, host, isHost) {
  const send = (payload) => ch.send({ type: "broadcast", event: "sig", payload });
  loadGifts().catch(() => {}); // the catalogue, to show the right effect for gifts others send
  preload3d();
  $("#lf").onsubmit = (e) => {
    e.preventDefault();
    const text = $("#li").value.trim();
    if (!text) return;
    if (!S.session) return toast(t("needLogin"));
    $("#li").value = "";
    send({ t: "chat", u: myName(), text });
    chatLine(`<b>${esc(myName())}</b>${esc(text)}`);
  };
  $("#lheart")?.addEventListener("click", () => { floatHeart(); send({ t: "heart" }); });
  $("#lgift")?.addEventListener("click", () => openGiftSheet(host, null, (g) => {
    // everyone in the live sees the same effect (banner with combo / pop / full-screen scene)
    send({ t: "gift", u: myName(), a: S.me?.avatar_url || "", id: g.id, e: g.emoji, n: g.name });
    chatLine(`<b>${esc(myName())}</b>🎁 ${esc(g.name)} ${g.emoji}`, "g");
  }));
  ch.on("presence", { event: "sync" }, () => {
    const st = ch.presenceState();
    const n = Object.values(st).filter((v) => !v[0]?.host).length;
    const el = $("#lvn");
    if (el) el.textContent = num(n);
  });
  return (p) => {
    if (p.t === "chat") chatLine(`<b>${esc(p.u)}</b>${esc(p.text)}`);
    if (p.t === "heart") floatHeart();
    if (p.t === "gift") {
      chatLine(`<b>${esc(p.u)}</b>🎁 ${esc(p.n)} ${esc(p.e)}`, "g");
      const g = giftById(p.id);
      const av = /^https:\/\//.test(p.a || "") ? p.a : "";
      if (g) giftFx(g, { name: p.u, avatar: av, verb: t("sentV") });
      else giftBurst(p.e, "@" + p.u);
    }
  };
}

/* ---------- host ---------- */
export async function pageGoLive() {
  if (!S.session) return loginWall(t("goLive"));
  view().innerHTML = `<div class="page"><h1>${ICON.live} ${t("goLive")}</h1>
    <video id="pv" autoplay playsinline muted class="preview" style="transform:scaleX(-1);aspect-ratio:3/4;object-fit:cover"></video>
    <label class="field"><span>${t("liveTitle")}</span><input id="lt" maxlength="100" placeholder="Good vibes only ✨"></label>
    <div class="err" id="le"></div>
    <button class="btn primary block" id="ls">${t("startLive")}</button></div>`;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 1280 } }, audio: true });
  } catch {
    $("#le").textContent = t("camError");
    $("#ls").disabled = true;
    return;
  }
  $("#pv").srcObject = stream;
  room = { stop: () => stream.getTracks().forEach((x) => x.stop()) };
  $("#ls").onclick = async () => {
    $("#ls").disabled = true;
    const { data: live, error } = await sb.from("lives").insert({ host_id: uid(), title: $("#lt").value.trim() }).select(HOST_SEL).single();
    if (error) { $("#le").textContent = errText(error); $("#ls").disabled = false; return; }
    hostRoom(live, stream);
  };
}

function hostRoom(live, stream) {
  const host = live.host || S.me;
  view().innerHTML = roomHtml(host, true);
  const video = $("#lv");
  video.srcObject = stream;
  const key = "host-" + uid();
  const peers = new Map();
  let facing = "user";
  const ch = sb.channel("live:" + live.id, { config: { broadcast: { self: false }, presence: { key } } });
  const send = (payload) => ch.send({ type: "broadcast", event: "sig", payload });
  const onCommon = commonRoom(ch, host, true);

  async function offerTo(viewer) {
    peers.get(viewer)?.close();
    const pc = new RTCPeerConnection(ICE);
    peers.set(viewer, pc);
    stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));
    pc.onicecandidate = (e) => e.candidate && send({ t: "ice", to: viewer, from: key, c: e.candidate.toJSON() });
    pc.onconnectionstatechange = () => { if (["failed", "closed"].includes(pc.connectionState)) { pc.close(); if (peers.get(viewer) === pc) peers.delete(viewer); } };
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    send({ t: "offer", to: viewer, from: key, sdp: pc.localDescription.toJSON() });
  }
  ch.on("broadcast", { event: "sig" }, async ({ payload: p }) => {
    try {
      if (p.t === "join") { await offerTo(p.from); chatLine(`<b>${esc(p.u || "")}</b>${t("joined")} 👋`); return; }
      if (p.to !== key) return onCommon(p);
      const pc = peers.get(p.from);
      if (!pc) return;
      if (p.t === "answer") await pc.setRemoteDescription(p.sdp);
      if (p.t === "ice") await pc.addIceCandidate(p.c).catch(() => {});
    } catch (e) { console.warn(e); }
  });
  ch.on("presence", { event: "leave" }, ({ key: k }) => { peers.get(k)?.close(); peers.delete(k); });
  ch.subscribe((s) => { if (s === "SUBSCRIBED") { ch.track({ host: true, u: myName() }); send({ t: "hello", from: key }); } });

  const beat = setInterval(() => sb.from("lives").update({ heartbeat: new Date().toISOString() }).eq("id", live.id).then(() => {}), 20_000);
  $("#lflip").onclick = async () => {
    try {
      facing = facing === "user" ? "environment" : "user";
      const ns = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 720 }, height: { ideal: 1280 } } });
      const nt = ns.getVideoTracks()[0];
      const old = stream.getVideoTracks()[0];
      stream.removeTrack(old); old.stop(); stream.addTrack(nt);
      peers.forEach((pc) => pc.getSenders().find((s) => s.track?.kind === "video")?.replaceTrack(nt));
      video.classList.toggle("mirror", facing === "user");
      video.srcObject = stream;
    } catch { toast(t("camError")); }
  };
  room = {
    stop: () => {
      clearInterval(beat);
      send({ t: "end" });
      sb.from("lives").update({ ended_at: new Date().toISOString() }).eq("id", live.id).then(() => {});
      peers.forEach((pc) => pc.close());
      stream.getTracks().forEach((x) => x.stop());
      setTimeout(() => ch.unsubscribe(), 300);
    },
  };
  $("#lx").onclick = () => { stopLive(); location.hash = "#/live"; };
}

/* ---------- viewer ---------- */
export async function pageLive(id) {
  view().innerHTML = '<div class="page"><div class="spinner"></div></div>';
  const { data: live, error } = await sb.from("lives").select(HOST_SEL).eq("id", id).maybeSingle();
  if (error || !live) { view().innerHTML = `<div class="empty"><div><b>LIVE</b>${esc(error ? errText(error) : t("noResults"))}</div></div>`; return; }
  if (live.ended_at) { view().innerHTML = `<div class="empty"><div><b>LIVE</b>${t("liveEnded")}<br><a class="btn primary" href="#/live">${t("liveNow")}</a></div></div>`; return; }
  const host = live.host;
  view().innerHTML = roomHtml(host, false);
  const video = $("#lv");
  const key = "v-" + Math.random().toString(36).slice(2, 10);
  let pc = null, hostKey = null, connected = false;
  const ch = sb.channel("live:" + id, { config: { broadcast: { self: false }, presence: { key } } });
  const send = (payload) => ch.send({ type: "broadcast", event: "sig", payload });
  const onCommon = commonRoom(ch, host, false);
  const join = () => { if (!connected) send({ t: "join", from: key, u: myName() }); };

  ch.on("broadcast", { event: "sig" }, async ({ payload: p }) => {
    try {
      if (p.t === "end") { ended(); return; }
      if (p.t === "hello") { connected = false; join(); return; }
      if (p.to !== key) return onCommon(p);
      if (p.t === "offer") {
        pc?.close();
        hostKey = p.from;
        pc = new RTCPeerConnection(ICE);
        pc.ontrack = (e) => {
          video.srcObject = e.streams[0];
          $("#lw").innerHTML = "";
          video.play().catch(() => { video.muted = true; video.play().catch(() => {}); toast("🔇 ⟶ 🔊"); });
        };
        pc.onicecandidate = (e) => e.candidate && send({ t: "ice", to: hostKey, from: key, c: e.candidate.toJSON() });
        pc.onconnectionstatechange = () => {
          connected = pc.connectionState === "connected";
          if (pc.connectionState === "failed") { connected = false; join(); }
        };
        await pc.setRemoteDescription(p.sdp);
        const ans = await pc.createAnswer();
        await pc.setLocalDescription(ans);
        send({ t: "answer", to: hostKey, from: key, sdp: pc.localDescription.toJSON() });
      }
      if (p.t === "ice" && pc) await pc.addIceCandidate(p.c).catch(() => {});
    } catch (e) { console.warn(e); }
  });
  ch.subscribe((s) => { if (s === "SUBSCRIBED") { ch.track({ host: false, u: myName() }); join(); } });
  const retry = setInterval(join, 5000);
  video.onclick = () => { video.muted = false; video.play().catch(() => {}); };
  function ended() {
    const w = $("#lw");
    if (w) w.innerHTML = `<div><div style="font-size:50px">📴</div><b>${t("liveEnded")}</b><br><br><a class="btn primary" href="#/live">${t("liveNow")}</a></div>`;
    if (video) video.srcObject = null;
    pc?.close();
  }
  room = { stop: () => { clearInterval(retry); pc?.close(); ch.unsubscribe(); } };
  $("#lx").onclick = () => history.length > 1 ? history.back() : (location.hash = "#/live");
}
