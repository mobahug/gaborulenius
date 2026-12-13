import { chapters } from "../content/chapters";
import { details } from "../content/routes";
import type { Messages } from "../content/messages";
import { icon } from "./icons";
import { pad } from "./components";

export function menu(t: Messages, read: boolean) {
  const links = Object.entries(details);
  const rows = chapters
    .map(({ id, title, place }, i) => {
      const parts = links.filter(
        ([key, item]) => item.stop === id && key !== "explorer-details",
      );
      const more = parts.length > 0;
      const label = t[title];
      const toggle = more
        ? `<button class="show-parts" aria-expanded="false" aria-controls="parts-${id}" data-label="${label}" aria-label="${t.navShowParts.replace("{section}", label)}">${icon("plus")}</button>`
        : "";
      const expanded = more
        ? `<div class="route-parts" id="parts-${id}" hidden>${parts.map(([key, item]) => `<a href="#${key}">${t[item.title]}</a>`).join("")}</div>`
        : "";
      return `<div class="route-row"><a href="#${id}"><small>${pad(i + 1)}</small>${label}${read ? "" : `<span>${t[place]}</span>`}${more ? "" : icon("arrow")}</a>${toggle}</div>${expanded}`;
    })
    .join("");
  const controls = read
    ? ""
    : `<div class="motion-controls">
    <button class="start-tour text-link">${icon("play")}${t.startTour}</button>
    <button class="motion text-link"></button></div><p class="look-hint">${t.lookAround}</p>`;
  return `<h2 class="eyebrow">${t.navSections}</h2><nav class="route-links">${rows}</nav>${controls}`;
}
