import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { defineConfig } from "vite";
import { quickRead } from "./src/ui/reader";
import { journey } from "./src/ui/journey";
import { languages, type AppLocale } from "./src/content/messages";
import { alternates, localeFile, metadata, SITE_URL } from "./src/content/seo";

function escapeHTML(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function portfolio(html: string, lang: AppLocale) {
  const t = languages[lang];
  const { title, url, graph, names, properties } = metadata(lang);
  const tags = [
    `<title>${escapeHTML(title)}</title>`,
    ...Object.entries(names).map(
      ([name, value]) => `<meta name="${name}" content="${escapeHTML(value)}">`,
    ),
    ...Object.entries(properties).map(
      ([name, value]) =>
        `<meta property="${name}" content="${escapeHTML(value)}">`,
    ),
    `<link rel="canonical" href="${url}">`,
    ...Object.entries(alternates).map(
      ([code, href]) =>
        `<link rel="alternate" hreflang="${code}" href="${href}">`,
    ),
    `<script type="application/ld+json">${JSON.stringify(graph).replaceAll("<", "\\u003c")}</script>`,
  ];
  return html
    .replace('<html lang="en">', `<html lang="${lang}">`)
    .replace("<!--metadata-->", () => tags.join("\n    "))
    .replace("Loading the journey", () => escapeHTML(t.loadingJourney))
    .replace("Skip intro", () => escapeHTML(t.skipIntro))
    .replace("<!--cover-->", () => journey(t, lang))
    .replace("<!--fallback-->", () => quickRead(t, lang, true));
}

function sitemap() {
  const links = Object.entries(alternates)
    .map(
      ([language, href]) =>
        `    <xhtml:link rel="alternate" hreflang="${language}" href="${href}"/>`,
    )
    .join("\n");
  const entries = [alternates.en, alternates.fi]
    .map((url) => `  <url>\n    <loc>${url}</loc>\n${links}\n  </url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries}
</urlset>\n`;
}

// Keep model and texture URLs fresh when the artist replaces a file.
// Only paths with a real, pre-generated alternative can switch quality.
function versions() {
  const result: Record<string, string> = {};
  for (const dir of [
    "models",
    "compact/models",
    "compact/materials",
    "compact/scene",
  ]) {
    const folder = new URL("./public/" + dir + "/", import.meta.url);
    for (const file of readdirSync(folder).sort()) {
      if (!/\.(glb|webp)$/.test(file)) continue;
      const hash = createHash("sha256")
        .update(readFileSync(new URL(file, folder)))
        .digest("hex")
        .slice(0, 12);
      result["./" + dir + "/" + file] = "?v=" + hash;
    }
  }
  return result;
}

export default defineConfig({
  base: "./",
  define: { __ASSET_VERSIONS__: JSON.stringify(versions()) },
  server: {
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.work/**"],
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith("/three/build/three.core.js")) return "three-core";
          if (id.endsWith("/three/build/three.module.js"))
            return "three-renderer";
          if (id.includes("/three/examples/jsm/")) return "three-loaders";
        },
      },
    },
  },
  plugins: [
    {
      name: "static-portfolio",
      transformIndexHtml(html, context) {
        if (!context.server) return;
        const path = (context.originalUrl ?? context.path).split("?")[0];
        return portfolio(
          html,
          path.endsWith("/" + localeFile("fi")) ? "fi" : "en",
        );
      },
      generateBundle: {
        order: "post",
        handler(_, bundle) {
          // Localise the built shell after Vite has resolved and hashed its
          // entrypoints. Both pages use exactly the same CSS and JS chunks.
          const page = bundle["index.html"];
          if (!page || page.type !== "asset" || typeof page.source !== "string")
            throw new Error("Missing portfolio shell");
          // Both languages and the short reader use the two Latin faces.
          // Start them with the stylesheet instead of waiting for layout.
          const fonts = Object.keys(bundle)
            .filter(
              (name) =>
                name.includes("-latin-wght-normal-") && name.endsWith(".woff2"),
            )
            // Vite emits these assets as their reads finish. Keep the
            // display face first on every platform and in both documents.
            .sort()
            .map(
              (file) =>
                `<link rel="preload" as="font" type="font/woff2" crossorigin href="./${file}">`,
            )
            .join("\n    ");
          const html = page.source.replace(
            "<!--metadata-->",
            `<!--metadata-->\n    ${fonts}`,
          );
          page.source = portfolio(html, "en");
          this.emitFile({
            type: "asset",
            fileName: localeFile("fi"),
            source: portfolio(html, "fi"),
          });
          this.emitFile({
            type: "asset",
            fileName: "sitemap.xml",
            source: sitemap(),
          });
          this.emitFile({
            type: "asset",
            fileName: "robots.txt",
            source: `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}sitemap.xml\n`,
          });
        },
      },
    },
  ],
});
