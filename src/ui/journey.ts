import { chapters, places, type Stop } from "../content/chapters";
import type { AppLocale, Messages } from "../content/messages";
import { careerHighlights } from "./experience";
import { projectChapter } from "./projects";
import { tourDuration } from "../scene/tour";
import { keySkills } from "../content/data";
import {
  header,
  open,
  email,
  socials,
  portrait,
  pad,
  bullet,
  copyright,
} from "./components";
import { icon, ornament, scrollArrow } from "./icons";

export function journey(t: Messages, lang: AppLocale) {
  const sections: Record<Stop, string> = {
    home: `<div class="hero-lockup">${ornament}
      <p class="display-name" aria-hidden="true">Gábor Ulenius</p>
      <p class="role"><span>${t.role}</span>${bullet}<span>${t.aboutLocation}</span></p>
    </div>`,
    about: `<div class="copy-block">
      ${portrait(104)}
      <p class="eyebrow">${t.navAboutMe}</p>
      <h2>${t.first}</h2><p class="lead">${t.profileIntro}</p>
      <div class="actions">${open("story", t.aboutMore)}</div></div>`,
    explorer: projectChapter(t, "explorer"),
    neural: projectChapter(t, "neural"),
    experience: careerHighlights(t),
    skills: `<div class="copy-block">
      <p class="eyebrow">${t.stackHeading}</p><h2><span class="full-heading">${t.navSkills}</span><span class="small-heading">${t.shortSkills}</span></h2>
      <dl class="skills-short">${keySkills.map(({ id, items }, i) => `<dt><span class="long-skill">${t[id]}</span><span class="short-skill">${["Frontend", "AI / ML", "Backend", "Cloud", t.skillsCatTesting][i]}</span></dt><dd>${items.slice(0, 2).join(", ")}<span class="third-tool">, ${items[2]}</span></dd>`).join("")}</dl>
      <div class="actions">${open("tools", t.viewAll)}</div></div>`,
    contact: `<div class="contact-copy"><div>${ornament}<h2>${t.contactHeading}</h2><p class="lead">${t.contactLead}</p></div>
      <div>${email(t)}${socials(true)}</div></div><small class="copyright">${copyright(t)}</small>`,
  };
  return `${header(t, lang)}
    <div class="world" aria-hidden="true">
      <div class="landscapes"><picture><source media="(max-aspect-ratio: 4/5)" srcset="./scene/stills/trail-mobile.jpg"><img class="base-art" loading="lazy" src="./scene/stills/trail.jpg" alt="" fetchpriority="high"></picture></div>
      <canvas class="stage" hidden></canvas>
      <div class="tint"></div>
      <div class="edges"></div>
    </div>
    <main id="main" tabindex="-1"><h1 class="sr-only">Gábor Ulenius</h1>${chapters
      .map(
        (
          { id, scene },
          i,
        ) => `<section class="chapter ${id}" id="${id}" data-scene="${scene}" ${i > 0 ? "inert" : ""}>${id === "explorer" ? '<span id="projects"></span>' : ""}
      <div class="pane">${sections[id]}</div></section>`,
      )
      .join("")}</main>
    <footer class="hud">
      <div class="playback">
      <button class="audio-toggle" aria-label="${t.soundOff}" aria-pressed="false">
        <span class="sound-dial" aria-hidden="true">${[5, 11, 18, 9, 15, 7, 4].map((height) => `<i style="height:${height}px"></i>`).join("")}</span>
        <span class="sound-label">${t.soundOff}</span></button>
      <button class="tour-trigger" aria-label="${t.startTour}" title="${t.startTour} · ${tourDuration} s">
        <span class="tour-dial">${icon("play")}</span><span class="tour-label">${t.startTour}</span>
      </button></div>
      <a class="onward" href="#about"><span>${t.scroll}</span>${scrollArrow}</a>
      <button class="stop-tour" hidden aria-label="${t.stopTour}" title="${t.stopTour}">${icon("pause")}</button>
      <button class="position" data-open="menu" title="${t.jump}" aria-haspopup="dialog"><span class="sr-only">${t.jump}</span>
        <span class="place">${places(t)[0]}</span><span class="counter"><b>01</b><span class="meter"><i></i></span>${pad(chapters.length)}</span>
      </button>
    </footer>`;
}
