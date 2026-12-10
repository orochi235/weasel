import { type RefObject, useEffect } from 'react';
import { watchResize } from '@weasel-js/react';

const VAR = '--fg-cell-fit';

/**
 * Grows a fullscreen cell's stage past the trial's height when its story needs more. The stage is the trial's height
 * by default (`index.css`), as the story would get alone; this measures what the story's content needs at that height
 * and sets it as the stage's floor, so a document-like story is shown whole while one that fills its box keeps its own
 * scrolling panes. Measuring at the trial's height every time, never at the grown one, is what keeps a story sized by
 * its box from growing it without end.
 */
export function useFullscreenFit(stage: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const el = stage.current;
    if (!active || !el) return;
    const fit = () => {
      el.style.removeProperty(VAR);
      // The border box that shows the content whole: its scroll height plus any horizontal scrollbar.
      const needed = el.scrollHeight + el.offsetHeight - el.clientHeight;
      if (needed > el.offsetHeight) el.style.setProperty(VAR, `${needed}px`);
    };
    // Fitted after the observer's callbacks, not in one: a resize there leaves the cell's own observer undelivered.
    let pending: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(pending);
      pending = setTimeout(fit, 0);
    };
    // The story's boxes, not the stage: a story that fills it resizes with it, and `max()` in the CSS follows the
    // trial's height for one that does not.
    let unwatch = watchResize(el.children, schedule);
    // A child added or removed changes what the story needs even when no remaining box resizes, as when it empties.
    const children = new MutationObserver(() => {
      unwatch();
      unwatch = watchResize(el.children, schedule);
      schedule();
    });
    children.observe(el, { childList: true });
    return () => {
      clearTimeout(pending);
      children.disconnect();
      unwatch();
      el.style.removeProperty(VAR);
    };
  }, [stage, active]);
}
