// Mbook – short-video social app (vanilla JS + Supabase)
import { LANGS, getLang, setLang } from "./i18n.js";
import {
  sb, S, hooks, configured, t, $, $$, view, esc, num, ago, ICON, verifiedBadge, coinHtml, avatarHtml, toast, requireLogin, loginWall,
  errText, publicUrl, uploadWithProgress, imageJpeg, uid, openChatWith, authSettings, inApp,
  openSheet,
  GIFTS_ON,
} from "./core.js";
import { pagePremium } from "./premium.js";
import { gImg } from "./gifts.js";
import { pageInbox, pageChat, openGiftSheet, pageGifts, pageWallet, pageSettings, pageStorage, refreshBadge, watchInbox } from "./social.js";
import { pageLives, pageLive, pageGoLive, stopLive } from "./live.js";
import { pageMarket, pageListing, pageSell } from "./market.js";
import { pageFriends } from "./friends.js";
import { pageDemo, stopDemo } from "./demo.js";

let logoN = 0;
const LOGO_SRC = `<svg class="m" viewBox="0 0 74 56" style="fill:none;stroke:none"><defs><linearGradient id="lg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3da0ff"/><stop offset=".5" stop-color="#8b4dff"/><stop offset="1" stop-color="#ff4fd8"/></linearGradient></defs>
<path d="M6 50V12c0-4 4.6-6 7.6-3.2L37 31 60.4 8.8C63.4 6 68 8 68 12v38a5 5 0 0 1-10 0V25L40.5 41.6a5 5 0 0 1-7 0L16 25v25a5 5 0 0 1-10 0z" fill="url(#lg1)"/></svg>`;
const logo = (cls = "m") => { const id = "lg" + ++logoN; return LOGO_SRC.replace('class="m"', `class="${cls}"`).replaceAll("lg1", id); };

function translateStatic() {
  $$("[data-t]").forEach((el) => (el.textContent = t(el.dataset.t)));
  document.documentElement.lang = getLang();
}

/* ------------------------------------------------------------------ auth */
async function loadMe() {
  S.liked.clear(); S.saved.clear(); S.followingIds.clear(); S.me = null;
  if (!S.session) { renderSide(); return; }
  const id = S.session.user.id;
  const [p, l, s, f] = await Promise.all([
    sb.from("profiles").select("*").eq("id", id).maybeSingle(),
    sb.from("likes").select("video_id").eq("user_id", id).limit(2000),
    sb.from("saves").select("video_id").eq("user_id", id).limit(2000),
    sb.from("follows").select("following_id").eq("follower_id", id).limit(2000),
  ]);
  S.me = p.data;
  await fillFromSocial().catch(() => {});
  (l.data || []).forEach((r) => S.liked.add(r.video_id));
  (s.data || []).forEach((r) => S.saved.add(r.video_id));
  (f.data || []).forEach((r) => S.followingIds.add(r.following_id));
  renderSide();
  refreshBadge();
}
export async function refreshMe() {
  if (!S.session) return;
  const { data } = await sb.from("profiles").select("*").eq("id", S.session.user.id).maybeSingle();
  if (data) S.me = data;
  renderSide();
}
function openAuth(mode = "signup") {
  let emailOpen = false;
  if (!configured) return toast(t("notConfigured"));
  const m = $("#modal");
  m.hidden = false;
  const render = () => {
    m.innerHTML = `<div class="box">
      <button class="close" data-x>${ICON.close}</button>
      ${logo("logo-m")}
      <div class="welcome">${t("welcomeTo")}<b>Mbook</b></div>
      <div class="social">
        <button class="sbtn" data-p="phone"><span class="si" style="background:#2fe39a">📱</span>${t("withPhone")}</button>
        <button class="sbtn" data-p="google"><span class="si" style="background:#fff"><svg viewBox="0 0 48 48" style="width:20px;height:20px;stroke:none"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg></span>${t("withGoogle")}</button>
        <button class="sbtn" data-p="facebook"><span class="si" style="background:#1877f2;color:#fff;font-weight:900;font-size:20px">f</span>${t("withFacebook")}</button>
        <button class="sbtn" data-p="x"><span class="si" style="background:#000;color:#fff;font-weight:900">𝕏</span>${t("withX")}</button>
      </div>
      <button class="sbtn" data-email ${emailOpen ? "hidden" : ""}><span class="si" style="background:linear-gradient(135deg,#3d7bff,#ff4fd8)">${ICON.mail || "✉"}</span>${t("withEmail")}</button>
      <form id="authForm" ${emailOpen ? "" : "hidden"}>
        <div class="or"><span>${mode === "signup" ? t("signup") : t("login")} · ${t("email")}</span></div>
        ${mode === "signup" ? `<label class="field"><span>${t("username")}</span><input name="username" autocomplete="username" required pattern="[a-zA-Z0-9._]{3,24}" placeholder="neon.kaito"><small class="muted">${t("usernameHint")}</small></label>` : ""}
        <label class="field"><span>${t("email")}</span><input name="email" type="email" autocomplete="email" required></label>
        <label class="field"><span>${t("password")}</span><input name="password" type="password" minlength="6" autocomplete="${mode === "signup" ? "new-password" : "current-password"}" required></label>
        <div class="err" id="authErr"></div>
        <button class="btn primary block" type="submit">${t("go")}</button>
      </form>
      ${mode === "login" && emailOpen ? `<p style="text-align:center"><button class="muted" data-forgot>${t("forgot")}</button></p>` : ""}
      <p class="authswitch">${mode === "signup" ? `${t("haveAccount")} <button data-m="login">${t("login")}</button>` : `${t("noAccount")} <button data-m="signup">${t("signup")}</button>`}</p>
      ${GIFTS_ON ? `<a class="demo-link" href="#/demo/video">🎁 ${t("demoTry")}</a>` : ""}
    </div>`;
    m.querySelector("[data-x]").onclick = () => (m.hidden = true);
    m.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { mode = b.dataset.m; emailOpen = true; render(); }));
    m.querySelector("[data-email]")?.addEventListener("click", () => { emailOpen = true; render(); });
    const on = (cfg, p) => (p === "x" ? cfg.x || cfg.twitter : cfg[p]);
    m.querySelectorAll("[data-p]").forEach((b) => (b.onclick = async () => {
      let p = b.dataset.p;
      const cfg = await authSettings();
      if (!on(cfg, p)) return toast(t("providerOff"));
      if (p === "x" && !cfg.x) p = "twitter";
      if (p === "phone") return phoneLogin(m);
      const redirectTo = inApp ? "mbook://auth" : location.origin + location.pathname;
      const { error } = await sb.auth.signInWithOAuth({ provider: p, options: { redirectTo } });
      if (error) toast(error.message);
    }));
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

