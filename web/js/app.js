// Mbook – short-video social app (vanilla JS + Supabase)
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";
import { t, LANGS, getLang, setLang } from "./i18n.js";

const configured = !SUPABASE_URL.startsWith("__");
const sb = configured ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

/* ------------------------------------------------------------------ state */
const S = {
  session: null,
  me: null,                 // my profile row
  liked: new Set(), saved: new Set(), followingIds: new Set(),
  tab: "foryou",
  viewed: new Set(),
};
const PAGE = 8;
const $ = (s, r = document) => r.querySelector(s);
const view = $("#view");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(n || 0));
const ago = (d) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return t("justNow");
  if (s < 3600) return Math.floor(s / 60) + " " + t("min");
  if (s < 86400) return Math.floor(s / 3600) + " " + t("h");
  return Math.floor(s / 86400) + " " + t("d");
};
const ICON = {
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.6 5c2.1 0 3.6 1.2 4.4 2.6.8-1.4 2.3-2.6 4.4-2.6C19 5 21 8.6 19.6 11.8 17.5 16.4 12 21 12 21z"/></svg>',
  comment: '<svg viewBox="0 0 24 24"><path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1z"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M21 3 3 10.5l7 2.5 2.5 7z"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
  note: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>',
  upload: '<svg viewBox="0 0 24 24"><path d="M12 16V4m0 0-5 5m5-5 5 5M4 20h16"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  out: '<svg viewBox="0 0 24 24"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/></svg>',
};
const verifiedBadge = '<span class="verified">' + ICON.check + "</span>";

function avatarHtml(p, cls = "avatar") {
  const url = p?.avatar_url;
  const letter = esc((p?.username || "?").slice(0, 1).toUpperCase());
  return url ? `<div class="${cls}" style="background-image:url('${esc(url)}')"></div>` : `<div class="${cls}" style="background:linear-gradient(135deg,#8b5cf6,#ec4899)">${letter}</div>`;
}
function captionHtml(c) {
  // hashtags become links; everything else is escaped
  return String(c ?? "").split(/(#[\p{L}\p{N}_]+)/gu)
    .map((part) => (/^#[\p{L}\p{N}_]+$/u.test(part) ? `<a class="tag" href="#/tag/${encodeURIComponent(part.slice(1).toLowerCase())}">${esc(part)}</a>` : esc(part)))
    .join("");
}
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (el.hidden = true), 2600);
}
function translateStatic() {
  document.querySelectorAll("[data-t]").forEach((el) => (el.textContent = t(el.dataset.t)));
  document.documentElement.lang = getLang();
}

/* ------------------------------------------------------------------ auth */
async function loadMe() {
  S.liked.clear(); S.saved.clear(); S.followingIds.clear(); S.me = null;
  if (!S.session) return;
  const uid = S.session.user.id;
  const [p, l, s, f] = await Promise.all([
    sb.from("profiles").select("*").eq("id", uid).maybeSingle(),
    sb.from("likes").select("video_id").eq("user_id", uid).limit(2000),
    sb.from("saves").select("video_id").eq("user_id", uid).limit(2000),
    sb.from("follows").select("following_id").eq("follower_id", uid).limit(2000),
  ]);
  S.me = p.data;
  (l.data || []).forEach((r) => S.liked.add(r.video_id));
  (s.data || []).forEach((r) => S.saved.add(r.video_id));
  (f.data || []).forEach((r) => S.followingIds.add(r.following_id));
  refreshBadge();
}
function requireLogin() {
  if (S.session) return true;
  openAuth();
  return false;
}
function openAuth(mode = "login") {
  if (!configured) return toast(t("notConfigured"));
  const m = $("#modal");
  m.hidden = false;
  const render = () => {
    m.innerHTML = `<div class="box">
      <button class="close" data-x>${ICON.close}</button>
      <div class="logo">Mbook</div>
      <p class="muted" style="text-align:center;margin:0">${t("needLogin")}</p>
      <div class="seg"><button data-m="login" class="${mode === "login" ? "on" : ""}">${t("login")}</button><button data-m="signup" class="${mode === "signup" ? "on" : ""}">${t("signup")}</button></div>
      <form id="authForm">
        ${mode === "signup" ? `<label class="field"><span>${t("username")}</span><input name="username" autocomplete="username" required pattern="[a-zA-Z0-9._]{3,24}" placeholder="neon.kaito"><small class="muted">${t("usernameHint")}</small></label>` : ""}
        <label class="field"><span>${t("email")}</span><input name="email" type="email" autocomplete="email" required></label>
        <label class="field"><span>${t("password")}</span><input name="password" type="password" minlength="6" autocomplete="${mode === "signup" ? "new-password" : "current-password"}" required></label>
        <div class="err" id="authErr"></div>
        <button class="btn primary block" type="submit">${t("go")}</button>
      </form>
      ${mode === "login" ? `<p style="text-align:center"><button class="muted" data-forgot>${t("forgot")}</button></p>` : ""}
    </div>`;
    m.querySelector("[data-x]").onclick = () => (m.hidden = true);
    m.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { mode = b.dataset.m; render(); }));
    const f = m.querySelector("#authForm");
    const err = m.querySelector("#authErr");
    m.querySelector("[data-forgot]")?.addEventListener("click", async () => {
      const email = f.email.value.trim();
      if (!email) return (err.textContent = t("email") + " ?");
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      err.textContent = error ? error.message : t("resetSent");
    });
    f.onsubmit = async (e) => {
      e.preventDefault();
      err.textContent = "";
      const btn = f.querySelector("button[type=submit]");
      btn.disabled = true;
      try {
        const email = f.email.value.trim(), password = f.password.value;
        if (mode === "signup") {
          const username = f.username.value.trim().toLowerCase();
          const taken = await sb.from("profiles").select("id").eq("username", username).maybeSingle();
          if (taken.data) throw new Error("@" + username + " ✗");
          const { data, error } = await sb.auth.signUp({ email, password, options: { data: { username }, emailRedirectTo: location.origin + location.pathname } });
          if (error) throw error;
          if (!data.session) { err.textContent = t("checkEmail"); mode = "login"; return; }
        } else {
          const { error } = await sb.auth.signInWithPassword({ email, password });
          if (error) throw error;
        }
        m.hidden = true;
      } catch (ex) {
        err.textContent = ex.message || String(ex);
      } finally {
        btn.disabled = false;
      }
    };
  };
  render();
}

