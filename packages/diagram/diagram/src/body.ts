/**
 * The optional body builder: what a node looks like when it should read as a
 * flowchart box or a visual-programming operator, rather than as whatever
 * scene node it already was.
 *
 * **The body measures a floor; the author sets the rest.** Rows measure to a
 * `{ minWidth, minHeight }` and the node's pose is the max of that and what
 * the author gave it. Adding a port row can grow a node; nothing here ever
 * shrinks one back.
 *
 * Text measurement is a seam rather than an import: measuring needs a 2D
 * context, which a geometry module has no business owning.
 */
import type { Path } from '@weasel-js/core/math';
import { DEFAULT_BODY_GAP, headerBand, labelSize, measureRow, portSlots } from './bodyMeasure';
import { DEFAULT_BODY_PADDING, rowSlot, splitHeader, stackRows } from './bodyStack';
export { headerBandBox } from './bodyStack';
import { boxForContent, outlinePath, type Bounds, type Outline } from './outline';
import { specContextOf } from './outlineContext';
import { marginOf, portLabelsOf, withLabels } from './portLabels';
import { DEFAULT_PORTS } from './ports';
import type { DiagramNode, HeaderBand, PortSpec } from './types';

/** One line of body content. */
export type Row =
  /** A title band across the top of the node, filled in the body's stroke and
   *  clipped to the outline. Its text lays out with the rows, at the top of the
   *  outline's content box, and the band reaches down past it
   *  ({@link headerBandBox}); in a rect that is the band flush with the bounds.
   *  Only ever the first row. `pad` is the room above and below its text,
   *  default {@link HEADER_PAD}. `aside` is a second text, set right in the
   *  same face, at least {@link HEADER_ASIDE_GAP} clear of the title. */
  | { kind: 'header'; text: string; style?: RowTextStyle; id?: string; pad?: number; aside?: string }
  /** Text. `label` is the node's name; `field` is a named value. A row with
   *  an `id` gets a scene node of that name under the body's, so it can be
   *  found again; one without is named by its place. Not a bare number. */
  | { kind: 'label'; text: string; style?: RowTextStyle; id?: string }
  /** `room` is a value the row is measured as at least as wide as, so a
   *  value written in later fits the box it already has. */
  | { kind: 'field'; label: string; value: string; style?: RowTextStyle; id?: string; room?: string }
  /** A row that carries ports on its own left and right edges. Without a `height`, each port gets
   *  the room its row's tallest label needs. */
  | { kind: 'ports'; left?: readonly RowPort[]; right?: readonly RowPort[]; height?: number }
  /** Reserved space a consumer paints into. With a `width`, the body is at
   *  least that wide and the slot's box is that wide, centered in its row.
   *  With an `image`, `diagramScene` fills the box with it. An `id` preserves
   *  its previous picture across row structure changes. */
  | { kind: 'slot'; height: number; width?: number; id?: string; image?: { src: string; opacity?: number } }
  /** A rule across the content box, drawn in the body's own stroke by the
   *  outline painter. `inset` stops it that far short of each side. */
  | { kind: 'divider'; inset?: number };

/** A port declared on a row rather than on the node's perimeter. */
export interface RowPort {
  id: string;
  /** Label shown beside it, and what the row measures against. */
  label?: string;
  type?: string;
}

/** The subset of a text style the body measures against. Deliberately small:
 *  a full `ResolvedTextStyle` belongs to whatever paints the row. */
export interface RowTextStyle {
  fontSize?: number;
  fontFamily?: string;
  bold?: boolean;
  italic?: boolean;
  /** Extra space after each character, in em. */
  tracking?: number;
  /** A numeric font weight, over `bold`. */
  weight?: number;
}

/** Measures one run of text. Returns its advance width and its line height, and, when the face's
 *  metrics are known, `capCenter`: how far below the top of its line box the point midway between
 *  its baseline and its cap height falls, which a header centers in its band. */
export type MeasureRowText = (text: string, style: RowTextStyle) => { width: number; height: number; capCenter?: number };

