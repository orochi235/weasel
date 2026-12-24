import type { IconRef } from '@weasel-js/icons';
import { Icon } from '@weasel-js/ui/components/Icon';
import { SegmentedBar, type SegmentedBarItem } from '@weasel-js/ui/components/Segmented';
import { TOKEN_CATEGORIES, type TokenCategory } from '@weasel-js/ui/components/TokenPanel';
import { useScrollSpy } from '@weasel-js/ui/scroll-spy';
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

const LIST = '.fg-css-vars__list';
const HOST = '.lk-sidebar-section, .lk-panel-tile';

/** What holds the bar and the panel: the section the bar sits in, docked or torn out, or else the page. */
function rootOf(bar: Element | null): Element {
  return bar?.closest(HOST) ?? document.body;
}

function sameList<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** The CSS Vars panel's sections as a row of icons: picks one to scroll to it, and lights the one at the top. */
export function SectionJump() {
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLElement | null>(null);
  const [present, setPresent] = useState<readonly TokenCategory[]>([]);
  // Set only for the render it causes: the spy takes up a replaced list on one.
  const [, setList] = useState<HTMLElement | null>(null);

  useEffect(() => {
    // The root outlives a remount of the panel.
    const root = rootOf(ref.current);
    const read = () => {
      const list = root.querySelector<HTMLElement>(LIST);
      const sections = list ? [...list.querySelectorAll<HTMLElement>('[data-token-category]')] : [];
      const categories = sections.map((s) => s.dataset.tokenCategory as TokenCategory);
      listRef.current = list;
      setList(list);
      setPresent((was) => (sameList(was, categories) ? was : categories));
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const { active, scrollTo } = useScrollSpy({ rootRef: listRef, ids: present, slack: 1, behavior: 'instant' });
  // Above the first heading the reader is still at the top of the list, so the first section lights there.
  const current = present.find((id) => id === active) ?? present[0] ?? null;

  const items: SegmentedBarItem<TokenCategory>[] = TOKEN_CATEGORIES.map(({ id, title }) => ({
    value: id,
    label: <Icon name={ICONS[id]} size={14} />,
    ariaLabel: title,
    tooltip: title,
    disabled: !present.includes(id),
  }));

  return (
    <div ref={ref} className="fg-css-vars__jump">
      <SegmentedBar
        aria-label="Jump to section"
        variant="flat"
        size="sm"
        items={items}
        value={current}
        allowDeselect
        onChange={(next) => {
          const to = next ?? current;
          if (to) scrollTo(to);
        }}
      />
    </div>
  );
}
