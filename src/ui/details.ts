import type { AppLocale, Messages } from "../content/messages";
import type { Panel } from "../content/routes";
import { story } from "./profile";
import { explorer, neural } from "./projects";
import { timeline, work, skills } from "./experience";
import { menu } from "./menu";
export function detailBody(
  t: Messages,
  lang: AppLocale,
  id: Panel,
  read: boolean,
) {
  switch (id) {
    case "menu":
      return menu(t, read);
    case "story":
      return story(t, lang);
    case "neural-case":
      return neural(t);
    case "explorer-details":
      return explorer(t);
    case "work":
      return `<h2>${t.projectWorkHeading}</h2>${work(t, lang)}`;
    case "timeline":
      return timeline(t, lang);
    case "tools":
      return `<h2>${t.skillsToolsHeading}</h2>${skills(t, true)}`;
    default:
      throw new Error("Unknown portfolio detail");
  }
}
