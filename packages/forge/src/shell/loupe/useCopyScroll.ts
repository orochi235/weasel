import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { standAt } from '../../standAt';
import { watchContent } from '../../watchContent';
import { scrollerOf } from './trialAt';

/** Scrolls `to` where the story in `main` stands. */
function stand(main: HTMLElement, to: HTMLElement | null) {
  const from = scrollerOf(main);
  if (from && to) standAt(to, { left: from.scrollLeft, top: from.scrollTop });
}

/**
 * Keeps the copy in `slot` standing where the story in `main` does: as the story scrolls, and as the copy's content
 * grows, since a copy still short clamps where it can stand. Answers a function to call after each commit of the
 * copy's content, which can replace its scroller.
 */
export function useCopyScroll(main: HTMLElement, slot: HTMLElement): () => void {
  const watched = useRef<{ el: HTMLElement; stop: () => void } | null>(null);
  const sync = useCallback(() => {
    // Found from the slot, not through the copy's host ref, which a re-render of the host detaches until after its
    // content's layout effects have run.
    const to = scrollerOf(slot.querySelector<HTMLElement>(':scope > .fg-lens-copy > [data-fg-copy]'));
    if (watched.current?.el === to) return stand(main, to);
    watched.current?.stop();
    watched.current = to ? { el: to, stop: watchContent(to, () => stand(main, to)) } : null;
    stand(main, to);
  }, [main, slot]);
  // In a layout effect, whose cleanup runs before the next commit's `sync`: a passive one would stop what that started.
  useLayoutEffect(
    () => () => {
      watched.current?.stop();
      watched.current = null;
    },
    [sync],
  );
  // Heard on the host as it captures, so a scroller that replaces the one there at mount is still followed.
  useEffect(() => {
    const onScroll = (event: Event) => {
      if (event.target === scrollerOf(main)) sync();
    };
    main.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => main.removeEventListener('scroll', onScroll, { capture: true });
  }, [main, sync]);
  return sync;
}
