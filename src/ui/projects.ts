import type { Messages } from "../content/messages";
import {
  explorerScreenshots,
  explorerCapabilities,
  explorerDetailGroups,
  explorerStack,
  neuralStack,
} from "../content/data";
import { EXPLORER_PLAY_URL, NEURAL_REPOSITORY_URL } from "../content/seo";
import { open, out, list, pad, bullet } from "./components";
import { trailMap } from "./trail-map";
import { replay } from "./replay";
import { icon } from "./icons";

function personalProjects(t: Messages) {
  return [
    {
      id: "explorer",
      detail: "explorer-details",
      name: t.projectExplorerTitle,
      intro: t.explorerIntro,
      summary: t.projectExplorerSummary,
      stack: explorerStack,
      href: EXPLORER_PLAY_URL,
      destination: "Google Play",
      label: t.projectExplorerPlayLink,
      action: t.view,
    },
    {
      id: "neural",
      detail: "neural-case",
      name: t.neuralTitle,
      intro: t.neuralIntro,
      summary: t.neuralSummary,
      stack: neuralStack,
      href: NEURAL_REPOSITORY_URL,
      destination: "GitHub",
      label: t.neuralRepoLink,
      action: t.viewStudy,
    },
  ] as const;
}

export function projectChapter(t: Messages, project: "explorer" | "neural") {
  const projects = personalProjects(t);
  const i = projects.findIndex((p) => p.id === project);
  const item = projects[i];
  const preview =
    project === "explorer"
      ? `<button class="phones" data-open="${item.detail}" aria-haspopup="dialog" aria-label="${t.gallery}">
    <img class="screen-back" decoding="async" loading="lazy" fetchpriority="low" src="./images/explorer/log-type-picker.webp" alt="">
    <img class="screen-front" decoding="async" loading="lazy" fetchpriority="low" src="./images/explorer/map-tracking.webp" alt="${t.projectExplorerScreenshotMapTracking}">
    ${trailMap(t)}
  </button>`
      : "";
  return `<div class="copy-block">
  <p class="eyebrow">${t.projectsLead} ${bullet} ${pad(i + 1)} / ${pad(projects.length)}</p>
  <h2>${item.name}</h2><p class="lead">${item.intro}</p>
  <div class="actions">${open(item.detail, item.action)}${out(item.href, item.destination)}</div>
 </div>${preview}`;
}

export function projectSummaries(t: Messages, plain: boolean) {
  return personalProjects(t)
    .map(
      (item) => `<div id="${item.id}" class="reader-project">
 <h3>${item.name}</h3>
 <p>${item.summary}</p>${list(item.stack)}
 <div class="actions">${out(item.href, item.label)}
 ${plain ? "" : open(item.detail, item.id === "neural" ? item.action : t.more, "text-link")}</div>
 </div>`,
    )
    .join("");
}

export function neural(t: Messages) {
  return `<p class="eyebrow">${t.neuralTag}</p><h2>${t.neuralTitle}</h2>
    ${replay(t)}
    <h3>${t.neuralQuestion}</h3>
    <p>${t.neuralSummary}</p><p>${t.neuralCaseStudy}</p>
    <h3 id="neural-method">${t.neuralMethodHeading}</h3>
    <ol class="steps">${[t.neuralMethod1, t.neuralMethod2, t.neuralMethod3].map((step) => `<li>${step}</li>`).join("")}</ol>
    ${list(neuralStack)}${out(NEURAL_REPOSITORY_URL, t.neuralRepoLink, "primary")}`;
}
export function shot(t: Messages, i: number) {
  const screen = explorerScreenshots[i];
  return `<img class="screen" src="./images/${screen.src}" alt="${t[screen.altId]}">
  <figcaption>${t[screen.titleId]}<small>${pad(i + 1)} / ${explorerScreenshots.length}</small></figcaption>`;
}
export function explorer(t: Messages) {
  return `<p class="eyebrow">${t.projectExplorerTag}</p><h2>${t.projectExplorerTitle}</h2>
    <p>${t.projectExplorerSummary}</p>${out(EXPLORER_PLAY_URL, t.projectExplorerPlayLink)}
    <h3>${t.projectExplorerWhyHeading}</h3>
    <div class="explorer-grid">
      <div class="gallery" aria-label="${t.gallery}" role="group">
        <button class="prev" data-advance="-1" aria-label="${t.previousScreen}">${icon("arrow")}</button>
        <figure aria-live="polite">${shot(t, 0)}</figure>
        <button class="next" data-advance="1" aria-label="${t.nextScreen}">${icon("arrow")}</button>
      </div>
      <div class="capabilities">${explorerCapabilities
        .map(
          (
            cap,
            i,
          ) => `<button data-anchor="${cap.anchor}" data-screen="${explorerScreenshots.findIndex((s) => s.src === cap.screens[0])}" ${i === 0 ? 'aria-current="true"' : ""}>
      <strong>${t[cap.titleId]}</strong><span>${t[cap.bodyId]}</span></button>`,
        )
        .join("")}</div></div>
    <h3 id="explorer-built">${t.navExplorerBuilt}</h3>${list(explorerStack)}
    ${explorerDetailGroups.map(({ titleId, items }) => `<h4>${t[titleId]}</h4><ul>${items.map((id) => `<li>${t[id]}</li>`).join("")}</ul>`).join("")}`;
}
