import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { scrolledPlaceOf } from '@weasel-js/routing';
import { observeLaidOut, prefersReducedMotion } from '@weasel-js/react';
import { compositeKey, createHolds } from '@weasel-js/registry';
import { ownMatches } from '@weasel-js/gestures';

/** One observed section: its id and its top edge, in the container's
 *  coordinates (its `getBoundingClientRect().top` less the container's). */
export interface SectionOffset {
  id: string;
  top: number;
}

/**
 * The section a reader is looking at: the last one whose top edge has passed
 * the container's, within `slack` of it so a heading flush with the top counts
 * as arrived. Null until one has — the settings above the first section belong
 * to the group itself, and marking a section the reader has not reached yet
 * points them at the wrong place.
 *
 * Given `endHeight`, the container's visible height when it is scrolled as far
 * as it goes, the last section whose top shows within it wins instead: a last
 * section shorter than the container never reaches the top, and the reader
 * at the end is looking at it.
 *
 * Offsets arrive in document order and are not re-sorted — a caller reading
 * them off the DOM already has them that way, and sorting would hide a
 * measurement that came back wrong.
 */
export function pickActiveSection(
  offsets: readonly SectionOffset[],
  slack = 8,
  endHeight?: number,
): string | null {
  let active: string | null = null;
  for (const { id, top } of offsets) {
    if (top - slack > 0 && (endHeight === undefined || top >= endHeight)) break;
    active = id;
  }
  return active;
}

/** The container's visible height when it scrolls and is scrolled to its end, else undefined. */
function heightAtEnd(root: HTMLElement): number | undefined {
  const { scrollTop, scrollHeight, clientHeight } = root;
  return scrollHeight > clientHeight && scrollTop + clientHeight >= scrollHeight - 1 ? clientHeight : undefined;
}

const SECTION = 'data-spy-section';

/** On every container a spy watches, so one inside a section of another keeps its sections to itself. */
const SPY_ROOT = 'data-spy-root';

/** The containers watched, each marked while any spy watches it. */
const watchedRoots = createHolds<HTMLElement>((root) => {
  root.setAttribute(SPY_ROOT, '');
  return () => root.removeAttribute(SPY_ROOT);
});

/** `root`'s own sections by id, the first of each. */
function sectionsIn(root: HTMLElement): Map<string, HTMLElement> {
  const found = new Map<string, HTMLElement>();
  for (const el of ownMatches(root, `[${SECTION}]`, `[${SPY_ROOT}]`)) {
    const id = el.getAttribute(SECTION)!;
    if (!found.has(id)) found.set(id, el);
  }
  return found;
}

/** Where each of `root`'s sections in `ids` stands, in that order. */
function offsetsIn(root: HTMLElement, ids: readonly string[]): SectionOffset[] {
  const rootTop = root.getBoundingClientRect().top;
  const sections = sectionsIn(root);
  return ids.flatMap((id) => {
    const el = sections.get(id);
    return el ? [{ id, top: el.getBoundingClientRect().top - rootTop }] : [];
  });
}

/** Calls `measure` when `root` or one of its sections in `ids` resizes. Returns the stop. */
function watchSizes(root: HTMLElement, ids: readonly string[], measure: () => void): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {};
  const resized = new ResizeObserver(() => measure());
  const watched = new Set<Element>();
  const watch = (): void => {
    for (const el of watched) {
      if (!root.contains(el)) {
        watched.delete(el);
        resized.unobserve(el);
      }
    }
    const sections = sectionsIn(root);
    for (const id of ids) {
      const el = sections.get(id);
      if (el && !watched.has(el)) {
        watched.add(el);
        observeLaidOut(resized, el);
      }
    }
  };
  observeLaidOut(resized, root);
  watch();
  // A section can mount after this ran, rendered lazily or once its data loads.
  const mounted = typeof MutationObserver === 'undefined' ? null : new MutationObserver(watch);
  mounted?.observe(root, { childList: true, subtree: true });
  return () => {
    resized.disconnect();
    mounted?.disconnect();
  };
}

/** Options for {@link useScrollSpy}. */
export interface UseScrollSpyOptions {
  /** The scrolling element holding the sections. */
  rootRef: RefObject<HTMLElement | null>;
  /** The sections' ids, in document order. Each section is the element under the container whose
   *  `data-spy-section` attribute holds its id: `<section data-spy-section="general">`. The sections of another
   *  spied container inside this one are that one's. */
  ids: readonly string[];
  /** Pixels of tolerance at the container's top edge. */
  slack?: number;
  /** Whether `scrollTo` scrolls smoothly, the default, where the reader's motion setting allows it, or goes there at once. */
  behavior?: 'smooth' | 'instant';
}

