// Mbook – inbox (messages + notifications), chat, gifts, wallet, settings, storage
import { LANGS, getLang, setLang } from "./i18n.js";
import {
  sb, S, hooks, t, $, $$, view, esc, num, ago, ICON, verifiedBadge, coinHtml, avatarHtml, toast, requireLogin, loginWall, errText,
  uid, loadGifts, giftById, giftBurst, openSheet, openChatWith,
} from "./core.js";
import { giftFx, showCombo, tierOf, preload3d, gImg, warmVideo, videoOf } from "./gifts.js";

/* ------------------------------------------------------------------ badge + live inbox */
export async function refreshBadge() {
  const b = $("#inboxBadge");
  if (!S.session) { b.hidden = true; S.unreadMsgs = S.unreadNotif = 0; return; }
  const me = uid();
  const [n, m] = await Promise.all([
    sb.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", me).eq("read", false),
    sb.from("messages").select("id", { count: "exact", head: true }).eq("read", false).neq("sender_id", me),
  ]);
  const before = S.unreadMsgs + S.unreadNotif;
  S.unreadNotif = n.count || 0;
  S.unreadMsgs = m.error ? 0 : m.count || 0;
  const total = S.unreadMsgs + S.unreadNotif;
  b.hidden = !total;
  b.textContent = total > 99 ? "99+" : String(total);
  if (before !== total) hooks.refreshChrome();
}
let inboxChannel = null;
export function watchInbox() {
  inboxChannel?.unsubscribe();
  inboxChannel = null;
  if (!S.session) return;
  inboxChannel = sb.channel("inbox-" + uid())
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: "user_id=eq." + uid() }, () => refreshBadge())
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (p) => {
      if (p.new?.sender_id !== uid() && !location.hash.startsWith("#/chat/" + p.new?.chat_id)) refreshBadge();
    })
    .subscribe();
}

/* ------------------------------------------------------------------ inbox */
const PROF = "id, username, display_name, avatar_url, verified";
export async function pageInbox(tab = "msgs") {
  if (!S.session) return loginWall(t("inbox"));
  view().innerHTML = `<div class="page"><div class="ptitle">${t("inbox").toUpperCase()}</div>
    <div class="itabs">
      <button data-it="msgs" class="${tab === "msgs" ? "on" : ""}"><span class="ic">${ICON.msg}</span>${t("messages")}</button>
      <button data-it="notif" class="${tab === "notif" ? "on" : ""}"><span class="ic">${ICON.bell}</span>${t("notifications")}</button>
    </div><div id="ib"></div></div>`;
  $$("[data-it]").forEach((b) => (b.onclick = () => (location.hash = b.dataset.it === "notif" ? "#/inbox/notif" : "#/inbox")));
  if (tab === "notif") return notifList($("#ib"));
  return chatList($("#ib"));
}

