/**
 * Edge labels: the one place a label node's spec is made, and the action that
 * adds or edits an edge's label on a double-click.
 */
import { followerHome, type AddNodeSpec, type AnyScene, type RectPose } from '@weasel-js/core';
import {
  ActionDisabledReason, defineAction, type Action, type ActionDeps, type GestureBinding, type InvocationCtx,
} from '@weasel-js/routing';
import { textEditJoin } from '@weasel-js/text-tools';
import type { MeasureRowText, RowTextStyle } from './body';
import { diagramEdgeOf } from './edgeTrait';
import { LABEL_DERIVE_POSE } from './label';
import { edgeLabels, labelEditable, labelScratchOf, shownLabelAt } from './labelDragLayer';
import { LABEL_PLACEMENT, type DiagramLabel } from './labelTrait';
import { estimatedWidth } from './rowMeasure';
import { ANYWHERE } from './reorder';
import { MIN_FONT_SIZE } from './rowStyle';
import { diagramThemeOf, roleEdgeStyle, themeLabelStyle } from './theme/resolve';
import type {} from './actionParamSchema';

/** The face an edge label is set in: the diagram's, two sizes down but no smaller than {@link MIN_FONT_SIZE}. */
export const labelStyleOf = (font: { fontFamily: string; fontSize: number }) => ({ ...font, fontSize: Math.max(MIN_FONT_SIZE, font.fontSize - 2) });

/** The diagram's face when the scene names none. */
export const DEFAULT_FONT = { fontFamily: 'sans-serif', fontSize: 12 };
export { GLYPH } from './rowMeasure';

const LABEL_STYLE: RowTextStyle = labelStyleOf(DEFAULT_FONT);
const LABEL_FILL = '#dbe7f2';

/** The box a label's text takes: measured width, and a height of the font size
 *  whatever the measure reports. */
export function labelSize(text: string, style: RowTextStyle, measure?: MeasureRowText): { width: number; height: number } {
  const sized = { ...style, fontSize: style.fontSize ?? LABEL_STYLE.fontSize! };
  return { width: measure !== undefined ? measure(text, sized).width : estimatedWidth(text, sized), height: sized.fontSize };
}

/** The id of edge `edgeId`'s label, the one along its route (`DataEdge.label`). */
export const edgeLabelIdOf = (edgeId: string): string => `${edgeId}/label`;

/** The id of the label at edge `edgeId`'s `from` or `to` end (`DataEdge.endLabels`). */
export const endLabelIdOf = (edgeId: string, end: 'from' | 'to'): string => `${edgeId}/label:${end}`;

/** Which end of `edgeId` the label `labelId` is the end label of, or `null` for any other label. */
export const labelEndOf = (edgeId: string, labelId: string | undefined): 'from' | 'to' | null =>
  labelId === endLabelIdOf(edgeId, 'from') ? 'from' : labelId === endLabelIdOf(edgeId, 'to') ? 'to' : null;

/** Where an end label sits: just off the end, to the left of travel. `to`'s is at `'end'`. */
export const END_LABEL_PLACEMENT: DiagramLabel = { at: 'start', offset: 4, inset: 4 };

/** Options for {@link edgeLabelSpec}. */
export interface EdgeLabelOptions<TLayer extends string> {
  layer: TLayer;
  /** Where along the edge it sits. Default {@link LABEL_PLACEMENT}. */
  label?: DiagramLabel;
  style?: RowTextStyle;
  /** The theme's label size (`themeLabelStyle(theme).fontSize`) `style` is set against, which a theme change moves
   *  the label from. Default the default style's own; with a `style` and none given, the scene's theme's. */
  themeFontSize?: number;
  /** Text color. */
  fill?: string;
  /** Sizes the box. Default: a per-character estimate. */
  measure?: MeasureRowText;
}

/** The label node for edge `edgeId`: a leaf that derives its pose from the edge's route. `id` defaults to
 *  {@link edgeLabelIdOf}. */
export function edgeLabelSpec<TLayer extends string>(
  edgeId: string, text: string, opts: EdgeLabelOptions<TLayer> & { id?: string },
): AddNodeSpec<unknown, TLayer, RectPose> {
  const style = opts.style ?? LABEL_STYLE;
  const themeFontSize = opts.themeFontSize ?? (opts.style === undefined ? LABEL_STYLE.fontSize : undefined);
  return {
    id: (opts.id ?? edgeLabelIdOf(edgeId)) as never,
    kind: 'mark',
    layer: opts.layer,
    pickable: false,
    pose: { x: 0, y: 0, ...labelSize(text, style, opts.measure) },
    data: {
      diagram: { label: opts.label ?? LABEL_PLACEMENT },
      text,
      style,
      ...(themeFontSize !== undefined ? { themeFontSize } : {}),
      fill: { paint: { color: opts.fill ?? LABEL_FILL } },
    },
    dependsOn: [edgeId as never],
    derivePose: LABEL_DERIVE_POSE as never,
  } as AddNodeSpec<unknown, TLayer, RectPose>;
}

/** The action that adds or edits an edge's label. */
export const EDIT_EDGE_LABEL_ACTION_ID = 'diagram.editEdgeLabel';

/** Options for {@link createEditEdgeLabelAction}. */
export interface EditEdgeLabelOptions {
  /** Runs in place of the default add-then-edit. `labelId` is the label the
   *  double-click landed on, when it landed on one; see {@link labelEndOf}. */
  commit?: (edgeId: string, ctx: InvocationCtx, labelId?: string) => void;
  /** The face a new label is set in. Default the diagram's, two sizes down. Ignored when `commit` is given. */
  style?: RowTextStyle;
  /** A new label's text color. Default the diagram theme's connector label color. Ignored when `commit` is given. */
  fill?: string;
}

