// Mbook – Market: people sell things to each other and talk in Messages
import { sb, S, t, $, $$, view, esc, ago, ICON, verifiedBadge, avatarHtml, toast, loginWall, errText, uid, publicUrl, uploadWithProgress, imageJpeg, openChatWith } from "./core.js";

const CATS = [["all", "🛍️"], ["electronics", "📱"], ["fashion", "👟"], ["home", "🏠"], ["cars", "🚗"], ["sport", "⚽"], ["other", "📦"]];
const emojiOf = (c) => (CATS.find((x) => x[0] === c) || CATS[6])[1];
const SEL = "*, seller:profiles!listings_seller_id_fkey(id, username, display_name, avatar_url, verified)";
export const money = (n, cur) => {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency: cur || "EUR", maximumFractionDigits: Number(n) % 1 ? 2 : 0 }).format(n); }
  catch { return n + " " + cur; }
};

export async function pageMarket() {
  let cat = sessionStorage.getItem("mbook.mcat") || "all";
  view().innerHTML = `<div class="page"><div class="ptitle neon-t" style="font-size:20px">${t("market").toUpperCase()}</div>
    <div class="row"><label class="search grow">${ICON.search}<input id="mq" placeholder="${t("marketSearch")}" autocomplete="off"></label><a class="hbtn" href="#/sell" title="${t("sellItem")}">${ICON.plus}</a></div>
    <div class="mcats">${CATS.slice(1).map(([c, e]) => `<button data-c="${c}" class="${cat === c ? "on" : ""}"><span class="ci">${e}</span>${t("mcat_" + c)}</button>`).join("")}</div>
    <div class="section-t">${t("popularNow")}<button data-c="all">${t("seeAll")}</button></div>
    <div id="ml"><div class="spinner"></div></div></div>`;
  const run = async () => {
    const ml = $("#ml");
    ml.innerHTML = '<div class="spinner"></div>';
    let q = sb.from("listings").select(SEL).order("sold").order("created_at", { ascending: false }).limit(60);
    if (cat !== "all") q = q.eq("category", cat);
    const term = $("#mq").value.trim().replace(/[%_,()*]/g, "");
    if (term) q = q.or(`title.ilike.%${term}%,description.ilike.%${term}%,city.ilike.%${term}%`);
    const { data, error } = await q;
    if (!$("#ml")) return;
    if (error) { ml.innerHTML = `<p class="muted" style="text-align:center;padding:30px">${esc(errText(error))}</p>`; return; }
    // as in the design: a row of popular items, then everything (a search or a category shows the grid only)
    const plain = cat === "all" && !term && (data || []).length > 4;
    ml.innerHTML = (data || []).length ? (plain ? `<div class="mrow">${data.slice(0, 8).map(card).join("")}</div><div class="section-t">${t("allItems")}</div><div class="mgrid">${data.slice(8).map(card).join("") || ""}</div>` : `<div class="mgrid">${data.map(card).join("")}</div>`)
      : `<div style="text-align:center;padding:30px"><div style="font-size:54px">🛍️</div><p class="muted">${t("noItems")}</p><a class="btn primary" href="#/sell">${t("sellItem")}</a></div>`;
  };
  $$("[data-c]").forEach((b) => (b.onclick = () => {
    cat = b.dataset.c === cat ? "all" : b.dataset.c;
    sessionStorage.setItem("mbook.mcat", cat);
    $$(".mcats [data-c]").forEach((x) => x.classList.toggle("on", x.dataset.c === cat));
    run();
  }));
  let tm;
  $("#mq").oninput = () => { clearTimeout(tm); tm = setTimeout(run, 350); };
  run();
}
function card(l) {
  return `<a class="mitem" href="#/market/${l.id}"><div class="ph" style="${l.photo_url ? `background-image:url('${esc(l.photo_url)}')` : ""}">${l.photo_url ? "" : emojiOf(l.category)}${l.sold ? `<span class="sold">${t("soldL")}</span>` : ""}</div>
    <div class="i"><b>${esc(l.title)}</b><span>${money(l.price, l.currency)}</span><small>${l.city ? esc(l.city) + " · " : ""}${ago(l.created_at)}</small></div></a>`;
}