async function chatList(box) {
  box.innerHTML = `<div class="row" style="margin-bottom:8px"><label class="search grow">${ICON.search}<input id="cs" placeholder="${t("searchMsgs")}"></label><button class="hbtn" id="newc" title="${t("newMessage")}">${ICON.plus}</button></div><div id="cl"><div class="spinner"></div></div>`;
  $("#newc").onclick = newChatSheet;
  const me = uid();
  const [{ data, error }, unread] = await Promise.all([
    sb.from("chats").select(`*, pa:profiles!chats_a_fkey(${PROF}), pb:profiles!chats_b_fkey(${PROF})`).order("last_at", { ascending: false }).limit(100),
    sb.from("messages").select("chat_id").eq("read", false).neq("sender_id", me).limit(1000),
  ]);
  const cl = $("#cl");
  if (!cl) return;
  if (error) { cl.innerHTML = `<p class="muted" style="text-align:center;padding:30px">${esc(errText(error))}</p>`; return; }
  const cnt = {};
  (unread.data || []).forEach((r) => (cnt[r.chat_id] = (cnt[r.chat_id] || 0) + 1));
  const rows = (data || []).filter((c) => c.last_text).map((c) => ({ ...c, other: c.a === me ? c.pb : c.pa }));
  const render = (q = "") => {
    const list = rows.filter((c) => !q || (c.other?.username + " " + (c.other?.display_name || "") + " " + c.last_text).toLowerCase().includes(q));
    cl.innerHTML = list.length ? list.map((c) => `<a class="lrow" href="#/chat/${c.id}">${avatarHtml(c.other)}
        <div class="grow"><div class="t1">${esc(c.other?.display_name || c.other?.username)} ${c.other?.verified ? verifiedBadge : ""}</div>
        <div class="t2">${c.last_sender === me ? "↪ " : ""}${esc(c.last_text)}</div></div>
        <div class="side">${ago(c.last_at)}${cnt[c.id] ? `<span class="dot-n">${cnt[c.id]}</span>` : ""}</div></a>`).join("")
      : `<p class="muted" style="text-align:center;padding:30px 10px">${t("noChats")}</p>`;
  };
  render();
  $("#cs").oninput = (e) => render(e.target.value.trim().toLowerCase());
}
function newChatSheet() {
  const { box } = openSheet(t("newMessage"), `<label class="search">${ICON.search}<input id="us" placeholder="${t("searchPeople")}" autocomplete="off"></label><div id="ur" class="list" style="margin-top:8px"></div>`);
  const inp = box.querySelector("#us"), out = box.querySelector("#ur");
  const show = (list) => {
    out.innerHTML = list.filter((p) => p.id !== uid()).map((p) => `<button class="lrow" data-u="${p.id}">${avatarHtml(p)}<div class="grow"><div class="t1">@${esc(p.username)} ${p.verified ? verifiedBadge : ""}</div><div class="t2">${esc(p.display_name || "")}</div></div></button>`).join("");
    out.querySelectorAll("[data-u]").forEach((b) => (b.onclick = () => { $("#sheet").hidden = true; openChatWith(b.dataset.u); }));
  };
  const run = async () => {
    const q = inp.value.trim().replace(/^@/, "").replace(/[%_,()*]/g, "");
    if (!q) {
      if (!S.followingIds.size) return (out.innerHTML = "");
      const { data } = await sb.from("profiles").select(PROF).in("id", [...S.followingIds].slice(0, 50));
      return show(data || []);
    }
    const { data } = await sb.from("profiles").select(PROF).or(`username.ilike.%${q}%,display_name.ilike.%${q}%`).limit(20);
    show(data || []);
  };
  let tm;
  inp.oninput = () => { clearTimeout(tm); tm = setTimeout(run, 300); };
  run();
  setTimeout(() => inp.focus(), 100);
}

async function notifList(box) {
  const filters = [["all", "all", "home"], ["like", "likesF", "heart"], ["comment", "commentsF", "comment"], ["follow", "followsF", "users"], ["gift", "giftsF", "gift"]];
  box.innerHTML = `<div class="nfil">${filters.map(([k, l, ic], i) => `<button data-f="${k}" class="${i ? "" : "on"}"><span class="c">${ICON[ic] || ""}</span>${t(l)}</button>`).join("")}</div><div id="nl"><div class="spinner"></div></div>`;
  const me = uid();
  const [{ data }] = await Promise.all([
    sb.from("notifications").select("*, actor:profiles!notifications_actor_id_fkey(id, username, avatar_url, verified), video:videos(id, poster_url, url)")
      .eq("user_id", me).order("created_at", { ascending: false }).limit(150),
    loadGifts().catch(() => []),
  ]);
  const rows = data || [];
  const render = (f) => {
    const list = rows.filter((n) => f === "all" || n.type === f);
    const nl = $("#nl");
    if (!nl) return;
    nl.innerHTML = list.length ? list.map((n) => {
      const g = n.type === "gift" ? giftById(n.gift_id) : null;
      const what = n.type === "like" ? t("likedYour") : n.type === "comment" ? t("commented") : n.type === "gift" ? t("sentGift") + (g ? " · " + esc(g.name) : "") : t("followedYou");
      const right = g ? `<span class="gemo">${gImg(g)}</span>`
        : n.video ? `<a class="thumb" href="#/v/${n.video.id}" style="${n.video.poster_url ? `background-image:url('${esc(n.video.poster_url)}')` : ""}"></a>`
        : n.type === "follow" && !S.followingIds.has(n.actor?.id) ? `<button class="btn sm" data-fb="${n.actor?.id}">${t("followBack")}</button>` : "";
      return `<div class="notif ${n.read ? "" : "unread"}"><a href="#/u/${esc(n.actor?.username)}">${avatarHtml(n.actor)}</a>
        <div class="t"><b>${esc(n.actor?.username)}</b> ${what}<small>${ago(n.created_at)}</small></div>${right}</div>`;
    }).join("") : `<p class="muted" style="text-align:center;padding:30px">${t("noNotif")}</p>`;
    nl.querySelectorAll("[data-fb]").forEach((b) => (b.onclick = () => { hooks.toggleFollow(b.dataset.fb, null); b.remove(); }));
  };
  render("all");
  $$("[data-f]").forEach((b) => (b.onclick = () => { $$("[data-f]").forEach((x) => x.classList.toggle("on", x === b)); render(b.dataset.f); }));
  if (rows.some((n) => !n.read)) {
    await sb.from("notifications").update({ read: true }).eq("user_id", me).eq("read", false);
    refreshBadge();
  }
}