/** A body's content: the outline it draws and the rows stacked inside it. */
export interface BodySpec {
  outline: Outline;
  rows: readonly Row[];
  /** Space between the outline and its rows. Default 8. */
  padding?: number;
  /** Space between adjacent rows. Default 4. */
  gap?: number;
  /** Where the rows sit as a block when the body is taller than they need. Default `'center'`. */
  verticalAlign?: 'top' | 'center' | 'bottom';
  /** The perimeter ports, replacing the four compass midpoints. A `ports`
   *  row's own ports are added either way. */
  ports?: readonly PortSpec[];
  /** Perimeter port labels by id, drawn outside the box; over a port's own `label`. */
  portLabels?: Readonly<Record<string, string>>;
}

/** The floor a body's content puts under its node's size. */
export interface BodyFloor {
  minWidth: number;
  minHeight: number;
}

/** Where one row landed, in the same frame as the bounds it was laid out in.
 *  A `ports` row's own ports anchor to this box. */
export interface RowBox extends Bounds {
  row: Row;
  index: number;
  /** A header's `aside`: its box, against the band's right padding. */
  aside?: Bounds;
}

/** Where one row port's label sits, in the same frame as the row box it was
 *  laid out in. Its vertical center is also where the port itself attaches, so
 *  a label and the port it names cannot drift apart. */
export interface RowPortBox extends Bounds {
  port: RowPort;
  side: 'left' | 'right';
  /** Position within its own side, top to bottom. */
  index: number;
}

export { DEFAULT_BODY_GAP, DIVIDER_HEIGHT, HEADER_ASIDE_GAP, HEADER_PAD, labelSize } from './bodyMeasure';
export { DEFAULT_BODY_ALIGN, DEFAULT_BODY_PADDING } from './bodyStack';
export { canvasMeasure } from './rowMeasure';

/** Each row's height as {@link layoutBody} stacks it, top to bottom. */
export function rowHeights(spec: BodySpec, measure?: MeasureRowText): number[] {
  return spec.rows.map((row) => measureRow(row, measure).height);
}

/** The content box `spec`'s rows need, padding included: a header's band stacked on top of the rows under it, as
 *  {@link layoutBody} lays them out in the outline's content. `undefined` for a body with no rows. */
export function bodyNeedOf(spec: BodySpec, measure?: MeasureRowText): Pick<Bounds, 'width' | 'height'> | undefined {
  const padding = spec.padding ?? DEFAULT_BODY_PADDING;
  const gap = spec.gap ?? DEFAULT_BODY_GAP;
  const { header, rows } = splitHeader(spec.rows);
  let width = 0;
  let height = 0;
  for (const [i, row] of rows.entries()) {
    const m = measureRow(row, measure);
    width = Math.max(width, m.width);
    height += m.height + (i > 0 ? gap : 0);
  }
  const body = rows.length === 0 ? undefined : { width: width + padding * 2, height: height + padding * 2 };
  if (header === undefined) return body;
  const band = measureRow(header, measure);
  return { width: Math.max(band.width + padding * 2, body?.width ?? 0), height: band.height + (body?.height ?? 0) };
}

/**
 * The smallest box `spec`'s rows fit in. A node's pose is maxed against this,
 * never set to it.
 */
export function measureBody(spec: BodySpec, measure?: MeasureRowText): BodyFloor {
  const content = bodyNeedOf(spec, measure);
  // The rows fit the *content* box; the node's own box has to be whatever
  // contains that, or a diamond's label lands outside the diamond.
  const box = content === undefined ? { width: 0, height: 0 } : boxForContent(spec.outline, content, specContextOf(spec));
  return { minWidth: box.width, minHeight: box.height };
}

/**
 * The authored size, grown to fit the body. Never shrinks: a row removed
 * leaves the node the size the author last saw it at.
 */
export function growToBody<TPose extends Bounds>(pose: TPose, floor: BodyFloor): TPose {
  const width = Math.max(pose.width, floor.minWidth);
  const height = Math.max(pose.height, floor.minHeight);
  if (width === pose.width && height === pose.height) return pose;
  return { ...pose, width, height };
}

/** Where each row sits inside `bounds`, top to bottom. Rows keep their
 *  measured heights rather than sharing out the leftover; `verticalAlign`
 *  places the block of them within it. */
export function layoutBody(
  spec: BodySpec,
  bounds: Bounds,
  measure?: MeasureRowText,
): RowBox[] {
  return stackRows(spec, bounds, rowHeights(spec, measure), headerOf(spec, measure));
}

