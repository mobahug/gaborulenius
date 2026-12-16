import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { languages } from "../../src/content/messages";
import {
  career,
  categories,
  explorerCapabilities,
  explorerDetailGroups,
  explorerScreenshots,
  explorerStack,
  highlights,
  keySkills,
  neuralStack,
  projects,
  certification,
} from "../../src/content/data";
import { detailBody } from "../../src/ui/details";
import { quickRead } from "../../src/ui/reader";
import { shot } from "../../src/ui/projects";
import { journey } from "../../src/ui/journey";
import { resolveLink, details } from "../../src/content/routes";
import { chapters } from "../../src/content/chapters";
import { experienceYears } from "../../src/content/experience";

test("translated messages have matching placeholders, emphasis and non-empty values", () => {
  const { en, fi } = languages;
  const tokens = (value: string) =>
    Array.from(value.matchAll(/\{\w+\}|<\/?\w+>/g), (m) => m[0]).sort();
  expect(Object.keys(en).sort()).toEqual(Object.keys(fi).sort());
  for (const key of Object.keys(en) as Array<keyof typeof en>) {
    expect(en[key].trim(), key).not.toBe("");
    expect(fi[key].trim(), key).not.toBe("");
    expect(tokens(fi[key]), key).toEqual(tokens(en[key]));
  }
});

test("experience accrues at half year intervals and never goes negative", () => {
  const start = new Date(2022, 11, 1);
  for (const [year, month, years] of [
    [2022, 10, 0],
    [2023, 4, 0],
    [2023, 5, 0.5],
    [2026, 10, 3.5],
    [2026, 11, 4],
    [2027, 5, 4.5],
  ]) {
    expect(experienceYears(start, new Date(year, month, 1))).toBe(years);
  }
});

test("the published content inventory and image files are complete", async () => {
  expect(career).toHaveLength(11);
  expect(highlights).toEqual(["TietoCaretech", "Anyhau", "Hive", "SataEdu"]);
  expect(projects).toHaveLength(4);
  expect(
    categories.flatMap((c) => Array.from(c.items as readonly string[])),
  ).toHaveLength(84);
  expect(explorerScreenshots).toHaveLength(12);
  expect(explorerDetailGroups).toHaveLength(3);
  expect(explorerCapabilities).toHaveLength(4);
  const images = new Set<string>(explorerScreenshots.map((s) => s.src));
  expect(images.size).toBe(12);
  for (const cap of explorerCapabilities)
    for (const path of cap.screens) expect(images.has(path)).toBe(true);
  for (const path of images) {
    const image = await readFile("public/images/" + path);
    expect(image.toString("utf8", 8, 12), path).toBe("WEBP");
  }
});

for (const lang of ["en", "fi"] as const) {
  const t = languages[lang];
  test(
    lang +
      " offers every professional entry, link, project, skill and screenshot",
    () => {
      const read = quickRead(t, lang);
      const main = journey(t, lang);
      const history = detailBody(t, lang, "timeline", false);
      const work = detailBody(t, lang, "work", false);
      const tools = detailBody(t, lang, "tools", false);
      const explorer = detailBody(t, lang, "explorer-details", false);
      const neural = detailBody(t, lang, "neural-case", false);
      const story = detailBody(t, lang, "story", false);
      for (const entry of career) {
        expect(history).toContain(t[`event${entry}Title`]);
        expect(history).toContain(t[`event${entry}When`]);
      }
      for (const k of Object.keys(t) as Array<keyof typeof t>) {
        if (/^event/.test(k)) expect(history, k).toContain(t[k]);
        if (/^projectExplorer(Capability|Detail)/.test(k))
          expect(explorer, k).toContain(t[k]);
        if (/^neural(Method|Question|Summary|CaseStudy)/.test(k))
          expect(neural, k).toContain(t[k]);
      }
      for (const { items } of categories)
        for (const skill of items)
          expect(tools).toContain(">" + skill + "</li>");
      for (const { items } of keySkills)
        for (const skill of items)
          expect(read).toContain(">" + skill + "</li>");
      for (const item of projects) {
        expect(work).toContain(t[item.id]);
        expect(read).toContain(t[item.labelId]);
        if ("hrefEN" in item)
          expect(work).toContain(lang === "fi" ? item.hrefFI : item.hrefEN);
      }
      for (const [i, s] of explorerScreenshots.entries()) {
        const mark = shot(t, i);
        expect(mark).toContain(t[s.titleId]);
        expect(mark).toContain(t[s.altId]);
        expect(mark).toContain(s.src);
      }
      for (const tool of neuralStack) expect(neural).toContain(tool);
      for (const tool of explorerStack) expect(explorer).toContain(tool);
      expect(history).toContain(certification);
      expect(read).toContain(t.contactIntro);
      expect(main).toContain(t.profileIntro);
      expect(t.profileIntro).toMatch(/full[ -]stack/i);
      expect(t.profileIntro).toContain("Tieto Caretech");
      expect(t.profileIntro).toMatch(/conservation|luonnonsuojelu/i);
      expect(story).toContain(t.aboutBody);
      expect(story).toContain("Lifecare Patient Insights");
      for (const view of [
        read,
        main,
        story,
        history,
        work,
        tools,
        explorer,
        neural,
      ])
        expect(view).not.toMatch(/undefined|\{(year|years|minutes)\}/);
    },
  );

  test(lang + " chapter links resolve to the right section or detail", () => {
    const main = journey(t, lang);
    const reader = quickRead(t, lang);
    const menu = detailBody(t, lang, "menu", false);
    for (const { id } of chapters) {
      expect(main).toContain('id="' + id + '"');
      expect(reader).toContain('id="' + id + '"');
      expect(menu).toContain('href="#' + id + '"');
    }
    for (const [hash, { stop, view }] of Object.entries(details)) {
      expect(resolveLink(hash, false)).toEqual({ section: stop, view });
      expect(resolveLink(hash, true)).toEqual({ section: stop, view });
      if (hash !== "explorer-details")
        expect(menu).toContain('href="#' + hash + '"');
    }
    expect(resolveLink("qr-education", false).section).toBe("experience");
    expect(resolveLink("qr-education", true).section).toBe("education");
  });
}