/* ------------------------------------------------------------------ chat */
let chatChannel = null;
export async function pageChat(chatId) {
  if (!S.session) return loginWall(t("messages"));
  chatChannel?.unsubscribe();
  const me = uid();
  view().innerHTML = '<div class="page"><div class="spinner"></div></div>';
  const { data: c, error } = await sb.from("chats").select(`*, pa:profiles!chats_a_fkey(${PROF}), pb:profiles!chats_b_fkey(${PROF})`).eq("id", chatId).maybeSingle();
  if (error || !c) { view().innerHTML = `<div class="empty"><div><b>${t("messages")}</b>${esc(error ? errText(error) : t("noResults"))}</div></div>`; return; }
  const other = c.a === me ? c.pb : c.pa;
  view().innerHTML = `<div class="chat">
    <div class="ch"><a class="hbtn" href="#/inbox">${ICON.back}</a><a href="#/u/${esc(other.username)}" class="row grow" style="text-decoration:none;min-width:0">${avatarHtml(other)}
      <div style="min-width:0"><div class="t1" style="font-weight:800">${esc(other.display_name || other.username)} ${other.verified ? verifiedBadge : ""}</div><div class="muted" style="font-size:12px">@${esc(other.username)}</div></div></a>
      <button class="hbtn" id="cg" style="font-size:20px">🎁</button></div>
    <div class="msgs" id="ms"><div class="spinner"></div></div>
    <form class="compose" id="cf"><input id="ci" maxlength="2000" placeholder="${t("typeMsg")}" autocomplete="off"><button class="sendb">${ICON.send}</button></form></div>`;
  $("#cg").onclick = () => openGiftSheet(other, null);
  const ms = $("#ms");
  const seen = new Set();
  const bubble = (m) => `<div class="bub ${m.sender_id === me ? "me" : ""}">${linkify(esc(m.body))}<small>${new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small></div>`;
  const add = (list) => {
    const fresh = list.filter((m) => !seen.has(m.id));
    fresh.forEach((m) => seen.add(m.id));
    if (!fresh.length) return;
    ms.insertAdjacentHTML("beforeend", fresh.map(bubble).join(""));
    ms.scrollTop = ms.scrollHeight;
  };
  const { data } = await sb.from("messages").select("*").eq("chat_id", chatId).order("created_at", { ascending: false }).limit(200);
  ms.innerHTML = "";
  add((data || []).reverse());
  const markRead = async () => {
    await sb.from("messages").update({ read: true }).eq("chat_id", chatId).neq("sender_id", me).eq("read", false);
    refreshBadge();
  };
  markRead();
  chatChannel = sb.channel("chat-" + chatId)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: "chat_id=eq." + chatId }, (p) => { add([p.new]); if (p.new.sender_id !== me) markRead(); })
    .subscribe();
  const inp = $("#ci");
  const pre = sessionStorage.getItem("mbook.prefill");
  if (pre) { inp.value = pre; sessionStorage.removeItem("mbook.prefill"); }
  $("#cf").onsubmit = async (e) => {
    e.preventDefault();
    const body = inp.value.trim();
    if (!body) return;
    inp.value = "";
    const { data: row, error: err } = await sb.from("messages").insert({ chat_id: chatId, sender_id: me, body }).select().single();
    if (err) { toast(errText(err)); inp.value = body; return; }
    add([row]);
  };
  const stop = () => { chatChannel?.unsubscribe(); chatChannel = null; window.removeEventListener("hashchange", stop); };
  window.addEventListener("hashchange", stop);
}
function linkify(s) {
  return s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener nofollow">$1</a>');
}