export async function pageListing(id) {
  view().innerHTML = '<div class="page"><div class="spinner"></div></div>';
  const { data: l, error } = await sb.from("listings").select(SEL).eq("id", id).maybeSingle();
  if (error || !l) { view().innerHTML = `<div class="empty"><div><b>${t("market")}</b>${esc(error ? errText(error) : t("noResults"))}</div></div>`; return; }
  const mine = l.seller_id === uid();
  view().innerHTML = `<div class="page mdetail"><div class="ptitle"><button class="l hbtn" onclick="history.back()">${ICON.back}</button>${t("market").toUpperCase()}</div>
    <div class="ph" style="${l.photo_url ? `background-image:url('${esc(l.photo_url)}')` : ""}">${l.photo_url ? "" : emojiOf(l.category)}</div>
    <div class="row"><div class="grow"><h2 style="margin:0">${esc(l.title)}</h2><div class="muted">${emojiOf(l.category)} ${t("mcat_" + l.category)}${l.city ? " · 📍 " + esc(l.city) : ""} · ${ago(l.created_at)}</div></div>
      <div class="price neon-t">${money(l.price, l.currency)}</div></div>
    ${l.sold ? `<p><span class="lbadge" style="background:#444">${t("soldL")}</span></p>` : ""}
    ${l.description ? `<p style="white-space:pre-wrap;line-height:1.5">${esc(l.description)}</p>` : ""}
    <a class="lrow card" href="#/u/${esc(l.seller?.username)}" style="padding:10px 12px;margin:12px 0">${avatarHtml(l.seller)}<div class="grow"><div class="t1">${esc(l.seller?.display_name || l.seller?.username)} ${l.seller?.verified ? verifiedBadge : ""}</div><div class="t2">@${esc(l.seller?.username)}</div></div><span class="chev">${ICON.chev}</span></a>
    ${mine ? `<div class="row"><button class="btn grow" id="sold">${l.sold ? "↺" : "✓ " + t("markSold")}</button><button class="btn danger" id="del">${t("delete")}</button></div>`
           : `<button class="btn primary block" id="ct">${ICON.msg}${t("contactSeller")}</button>`}
  </div>`;
  $("#ct")?.addEventListener("click", () => openChatWith(l.seller_id, t("interested").replace("{x}", l.title)));
  $("#sold")?.addEventListener("click", async () => {
    const { error: e } = await sb.from("listings").update({ sold: !l.sold }).eq("id", l.id);
    if (e) return toast(errText(e));
    pageListing(l.id);
  });
  $("#del")?.addEventListener("click", async () => {
    if (!confirm(t("sureDelete"))) return;
    const { error: e } = await sb.from("listings").delete().eq("id", l.id);
    if (e) return toast(errText(e));
    location.hash = "#/market";
  });
}

export function pageSell() {
  if (!S.session) return loginWall(t("sellItem"));
  view().innerHTML = `<div class="page"><div class="ptitle"><button class="l hbtn" onclick="history.back()">${ICON.back}</button>${t("sellItem").toUpperCase()}</div>
    <input type="file" id="sf" accept="image/*" hidden>
    <label class="drop" for="sf" id="sd" style="aspect-ratio:16/10;background-size:cover;background-position:center">${ICON.camera}<b>${t("addPhoto")}</b></label>
    <div style="height:14px"></div>
    <label class="field"><span>${t("title")}</span><input id="st" maxlength="80" placeholder="iPhone 15 Pro"></label>
    <div class="row"><label class="field grow"><span>${t("price")}</span><input id="sp" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0"></label>
      <label class="field" style="width:110px"><span>&nbsp;</span><select id="sc">${["EUR", "ALL", "USD", "GBP", "CHF"].map((c) => `<option>${c}</option>`).join("")}</select></label></div>
    <div class="row"><label class="field grow"><span>${t("category")}</span><select id="sk">${CATS.slice(1).map(([c, e]) => `<option value="${c}">${e} ${t("mcat_" + c)}</option>`).join("")}</select></label>
      <label class="field grow"><span>${t("city")}</span><input id="sy" maxlength="60" placeholder="Tiranë"></label></div>
    <label class="field"><span>${t("description")}</span><textarea id="sx" maxlength="1000"></textarea></label>
    <div class="progress" hidden id="sprog"><i></i></div>
    <div class="err" id="se"></div>
    <button class="btn primary block" id="spub">${t("publishItem")}</button></div>`;
  let photo = null;
  $("#sf").onchange = async () => {
    const f = $("#sf").files[0];
    if (!f) return;
    photo = await imageJpeg(f, 1080, false);
    const d = $("#sd");
    d.style.backgroundImage = `url('${URL.createObjectURL(photo)}')`;
    d.innerHTML = "";
  };
  $("#spub").onclick = async () => {
    const title = $("#st").value.trim(), price = parseFloat($("#sp").value);
    if (title.length < 2) return ($("#se").textContent = t("title") + " ?");
    if (!(price >= 0)) return ($("#se").textContent = t("price") + " ?");
    const btn = $("#spub");
    btn.disabled = true;
    try {
      let photo_url = "";
      if (photo) {
        $("#sprog").hidden = false;
        const path = `${uid()}/market-${Date.now()}.jpg`;
        await uploadWithProgress("avatars", path, photo, (p) => ($("#sprog i").style.width = Math.round(p * 100) + "%"));
        photo_url = publicUrl("avatars", path);
      }
      const { data, error } = await sb.from("listings").insert({
        seller_id: uid(), title, price, currency: $("#sc").value, category: $("#sk").value, city: $("#sy").value.trim(), description: $("#sx").value.trim(), photo_url,
      }).select("id").single();
      if (error) throw error;
      location.hash = "#/market/" + data.id;
    } catch (e) {
      $("#se").textContent = errText(e);
      btn.disabled = false;
    }
  };
}