/* ------------------------------------------------------------------ data */
const VIDEO_SELECT = "*, profiles!videos_user_id_fkey(id, username, display_name, avatar_url, verified)";
async function fetchFeed(kind, from) {
  if (kind === "following") {
    if (!S.session || S.followingIds.size === 0) return [];
    const { data } = await sb.from("videos").select(VIDEO_SELECT).in("user_id", [...S.followingIds]).order("created_at", { ascending: false }).range(from, from + PAGE - 1);
    return data || [];
  }
  // "For you": newest first, with the most loved of the last days mixed in
  const { data } = await sb.from("videos").select(VIDEO_SELECT).order("created_at", { ascending: false }).range(from, from + PAGE - 1);
  return data || [];
}

/* ------------------------------------------------------------------ feed */
let feedObserver = null;
function stopAllVideos() {
  document.querySelectorAll("video").forEach((v) => { try { v.pause(); } catch {} });
}
function slideHtml(v) {
  const p = v.profiles || {};
  const mine = S.session && p.id === S.session.user.id;
  const following = S.followingIds.has(p.id);
  return `<section class="slide" data-id="${v.id}" data-user="${p.id}">
    <video src="${esc(v.url)}" ${v.poster_url ? `poster="${esc(v.poster_url)}"` : ""} playsinline webkit-playsinline loop preload="metadata"></video>
    <div class="shade"></div>
    <div class="paused">${ICON.play}</div>
    <div class="rail">
      <button data-act="like" class="${S.liked.has(v.id) ? "on-like" : ""}">${ICON.heart}<span>${num(v.likes_count)}</span></button>
      <button data-act="comments">${ICON.comment}<span>${num(v.comments_count)}</span></button>
      <button data-act="save" class="${S.saved.has(v.id) ? "on-save" : ""}">${ICON.save}<span>${num(v.saves_count)}</span></button>
      <button data-act="share">${ICON.share}<span>${num(v.shares_count)}</span></button>
      <button data-act="profile"><span class="disc" style="${p.avatar_url ? `background-image:url('${esc(p.avatar_url)}')` : ""}"></span></button>
    </div>
    <div class="info">
      <div class="author">
        <a href="#/u/${esc(p.username)}">${avatarHtml(p)}</a>
        <a href="#/u/${esc(p.username)}" class="uname" style="text-decoration:none">@${esc(p.username)} ${p.verified ? verifiedBadge : ""}</a>
        ${mine ? "" : `<button class="follow-btn ${following ? "done" : ""}" data-act="follow">${following ? t("followingBtn") : t("follow")}</button>`}
      </div>
      ${v.caption ? `<p class="caption">${captionHtml(v.caption)}</p>` : ""}
      <div class="sound">${ICON.note}<span>${esc(v.sound || t("original") + " – " + (p.username || ""))}</span></div>
    </div>
  </section>`;
}

/**
 * A vertical swipe feed. `source` loads pages: (from) => Promise<video[]>.
 * `startId` scrolls to that video first (used when opening a video from a grid).
 */
