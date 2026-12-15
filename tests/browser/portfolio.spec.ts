import { test, expect, at, position } from "./fixtures";
import { explorerScreenshots, LINKS } from "../../src/content/data";
import { EMAIL } from "../../src/content/seo";
test("the project gallery cycles through all 12 screens, including by keyboard", async ({
  page,
}) => {
  await page.goto("/#projects");
  await at(page, "explorer");
  await page.getByRole("button", { name: "View project" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("The Explorer");
  const caption = dialog.locator("figcaption");
  for (const item of explorerScreenshots) {
    await expect(dialog.locator("img.screen")).toHaveAttribute(
      "src",
      "./images/" + item.src,
    );
    await page.keyboard.press("ArrowRight");
  }
  await expect(caption).toContainText("01 / 12");
  await dialog.locator(".prev").click();
  await expect(caption).toContainText("12 / 12");
  await dialog.getByRole("button", { name: /Field precision/ }).click();
  await expect(caption).toContainText("Geodesic ruler");
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "View project" }),
  ).toBeFocused();
});

test("profile, research, work history and all tools can be opened and closed", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#about");
  const dialog = page.getByRole("dialog");
  await page.locator('[data-open="story"]').click();
  await expect(dialog).toContainText("Hive Helsinki Alumni");
  await expect(dialog).toContainText("Hungarian");
  await dialog.locator(".close").click();
  await position(page, 3);
  await page.locator('[data-open="neural-case"]').click();
  await expect(dialog).toContainText("Pythia-70M");
  await expect(dialog.locator("ol li")).toHaveCount(3);
  await page.keyboard.press("Escape");
  await position(page, 4);
  await page.locator('[data-job="Anyhau"]').click();
  await expect(dialog.locator("details")).toHaveCount(11);
  await expect(dialog.locator("details[open]")).toContainText("Anyhau");
  await dialog.locator("details").last().locator("summary").click();
  await expect(dialog.locator("details").last()).toContainText("ArchiCAD");
  await dialog.locator(".close").click();
  await page.locator('[data-open="work"]').click();
  await expect(dialog.locator("article")).toHaveCount(4);
  await dialog.locator(".close").click();
  await position(page, 5);
  await page.locator('[data-open="tools"]').click();
  await expect(dialog).toContainText("OpenTelemetry");
  await expect(dialog).toContainText("React Native");
});

test("the shore leaves a clear horizon and keeps contact actions above the footer", async ({
  page,
}) => {
  await page.goto("/#contact");
  await at(page, "contact");
  for (const [width, height] of [
    [1440, 900],
    [1440, 658],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await at(page, "contact");
    const box = await page.locator(".contact-copy").evaluate((root) => {
      const rect = (css: string) =>
        document.querySelector(css)!.getBoundingClientRect();
      const footer = rect(".copyright");
      return {
        top: root.querySelector("h2")!.getBoundingClientRect().top,
        head: rect(".masthead").bottom,
        lead: rect(".contact-copy .lead").bottom,
        email: rect(".contact-copy .email").top,
        links: rect(".contact-copy .socials").bottom,
        foot: footer.height ? footer.top : rect(".onward").top,
      };
    });
    expect(box.top).toBeGreaterThan(box.head);
    expect(box.lead / height).toBeLessThan(0.481);
    expect(box.email / height).toBeGreaterThan(0.594);
    expect(box.links).toBeLessThan(box.foot);
  }
});

test("contact actions work, reading mode and language changes keep the section", async ({
  page,
}) => {
  // Keep the test isolated from the visitor's system clipboard.
  await page.addInitScript(() => {
    let text = "";
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          text = value;
        },
        readText: async () => text,
      },
    });
  });
  await page.goto("/#contact");
  await at(page, "contact");
  await expect(page.locator(".email a")).toHaveAttribute(
    "href",
    "mailto:" + EMAIL,
  );
  await page.locator(".copy").click();
  await expect(page.locator(".copy-status")).toHaveText("Email address copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(EMAIL);
  await page.locator('.languages [lang="fi"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "fi");
  await at(page, "contact");
  await expect(page.locator(".contact-copy h2")).toHaveText("Ota yhteyttä");
  await page.locator(".mode").click();
  await expect(page.locator(".reader")).toBeVisible();
  await expect(page.locator(".stage")).toHaveCount(0);
  await expect(page.locator(".reader")).toContainText("AZ-900");
  await expect(page.locator(".reader")).toContainText("Pythia");
  await expect(page.locator("#contact")).toBeInViewport();
  await page.locator(".languages [lang=en]").click();
  await expect(page.locator(".reader")).toContainText("Full-Stack Developer");
  const copies = page.locator(".copy");
  await copies.last().click();
  await copies.first().click();
  const messages = page.locator(".copy-status");
  await expect(messages).toHaveText([
    "Email address copied",
    "Email address copied",
  ]);
  await expect(messages).toHaveText(["", ""]);
  await page.locator(".mode").click();
  await expect(page.locator(".stage")).toBeVisible();
});

