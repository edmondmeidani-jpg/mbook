// Mbook – DEMO: try the gifts on a video, a live and a profile without an account and without spending anything.
// Everything here is local to this screen: 10 000 demo coins, made-up people, nothing is saved.
import { S, t, $, view, esc, ICON } from "./core.js";
import { giftFx, gImg } from "./gifts.js";
import { openGiftSheet } from "./social.js";

export const DEMO_GIFTS = [{"id": "pirate", "name": "Pirate Flag", "emoji": "🏴‍☠️", "price": 1, "cat": "pirates", "sort": 1}, {"id": "coin", "name": "Golden Coin", "emoji": "🪙", "price": 2, "cat": "pirates", "sort": 2}, {"id": "skull", "name": "Skull", "emoji": "💀", "price": 3, "cat": "pirates", "sort": 3}, {"id": "anchor", "name": "Anchor", "emoji": "⚓", "price": 5, "cat": "pirates", "sort": 4}, {"id": "compass", "name": "Sea Compass", "emoji": "🧭", "price": 8, "cat": "pirates", "sort": 5}, {"id": "dagger", "name": "Pirate Dagger", "emoji": "🗡️", "price": 10, "cat": "pirates", "sort": 6}, {"id": "parrot", "name": "Parrot", "emoji": "🦜", "price": 15, "cat": "pirates", "sort": 7}, {"id": "scroll", "name": "Map Scroll", "emoji": "📜", "price": 20, "cat": "pirates", "sort": 8}, {"id": "rumbottle", "name": "Message in Bottle", "emoji": "🍾", "price": 25, "cat": "pirates", "sort": 9}, {"id": "octopus", "name": "Kraken", "emoji": "🐙", "price": 30, "cat": "pirates", "sort": 10}, {"id": "island", "name": "Skull Island", "emoji": "🏝️", "price": 40, "cat": "pirates", "sort": 11}, {"id": "swords", "name": "Crossed Swords", "emoji": "⚔️", "price": 50, "cat": "pirates", "sort": 12}, {"id": "ringbuoy", "name": "Life Ring", "emoji": "🛟", "price": 60, "cat": "pirates", "sort": 13}, {"id": "oldkey", "name": "Old Key", "emoji": "🗝️", "price": 100, "cat": "pirates", "sort": 14}, {"id": "pearl", "name": "Ocean Pearl", "emoji": "🦪", "price": 250, "cat": "pirates", "sort": 15}, {"id": "sailboat", "name": "Sailboat", "emoji": "⛵", "price": 300, "cat": "pirates", "sort": 16}, {"id": "money", "name": "Treasure", "emoji": "💰", "price": 700, "cat": "pirates", "sort": 17}, {"id": "shark", "name": "Shark", "emoji": "🦈", "price": 1500, "cat": "pirates", "sort": 18}, {"id": "ship", "name": "Pirate Ship", "emoji": "🚢", "price": 3000, "cat": "pirates", "sort": 19}, {"id": "worldmap", "name": "Treasure Map", "emoji": "🗺️", "price": 5000, "cat": "pirates", "sort": 20}, {"id": "bell", "name": "Royal Bell", "emoji": "🔔", "price": 5, "cat": "royal", "sort": 21}, {"id": "medal3", "name": "Bronze Medal", "emoji": "🥉", "price": 10, "cat": "royal", "sort": 22}, {"id": "medal2", "name": "Silver Medal", "emoji": "🥈", "price": 20, "cat": "royal", "sort": 23}, {"id": "gloves", "name": "Royal Gloves", "emoji": "🧤", "price": 30, "cat": "royal", "sort": 24}, {"id": "tophat", "name": "Top Hat", "emoji": "🎩", "price": 40, "cat": "royal", "sort": 25}, {"id": "medal1", "name": "Gold Medal", "emoji": "🥇", "price": 50, "cat": "royal", "sort": 26}, {"id": "rosette", "name": "Royal Rosette", "emoji": "🏵️", "price": 80, "cat": "royal", "sort": 27}, {"id": "military", "name": "Honor Medal", "emoji": "🎖️", "price": 120, "cat": "royal", "sort": 28}, {"id": "sportsmedal", "name": "Champion Medal", "emoji": "🏅", "price": 150, "cat": "royal", "sort": 29}, {"id": "trophy", "name": "Trophy", "emoji": "🏆", "price": 300, "cat": "royal", "sort": 30}, {"id": "diamond", "name": "Diamond", "emoji": "💎", "price": 500, "cat": "royal", "sort": 31}, {"id": "watch", "name": "Luxury Watch", "emoji": "⌚", "price": 800, "cat": "royal", "sort": 32}, {"id": "ring", "name": "Diamond Ring", "emoji": "💍", "price": 1000, "cat": "royal", "sort": 33}, {"id": "crown", "name": "Golden Crown", "emoji": "👑", "price": 2000, "cat": "royal", "sort": 34}, {"id": "prince", "name": "Prince", "emoji": "🤴", "price": 2500, "cat": "royal", "sort": 35}, {"id": "princess", "name": "Princess", "emoji": "👸", "price": 2500, "cat": "royal", "sort": 36}, {"id": "king", "name": "King", "emoji": "🫅", "price": 4000, "cat": "royal", "sort": 37}, {"id": "palace", "name": "Golden Palace", "emoji": "🏯", "price": 6000, "cat": "royal", "sort": 38}, {"id": "vault", "name": "Royal Vault", "emoji": "🔐", "price": 7000, "cat": "royal", "sort": 39}, {"id": "castle", "name": "Royal Castle", "emoji": "🏰", "price": 10000, "cat": "royal", "sort": 40}, {"id": "wand", "name": "Magic Wand", "emoji": "🪄", "price": 1, "cat": "magic", "sort": 41}, {"id": "stars", "name": "Star", "emoji": "⭐", "price": 3, "cat": "magic", "sort": 42}, {"id": "glowstar", "name": "Glowing Star", "emoji": "🌟", "price": 8, "cat": "magic", "sort": 43}, {"id": "candle", "name": "Magic Candle", "emoji": "🕯️", "price": 10, "cat": "magic", "sort": 44}, {"id": "comet", "name": "Comet", "emoji": "☄️", "price": 15, "cat": "magic", "sort": 45}, {"id": "potion", "name": "Potion", "emoji": "🧪", "price": 20, "cat": "magic", "sort": 46}, {"id": "crescent", "name": "Crescent Moon", "emoji": "🌙", "price": 25, "cat": "magic", "sort": 47}, {"id": "moon", "name": "Full Moon", "emoji": "🌕", "price": 30, "cat": "magic", "sort": 48}, {"id": "owl", "name": "Wise Owl", "emoji": "🦉", "price": 40, "cat": "magic", "sort": 49}, {"id": "ghost", "name": "Ghost", "emoji": "👻", "price": 60, "cat": "magic", "sort": 50}, {"id": "rainbow", "name": "Rainbow", "emoji": "🌈", "price": 100, "cat": "magic", "sort": 51}, {"id": "music", "name": "Music Box", "emoji": "🎶", "price": 120, "cat": "magic", "sort": 52}, {"id": "star", "name": "Star Fall", "emoji": "🌠", "price": 200, "cat": "magic", "sort": 53}, {"id": "elf", "name": "Elf", "emoji": "🧝", "price": 300, "cat": "magic", "sort": 54}, {"id": "fairy", "name": "Fairy", "emoji": "🧚", "price": 400, "cat": "magic", "sort": 55}, {"id": "mage", "name": "Wizard", "emoji": "🧙", "price": 500, "cat": "magic", "sort": 56}, {"id": "genie", "name": "Genie", "emoji": "🧞", "price": 800, "cat": "magic", "sort": 57}, {"id": "planet", "name": "Planet", "emoji": "🪐", "price": 2500, "cat": "magic", "sort": 58}, {"id": "unicorn", "name": "Unicorn", "emoji": "🦄", "price": 3000, "cat": "magic", "sort": 59}, {"id": "galaxy", "name": "Galaxy", "emoji": "🌌", "price": 4000, "cat": "magic", "sort": 60}, {"id": "biceps", "name": "Power", "emoji": "💪", "price": 1, "cat": "warriors", "sort": 61}, {"id": "boxing", "name": "Boxing Glove", "emoji": "🥊", "price": 3, "cat": "warriors", "sort": 62}, {"id": "shield", "name": "Shield", "emoji": "🛡️", "price": 5, "cat": "warriors", "sort": 63}, {"id": "fire", "name": "Fire", "emoji": "🔥", "price": 8, "cat": "warriors", "sort": 64}, {"id": "bow", "name": "Bow & Arrow", "emoji": "🏹", "price": 10, "cat": "warriors", "sort": 65}, {"id": "axe", "name": "Battle Axe", "emoji": "🪓", "price": 20, "cat": "warriors", "sort": 66}, {"id": "hammer", "name": "War Hammer", "emoji": "🔨", "price": 30, "cat": "warriors", "sort": 67}, {"id": "thunder", "name": "Thunder Cloud", "emoji": "🌩️", "price": 40, "cat": "warriors", "sort": 68}, {"id": "spider", "name": "Spider", "emoji": "🕷️", "price": 50, "cat": "warriors", "sort": 69}, {"id": "scorpion", "name": "Scorpion", "emoji": "🦂", "price": 60, "cat": "warriors", "sort": 70}, {"id": "horse", "name": "War Horse", "emoji": "🐎", "price": 200, "cat": "warriors", "sort": 71}, {"id": "zombie", "name": "Zombie", "emoji": "🧟", "price": 250, "cat": "warriors", "sort": 72}, {"id": "ninja", "name": "Ninja", "emoji": "🥷", "price": 300, "cat": "warriors", "sort": 73}, {"id": "vampire", "name": "Vampire", "emoji": "🧛", "price": 350, "cat": "warriors", "sort": 74}, {"id": "alien", "name": "Alien", "emoji": "👽", "price": 400, "cat": "warriors", "sort": 75}, {"id": "robot", "name": "Robot", "emoji": "🤖", "price": 500, "cat": "warriors", "sort": 76}, {"id": "tornado", "name": "Tornado", "emoji": "🌪️", "price": 800, "cat": "warriors", "sort": 77}, {"id": "volcano", "name": "Volcano", "emoji": "🌋", "price": 1500, "cat": "warriors", "sort": 78}, {"id": "sauropod", "name": "Dino Giant", "emoji": "🦕", "price": 2000, "cat": "warriors", "sort": 79}, {"id": "trex", "name": "T-Rex", "emoji": "🦖", "price": 5000, "cat": "warriors", "sort": 80}, {"id": "butterfly", "name": "Butterfly", "emoji": "🦋", "price": 1, "cat": "animals", "sort": 81}, {"id": "turtle", "name": "Turtle", "emoji": "🐢", "price": 5, "cat": "animals", "sort": 82}, {"id": "fox", "name": "Fox", "emoji": "🦊", "price": 10, "cat": "animals", "sort": 83}, {"id": "panda", "name": "Panda", "emoji": "🐼", "price": 20, "cat": "animals", "sort": 84}, {"id": "flamingo", "name": "Flamingo", "emoji": "🦩", "price": 30, "cat": "animals", "sort": 85}, {"id": "swan", "name": "Swan", "emoji": "🦢", "price": 40, "cat": "animals", "sort": 86}, {"id": "monkey", "name": "Monkey", "emoji": "🐒", "price": 50, "cat": "animals", "sort": 87}, {"id": "dolphin", "name": "Dolphin", "emoji": "🐬", "price": 60, "cat": "animals", "sort": 88}, {"id": "snake", "name": "Snake", "emoji": "🐍", "price": 80, "cat": "animals", "sort": 89}, {"id": "babywhale", "name": "Baby Whale", "emoji": "🐳", "price": 120, "cat": "animals", "sort": 90}, {"id": "peacock", "name": "Peacock", "emoji": "🦚", "price": 150, "cat": "animals", "sort": 91}, {"id": "crocodile", "name": "Crocodile", "emoji": "🐊", "price": 250, "cat": "animals", "sort": 92}, {"id": "eagle", "name": "Eagle", "emoji": "🦅", "price": 500, "cat": "animals", "sort": 93}, {"id": "tiger", "name": "Tiger", "emoji": "🐅", "price": 1000, "cat": "animals", "sort": 94}, {"id": "phoenix", "name": "Phoenix", "emoji": "🐦‍🔥", "price": 4000, "cat": "animals", "sort": 95}, {"id": "lion", "name": "Lion King", "emoji": "🦁", "price": 6000, "cat": "animals", "sort": 96}, {"id": "gorilla", "name": "King Gorilla", "emoji": "🦍", "price": 9000, "cat": "animals", "sort": 97}, {"id": "wolf", "name": "Golden Wolf", "emoji": "🐺", "price": 12000, "cat": "animals", "sort": 98}, {"id": "whale", "name": "Ocean Whale", "emoji": "🐋", "price": 15000, "cat": "animals", "sort": 99}, {"id": "dragon", "name": "Fire Dragon", "emoji": "🐉", "price": 20000, "cat": "animals", "sort": 100}, {"id": "banknote", "name": "Cash", "emoji": "💵", "price": 1, "cat": "luxury", "sort": 101}, {"id": "moneywings", "name": "Flying Money", "emoji": "💸", "price": 10, "cat": "luxury", "sort": 102}, {"id": "wine", "name": "Wine", "emoji": "🍷", "price": 15, "cat": "luxury", "sort": 103}, {"id": "card", "name": "Gold Card", "emoji": "💳", "price": 20, "cat": "luxury", "sort": 104}, {"id": "champagne", "name": "Champagne", "emoji": "🥂", "price": 30, "cat": "luxury", "sort": 105}, {"id": "headphone", "name": "Headphones", "emoji": "🎧", "price": 40, "cat": "luxury", "sort": 106}, {"id": "microphone", "name": "Studio Mic", "emoji": "🎙️", "price": 50, "cat": "luxury", "sort": 107}, {"id": "guitar", "name": "Guitar", "emoji": "🎸", "price": 60, "cat": "luxury", "sort": 108}, {"id": "violin", "name": "Violin", "emoji": "🎻", "price": 70, "cat": "luxury", "sort": 109}, {"id": "scooter", "name": "Scooter", "emoji": "🛵", "price": 100, "cat": "luxury", "sort": 110}, {"id": "motorcycle", "name": "Motorbike", "emoji": "🏍️", "price": 300, "cat": "luxury", "sort": 111}, {"id": "speedboat", "name": "Speedboat", "emoji": "🚤", "price": 600, "cat": "luxury", "sort": 112}, {"id": "smallplane", "name": "Small Plane", "emoji": "🛩️", "price": 900, "cat": "luxury", "sort": 113}, {"id": "helicopter", "name": "Helicopter", "emoji": "🚁", "price": 1200, "cat": "luxury", "sort": 114}, {"id": "rocket", "name": "Rocket", "emoji": "🚀", "price": 1500, "cat": "luxury", "sort": 115}, {"id": "penthouse", "name": "Skyline Penthouse", "emoji": "🌆", "price": 3000, "cat": "luxury", "sort": 116}, {"id": "jet", "name": "Private Jet", "emoji": "✈️", "price": 5000, "cat": "luxury", "sort": 117}, {"id": "car", "name": "Sports Car", "emoji": "🏎️", "price": 7000, "cat": "luxury", "sort": 118}, {"id": "yacht", "name": "Luxury Yacht", "emoji": "🛥️", "price": 8000, "cat": "luxury", "sort": 119}, {"id": "cruise", "name": "Cruise Ship", "emoji": "🛳️", "price": 9000, "cat": "luxury", "sort": 120}, {"id": "rose", "name": "Rose", "emoji": "🌹", "price": 1, "cat": "love", "sort": 121}, {"id": "kiss", "name": "Kiss", "emoji": "💋", "price": 2, "cat": "love", "sort": 122}, {"id": "tulip", "name": "Tulip", "emoji": "🌷", "price": 3, "cat": "love", "sort": 123}, {"id": "heart", "name": "Heart", "emoji": "❤️", "price": 5, "cat": "love", "sort": 124}, {"id": "sunflower", "name": "Sunflower", "emoji": "🌻", "price": 8, "cat": "love", "sort": 125}, {"id": "letter", "name": "Love Letter", "emoji": "💌", "price": 10, "cat": "love", "sort": 126}, {"id": "confetti", "name": "Confetti", "emoji": "🎉", "price": 15, "cat": "love", "sort": 127}, {"id": "balloon", "name": "Balloon", "emoji": "🎈", "price": 20, "cat": "love", "sort": 128}, {"id": "sparkling", "name": "Sparkling Heart", "emoji": "💖", "price": 25, "cat": "love", "sort": 129}, {"id": "choco", "name": "Chocolate Box", "emoji": "🍫", "price": 30, "cat": "love", "sort": 130}, {"id": "revolving", "name": "Revolving Hearts", "emoji": "💞", "price": 35, "cat": "love", "sort": 131}, {"id": "flyheart", "name": "Flying Heart", "emoji": "💝", "price": 40, "cat": "love", "sort": 132}, {"id": "giftbox", "name": "Gift Box", "emoji": "🎁", "price": 45, "cat": "love", "sort": 133}, {"id": "teddy", "name": "Teddy Bear", "emoji": "🧸", "price": 50, "cat": "love", "sort": 134}, {"id": "cake", "name": "Birthday Cake", "emoji": "🎂", "price": 60, "cat": "love", "sort": 135}, {"id": "cupid", "name": "Cupid Arrow", "emoji": "💘", "price": 80, "cat": "love", "sort": 136}, {"id": "bouquet", "name": "Flower Basket", "emoji": "💐", "price": 100, "cat": "love", "sort": 137}, {"id": "globe", "name": "Snow Globe", "emoji": "☃️", "price": 150, "cat": "love", "sort": 138}, {"id": "heartfire", "name": "Heart on Fire", "emoji": "❤️‍🔥", "price": 200, "cat": "love", "sort": 139}, {"id": "fireworks", "name": "Fireworks", "emoji": "🎆", "price": 300, "cat": "love", "sort": 140}];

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
  view().innerHTML = `<div class="demo ${tab}">
    <div class="demo-top"><b>DEMO</b>${tabs.map(([k, l]) => `<a href="#/demo/${k}" class="${k === tab ? "on" : ""}">${l}</a>`).join("")}
      <span class="demo-coins" id="dco">🪙 ${S.demoCoins.toLocaleString()}</span></div>
    <div id="demoBody" class="demo-body"></div></div>`;
  const body = $("#demoBody");
  const coins = () => { const c = $("#dco"); if (c) c.textContent = "🪙 " + S.demoCoins.toLocaleString(); };
  const gift = (onSent) => openGiftSheet(HOST, null, (g) => { coins(); onSent?.(g); });

  if (tab === "video") {
    // the same screen as the home feed: avatar with +, like, comment, share, save, the gift
    body.innerHTML = `<div class="feed"><section class="slide demo-slide">${bg("v1")}<div class="shade"></div>
      <div class="rail">
        <button class="pfp">${hexAv(HOST.username)}<i>+</i></button>
        <button data-like>${ICON.heart}<span>24.6K</span></button>
        <button>${ICON.comment}<span>1,204</span></button>
        <button>${ICON.share}<span>532</span></button>
        <button>${ICON.save}<span>411</span></button>
        <button data-gift><span class="giftb">${gImg({ id: "giftbox", emoji: "🎁" })}</span></button>
      </div>
      <div class="info"><div class="author"><span class="uname">@${HOST.username} ✓</span><button class="follow-btn">${t("follow")}</button></div>
        <p class="caption">${esc(t("demoCaption"))} <span class="tag">#mbook</span> <span class="tag">#gifts</span></p>
        <div class="sound">${ICON.note}<span>${t("original")} – Mbook</span></div></div></section></div>`;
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