function phoneLogin(m) {
  let phone = "";
  m.innerHTML = `<div class="box"><button class="close" data-x>${ICON.close}</button><h2 style="margin-top:0">📱 ${t("withPhone")}</h2>
    <form id="pf"><label class="field"><span>${t("phoneNr")}</span><input id="pn" type="tel" inputmode="tel" autocomplete="tel" placeholder="+355 69 123 4567" required></label>
      <div id="codeBox" hidden><label class="field"><span>${t("smsCode")}</span><input id="pc" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="123456"></label></div>
      <div class="err" id="pe"></div><button class="btn primary block" id="pb">${t("sendCode")}</button></form></div>`;
  m.querySelector("[data-x]").onclick = () => (m.hidden = true);
  const err = m.querySelector("#pe"), btn = m.querySelector("#pb");
  m.querySelector("#pf").onsubmit = async (e) => {
    e.preventDefault();
    err.textContent = "";
    btn.disabled = true;
    try {
      if (!phone) {
        const nr = m.querySelector("#pn").value.replace(/[^\d+]/g, "");
        if (!/^\+\d{8,15}$/.test(nr)) throw new Error(t("phoneHint"));
        const { error } = await sb.auth.signInWithOtp({ phone: nr });
        if (error) throw error;
        phone = nr;
        m.querySelector("#pn").disabled = true;
        m.querySelector("#codeBox").hidden = false;
        btn.textContent = t("go");
        m.querySelector("#pc").focus();
      } else {
        const { error } = await sb.auth.verifyOtp({ phone, token: m.querySelector("#pc").value.trim(), type: "sms" });
        if (error) throw error;
        m.hidden = true;
      }
    } catch (ex) {
      err.textContent = ex.message || String(ex);
    } finally {
      btn.disabled = false;
    }
  };
}
/** after Google / Facebook / X: take the name and photo from that account the first time */
async function fillFromSocial() {
  const meta = S.session?.user?.user_metadata || {};
  if (!S.me) return;
  const upd = {};
  const pic = meta.avatar_url || meta.picture;
  if (!S.me.avatar_url && pic) upd.avatar_url = pic;
  const name = meta.full_name || meta.name;
  if (name && (!S.me.display_name || S.me.display_name === S.me.username)) upd.display_name = String(name).slice(0, 40);
  if (/^user[0-9a-f]{8}$/.test(S.me.username)) {
    const base = String(meta.user_name || meta.preferred_username || name || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9._]/g, "").slice(0, 18);
    if (base.length >= 3) {
      const taken = await sb.from("profiles").select("id").eq("username", base).maybeSingle();
      upd.username = taken.data ? base + Math.floor(Math.random() * 900 + 100) : base;
    }
  }
  if (!Object.keys(upd).length) return;
  const { error } = await sb.from("profiles").update(upd).eq("id", S.me.id);
  if (!error) Object.assign(S.me, upd);
}

/* ------------------------------------------------------------------ data */
const PAGE = 8;
const VIDEO_SELECT = "*, profiles!videos_user_id_fkey(id, username, display_name, avatar_url, verified)";
async function fetchFeed(kind, from) {
  if (kind === "following") {
    if (!S.session || S.followingIds.size === 0) return [];
    const { data } = await sb.from("videos").select(VIDEO_SELECT).in("user_id", [...S.followingIds]).order("created_at", { ascending: false }).range(from, from + PAGE - 1);
    return data || [];
  }
  const { data } = await sb.from("videos").select(VIDEO_SELECT).order("created_at", { ascending: false }).range(from, from + PAGE - 1);
  return data || [];
}

