import { test, expect } from "./fixtures";
import { languages } from "../../src/content/messages";
import { SITE_URL } from "../../src/content/seo";

for (const [lang, file, card] of [
  ["en", "", "social-card.jpg"],
  ["fi", "fi.html", "social-card-fi.jpg"],
] as const) {
  test(
    lang +
      " has a readable page, profile and sharing card before any JavaScript",
    async ({ browser, request, baseURL }) => {
      const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
      const result = await page.goto("/" + file);
      expect(result?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.locator(".reader")).toContainText(
        languages[lang].qrRole,
      );
      await expect(page.locator(".reader")).toContainText("Neural Decompiler");
      await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
        "href",
        SITE_URL + file,
      );
      // Keep the display face first even when Vite reads the body font faster.
      const fonts = await page
        .locator('link[rel="preload"][as="font"][crossorigin]')
        .evaluateAll((links) =>
          links.map((font) => (font as HTMLLinkElement).href),
        );
      expect(fonts).toEqual([
        expect.stringContaining("/cormorant-garamond-latin-wght-normal-"),
        expect.stringContaining("/dm-sans-latin-wght-normal-"),
      ]);
      const title = await page.title();
      const meta = (key: string) =>
        page
          .locator(`meta[property="${key}"],meta[name="${key}"]`)
          .getAttribute("content");
      expect(await meta("og:url")).toBe(SITE_URL + file);
      expect(await meta("og:locale")).toBe(lang === "en" ? "en_US" : "fi_FI");
      expect(await meta("twitter:card")).toBe("summary_large_image");
      for (const family of ["og", "twitter"]) {
        expect(await meta(family + ":title")).toBe(title);
        expect(await meta(family + ":description")).toBe(
          await meta("description"),
        );
        const src = new URL((await meta(family + ":image"))!);
        expect(src.origin + src.pathname).toBe(SITE_URL + card);
        expect(await meta(family + ":image:alt")).toMatch(
          /butterfly|perhonen/i,
        );
      }
      const graph = JSON.parse(
        (await page
          .locator('script[type="application/ld+json"]')
          .textContent())!,
      )["@graph"];
      const [profile, person] = graph;
      expect(profile["@type"]).toBe("ProfilePage");
      expect(profile.mainEntity["@id"]).toBe(person["@id"]);
      expect(person.name).toBe("Gábor Ulenius");
      expect(profile.url).toBe(SITE_URL + file);
      expect(person.worksFor.name).toBe("Tieto Caretech");
      expect(
        await page
          .locator("link[rel=alternate]")
          .evaluateAll((links) =>
            links.map((l) => [
              (l as HTMLLinkElement).hreflang,
              (l as HTMLLinkElement).href,
            ]),
          ),
      ).toEqual([
        ["en", SITE_URL],
        ["fi", SITE_URL + "fi.html"],
        ["x-default", SITE_URL],
      ]);
      const image = await request.get("/" + card);
      expect(image.headers()["content-type"]).toContain("image/jpeg");
      const dimensions = await page.evaluate(async (url) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      }, "/" + card);
      expect(dimensions).toEqual([1200, 630]);
      await page.close();
    },
  );
}

test("the open blue morpho is recognisable on a transparent tab and a solid touch icon", async ({
  page,
}) => {
  await page.goto("/?read");
  const tab = page.locator('link[rel="icon"][sizes="96x96"]');
  const home = page.locator('link[rel="apple-touch-icon"]');
  for (const [link, size] of [
    [tab, 96],
    [home, 180],
  ] as const) {
    const values = await link.evaluate(async (element) => {
      const image = new Image();
      image.src = (element as HTMLLinkElement).href;
      await image.decode();
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0, 16, 16);
      const data = context.getImageData(0, 0, 16, 16).data;
      const blue = [0, 0];
      for (let i = 0; i < data.length; i += 4) {
        if (
          data[i + 2] > 145 &&
          data[i + 2] > data[i] + 66 &&
          data[i + 3] > 130
        )
          blue[(i / 4) % 16 >= 8 ? 1 : 0]++;
      }
      return {
        width: image.width,
        height: image.height,
        blue,
        corner: data[3],
      };
    });
    expect([values.width, values.height]).toEqual([size, size]);
    expect(Math.min(...values.blue)).toBeGreaterThan(size === 96 ? 33 : 15);
    expect(values.corner).toBe(size === 96 ? 0 : 255);
  }
});
