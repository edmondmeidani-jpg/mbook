// Mbook – shared state and helpers used by every page
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";
import { t } from "./i18n.js";

export { t };
export const configured = !SUPABASE_URL.startsWith("__");
export const sb = configured ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

export const S = {
  session: null,
  me: null,
  liked: new Set(), saved: new Set(), followingIds: new Set(),
  tab: "foryou",
  viewed: new Set(),
  gifts: null,           // gift catalog
  unreadMsgs: 0, unreadNotif: 0,
};
/** set by app.js so every module can open the login box / re-render */
export const hooks = { openAuth: () => {}, route: () => {}, refreshChrome: () => {} };

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const view = () => document.getElementById("view");
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const num = (n) => { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e4 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : n.toLocaleString("en-US"); };
export const ago = (d) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return t("justNow");
  if (s < 3600) return Math.floor(s / 60) + " " + t("min");
  if (s < 86400) return Math.floor(s / 3600) + " " + t("h");
  return Math.floor(s / 86400) + " " + t("d");
};
let authCfg = null;
/** which login methods are switched on in Supabase (Google, Facebook, X, phone) */
export async function authSettings() {
  if (authCfg) return authCfg;
  try {
    const r = await fetch(SUPABASE_URL + "/auth/v1/settings", { headers: { apikey: SUPABASE_KEY } });
    authCfg = (await r.json()).external || {};
  } catch { authCfg = {}; }
  return authCfg;
}
export const inApp = /MbookApp/.test(navigator.userAgent);
export const uid = () => S.session?.user?.id || null;

const P = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
/** Gifts are switched off while the rest of the app is finished; true brings them all back. */
export const GIFTS_ON = false;