test("mobile menu, old project links and localized deep links", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?lang=fi#explorer-precision");
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("figcaption")).toContainText("06 / 12");
  await dialog.locator(".close").click();
  await page.locator(".menu-button").click();
  await dialog.getByRole("link", { name: /Neural Decompiler/ }).click();
  await at(page, "neural");
  await page.setViewportSize({ width: 844, height: 390 });
  await at(page, "neural");
  await page.goto("/?lang=fi#neural-method");
  await expect(dialog).toContainText("Näin tutkimus etenee");
  await page.keyboard.press("Escape");
  await at(page, "neural");
});

test("the complete contact section and both languages keep their metadata", async ({
  page,
  request,
}) => {
  const external: string[] = [];
  page.on("request", (r) => {
    // GLTFLoader decodes the embedded WebP maps through same-origin blobs.
    if (new URL(r.url()).origin !== "http://127.0.0.1:4183")
      external.push(r.url());
  });
  await page.goto("/?lang=fi#footer");
  await at(page, "contact");
  await expect(page.locator(".contact .socials a")).toHaveCount(4);
  await expect(page.locator(".contact .socials a")).toHaveText([
    "LinkedIn",
    "GitHub",
    "Instagram",
    "YouTube",
  ]);
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
    "href",
    /\/fi\.html$/,
  );
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute(
    "content",
    "fi_FI",
  );
  const structured = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent())!,
  );
  expect(structured["@graph"][0].inLanguage).toBe("fi-FI");
  expect(structured["@graph"][1].name).toBe("Gábor Ulenius");
  const image = await request.get("/social-card.jpg");
  expect(image.ok()).toBe(true);
  expect(image.headers()["content-type"]).toContain("image/jpeg");
  expect(await (await request.get("/sitemap.xml")).text()).toContain(
    "/fi.html",
  );
  expect(external).toEqual([]);
});

test("mobile gallery responds to touch and keeps the selected screen in view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#explorer-details");
  const figure = page.locator("dialog figure");
  await figure.scrollIntoViewIfNeeded();
  await figure.dispatchEvent("pointerdown", {
    clientX: 268,
    clientY: 400,
    pointerId: 7,
    pointerType: "touch",
    isPrimary: true,
  });
  await figure.dispatchEvent("pointerup", {
    clientX: 137,
    clientY: 405,
    pointerId: 7,
    pointerType: "touch",
    isPrimary: true,
  });
  await expect(figure).toContainText("02 / 12");
  await page.locator("dialog .capabilities button").last().click();
  await expect(figure.locator("img")).toBeInViewport();
  await expect(
    page.locator("dialog .capabilities button").last(),
  ).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("Escape");
  await at(page, "explorer");
});

