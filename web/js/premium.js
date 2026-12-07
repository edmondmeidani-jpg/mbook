// Mbook – Premium page (what Premium gives; subscriptions open later)
import { t, view, ICON } from "./core.js";

export function pagePremium() {
  const perks = [["crown", "pr1"], ["shield", "pr2"], ["wallet", "pr3"], ["gift", "pr4"], ["video", "pr5"], ["help", "pr6"]];
  view().innerHTML = `<div class="page premium">
    <div class="ptitle"><button class="l hbtn" onclick="history.back()">${ICON.back}</button>PREMIUM</div>
    <div class="prem-hero"><span class="prem-crown">${ICON.crown}</span><h2>${t("premiumTitle")}</h2><p class="muted">${t("premiumSub")}</p></div>
    <div class="card" style="padding:6px">${perks.map(([ic, k]) => `<div class="srow"><span class="pic">${ICON[ic] || ""}</span><span class="grow">${t(k)}</span>✓</div>`).join("")}</div>
    <div class="prem-plans">
      <div class="plan"><b>4,99 €</b><small>/ ${t("month")}</small></div>
      <div class="plan best"><i>-33%</i><b>39,99 €</b><small>/ ${t("year")}</small></div>
    </div>
    <button class="btn primary block" disabled>${t("premiumSoon")}</button>
  </div>`;
}
