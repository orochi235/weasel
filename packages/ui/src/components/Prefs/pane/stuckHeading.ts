import { borderBoxOf, watchResize } from '@weasel-js/react';

/** The section's custom property holding its sticky heading's height, which rows under it read as their `scroll-margin-top`. */
const HEIGHT = '--pref-stuck-height';

/**
 * Keeps a section's sticky heading's height on the section, so a row scrolled to stops below the heading however
 * many lines its name wraps to, or however tall the control in it stands. Returns what undoes it; for `useAttachRef`.
 */
export function trackStuckHeading(heading: HTMLElement): (() => void) | undefined {
  const section = heading.parentElement;
  if (!section) return undefined;
  const stop = watchResize(heading, ([entry]) => {
    // The physical height: a vertical heading's block size is its width.
    const height = entry?.borderBoxSize?.[0] ? borderBoxOf(entry).height : heading.offsetHeight;
    section.style.setProperty(HEIGHT, `${height}px`);
  }, { box: 'border-box' });
  return () => {
    stop();
    section.style.removeProperty(HEIGHT);
  };
}
