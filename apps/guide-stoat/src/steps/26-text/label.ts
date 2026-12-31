import type { Fill } from '@weasel-js/paint';
import type { TextStyle } from '@weasel-js/text';
import type { TextNodeData } from '@weasel-js/text-tools';
import { STOAT_FONT } from './fonts';

/** A box's label: a text node of the kit's, so its data is the kit's, with Stoat's role beside it. `text` is the
 *  content, and what makes the node text. `runs` arrives when an edit styles a range: the same text, in styled
 *  pieces. */
export interface LabelData extends TextNodeData {
  role: 'label';
}

/** Every label's typography: centered lines, wrapped at the label's box. A run inherits whatever it does not set. */
const LABEL_STYLE: TextStyle = { fontFamily: STOAT_FONT, fontSize: 16, align: 'center', wrap: true };
/** The glyphs' paint. It is no part of the style: a text node keeps it in `fill`, the slot every node paints from. */
const LABEL_FILL: Fill = { paint: { color: '#1f2933' } };
/** How far the lines stay in from the label's box on every side, in world units. */
const LABEL_PADDING = 6;

/** A new label's data: plain text in the label style, its lines centered in the height of its box. */
export function labelData(text: string): LabelData {
  return { role: 'label', text, style: LABEL_STYLE, fill: LABEL_FILL, verticalAlign: 'center', padding: LABEL_PADDING };
}

/** A label as Chapters 11 to 25 saved it: its role and its text, with its look left to a painter of their own. */
interface EarlierLabel {
  role: 'label';
  text?: unknown;
}

/** Whether a node's data is a label from before this chapter: one with neither a style nor a fill of its own. */
export const isEarlierLabel = (data: unknown): data is EarlierLabel => (
  typeof data === 'object' && data !== null && (data as { role?: unknown }).role === 'label'
  && !('style' in data) && !('fill' in data)
);

/** A saved scene with each label from before this chapter given the data `labelData` makes, so it opens painted and
 *  editable as text. Every other node, and every label saved from here on, is left as it was. A scene it changes no
 *  longer matches the fingerprint of the history saved beside it, so that history is reported mismatched; one whose
 *  scene held no earlier label, but whose history would undo one back, is reported mismatched by `restoreSavedHistory`
 *  (`saved.ts`). */
export function withTextLabels<TSaved extends { readonly nodes: readonly { readonly data: unknown }[] }>(saved: TSaved): TSaved {
  if (!saved.nodes.some((node) => isEarlierLabel(node.data))) return saved;
  const nodes = saved.nodes.map((node) => (
    isEarlierLabel(node.data) ? { ...node, data: labelData(typeof node.data.text === 'string' ? node.data.text : '') } : node
  ));
  return { ...saved, nodes } as TSaved;
}
