import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { isWideLayout, prefersReducedMotion } from "../device";
import { clamp, smoothstep } from "../math";
import { readViewport } from "../scrollTimeline";
import { useScene } from "../useScene";
import type { FilmId } from "./films";
import {
  removeFilmSection,
  updateFilmSection,
  type Cue as TimelineCue,
} from "./filmTimeline";
import { blockState, holdProgress } from "./holdProgress";
import "./film.css";

type Spacing = {
  /** Height in viewport heights on wide screens … */
  vh: number;
  /** … and on narrow ones (defaults to the wide value). */
  narrow?: number;
};

const spacingStyle = ({ vh, narrow }: Spacing) =>
  ({
    "--space": `${vh}vh`,
    "--space-narrow": `${narrow ?? vh}vh`,
  }) as CSSProperties;

/** Empty scroll distance: room for the film on its own. */
export const Space = (spacing: Spacing) => (
  <div
    className="film-space"
    style={spacingStyle(spacing)}
    aria-hidden="true"
  />
);

/** A moment in the film pinned to this point of the scroll, with no content. */
export const Mark = ({ at }: { at: number }) => (
  <div className="film-mark" data-cue={at} aria-hidden="true" />
);

/** How long a block stays on screen by default (viewport heights of scroll). */
const DEFAULT_HOLD = 90;

type CueProps = {
  /**
   * Film time (s) in the middle of the block's time on screen. Without it
   * the block follows the film without steering it.
   */
  at?: number;
  children: ReactNode;
  className?: string;
  /** The block's anchor, for links (placed so a link lands mid-hold). */
  id?: string;
  /** Where the block sits across the screen. */
  align?: "start" | "center" | "end";
  /**
   * How long the block stays in place, in viewport heights of scroll, on
   * wide screens and on narrow ones.
   */
  hold?: number;
  holdNarrow?: number;
  /** The block's place in the page (its hold), for the navigation. */
  ref?: Ref<HTMLDivElement>;
};

/**
 * A block of real content tied to a moment in the film. It does not scroll
 * past like a credit roll: it waits out of sight, comes in where it stands
 * on the screen the way the question in the pupil does, stays there for
 * `hold` of scrolling while the film goes on behind it, and fades out
 * again. Its place in the page (the hold) keeps the document order, the
 * anchor and the scroll distance.
 */
export const Cue = ({
  at,
  children,
  className,
  id,
  align = "start",
  hold = DEFAULT_HOLD,
  holdNarrow,
  ref,
}: CueProps) => (
  <div
    ref={ref}
    className="film-hold"
    data-section={id}
    data-cue={at}
    data-hold={hold}
    data-hold-narrow={holdNarrow ?? hold}
    style={
      {
        "--hold": `${hold}vh`,
        "--hold-narrow": `${holdNarrow ?? hold}vh`,
      } as CSSProperties
    }
  >
    {id ? <span id={id} className="film-anchor" aria-hidden="true" /> : null}
    <div
      className={`film-cue film-cue--${align} reveal-item${className ? ` ${className}` : ""}`}
    >
      {children}
    </div>
    <div className="film-hold-space" aria-hidden="true" />
  </div>
);

type FilmSectionProps = {
  film: FilmId;
  children: ReactNode;
  className?: string;
  id?: string;
  /**
   * The section's name. Without one the stage is a plain wrapper, for
   * content that brings its own sections.
   */
  labelledBy?: string;
  label?: string;
  /** Empty distance before the first block and after the last one. */
  lead: Spacing;
  tail: Spacing;
};

/**
 * The parts of a block, whose opacity carries its fading (the block itself
 * must not, see film.css): headings, lines, list items, buttons, anything
 * marked `film-part`. A container marked `film-parts` is not a part itself;
 * its `film-part` children are. In a block that scrolls with the page, each
 * part fades in and out on its own, where it is on the screen.
 */
const PART_SELECTOR = [
  ".film-part",
  ".film-copy > :not(.film-parts, .film-list, .stage-work-list, .stage-skills, .film-actions)",
  ".film-list > li",
  ".stage-work-list > li",
  ".stage-skills > *",
  ".film-actions > *",
].join(", ");

/** Room kept clear above a held block for the navigation (px). */
const NAV_ROOM = 80;
/** A held block must leave this much of the screen free (px): room for
 * the navigation and a phone's toolbars. Taller blocks scroll instead. */