/* ------------------------------------------------------------------ feed */
let feedObserver = null;
function stopAllVideos() {
  $$("video").forEach((v) => { if (!v.closest(".liveview")) try { v.pause(); } catch {} });
}
function slideHtml(v) {
  const p = v.profiles || {};
  const mine = S.session && p.id === S.session.user.id;
  const following = S.followingIds.has(p.id);
  // caption text on one line, its #tags on the next (as in the design)
  const cap = String(v.caption || "");
  const tagsAt = cap.search(/(\s#[\p{L}\p{N}_]+)+\s*$/u);
  const text = tagsAt > 0 ? cap.slice(0, tagsAt) : cap.startsWith("#") ? "" : cap;
  const tags = tagsAt > 0 ? cap.slice(tagsAt).trim() : cap.startsWith("#") ? cap : "";
  return `<section class="slide" data-id="${v.id}" data-user="${p.id}">
    <video src="${esc(v.url)}" ${v.poster_url ? `poster="${esc(v.poster_url)}"` : ""} playsinline webkit-playsinline loop preload="${localStorage.getItem("mbook.saver") ? "none" : "metadata"}"></video>
    <div class="shade"></div>
    <div class="paused">${ICON.play}</div>
    <div class="rail">
      <button data-act="profile" class="pfp">${avatarHtml(p)}${mine || following ? "" : `<i data-act="follow">+</i>`}</button>
      <button data-act="like" class="${S.liked.has(v.id) ? "on-like" : ""}">${ICON.heart}<span>${num(v.likes_count)}</span></button>
      <button data-act="comments">${ICON.comment}<span>${num(v.comments_count)}</span></button>
      <button data-act="share">${ICON.share}<span>${num(v.shares_count)}</span></button>
      ${mine || !GIFTS_ON ? "" : `<button data-act="gift"><span class="giftb">${gImg({ id: "giftbox", emoji: "🎁" })}</span></button>`}
    </div>
    <div class="info">
      <a href="#/u/${esc(p.username)}" class="uname">@${esc(p.username)} ${p.verified ? verifiedBadge : ""}</a>
      ${text ? `<p class="caption">${captionHtml(text)}</p>` : ""}
      ${tags ? `<p class="caption tags">${captionHtml(tags)}</p>` : ""}
      <div class="sound">${ICON.note}<span>${esc(v.sound || t("original") + " – Mbook")}</span></div>
    </div>
    <div class="disc">${avatarHtml(p)}</div>
  </section>`;
}
function captionHtml(c) {
  return String(c ?? "").split(/(#[\p{L}\p{N}_]+)/gu)
    .map((part) => (/^#[\p{L}\p{N}_]+$/u.test(part) ? `<a class="tag" href="#/tag/${encodeURIComponent(part.slice(1).toLowerCase())}">${esc(part)}</a>` : esc(part)))
    .join("");
}

/** A vertical swipe feed. `source` loads pages: (from) => Promise<video[]>. */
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
        if (localStorage.getItem("mbook.noauto")) en.target.querySelector(".paused").classList.add("show");
        else {
          vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}); });
          en.target.querySelector(".paused").classList.remove("show");
        }
        const id = en.target.dataset.id;
        if (!S.viewed.has(id) && sb) { S.viewed.add(id); sb.rpc("add_view", { vid: id }).then(() => {}, () => {}); }
        if (items.length - items.findIndex((x) => x.id === id) <= 3) more();
      } else {
        vid.pause();
      }
    });
  }, { root: feed, threshold: [0, 0.6, 1] });

  const emptyHtml = () => `<div class="empty"><div><b>${emptyTitle || t("feedEmpty")}</b>${emptyText || t("feedEmptyTxt")}</div></div>`;
  function append(list) {
    feed.insertAdjacentHTML("beforeend", list.map(slideHtml).join(""));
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
      if (!items.length) feed.innerHTML = emptyHtml();
    } finally { loading = false; }
  }
  if (initial) {
    append(initial);
    done = !!initial.__all;
    if (startId) requestAnimationFrame(() => feed.querySelector(`.slide[data-id="${startId}"]`)?.scrollIntoView());
  } else {
    feed.innerHTML = '<div class="spinner"></div>';
    source(0).then((list) => {
      feed.innerHTML = "";
      if (!list.length) { feed.innerHTML = emptyHtml(); done = true; return; }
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
      if (a === "gift") openGiftSheet(v.profiles, v.id);
      if (a === "follow") { toggleFollow(v.profiles?.id, b.tagName === "I" ? null : b); el.querySelector(".pfp i")?.remove(); }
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
function bump(el, act, base, delta, on, cls) {
  const b = el.querySelector(`[data-act="${act}"]`);
  if (b.dataset.n === undefined) b.dataset.n = base;
  const n = Math.max(0, parseInt(b.dataset.n) || 0) + delta;
  b.dataset.n = n;
  if (cls) b.classList.toggle(cls, on);
  b.querySelector("span").textContent = num(n);
}
async function toggleLike(el, v) {
  if (!requireLogin()) return;
  const me = uid();
  const on = !S.liked.has(v.id);
  on ? S.liked.add(v.id) : S.liked.delete(v.id);
  bump(el, "like", v.likes_count, on ? 1 : -1, on, "on-like");
  const r = on ? await sb.from("likes").insert({ user_id: me, video_id: v.id }) : await sb.from("likes").delete().eq("user_id", me).eq("video_id", v.id);
  if (r.error && !String(r.error.message).includes("duplicate")) toast(r.error.message);
}
async function toggleSave(el, v) {
  if (!requireLogin()) return;
  const me = uid();
  const on = !S.saved.has(v.id);
  on ? S.saved.add(v.id) : S.saved.delete(v.id);
  if (el?.querySelector('[data-act="save"]')) bump(el, "save", v.saves_count, on ? 1 : -1, on, "on-save");
  const r = on ? await sb.from("saves").insert({ user_id: me, video_id: v.id }) : await sb.from("saves").delete().eq("user_id", me).eq("video_id", v.id);
  if (r.error && !String(r.error.message).includes("duplicate")) toast(r.error.message);
}
function share(v, el) {
  const url = location.origin + location.pathname + "#/v/" + v.id;
  const saved = S.saved.has(v.id);
  const { box, close } = openSheet(t("shareT"), `<div class="sharerow">
    <button data-s="send">${ICON.share}<span>${t("shareT")}</span></button>
    <button data-s="copy">${ICON.link}<span>${t("copyLink")}</span></button>
    <button data-s="save" class="${saved ? "on" : ""}">${ICON.save}<span>${saved ? t("savedL") : t("saveL")}</span></button>
  </div>`);
  const counted = () => { sb?.rpc("add_share", { vid: v.id }).then(() => {}, () => {}); if (el) bump(el, "share", v.shares_count, 1); };
  box.querySelector('[data-s="send"]').onclick = async () => {
    close();
    try { if (navigator.share) { await navigator.share({ title: "Mbook", text: v.caption || "Mbook", url }); counted(); } else { await navigator.clipboard.writeText(url); toast(t("linkCopied")); counted(); } } catch {}
  };
  box.querySelector('[data-s="copy"]').onclick = async () => { close(); try { await navigator.clipboard.writeText(url); toast(t("linkCopied")); counted(); } catch {} };
  box.querySelector('[data-s="save"]').onclick = () => { close(); toggleSave(el, v); toast(S.saved.has(v.id) ? t("savedL") : t("unsavedL")); };
}
export async function toggleFollow(userId, btn) {
  if (!requireLogin() || !userId) return;
  const me = uid();
  const on = !S.followingIds.has(userId);
  on ? S.followingIds.add(userId) : S.followingIds.delete(userId);
  $$(`.slide[data-user="${userId}"] .follow-btn`).forEach((b) => { b.classList.toggle("done", on); b.textContent = on ? t("followingBtn") : t("follow"); });
  if (btn && !btn.closest(".slide")) { btn.classList.toggle("done", on); btn.textContent = on ? t("followingBtn") : t("follow"); }
  const r = on ? await sb.from("follows").insert({ follower_id: me, following_id: userId }) : await sb.from("follows").delete().eq("follower_id", me).eq("following_id", userId);
  if (r.error && !String(r.error.message).includes("duplicate")) toast(r.error.message);
}

/* ------------------------------------------------------------------ comments */
async function openComments(v, slideEl) {
  const sh = $("#sheet");
  sh.hidden = false;
  sh.innerHTML = `<div class="box"><div class="head">${t("comments")} <button data-x>${ICON.close}</button></div><div class="body"><div class="list"><div class="spinner"></div></div>
    <form class="compose"><input maxlength="500" placeholder="${t("addComment")}"><button class="sendb">${ICON.send}</button></form></div></div>`;
  let channel = null;
  const close = () => { sh.hidden = true; sh.innerHTML = ""; channel?.unsubscribe(); };
  sh.onclick = (e) => { if (e.target === sh) close(); };
  sh.querySelector("[data-x]").onclick = close;
  const list = sh.querySelector(".list");
  const ownerId = v.profiles?.id || v.user_id;
  const render = (rows) => {
    if (!rows.length) { list.innerHTML = `<p class="muted" style="text-align:center;padding:30px 0">${t("noComments")}</p>`; return; }
    list.innerHTML = rows.map((c) => `<div class="cmt">
      <a href="#/u/${esc(c.profiles?.username)}">${avatarHtml(c.profiles)}</a>
      <div><div class="who">@${esc(c.profiles?.username)} ${c.profiles?.verified ? verifiedBadge : ""} · ${ago(c.created_at)}</div><div class="txt">${esc(c.body)}</div></div>
      ${S.session && (uid() === c.user_id || uid() === ownerId) ? `<button class="del" data-del="${c.id}">${t("delete")}</button>` : ""}
    </div>`).join("");
    list.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => { await sb.from("comments").delete().eq("id", b.dataset.del); load(); }));
  };
  const load = async () => {
    const { data } = await sb.from("comments").select("*, profiles(username, avatar_url, verified)").eq("video_id", v.id).order("created_at", { ascending: false }).limit(200);
    render(data || []);
    if (slideEl) { const b = slideEl.querySelector('[data-act="comments"]'); b.dataset.n = (data || []).length; b.querySelector("span").textContent = num((data || []).length); }
  };
  load();
  channel = sb.channel("c-" + v.id).on("postgres_changes", { event: "INSERT", schema: "public", table: "comments", filter: "video_id=eq." + v.id }, load).subscribe();
  const form = sh.querySelector(".compose");
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!requireLogin()) return;
    const input = form.querySelector("input");
    const body = input.value.trim();
    if (!body) return;
    input.value = "";
    const { error } = await sb.from("comments").insert({ video_id: v.id, user_id: uid(), body });
    if (error) toast(error.message);
    load();
  };
}

