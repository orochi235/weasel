import type { IconRef } from '@weasel-js/icons';
import { scrolledPlaceOf } from '@weasel-js/routing';
import { Icon } from '@weasel-js/ui/components/Icon';
import { SegmentedBar, type SegmentedBarItem } from '@weasel-js/ui/components/Segmented';
import { TOKEN_CATEGORIES, type TokenCategory } from '@weasel-js/ui/components/TokenPanel';
import { useEffect, useRef, useState } from 'react';
import { icon } from '../../icons.gen';

const ICONS: Record<TokenCategory, IconRef> = {
  color: icon('ui:drop'),
  type: icon('ui:type'),
  size: icon('core:measure'),
  motion: icon('ui:curveEaseInOut'),
  depth: icon('ui:layers'),
  other: icon('ui:more'),
};

const PANEL = '.fg-css-vars';
const HOST = '.lk-sidebar-section, .lk-panel-tile';
const MANUAL = ['wheel', 'touchmove', 'keydown'] as const;

const LIST = '.fg-css-vars__list';

/** The top of the list's own scroller, which is the line a section counts as reached at. */
function readLine(panel: Element): number {
  return (panel.querySelector(LIST) ?? panel).getBoundingClientRect().top;
}

/** What holds the bar and the panel: the section the bar sits in, docked or torn out, or else the page. */
function rootOf(bar: Element | null): Element {
  return bar?.closest(HOST) ?? document.body;
}

function sectionsOf(panel: Element): HTMLElement[] {
  return [...panel.querySelectorAll<HTMLElement>('[data-token-category]')];
}

/** Where a jump left the list and the section it went to. */
interface Hold {
  readonly scroller: Element;
  readonly top: number;
  readonly target: Element;
  /** How far the section's top sat below the list's top line. */
  readonly offset: number;
}

function offsetOf(target: Element, panel: Element): number {
  return target.getBoundingClientRect().top - readLine(panel);
}

/** Whether a hold still stands: its list is the panel's and has not scrolled, and its section has not moved in it,
 *  as folding a section above it moves it. */
function holds(hold: Hold, panel: Element | null): boolean {
  if (!panel?.contains(hold.scroller) || !hold.scroller.contains(hold.target)) return false;
  return Math.abs(hold.scroller.scrollTop - hold.top) <= 1 && Math.abs(offsetOf(hold.target, panel) - hold.offset) <= 1;
}

function sameList<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** The CSS Vars panel's sections as a row of icons: picks one to scroll to it, and lights the one at the top. */
export function SectionJump() {
  const ref = useRef<HTMLDivElement>(null);
  const [present, setPresent] = useState<readonly TokenCategory[]>([]);
  const [current, setCurrent] = useState<TokenCategory | null>(null);
  // A picked section stays lit until the list or the section moves from where the jump left it, the list is replaced,
  // or the reader scrolls by hand: near the end of the list it cannot reach the top.
  const held = useRef<Hold | null>(null);

  useEffect(() => {
    // The root outlives a remount of the panel.
    const root = rootOf(ref.current);
    const read = () => {
      const panel = root.querySelector(PANEL);
      const sections = panel ? sectionsOf(panel) : [];
      const categories = sections.map((s) => s.dataset.tokenCategory as TokenCategory);
      setPresent((was) => (sameList(was, categories) ? was : categories));
      if (held.current && !holds(held.current, panel)) held.current = null;
      if (!panel || held.current) return;
      const line = readLine(panel) + 1;
      let top = sections[0]?.dataset.tokenCategory as TokenCategory | undefined;
      for (const s of sections) if (s.getBoundingClientRect().top <= line) top = s.dataset.tokenCategory as TokenCategory;
      setCurrent(top ?? null);
    };
    const release = () => {
      held.current = null;
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { childList: true, subtree: true });
    // Capturing, so a scroll anywhere above the panel reaches it whichever box ends up scrolling.
    document.addEventListener('scroll', read, { capture: true, passive: true });
    for (const type of MANUAL) document.addEventListener(type, release, { capture: true, passive: true });
    return () => {
      observer.disconnect();
      document.removeEventListener('scroll', read, { capture: true });
      for (const type of MANUAL) document.removeEventListener(type, release, { capture: true });
    };
  }, []);

  const items: SegmentedBarItem<TokenCategory>[] = TOKEN_CATEGORIES.map(({ id, title }) => ({
    value: id,
    label: <Icon name={ICONS[id]} size={14} />,
    ariaLabel: title,
    tooltip: title,
    disabled: !present.includes(id),
  }));

  const jump = (next: TokenCategory | null) => {
    const panel = rootOf(ref.current).querySelector(PANEL);
    const target = next && panel?.querySelector(`[data-token-category="${next}"]`);
    const scroller = panel?.querySelector(LIST);
    if (!panel || !target || !scroller) return;
    const place = scrolledPlaceOf(target, scroller);
    if (!place) return;
    setCurrent(next);
    scroller.scrollTop = place.y;
    held.current = { scroller, top: scroller.scrollTop, target, offset: offsetOf(target, panel) };
  };

  return (
    <div ref={ref} className="fg-css-vars__jump">
      <SegmentedBar aria-label="Jump to section" variant="flat" size="sm" items={items} value={current} allowDeselect onChange={(next) => jump(next ?? current)} />
    </div>
  );
}