function mountFeed(container, source, { emptyTitle, emptyText, startId, initial } = {}) {
  container.innerHTML = '<div class="feed"></div>';
  const feed = container.firstElementChild;
  const items = [];
  let loading = false, done = false;

  feedObserver?.disconnect();
  feedObserver = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      const vid = en.target.querySelector("video");
      if (!vid) return;
      if (en.isIntersecting && en.intersectionRatio > 0.6) {
        vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}); });
        en.target.querySelector(".paused").classList.remove("show");
        const id = en.target.dataset.id;
        if (!S.viewed.has(id) && sb) { S.viewed.add(id); sb.rpc("add_view", { vid: id }).then(() => {}, () => {}); }
        // near the end: load the next page
        if (items.length - items.findIndex((x) => x.id === id) <= 3) more();
      } else {
        vid.pause();
      }
    });
  }, { root: feed, threshold: [0, 0.6, 1] });

  function append(list) {
    const html = list.map(slideHtml).join("");
    feed.insertAdjacentHTML("beforeend", html);
    list.forEach((v) => {
      items.push(v);
      const el = feed.querySelector(`.slide[data-id="${v.id}"]`);
      if (el) { wireSlide(el, v); feedObserver.observe(el); }
    });
  }
  async function more() {
    if (loading || done) return;
    loading = true;
    try {
      const list = await source(items.length);
      if (!list.length) done = true;
      append(list.filter((v) => !items.some((x) => x.id === v.id)));
      if (!items.length) feed.innerHTML = `<div class="empty"><div><b>${emptyTitle || t("feedEmpty")}</b>${emptyText || t("feedEmptyTxt")}</div></div>`;
    } finally {
      loading = false;
    }
  }
  if (initial) {
    append(initial);
    done = !!initial.__all;
    if (startId) requestAnimationFrame(() => feed.querySelector(`.slide[data-id="${startId}"]`)?.scrollIntoView());
  } else {
    feed.innerHTML = '<div class="spinner"></div>';
    source(0).then((list) => {
      feed.innerHTML = "";
      if (!list.length) { feed.innerHTML = `<div class="empty"><div><b>${emptyTitle || t("feedEmpty")}</b>${emptyText || t("feedEmptyTxt")}</div></div>`; done = true; return; }
      append(list);
    });
  }
}

function wireSlide(el, v) {
  const vid = el.querySelector("video");
  let lastTap = 0;
  vid.addEventListener("click", (e) => {
    const now = Date.now();
    if (now - lastTap < 280) {
      // double tap = like
      clearTimeout(vid._single);
      heartBurst(el, e.clientX, e.clientY);
      if (!S.liked.has(v.id)) toggleLike(el, v);
    } else {
      vid._single = setTimeout(() => {
        if (vid.paused) { vid.play(); el.querySelector(".paused").classList.remove("show"); }
        else { vid.pause(); el.querySelector(".paused").classList.add("show"); }
      }, 290);
    }
    lastTap = now;
  });
  el.querySelectorAll("[data-act]").forEach((b) => {
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      const a = b.dataset.act;
      if (a === "like") toggleLike(el, v);
      if (a === "save") toggleSave(el, v);
      if (a === "comments") openComments(v, el);
      if (a === "share") share(v, el);
      if (a === "follow") toggleFollow(v.profiles?.id, b);
      if (a === "profile") location.hash = "#/u/" + (v.profiles?.username || "");
    });
  });
}
function heartBurst(el, x, y) {
  const r = el.getBoundingClientRect();
  const h = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  h.setAttribute("viewBox", "0 0 24 24");
  h.classList.add("bigheart");
  h.innerHTML = '<path d="M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.6 5c2.1 0 3.6 1.2 4.4 2.6.8-1.4 2.3-2.6 4.4-2.6C19 5 21 8.6 19.6 11.8 17.5 16.4 12 21 12 21z"/>';
  h.style.left = x - r.left + "px";
  h.style.top = y - r.top + "px";
  el.appendChild(h);
  setTimeout(() => h.remove(), 850);
}
function setCount(el, act, delta, on, cls) {
  const b = el.querySelector(`[data-act="${act}"]`);
  const s = b.querySelector("span");
  const n = Math.max(0, (parseInt(b.dataset.n ?? "NaN") || 0));
  b.classList.toggle(cls, on);
  b.dataset.n = n + delta;
  s.textContent = num(n + delta);
}
async function toggleLike(el, v) {
  if (!requireLogin()) return;
  const uid = S.session.user.id;
  const on = !S.liked.has(v.id);
  const b = el.querySelector('[data-act="like"]');
  if (b.dataset.n === undefined) b.dataset.n = v.likes_count;
  on ? S.liked.add(v.id) : S.liked.delete(v.id);
  setCount(el, "like", on ? 1 : -1, on, "on-like");
  const r = on ? await sb.from("likes").insert({ user_id: uid, video_id: v.id }) : await sb.from("likes").delete().eq("user_id", uid).eq("video_id", v.id);
  if (r.error && !String(r.error.message).includes("duplicate")) toast(r.error.message);
}
async function toggleSave(el, v) {
  if (!requireLogin()) return;
  const uid = S.session.user.id;
  const on = !S.saved.has(v.id);
  const b = el.querySelector('[data-act="save"]');
  if (b.dataset.n === undefined) b.dataset.n = v.saves_count;
  on ? S.saved.add(v.id) : S.saved.delete(v.id);
  setCount(el, "save", on ? 1 : -1, on, "on-save");
  const r = on ? await sb.from("saves").insert({ user_id: uid, video_id: v.id }) : await sb.from("saves").delete().eq("user_id", uid).eq("video_id", v.id);
  if (r.error && !String(r.error.message).includes("duplicate")) toast(r.error.message);
}
async function share(v, el) {
  const url = location.origin + location.pathname + "#/v/" + v.id;
  try {
    if (navigator.share) await navigator.share({ title: "Mbook", text: v.caption || "Mbook", url });
    else { await navigator.clipboard.writeText(url); toast(t("linkCopied")); }
    sb?.rpc("add_share", { vid: v.id }).then(() => {}, () => {});
    if (el) {
      const b = el.querySelector('[data-act="share"]');
      if (b.dataset.n === undefined) b.dataset.n = v.shares_count;
      setCount(el, "share", 1, false, "x");
    }
  } catch {}
}
async function toggleFollow(userId, btn) {
  if (!requireLogin() || !userId) return;
  const uid = S.session.user.id;
  const on = !S.followingIds.has(userId);
  on ? S.followingIds.add(userId) : S.followingIds.delete(userId);
  document.querySelectorAll(`.slide[data-user="${userId}"] .follow-btn`).forEach((b) => { b.classList.toggle("done", on); b.textContent = on ? t("followingBtn") : t("follow"); });
  if (btn && !btn.closest(".slide")) { btn.classList.toggle("done", on); btn.textContent = on ? t("followingBtn") : t("follow"); }
  const r = on ? await sb.from("follows").insert({ follower_id: uid, following_id: userId }) : await sb.from("follows").delete().eq("follower_id", uid).eq("following_id", userId);
  if (r.error && !String(r.error.message).includes("duplicate")) toast(r.error.message);
}