export const ICON = {
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.6 5c2.1 0 3.6 1.2 4.4 2.6.8-1.4 2.3-2.6 4.4-2.6C19 5 21 8.6 19.6 11.8 17.5 16.4 12 21 12 21z"/></svg>',
  comment: P('<path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>'),
  save: P('<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1z"/>'),
  share: P('<path d="M14 5l7 7-7 7v-4c-6 0-9 2-11 5 1-6 4-10 11-11z"/>'),
  play: P('<path d="M8 5v14l11-7z"/>'),
  note: P('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
  check: P('<path d="m5 12 5 5 9-10"/>'),
  back: P('<path d="m15 5-7 7 7 7"/>'),
  chev: P('<path d="m9 5 7 7-7 7"/>'),
  upload: P('<path d="M12 16V4m0 0-5 5m5-5 5 5M4 20h16"/>'),
  close: P('<path d="M6 6l12 12M18 6 6 18"/>'),
  search: P('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  globe: P('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>'),
  info: P('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
  out: P('<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>'),
  home: P('<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  compass: P('<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>'),
  live: P('<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M8 2l4 4 4-4"/><circle cx="12" cy="12.5" r="2.5"/>'),
  msg: P('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
  bell: P('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>'),
  store: P('<path d="M4 9h16l-1-5H5zM5 9v11h14V9"/><path d="M9 20v-6h6v6"/>'),
  wallet: P('<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M16 15h2"/><path d="M6 6l9-3 2 3"/>'),
  gift: P('<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M12 9v12M3 13h18"/><path d="M12 9C9 9 7 4 9.5 4S12 9 12 9s.5-5 2.5-5S15 9 12 9z"/>'),
  users: P('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-4 3.5-6 6.5-6s5.5 2 6.5 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2 .8 3 3 3.5 6"/>'),
  user: P('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
  gear: P('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>'),
  crown: P('<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>'),
  camera: P('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  image: P('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>'),
  video: P('<rect x="3" y="5" width="13" height="14" rx="3"/><path d="m16 10 5-3v10l-5-3"/>'),
  pin: P('<path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>'),
  sun: P('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>'),
  moon: P('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  story: P('<circle cx="12" cy="12" r="9" stroke-dasharray="4 2.5"/><circle cx="12" cy="12" r="4"/>'),
  shorts: P('<path d="M14 3 7 8a3.5 3.5 0 0 0 0 6l1 .6L7 15a3.5 3.5 0 0 0 3.5 6l6.5-5a3.5 3.5 0 0 0 0-6l-1-.6 1-.4A3.5 3.5 0 0 0 14 3z"/><path d="m10.5 9.5 4 2.5-4 2.5z"/>'),
  chart: P('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  sliders: P('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
  shield: P('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'),
  lock: P('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  db: P('<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>'),
  help: P('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 1-1 1.7M12 17v.5"/>'),
  plus: P('<path d="M12 5v14M5 12h14"/>'),
  send: P('<path d="M21 3 3 10.5l7 2.5 2.5 7z"/>'),
  menu: P('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  mail: P('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>'),
  chevDown: P('<path d="m6 9 6 6 6-6"/>'),
  at: P('<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>'),
  dots: P('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
  grid: P('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
  link: P('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  eye: P('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  flip: P('<path d="M4 8h12l-3-3M20 16H8l3 3"/>'),
  mic: P('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  tag: P('<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>'),
};
export const verifiedBadge = '<span class="verified">' + ICON.check + "</span>";
export const coinFull = (n) => (Number(n) || 0) >= 1e7 ? num(n) : (Number(n) || 0).toLocaleString("en-US");
export const coinHtml = (n) => `<span class="coin">◎</span>${coinFull(n)}`;

export function avatarHtml(p, cls = "avatar") {
  const url = p?.avatar_url;
  const letter = esc((p?.username || "?").slice(0, 1).toUpperCase());
  return url ? `<div class="${cls}" style="background-image:url('${esc(url)}')"></div>` : `<div class="${cls}" style="background:linear-gradient(135deg,#5b6cff,#b44cff,#ff4fd8)">${letter}</div>`;
}
export function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (el.hidden = true), 2600);
}
export function requireLogin() {
  if (S.session) return true;
  hooks.openAuth();
  return false;
}
export function loginWall(title) {
  const v = view();
  v.innerHTML = `<div class="empty"><div><b>${esc(title)}</b><p>${t("needLogin")}</p><button class="btn primary" id="lg">${t("login")}</button>
    ${GIFTS_ON ? `<a class="demo-link" href="#/demo/video">🎁 ${t("demoTry")}</a>` : ""}</div></div>`;
  document.getElementById("lg").onclick = () => hooks.openAuth();
}
export function errText(e) {
  const m = String(e?.message || e || "");
  if (m.includes("coins")) return t("notEnoughCoins");
  if (m.includes("wait")) return t("bonusWait");
  if (m.includes("does not exist") || m.includes("schema cache")) return t("needSchema2");
  return m;
}
export function publicUrl(bucket, path) {
  return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
/** Upload straight to Supabase Storage with a progress bar (supabase-js has none). */
export function uploadWithProgress(bucket, path, blob, onProgress = () => {}) {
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
/** Resize a picture to a JPEG; square=true crops the middle square. */
export function imageJpeg(file, size, square = true) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      if (square) {
        const s = Math.min(img.width, img.height);
        c.width = c.height = size;
        c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      } else {
        const k = Math.min(1, size / Math.max(img.width, img.height));
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      }
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("image"))), "image/jpeg", 0.85);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
export async function loadGifts() {
  if (S.gifts) return S.gifts;
  const { data } = await sb.from("gift_catalog").select("*").order("sort");
  S.gifts = data || [];
  return S.gifts;
}
export function giftById(id) {
  return (S.gifts || []).find((g) => g.id === id);
}
/** big gift flying over the screen */
export function giftBurst(emoji, label = "") {
  const el = document.createElement("div");
  el.className = "gift-burst";
  el.innerHTML = `<span>${esc(emoji)}</span>${label ? `<b>${esc(label)}</b>` : ""}`;
  document.getElementById("app").appendChild(el);
  setTimeout(() => el.remove(), 2300);
}
/** Open a sheet (bottom panel). Returns {box, close}. */
export function openSheet(title, html, onClose) {
  const sh = document.getElementById("sheet");
  sh.hidden = false;
  sh.innerHTML = `<div class="box"><div class="head">${title} <button data-x>${ICON.close}</button></div><div class="body">${html}</div></div>`;
  const close = () => { sh.hidden = true; sh.innerHTML = ""; onClose?.(); };
  sh.onclick = (e) => { if (e.target === sh) close(); };
  sh.querySelector("[data-x]").onclick = close;
  return { box: sh.querySelector(".box"), close };
}
export async function openChatWith(userId, prefill = "") {
  if (!requireLogin()) return;
  const { data, error } = await sb.rpc("open_chat", { other: userId });
  if (error) return toast(errText(error));
  if (prefill) sessionStorage.setItem("mbook.prefill", prefill);
  location.hash = "#/chat/" + data;
}
