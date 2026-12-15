import type { AppLocale, Messages } from "../content/messages";

// Logit(island) - logit(islands) in the two original sentences and with
// a single head exchanged at the final position. See tools/island-probe.py.
const contrast = {
  original: { one: 2.8505859375, two: -2.9478759765625 },
  swapped: { one: -2.307861328125, two: 1.3746337890625 },
};

export function replay(t: Messages) {
  return `<p>${t.probeInstructions}</p>
    <div class="replay">
      <div class="sentence" lang="en">Lena and Omar displayed
        <span class="cue" role="radiogroup" aria-label="${t.cueLabel}">
          <label><input class="sr-only" type="radio" name="cue" value="one" checked><span>one</span></label>
          <label><input class="sr-only" type="radio" name="cue" value="two"><span>two</span></label>
        </span> small…
      </div>
      <output aria-live="polite" aria-atomic="true">
        <span><b lang="en">island</b> <span data-singular></span></span>
        <span><b lang="en">islands</b> <span data-plural></span></span>
      </output>
      <label class="exchange">
        <input type="checkbox" role="switch" aria-describedby="probe-explain">
        ${t.probeSwap}
      </label>
      <small id="probe-explain">${t.probeExplain}</small>
    </div>
    <small class="recording">${t.probeSource}</small>`;
}

export function startReplay(paper: HTMLElement, lang: AppLocale) {
  const panel = paper.querySelector<HTMLElement>(".replay")!;
  const two = panel.querySelector<HTMLInputElement>('[value="two"]')!;
  const swap = panel.querySelector<HTMLInputElement>('[role="switch"]')!;
  const scores = panel.querySelector("output")!;
  const singular = scores.querySelector("[data-singular]")!;
  const plural = scores.querySelector("[data-plural]")!;
  const percent = new Intl.NumberFormat(lang, {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  function update() {
    const pair = swap.checked ? contrast.swapped : contrast.original;
    const value = two.checked ? pair.two : pair.one;
    const share = 1 / (1 + Math.exp(-value));
    scores.style.setProperty("--singular", String(share));
    singular.textContent = percent.format(share);
    plural.textContent = percent.format(1 - share);
  }
  panel.addEventListener("change", update);
  update();
}