/** What {@link useScrollSpy} returns. */
export interface ScrollSpy {
  /** Id of the section in view, or null before anything is measured. */
  active: string | null;
  /**
   * Scroll `id` to the container's top and hold that answer until the scroll
   * settles; past that while `id` shows at the container's end, until the reader scrolls. Without the hold, the scroll the click causes is observed on its
   * way past every intervening section and the rail flickers through them.
   */
  scrollTo: (id: string) => void;
}

/** How long the container has to sit still before a programmatic scroll counts
 *  as over, for when `scrollend` never arrives — Safari and Firefox have not
 *  shipped it. Counted from the last `scroll` event, not from the start: a
 *  smooth scroll on a slow machine runs longer than any fixed allowance. */
const SETTLE_MS = 700;

/**
 * Which of a scrolling container's sections is in view, for a navigation rail
 * that follows the reader. Positions are read on the container's own `scroll`
 * event — already throttled to the frame by the browser — rather than through
 * `IntersectionObserver`, so the decision stays a pure function of measured
 * offsets ({@link pickActiveSection}) and is testable apart from the DOM.
 */
export function useScrollSpy(options: UseScrollSpyOptions): ScrollSpy {
  const { rootRef, ids, slack, behavior = 'smooth' } = options;
  const [active, setActive] = useState<string | null>(null);
  // Set while a programmatic scroll runs: what to report, instead of what the
  // moving container would say.
  const heldRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const releaseRef = useRef<(() => void) | null>(null);
  // The section a settled programmatic scroll was sent to, kept while it shows at the container's end until the
  // reader scrolls: it could not reach the top, and the end rule would otherwise mark a later section.
  const pickedRef = useRef<string | null>(null);
  // Where an instant jump left the container: its own scroll event arrives later, and moves nothing from there.
  const jumpedToRef = useRef<number | null>(null);
  const key = compositeKey(ids);

  // The container the listeners are on, so one mounted after the hook, or replaced, gets them too.
  const [root, setRoot] = useState<HTMLElement | null>(null);

  const measure = useCallback((): void => {
    const root = rootRef.current;
    if (!root) return;
    if (heldRef.current !== null) {
      setActive(heldRef.current);
      return;
    }
    const offsets = offsetsIn(root, ids);
    const end = heightAtEnd(root);
    const picked = pickedRef.current;
    const keep = picked !== null && end !== undefined && offsets.some((o) => o.id === picked && o.top < end);
    setActive(keep ? picked : pickActiveSection(offsets, slack, end));
    // `ids` is compared by content through `key`: a caller deriving the array
    // each render would otherwise resubscribe on every one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootRef, key, slack]);

  // Every render, since a ref fills without one; it sets state only when the container changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (rootRef.current !== root) setRoot(rootRef.current);
  });

  useLayoutEffect(() => {
    if (!root) return;
    const release = watchedRoots.hold(root);
    return () => {
      release();
      pickedRef.current = null;
      jumpedToRef.current = null;
    };
  }, [root]);

  // A resize of the container or of a section moves the tops with no `scroll` event.
  useEffect(() => {
    if (!root) return;
    measure();
    const scrolled = (): void => {
      if (jumpedToRef.current === root.scrollTop) return;
      jumpedToRef.current = null;
      pickedRef.current = null;
      measure();
    };
    root.addEventListener('scroll', scrolled, { passive: true });
    const unwatch = watchSizes(root, ids, measure);
    return () => {
      root.removeEventListener('scroll', scrolled);
      unwatch();
    };
    // `measure` changes with `ids`' content, which is all this reads of them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, measure]);

  const scrollTo = useCallback((id: string): void => {
    const root = rootRef.current;
    if (!root) return;
    const el = sectionsIn(root).get(id);
    if (!el) return;
    // A scroll interrupted by the next one would otherwise leave its
    // listeners behind to fire against a later scroll.
    releaseRef.current?.();
    const place = scrolledPlaceOf(el, root);
    if (behavior === 'instant') {
      if (place) root.scrollTop = place.y;
      jumpedToRef.current = root.scrollTop;
      pickedRef.current = id;
      setActive(id);
      return;
    }
    heldRef.current = id;
    setActive(id);
    const settle = (): void => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(release, SETTLE_MS);
    };
    const release = (): void => {
      if (releaseRef.current === release) releaseRef.current = null;
      heldRef.current = null;
      pickedRef.current = id;
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      timerRef.current = null;
      root.removeEventListener('scrollend', release);
      root.removeEventListener('scroll', settle);
      measure();
    };
    releaseRef.current = release;
    settle();
    root.addEventListener('scrollend', release);
    root.addEventListener('scroll', settle, { passive: true });
    if (place) root.scrollTo?.({ top: place.y, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [rootRef, measure, behavior]);

  useEffect(() => () => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    releaseRef.current?.();
  }, []);

  return { active, scrollTo };
}
