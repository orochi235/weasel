import { type FocusEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type ItemKind, itemsOf } from './items';
import type { TokenCategory, TokenEntry, TokenScale } from './tokenTypes';

/** Marks an element whose focus keeps its group arranged as it is, valued with the group. */
const GROUP = 'data-token-group';

/** Marks a row, a family or a scale as one of `group`'s for {@link useStillSections}. */
export const groupMark = (group: string) => ({ [GROUP]: group });

const activeIn = (el: Element): Element | null => (el.getRootNode() as Document | ShadowRoot).activeElement;

/** Whether a blur left its element focused, as the window losing focus does. */
export const blurredWithWindow = (event: FocusEvent): boolean => activeIn(event.target) === event.target;

function groupAt(body: Element, el: Element | null): string | null {
  const marked = el?.closest(`[${GROUP}]`);
  return marked && body.contains(marked) ? marked.getAttribute(GROUP) : null;
}

/** The group being edited, and the section and arrangement each of its tokens was drawn in when focus came to it. */
interface Kept {
  group: string;
  sections: ReadonlyMap<string, TokenCategory>;
  kinds: ReadonlyMap<string, ItemKind>;
}

type Sections = ReadonlyMap<TokenCategory, readonly TokenEntry[]>;

function sectionsOf(tokens: readonly TokenEntry[], categorize: (token: TokenEntry) => TokenCategory, kept: Kept | null): Sections {
  const sections = new Map<TokenCategory, TokenEntry[]>();
  for (const token of tokens) {
    const category = kept?.sections.get(token.name) ?? categorize(token);
    const section = sections.get(category);
    if (section) section.push(token);
    else sections.set(category, [token]);
  }
  return sections;
}

/**
 * The panel's tokens by section, what `itemsOf` is to keep them drawn in, and the props of the element around them. A
 * group stays arranged as it is while focus is in its rows, its family or its scale, since an edit there can change
 * what its tokens would draw as, or where they file, and would lose the field it is made in.
 */
export function useStillSections({ tokens, categorize, familySize, scales }: {
  tokens: readonly TokenEntry[];
  categorize: (token: TokenEntry) => TokenCategory;
  familySize: number;
  scales?: Readonly<Record<string, TokenScale>>;
}) {
  const [kept, setKept] = useState<Kept | null>(null);
  const sections = useMemo(() => sectionsOf(tokens, categorize, kept), [tokens, categorize, kept]);
  const ref = useRef<HTMLDivElement>(null);
  // A focused element that is removed sends no blur, and any render can remove it, so this looks after each.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const panel = ref.current;
    if (kept && !(panel && groupAt(panel, activeIn(panel)) === kept.group)) setKept(null);
  });
  const keep = (group: string): Kept => {
    const now: Kept & { sections: Map<string, TokenCategory>; kinds: Map<string, ItemKind> } = { group, sections: new Map(), kinds: new Map() };
    for (const [category, inSection] of sections) {
      for (const item of itemsOf(inSection, familySize, scales, kept?.kinds)) {
        for (const token of item.kind === 'row' ? [item.token] : item.tokens) {
          if (token.group !== group) continue;
          now.sections.set(token.name, category);
          now.kinds.set(token.name, item.kind);
        }
      }
    }
    return now;
  };
  const panel = {
    ref,
    onFocus: (event: FocusEvent<HTMLElement>) => {
      const group = groupAt(event.currentTarget, event.target);
      if (group !== null && group !== kept?.group) setKept(keep(group));
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (blurredWithWindow(event)) return;
      const to = groupAt(event.currentTarget, event.relatedTarget as Element | null);
      if (to !== kept?.group) setKept(null);
    },
  };
  return { sections, kinds: kept?.kinds, panel };
}