test("a phone opening Quick read loads only the small cover and bird", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const files: string[] = [];
  page.on("request", (r) => files.push(new URL(r.url()).pathname));
  await page.goto("/fi.html?read", { waitUntil: "networkidle" });
  await expect(page.locator(".reader h1")).toHaveText("Gábor Ulenius");
  expect(
    files.filter((path) => path.startsWith("/compact/reader/")).sort(),
  ).toEqual(["/compact/reader/macaw.webp", "/compact/reader/trail.webp"]);
  expect(files.filter((path) => path.startsWith("/scene/"))).toEqual([]);
  expect(page.workers()).toHaveLength(0);
});

test("compact reading and legacy anchors remain usable without loading Three.js", async ({
  page,
}) => {
  const stageRequests: string[] = [];
  page.on("request", (r) => {
    if (
      /(three-core-|three-renderer-|three-loaders-|stage\.worker-|world-).*\.js/.test(
        r.url(),
      ) ||
      /\/(scene\/stills|images\/explorer|models|materials)\//.test(r.url())
    )
      stageRequests.push(r.url());
  });
  await page.goto("/?read=1#qr-work");
  await expect(page.locator("#work-projects")).toBeInViewport();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".masthead")).toBeHidden();
  await expect(page.locator(".reader h1")).toBeVisible();
  expect(stageRequests).toEqual([]);
  await page.emulateMedia({ media: "screen" });
  await page.goto("/?read=0#chase");
  await at(page, "home");
  await expect(page.locator(".reader")).toHaveCount(0);
});

test("the section menu leads directly to deep links on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/?read");
  await page.locator(".menu-button").click();
  const dialog = page.getByRole("dialog");
  const button = dialog.locator('[aria-controls="parts-explorer"]');
  await expect(button).toHaveAccessibleName(/Show the parts of/);
  const links = dialog.locator("#parts-explorer");
  await expect(links).toBeHidden();
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(button).toHaveAccessibleName(/Hide the parts of/);
  await expect(links.locator("a")).toHaveCount(5);
  await button.click();
  await expect(links).toBeHidden();
  await button.click();
  await links.locator('[href="#explorer-precision"]').click();
  await expect(page).toHaveURL(/#explorer-precision$/);
  await expect(dialog.locator("figcaption")).toContainText("06 / 12");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/#explorer$/);
  await expect(page.locator("#explorer")).toBeInViewport();
});

test("timeline filters, references and the opt-in Hive film remain accessible", async ({
  page,
}) => {
  const embeds: string[] = [];
  await page.route("https://www.youtube-nocookie.com/**", async (route) => {
    embeds.push(route.request().url());
    await route.fulfill({
      contentType: "text/html",
      body: "<p>Hive Helsinki</p>",
    });
  });
  await page.goto("/?read#timeline");
  const dialog = page.getByRole("dialog");
  const events = dialog.locator("details:visible");
  await expect(events).toHaveCount(11);
  const refs = dialog.locator("[data-event=TietoCaretech] .reference");
  await expect(refs).toHaveCount(2);
  await expect(refs.last().locator("a")).toHaveAttribute(
    "href",
    LINKS.aiArticle,
  );
  await expect(refs.last().locator("small")).toContainText("2024");
  const highlights = dialog.locator("[data-filter=highlights]");
  await highlights.click();
  await expect(highlights).toHaveAttribute("aria-pressed", "true");
  await expect(dialog).toHaveAccessibleName("Professional Highlights");
  await expect(events).toHaveCount(4);
  await expect(events.last()).toContainText("SataEdu");
  await dialog.locator("[data-filter=all]").click();
  await expect(events).toHaveCount(11);
  await dialog.locator("[data-event=Hive] summary").click();
  await expect(dialog.locator("iframe")).toHaveCount(0);
  expect(embeds).toEqual([]);
  await dialog.locator(".watch-hive").click();
  await expect(
    dialog
      .frameLocator('iframe[title="Hive Helsinki"]')
      .getByText("Hive Helsinki"),
  ).toBeVisible();
  expect(embeds).toEqual([
    "https://www.youtube-nocookie.com/embed/" + LINKS.hiveVideo + "?autoplay=1",
  ]);
  await dialog.locator(".close").click();
  await expect(page.locator("iframe")).toHaveCount(0);
});