/* ------------------------------------------------------------------ gifts */
const CATS = ["all", "pirates", "royal", "magic", "warriors", "animals", "luxury", "love"];
const PAGE_CATS = ["all", "new", "popular", "pirates", "royal", "magic", "warriors", "animals", "luxury", "love"];
const POPULAR = new Set(["rose", "heart", "teddy", "kiss", "pirate", "coin", "diamond", "crown", "rocket", "lion", "car", "castle", "wolf", "dragon", "unicorn", "galaxy"]);
function giftGrid(list, sel) {
  return `<div class="ggrid">${list.map((g) => `<button class="gtile ${sel === g.id ? "sel" : ""}" data-g="${g.id}"><span class="e">${gImg(g)}</span><b>${esc(g.name)}</b><small>${coinHtml(g.price)}</small></button>`).join("")}</div>`;
}
/** Who I am, for the gift effects (banner / scene name card). */
export function meFrom() {
  return { name: S.me?.username || t("you"), avatar: S.me?.avatar_url || "", verb: t("sentV") };
}

/** Gift panel (from a video, a profile, a chat or a live): a preview stage of the chosen gift on top, the gifts
 *  below, and at the bottom the balance, how many (×1 ×5 ×10) and Send; afterwards a "repeat" pill. */
export async function openGiftSheet(profile, videoId, onSent) {
  const demo = !!S.demoMode; // demo screen: no account, demo coins, nothing saved
  if (!profile) return;
  if (!demo && !requireLogin()) return;
  if (!demo && profile.id === uid()) return toast(t("noSelfGift"));
  let gifts;
  try { gifts = await loadGifts(); } catch { gifts = []; }
  if (!gifts.length && demo) gifts = S.gifts;
  if (!gifts.length) return toast(t("needSchema2"));
  const myCoins = () => (demo ? S.demoCoins : S.me?.coins ?? 0);
  preload3d();
  let cat = "all", sel = gifts[0].id, qty = 1;
  const { box, close } = openSheet(`${t("sendGift")} → @${esc(profile.username)}`, `
    <div class="gstage" id="gst"></div>
    <div class="pills" id="gc">${CATS.map((c) => `<button data-c="${c}" class="${c === cat ? "on" : ""}">${t("cat_" + c)}</button>`).join("")}</div>
    <div id="gg" class="gpanel"></div>
    <div class="gfoot">
      <a class="balance" ${demo ? "" : 'href="#/wallet"'} id="gbal">${coinHtml(myCoins())}</a>
      <div class="gqty" id="gq">${[1, 5, 10].map((n) => `<button data-q="${n}" class="${n === 1 ? "on" : ""}">×${n}</button>`).join("")}</div>
      <button class="gsendbig" id="gs">${t("sendBtn")}</button>
    </div>`);
  box.classList.add("giftbox");
  const tierTxt = (g) => (tierOf(g) === 3 ? "3D · " + t("fx3") : tierOf(g) === 2 ? "3D · " + t("fx2") : t("fx1"));
  const stageDraw = () => {
    const g = giftById(sel);
    box.querySelector("#gst").innerHTML = `<div class="gs-hex"><span>${gImg(g)}</span></div>
      <div class="gs-info"><b>${esc(g.name)}</b><small>${tierTxt(g)}</small><span class="gs-price">${coinHtml(g.price * (tierOf(g) === 3 ? 1 : qty))}</span></div>`;
    const big = tierOf(g) === 3;
    box.querySelector("#gq").classList.toggle("off", big);
    if (big) qty = 1;
  };
  const send = async (g) => {
    if (myCoins() < g.price) { toast(t("recharge") + " · " + coinHtml(g.price).replace(/<[^>]+>/g, "")); return false; }
    if (demo) {
      S.demoCoins -= g.price;
      const b = document.getElementById("gbal"); if (b) b.innerHTML = coinHtml(S.demoCoins);
      giftFx(g, meFrom());
      onSent?.(g);
      return true;
    }
    const { data, error } = await sb.rpc("send_gift", { p_gift: g.id, p_to: profile.id, p_video: videoId || null });
    if (error) { toast(errText(error)); return false; }
    if (S.me) S.me.coins = data;
    hooks.refreshChrome();
    giftFx(g, meFrom());
    onSent?.(g);
    return true;
  };
  const draw = () => {
    const list = gifts.filter((g) => cat === "all" || g.cat === cat);
    box.querySelector("#gg").innerHTML = list.map((g) => `<button class="gcell ${sel === g.id ? "sel" : ""} t${tierOf(g)}" data-g="${g.id}">
      <span class="e">${gImg(g)}</span><small>${coinHtml(g.price)}</small>${tierOf(g) > 1 ? '<i class="b3d">3D</i>' : ""}</button>`).join("");
    box.querySelectorAll("[data-g]").forEach((c) => (c.onclick = () => {
      sel = c.dataset.g;
      warmVideo(videoOf(giftById(sel))); // its clip starts at once when sent
      box.querySelectorAll("[data-g]").forEach((x) => x.classList.toggle("sel", x === c));
      stageDraw();
    }));
  };
  box.querySelectorAll("[data-c]").forEach((b) => (b.onclick = () => { cat = b.dataset.c; box.querySelectorAll("[data-c]").forEach((x) => x.classList.toggle("on", x === b)); draw(); }));
  box.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => { qty = +b.dataset.q; box.querySelectorAll("[data-q]").forEach((x) => x.classList.toggle("on", x === b)); stageDraw(); }));
  draw();
  stageDraw();
  box.querySelector("#gs").onclick = async () => {
    const g = giftById(sel);
    const btn = box.querySelector("#gs");
    if (!g || btn.disabled) return;
    btn.disabled = true;
    let sent = 0;
    for (let i = 0; i < qty; i++) { if (!(await send(g))) break; sent++; }
    btn.disabled = false;
    if (!sent) return;
    close();
    if (tierOf(g) < 3) showCombo(g, () => send(g));
  };
}

