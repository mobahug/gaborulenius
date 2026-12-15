import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/dm-sans";
import { updateMetadata, copyAddress } from "./app/document";
import { portfolioDialog } from "./app/dialog";
import { quickRead } from "./ui/reader";
import { journey } from "./ui/journey";
import { languages } from "./content/messages";
import { resolveLink, type Panel } from "./content/routes";
import { stops, type Stop } from "./content/chapters";
import { direct } from "./scene/director";
import { soundscape } from "./audio/soundscape";
const params = new URLSearchParams(location.search);
const read =
  params.has("read") && !["0", "false"].includes(params.get("read")!);
const root = document.documentElement;
const lang = (params.get("lang") ?? root.lang) === "fi" ? "fi" : "en";
const changeLanguage = root.lang !== lang;
const t = languages[lang];
const app = document.querySelector<HTMLElement>("#app")!;
const dialog = document.querySelector<HTMLDialogElement>("dialog")!;

const prefersStill = matchMedia("(prefers-reduced-motion: reduce)");
let still = prefersStill.matches;

root.lang = lang;
root.toggleAttribute("data-still", still);
if (changeLanguage) updateMetadata(lang);
// The production cover is pre-rendered. Refresh it in Vite development too
// so changes to the templates are visible without restarting the server.
if (import.meta.env.DEV || read || changeLanguage)
  app.innerHTML = read ? quickRead(t, lang) : journey(t, lang);
document.body.classList.toggle("read", read);
// WebKit can run this module before the stylesheet arrives. Measuring
// the unstyled chapters would leave every scroll target out of date.
const style = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"]');
if (style && !style.sheet && document.readyState !== "complete") {
  await new Promise<void>((resolve) => {
    const listeners = new AbortController();
    const ready = () => {
      listeners.abort();
      resolve();
    };
    const options = { signal: listeners.signal };
    style.addEventListener("load", ready, options);
    style.addEventListener("error", ready, options);
    // The link may already have failed before this module ran.
    window.addEventListener("load", ready, options);
  });
}
root.classList.remove("starting");

const sound = read ? null : soundscape(t);
const director = read
  ? null
  : direct(
      t,
      () => still,
      (p) => sound?.travel(p),
      (...args) => sound?.effect(...args),
    );

const popup = portfolioDialog(
  dialog,
  t,
  lang,
  read,
  () => still,
  () => director?.refresh(),
);
function updateMotion() {
  root.toggleAttribute("data-still", still);
  popup.updateMotion();
  director?.changeMotion();
}
prefersStill.addEventListener("change", () => {
  still = prefersStill.matches;
  updateMotion();
});

function activeSection(): Stop {
  if (director) return director.active();
  if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2)
    return "contact";
  return (
    [...stops]
      .reverse()
      .find(
        (s) =>
          (document.getElementById(s)?.getBoundingClientRect().top ??
            Infinity) <
          innerHeight * 0.45,
      ) ?? "home"
  );
}

function panel(id: Panel, job?: string, detail?: string) {
  director?.stop();
  popup.show(id, activeSection(), job, detail);
}
function navigate(id: string, animate: boolean) {
  if (dialog.open) dialog.close();
  const { section, view } = resolveLink(id, read);
  if (director) director.jump(section, animate && !view);
  else
    document
      .getElementById(section)
      ?.scrollIntoView({ behavior: animate && !still ? "smooth" : "instant" });
  if (view) panel(view, undefined, id);
}
document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLButtonElement>("button");
  const link = event.target.closest<HTMLAnchorElement>("a");
  if (
    link &&
    !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
  ) {
    if (link.closest(".languages") || link.classList.contains("mode")) {
      const current = activeSection();
      link.hash = current && current !== "home" ? current : "";
    }
    if (link.getAttribute("href")?.startsWith("#") && link.hash !== "#main") {
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, "", link.hash);
      navigate(link.hash.slice(1), true);
    }
    return;
  }
  if (!button) return;

  const { open, job } = button.dataset;
  if (open) panel(open as Panel, job);
  if (button.matches(".copy")) void copyAddress(button, t);
  if (button.matches(".print")) window.print();
  if (button.matches(".motion")) {
    still = !still;
    updateMotion();
  }
  if (button.matches(".start-tour,.tour-trigger")) {
    if (dialog.open) dialog.close();
    director?.play();
    document
      .querySelector<HTMLButtonElement>(".stop-tour")
      ?.focus({ preventScroll: true });
  }
});
document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (dialog.open || !director) return;
  const p = director.where();
  if (["ArrowRight", "ArrowLeft", "PageUp", "PageDown"].includes(event.key)) {
    event.preventDefault();
    const next =
      event.key === "ArrowRight" || event.key === "PageDown"
        ? Math.floor(p + 0.1) + 1
        : Math.ceil(p - 0.1) - 1;
    if (stops[next]) navigate(stops[next], true);
  }
});
window.addEventListener("hashchange", () =>
  navigate(location.hash.slice(1) || "home", false),
);
if (location.hash) navigate(location.hash.slice(1), false);
else if (new URLSearchParams(location.search).has("tour")) director?.play();