const SCREEN_MARGIN = 100;
/**
 * A held block comes and goes with the scroll alone, the way the panels of
 * a product page do: how far it has come in is read from the scroll
 * position, never from a clock. It fades in over `FADE` of scrolling (in
 * viewport heights), `EDGE` after its hold begins, rising `RISE` px into
 * place; it stays; and it fades out over as much scrolling, done `EDGE`
 * before its hold ends, going on up as it does. So it is the same at any
 * pace, stops where the scroll stops, and scrolling back plays it in
 * reverse. Two blocks are never there at once: one has gone before its hold
 * ends, the next begins after its own has begun.
 */
const EDGE = 0.04;
const FADE = 0.22;
const RISE = 24;
/** Every hold is this much longer than asked (see `.film-hold-space`). */
const HOLD_SCALE = 1.2;
const HOLD_SCALE_NARROW = 1.3;
/**
 * A block may come in beats (elements marked `film-beat`, e.g. a capability's
 * words and then its screens): each beat comes this much scrolling (in
 * viewport heights) after the one before it, and leaves as much before it —
 * the first to come is the last to go.
 */
const BEAT_SHIFT = 0.06;

/**
 * Within a beat its parts come in one after another, top to bottom — the
 * heading, then each line or item, then the buttons — and go bottom to top:
 * each starts this share of the fade after the one before, the whole
 * cascade taking at most CASCADE_SPREAD of it.
 */
const CASCADE = 0.14;
const CASCADE_SPREAD = 0.5;

/** How far a part has come in (0–1) at its beat's `level`: the `order`th of
 * `of` parts in the beat. */
const cascade = (level: number, order: number, of: number) => {
  if (of < 2) return smoothstep(0, 1, level);
  const step = Math.min(CASCADE, CASCADE_SPREAD / (of - 1));
  return smoothstep(0, 1, clamp(level * (1 + step * (of - 1)) - step * order));
};

type Part = {
  element: HTMLElement;
  /** The beat it belongs to (see BEAT_DELAY). */
  beat: number;
  /** Its place among its beat's parts, and how many there are. */
  order: number;
  of: number;
  /** Its top in the section (px) and its height, for blocks that scroll. */
  top: number;
  height: number;
  /** Last opacity written (0–1); -1 = none yet. */
  opacity: number;
};

type Block = {
  element: HTMLElement;
  hold: HTMLElement | null;
  mark: boolean;
  parts: Part[];
  /** Top of its hold in the section (px), and the block's height. */
  top: number;
  height: number;
  /** Scroll it stays in place (px); 0 when it scrolls with the page. */
  holdPx: number;
  /** Where it stands on the screen while held (px from the top). */
  pin: number;
  /** What moves: its beats, or the block as a whole; each with how far it
   * has come in (0–1) and the transform last written to it. */
  beats: Array<{
    element: HTMLElement;
    level: number;
    transform: string;
  }>;
  /** Last veil written; -1 = none yet. */
  veil: number;
  /** Whether it takes clicks: not while it is out of sight. */
  touchable: boolean;
};