/* ------------------------------------------------------------------ comments */
async function openComments(v, slideEl) {
  const sh = $("#sheet");
  sh.hidden = false;
  sh.innerHTML = `<div class="box"><div class="head">${t("comments")} <button data-x>${ICON.close}</button></div><div class="list"><div class="spinner"></div></div>
    <form class="compose"><input maxlength="500" placeholder="${t("addComment")}"><button>${t("send")}</button></form></div>`;
  const close = () => { sh.hidden = true; sh.innerHTML = ""; channel?.unsubscribe(); };
  sh.onclick = (e) => { if (e.target === sh) close(); };
  sh.querySelector("[data-x]").onclick = close;
  const list = sh.querySelector(".list");
  const ownerId = v.profiles?.id || v.user_id;
  const render = (rows) => {
    if (!rows.length) { list.innerHTML = `<p class="muted" style="text-align:center;padding:30px 0">${t("noComments")}</p>`; return; }
    list.innerHTML = rows.map((c) => `<div class="cmt" data-id="${c.id}">
      <a href="#/u/${esc(c.profiles?.username)}">${avatarHtml(c.profiles)}</a>
      <div><div class="who">@${esc(c.profiles?.username)} ${c.profiles?.verified ? verifiedBadge : ""} · ${ago(c.created_at)}</div><div class="txt">${esc(c.body)}</div></div>
      ${S.session && (S.session.user.id === c.user_id || S.session.user.id === ownerId) ? `<button class="del" data-del="${c.id}">${t("delete")}</button>` : ""}
    </div>`).join("");
    list.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
      await sb.from("comments").delete().eq("id", b.dataset.del);
      load();
    }));
  };
  const load = async () => {
    const { data } = await sb.from("comments").select("*, profiles(username, avatar_url, verified)").eq("video_id", v.id).order("created_at", { ascending: false }).limit(200);
    render(data || []);
    if (slideEl) { const b = slideEl.querySelector('[data-act="comments"]'); b.dataset.n = (data || []).length; b.querySelector("span").textContent = num((data || []).length); }
  };
  load();
  const channel = sb.channel("c-" + v.id).on("postgres_changes", { event: "INSERT", schema: "public", table: "comments", filter: "video_id=eq." + v.id }, load).subscribe();
  const form = sh.querySelector(".compose");
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!requireLogin()) return;
    const input = form.querySelector("input");
    const body = input.value.trim();
    if (!body) return;
    input.value = "";
    const { error } = await sb.from("comments").insert({ video_id: v.id, user_id: S.session.user.id, body });
    if (error) toast(error.message);
    load();
  };
}

/* ------------------------------------------------------------------ pages */
function setChrome(page) {
  $("#topbar").classList.toggle("hidden", page !== "home");
  document.querySelectorAll("#bottombar .nav").forEach((b) => b.classList.toggle("on", b.dataset.go === page));
}

function pageHome() {
  setChrome("home");
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === S.tab));
  if (S.tab === "live") {
    view.innerHTML = `<div class="empty"><div><b>🔴 LIVE</b>${t("liveSoon")}</div></div>`;
    return;
  }
  if (S.tab === "following" && (!S.session || S.followingIds.size === 0)) {
    view.innerHTML = `<div class="empty"><div><b>${t("following")}</b>${t("followEmpty")}</div></div>`;
    return;
  }
  mountFeed(view, (from) => fetchFeed(S.tab, from));
}

