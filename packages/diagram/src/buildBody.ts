/**
 * A body as scene nodes: one container carrying the trait, and one leaf per
 * row, row port label and perimeter port label that wants drawing.
 */
import { bodyTrait, labelSize, layoutBody, layoutRowPorts } from './body';
import { growToFit } from './bodyFit';
import { rowText } from './bodyMeasure';
import { poseFrameOf, transformPoint } from '@weasel-js/geom';
import type { BodySpec, MeasureRowText, RowBox, RowPortBox } from './body';
import type { Bounds } from './outline';
import { portLabelsOf, type PerimeterPortLabelBox } from './portLabels';
import type { DiagramNode } from './types';

/** What {@link buildBody} emits: the `AddNodeSpec` fields it fills in. Named
 *  structurally rather than imported so a consumer whose scene is typed
 *  differently can still spread one. */
export interface BodyNodeSpec<TData, TLayer extends string, TPose> {
  kind: 'group' | 'mark';
  layer: TLayer;
  pose: TPose;
  data: TData;
  id?: string;
  parent?: string;
  /** Set `false` on every leaf the builder emits: the innermost hit wins, so a
   *  row that answers a press is a body that cannot be dragged. */
  pickable?: boolean;
}

/** What a built body's rows are handed to, one call per row.
 *
 *  `text` is the row's content already formatted — a `label`'s or `header`'s own text, or a
 *  `field`'s `"label: value"` — so the common case needs no discrimination.
 *  Return `null` for a row the consumer paints itself; `ports` and `slot` rows
 *  arrive with `text` empty and are the usual ones to decline. */
export type RowNodeData<TData> = (text: string, box: RowBox) => TData | null;

/** Options for {@link buildBody}: the layer and data of each node it emits.
 *  Without `measure`, rows are sized from a fallback line height rather than
 *  their text. */
export interface BuildBodyOptions<TData, TLayer extends string, TPose extends Bounds> {
  layer: TLayer;
  /** The container's id. Edges name it, so pass one for anything an edge or a
   *  layout `pin` will refer to. */
  id?: string;
  measure?: MeasureRowText;
  /** The container's own data, given the trait the builder computed and the
   *  pose it was computed against. */
  body: (trait: DiagramNode, pose: TPose) => TData;
  /** One row's data, or `null` to leave that row undrawn. */
  row: RowNodeData<TData>;
  /** A header's `aside`, handed its header's box with `box.aside` set, or `null` to leave it
   *  undrawn. Omit to draw none. */
  aside?: RowNodeData<TData>;
  /** One port's label — a row port's or a perimeter port's — or `null` to
   *  leave it undrawn. Ports with no label are never offered. Omit to draw none. */
  portLabel?: (text: string, box: RowPortBox | PerimeterPortLabelBox) => TData | null;
}

/**
 * The scene nodes a built body is: one container carrying the trait, and one
 * leaf per row that wants drawing.
 *
 * Rows are ordinary scene nodes rather than something this package paints, so
 * the kit's own text painter draws them and text editing, styling, and
 * selection work on them unchanged. The returned pose is `at` grown to fit the
 * body, never shrunk.
 *
 * Every pose is in `at`'s frame, the world, leaves included, though with `id` set each leaf names
 * the body as its `parent`, and turns and mirrors with a body that is. A scene stores a child in its parent's frame, so pass the specs through
 * `localizeWorldPoses` before inserting them, as `diagramScene` does.
 */
export function buildBody<TData, TLayer extends string, TPose extends Bounds>(
  spec: BodySpec,
  at: TPose,
  opts: BuildBodyOptions<TData, TLayer, TPose>,
): { pose: TPose; specs: BodyNodeSpec<TData, TLayer, TPose>[] } {
  const pose = growToFit(at, spec, opts.measure);
  const trait = bodyTrait(spec, pose, opts.measure);
  const specs: BodyNodeSpec<TData, TLayer, TPose>[] = [{
    kind: 'mark',
    layer: opts.layer,
    pose,
    data: opts.body(trait, pose),
    ...(opts.id === undefined ? {} : { id: opts.id }),
  }];

  // Laid out in the body's upright box; each leaf is then carried through the body's pose.
  const upright: Bounds = { x: pose.x, y: pose.y, width: pose.width, height: pose.height };
  const frame = poseFrameOf(pose);
  const place = ({ x, y, width, height }: Bounds): TPose => {
    if (frame === null) return { ...pose, x, y, width, height };
    const [cx, cy] = transformPoint(frame, x + width / 2, y + height / 2);
    return { ...pose, x: cx - width / 2, y: cy - height / 2, width, height };
  };
  const leaf = (box: Bounds, data: TData, rowId?: string): void => {
    specs.push({
      kind: 'mark',
      layer: opts.layer,
      pose: place(box),
      data,
      pickable: false,
      ...(opts.id === undefined ? {} : { parent: opts.id }),
      ...(opts.id !== undefined && rowId !== undefined ? { id: `${opts.id}/${rowId}` } : {}),
    });
  };

  const portLabel = opts.portLabel;
  for (const box of layoutBody(spec, upright, opts.measure)) {
    const data = opts.row(rowText(box.row), box);
    const rowId = 'id' in box.row ? box.row.id : undefined;
    if (data !== null) leaf(box, data, rowId);
    if (box.row.kind === 'header' && box.row.aside !== undefined && box.aside !== undefined && opts.aside !== undefined) {
      const asideData = opts.aside(box.row.aside, box);
      if (asideData !== null) leaf(box.aside, asideData, rowId === undefined ? undefined : asideIdOf(rowId, spec.rows));
    }
    if (portLabel === undefined || box.row.kind !== 'ports') continue;
    for (const pb of layoutRowPorts(box.row, box, opts.measure)) {
      if (pb.port.label === undefined) continue;
      const labelData = portLabel(pb.port.label, pb);
      if (labelData !== null) leaf(pb, labelData);
    }
  }
  const perimeter = portLabel === undefined ? [] : portLabelsOf(trait, upright, labelSize(opts.measure));
  for (const { port, box } of perimeter) {
    const labelData = portLabel!(port.label, { ...box, port: trait.ports!.find((p) => p.id === port.id)!, side: 'outside' });
    if (labelData !== null) leaf(box, labelData);
  }
  return { pose, specs };
}

/** The id of the `aside` under header row `rowId`: `<rowId>:aside`, suffixed again past any row that has that id. */
function asideIdOf(rowId: string, rows: BodySpec['rows']): string {
  const taken = new Set(rows.map((r) => ('id' in r ? r.id : undefined)));
  let id = `${rowId}:aside`;
  while (taken.has(id)) id += ':aside';
  return id;
}