/** An element's top inside `ancestor`, through the offset parents. */
const offsetWithin = (element: HTMLElement, ancestor: HTMLElement) => {
  let top = 0;
  let node: HTMLElement | null = element;
  while (node && node !== ancestor) {
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return top;
};

/**
 * One stage of the journey: a tall section whose scroll distance drives a
 * film, with its content blocks in document order (readable, focusable and
 * searchable at any pace). Each block holds still on the screen for its
 * stretch of the scroll while the film plays behind it: it fades in part
 * after part, top to bottom (see CASCADE), rising into place, stays, and
 * fades out the same way, all with the scroll (see FADE), and its veil (see
 * film.css) softens the film behind it. A block too tall for the screen
 * scrolls with the page instead, fading in and out at the edges. With
 * reduced motion everything simply stays visible, in the page's flow.
 */
const FilmSection = ({
  film,
  children,
  className,
  id,
  labelledBy,
  label,
  lead,
  tail,
}: FilmSectionProps) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const blocksRef = useRef<Block[]>([]);
  const nearRef = useRef(true);

  // Measure and place the blocks whenever layout changes, so the scroll
  // scene never has to read layout.
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const measure = () => {
      const { vh } = readViewport();
      const narrow = !isWideLayout();
      const reduced = prefersReducedMotion();
      const elements = Array.from(
        section.querySelectorAll<HTMLElement>(".film-cue, .film-mark"),
      );
      // A block measured again (its content changed, e.g. a tab) keeps how
      // far it has come in, so it does not fade out and in again.
      const previous = new Map(
        blocksRef.current.map((block) => [block.element, block]),
      );
      // Sizes first: holding a block does not change its size.
      const blocks: Block[] = elements.map((element) => {
        const mark = element.classList.contains("film-mark");
        const hold = mark
          ? null
          : (element.parentElement as HTMLElement | null);
        const height = element.offsetHeight;
        const held =
          !!hold && !reduced && height <= vh - SCREEN_MARGIN && vh > 0;
        const holdVh = hold
          ? Number(narrow ? hold.dataset.holdNarrow : hold.dataset.hold)
          : 0;
        return {
          element,
          hold,
          mark,
          parts: [],
          top: 0,
          height,
          holdPx: held
            ? (holdVh * (narrow ? HOLD_SCALE_NARROW : HOLD_SCALE) * vh) / 100
            : 0,
          // Centred in the room below the navigation, a little high.
          pin: held
            ? Math.max(NAV_ROOM, Math.round((vh - height) / 2 - 10))
            : 0,
          beats: [],
          veil: -1,
          touchable: true,
        };
      });
      // Then place them: a held block is sticky at its pin, and its hold
      // takes only the scroll it is held for — its own height is given back
      // below it, where the next block, held too, stays out of sight until
      // its turn. A next block that scrolls with the page (too tall for the
      // screen: About on a phone) is seen as it comes, so it follows this
      // one instead of passing over it, and this one goes up ahead of it.
      blocks.forEach(({ element, hold, holdPx, pin, height }, index) => {
        if (!hold) return;
        const held = holdPx > 0;
        const next = blocks.slice(index + 1).find((other) => !other.mark);
        const giveBack = held && (!next || next.holdPx > 0);
        element.classList.toggle("film-cue--held", held);
        element.style.top = held ? `${pin}px` : "";
        hold.classList.toggle("film-hold--flow", !held);
        hold.style.marginBottom = giveBack ? `${-height}px` : "";
      });
      // Positions last, once the page has taken its new shape.
      blocks.forEach((block) => {
        const { element, hold, mark } = block;
        block.top = offsetWithin(mark ? element : hold!, section);
        const beats = mark
          ? []
          : Array.from(element.querySelectorAll<HTMLElement>(".film-beat"));
        if (!mark && !beats.length) beats.push(element);
        const before = previous.get(element)?.beats;
        block.beats = beats.map((beat) => {
          const was = before?.find((other) => other.element === beat);
          return {
            element: beat,
            level: was?.level ?? 0,
            transform: "",
          };
        });
        block.parts = mark
          ? []
          : Array.from(
              element.querySelectorAll<HTMLElement>(PART_SELECTOR),
            ).map((part) => ({
              element: part,
              beat: Math.max(
                0,
                beats.findIndex((beat) => beat.contains(part)),
              ),
              order: 0,
              of: 1,
              top: offsetWithin(part, section),
              height: part.offsetHeight,
              opacity: -1,
            }));
        // Their order within their beats, top to bottom (document order).
        block.parts.forEach((part) => {
          const inBeat = block.parts.filter(
            (other) => other.beat === part.beat,
          );
          part.order = inBeat.indexOf(part);
          part.of = inBeat.length;
        });
        // A link lands in the middle of the hold (anchors scroll to 28vh
        // above themselves, see film.css).
        const anchor = hold?.querySelector<HTMLElement>(
          ":scope > .film-anchor",
        );
        if (anchor) {
          anchor.style.top = block.holdPx
            ? `${Math.round(vh * 0.28 - block.pin + block.holdPx / 2)}px`
            : "0px";
        }
      });
      blocksRef.current = blocks;
      // The film is at a block's time in the middle of its hold (for a block
      // that scrolls: as its centre crosses the middle of the screen).
      const cues: TimelineCue[] = blocks
        .map((block) => {
          const source = block.mark ? block.element : block.hold!;
          const time = source.dataset.cue;
          if (time === undefined) return null;
          // The timeline puts a cue where `offset` crosses mid-screen.
          const offset = block.holdPx
            ? block.top - block.pin + block.holdPx / 2 + vh / 2
            : block.top + block.height / 2;
          return { offset, time: Number(time) };
        })
        .filter((cue): cue is TimelineCue => cue !== null);
      updateFilmSection(film, { cues, height: section.offsetHeight });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    section
      .querySelectorAll<HTMLElement>(".film-cue")
      .forEach((block) => observer.observe(block));
    return () => {
      observer.disconnect();
      removeFilmSection(film);
    };
  }, [film]);

  useScene(sectionRef, (frame) => {
    updateFilmSection(film, { top: frame.top, height: frame.height });
    // Far from the screen every block is simply hidden: settle them once,
    // then skip the section until it comes near again.
    if (!frame.near && !nearRef.current) return;
    nearRef.current = frame.near;
    const reduced = prefersReducedMotion();
    // As the eased scroll position sees it, so wheels that scroll in steps
    // still fade smoothly.
    const { smoothY: y, vh } = frame.viewport;
    blocksRef.current.forEach((block) => {
      const { element, mark, parts, top, height, holdPx, pin } = block;
      if (mark) return;
      if (reduced) {
        element.style.removeProperty("--veil");
        block.veil = -1;
        block.beats.forEach((beat) => {
          beat.element.style.transform = "";
          beat.transform = "";
          beat.level = 1;
        });
        element.style.pointerEvents = "";
        block.touchable = true;
        holdProgress.set(element, 1);
        parts.forEach((part) => {
          if (part.opacity === 1) return;
          part.opacity = 1;
          part.element.style.opacity = "";
        });
        return;
      }
      const held = holdPx > 0;
      // Held: how far through its time in place it is. Scrolling with the
      // page: where it is on the screen.
      const progress = (y - (frame.top + top - pin)) / (holdPx || 1);
      const blockTop = frame.top + top - y;
      holdProgress.set(
        element,
        held ? progress : (vh - blockTop) / (vh + height),
      );
      // Held: each beat of it (or the block as a whole) is as far in as the
      // scroll has come into its hold, and as far out as it is from the
      // hold's end. The beats carry the motion, their parts and the veil the
      // opacity — never the block itself, which would cut the veil off from
      // the films.
      const into = (y - (frame.top + top - pin)) / vh;
      const left = holdPx / vh - into;
      const beatOpacity = block.beats.map((beat, index) => {
        if (!held) return 1;
        const shift = EDGE + index * BEAT_SHIFT;
        const coming = clamp((into - shift) / FADE);
        const going = clamp((left - shift) / FADE);
        beat.level = Math.min(coming, going);
        const opacity = smoothstep(0, 1, beat.level);
        // It rises into place, and on up as it goes.
        const rise =
          going < 1
            ? -(1 - smoothstep(0, 1, going)) * RISE
            : (1 - smoothstep(0, 1, coming)) * RISE;
        const transform =
          opacity > 0 && rise !== 0
            ? `translate3d(0, ${rise.toFixed(1)}px, 0)`
            : "";
        if (transform !== beat.transform) {
          beat.transform = transform;
          beat.element.style.transform = transform;
        }
        return opacity;
      });
      // The veil lies behind the first beat, the words.
      const veil = held
        ? (beatOpacity[0] ?? 0)
        : Math.min(
            smoothstep(vh, vh * 0.5, blockTop),
            smoothstep(0, vh * 0.34, blockTop + height),
          );
      // In steps of 2 %: every change restyles the whole block.
      const steppedVeil = Math.round(veil * 50) / 50;
      if (steppedVeil !== block.veil) {
        block.veil = steppedVeil;
        element.style.setProperty("--veil", String(steppedVeil));
      }
      // Out of sight, it must not catch the clicks meant for the block on
      // screen (it may lie over it while it slides in or away).
      const visible = held ? Math.max(...beatOpacity) : veil;
      if (held) {
        const shown = into >= EDGE && left >= EDGE;
        blockState.set(element, { shown, visible, pin });
      }
      const touchable = visible > 0.05;
      if (touchable !== block.touchable) {
        block.touchable = touchable;
        element.style.pointerEvents = touchable ? "" : "none";
      }
      parts.forEach((part) => {
        let shown: number;
        if (held) {
          const beat = block.beats[part.beat];
          shown = beat ? cascade(beat.level, part.order, part.of) : 0;
        } else {
          // In over the lower part of the screen, out under the navigation.
          const partTop = frame.top + part.top - y;
          shown = Math.min(
            smoothstep(vh * 0.98, vh * 0.74, partTop),
            smoothstep(vh * 0.04, vh * 0.22, partTop + part.height),
          );
        }
        const opacity = Math.round(shown * 100) / 100;
        if (opacity === part.opacity) return;
        part.opacity = opacity;
        part.element.style.opacity = opacity >= 1 ? "" : String(opacity);
      });
    });
  });

  const classes = `film-section film-section--${film}${className ? ` ${className}` : ""}`;
  if (!labelledBy && !label) {
    return (
      <div
        ref={sectionRef as RefObject<HTMLDivElement | null>}
        id={id}
        className={classes}
      >
        <Space {...lead} />
        {children}
        <Space {...tail} />
      </div>
    );
  }
  return (
    <section
      ref={sectionRef}
      id={id}
      className={classes}
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : label}
    >
      <Space {...lead} />
      {children}
      <Space {...tail} />
    </section>
  );
};

export default FilmSection;
