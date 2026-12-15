import type { Panel } from "../content/routes";
import {
  EMAIL,
  GITHUB_URL,
  INSTAGRAM_URL,
  LINKEDIN_URL,
  localeFile,
  YOUTUBE_URL,
} from "../content/seo";
import type { AppLocale, Messages } from "../content/messages";
import { icon, mark, star } from "./icons";

export const pad = (n: number) => String(n).padStart(2, "0");
export const out = (
  url: string,
  label: string,
  style = "text-link",
  context = "",
) =>
  `<a class="${style}" href="${url}" rel="noopener noreferrer" target="_blank">${label}${context ? `<span class="sr-only"> · ${context}</span>` : ""}${icon("external")}</a>`;
export const open = (id: Panel, label: string, style = "primary") =>
  `<button class="${style}" data-open="${id}" aria-haspopup="dialog">${label}${icon("arrow")}</button>`;
export const bullet = `<span class="bullet" aria-hidden="true"></span>`;
export const email = (
  t: Messages,
) => `<div class="email"><a href="mailto:${EMAIL}">${EMAIL}</a>
  <button type="button" class="copy" aria-label="${t.contactCopyEmail}" title="${t.contactCopyEmail}">${icon("copy")}</button>
  <span class="copy-status" role="status"></span></div>`;
export const socials = (all = false) => {
  const links = [out(LINKEDIN_URL, "LinkedIn"), out(GITHUB_URL, "GitHub")];
  if (all)
    links.push(out(INSTAGRAM_URL, "Instagram"), out(YOUTUBE_URL, "YouTube"));
  return `<div class="socials${all ? " all" : ""}">${links.join(bullet)}</div>`;
};
export const copyright = (t: Messages) =>
  t.footerCopyright.replace("{year}", String(new Date().getFullYear()));
export const list = (items: readonly string[]) =>
  `<ul class="stack">${items.map((x) => `<li>${x}</li>`).join("")}</ul>`;
export const portrait = (size: number) =>
  `<img class="portrait" src="./images/profile-320.webp" alt="Gábor Ulenius" width="${size}" height="${size}">`;
const portfolioLink = (lang: AppLocale, read: boolean) =>
  "./" + localeFile(lang) + (read ? "?read" : "");
export function header(t: Messages, lang: AppLocale, read = false) {
  const links = [
    ["about", t.navAbout],
    ["projects", t.navProjects],
    ["experience", t.navExperience],
    ["skills", t.shortSkills],
    ["contact", t.navContact],
  ];
  return `<a href="#main" class="skip">${t.skip}</a><header class="masthead">
    <a class="brand" aria-label="Gábor Ulenius · ${t.navHome}" href="#home">${mark}</a>
    <nav class="navigation" aria-label="${t.navSections}">${links.map(([id, text]) => `<a href="#${id}">${text}</a>`).join("")}</nav>
    <div class="utilities">
      <div class="languages" role="group" aria-label="${t.navLanguage}">
        <a hreflang="en" lang="en" aria-label="EN · English" href="${portfolioLink("en", read)}" ${lang === "en" ? 'aria-current="true"' : ""}>EN</a>
        <span aria-hidden="true">/</span>
        <a hreflang="fi" lang="fi" aria-label="FI · Suomi" href="${portfolioLink("fi", read)}" ${lang === "fi" ? 'aria-current="true"' : ""}>FI</a>
      </div>
      <a class="mode" href="${portfolioLink(lang, !read)}">${read ? star + t.journey : icon("book") + t.quickRead}</a>
      <button class="menu-button" aria-label="${t.navMenu}" data-open="menu" aria-haspopup="dialog">${icon("menu")}</button>
    </div>
  </header>`;
}

export function readingTime(
  t: Messages,
  lang: AppLocale,
  year: number,
  month: number,
  minutes: number,
) {
  const date = new Date(year, month - 1, 1);
  return (
    date.toLocaleDateString(lang, { month: "long", year: "numeric" }) +
    " · " +
    t.linkThumbnailReadingTime.replace("{minutes}", String(minutes))
  );
}
