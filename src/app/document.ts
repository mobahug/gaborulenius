import type { AppLocale, Messages } from "../content/messages";
import { EMAIL, metadata } from "../content/seo";
import { icon } from "../ui/icons";

// Compatibility for the original query-string language links.
export function updateMetadata(lang: AppLocale) {
  const { title, url, graph, names, properties } = metadata(lang);
  document.title = title;
  document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href = url;
  function set(key: "name" | "property", entries: Record<string, string>) {
    for (const [name, value] of Object.entries(entries)) {
      document.querySelector<HTMLMetaElement>(
        `meta[${key}="${name}"]`,
      )!.content = value;
    }
  }
  set("name", names);
  set("property", properties);
  document.querySelector('script[type="application/ld+json"]')!.textContent =
    JSON.stringify(graph);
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
