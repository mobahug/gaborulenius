import type { AppLocale, Messages } from "../content/messages";
import type { Stop } from "../content/chapters";
import { LINKS } from "../content/data";
import { detailLink, type Panel } from "../content/routes";
import { detailBody } from "../ui/details";
import { startReplay } from "../ui/replay";
import { gallery } from "./gallery";
import { icon } from "../ui/icons";

function loadHive(button: HTMLButtonElement) {
  const video = document.createElement("iframe");
  video.src =
    "https://www.youtube-nocookie.com/embed/" + LINKS.hiveVideo + "?autoplay=1";
  video.title = "Hive Helsinki";
  video.allow = "autoplay; encrypted-media; picture-in-picture";
  video.allowFullscreen = true;
  video.referrerPolicy = "strict-origin-when-cross-origin";
  button.replaceWith(video);
  video.focus({ preventScroll: true });
}

export function portfolioDialog(
  dialog: HTMLDialogElement,
  t: Messages,
  lang: AppLocale,
  read: boolean,
  reduce: () => boolean,
  refresh: () => void,
) {
  const paper = dialog.querySelector<HTMLElement>(".paper")!;
  const close = dialog.querySelector<HTMLButtonElement>(".close")!;
  close.innerHTML = icon("close");
  close.setAttribute("aria-label", t.buttonClose);
  const screens = gallery(paper, t, reduce);
  let activeLink: string | undefined;

  function updateMotion() {
    const control = paper.querySelector<HTMLElement>(".motion");
    if (control)
      control.innerHTML = reduce()
        ? icon("play") + t.motionOff
        : icon("pause") + t.motionOn;
  }
  function filter(highlights: boolean) {
    paper.querySelector("h2")!.textContent = highlights
      ? t.qualificationHeadingHighlights
      : t.qualificationHeadingTimeline;
    paper
      .querySelectorAll<HTMLButtonElement>("[data-filter]")
      .forEach((b) =>
        b.setAttribute(
          "aria-pressed",
          String((b.dataset.filter === "highlights") === highlights),
        ),
      );
    paper.querySelectorAll("details").forEach((el) => {
      el.hidden = highlights && !el.hasAttribute("data-highlight");
    });
  }
  function expand(button: HTMLButtonElement) {
    const show = button.getAttribute("aria-expanded") !== "true";
    const parts = document.getElementById(
      button.getAttribute("aria-controls")!,
    )!;
    button.setAttribute("aria-expanded", String(show));
    button.setAttribute(
      "aria-label",
      (show ? t.navHideParts : t.navShowParts).replace(
        "{section}",
        button.dataset.label!,
      ),
    );
    parts.hidden = !show;
    if (show) parts.scrollIntoView({ block: "nearest" });
  }
  paper.addEventListener("click", (e) => {
    if (!(e.target instanceof Element)) return;
    const button = e.target.closest("button");
    if (!button) return;
    if (button.matches(".watch-hive")) loadHive(button);
    if (button.matches(".show-parts")) expand(button);
    if (button.dataset.filter) filter(button.dataset.filter === "highlights");
    if (dialog.dataset.view === "explorer-details") screens.handle(button);
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (dialog.dataset.view === "explorer-details" && screens.key(event.key))
      event.preventDefault();
  });

  function show(id: Panel, current: Stop, job?: string, detail?: string) {
    activeLink = detail;
    paper.innerHTML = detailBody(t, lang, id, read);
    paper.querySelector("h2")!.id = "detail-title";
    dialog.dataset.view = id;
    if (id === "neural-case") startReplay(paper, lang);
    if (id === "menu") {
      paper
        .querySelector('a[href="#' + current + '"]')
        ?.setAttribute("aria-current", "location");
      updateMotion();
    }
    if (job)
      paper.querySelectorAll("details").forEach((el) => {
        el.open = el.dataset.event === job;
      });
    if (id === "explorer-details") screens.reset(detail);
    document.body.setAttribute("data-dialog", "");
    dialog.showModal();
    dialog.scrollTop = 0;
    if (job && job !== "TietoCaretech")
      paper.querySelector("details[open]")?.scrollIntoView({ block: "start" });
    if (detail && (detail === "neural-method" || detail === "explorer-built"))
      document.getElementById(detail)?.scrollIntoView({ block: "start" });
    else if (detail?.startsWith("explorer-") && detail !== "explorer-details")
      paper.querySelector(".gallery")?.scrollIntoView({ block: "center" });
  }

  close.onclick = () => dialog.close();
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    screens.reset();
    document.body.removeAttribute("data-dialog");
    paper.innerHTML = "";
    // The browser queues close. A newer hash may already be awaiting navigation.
    const hash = location.hash.slice(1);
    const detail = hash === activeLink ? detailLink(hash) : undefined;
    activeLink = undefined;
    if (detail) history.replaceState(null, "", "#" + detail.stop);
    refresh();
  });

  return { show, updateMotion };
}
