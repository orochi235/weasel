import { prefIsCompound, type PrefLeaf, type PrefList, type PrefNumber } from '@weasel-js/prefs';
import { leafRendererOf, rendererOf, type LeafPlace } from '../../PrefsSource/rendererOf';

/** How much of its row a leaf's control takes: the control column beside the label, or the row's whole width under
 *  it. A `stacked` control sets its own width there; a `filled` one is stretched to the row's. */
export type RowWidth = 'column' | 'stacked' | 'filled';

/**
 * The room a leaf's control needs: `filled` where the renderer that draws it, named for its `at` or its kind, asks
 * (`wide`), `stacked` where its control is rows of its own, and the control column otherwise.
 */
export function rowWidthOf(
  leaf: PrefLeaf,
  renderers?: Record<string, { wide?: boolean } | undefined>,
  at?: LeafPlace,
): RowWidth {
  const custom = at === undefined ? rendererOf(renderers, leaf.kind) : leafRendererOf(renderers, at, leaf.kind);
  if (custom?.wide === true) return 'filled';
  if (leaf.kind === 'map' || leaf.kind === 'union') return 'stacked';
  const item = leaf.kind === 'list' ? (leaf as Partial<PrefList>).item : undefined;
  return item !== undefined && prefIsCompound(item) ? 'stacked' : 'column';
}

/** How wide a leaf's control reads best where it need not fill its row: a number's few digits, a list of those, a line of text, or
 *  as wide as it comes, which is a checkbox's and an app's own. `custom` says a renderer of the app's draws it. */
export type FieldWidth = 'number' | 'numbers' | 'text' | 'own';

const OWN_WIDTH: ReadonlySet<string> = new Set(['boolean', 'color', 'object', 'map', 'union']);

export function fieldWidthOf(leaf: PrefLeaf, custom: boolean): FieldWidth {
  if (custom || OWN_WIDTH.has(leaf.kind)) return 'own';
  if (leaf.kind === 'list') {
    const { item } = leaf as Partial<PrefList>;
    return item !== undefined && fieldWidthOf(item, false) === 'number' ? 'numbers' : 'own';
  }
  const isDigits = leaf.kind === 'quantity' || (leaf.kind === 'number' && (leaf as PrefNumber).control !== 'slider');
  return isDigits ? 'number' : 'text';
}
