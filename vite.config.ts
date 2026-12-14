import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { defineConfig, type HtmlTagDescriptor } from "vite";
import { quickRead } from "./src/ui/reader";
import { journey } from "./src/ui/journey";
import { languages } from "./src/content/messages";
import {
  canonicalUrl,
  getStructuredData,
  RECRUITER_KEYWORDS,
  SEO_BY_LOCALE,
  SITE_NAME,
  SITE_URL,
  SOCIAL_IMAGE_URL,
  SOCIAL_IMAGE_HEIGHT,
  SOCIAL_IMAGE_WIDTH,
} from "./src/content/seo";

const alternates = {
  en: canonicalUrl("en"),
  fi: canonicalUrl("fi"),
  "x-default": SITE_URL,
};
const seo = SEO_BY_LOCALE.en;
const metadata: HtmlTagDescriptor[] = [
  { tag: "title", children: seo.title.replaceAll("&", "&amp;") },
  { tag: "meta", attrs: { name: "description", content: seo.description } },
  { tag: "meta", attrs: { name: "keywords", content: RECRUITER_KEYWORDS } },
  {
    tag: "meta",
    attrs: { name: "twitter:card", content: "summary_large_image" },
  },
  ...Object.entries({
    "og:type": "website",
    "og:title": seo.title,
    "og:description": seo.description,
    "og:site_name": SITE_NAME,
    "og:locale": seo.ogLocale,
    "og:locale:alternate": seo.ogLocaleAlternate,
    "og:url": SITE_URL,
    "og:image": SOCIAL_IMAGE_URL,
    "og:image:width": String(SOCIAL_IMAGE_WIDTH),
    "og:image:height": String(SOCIAL_IMAGE_HEIGHT),
    "og:image:alt": seo.imageAlt,
  }).map(([property, content]) => ({
    tag: "meta",
    attrs: { property, content },
  })),
  { tag: "link", attrs: { rel: "canonical", href: SITE_URL } },
  ...Object.entries(alternates).map(([hreflang, href]) => ({
    tag: "link",
    attrs: { rel: "alternate", hreflang, href },
  })),
  {
    tag: "script",
    attrs: { type: "application/ld+json" },
    children: JSON.stringify(getStructuredData("en")),
  },
];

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

// Public GLBs retain their authoring filenames. Change the browser cache
// key when a model changes, even when its skeleton is replaced in place.
function modelUrls() {
  const folder = new URL("./public/models/", import.meta.url);
  const urls: Record<string, string> = {};
  for (const file of readdirSync(folder)) {
    if (!file.endsWith(".glb")) continue;
    const version = createHash("sha256")
      .update(readFileSync(new URL(file, folder)))
      .digest("hex")
      .slice(0, 12);
    urls[file.slice(0, -4)] = "./models/" + file + "?v=" + version;
  }
  return urls;
}

export default defineConfig({
  base: "./",
  define: { __MODEL_URLS__: JSON.stringify(modelUrls()) },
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
      transformIndexHtml(html) {
        // Provide an immediately paintable cover plus an HTML-only reading path.
        return {
          html: html
            .replace("<!--cover-->", journey(languages.en, "en"))
            .replace("<!--fallback-->", quickRead(languages.en, "en", true)),
          // Keep the charset and viewport declarations at the start of the file.
          tags: metadata.map((tag) => ({ ...tag, injectTo: "head" as const })),
        };
      },
      generateBundle() {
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
  ],
});
