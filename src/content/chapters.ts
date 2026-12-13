import type { Messages } from "./messages";

// One ordered route drives the scroll track, chapter menu, progress
// indicators, deep links and the still images used while WebGL loads.
export const chapters = [
  { id: "home", title: "navHome", place: "trail", scene: "trail" },
  { id: "about", title: "navAbout", place: "bridge", scene: "bridge" },
  { id: "explorer", title: "navExplorer", place: "lagoon", scene: "lagoon" },
  { id: "neural", title: "navNeural", place: "reef", scene: "fish" },
  { id: "experience", title: "navExperience", place: "ocean", scene: "whales" },
  { id: "skills", title: "shortSkills", place: "deep", scene: "jellyfish" },
  { id: "contact", title: "navContact", place: "coast", scene: "shore" },
] as const satisfies readonly {
  id: string;
  title: keyof Messages;
  place: keyof Messages;
  scene: string;
}[];
export type Stop = (typeof chapters)[number]["id"];
export const stops = chapters.map(({ id }) => id);
export const scenes = chapters.map(({ scene }) => scene);
export const lastStop = chapters.length - 1;
export const stopNames = (t: Messages) => chapters.map(({ title }) => t[title]);
export const places = (t: Messages) => chapters.map(({ place }) => t[place]);
