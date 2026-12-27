import { type RefObject, useEffect } from 'react';
import { watchResize } from '@weasel-js/react';

const VAR = '--fg-cell-fit';

/**
 * Grows a fullscreen cell's stage past the trial's height when its story needs more. The stage is the trial's height
 * by default (`index.css`), as the story would get alone; this measures what the story's content needs at that height
 * and sets it as the stage's floor, so a document-like story is shown whole while one that fills its box keeps its own
 * scrolling panes. Measuring at the trial's height every time, never at the grown one, is what keeps a story sized by
 * its box from growing it without end, and what makes a fit answer the resize it caused with the same height.
 *
 * It fits again when either input changes: the content, or the space it is given (the stage's own box, the trial's, and
 * the window's, which a media query can answer with no box changing).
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
    const watchContent = () => watchResize(el.querySelectorAll('*'), schedule);
    const unwatchSpace = watchResize([el, el.closest('.fg-story__scroll')], schedule);
    window.addEventListener('resize', schedule);
    let unwatch = watchContent();
    const children = new MutationObserver((records) => {
      if (records.some(({ type }) => type === 'childList')) {
        unwatch();
        unwatch = watchContent();
      }
      if (records.some(({ target, type }) => target !== el || type === 'childList')) schedule();
    });
    children.observe(el, { childList: true, subtree: true, attributes: true, characterData: true });
    schedule();
    return () => {
      clearTimeout(pending);
      children.disconnect();
      unwatch();
      unwatchSpace();
      window.removeEventListener('resize', schedule);
      el.style.removeProperty(VAR);
    };
  }, [stage, active]);
}