export async function pageGifts() {
  let gifts = [];
  view().innerHTML = '<div class="page"><div class="spinner"></div></div>';
  try { gifts = await loadGifts(); } catch {}
  let cat = "all";
  view().innerHTML = `<div class="page">
    <div class="ptitle neon-t" style="font-size:22px">${t("giftsCollection").toUpperCase()}</div>
    <p class="muted" style="text-align:center;margin:-8px 0 12px">${gifts.length} ${t("giftsCount3d")} · ${t("giftsRange")}</p>
    ${S.me ? `<div style="text-align:center;margin-bottom:10px"><a class="balance" href="#/wallet">${coinHtml(S.me.coins ?? 0)} <span style="margin-left:6px">${ICON.plus}</span></a></div>` : ""}
    <div class="pills">${PAGE_CATS.map((c) => `<button data-c="${c}" class="${c === cat ? "on" : ""}">${t("cat_" + c)}</button>`).join("")}</div>
    <div id="gg">${gifts.length ? "" : `<p class="muted" style="text-align:center">${t("needSchema2")}</p>`}</div></div>`;
  const draw = () => {
    const newest = [...gifts].sort((a, b) => (b.sort ?? 0) - (a.sort ?? 0)).slice(0, 8).map((g) => g.id);
    const list = cat === "all" ? gifts : cat === "new" ? gifts.filter((g) => newest.includes(g.id)) : cat === "popular" ? gifts.filter((g) => POPULAR.has(g.id)) : gifts.filter((g) => g.cat === cat);
    $("#gg").innerHTML = giftGrid(list);
    // tap a gift: watch its effect (preview, nothing is sent)
    $$("[data-g]").forEach((b) => (b.onclick = () => giftFx(giftById(b.dataset.g), { name: t("previewG"), verb: "" })));
  };
  $$("[data-c]").forEach((b) => (b.onclick = () => { cat = b.dataset.c; $$("[data-c]").forEach((x) => x.classList.toggle("on", x === b)); draw(); }));
  if (gifts.length) draw();
}