async function pageDiscover(query = "") {
  setChrome("discover");
  view.innerHTML = `<div class="page">
    <label class="search">${ICON.search}<input id="q" placeholder="${t("search")}" value="${esc(query)}" autocomplete="off"></label>
    <div class="chips" id="tags"></div>
    <div id="results"><div class="spinner"></div></div></div>`;
  const q = $("#q");
  const results = $("#results");
  // popular hashtags from recent videos
  sb.from("videos").select("hashtags").order("created_at", { ascending: false }).limit(200).then(({ data }) => {
    const c = {};
    (data || []).forEach((r) => (r.hashtags || []).forEach((h) => (c[h] = (c[h] || 0) + 1)));
    $("#tags").innerHTML = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([h]) => `<a class="chip" href="#/tag/${esc(h)}">#${esc(h)}</a>`).join("");
  });
  const run = async () => {
    const term = q.value.trim().replace(/^[#@]/, "");
    results.innerHTML = '<div class="spinner"></div>';
    if (!term) {
      const { data } = await sb.from("videos").select(VIDEO_SELECT).order("likes_count", { ascending: false }).order("created_at", { ascending: false }).limit(30);
      results.innerHTML = `<div class="section-t">${t("trending")}</div>` + gridHtml(data || []);
      wireGrid(results, data || []);
      return;
    }
    const like = "%" + term.replace(/[%_,()*]/g, "") + "%";
    const [u, v1, v2] = await Promise.all([
      sb.from("profiles").select("*").or(`username.ilike.${like},display_name.ilike.${like}`).limit(10),
      sb.from("videos").select(VIDEO_SELECT).ilike("caption", like).order("created_at", { ascending: false }).limit(30),
      sb.from("videos").select(VIDEO_SELECT).contains("hashtags", [term.toLowerCase()]).order("created_at", { ascending: false }).limit(30),
    ]);
    const vids = [...(v2.data || []), ...(v1.data || [])].filter((v, i, a) => a.findIndex((x) => x.id === v.id) === i);
    let html = "";
    if ((u.data || []).length) html += `<div class="section-t">${t("people")}</div>` + u.data.map(userRow).join("");
    if (vids.length) html += `<div class="section-t">${t("videos")}</div>` + gridHtml(vids);
    results.innerHTML = html || `<p class="muted" style="text-align:center;padding:30px">${t("noResults")}</p>`;
    wireGrid(results, vids);
  };
  let tm;
  q.oninput = () => { clearTimeout(tm); tm = setTimeout(run, 350); };
  run();
}
function userRow(p) {
  return `<a class="user-row" href="#/u/${esc(p.username)}" style="text-decoration:none">${avatarHtml(p)}<div><div class="uname" style="font-size:16px">@${esc(p.username)} ${p.verified ? verifiedBadge : ""}</div><div class="muted">${esc(p.display_name || "")}</div></div></a>`;
}
function gridHtml(list) {
  if (!list.length) return `<p class="muted" style="text-align:center;padding:24px">${t("noVideos")}</p>`;
  return `<div class="grid">${list.map((v) => `<button class="tile" data-vid="${v.id}" style="${v.poster_url ? `background-image:url('${esc(v.poster_url)}')` : ""}">
    ${v.poster_url ? "" : `<video src="${esc(v.url)}#t=0.5" muted playsinline preload="metadata" style="width:100%;height:100%;object-fit:cover"></video>`}
    <span class="n">${ICON.play}${num(v.views_count)}</span></button>`).join("")}</div>`;
}
function wireGrid(root, list) {
  root.querySelectorAll("[data-vid]").forEach((b) => (b.onclick = () => openViewer(list, b.dataset.vid)));
}
/** Full-screen swipe viewer over a fixed list (profile grid, search, hashtag). */
function openViewer(list, startId) {
  stopAllVideos();
  const layer = document.createElement("div");
  layer.style.cssText = "position:absolute;inset:0;z-index:35;background:#000";
  layer.innerHTML = `<button class="viewer-back">${ICON.back}</button><div style="position:absolute;inset:0"></div>`;
  view.appendChild(layer);
  const all = [...list];
  all.__all = true;
  mountFeed(layer.lastElementChild, async () => [], { initial: all, startId });
  const close = () => { stopAllVideos(); layer.remove(); history.back(); };
  layer.firstElementChild.onclick = close;
  history.pushState({ viewer: true }, "");
  const onPop = () => { stopAllVideos(); layer.remove(); window.removeEventListener("popstate", onPop); };
  window.addEventListener("popstate", onPop);
}

async function pageTag(tag) {
  setChrome("discover");
  view.innerHTML = `<div class="page"><h1>#${esc(tag)}</h1><div id="res"><div class="spinner"></div></div></div>`;
  const { data } = await sb.from("videos").select(VIDEO_SELECT).contains("hashtags", [tag.toLowerCase()]).order("likes_count", { ascending: false }).limit(60);
  $("#res").innerHTML = gridHtml(data || []);
  wireGrid($("#res"), data || []);
}

async function pageVideo(id) {
  setChrome("home");
  const { data } = await sb.from("videos").select(VIDEO_SELECT).eq("id", id).maybeSingle();
  if (!data) { view.innerHTML = `<div class="empty"><div><b>404</b>${t("noResults")}</div></div>`; return; }
  const list = [data];
  list.__all = true;
  mountFeed(view, async () => [], { initial: list });
}

/* ---------- create ---------- */
function pageCreate() {
  setChrome("create");
  if (!S.session) { view.innerHTML = `<div class="empty"><div><b>${t("create")}</b><button class="btn primary" id="lg">${t("login")}</button></div></div>`; $("#lg").onclick = () => openAuth(); return; }
  view.innerHTML = `<div class="page"><h1>${t("create")}</h1>
    <input type="file" id="file" accept="video/mp4,video/webm,video/quicktime,video/*" hidden>
    <label class="drop" for="file" id="drop">${ICON.upload}<b>${t("pickVideo")}</b><span class="muted">${t("pickHint")}</span></label>
    <div id="form" hidden>
      <video class="preview" id="prev" controls playsinline></video>
      <label class="field"><span>${t("caption")}</span><textarea id="cap" maxlength="300" placeholder="Shibuya à 2h du matin… #travel #foryou"></textarea></label>
      <label class="field"><span>${t("sound")}</span><input id="snd" maxlength="80" placeholder="${t("original")}"></label>
      <div class="progress" hidden id="prog"><i></i></div>
      <div class="err" id="cerr"></div>
      <button class="btn primary block" id="pub">${t("publish")}</button>
    </div></div>`;
  let file = null, duration = 0;
  $("#file").onchange = () => {
    file = $("#file").files[0];
    if (!file) return;
    $("#cerr").textContent = "";
    if (file.size > 50 * 1024 * 1024) { $("#cerr").textContent = t("tooBig"); $("#form").hidden = false; $("#pub").disabled = true; return; }
    const url = URL.createObjectURL(file);
    const pv = $("#prev");
    pv.src = url;
    pv.onloadedmetadata = () => {
      duration = pv.duration;
      if (duration > 180) { $("#cerr").textContent = t("tooLong"); $("#pub").disabled = true; } else $("#pub").disabled = false;
    };
    $("#form").hidden = false;
    $("#drop").style.display = "none";
  };
  $("#pub").onclick = async () => {
    if (!file) return;
    const btn = $("#pub");
    btn.disabled = true;
    btn.textContent = t("uploading");
    $("#prog").hidden = false;
    try {
      const uid = S.session.user.id;
      const ext = (file.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
      const base = `${uid}/${Date.now()}`;
      const vPath = `${base}.${ext}`;
      await uploadWithProgress("videos", vPath, file, (p) => ($("#prog i").style.width = Math.round(p * 92) + "%"));
      let poster = "";
      try {
        const blob = await capturePoster($("#prev"));
        if (blob) { await uploadWithProgress("videos", `${base}.jpg`, blob, () => {}); poster = publicUrl("videos", `${base}.jpg`); }
      } catch {}
      $("#prog i").style.width = "100%";
      const caption = $("#cap").value.trim();
      const hashtags = [...new Set((caption.match(/#[\p{L}\p{N}_]+/gu) || []).map((h) => h.slice(1).toLowerCase()))].slice(0, 20);
      const { error } = await sb.from("videos").insert({ user_id: uid, url: publicUrl("videos", vPath), poster_url: poster, caption, hashtags, sound: $("#snd").value.trim() });
      if (error) throw error;
      toast(t("posted"));
      location.hash = "#/u/" + (S.me?.username || "");
    } catch (ex) {
      $("#cerr").textContent = ex.message || String(ex);
      btn.disabled = false;
      btn.textContent = t("publish");
    }
  };
}
function publicUrl(bucket, path) {
  return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
/** Upload straight to Supabase Storage with a progress bar (supabase-js has none). */
function uploadWithProgress(bucket, path, blob, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`);
    xhr.setRequestHeader("Authorization", "Bearer " + S.session.access_token);
    xhr.setRequestHeader("apikey", SUPABASE_KEY);
    xhr.setRequestHeader("x-upsert", "true");
    xhr.setRequestHeader("Content-Type", blob.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(xhr.responseText || "HTTP " + xhr.status)));
    xhr.onerror = () => reject(new Error("Network error"));
    xhr.send(blob);
  });
}
/** A picture of the video at ~1 s, used as the poster in grids. */
function capturePoster(video) {
  return new Promise((resolve) => {
    const v = video;
    const grab = () => {
      try {
        const w = 360, h = Math.round((v.videoHeight / v.videoWidth) * 360) || 640;
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(v, 0, 0, w, h);
        c.toBlob((b) => resolve(b), "image/jpeg", 0.8);
      } catch { resolve(null); }
    };
    const target = Math.min(1, (v.duration || 2) / 2);
    if (Math.abs(v.currentTime - target) < 0.05) return grab();
    v.addEventListener("seeked", grab, { once: true });
    v.currentTime = target;
    setTimeout(() => resolve(null), 4000);
  });
}

/* ---------- inbox ---------- */
async function refreshBadge() {
  const b = $("#inboxBadge");
  if (!S.session) { b.hidden = true; return; }
  const { count } = await sb.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", S.session.user.id).eq("read", false);
  b.hidden = !count;
  b.textContent = count > 99 ? "99+" : String(count || 0);
}
async function pageInbox() {
  setChrome("inbox");
  if (!S.session) { view.innerHTML = `<div class="empty"><div><b>${t("notifications")}</b><button class="btn primary" id="lg">${t("login")}</button></div></div>`; $("#lg").onclick = () => openAuth(); return; }
  view.innerHTML = `<div class="page"><h1>${t("notifications")}</h1><div id="nl"><div class="spinner"></div></div></div>`;
  const { data } = await sb.from("notifications")
    .select("*, actor:profiles!notifications_actor_id_fkey(username, avatar_url, verified), video:videos(id, poster_url, url)")
    .eq("user_id", S.session.user.id).order("created_at", { ascending: false }).limit(100);
  const rows = data || [];
  $("#nl").innerHTML = rows.length ? rows.map((n) => `<div class="notif ${n.read ? "" : "unread"}">
      <a href="#/u/${esc(n.actor?.username)}">${avatarHtml(n.actor)}</a>
      <div class="t"><b>@${esc(n.actor?.username)}</b> ${n.type === "like" ? t("likedYour") : n.type === "comment" ? t("commented") : t("followedYou")}<small>${ago(n.created_at)}</small></div>
      ${n.video ? `<a class="thumb" href="#/v/${n.video.id}" style="${n.video.poster_url ? `background-image:url('${esc(n.video.poster_url)}')` : ""}"></a>` : ""}
    </div>`).join("") : `<p class="muted" style="text-align:center;padding:30px">${t("noNotif")}</p>`;
  if (rows.some((n) => !n.read)) {
    await sb.from("notifications").update({ read: true }).eq("user_id", S.session.user.id).eq("read", false);
    refreshBadge();
  }
}

/* ---------- profile ---------- */
async function pageProfile(username) {
  setChrome("profile");
  if (!username) {
    if (!S.session) { view.innerHTML = `<div class="empty"><div><b>Mbook</b><button class="btn primary" id="lg">${t("login")}</button></div></div>`; $("#lg").onclick = () => openAuth(); return; }
    if (!S.me) await loadMe();
    username = S.me?.username;
  }
  view.innerHTML = '<div class="page"><div class="spinner"></div></div>';
  const { data: p } = await sb.from("profiles").select("*").eq("username", username).maybeSingle();
  if (!p) { view.innerHTML = `<div class="empty"><div><b>@${esc(username)}</b>${t("noResults")}</div></div>`; return; }
  const mine = S.session && p.id === S.session.user.id;
  const [{ data: st }, { data: vids }] = await Promise.all([
    sb.rpc("profile_stats", { uid: p.id }),
    sb.from("videos").select(VIDEO_SELECT).eq("user_id", p.id).order("created_at", { ascending: false }).limit(90),
  ]);
  const s = (st && st[0]) || { followers: 0, following: 0, likes: 0 };
  const following = S.followingIds.has(p.id);
  view.innerHTML = `<div class="page"><div class="prof">
      ${avatarHtml(p)}
      <div class="name">@${esc(p.username)} ${p.verified ? verifiedBadge : ""}</div>
      ${p.display_name && p.display_name !== p.username ? `<div class="muted">${esc(p.display_name)}</div>` : ""}
      <div class="stats"><div><b>${num(s.following)}</b><span>${t("followingCount")}</span></div><div><b>${num(s.followers)}</b><span>${t("followers")}</span></div><div><b>${num(s.likes)}</b><span>${t("likes")}</span></div></div>
      ${mine ? `<button class="btn" id="edit">${t("editProfile")}</button>` : `<button class="follow-btn ${following ? "done" : ""}" id="fol" style="padding:12px 34px;font-size:16px">${following ? t("followingBtn") : t("follow")}</button>`}
      ${p.bio ? `<div class="bio">${esc(p.bio)}</div>` : ""}
    </div>
    <div class="ptabs"><button class="on" data-pt="v">${t("myVideos")}</button>${mine ? `<button data-pt="s">${t("saved")}</button>` : ""}</div>
    <div id="pg"></div></div>`;
  const pg = $("#pg");
  const showVideos = () => { pg.innerHTML = gridHtml(vids || []); wireGrid(pg, vids || []); };
  showVideos();
  view.querySelectorAll("[data-pt]").forEach((b) => (b.onclick = async () => {
    view.querySelectorAll("[data-pt]").forEach((x) => x.classList.toggle("on", x === b));
    if (b.dataset.pt === "v") return showVideos();
    pg.innerHTML = '<div class="spinner"></div>';
    const { data } = await sb.from("saves").select("video:videos(" + VIDEO_SELECT + ")").eq("user_id", S.session.user.id).order("created_at", { ascending: false }).limit(90);
    const list = (data || []).map((r) => r.video).filter(Boolean);
    pg.innerHTML = gridHtml(list);
    wireGrid(pg, list);
  }));
  $("#fol")?.addEventListener("click", (e) => toggleFollow(p.id, e.currentTarget));
  $("#edit")?.addEventListener("click", () => openEditProfile(p));
}
function openEditProfile(p) {
  const m = $("#modal");
  m.hidden = false;
  m.innerHTML = `<div class="box"><button class="close" data-x>${ICON.close}</button><h2 style="margin-top:0">${t("editProfile")}</h2>
    <div style="text-align:center;margin-bottom:14px"><div class="avatar" id="av" style="width:88px;height:88px;margin:0 auto;background:${p.avatar_url ? `url('${esc(p.avatar_url)}') center/cover` : "linear-gradient(135deg,#8b5cf6,#ec4899)"}"></div>
      <input type="file" id="avf" accept="image/*" hidden><button class="muted" id="avb" style="margin-top:8px">${t("photo")}</button></div>
    <label class="field"><span>${t("username")}</span><input id="eu" value="${esc(p.username)}" pattern="[a-z0-9._]{3,24}"></label>
    <label class="field"><span>${t("displayName")}</span><input id="en" maxlength="40" value="${esc(p.display_name || "")}"></label>
    <label class="field"><span>${t("bio")}</span><textarea id="eb" maxlength="160">${esc(p.bio || "")}</textarea></label>
    <div class="err" id="eerr"></div>
    <button class="btn primary block" id="esave">${t("saveChanges")}</button></div>`;
  m.querySelector("[data-x]").onclick = () => (m.hidden = true);
  let avatarBlob = null;
  $("#avb").onclick = () => $("#avf").click();
  $("#avf").onchange = async () => {
    const f = $("#avf").files[0];
    if (!f) return;
    avatarBlob = await squareJpeg(f, 400);
    $("#av").style.backgroundImage = `url('${URL.createObjectURL(avatarBlob)}')`;
  };
  $("#esave").onclick = async () => {
    const btn = $("#esave");
    btn.disabled = true;
    try {
      const upd = { username: $("#eu").value.trim().toLowerCase(), display_name: $("#en").value.trim(), bio: $("#eb").value.trim() };
      if (avatarBlob) {
        const path = `${p.id}/avatar-${Date.now()}.jpg`;
        await uploadWithProgress("avatars", path, avatarBlob, () => {});
        upd.avatar_url = publicUrl("avatars", path);
      }
      const { error } = await sb.from("profiles").update(upd).eq("id", p.id);
      if (error) throw error;
      m.hidden = true;
      await loadMe();
      location.hash = "#/u/" + upd.username;
      route();
    } catch (ex) {
      $("#eerr").textContent = ex.message || String(ex);
      btn.disabled = false;
    }
  };
}
function squareJpeg(file, size) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const c = document.createElement("canvas");
      c.width = c.height = size;
      c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("image"))), "image/jpeg", 0.85);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/* ---------- side menu ---------- */
function openDrawer() {
  const d = $("#drawer");
  d.hidden = false;
  d.innerHTML = `<div class="box">
    <div class="logo" style="text-align:left;margin-bottom:12px">Mbook</div>
    ${S.me ? `<a class="item" href="#/u/${esc(S.me.username)}" style="text-decoration:none">${avatarHtml(S.me)}<span>@${esc(S.me.username)}</span></a>` : `<button class="item" id="dl">${ICON.out}${t("login")}</button>`}
    <div class="section-t">${t("language")}</div>
    ${Object.entries(LANGS).map(([k, n]) => `<button class="item" data-lang="${k}">${k === getLang() ? "● " : "○ "}${n}</button>`).join("")}
    <div class="section-t">${t("about")}</div>
    <p class="muted" style="margin:0 10px">${t("aboutTxt")}</p>
    <div style="flex:1"></div>
    ${S.session ? `<button class="item" id="lo" style="color:#ff7a8a">${ICON.out}${t("logout")}</button>` : ""}
  </div>`;
  d.onclick = (e) => { if (e.target === d) d.hidden = true; };
  d.querySelectorAll("[data-lang]").forEach((b) => (b.onclick = () => { setLang(b.dataset.lang); translateStatic(); d.hidden = true; route(); }));
  $("#dl")?.addEventListener("click", () => { d.hidden = true; openAuth(); });
  $("#lo")?.addEventListener("click", async () => { d.hidden = true; await sb.auth.signOut(); location.hash = "#/"; });
}

/* ------------------------------------------------------------------ router */
function route() {
  stopAllVideos();
  $("#sheet").hidden = true;
  if (!configured) { setChrome("home"); view.innerHTML = `<div class="empty"><div><b>Mbook</b>${t("notConfigured")}</div></div>`; return; }
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
  const [a, b] = h.split("/");
  if (a === "discover") return pageDiscover();
  if (a === "create") return pageCreate();
  if (a === "inbox") return pageInbox();
  if (a === "profile") return pageProfile();
  if (a === "u" && b) return pageProfile(b);
  if (a === "tag" && b) return pageTag(b);
  if (a === "v" && b) return pageVideo(b);
  return pageHome();
}
window.addEventListener("hashchange", route);
document.querySelectorAll("#bottombar .nav").forEach((b) => (b.onclick = () => {
  const go = b.dataset.go;
  const target = go === "home" ? "#/" : "#/" + go;
  if (location.hash === target || (go === "home" && (location.hash === "" || location.hash === "#/"))) route(); else location.hash = target;
}));
document.querySelectorAll(".tab").forEach((b) => (b.onclick = () => { S.tab = b.dataset.tab; pageHome(); }));
$("#searchBtn").onclick = () => (location.hash = "#/discover");
$("#menuBtn").onclick = openDrawer;
document.addEventListener("visibilitychange", () => { if (document.hidden) stopAllVideos(); });

/* ------------------------------------------------------------------ start */
translateStatic();
if (configured) {
  const { data } = await sb.auth.getSession();
  S.session = data.session;
  await loadMe();
  sb.auth.onAuthStateChange(async (ev, session) => {
    const changed = (session?.user?.id || null) !== (S.session?.user?.id || null);
    S.session = session;
    if (changed) { await loadMe(); route(); }
  });
  setInterval(refreshBadge, 60_000);
}
route();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
