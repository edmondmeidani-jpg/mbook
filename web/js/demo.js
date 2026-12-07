// Mbook – DEMO: try the gifts on a video, a live and a profile without an account and without spending anything.
// Everything here is local to this screen: 10 000 demo coins, made-up people, nothing is saved.
import { S, t, $, view, esc } from "./core.js";
import { giftFx } from "./gifts.js";
import { openGiftSheet } from "./social.js";

export const DEMO_GIFTS = [{"id":"gorilla","name":"King Gorilla","emoji":"🦍","price":9000,"cat":"special","sort":40},{"id":"wolf","name":"Golden Wolf","emoji":"🐺","price":12000,"cat":"special","sort":41},{"id":"whale","name":"Ocean Whale","emoji":"🐋","price":15000,"cat":"special","sort":42},{"id":"dragon","name":"Fire Dragon","emoji":"🐉","price":20000,"cat":"special","sort":43},{"id": "rose", "name": "Rose", "emoji": "🌹", "price": 1, "cat": "love", "sort": 1}, {"id": "pirate", "name": "Pirate Ship", "emoji": "🏴‍☠️", "price": 1, "cat": "fun", "sort": 2}, {"id": "heart", "name": "Heart", "emoji": "❤️", "price": 5, "cat": "love", "sort": 3}, {"id": "letter", "name": "Love Letter", "emoji": "💌", "price": 10, "cat": "love", "sort": 4}, {"id": "balloon", "name": "Balloon", "emoji": "🎈", "price": 20, "cat": "fun", "sort": 5}, {"id": "choco", "name": "Chocolate Box", "emoji": "🍫", "price": 30, "cat": "love", "sort": 6}, {"id": "flyheart", "name": "Flying Heart", "emoji": "💝", "price": 40, "cat": "love", "sort": 7}, {"id": "teddy", "name": "Teddy Bear", "emoji": "🧸", "price": 50, "cat": "love", "sort": 8}, {"id": "cupid", "name": "Cupid Arrow", "emoji": "💘", "price": 80, "cat": "love", "sort": 9}, {"id": "bouquet", "name": "Flower Basket", "emoji": "💐", "price": 100, "cat": "love", "sort": 10}, {"id": "music", "name": "Music Box", "emoji": "🎶", "price": 120, "cat": "fun", "sort": 11}, {"id": "globe", "name": "Snow Globe", "emoji": "☃️", "price": 150, "cat": "fun", "sort": 12}, {"id": "star", "name": "Star Fall", "emoji": "🌠", "price": 200, "cat": "special", "sort": 13}, {"id": "pearl", "name": "Ocean Pearl", "emoji": "🦪", "price": 250, "cat": "special", "sort": 14}, {"id": "fireworks", "name": "Fireworks", "emoji": "🎆", "price": 300, "cat": "fun", "sort": 15}, {"id": "diamond", "name": "Diamond", "emoji": "💎", "price": 500, "cat": "luxury", "sort": 16}, {"id": "money", "name": "Treasure", "emoji": "💰", "price": 700, "cat": "luxury", "sort": 17}, {"id": "ring", "name": "Diamond Ring", "emoji": "💍", "price": 1000, "cat": "luxury", "sort": 18}, {"id": "rocket", "name": "Rocket", "emoji": "🚀", "price": 1500, "cat": "fun", "sort": 19}, {"id": "crown", "name": "Golden Crown", "emoji": "👑", "price": 2000, "cat": "luxury", "sort": 20}, {"id": "planet", "name": "Planet", "emoji": "🪐", "price": 2500, "cat": "special", "sort": 21}, {"id": "unicorn", "name": "Unicorn", "emoji": "🦄", "price": 3000, "cat": "special", "sort": 22}, {"id": "galaxy", "name": "Galaxy", "emoji": "🌌", "price": 4000, "cat": "special", "sort": 23}, {"id": "jet", "name": "Private Jet", "emoji": "✈️", "price": 5000, "cat": "luxury", "sort": 24}, {"id": "lion", "name": "Lion King", "emoji": "🦁", "price": 6000, "cat": "luxury", "sort": 25}, {"id": "car", "name": "Sports Car", "emoji": "🏎️", "price": 7000, "cat": "luxury", "sort": 26}, {"id": "yacht", "name": "Luxury Yacht", "emoji": "🛥️", "price": 8000, "cat": "luxury", "sort": 27}, {"id": "castle", "name": "Royal Castle", "emoji": "🏰", "price": 10000, "cat": "luxury", "sort": 28}];

const HOST = { id: "demo-host", username: "neon.kaito", display_name: "Kaito ✨", verified: true };
const BOTS = ["arta.k", "drini.07", "blerina", "endri_x", "lumi.star", "geri99", "sara.m", "klevi"];
const LINES = ["Përshëndetje nga Tirana 👋", "Sa bukur 😍", "🔥🔥🔥", "Bravo!", "Hello from Paris", "❤️❤️", "Super live", "Ku je sot?", "😂😂", "Mbook top 💜"];

let timers = [];
function clearTimers() { timers.forEach(clearInterval); timers = []; }
export function stopDemo() { clearTimers(); S.demoMode = false; }

const rnd = (a) => a[(Math.random() * a.length) | 0];

function bg(kind) {
  return `<div class="demo-bg ${kind}"><i></i><i></i><i></i></div>`;
}
function hexAv(name) { return `<span class="demo-av">${esc(name.slice(0, 1).toUpperCase())}</span>`; }