/* ------------------------------------------------------------------ wallet */
export async function pageWallet() {
  if (!S.session) return loginWall(t("wallet"));
  await hooks.refreshMe?.();
  const bal = S.me?.coins ?? 0;
  view().innerHTML = `<div class="page"><div class="ptitle">${t("wallet").toUpperCase()}</div>
    <div class="card wallet-hero"><div class="muted">${t("myCoins")}</div><div class="big">${coinHtml(bal)}</div>
      <button class="btn primary" id="bonus">🎁 ${t("dailyBonus")} +100</button></div>
    <div class="qacts">
      <button id="top"><span class="ci">${ICON.plus}</span>${t("topUp")}</button>
      <a href="#/gifts"><span class="ci">${ICON.gift}</span>${t("gifts")}</a>
      <button data-tf="gift_sent"><span class="ci">${ICON.send}</span>${t("giftsSent")}</button>
      <button data-tf="gift_received"><span class="ci">${ICON.heart}</span>${t("giftsRecv")}</button>
    </div>
    <div class="section-t">${t("transactions")}<button data-tf="">${t("seeAll")}</button></div>
    <div id="tx"><div class="spinner"></div></div></div>`;
  $("#top").onclick = () => toast(t("topUpSoon"));
  $("#bonus").onclick = async () => {
    const { data, error } = await sb.rpc("claim_bonus");
    if (error) return toast(errText(error));
    if (S.me) S.me.coins = data;
    giftBurst("💰", t("bonusGot"));
    pageWallet();
  };
  let gifts = [];
  try { gifts = await loadGifts(); } catch {}
  const { data, error } = await sb.from("wallet_tx").select("*, other:profiles!wallet_tx_other_id_fkey(username, avatar_url)").eq("user_id", uid()).order("created_at", { ascending: false }).limit(100);
  const draw = (f) => {
    const rows = (data || []).filter((r) => !f || r.kind === f);
    const tx = $("#tx");
    if (!tx) return;
    if (error) { tx.innerHTML = `<p class="muted">${esc(errText(error))}</p>`; return; }
    tx.innerHTML = rows.length ? rows.map((r) => {
      const g = gifts.find((x) => x.id === r.gift_id);
      const title = r.kind === "bonus" ? t("txBonus") : `${r.kind === "gift_sent" ? t("txSent") : t("txReceived")} ${esc(g?.name || "")}`;
      const sub = r.other ? `${r.kind === "gift_sent" ? t("toL") : t("fromL")} @${esc(r.other.username)} · ` : "";
      return `<div class="tx"><span class="e">${r.kind === "bonus" ? "💰" : g?.emoji || "🎁"}</span><div class="grow">${title}<small>${sub}${ago(r.created_at)}</small></div>
        <span class="amt ${r.amount > 0 ? "plus" : "minus"}">${r.amount > 0 ? "+" : ""}${num(r.amount)}</span></div>`;
    }).join("") : `<p class="muted" style="text-align:center;padding:20px">${t("noTx")}</p>`;
  };
  draw("");
  $$("[data-tf]").forEach((b) => (b.onclick = () => draw(b.dataset.tf)));
}

