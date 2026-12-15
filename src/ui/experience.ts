import type { AppLocale, Messages } from "../content/messages";
import {
  projects,
  covers,
  career,
  certification,
  categories,
  keySkills,
  LINKS,
  recentCareer,
  highlights,
  type CareerEntry,
} from "../content/data";
import { out, open, list, readingTime } from "./components";
import { icon } from "./icons";

export function careerHighlights(t: Messages) {
  const jobs = recentCareer
    .map((id) => {
      const [role, organization] = t[`event${id}Title`].split(" – ");
      const date = t[`event${id}When`].split(", ")[1];
      return `<button class="job" data-open="timeline" data-job="${id}" aria-haspopup="dialog">
   <span><strong>${organization}</strong><small>${role}</small>${id === "TietoCaretech" ? `<span class="impact">${t.impact}</span>` : ""}</span><span>${date}</span>${icon("plus")}</button>`;
    })
    .join("");
  return `<div class="copy-block">
  <p class="eyebrow">${t.navHighlights}</p><h2>${t.navExperience}</h2>
  <div class="brief-jobs">${jobs}</div>
  <div class="actions">${open("timeline", t.viewTimeline)}${open("work", t.navWorkProjects, "text-link")}</div>
 </div>`;
}

export function careerSummary(t: Messages) {
  const entries = recentCareer
    .map(
      (
        id,
      ) => `${id === "Hive" ? `<h2 id="education">${t.qrEducation}</h2>` : ""}<h3>${t[`event${id}Title`]}</h3>
 <small>${t[`event${id}When`]}</small><p>${id === "Anyhau" ? t.projectAnyhauTitle : t[`event${id}P1`]}</p>${id === "TietoCaretech" ? `<p>${t.impact}</p>` : ""}`,
    )
    .join("");
  return entries + `<p><strong>${certification}</strong></p>`;
}

export function work(t: Messages, lang: AppLocale, images = true) {
  return `<div class="work-list">${projects
    .map(
      (item) => `<article>
    ${images && "image" in item ? `<img src="./images/${item.image}.webp" width="160" loading="lazy" alt="">` : ""}
    <div><h3>${t[item.labelId]}</h3><p>${t[item.id]}</p>
      ${"hrefEN" in item ? out(lang === "fi" ? item.hrefFI : item.hrefEN, t.buttonReadMore, "text-link", t[item.labelId]) : `<small class="no-link">${t.noLinkAvailable}</small>`}
    </div></article>`,
    )
    .join("")}</div>`;
}
function linksFor(t: Messages, id: CareerEntry, lang: AppLocale) {
  const source = (
    url: string,
    title: string,
    description: string,
    image?: string,
    note?: string,
  ) =>
    `<div class="reference">${image ? `<img loading="lazy" src="./images/${image}.webp" alt="" width="134">` : ""}<div>${out(url, title)}<p>${description}</p>${note ? `<small>${note}</small>` : ""}</div></div>`;
  if (id === "TietoCaretech")
    return (
      source(
        LINKS.patientInsights,
        t.linkThumbnailTitleTietoCaretechPatientInsights,
        t.linkThumbnailDescriptionTietoCaretechPatientInsights,
        covers.patientInsights,
      ) +
      source(
        LINKS.aiArticle,
        t.linkThumbnailTitleTietoCaretechPoc,
        t.linkThumbnailDescriptionTietoCaretechPoc,
        covers.aiArticle,
        readingTime(t, lang, 2024, 3, 4),
      )
    );
  if (id === "Anyhau")
    return source(
      lang === "fi" ? LINKS.anyhauFI : LINKS.anyhauEN,
      t.linkThumbnailTitleAnyhau,
      t.linkThumbnailDescriptionAnyhau,
      covers.anyhau,
    );
  if (id === "Hive")
    return (
      source(
        LINKS.hive,
        t.linkThumbnailTitleHive,
        t.linkThumbnailDescriptionHive,
      ) +
      `<div class="hive-video"><button class="watch-hive">${icon("play")}${t.playHive}</button>
 ${out("https://www.youtube.com/watch?v=" + LINKS.hiveVideo, t.watch)}</div>`
    );
  return "";
}

export function timeline(t: Messages, lang: AppLocale) {
  return `<h2>${t.qualificationHeadingTimeline}</h2>
  <div class="timeline-views" role="group" aria-label="${t.qualificationTabs}">
    <button data-filter="all" aria-pressed="true">${t.qualificationTabTimeline}</button>
    <button data-filter="highlights" aria-pressed="false">${t.navHighlights}</button>
  </div><div class="events">
    ${career
      .map(
        (
          id,
          i,
        ) => `<details data-event="${id}" ${highlights.includes(id) ? "data-highlight" : ""} ${i === 0 ? "open" : ""}>
      <summary><span>${t[`event${id}When`]}</span>${t[`event${id}Title`]}${icon("plus")}</summary>
      <div><p>${t[`event${id}P1`]}</p>
      ${id === "Bkszc" || id === "SataEdu" || id === "TietoCaretech" ? `<p>${t[`event${id}P2`]}</p>` : ""}
      ${id === "Bkszc" ? `<p>${t.eventBkszcP3}</p>` : ""}
      ${
        id === "TietoCaretech"
          ? `<h3 class="subheading">${t.eventTietoCaretechNotable}</h3>
        <ul>${[t.eventTietoCaretechB1, t.eventTietoCaretechB2, t.eventTietoCaretechB3, t.eventTietoCaretechB4].map((v) => `<li>${v}</li>`).join("")}</ul>`
          : ""
      }
      ${linksFor(t, id, lang)}</div></details>`,
      )
      .join("")}
    </div><h3>${t.qrCertification}</h3><p>${certification}</p>`;
}

export function skills(t: Messages, full: boolean) {
  return (full ? categories : keySkills)
    .map((c) => `<h3 class="subheading">${t[c.id]}</h3>${list(c.items)}`)
    .join("");
}
