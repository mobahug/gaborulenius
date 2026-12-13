import type { AppLocale, Messages } from "../content/messages";
import { TIETO_CAREERS_PROFILE_URL } from "../content/seo";
import {
  header,
  email,
  socials,
  portrait,
  copyright,
  open,
  out,
} from "./components";
import { icon, star } from "./icons";
import { projectSummaries } from "./projects";
import { careerSummary, work, skills } from "./experience";
import { facts } from "./profile";

export function quickRead(t: Messages, lang: AppLocale, plain = false) {
  return `${plain ? "" : header(t, lang, true)}<main id="main" class="reader" tabindex="-1">
    <article id="home">
      <div class="reader-cover"><header class="reader-bio">
        ${portrait(122)}<div><p class="eyebrow">${t.quickRead}</p><h1>Gábor Ulenius</h1><p>${t.qrRole}</p></div>
        ${plain ? "" : `<button class="print text-link">${t.print}${icon("arrow")}</button>`}
      </header>
      <p>${t.homeSubtitle}</p>${email(t)}${socials()}</div>
      <section id="about"><h2>${t.navAbout}</h2><p>${t.aboutBody}</p>${facts(t, lang)}${out(TIETO_CAREERS_PROFILE_URL, t.linkThumbnailTitleGabor)}</section>
      <section id="projects"><h2>${t.qrPersonalProjects}</h2>
        ${projectSummaries(t, plain)}
      </section>
      <section id="experience"><h2>${t.navExperience}</h2>
        ${careerSummary(t)}
        ${plain ? "" : open("timeline", t.viewTimeline, "text-link")}
        <h2 id="work-projects">${t.projectWorkHeading}</h2>${work(t, lang, false)}
      </section>
      <section id="skills"><h2>${t.navSkills}</h2>${skills(t, false)}${plain ? "" : open("tools", t.viewAll, "text-link")}</section>
      <section id="contact"><h2>${t.contactHeading}</h2><p>${t.contactIntro}</p>${email(t)}${socials(true)}</section>
    </article>
    <footer>${star}<span>${copyright(t)}</span><a href="#home">${t.back}</a></footer>
  </main>`;
}