/* ------------------------------------------------------------------ settings */
/** A small sheet of on/off settings kept on this device. items: [key, title, explanation] */
function toggles(title, items) {
  const { box } = openSheet(title, `<div class="card" style="padding:6px">${items.map(([k, l, d]) => `<button class="srow tg" data-k="${k}">
    <span class="grow"><span style="display:block">${l}</span><small class="muted" style="font-size:12px">${d}</small></span>
    <span class="toggle ${localStorage.getItem(k) ? "on" : ""}"></span></button>`).join("")}</div>`);
  box.querySelectorAll("[data-k]").forEach((b) => (b.onclick = () => {
    const k = b.dataset.k, on = !localStorage.getItem(k);
    on ? localStorage.setItem(k, "1") : localStorage.removeItem(k);
    b.querySelector(".toggle").classList.toggle("on", on);
  }));
}

export function pageSettings() {
  const light = document.body.classList.contains("light");
  const row = (ic, label, attrs, val = "", chev = true) => `<${attrs.startsWith("href") ? "a" : "button"} class="srow" ${attrs}>${ICON[ic]}<span class="grow">${label}</span>${val ? `<span class="val">${val}</span>` : ""}${chev ? `<span class="chev">${ICON.chev}</span>` : ""}</${attrs.startsWith("href") ? "a" : "button"}>`;
  view().innerHTML = `<div class="page"><div class="ptitle"><button class="l hbtn" onclick="history.back()">${ICON.back}</button>${t("settings").toUpperCase()}</div>
    <div class="card" style="padding:6px">
      ${S.session ? row("user", t("account"), "data-s=acc") : row("user", t("login"), "data-s=login")}
      ${row("lock", t("privacy"), 'href="#/friends"')}
      ${S.session ? row("shield", t("security"), "data-s=sec") : ""}
      ${row("bell", t("notifications"), 'href="#/inbox/notif"')}
      ${row(light ? "sun" : "moon", t("appearance"), "data-s=look", light ? t("lightL") : t("darkL"))}
      ${row("globe", t("language"), "data-s=lang", LANGS[getLang()])}
      ${row("db", t("storage"), 'href="#/storage"')}
      ${row("chart", t("dataUsage"), "data-s=data", localStorage.getItem("mbook.saver") ? t("saverOn") : "")}
      ${row("sliders", t("contentPrefs"), "data-s=content")}
      ${row("wallet", t("wallet"), 'href="#/wallet"')}
      ${row("help", t("help"), "data-s=help")}
      ${row("info", t("about"), "data-s=about", "v2.0")}
    </div>
    ${S.session ? `<button class="btn block danger" id="lo" style="margin-top:16px">${ICON.out}${t("logout")}</button>` : ""}
  </div>`;
  const act = {
    acc: () => S.me && hooks.openEditProfile(S.me),
    login: () => hooks.openAuth(),
    look: () => { hooks.setLight(!document.body.classList.contains("light")); hooks.refreshChrome(); pageSettings(); },
    lang: () => { const k = Object.keys(LANGS); setLang(k[(k.indexOf(getLang()) + 1) % k.length]); $$("[data-t]").forEach((el) => (el.textContent = t(el.dataset.t))); hooks.refreshChrome(); pageSettings(); },
    sec: () => {
      const { box, close } = openSheet(t("security"), `<div class="card" style="padding:6px">
        <button class="srow" id="sp">${ICON.lock}<span class="grow">${t("changePass")}</span><span class="chev">${ICON.chev}</span></button>
        <button class="srow" id="so">${ICON.out}<span class="grow">${t("logoutAll")}</span><span class="chev">${ICON.chev}</span></button></div>
        <p class="muted" style="font-size:12.5px;margin:10px 4px 0">${t("secTxt")}</p>`);
      box.querySelector("#sp").onclick = async () => {
        const email = S.session?.user?.email;
        if (!email) return toast(t("secNoEmail"));
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
        toast(error ? errText(error) : t("resetSent")); close();
      };
      box.querySelector("#so").onclick = async () => { await sb.auth.signOut({ scope: "global" }); close(); location.hash = "#/"; };
    },
    data: () => toggles(t("dataUsage"), [["mbook.saver", t("dataSaver"), t("dataSaverTxt")]]),
    content: () => toggles(t("contentPrefs"), [["mbook.noauto", t("noAutoplay"), t("noAutoplayTxt")], ["mbook.nofx", t("noGiftFx"), t("noGiftFxTxt")]]),
    help: () => info(t("help"), t("helpTxt")),
    about: () => info("Mbook", t("aboutTxt")),
  };
  $$("[data-s]").forEach((b) => (b.onclick = () => act[b.dataset.s]?.()));
  $("#lo")?.addEventListener("click", async () => { await sb.auth.signOut(); location.hash = "#/"; });
}
function info(title, text) {
  const m = $("#modal");
  m.hidden = false;
  m.innerHTML = `<div class="box"><button class="close" data-x>${ICON.close}</button><h2 style="margin-top:0">${esc(title)}</h2><p>${esc(text)}</p></div>`;
  m.querySelector("[data-x]").onclick = () => (m.hidden = true);
  m.onclick = (e) => { if (e.target === m) m.hidden = true; };
}

