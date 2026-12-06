import type { ReactNode } from 'react';
import { prefValueOrDefault, type PrefList, type PrefString } from '@weasel-js/prefs';
import { ListEditor, type ListEditorProps } from '../ListEditor';
import { TokenField } from '../TokenField';
import { entriesDisabled, entryDisabledAt } from './entry';
import type { LeafContext } from './renderContext';
import { entryContext } from './renderLeaf';
import { isReadout } from './readout';

/**
 * Whether a list's entries are plain text, drawn by {@link PrefTextList} as `ListEditor`'s own fields or as
 * `TokenField`'s chips. `drawn` says the surface has its own renderer for strings.
 */
export function prefListIsText(pref: PrefList, drawn: boolean): boolean {
  return pref.item.kind === 'string' && !drawn && (pref.item as PrefString).control !== 'textarea';
}

/** The entries of a text list as `ListEditor` takes them: anything that is not a string reads as the default of
 *  `pref`'s item, which is what a new entry starts as, or as empty with no `pref`. */
export function prefListTexts(value: unknown, pref?: PrefList): string[] {
  const empty = prefListTextDefault(pref);
  return (Array.isArray(value) ? value : []).map((e) => (typeof e === 'string' ? e : empty));
}

const prefListTextDefault = (pref: PrefList | undefined): string =>
  (typeof pref?.item.default === 'string' ? pref.item.default : '');

/** Props for {@link PrefTextList}: a text list's entries and limits, as `ListEditor` takes them. */
export type PrefTextListProps = Pick<
  ListEditorProps<string>,
  'value' | 'onChange' | 'minItems' | 'maxItems' | 'placeholder' | 'disabled' | 'readOnly' | 'entryDisabled' | 'aria-label'
> & { pref: PrefList };

/** A text list's control: a field per entry, or a chip per entry where the list's `control` is `tokens`. */
export function PrefTextList({ pref, entryDisabled, ...props }: PrefTextListProps) {
  if (pref.control === 'tokens') return <TokenField {...props} reorder locked={entryDisabled} />;
  return <ListEditor {...props} entryDisabled={entryDisabled} newEntry={() => prefListTextDefault(pref)} />;
}

/** What an entry of a list reads as: one holding nothing is the item's default, which is what a new entry starts as. */
export function prefListEntry(pref: PrefList, entry: unknown): unknown {
  return prefValueOrDefault(pref.item, entry);
}

/**
 * A `list` leaf: one control per entry, each drawn as the list's `item` leaf, and every edit commits the whole
 * array to every target. Targets whose lists differ are drawn mixed before this is reached.
 */
export function ListLeaf({
  ctx,
  drawsStrings,
  renderItem,
}: {
  ctx: LeafContext;
  /** The surface has a renderer of its own for strings, or for one of the list's entries: each entry is then drawn by `renderItem`. */
  drawsStrings: boolean;
  renderItem: (ctx: LeafContext) => ReactNode;
}) {
  const pref = ctx.pref as PrefList;
  const { item } = pref;
  const shared = {
    'aria-label': item.name || pref.name,
    onChange: ctx.setValue,
    minItems: pref.minItems,
    maxItems: pref.maxItems,
    disabled: entriesDisabled(ctx),
    readOnly: isReadout(pref),
  };
  if (prefListIsText(pref, drawsStrings)) {
    const texts = prefListTexts(ctx.value, pref);
    return <PrefTextList {...shared} pref={pref} entryDisabled={entryDisabledAt(ctx, item, texts)} value={texts} />;
  }
  return (
    <ListEditor<unknown>
      {...shared}
      value={Array.isArray(ctx.value) ? (ctx.value as unknown[]) : []}
      newEntry={() => item.default}
      // An entry is not pinned on its own: it shares the auto state of its list.
      renderEntry={(entry, set, name, i) => renderItem(entryContext(ctx, i, item, prefListEntry(pref, entry), set, name))}
    />
  );
}