/* ------------------------------------------------------------------ chrome */
const MENU = [
  ["home", "#/", "home"], ["discover", "#/discover", "compass"], ["create", "#/create", "plus"], ["live", "#/live", "live"], ["messages", "#/inbox", "msg"],
  ["notifications", "#/inbox/notif", "bell"], ["market", "#/market", "store"], ["wallet", "#/wallet", "wallet"], ...(GIFTS_ON ? [["gifts", "#/gifts", "gift"]] : []),
  ["friends", "#/friends", "users"], ["savedNav", "#/saved", "save"], ["profile", "#/profile", "user"], ["settings", "#/settings", "gear"],
];
let currentPath = "";
function menuHtml() {
  const cnt = { messages: S.unreadMsgs, notifications: S.unreadNotif };
  return `<a class="brand" href="#/">${logo()}<b>Mbook</b><small>${t("tagline")}</small></a>
    ${MENU.map(([k, href, ic]) => {
      const on = (href === "#/" && (currentPath === "" || currentPath === "home")) || (href !== "#/" && "#/" + currentPath === href);
      const badge = k === "live" ? `<span class="cnt live">LIVE</span>` : cnt[k] ? `<span class="cnt">${cnt[k] > 99 ? "99+" : cnt[k]}</span>` : "";
      return `<a class="mi ${on ? "on" : ""}" href="${href}">${ICON[ic]}<span>${t(k)}</span>${badge}</a>`;
    }).join("")}
    <a class="card prem-card" href="#/premium"><span class="pc-ic">${ICON.crown}</span><div><b>Mbook Premium</b><small>${t("goPremium")}</small></div></a>
    ${S.me ? `<a class="card coins-card" href="#/wallet"><span class="coin">◎</span><div><b>${(S.me.coins ?? 0).toLocaleString("en-US")}</b><small>${t("coins")}</small></div><span class="add">${ICON.plus}</span></a>` : `<button class="btn primary block" data-login style="margin-top:10px">${t("login")}</button>`}
    <div class="card side-row">
      <button data-light>${document.body.classList.contains("light") ? ICON.sun : ICON.moon}<span>${document.body.classList.contains("light") ? t("lightL") : t("darkL")}</span></button>
      <button data-lang>${ICON.globe}<span>${LANGS[getLang()]}</span></button>
    </div>`;
}
function wireMenu(root, onPick) {
  root.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => onPick?.()));
  root.querySelector("[data-login]")?.addEventListener("click", () => { onPick?.(); openAuth(); });
  root.querySelector("[data-light]").onclick = () => { setLight(!document.body.classList.contains("light")); renderSide(); onPick?.(); };
  root.querySelector("[data-lang]").onclick = () => {
    const keys = Object.keys(LANGS);
    setLang(keys[(keys.indexOf(getLang()) + 1) % keys.length]);
    translateStatic(); renderSide(); onPick?.(); route();
  };
}
export function setLight(on) {
  document.body.classList.toggle("light", on);
  localStorage.setItem("mbook.light", on ? "1" : "");
}
function renderSide() {
  const side = $("#side");
  side.innerHTML = menuHtml();
  wireMenu(side);
}
function openDrawer() {
  const d = $("#drawer");
  d.hidden = false;
  d.innerHTML = `<div class="box">${menuHtml()}</div>`;
  const close = () => (d.hidden = true);
  d.onclick = (e) => { if (e.target === d) close(); };
  wireMenu(d, close);
}
function setChrome(page) {
  $("#topbar").classList.toggle("hidden", page !== "home");
  $$("#bottombar .nav").forEach((b) => b.classList.toggle("on", b.dataset.go === page));
}
hooks.refreshChrome = () => renderSide();

