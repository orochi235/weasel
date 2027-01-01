import type { ReactNode } from 'react';
import { prefStringHeld, prefValueOrDefault, type PrefList, type PrefString } from '@weasel-js/prefs';
import { ListEditor, type ListEditorProps } from '../../ListEditor';
import { TokenField } from '../../TokenField';
import { entriesDisabled, entryDisabledAt } from './entry';
import type { LeafContext } from '../form/renderContext';
import { entryContext } from '../leafDrawing/renderLeaf';
import { PARAMS_SETTLES, PARAMS_TEXT_WAIT_MS, type ParamsSurface } from '../form/commitPolicy';
import { isReadout } from '../leafDrawing/readout';

/**
 * Whether a list's entries are plain text, drawn by {@link PrefTextList} as `ListEditor`'s own fields or as
 * `TokenField`'s chips. `drawn` says the surface has its own renderer for strings.
 */
export function prefListIsText(pref: PrefList, drawn: boolean): boolean {
  return pref.item.kind === 'string' && !drawn && (pref.item as PrefString).control !== 'textarea';
}

/** The entries of a text list as `ListEditor` takes them: anything that is not a string reads as the default of
 *  `pref`'s item, which is what a new entry starts as, or as empty with no `pref`. One past the item's `maxLength`
 *  reads cut to it, as a string setting's own value does. */
export function prefListTexts(value: unknown, pref?: PrefList): string[] {
  const empty = prefListTextDefault(pref);
  const held = (text: string): string => (pref === undefined ? text : prefStringHeld(pref.item as PrefString, text));
  return (Array.isArray(value) ? value : []).map((e) => (typeof e === 'string' ? held(e) : empty));
}

const prefListTextDefault = (pref: PrefList | undefined): string =>
  (typeof pref?.item.default === 'string' ? pref.item.default : '');

/** Props for {@link PrefTextList}: a text list's entries and limits, as `ListEditor` takes them. */
export type PrefTextListProps = Pick<
  ListEditorProps<string>,
  'value' | 'onChange' | 'minItems' | 'maxItems' | 'placeholder' | 'disabled' | 'readOnly' | 'entryDisabled' | 'aria-label' | 'onInput' | 'inputWaitMs' | 'onCancel'
> & { pref: PrefList };

/** A text list's control: a field per entry, or a chip per entry where the list's `control` is `tokens`. An entry
 *  follows the list's item: its `maxLength`, its `placeholder` where none is given, and its `readout`, under which its
 *  text is fixed while the list still adds and removes. */
export function PrefTextList({ pref, entryDisabled, placeholder, readOnly, onInput, inputWaitMs, onCancel, ...props }: PrefTextListProps) {
  const item = pref.item as PrefString;
  const fixed = isReadout(item);
  const shared = {
    ...props,
    placeholder: placeholder ?? item.placeholder,
    maxLength: item.maxLength,
    readOnly: readOnly === true || isReadout(pref),
  };
  if (pref.control === 'tokens') return <TokenField {...shared} reorder locked={fixed ? () => true : entryDisabled} />;
  return <ListEditor {...shared} onInput={onInput} inputWaitMs={inputWaitMs} onCancel={onCancel} entryReadOnly={fixed} entryDisabled={entryDisabled} newEntry={() => prefListTextDefault(pref)} />;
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
  surface,
  drawsStrings,
  renderItem,
}: {
  ctx: LeafContext;
  surface: ParamsSurface;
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
  };
  if (prefListIsText(pref, drawsStrings)) {
    const texts = prefListTexts(ctx.value, pref);
    const live = !(ctx.settles ?? PARAMS_SETTLES[surface]).string;
    return <PrefTextList {...shared} pref={pref} entryDisabled={entryDisabledAt(ctx, item, texts)} value={texts}
      onInput={live ? ctx.drafts?.setValue ?? ctx.setValue : undefined}
      inputWaitMs={ctx.textWaitMs ?? PARAMS_TEXT_WAIT_MS[surface]} onCancel={live ? ctx.drafts?.cancel : undefined} />;
  }
  return (
    <ListEditor<unknown>
      {...shared}
      readOnly={isReadout(pref)}
      value={Array.isArray(ctx.value) ? (ctx.value as unknown[]) : []}
      newEntry={() => item.default}
      // An entry is not pinned on its own: it shares the auto state of its list.
      renderEntry={(entry, set, name, i) => renderItem(entryContext(ctx, i, item, prefListEntry(pref, entry), set, name))}
    />
  );
}
