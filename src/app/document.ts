import type { AppLocale, Messages } from "../content/messages";
import {
  EMAIL,
  SEO_BY_LOCALE,
  getStructuredData,
  canonicalUrl,
} from "../content/seo";
import { icon } from "../ui/icons";

export function updateMetadata(lang: AppLocale) {
  document.title = SEO_BY_LOCALE[lang].title;
  document.querySelector<HTMLMetaElement>('meta[name="description"]')!.content =
    SEO_BY_LOCALE[lang].description;
  document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href =
    canonicalUrl(lang);
  for (const [property, content] of Object.entries({
    "og:url": canonicalUrl(lang),
    "og:locale": SEO_BY_LOCALE[lang].ogLocale,
    "og:locale:alternate": SEO_BY_LOCALE[lang].ogLocaleAlternate,
    "og:image:alt": SEO_BY_LOCALE[lang].imageAlt,
    "og:title": SEO_BY_LOCALE[lang].title,
    "og:description": SEO_BY_LOCALE[lang].description,
  })) {
    document.querySelector<HTMLMetaElement>(
      `meta[property="${property}"]`,
    )!.content = content;
  }
  document.querySelector('script[type="application/ld+json"]')!.textContent =
    JSON.stringify(getStructuredData(lang));
}

const confirmations = new WeakMap<HTMLButtonElement, number>();
export async function copyAddress(button: HTMLButtonElement, t: Messages) {
  const status = button.nextElementSibling!;
  try {
    await navigator.clipboard.writeText(EMAIL);
    button.innerHTML = icon("check");
    status.textContent = t.contactEmailCopied;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(button.previousElementSibling!);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    status.textContent = t.copyFail;
  }
  clearTimeout(confirmations.get(button));
  const timer = window.setTimeout(() => {
    button.innerHTML = icon("copy");
    status.textContent = "";
    confirmations.delete(button);
  }, 2400);
  confirmations.set(button, timer);
}