/** The label along `edgeId`'s route, the one a double-click off any label edits, locked or not. Found by what it
 *  is, not by its id, which another connector may have been given. */
function middleLabelOf(scene: AnyScene, edgeId: string): string | undefined {
  let found: string | undefined;
  for (const { labelId } of edgeLabels(scene, new Set([edgeId]))) {
    if (labelId === edgeLabelIdOf(edgeId)) return labelId;
    if (labelEndOf(edgeId, labelId) === null) found = labelId;
  }
  return found;
}

const isLabelOf = (scene: AnyScene, edgeId: string, id: string): boolean =>
  [...edgeLabels(scene, new Set([edgeId]))].some(({ labelId }) => labelId === id);

/** Whether an edit may touch `edgeId`'s label `labelId`, or, with none named, its middle label or the lack of one. */
function editAllowed(scene: AnyScene, edgeId: string, labelId = middleLabelOf(scene, edgeId)): boolean {
  if (labelId !== undefined) return labelEditable(scene, labelId as never, edgeId as never);
  return !scene.isLocked(edgeId as never);
}

/** The edge under `at`, and the label of it a double-click there lands on, when one does. `null` too where what it
 *  lands on may not be edited: a locked label does not hand the click to the edge under it. */
function edgeUnder(deps: ActionDeps | undefined, at: { x: number; y: number } | undefined): { edgeId: string; labelId?: string } | null {
  if (deps?.scene === undefined || at === undefined) return null;
  // A label is not pickable, so a connector passing under it would win the pick.
  const label = shownLabelAt(deps.scene, at);
  if (label !== null) return label.editable ? { edgeId: label.edgeId, labelId: label.labelId } : null;
  const id = deps.nodeAtPoint?.(at);
  const node = id == null ? undefined : deps.scene.get(id);
  return node !== undefined && diagramEdgeOf(node) !== null && editAllowed(deps.scene, id!) ? { edgeId: id! } : null;
}

function beginEditing(
  edgeId: string, ctx: InvocationCtx, look: Pick<EditEdgeLabelOptions, 'style' | 'fill'>, pressed?: string,
): void {
  const { scene, textEdit } = ctx.deps;
  if (scene === undefined) return;
  // An end label pressed is edited in place; anywhere else on the edge edits its middle label.
  let labelId = pressed ?? middleLabelOf(scene, edgeId);
  if (labelId === undefined) {
    const usual = edgeLabelIdOf(edgeId);
    labelId = scene.get(usual as never) === undefined ? usual : scene.mintId();
    const edge = scene.get(edgeId as never);
    if (edge === undefined) return;
    const theme = diagramThemeOf(scene);
    const trait = diagramEdgeOf(edge);
    const face = look.style ?? themeLabelStyle(theme);
    const size = trait?.ownFont?.includes('size') ? trait.textSize : undefined;
    const color = trait?.ownStyle?.includes('text') ? trait.textColor : undefined;
    const spec = edgeLabelSpec(edgeId, '', {
      id: labelId,
      layer: edge.layer,
      style: size === undefined ? face : { ...face, fontSize: size },
      themeFontSize: themeLabelStyle(theme).fontSize,
      fill: color ?? look.fill ?? roleEdgeStyle(theme, trait?.style).label ?? theme.label.fill,
    });
    // In a paged scene, on its edge's page, else in the page run, as a connect places the edge.
    scene.batch('Add label', () => scene.add({ ...spec, parent: followerHome(scene, spec) } as never), textEditJoin(labelId));
  }
  textEdit?.startEdit(labelId);
}

/**
 * Creates an edge's label, or edits the one it has, where a double-click
 * lands on the edge. It declines a double-click on anything else.
 *
 * An immediate invoker is handed no `InvocationCtx`, so `commit` gets one
 * built from the deps and the click point.
 */
export function createEditEdgeLabelAction(opts: EditEdgeLabelOptions = {}): Action {
  const commit = opts.commit ?? ((edgeId: string, ctx: InvocationCtx, labelId?: string) => beginEditing(edgeId, ctx, opts, labelId));
  return defineAction({
    id: EDIT_EDGE_LABEL_ACTION_ID,
    label: 'Edit edge label',
    group: 'diagram',
    requires: ['scene', 'nodeAtPoint', 'textEdit'],
    eligible: { mode: 'normal' },
    invoker: {
      timing: 'immediate',
      run(deps, params) {
        const world = params?.press ?? params?.world;
        if (!world) return;
        const pressed = labelScratchOf(params?.affordance);
        const hit = pressed !== null && deps.scene !== undefined && isLabelOf(deps.scene, pressed.edgeId, pressed.labelId) ? { edgeId: pressed.edgeId, labelId: pressed.labelId } : edgeUnder(deps, world);
        if (hit === null || deps.scene === undefined || !editAllowed(deps.scene, hit.edgeId, hit.labelId)) return;
        const ctx = { world, modifiers: { alt: false, shift: false, meta: false, ctrl: false }, deps } as InvocationCtx;
        if (hit.labelId === undefined) commit(hit.edgeId, ctx);
        else commit(hit.edgeId, ctx, hit.labelId);
      },
    },
    enabled: (deps, at) => (edgeUnder(deps, at) !== null ? true : ActionDisabledReason.NotApplicable),
  });
}

/** A double-click anywhere, empty canvas included, since a label can sit clear of its edge's stroke; the action
 *  declines one that is on neither an edge nor a label. */
export function editEdgeLabelBinding(actionId: string = EDIT_EDGE_LABEL_ACTION_ID): GestureBinding {
  return { spec: { kind: 'doubleClick', target: { kindOf: ANYWHERE } }, actionId, opts: { id: `${actionId}.doubleClick` } };
}