/** `spec`'s header band, or `undefined` for a body without one. */
export function headerOf(spec: BodySpec, measure?: MeasureRowText): HeaderBand | undefined {
  const { header } = splitHeader(spec.rows);
  if (header === undefined) return undefined;
  const { width: _, ...band } = headerBand(header, measure);
  return band;
}

/**
 * Where each of a `ports` row's ports goes inside `box`.
 *
 * Both sides are cut into the same number of slots — the longer side's count —
 * so the nth input faces the nth output whichever side has more. A label box
 * is as wide as its own text and pinned to its own edge of the row; an
 * unlabeled port gets a zero-width box there, which is still where it attaches.
 */
export function layoutRowPorts(
  row: Extract<Row, { kind: 'ports' }>,
  box: Bounds,
  measure?: MeasureRowText,
): RowPortBox[] {
  const width = (label: string | undefined): number =>
    label === undefined ? 0 : measureRow({ kind: 'label', text: label }, measure).width;
  const slots = portSlots(row);
  const out: RowPortBox[] = [];
  const side = (ports: readonly RowPort[] | undefined, which: 'left' | 'right'): void => {
    for (const [index, port] of (ports ?? []).entries()) {
      const w = width(port.label);
      out.push({
        port,
        side: which,
        index,
        x: which === 'left' ? box.x : box.x + box.width - w,
        width: w,
        ...rowSlot(box, index, slots),
      });
    }
  };
  side(row.left, 'left');
  side(row.right, 'right');
  return out;
}

/**
 * The `DiagramNode` trait a built body implies: perimeter ports for the
 * outline, plus one port per `ports`-row entry, anchored to that row's own
 * left or right edge.
 *
 * Anchors are normalized against `bounds`, so they survive the node being
 * resized. A row port also names its `row`, which holds it level with its label.
 *
 * **A row port on a side takes that side's compass default with it.** Both sit
 * on the same edge, and a row near the vertical middle puts one exactly on top
 * of `w` or `e` — where the later region wins the hit and the other is
 * grabbable nowhere.
 */
export function bodyTrait(spec: BodySpec, bounds: Bounds, measure?: MeasureRowText): DiagramNode {
  const outline = spec.outline;
  const compass = withLabels(spec.ports ?? DEFAULT_PORTS, spec.portLabels);
  const band = headerOf(spec, measure);
  const held = { ...(spec.rows.length > 0 ? { labeled: true } : {}), ...(band === undefined ? {} : { header: band }) };
  if (bounds.height <= 0) return { outline, ports: compass, ...held };

  const rowPorts: PortSpec[] = [];
  let hasLeft = false;
  let hasRight = false;
  for (const box of layoutBody(spec, bounds, measure)) {
    if (box.row.kind !== 'ports') continue;
    for (const pb of layoutRowPorts(box.row, box, measure)) {
      if (pb.side === 'left') hasLeft = true;
      else hasRight = true;
      const v = (pb.y + pb.height / 2 - bounds.y) / bounds.height;
      rowPorts.push(withType(
        { id: pb.port.id, at: { u: pb.side === 'left' ? 0 : 1, v }, row: { index: box.index, slot: pb.index, slots: portSlots(box.row) } },
        pb.port.type,
      ));
    }
  }
  const kept = spec.ports !== undefined ? compass : compass.filter((p) =>
    !(p.id === 'w' && hasLeft) && !(p.id === 'e' && hasRight));
  const trait: DiagramNode = { outline, ports: [...kept, ...rowPorts], ...held };
  // The margin is measured on the upright box, whatever rotation a pose passed as `bounds` carries.
  const { x, y, width, height } = bounds;
  const margin = marginOf(bounds, portLabelsOf(trait, { x, y, width, height }, labelSize(measure)).map((l) => l.box));
  return margin === undefined ? trait : { ...trait, margin };
}

function withType(spec: PortSpec, type: string | undefined): PortSpec {
  return type === undefined ? spec : { ...spec, type };
}

/** The outline path for a built body at `bounds` — what paints it, and what a
 *  perimeter-hugging port will eventually be placed on. */
export function bodyOutline(spec: BodySpec, bounds: Bounds): Path {
  return outlinePath(spec.outline, bounds, specContextOf(spec));
}
