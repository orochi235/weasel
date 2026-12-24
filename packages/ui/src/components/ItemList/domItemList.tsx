import type { ReactElement } from 'react';
import {
  measureRowList, type CutGroup, type HeadlessComponent, type RowListFace, type RowListLayout,
} from '@weasel-js/ui-logic';
import { nodeText } from '../../nodeText';
import type { DomTarget } from '../../createDomMeasureEnv';
import { isDrawn, ItemList, type ItemListProps, type ItemListRow } from './ItemList';

/** An {@link ItemList} as the shared measure reads it. */
export interface DomItemListState {
  readonly props: ItemListProps;
  /** The width of a row's `leading` or `trailing` content, which measuring cannot read off a React node. Absent,
   *  such content is measured as 0 wide. */
  slotWidth?(row: ItemListRow, slot: 'leading' | 'trailing'): number;
  /** The text a row's label renders, where its React node does not hold it, as a component rendering a translation
   *  does not. Absent, each label is measured by its text content. */
  labelText?(row: ItemListRow): string;
  /** The size of what `renderGroup` draws for `group`, inside the head's padding, where its text content does not say,
   *  as an icon or a control does not. Absent, each head is measured as its text content, wrapped at the list's width. */
  headSize?(group: CutGroup): { width: number; height: number };
  /** The size inside the empty state's padding for content that cannot be measured as plain text. */
  emptySize?(): { width: number; height: number };
}

/** What `state`'s list shows, as `measureRowList` reads it: each row's label by `labelText`, by default its text
 *  content, its cuts and group heads, and its axis. Once any row has trailing content every row gets a trailing cell,
 *  an empty one 0 wide, as `ItemList` draws its grid. */
export function itemListFaceOf(state: DomItemListState): RowListFace {
  const { props } = state;
  const trailingColumn = props.rows.some((r) => isDrawn(r.trailing));
  const width = (r: ItemListRow, slot: 'leading' | 'trailing') =>
    (!isDrawn(r[slot]) ? (slot === 'trailing' && trailingColumn ? 0 : undefined) : state.slotWidth?.(r, slot) ?? 0);
  const { renderGroup, cutLabel, cutBusy } = props;
  return {
    rows: props.rows.map((r) => ({
      id: r.id, label: state.labelText?.(r) ?? nodeText(r.label), leadingWidth: width(r, 'leading'), trailingWidth: width(r, 'trailing'),
    })),
    ...(props.empty != null ? { empty: state.emptySize?.() ?? nodeText(props.empty) } : {}),
    ...(props.axis ? { axis: props.axis } : {}),
    ...(props.cuts?.length ? {
      cuts: {
        names: props.cuts, editable: props.onCutsChange !== undefined,
        ...(props.minGroup !== undefined ? { minGroup: props.minGroup } : {}),
        ...(cutLabel ? { label: cutLabel } : {}),
        ...(cutBusy ? { busy: cutBusy } : {}),
      },
    } : {}),
    ...(renderGroup ? { head: (g: CutGroup) => state.headSize?.(g) ?? nodeText(renderGroup(g)) } : {}),
  };
}

/**
 * {@link ItemList} on the measure/draw contract a HUD list implements too: `measure` is `@weasel-js/ui-logic`'s
 * `measureRowList` (pass `createDomMeasureEnv(el)`, and the column's width as both width bounds, since the list fills its
 * column), and `draw` renders the list, its rows, cut bars, and group heads laid out by `ItemList.module.css` and
 * `CutBar.module.css` from the same tokens.
 */
export const domItemList: HeadlessComponent<DomItemListState, RowListLayout, DomTarget<HTMLDivElement>, ReactElement> = {
  measure: (state, c, env) => measureRowList(itemListFaceOf(state), c, env),
  draw: (state, target) => <ItemList {...state.props} ref={target.ref} />,
};