/* ------------------------------------------------------------------ pages */
function pageHome() {
  setChrome("home");
  $$(".tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === S.tab));
  if (S.tab === "following" && (!S.session || S.followingIds.size === 0)) {
    view().innerHTML = `<div class="empty"><div><b>${t("following")}</b>${t("followEmpty")}</div></div>`;
    return;
  }
  mountFeed(view(), (from) => fetchFeed(S.tab, from));
}

async function pageDiscover(query = "") {
  setChrome("discover");
  view().innerHTML = `<div class="page">
    <label class="search">${ICON.search}<input id="q" placeholder="${t("search")}" value="${esc(query)}" autocomplete="off"></label>
    <div class="chips" id="tags"></div>
    <div id="results"><div class="spinner"></div></div></div>`;
  const q = $("#q");
  const results = $("#results");
  sb.from("videos").select("hashtags").order("created_at", { ascending: false }).limit(200).then(({ data }) => {
    const c = {};
    (data || []).forEach((r) => (r.hashtags || []).forEach((h) => (c[h] = (c[h] || 0) + 1)));
    const el = $("#tags");
    if (el) el.innerHTML = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([h]) => `<a class="chip" href="#/tag/${esc(h)}">#${esc(h)}</a>`).join("");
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
export function userRow(p, side = "") {
  return `<a class="lrow" href="#/u/${esc(p.username)}">${avatarHtml(p)}<div class="grow"><div class="t1">@${esc(p.username)} ${p.verified ? verifiedBadge : ""}</div><div class="t2">${esc(p.display_name || "")}</div></div>${side}</a>`;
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
function openViewer(list, startId) {
  stopAllVideos();
  const layer = document.createElement("div");
  layer.style.cssText = "position:absolute;inset:0;z-index:35;background:#000";
  layer.innerHTML = `<button class="viewer-back">${ICON.back}</button><div style="position:absolute;inset:0"></div>`;
  view().appendChild(layer);
  const all = [...list];
  all.__all = true;
  mountFeed(layer.lastElementChild, async () => [], { initial: all, startId });
  layer.firstElementChild.onclick = () => history.back();
  history.pushState({ viewer: true }, "");
  const onPop = () => { stopAllVideos(); layer.remove(); window.removeEventListener("popstate", onPop); };
  window.addEventListener("popstate", onPop);
}
async function pageTag(tag) {
  setChrome("discover");
  view().innerHTML = `<div class="page"><h1>#${esc(tag)}</h1><div id="res"><div class="spinner"></div></div></div>`;
  const { data } = await sb.from("videos").select(VIDEO_SELECT).contains("hashtags", [tag.toLowerCase()]).order("likes_count", { ascending: false }).limit(60);
  $("#res").innerHTML = gridHtml(data || []);
  wireGrid($("#res"), data || []);
}
async function pageVideo(id) {
  setChrome("home");
  const { data } = await sb.from("videos").select(VIDEO_SELECT).eq("id", id).maybeSingle();
  if (!data) { view().innerHTML = `<div class="empty"><div><b>404</b>${t("noResults")}</div></div>`; return; }
  const list = [data];
  list.__all = true;
  mountFeed(view(), async () => [], { initial: list });
}

/* ---------- create ---------- */
function pageCreate() {
  setChrome("create");
  if (!S.session) return loginWall(t("create"));
  view().innerHTML = `<div class="page"><div class="ptitle">${t("create").toUpperCase()}</div>
    <h2 style="text-align:center;margin:0 0 6px;font-size:20px">${t("whatCreate")}</h2>
    <input type="file" id="fileCam" accept="video/*" capture="environment" hidden>
    <input type="file" id="file" accept="video/mp4,video/webm,video/quicktime,video/*" hidden>
    <input type="file" id="fileVid" accept="video/*" capture="user" hidden>
    <div class="ctiles" id="tiles">
      <label class="ctile" for="fileCam"><span class="ci" style="background:linear-gradient(135deg,#2f8bff,#5b6cff)">${ICON.camera}</span>${t("camera")}</label>
      <label class="ctile" for="file"><span class="ci" style="background:linear-gradient(135deg,#8b4dff,#b44cff)">${ICON.image}</span>${t("gallery")}</label>
      <label class="ctile" for="fileVid"><span class="ci" style="background:linear-gradient(135deg,#ff3b8a,#ff4fd8)">${ICON.video}</span>${t("videoT")}</label>
      <a class="ctile" href="#/golive"><span class="ci" style="background:linear-gradient(135deg,#ff3b6b,#ff8a3d)">${ICON.live}</span>${t("goLive")}</a>
      <label class="ctile" for="file" data-kind="story"><span class="ci" style="background:linear-gradient(135deg,#00b4d8,#3d7bff)">${ICON.story}</span>${t("storyT")}</label>
      <label class="ctile" for="file" data-kind="shorts"><span class="ci" style="background:linear-gradient(135deg,#8b4dff,#3d7bff)">${ICON.shorts}</span>${t("shortsT")}</label>
    </div>
    <div id="form" hidden>
      <video class="preview" id="prev" controls playsinline></video>
      <label class="field"><span>${t("caption")}</span><textarea id="cap" maxlength="300" placeholder="Good vibes only ✨ #mbook #foryou"></textarea></label>
      <label class="field"><span>${t("sound")}</span><input id="snd" maxlength="80" placeholder="${t("original")}"></label>
      <div class="progress" hidden id="prog"><i></i></div>
      <div class="err" id="cerr"></div>
      <button class="btn primary block" id="pub">${t("publish")}</button>
    </div></div>`;
  let file = null;
  const pick = (inp) => {
    file = inp.files[0];
    if (!file) return;
    $("#cerr").textContent = "";
    $("#tiles").style.display = "none";
    $("#form").hidden = false;
    if (file.size > 50 * 1024 * 1024) { $("#cerr").textContent = t("tooBig"); $("#pub").disabled = true; return; }
    const pv = $("#prev");
    pv.src = URL.createObjectURL(file);
    pv.onloadedmetadata = () => {
      if (pv.duration > 180) { $("#cerr").textContent = t("tooLong"); $("#pub").disabled = true; } else $("#pub").disabled = false;
    };
  };
  // Story / Shorts: the same upload, tagged so they can be found together
  let kind = "";
  $$("[data-kind]").forEach((l) => l.addEventListener("click", () => (kind = l.dataset.kind)));
  $("#file").onchange = () => { pick($("#file")); if (kind && !$("#cap").value) $("#cap").value = "#" + kind + " "; };
  $("#fileCam").onchange = () => pick($("#fileCam"));
  $("#fileVid").onchange = () => pick($("#fileVid"));
  $("#pub").onclick = async () => {
    if (!file) return;
    const btn = $("#pub");
    btn.disabled = true;
    btn.textContent = t("uploading");
    $("#prog").hidden = false;
    try {
      const me = uid();
      const ext = (file.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
      const base = `${me}/${Date.now()}`;
      const vPath = `${base}.${ext}`;
      await uploadWithProgress("videos", vPath, file, (p) => ($("#prog i").style.width = Math.round(p * 92) + "%"));
      let poster = "";
      try {
        const blob = await capturePoster($("#prev"));
        if (blob) { await uploadWithProgress("videos", `${base}.jpg`, blob); poster = publicUrl("videos", `${base}.jpg`); }
      } catch {}
      $("#prog i").style.width = "100%";
      const caption = $("#cap").value.trim();
      const hashtags = [...new Set((caption.match(/#[\p{L}\p{N}_]+/gu) || []).map((h) => h.slice(1).toLowerCase()))].slice(0, 20);
      const { error } = await sb.from("videos").insert({ user_id: me, url: publicUrl("videos", vPath), poster_url: poster, caption, hashtags, sound: $("#snd").value.trim() });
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
function capturePoster(v) {
  return new Promise((resolve) => {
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

/* ---------- profile ---------- */
async function pageProfile(username, tab = "v") {
  setChrome("profile");
  if (!username) {
    if (!S.session) return loginWall("Mbook");
    if (!S.me) await loadMe();
    username = S.me?.username;
  }
  view().innerHTML = '<div class="page"><div class="spinner"></div></div>';
  const { data: p } = await sb.from("profiles").select("*").eq("username", username).maybeSingle();
  if (!p) { view().innerHTML = `<div class="empty"><div><b>@${esc(username)}</b>${t("noResults")}</div></div>`; return; }
  const mine = S.session && p.id === uid();
  const [{ data: st }, { data: vids }] = await Promise.all([
    sb.rpc("profile_stats", { uid: p.id }),
    sb.from("videos").select(VIDEO_SELECT).eq("user_id", p.id).order("created_at", { ascending: false }).limit(90),
  ]);
  const s = (st && st[0]) || { followers: 0, following: 0, likes: 0 };
  const following = S.followingIds.has(p.id);
  const site = (p.website || "").trim();
  // comments on this person's videos, for the 4th number (as in the design)
  const comments = (vids || []).reduce((n, v) => n + (v.comments_count || 0), 0);
  view().innerHTML = `<div class="page profpage">
    <div class="prof">
      <div class="pcover" style="${p.cover_url ? `background-image:url('${esc(p.cover_url)}')` : ""}"><i></i><i></i><i></i>
        <div class="pbar"><button class="hbtn glass" onclick="history.back()">${ICON.back}</button>
          ${mine ? `<a class="hbtn glass" href="#/settings" aria-label="${t("settings")}"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></a>` : `<button class="hbtn glass" id="more">${ICON.dots || "⋯"}</button>`}</div></div>
      <div class="top"><div class="ring">${avatarHtml(p)}${mine ? `<span class="plus" id="edit2">+</span>` : ""}</div>
        <div style="min-width:0"><div class="name">${esc(p.display_name || p.username)} ${p.verified ? verifiedBadge : ""}</div><div class="handle">@${esc(p.username)}</div></div></div>
      <div class="acts">
        ${mine ? `<button class="btn grow" id="edit">${t("editProfile")}</button><a class="btn sq" href="#/wallet" title="${t("wallet")}">${ICON.wallet}</a><button class="btn sq" id="shp" title="Share">${ICON.share}</button>`
               : `<button class="btn grow ${following ? "" : "primary"}" id="fol">${following ? t("followingBtn") : t("follow")}</button><button class="btn grow" id="msg">${t("message")}</button>${GIFTS_ON ? `<button class="btn sq" id="gift" title="${t("sendGift")}">${ICON.gift}</button>` : `<button class="btn sq" id="more2">${ICON.chevDown || "⌄"}</button>`}`}
      </div>
      <div class="stats"><div><b>${num(s.following)}</b><span>${t("followingCount")}</span></div><div><b>${num(s.followers)}</b><span>${t("followers")}</span></div><div><b>${num(s.likes)}</b><span>${t("likes")}</span></div><div><b>${num(comments)}</b><span>${t("commentsStat")}</span></div></div>
      ${p.bio ? `<div class="bio">${esc(p.bio)}</div>` : ""}
      ${site ? `<a class="web" href="${esc(/^https?:\/\//.test(site) ? site : "https://" + site)}" target="_blank" rel="noopener nofollow">${ICON.link}${esc(site.replace(/^https?:\/\//, ""))}</a>` : ""}
    </div>
    <div class="ptabs"><button data-pt="v" title="${t("myVideos")}">${ICON.grid}</button><button data-pt="l" title="${t("liked")}">${ICON.heart}</button>${mine ? `<button data-pt="s" title="${t("saved")}">${ICON.save}</button>` : ""}</div>
    <div id="pg"></div></div>`;
  const pg = $("#pg");
  const show = async (k) => {
    $$("[data-pt]").forEach((x) => x.classList.toggle("on", x.dataset.pt === k));
    if (k === "v") { pg.innerHTML = gridHtml(vids || []); wireGrid(pg, vids || []); return; }
    pg.innerHTML = '<div class="spinner"></div>';
    const table = k === "s" ? "saves" : "likes";
    const { data } = await sb.from(table).select("video:videos(" + VIDEO_SELECT + ")").eq("user_id", p.id).order("created_at", { ascending: false }).limit(90);
    const list = (data || []).map((r) => r.video).filter(Boolean);
    pg.innerHTML = gridHtml(list);
    wireGrid(pg, list);
  };
  $$("[data-pt]").forEach((b) => (b.onclick = () => show(b.dataset.pt)));
  show(mine && tab === "s" ? "s" : "v");
  $("#fol")?.addEventListener("click", (e) => { toggleFollow(p.id, e.currentTarget); e.currentTarget.classList.toggle("primary"); });
  $("#msg")?.addEventListener("click", () => openChatWith(p.id));
  $("#gift")?.addEventListener("click", () => openGiftSheet(p, null));
  $("#edit")?.addEventListener("click", () => openEditProfile(p));
  $("#edit2")?.addEventListener("click", () => openEditProfile(p));
  $("#more2")?.addEventListener("click", () => $("#more")?.click());
  $("#more")?.addEventListener("click", async () => {
    const url = location.origin + location.pathname + "#/u/" + p.username;
    try { if (navigator.share) await navigator.share({ title: "Mbook", url }); else { await navigator.clipboard.writeText(url); toast(t("linkCopied")); } } catch { /* closed */ }
  });
  $("#shp")?.addEventListener("click", async () => {
    const url = location.origin + location.pathname + "#/u/" + p.username;
    try { if (navigator.share) await navigator.share({ title: "Mbook", url }); else { await navigator.clipboard.writeText(url); toast(t("linkCopied")); } } catch { /* closed */ }
  });
}
function openEditProfile(p) {
  const m = $("#modal");
  m.hidden = false;
  m.innerHTML = `<div class="box"><button class="close" data-x>${ICON.close}</button><h2 style="margin-top:0">${t("editProfile")}</h2>
    <div style="text-align:center;margin-bottom:14px"><div class="avatar" id="av" style="width:88px;height:88px;margin:0 auto;background:${p.avatar_url ? `url('${esc(p.avatar_url)}') center/cover` : "linear-gradient(135deg,#5b6cff,#ff4fd8)"}"></div>
      <input type="file" id="avf" accept="image/*" hidden><button class="muted" id="avb" style="margin-top:8px">${t("photo")}</button></div>
    <label class="field"><span>${t("username")}</span><input id="eu" value="${esc(p.username)}" pattern="[a-z0-9._]{3,24}"></label>
    <label class="field"><span>${t("displayName")}</span><input id="en" maxlength="40" value="${esc(p.display_name || "")}"></label>
    <label class="field"><span>${t("bio")}</span><textarea id="eb" maxlength="160">${esc(p.bio || "")}</textarea></label>
    <label class="field"><span>${t("website")}</span><input id="ew" maxlength="100" value="${esc(p.website || "")}" placeholder="mbookapp.com"></label>
    <div class="err" id="eerr"></div>
    <button class="btn primary block" id="esave">${t("saveChanges")}</button></div>`;
  m.querySelector("[data-x]").onclick = () => (m.hidden = true);
  let avatarBlob = null;
  $("#avb").onclick = () => $("#avf").click();
  $("#avf").onchange = async () => {
    const f = $("#avf").files[0];
    if (!f) return;
    avatarBlob = await imageJpeg(f, 400);
    $("#av").style.background = `url('${URL.createObjectURL(avatarBlob)}') center/cover`;
  };
  $("#esave").onclick = async () => {
    const btn = $("#esave");
    btn.disabled = true;
    try {
      const upd = { username: $("#eu").value.trim().toLowerCase(), display_name: $("#en").value.trim(), bio: $("#eb").value.trim() };
      if (avatarBlob) {
        const path = `${p.id}/avatar-${Date.now()}.jpg`;
        await uploadWithProgress("avatars", path, avatarBlob);
        upd.avatar_url = publicUrl("avatars", path);
      }
      const { error } = await sb.from("profiles").update(upd).eq("id", p.id);
      if (error) throw error;
      const w = $("#ew").value.trim();
      if (w !== (p.website || "")) await sb.from("profiles").update({ website: w }).eq("id", p.id);
      m.hidden = true;
      await loadMe();
      location.hash = "#/u/" + upd.username;
      route();
    } catch (ex) {
      $("#eerr").textContent = errText(ex);
      btn.disabled = false;
    }
  };
}
export { openEditProfile };

/* ------------------------------------------------------------------ router */
function route() {
  stopAllVideos();
  stopLive();
  stopDemo();
  $("#sheet").hidden = true;
  $("#modal").hidden = true;
  if (!configured) { setChrome("home"); view().innerHTML = `<div class="empty"><div><b>Mbook</b>${t("notConfigured")}</div></div>`; return; }
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
  const [a, b] = h.split("/");
  currentPath = b && a === "inbox" ? "inbox/" + b : a === "u" && S.me && b === S.me.username ? "profile" : a;
  renderSide();
  if (a === "discover") return pageDiscover();
  if (a === "create") return pageCreate();
  if (a === "inbox") { setChrome("inbox"); return pageInbox(b === "notif" ? "notif" : "msgs"); }
  if (a === "chat" && b) { setChrome("inbox"); return pageChat(b); }
  if (a === "profile") return pageProfile();
  if (a === "saved") { if (!S.session) { setChrome("profile"); return loginWall(t("savedNav")); } return pageProfile(S.me?.username, "s"); }
  if (a === "u" && b) return pageProfile(b);
  if (a === "tag" && b) return pageTag(b);
  if (a === "v" && b) return pageVideo(b);
  if (a === "live") { setChrome("live"); return b ? pageLive(b) : pageLives(); }
  if (a === "golive") { setChrome("create"); return pageGoLive(); }
  if (a === "market") { setChrome("market"); return b ? pageListing(b) : pageMarket(); }
  if (a === "sell") { setChrome("create"); return pageSell(); }
  if (a === "wallet") { setChrome("wallet"); return pageWallet(); }
  if (a === "gifts" && GIFTS_ON) { setChrome("gifts"); return pageGifts(); }
  if (a === "premium") { setChrome("profile"); return pagePremium(); }
  if (a === "demo" && GIFTS_ON) { setChrome((b || "video") === "video" ? "home" : "gifts"); return pageDemo(b || "video"); }
  if (a === "friends") { setChrome("friends"); return pageFriends(); }
  if (a === "settings") { setChrome("settings"); return pageSettings(); }
  if (a === "storage") { setChrome("settings"); return pageStorage(); }
  return pageHome();
}
hooks.route = route;
hooks.openAuth = openAuth;
hooks.loadMe = loadMe;
hooks.refreshMe = refreshMe;
hooks.toggleFollow = toggleFollow;
hooks.openEditProfile = openEditProfile;
hooks.setLight = setLight;

window.addEventListener("hashchange", route);
$$("#bottombar .nav").forEach((b) => (b.onclick = () => {
  const go = b.dataset.go;
  const target = go === "home" ? "#/" : "#/" + go;
  if (location.hash === target || (go === "home" && (location.hash === "" || location.hash === "#/"))) route(); else location.hash = target;
}));
$$(".tab").forEach((b) => (b.onclick = () => {
  if (b.dataset.tab === "live") { location.hash = "#/live"; return; }
  S.tab = b.dataset.tab; pageHome();
}));
$("#searchBtn").onclick = () => (location.hash = "#/discover");
$("#menuBtn").onclick = openDrawer;
document.addEventListener("visibilitychange", () => { if (document.hidden) stopAllVideos(); });

/* ------------------------------------------------------------------ start */
if (localStorage.getItem("mbook.light")) document.body.classList.add("light");
translateStatic();
if (configured) {
  const { data } = await sb.auth.getSession();
  S.session = data.session;
  await loadMe();
  watchInbox();
  sb.auth.onAuthStateChange(async (ev, session) => {
    const changed = (session?.user?.id || null) !== (S.session?.user?.id || null);
    S.session = session;
    if (changed) { await loadMe(); watchInbox(); route(); }
  });
  setInterval(refreshBadge, 60_000);
}
route();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
