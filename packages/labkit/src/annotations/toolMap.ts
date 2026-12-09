import type { KitToolId } from '@weasel-js/editing';
import { getOwn } from '@weasel-js/registry';
import type { TextToolId } from '@weasel-js/text-tools';
import { icon } from '../icons.gen';
import type { InstrumentList } from '../instrument/types';
import type { TrialTool } from '../tools/types';
import { MARK_LINE_OPTIONS, MARK_TEXT_OPTIONS } from './options';
import type { AnnotationKind } from './types';

/** A weasel tool an annotation tool drives: one `<SceneCanvas>` builds in, the pencil, which is
 *  `@weasel-js/path-tools`', or `@weasel-js/text-tools`' text. */
export type AnnotationWeaselTool = KitToolId | 'pencil' | TextToolId;

/** Which weasel tool an annotation tool drives, and what kind of mark that
 *  makes. `select` makes none. */
export interface AnnotationToolInfo {
  weaselTool: AnnotationWeaselTool;
  kind?: AnnotationKind;
}

// `arrow` and `stroke` have no weasel tool of their own, so the kind cannot be
// read back from the insert — the overlay takes it from the tool id it holds.
const TOOLS: Record<string, AnnotationToolInfo> = {
  select: { weaselTool: 'select' },
  stroke: { weaselTool: 'pencil', kind: 'stroke' },
  line: { weaselTool: 'line', kind: 'line' },
  arrow: { weaselTool: 'line', kind: 'arrow' },
  rect: { weaselTool: 'rect', kind: 'rect' },
  ellipse: { weaselTool: 'ellipse', kind: 'ellipse' },
  text: { weaselTool: 'text', kind: 'text' },
};

/** The tools a lab's rail gets when any instrument declares `annotations`.
 *  Ids share the lab's contribution namespace with its own `tools`, and the
 *  lab's tool slot holds whichever is active. */
export const ANNOTATION_TOOLS: readonly TrialTool[] = [
  // Not in `TOOLS`: an id the map does not carry is what leaves the overlay idle.
  { id: 'pointer', label: 'Interact', icon: icon('core:hand'), group: 'annotate' },
  { id: 'select', label: 'Select', icon: icon('editing:select'), group: 'annotate' },
  {
    id: 'stroke',
    options: MARK_LINE_OPTIONS,
    label: 'Freehand',
    icon: icon('core:pencil'),
    group: 'annotate',
  },
  {
    id: 'line',
    options: MARK_LINE_OPTIONS,
    label: 'Line',
    icon: icon('editing:line'),
    group: 'annotate',
  },
  {
    id: 'arrow',
    options: MARK_LINE_OPTIONS,
    label: 'Arrow',
    icon: icon('core:arrow'),
    group: 'annotate',
  },
  {
    id: 'rect',
    options: MARK_LINE_OPTIONS,
    label: 'Rectangle',
    icon: icon('editing:rect'),
    group: 'annotate',
  },
  {
    id: 'ellipse',
    options: MARK_LINE_OPTIONS,
    label: 'Ellipse',
    icon: icon('editing:ellipse'),
    group: 'annotate',
  },
  {
    id: 'text',
    options: MARK_TEXT_OPTIONS,
    label: 'Text',
    icon: icon('core:text'),
    group: 'annotate',
  },
];

/** The annotation tools a lab's rail carries for these instruments: none
 *  without an annotating instrument, else the union of what each asks for. */
export function labAnnotationTools(instruments: InstrumentList): readonly TrialTool[] {
  const wanted = new Set<string>();
  for (const i of instruments) {
    if (i.annotations == null) continue;
    if (i.annotations.tools == null) return ANNOTATION_TOOLS;
    for (const id of i.annotations.tools) wanted.add(id);
  }
  return ANNOTATION_TOOLS.filter((t) => wanted.has(t.id));
}

/** The options of annotation tool `id`, or undefined for one with none. */
export function annotationToolOptions(id: string | null): TrialTool['options'] {
  return ANNOTATION_TOOLS.find((t) => t.id === id)?.options;
}

/** What `id` drives, or undefined for a tool that is not one of these. */
export function annotationToolInfo(id: string | null): AnnotationToolInfo | undefined {
  return id === null ? undefined : getOwn(TOOLS, id);
}

/** The annotation tool a weasel tool stands for, when a pane's canvas activates it itself: the first that drives it,
 *  so `line` is a line rather than an arrow and `pencil` a freehand stroke. Undefined for one no annotation tool
 *  drives. */
export function annotationToolFor(weaselTool: string): string | undefined {
  return Object.keys(TOOLS).find((id) => getOwn(TOOLS, id)?.weaselTool === weaselTool);
}

/** Every weasel tool the overlay has to mount for this palette to work: core's built-ins, path-tools' pencil,
 *  and text-tools' `text`. */
export const ANNOTATION_WEASEL_TOOLS: readonly AnnotationWeaselTool[] = [
  ...new Set(Object.values(TOOLS).map((t) => t.weaselTool)),
];