export function pageDemo(tab = "video") {
  clearTimers();
  S.demoMode = true;
  if (S.demoCoins == null) S.demoCoins = 10000;
  if (!S.gifts || !S.gifts.length) S.gifts = DEMO_GIFTS;
  const tabs = [["video", t("demoVideo")], ["live", "LIVE"], ["profile", t("profile")]];
  view().innerHTML = `<div class="demo">
    <div class="demo-top">${tabs.map(([k, l]) => `<a href="#/demo/${k}" class="${k === tab ? "on" : ""}">${l}</a>`).join("")}
      <span class="demo-coins" id="dco">🪙 ${S.demoCoins.toLocaleString()}</span></div>
    <div class="demo-tag">DEMO · ${t("demoNote")}</div>
    <div id="demoBody" class="demo-body"></div></div>`;
  const body = $("#demoBody");
  const coins = () => { const c = $("#dco"); if (c) c.textContent = "🪙 " + S.demoCoins.toLocaleString(); };
  const gift = (onSent) => openGiftSheet(HOST, null, (g) => { coins(); onSent?.(g); });

  if (tab === "video") {
    body.innerHTML = `<section class="slide demo-slide">${bg("v1")}<div class="shade"></div>
      <div class="rail">
        <button class="pfp">${hexAv(HOST.username)}</button>
        <button data-like>❤️<span id="dl">24.6K</span></button>
        <button>💬<span>1 204</span></button>
        <button>↗️<span>532</span></button>
        <button data-gift><span class="giftb">🎁</span></button>
      </div>
      <div class="info"><div class="author"><b class="uname">@${HOST.username}</b></div>
        <p class="caption">${esc(t("demoCaption"))} <span class="tag">#mbook</span> <span class="tag">#gifts</span></p></div></section>`;
    body.querySelector("[data-gift]").onclick = () => gift();
    body.querySelector("[data-like]").onclick = (e) => e.currentTarget.classList.toggle("on-like");
  }

  if (tab === "live") {
    body.innerHTML = `<div class="liveview demo-live">${bg("v2")}
      <div class="lhead"><div class="host">${hexAv(HOST.username)}<b>${esc(HOST.display_name)}</b><span class="lbadge">LIVE</span></div>
        <div class="viewers">👁 <span>1.2K</span></div></div>
      <div class="lchat" id="lc"></div><div class="hearts" id="lh"></div>
      <form class="lbar" id="lf"><input id="li" maxlength="200" placeholder="${t("sayHi")}" autocomplete="off">
        <button type="button" id="lgift">🎁</button><button type="button" id="lheart">❤️</button></form></div>`;
    const lc = $("#lc");
    const line = (html, cls = "") => {
      if (!lc) return;
      lc.insertAdjacentHTML("beforeend", `<div class="${cls}">${html}</div>`);
      while (lc.children.length > 40) lc.firstElementChild.remove();
      lc.scrollTop = lc.scrollHeight;
    };
    const heart = () => {
      const h = document.createElement("span");
      h.textContent = rnd(["❤️", "💜", "💙", "💖"]);
      h.style.left = 20 + Math.random() * 60 + "%";
      $("#lh")?.appendChild(h);
      setTimeout(() => h.remove(), 2000);
    };
    $("#lf").onsubmit = (e) => { e.preventDefault(); const v = $("#li").value.trim(); if (!v) return; $("#li").value = ""; line(`<b>${esc(S.me?.username || t("you"))}</b>${esc(v)}`); };
    $("#lheart").onclick = heart;
    $("#lgift").onclick = () => gift((g) => line(`<b>${esc(S.me?.username || t("you"))}</b>🎁 ${esc(g.name)} ${g.emoji}`, "g"));
    // the room is alive: people write, send hearts and gifts
    timers.push(setInterval(() => line(`<b>${rnd(BOTS)}</b>${esc(rnd(LINES))}`), 2200));
    timers.push(setInterval(heart, 900));
    timers.push(setInterval(() => {
      const r = Math.random();
      const pool = S.gifts.filter((g) => (r < 0.6 ? g.price < 100 : r < 0.88 ? g.price >= 100 && g.price < 1000 : g.price >= 1000));
      const g = rnd(pool), who = rnd(BOTS);
      line(`<b>${who}</b>🎁 ${esc(g.name)} ${g.emoji}`, "g");
      giftFx(g, { name: who, verb: t("sentV") }, 1);
    }, 6500));
    line(`<b>${HOST.username}</b>${esc(t("demoWelcome"))}`);
  }

  if (tab === "profile") {
    const tiles = ["v1", "v2", "v3", "v4", "v1", "v3", "v2", "v4", "v1"];
    body.innerHTML = `<div class="page demo-prof">
      <div class="demo-head">${hexAv(HOST.username)}<h2>${esc(HOST.display_name)}</h2><small class="muted">@${HOST.username}</small>
        <div class="demo-stats"><span><b>248</b>${t("followingCount")}</span><span><b>58.2K</b>${t("followers")}</span><span><b>1.4M</b>${t("likes")}</span></div>
        <div class="demo-acts"><button class="btn primary sm">${t("follow")}</button><button class="btn sm" data-gift>🎁 ${t("sendGift")}</button></div></div>
      <div class="demo-grid">${tiles.map((k, i) => `<div class="demo-tile">${bg(k)}<small>▶ ${(i + 2) * 3}.${i}K</small></div>`).join("")}</div></div>`;
    body.querySelector("[data-gift]").onclick = () => gift();
  }
}
