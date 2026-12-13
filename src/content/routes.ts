import type { Stop } from "./chapters";
import type { Messages } from "./messages";

export type Panel =
  | "story"
  | "explorer-details"
  | "neural-case"
  | "timeline"
  | "tools"
  | "work"
  | "menu";

type Link = { stop: Stop; view: Exclude<Panel, "menu">; title: keyof Messages };
export const details = {
  story: { stop: "about", view: "story", title: "navAboutStory" },
  "explorer-details": {
    stop: "explorer",
    view: "explorer-details",
    title: "view",
  },
  "explorer-maps": {
    stop: "explorer",
    view: "explorer-details",
    title: "navExplorerMaps",
  },
  "explorer-precision": {
    stop: "explorer",
    view: "explorer-details",
    title: "navExplorerPrecision",
  },
  "explorer-capture": {
    stop: "explorer",
    view: "explorer-details",
    title: "navExplorerCapture",
  },
  "explorer-cloud": {
    stop: "explorer",
    view: "explorer-details",
    title: "navExplorerCloud",
  },
  "explorer-built": {
    stop: "explorer",
    view: "explorer-details",
    title: "navExplorerBuilt",
  },
  "neural-case": { stop: "neural", view: "neural-case", title: "viewStudy" },
  "neural-method": {
    stop: "neural",
    view: "neural-case",
    title: "navNeuralMethod",
  },
  timeline: { stop: "experience", view: "timeline", title: "viewTimeline" },
  work: { stop: "experience", view: "work", title: "navWorkProjects" },
  tools: { stop: "skills", view: "tools", title: "viewAll" },
} as const satisfies Record<string, Link>;

export function detailLink(id: string): Link | undefined {
  return Object.hasOwn(details, id)
    ? details[id as keyof typeof details]
    : undefined;
}

// Keep incoming links from the deployed site working in either mode.
const aliases = new Map([
  ["chase", "home"],
  ["main-content", "home"],
  ["work-history", "experience"],
  ["connect", "contact"],
  ["footer", "contact"],
  ["qr-top", "home"],
  ["qr-name", "home"],
  ["qr-about", "about"],
  ["qr-personal", "projects"],
  ["qr-experience", "experience"],
  ["qr-skills", "skills"],
  ["qr-contact", "contact"],
]);

export function resolveLink(hash: string, read: boolean) {
  const detail = detailLink(hash);
  if (detail) return { section: detail.stop, view: detail.view };
  if (hash === "qr-education")
    return { section: read ? "education" : "experience" };
  if (hash === "qr-work")
    return { section: read ? "work-projects" : "experience" };
  return { section: aliases.get(hash) ?? hash };
}
