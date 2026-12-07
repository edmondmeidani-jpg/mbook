// Mbook – GPS friend finder: only mutual followers, only when the person switches it on, ~100 m precision
import { sb, S, t, $, $$, view, esc, ago, ICON, avatarHtml, toast, loginWall, errText, uid, openChatWith } from "./core.js";

const PROF = "id, username, display_name, avatar_url, verified";
function km(a, b) {
  const R = 6371, r = (x) => (x * Math.PI) / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function bearing(a, b) {
  const r = (x) => (x * Math.PI) / 180;
  const y = Math.sin(r(b.lng - a.lng)) * Math.cos(r(b.lat));
  const x = Math.cos(r(a.lat)) * Math.sin(r(b.lat)) - Math.sin(r(a.lat)) * Math.cos(r(b.lat)) * Math.cos(r(b.lng - a.lng));
  return Math.atan2(y, x);
}
const fmtKm = (d) => (d < 1 ? Math.max(100, Math.round(d * 10) * 100) + " m" : d < 10 ? d.toFixed(1) + " km" : Math.round(d) + " km");
function position() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error("geo"));
    navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }), rej, { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 });
  });
}

export async function pageFriends() {
  if (!S.session) return loginWall(t("friendFinder"));
  const me = uid();
  view().innerHTML = `<div class="page"><div class="ptitle">${t("friendFinder").toUpperCase()}</div><div id="ff"><div class="spinner"></div></div></div>`;
  const [fol, locs] = await Promise.all([
    sb.from("follows").select("follower_id").eq("following_id", me).limit(2000),
    sb.from("locations").select("*"),
  ]);
  const ff = $("#ff");
  if (!ff) return;
  if (locs.error) { ff.innerHTML = `<p class="muted" style="text-align:center;padding:30px">${esc(errText(locs.error))}</p>`; return; }
  const followers = new Set((fol.data || []).map((r) => r.follower_id));
  const mutualIds = [...S.followingIds].filter((id) => followers.has(id));
  const { data: profs } = mutualIds.length ? await sb.from("profiles").select(PROF).in("id", mutualIds.slice(0, 300)) : { data: [] };
  const mine = (locs.data || []).find((l) => l.user_id === me);
  const sharing = !!mine?.sharing;
  let here = mine ? { lat: mine.lat, lng: mine.lng } : null;
  if (sharing) {
    // keep my point fresh while the page is open
    position().then(async (p) => { await sb.from("locations").upsert({ user_id: me, lat: p.lat, lng: p.lng, sharing: true }); }).catch(() => {});
  }
  const byId = Object.fromEntries((profs || []).map((p) => [p.id, p]));
  const friends = (locs.data || []).filter((l) => l.user_id !== me && l.sharing && byId[l.user_id])
    .map((l) => ({ ...l, p: byId[l.user_id], d: here ? km(here, l) : null }))
    .sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9));
  const notSharing = (profs || []).filter((p) => !friends.some((f) => f.user_id === p.id));
  const maxD = Math.max(0.5, ...friends.map((f) => f.d || 0));

  const dots = here ? friends.slice(0, 12).map((f) => {
    const a = bearing(here, f), r = 12 + 34 * Math.sqrt((f.d || 0) / maxD);
    return `<a class="fr" href="#/u/${esc(f.p.username)}" style="left:${50 + r * Math.sin(a)}%;top:${50 - r * Math.cos(a)}%">${avatarHtml(f.p)}</a>`;
  }).join("") : "";
  ff.innerHTML = `
    <div class="radar"><div class="me" style="left:50%;top:50%">${avatarHtml(S.me)}</div>${dots}</div>
    <div class="card ffcard">
      <div class="fft">${friends[0] ? `${esc(friends[0].p.display_name || friends[0].p.username)} ${t("isAway")}<b class="dist">${friends[0].d != null ? fmtKm(friends[0].d) : "?"}</b> ${t("awayFromYou")}` : t("noFriendsLoc")}</div>
      <div class="ffb"><button class="btn" id="reqLoc">${t("requestLoc")}</button><button class="btn primary" id="shareNow">${sharing ? "✓ " : ""}${t("shareMyLoc")}</button></div>
    </div>
    <div class="card">
      <div class="row"><span class="grow"><b>${sharing ? "🟢 " + t("youAreSharing") : t("shareLoc")}</b></span><button class="toggle ${sharing ? "on" : ""}" id="sh"></button></div>
      <p class="muted" style="margin:8px 0 0;font-size:13px">${t("locInfo")}</p>
    </div>
    <div class="section-t">${t("mutualFriends")}</div>
    ${friends.map((f) => `<div class="lrow"><a href="#/u/${esc(f.p.username)}">${avatarHtml(f.p)}</a><div class="grow"><div class="t1">${esc(f.p.display_name || f.p.username)}</div>
        <div class="t2">${f.d != null ? `<span class="dist">${fmtKm(f.d)}</span> ${t("away")} · ` : ""}${ago(f.updated_at)}</div></div>
        <a class="btn sm" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${f.lat}&mlon=${f.lng}#map=15/${f.lat}/${f.lng}">${ICON.pin}</a>
        <button class="btn sm" data-chat="${f.user_id}">${ICON.msg}</button></div>`).join("")}
    ${notSharing.map((p) => `<div class="lrow"><a href="#/u/${esc(p.username)}">${avatarHtml(p)}</a><div class="grow"><div class="t1">${esc(p.display_name || p.username)}</div><div class="t2">@${esc(p.username)}</div></div>
        <button class="btn sm" data-ask="${p.id}">📍 ${t("askLoc")}</button></div>`).join("")}
    ${!friends.length && !notSharing.length ? `<p class="muted" style="text-align:center;padding:16px">${t("noFriendsLoc")}</p>` : ""}`;

  $("#sh").onclick = async () => {
    const btn = $("#sh");
    btn.disabled = true;
    try {
      if (sharing) {
        const { error } = await sb.from("locations").delete().eq("user_id", me);
        if (error) throw error;
      } else {
        let p;
        try { p = await position(); } catch { throw new Error(t("locDenied")); }
        const { error } = await sb.from("locations").upsert({ user_id: me, lat: p.lat, lng: p.lng, sharing: true });
        if (error) throw error;
      }
      pageFriends();
    } catch (e) {
      toast(errText(e));
      btn.disabled = false;
    }
  };
  $$("[data-ask]").forEach((b) => (b.onclick = () => openChatWith(b.dataset.ask, t("askLocMsg"))));
  $("#reqLoc").onclick = () => { const p = notSharing[0] || friends[0]?.p; p ? openChatWith(p.id, t("askLocMsg")) : toast(t("noFriendsLoc")); };
  $("#shareNow").onclick = () => { if (!sharing) $("#sh").click(); };
  $$("[data-chat]").forEach((b) => (b.onclick = () => openChatWith(b.dataset.chat)));
}
