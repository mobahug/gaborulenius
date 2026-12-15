import { writeFile } from "node:fs/promises";

// The cover only needs a small open wing and two faint silhouettes. Keep
// the full-resolution front/back atlas for butterflies in the 3D world.
async function coverArt(page) {
  const sources = await page.evaluate(async () => {
    async function thumbnail(file, height, wing = false) {
      const image = new Image();
      image.src = "./scene/" + file + ".webp";
      await image.decode();
      const canvas = document.createElement("canvas");
      const width = wing ? image.width / 2 : image.width;
      canvas.height = height;
      canvas.width = Math.round((width * height) / image.height);
      const context = canvas.getContext("2d");
      context.imageSmoothingQuality = "high";
      context.drawImage(
        image,
        0,
        0,
        width,
        image.height,
        0,
        0,
        canvas.width,
        height,
      );
      if (!wing) {
        const pixels = context.getImageData(0, 0, canvas.width, height);
        const data = pixels.data;
        // Only luminosity is visible in the leaves on the cover.
        for (let i = 0; i < data.length; i += 4) {
          const value = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
          data[i] = data[i + 1] = data[i + 2] = value;
          data[i + 3] = 51 * Math.round(data[i + 3] / 51);
        }
        context.putImageData(pixels, 0, 0);
      }
      return canvas.toDataURL("image/webp", wing ? 0.81 : 0.39).split(",")[1];
    }
    return {
      fern: await thumbnail("fern-near", 228),
      palm: await thumbnail("palm-high", 172),
      wing: await thumbnail("morpho", 156, true),
    };
  });
  for (const [name, data] of Object.entries(sources)) {
    await writeFile(
      "src/styles/cover/" + name + ".webp",
      Buffer.from(data, "base64"),
    );
  }
}

// Render every use of the mark from the same wing as the loading screen.
// Keeping the alpha on tab icons lets the outline work on both browser themes.
async function icons(page) {
  return page.evaluate(async () => {
    const wing = new Image();
    wing.src = "./scene/morpho.webp";
    await wing.decode();
    function draw(size, inset = 0, type = "image/png") {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.translate(size / 2, size / 2);
      if (inset) {
        const color = ctx.createRadialGradient(
          0,
          -size / 5,
          0,
          0,
          0,
          size * 0.7,
        );
        color.addColorStop(0, "#254934");
        color.addColorStop(1, "#041915");
        ctx.fillStyle = color;
        ctx.fillRect(-size / 2, -size / 2, size, size);
      }
      const half = Math.round(size * (0.5 - inset));
      const height = 2 * Math.round(half * 0.75);
      ctx.imageSmoothingQuality = "high";
      for (let side = 0; side < 2; side++) {
        ctx.drawImage(
          wing,
          0,
          0,
          wing.width / 2,
          wing.height,
          -half,
          -height / 2,
          half,
          height,
        );
        ctx.scale(-1, 1);
      }
      return canvas.toDataURL(type, 0.91).split(",")[1];
    }
    return {
      tabs: [16, 32, 48].map((size) => [size, draw(size)]),
      png: draw(96),
      touch: draw(180, 0.094),
      mask: draw(512, 0.175, "image/webp"),
      scalable: draw(192, 0, "image/webp"),
    };
  });
}

// The ICO container carries native pixel sizes for pinned tabs and shortcuts.
function ico(tabs) {
  const header = Buffer.alloc(6 + tabs.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(tabs.length, 4);
  let offset = header.length;
  const images = tabs.map(([size, base64], i) => {
    const png = Buffer.from(base64, "base64");
    const start = 6 + 16 * i;
    header[start] = header[start + 1] = size;
    header.writeUInt16LE(1, start + 4);
    header.writeUInt16LE(32, start + 6);
    header.writeUInt32LE(png.length, start + 8);
    header.writeUInt32LE(offset, start + 12);
    offset += png.length;
    return png;
  });
  return Buffer.concat([header, ...images]);
}

export async function identity(page, frames) {
  await coverArt(page);
  const assets = await icons(page);
  frames.set("favicon.ico", ico(assets.tabs));
  frames.set("favicon-96.png", Buffer.from(assets.png, "base64"));
  frames.set("apple-touch-icon.png", Buffer.from(assets.touch, "base64"));
  frames.set("morpho-512.webp", Buffer.from(assets.mask, "base64"));
  // Older bookmarks still request this URL. A favicon SVG cannot fetch
  // a separate texture when it is loaded as an image.
  frames.set(
    "favicon.svg",
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><image width="192" height="192" href="data:image/webp;base64,${assets.scalable}"/></svg>\n`,
    ),
  );

  const css = await page.addStyleTag({
    content: `
    .hero-lockup { padding: 0 0 14px; }
    .hero-lockup .display-name { font-size: 105px; }
    .hero-lockup .role { font-size: 18px; letter-spacing: .14em; margin-top: 24px; gap: 1.15em; }
    .hero-lockup .ornament { gap: 24px; margin-bottom: 20px; }
    .hero-lockup .ornament .star { display: none; }
    .hero-lockup .ornament > img { filter: drop-shadow(0 8px 11px #00101782); }
    .hero-lockup .ornament::before, .hero-lockup .ornament::after { width: 78px; }
    .tint { background:radial-gradient(ellipse 52% 32% at 50% 63%,#03100eba,transparent)!important; }
  `,
  });
  await page.evaluate(async (data) => {
    const hero = document.querySelector(".hero-lockup");
    const butterfly = new Image(164, 164);
    butterfly.src = "data:image/webp;base64," + data;
    await butterfly.decode();
    butterfly.style.marginBlock = "-20px";
    hero.querySelector(".ornament").append(butterfly);
  }, assets.scalable);
  try {
    for (const [file, source] of [
      ["social-card.jpg", "./"],
      ["social-card-fi.jpg", "./fi.html"],
    ]) {
      // Read the same role and location as the published cover.
      const copy = await page.evaluate(async (href) => {
        const html = await (await fetch(href)).text();
        const doc = new DOMParser().parseFromString(html, "text/html");
        return {
          lang: doc.documentElement.lang,
          role: doc.querySelector(".hero-lockup .role").innerHTML,
        };
      }, source);
      if (source.includes("fi.") && copy.lang !== "fi")
        throw Error("Missing Finnish cover");
      const role = page.locator(".hero-lockup .role");
      await role.evaluate((node, html) => {
        node.innerHTML = html;
      }, copy.role);
      await page.evaluate(() => document.fonts.ready);
      for (const selector of [".hero-lockup .role", ".display-name"]) {
        const { x, width } = await page.locator(selector).boundingBox();
        if (x < 286 || x + width > 914)
          throw Error(selector + " does not fit a square preview");
      }
      frames.set(file, await page.screenshot({ type: "jpeg", quality: 91 }));
    }
  } finally {
    await css.evaluate((node) => node.remove());
  }
}
