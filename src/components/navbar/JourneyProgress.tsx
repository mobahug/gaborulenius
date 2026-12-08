import { useEffect, useRef } from "react";
import { onDirectorFrame } from "../../journey/director/director";
import "./journeyProgress.css";

/**
 * How far the journey has come, on narrow screens, which have no section
 * rail: a thin gold line along the top of the screen that fills as the page
 * is scrolled — the rail's line, lying down. It comes in once the cover has
 * gone.
 */
const JourneyProgress = ({ visible }: { visible: boolean }) => {
  const fillRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let shown = -1;
    return onDirectorFrame(({ journeyProgress }) => {
      const fill = fillRef.current;
      const progress = Math.round(journeyProgress * 400) / 400;
      if (!fill || progress === shown) return;
      shown = progress;
      fill.style.transform = `scaleX(${progress})`;
    }, 50);
  }, []);

  return (
    <span
      className={`journey-progress${visible ? " is-visible" : ""}`}
      aria-hidden="true"
    >
      <span ref={fillRef} className="journey-progress-fill" />
    </span>
  );
};

export default JourneyProgress;
