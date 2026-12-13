import type { AppLocale, Messages } from "../content/messages";
import { experienceYears } from "../content/experience";
import { TIETO_CAREERS_PROFILE_URL } from "../content/seo";
import { portrait, out, readingTime } from "./components";
export function facts(t: Messages, lang: AppLocale) {
  const years = experienceYears().toLocaleString(lang);
  return `<ul class="facts">${[t.aboutLocation, t.aboutEducation, t.aboutExperience.replace("{years}", years), t.aboutLanguages].map((line) => `<li>${line}</li>`).join("")}</ul>`;
}
export function story(t: Messages, lang: AppLocale) {
  return `<div class="detail-profile">${portrait(116)}<div><h2>${t.navAboutMe}</h2><p>${t.qrRole}</p></div></div>
    <p>${t.aboutBody}</p>${facts(t, lang)}
    <div class="article">
      <h3>${t.linkThumbnailTitleGabor}</h3>
      <p>${t.linkThumbnailDescriptionGabor}</p>
      <div class="byline"><img src="./images/profile-story.webp" alt="" width="44" height="44">
        <span>Gábor Ulenius<br>${readingTime(t, lang, 2025, 5, 3)}</span></div>
      ${out(TIETO_CAREERS_PROFILE_URL, t.storyRead)}
    </div>`;
}