/* ------------------------------------------------------------------ storage */
export async function pageStorage() {
  const fmt = (b) => (b >= 1e9 ? (b / 1e9).toFixed(2) + " GB" : b >= 1e6 ? (b / 1e6).toFixed(1) + " MB" : Math.round(b / 1e3) + " KB");
  let usage = 0, quota = 0, det = {};
  try { const e = await navigator.storage.estimate(); usage = e.usage || 0; quota = e.quota || 0; det = e.usageDetails || {}; } catch {}
  const cache = det.caches || 0, idb = det.indexedDB || 0, other = Math.max(0, usage - cache - idb);
  const pct = quota ? Math.min(1, usage / quota) : 0;
  const C = 2 * Math.PI * 70;
  view().innerHTML = `<div class="page"><div class="ptitle"><button class="l hbtn" onclick="history.back()">${ICON.back}</button>${t("storage").toUpperCase()}</div>
    <div class="card">
      <div class="ringbox"><svg viewBox="0 0 180 180" style="width:190px;height:190px">
        <defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3da0ff"/><stop offset=".5" stop-color="#8b4dff"/><stop offset="1" stop-color="#ff4fd8"/></linearGradient></defs>
        <circle cx="90" cy="90" r="70" stroke="rgba(140,130,255,.15)" stroke-width="16" fill="none"/>
        <circle cx="90" cy="90" r="70" stroke="url(#rg)" stroke-width="16" fill="none" stroke-linecap="round" stroke-dasharray="${Math.max(6, pct * C)} ${C}" transform="rotate(-90 90 90)"/>
        <text x="90" y="88" text-anchor="middle" fill="currentColor" stroke="none" style="font:800 22px Inter,sans-serif">${fmt(usage)}</text>
        <text x="90" y="112" text-anchor="middle" fill="currentColor" stroke="none" style="font:500 13px Inter,sans-serif;opacity:.6">${t("used")}</text></svg></div>
      <div class="legend">
        <div><i style="background:#3d7bff"></i>${t("cacheL")}<span>${fmt(cache)}</span></div>
        <div><i style="background:#8b4dff"></i>${t("appData")}<span>${fmt(idb)}</span></div>
        <div><i style="background:#ff4fd8"></i>${t("otherL")}<span>${fmt(other)}</span></div>
      </div>
      <button class="btn primary block" id="clr" style="margin-top:18px">${t("clearMem")}</button>
      <p class="muted" style="text-align:center;font-size:12px">${t("clearHint")}</p>
    </div></div>`;
  $("#clr").onclick = async () => {
    try { for (const k of await caches.keys()) await caches.delete(k); } catch {}
    try { sessionStorage.clear(); } catch {}
    $$("video").forEach((v) => { v.removeAttribute("src"); v.load?.(); });
    toast(t("cleared"));
    pageStorage();
  };
}
