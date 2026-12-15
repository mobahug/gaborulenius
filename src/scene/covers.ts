import { scenes } from "../content/chapters";
import { crossing, stills } from "./timeline";

export function covers(compact: boolean, portrait: string) {
  const art = document.querySelector<HTMLImageElement>(".base-art")!;
  const layers = document.querySelector<HTMLElement>(".landscapes")!;
  let fade: Animation | undefined;
  const stillUrl = (name: string, portrait = false) =>
    (compact ? "./compact/" : "./") +
    "scene/stills/" +
    name +
    (portrait ? "-mobile" : "") +
    (compact ? ".webp" : ".jpg");
  if (compact) {
    art.closest("picture")!.querySelector("source")!.srcset = stillUrl(
      scenes[0],
      true,
    );
    art.src = stillUrl(scenes[0]);
    if (!location.hash) art.loading = "eager";
  }
  const images = new Map<number, HTMLImageElement>([[0, art]]);
  if (location.hash) art.hidden = true;
  // The initial HTML paints immediately. Request only the active scene on a
  // deep link. A normal WebGL visit never downloads the other stills.
  function poster(i: number) {
    const cached = images.get(i);
    if (cached) {
      // Keep the fallback lazy behind the butterfly. Dismissing early
      // makes the cover visible, which requests the right image natively.
      if (
        cached.loading === "lazy" &&
        !document.documentElement.classList.contains("arriving")
      )
        cached.loading = "eager";
      if (cached.hidden) cached.hidden = false;
      return cached;
    }
    const { name } = stills[i];
    const picture = document.createElement("picture");
    const source = document.createElement("source");
    source.media = portrait;
    source.srcset = stillUrl(name, true);
    const image = new Image();
    image.alt = "";
    image.decoding = "async";
    image.className = "base-art " + name;
    picture.append(source, image);
    image.src = stillUrl(name);
    image.style.opacity = "0";
    layers.append(picture);
    images.set(i, image);
    return image;
  }

  function show(p: number) {
    fade?.cancel();
    fade = undefined;
    layers.hidden = false;
    const { a, b, amount } = crossing(p);
    if (amount < 1) poster(a);
    if (amount > 0) poster(b);
    images.forEach((img, id) => {
      img.style.zIndex = String(id);
      const alpha = id === a && amount < 1 ? 1 : id === b ? amount : 0;
      if (img.style.opacity !== String(alpha))
        img.style.opacity = String(alpha);
    });
  }

  function handoff(stage: HTMLCanvasElement, still: boolean) {
    // When the visitor has already been reading over a captured scene,
    // start the live view over it. The normal arrival has its own fade.
    const showing =
      !document.documentElement.classList.contains("arriving") &&
      [...images.values()].some(
        (img) => !img.hidden && img.style.opacity !== "0" && img.naturalWidth,
      );
    if (!showing || still) {
      layers.hidden = true;
      return;
    }
    const transition = stage.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 310,
      easing: "ease-in-out",
    });
    fade = transition;
    transition.onfinish = () => {
      if (fade !== transition) return;
      layers.hidden = true;
      fade = undefined;
    };
  }
  return { show, handoff };
}
